const CACHE = 'naga-acc-v5.0.0'; // full offline — IndexedDB replaces Supabase
const ASSETS = [
  '/',
  '/index.html',
  '/pos.html',
  '/admin.html',
  '/manifest.json',
  '/icons/logo.svg',
  '/assets/css/bootstrap.min.css',
  '/assets/css/bootstrap-icons.css',
  '/assets/css/fonts.css',
  '/assets/css/style.css',
  '/assets/js/bootstrap.bundle.min.js',
  '/assets/js/db-local.js',
  '/assets/js/modern-screenshot.min.js',
  '/assets/js/chart.umd.min.js',
  '/assets/js/xlsx.full.min.js',
  '/assets/js/toast.js',
  '/assets/js/config.js',
  '/assets/js/auth.js',
  '/assets/js/pos.js',
  '/assets/js/admin.js',
  '/assets/js/receipt.js',
  '/assets/js/pwa-install.js'
];

self.addEventListener('install', e => {
  self.skipWaiting();
  e.waitUntil(caches.open(CACHE).then(cache => cache.addAll(ASSETS)));
});

self.addEventListener('activate', e => {
  e.waitUntil(
    caches.keys().then(keys =>
      Promise.all(keys.map(k => k !== CACHE ? caches.delete(k) : null))
    )
  );
  clients.claim();
});

self.addEventListener('fetch', e => {
  // ponytail: no-op — all data in IndexedDB, no external API calls

  if (e.request.mode === 'navigate') {
    e.respondWith(
      fetch(e.request).catch(() => caches.match(e.request))
    );
    return;
  }

  e.respondWith(
    caches.open(CACHE).then(cache =>
      cache.match(e.request).then(cached => {
        const fetched = fetch(e.request).then(response => {
          if (response.ok) cache.put(e.request, response.clone());
          return response;
        }).catch(() => cached);
        return cached || fetched;
      })
    )
  );
});
