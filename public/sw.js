const CACHE_NAME = 'neon-crypt-v1';
const PRECACHE_URLS = [
  '/',
  '/index.html',
  '/manifest.webmanifest',
  '/favicon.svg',
  '/icons/icon-192.png',
  '/icons/icon-512.png',
  '/icons/apple-touch-icon.png',
];

const STATIC_PATH_PREFIXES = ['/assets/', '/icons/'];
const STATIC_EXACT_PATHS = new Set(['/favicon.svg', '/manifest.webmanifest']);

function isSameOriginStaticAsset(url) {
  if (STATIC_EXACT_PATHS.has(url.pathname)) return true;
  for (let i = 0; i < STATIC_PATH_PREFIXES.length; i++) {
    if (url.pathname.startsWith(STATIC_PATH_PREFIXES[i])) return true;
  }
  return false;
}

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches
      .open(CACHE_NAME)
      .then((cache) => cache.addAll(PRECACHE_URLS))
      .catch(() => {})
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(keys.filter((key) => key !== CACHE_NAME).map((key) => caches.delete(key)))
      )
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET') return;

  let url;
  try {
    url = new URL(request.url);
  } catch {
    return;
  }
  if (url.origin !== self.location.origin) return;

  // Network-first for HTML documents/navigations so Vercel deploys update immediately
  if (request.mode === 'navigate' || request.destination === 'document') {
    event.respondWith(
      fetch(request)
        .then((response) => {
          if (response && response.ok && response.type === 'basic') {
            const copy = response.clone();
            event.waitUntil(
              caches.open(CACHE_NAME).then((cache) => cache.put('/index.html', copy)).catch(() => {})
            );
          }
          return response;
        })
        .catch(() =>
          caches.match(request).then((hit) => hit || caches.match('/index.html') || caches.match('/'))
        )
    );
    return;
  }

  // Stale-while-revalidate for same-origin static assets (/assets/*, /icons/*, manifest, favicon)
  if (isSameOriginStaticAsset(url)) {
    event.respondWith(
      caches.open(CACHE_NAME).then((cache) =>
        cache.match(request).then((cached) => {
          const networkPromise = fetch(request)
            .then((response) => {
              if (response && response.ok && response.type === 'basic') {
                cache.put(request, response.clone()).catch(() => {});
              }
              return response;
            })
            .catch(() => undefined);

          if (cached) {
            event.waitUntil(networkPromise);
            return cached;
          }
          return networkPromise.then((res) => res || Response.error());
        })
      )
    );
  }
});
