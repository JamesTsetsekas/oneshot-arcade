/** Candidate screenshots of real play from the production build: node tools/capture.mjs <outDir> <seed> <x> <z> [seconds] */
import { launch } from './browser.mjs';
import { helpers } from './pilot.mjs';
import { serve } from './serve.mjs';
const [out = 'oneshot', seed = '11', x = '62', z = '8', secs = '35'] = process.argv.slice(2), srv = await serve(5957 + (Number(seed) % 3)), b = await launch();
try {
  const p = await b.newPage({ viewport: { width: 1920, height: 1080 } }), h = helpers(p), { g, sleep } = h; const shot = (n) => p.screenshot({ path: `${out}/${seed}-${n}.png` });
  await p.goto(srv.url); await p.evaluate(() => localStorage.setItem('skybreak.v1.settings', JSON.stringify({ quality: 'high', dynamicRes: false }))); await p.goto(`${srv.url}?debug&seed=${seed}`); await p.waitForSelector('.menu', { timeout: 60000 }); await sleep(800); await shot('menu');
  await h.begin(); await shot('skiff'); const d = h.drop(Number(x), Number(z)); await p.waitForFunction(() => window.__skybreak.net.sim?.mode === 7, null, { timeout: 60000 }); await sleep(900); await shot('glide'); await d; await h.auto(); const t0 = Date.now(); let k = 0;
  while (Date.now() - t0 < Number(secs) * 1000 && (await g((G) => !!G.net.sim))) { await p.waitForFunction(() => window.fight && performance.now() - window.fight < 120, null, { timeout: 5000 }).catch(() => {}); await shot(`play${k++}`); await sleep(700); }
  console.log(JSON.stringify(await g((G) => ({ kills: G.net.kills, alive: G.net.alive }))));
} finally { await b.close(); await srv.close(); }
