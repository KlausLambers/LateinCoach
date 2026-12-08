// Die Bibliothek zum Aufschlauen (entspricht ui/Bibliothek.kt): keine Sterne, keine Prüfung.
// Zwei Arten, sie zu öffnen:
//  - render(): als ganze Seite (vom Start oder von einer Station); jede Unterseite ist ein eigener
//    Eintrag in der Navigation (Browser-Verlauf, Wischen zurück auf dem iPad).
//  - bibliothekDialog(): als Notausgang über einer laufenden Aufgabe („Nachschlagen“), mit eigenem
//    Seitenstapel im Overlay und einer Scrollposition je Stapeleintrag.
//
// BibSeite: {art:"uebersicht"} | {art:"karten", titel, ids} | {art:"kapitel", id} | {art:"geschichte", station}
//         | {art:"uebungen"} | {art:"familie"} | {art:"zurStation", nr} | {art:"nachschlagen", woerter, kapitel}
// Latein wird hier nur gelesen und vorgelesen, nie eingegeben.

import { h, FARBEN, markiert, figur, pfeil, knopf, dialog, neu } from "./gemeinsam.js";
import { vorleser } from "./vorlesen.js";
import { Sprechen, Bezeichnung, gemischt } from "../logik.js";
import { trimZ } from "../inhalte.js";

/** Sachkapitel (Rom, familia) stehen nicht unter „Grammatik“, sondern unter „Lesen und entdecken“. */
const SACHKAPITEL = new Set(["k-familia", "k-sklaven", "k-wohnen", "k-lehnwoerter"]);

const UEBERSICHT = { art: "uebersicht" };

/** Wert als Text (wie s() in Bibliothek.kt: null → ""). */
const s = (x) => (x == null ? "" : String(x));
/** Liste oder leer. */
const liste = (x) => (Array.isArray(x) ? x : []);
/** Objekt oder leer. */
const obj = (x) => (x && typeof x === "object" && !Array.isArray(x) ? x : {});

// ================================================================ Ganze Seite

/**
 * Bibliothek als ganze Seite. seite = { name: "bibliothek", bib, schliessenText, tiefe }.
 * ctx = { inh, f, nav } mit nav.zu, nav.zurueck, nav.bis, nav.neuZeichnen.
 */
export function render(ziel, seite, ctx) {
  const { inh, f, nav } = ctx;
  const tiefe = seite.tiefe ?? 0;
  // Womit die Bibliothek geöffnet wurde (für „Alle Bücher“), wird an die Unterseiten weitergegeben
  const startArt = seite.startArt ?? seite.bib.art;
  const zu = (bib) => nav.zu({ name: "bibliothek", bib, schliessenText: seite.schliessenText, tiefe: tiefe + 1, startArt });

  const kopf = bibKopf({
    zurueckText: tiefe > 0 ? "Zurück" : seite.schliessenText,
    zurueck: () => nav.zurueck(),
    alleBuecher: tiefe > 0 && startArt !== "uebersicht" && seite.bib.art !== "uebersicht" ? () => zu(UEBERSICHT) : null,
    // Ab der zweiten Seite: direkt dorthin zurück, wo die Bibliothek geöffnet wurde
    schliessen: tiefe > 0 ? { text: seite.schliessenText, aktion: () => nav.bis((x) => x.name !== "bibliothek") } : null,
  });
  ziel.append(h("div", { class: "seite bib" }, kopf, seitenInhalt(seite.bib, { inh, f, zu })));
}

// ================================================================ Overlay (Nachschlagen)

/**
 * Bibliothek als fast bildschirmfüllende Ebene über einer Aufgabe. Eigener Seitenstapel ohne Browser-Verlauf.
 * @return Funktion zum Schließen
 */
export function bibliothekDialog(ctx, start, schliessenText, beiSchliessen) {
  const { inh, f } = ctx;
  const stapel = [{ bib: start, scroll: 0 }];
  const kopfPlatz = h("div", null);
  const scroller = h("div", { class: "bib-dialog-inhalt" });
  let schliessen = () => {};

  function zeichnen(scroll) {
    const oben = stapel[stapel.length - 1].bib;
    neu(kopfPlatz, bibKopf({
      zurueckText: stapel.length > 1 ? "Zurück" : null,
      zurueck,
      alleBuecher: stapel.length > 1 && stapel[0].bib.art !== "uebersicht" && oben.art !== "uebersicht" ? () => zu(UEBERSICHT) : null,
      schliessen: { text: schliessenText, aktion: () => schliessen() },
    }));
    neu(scroller, seitenInhalt(oben, { inh, f, zu }));
    scroller.scrollTop = scroll;
    // Bilder können die Höhe noch ändern: nach dem Zeichnen noch einmal setzen
    if (scroll > 0) requestAnimationFrame(() => { scroller.scrollTop = scroll; });
  }
  function zu(bib) {
    stapel[stapel.length - 1].scroll = scroller.scrollTop;
    stapel.push({ bib, scroll: 0 });
    zeichnen(0);
  }
  function zurueck() {
    if (stapel.length > 1) { stapel.pop(); zeichnen(stapel[stapel.length - 1].scroll); } else schliessen();
  }
  const taste = (e) => { if (e.key === "Escape") { e.preventDefault(); zurueck(); } };
  document.addEventListener("keydown", taste);

  schliessen = dialog({
    breit: true, hintergrundSchliesst: false,
    inhalt: h("div", { class: "bib-dialog" }, kopfPlatz, scroller),
    beiSchliessen: () => { document.removeEventListener("keydown", taste); beiSchliessen?.(); },
  });
  zeichnen(0);
  return () => schliessen();
}

// ================================================================ Kopf und Seitenwahl

function bibKopf({ zurueckText, zurueck, alleBuecher, schliessen }) {
  return h("header", { class: "bib-kopf" },
    zurueckText ? knopf("‹ " + zurueckText, zurueck, "text title-medium") : null,
    h("h1", { class: "headline-small" }, "📖 Bibliothek"),
    alleBuecher ? knopf("Alle Bücher", alleBuecher, "text") : null,
    schliessen ? knopf(schliessen.text, schliessen.aktion, "bib-schliessen") : null);
}

/** Inhalt einer Bibliotheksseite. c = { inh, f, zu }. */
function seitenInhalt(bib, c) {
  let teile;
  switch (bib.art) {
    case "uebersicht": teile = uebersicht(c); break;
    case "karten": teile = lernkartenSeite(c, bib); break;
    case "kapitel": teile = kapitelSeite(c, bib.id); break;
    case "geschichte": teile = geschichteSeite(c, bib.station ?? null); break;
    case "uebungen": teile = uebungenSeite(c); break;
    case "familie": teile = familieSeite(c); break;
    case "zurStation": teile = zurStationSeite(c, bib.nr); break;
    case "nachschlagen": teile = nachschlagenSeite(c, bib); break;
    default: teile = [fliesstext("Diese Seite gibt es nicht.")];
  }
  return h("div", { class: "bib-inhalt" }, teile);
}

// ================================================================ Bausteine

function ueberschrift(text, farbe = FARBEN.braun) {
  return h("h2", { class: "headline-small bib-ueberschrift", style: { color: farbe } }, text);
}

function titel(text, farbe) {
  return h("h2", { class: "headline-medium bib-titel", style: { color: farbe } }, text);
}

function fliesstext(text) {
  return h("p", { class: "body-large bib-text" }, markiert(s(text)));
}

/** Kleine Zeile (bodySmall in der App, hier wegen der Lesbarkeit 18 px). */
function klein(inhalt, farbe = null) {
  return h("p", { class: "bib-klein", style: farbe ? { color: farbe } : null }, inhalt);
}

/** Kachel in einem Raster: Titel und eine kleine Zeile darunter. */
function buchKachel(titelText, text, farbe, klick) {
  return h("button", { class: "bib-kachel", style: { background: farbe }, onclick: klick },
    h("span", { class: "bib-kachel-titel" }, titelText),
    h("span", { class: "bib-kachel-text" }, text));
}

/** Eine Zeile zum Antippen (Kapitel in einer Liste). */
function zeile(titelText, kleinText, klick) {
  return h("button", { class: "bib-zeile", onclick: klick },
    h("span", { class: "fuell" },
      h("span", { class: "title-medium bib-block" }, titelText),
      kleinText ? h("span", { class: "bib-klein bib-block" }, kleinText) : null),
    h("span", { class: "bib-zeile-pfeil", "aria-hidden": "true" }, "›"));
}

/** Lateinisches Wort, das beim Antippen vorgelesen wird. anzeige: eigene Darstellung (z. B. bauform). */
function hoerbar(text, klasse = "latein-klein", anzeige = null, style = null) {
  return h("button", {
    class: "bib-hoer " + klasse, style,
    onclick: (e) => { e.stopPropagation(); if (vorleser.bereit) vorleser.sprich(Sprechen.latein(text)); },
  }, anzeige ?? text);
}

function vorlesenKnopf(text, latein) {
  if (!vorleser.bereit) return null;
  return h("button", {
    class: "knopf text bib-laut", "aria-label": "Vorlesen",
    onclick: (e) => { e.stopPropagation(); vorleser.sprich(latein ? Sprechen.latein(text) : Sprechen.deutsch(text)); },
  }, "🔊");
}

/** Ein Beispielsatz: Latein (antippbar zum Vorlesen), darunter Deutsch. */
function beispiel(latein, deutsch, zusatz = null) {
  return h("div", { class: "bib-weiss" },
    hoerbar(s(latein)),
    h("p", { class: "body-medium", style: { color: FARBEN.braunHell } }, s(deutsch)),
    zusatz ? klein(markiert(zusatz)) : null);
}

/** Stamm · Bindevokal · Endung in Farben (Endung terrakotta, Bindevokal blau). */
function bauform(stamm, bv, endung, form) {
  if (stamm == null || endung == null) return [s(form)];
  return [
    stamm,
    bv ? h("b", { class: "bib-bv" }, bv) : null,
    h("b", { class: "bib-endung" }, endung),
  ];
}

function wortart(v) {
  switch (v.wortart) {
    case "s": return "Substantiv" + (v.genus ? ", " + s(Bezeichnung.GENUS[v.genus]) : "");
    case "v": return "Verb" + (v.klasse ? ", " + (Bezeichnung.KLASSE[v.klasse] ?? "unregelmäßig") : "");
    case "adv": return "Adverb (kleines Wort)";
    case "konj": return "Konjunktion (kleines Wort)";
    case "fw": return "Fragewort (kleines Wort)";
    case "ausruf": return "Ausruf";
    default: return s(v.wortart);
  }
}

/** Alles, was man über eine Vokabel wissen will (Rückseite der Lernkarte, Nachschlagen). */
function vokabelInfo(inh, v, latein = true) {
  const formen = [
    ...Object.entries(inh.nomenFormen(v.id)).map(([k, fo]) => [Bezeichnung.KURZ[k] ?? k, s(fo), [s(fo)]]),
    ...Object.entries(inh.verbFormen(v.id)).map(([k, fo]) => [Bezeichnung.KURZ[k] ?? k, s(fo.form), bauform(fo.stamm, fo.bv, fo.endung, fo.form)]),
  ];
  return h("div", { class: "bib-vokabel" },
    latein ? h("div", { class: "zeile bib-eng" }, h("span", { class: "latein-mittel" }, v.latein), vorlesenKnopf(v.latein, true)) : null,
    h("p", { class: "headline-small bib-deutsch" }, v.deutsch),
    h("p", { class: "body-medium", style: { color: FARBEN.braunHell } }, wortart(v)),
    formen.length ? h("div", { class: "bib-umbruch bib-formen" }, formen.map(([k, text, anzeige]) =>
      h("div", { class: "bib-form" }, h("span", { class: "bib-label" }, k), hoerbar(text, "latein-klein", anzeige)))) : null,
    v.beispiel ? h("p", { class: "body-medium" }, markiert(v.beispiel)) : null,
    v.hinweis && !v.hinweis.includes("prüfen") ? klein(markiert(v.hinweis), FARBEN.braunHell) : null);
}

/** Einfache Tabelle mit Kopfzeile; zeilen = Liste von Zellen-Listen. Scrollt bei Bedarf in sich waagerecht. */
function tabelle(kopf, zeilen) {
  return h("div", { class: "bib-tabelle" },
    h("table", null,
      h("thead", null, h("tr", null, kopf.map((k) => h("th", null, k)))),
      h("tbody", null, zeilen.map((z) => h("tr", null, z.map((zelle) => h("td", null, zelle)))))));
}

// ================================================================ Übersicht

function lektionName(l) { return s(l) === "0" ? "Salvē (Einstieg)" : `Lektion ${s(l)}`; }

function uebersicht({ inh, f, zu }) {
  const schwach = Object.keys(f.stand.schwach ?? {}).filter((id) => inh.vokabelOderNull(id) != null);
  const kapitel = inh.kapitelIds.filter((id) => !SACHKAPITEL.has(id)).map((id) => inh.kapitel(id)).filter((k) => k);
  const gruppen = new Map();
  for (const k of kapitel) {
    const l = s(k.lektion);
    if (!gruppen.has(l)) gruppen.set(l, []);
    gruppen.get(l).push(k);
  }
  return [
    h("p", { class: "body-large" }, "Hier kannst du in Ruhe nachlesen und üben. Es gibt keine Sterne und keine Prüfung."),

    ueberschrift("Vokabeln als Lernkarten"),
    h("div", { class: "bib-umbruch" },
      buchKachel(
        "Meine schwierigen Wörter",
        schwach.length === 0 ? "Gerade wackelt nichts. Prima!" : schwach.length === 1 ? "1 Wort zum Üben" : `${schwach.length} Wörter zum Üben`,
        FARBEN.goldDunkel,
        () => zu({ art: "karten", titel: "Meine schwierigen Wörter", ids: schwach }),
      ),
      inh.paeckchenListe.map((p) => buchKachel(p.titel, `${p.woerter.length} Wörter`, FARBEN.blau,
        () => zu({ art: "karten", titel: p.titel, ids: p.woerter })))),

    ueberschrift("Lesen und entdecken"),
    h("div", { class: "bib-umbruch" },
      buchKachel("Die Geschichte", "Ein Tag bei den Corneliern, Satz für Satz", FARBEN.terrakotta, () => zu({ art: "geschichte", station: null })),
      buchKachel("Übungen", "Aufgaben mit Lösungen zum Aufdecken", FARBEN.terrakotta, () => zu({ art: "uebungen" })),
      buchKachel("Die familia", "Wer wohnt in der Villa?", FARBEN.terrakotta, () => zu({ art: "familie" })),
      buchKachel("Wo die Römer wohnten", "Die Räume der Villa", FARBEN.terrakotta, () => zu({ art: "kapitel", id: "k-wohnen" })),
      buchKachel("Wörter, die wir noch kennen", "Latein im Deutschen und Englischen", FARBEN.terrakotta, () => zu({ art: "kapitel", id: "k-lehnwoerter" }))),

    ueberschrift("Grammatik"),
    [...gruppen].map(([lektion, l]) => [
      h("p", { class: "title-small bib-lektion" }, lektionName(lektion)),
      l.map((k) => zeile(s(k.titel), null, () => zu({ art: "kapitel", id: s(k.id) }))),
    ]),
  ];
}

// ================================================================ Lernkarten

function lernkartenSeite({ inh, f }, seite) {
  const wurzel = h("div", null);
  let reihe = liste(seite.ids).filter((id) => inh.vokabelOderNull(id) != null);
  let i = 0;
  let umgedreht = false;
  let gewusst = [];
  let ueben = [];
  const nochmal = (l) => { reihe = l; i = 0; umgedreht = false; gewusst = []; ueben = []; zeichnen(); };
  const weiter = () => { i++; umgedreht = false; zeichnen(); };

  function zeichnen() {
    if (reihe.length === 0) {
      neu(wurzel, fliesstext("Hier liegt gerade keine Karte. Wenn du in den Lernkarten „noch üben“ antippst oder in einer Runde ein Wort danebengeht, landet es hier."));
      return;
    }
    if (i >= reihe.length) {
      neu(wurzel,
        ueberschrift("Stapel geschafft!", FARBEN.richtig),
        fliesstext(`Gewusst: *${gewusst.length}*   Noch üben: *${ueben.length}*`),
        h("div", { class: "bib-umbruch bib-knoepfe" },
          ueben.length ? knopf(`Die ${ueben.length} zum Üben nochmal`, () => nochmal([...ueben]), "", { style: { background: FARBEN.blau } }) : null,
          knopf("Alle nochmal, gemischt", () => nochmal(gemischt(reihe)), "umriss")));
      return;
    }
    const id = reihe[i];
    const v = inh.vokabel(id);
    const steuer = h("div", { class: "zeile bib-karten-steuer" });
    const karte = h("div", { class: "bib-karte" + (umgedreht ? " umgedreht" : ""), role: "button", tabindex: "0", "aria-label": "Karte umdrehen" },
      h("div", { class: "bib-karte-innen" },
        h("div", { class: "bib-karte-vorn" },
          h("span", { class: "bib-karte-wort" }, v.latein),
          vorlesenKnopf(v.latein, true),
          klein("antippen zum Umdrehen", FARBEN.braunHell)),
        h("div", { class: "bib-karte-hinten" }, vokabelInfo(inh, v))));
    const drehen = () => { umgedreht = !umgedreht; karte.classList.toggle("umgedreht", umgedreht); zeichneSteuer(); };
    karte.addEventListener("click", drehen);
    karte.addEventListener("keydown", (e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); drehen(); } });

    function zeichneSteuer() {
      neu(steuer,
        pfeilKnopf("links", i > 0, () => { i--; umgedreht = false; zeichnen(); }),
        h("div", { class: "fuell bib-karten-mitte" },
          umgedreht
            ? [
              knopf("Noch üben", () => { f.nochUeben(id); ueben.push(id); weiter(); }, "umriss bib-hoch"),
              knopf("Wusste ich!", () => { f.wussteIch(id); gewusst.push(id); weiter(); }, "bib-hoch", { style: { background: FARBEN.richtig } }),
            ]
            : h("span", { class: "title-medium", style: { color: FARBEN.braunHell } }, "Weißt du, was es heißt?")),
        pfeilKnopf("rechts", true, weiter));
    }
    zeichneSteuer();

    neu(wurzel,
      h("div", { class: "zeile" },
        h("span", { class: "title-small fuell" }, `Karte ${i + 1} von ${reihe.length}`),
        knopf("🔀 Mischen", () => nochmal(gemischt(reihe)), "text")),
      karte,
      steuer);
  }
  zeichnen();
  return [titel(s(seite.titel), FARBEN.blau), wurzel];
}

/** Runder Pfeilknopf (wie Pfeil in Spiele.kt). */
function pfeilKnopf(richtung, aktiv, klick) {
  return h("button", {
    class: "bib-pfeil", disabled: !aktiv, onclick: aktiv ? klick : null,
    "aria-label": richtung === "links" ? "Vorige Karte" : "Nächste Karte",
  }, pfeil(richtung, 22, "#fff"));
}

// ================================================================ Kapitel

function kapitelSeite({ inh, zu }, id) {
  const k = inh.kapitel(id);
  if (!k) return [];
  return [
    h("p", { class: "title-small", style: { color: FARBEN.braunHell } }, lektionName(k.lektion)),
    h("div", { class: "zeile bib-eng" },
      titel(s(k.titel), FARBEN.blau),
      vorlesenKnopf(s(k.titel) + ". " + s(k.text), false)),
    fliesstext(k.text),
    kapitelZusatz(inh, k, zu),
  ];
}

const ROLLEN_FARBEN = [["Subjekt", "#3D5FA8"], ["Prädikat", "#B5553A"], ["Objekt", "#4F7A28"]];

/** Die Tabellen und Beispiele, die die App selbst aus grammatik.json und vokabeln.json baut. */
function kapitelZusatz(inh, k, zu) {
  const g = inh.grammatik;
  const auto = typeof k.auto === "string" ? k.auto : null;
  const kid = s(k.id);

  if (auto != null && auto.startsWith("paeckchen:")) {
    return auto.slice("paeckchen:".length).split(",").map((pid) => {
      const p = inh.paeckchen(pid.trim());
      if (!p) return null;
      return [
        ueberschrift(p.titel),
        h("div", { class: "bib-umbruch bib-eng" }, p.woerter.map((w) => {
          const v = inh.vokabel(w);
          return h("div", { class: "bib-wortfeld" }, hoerbar(v.latein), klein(v.deutsch));
        })),
        knopf("Als Lernkarten üben ›", () => zu({ art: "karten", titel: p.titel, ids: p.woerter }), "text"),
      ];
    });
  }

  if (auto === "genus_beispiele") {
    const gen = obj(obj(g.lektion1).genus);
    const beispiele = obj(gen.beispiele);
    return [
      h("div", { class: "bib-genus" }, [["m", FARBEN.blau], ["f", FARBEN.terrakotta], ["n", FARBEN.goldDunkel]].map(([key, farbe]) =>
        h("div", { class: "bib-genus-spalte", style: { borderColor: farbe } },
          h("p", { class: "title-medium", style: { color: farbe } }, s(Bezeichnung.GENUS[key])),
          liste(beispiele[key]).map((w) => hoerbar(s(w)))))),
      fliesstext(gen.vergleich_deutsch),
    ];
  }

  if (auto === "akkusativ_sg") {
    const ka = obj(obj(g.lektion1).kasus);
    return [
      fliesstext(ka.akkusativ_sg),
      tabelle(["Nominativ (Wer?)", "Akkusativ (Wen?)"], liste(ka.beispiele).map((b) => {
        const akk = s(b.akkusativ), stamm = s(b.stamm);
        const endung = akk.startsWith(stamm) ? akk.slice(stamm.length) : akk;
        return [hoerbar(s(b.nominativ)), hoerbar(akk, "latein-klein", bauform(stamm, null, endung, akk))];
      })),
    ];
  }

  if (auto === "satzglieder_beispiele") {
    const sg = obj(obj(g.lektion1).satzglieder);
    const vs = obj(obj(g.lektion1).verstecktes_subjekt);
    return [
      h("div", { class: "zeile bib-legende" }, ROLLEN_FARBEN.map(([n, fa]) => h("span", { style: { color: fa, fontWeight: 800 } }, n))),
      liste(sg.beispiele).map((b) => {
        const rollen = new Map([[s(b.subjekt), 0], [s(b.praedikat), 1], [s(b.objekt), 2]]);
        return h("div", { class: "bib-weiss" },
          h("div", { class: "bib-umbruch bib-eng" }, s(b.latein).split(" ").map((w) => {
            const r = rollen.get(trimZ(w, ".,!?"));
            const farbe = r != null ? ROLLEN_FARBEN[r][1] : FARBEN.braun;
            return h("div", { class: "bib-rolle-wort" },
              hoerbar(w, "latein-mittel", null, { color: farbe }),
              h("span", { class: "bib-label", style: { color: farbe } }, r != null ? ROLLEN_FARBEN[r][0] : " "));
          })),
          h("p", { class: "body-medium", style: { color: FARBEN.braunHell } }, s(b.deutsch)));
      }),
      fliesstext(sg.reihenfolge),
      ueberschrift("Das versteckte Subjekt"),
      fliesstext(vs.regel),
      beispiel(obj(vs.beispiel).latein, obj(vs.beispiel).deutsch),
    ];
  }

  if (auto === "verbtabelle") {
    const vb = obj(g.verben);
    const konj = liste(vb.konjugationen);
    const namen = new Map(konj.map((x) => [s(x.klasse), s(x.name)]));
    return [
      h("p", { class: "body-medium bib-text" }, bauform("Stamm ", "Bindevokal ", "Endung", "")),
      klein("Tippe eine Form an, dann hörst du sie.", FARBEN.braunHell),
      tabelle(["", "Infinitiv", "einer (-t)", "mehrere (-nt)"], konj.map((kj) => [
        klein(s(kj.name), FARBEN.braun), verbZelle(kj.infinitiv), verbZelle(kj.sg3), verbZelle(kj.pl3),
      ])),
      ueberschrift("Merke"),
      liste(vb.merke).map((m) => fliesstext("• " + s(m))),
      ueberschrift("Unsere Verben"),
      Object.entries(obj(vb.verben_nach_klasse)).map(([kl, l]) => [
        h("p", { class: "title-small bib-lektion" }, namen.get(kl) ?? kl),
        h("div", { class: "bib-umbruch bib-eng" }, liste(l).map((w) => hoerbar(s(w)))),
      ]),
    ];
  }

  if (auto === "endungstabelle") {
    const su = obj(g.substantive);
    const dekl = liste(su.deklinationen);
    const namen = new Map(dekl.map((d) => [s(d.deklination), s(d.name)]));
    const bs = obj(su.beispielsatz);
    return [
      dekl.map(deklinationKarte),
      ueberschrift("Alle Endungen auf einen Blick"),
      tabelle(["", "Nom. Sg.", "Akk. Sg.", "Nom. Pl.", "Akk. Pl."], Object.entries(obj(su.endungen_uebersicht)).map(([dk, e]) => [
        klein(namen.get(dk) ?? dk, FARBEN.braun),
        ...["sg_nom", "sg_akk", "pl_nom", "pl_akk"].map((key) => h("span", { class: "latein-klein", style: { color: FARBEN.terrakotta } }, s(obj(e)[key]))),
      ])),
      beispiel(bs.latein, bs.deutsch, bs.analyse ?? null),
      fliesstext(su.hinweis_zu_servi),
    ];
  }

  if (auto === "vokativ") {
    const vk = obj(g.vokativ);
    return [
      tabelle(["Nominativ", "Vokativ", ""], liste(vk.sonderformen).map((x) => [
        hoerbar(s(x.nominativ)),
        hoerbar(s(x.vokativ) + "!", "latein-klein", null, { color: FARBEN.terrakotta }),
        klein(s(x.regel), FARBEN.braun),
      ])),
      fliesstext("Gleich wie der Nominativ: " + liste(vk.gleiche_form).map((w) => `_${s(w)}_`).join(", ")),
      beispiel(obj(vk.beispiel).latein, obj(vk.beispiel).deutsch),
    ];
  }

  if (auto === "vorgehen") {
    return liste(g.vorgehen_bei_einem_satz).map((schritt, i) =>
      h("div", { class: "bib-schritt" },
        h("span", { class: "bib-nummer" }, String(i + 1)),
        h("p", { class: "body-large" }, markiert(s(schritt)))));
  }

  if (auto === "raeume") return villaRaeume(inh);

  if (auto === "lehnwoerter") {
    return tabelle(["Latein", "Deutsch", "Englisch"], liste(g.lehnwoerter).map((l) => [
      hoerbar(s(l.latein)),
      h("span", { class: "body-medium" }, s(l.deutsch) + (l.hinweis != null ? ` (${l.hinweis})` : "")),
      h("span", { class: "body-medium", style: { fontStyle: "italic" } }, s(l.englisch)),
    ]));
  }

  if (kid === "k-kongruenz") return liste(obj(g.kongruenz).beispiele).map((b) => beispiel(b.latein, b.deutsch));

  if (kid === "k-neutrum") {
    const d = liste(obj(g.substantive).deklinationen).find((x) => s(x.genus) === "n");
    return d ? deklinationKarte(d) : null;
  }

  if (kid === "k-texttipps") {
    return Object.values(obj(g.texttipps)).map((t) => [
      fliesstext(t.regel),
      liste(t.beispiele).map((b) => beispiel(
        b.latein, b.deutsch,
        b.analyse ?? (b.praedikat != null ? `Prädikat: _${b.praedikat}_ → _parentēs_ ist ${s(b.parentes_ist)}` : null),
      )),
    ]);
  }

  if (kid === "k-sklaven") {
    return h("div", { class: "bib-figurenreihe" },
      ["serva-delia", "servus-lycus", "filia-cornelia", "filius-faustus"].map((fig) => figur(fig, { alt: inh.figur(fig)?.deutsch ?? "" })));
  }

  return null;
}

function verbZelle(fo) {
  const x = obj(fo);
  const form = s(x.form);
  return h("div", null,
    hoerbar(form, "latein-klein", bauform(x.stamm ?? null, x.bindevokal ?? null, x.endung ?? null, form)),
    x.deutsch != null ? klein(s(x.deutsch), FARBEN.braunHell) : null);
}

function deklinationKarte(d) {
  const fo = obj(d.formen);
  return h("div", { class: "bib-weiss bib-dekl" },
    h("p", { class: "title-medium" }, markiert(`${s(d.name)}: _${s(d.beispielwort)}_ (${s(d.genus)}.)`)),
    tabelle(["", "Singular", "Plural"], [["Nominativ", "sg_nom", "pl_nom"], ["Akkusativ", "sg_akk", "pl_akk"]].map(([kas, sg, pl]) => [
      h("span", { class: "body-medium" }, kas), verbZelle(fo[sg]), verbZelle(fo[pl]),
    ])),
    d.neutrumregel != null ? fliesstext(d.neutrumregel) : null);
}

// ================================================================ Räume der Villa

/** Mitte der Raumbeschriftungen auf villa.svg (viewBox 1200 × 900, wie in grafik/villa/make_villa.py). */
const RAUM_ORT = [
  ["vestibulum", 600, 782], ["atrium", 450, 763], ["tablinum", 600, 344], ["peristylium", 600, 131],
  ["triclinium", 985, 75], ["culina", 975, 351], ["cella", 985, 583],
  ["cubiculum", 215, 85], ["cubiculum", 215, 525], ["taberna", 215, 583],
];

function villaRaeume(inh) {
  const raeume = liste(inh.bibliothek.raeume);
  let gewaehlt = "atrium";
  const rahmen = [];
  const chips = [];
  const info = h("div", null);

  const plan = h("div", { class: "bib-villa" },
    figur("villa.svg", { alt: "Plan der Villa" }),
    RAUM_ORT.map(([id, x, y]) => {
      const r = raeume.find((q) => s(q.id) === id);
      const el = h("button", {
        class: "bib-raum", "aria-label": r ? s(r.latein) : id,
        style: { left: (x / 1200 * 100) + "%", top: (y / 900 * 100) + "%" },
        onclick: () => waehlen(id),
      });
      rahmen.push([id, el]);
      return el;
    }));

  const chipZeile = h("div", { class: "bib-umbruch bib-eng" }, raeume.map((r) => {
    const id = s(r.id);
    const el = h("button", { class: "bib-raum-chip latein-klein", onclick: () => waehlen(id) }, s(r.latein));
    chips.push([id, el]);
    return el;
  }));

  function waehlen(id) {
    gewaehlt = id;
    for (const [rid, el] of rahmen) el.classList.toggle("an", rid === gewaehlt);
    for (const [rid, el] of chips) el.classList.toggle("an", rid === gewaehlt);
    const r = raeume.find((q) => s(q.id) === gewaehlt);
    neu(info, r ? h("div", { class: "flaeche bib-raum-info" },
      h("div", { class: "zeile bib-eng bib-umbruch-zeile" },
        h("span", { class: "latein-mittel" }, s(r.latein)),
        vorlesenKnopf(s(r.latein), true),
        h("span", { class: "title-large bib-deutsch" }, "– " + s(r.deutsch))),
      fliesstext(r.text)) : null);
  }
  waehlen(gewaehlt);
  return [plan, chipZeile, info];
}

// ================================================================ Geschichte

function geschichteSeite({ inh, f }, station) {
  const ge = obj(inh.bibliothek.geschichte);
  let wort = null; // { sid, i }
  const offen = new Set();
  const gemerkt = new Set();
  const bloecke = new Map(); // Satz-Id → Funktion zum Neuzeichnen

  const teile = [titel(s(ge.titel), FARBEN.terrakottaDunkel), fliesstext(ge.einleitung)];
  for (const ab of liste(ge.abschnitte)) {
    const nr = Number.parseInt(s(ab.station), 10);
    if (station != null && nr !== Number(station)) continue;
    teile.push(ueberschrift(`${Number.isNaN(nr) ? "" : nr}. ` + s(ab.titel), FARBEN.blau));
    for (const sid of liste(ab.saetze)) {
      const satz = inh.satz(s(sid));
      const el = h("div", { class: "bib-weiss bib-satz" });
      const zeichnen = () => {
        const wortHier = wort && wort.sid === satz.id ? wort.i : -1;
        neu(el,
          h("div", { class: "zeile bib-satz-zeile" },
            h("div", { class: "fuell bib-umbruch bib-eng" }, satz.anzeigeWoerter.map((w, i) =>
              h("button", {
                class: "bib-wort latein-klein" + (i === wortHier ? " an" : ""),
                onclick: () => wortWaehlen(i === wortHier ? null : { sid: satz.id, i }),
              }, w))),
            vorlesenKnopf(satz.la, true),
            knopf(offen.has(satz.id) ? "Deutsch ▴" : "Deutsch ▾", () => {
              if (offen.has(satz.id)) offen.delete(satz.id); else offen.add(satz.id);
              zeichnen();
            }, "text")),
          offen.has(satz.id) ? h("p", { class: "body-large bib-satz-de" }, satz.de) : null,
          wortHier >= 0 ? wortErklaerung(inh, f, satz.anzeigeWoerter[wortHier], gemerkt, zeichnen) : null);
      };
      bloecke.set(satz.id, zeichnen);
      zeichnen();
      teile.push(el);
    }
  }

  function wortWaehlen(neuesWort) {
    const vorher = wort?.sid;
    wort = neuesWort;
    if (vorher) bloecke.get(vorher)?.();
    if (neuesWort && neuesWort.sid !== vorher) bloecke.get(neuesWort.sid)?.();
  }
  return teile;
}

function wortErklaerung(inh, f, wort, gemerkt, neuZeichnen) {
  const treffer = inh.wortSuchen(wort);
  return h("div", { class: "flaeche bib-erklaerung" },
    treffer.length === 0 ? h("p", { class: "body-medium" }, "Dieses Wort steht nicht in deinen Vokabeln.") : null,
    treffer.map((t) => {
      const form = t.formen.map((x) => Bezeichnung.KURZ[x]).filter((x) => x).join(" oder ");
      const teile = [];
      const v = t.vokabel;
      if (v) {
        if (form) teile.push(h("p", { class: "body-medium" }, markiert(`_${trimZ(wort, ".,!?:;„“")}_ ist hier: ${form} von`)));
        teile.push(vokabelInfo(inh, v));
        teile.push(gemerkt.has(v.id)
          ? h("p", { class: "body-medium", style: { color: FARBEN.richtig } }, "✓ Liegt bei deinen schwierigen Wörtern.")
          : knopf("Zum Üben merken", () => { f.nochUeben(v.id); gemerkt.add(v.id); neuZeichnen(); }, "text"));
      }
      const n = t.name;
      if (n) {
        const genus = Bezeichnung.GENUS[n.genus];
        teile.push(h("p", { class: "title-large bib-deutsch" }, s(n.deutsch)));
        teile.push(h("p", { class: "body-medium", style: { color: FARBEN.braunHell } },
          "Name" + (genus ? `, ${genus}` : "") + (form ? ` · hier: ${form}` : "")));
        if (n.figur) teile.push(figur(n.figur, { class: "bib-name-figur", alt: s(n.deutsch) }));
      }
      return teile;
    }));
}

// ================================================================ Übungen

function uebungenSeite({ inh }) {
  const offen = new Set();
  const teile = [
    titel("Übungen mit Lösungen", FARBEN.terrakottaDunkel),
    fliesstext("Überleg dir erst selbst die Antwort, dann tippe auf das Fragezeichen."),
  ];
  for (const u of liste(inh.bibliothek.uebungen)) {
    const uid = s(u.id);
    const eintraege = liste(u.eintraege);
    const el = h("div", { class: "bib-weiss bib-uebung" });
    const zeichnen = () => {
      const alle = eintraege.every((_, i) => offen.has(`${uid}-${i}`));
      neu(el,
        h("div", { class: "zeile" },
          h("h3", { class: "title-large fuell" }, s(u.titel)),
          knopf(alle ? "Alle zudecken" : "Alle aufdecken", () => {
            eintraege.forEach((_, i) => { if (alle) offen.delete(`${uid}-${i}`); else offen.add(`${uid}-${i}`); });
            zeichnen();
          }, "text")),
        h("p", { class: "body-medium", style: { color: FARBEN.braunHell } }, markiert(s(u.aufgabe))),
        eintraege.map((e, i) => {
          const [frage, loesung] = liste(e).map(s);
          const key = `${uid}-${i}`;
          const auf = offen.has(key);
          return h("div", { class: "bib-uebung-zeile" },
            h("p", { class: "latein-klein bib-halb" }, markiert(s(frage))),
            h("button", {
              class: "bib-loesung bib-halb" + (auf ? " auf" : ""), "aria-label": auf ? null : "Lösung aufdecken",
              onclick: () => { if (auf) offen.delete(key); else offen.add(key); zeichnen(); },
            }, auf
              ? h("span", { class: "bib-loesung-text" }, markiert(s(loesung)))
              : h("span", { class: "title-large", style: { color: FARBEN.braunHell } }, "?")));
        }));
    };
    zeichnen();
    teile.push(el);
  }
  return teile;
}

// ================================================================ Familie

function familieSeite({ inh, zu }) {
  return [
    titel("Die familia der Cornēliī", FARBEN.terrakottaDunkel),
    ["k-familia", "k-sklaven"].map((kid) => {
      const k = inh.kapitel(kid);
      return k ? zeile(s(k.titel), null, () => zu({ art: "kapitel", id: kid })) : null;
    }),
    liste(inh.bibliothek.steckbriefe).map((st) => {
      const fig = inh.figur(s(st.figur));
      if (!fig) return null;
      return h("div", { class: "bib-weiss bib-steckbrief" },
        figur(fig.id, { class: "bib-steckbrief-bild", alt: s(fig.name) }),
        h("div", { class: "fuell" },
          h("p", { class: "title-large" }, s(fig.name)),
          h("div", { class: "zeile bib-eng bib-umbruch-zeile" },
            hoerbar(inh.vokabelZurFigur(fig)?.latein ?? s(fig.latein), "latein-klein", null, { fontStyle: "italic", color: FARBEN.terrakottaDunkel }),
            h("span", { class: "body-medium" }, "= " + s(fig.deutsch))),
          fliesstext(st.text)));
    }),
  ];
}

// ================================================================ Zur Station, Nachschlagen

function zurStationSeite({ inh, zu }, nr) {
  const st = inh.station(Number(nr));
  if (!st) return [fliesstext("Diese Station gibt es nicht.")];
  const kapitel = liste(st.kapitel);
  return [
    titel(`Erst nachlesen: ${s(st.titel)}`, FARBEN.blau),
    fliesstext(st.tipp),
    ueberschrift("Vokabeln dieser Station"),
    h("div", { class: "bib-umbruch" }, liste(st.paeckchen).map((pid) => {
      const p = inh.paeckchen(pid);
      return p ? buchKachel(p.titel, `${p.woerter.length} Wörter als Lernkarten`, FARBEN.blau,
        () => zu({ art: "karten", titel: p.titel, ids: p.woerter })) : null;
    })),
    kapitel.length ? [
      ueberschrift("Grammatik dazu"),
      kapitel.map((kid) => {
        const k = inh.kapitel(kid);
        return k ? zeile(s(k.titel), null, () => zu({ art: "kapitel", id: kid })) : null;
      }),
    ] : null,
    ueberschrift("Die Geschichte dazu"),
    zeile("Der Abschnitt zu dieser Station", "Satz für Satz, mit Übersetzung zum Aufklappen", () => zu({ art: "geschichte", station: Number(nr) })),
    h("div", { class: "bib-abstand" }),
    knopf("Alle Bücher der Bibliothek ›", () => zu(UEBERSICHT), "text"),
  ];
}

/** Gemischte Reihenfolge je Nachschlagen-Seite merken (wie remember(s) in der App). */
const nachschlagenReihe = new WeakMap();

function nachschlagenSeite({ inh, zu }, seite) {
  // Gemischt, damit die Reihenfolge nicht die Lösung verrät (z. B. Figuren von links)
  let ids = nachschlagenReihe.get(seite);
  if (!ids) {
    ids = gemischt([...new Set(liste(seite.woerter))].filter((id) => inh.vokabelOderNull(id) != null));
    nachschlagenReihe.set(seite, ids);
  }
  const k = seite.kapitel ? inh.kapitel(seite.kapitel) : null;
  return [
    ids.length ? ueberschrift("Die Wörter dieser Aufgabe") : null,
    ids.map((id) => h("div", { class: "bib-weiss bib-nachschlagen-wort" }, vokabelInfo(inh, inh.vokabel(id)))),
    k ? [ueberschrift(s(k.titel), FARBEN.blau), fliesstext(k.text), kapitelZusatz(inh, k, zu)] : null,
    h("div", { class: "bib-abstand" }),
    knopf("In der Bibliothek stöbern ›", () => zu(UEBERSICHT), "umriss"),
  ];
}
