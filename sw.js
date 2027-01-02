// Auto Wealth OS v9.0 — offline app shell.
// Caches ONLY this app's own static files. Apps Script / Google responses are cross-origin and are never
// cached here (your financial data stays in the encrypted IndexedDB cache, not in the service-worker cache).
const CACHE = 'wealthos-shell-v9.0.3';
const SHELL = ['./', './index.html', './minichart.js?v=9.0.3', './app.js?v=9.0.3', './manifest.json', './apple-touch-icon.png', './icon-192.png', './icon-512.png', './icon-maskable-192.png', './icon-maskable-512.png'];

self.addEventListener('install', event => {
  event.waitUntil(
    caches.open(CACHE)
      .then(c => c.addAll(SHELL.map(u => new Request(u, { cache: 'no-cache' }))))
      .then(() => self.skipWaiting())
  );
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
    // v8.9: Network-first with cache:'no-cache', update BOTH './' and './index.html', and scope offline fallback strictly to active CACHE
    event.respondWith((async () => {
      const activeCache = await caches.open(CACHE);
      try {
        const net = await Promise.race([
          fetch(req, { cache: 'no-cache' }),
          new Promise((_, reject) => setTimeout(() => reject(new Error('timeout')), 4000))
        ]);
        if (net && net.ok && !net.redirected) {
          activeCache.put('./index.html', net.clone()).catch(() => {});
          activeCache.put('./', net.clone()).catch(() => {});
          return net;
        }
        if (net && net.status >= 500) {
          const fallback = (await activeCache.match('./index.html')) || (await activeCache.match('./'));
          if (fallback) return fallback;
        }
        return net;
      } catch (_) {
        return (await activeCache.match('./index.html')) || (await activeCache.match('./')) || Response.error();
      }
    })());
    return;
  }

  // Static assets: serve strictly from active CACHE, refresh in background with no-cache
  event.respondWith((async () => {
    const activeCache = await caches.open(CACHE);
    const cached = await activeCache.match(req);
    const refresh = fetch(req, { cache: 'no-cache' }).then(res => {
      if (res && res.ok && !res.redirected) activeCache.put(req, res.clone()).catch(() => {});
      return res;
    }).catch(() => cached);
    return cached || refresh;
  })());
});
