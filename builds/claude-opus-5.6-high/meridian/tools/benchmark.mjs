/**
 * Benchmark route over the production build: six fixed stops, same seed, clock and weather each time.
 * Pass 1 is locked to the display rate and reports frame pacing. Pass 2 removes the limit to show how much room is left.
 * Usage: npm run build && npm run benchmark
 */
import { writeFileSync } from 'node:fs'; import { cpus } from 'node:os'; import { browser, serve } from './server.mjs';
const STOPS = [
  { name: 'Market on foot, noon', foot: true, x: -112, z: -196, yaw: 0, clock: 12, rain: 0 },
  { name: 'South Quay ride, golden hour', x: -60, z: -290, yaw: 1.57, clock: 18.2, rain: 0, route: [[170, -205], [290, -290], [50, -205]] },
  { name: 'Glassline ride, rain at night', x: 50, z: 60, yaw: 0, clock: 22.5, rain: 1, route: [[170, 160], [290, 280], [50, 280]] },
  { name: 'Hill overlook, long view', foot: true, x: -262, z: 212, yaw: 2.4, clock: 9, rain: 0 },
  { name: 'Tier 4 pursuit, dusk', x: 50, z: -76, yaw: 0, clock: 19.6, rain: 0, tier: 4, route: [[50, 160], [170, 42], [170, -205]] },
  { name: 'Tier 4 pursuit, rain at night', x: 170, z: -76, yaw: 0, clock: 23, rain: 1, tier: 4, route: [[170, 160], [50, 42], [50, -205]] },
];
const srv = await serve(5968), out = [];
const pass = async (label, preset, sec, flags, stops) => {
  const b = await browser(flags), p = await b.newPage({ viewport: { width: 1920, height: 1080 } });
  await p.goto(`${srv.url}?debug`); await p.waitForFunction(() => document.body.dataset.state === 'ready', null, { timeout: 60000 });
  await p.evaluate((q) => { const g = __meridian; g.change({ quality: q, dynamicRes: false }); }, preset); await p.getByRole('button', { name: 'New game' }).click(); await p.getByRole('button', { name: 'Start' }).nth(1).click(); await p.waitForTimeout(300); await p.keyboard.press('Space');
  const gpu = await p.evaluate(() => { const g = __meridian; const gl = g.stage.engine._gl, e = gl.getExtension('WEBGL_debug_renderer_info'); g.sim.player.godMode = true; const f = g.frame.bind(g); window.__f = { dt: [], cpu: [] }; g.frame = (dt) => { const t = performance.now(); f(dt); __f.cpu.push(performance.now() - t); __f.dt.push(dt * 1000); }; return e ? gl.getParameter(e.UNMASKED_RENDERER_WEBGL) : '?'; });
  const rows = [];
  for (const s of stops) {
    await p.evaluate((s) => { const g = __meridian, S = g.sim; g.autopilot(null); S.police.reset(); S.clock = s.clock; S.rain = S.rainTarget = S.wet = s.rain; if (S.player.vehicle) S.player.leave(true); S.placePlayer({ x: s.x, z: s.z }, s.yaw); g.view.rig.yaw = s.yaw; g.view.rig.pitch = -0.04; for (let i = 0; i < 4; i++) { S.traffic.fill(); S.peds.fill(); } if (!s.foot) { const v = S.courierBike; v.health = 100; v.stalled = false; const q = S.world.roads.route({ x: s.x, z: s.z }, { x: s.route[0][0], z: s.route[0][1] }).pts[0]; v.teleport(q.x, q.z, s.yaw); S.player.sit(v); g.autopilot(s.route.map(([x, z]) => ({ x, z })), 16); } if (s.tier) S.police.force(s.tier); }, s);
    await p.waitForTimeout(1500);
    const r = await p.evaluate(async (ms) => { __f.dt = []; __f.cpu = []; const g = __meridian; let tri = 0, n = 0; const e = performance.now() + ms; while (performance.now() < e) { await new Promise((k) => setTimeout(k, 250)); tri += g.stats.tris; n++; } const q = (a, f) => { const c = [...a].sort((x, y) => x - y); return c[Math.min(c.length - 1, Math.floor(c.length * f))]; }, d = __f.dt; return { frames: d.length, median: 1000 / q(d, 0.5), low: 1000 / (([...d].sort((x, y) => y - x).slice(0, Math.max(1, Math.ceil(d.length * 0.01))).reduce((x, y) => x + y, 0)) / Math.max(1, Math.ceil(d.length * 0.01))), cpu: q(__f.cpu, 0.5), cpu95: q(__f.cpu, 0.95), sim: g.stats.sim, tris: tri / n / 1e6, cars: g.sim.vehicles.length, people: g.sim.actors.length, units: g.sim.police.units.length }; }, sec * 1000);
    rows.push({ stop: s.name, ...r }); console.log(`${label.padEnd(16)} ${s.name.padEnd(32)} median ${r.median.toFixed(0).padStart(3)} fps  1% low ${r.low.toFixed(0).padStart(3)}  cpu ${r.cpu.toFixed(1)}/${r.cpu95.toFixed(1)} ms  sim ${r.sim.toFixed(1)} ms  ${r.tris.toFixed(2)}M tris  ${r.cars} cars ${r.people} people ${r.units} units`);
  }
  out.push({ label, preset, gpu, rows }); await b.close();
};
await pass('high, locked', 'high', 6, [], STOPS);
const free = ['--disable-gpu-vsync', '--disable-frame-rate-limit']; await pass('high, unlocked', 'high', 3, free, [STOPS[0], STOPS[2], STOPS[3]]); await pass('low, unlocked', 'low', 3, free, [STOPS[0], STOPS[2], STOPS[3]]);
await srv.close(); const f1 = (n) => n.toFixed(1);
writeFileSync(new URL('../docs/BENCHMARK.md', import.meta.url), `# Benchmark route\n\nProduced by \`npm run benchmark\` on ${new Date().toISOString().slice(0, 10)} (UTC). Headless Chrome, 1920x1080, dynamic resolution off.\nCPU: ${cpus()[0].model}. GPU: ${out[0].gpu}.\n\nCPU is time inside the game's own frame callback (simulation, view update, draw submission). GPU time is not measured directly; the unlocked passes show total headroom instead.\n\n${out.map((o) => `## ${o.label[0].toUpperCase()}${o.label.slice(1)}\n\n| Stop | Median fps | 1% low fps | CPU median ms | CPU p95 ms | Simulation ms | Triangles (M) | Cars | People | Police cars |\n|---|---|---|---|---|---|---|---|---|---|\n${o.rows.map((r) => `| ${r.stop} | ${r.median.toFixed(0)} | ${r.low.toFixed(0)} | ${f1(r.cpu)} | ${f1(r.cpu95)} | ${f1(r.sim)} | ${r.tris.toFixed(2)} | ${r.cars} | ${r.people} | ${r.units} |`).join('\n')}\n`).join('\n')}`); process.exit(0);
