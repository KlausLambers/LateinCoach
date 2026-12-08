// Start, Parcours (Villa), Station und Ergebnis (entspricht ui/Seiten.kt).

import { Fortschritt, aufstiegsText, MEMORY_MIN, MEMORY_MAX, MEMORY_SCHRITT } from "../fortschritt.js";
import { memoryZeit } from "../logik.js";
import { Runde, Sprechen, freiName } from "../logik.js";
import { vorleser } from "./vorlesen.js";
import { markdown, zeitText } from "../protokoll.js";
import {
  FARBEN, ROEMISCH, dialog, figur, h, kachel, knopf, kopfZeile, levelFarbe, markiert, sterneZeile,
} from "./gemeinsam.js";

export function render(ziel, seite, ctx) {
  switch (seite.name) {
    case "start": return start(ziel, ctx);
    case "parcours": return parcours(ziel, ctx);
    case "station": return station(ziel, seite, ctx);
    case "ergebnis": return ergebnis(ziel, seite, ctx);
  }
}

// ---------------------------------------------------------------- Start

function start(ziel, ctx) {
  const { inh, f, nav } = ctx;
  const stand = f.stand;
  const lv = stand.aktuellesLevel;
  const level = inh.levelNr(lv);
  const r = stand.offeneRunde;
  const schwach = Object.keys(stand.schwach).length;
  ziel.append(h("div", { class: "seite start" },
    h("div", { class: "start-bild" }, figur("latein-app-icon.svg", { alt: "Die Familie" })),
    h("div", { class: "start-inhalt" },
      h("h1", { class: "display-small", style: { color: FARBEN.terrakottaDunkel } }, "Salvē, Franzi!"),
      h("p", { class: "body-large" }, "Willkommen in der Villa der Cornēliī."),
      h("div", { style: { height: "16px" } }),
      r ? kachel("Weiter so!",
        (r.frei ? `Dein freies Üben (${freiName(r.frei)})` : `Deine Runde im ${inh.station(r.station).titel}`) +
        ` wartet (${r.pos} von ${r.folge.length}).`,
        FARBEN.gold, () => { nav.zu(r.frei ? { name: "frei" } : { name: "parcours" }); nav.zu({ name: "runde" }); }) : null,
      kachel("Parcours", `Level ${ROEMISCH[lv - 1]} · ${level.name} · ${f.summeSterne(lv)} / ${f.maxSterne()} ★`,
        levelFarbe(lv), () => nav.zu({ name: "parcours" })),
      kachel("Bibliothek", "Lernkarten, Grammatik, Geschichte, Übungen", FARBEN.blau,
        () => nav.zu({ name: "bibliothek", bib: { art: "uebersicht" }, schliessenText: "Start", tiefe: 1 })),
      kachel("Freies Üben", "Jede Spielform einzeln und deine schwierigen Wörter", FARBEN.terrakotta, () => nav.zu({ name: "frei" })),
      schwach > 0 ? h("p", { class: "body-medium hell", style: { marginTop: "8px" } },
        schwach === 1 ? "1 Wort wackelt noch – das üben wir zusammen." : `${schwach} Wörter wackeln noch – die üben wir zusammen.`) : null,
      knopf("Für Eltern", () => elternDialog(ctx), "text hell"))));
}

function elternDialog(ctx) {
  const { inh, f, nav } = ctx;
  const feld = h("input", { type: "password", autocomplete: "off", "aria-label": "Elternpasswort" });
  const inhalt = h("div", { class: "spalte" }, h("p", null, "Bitte das Elternpasswort eingeben."), feld);
  let schliessen = null;
  const oeffnen = async () => {
    if (!(await Fortschritt.passwortRichtig(feld.value))) { feld.value = ""; feld.focus(); return; }
    schliessen();
    elternBereich(ctx);
  };
  feld.addEventListener("keydown", (e) => { if (e.key === "Enter") oeffnen(); });
  schliessen = dialog({
    titel: "Für Eltern", inhalt,
    knoepfe: [{ text: "Abbrechen" }, { text: "Öffnen", aktion: oeffnen, offenLassen: true }],
  });
  setTimeout(() => feld.focus(), 50);
}

function elternBereich(ctx) {
  const { inh, f, nav } = ctx;
  const inhalt = h("div", { class: "spalte" });
  const fragen = (text, tun) => dialog({
    inhalt: h("p", { class: "body-large" }, text),
    knoepfe: [{ text: "Abbrechen" }, { text: "Ja, zurücksetzen", aktion: () => { tun(); zeichnen(); } }],
  });
  const meldung = h("p", { class: "body-small hell" });
  const prozent = () => f.stand.memoryProzent ?? 100;
  const zeichnen = () => {
    meldung.textContent = "";
    inhalt.replaceChildren(
      h("b", null, "Level freigeben"),
      h("div", { class: "umbruch" }, inh.level.slice(1).map((l) =>
        knopf(`Level ${ROEMISCH[l.nr - 1]}`, () => { f.elternFreigeben(l.nr); zeichnen(); }, "umriss klein", { disabled: f.levelOffen(l.nr) }))),
      h("b", null, "Zeit fürs Memory"),
      h("div", { class: "umbruch" },
        knopf(`– ${MEMORY_SCHRITT} %`, () => { f.memoryProzentSetzen(prozent() - MEMORY_SCHRITT); zeichnen(); }, "umriss klein",
          { disabled: prozent() <= MEMORY_MIN }),
        h("span", { class: "body-large" }, prozent() === 100 ? "normal" : prozent() > 100 ? `+${prozent() - 100} %` : `–${100 - prozent()} %`),
        knopf(`+ ${MEMORY_SCHRITT} %`, () => { f.memoryProzentSetzen(prozent() + MEMORY_SCHRITT); zeichnen(); }, "umriss klein",
          { disabled: prozent() >= MEMORY_MAX })),
      h("p", { class: "body-medium" }, `8 Karten: ${memoryZeit(4, prozent())} s · 12 Karten: ${memoryZeit(6, prozent())} s`),
      h("b", null, "Fehlerprotokoll"),
      h("p", { class: "body-medium" }, (f.stand.fehler ?? []).length
        ? `${f.stand.fehler.length === 1 ? "1 falsche Antwort" : `${f.stand.fehler.length} falsche Antworten`} gesammelt. Als Datei an Claude geben und fragen, was noch geübt werden muss.`
        : "Noch keine falschen Antworten gesammelt."),
      h("div", { class: "umbruch" },
        knopf("Teilen", () => protokollTeilen(inh, f), "umriss klein", { disabled: !(f.stand.fehler ?? []).length }),
        knopf("Herunterladen", () => protokollLaden(inh, f), "umriss klein", { disabled: !(f.stand.fehler ?? []).length }),
        knopf("Kopieren", async () => {
          try { await navigator.clipboard.writeText(markdown(inh, f.stand.fehler)); meldung.textContent = "Kopiert."; }
          catch (e) { meldung.textContent = "Kopieren ging nicht – bitte „Herunterladen“ nehmen."; }
        }, "umriss klein", { disabled: !(f.stand.fehler ?? []).length }),
        knopf("Leeren", () => dialog({
          inhalt: h("p", { class: "body-large" }, "Fehlerprotokoll wirklich leeren?"),
          knoepfe: [{ text: "Abbrechen" }, { text: "Ja, leeren", aktion: () => { f.fehlerLeeren(); zeichnen(); } }],
        }), "umriss klein", { disabled: !(f.stand.fehler ?? []).length })),
      meldung,
      h("b", null, "Zurücksetzen"),
      h("div", { class: "umbruch" }, inh.level.map((l) =>
        knopf(`Level ${ROEMISCH[l.nr - 1]}`, () => fragen(
          `Level ${ROEMISCH[l.nr - 1]} wirklich zurücksetzen? Sterne dieses Levels und die Liste der schwierigen Wörter werden gelöscht.`,
          () => f.zuruecksetzen(l.nr)), "umriss klein"))),
      h("div", null, knopf("Alles", () => fragen("Wirklich alles zurücksetzen?", () => f.allesZuruecksetzen()), "umriss klein")));
  };
  zeichnen();
  dialog({ titel: "Für Eltern", inhalt, knoepfe: [{ text: "Fertig" }], beiSchliessen: () => nav.neuZeichnen() });
}

/** Dateiname wie „fehlerprotokoll-franzi-2026-12-07.md“. */
const protokollName = () => `fehlerprotokoll-franzi-${zeitText().split(" ")[0]}.md`;

function protokollLaden(inh, f) {
  const url = URL.createObjectURL(new Blob([markdown(inh, f.stand.fehler)], { type: "text/markdown" }));
  const a = h("a", { href: url, download: protokollName() });
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 10000);
}

/** Über das Teilen-Menü (iPad: z. B. an die Claude-App, Dateien, Mail); sonst herunterladen. */
async function protokollTeilen(inh, f) {
  const text = markdown(inh, f.stand.fehler);
  const datei = new File([text], protokollName(), { type: "text/markdown" });
  try {
    if (navigator.canShare?.({ files: [datei] })) await navigator.share({ files: [datei], title: "Fehlerprotokoll" });
    else if (navigator.share) await navigator.share({ title: "Fehlerprotokoll", text });
    else protokollLaden(inh, f);
  } catch (e) { /* abgebrochen */ }
}

// ---------------------------------------------------------------- Parcours

/** Lage der Stationen auf villa.svg (viewBox 1200 × 900), wie in grafik/villa/make_villa.py. */
const STATION_ORT = [[600, 690], [600, 255], [920, 195], [960, 430], [600, 460], [240, 500]];

function parcours(ziel, ctx) {
  const { inh, f, nav } = ctx;
  const lv = f.stand.aktuellesLevel;
  const levelKnoepfe = inh.level.map((l) => {
    const offen = f.levelOffen(l.nr);
    const gewaehlt = lv === l.nr;
    return h("button", {
      class: "chip", disabled: !offen,
      style: gewaehlt ? { background: levelFarbe(l.nr), borderColor: levelFarbe(l.nr), color: "#fff" }
        : offen ? { background: FARBEN.sand, borderColor: levelFarbe(l.nr) } : null,
      onclick: () => { f.levelWaehlen(l.nr); nav.neuZeichnen(); },
    }, (offen ? "" : "🔒 ") + `${ROEMISCH[l.nr - 1]} · ${l.name}`);
  });
  const karte = h("div", { class: "villa" }, figur("villa.svg", { alt: "Plan der Villa", class: "villa-bild" }));
  for (const st of inh.stationen) {
    const [x, y] = STATION_ORT[st.nr - 1];
    const offen = f.stationOffen(lv, st.nr);
    const sterne = f.sterne(lv, st.nr);
    const naechste = offen && sterne === 0;
    karte.append(h("button", {
      class: "villa-station", disabled: !offen, "aria-label": `Station ${st.nr}: ${st.titel}`,
      style: { left: `${(x / 1200) * 100}%`, top: `${(y / 900) * 100}%` },
      onclick: () => nav.zu({ name: "station", nr: st.nr }),
    },
    h("span", {
      class: "villa-kreis" + (naechste ? " puls" : ""),
      style: { background: offen ? levelFarbe(lv) : FARBEN.gesperrt, borderColor: offen ? FARBEN.gold : FARBEN.braunHell },
    }, offen ? String(st.nr) : "🔒"),
    offen ? h("span", { class: "villa-sterne" }, sterneZeile(sterne, 3, 16)) : null));
  }
  ziel.append(h("div", { class: "seite" },
    kopfZeile("Start", () => nav.zurueck(), "Domus Cornēliōrum", h("div", { class: "umbruch" }, levelKnoepfe)),
    h("p", { class: "body-medium hell", style: { padding: "0 12px" } }, inh.levelNr(lv).text + "  " + aufstiegsText(inh, f, lv)),
    h("div", { class: "villa-rahmen" }, karte)));
}

// ---------------------------------------------------------------- Station

function station(ziel, seite, ctx) {
  const { inh, f, nav } = ctx;
  const stand = f.stand;
  const st = inh.station(seite.nr);
  const lv = inh.levelNr(stand.aktuellesLevel);
  const offen = stand.offeneRunde && !Runde.istFrei(stand.offeneRunde) &&
    stand.offeneRunde.station === st.nr && stand.offeneRunde.level === lv.nr ? stand.offeneRunde : null;
  const los = () => offen ? nav.zu({ name: "runde" }) : ctx.starte(st.nr);
  ziel.append(h("div", { class: "seite station" },
    h("div", { class: "station-bild" },
      knopf("‹ Villa", () => nav.zurueck(), "text title-medium"),
      figur(st.gastgeber, { alt: inh.figur(st.gastgeber)?.name ?? "", class: "station-gast" }),
      h("div", { class: "station-figuren" },
        st.figuren.filter((x) => x !== st.gastgeber).slice(0, 5).map((x) => figur(x, { class: "station-klein" })))),
    h("div", { class: "station-text spalte" },
      h("h1", { class: "display-small akzent" }, st.titel),
      h("p", { class: "title-medium" }, st.untertitel),
      h("p", { class: "body-large", style: { marginTop: "12px" } }, markiert(st.szene)),
      vorleser.bereit ? h("div", null, knopf("🔊 Vorlesen", () => vorleser.sprich(Sprechen.deutsch(st.szene)), "text")) : null,
      lv.tippVorab ? h("div", { class: "flaeche", style: { margin: "12px 0" } },
        h("p", { class: "title-medium", style: { color: FARBEN.terrakottaDunkel } }, "Tipp"),
        h("p", { class: "body-medium" }, markiert(st.tipp))) : null,
      knopf(offen ? "Weiter geht's" : "Los geht's!", los, "gross", { style: { marginTop: "12px" } }),
      h("p", { class: "body-small hell" }, `${lv.runde} Aufgaben · Level ${ROEMISCH[lv.nr - 1]} (${lv.name})`),
      knopf("📖 Erst nachlesen",
        () => nav.zu({ name: "bibliothek", bib: { art: "zurStation", nr: st.nr }, schliessenText: "Station", tiefe: 1 }),
        "umriss blau title-medium", { style: { marginTop: "12px", width: "100%", borderRadius: "20px" } }))));
}

// ---------------------------------------------------------------- Ergebnis

const JUBEL = ["avus-firmus", "mater-valeria", "filia-cornelia", "catella-issa", "filius-faustus", "pater-priscus"];

function ergebnis(ziel, seite, ctx) {
  const { inh, nav } = ctx;
  const runde = seite.runde, a = seite.abschluss;
  const frei = Runde.istFrei(runde);
  const fehler = Runde.fehler(runde);
  const text = a.sterne === 3 ? "Optimē! Super gemacht!" : a.sterne === 2 ? "Bene! Richtig gut!"
    : a.sterne === 1 ? (frei ? "Geschafft! Weiter so!" : "Geschafft! Die nächste Station ist offen.")
      : "Fast! Versuch es gleich noch einmal.";
  const naechstes = a.neuesLevelFrei ? inh.levelNr(runde.level + 1) : null;
  ziel.append(h("div", { class: "seite ergebnis mitte" },
    h("h1", { class: "headline-medium akzent" }, frei ? "Freies Üben: " + freiName(runde.frei) : inh.station(runde.station).titel),
    sterneZeile(a.sterne, 3, 64),
    h("p", { class: "headline-small" }, text),
    h("p", { class: "body-large" }, `${Runde.richtig(runde)} von ${Runde.anzahl(runde)} beim ersten Versuch richtig (${a.prozent} %)`),
    a.sterne > 0 ? h("div", { class: "jubel" }, JUBEL.map((x, i) =>
      figur(x, { style: { animation: `hops ${380 + i * 60}ms linear infinite alternate` } }))) : null,
    naechstes ? h("div", { class: "flaeche", style: { background: FARBEN.gold, margin: "8px" } },
      h("p", { class: "title-medium" }, `Neues Level frei: ${naechstes.name}! ${naechstes.text}`)) : null,
    fehler.length ? h("div", { class: "merken" },
      h("h2", { class: "title-large", style: { marginTop: "12px" } }, "Das merkst du dir"),
      fehler.map((x) => h("p", { class: "body-large" }, "• " + Sprechen.loesung(x)))) : null,
    h("div", { class: "zeile", style: { justifyContent: "center", gap: "16px", marginTop: "16px" } },
      knopf("Nochmal", () => runde.frei ? ctx.starteFrei(runde.frei, runde.lektion, true) : ctx.starte(runde.station, true), "umriss"),
      knopf(frei ? "Zur Auswahl" : "Zur Villa", () => nav.bis((s) => s.name === (frei ? "frei" : "parcours"))))));
}
