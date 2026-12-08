// Spielstand: Sterne, Freischaltung, schwache Wörter und die offene Runde (entspricht logik/Fortschritt.kt).
// Gespeichert wird bei jeder Änderung als ein JSON-Text im localStorage des Browsers.

import { Runde, SCHWACH, sterneAus, memoryZeit } from "./logik.js";
import { PROTOKOLL_MAX } from "./protokoll.js";

/** Grenzen und Schrittweite für den Prozentwert der Memory-Zeit. */
export const MEMORY_MIN = 50;
export const MEMORY_MAX = 300;
export const MEMORY_SCHRITT = 10;

export const SPEICHER_SCHLUESSEL = "latein-coach-stand-v1";

/** SHA-256 des Elternpassworts (seit 08.12.2026 eigenes Passwort, nicht mehr das aus Jojos Trainer). */
const ELTERN_HASH = "340f463033e0fd5ddeabb922df4d4f1b5747494d0f5ed9894f13b6e13ca831f5";

/** Speicher im Browser; für Tests gibt es arbeitsspeicher(). */
export const browserSpeicher = {
  lesen() { try { return localStorage.getItem(SPEICHER_SCHLUESSEL); } catch (e) { return null; } },
  schreiben(t) { try { localStorage.setItem(SPEICHER_SCHLUESSEL, t); } catch (e) { /* voll oder gesperrt */ } },
};
export function arbeitsspeicher(text = null) {
  return { text, lesen() { return this.text; }, schreiben(t) { this.text = t; } };
}

function leererStand() {
  return { sterne: {}, freiSterne: {}, schwach: {}, elternLevel: 1, offeneRunde: null, naechsteId: 1, aktuellesLevel: 1,
    memoryProzent: 100, fehler: [] };
}

export class Fortschritt {
  constructor(inh, speicher = browserSpeicher) {
    this.inh = inh;
    this.speicher = speicher;
    let s = null;
    try { s = JSON.parse(speicher.lesen() ?? "null"); } catch (e) { s = null; }
    this.stand = { ...leererStand(), ...(s ?? {}) };
    /** Wird nach jeder Änderung aufgerufen. */
    this.beiAenderung = () => {};
  }

  setzen(s) {
    this.stand = s;
    this.speicher.schreiben(JSON.stringify(s));
    this.beiAenderung();
  }

  neueId() { const id = this.stand.naechsteId; this.setzen({ ...this.stand, naechsteId: id + 1 }); return id; }

  // ---------------- Sterne und Freischaltung

  sterne(level, station) { return this.stand.sterne[`${level}-${station}`] ?? 0; }
  summeSterne(level) { return this.inh.stationen.reduce((n, s) => n + this.sterne(level, s.nr), 0); }
  maxSterne() { return this.inh.stationen.length * 3; }

  levelOffen(level) {
    return level === 1 || level <= this.stand.elternLevel ||
      this.inh.stationen.every((s) => this.sterne(level - 1, s.nr) >= this.inh.regeln.levelFreiWennAlleStationen);
  }

  stationOffen(level, station) {
    return this.levelOffen(level) &&
      (station === this.inh.stationen[0].nr || this.sterne(level, station - 1) >= this.inh.regeln.stationFreiAbSternen);
  }

  levelWaehlen(level) { if (this.levelOffen(level)) this.setzen({ ...this.stand, aktuellesLevel: level }); }

  // ---------------- Runden

  /** Memory-Aufgaben bekommen die Grundzeit mit dem Prozentwert aus dem Elternbereich. */
  mitZeit(liste) {
    const p = this.stand.memoryProzent ?? 100;
    return liste.map((a) => a.spielform === "S16" ? { ...a, sekunden: memoryZeit(a.paare.length, p) } : a);
  }

  // ---------------- Fehlerprotokoll

  /** Eine falsche Antwort festhalten (siehe protokoll.js). */
  fehlerMerken(e) { this.setzen({ ...this.stand, fehler: [...(this.stand.fehler ?? []), e].slice(-PROTOKOLL_MAX) }); }
  fehlerLeeren() { this.setzen({ ...this.stand, fehler: [] }); }

  /** Zeit fürs Memory in Prozent der Grundzeit (Elternbereich), begrenzt auf MEMORY_MIN … MEMORY_MAX. */
  memoryProzentSetzen(prozent) {
    this.setzen({ ...this.stand, memoryProzent: Math.min(MEMORY_MAX, Math.max(MEMORY_MIN, prozent)) });
  }

  rundeStarten(station, level, generator) {
    const r = Runde.neu(this.neueId(), station, level, this.mitZeit(generator.runde(station, level, this.schwacheWoerter())));
    this.setzen({ ...this.stand, offeneRunde: r });
    return r;
  }

  rundeSpeichern(r) { this.setzen({ ...this.stand, offeneRunde: r }); }
  rundeVerwerfen() { this.setzen({ ...this.stand, offeneRunde: null }); }

  /** → { sterne, vorher, prozent, neuesLevelFrei } */
  rundeAbschliessen(r) {
    const lv = this.inh.levelNr(r.level);
    const prozent = Runde.prozent(r);
    const neu = sterneAus(prozent, lv.sterneProzent);
    const vorher = this.sterne(r.level, r.station);
    const warFrei = this.levelOffen(r.level + 1);
    const sterne = neu > vorher ? { ...this.stand.sterne, [`${r.level}-${r.station}`]: neu } : this.stand.sterne;
    this.setzen({ ...this.stand, sterne, offeneRunde: null, schwach: this.schwachNachRunde(r) });
    const jetztFrei = r.level < this.inh.level.length && this.levelOffen(r.level + 1);
    return { sterne: neu, vorher, prozent, neuesLevelFrei: jetztFrei && !warFrei };
  }

  // ---------------- Freies Üben

  freiSterne(sf) { return this.stand.freiSterne[sf] ?? 0; }

  /** Freie Runde einer Spielform (Lektion 1, 2 oder null = beide) im aktuellen Level. */
  freiStarten(sf, lektion, generator) {
    const lv = this.stand.aktuellesLevel;
    const gastgeber = generator.stationenFuer(sf, lektion)[0].nr;
    const r = Runde.neu(this.neueId(), gastgeber, lv, this.mitZeit(generator.frei(sf, lektion, lv, this.schwacheWoerter())), sf, lektion);
    this.setzen({ ...this.stand, offeneRunde: r });
    return r;
  }

  /** Runde „Meine schwierigen Wörter“; null, wenn gerade kein Wort wackelt. */
  schwachStarten(generator) {
    const aufgaben = generator.schwachRunde(this.schwacheWoerter(), this.stand.aktuellesLevel);
    if (!aufgaben.length) return null;
    const letzte = this.inh.stationen[this.inh.stationen.length - 1].nr;
    const r = Runde.neu(this.neueId(), letzte, this.stand.aktuellesLevel, this.mitZeit(aufgaben), SCHWACH);
    this.setzen({ ...this.stand, offeneRunde: r });
    return r;
  }

  /** Freies Üben abschließen: beste Sterne je Spielform (nicht bei den schwierigen Wörtern) und schwache Wörter. */
  freiAbschliessen(r) {
    const sf = r.frei;
    const prozent = Runde.prozent(r);
    const neu = sterneAus(prozent, this.inh.levelNr(r.level).sterneProzent);
    const vorher = this.freiSterne(sf);
    const fs = sf !== SCHWACH && neu > vorher ? { ...this.stand.freiSterne, [sf]: neu } : this.stand.freiSterne;
    this.setzen({ ...this.stand, freiSterne: fs, offeneRunde: null, schwach: this.schwachNachRunde(r) });
    return { sterne: neu, vorher, prozent, neuesLevelFrei: false };
  }

  // ---------------- Schwache Wörter

  schwacheWoerter() { return Object.keys(this.stand.schwach); }

  schwachNachRunde(r) {
    const m = { ...this.stand.schwach };
    const neuSchwach = new Set([...r.falscheWoerter, ...r.nachgeschlageneWoerter]);
    for (const w of neuSchwach) m[w] = { treffer: 0, letzteRunde: r.id };
    for (const w of r.richtigeWoerter) if (!neuSchwach.has(w)) this.treffer(m, w, r.id);
    return m;
  }

  treffer(m, w, rundeId) {
    const info = m[w];
    if (!info || info.letzteRunde === rundeId) return;
    const t = info.treffer + 1;
    if (t >= this.inh.regeln.sicherNachRunden) delete m[w];
    else m[w] = { treffer: t, letzteRunde: rundeId };
  }

  /** Lernkarte „noch üben“. */
  nochUeben(vokId) {
    const id = this.neueId();
    this.setzen({ ...this.stand, schwach: { ...this.stand.schwach, [vokId]: { treffer: 0, letzteRunde: id } } });
  }

  /** Lernkarte „wusste ich“: zählt wie eine richtige Runde. */
  wussteIch(vokId) {
    const id = this.neueId();
    const m = { ...this.stand.schwach };
    this.treffer(m, vokId, id);
    this.setzen({ ...this.stand, schwach: m });
  }

  // ---------------- Eltern

  elternFreigeben(level) { this.setzen({ ...this.stand, elternLevel: Math.max(this.stand.elternLevel, level) }); }

  /** Stand eines Levels zurücksetzen (Sterne); schwache Wörter und offene Runde gleich mit. */
  zuruecksetzen(level) {
    const s = this.stand;
    this.setzen({
      ...s,
      sterne: Object.fromEntries(Object.entries(s.sterne).filter(([k]) => !k.startsWith(`${level}-`))),
      schwach: {}, offeneRunde: null,
      elternLevel: s.elternLevel >= level ? level - 1 : s.elternLevel,
      aktuellesLevel: 1,
    });
  }

  allesZuruecksetzen() {
    this.setzen({ ...leererStand(), naechsteId: this.stand.naechsteId, memoryProzent: this.stand.memoryProzent ?? 100,
      fehler: this.stand.fehler });
  }

  /** Prüft das Elternpasswort (SHA-256; braucht einen sicheren Kontext: https oder localhost). */
  static async passwortRichtig(eingabe) {
    if (!globalThis.crypto?.subtle) return false;
    const d = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(eingabe.trim()));
    return [...new Uint8Array(d)].map((b) => b.toString(16).padStart(2, "0")).join("") === ELTERN_HASH;
  }
}

/** „Für Level II: 3 von 6 Stationen mit ★★.“ oder leer. */
export function aufstiegsText(inh, f, lv) {
  if (lv >= inh.level.length || f.levelOffen(lv + 1)) return "";
  const hat = inh.stationen.filter((s) => f.sterne(lv, s.nr) >= inh.regeln.levelFreiWennAlleStationen).length;
  return `Für Level ${["I", "II", "III"][lv]}: ${hat} von ${inh.stationen.length} Stationen mit ★★.`;
}
