// Alle Inhalte der App (entspricht daten/Inhalte.kt und daten/Modell.kt).
// Wird aus den geparsten JSON-Dateien gebaut: { vokabeln, stationen, saetze, bibliothek, grammatik, figuren }.

import { Pruefung } from "./pruefung.js";

/** Zeichen am Anfang und Ende entfernen (wie Kotlins trim(vararg chars)). */
export function trimZ(s, zeichen) {
  let a = 0, b = s.length;
  while (a < b && zeichen.includes(s[a])) a++;
  while (b > a && zeichen.includes(s[b - 1])) b--;
  return s.slice(a, b);
}

const KLEIN = new Set(["adv", "konj", "fw", "ausruf"]);

/** Vokabel mit den abgeleiteten Eigenschaften wie in Modell.kt. */
function vokabel(roh) {
  const v = {
    genus: null, deklination: null, klasse: null, hinweis: null, stamm: null, formen: null,
    deutschFormen: roh.deutsch_formen ?? {}, formVon: roh.form_von ?? null, nurPlural: !!roh.plural_only,
    wiederholung: !!roh.wiederholung, ortInVilla: !!roh.ort_in_villa, beispiel: null,
    ...roh,
  };
  v.istSubstantiv = v.wortart === "s";
  v.istVerb = v.wortart === "v";
  v.istKleinesWort = KLEIN.has(v.wortart);
  return v;
}

/** Satz mit Wortlisten wie in Modell.kt. */
function satz(roh) {
  const s = { versteckt: null, falsch: [], ...roh };
  const teile = s.la.split(" ").filter((w) => w);
  s.anzeigeWoerter = teile;
  s.woerter = teile.map((w) => trimZ(w, ",.!?:;„“\"")).filter((w) => w);
  s.rollenListe = s.rollen.split(" ").filter((r) => r);
  return s;
}

export class Inhalte {
  constructor(dateien) {
    const vok = dateien.vokabeln;
    this.vokabeln = vok.vokabeln.map(vokabel);
    this.namen = vok.namen.map((n) => ({ figur: null, ...n }));
    this.paeckchenListe = vok.paeckchen.map((p) => ({ lektion: [], ...p }));
    this.sachgruppen = vok.sachgruppen ?? [];
    this.saetze = dateien.saetze.saetze.map(satz);
    const st = dateien.stationen;
    this.level = st.level.map((l) => ({
      ...l, tippVorab: l.tipp_vorab, nachschlagenKostet: l.nachschlagen_kostet, sterneProzent: l.sterne_prozent,
    }));
    const r = st.regeln;
    this.regeln = {
      stationFreiAbSternen: r.station_frei_ab_sternen,
      levelFreiWennAlleStationen: r.level_frei_wenn_alle_stationen,
      schwacheWoerterAnteil: r.schwache_woerter_anteil,
      sicherNachRunden: r.schwach_wird_sicher_nach_runden,
      lob: r.lob,
    };
    // "paeckchen": "alle" (Station 6, Wiederholung) wird zur Liste aller Päckchen
    const alle = this.paeckchenListe.map((p) => p.id);
    this.stationen = st.stationen.map((s) => ({
      themen: [], kapitel: [], einstellungen: {}, ...s,
      paeckchen: typeof s.paeckchen === "string" ? alle : s.paeckchen,
    }));
    this.figuren = dateien.figuren.figuren.map((f) => ({ status: "frei", ...f }));
    this.bibliothek = dateien.bibliothek;
    this.grammatik = dateien.grammatik;

    this.vokNachId = new Map(this.vokabeln.map((v) => [v.id, v]));
    this.satzNachId = new Map(this.saetze.map((s) => [s.id, s]));
    this.nomen = new Map();
    this.verben = new Map();
    for (const v of this.vokabeln) {
      if (!v.formen) continue;
      if (v.istSubstantiv) this.nomen.set(v.id, { ...v.formen });
      else if (v.istVerb) {
        const m = {};
        for (const [k, roh] of Object.entries(v.formen)) {
          const f = { stamm: null, bv: null, endung: null, vor: null, ...roh };
          // „nōn dēbent“: Form ohne das vorangestellte nōn, das steht in vor
          if (f.vor != null && f.form.startsWith(f.vor)) f.form = f.form.slice(f.vor.length).trim();
          m[k] = f;
        }
        this.verben.set(v.id, m);
      }
    }
    this._wortIndex = null;
  }

  vokabel(id) { const v = this.vokNachId.get(id); if (!v) throw new Error(`Vokabel ${id} fehlt`); return v; }
  vokabelOderNull(id) { return this.vokNachId.get(id) ?? null; }
  satz(id) { const s = this.satzNachId.get(id); if (!s) throw new Error(`Satz ${id} fehlt`); return s; }
  station(nr) { return this.stationen.find((s) => s.nr === nr); }
  levelNr(nr) { return this.level.find((l) => l.nr === nr); }
  figur(id) { return this.figuren.find((f) => f.id === id) ?? null; }
  paeckchen(id) { return this.paeckchenListe.find((p) => p.id === id); }

  /** nom_sg, akk_sg, nom_pl, akk_pl, vok_sg → Form (nur Substantive). */
  nomenFormen(id) { return this.nomen.get(id) ?? {}; }
  /** sg3, pl3, inf → Baukasten { form, stamm, bv, endung, vor } (nur Verben mit Formen). */
  verbFormen(id) { return this.verben.get(id) ?? {}; }

  /** Vokabeln der Päckchen einer Station, in Päckchen-Reihenfolge. */
  woerterDerStation(nr) {
    return this.station(nr).paeckchen.flatMap((p) => this.paeckchen(p).woerter).map((id) => this.vokabel(id));
  }

  /** Vokabel zur Figur (über das lateinische Wort, z. B. avus → v024). */
  vokabelZurFigur(f) {
    return this.vokabeln.find((v) => v.istSubstantiv && Pruefung.normLatein(v.latein) === Pruefung.normLatein(f.latein)) ?? null;
  }

  nameZurFigur(figurId) { return this.namen.find((n) => n.figur === figurId) ?? null; }

  /** Einstellung einer Spielform an einer Station als Text (z. B. "genus_mf") oder null. */
  einstellungText(st, sf) { const e = st.einstellungen[sf]; return typeof e === "string" ? e : null; }
  /** Einstellung als Liste (z. B. ["akk_sg", "nom_pl"]) oder leer. */
  einstellungListe(st, sf) { const e = st.einstellungen[sf]; return Array.isArray(e) ? e : []; }

  /** Kapitel-Ids der Bibliothek. */
  get kapitelIds() { return (this.bibliothek.kapitel ?? []).map((k) => k.id); }
  /** Kapitel der Bibliothek als Objekt. */
  kapitel(id) { return (this.bibliothek.kapitel ?? []).find((k) => k.id === id) ?? null; }

  get wortIndex() {
    if (this._wortIndex) return this._wortIndex;
    const m = new Map();
    const rein = (wort, wer, form) => {
      const k = Pruefung.normLatein(trimZ(wort, "!?., "));
      if (!k) return;
      if (!m.has(k)) m.set(k, []);
      m.get(k).push([wer, form]);
    };
    for (const v of this.vokabeln) {
      rein(v.latein, v, null); rein(v.form, v, null);
      for (const [k, f] of Object.entries(this.nomenFormen(v.id))) rein(f, v, k);
      for (const [k, f] of Object.entries(this.verbFormen(v.id))) rein(f.form, v, k);
    }
    for (const n of this.namen) for (const [k, f] of Object.entries(n.formen)) rein(f, n, k);
    this._wortIndex = new Map();
    for (const [k, l] of m) {
      const gruppen = new Map();
      for (const [wer, form] of l) {
        if (!gruppen.has(wer)) gruppen.set(wer, []);
        if (form != null && !gruppen.get(wer).includes(form)) gruppen.get(wer).push(form);
      }
      this._wortIndex.set(k, [...gruppen].map(([wer, formen]) => ({
        vokabel: "wortart" in wer ? wer : null, name: "wortart" in wer ? null : wer, formen,
      })));
    }
    return this._wortIndex;
  }

  /** Vokabel bzw. Name zu einem Wort im Text (Satzzeichen und Längen egal), sonst leer. */
  wortSuchen(wort) {
    return this.wortIndex.get(Pruefung.normLatein(trimZ(wort, "!?.,:;„“\" "))) ?? [];
  }
}
