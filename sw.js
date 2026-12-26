// Service Worker: macht Open City auf Android (Chrome) als App installierbar und nach dem ersten
// Besuch auch ohne Internet startbar. Alle Pfade relativ – das Spiel liegt unter /GTA-6-Mobile/.
//
// - Eigene Dateien: zuerst aus dem Netz (immer die neueste Version), ohne Verbindung aus dem Cache.
// - Three.js vom CDN: feste Versionsadresse, ändert sich nie – daher zuerst aus dem Cache.

const CACHE = 'open-city-v1';
const CDN = 'https://cdn.jsdelivr.net/npm/three@';
const SHELL = [
  './',
  'index.html',
  'manifest.json',
  'css/style.css',
  'css/phone.css',
  'js/main.js',
  'js/pwa.js',
  'icons/icon-192.png',
  'icons/icon-512.png',
  'img/loading-1.jpg',
  'img/loading-2.jpg',
];

self.addEventListener('install', (e) => {
  e.waitUntil((async () => {
    const c = await caches.open(CACHE);
    // einzeln, damit eine fehlende Datei nicht die ganze Installation scheitern lässt
    await Promise.all(SHELL.map((u) => c.add(new Request(u, { cache: 'reload' })).catch(() => {})));
    await self.skipWaiting();
  })());
});

self.addEventListener('activate', (e) => {
  e.waitUntil((async () => {
    for (const k of await caches.keys()) if (k !== CACHE) await caches.delete(k);
    await self.clients.claim();
  })());
});

// Beim allerersten Besuch lädt die Seite alles, bevor der Service Worker läuft.
// Die Seite schickt danach die Liste ihrer Dateien, damit auch der nächste Start offline klappt.
self.addEventListener('message', (e) => {
  if (!e.data || e.data.type !== 'warm' || !Array.isArray(e.data.urls)) return;
  e.waitUntil((async () => {
    const c = await caches.open(CACHE);
    await Promise.all(e.data.urls.map(async (u) => {
      try {
        const url = new URL(u, self.location.href);
        url.hash = '';
        if (!cacheable(url)) return;
        if (url.origin !== self.location.origin && (await c.match(url.href))) return;
        const res = await fetch(url.href);
        if (res.status === 200) await c.put(url.href, res);
      } catch {
        // offline oder Datei weg – beim nächsten Besuch wieder
      }
    }));
  })());
});

self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.href.startsWith(CDN)) e.respondWith(cacheFirst(req, e));
  else if (cacheable(url)) e.respondWith(networkFirst(req, e));
});

function cacheable(url) {
  if (url.href.startsWith(CDN)) return true;
  // nur Dateien des Spiels (gleicher Ursprung, innerhalb des Ordners des Service Workers)
  const scope = new URL('./', self.location.href).href;
  return url.origin === self.location.origin && url.href.startsWith(scope) && !url.pathname.endsWith('/sw.js');
}

async function networkFirst(req, e) {
  const c = await caches.open(CACHE);
  try {
    const res = await fetch(req);
    if (res.status === 200 && res.type === 'basic') e.waitUntil(c.put(req, res.clone()).catch(() => {}));
    return res;
  } catch (err) {
    const hit = (await c.match(req, { ignoreSearch: true }))
      || (req.mode === 'navigate' ? (await c.match('./')) || (await c.match('index.html')) : undefined);
    if (hit) return hit;
    throw err;
  }
}

async function cacheFirst(req, e) {
  const c = await caches.open(CACHE);
  const hit = await c.match(req);
  if (hit) return hit;
  const res = await fetch(req);
  if (res.status === 200) e.waitUntil(c.put(req, res.clone()).catch(() => {}));
  return res;
}
