const CACHE = 'quantos-becks-v10';
const FILES = ['./', 'index.html', 'style.css', 'app.js', 'radio.js', 'content.js', 'cloud.js', 'vendor/supabase.js', 'ranking.js', 'tutorial.js', 'metas.js', 'manifest.json', 'icon.svg', 'icon-192.png', 'icon-add-192.png', 'add/', 'add/manifest.json'];
self.addEventListener('install', (e) => e.waitUntil(caches.open(CACHE).then((c) => c.addAll(FILES)).then(() => self.skipWaiting())));
self.addEventListener('activate', (e) => e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim())));
self.addEventListener('fetch', (e) => {
  // músicas vão direto pra rede (o navegador pede por partes)
  const u = new URL(e.request.url);
  // só arquivos do próprio site e a biblioteca do CDN; nada do Supabase (login/ranking) vai pro cache
  if (e.request.method !== 'GET' || u.pathname.includes('/audio/')) return;
  if (u.origin !== location.origin) return;
  e.respondWith(fetch(e.request).then((r) => { const c = r.clone(); caches.open(CACHE).then((x) => x.put(e.request, c)); return r; }).catch(() => caches.match(e.request)));
});
