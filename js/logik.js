// Spiellogik (entspricht logik/Aufgaben.kt, Generator.kt, Runde.kt und Sprechen.kt).
// Aufgaben und Runden sind schlichte Objekte, damit die offene Runde als JSON gespeichert werden kann.
// Latein wird nie getippt: Antworten sind Auswahl, Zuordnen, Sortieren oder Einstellen.

import { Pruefung } from "./pruefung.js";
import { trimZ } from "./inhalte.js";

// ---------------------------------------------------------------- Zufall und Listen

export const zufall = {
  int: (n) => Math.floor(Math.random() * n),
  bool: () => Math.random() < 0.5,
};
export function gemischt(l) {
  const a = [...l];
  for (let i = a.length - 1; i > 0; i--) { const j = zufall.int(i + 1); [a[i], a[j]] = [a[j], a[i]]; }
  return a;
}
export function einer(l) { return l.length ? l[zufall.int(l.length)] : null; }
export function eindeutig(l) { return [...new Set(l)]; }
const gleich = (a, b) => JSON.stringify(a) === JSON.stringify(b);
const indizes = (n) => Array.from({ length: n }, (_, i) => i);
const istGross = (s) => !!s && /\p{Lu}/u.test(s[0]);
const gross = (s, wie) => istGross(wie) ? s[0].toUpperCase() + s.slice(1) : s;

// ---------------------------------------------------------------- Bezeichnungen

export const Bezeichnung = {
  FORM: {
    nom_sg: "Nominativ Singular", akk_sg: "Akkusativ Singular", nom_pl: "Nominativ Plural", akk_pl: "Akkusativ Plural",
    vok_sg: "Vokativ (Anrede)", sg3: "3. Person Singular", pl3: "3. Person Plural", inf: "Infinitiv",
  },
  KURZ: {
    nom_sg: "Nom. Sg.", akk_sg: "Akk. Sg.", nom_pl: "Nom. Pl.", akk_pl: "Akk. Pl.",
    vok_sg: "Vok. Sg.", sg3: "3. P. Sg.", pl3: "3. P. Pl.", inf: "Infinitiv",
  },
  /** Knöpfe je Merkmal in S5. */
  WERTE: {
    kasus: ["Nom.", "Akk.", "Vok."], numerus: ["Sg.", "Pl."], genus: ["m", "f", "n"],
    person: ["3. P. Sg.", "3. P. Pl.", "Infinitiv"],
  },
  MERKMAL: { kasus: "Kasus", numerus: "Numerus", genus: "Genus", person: "Person" },
  GENUS: { m: "maskulin (m.)", f: "feminin (f.)", n: "neutrum (n.)" },
  KLASSE: { a: "a-Konjugation", e: "e-Konjugation", i: "i-Konjugation", kons: "kons. Konjugation" },
  ROLLE: { P: "Prädikat", S: "Subjekt", O: "Objekt" },
  /** Spielformen fürs freie Üben: [Name, kurze Beschreibung] (S12 gehört nur zur letzten Station). */
  SPIELFORM: new Map([
    ["S1", ["Vokabel", "Was heißt das Wort?"]],
    ["S2", ["Wortwolke", "Latein und Deutsch zu Paaren"]],
    ["S16", ["Memory", "Paare aufdecken"]],
    ["S13", ["Issas Durcheinander", "Buchstaben ordnen"]],
    ["S15", ["Kleine Wörter fischen", "nam, sed, ubī …"]],
    ["S14", ["Irrläufer", "Welches passt nicht?"]],
    ["S9", ["Wer ist das?", "Namensschilder verteilen"]],
    ["S10", ["Anrede", "Salvē, Aule!"]],
    ["S6", ["Körbe", "Wörter einsortieren"]],
    ["S5", ["Form bestimmen", "Kasus, Numerus, Genus …"]],
    ["S3", ["Endungsrad", "Die Endung einstellen"]],
    ["S4", ["Endung zu Stamm", "Endungen verteilen"]],
    ["S17", ["Baukasten Verb", "Stamm · Bindevokal · Endung"]],
    ["S7", ["Satzlücke", "Welche Form passt?"]],
    ["S11", ["Satzglieder", "Prädikat, Subjekt, Objekt"]],
    ["S8", ["Satz übersetzen", "Was heißt der Satz?"]],
    ["S18", ["Latein schreiben", "Mit der Tastatur"]],
  ]),
};

/** Kennung der Runde „Meine schwierigen Wörter“ im freien Üben. */
export const SCHWACH = "schwach";

/** Name einer freien Runde für Überschriften. */
export function freiName(frei) {
  return frei === SCHWACH ? "Meine schwierigen Wörter" : (Bezeichnung.SPIELFORM.get(frei)?.[0] ?? frei);
}

// ---------------------------------------------------------------- Aufgaben

/** S5: Passt die Antwort (Merkmal → Wert) zu einer der gültigen Bestimmungen? */
export function formPruefen(a, antwort) {
  return a.loesungen.some((l) => a.merkmale.every((m) => l[m] === antwort[m]));
}

const nichtNull = (l) => l.filter((x) => x != null);

/**
 * Aufgabe mit spielform, woerter (Vokabel-Ids, für schwache Wörter und das Nachschlagen) und kapitel
 * (Bibliothekskapitel für den Notausgang, sonst null) wie die berechneten Eigenschaften in Aufgaben.kt.
 */
function aufgabe(spielform, felder) {
  const a = { spielform, ...felder };
  switch (spielform) {
    case "S1": case "S3": case "S5": case "S13": case "S17": case "S18": a.woerter = [a.vokId]; break;
    case "S2": case "S16": a.woerter = a.paare.map((p) => p.vokId); break;
    case "S4": a.woerter = eindeutig(a.ziele.map((z) => z.vokId)); break;
    case "S6": a.woerter = eindeutig(nichtNull(a.karten.map((k) => k.vokId))); break;
    case "S7": case "S10": a.woerter = nichtNull([a.vokId]); break;
    case "S8": a.woerter = a.woerter ?? []; break;
    case "S9": a.woerter = nichtNull(a.schilder.map((k) => k.vokId)); break;
    case "S11": case "S12": a.woerter = []; break;
    case "S14": a.woerter = nichtNull(a.karten.map((k) => k.vokId)); break;
    case "S15": a.woerter = nichtNull(a.karten.filter((_, i) => a.klein[i]).map((k) => k.vokId)); break;
  }
  a.kapitel = {
    S3: "k-substantive", S4: "k-verben", S7: "k-satz-knacken", S8: "k-satz-knacken", S9: "k-familia",
    S10: "k-vokativ", S11: "k-satzglieder", S12: "k-texttipps", S15: "k-kleine-woerter", S17: "k-verben",
  }[spielform] ?? null;
  if (spielform === "S18") a.kapitel = a.ziel == null ? null : VERB_SCHLUESSEL.includes(a.ziel) ? "k-verben" : "k-substantive";
  if (spielform === "S5") a.kapitel = a.merkmale.includes("genus") ? "k-genus" : "k-kasus";
  if (spielform === "S6") a.kapitel = a.modus === "konjugation" ? "k-verben" : a.modus === "numerus" ? "k-kongruenz" : "k-genus";
  return a;
}

const karte = (text, vokId = null) => ({ text, vokId });

// ---------------------------------------------------------------- Generator

const ORDNUNG_VORNE = ["S9", "S10"];
const ORDNUNG_HINTEN = ["S12"];
export const FREI_RUNDE = 10;
const NOMEN_SCHLUESSEL = ["nom_sg", "akk_sg", "nom_pl", "akk_pl"];
const VERB_SCHLUESSEL = ["sg3", "pl3", "inf"];
/** Grundzeit fürs Memory in Sekunden: 8 Karten 45 s, 12 Karten 60 s (Eltern ändern sie prozentual). */
export const memoryGrundzeit = (paare) => (paare <= 4 ? 45 : 60);
/** Memory-Zeit mit dem Prozentwert aus dem Elternbereich (100 = Grundzeit), gerundet auf ganze Sekunden. */
export const memoryZeit = (paare, prozent) => Math.floor((memoryGrundzeit(paare) * prozent + 50) / 100);
const WORTART = { s: "Substantiv", v: "Verb" };
const schreibbar = (w, max) => w.length >= 2 && w.length <= max && /^\p{L}+$/u.test(w);

const GRUND = {
  thema: "Es gehört zu einer anderen Sachgruppe.",
  wortart: "Es ist eine andere Wortart.",
  genus: "Es hat ein anderes Genus.",
  klasse: "Es gehört zu einer anderen Konjugation.",
};

/**
 * Baut die Aufgaben einer Runde für eine Station und ein Level aus den Daten.
 * Kann eine Spielform mangels passender Daten nicht gebaut werden, kommt eine Vokabelaufgabe (S1).
 */
export class Generator {
  constructor(inh) { this.inh = inh; }

  /** Zustand während des Bauens einer Runde. */
  bau(st, lv, schwach, eigenerPool = null) {
    const inh = this.inh;
    return {
      st, lv,
      get nr() { return this.lv.nr; },
      pool: eigenerPool ?? inh.woerterDerStation(st.nr),
      bisher: eigenerPool ?? inh.stationen.filter((s) => s.nr <= st.nr).flatMap((s) => inh.woerterDerStation(s.nr)),
      schwachListe: gemischt(nichtNull([...schwach].map((id) => inh.vokabelOderNull(id)))),
      schwachKontingent: 0,
      benutzt: new Set(),
      benutzteSaetze: new Set(),
    };
  }

  /** Die Aufgaben einer Runde, in Spielreihenfolge. */
  runde(stationNr, levelNr, schwach = []) {
    const inh = this.inh;
    const st = inh.station(stationNr);
    const lv = inh.levelNr(levelNr);
    const plan = st.level[String(levelNr)]?.spielformen;
    if (!plan) throw new Error(`Kein Plan für Station ${stationNr}, Level ${levelNr}`);
    const b = this.bau(st, lv, schwach);
    const vokAufgaben = (plan.S1 ?? 0) + (plan.S13 ?? 0);
    b.schwachKontingent = Math.min(Math.round(vokAufgaben * inh.regeln.schwacheWoerterAnteil), b.schwachListe.length);
    const liste = [];
    for (const [sf, n] of Object.entries(plan)) for (let i = 0; i < n; i++) liste.push(this.bauen(sf, b) ?? this.vokabelWahl(b));
    const vorne = liste.filter((a) => ORDNUNG_VORNE.includes(a.spielform))
      .sort((x, y) => ORDNUNG_VORNE.indexOf(x.spielform) - ORDNUNG_VORNE.indexOf(y.spielform));
    const hinten = liste.filter((a) => ORDNUNG_HINTEN.includes(a.spielform));
    const mitte = gemischt(liste.filter((a) => !ORDNUNG_VORNE.includes(a.spielform) && !ORDNUNG_HINTEN.includes(a.spielform)));
    return [...vorne, ...mitte, ...hinten];
  }

  /** Eine einzelne Aufgabe einer Spielform. */
  einzeln(spielform, stationNr, levelNr, schwach = []) {
    const b = this.bau(this.inh.station(stationNr), this.inh.levelNr(levelNr), schwach);
    return this.bauen(spielform, b) ?? this.vokabelWahl(b);
  }

  // ---------------- Freies Üben

  /** Lektion eines Wortes; die Salvē-Wörter (Lektion 0) zählen zu Lektion 1. */
  lektion(v) { return Math.max(1, v.lektion); }

  /** Stationen, deren Pläne die Spielform enthalten und deren Wörter zur Lektion passen (null = beide). */
  stationenFuer(spielform, lektion) {
    const inh = this.inh;
    const mitForm = inh.stationen.filter((st) => Object.values(st.level).some((p) => spielform in p.spielformen));
    const passend = mitForm.filter((st) => lektion == null || inh.woerterDerStation(st.nr).some((v) => this.lektion(v) === lektion));
    return passend.length ? passend : mitForm;
  }

  /** Eine Runde freies Üben: n Aufgaben einer Spielform mit Wörtern aus der Lektion (null = beide). */
  frei(spielform, lektion, levelNr, schwach = [], n = FREI_RUNDE) {
    const inh = this.inh;
    const stationen = gemischt(this.stationenFuer(spielform, lektion));
    const pool = inh.vokabeln.filter((v) => lektion == null || this.lektion(v) === lektion);
    const b = this.bau(stationen[0], inh.levelNr(levelNr), [...schwach].filter((id) => pool.some((v) => v.id === id)), pool);
    if (spielform === "S1" || spielform === "S13") {
      b.schwachKontingent = Math.min(Math.round(n * inh.regeln.schwacheWoerterAnteil), b.schwachListe.length);
    }
    return indizes(n).map((i) => {
      b.st = stationen[i % stationen.length];
      return this.bauen(spielform, b) ?? this.vokabelWahl(b);
    });
  }

  /** „Meine schwierigen Wörter“: nur schwache Wörter, gemischt in S1, S2, S13 und S16. */
  schwachRunde(schwach, levelNr) {
    const inh = this.inh;
    const pool = nichtNull([...schwach].map((id) => inh.vokabelOderNull(id)));
    if (!pool.length) return [];
    const b = this.bau(inh.stationen[inh.stationen.length - 1], inh.levelNr(levelNr), [], pool);
    const n = Math.min(FREI_RUNDE, Math.max(4, pool.length * 2));
    const formen = ["S1", "S2", "S1", "S13", "S1", "S16", "S1", "S13", "S1", "S2"];
    const reihe = gemischt(pool);
    let k = 0;
    const vokabel = () => this.vokabelWahlFuer(reihe[k++ % reihe.length], b);
    return indizes(n).map((i) => formen[i] === "S1" ? vokabel() : this.bauen(formen[i], b) ?? vokabel());
  }

  bauen(sf, b) {
    switch (sf) {
      case "S1": return this.vokabelWahl(b);
      case "S2": return this.wortwolke(b);
      case "S3": return this.endungsrad(b);
      case "S4": return this.endungZuStamm(b);
      case "S5": return this.formBestimmen(b);
      case "S6": return this.koerbe(b);
      case "S7": return this.satzluecke(b);
      case "S8": return this.satzUebersetzen(b);
      case "S9": return this.werIstDas(b);
      case "S10": return this.anrede(b);
      case "S11": return this.satzglieder(b);
      case "S12": return this.geschichte(b);
      case "S13": return this.durcheinander(b);
      case "S14": return this.irrlaeufer(b);
      case "S15": return this.kleineWoerter(b);
      case "S16": return this.memory(b);
      case "S17": return this.baukasten(b);
      case "S18": return this.lateinSchreiben(b);
      default: return null;
    }
  }

  // ---------------- Wörter auswählen

  /** Ein Wort für eine Vokabelaufgabe: zuerst schwache (solange Kontingent), sonst ungenutzte aus dem Pool. */
  naechstesWort(b, passt = () => true) {
    if (b.schwachKontingent > 0) {
      const s = b.schwachListe.find((v) => !b.benutzt.has(v.id) && passt(v));
      if (s) {
        b.schwachKontingent--;
        b.schwachListe.splice(b.schwachListe.indexOf(s), 1);
        b.benutzt.add(s.id);
        return s;
      }
    }
    const v = this.woerter(b, 1, passt)[0] ?? null;
    if (v) b.benutzt.add(v.id);
    return v;
  }

  /** n verschiedene Wörter, bevorzugt ungenutzte aus dem Pool, sonst aus früheren Stationen. */
  woerter(b, n, passt) {
    const ergebnis = [];
    for (const quelle of [
      b.pool.filter((v) => !b.benutzt.has(v.id)),
      b.bisher.filter((v) => !b.benutzt.has(v.id)),
      b.pool, b.bisher, this.inh.vokabeln,
    ]) {
      for (const v of gemischt(quelle.filter(passt))) {
        if (ergebnis.length >= n) return ergebnis;
        if (!ergebnis.some((e) => e.id === v.id)) ergebnis.push(v);
      }
    }
    return ergebnis;
  }

  /** Wörter für Paare/Memory: bis zu einem Drittel schwache, Rest aus dem Pool. */
  paarWoerter(b, n) {
    const schwach = b.schwachListe.filter((v) => !b.benutzt.has(v.id)).slice(0, Math.trunc(n * this.inh.regeln.schwacheWoerterAnteil));
    const rest = this.woerter(b, n - schwach.length, (v) => !schwach.some((s) => s.id === v.id) && this.deutschEindeutig(v));
    const l = [...schwach, ...rest];
    for (const v of l) b.benutzt.add(v.id);
    return l;
  }

  deutschEindeutig(v) { return this.inh.vokabeln.filter((w) => w.deutsch === v.deutsch).length === 1; }

  /** Kurze deutsche Bedeutung für Karten (ohne Artikel-Klammern, höchstens zwei Bedeutungen). */
  kurzDeutsch(v) { return v.deutsch.replace(/ \([^)]*\)/g, "").split(", ").slice(0, 2).join(", "); }

  /** n Auswahlmöglichkeiten mit der richtigen an zufälliger Stelle → [optionen, index]. */
  mitRichtiger(richtig, falsche, n) {
    const opt = gemischt([...gemischt(eindeutig(falsche).filter((f) => f !== richtig)).slice(0, n - 1), richtig]);
    return [opt, opt.indexOf(richtig)];
  }

  bedeutungsOptionen(v, n) {
    const inh = this.inh;
    const gleicheArt = inh.vokabeln.filter((w) => w.id !== v.id && w.wortart === v.wortart && w.deutsch !== v.deutsch);
    const andere = inh.vokabeln.filter((w) => w.id !== v.id && w.deutsch !== v.deutsch);
    const eigene = v.akzeptiert.map(Pruefung.normDeutsch);
    const falsche = [...gemischt(gleicheArt), ...gemischt(andere)].map((w) => this.kurzDeutsch(w))
      .filter((f) => !eigene.includes(Pruefung.normDeutsch(f)));
    return this.mitRichtiger(this.kurzDeutsch(v), falsche, n);
  }

  // ---------------- Spielformen

  vokabelWahl(b) { return this.vokabelWahlFuer(this.naechstesWort(b) ?? einer(this.inh.vokabeln), b); }

  vokabelWahlFuer(v, b) {
    b.benutzt.add(v.id);
    const [optionen, richtig] = this.bedeutungsOptionen(v, b.lv.auswahl);
    return aufgabe("S1", { vokId: v.id, latein: v.latein, optionen, richtig, frei: b.nr >= 3, akzeptiert: v.akzeptiert });
  }

  wortwolke(b) {
    const n = 3 + b.nr;
    return aufgabe("S2", { paare: this.paarWoerter(b, n).map((v) => ({ latein: v.latein, deutsch: this.kurzDeutsch(v), vokId: v.id })) });
  }

  memory(b) {
    const n = b.nr === 1 ? 4 : 6; // 8 Karten (Level I) oder 12 Karten (Level II und III)
    const paare = this.paarWoerter(b, n).map((v) => ({ latein: v.latein, deutsch: this.kurzDeutsch(v), vokId: v.id }));
    return aufgabe("S16", { paare, sekunden: memoryGrundzeit(paare.length) });
  }

  /** Endung einer Substantivform zum Stamm, oder null, wenn die Form nicht mit dem Stamm beginnt. */
  endung(stamm, form) { return form.startsWith(stamm) ? form.slice(stamm.length) : null; }

  endungsrad(b) {
    const inh = this.inh;
    let ziele = inh.einstellungListe(b.st, "S3");
    if (!ziele.length) ziele = NOMEN_SCHLUESSEL;
    ziele = ziele.slice(0, b.nr === 1 ? 2 : b.nr === 2 ? 3 : ziele.length);
    const v = this.naechstesWort(b, (v) => v.istSubstantiv && v.stamm != null &&
      ziele.some((z) => { const f = inh.nomenFormen(v.id)[z]; return f != null && this.endung(v.stamm, f) != null; }));
    if (!v) return null;
    const formen = inh.nomenFormen(v.id);
    const stamm = v.stamm;
    const ziel = einer(ziele.filter((z) => formen[z] != null && this.endung(stamm, formen[z]) != null));
    const zielForm = formen[ziel];
    const eigene = eindeutig(nichtNull(Object.values(formen).map((f) => this.endung(stamm, f))));
    const zielEndung = this.endung(stamm, zielForm);
    const fremde = gemischt(eindeutig(inh.vokabeln.filter((w) => w.istSubstantiv && w.stamm != null).flatMap((w) =>
      nichtNull(Object.values(inh.nomenFormen(w.id)).map((f) => this.endung(w.stamm, f))))).filter((e) => !eigene.includes(e)));
    let endungen;
    if (b.nr === 1) endungen = [zielEndung, ...[...gemischt(eigene.filter((e) => e !== zielEndung)), ...fremde].slice(0, 1)];
    else if (b.nr === 2) endungen = [...eigene, ...fremde.slice(0, Math.max(0, 3 - eigene.length))];
    else endungen = [...eigene, ...fremde].slice(0, 8);
    endungen = gemischt(eindeutig(endungen));
    if (endungen.length < 2) return null;
    return aufgabe("S3", {
      vokId: v.id, grundform: v.latein, stamm, ziel, endungen, richtige: endungen.filter((e) => stamm + e === zielForm),
    });
  }

  verbMitBaukasten(v) {
    if (!v.istVerb) return false;
    const f = this.inh.verbFormen(v.id);
    return VERB_SCHLUESSEL.every((k) => k in f) &&
      Object.values(f).every((x) => x.stamm != null && x.endung != null && x.vor == null);
  }

  endungZuStamm(b) {
    const inh = this.inh;
    let ziele = inh.einstellungListe(b.st, "S4");
    if (!ziele.length) ziele = VERB_SCHLUESSEL;
    const n = b.nr + 1;
    const verben = this.woerter(b, n, (v) => this.verbMitBaukasten(v));
    if (verben.length < 2) return null;
    for (const v of verben) b.benutzt.add(v.id);
    const stz = verben.map((v) => {
      const z = einer(ziele);
      const f = inh.verbFormen(v.id)[z];
      return { vokId: v.id, stamm: f.stamm, ziel: z, richtig: (f.bv ?? "") + f.endung };
    });
    const alle = ["t", "nt", "re", "it", "unt", "ere"];
    const karten = gemischt([...stz.map((s) => s.richtig),
      ...gemischt(alle.filter((e) => !stz.some((s) => s.richtig === e))).slice(0, b.nr === 1 ? 1 : 2)]);
    return aufgabe("S4", { ziele: stz, karten });
  }

  nomenMerkmale(v, schluessel) {
    const k = schluessel.split("_")[0];
    return {
      kasus: k === "nom" ? "Nom." : k === "akk" ? "Akk." : "Vok.",
      numerus: schluessel.endsWith("pl") ? "Pl." : "Sg.",
      genus: v.genus ?? "",
    };
  }

  formBestimmen(b) {
    const inh = this.inh;
    let alle = inh.einstellungListe(b.st, "S5");
    if (!alle.length) alle = ["kasus", "numerus"];
    const merkmale = alle.slice(0, Math.min(b.nr, alle.length));
    const v = this.naechstesWort(b, (w) => w.istSubstantiv && Object.keys(inh.nomenFormen(w.id)).length > 0 && w.genus != null);
    if (!v) return null;
    const formen = inh.nomenFormen(v.id);
    const schluessel = gleich(merkmale, ["genus"]) ? Object.keys(formen)[0]
      : einer(Object.keys(formen).filter((k) => NOMEN_SCHLUESSEL.includes(k)));
    const form = formen[schluessel];
    const loesungen = [];
    for (const [k, f] of Object.entries(formen)) {
      if (f !== form || ![...NOMEN_SCHLUESSEL, "vok_sg"].includes(k)) continue;
      const m = this.nomenMerkmale(v, k);
      if (!loesungen.some((l) => gleich(l, m))) loesungen.push(m);
    }
    return aufgabe("S5", { vokId: v.id, form, grundform: v.latein, merkmale, loesungen });
  }

  koerbe(b) {
    const inh = this.inh;
    const modus = inh.einstellungText(b.st, "S6") ?? "genus_mf";
    const n = 2 + 2 * b.nr;
    if (modus === "genus_mf" || modus === "genus_mfn") {
      const g = modus === "genus_mf" ? ["m", "f"] : ["m", "f", "n"];
      const karten = gemischt(g.flatMap((gen) => {
        const je = Math.trunc(n / g.length) + (gen === g[0] ? n % g.length : 0);
        const namen = modus === "genus_mf" ? gemischt(inh.namen.filter((x) => x.genus === gen)).slice(0, Math.trunc(je / 3)) : [];
        const nomen = this.woerter(b, je - namen.length, (v) => v.istSubstantiv && v.genus === gen && !v.nurPlural);
        return [...nomen.map((v) => [karte(v.latein, v.id), gen]), ...namen.map((x) => [karte(x.formen.nom_sg), gen])];
      }));
      if (eindeutig(karten.map((k) => k[1])).length < 2) return null;
      return aufgabe("S6", {
        modus, koerbe: g.map((x) => Bezeichnung.GENUS[x]), karten: karten.map((k) => k[0]), loesung: karten.map((k) => g.indexOf(k[1])),
      });
    }
    if (modus === "numerus") {
      const kandidaten = [];
      this.woerter(b, n, (v) => v.istSubstantiv || this.verbMitBaukasten(v)).forEach((v, i) => {
        const plural = i % 2 === 1;
        if (v.istVerb) {
          const z = plural ? "pl3" : "sg3";
          kandidaten.push([karte(inh.verbFormen(v.id)[z].form, v.id), z === "sg3" ? 0 : 1]);
        } else {
          const f = inh.nomenFormen(v.id);
          const passend = Object.keys(f).filter((k) => NOMEN_SCHLUESSEL.includes(k));
          const mitZahl = passend.filter((k) => k.endsWith(plural ? "pl" : "sg"));
          const z = einer(mitZahl.length ? mitZahl : passend);
          const form = f[z];
          const sg = Object.entries(f).filter(([k]) => k.endsWith("sg")).map(([, x]) => x);
          const pl = Object.entries(f).filter(([k]) => k.endsWith("pl")).map(([, x]) => x);
          if (sg.includes(form) && pl.includes(form)) return;
          kandidaten.push([karte(form, v.id), z.endsWith("sg") ? 0 : 1]);
        }
      });
      if (eindeutig(kandidaten.map((k) => k[1])).length < 2) return null;
      const m = gemischt(kandidaten);
      return aufgabe("S6", { modus, koerbe: ["Singular", "Plural"], karten: m.map((k) => k[0]), loesung: m.map((k) => k[1]) });
    }
    if (modus === "konjugation") {
      const klassen = ["a", "e", "kons", "i"].slice(0, b.nr + 1);
      const verben = gemischt(klassen.flatMap((k) =>
        this.woerter(b, Math.max(1, Math.trunc(n / klassen.length)), (v) => v.istVerb && v.klasse === k)));
      if (eindeutig(verben.map((v) => v.klasse)).length < 2) return null;
      return aufgabe("S6", {
        modus, koerbe: klassen.map((k) => Bezeichnung.KLASSE[k]), karten: verben.map((v) => karte(v.latein, v.id)),
        loesung: verben.map((v) => klassen.indexOf(v.klasse)),
      });
    }
    return null;
  }

  /** Wort im Satz → { vokId (null bei Namen), schluessel, formen } oder null. */
  formtreffer(wort) {
    const inh = this.inh;
    const w = Pruefung.normLatein(wort);
    for (const v of inh.vokabeln) {
      let formen;
      if (v.istSubstantiv) formen = inh.nomenFormen(v.id);
      else if (this.verbMitBaukasten(v)) formen = Object.fromEntries(Object.entries(inh.verbFormen(v.id)).map(([k, f]) => [k, f.form]));
      else continue;
      const k = Object.keys(formen).find((x) => Pruefung.normLatein(formen[x]) === w);
      if (k == null) continue;
      return { vokId: v.id, schluessel: k, formen };
    }
    for (const n of inh.namen) {
      const k = Object.keys(n.formen).find((x) => Pruefung.normLatein(n.formen[x]) === w);
      if (k == null) continue;
      return { vokId: null, schluessel: k, formen: n.formen };
    }
    return null;
  }

  saetzeFuer(b) {
    const s = this.inh.saetze;
    const hier = s.filter((x) => x.station === b.st.nr);
    const frueher = s.filter((x) => x.station < b.st.nr);
    return [...gemischt(hier.filter((x) => !b.benutzteSaetze.has(x.id))), ...gemischt(frueher), ...gemischt(hier)];
  }

  satzluecke(b) {
    const modus = this.inh.einstellungText(b.st, "S7") ?? "gemischt";
    const n = Math.max(2, Math.min(4, b.lv.auswahl)) - (b.nr === 1 ? 1 : 0);
    for (const s of this.saetzeFuer(b)) {
      const woerter = s.woerter;
      const stellen = nichtNull(gemischt(indizes(woerter.length)).map((i) => {
        const rolle = s.rollenListe[i];
        if (rolle == null || rolle === "-") return null;
        const t = this.formtreffer(woerter[i]);
        if (!t) return null;
        const istVerb = VERB_SCHLUESSEL.includes(t.schluessel);
        const ok = modus === "kasus" ? !istVerb : modus === "numerus" ? istVerb || rolle === "S" : true;
        return ok ? [i, t] : null;
      }));
      if (!stellen.length) continue;
      const [i, t] = stellen[0];
      const richtig = woerter[i];
      const passend = VERB_SCHLUESSEL.includes(t.schluessel)
        ? Object.entries(t.formen).filter(([k]) => k !== "inf" || b.nr >= 2)
        : Object.entries(t.formen).filter(([k]) => NOMEN_SCHLUESSEL.includes(k));
      const falsche = eindeutig(passend.map(([, f]) => gross(f, richtig))
        .filter((f) => Pruefung.normLatein(f) !== Pruefung.normLatein(richtig)));
      if (!falsche.length) continue;
      const [optionen, r] = this.mitRichtiger(richtig, falsche, n);
      b.benutzteSaetze.add(s.id);
      if (t.vokId) b.benutzt.add(t.vokId);
      return aufgabe("S7", {
        satzId: s.id, woerterAnzeige: s.anzeigeWoerter, luecke: i, deutsch: s.de, vokId: t.vokId, optionen, richtig: r,
      });
    }
    return null;
  }

  vokIdsImSatz(s) {
    return eindeutig(nichtNull(s.woerter.map((w) => this.formtreffer(w)?.vokId ?? this.inh.vokabeln.find((v) =>
      Pruefung.normLatein(trimZ(v.form, "?!")) === Pruefung.normLatein(w) ||
      Pruefung.normLatein(trimZ(v.latein, "?!")) === Pruefung.normLatein(w))?.id)));
  }

  satzUebersetzen(b) {
    const s = this.saetzeFuer(b)[0];
    if (!s) return null;
    b.benutzteSaetze.add(s.id);
    const andere = gemischt(this.inh.saetze.filter((x) => x.station === s.station && x.id !== s.id).map((x) => x.de));
    const [optionen, richtig] = this.mitRichtiger(s.de, [...s.falsch, ...andere], Math.min(4, b.lv.auswahl));
    const woerter = this.vokIdsImSatz(s);
    if (b.nr < 3) return aufgabe("S8", { satzId: s.id, la: s.la, optionen, richtig, karten: [], loesungKarten: [], woerter });
    const loesung = s.de.replace(/[.!?]+$/, "").split(" ").filter((x) => x);
    let karten = gemischt(loesung);
    if (gleich(karten, loesung) && loesung.length > 1) karten = [...loesung].reverse();
    return aufgabe("S8", { satzId: s.id, la: s.la, optionen, richtig, karten, loesungKarten: loesung, woerter });
  }

  werIstDas(b) {
    const inh = this.inh;
    const n = b.nr + 2;
    const paare = gemischt(nichtNull(b.st.figuren.map((id) => {
      const f = inh.figur(id);
      const v = f && inh.vokabelZurFigur(f);
      return v ? [id, v] : null;
    }))).slice(0, n);
    if (paare.length < 2) return null;
    return aufgabe("S9", { figuren: paare.map((p) => p[0]), schilder: paare.map((p) => karte(p[1].latein, p[1].id)) });
  }

  anrede(b) {
    const inh = this.inh;
    const kandidaten = b.st.figuren.flatMap((id) => {
      const f = inh.figur(id);
      const l = [];
      const name = inh.nameZurFigur(id);
      if (name) l.push({ figur: id, anzeige: name.formen.nom_sg, formen: name.formen, vokId: null });
      const v = f && inh.vokabelZurFigur(f);
      if (v) l.push({ figur: id, anzeige: f.deutsch, formen: inh.nomenFormen(v.id), vokId: v.id });
      return l;
    }).filter((k) => "vok_sg" in k.formen);
    // Bevorzugt Anreden, bei denen sich die Form ändert (Aule!, Pūblī!, ave!)
    const anders = kandidaten.filter((k) => k.formen.vok_sg !== k.formen.nom_sg);
    let auswahl = zufall.int(3) > 0 ? anders : kandidaten;
    if (!auswahl.length) auswahl = kandidaten;
    const w = einer(auswahl);
    if (!w) return null;
    const richtig = `Salvē, ${w.formen.vok_sg}!`;
    const falsche = [...nichtNull([w.formen.nom_sg, w.formen.akk_sg]).map((x) => `Salvē, ${x}!`),
      ...(b.nr >= 2 && w.formen.nom_pl != null ? [`Salvēte, ${w.formen.nom_pl}!`] : [])];
    const [optionen, r] = this.mitRichtiger(richtig, falsche, Math.min(3, b.lv.auswahl));
    if (optionen.length < 2) return null;
    return aufgabe("S10", { figur: w.figur, wer: w.anzeige, optionen, richtig: r, vokId: w.vokId });
  }

  satzglieder(b) {
    let wunsch = this.inh.einstellungListe(b.st, "S11");
    if (!wunsch.length) wunsch = ["P", "S", "O"];
    if (b.nr < 3) wunsch = wunsch.filter((r) => r !== "O");
    for (const s of this.saetzeFuer(b)) {
      const rollen = s.rollenListe;
      const gesucht = wunsch.filter((r) => rollen.includes(r));
      if (!gesucht.includes("P") || (gesucht.length < 2 && s.versteckt == null)) continue;
      if (rollen.filter((r) => r === "P").length !== 1) continue;
      b.benutzteSaetze.add(s.id);
      return aufgabe("S11", { satzId: s.id, woerterAnzeige: s.anzeigeWoerter, rollen, gesucht, versteckt: s.versteckt, deutsch: s.de });
    }
    return null;
  }

  geschichte(b) {
    const r = b.st.raetsel;
    const saetze = r.saetze.map((id) => this.inh.satz(id));
    let mix = gemischt(indizes(saetze.length));
    if (gleich(mix, indizes(saetze.length))) mix = mix.reverse();
    return aufgabe("S12", { saetzeRichtig: saetze.map((s) => s.la), deutsch: saetze.map((s) => s.de), gemischt: mix, loesungswort: r.wort });
  }

  durcheinander(b) {
    const inh = this.inh;
    const maxLaenge = b.nr === 1 ? 6 : b.nr === 2 ? 8 : 10;
    const v = this.naechstesWort(b, (w) => {
      const x = trimZ(Pruefung.ohneAkzente(w.latein), "?!");
      return x.length >= 4 && x.length <= maxLaenge && /^\p{L}+$/u.test(x) && (b.nr < 2 || w.istSubstantiv || w.istVerb);
    });
    if (!v) return null;
    const wort = b.nr >= 2 && v.istSubstantiv ? einer(Object.values(inh.nomenFormen(v.id))) ?? v.latein : v.latein;
    const anzeige = trimZ(Pruefung.ohneAkzente(wort), "?!").toUpperCase();
    const buchstaben = [...anzeige];
    let mix = gemischt(buchstaben);
    for (let i = 0; i < 5; i++) if (gleich(mix, buchstaben)) mix = gemischt(buchstaben);
    const [optionen, richtig] = this.bedeutungsOptionen(v, b.lv.auswahl);
    return aufgabe("S13", { vokId: v.id, wort: anzeige, buchstaben: mix, optionen, richtig });
  }

  merkmal(v, m) {
    switch (m) {
      case "thema": return this.inh.sachgruppen.find((g) => g.woerter.includes(v.id))?.name ?? null;
      case "wortart": return v.istKleinesWort ? "klein" : v.wortart;
      case "genus": return v.genus;
      case "klasse": return v.klasse;
      default: return null;
    }
  }

  /** Unterscheidet Merkmal m den Irrläufer eindeutig von den drei anderen (die untereinander gleich sind)? */
  unterscheidet(m, karten, irr) {
    const werte = karten.map((v) => this.merkmal(v, m));
    const rest = werte.filter((_, i) => i !== irr);
    return eindeutig(rest).length === 1 && rest[0] != null && werte[irr] !== rest[0];
  }

  irrlaeufer(b) {
    const inh = this.inh;
    const e = inh.einstellungText(b.st, "S14");
    const modus = e === "bedeutung" ? "thema" : e === "konjugation" ? "klasse" : "wortart";
    for (let versuch = 0; versuch < 20; versuch++) {
      let drei, eins;
      if (modus === "thema") {
        const g = einer(inh.sachgruppen.filter((x) => x.woerter.length >= 3));
        if (!g) return null;
        drei = gemischt(g.woerter.map((id) => inh.vokabel(id))).slice(0, 3);
        const art = this.merkmal(drei[0], "wortart");
        eins = einer(inh.vokabeln.filter((v) => {
          const gv = this.merkmal(v, "thema");
          return gv != null && gv !== g.name && this.merkmal(v, "wortart") === art;
        }));
      } else if (modus === "klasse") {
        const k = einer(["a", "e", "kons"]);
        drei = gemischt(inh.vokabeln.filter((v) => v.istVerb && v.klasse === k)).slice(0, 3);
        eins = einer(inh.vokabeln.filter((v) => v.istVerb && v.klasse !== k && v.klasse !== "unreg"));
      } else {
        const art = einer(["s", "v"]);
        drei = this.woerter(b, 3, (v) => v.wortart === art);
        eins = this.woerter(b, 1, (v) => v.wortart !== art && !(art === "s" && v.istKleinesWort && zufall.bool()))[0];
      }
      if (!eins || drei.length < 3) continue;
      const karten = gemischt([...drei, eins]);
      const irr = karten.indexOf(eins);
      if (!this.unterscheidet(modus, karten, irr)) continue;
      const falscheGruende = Object.keys(GRUND).filter((g) => g !== modus && !this.unterscheidet(g, karten, irr));
      const [gruende, r] = this.mitRichtiger(GRUND[modus], falscheGruende.map((g) => GRUND[g]), 3);
      return aufgabe("S14", { karten: karten.map((v) => karte(v.latein, v.id)), irrlaeufer: irr, gruende, richtigerGrund: r });
    }
    return null;
  }

  kleineWoerter(b) {
    const klein = this.woerter(b, 4 + b.nr, (v) => v.istKleinesWort);
    const grossW = this.woerter(b, 4 + b.nr, (v) => v.istSubstantiv || v.istVerb);
    const karten = gemischt([...klein.map((v) => [karte(v.latein, v.id), true]), ...grossW.map((v) => [karte(v.form, v.id), false])]);
    return aufgabe("S15", {
      karten: karten.map((k) => k[0]), klein: karten.map((k) => k[1]), sekunden: b.nr === 1 ? null : b.nr === 2 ? 45 : 30,
    });
  }

  baukasten(b) {
    const inh = this.inh;
    let ziele = inh.einstellungListe(b.st, "S17");
    if (!ziele.length) ziele = ["sg3", "pl3"];
    // Level I ohne Bindevokal (nur a- und e-Konjugation)
    const v = this.naechstesWort(b, (w) => this.verbMitBaukasten(w) && (b.nr >= 2 || w.klasse === "a" || w.klasse === "e"));
    if (!v) return null;
    const z = einer(ziele);
    const f = inh.verbFormen(v.id)[z];
    const andere = eindeutig(gemischt(inh.vokabeln.filter((w) => w.id !== v.id && this.verbMitBaukasten(w)))
      .map((w) => inh.verbFormen(w.id)[z].stamm).filter((s) => s !== f.stamm));
    const staemme = gemischt([f.stamm, ...andere.slice(0, b.nr)]);
    const bindevokale = b.nr === 1 ? [""] : ["", "i", "u", "e"];
    const endungen = ziele.includes("inf") ? ["t", "nt", "re"] : ["t", "nt"];
    const zielDeutsch = v.deutschFormen[z] ?? v.akzeptiert[0];
    return aufgabe("S17", {
      vokId: v.id, ziel: z, zielDeutsch, staemme, bindevokale, endungen,
      richtigStamm: f.stamm, richtigBv: f.bv ?? "", richtigEndung: f.endung,
    });
  }

  /** S18: Latein mit der Tastatur schreiben. Je höher das Level, desto öfter eine Form statt der Grundform. */
  lateinSchreiben(b) {
    const formAnteil = b.nr === 1 ? 0 : b.nr === 2 ? 1 : 2;  // von 3
    if (zufall.int(3) < formAnteil) {
      const f = this.formSchreiben(b);
      if (f) return f;
    }
    const v = this.naechstesWort(b, (w) => (w.istSubstantiv || w.istVerb || b.nr >= 2) &&
      schreibbar(Pruefung.ohneAkzente(w.latein), 4 + 3 * b.nr) && this.deutschEindeutig(w));
    if (!v) return null;
    const hilfe = v.istSubstantiv ? "Substantiv, Nominativ Singular" + (v.nurPlural ? " (nur Plural)" : "")
      : v.istVerb ? "Verb, Infinitiv" : "kleines Wort";
    return aufgabe("S18", { vokId: v.id, art: "vokabel", deutsch: this.kurzDeutsch(v), hilfe, loesung: v.latein, grundform: null, ziel: null });
  }

  formSchreiben(b) {
    const inh = this.inh;
    let nomenZiele = inh.einstellungListe(b.st, "S3");
    if (!nomenZiele.length) nomenZiele = NOMEN_SCHLUESSEL;
    const v = this.naechstesWort(b, (w) => (w.istSubstantiv && Object.keys(inh.nomenFormen(w.id)).some((k) => nomenZiele.includes(k))) ||
      (this.verbMitBaukasten(w) && (b.nr >= 3 || w.klasse === "a" || w.klasse === "e")));
    if (!v) return null;
    const formen = v.istSubstantiv
      ? Object.fromEntries(Object.entries(inh.nomenFormen(v.id)).filter(([k]) => nomenZiele.includes(k)))
      : Object.fromEntries(Object.entries(inh.verbFormen(v.id)).map(([k, f]) => [k, f.form]).filter(([k]) => b.nr >= 3 || k !== "inf"));
    const anders = Object.keys(formen).filter((k) => Pruefung.normLatein(formen[k]) !== Pruefung.normLatein(v.latein));
    const ziel = einer(anders.length ? anders : Object.keys(formen));
    return aufgabe("S18", {
      vokId: v.id, art: "form", deutsch: this.kurzDeutsch(v), hilfe: `${WORTART[v.wortart]}: ${Bezeichnung.FORM[ziel]}`,
      loesung: formen[ziel], grundform: v.latein, ziel,
    });
  }
}

// ---------------------------------------------------------------- Runde
//
// Eine laufende Runde. Unveränderlich: jede Aktion liefert eine neue Runde, die gespeichert wird, damit sie nach
// Pause oder Neuladen genau so weitergeht. Gewertet wird der erste Versuch. Falsch beantwortete Aufgaben kommen am
// Ende noch einmal (zählen dann nicht mehr). Nachschlagen kostet in Level I nichts, in Level II/III zählt die Aufgabe
// dann nicht als richtig und kommt am Ende ebenfalls noch einmal.

const vereinigt = (a, b) => eindeutig([...a, ...b]);

export const Runde = {
  neu(id, station, level, aufgaben, frei = null, lektion = null) {
    return {
      id, station, level, aufgaben, folge: indizes(aufgaben.length), pos: 0, wertung: aufgaben.map(() => null),
      nachgeschlagen: [], falscheWoerter: [], richtigeWoerter: [], nachgeschlageneWoerter: [], frei, lektion,
    };
  },
  istFrei: (r) => r.frei != null,
  anzahl: (r) => r.aufgaben.length,
  fertig: (r) => r.pos >= r.folge.length,
  aktuellerIndex: (r) => r.folge[r.pos] ?? null,
  aktuelle: (r) => { const i = Runde.aktuellerIndex(r); return i == null ? null : r.aufgaben[i]; },
  /** true, wenn die aktuelle Aufgabe eine Wiederholung ist (zählt nicht). */
  istWiederholung: (r) => r.pos >= r.aufgaben.length,
  richtig: (r) => r.wertung.filter((w) => w === true).length,
  prozent: (r) => r.aufgaben.length ? Math.trunc(Runde.richtig(r) * 100 / r.aufgaben.length) : 0,
  /** Fehler zum Merken („Das merkst du dir“). */
  fehler: (r) => r.aufgaben.filter((_, i) => r.wertung[i] === false),

  /** Notausgang in die Bibliothek bei der aktuellen Aufgabe. */
  nachschlagen(r) {
    const i = Runde.aktuellerIndex(r);
    if (i == null) return r;
    return { ...r, nachgeschlagen: vereinigt(r.nachgeschlagen, [i]), nachgeschlageneWoerter: vereinigt(r.nachgeschlageneWoerter, r.aufgaben[i].woerter) };
  },

  /**
   * Antwort auf die aktuelle Aufgabe.
   * falsche: bei Aufgaben mit mehreren Wörtern die falsch zugeordneten (null = alle Wörter der Aufgabe).
   */
  antworten(r, richtigBeantwortet, nachschlagenKostet, falsche = null) {
    const i = Runde.aktuellerIndex(r);
    if (i == null) return r;
    const a = r.aufgaben[i];
    if (r.wertung[i] != null) return { ...r, pos: r.pos + 1 };
    const gewertet = richtigBeantwortet && !(nachschlagenKostet && r.nachgeschlagen.includes(i));
    const falschHier = richtigBeantwortet ? [] : falsche != null ? eindeutig(falsche) : eindeutig(a.woerter);
    const ohneFalsche = eindeutig(a.woerter).filter((w) => !falschHier.includes(w));
    const richtigHier = gewertet || falsche != null ? ohneFalsche : [];
    const wertung = [...r.wertung];
    wertung[i] = gewertet;
    return {
      ...r, pos: r.pos + 1, wertung,
      folge: gewertet ? r.folge : [...r.folge, i],
      falscheWoerter: vereinigt(r.falscheWoerter, falschHier),
      richtigeWoerter: vereinigt(r.richtigeWoerter, richtigHier),
    };
  },
};

/** Sterne (0–3) aus dem Prozentsatz und den Schwellen des Levels, z. B. [40, 60, 85]. */
export function sterneAus(prozent, schwellen) { return schwellen.filter((s) => prozent >= s).length; }

// ---------------------------------------------------------------- Sprechen

const ABKUERZUNGEN = [
  ["Nom.", "Nominativ"], ["Akk.", "Akkusativ"], ["Vok.", "Vokativ"], ["Sg.", "Singular"], ["Pl.", "Plural"],
  ["3. P.", "dritte Person"], ["etw.", "etwas"], ["z. B.", "zum Beispiel"],
];

/** Texte zum Vorlesen und Lösungstexte nach einer falschen Antwort. Latein wird nur vorgelesen, nie gesprochen eingegeben. */
export const Sprechen = {
  /** Lateinisch so umschreiben, dass eine deutsche Stimme es ungefähr wie im Unterricht ausspricht. */
  latein(s) {
    let t = Pruefung.ohneAkzente(s);
    const ersetzungen = [
      [/ae/g, "ä"], [/Ae/g, "Ä"], [/oe/g, "ö"], [/qu/g, "kw"], [/Qu/g, "Kw"], [/c/g, "k"], [/C/g, "K"],
      [/v/g, "w"], [/V/g, "W"], [/y/g, "ü"], [/ei(?=[aeiou])/g, "ej"], [/_+/g, ""],
    ];
    for (const [r, e] of ersetzungen) t = t.replace(r, e);
    return t;
  },

  /** Deutschen Text vorlesbar machen (Abkürzungen, Markierungen). */
  deutsch(s) {
    let t = s.replaceAll("_", "").replaceAll("*", "");
    for (const [k, l] of ABKUERZUNGEN) t = t.replaceAll(k, l);
    return t.replaceAll("→", ",").replaceAll("–", ",").replaceAll("…", ",");
  },

  /** Was beim Erscheinen einer Aufgabe vorgelesen wird (nur das Lateinische). */
  aufgabe(a) {
    switch (a.spielform) {
      case "S1": return Sprechen.latein(a.latein);
      case "S7": return Sprechen.latein(a.woerterAnzeige.map((w, i) => i === a.luecke ? "…" : w).join(" "));
      case "S8": return Sprechen.latein(a.la);
      case "S5": return Sprechen.latein(a.form);
      case "S11": return Sprechen.latein(a.woerterAnzeige.join(" "));
      default: return null;
    }
  },

  /** Kurzer Lösungstext nach einer falschen Antwort (zum Anzeigen). */
  loesung(a) {
    switch (a.spielform) {
      case "S1": return `${a.latein} = ${a.optionen[a.richtig]}`;
      case "S2": case "S16": return a.paare.map((p) => `${p.latein} = ${p.deutsch}`).join(" · ");
      case "S3": return `${a.stamm}${a.richtige[0]} (${Bezeichnung.KURZ[a.ziel]})`;
      case "S4": return a.ziele.map((z) => z.stamm + z.richtig).join(" · ");
      case "S5": return a.loesungen.map((l) => a.merkmale.map((m) => l[m] ?? "").join(" ")).join(" oder ");
      case "S6": return a.koerbe.map((name, k) =>
        `${name}: ` + a.karten.filter((_, i) => a.loesung[i] === k).map((x) => x.text).join(", ")).join(" · ");
      case "S7": return a.woerterAnzeige.map((w, i) => i === a.luecke ? a.optionen[a.richtig] + (w.match(/[^\p{L}]*$/u)?.[0] ?? "") : w).join(" ");
      case "S8": return a.optionen[a.richtig];
      case "S9": return "von links: " + a.schilder.map((s) => s.text).join(", ");
      case "S10": return a.optionen[a.richtig];
      case "S11": return a.gesucht.map((r) => `${Bezeichnung.ROLLE[r]}: ` +
        a.woerterAnzeige.filter((_, i) => a.rollen[i] === r).map((w) => trimZ(w, ",.!?:")).join(" ")).join(" · ") +
        (a.versteckt ? ` · Subjekt steckt in der Endung: ${a.versteckt}` : "");
      case "S12": return a.loesungswort;
      case "S13": return `${a.wort.toLowerCase()} = ${a.optionen[a.richtig]}`;
      case "S14": return `${a.karten[a.irrlaeufer].text}: ${a.gruende[a.richtigerGrund]}`;
      case "S15": return a.karten.filter((_, i) => a.klein[i]).map((k) => k.text).join(", ");
      case "S17": return `${a.richtigStamm}${a.richtigBv}${a.richtigEndung} = ${a.zielDeutsch}`;
      case "S18": return a.loesung;
      default: return "";
    }
  },
};
