// Keeps a copy of the app on the device so it opens with no signal.
const CACHE = 'two-pillars';
const FILES = ['./', 'app.js', 'i18n.js', 'style.css', 'manifest.webmanifest', 'icon-180.png', 'icon-192.png', 'icon-512.png'];

// All files are replaced together, so old and new versions never mix.
const refresh = () => caches.open(CACHE)
  .then(cache => cache.addAll(FILES.map(file => new Request(file, { cache: 'no-cache' }))));

self.addEventListener('install', e => e.waitUntil(refresh().then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(self.clients.claim()));

// Open from the saved copy at once; fetch updates in the background for next time.
self.addEventListener('fetch', e => {
  const { request } = e;
  if (request.method !== 'GET' || new URL(request.url).origin !== location.origin) return;
  const saved = caches.match(request, { ignoreSearch: true });
  e.respondWith(saved.then(hit => hit || fetch(request)));
  if (request.mode === 'navigate') e.waitUntil(saved.then(() => refresh()).catch(() => {}));
});
