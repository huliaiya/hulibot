/* eslint-disable no-undef */
/**
 * hulibot WebUI Service Worker
 *
 * 该 Worker 只做一件事：注销自身并清空所有缓存。
 *
 * 历史上它承担前端资源缓存，但缓存策略带来了严重问题：
 * 旧 index.html 被缓存后，其引用的分块在重新构建后已不存在，
 * 导致动态 import 404、页面整片白屏；且旧 CSS 会持续生效，
 * 使界面停留在旧配色。旧 Worker 自身又无法被页面 JS 注销
 * （旧 HTML 引用的是旧 JS，注销代码根本执行不到）。
 *
 * 因此这里改为自毁：新版本被浏览器检出后立即接管，
 * 删除全部缓存、注销注册并强制所有窗口回源加载。
 * 本地管理面板不需要离线能力，直接走网络最可靠。
 */

self.addEventListener('install', () => {
  // 跳过等待，立即接管
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil((async () => {
    // 清空所有缓存
    try {
      const keys = await caches.keys();
      await Promise.all(keys.map((k) => caches.delete(k)));
    } catch (e) {
      // 忽略
    }

    // 接管所有窗口
    try {
      await self.clients.claim();
    } catch (e) {
      // 忽略
    }

    // 注销自身
    try {
      await self.registration.unregister();
    } catch (e) {
      // 忽略
    }

    // 让已打开的窗口回源重新加载，拿到最新 HTML 与资源
    try {
      const clients = await self.clients.matchAll({ type: 'window' });
      for (const client of clients) {
        if (client.url && 'navigate' in client) {
          client.navigate(client.url);
        }
      }
    } catch (e) {
      // 忽略
    }
  })());
});

// 不拦截任何请求，全部直接走网络
self.addEventListener('fetch', () => {
  // 空实现：不调用 respondWith，浏览器按默认网络请求处理
});
