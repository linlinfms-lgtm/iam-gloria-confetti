/**
 * I AM GLORIA 彩带图鉴 · Service Worker
 *
 * 页面（导航请求）：联网时优先取最新页面，失败或断网时回退到缓存的 index.html。
 * 其余同源静态资源：缓存优先，完整离线可用。
 *
 * 发布新版本时请同步修改 CACHE_VERSION（例如改成当天日期），
 * 这样用户下次联网打开时会安装新缓存并清掉旧缓存。
 */
const CACHE_VERSION = 'gloria-confetti-2026-12-17.1';

const APP_SHELL = [
  './',
  './index.html',
  './styles.css',
  './data.js',
  './app.js',
  './app.ico',
  './manifest.webmanifest',
  './assets/pwa/icon-192.png',
  './assets/pwa/icon-512.png',
  './assets/pwa/apple-touch-icon.png',
  // 42 款内置彩带图鉴
  './assets/ribbons/city-chengdu.png',
  './assets/ribbons/city-chongqing.png',
  './assets/ribbons/city-fuzhou.png',
  './assets/ribbons/city-ganzhou.png',
  './assets/ribbons/city-guangzhou.png',
  './assets/ribbons/city-guiyang.png',
  './assets/ribbons/city-hengyang.png',
  './assets/ribbons/city-hongkong.png',
  './assets/ribbons/city-jiaxing.png',
  './assets/ribbons/city-kualalumpur.png',
  './assets/ribbons/city-luoyang.png',
  './assets/ribbons/city-nanchang.png',
  './assets/ribbons/city-nanning.png',
  './assets/ribbons/city-sanya.png',
  './assets/ribbons/city-shenyang.png',
  './assets/ribbons/city-shenzhen.png',
  './assets/ribbons/city-shijiazhuang.png',
  './assets/ribbons/city-singapore.png',
  './assets/ribbons/city-taipei.png',
  './assets/ribbons/city-tianjin.png',
  './assets/ribbons/city-wenzhou.png',
  './assets/ribbons/city-wuhan.png',
  './assets/ribbons/city-xiamen.png',
  './assets/ribbons/city-xiangyang.png',
  './assets/ribbons/city-xuzhou.png',
  './assets/ribbons/city-yantai.png',
  './assets/ribbons/pat-100-purple.png',
  './assets/ribbons/pat-182-purple.png',
  './assets/ribbons/pat-182-silver.png',
  './assets/ribbons/pat-bday-cake-pink.png',
  './assets/ribbons/pat-bday-combo-pink.png',
  './assets/ribbons/pat-bday-combo-silver.png',
  './assets/ribbons/pat-bday-text-silver.png',
  './assets/ribbons/pat-diamond-blue.png',
  './assets/ribbons/pat-diamond-pink.png',
  './assets/ribbons/pat-diamond-silver.png',
  './assets/ribbons/pat-gem-purple.png',
  './assets/ribbons/pat-gem-silver.png',
  './assets/ribbons/pat-gloria-blue.png',
  './assets/ribbons/pat-hny-blue.png',
  './assets/ribbons/pat-hny-pink.png',
  './assets/ribbons/pat-hny-silver.png',
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    (async () => {
      const cache = await caches.open(CACHE_VERSION);
      // cache: 'reload' 绕过 HTTP 缓存，确保预缓存的是本次发布的内容
      await cache.addAll(APP_SHELL.map((url) => new Request(url, { cache: 'reload' })));
      await self.skipWaiting();
    })()
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    (async () => {
      const keys = await caches.keys();
      await Promise.all(
        keys.filter((key) => key.startsWith('gloria-confetti-') && key !== CACHE_VERSION).map((key) => caches.delete(key))
      );
      await self.clients.claim();
    })()
  );
});

self.addEventListener('fetch', (event) => {
  const request = event.request;
  if (request.method !== 'GET') return;

  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;

  // 页面导航：网络优先，断网或服务器出错时回退到缓存的页面外壳
  if (request.mode === 'navigate') {
    event.respondWith(
      (async () => {
        const cache = await caches.open(CACHE_VERSION);
        try {
          const fresh = await fetch(request);
          if (fresh && fresh.ok) {
            await cache.put('./index.html', fresh.clone());
            return fresh;
          }
          const cached = (await cache.match('./index.html')) || (await cache.match('./'));
          return cached || fresh;
        } catch (_) {
          const cached = (await cache.match('./index.html')) || (await cache.match('./'));
          return cached || Response.error();
        }
      })()
    );
    return;
  }

  // 静态资源：缓存优先；缓存里没有的资源在联网时正常取并顺手写入缓存
  event.respondWith(
    (async () => {
      const cache = await caches.open(CACHE_VERSION);
      const cached = await cache.match(request, { ignoreSearch: true });
      if (cached) return cached;
      try {
        const fresh = await fetch(request);
        if (fresh && fresh.ok && fresh.type === 'basic') {
          await cache.put(request, fresh.clone());
        }
        return fresh;
      } catch (_) {
        return Response.error();
      }
    })()
  );
});
