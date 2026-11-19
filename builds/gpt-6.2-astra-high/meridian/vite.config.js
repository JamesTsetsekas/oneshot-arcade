import { createHash } from "node:crypto";
export default {
  base: "./",
  server: { port: 5660, strictPort: true },
  plugins: [
    {
      name: "offline-dispatch",
      enforce: "post",
      generateBundle(_, bundle) {
        let files = [
          "./",
          "./mark.svg", "./icon-192.png", "./icon-512.png",
          "./manifest.webmanifest",
          ...Object.keys(bundle).map((s) => "./" + s),
        ];
        let version = createHash("sha256")
          .update(files.join("|"))
          .digest("hex")
          .slice(0, 12);
        this.emitFile({
          type: "asset",
          fileName: "sw.js",
          source: `const prefix='meridian:'+self.registration.scope+':', name=prefix+'${version}';self.addEventListener('install',e=>e.waitUntil(caches.open(name).then(c=>c.addAll(${JSON.stringify(files)})).then(()=>self.skipWaiting())));self.addEventListener('activate',e=>e.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(k=>k.startsWith(prefix)&&k!==name).map(k=>caches.delete(k)))).then(()=>self.clients.claim())));self.addEventListener('fetch',e=>{if(e.request.method==='GET'&&e.request.url.startsWith(self.registration.scope))e.respondWith(caches.open(name).then(async c=>(await c.match(e.request))||fetch(e.request)))});`,
        });
      },
    },
  ],
};
