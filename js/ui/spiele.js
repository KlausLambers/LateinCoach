// Die 17 Spielformen einer Runde (entspricht ui/Spiele.kt).
// Latein wird nie getippt oder gesprochen eingegeben: nur Antippen, Ziehen, Einstellen, Auswählen.
// Deutsch darf getippt werden (S1, Level III).
//
// aufgabeInhalt(inh, a, level, fertig) baut das Spiel; fertig({ richtig, falsche }) wird genau einmal gerufen,
// danach sperrt sich das Spiel (wie gesperrt = true in der App) und zeigt das Ergebnis farbig.
// Jedes Spiel hält seinen Zustand in lokalen Variablen und zeichnet sich bei Änderungen mit zeichnen() neu.

import { h, neu, knopf, figur, pfeil, ziehbar, trifft } from "./gemeinsam.js";
import { Bezeichnung, formPruefen, gemischt, Sprechen } from "../logik.js";
import { Pruefung } from "../pruefung.js";
import { vorleser } from "./vorlesen.js";
import { spracheVerfuegbar, spracheingabe } from "./sprache.js";

/**
 * @param inh Inhalte
 * @param a Aufgabe (mit spielform "S1" … "S18")
 * @param level 1–3
 * @param fertig ({ richtig: boolean, falsche: string[] | null }) => void
 * @return HTMLElement
 */
export function aufgabeInhalt(inh, a, level, fertig) {
  const ctx = { gesperrt: false };
  const antworten = (richtig, falsche = null, eingabe = null) => {
    if (ctx.gesperrt) return;
    ctx.gesperrt = true;
    fertig({ richtig, falsche, eingabe });
  };
  const bauen = SPIELE[a.spielform];
  const inhalt = bauen ? bauen(a, ctx, antworten, inh) : h("p", { class: "body-large" }, `Unbekannte Spielform ${a.spielform}`);
  return h("div", { class: "spiel" }, inhalt);
}

// ---------------------------------------------------------------- Bausteine

const ZUSTAND = { neutral: "", gewaehlt: "gewaehlt", richtig: "richtig", falsch: "falsch", fertig: "fertig" };

/**
 * Wortkarte (Latein in Serifenschrift). zustand: neutral, gewaehlt, richtig, falsch, fertig.
 * klick: Antippen; ziehen(x, y): Loslassen nach dem Ziehen (dann geht beides, über ziehbar()).
 */
function wortKarte(text, { latein = true, zustand = "neutral", klein = false, breit = false, klick = null, ziehen = null } = {}) {
  const klassen = ["wortkarte", latein ? (klein ? "klein" : "") : "deutsch", ZUSTAND[zustand], breit ? "breit" : ""]
    .filter(Boolean).join(" ");
  if (!klick && !ziehen) return h("span", { class: klassen + " still" }, text);
  const el = h("button", { type: "button", class: klassen }, text);
  // Karten liegen teils in antippbaren Flächen (Korb, Figur): der Tipp gilt nur der Karte
  el.addEventListener("click", (e) => e.stopPropagation());
  if (ziehen) ziehbar(el, { ziel: ziehen, tippen: klick });
  else el.addEventListener("click", klick);
  return el;
}

function hinweis(text) { return h("p", { class: "title-medium hinweis" }, text); }

/** Große Auswahlknöpfe in zwei Spalten. beiAntwort(richtig) wird beim ersten Antippen gerufen. */
function auswahl(optionen, richtig, latein, ctx, beiAntwort) {
  let gewaehlt = null;
  const el = h("div", { class: "auswahl" });
  const zeichnen = () => neu(el, optionen.map((o, i) => {
    const z = gewaehlt == null ? "" : i === richtig ? "richtig" : i === gewaehlt ? "falsch" : "";
    return h("button", {
      type: "button", class: ["wahl", latein ? "latein-text" : "", z].filter(Boolean).join(" "),
      onclick: () => {
        if (ctx.gesperrt || gewaehlt != null) return;
        gewaehlt = i;
        zeichnen();
        beiAntwort(i === richtig, o);
      },
    }, o);
  }));
  zeichnen();
  return el;
}

function pruefenKnopf(aktiv, klick, text = "Prüfen") {
  return h("div", { class: "pruefen" }, knopf(text, klick, "", { type: "button", disabled: !aktiv }));
}

/** Großes Latein mit Lautsprecher zum Vorlesen. */
function lateinGross(text, klasse = "latein") {
  return h("div", { class: "latein-gross" },
    h("span", { class: klasse }, text),
    vorleser.bereit
      ? knopf("🔊", () => vorleser.sprich(Sprechen.latein(text)), "text lautsprecher", { type: "button", "aria-label": "Vorlesen" })
      : null);
}

/** Pfeilknopf fürs Einstellen; richtung "links", "rechts", "hoch", "runter". */
function pfeilKnopf(richtung, aktiv, klick) {
  return h("button", { type: "button", class: "pfeil-knopf", disabled: !aktiv, onclick: aktiv ? klick : null,
    "aria-label": { links: "zurück", rechts: "weiter", hoch: "hoch", runter: "runter" }[richtung] },
  pfeil(richtung, 22, "#fff"));
}

const anzeigeEndung = (e) => (e === "" ? "–" : e);

/** Index des Elements, über dem (x, y) liegt, sonst -1. */
const getroffen = (elemente, x, y) => elemente.findIndex((el) => el && trifft(el, x, y));

// ---------------------------------------------------------------- S1 Vokabel

function s1(a, ctx, antworten) {
  let auswahlModus = !a.frei;
  const koerper = h("div");
  const zeichnen = () => {
    if (auswahlModus) {
      neu(koerper, auswahl(a.optionen, a.richtig, false, ctx, (r, w) => antworten(r, null, w)));
      return;
    }
    const feld = h("input", {
      type: "text", autocomplete: "off", autocapitalize: "off", autocorrect: "off", spellcheck: "false",
      enterkeyhint: "done", lang: "de", "aria-label": "Auf Deutsch",
    });
    let lieber = null;
    const pruefen = () => {
      if (pruefKnopf.disabled || ctx.gesperrt) return;
      const r = Pruefung.deutsch(feld.value, a.akzeptiert ?? []).richtig;
      feld.disabled = true;
      pruefKnopf.disabled = true;
      lieber?.remove();
      antworten(r, null, feld.value.trim());
    };
    const pruefKnopf = knopf("Prüfen", pruefen, "", { type: "button", disabled: true });
    feld.addEventListener("input", () => { pruefKnopf.disabled = !feld.value.trim() || ctx.gesperrt; });
    feld.addEventListener("keydown", (e) => { if (e.key === "Enter") { e.preventDefault(); pruefen(); } });
    lieber = knopf("Lieber auswählen", () => { auswahlModus = true; zeichnen(); }, "text", { type: "button" });
    const status = h("p", { class: "body-medium hell sprach-status" });
    // Mikrofon nur für Deutsch; Latein wird nie gesprochen
    const mikro = spracheVerfuegbar()
      ? knopf("🎤", () => {
        if (feld.disabled) return;
        spracheingabe((text) => {
          if (feld.disabled) return;
          feld.value = text;
          feld.dispatchEvent(new Event("input"));
        }, (t) => { status.textContent = t ?? ""; });
      }, "text mikro", { type: "button", "aria-label": "Auf Deutsch sprechen" })
      : null;
    neu(koerper,
      h("label", { class: "spalte" }, h("span", { class: "label-medium hell" }, "Auf Deutsch (tippen oder 🎤 sprechen)"),
        h("div", { class: "eingabe-zeile" }, feld, mikro)),
      status,
      h("div", { class: "zeile pruefen" }, pruefKnopf, lieber));
  };
  zeichnen();
  return h("div", null, hinweis("Was heißt das?"), lateinGross(a.latein), koerper);
}

// ---------------------------------------------------------------- S2 Wortwolke

function s2(a, ctx, antworten) {
  const paare = a.paare;
  const links = gemischt(paare);
  const rechts = gemischt(paare);
  const gefunden = [];
  const falsche = [];
  let l = null, r = null, fehlerPaar = null, fehlerTimer = null;
  const root = h("div");
  const versuch = () => {
    if (l == null || r == null) return;
    if (l === r) {
      gefunden.push(l);
      if (gefunden.length === paare.length) antworten(falsche.length === 0, [...new Set(falsche)]);
    } else {
      if (!falsche.includes(l)) falsche.push(l);
      fehlerPaar = [l, r];
      clearTimeout(fehlerTimer);
      fehlerTimer = setTimeout(() => { fehlerPaar = null; zeichnen(); }, 700);
    }
    l = null; r = null;
  };
  const zeichnen = () => neu(root,
    hinweis("Finde die Paare: Tippe ein lateinisches und ein deutsches Wort an."),
    h("div", { class: "zwei-spalten" },
      h("div", { class: "karten" }, links.map((p) => {
        const z = gefunden.includes(p.vokId) ? "fertig" : fehlerPaar?.[0] === p.vokId ? "falsch" : l === p.vokId ? "gewaehlt" : "neutral";
        return wortKarte(p.latein, { zustand: z, klick: () => {
          if (ctx.gesperrt || gefunden.includes(p.vokId)) return;
          l = p.vokId; versuch(); zeichnen();
        } });
      })),
      h("div", { class: "karten" }, rechts.map((p) => {
        const z = gefunden.includes(p.vokId) ? "fertig" : fehlerPaar?.[1] === p.vokId ? "falsch" : r === p.vokId ? "gewaehlt" : "neutral";
        return wortKarte(p.deutsch, { latein: false, zustand: z, klick: () => {
          if (ctx.gesperrt || gefunden.includes(p.vokId)) return;
          r = p.vokId; versuch(); zeichnen();
        } });
      }))));
  zeichnen();
  return root;
}

// ---------------------------------------------------------------- S3 Endungsrad

function s3(a, ctx, antworten) {
  // Das Rad startet nie auf der richtigen Endung
  let i = Math.max(0, a.endungen.findIndex((e) => !a.richtige.includes(e)));
  let geprueft = false;
  const n = a.endungen.length;
  const root = h("div");
  const zeichnen = () => neu(root,
    hinweis(`Stell die Endung ein: ${Bezeichnung.FORM[a.ziel]} von „${a.grundform}“`),
    h("div", { class: "zeile einstellen" },
      pfeilKnopf("links", !geprueft, () => { i = (i - 1 + n) % n; zeichnen(); }),
      h("span", { class: "latein" }, a.stamm),
      h("span", { class: "latein endung-box" }, anzeigeEndung(a.endungen[i])),
      pfeilKnopf("rechts", !geprueft, () => { i = (i + 1) % n; zeichnen(); })),
    pruefenKnopf(!geprueft && !ctx.gesperrt, () => {
      if (geprueft || ctx.gesperrt) return;
      geprueft = true;
      antworten(a.richtige.includes(a.endungen[i]));
      zeichnen();
    }));
  zeichnen();
  return root;
}

// ---------------------------------------------------------------- S4 Endung zu Stamm

function s4(a, ctx, antworten) {
  const belegt = new Map(); // Ziel → Karte
  let karte = null;
  let geprueft = false;
  const root = h("div");
  const benutzt = (ki) => [...belegt.values()].includes(ki);
  const setzen = (zi, c) => {
    for (const [k, v] of [...belegt]) if (v === c) belegt.delete(k);
    belegt.set(zi, c);
    karte = null;
  };
  const zeichnen = () => {
    const luecken = [];
    const zeilen = a.ziele.map((z, zi) => {
      const k = belegt.get(zi);
      const zst = geprueft && k != null && a.karten[k] === z.richtig ? "richtig" : geprueft ? "falsch" : "neutral";
      const luecke = wortKarte(k != null ? a.karten[k] : " ? ", { zustand: zst, klick: () => {
        if (geprueft || ctx.gesperrt) return;
        if (karte != null) setzen(zi, karte);
        else belegt.delete(zi);
        zeichnen();
      } });
      luecke.classList.add("luecke-karte");
      luecken.push(luecke);
      return h("div", { class: "zeile stamm-zeile" },
        h("span", { class: "latein-mittel" }, z.stamm),
        luecke,
        h("span", { class: "body-large hell" }, Bezeichnung.FORM[z.ziel]));
    });
    neu(root,
      hinweis("Zieh die Endungen an die Stämme: Tippe eine Endung und dann die Lücke."),
      zeilen,
      h("div", { class: "karten", style: { marginTop: "8px" } }, a.karten.map((t, ki) => {
        const z = benutzt(ki) ? "fertig" : karte === ki ? "gewaehlt" : "neutral";
        const frei = !geprueft && !ctx.gesperrt && !benutzt(ki);
        return wortKarte("-" + t, {
          zustand: z,
          klick: () => { if (!geprueft && !benutzt(ki)) { karte = ki; zeichnen(); } },
          ziehen: frei ? (x, y) => {
            if (geprueft || ctx.gesperrt) return;
            const zi = getroffen(luecken, x, y);
            if (zi >= 0) { setzen(zi, ki); zeichnen(); }
          } : null,
        });
      })),
      pruefenKnopf(!geprueft && !ctx.gesperrt && belegt.size === a.ziele.length, () => {
        if (geprueft || ctx.gesperrt) return;
        geprueft = true;
        const falsch = a.ziele.filter((z, zi) => a.karten[belegt.get(zi)] !== z.richtig).map((z) => z.vokId);
        antworten(falsch.length === 0, falsch);
        zeichnen();
      }));
  };
  zeichnen();
  return root;
}

// ---------------------------------------------------------------- S5 Form bestimmen

function s5(a, ctx, antworten) {
  const wahl = {};
  let geprueft = false;
  const root = h("div");
  const zeichnen = () => neu(root,
    hinweis("Bestimme die Form" + (a.grundform !== a.form ? ` (von „${a.grundform}“)` : "")),
    lateinGross(a.form),
    a.merkmale.map((m) => [
      h("div", { class: "label-large merkmal" }, Bezeichnung.MERKMAL[m] ?? ""),
      h("div", { class: "karten" }, (Bezeichnung.WERTE[m] ?? []).map((w) => {
        const text = m === "genus" ? (Bezeichnung.GENUS[w] ?? "") : w;
        const richtigHier = a.loesungen.some((l) => l[m] === w);
        const z = geprueft && wahl[m] === w ? (richtigHier ? "richtig" : "falsch") : wahl[m] === w ? "gewaehlt" : "neutral";
        return wortKarte(text, { latein: false, zustand: z, klick: () => {
          if (geprueft || ctx.gesperrt) return;
          wahl[m] = w; zeichnen();
        } });
      })),
    ]),
    pruefenKnopf(!geprueft && !ctx.gesperrt && a.merkmale.every((m) => m in wahl), () => {
      if (geprueft || ctx.gesperrt) return;
      geprueft = true;
      antworten(formPruefen(a, { ...wahl }));
      zeichnen();
    }));
  zeichnen();
  return root;
}

// ---------------------------------------------------------------- S6 Körbe

function s6(a, ctx, antworten) {
  const korb = new Map(); // Karte → Korb
  let karte = null;
  let geprueft = false;
  const root = h("div");
  const zeichnen = () => {
    const koerbe = [];
    const ablage = h("div", { class: "karten ablage-oben" });
    const ablegen = (i, x, y) => {
      if (geprueft || ctx.gesperrt) return;
      const ki = getroffen(koerbe, x, y);
      if (ki >= 0) { korb.set(i, ki); karte = null; zeichnen(); }
      else if (korb.has(i) && trifft(ablage, x, y)) { korb.delete(i); zeichnen(); }
    };
    a.karten.forEach((k, i) => {
      if (korb.has(i)) return;
      ablage.append(wortKarte(k.text, {
        zustand: karte === i ? "gewaehlt" : "neutral",
        klick: () => { if (!geprueft) { karte = i; zeichnen(); } },
        ziehen: !geprueft && !ctx.gesperrt ? (x, y) => ablegen(i, x, y) : null,
      }));
    });
    const reihe = h("div", { class: "koerbe" }, a.koerbe.map((name, ki) => {
      const drin = [...korb].filter(([, v]) => v === ki).map(([i]) => i).sort((x, y) => x - y);
      const el = h("div", {
        class: "korb",
        onclick: () => {
          if (geprueft || ctx.gesperrt || karte == null) return;
          korb.set(karte, ki); karte = null; zeichnen();
        },
      },
      h("div", { class: "title-medium korb-name" }, name),
      drin.map((i) => {
        const z = !geprueft ? "neutral" : a.loesung[i] === ki ? "richtig" : "falsch";
        // Ist eine Karte gewählt, legt auch ein Tipp auf eine Karte im Korb sie hier ab
        return wortKarte(a.karten[i].text, {
          zustand: z, klein: true,
          klick: () => {
            if (geprueft || ctx.gesperrt) return;
            if (karte != null) { korb.set(karte, ki); karte = null; } else korb.delete(i);
            zeichnen();
          },
          ziehen: !geprueft && !ctx.gesperrt ? (x, y) => ablegen(i, x, y) : null,
        });
      }));
      koerbe.push(el);
      return el;
    }));
    neu(root,
      hinweis("Sortiere die Wörter in die Körbe: Karte antippen, dann den Korb."),
      ablage,
      reihe,
      pruefenKnopf(!geprueft && !ctx.gesperrt && korb.size === a.karten.length, () => {
        if (geprueft || ctx.gesperrt) return;
        geprueft = true;
        const falsch = a.karten.map((_, i) => i).filter((i) => korb.get(i) !== a.loesung[i]);
        antworten(falsch.length === 0, falsch.map((i) => a.karten[i].vokId).filter((v) => v != null));
        zeichnen();
      }));
  };
  zeichnen();
  return root;
}

// ---------------------------------------------------------------- S7 Satzlücke

function satzZeile(woerter, luecke = null, lueckenText = null) {
  return h("div", { class: "satz-zeile" }, woerter.map((w, i) => i === luecke
    ? h("span", { class: "latein-mittel satz-luecke" }, lueckenText ?? "…")
    : h("span", { class: "latein-mittel satz-wort" }, w)));
}

function s7(a, ctx, antworten) {
  let gewaehlt = null;
  const root = h("div");
  const wahl = auswahl(a.optionen, a.richtig, true, ctx, (r) => {
    gewaehlt = a.richtig;
    antworten(r);
    zeichnen();
  });
  const zeichnen = () => neu(root,
    hinweis("Welche Form passt in die Lücke?"),
    satzZeile(a.woerterAnzeige, a.luecke, gewaehlt != null ? a.optionen[gewaehlt] : null),
    h("p", { class: "satz-deutsch" }, a.deutsch),
    h("div", { style: { height: "12px" } }),
    wahl);
  zeichnen();
  return root;
}

// ---------------------------------------------------------------- S8 Satz übersetzen

function s8(a, ctx, antworten) {
  const karten = a.karten ?? [];
  const kopf = [
    hinweis(karten.length === 0 ? "Was heißt der Satz?" : "Leg die deutschen Wörter in die richtige Reihenfolge."),
    lateinGross(a.la, "latein-mittel"),
  ];
  if (karten.length === 0) return h("div", null, kopf, auswahl(a.optionen, a.richtig, false, ctx, (r, w) => antworten(r, null, w)));

  const gelegt = [];
  let geprueft = false;
  const loesung = a.loesungKarten ?? [];
  const koerper = h("div");
  const zeichnen = () => {
    const ablage = h("div", { class: "ablage" }, gelegt.map((k, pos) => {
      const z = !geprueft ? "neutral" : karten[k] === loesung[pos] ? "richtig" : "falsch";
      return wortKarte(karten[k], { latein: false, zustand: z, klick: () => {
        if (geprueft) return;
        gelegt.splice(pos, 1); zeichnen();
      } });
    }));
    neu(koerper,
      ablage,
      h("div", { class: "karten", style: { marginTop: "8px" } }, karten.map((t, k) => {
        if (gelegt.includes(k)) return null;
        const legen = () => { if (!geprueft && !ctx.gesperrt) { gelegt.push(k); zeichnen(); } };
        return wortKarte(t, { latein: false, klick: legen,
          ziehen: !geprueft && !ctx.gesperrt ? (x, y) => { if (trifft(ablage, x, y)) legen(); } : null });
      })),
      pruefenKnopf(!geprueft && !ctx.gesperrt && gelegt.length === karten.length, () => {
        if (geprueft || ctx.gesperrt) return;
        geprueft = true;
        const folge = gelegt.map((k) => karten[k]);
        antworten(folge.length === loesung.length && folge.every((t, i) => t === loesung[i]));
        zeichnen();
      }));
  };
  zeichnen();
  return h("div", null, kopf, koerper);
}

// ---------------------------------------------------------------- S9 Wer ist das?

function s9(a, ctx, antworten) {
  const schilder = gemischt(a.schilder.map((_, i) => i));
  const an = new Map(); // Figur → Schild
  let schild = null;
  let geprueft = false;
  const root = h("div");
  const anheften = (fi, s) => {
    for (const [k, v] of [...an]) if (v === s) an.delete(k);
    an.set(fi, s);
    schild = null;
  };
  const vergeben = (s) => [...an.values()].includes(s);
  const zeichnen = () => {
    const spalten = a.figuren.map((fig, fi) => {
      const s = an.get(fi);
      const z = !geprueft ? "neutral" : s === fi ? "richtig" : "falsch";
      return h("div", {
        class: "figur-spalte",
        onclick: () => {
          if (geprueft || ctx.gesperrt) return;
          if (schild != null) anheften(fi, schild); else an.delete(fi);
          zeichnen();
        },
      },
      figur(fig, { class: "figur-gross" }),
      wortKarte(s != null ? a.schilder[s].text : "?", { zustand: z, klein: true }));
    });
    neu(root,
      hinweis("Wer ist das? Tippe ein Namensschild an und dann die passende Figur."),
      h("div", { class: "figuren-reihe" }, spalten),
      h("div", { class: "karten", style: { marginTop: "8px" } }, schilder.map((s) => {
        const z = vergeben(s) ? "fertig" : schild === s ? "gewaehlt" : "neutral";
        return wortKarte(a.schilder[s].text, {
          zustand: z,
          klick: () => { if (!geprueft && !vergeben(s)) { schild = s; zeichnen(); } },
          ziehen: !geprueft && !ctx.gesperrt && !vergeben(s) ? (x, y) => {
            if (geprueft || ctx.gesperrt) return;
            const fi = getroffen(spalten, x, y);
            if (fi >= 0) { anheften(fi, s); zeichnen(); }
          } : null,
        });
      })),
      pruefenKnopf(!geprueft && !ctx.gesperrt && an.size === a.figuren.length, () => {
        if (geprueft || ctx.gesperrt) return;
        geprueft = true;
        const falsch = a.figuren.map((_, i) => i).filter((i) => an.get(i) !== i)
          .map((i) => a.schilder[i].vokId).filter((v) => v != null);
        antworten(falsch.length === 0, falsch);
        zeichnen();
      }));
  };
  zeichnen();
  return root;
}

// ---------------------------------------------------------------- S10 Anrede

function s10(a, ctx, antworten) {
  return h("div", { class: "anrede" },
    a.figur ? figur(a.figur, { class: "figur-anrede" }) : null,
    h("div", { class: "fuell" },
      hinweis(`Begrüße: ${a.wer}`),
      auswahl(a.optionen, a.richtig, true, ctx, (r, w) => antworten(r, null, w))));
}

// ---------------------------------------------------------------- S11 Satzglieder

function s11(a, ctx, antworten) {
  let schritt = 0;
  const markiert = new Map(); // Wort → Rolle
  let fehler = false;
  let falschGetippt = null, falschTimer = null;
  const root = h("div");
  const zeichnen = () => {
    const rolle = a.gesucht[schritt] ?? null;
    neu(root,
      hinweis(rolle != null
        ? `Tippe das ${Bezeichnung.ROLLE[rolle]} an` + (a.rollen.filter((r) => r === rolle).length > 1 ? " (alle Wörter)." : ".")
        : "Geschafft!"),
      h("div", { class: "karten" }, a.woerterAnzeige.map((w, i) => {
        const z = i === falschGetippt ? "falsch" : markiert.has(i) ? "richtig" : "neutral";
        return h("div", { class: "wort-mit-rolle" },
          wortKarte(w, { zustand: z, klick: () => {
            if (ctx.gesperrt || rolle == null || markiert.has(i)) return;
            if (a.rollen[i] === rolle) {
              markiert.set(i, rolle);
              if (a.rollen.every((r, j) => r !== rolle || markiert.has(j))) {
                schritt++;
                if (schritt >= a.gesucht.length) antworten(!fehler);
              }
            } else {
              fehler = true;
              falschGetippt = i;
              clearTimeout(falschTimer);
              falschTimer = setTimeout(() => { falschGetippt = null; zeichnen(); }, 600);
            }
            zeichnen();
          } }),
          h("span", { class: "rolle-text" }, markiert.has(i) ? Bezeichnung.ROLLE[markiert.get(i)] : ""));
      })),
      h("p", { class: "satz-deutsch" }, a.deutsch),
      a.versteckt != null && rolle == null
        ? h("p", { class: "body-large versteckt" }, `Das Subjekt steckt in der Endung des Prädikats: „${a.versteckt}“.`)
        : null);
  };
  zeichnen();
  return root;
}

// ---------------------------------------------------------------- S12 Geschichte ordnen

function s12(a, ctx, antworten) {
  const gelegt = [];
  let geprueft = false;
  const root = h("div");
  const zeichnen = () => neu(root,
    hinweis("Bring Cornēlias Geschichte in die richtige Reihenfolge. Die Buchstaben verraten das Lösungswort."),
    h("div", { class: "loesungswort" }, a.saetzeRichtig.map((_, pos) => {
      const s = gelegt[pos];
      return h("span", { class: "title-large buchstabe-feld" + (s != null ? " voll" : "") }, s != null ? a.loesungswort[s] ?? "" : "");
    })),
    gelegt.map((s, pos) => {
      const z = !geprueft ? "neutral" : s === pos ? "richtig" : "falsch";
      return wortKarte(`${pos + 1}. ${a.saetzeRichtig[s]}`, { zustand: z, klein: true, breit: true, klick: () => {
        if (geprueft) return;
        gelegt.splice(pos, 1); zeichnen();
      } });
    }),
    h("div", { style: { height: "8px" } }),
    a.gemischt.filter((s) => !gelegt.includes(s)).map((s) =>
      wortKarte(a.saetzeRichtig[s], { klein: true, breit: true, klick: () => {
        if (geprueft || ctx.gesperrt) return;
        gelegt.push(s); zeichnen();
      } })),
    pruefenKnopf(!geprueft && !ctx.gesperrt && gelegt.length === a.saetzeRichtig.length, () => {
      if (geprueft || ctx.gesperrt) return;
      geprueft = true;
      antworten(gelegt.every((s, i) => s === i));
      zeichnen();
    }));
  zeichnen();
  return root;
}

// ---------------------------------------------------------------- S13 Issas Durcheinander

function s13(a, ctx, antworten) {
  let gelegt = [];
  let fehler = false;
  let geloest = false;
  let stand = 0; // wie der Schlüssel von LaunchedEffect(wort): jede Änderung bricht das Zurücksetzen ab
  const root = h("div");
  let wahl = null;
  const geaendert = () => {
    const meins = ++stand;
    if (gelegt.length === a.buchstaben.length) {
      const wort = gelegt.map((i) => a.buchstaben[i]).join("");
      if (wort === a.wort) geloest = true;
      else {
        fehler = true;
        setTimeout(() => { if (stand === meins) { gelegt = []; stand++; zeichnen(); } }, 800);
      }
    }
    zeichnen();
  };
  const zeichnen = () => neu(root,
    h("div", { class: "zeile" }, figur("catella-issa", { class: "figur-issa" }),
      hinweis("Issa hat ein Wort zerwühlt! Tippe die Buchstaben in der richtigen Reihenfolge an.")),
    h("div", { class: "buchstaben" }, a.buchstaben.map((_, pos) => {
      const b = gelegt[pos];
      const aktiv = b != null && !geloest;
      return h(aktiv ? "button" : "span", {
        type: aktiv ? "button" : null,
        class: "latein-mittel buchstabe gelegt" + (geloest ? " geloest" : ""),
        onclick: aktiv ? () => { gelegt.splice(pos, 1); geaendert(); } : null,
      }, b != null ? a.buchstaben[b] : "");
    })),
    !geloest ? h("div", { class: "buchstaben" }, a.buchstaben.map((b, i) => {
      const weg = gelegt.includes(i);
      return h("button", {
        type: "button", class: "latein-mittel buchstabe" + (weg ? " benutzt" : ""),
        onclick: () => { if (!gelegt.includes(i) && !ctx.gesperrt) { gelegt.push(i); geaendert(); } },
      }, weg ? "" : b);
    })) : null,
    geloest ? [
      hinweis("Und was heißt das?"),
      wahl ??= auswahl(a.optionen, a.richtig, false, ctx, (r) => antworten(r && !fehler)),
    ] : null);
  zeichnen();
  return root;
}

// ---------------------------------------------------------------- S14 Irrläufer

function s14(a, ctx, antworten) {
  let karte = null;
  let fertigGetippt = false;
  let wahl = null;
  const root = h("div");
  const zeichnen = () => neu(root,
    hinweis("Ein Wort passt nicht zu den anderen. Welches?"),
    h("div", { class: "karten" }, a.karten.map((k, i) => {
      const z = fertigGetippt && i === a.irrlaeufer ? "richtig"
        : fertigGetippt && i === karte ? "falsch"
          : karte === i ? "gewaehlt" : "neutral";
      return wortKarte(k.text, { zustand: z, klick: () => {
        if (fertigGetippt || ctx.gesperrt) return;
        karte = i; zeichnen();
      } });
    })),
    karte != null ? [
      hinweis("Warum?"),
      wahl ??= auswahl(a.gruende, a.richtigerGrund, false, ctx, (r) => {
        fertigGetippt = true;
        antworten(r && karte === a.irrlaeufer);
        zeichnen();
      }),
    ] : null);
  zeichnen();
  return root;
}

// ---------------------------------------------------------------- S15 Kleine Wörter fischen

function s15(a, ctx, antworten) {
  const gewaehlt = [];
  let geprueft = false;
  let rest = a.sekunden ?? 0;
  const root = h("div");
  const pruefen = () => {
    if (geprueft) return;
    geprueft = true;
    const falsch = a.karten.map((_, i) => i).filter((i) => gewaehlt.includes(i) !== a.klein[i]);
    antworten(falsch.length === 0, falsch.map((i) => a.karten[i].vokId).filter((v) => v != null));
    zeichnen();
  };
  const zeichnen = () => neu(root,
    hinweis("Fisch alle kleinen Wörter heraus (die ihre Form nie ändern)."),
    a.sekunden != null ? h("p", { class: "title-large uhr" }, `⏱ ${rest} s`) : null,
    h("div", { class: "karten" }, a.karten.map((k, i) => {
      const z = geprueft && a.klein[i] ? (gewaehlt.includes(i) ? "richtig" : "falsch")
        : geprueft && gewaehlt.includes(i) ? "falsch"
          : gewaehlt.includes(i) ? "gewaehlt" : "neutral";
      return wortKarte(k.text, { zustand: z, klick: () => {
        if (geprueft || ctx.gesperrt) return;
        const p = gewaehlt.indexOf(i);
        if (p >= 0) gewaehlt.splice(p, 1); else gewaehlt.push(i);
        zeichnen();
      } });
    })),
    pruefenKnopf(!geprueft && !ctx.gesperrt && gewaehlt.length > 0, pruefen));
  zeichnen();
  if (a.sekunden != null) {
    // Die Uhr läuft nur, solange das Spiel auf der Seite steht
    let warDrin = false, ticks = 0;
    const uhr = setInterval(() => {
      ticks++;
      if (!root.isConnected) {
        if (warDrin || ticks > 3) clearInterval(uhr);
        return;
      }
      warDrin = true;
      if (geprueft) { clearInterval(uhr); return; }
      rest--;
      if (rest <= 0) {
        clearInterval(uhr);
        if (!geprueft && !ctx.gesperrt) pruefen(); else zeichnen();
        return;
      }
      zeichnen();
    }, 1000);
  }
  return root;
}

// ---------------------------------------------------------------- S16 Memory

function s16(a, ctx, antworten) {
  // Nur die Zeit zählt: Fehlversuche und schon gesehene Karten sind egal. Die Uhr startet beim ersten Aufdecken.
  const karten = gemischt(a.paare.flatMap((p) => [
    { text: p.latein, latein: true, id: p.vokId },
    { text: p.deutsch, latein: false, id: p.vokId },
  ]));
  let offen = [];
  const gefunden = [];
  const sekunden = a.sekunden ?? 45;
  let rest = sekunden;
  let uhr = null;
  let vorbei = false;
  const spalten = karten.length > 12 ? 5 : 4;
  const root = h("div");
  const anhalten = () => { if (uhr) { clearInterval(uhr); uhr = null; } };
  const uhrStarten = () => {
    if (uhr || vorbei) return;
    uhr = setInterval(() => {
      // Die Uhr läuft nur, solange das Spiel auf der Seite steht
      if (!root.isConnected || ctx.gesperrt) { anhalten(); return; }
      rest--;
      if (rest <= 0) {
        rest = 0;
        anhalten();
        vorbei = true;
        offen = [];
        zeichnen();
        antworten(false, a.paare.map((p) => p.vokId).filter((id) => !gefunden.includes(id)));
        return;
      }
      zeichnen();
    }, 1000);
  };
  const zeichnen = () => neu(root,
    hinweis(`Latein-Memory: Finde alle Paare in ${sekunden} Sekunden.`),
    h("p", { class: "title-large uhr" + (rest <= 10 ? " knapp" : "") }, rest > 0 ? `⏱ ${rest} s` : "⏱ Zeit um!"),
    h("div", { class: "memory", style: { gridTemplateColumns: `repeat(${spalten}, minmax(0, 150px))` } }, karten.map((k, i) => {
      const sichtbar = vorbei || offen.includes(i) || gefunden.includes(k.id);
      const klasse = "memory-karte" + (!sichtbar ? " verdeckt" : gefunden.includes(k.id) ? " gefunden" : "");
      return h("button", {
        type: "button", class: klasse, "aria-label": sichtbar ? null : "verdeckte Karte",
        onclick: () => {
          if (sichtbar || offen.length >= 2 || ctx.gesperrt || vorbei) return;
          uhrStarten();
          offen.push(i);
          if (k.latein && vorleser.automatisch) vorleser.sprich(Sprechen.latein(k.text));
          if (offen.length === 2) {
            const [x, y] = offen;
            if (karten[x].id === karten[y].id) {
              gefunden.push(karten[x].id);
              offen = [];
              if (gefunden.length === a.paare.length) { anhalten(); antworten(true); }
            } else {
              setTimeout(() => { offen = []; if (!vorbei) zeichnen(); }, 1100);
            }
          }
          zeichnen();
        },
      }, sichtbar ? h("span", { class: k.latein ? "latein-klein" : "body-medium" }, k.text) : h("span", { class: "stern" }, "✦"));
    })));
  zeichnen();
  return root;
}

// ---------------------------------------------------------------- S17 Baukasten Verb

function s17(a, ctx, antworten) {
  let s = 0;
  let b = 0;
  // Startstellung ist nie schon die Lösung: die Endung steht anfangs falsch
  let e = Math.max(0, a.endungen.findIndex((x) => x !== a.richtigEndung));
  let geprueft = false;
  const root = h("div");
  const spalte = (werte, i, setze) => h("div", { class: "bau-spalte" },
    pfeilKnopf("hoch", !geprueft, () => { setze((i - 1 + werte.length) % werte.length); zeichnen(); }),
    h("span", { class: "latein bau-feld" }, anzeigeEndung(werte[i])),
    pfeilKnopf("runter", !geprueft, () => { setze((i + 1) % werte.length); zeichnen(); }));
  const zeichnen = () => neu(root,
    hinweis(`Bau das Verb: „${a.zielDeutsch}“`),
    h("div", { class: "zeile baukasten" },
      spalte(a.staemme, s, (x) => { s = x; }),
      a.bindevokale.length > 1 ? spalte(a.bindevokale, b, (x) => { b = x; }) : null,
      spalte(a.endungen, e, (x) => { e = x; })),
    h("p", { class: "latein-mittel bau-ergebnis" }, "= " + a.staemme[s] + (a.bindevokale[b] ?? "") + a.endungen[e]),
    pruefenKnopf(!geprueft && !ctx.gesperrt, () => {
      if (geprueft || ctx.gesperrt) return;
      geprueft = true;
      antworten(a.staemme[s] === a.richtigStamm && (a.bindevokale[b] ?? "") === a.richtigBv && a.endungen[e] === a.richtigEndung);
      zeichnen();
    }));
  zeichnen();
  return root;
}

// ---------------------------------------------------------------- S18 Latein schreiben

function s18(a, ctx, antworten) {
  // Latein mit der Tastatur (kein Mikrofon: Latein wird nie gesprochen)
  const feld = h("input", {
    type: "text", class: "latein-eingabe", autocomplete: "off", autocapitalize: "off", autocorrect: "off",
    spellcheck: "false", enterkeyhint: "done", lang: "la", "aria-label": "Auf Latein",
  });
  const pruefen = () => {
    if (pruefKnopf.disabled || ctx.gesperrt) return;
    feld.disabled = true;
    pruefKnopf.disabled = true;
    antworten(Pruefung.latein(feld.value, a.loesung), null, feld.value.trim());
  };
  const pruefKnopf = knopf("Prüfen", pruefen, "", { type: "button", disabled: true });
  feld.addEventListener("input", () => { pruefKnopf.disabled = !feld.value.trim() || ctx.gesperrt; });
  feld.addEventListener("keydown", (e) => { if (e.key === "Enter") { e.preventDefault(); pruefen(); } });
  const frage = a.art === "form"
    ? h("div", null,
      h("p", { class: "body-large" }, "Schreib diese Form von"),
      h("p", { class: "latein-mittel" }, a.grundform),
      h("p", { class: "body-medium hell" }, `(${a.deutsch})`))
    : h("p", { class: "title-large" }, `„${a.deutsch}“`);
  setTimeout(() => { if (feld.isConnected && !feld.disabled) feld.focus(); }, 50);
  return h("div", null,
    hinweis(a.art === "form" ? "Schreib die Form auf Latein." : "Schreib das Wort auf Latein."),
    frage,
    h("p", { class: "label-large hell" }, a.hilfe),
    h("label", { class: "spalte" }, h("span", { class: "label-medium hell" }, "Auf Latein (Längenstriche brauchst du nicht)"), feld),
    h("div", { class: "zeile pruefen" }, pruefKnopf));
}

// ---------------------------------------------------------------- Zuordnung

const SPIELE = {
  S1: s1, S2: s2, S3: s3, S4: s4, S5: s5, S6: s6, S7: s7, S8: s8, S9: s9,
  S10: s10, S11: s11, S12: s12, S13: s13, S14: s14, S15: s15, S16: s16, S17: s17, S18: s18,
};
