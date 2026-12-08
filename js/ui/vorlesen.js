// Sprachausgabe mit deutscher Stimme (entspricht ui/Vorlesen.kt), im Browser über speechSynthesis.
// Lateinisches wird vorher mit Sprechen.latein() in eine Hör-Schreibweise gebracht.
// iPad/Safari spricht erst, nachdem einmal aus einer Berührung heraus gesprochen wurde; deshalb wird die
// Sprachausgabe beim ersten Antippen der Seite mit einem leeren Satz „entsperrt“.

const synth = window.speechSynthesis ?? null;
const EINSTELLUNG = "latein-coach-vorlesen";
let stimme = null;

function stimmeWaehlen() {
  if (!synth) return;
  const deutsch = synth.getVoices().filter((v) => v.lang?.toLowerCase().startsWith("de"));
  stimme = deutsch.find((v) => v.lang === "de-DE" && v.localService) ?? deutsch.find((v) => v.lang === "de-DE") ?? deutsch[0] ?? null;
}

if (synth) {
  stimmeWaehlen();
  synth.addEventListener?.("voiceschanged", stimmeWaehlen);
  const entsperren = () => {
    document.removeEventListener("pointerdown", entsperren, true);
    try { const u = new SpeechSynthesisUtterance(""); u.volume = 0; synth.speak(u); } catch (e) { /* egal */ }
  };
  document.addEventListener("pointerdown", entsperren, true);
}

function gespeichert() { try { return localStorage.getItem(EINSTELLUNG) !== "aus"; } catch (e) { return true; } }

export const vorleser = {
  /** Sprachausgabe vorhanden (ohne deutsche Stimme in der Liste wird trotzdem mit lang = de-DE gesprochen). */
  get bereit() { return !!synth; },
  /** Aufgaben automatisch vorlesen (Einstellung, Standard: an). */
  automatisch: gespeichert(),
  sprich(text) {
    if (!synth || !text || !text.trim()) return;
    synth.cancel();
    const u = new SpeechSynthesisUtterance(text);
    u.lang = "de-DE";
    if (stimme) u.voice = stimme;
    u.rate = 0.92;
    synth.speak(u);
  },
  stopp() { synth?.cancel(); },
  automatischSetzen(an) {
    this.automatisch = an;
    try { localStorage.setItem(EINSTELLUNG, an ? "an" : "aus"); } catch (e) { /* egal */ }
    if (!an) this.stopp();
  },
};
