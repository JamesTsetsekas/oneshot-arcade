import { defineConfig } from 'vite';

export default defineConfig({
  base: './',
  build: { target: 'es2023', chunkSizeWarningLimit: 1500 },
  plugins: [{
    name: 'offline-build-cache',
    apply: 'build',
    generateBundle(_, bundle) {
      const assets = Object.keys(bundle).filter(name => !name.endsWith('.map'));
      const key = assets.find(name => name.startsWith('assets/index-') && name.endsWith('.js')) ?? assets.join('|');
      this.emitFile({ type: 'asset', fileName: 'sw.js', source: `
const cacheName = 'farestorm:' + self.registration.scope + ${JSON.stringify(key)};
const assets = ${JSON.stringify([...new Set(['./', 'index.html', 'manifest.webmanifest', 'mark.svg', ...assets])])};
self.addEventListener('install', event => event.waitUntil(caches.open(cacheName).then(cache => cache.addAll(assets)).then(() => self.skipWaiting())));
self.addEventListener('activate', event => event.waitUntil(caches.keys().then(keys =>
  Promise.all(keys.filter(key => key.startsWith('farestorm:' + self.registration.scope) && key !== cacheName).map(key => caches.delete(key)))
).then(() => self.clients.claim())));
self.addEventListener('fetch', event => {
  if (event.request.method !== 'GET' || !event.request.url.startsWith(self.registration.scope)) return;
  if (event.request.mode === 'navigate') {
    event.respondWith(fetch(event.request).catch(() => caches.open(cacheName).then(cache => cache.match('index.html'))));
  } else {
    event.respondWith(caches.open(cacheName).then(cache => cache.match(event.request)).then(cached => cached || fetch(event.request)));
  }
});` });
    },
  }],
});