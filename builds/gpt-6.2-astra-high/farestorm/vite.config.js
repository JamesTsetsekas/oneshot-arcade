import {defineConfig} from 'vite';import {createHash} from 'node:crypto';
export default defineConfig({base:'./',plugins:[{name:'offline-port',generateBundle(options,bundle){
 const urls=['./','./index.html','./cab.svg','./manifest.webmanifest',...Object.keys(bundle).filter(f=>f!=='index.html').map(f=>'./'+f)];
 const tag=createHash('sha256').update(JSON.stringify(urls)).digest('hex').slice(0,12);
 this.emitFile({type:'asset',fileName:'sw.js',source:`const prefix='galeport:'+self.registration.scope+':',cache=prefix+'${tag}',assets=${JSON.stringify(urls)};
 self.addEventListener('install',e=>e.waitUntil(caches.open(cache).then(c=>c.addAll(assets)).then(()=>self.skipWaiting())));
 self.addEventListener('activate',e=>e.waitUntil(caches.keys().then(names=>Promise.all(names.filter(n=>n.startsWith(prefix)&&n!==cache).map(n=>caches.delete(n)))).then(()=>self.clients.claim())));
 self.addEventListener('fetch',e=>{if(e.request.method==='GET'&&e.request.url.startsWith(self.registration.scope))e.respondWith(caches.open(cache).then(async c=>(await c.match(e.request))||fetch(e.request)))});
 `});
}}]});
