// ⚠️ 发版约定：每次发布新版本都必须修改缓存名版本号（下一版为 rena30-v9）
const C = 'rena30-v8';
const VOICE_C = 'rena-voice-cache';
const FILES = [
  './', 'index.html', 'style.css', 'app.js', 'data.js', 'voice-map-ja.js', 'manifest.json',
  'icon.svg', 'icon-192.png', 'icon-512.png', 'apple-touch-icon.png', 'favicon-32.png',
  'rena.webp', 'fonts/zcool-kuaile.woff2',
  'img/rena-face-happy.webp', 'img/rena-face-pout.webp', 'img/rena-face-pout2.webp', 'img/rena-face-wink.webp', 'img/rena-face-worried.webp', 'img/rena-goddess.webp', 'img/rena-maid.webp', 'img/rena-miko.webp', 'img/rena-nurse.webp', 'img/rena-pajama.webp', 'img/rena-school.webp', 'img/rena-sport.webp', 'img/rena-star.webp', 'img/rena-summer.webp', 'img/rena-wing.webp', 'img/rena-winter.webp', 'img/rena-witch.webp', 'img/rena-xmas.webp', 'img/rena.webp',
];
self.addEventListener('install', e => {
  self.skipWaiting();
  e.waitUntil(caches.open(C).then(c => c.addAll(FILES)));
});
self.addEventListener('activate', e => {
  e.waitUntil(
    caches.keys()
      .then(keys => Promise.all(keys.filter(k => k.startsWith('rena30-') && k !== C).map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});
// 语音资源使用独立缓存优先；其余资源网络优先，失败回退缓存
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET' || !e.request.url.startsWith(self.location.origin)) return;
  if (e.request.url.includes('assets/voice-ja/')) {
    e.respondWith(
      caches.open(VOICE_C).then(c =>
        c.match(e.request, { ignoreSearch: true }).then(hit => {
          if (hit) return hit;
          return fetch(e.request).then(res => {
            if (res.ok) c.put(e.request, res.clone());
            return res;
          });
        })
      )
    );
    return;
  }
  e.respondWith(
    fetch(e.request).then(res => {
      if (res.ok) { const copy = res.clone(); caches.open(C).then(c => c.put(e.request, copy)); }
      return res;
    }).catch(() => caches.match(e.request, { ignoreSearch: true }))
  );
});
