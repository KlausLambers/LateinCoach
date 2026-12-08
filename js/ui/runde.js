// Eine laufende Runde (entspricht RundeSeite in ui/Runde.kt): Kopfzeile mit Pause, Fortschritt, Vorlesen und
// Nachschlagen; in der Mitte die Aufgabe, rechts der Gastgeber; nach der Antwort Lob oder Lösung und „Weiter ›“.

import { Runde, Sprechen, einer } from "../logik.js";
import { vorleser } from "./vorlesen.js";
import { aufgabeInhalt } from "./spiele.js";
import { eintrag } from "../protokoll.js";
import { figur, h, knopf, neu } from "./gemeinsam.js";

export function render(ziel, seite, ctx) {
  const { inh, f, nav } = ctx;
  let runde = f.stand.offeneRunde;
  if (!runde) { nav.zurueck(); return; }
  if (Runde.fertig(runde)) { ctx.rundeFertig(runde); return; }
  const lv = inh.levelNr(runde.level);
  const st = inh.station(runde.station);

  const balken = h("div", null);
  const ton = knopf("", () => { vorleser.automatischSetzen(!vorleser.automatisch); tonZeigen(); }, "text title-large",
    { "aria-label": "Vorlesen an oder aus" });
  const tonZeigen = () => { ton.textContent = vorleser.automatisch ? "🔊" : "🔇"; };
  tonZeigen();
  const hinweis = h("p", { class: "body-medium hell" });
  const aufgabeFeld = h("div", { class: "runde-aufgabe" });
  const fuss = h("div", { class: "rueckmeldung-fuss" });

  const nachschlagen = async () => {
    runde = Runde.nachschlagen(runde);
    f.rundeSpeichern(runde);
    const a = Runde.aktuelle(runde);
    const { bibliothekDialog } = await import("./bibliothek.js");
    bibliothekDialog(ctx, { art: "nachschlagen", woerter: a.woerter, kapitel: a.kapitel }, "Zurück zur Aufgabe", () => {});
  };

  ziel.append(h("div", { class: "seite runde" },
    h("div", { class: "runde-kopf" },
      knopf("‹ Pause", () => nav.zurueck(), "text title-medium"),
      h("div", { class: "balken" }, balken),
      vorleser.bereit ? ton : null,
      knopf("📖 Nachschlagen", nachschlagen, "umriss klein")),
    hinweis,
    h("div", { class: "runde-mitte" },
      aufgabeFeld,
      h("div", { class: "runde-gast" }, figur(st.gastgeber))),
    fuss));

  function zeigeAufgabe() {
    const a = Runde.aktuelle(runde);
    balken.style.width = `${(runde.pos / runde.folge.length) * 100}%`;
    hinweis.textContent = Runde.istWiederholung(runde) ? "Noch einmal zum Üben (zählt nicht mehr)" : "";
    hinweis.style.display = Runde.istWiederholung(runde) ? "" : "none";
    neu(fuss);
    let beantwortet = false;
    neu(aufgabeFeld, aufgabeInhalt(inh, a, lv.nr, (an) => {
      if (beantwortet) return;
      beantwortet = true;
      if (!an.richtig) f.fehlerMerken(eintrag(inh, runde, a, Runde.istWiederholung(runde), an));
      rueckmeldung(a, an);
    }));
    window.scrollTo(0, 0);
    if (vorleser.automatisch) { const t = Sprechen.aufgabe(a); if (t) vorleser.sprich(t); }
  }

  function rueckmeldung(a, an) {
    const lob = einer(inh.regeln.lob);
    if (an.richtig && vorleser.bereit) vorleser.sprich(Sprechen.latein(lob));
    const weiter = knopf("Weiter ›", () => {
      runde = Runde.antworten(runde, an.richtig, lv.nachschlagenKostet, an.falsche ?? null);
      f.rundeSpeichern(runde);
      if (Runde.fertig(runde)) ctx.rundeFertig(runde);
      else zeigeAufgabe();
    });
    neu(fuss, h("div", { class: "rueckmeldung " + (an.richtig ? "richtig" : "falsch") },
      h("div", { class: "fuell" },
        h("h2", null, an.richtig ? lob : "Nicht ganz."),
        an.richtig ? null : h("p", { class: "body-large" }, "Richtig ist: " + Sprechen.loesung(a))),
      weiter));
    weiter.scrollIntoView({ block: "nearest", behavior: "smooth" });
  }

  zeigeAufgabe();
  return () => vorleser.stopp();
}
