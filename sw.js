// 한 번 열면 인터넷이 없어도 약통이 열리게 한다. 늘 새것을 먼저 받고, 못 받을 때만 담아 둔 것을 쓴다.
const BOX = 'haru-yaktong-1', BASE = ['./', 'style.css', 'app.js', 'logic.js', 'art.js', 'signs.js', 'bag.js', 'jua.woff', 'icons/logo.svg', 'manifest.webmanifest', 'data/names.json'];
self.addEventListener('install', e => e.waitUntil(caches.open(BOX).then(c => c.addAll(BASE.map(u => new Request(u, { cache: 'reload' })))).then(() => self.skipWaiting())));
// 옛 글자 읽는 도구(ocr-1, 33MB)를 받아 둔 휴대폰에서는 지워 자리를 비운다
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(k => Promise.all(k.filter(x => x.startsWith('haru-yaktong-') && x !== BOX).map(x => caches.delete(x)))).then(() => caches.open(BOX)).then(async b => { for (const q of await b.keys()) if (q.url.includes('/vendor/ocr-1/')) await b.delete(q); }).then(() => self.clients.claim())));
// 브라우저가 제 기억 속에 10분 동안 붙들지 않게, 건네는 답에는 늘 물어보라고 적는다
const ask = r => { if (!r.body || r.type === 'opaque') return r; const h = new Headers(r.headers); h.set('cache-control', 'no-cache'); return new Response(r.body, { status: r.status, statusText: r.statusText, headers: h }); };
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url); if (e.request.method !== 'GET' || u.origin !== location.origin) return;
  // vendor/는 판마다 폴더가 달라 바뀌지 않는다. 글자 읽는 도구가 커서, 한 번 받으면 다시 받지 않는다
  if (u.pathname.includes('/vendor/')) { e.respondWith(caches.open(BOX).then(async b => await b.match(e.request) || fetch(e.request).then(r => { if (r.ok) e.waitUntil(b.put(e.request, r.clone())); return r; }))); return; }
  // 알약 사진 묶음은 늦게 쓴 60개(8MB쯤)만 남긴다. 약을 많이 찾아 봐도 휴대폰이 차지 않게
  // GitHub Pages는 10분 동안 다시 묻지 말라고 한다(max-age=600). 그대로 두면 새 판을 올려도 예전 화면이 나온다. 바뀌었는지 늘 물어보고, 그대로면 받아 둔 것을 쓴다
  e.respondWith(fetch(e.request, { cache: 'no-cache' }).then(r => { if (r.ok) { const c = r.clone(); e.waitUntil(caches.open(BOX).then(async b => { await b.put(e.request, c); if (u.pathname.includes('/data/photo/')) for (const q of (await b.keys()).filter(q => q.url.includes('/data/photo/')).slice(0, -60)) await b.delete(q); })); } return ask(r); }).catch(() => caches.match(e.request, { ignoreSearch: true }).then(r => r ? ask(r) : (e.request.mode === 'navigate' ? caches.match('./') : null) || Response.error())));
});
