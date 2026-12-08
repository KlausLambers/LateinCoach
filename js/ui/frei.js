// Freies Üben (entspricht ui/Frei.kt): jede Spielform einzeln (10 Aufgaben), Lektion 1, 2 oder beide,
// Sterne je Spielform. Oben „Meine schwierigen Wörter“. Das Level ist das im Parcours gewählte.

import { Bezeichnung, SCHWACH } from "../logik.js";
import { FARBEN, ROEMISCH, h, kachel, kopfZeile, sterneZeile } from "./gemeinsam.js";

/** Gewählte Lektion bleibt erhalten, solange die Seite offen ist (wie rememberSaveable). */
let lektion = null;

export function render(ziel, seite, ctx) {
  const { inh, f, nav } = ctx;
  const stand = f.stand;
  const lv = inh.levelNr(stand.aktuellesLevel);
  const anzahl = Object.keys(stand.schwach).filter((id) => inh.vokabelOderNull(id)).length;

  const chips = h("div", { class: "umbruch" });
  const chipsZeichnen = () => chips.replaceChildren(...[[1, "Lektion 1"], [2, "Lektion 2"], [null, "beiden"]].map(([wert, text]) =>
    h("button", { class: "chip lektion-chip" + (lektion === wert ? " an" : ""), onclick: () => { lektion = wert; chipsZeichnen(); } }, text)));
  chipsZeichnen();

  ziel.append(h("div", { class: "seite" },
    kopfZeile("Start", () => nav.zurueck(), h("span", { style: { color: FARBEN.terrakottaDunkel } }, "Freies Üben")),
    h("p", { class: "body-large", style: { padding: "0 8px" } },
      `Übe, was du magst: 10 Aufgaben einer Spielform. Schwierigkeit wie im Parcours: Level ${ROEMISCH[lv.nr - 1]} (${lv.name}).`),
    kachel("Meine schwierigen Wörter",
      anzahl === 0 ? "Gerade wackelt kein Wort. Prima!" : anzahl === 1 ? "1 Wort wackelt noch. Üben wir es!" : `${anzahl} Wörter wackeln noch. Üben wir sie!`,
      FARBEN.goldDunkel, () => ctx.starteFrei(SCHWACH, null), anzahl > 0),
    h("div", { class: "zeile", style: { padding: "8px", flexWrap: "wrap" } }, h("span", { class: "title-small" }, "Wörter aus:"), chips),
    h("div", { class: "frei-kacheln" }, [...Bezeichnung.SPIELFORM].map(([sf, [name, text]]) =>
      h("button", { class: "frei-kachel", onclick: () => ctx.starteFrei(sf, lektion) },
        h("h2", null, name), h("p", null, text), sterneZeile(f.freiSterne(sf), 3, 20))))));
}
