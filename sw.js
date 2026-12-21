const CACHE_NAME = 'mypitih-cache-v2.3';
const CORE_ASSETS = [
  './',
  './index.html',
  './manifest.json'
];

// 1. INSTALL: Simpan fail teras secara selamat (tidak gagal jika 1 fail tiada)
self.addEventListener('install', event => {
  self.skipWaiting();
  event.waitUntil(
    caches.open(CACHE_NAME).then(async cache => {
      for (const asset of CORE_ASSETS) {
        try {
          const res = await fetch(asset, { cache: 'no-store' });
          if (res.ok) await cache.put(asset, res);
        } catch (e) {
          // Abaikan jika gagal semasa install supaya SW tetap aktif
        }
      }
    })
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

// Fungsi bantuan: Fetch dengan had masa 3 saat supaya aplikasi tidak 'jammed'
async function fetchWithTimeout(req, ms = 3000) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), ms);
  try {
    const res = await fetch(req, { cache: 'no-store', signal: controller.signal });
    clearTimeout(timer);
    return res;
  } catch (err) {
    clearTimeout(timer);
    throw err;
  }
}

// 3. FETCH: Network-First dengan timeout 3s untuk app, Cache-First selamat untuk aset luar
self.addEventListener('fetch', event => {
  const req = event.request;
  if (req.method !== 'GET') return;

  const url = new URL(req.url);

  // Jangan ganggu panggilan API Google Apps Script
  if (url.hostname.includes('script.google.com') || url.hostname.includes('script.googleusercontent.com')) {
    return;
  }

  // Fail aplikasi sendiri (GitHub Pages): Network-First (max 3 saat) -> Fallback Cache
  if (url.origin === self.location.origin) {
    event.respondWith(
      fetchWithTimeout(req, 3000)
        .then(res => {
          if (res && res.ok) {
            const copy = res.clone();
            caches.open(CACHE_NAME).then(cache => cache.put(req, copy));
          }
          return res;
        })
        .catch(async () => {
          const cached = await caches.match(req);
          if (cached) return cached;
          if (req.mode === 'navigate') {
            const fallback = await caches.match('./index.html');
            if (fallback) return fallback;
          }
          return new Response('Offline', { status: 503, statusText: 'Offline' });
        })
    );
    return;
  }

  // Fon & Ikon luaran (Material Icons / Flaticon): Cache-First + Response sah jika offline
  event.respondWith(
    caches.match(req).then(cached => {
      if (cached) return cached;
      return fetchWithTimeout(req, 4000)
        .then(res => {
          if (res && (res.ok || res.type === 'opaque')) {
            const copy = res.clone();
            caches.open(CACHE_NAME).then(cache => cache.put(req, copy));
          }
          return res;
        })
        .catch(() => new Response('', { status: 503, statusText: 'Offline' }));
    })
  );
});
