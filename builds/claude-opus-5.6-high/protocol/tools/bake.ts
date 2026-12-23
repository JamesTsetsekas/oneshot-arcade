/**
 * Offline lightmap + light-probe baker. Path traces sky, sun bounce and every emissive fixture over the
 * same solids the simulation collides with. Direct sun is excluded (runtime shadow map).
 * Usage: npm run bake -- [samples]
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { availableParallelism } from 'node:os';
import { isMainThread, parentPort, Worker, workerData } from 'node:worker_threads';
import { fileURLToPath } from 'node:url';
import { getAnnex, MAT, WORLD } from '../src/map/annex';
import { buildMapMesh, LM_W, texelPoint } from '../src/map/mapmesh';
import { LM_RANGE, MATS, PROBE, SKY, SUN } from '../src/map/materials';
import { CollisionWorld, collisionHash, type Solid } from '../src/sim/collision';

const map = getAnnex();
const phys = new CollisionWorld(map.solids);
const LAMP_GAIN = 3.4, FLOOR = 0.13;

/** Saturated accent strips glow brightly but should tint a room, not flood it. */
const accent = (s: Solid) => { const e = s.emit!, hi = Math.max(...e), lo = Math.min(...e); return lo / hi > 0.35 ? 1 : 0.12; };

function tracer(spp: number) {
  const W = new CollisionWorld(map.solids, true);
  const pass = (s: Solid) => s.mat === MAT.glass;
  const lamps = map.solids.filter((s) => s.emit).map((s) => {
    const a = s.kind === 'cyl' ? Math.PI * 2 * s.hx * s.hy * 2 : 2 * (s.hx * s.hy + s.hy * s.hz + s.hx * s.hz) * 4;
    return { s, area: a, e: s.emit!.map((v) => v * LAMP_GAIN * accent(s)), p: a * accent(s) * (s.emit![0] + s.emit![1] + s.emit![2]) };
  });
  let seed = 1; const rnd = () => { seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  const cdf = new Float32Array(lamps.length);
  const buildCdf = (x: number, y: number, z: number, out: Float32Array) => { let sum = 0; for (let i = 0; i < lamps.length; i++) { const s = lamps[i].s, dx = Math.max(0, Math.abs(s.x - x) - s.hx), dy = Math.max(0, Math.abs(s.y - y) - s.hy), dz = Math.max(0, Math.abs(s.z - z) - s.hz), d2 = dx * dx + dy * dy + dz * dz; sum += d2 > 700 ? 0 : lamps[i].p / (d2 + 0.4); out[i] = sum; } return sum; };
  const sky = (y: number, o: number[], k: number) => { const t = Math.max(0, y), f = Math.pow(1 - t, 3); for (let i = 0; i < 3; i++) o[i] += k * (y < 0 ? SKY.ground[i] : SKY.zenith[i] * (1 - f) + SKY.horizon[i] * f); };
  /** one-sample next-event estimate of lamp irradiance */
  const lampE = (p: number[], n: number[], c: Float32Array, sum: number, o: number[], k: number, u01 = rnd()) => {
    if (sum <= 0) return; const r = u01 * sum; let lo = 0, hi = lamps.length - 1; while (lo < hi) { const m = (lo + hi) >> 1; if (c[m] < r) lo = m + 1; else hi = m; }
    const L = lamps[lo], s = L.s, pdf = (c[lo] - (lo ? c[lo - 1] : 0)) / sum; let q: number[], ln: number[];
    if (s.kind === 'cyl') { const t = rnd() * 6.2832; ln = [Math.cos(t), 0, Math.sin(t)]; q = [s.x + ln[0] * s.hx, s.y + (rnd() * 2 - 1) * s.hy, s.z + ln[2] * s.hx]; } else {
      const ax = s.hy * s.hz, ay = s.hx * s.hz, az = s.hx * s.hy, a = rnd() * (ax + ay + az), sg = rnd() < 0.5 ? -1 : 1, u = rnd() * 2 - 1, v = rnd() * 2 - 1;
      if (a < ax) { ln = [sg, 0, 0]; q = [s.x + sg * s.hx, s.y + u * s.hy, s.z + v * s.hz]; } else if (a < ax + ay) { ln = [0, sg, 0]; q = [s.x + u * s.hx, s.y + sg * s.hy, s.z + v * s.hz]; } else { ln = [0, 0, sg]; q = [s.x + u * s.hx, s.y + v * s.hy, s.z + sg * s.hz]; }
    }
    let dx = q[0] - p[0], dy = q[1] - p[1], dz = q[2] - p[2]; const d2 = dx * dx + dy * dy + dz * dz, d = Math.sqrt(d2); dx /= d; dy /= d; dz /= d;
    const cs = dx * n[0] + dy * n[1] + dz * n[2], cl = -(dx * ln[0] + dy * ln[1] + dz * ln[2]); if (cs <= 0 || cl <= 0) return;
    if (W.blocked(p[0], p[1], p[2], q[0] + ln[0] * 0.012, q[1] + ln[1] * 0.012, q[2] + ln[2] * 0.012, pass)) return;
    const g = Math.min(40, (cs * cl * L.area) / (d2 * pdf)); for (let i = 0; i < 3; i++) o[i] += k * L.e[i] * g;
  };
  const sunE = (p: number[], n: number[], o: number[], k: number) => {
    const c = n[0] * SUN.dir[0] + n[1] * SUN.dir[1] + n[2] * SUN.dir[2]; if (c <= 0) return;
    if (W.raycast(p[0], p[1], p[2], SUN.dir[0], SUN.dir[1], SUN.dir[2], 90, pass)) return;
    for (let i = 0; i < 3; i++) o[i] += k * SUN.color[i] * c;
  };
  const c2 = new Float32Array(lamps.length);
  const cosDir = (n: number[]) => { const u = rnd(), a = rnd() * Math.PI * 2, r = Math.sqrt(u), z = Math.sqrt(1 - u); const sg = n[2] >= 0 ? 1 : -1, q = -1 / (sg + n[2]), b = n[0] * n[1] * q; const x = r * Math.cos(a), y = r * Math.sin(a); return [(1 + sg * n[0] * n[0] * q) * x + b * y + n[0] * z, sg * b * x + (sg + n[1] * n[1] * q) * y + n[1] * z, -sg * n[0] * x - n[1] * y + n[2] * z]; };
  /** radiance along a ray (diffuse, up to `depth` more bounces) added to o */
  const radiance = (p: number[], d: number[], o: number[], thr: number[], depth: number) => {
    for (let b = 0; b <= depth; b++) {
      const h = W.raycast(p[0], p[1], p[2], d[0], d[1], d[2], 120, pass);
      const L = [0, 0, 0];
      if (!h) { sky(d[1], L, 1); for (let i = 0; i < 3; i++) o[i] += thr[i] * L[i]; return; }
      if (h.solid.emit) return; // lamps are sampled explicitly
      const n = [h.nx, h.ny, h.nz], q = [p[0] + d[0] * h.t + n[0] * 0.004, p[1] + d[1] * h.t + n[1] * 0.004, p[2] + d[2] * h.t + n[2] * 0.004];
      const alb = h.solid.surface === 'foliage' ? [0.1, 0.22, 0.05] : MATS[h.solid.mat].albedo.map((v, i) => Math.min(0.85, v * h.solid.tint[i]));
      for (let i = 0; i < 3; i++) thr[i] *= alb[i];
      sunE(q, n, L, 1 / Math.PI); lampE(q, n, c2, buildCdf(q[0], q[1], q[2], c2), L, 1 / Math.PI);
      for (let i = 0; i < 3; i++) o[i] += thr[i] * L[i];
      if (b < depth) { d = cosDir(n); p = q; }
    }
  };
  const irradiance = (p: number[], n: number[], N: number, withSun = false) => {
    seed = (Math.round(p[0] * 971) * 73856093) ^ (Math.round(p[1] * 971) * 19349663) ^ (Math.round(p[2] * 971) * 83492791) ^ Math.round(n[0] * 3 + n[1] * 7 + n[2] * 11);
    const E = [0, 0, 0], sum = buildCdf(p[0], p[1], p[2], cdf);
    for (let i = 0; i < N; i++) { const o = [0, 0, 0]; radiance(p, cosDir(n), o, [1, 1, 1], 2); for (let k = 0; k < 3; k++) E[k] += Math.min(o[k], 6) * Math.PI; for (let l = 0; l < 8; l++) { const a = [0, 0, 0]; lampE(p, n, cdf, sum, a, 0.125, (l + rnd()) / 8); for (let k = 0; k < 3; k++) E[k] += Math.min(a[k], 4); } }
    void withSun; return E.map((v) => v / N + FLOOR);
  };
  return { irradiance, W, spp };
}

if (!isMainThread) {
  const { spp, id, count } = workerData as { spp: number; id: number; count: number };
  const { irradiance } = tracer(spp); const mesh = buildMapMesh(map.solids, phys); const tp = { p: [0, 0, 0], n: [0, 1, 0] };
  const inside = (p: number[]) => phys.inside(p[0], p[1], p[2], (s) => s.mat === MAT.glass || s.surface === 'foliage');
  // interleave rows so workers share the load evenly
  mesh.charts.forEach((c, ci) => {
    if (map.solids[c.solid].emit) return;
    for (let j = 0; j < c.ph; j++) {
      if ((ci * 7 + j) % count !== id) continue;
      const row = new Float32Array(c.pw * 4);
      for (let i = 0; i < c.pw; i++) {
        texelPoint(c, i, j, tp);
        // nudge edge texels inward so corners do not sample from inside the adjoining wall
        const a = c.pw > 2 ? (i === 0 ? 0.25 : i === c.pw - 1 ? -0.25 : 0) * (c.lu / (c.pw - 1)) : 0, b = c.ph > 2 ? (j === 0 ? 0.25 : j === c.ph - 1 ? -0.25 : 0) * (c.lv / (c.ph - 1)) : 0;
        const p = c.kind === 'quad' ? [0, 1, 2].map((k) => tp.p[k] + c.u[k] * a + c.v[k] * b + tp.n[k] * 0.012) : tp.p.map((v, k) => v + tp.n[k] * 0.012);
        if (inside(p)) { row[i * 4 + 3] = 0; continue; }
        const E = irradiance(p, tp.n, spp); row.set(E, i * 4); row[i * 4 + 3] = 1;
      }
      parentPort!.postMessage({ ci, j, row }, [row.buffer]);
    }
  });
  const N6 = [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]];
  for (let k = 0; k < PROBE.nx * PROBE.nz * PROBE.ys.length; k++) {
    if (k % count !== id) continue; const x = WORLD.x0 + ((k % PROBE.nx) + 0.5) * PROBE.step, z = WORLD.z0 + ((Math.floor(k / PROBE.nx) % PROBE.nz) + 0.5) * PROBE.step, y = PROBE.ys[Math.floor(k / (PROBE.nx * PROBE.nz))];
    const ok = !inside([x, y, z]); const v = new Float32Array(19); v[18] = ok ? 1 : 0;
    if (ok) N6.forEach((n, i) => v.set(irradiance([x, y, z], n, Math.max(48, spp)), i * 3));
    parentPort!.postMessage({ probe: k, v });
  }
  parentPort!.postMessage({ done: true });
} else {
  const { default: sharp } = await import('sharp');
  const spp = +(process.argv[2] ?? 48), count = Math.max(1, availableParallelism() - 1), t0 = performance.now();
  const mesh = buildMapMesh(map.solids, phys), H = mesh.lmH;
  console.log('charts', mesh.charts.length, 'tris', mesh.idx.length / 3, 'atlas', LM_W, 'x', H, 'workers', count, 'spp', spp);
  let img = new Float32Array(LM_W * H * 4); const probes = new Float32Array(PROBE.nx * PROBE.nz * PROBE.ys.length * 19);
  await Promise.all(Array.from({ length: count }, (_, id) => new Promise<void>((res, rej) => {
    const w = new Worker(fileURLToPath(import.meta.url), { workerData: { spp, id, count }, execArgv: ['--import', 'tsx'] });
    w.on('error', rej); w.on('message', (m) => { if (m.done) { res(); void w.terminate(); } else if (m.v) probes.set(m.v, m.probe * 19); else { const c = mesh.charts[m.ci]; img.set(m.row, ((c.py + m.j) * LM_W + c.px) * 4); } });
  })));
  // per-chart: fill invalid texels from neighbours, then an edge-preserving blur against Monte Carlo noise
  const get = (c: (typeof mesh.charts)[number], i: number, j: number) => ((c.py + j) * LM_W + c.px + i) * 4;
  for (const c of mesh.charts) {
    if (map.solids[c.solid].emit) continue;
    for (let pass = 0; pass < 24; pass++) {
      let left = 0; const upd: [number, number[]][] = [];
      for (let j = 0; j < c.ph; j++) for (let i = 0; i < c.pw; i++) { const o = get(c, i, j); if (img[o + 3] > 0) continue; left++; const s = [0, 0, 0]; let n = 0; for (let y = -1; y <= 1; y++) for (let x = -1; x <= 1; x++) { const a = i + x, b = j + y; if (a < 0 || b < 0 || a >= c.pw || b >= c.ph) continue; const q = get(c, a, b); if (img[q + 3] > 0) { s[0] += img[q]; s[1] += img[q + 1]; s[2] += img[q + 2]; n++; } } if (n) upd.push([o, s.map((v) => v / n)]); }
      for (const [o, s] of upd) { img[o] = s[0]; img[o + 1] = s[1]; img[o + 2] = s[2]; img[o + 3] = 1; }
      if (!left || !upd.length) break;
    }
  }
  // à-trous filter guided by a pre-blurred copy, so noise does not steer its own edge test
  for (let it = 0; it < 4; it++) {
    const src = img; img = new Float32Array(src); const st = [1, 2, 3, 1][it], tol = [0.5, 0.3, 0.2, 0.16][it];
    for (const c of mesh.charts) {
      if (map.solids[c.solid].emit) continue; const { pw, ph } = c, G = new Float32Array(pw * ph);
      for (let j = 0; j < ph; j++) for (let i = 0; i < pw; i++) { let n = 0, l = 0; for (let y = -1; y <= 1; y++) for (let x = -1; x <= 1; x++) { const a = i + x, b = j + y; if (a < 0 || b < 0 || a >= pw || b >= ph) continue; const q = get(c, a, b), k = (x ? 0.7 : 1) * (y ? 0.7 : 1); l += (src[q] + src[q + 1] + src[q + 2]) * k; n += k; } G[j * pw + i] = l / n; }
      for (let j = 0; j < ph; j++) for (let i = 0; i < pw; i++) {
        const o = get(c, i, j), l0 = G[j * pw + i]; let w = 0; const s = [0, 0, 0];
        for (let y = -2; y <= 2; y++) for (let x = -2; x <= 2; x++) { const a = i + x * st, b = j + y * st; if (a < 0 || b < 0 || a >= pw || b >= ph) continue; const q = get(c, a, b), k = [1, 0.66, 0.25][Math.abs(x)] * [1, 0.66, 0.25][Math.abs(y)] * Math.exp(-(((G[b * pw + a] - l0) / (tol * l0 + 0.02)) ** 2)); w += k; for (let e = 0; e < 3; e++) s[e] += src[q + e] * k; }
        for (let e = 0; e < 3; e++) img[o + e] = s[e] / w;
      }
    }
  }
  const out = Buffer.alloc(LM_W * H * 3); for (let i = 0; i < LM_W * H; i++) for (let k = 0; k < 3; k++) out[i * 3 + k] = Math.round(255 * Math.sqrt(Math.min(1, img[i * 4 + k] / LM_RANGE)));
  // probes: flood valid neighbours, encode like the lightmap
  const np = PROBE.nx * PROBE.nz * PROBE.ys.length;
  for (let pass = 0; pass < 6; pass++) { const src = probes.slice(); for (let k = 0; k < np; k++) { if (src[k * 19 + 18] > 0) continue; const x = k % PROBE.nx, z = Math.floor(k / PROBE.nx) % PROBE.nz, y = Math.floor(k / (PROBE.nx * PROBE.nz)); let n = 0; const s = new Float32Array(18); for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const a = x + dx, b = z + dz; if (a < 0 || b < 0 || a >= PROBE.nx || b >= PROBE.nz) continue; const q = (y * PROBE.nz * PROBE.nx + b * PROBE.nx + a) * 19; if (src[q + 18] > 0) { n++; for (let e = 0; e < 18; e++) s[e] += src[q + e]; } } if (n) { for (let e = 0; e < 18; e++) probes[k * 19 + e] = s[e] / n; probes[k * 19 + 18] = 1; } } }
  const pb = Buffer.alloc(np * 18); for (let k = 0; k < np; k++) for (let e = 0; e < 18; e++) pb[k * 18 + e] = Math.round(255 * Math.sqrt(Math.min(1, probes[k * 19 + e] / LM_RANGE)));
  mkdirSync('public/bake', { recursive: true });
  const info = await sharp(out, { raw: { width: LM_W, height: H, channels: 3 } }).webp({ lossless: true, effort: 4 }).toFile('public/bake/light.webp');
  writeFileSync('public/bake/probes.bin', pb); writeFileSync('public/bake/meta.json', JSON.stringify({ hash: collisionHash(map.solids), w: LM_W, h: H, charts: mesh.charts.length, spp }));
  console.log('baked in', ((performance.now() - t0) / 1000).toFixed(1), 's; lightmap', (info.size / 1e6).toFixed(2), 'MB');
}
