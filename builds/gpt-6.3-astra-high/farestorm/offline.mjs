import { readdirSync, writeFileSync, readFileSync } from 'node:fs'
import { createHash } from 'node:crypto'
const files = readdirSync('dist', { recursive: true, withFileTypes: true })
  .filter((f) => f.isFile() && f.name !== 'sw.js')
  .map(
    (f) => './' + (f.parentPath + '/' + f.name).replaceAll('\\', '/').slice(5),
  )
const hash = createHash('sha256')
for (const p of files) hash.update(readFileSync('dist/' + p))
writeFileSync(
  'dist/sw.js',
  `const prefix='farestorm-'+self.registration.scope,cache=prefix+'-${hash.digest('hex').slice(0, 10)}';
self.addEventListener('install',e=>e.waitUntil(caches.open(cache).then(c=>c.addAll(${JSON.stringify([...files, './'])}))));
self.addEventListener('activate',e=>e.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(k=>k.startsWith(prefix+'-')&&k!==cache).map(k=>caches.delete(k))))));
self.addEventListener('fetch',e=>e.respondWith(caches.open(cache).then(c=>c.match(e.request)).then(r=>r||fetch(e.request))));`,
)
