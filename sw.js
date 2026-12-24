// Service Worker(個人版のオフライン対応、DESIGN §7.1)。版と一覧はビルド時に書き込む。
const VERSION = '2026-12-24-65dffe169239';
const FILES = ["./","./css/app.css","./data/content.json","./icons/apple-touch-icon.png","./icons/icon-192.png","./icons/icon-512-maskable.png","./icons/icon-512.png","./icons/icon.svg","./index.html","./js/anims/lib.js","./js/anims/M1-L01-A3a.js","./js/anims/M1-L01-A3b.js","./js/anims/M1-L02-A1.js","./js/anims/M1-L02-A2.js","./js/anims/M1-L02-A3.js","./js/anims/M1-L03-A1.js","./js/anims/M1-L03-A2.js","./js/anims/M1-L03-A3.js","./js/anims/M1-L04-A1.js","./js/anims/M1-L04-A2.js","./js/anims/M1-L04-A3.js","./js/anims/M1-L05-A1.js","./js/anims/M1-L06-A1.js","./js/anims/M1-L06-A2a.js","./js/anims/M1-L06-A2b.js","./js/anims/M1-L06-A3.js","./js/anims/M1-L07-A3.js","./js/anims/M1-L09-A1.js","./js/anims/M1-L09-A3.js","./js/anims/M2-L01-A1.js","./js/anims/M2-L01-A2.js","./js/anims/M2-L01-A3.js","./js/anims/M2-L01-A4.js","./js/anims/M2-L02-A1.js","./js/anims/M2-L02-A2.js","./js/anims/M2-L02-A4.js","./js/anims/M2-L03-A1.js","./js/anims/M2-L04-A1.js","./js/anims/M2-L04-A2.js","./js/anims/M2-L06-A1.js","./js/anims/M2-L06-A2.js","./js/anims/M2-L06-A4.js","./js/anims/M2-L07-A3.js","./js/crypto.js","./js/main.js","./js/srs.js","./js/store.js","./manifest.webmanifest"];
const CACHE = `fireops-${VERSION}`;

// 新しい版のファイルは、ブラウザの HTTP キャッシュを通さずに取りに行く(古い CSS・JS が新しい版に入るのを防ぐ)
self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES.map(f => new Request(f, { cache: 'reload' })))).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys().then(keys => Promise.all(keys.filter(k => k.startsWith('fireops-') && k !== CACHE).map(k => caches.delete(k))))
      .then(() => self.clients.claim()));
});

// 同じドメイン(github.io)に置いた別のアプリが、更新のときに他のアプリのキャッシュまで消すことがある。
// 開くたびに一覧と見比べ、欠けていれば入れ直す(オフラインで開けなくなるのを防ぐ)
async function refill() {
  const c = await caches.open(CACHE);
  const have = new Set((await c.keys()).map(r => new URL(r.url).pathname));
  const missing = FILES.filter(f => !have.has(new URL(f, self.location).pathname));
  await Promise.all(missing.map(f => fetch(new Request(f, { cache: 'reload' })).then(r => r.ok ? c.put(f, r) : null).catch(() => null)));
}

// 同じ場所のファイルはキャッシュを優先し、なければ取りに行く。データはネットを優先し、つながらなければキャッシュ
self.addEventListener('fetch', (e) => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET' || url.origin !== location.origin) return;
  if (e.request.mode === 'navigate') e.waitUntil(refill());
  if (url.pathname.includes('/data/')) {
    e.respondWith(fetch(e.request).then(async r => {
      // 一時的なサーバーのエラーを保存すると、よいデータ(暗号化した内容を含む)が消えるので、保存済みのものを返す
      if (!r.ok) return (await caches.match(e.request, { ignoreSearch: true })) || r;
      const copy = r.clone(); caches.open(CACHE).then(c => c.put(e.request, copy)); return r;
    }).catch(() => caches.match(e.request, { ignoreSearch: true })));
    return;
  }
  e.respondWith(caches.match(e.request, { ignoreSearch: true }).then(r => r || fetch(e.request)));
});
