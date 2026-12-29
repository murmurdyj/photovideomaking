/* 讓手機版沒有網路也能開。版本號會隨內容改變，更新後舊的快取會清掉。 */
const V = 'photo-2e6adc9572', CORE = ['./', 'index.html', 'style.css', 'color.js', 'app.js', 'card.js', 'photo.js', 'reel.js', 'movie.js', 'phone.js', 'vendor/mediabunny.mjs', 'manifest.webmanifest', 'icon-180.png', 'icon-512.png', 'fonts/num.woff2'], FONTS = ['round', 'black', 'serif', 'kai', 'retro'].map((f) => `fonts/${f}.woff2`).concat(['weekend', 'run', 'night', 'sea', 'countdown', 'coffee', 'gentle', 'behind'].map((f) => `music/${f}.m4a`));
self.addEventListener('install', (e) => e.waitUntil(caches.open(V).then((c) => c.addAll(CORE.map((u) => new Request(u, { cache: 'reload' })))).then(() => self.skipWaiting())));
self.addEventListener('activate', (e) => e.waitUntil((async () => { const c = await caches.open(V); for (const k of await caches.keys()) if (k !== V && k.startsWith('photo-')) { const old = await caches.open(k); for (const f of FONTS) { const r = await old.match(f); if (r) await c.put(f, r); } await caches.delete(k); } await self.clients.claim(); })()));
self.addEventListener('message', (e) => { if (e.data === 'fonts') e.waitUntil(caches.open(V).then(async (c) => { for (const f of FONTS) if (!await c.match(f)) await c.add(f); })); });
self.addEventListener('fetch', (e) => {
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== location.origin) return;
  e.respondWith((async () => {
    const c = await caches.open(V), hit = await c.match(e.request, { ignoreSearch: true }), range = /bytes=(\d+)-(\d*)/.exec(e.request.headers.get('range') || ''); let r = hit;
    if (!r) { r = await fetch(range ? e.request.url : e.request); if (r.status === 200 && /\/(fonts|vendor|music)\//.test(e.request.url)) c.put(e.request.url, r.clone()); } if (!range || r.status !== 200) return r;
    const b = await r.blob(), a = Number(range[1]), z = range[2] ? Math.min(Number(range[2]), b.size - 1) : b.size - 1; return new Response(b.slice(a, z + 1), { status: 206, headers: { 'Content-Type': r.headers.get('Content-Type') || 'audio/mp4', 'Content-Range': `bytes ${a}-${z}/${b.size}`, 'Accept-Ranges': 'bytes', 'Content-Length': String(z - a + 1) } });      // iPhone 播聲音會要求只拿一段
  })());
});
