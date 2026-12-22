const CACHE_NAME = 'mypitih-cache-v3.3';
const CORE_ASSETS = ['./', './index.html', './manifest.json', './MyPitih%20icon.jpeg'];

self.addEventListener('install', (e) => {
  self.skipWaiting();
  e.waitUntil(
    caches.open(CACHE_NAME).then(async (c) => {
      for (const a of CORE_ASSETS) {
        try {
          const r = await fetch(a, { cache: 'no-store' });
          if (r.ok) await c.put(a, r);
        } catch (_) {}
      }
    })
  );
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches
      .keys()
      .then((ks) => Promise.all(ks.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

async function fetchWithTimeout(req, ms = 3000) {
  const ctrl = new AbortController();
  const t = setTimeout(() => ctrl.abort(), ms);
  try {
    const r = await fetch(req, { cache: 'no-store', signal: ctrl.signal });
    clearTimeout(t);
    return r;
  } catch (err) {
    clearTimeout(t);
    throw err;
  }
}

self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET') return;

  const url = new URL(req.url);
  if (url.hostname.includes('script.google.com') || url.hostname.includes('script.googleusercontent.com')) {
    return;
  }

  if (url.origin === self.location.origin) {
    e.respondWith(
      fetchWithTimeout(req, 3000)
        .then((r) => {
          if (r && r.ok) {
            const cp = r.clone();
            caches.open(CACHE_NAME).then((c) => c.put(req, cp));
          }
          return r;
        })
        .catch(
          async () =>
            (await caches.match(req)) ||
            (req.mode === 'navigate'
              ? await caches.match('./index.html')
              : new Response('Offline', { status: 503 }))
        )
    );
    return;
  }

  e.respondWith(
    caches.match(req).then((cached) =>
      cached ||
      fetchWithTimeout(req, 4000)
        .then((r) => {
          if (r && (r.ok || r.type === 'opaque')) {
            const cp = r.clone();
            caches.open(CACHE_NAME).then((c) => c.put(req, cp));
          }
          return r;
        })
        .catch(() => new Response('', { status: 503 }))
    )
  );
});
