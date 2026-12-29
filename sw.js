// 한 번 열면 인터넷이 없어도 약통이 열리게 한다. 늘 새것을 먼저 받고, 못 받을 때만 담아 둔 것을 쓴다.
const BOX = 'haru-yaktong-1', BASE = ['./', 'style.css', 'app.js', 'logic.js', 'art.js', 'signs.js', 'jua.woff', 'icons/logo.svg', 'manifest.webmanifest', 'data/names.json'];
self.addEventListener('install', e => e.waitUntil(caches.open(BOX).then(c => c.addAll(BASE)).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(k => Promise.all(k.filter(x => x.startsWith('haru-yaktong-') && x !== BOX).map(x => caches.delete(x)))).then(() => self.clients.claim())));
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url); if (e.request.method !== 'GET' || u.origin !== location.origin) return;
  e.respondWith(fetch(e.request).then(r => { if (r.ok) { const c = r.clone(); e.waitUntil(caches.open(BOX).then(b => b.put(e.request, c))); } return r; }).catch(() => caches.match(e.request, { ignoreSearch: true }).then(r => r || (e.request.mode === 'navigate' ? caches.match('./') : null) || Response.error())));
});
