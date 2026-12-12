const version = 'meridian-v1';
let cacheName;
self.addEventListener('install', event => {
  cacheName = version + ':' + self.registration.scope;
  event.waitUntil((async () => {
    const cache = await caches.open(cacheName);
    const response = await fetch('./', { cache: 'reload' });
    if (!response.ok) throw new Error('Game shell unavailable');
    const html = await response.clone().text();
    const assets = Array.from(html.matchAll(/(?:src|href)="(\.\/[^"]+)"/g), match => match[1]);
    const bundled = await (await fetch('./precache.json')).json();
    await cache.addAll([...new Set([...assets, ...bundled, './app-icon.svg'])]);
    await cache.put('./', response);
    await self.skipWaiting();
  })());
});
self.addEventListener('activate', event => event.waitUntil(self.clients.claim()));
self.addEventListener('fetch', event => {
  if (event.request.method !== 'GET' || !event.request.url.startsWith(self.registration.scope)) return;
  event.respondWith((async () => {
    const cache = await caches.open(version + ':' + self.registration.scope);
    if (event.request.mode === 'navigate') {
      try {
        const fresh = await fetch(event.request);
        if (fresh.ok) await cache.put('./', fresh.clone());
        return fresh;
      } catch {
        return (await cache.match('./')) || Response.error();
      }
    }
    const local = await cache.match(event.request);
    if (local) return local;
    const response = await fetch(event.request);
    if (response.ok) await cache.put(event.request, response.clone());
    return response;
  })());
});

