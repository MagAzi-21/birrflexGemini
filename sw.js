const CACHE_NAME = 'birrflex-v29';
const RUNTIME_CACHE = 'birrflex-runtime-v29';

const PRECACHE_ASSETS = [
  '/',
  '/index.html',
  '/manifest.json',
  '/css/styles.css',
  '/js/i18n.js',
  '/js/ethiopian-calendar.js',
  '/js/store.js',
  '/js/contractor.js',
  '/js/distributor.js',
  '/js/app.js',
  '/assets/favicon.png',
  '/assets/main-logo.png',
  '/assets/dark-mode-logo.png',
  '/icons/icon-192.png',
  '/icons/icon-512.png',
  '/icons/icon-maskable-192.png',
  '/icons/icon-maskable-512.png'
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(PRECACHE_ASSETS))
  );
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  const activeCaches = new Set([CACHE_NAME, RUNTIME_CACHE]);
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(
        keys
          .filter((key) => !activeCaches.has(key))
          .map((key) => caches.delete(key))
      )
    )
  );
  self.clients.claim();
});

self.addEventListener('fetch', (event) => {
  if (event.request.method !== 'GET') return;

  const url = new URL(event.request.url);
  if (url.protocol !== 'http:' && url.protocol !== 'https:') return;

  // Network-First for HTML navigation so online launches always get latest UI, with offline fallback
  if (event.request.mode === 'navigate') {
    event.respondWith(
      fetch(event.request)
        .then((response) => {
          if (response && response.ok) {
            const clone = response.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put('/index.html', clone));
          }
          return response;
        })
        .catch(() => caches.match('/index.html'))
    );
    return;
  }

  // Cache-First strategy for pre-cached local assets and external fonts/icons
  event.respondWith(
    caches.match(event.request, { ignoreSearch: url.origin === self.location.origin }).then((cached) => {
      if (cached) {
        return cached;
      }

      return fetch(event.request)
        .then((response) => {
          if (!response || (!response.ok && response.type !== 'opaque')) {
            return response;
          }
          const targetCache = url.origin === self.location.origin ? CACHE_NAME : RUNTIME_CACHE;
          const clone = response.clone();
          caches.open(targetCache).then((cache) => cache.put(event.request, clone));
          return response;
        })
        .catch(() => {
          if (event.request.mode === 'navigate') {
            return caches.match('/index.html');
          }
          return undefined;
        });
    })
  );
});
