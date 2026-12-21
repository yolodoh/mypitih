const CACHE_NAME = 'mypitih-cache-v2.2';
const CORE_ASSETS = [
  './',
  './index.html',
  './manifest.json'
];

// 1. INSTALL: Simpan fail teras ke dalam cache dan aktifkan segera
self.addEventListener('install', event => {
  self.skipWaiting();
  event.waitUntil(
    caches.open(CACHE_NAME).then(cache => cache.addAll(CORE_ASSETS))
  );
});

// 2. ACTIVATE: Padam semua cache versi lama secara automatik
self.addEventListener('activate', event => {
  event.waitUntil(
    caches.keys().then(keys =>
      Promise.all(
        keys.filter(key => key !== CACHE_NAME).map(key => caches.delete(key))
      )
    ).then(() => self.clients.claim())
  );
});

// 3. FETCH: Abaikan permintaan API Apps Script (POST/GET), guna Network-First untuk fail lokal
self.addEventListener('fetch', event => {
  const req = event.request;
  if (req.method !== 'GET') return;

  const url = new URL(req.url);

  // Jangan cache panggilan API Google Apps Script supaya data sync sentiasa terkini
  if (url.hostname.includes('script.google.com') || url.hostname.includes('script.googleusercontent.com')) {
    return;
  }

  // Network-First untuk halaman/fail aplikasi sendiri (supaya update v2.2 terus masuk)
  if (url.origin === self.location.origin) {
    event.respondWith(
      fetch(req)
        .then(res => {
          const copy = res.clone();
          caches.open(CACHE_NAME).then(cache => cache.put(req, copy));
          return res;
        })
        .catch(() => caches.match(req).then(cached => cached || caches.match('./index.html')))
    );
    return;
  }

  // Cache-First untuk fon & ikon luaran (Material Icons / Flaticon)
  event.respondWith(
    caches.match(req).then(cached => {
      return cached || fetch(req).then(res => {
        const copy = res.clone();
        caches.open(CACHE_NAME).then(cache => cache.put(req, copy));
        return res;
      }).catch(() => {});
    })
  );
});
