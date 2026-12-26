// Keeps the app itself on the device, so it opens without a connection. Task data is not stored here.
const V = 'week-30', FILES = ['./', 'index.html', 'style.css', 'fun.css', 'theme.js', 'core.js', 'store.js', 'donkey.js', 'app.js', 'manifest.webmanifest', 'fonts/sans-cyrillic-ext.woff2','fonts/sans-cyrillic.woff2','fonts/sans-latin-ext.woff2','fonts/sans-latin.woff2', 'icon-180.png', 'icon-512.png', 'Code.gs.txt', 'appsscript.json.txt'];
self.addEventListener('install', e => e.waitUntil(caches.open(V).then(c => c.addAll(FILES.map(f => new Request(f, { cache: 'reload' })))).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(k => Promise.all(k.filter(x => x.startsWith('week-') && x !== V).map(x => caches.delete(x)))).then(() => self.clients.claim())));
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== location.origin) return;
  // Open at once from the device, and fetch the newest version for the next time.
  e.respondWith(caches.open(V).then(async c => {
    const hit = await c.match(e.request, { ignoreSearch: true });
    const net = fetch(e.request, { cache: 'no-cache' }).then(r => { if (r.ok) c.put(e.request, r.clone()); return r; });
    if (hit) { e.waitUntil(net.catch(() => {})); return hit; }
    return net;
  }));
});
