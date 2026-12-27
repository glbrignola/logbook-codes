const CACHE = 'logbook-codes-v1';
const FILES = [
  './', 'index.html', 'style.css', 'app.js', 'logic.js', 'data.js', 'manifest.webmanifest',
  'icons/icon-180.png', 'icons/icon-192.png', 'icons/icon-512.png',
];

self.addEventListener('install', e => {
  self.skipWaiting();
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES.map(f => new Request(f, { cache: 'reload' })))));
});

self.addEventListener('activate', e => {
  e.waitUntil((async () => {
    for (const key of await caches.keys()) {
      if (key.startsWith('logbook-codes-') && key !== CACHE) await caches.delete(key);
    }
    await self.clients.claim();
  })());
});

// Answer from the cache at once, so a weak signal never blocks the app, and refresh it for the next visit.
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== location.origin) return;
  e.respondWith((async () => {
    const cache = await caches.open(CACHE);
    const cached = await cache.match(e.request, { ignoreSearch: true });
    const fresh = fetch(e.request.url, { cache: 'no-cache' }).then(async r => {
      if (r.ok) await cache.put(e.request, r.clone());
      return r;
    });
    if (!cached) return fresh;
    e.waitUntil(fresh.catch(() => {}));
    return cached;
  })());
});
