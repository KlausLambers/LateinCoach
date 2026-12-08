// Spracheingabe nur auf Deutsch (entspricht ui/Sprache.kt; Latein wird nie gesprochen).
// Im Browser über die Web Speech API (Safari: webkitSpeechRecognition, ab iOS 14.5). Ist sie nicht vorhanden,
// wird der Mikrofon-Knopf ausgeblendet; das Diktier-Mikrofon der iPad-Tastatur geht trotzdem immer.

const Erkennung = window.SpeechRecognition || window.webkitSpeechRecognition;

export const spracheVerfuegbar = () => !!Erkennung;

/**
 * Startet eine Erkennung. erkannt(text) bei Erfolg, status(text|null) für Hinweise („Ich höre zu …“).
 * @return Funktion zum Abbrechen
 */
export function spracheingabe(erkannt, status = () => {}, hinweis = "sag die Bedeutung auf Deutsch.") {
  if (!Erkennung) return () => {};
  const r = new Erkennung();
  r.lang = "de-DE";
  r.interimResults = false;
  r.maxAlternatives = 1;
  r.continuous = false;
  let fertig = false;
  r.onresult = (e) => {
    fertig = true;
    const text = e.results?.[0]?.[0]?.transcript;
    status(null);
    if (text) erkannt(text.trim());
  };
  r.onerror = (e) => {
    fertig = true;
    status(e.error === "not-allowed" || e.error === "service-not-allowed"
      ? "Das Mikrofon ist nicht erlaubt. Du kannst auch das Mikrofon auf der Tastatur benutzen."
      : e.error === "no-speech" ? "Ich habe nichts gehört. Versuch es nochmal." : "Das hat nicht geklappt. Versuch es nochmal oder tippe.");
  };
  r.onend = () => { if (!fertig) status(null); };
  try { r.start(); status(`Ich höre zu … ${hinweis}`); }
  catch (e) { status("Das hat nicht geklappt. Versuch es nochmal oder tippe."); }
  return () => { try { r.abort(); } catch (e) { /* schon beendet */ } };
}
