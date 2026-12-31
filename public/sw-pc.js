var CACHE_NAME = 'meerz-win11-pc-v3';
var PRECACHE_URLS = [
  '/pc',
  '/browser',
  '/manifest-pc.json',
  '/win11-192.png',
  '/win11-512.png',
  '/win11-apple-180.png',
  '/win11-icon.svg',
  '/wallpapers/anime-red-eye.mp4'
];

self.addEventListener('install', function(event) {
  self.skipWaiting();
  event.waitUntil(
    caches.open(CACHE_NAME).then(function(cache) {
      return cache.addAll(PRECACHE_URLS).catch(function() {});
    })
  );
});

self.addEventListener('activate', function(event) {
  event.waitUntil(
    caches.keys().then(function(keys) {
      return Promise.all(
        keys.map(function(k) {
          if (k !== CACHE_NAME) return caches.delete(k);
        })
      );
    }).then(function() {
      return self.clients.claim();
    })
  );
});

self.addEventListener('fetch', function(event) {
  var req = event.request;
  if (req.method !== 'GET') return;

  var url;
  try {
    url = new URL(req.url);
  } catch (e) {
    return;
  }

  // Never intercept API calls, WebSockets, game routes, Vite modules, or cross-origin streams
  if (url.origin !== self.location.origin) return;
  if (
    url.pathname.indexOf('/api/') === 0 ||
    url.pathname.indexOf('/ws/') === 0 ||
    url.pathname.indexOf('/outputs/') === 0 ||
    url.pathname.indexOf('/assets/') === 0 ||
    url.pathname.indexOf('/src/') === 0 ||
    url.pathname.indexOf('/@') === 0 ||
    url.pathname.indexOf('/node_modules/') === 0 ||
    url.pathname === '/vice-city.html' ||
    url.pathname === '/race'
  ) {
    return;
  }

  // Network-first with fast timeout fallback ONLY for Windows 11 Desktop shell routes
  var isShell = url.pathname === '/pc' || url.pathname === '/browser' || url.pathname === '/chrome' || url.pathname === '/windows';

  if (isShell) {
    event.respondWith(
      new Promise(function(resolve) {
        var settled = false;
        var timer = setTimeout(function() {
          if (settled) return;
          caches.match(req).then(function(cached) {
            if (!settled && cached) {
              settled = true;
              resolve(cached);
            }
          });
        }, 2500);

        fetch(req).then(function(netRes) {
          clearTimeout(timer);
          if (netRes && netRes.ok) {
            var copy = netRes.clone();
            caches.open(CACHE_NAME).then(function(c) { c.put(req, copy); });
          }
          if (!settled) {
            settled = true;
            resolve(netRes);
          }
        }).catch(function() {
          clearTimeout(timer);
          if (settled) return;
          caches.match(req).then(function(cached) {
            if (cached) {
              settled = true;
              resolve(cached);
              return;
            }
            caches.match('/pc').then(function(pcCached) {
              settled = true;
              resolve(pcCached || new Response('Offline — please reconnect once to cache.', { status: 503 }));
            });
          });
        });
      })
    );
    return;
  }

  // Static icon / manifest / wallpaper video assets: Cache-first with background refresh
  if (url.pathname.indexOf('/win11-') === 0 || url.pathname === '/manifest-pc.json' || url.pathname.indexOf('/wallpapers/') === 0) {
    event.respondWith(
      caches.match(req).then(function(cached) {
        var fetched = fetch(req).then(function(netRes) {
          if (netRes && netRes.ok) {
            var copy = netRes.clone();
            caches.open(CACHE_NAME).then(function(c) { c.put(req, copy); });
          }
          return netRes;
        }).catch(function() { return cached; });
        return cached || fetched;
      })
    );
  }
});
