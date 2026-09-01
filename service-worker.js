// Service worker de Menú Beers
// - HTML/manifest (lo que el desarrollador actualiza): network-first, con
//   la cache como respaldo si no hay conexión. Así cada despliegue nuevo
//   llega a quien ya tiene la app instalada sin pasos manuales.
// - Resto de assets (iconos): cache-first, no cambian entre versiones.
const CACHE_NAME = 'menu-beers-v2';
const PRECACHE_URLS = [
  './',
  './index.html',
  './manifest.json',
  './icon-192.png',
  './icon-512.png'
];
const NETWORK_FIRST_PATHS = ['./', './index.html', './manifest.json'];

function isNetworkFirst(request) {
  if (request.mode === 'navigate') return true;
  return NETWORK_FIRST_PATHS.some((p) => request.url.endsWith(p.replace('./', '/')));
}

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME)
      .then((cache) => cache.addAll(PRECACHE_URLS))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((names) => Promise.all(
      names.filter((name) => name !== CACHE_NAME).map((name) => caches.delete(name))
    )).then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  if (event.request.method !== 'GET') return;

  if (isNetworkFirst(event.request)) {
    // Red primero: siempre intenta traer la última versión.
    event.respondWith(
      fetch(event.request).then((response) => {
        if (response && response.status === 200) {
          const copy = response.clone();
          caches.open(CACHE_NAME).then((cache) => cache.put(event.request, copy));
        }
        return response;
      }).catch(() => caches.match(event.request).then((cached) => cached || caches.match('./index.html')))
    );
    return;
  }

  // Resto de assets: cache-first (rendimiento offline, no cambian a menudo).
  event.respondWith(
    caches.match(event.request).then((cached) => {
      if (cached) return cached;

      return fetch(event.request).then((response) => {
        if (response && response.status === 200) {
          const copy = response.clone();
          caches.open(CACHE_NAME).then((cache) => cache.put(event.request, copy));
        }
        return response;
      }).catch(() => {
        if (event.request.mode === 'navigate') {
          return caches.match('./index.html');
        }
      });
    })
  );
});
