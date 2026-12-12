import { defineConfig } from 'vite'
import { createHash } from 'node:crypto'
export default defineConfig({
  base: './',
  build: { chunkSizeWarningLimit: 1900 },
  plugins: [
    {
      name: 'offline-shell',
      apply: 'build',
      enforce: 'post',
      generateBundle(_, bundle) {
        const files = [
          './',
          './index.html',
          './manifest.webmanifest',
          './quay.svg',
          ...Object.keys(bundle)
            .filter((n) => n.startsWith('assets/'))
            .map((n) => './' + n),
        ]
        const rev = createHash('sha256').update(files.join('|')).digest('hex').slice(0, 12)
        this.emitFile({
          type: 'asset',
          fileName: 'sw.js',
          source: `
const prefix='meridian:'+self.registration.scope+':'
const cache=prefix+'${rev}'
self.addEventListener('install',event=>event.waitUntil(caches.open(cache).then(c=>c.addAll(${JSON.stringify(files)}))))
self.addEventListener('activate',event=>event.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(k=>k.startsWith(prefix)&&k!==cache).map(k=>caches.delete(k)))).then(()=>clients.claim())))
self.addEventListener('fetch',event=>{
 if(event.request.method==='GET'&&event.request.url.startsWith(self.registration.scope))
  event.respondWith(caches.open(cache).then(c=>c.match(event.request,{ignoreSearch:true})).then(hit=>hit||fetch(event.request)))
})
`,
        })
      },
    },
  ],
})
