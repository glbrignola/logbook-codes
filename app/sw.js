const VERSION = 'dev';
const CACHE = `logbook-codes-${VERSION}`;
const FILES = [
  './', 'index.html', 'style.css', 'app.js', 'logic.js', 'lookup.js', 'data.js', 'programs.js', 'endorsements.js', 'checklist.js', 'additional.js', 'requirements.js', 'acs.js', 'sources.js', 'review.html', 'review.js', 'review-page.js', 'version.js', 'manifest.webmanifest',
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

// Each version has its own complete cache, so files of two versions never mix. Answering from the cache means a
// weak signal never blocks the app. Local development uses the network first, to always show the last edit.
self.addEventListener('fetch', e => {
  const { request } = e;
  if (request.method !== 'GET' || request.cache === 'no-store' || new URL(request.url).origin !== location.origin) return;
  const saved = async () => (await caches.open(CACHE)).match(request, { ignoreSearch: true });
  e.respondWith(VERSION === 'dev'
    ? fetch(request).catch(async () => (await saved()) || Response.error())
    : saved().then(hit => hit || fetch(request)));
});
