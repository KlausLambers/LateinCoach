/* Service Worker für den Offline-Betrieb (iPad, Home-Bildschirm).
   Beim Installieren werden alle Dateien in einen Cache gelegt; danach kommen sie aus dem Cache, auch ohne Internet.
   Dateiliste und VERSION setzt web-bauen.ps1 ein (Version = Hash über alle Dateien). Neue Version: Das iPad holt
   sie beim nächsten Start mit Internet, aktiv ist sie beim übernächsten Start. */
const VERSION = "coach-05f9ac450143";
const DATEIEN = [
  "./",
  "css/seiten.css",
  "css/stil.css",
  "daten/bibliothek.json",
  "daten/grammatik.json",
  "daten/saetze.json",
  "daten/stationen.json",
  "daten/vokabeln.json",
  "fonts/cinzel_bold.ttf",
  "fonts/cinzel_semibold.ttf",
  "fonts/nunito_bold.ttf",
  "fonts/nunito_extrabold.ttf",
  "fonts/nunito_regular.ttf",
  "fonts/nunito_semibold.ttf",
  "grafik/avus-firmus.svg",
  "grafik/catella-issa.svg",
  "grafik/catella-issa-botellum.svg",
  "grafik/figuren.json",
  "grafik/filia-cornelia.svg",
  "grafik/filius-faustus.svg",
  "grafik/latein-app-icon.svg",
  "grafik/mater-valeria.svg",
  "grafik/pater-priscus.svg",
  "grafik/serva-delia.svg",
  "grafik/servus-lycus.svg",
  "grafik/villa.svg",
  "icons/apple-touch-icon.png",
  "icons/icon-192.png",
  "icons/icon-512.png",
  "index.html",
  "js/app.js",
  "js/daten.js",
  "js/fortschritt.js",
  "js/inhalte.js",
  "js/logik.js",
  "js/protokoll.js",
  "js/pruefung.js",
  "js/ui/bibliothek.js",
  "js/ui/frei.js",
  "js/ui/gemeinsam.js",
  "js/ui/runde.js",
  "js/ui/seiten.js",
  "js/ui/spiele.js",
  "js/ui/sprache.js",
  "js/ui/vorlesen.js",
  "manifest.webmanifest",
];

self.addEventListener("install", (e) => {
  e.waitUntil(caches.open(VERSION).then((c) => c.addAll(DATEIEN)).then(() => self.skipWaiting()));
});

self.addEventListener("activate", (e) => {
  e.waitUntil(
    caches.keys()
      // nur eigene alte Caches löschen: Jojos Trainer liegt auf derselben Adresse (github.io) und nutzt "latein-"
      .then((namen) => Promise.all(namen.filter((n) => n.startsWith("coach-") && n !== VERSION).map((n) => caches.delete(n))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", (e) => {
  if (e.request.method !== "GET") return;
  e.respondWith(
    caches.match(e.request, { ignoreSearch: true }).then((treffer) =>
      treffer || fetch(e.request).catch(() =>
        e.request.mode === "navigate" ? caches.match("index.html") : Response.error()
      )
    )
  );
});
