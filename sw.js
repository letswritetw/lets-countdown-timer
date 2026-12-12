/* Asset version: bump with ./bump-version.sh after every change.
   Offline support: network first (so updates land immediately),
   falling back to the cached copy when there is no connection. */
const CACHE = 'lct-v21';
const SHELL = [
  './',
  './index.html',
  './css/style.css?v=21',
  './js/main.js?v=21',
  './js/audio.js?v=21',
  './js/digits.js?v=21',
  './js/dawn.js?v=21',
  './manifest.webmanifest?v=21',
  './icons/icon.svg?v=21',
  './icons/icon-192.png?v=21',
];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(SHELL)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  const sameOrigin = url.origin === self.location.origin;
  const isFont = /fonts\.(googleapis|gstatic)\.com$/.test(url.hostname);
  if (!sameOrigin && !isFont) return;

  e.respondWith(
    fetch(req)
      .then((res) => {
        if (res && (res.ok || res.type === 'opaque')) {
          const copy = res.clone();
          caches.open(CACHE).then((c) => c.put(req, copy));
        }
        return res;
      })
      .catch(() => caches.match(req, { ignoreSearch: true }).then((r) => r || caches.match('./index.html'))),
  );
});
