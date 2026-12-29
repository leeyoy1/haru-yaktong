// 한 번 열면 인터넷이 없어도 약통이 열리게 한다. 늘 새것을 먼저 받고, 못 받을 때만 담아 둔 것을 쓴다.
const BOX = 'haru-yaktong-1', BASE = ['./', 'style.css', 'app.js', 'logic.js', 'art.js', 'signs.js', 'bag.js', 'jua.woff', 'icons/logo.svg', 'manifest.webmanifest', 'data/names.json'];
self.addEventListener('install', e => e.waitUntil(caches.open(BOX).then(c => c.addAll(BASE)).then(() => self.skipWaiting())));
// 옛 글자 읽는 도구(ocr-1, 33MB)를 받아 둔 휴대폰에서는 지워 자리를 비운다
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(k => Promise.all(k.filter(x => x.startsWith('haru-yaktong-') && x !== BOX).map(x => caches.delete(x)))).then(() => caches.open(BOX)).then(async b => { for (const q of await b.keys()) if (q.url.includes('/vendor/ocr-1/')) await b.delete(q); }).then(() => self.clients.claim())));
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url); if (e.request.method !== 'GET' || u.origin !== location.origin) return;
  // vendor/는 판마다 폴더가 달라 바뀌지 않는다. 글자 읽는 도구가 커서, 한 번 받으면 다시 받지 않는다
  if (u.pathname.includes('/vendor/')) { e.respondWith(caches.open(BOX).then(async b => await b.match(e.request) || fetch(e.request).then(r => { if (r.ok) e.waitUntil(b.put(e.request, r.clone())); return r; }))); return; }
  e.respondWith(fetch(e.request).then(r => { if (r.ok) { const c = r.clone(); e.waitUntil(caches.open(BOX).then(b => b.put(e.request, c))); } return r; }).catch(() => caches.match(e.request, { ignoreSearch: true }).then(r => r || (e.request.mode === 'navigate' ? caches.match('./') : null) || Response.error())));
});
