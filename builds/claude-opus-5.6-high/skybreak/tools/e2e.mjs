/** Plays the production build in a fresh headless Chromium from a sub-path. Run `npm run build` first, then `npm run e2e`. */
import { launch } from './browser.mjs';
import { helpers } from './pilot.mjs';
import { serve } from './serve.mjs';
const srv = await serve(5953), b = await launch(); let failed = 0; const results = [];
const check = (name, ok, note = '') => { results.push(`${ok ? 'ok  ' : 'FAIL'} ${name}${note ? ` (${note})` : ''}`); if (!ok) failed++; };
const open = async (query) => {
  const p = await b.newPage({ viewport: { width: 1280, height: 720 } }), errors = [], foreign = [];
  p.on('pageerror', (e) => errors.push(e.message)); p.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); }); p.on('request', (r) => { const u = r.url(); if (!u.startsWith(srv.url) && !u.startsWith('blob:') && !u.startsWith('data:')) foreign.push(u); });
  await p.goto(`${srv.url}?${query}`); await p.waitForFunction(() => document.querySelector('.menu,.error'), null, { timeout: 60000 }); return { p, errors, foreign, h: helpers(p) };
};
const practice = async () => {
  const { p, errors, h } = await open('debug&seed=1'), { g, sleep, look, put } = h;
  await p.click('text=Practice Range'); await p.waitForFunction(() => window.__skybreak.net?.sim, null, { timeout: 15000 }); await sleep(500);
  const at = await g((G) => [G.net.sim.x, G.net.sim.z]); await p.keyboard.down('KeyW'); await sleep(900); await p.keyboard.up('KeyW'); const to = await g((G) => [G.net.sim.x, G.net.sim.z]); check('practice: walking moves the player', Math.hypot(to[0] - at[0], to[1] - at[1]) > 2);
  await put({ slots: [{ k: 0, id: 0, r: 0, n: 30 }, { k: 1, id: 0, r: 0, n: 2 }, null, null, null], ammo: [90, 0, 0, 0], hp: 50 }); await sleep(900); await look(0, 0.2); await p.mouse.move(640, 360); await p.mouse.down(); await sleep(600); await p.mouse.up(); await sleep(250);
  const left = await g((G) => G.net.sim.slots[0].n); check('practice: holding fire spends rounds', left < 28 && left > 18, `${left} left`);
  await p.keyboard.press('KeyR'); await sleep(2700); check('practice: reload refills the magazine', (await g((G) => G.net.sim.slots[0].n)) === 30);
  await p.keyboard.press('Digit2'); await sleep(500); await p.mouse.down(); await sleep(80); await p.mouse.up(); await sleep(3400); check('practice: Med Injector heals', (await g((G) => G.net.sim.hp)) >= 84);
  await p.keyboard.press('KeyM'); await sleep(300); await p.keyboard.press('KeyM'); await p.keyboard.press('Escape'); await sleep(400); check('practice: pause menu opens', await p.isVisible('text=Resume')); check('practice: no page errors', !errors.length, errors[0]); await p.close();
};
const match = async () => {
  const { p, errors, foreign, h } = await open('debug&seed=11'), { g, sleep, put, warp, begin, drop } = h;
  await begin(); check('match: 24 seats aboard the skiff', (await g((G) => G.net.alive)) === 24); await drop(62, 8); await sleep(1200);
  const s = await g((G) => ({ m: G.net.sim?.mode, hp: G.net.sim?.hp, x: G.pos.x, z: G.pos.z })); check('match: freefall, glide and landing without damage', s.m === 0 && s.hp === 100, `${s.x?.toFixed(0)}, ${s.z?.toFixed(0)}`);
  check('match: prediction agrees with the server', (await g((G) => G.net.hardSnaps)) === 0, `largest correction ${(await g((G) => G.net.maxCorrection)).toFixed(3)} m`);
  await put({ hp: 1, aegis: 0, reserve: 0, y: 60, grounded: 0, safeFall: 0, sailOk: 0 }); await p.waitForSelector('text=Spectate', { timeout: 15000 }); check('match: elimination shows a result', await p.isVisible('text=of 24')); await p.click('text=Spectate'); await sleep(500); await p.waitForFunction(() => window.__skybreak.net.view !== window.__skybreak.net.id, null, { timeout: 8000 });
  check('match: spectating a living rival', await g((G) => G.net2.has(G.net.view) || G.net.alive > 0)); for (let i = 0; i < 40 && (await g((G) => G.net.phase)) !== 'ended'; i++) { await warp(30); await sleep(150); }
  check('match: ends with at most one left', (await g((G) => G.net.phase)) === 'ended' && (await g((G) => G.net.alive)) <= 1); check('match: no page errors', !errors.length, errors[0]); check('network: nothing requested outside the game folder', !foreign.length, foreign[0]); await p.close();
};
const fallback = async () => { const { p } = await open('nowebgl'); check('no WebGL 2: clear error screen', await p.isVisible('text=WebGL 2 is not available')); await p.close(); };
try { for (const r of await Promise.allSettled([practice(), match(), fallback()])) if (r.status === 'rejected') check('run completed', false, String(r.reason.message).slice(0, 300)); check('sub-path: every asset resolved', !srv.misses.length, srv.misses[0]); } finally { await b.close(); await srv.close(); }
console.log(results.join('\n')); console.log(`${results.length - failed} passed, ${failed} failed`); process.exit(failed ? 1 : 0);
