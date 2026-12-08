// Antworten prüfen (entspricht logik/Pruefung.kt). Latein wird nie getippt; die Latein-Funktionen dienen dem
// Vergleich von Formen, die deutschen der getippten oder gesprochenen Bedeutung (Level III, S1).

const ARTIKEL = new Set(["der", "die", "das", "ein", "eine", "einen", "einem", "einer", "eines"]);
const IRE_KURZ = new Set(["isti", "istis", "isse"]);

function varianten(l) {
  if (IRE_KURZ.has(l)) return new Set([l, "i" + l]);
  if (l.startsWith("i") && IRE_KURZ.has(l.slice(1))) return new Set([l, l.slice(1)]);
  return new Set([l]);
}

export const Pruefung = {
  /** Längenstriche und andere Akzente entfernen. */
  ohneAkzente(s) { return s.normalize("NFD").replace(/\p{M}+/gu, ""); },

  normLatein(s) { return Pruefung.ohneAkzente(s).toLowerCase().trim().replace(/\s+/g, " "); },

  latein(eingabe, loesung) {
    const e = Pruefung.normLatein(eingabe);
    if (!e) return false;
    return varianten(Pruefung.normLatein(loesung)).has(e);
  },

  /** Deutsche Antwort normalisieren. */
  normDeutsch(s) {
    let t = s.toLowerCase().replaceAll("ä", "ae").replaceAll("ö", "oe").replaceAll("ü", "ue").replaceAll("ß", "ss");
    t = Pruefung.ohneAkzente(t).replace(/[^a-z0-9 ]/g, " ");
    let w = t.split(" ").filter((x) => x);
    const ohneSich = w.filter((x) => x !== "sich");
    if (ohneSich.length) w = ohneSich;
    if (w.length > 1 && ARTIKEL.has(w[0])) w = w.slice(1);
    return w.join(" ");
  },

  /** Aus den akzeptierten Einträgen alle Vergleichsformen bilden (auch Teile bei / ; : ,). */
  zielformen(akzeptiert) {
    const roh = new Set();
    for (const a of akzeptiert) {
      roh.add(a);
      roh.add(a.replace(/\([^)]*\)/g, " "));
      roh.add(a.replaceAll("(", "").replaceAll(")", ""));
      for (const t of a.split(/[/;:,]/)) roh.add(t);
    }
    return new Set([...roh].map(Pruefung.normDeutsch).filter((x) => x));
  },

  erlaubteFehler(ziel) {
    const n = [...ziel].filter((c) => c !== " ").length;
    return n >= 9 ? 2 : n >= 5 ? 1 : 0;
  },

  levenshtein(a, b) {
    if (a === b) return 0;
    let prev = Array.from({ length: b.length + 1 }, (_, i) => i);
    let cur = new Array(b.length + 1).fill(0);
    for (let i = 1; i <= a.length; i++) {
      cur[0] = i;
      for (let j = 1; j <= b.length; j++) {
        const k = a[i - 1] === b[j - 1] ? 0 : 1;
        cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + k);
      }
      [prev, cur] = [cur, prev];
    }
    return prev[b.length];
  },

  /**
   * Deutsche Vokabelantwort prüfen → { richtig, fastRichtig, korrektur }.
   * fremde: normalisierte Bedeutungen anderer Vokabeln (eine Teilantwort, die genau dazu passt, gilt als grob falsch).
   */
  deutsch(eingabe, akzeptiert, fremde = new Set(), anzeige = null) {
    const ziele = Pruefung.zielformen(akzeptiert);
    const treffer = (teil) => {
      if (ziele.has(teil)) return { exakt: true };
      let best = null;
      for (const z of ziele) {
        const d = Pruefung.levenshtein(teil, z);
        if (d <= Pruefung.erlaubteFehler(z) && (!best || d < best.d)) best = { d };
      }
      return best ? { exakt: false } : null;
    };
    const ergebnis = (t) => t.some((x) => x.exakt) ? { richtig: true, fastRichtig: false, korrektur: null }
      : { richtig: true, fastRichtig: true, korrektur: anzeige };
    const ganz = Pruefung.normDeutsch(eingabe);
    if (!ganz) return { richtig: false };
    const g = treffer(ganz);
    if (g) return ergebnis([g]);
    const teile = eingabe.split(/[,;/]| und | oder /).map(Pruefung.normDeutsch).filter((x) => x);
    const gefunden = [];
    for (const t of teile) {
      const tr = treffer(t);
      if (tr) gefunden.push(tr);
      else if (fremde.has(t)) return { richtig: false };
    }
    if (!gefunden.length) return { richtig: false };
    return ergebnis(gefunden);
  },

  /** Normalisierte Bedeutungen fremder Vokabeln, ohne die, die auch für diese Vokabel gelten. */
  fremdeBedeutungen(eigene, alle) {
    const eigen = Pruefung.zielformen(eigene);
    const r = new Set();
    for (const a of alle) for (const z of Pruefung.zielformen(a)) if (!eigen.has(z)) r.add(z);
    return r;
  },
};
