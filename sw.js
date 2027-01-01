// 앱 파일을 폰에 담아 두고(오프라인용), 인터넷이 되면 항상 서버에서 새 파일을 먼저 받아요.
const VERSION = '2.33.3';
const CACHE = 'filmcam-' + VERSION;
const CORE = ['./', 'index.html', 'style.css', 'cams.js', 'film.js', 'scenes.js', 'photos.js', 'app.js', 'pro.js', 'log.js', 'log-config.js', 'backup.js', 'luts.png?v=29', 'sounds/shutter.wav?v=3', 'photos/blue.jpg?v=1', 'photos/classic.jpg?v=1', 'photos/digi03.jpg?v=1', 'photos/dream.jpg?v=1', 'photos/feed16.jpg?v=1', 'photos/flash.jpg?v=1', 'photos/home.jpg?v=1', 'photos/instant.jpg?v=1', 'photos/mv.jpg?v=1', 'photos/neon.jpg?v=1', 'photos/once.jpg?v=1', 'photos/pure.jpg?v=1', 'photos/sepian.jpg?v=1', 'photos/studio.jpg?v=1', 'photos/summer.jpg?v=1', 'photos/sunny.jpg?v=1', 'photos/tangerine.jpg?v=1', 'photos/wedding.jpg?v=1', 'photos/geumneung.jpg?v=1', 'photos/olle.jpg?v=1', 'photos/aewol.jpg?v=1', 'photos/hamdeok.jpg?v=1', 'photos/honeymoon.jpg?v=3', 'manifest.webmanifest', 'icon-192.png?v=2', 'icon-512.png?v=2', 'icon-maskable-512.png?v=2', 'splash-cam.webp?v=1', 'photos/snowhalla.jpg?v=1', 'photos/snowsled.jpg?v=1', 'photos/snownight.jpg?v=2', 'photos/snowcity.jpg?v=1', 'photos/starlight.jpg?v=1'];
self.addEventListener('install', e => { e.waitUntil(caches.open(CACHE).then(c => c.addAll(CORE.map(u => new Request(u, { cache: 'reload' })))).then(() => self.skipWaiting())); });
self.addEventListener('activate', e => { e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim())); });
self.addEventListener('fetch', e => {
  const r = e.request; if (r.method !== 'GET') return;
  const u = new URL(r.url), same = u.origin === location.origin, font = /fonts\.(googleapis|gstatic)\.com$/.test(u.hostname);
  if (!same && !font) return;
  if (same && u.pathname.endsWith('version.json')) return;
  const req = same ? new Request(r, { cache: 'no-cache' }) : r;
  e.respondWith(fetch(req).then(res => { if (res.ok || res.type === 'opaque') { const cp = res.clone(); caches.open(CACHE).then(c => c.put(r, cp)); } return res; })
    .catch(() => caches.match(r, { ignoreSearch: true }).then(m => m || (same ? caches.match('index.html') : Response.error()))));
});
