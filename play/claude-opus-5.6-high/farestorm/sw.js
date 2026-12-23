/* Offline play after the first visit. Pages: network first. Hashed assets: cache first. Same-origin only. */
const CACHE = "farestorm-v1";
self.addEventListener("install", (e) => { self.skipWaiting(); e.waitUntil(caches.open(CACHE).then((c) => c.addAll(["./", "./icon.svg", "./manifest.webmanifest"]))); });
self.addEventListener("activate", (e) => e.waitUntil(caches.keys().then((k) => Promise.all(k.filter((n) => n.startsWith("farestorm-") && n !== CACHE).map((n) => caches.delete(n)))).then(() => self.clients.claim())));
self.addEventListener("fetch", (e) => {
  const u = new URL(e.request.url); if (e.request.method !== "GET" || u.origin !== location.origin || !u.href.startsWith(self.registration.scope)) return;
  const save = (r) => { if (r.ok) { const c = r.clone(); caches.open(CACHE).then((q) => q.put(e.request, c)); } return r; };
  if (e.request.mode === "navigate") e.respondWith(fetch(e.request).then(save).catch(() => caches.match("./")));
  else e.respondWith(caches.match(e.request).then((r) => r ?? fetch(e.request).then(save)));
});
/* The first page load happens before this worker controls it, so the page hands over what it used. */
self.addEventListener("message", (e) => { if (Array.isArray(e.data?.urls)) e.waitUntil(caches.open(CACHE).then((c) => Promise.all(e.data.urls.filter((u) => u.startsWith(self.registration.scope)).map((u) => c.match(u).then((h) => h ?? c.add(u)))))); });
