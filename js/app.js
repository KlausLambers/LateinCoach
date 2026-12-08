// Navigation und Seitenwechsel (entspricht ui/App.kt).
//
// Seiten-Module (js/ui/*.js) exportieren render(ziel, seite, ctx):
//   ziel  = leeres Container-Element (#app), in das die Seite ihr DOM hängt
//   seite = Objekt { name, ...parameter }, z. B. { name: "station", nr: 3 }
//   ctx   = { inh, f, generator, nav, starte, starteFrei, rundeFertig }
// Rückgabe optional: Aufräum-Funktion (Timer stoppen), wird beim Verlassen aufgerufen.
//
// Zurück-Knopf und Wischgeste des Browsers (iPad: vom linken Rand wischen) gehen über die History-API:
// jeder Seitenwechsel legt einen Eintrag an; popstate kürzt den Stapel auf die Tiefe des Eintrags.
// Die Scroll-Position jeder Seite wird beim Weitergehen gemerkt und beim Zurückkommen wiederhergestellt.

import { ladeInhalte } from "./daten.js";
import { Fortschritt } from "./fortschritt.js";
import { Generator, SCHWACH, Runde } from "./logik.js";
import { levelSetzen } from "./ui/gemeinsam.js";

const SEITEN = {
  start: () => import("./ui/seiten.js"),
  parcours: () => import("./ui/seiten.js"),
  station: () => import("./ui/seiten.js"),
  ergebnis: () => import("./ui/seiten.js"),
  runde: () => import("./ui/runde.js"),
  frei: () => import("./ui/frei.js"),
  bibliothek: () => import("./ui/bibliothek.js"),
};

const app = document.getElementById("app");
let aufraeumen = null;
const stapel = [];
let zeichnet = 0;

async function zeige() {
  const nr = ++zeichnet;
  if (aufraeumen) { try { aufraeumen(); } catch (e) { console.error(e); } aufraeumen = null; }
  document.querySelectorAll(".dialog-hintergrund").forEach((d) => d.remove());
  const seite = stapel[stapel.length - 1];
  levelSetzen(ctx.f.stand.aktuellesLevel);
  const modul = await SEITEN[seite.name]();
  if (nr !== zeichnet) return;  // inzwischen schon weiter navigiert
  app.replaceChildren();
  const r = modul.render(app, seite, ctx);
  if (typeof r === "function") aufraeumen = r;
  window.scrollTo(0, seite.scroll ?? 0);
}

function merkeScroll() { if (stapel.length) stapel[stapel.length - 1].scroll = window.scrollY; }

const nav = {
  get oben() { return stapel[stapel.length - 1]; },
  get tiefe() { return stapel.length; },
  zu(seite) {
    merkeScroll();
    stapel.push(seite);
    history.pushState({ tiefe: stapel.length }, "");
    zeige();
  },
  zurueck() { if (stapel.length > 1) history.back(); },
  /** Oberste Seite ersetzen (ohne neuen Verlaufseintrag). */
  ersetzen(seite) { stapel[stapel.length - 1] = seite; zeige(); },
  /** Zurück, bis praedikat(oberste Seite) stimmt (höchstens bis zur Startseite). */
  bis(praedikat) {
    let k = 0;
    for (let i = stapel.length - 1; i > 0 && !praedikat(stapel[i]); i--) k++;
    if (k > 0) history.go(-k);
  },
  /** Aktuelle Seite neu zeichnen (z. B. nach Levelwechsel), Scroll-Position bleibt. */
  neuZeichnen() { merkeScroll(); zeige(); },
};

window.addEventListener("popstate", (e) => {
  const tiefe = Math.max(1, e.state?.tiefe ?? 1);
  if (tiefe < stapel.length) { stapel.length = tiefe; zeige(); }
  else if (tiefe > stapel.length) history.go(stapel.length - tiefe);  // „Vorwärts“ gibt es hier nicht
});

const ctx = { nav };

// ersetzen = true: die Runde tritt an die Stelle der obersten Seite („Nochmal“ auf der Ergebnisseite).

/** Parcours-Runde an einer Station starten (im aktuellen Level). */
ctx.starte = (station, ersetzen = false) => {
  ctx.f.rundeStarten(station, ctx.f.stand.aktuellesLevel, ctx.generator);
  ersetzen ? nav.ersetzen({ name: "runde" }) : nav.zu({ name: "runde" });
};

/** Freie Runde (Spielform oder schwierige Wörter) starten. */
ctx.starteFrei = (frei, lektion, ersetzen = false) => {
  const r = frei === SCHWACH ? ctx.f.schwachStarten(ctx.generator) : ctx.f.freiStarten(frei, lektion, ctx.generator);
  if (r) ersetzen ? nav.ersetzen({ name: "runde" }) : nav.zu({ name: "runde" });
  else if (ersetzen) nav.zurueck();
};

/** Runde fertig: Sterne speichern und das Ergebnis an Stelle der Runde zeigen. */
ctx.rundeFertig = (runde) => {
  const a = Runde.istFrei(runde) ? ctx.f.freiAbschliessen(runde) : ctx.f.rundeAbschliessen(runde);
  nav.ersetzen({ name: "ergebnis", runde, abschluss: a });
};

try {
  ctx.inh = await ladeInhalte();
  ctx.f = new Fortschritt(ctx.inh);
  ctx.generator = new Generator(ctx.inh);
  stapel.push({ name: "start" });
  history.replaceState({ tiefe: 1 }, "");
  await zeige();
} catch (e) {
  console.error(e);
  app.innerHTML = `<p class="laden">Die Inhalte konnten nicht geladen werden.<br><small>${e.message}</small></p>`;
}
