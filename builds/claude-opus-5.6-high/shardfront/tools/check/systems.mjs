import { execSync } from 'node:child_process';
import { driver, launch, open, ready, recorder, until } from './lib.mjs';

/** Input at one device pixel ratio: box select, groups, queued and minimap orders, rally, camera jump, a rebound key. */
export async function input(browser, base, out, dpr) {
  const { list, check } = recorder(`input ${dpr * 100}%`);
  const ctx = await browser.newContext({ viewport: { width: Math.round(1920 / dpr), height: Math.round(1080 / dpr) }, deviceScaleFactor: dpr });
  const p = await open(ctx, `${base}?check&sandbox`, 5);
  const d = driver(p);
  await ready(p);
  await until(async () => (await d.hud()).workers >= 6);
  await d.sleep(500);
  const orders = (ids) => p.evaluate((l) => l.map((i) => { const v = window.shardfront.world.views.get(i); return v ? { x: v.x, z: v.z, order: v.order } : null; }), ids);
  const ids = () => p.evaluate(() => [...window.shardfront.input.selection]);
  await p.evaluate(() => { for (const x of [18.5, 21.5]) window.shardfront.send({ t: 'spawn', type: 'gridpylon', owner: 0, x, z: 141.5 }); });
  // A fresh squad on open ground, sent away from the base.
  await p.evaluate(() => { for (let i = 0; i < 8; i++) window.shardfront.send({ t: 'spawn', type: 'bulwark', owner: 0, x: 32 + (i % 4) * 1.8, z: 128 + Math.floor(i / 4) * 1.8 }); });
  await until(async () => (await d.find({ id: 'bulwark' })).length === 8, 4000);
  await d.look(33, 130);
  const squad = await d.find({ id: 'bulwark' });
  await d.box(squad, 10);
  const got = (await d.hud()).sel.filter((s) => s === 'bulwark').length;
  check('box selection takes exactly the boxed squad', got === 8 && (await ids()).length === 8, `${got} of 8`);
  await d.click((await d.find({ id: 'bulwark' }))[3]);
  check('click selects the unit under the pointer', (await ids())[0] === squad[3].id && (await ids()).length === 1);
  await d.box(await d.find({ id: 'bulwark' }), 10);
  await d.key('Control+3');
  await d.click((await d.find({ id: 'corerelay' }))[0]);
  await d.key('3');
  check('control group recalls the squad', (await ids()).length === 8);
  await d.clickAt(38, 126, { button: 'right' });
  await p.keyboard.down('Shift');
  await d.clickAt(38, 133, { button: 'right' });
  await p.keyboard.up('Shift');
  await d.speed(8);
  const mean = async () => { const o = (await orders(await ids())).filter(Boolean); return { x: o.reduce((t, v) => t + v.x, 0) / o.length, z: o.reduce((t, v) => t + v.z, 0) / o.length }; };
  const nearA = await until(async () => { const m = await mean(); return Math.hypot(m.x - 38, m.z - 126) < 3; }, 5000, 40);
  const nearB = await until(async () => { const m = await mean(); return Math.hypot(m.x - 38, m.z - 133) < 2; }, 5000);
  check('Shift-queued waypoints run in order', nearA && nearB);
  await d.map(45, 118, { button: 'right' });
  check('minimap order lands where it was clicked', await until(async () => { const m = await mean(); return Math.hypot(m.x - 45, m.z - 118) < 3; }, 7000), JSON.stringify(await mean()));
  await d.speed(1);
  await d.look(100, 60);
  await d.key('3');
  await d.key('3');
  await d.sleep(500);
  check('double recall jumps the camera to the group', await p.evaluate(() => { const r = window.shardfront.renderer.rig; return Math.hypot(r.x - 45, r.z - 118) < 9; }));
  await d.look(24.5, 135.5);
  await d.click((await d.find({ id: 'corerelay' }))[0]);
  await d.key('r');
  await d.clickAt(33, 141);
  const before = new Set((await d.find({ worker: 1 })).map((v) => v.id));
  await d.key('q');
  await d.speed(16);
  check('rally point sends a new unit where it was set', await until(async () => { const n = (await d.find({ worker: 1 })).find((v) => !before.has(v.id)); return n && Math.hypot(n.wx - 33, n.wz - 141) < 2.5; }, 7000, 50));
  await d.speed(1);
  // Rebind Stop from the settings screen, then use the new key.
  await d.key('F10');
  await p.getByRole('button', { name: 'Settings' }).click();
  await p.getByRole('tab', { name: 'Keys' }).click();
  await p.locator('[data-bind="stop.0"]').click();
  await d.key('n');
  if (dpr === 1.5) await d.shot(`${out}/rebind.jpg`);
  const bound = await p.evaluate(() => window.shardfront.settings.get().bindings.stop[0]);
  await p.evaluate(() => window.shardfront.resume());
  await d.sleep(100);
  await d.key('3');
  await d.map(100, 60, { button: 'right' });
  await d.sleep(400);
  const moving = (await orders(await ids())).filter((o) => o?.order).length;
  await d.key('n');
  const stopped = await until(async () => (await orders(await ids())).every((o) => !o?.order), 2000);
  check('a rebound key works in the match', bound === 'KeyN' && moving === 8 && stopped, `${bound}, ${moving} moving, then stopped ${stopped}`);
  check('interface fits the window', await p.evaluate(() => [...document.querySelectorAll('#ui .panel')].every((e) => { const b = e.getBoundingClientRect(); return b.left >= -1 && b.top >= -1 && b.right <= innerWidth + 1 && b.bottom <= innerHeight + 1; })));
  if (dpr === 1.5) await d.shot(`${out}/scale-150.jpg`);
  check('no console errors', p.errors.length === 0, p.errors.slice(0, 3).join(' | '));
  await ctx.close();
  return list;
}

export async function recovery(browser, base, out) {
  const { list, check } = recorder('recovery');
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 720 } });
  // Unsupported device
  const q = await open(ctx, `${base}?nogl`);
  await until(() => q.evaluate(() => /WebGL 2/.test(document.body.innerText)), 5000);
  check('missing WebGL 2 shows an explanation', await q.evaluate(() => /hardware acceleration/.test(document.body.innerText)));
  await q.screenshot({ path: `${out}/unsupported.jpg` });
  await q.close();
  // Context loss in the middle of a match
  const p = await open(ctx, `${base}?check`, 7);
  const d = driver(p);
  await ready(p);
  await p.evaluate(() => window.shardfront.startSkirmish({ faction: 'chorus', foe: 'helix', difficulty: 'normal', seed: 8 }));
  await until(async () => (await d.hud()).tick > 40);
  await p.evaluate(() => { window.__lose = document.getElementById('view').getContext('webgl2').getExtension('WEBGL_lose_context'); window.__lose.loseContext(); });
  check('context loss pauses and explains', await until(async () => (await d.ui()).gpu === 'lost' && p.evaluate(() => /Graphics connection lost/.test(document.body.innerText)), 3000));
  await d.shot(`${out}/context-lost.jpg`);
  const at = (await d.hud()).tick;
  await d.sleep(400);
  check('the match does not advance while graphics are gone', (await d.hud()).tick - at <= 1);
  await p.evaluate(() => window.__lose.restoreContext());
  check('graphics return with the match paused', await until(async () => { const u = await d.ui(); return u.gpu === 'ok' && u.pause === 'menu'; }, 6000));
  await p.getByRole('button', { name: /Resume|Continue|Return to (match|battle)/ }).first().click();
  check('the match continues', await until(async () => (await d.hud()).tick > at + 20, 5000));
  await d.sleep(500);
  const lit = await p.evaluate(() => new Promise((ok) => requestAnimationFrame(() => { const c = document.createElement('canvas'); c.width = 64; c.height = 36; const g = c.getContext('2d'); const f = window.shardfront.renderer; f.render(performance.now() / 1000, 0.016, window.shardfront.input.overlay); g.drawImage(document.getElementById('view'), 0, 0, 64, 36); const a = g.getImageData(0, 0, 64, 36).data; let n = 0; for (let i = 0; i < a.length; i += 4) if (a[i] + a[i + 1] + a[i + 2] > 60) n++; ok(n); })));
  check('the restored scene is really drawn', lit > 300, `${lit} of 2304 sampled pixels lit`);
  await d.shot(`${out}/context-restored.jpg`);
  // Hidden tab
  await p.evaluate(() => { Object.defineProperty(document, 'hidden', { value: true, configurable: true }); document.dispatchEvent(new Event('visibilitychange')); });
  await d.sleep(150);
  const h = (await d.hud()).tick;
  await d.sleep(400);
  check('hiding the tab pauses the match', (await d.ui()).pause === 'hidden' && (await d.hud()).tick - h <= 1);
  await p.evaluate(() => { delete document.hidden; document.dispatchEvent(new Event('visibilitychange')); });
  p.on('dialog', (x) => void x.accept());
  // Damaged saved data
  await p.evaluate(() => new Promise((ok, no) => { const r = indexedDB.open('shardfront'); r.onerror = no; r.onsuccess = () => { const t = r.result.transaction('kv', 'readwrite'); t.objectStore('kv').put(42, 'settings'); t.oncomplete = () => { r.result.close(); ok(); }; }; }));
  await p.reload();
  await ready(p);
  check('damaged settings fall back with a notice', /could not be fully read/.test((await d.ui()).notice), (await d.ui()).notice);
  const errors = p.errors.filter((e) => !/CONTEXT_LOST|context lost|Context Lost|Context Restored/i.test(e));
  check('no unexpected console errors', errors.length === 0, errors.slice(0, 3).join(' | '));
  await ctx.close();
  return list;
}

/** Waits for other programs to leave the GPU alone. macOS only; elsewhere the state is unknown. */
async function idleGpu(ms = 60000) {
  if (process.platform !== 'darwin') return 'unknown';
  const end = Date.now() + ms;
  for (let quiet = 0; Date.now() < end;) {
    const m = /"Device Utilization %"=(\d+)/.exec(execSync('ioreg -r -d 1 -c IOAccelerator').toString());
    if (!m) return 'unknown';
    quiet = Number(m[1]) <= 12 ? quiet + 1 : 0;
    if (quiet >= 5) return 'idle';
    await new Promise((r) => setTimeout(r, 800));
  }
  return 'busy';
}

/** 220 units, 1080p, Medium: rendered frame intervals over a fight. Run with nothing else on the GPU. */
export async function bench(_, base, out) {
  const { list, check } = recorder('benchmark');
  const rows = [];
  for (const [units, preset, secs] of [[220, 'medium', 14], [220, 'high', 6], [220, 'low', 6], [400, 'medium', 8]]) {
    const gpuBefore = await idleGpu();
    const browser = await launch();
    const ctx = await browser.newContext({ viewport: { width: 1920, height: 1080 } });
    const p = await open(ctx, `${base}?check&bench=${units}`, 5);
    await ready(p);
    await p.evaluate((v) => window.shardfront.changeSettings({ preset: v }), preset);
    await until(() => p.evaluate(() => window.shardfront.world.tick > 60), 8000);
    const r = await p.evaluate((ms) => new Promise((ok) => {
      const g = window.shardfront;
      const dt = [];
      let calls = 0;
      let tris = 0;
      let step = 0;
      let fewest = 999;
      let last = performance.now();
      const end = last + ms;
      const f = (t) => {
        dt.push(t - last);
        last = t;
        const s = g.renderer.stats;
        calls = Math.max(calls, s.calls);
        tris = Math.max(tris, s.tris);
        step = Math.max(step, g.world.stepMs);
        let n = 0;
        for (const v of g.world.views.values()) if (v.def?.kind === 'unit') n++;
        fewest = Math.min(fewest, n);
        if (t < end) requestAnimationFrame(f);
        else { dt.shift(); dt.sort((a, b) => a - b); const q = (k) => dt[Math.min(dt.length - 1, Math.floor(dt.length * k))]; ok({ frames: dt.length, median: 1000 / q(0.5), low: 1000 / q(0.99), worst: dt[dt.length - 1], calls, tris, step, left: fewest, main: s.ms }); }
      };
      requestAnimationFrame(f);
    }), secs * 1000);
    rows.push({ units, preset, gpuBefore, ...r });
    if (preset === 'medium') await p.screenshot({ path: `${out}/bench-${units}.jpg` });
    if (units === 220 && preset === 'medium') {
      const gpu = await p.evaluate(() => { const gl = document.createElement('canvas').getContext('webgl2'); const e = gl.getExtension('WEBGL_debug_renderer_info'); return e ? gl.getParameter(e.UNMASKED_RENDERER_WEBGL) : 'unknown'; });
      check('220 units, 1080p Medium: median 60 FPS', r.median >= 59, `${r.median.toFixed(1)} FPS on ${gpu} (headless Chrome, 60 Hz cap)`);
      check('220 units, 1080p Medium: 1% low at least 50 FPS', r.low >= 50, `${r.low.toFixed(1)} FPS, worst frame ${r.worst.toFixed(1)} ms, ${r.left} units left at the end`);
    }
    check(`${units} units, ${preset}: draw calls within budget`, r.calls <= 400, `peak ${r.calls} calls, ${(r.tris / 1e6).toFixed(2)}M triangles, median ${r.median.toFixed(1)} FPS, 1% low ${r.low.toFixed(1)}, GPU before: ${gpuBefore}`);
    await browser.close();
  }
  list.rows = rows;
  return list;
}
