// Fehlerprotokoll (entspricht logik/Protokoll.kt): Jede falsche Antwort wird mit Aufgabe, Lösung und – wo getippt
// oder gewählt – Franzis Antwort festgehalten. Im Elternbereich lässt es sich als Markdown-Datei weitergeben, z. B. an
// Claude mit der Frage, was noch geübt werden muss.

import { Bezeichnung, Sprechen, freiName } from "./logik.js";

/** Höchstens so viele Einträge werden aufgehoben (die ältesten fallen heraus). */
export const PROTOKOLL_MAX = 500;

const ROEM = ["I", "II", "III"];
const zwei = (n) => String(n).padStart(2, "0");

/** "2026-12-07 18:30" */
export function zeitText(d = new Date()) {
  return `${d.getFullYear()}-${zwei(d.getMonth() + 1)}-${zwei(d.getDate())} ${zwei(d.getHours())}:${zwei(d.getMinutes())}`;
}

/** Wo der Fehler passiert ist: Station oder freies Üben. */
export function ortText(inh, runde) {
  return runde.frei != null ? "Freies Üben: " + freiName(runde.frei) : `Station ${runde.station}: ${inh.station(runde.station).titel}`;
}

/** Kurze Beschreibung der Aufgabe. */
export function frage(a) {
  const K = Bezeichnung.KURZ, F = Bezeichnung.FORM;
  switch (a.spielform) {
    case "S1": return `Was heißt „${a.latein}“?`;
    case "S2": return "Wortwolke: Latein und Deutsch zu Paaren ordnen";
    case "S3": return `Endung einstellen: ${a.grundform} → ${F[a.ziel] ?? a.ziel}`;
    case "S4": return "Endungen verteilen: " + a.ziele.map((z) => `${z.stamm}– (${K[z.ziel] ?? z.ziel})`).join(", ");
    case "S5": return `Form bestimmen: ${a.form} (${a.merkmale.map((m) => Bezeichnung.MERKMAL[m] ?? m).join(", ")})`;
    case "S6": return `Wörter einsortieren (${a.koerbe.join(" / ")}): ` + a.karten.map((k) => k.text).join(", ");
    case "S7": return "Satzlücke: " + a.woerterAnzeige.map((w, i) => (i === a.luecke ? "___" : w)).join(" ");
    case "S8": return `Satz übersetzen: ${a.la}`;
    case "S9": return "Wer ist das? Namensschilder verteilen";
    case "S10": return `Anrede: ${a.wer}`;
    case "S11": return `Satzglieder (${a.gesucht.map((r) => Bezeichnung.ROLLE[r]).join(", ")}): ${a.woerterAnzeige.join(" ")}`;
    case "S12": return "Geschichte in die richtige Reihenfolge bringen";
    case "S13": return `Buchstaben ordnen und übersetzen (${a.wort.toLowerCase()})`;
    case "S14": return "Irrläufer finden: " + a.karten.map((k) => k.text).join(", ");
    case "S15": return "Kleine Wörter herausfischen: " + a.karten.map((k) => k.text).join(", ");
    case "S16": return "Memory: nicht alle Paare in der Zeit gefunden";
    case "S17": return `Verb bauen: „${a.zielDeutsch}“`;
    case "S18": return a.art === "form"
      ? `Auf Latein schreiben: ${a.grundform} → ${a.hilfe}`
      : `Auf Latein schreiben: „${a.deutsch}“ (${a.hilfe})`;
    default: return a.spielform;
  }
}

/** Ein Eintrag für eine falsche Antwort. */
export function eintrag(inh, runde, a, wiederholung, an, zeit = zeitText()) {
  return {
    zeit, level: runde.level, ort: ortText(inh, runde), spielform: a.spielform, frage: frage(a),
    loesung: Sprechen.loesung(a), eingabe: an.eingabe ?? null, woerter: an.falsche ?? a.woerter ?? [], wiederholung,
  };
}

const spielName = (sf) => sf === "S12" ? "Geschichte ordnen" : (Bezeichnung.SPIELFORM.get(sf)?.[0] ?? sf);
const datumDe = (z) => { const [d] = z.split(" "); const [j, m, t] = d.split("-"); return `${t}.${m}.${j}`; };

/** Das Protokoll als Markdown, fertig zum Weitergeben. */
export function markdown(inh, eintraege, jetzt = zeitText()) {
  const z = [];
  z.push("# Fehlerprotokoll – Bimbis Latein-Coach", "");
  if (!eintraege.length) {
    z.push(`Stand: ${datumDe(jetzt)} · Bisher ist nichts danebengegangen.`, "");
    return z.join("\n");
  }
  z.push(`Stand: ${datumDe(jetzt)} · ${eintraege.length} Fehler seit ${datumDe(eintraege[0].zeit)}`, "");
  z.push("## Hinweis für Claude", "",
    "Das ist das Fehlerprotokoll von Franzi aus ihrer Latein-Übungs-App (Lektion 1 und 2, erstes Lernjahr).",
    "Bitte schau, welche Wörter, Formen und Aufgabenarten ihr noch schwerfallen, und übe genau diese Stellen mit ihr:",
    "kurz und freundlich erklären, dann in kleinen Schritten abfragen und loben, was klappt. Fang mit dem an, was am",
    "häufigsten danebenging. Lateinische Formen soll sie selbst schreiben oder zuordnen; Deutsch darf sie auch sagen.",
    "Längenstriche (ā, ē …) muss sie beim Schreiben nicht setzen.",
    "", "„Wiederholung“ heißt: Die Aufgabe kam am Ende der Runde noch einmal und ging wieder daneben.", "");

  // Wörter nach Häufigkeit
  const zahl = new Map();
  for (const e of eintraege) for (const w of new Set(e.woerter)) zahl.set(w, (zahl.get(w) ?? 0) + 1);
  const woerter = [...zahl.entries()].map(([id, n]) => [inh.vokNachId.get(id), n]).filter(([v]) => v)
    .sort((x, y) => y[1] - x[1] || x[0].latein.localeCompare(y[0].latein));
  z.push("## Überblick", "");
  if (woerter.length) {
    z.push("### Wörter, die danebengingen", "", "| Wort | Bedeutung | Fehler |", "|---|---|---|");
    for (const [v, n] of woerter) z.push(`| ${v.latein} | ${v.deutsch} | ${n} |`);
    z.push("");
  }
  const arten = new Map();
  for (const e of eintraege) arten.set(e.spielform, (arten.get(e.spielform) ?? 0) + 1);
  z.push("### Nach Aufgabenart", "");
  for (const [sf, n] of [...arten.entries()].sort((x, y) => y[1] - x[1])) z.push(`- ${spielName(sf)}: ${n}`);
  z.push("");

  // Alle Fehler, neueste zuerst, nach Tag
  z.push("## Alle Fehler (neueste zuerst)");
  let tag = null;
  for (const e of [...eintraege].reverse()) {
    const t = datumDe(e.zeit);
    if (t !== tag) { tag = t; z.push("", `### ${t}`, ""); }
    let s = `- ${e.zeit.split(" ")[1]} · Level ${ROEM[e.level - 1] ?? e.level} · ${e.ort} · **${spielName(e.spielform)}**` +
      (e.wiederholung ? " (Wiederholung)" : "") + `: ${e.frage}`;
    if (e.eingabe) s += ` – Franzis Antwort: „${e.eingabe}“`;
    s += ` – richtig: ${e.loesung}`;
    z.push(s);
  }
  z.push("");
  return z.join("\n");
}
