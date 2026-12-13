// Service Worker für das Weltenbuch.
//
// Strategie: NETZ ZUERST, Rückfall auf den Speicher.
// So kommt jede Änderung an script.js/style.css sofort an, solange eine
// Verbindung besteht – und die App startet trotzdem ohne Server.
//
// Wichtig: Anfragen an KI-Anbieter (andere Herkunft) werden NIE angefasst.
// Sie gehen unverändert ins Netz.

const CACHE = 'weltenbuch-v21';

// Was beim Installieren in den Speicher wandert.
const SHELL = [
  './',
  './index.html',
  './style.css',
  './script.js',
  './config.js',
  './manifest.webmanifest',
  './icons/icon-32.png',
  './icons/icon-180.png',
  './icons/icon-192.png',
  './icons/icon-512.png',
  './icons/icon-maskable-512.png',
  './art/logo.png',
  './art/symbol.png',
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches
      .open(CACHE)
      .then((cache) =>
        // Einzeln hinzufügen: eine fehlende Datei soll die Installation
        // nicht verhindern.
        Promise.all(
          SHELL.map((url) =>
            cache.add(new Request(url, { cache: 'reload' })).catch(() => null),
          ),
        ),
      )
      .then(() => self.skipWaiting()),
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

/** Nur eigene Dateien und nur GET werden bedient. */
function ownRequest(request, url) {
  if (request.method !== 'GET') return false;
  if (url.origin !== self.location.origin) return false;
  // API-Pfade nicht abfangen (falls die App sie je über den eigenen
  // Ursprung anspricht).
  if (url.pathname.includes('/v1/')) return false;
  return true;
}

self.addEventListener('fetch', (event) => {
  const url = new URL(event.request.url);
  if (!ownRequest(event.request, url)) return;

  // Am HTTP-Cache des Browsers vorbei. Ohne das kann "Netz zuerst" eine
  // veraltete script.js liefern: fetch() bedient sich sonst am Cache, und
  // eine geänderte Datei käme nie an – auch nach dem Neuladen nicht.
  let request = event.request;
  try {
    request = new Request(event.request, { cache: 'reload' });
  } catch (error) {
    request = event.request;
  }

  event.respondWith(
    fetch(request)
      .then((response) => {
        // Nur brauchbare Antworten ablegen (kein 404, kein 500).
        if (response && response.ok && response.type === 'basic') {
          const copy = response.clone();
          caches.open(CACHE).then((cache) => cache.put(event.request, copy)).catch(() => null);
        }
        return response;
      })
      .catch(async () => {
        const cached = await caches.match(event.request, { ignoreSearch: true });
        if (cached) return cached;

        // Bei einer Navigation ohne Treffer: die Startseite ausliefern.
        if (event.request.mode === 'navigate') {
          const shell = await caches.match('./index.html', { ignoreSearch: true });
          if (shell) return shell;
        }

        return new Response('Offline – und diese Datei liegt nicht im Speicher.', {
          status: 503,
          headers: { 'Content-Type': 'text/plain; charset=utf-8' },
        });
      }),
  );
});
