/** Frame pacing on the production build: node tools/bench.mjs [quality] [WxH] [seconds per scene] */
import { launch } from './browser.mjs';
import { helpers } from './pilot.mjs';
import { serve } from './serve.mjs';
const [quality = 'medium', size = '1920x1080', secs = '14'] = process.argv.slice(2), [width, height] = size.split('x').map(Number), srv = await serve(5954), b = await launch();
try {
  const p = await b.newPage({ viewport: { width, height } }), h = helpers(p), { g, sleep, put, warp, begin, auto } = h;
  await p.goto(srv.url); await p.evaluate((q) => localStorage.setItem('skybreak.v1.settings', JSON.stringify({ quality: q, dynamicRes: false })), quality); await p.goto(`${srv.url}?debug&seed=23`); await p.waitForSelector('.menu', { timeout: 60000 });
  const gun = { slots: [{ k: 0, id: 0, r: 3, n: 30 }, { k: 0, id: 4, r: 2, n: 36 }, null, null, null], ammo: [240, 0, 0, 0] }, measure = async (name) => {
    await sleep(1500); await g((G) => G.resetFrameStats()); const t0 = await g((G) => G.net.kills); let near = 0; for (let i = 0; i < +secs; i++) { await sleep(1000); near = Math.max(near, await g((G) => G.net2.size)); }
    const f = await g((G) => G.frameStats()), s = await g((G) => { const e = G.stage.engine ?? G.stage.scene?.getEngine(), i = G.stage.scene; return { active: i.getActiveMeshes().length, tris: Math.round(i.getActiveIndices() / 3), draws: G.stage.draws ?? null, gpu: e?.getGlInfo?.().renderer }; });
    console.log(JSON.stringify({ scene: name, quality, size, frames: f.n, medianMs: +f.median.toFixed(1), p99Ms: +f.p99.toFixed(1), fps: +(1000 / f.median).toFixed(0), low1pctFps: +(1000 / f.p99).toFixed(0), actorsNear: near, kills: (await g((G) => G.net.kills)) - t0, ...s }));
  };
  await g(() => { window.K = 0; }); await begin(); await put({ mode: 0, grounded: 0, safeFall: 1, x: 30, y: 24, z: -30 }); await sleep(300); await put(gun);
  await g((G) => { setInterval(() => G.net?.transport.w.postMessage({ t: 'put', sim: { hp: 100, aegis: 50, reserve: 50, ammo: [240, 0, 0, 0] } }), 250); }); await warp(28); await auto(); await measure('Aerie Market combat');
  for (let i = 0; i < 60; i++) { const s = await g((G) => ({ p: G.net.storm.phase, a: G.net.alive, x: G.net.storm.bx, z: G.net.storm.bz })); if (s.p >= 5 || s.a <= 2) break; await put({ x: s.x, z: s.z, y: 90, vy: 0, mode: 0, grounded: 0, safeFall: 1, hp: 100 }); await warp(8); await sleep(40); }
  console.log(JSON.stringify(await g((G) => ({ alive: G.net.alive, phase: G.net.storm.phase })))); await measure('Final field');
  console.log('worker tick', JSON.stringify(await g((G) => G.net.transport.stats())), 'heap MB', await p.evaluate(() => Math.round((performance.memory?.usedJSHeapSize ?? 0) / 1e6)));
} finally { await b.close(); await srv.close(); }
