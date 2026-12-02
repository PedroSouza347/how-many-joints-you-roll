const CACHE = 'quantos-becks-v5';
const FILES = ['./', 'index.html', 'style.css', 'app.js', 'radio.js', 'content.js', 'manifest.json', 'icon.svg', 'icon-192.png', 'icon-add-192.png', 'add/', 'add/manifest.json'];
self.addEventListener('install', (e) => e.waitUntil(caches.open(CACHE).then((c) => c.addAll(FILES)).then(() => self.skipWaiting())));
self.addEventListener('activate', (e) => e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim())));
self.addEventListener('fetch', (e) => {
  // músicas vão direto pra rede (o navegador pede por partes)
  if (e.request.method !== 'GET' || new URL(e.request.url).pathname.includes('/audio/')) return;
  e.respondWith(fetch(e.request).then((r) => { const c = r.clone(); caches.open(CACHE).then((x) => x.put(e.request, c)); return r; }).catch(() => caches.match(e.request)));
});
