// Lädt die Inhalte (dieselben JSON-Dateien wie die Android-App: daten/*.json und grafik/figuren.json).
// web-bauen.ps1 legt sie neben index.html; die Bilder liegen flach unter grafik/*.svg.

import { Inhalte } from "./inhalte.js";

const DATEIEN = {
  vokabeln: "daten/vokabeln.json",
  stationen: "daten/stationen.json",
  saetze: "daten/saetze.json",
  bibliothek: "daten/bibliothek.json",
  grammatik: "daten/grammatik.json",
  figuren: "grafik/figuren.json",
};

/** basis: Pfad zur Seite (für tests.html dasselbe Verzeichnis). */
export async function ladeInhalte(basis = "") {
  const teile = await Promise.all(Object.entries(DATEIEN).map(async ([k, pfad]) => {
    const r = await fetch(basis + pfad);
    if (!r.ok) throw new Error(`${pfad}: ${r.status}`);
    return [k, await r.json()];
  }));
  return new Inhalte(Object.fromEntries(teile));
}

/** Adresse eines Bildes aus grafik/ (z. B. "avus-firmus" oder "villa.svg"). */
export function bild(name) { return "grafik/" + (name.endsWith(".svg") ? name : name + ".svg"); }
