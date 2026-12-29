// Auto Wealth OS v8.8 — offline app shell.
// Caches ONLY this app's own static files. Apps Script / Google responses are cross-origin and are never
// cached here (your financial data stays in the encrypted IndexedDB cache, not in the service-worker cache).
const CACHE = 'wealthos-shell-v8.8.1';
const SHELL = ['./', './index.html', './app.js?v=8.8.1', './manifest.json', './apple-touch-icon.png', './icon-192.png', './icon-512.png', './icon-maskable-192.png', './icon-maskable-512.png'];

self.addEventListener('install', event => {
  event.waitUntil(caches.open(CACHE).then(c => c.addAll(SHELL)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', event => {
  event.waitUntil(
    caches.keys()
      .then(keys => Promise.all(keys.filter(k => k.startsWith('wealthos-shell-') && k !== CACHE).map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', event => {
  const req = event.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return; // never touch Apps Script / Google traffic

  if (req.mode === 'navigate') {
    // Network-first so new versions arrive immediately when online; cached shell when offline, slow (4 s), or on 5xx outage
    event.respondWith((async () => {
      try {
        const net = await Promise.race([
          fetch(req),
          new Promise((_, reject) => setTimeout(() => reject(new Error('timeout')), 4000))
        ]);
        if (net && net.ok && !net.redirected) {
          const copy = net.clone();
          caches.open(CACHE).then(c => c.put('./index.html', copy)).catch(() => {});
          return net;
        }
        // Guard against caching error/redirect pages; fall back to cached shell on transient 5xx responses
        if (net && net.status >= 500) {
          const fallback = (await caches.match('./index.html')) || (await caches.match('./'));
          if (fallback) return fallback;
        }
        return net;
      } catch (_) {
        return (await caches.match('./index.html')) || (await caches.match('./')) || Response.error();
      }
    })());
    return;
  }

  // Static assets: serve from cache, refresh in the background
  event.respondWith((async () => {
    const cached = await caches.match(req);
    const refresh = fetch(req).then(res => {
      if (res && res.ok && !res.redirected) caches.open(CACHE).then(c => c.put(req, res.clone())).catch(() => {});
      return res;
    }).catch(() => cached);
    return cached || refresh;
  })());
});
