// Gemeinsame Bausteine der Oberfläche (entspricht ui/Thema.kt, ui/Svg.kt und Teilen von ui/Seiten.kt).
// Seiten bauen ihr DOM mit h(). Bilder sind die SVG-Dateien aus grafik/ als <img>.

import { bild } from "../daten.js";

/** Farben aus dem Familienbild (Icon), wie Farben in Thema.kt. */
export const FARBEN = {
  terrakotta: "#B5553A", terrakottaDunkel: "#8E3F29", gold: "#D9A441", goldDunkel: "#A97A22",
  creme: "#FBF7EE", sand: "#F1E6D2", blau: "#3D5FA8", braun: "#4A3426", braunHell: "#7D6656",
  linie: "#DCCBB0", gesperrt: "#B9AE9E", richtig: "#4F7A28", richtigHell: "#E3EDD3", falsch: "#B03A2E", falschHell: "#F7DDD5",
  akzent: "#B5553A",
};

/** Akzent je Level: I Terrakotta, II Blau, III Gold (dunkel). */
export function levelFarbe(nr) { return nr === 2 ? FARBEN.blau : nr === 3 ? FARBEN.goldDunkel : FARBEN.terrakotta; }

/** Akzentfarbe des aktuellen Levels setzen (FARBEN.akzent und CSS-Variable --akzent). */
export function levelSetzen(nr) {
  FARBEN.akzent = levelFarbe(nr);
  document.documentElement.style.setProperty("--akzent", FARBEN.akzent);
}

export const ROEMISCH = ["I", "II", "III"];

const SVG_NS = "http://www.w3.org/2000/svg";
const SVG_TAGS = new Set(["svg", "path", "circle", "ellipse", "rect", "line", "polygon", "polyline", "g", "text"]);

/**
 * Element bauen: h("div", { class: "karte", onclick: f }, "Text", kind, [kinder]).
 * Attribute: on… = Ereignis, style als Objekt oder Text, html = innerHTML, sonst setAttribute.
 * null/false/undefined werden ausgelassen. SVG-Tags werden im SVG-Namensraum angelegt.
 */
export function h(tag, attrs, ...kinder) {
  const el = SVG_TAGS.has(tag) ? document.createElementNS(SVG_NS, tag) : document.createElement(tag);
  if (attrs) for (const [k, v] of Object.entries(attrs)) {
    if (v == null || v === false) continue;
    if (k.startsWith("on") && typeof v === "function") el.addEventListener(k.slice(2), v);
    else if (k === "style" && typeof v === "object") Object.assign(el.style, v);
    else if (k === "html") el.innerHTML = v;
    else el.setAttribute(k, v === true ? "" : String(v));
  }
  anhaengen(el, kinder);
  return el;
}

function anhaengen(el, kinder) {
  for (const k of kinder) {
    if (k == null || k === false) continue;
    if (Array.isArray(k)) anhaengen(el, k);
    else el.append(k instanceof Node ? k : document.createTextNode(String(k)));
  }
}

/** Text mit _Latein_ (kursiv, Serifen) und *fett* aus den Daten in DOM-Knoten (wie markiert in Thema.kt). */
export function markiert(text) {
  const teile = [];
  const re = /_([^_]+)_|\*([^*]+)\*/g;
  let pos = 0, m;
  while ((m = re.exec(text))) {
    if (m.index > pos) teile.push(text.slice(pos, m.index));
    teile.push(m[1] != null ? h("i", { class: "la" }, m[1]) : h("b", null, m[2]));
    pos = re.lastIndex;
  }
  if (pos < text.length) teile.push(text.slice(pos));
  return teile;
}

/** ★★☆ */
export function sterneZeile(n, max = 3, groesse = 22) {
  return h("span", { class: "sterne", style: { fontSize: groesse + "px" }, "aria-label": `${n} von ${max} Sternen` },
    Array.from({ length: max }, (_, i) => h("span", { class: i < n ? "an" : "aus" }, i < n ? "★" : "☆")));
}

/** Figur oder anderes Bild aus grafik/ (z. B. "avus-firmus", "villa.svg"). */
export function figur(id, attrs = {}) {
  return h("img", { src: bild(id), alt: attrs.alt ?? "", draggable: "false", ...attrs, class: "figur " + (attrs.class ?? "") });
}

/** Dreieck als Pfeil (statt ◀ ▶, die auf Tablets als Emoji erscheinen): richtung "links", "rechts", "hoch", "runter". */
export function pfeil(richtung, groesse = 22, farbe = "currentColor") {
  const d = { rechts: "M6 3 L20 12 L6 21 Z", links: "M18 3 L4 12 L18 21 Z", hoch: "M3 18 L12 4 L21 18 Z", runter: "M3 6 L12 20 L21 6 Z" }[richtung];
  return h("svg", { width: groesse, height: groesse, viewBox: "0 0 24 24", "aria-hidden": "true" }, h("path", { d, fill: farbe }));
}

/** Knopf: art "" (gefüllt, Akzent), "umriss", "text", "gross"; weitere Klassen mit Leerzeichen. */
export function knopf(text, onclick, art = "", attrs = {}) {
  return h("button", { class: "knopf " + art, onclick, ...attrs }, text);
}

/** Kopfzeile: „‹ Zurück“-Knopf, Titel, optional Inhalt rechts. */
export function kopfZeile(zurueckText, zurueck, titel, rechts = null) {
  return h("header", { class: "kopf" },
    knopf("‹ " + zurueckText, zurueck, "text title-medium"),
    titel != null ? h("h1", { class: "headline-small" }, titel) : h("span", { class: "fuell" }),
    rechts);
}

/** Kachel wie auf der Startseite (farbige Karte mit Titel und Text). */
export function kachel(titel, text, farbe, klick, aktiv = true) {
  return h("button", {
    class: "kachel", onclick: aktiv ? klick : null, disabled: !aktiv,
    style: { background: aktiv ? farbe : FARBEN.sand, color: aktiv ? "#fff" : FARBEN.braunHell },
  }, h("h2", null, titel), h("p", null, text));
}

/**
 * Dialog (wie AlertDialog). knoepfe: [{ text, art, aktion, offenLassen }]; Klick auf den Hintergrund schließt,
 * außer hintergrundSchliesst = false. breit = fast bildschirmfüllend (Notausgang in die Bibliothek).
 * @return Funktion zum Schließen
 */
export function dialog({ titel = null, inhalt, knoepfe = [], breit = false, hintergrundSchliesst = true, beiSchliessen = null }) {
  let zu = false;
  const schliessen = () => { if (zu) return; zu = true; hg.remove(); beiSchliessen?.(); };
  const hg = h("div", { class: "dialog-hintergrund", onclick: (e) => { if (e.target === hg && hintergrundSchliesst) schliessen(); } },
    h("div", { class: "dialog" + (breit ? " breit" : ""), role: "dialog", "aria-modal": "true" },
      titel ? h("h2", { class: "title-large", style: { marginBottom: "12px" } }, titel) : null,
      inhalt,
      knoepfe.length ? h("div", { class: "knoepfe" }, knoepfe.map((k) =>
        knopf(k.text, () => { if (!k.offenLassen) schliessen(); k.aktion?.(); }, k.art ?? "text"))) : null));
  document.body.append(hg);
  return schliessen;
}

/** Element leeren und neu füllen (für Teile, die sich beim Spielen ändern). */
export function neu(el, ...kinder) { el.replaceChildren(); anhaengen(el, kinder); return el; }

/**
 * Ziehen mit Finger oder Maus (Pointer Events). Beim Loslassen wird ziel(x, y) mit den Bildschirmkoordinaten
 * aufgerufen; das gezogene Element folgt dem Finger und springt danach zurück. Ein kurzes Antippen ohne
 * Bewegung ruft tippen() auf (Ziehen und Antippen gehen beide, wie in der App).
 */
export function ziehbar(el, { ziel, tippen = null }) {
  let start = null;
  el.style.touchAction = "none";
  el.addEventListener("pointerdown", (e) => {
    if (el.disabled) return;
    start = { x: e.clientX, y: e.clientY, bewegt: false };
    el.setPointerCapture(e.pointerId);
  });
  el.addEventListener("pointermove", (e) => {
    if (!start) return;
    const dx = e.clientX - start.x, dy = e.clientY - start.y;
    if (!start.bewegt && Math.hypot(dx, dy) < 8) return;
    start.bewegt = true;
    el.style.transform = `translate(${dx}px, ${dy}px)`;
    el.style.zIndex = "50";
    el.style.position = "relative";
  });
  const ende = (e) => {
    if (!start) return;
    const s = start;
    start = null;
    el.style.transform = ""; el.style.zIndex = "";
    if (s.bewegt) ziel(e.clientX, e.clientY);
    else tippen?.();
  };
  el.addEventListener("pointerup", ende);
  el.addEventListener("pointercancel", () => { start = null; el.style.transform = ""; el.style.zIndex = ""; });
}

/** Liegt der Punkt (x, y) im Element? */
export function trifft(el, x, y) {
  const r = el.getBoundingClientRect();
  return x >= r.left && x <= r.right && y >= r.top && y <= r.bottom;
}
