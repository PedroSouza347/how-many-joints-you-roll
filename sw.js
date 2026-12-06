const CACHE = 'quantos-becks-v15';
const FILES = ['./', 'index.html', 'style.css', 'app.js', 'radio.js', 'content.js', 'cloud.js', 'vendor/supabase.js', 'ranking.js', 'tutorial.js', 'metas.js', 'grow.js', 'i18n.js', 'lang/en.js', 'lang/es.js', 'temas/temas.js', 'temas/pt.js', 'temas/en.js', 'temas/es.js', 'manifest.json', 'icon.svg', 'icon-192.png', 'icon-add-192.png', 'add/', 'add/manifest.json'];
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

// ---------- lembrete diário ----------
self.addEventListener('push', (e) => {
  let d = {}; try { d = e.data ? e.data.json() : {}; } catch { d = { body: e.data && e.data.text() }; }
  e.waitUntil(self.registration.showNotification(d.title || 'Quantos Becks 🌿', {
    body: d.body || '', icon: 'icon-192.png', badge: 'icon-192.png', tag: 'lembrete', renotify: false,
    data: { url: d.url || self.registration.scope },
  }));
});
self.addEventListener('notificationclick', (e) => {
  e.notification.close();
  const url = (e.notification.data && e.notification.data.url) || self.registration.scope;
  e.waitUntil(clients.matchAll({ type: 'window', includeUncontrolled: true }).then((list) => {
    for (const c of list) if (c.url.startsWith(self.registration.scope) && 'focus' in c) return c.focus();
    return clients.openWindow(url);
  }));
});
