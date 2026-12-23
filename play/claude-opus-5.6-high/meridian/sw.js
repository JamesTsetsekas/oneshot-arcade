/* Offline support. Hashed assets never change, so they are cache-first; the page itself is network-first so a new build is picked up straight away. */
const CACHE = 'meridian-run-v1';
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (e) => e.waitUntil(caches.keys().then((k) => Promise.all(k.filter((n) => n.startsWith('meridian-run-') && n !== CACHE).map((n) => caches.delete(n)))).then(() => self.clients.claim())));
self.addEventListener('fetch', (e) => {
  const r = e.request, u = new URL(r.url), scope = new URL(self.registration.scope);
  if (r.method !== 'GET' || u.origin !== scope.origin || !u.pathname.startsWith(scope.pathname)) return;
  const keep = async (res) => { if (res.ok) { const c = await caches.open(CACHE); await c.put(r, res.clone()); if (u.pathname.includes('./assets/') && r.mode !== 'navigate') { const all = await c.keys(); if (all.length > 60) for (const k of all.slice(0, all.length - 60)) await c.delete(k); } } return res; };
  if (u.pathname.includes('./assets/')) e.respondWith(caches.match(r).then((h) => h || fetch(r).then(keep)));
  else e.respondWith(fetch(r).then(keep).catch(() => caches.match(r, { ignoreSearch: true }).then((h) => h || caches.match(new URL('./index.html', scope).href, { ignoreSearch: true })).then((h) => h || Response.error())));
});
