/* ===================================================
   QuizForge — Service Worker
   Offline caching for PWA support
   =================================================== */

const CACHE_NAME = 'quizforge-v1';

const PRECACHE_URLS = [
  '/',
  '/index.html',
  '/css/index.css',
  '/js/storage.js',
  '/js/question-generator.js',
  '/js/scanner.js',
  '/js/pdf-handler.js',
  '/js/question-bank.js',
  '/js/export.js',
  '/js/app.js',
  '/manifest.json'
];

// Install — precache app shell
self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME)
      .then(cache => cache.addAll(PRECACHE_URLS))
      .then(() => self.skipWaiting())
  );
});

// Activate — clean up old caches
self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then(keys =>
      Promise.all(
        keys.filter(key => key !== CACHE_NAME)
            .map(key => caches.delete(key))
      )
    ).then(() => self.clients.claim())
  );
});

// Fetch — network first, fallback to cache
self.addEventListener('fetch', (event) => {
  // Skip non-GET and CDN requests
  if (event.request.method !== 'GET') return;

  const url = new URL(event.request.url);

  // For CDN resources, use cache-first strategy
  if (url.origin !== location.origin) {
    event.respondWith(
      caches.match(event.request).then(cached => {
        if (cached) return cached;
        return fetch(event.request).then(response => {
          if (response.ok) {
            const clone = response.clone();
            caches.open(CACHE_NAME).then(cache => cache.put(event.request, clone));
          }
          return response;
        });
      })
    );
    return;
  }

  // For app resources, use network-first strategy
  event.respondWith(
    fetch(event.request)
      .then(response => {
        if (response.ok) {
          const clone = response.clone();
          caches.open(CACHE_NAME).then(cache => cache.put(event.request, clone));
        }
        return response;
      })
      .catch(() => caches.match(event.request))
  );
});
