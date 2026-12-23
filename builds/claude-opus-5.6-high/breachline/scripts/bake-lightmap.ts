/**
 * Offline global illumination for K-17. Traces the collision world with sky, sun bounce and interior lamps, and writes
 * public/bake/{lightmap.webp, probes.bin, bake.json}. Direct sun is excluded: the renderer adds it with real-time shadows.
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { availableParallelism } from 'node:os';
import { isMainThread, parentPort, Worker, workerData } from 'node:worker_threads';
import sharp from 'sharp';
import { lamps, prims } from '../src/shared/content/map';
import { newHit, World } from '../src/shared/sim/world';
import { ALBEDO, LIGHTMAP_RANGE, PROBE, PROBE_RANGE, skyRadiance, SUN, SUN_DIR } from '../src/client/render/lighting';
import { buildFaces, layoutHash, LM } from '../src/client/render/worldmesh';

const world = new World(prims), { faces, used } = buildFaces(prims), LAMP = 4.6;
const byPrim = new Map<number, number>(); faces.forEach((f, i) => byPrim.set(f.prim * 8 + f.side, i));
const hit = newHit(), sh = newHit(), sky: [number, number, number] = [0, 0, 0];
let prev: Float32Array | null = null;
const N = LM.w * LM.h;

function lampLight(x: number, y: number, z: number, nx: number, ny: number, nz: number, out: Float64Array) {
  for (const l of lamps) {
    let dx = l.x - x, dy = l.y - y, dz = l.z - z; const d2 = dx * dx + dy * dy + dz * dz; if (d2 > 260) continue; const d = Math.sqrt(d2); dx /= d; dy /= d; dz /= d;
    const c = nx * dx + ny * dy + nz * dz; if (c <= 0 || dy < 0.02) continue; const k = (l.i * LAMP * c * Math.min(1, dy * 1.6 + 0.15)) / (d2 + 0.6); if (k < 0.002) continue;
    if (world.raycast(x, y, z, dx, dy, dz, d - 0.05, sh)) continue; out[0]! += k * l.r; out[1]! += k * l.g; out[2]! += k * l.b;
  }
}
const tmp = new Float64Array(3);
function radianceAt(x: number, y: number, z: number, dx: number, dy: number, dz: number, out: Float64Array) {
  if (!world.raycast(x, y, z, dx, dy, dz, 140, hit)) { skyRadiance(dx, dy, dz, sky); out[0]! += sky[0]; out[1]! += sky[1]; out[2]! += sky[2]; return; }
  const p = prims[hit.prim]!; const { t, nx, ny, nz, prim } = hit, hx = x + dx * t + nx * 0.02, hy = y + dy * t + ny * 0.02, hz = z + dz * t + nz * 0.02;
  if (p.mat === 'glass') { radianceAt(x + dx * (hit.exit + 0.01), y + dy * (hit.exit + 0.01), z + dz * (hit.exit + 0.01), dx, dy, dz, out); return; }
  const a = ALBEDO[p.mat] ?? [0.3, 0.3, 0.3]; tmp[0] = tmp[1] = tmp[2] = 0; const c = nx * SUN_DIR[0] + ny * SUN_DIR[1] + nz * SUN_DIR[2];
  if (c > 0 && !world.raycast(hx, hy, hz, SUN_DIR[0], SUN_DIR[1], SUN_DIR[2], 140, sh)) { tmp[0] = SUN[0] * c; tmp[1] = SUN[1] * c; tmp[2] = SUN[2] * c; }
  const cs = Math.cos(p.yaw), sn = Math.sin(p.yaw), lx = nx * cs - nz * sn, lz = nx * sn + nz * cs, side = ny > 0.5 ? 2 : ny < -0.5 ? 3 : Math.abs(lx) > Math.abs(lz) ? (lx > 0 ? 0 : 1) : lz > 0 ? 4 : 5, fi = byPrim.get(prim * 8 + side);
  if (prev && fi !== undefined) { const f = faces[fi]!, rx = hx - f.o[0], ry = hy - f.o[1], rz = hz - f.o[2], u = (rx * f.du[0] + ry * f.du[1] + rz * f.du[2]) / (f.lu * f.lu), v = (rx * f.dv[0] + ry * f.dv[1] + rz * f.dv[2]) / (f.lv * f.lv), i = ((f.y + Math.max(0, Math.min(f.h - 1, Math.round(v * (f.h - 1))))) * LM.w + f.x + Math.max(0, Math.min(f.w - 1, Math.round(u * (f.w - 1))))) * 3; if (prev[i]! >= 0) for (let k = 0; k < 3; k++) tmp[k]! += prev[i + k]!; }
  else { lampLight(hx, hy, hz, nx, ny, nz, tmp); if (prev) for (let k = 0; k < 3; k++) tmp[k]! += 0.12; }
  for (let k = 0; k < 3; k++) out[k]! += tmp[k]! * a[k]!;
}
/** Cosine-weighted gather with a per-point rotation of a fixed low-discrepancy set. */
function gather(x: number, y: number, z: number, nx: number, ny: number, nz: number, rays: number, seed: number, out: Float64Array) {
  const s = Math.abs(ny) > 0.9 ? 1 : 0, tx = s ? 1 : nz, tz = s ? 0 : -nx, tl = Math.hypot(tx, tz) || 1, ax = tx / tl, az = tz / tl, bx = ny * az, by = nz * ax - nx * az, bz = -ny * ax; const o1 = (seed * 0.754877) % 1, o2 = (seed * 0.56984) % 1; out[0] = out[1] = out[2] = 0;
  for (let i = 0; i < rays; i++) { const u = ((i + 0.5) / rays + o1) % 1, v = (i * 0.6180339887 + o2) % 1, r = Math.sqrt(u), p = v * 6.283185, c = Math.sqrt(1 - u), px = Math.cos(p) * r, py = Math.sin(p) * r; radianceAt(x, y, z, ax * px + bx * py + nx * c, by * py + ny * c, az * px + bz * py + nz * c, out); }
  for (let k = 0; k < 3; k++) out[k]! /= rays;
}
function insideSolid(x: number, y: number, z: number) { for (const p of prims) { if (p.k === 'cyl' || !p.shot || p.pane >= 0 || y <= p.y0 || y >= p.y1) continue; const dx = x - p.x, dz = z - p.z, c = Math.cos(p.yaw), s = Math.sin(p.yaw), lx = dx * c - dz * s, lz = dx * s + dz * c; if (Math.abs(lx) < p.hx && Math.abs(lz) < p.hz && (p.k === 'box' || y < p.lo + (p.y1 - p.lo) * ((lz + p.hz) / (2 * p.hz)))) return true; } return false; }

interface Job { kind: 'faces' | 'probes'; ids: number[]; rays: number; shared: SharedArrayBuffer | null; out: SharedArrayBuffer }
function runJob(j: Job) {
  const o = new Float32Array(j.out), acc = new Float64Array(3); prev = j.shared ? new Float32Array(j.shared) : null;
  if (j.kind === 'faces') for (const id of j.ids) {
    const f = faces[id]!, eu = Math.min(0.45, 0.05 / f.lu), ev = Math.min(0.45, 0.05 / f.lv);
    for (let b = 0; b < f.h; b++) for (let a = 0; a < f.w; a++) {
      const u = Math.min(1 - eu, Math.max(eu, a / (f.w - 1))), v = Math.min(1 - ev, Math.max(ev, b / (f.h - 1))), i = ((f.y + b) * LM.w + f.x + a) * 3, x = f.o[0] + f.du[0] * u + f.dv[0] * v + f.n[0] * 0.025, y = f.o[1] + f.du[1] * u + f.dv[1] * v + f.n[1] * 0.025, z = f.o[2] + f.du[2] * u + f.dv[2] * v + f.n[2] * 0.025;
      if (insideSolid(x, y, z)) { o[i] = -1; continue; } gather(x, y, z, f.n[0], f.n[1], f.n[2], j.rays, i / 3, acc); lampLight(x, y, z, f.n[0], f.n[1], f.n[2], acc); for (let k = 0; k < 3; k++) o[i + k] = acc[k]!;
    }
  } else for (const id of j.ids) {
    const l = Math.floor(id / (PROBE.nx * PROBE.nz)), r = id % (PROBE.nx * PROBE.nz), x = PROBE.x0 + (r % PROBE.nx) * PROBE.dx, z = PROBE.z0 + Math.floor(r / PROBE.nx) * PROBE.dx, y = PROBE.levels[l]!; if (insideSolid(x, y, z)) { o[id * 18] = -1; continue; }
    [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]].forEach(([a, b, c], d) => { gather(x, y, z, a!, b!, c!, j.rays, id * 6 + d, acc); lampLight(x, y, z, a!, b!, c!, acc); for (let k = 0; k < 3; k++) o[id * 18 + d * 3 + k] = acc[k]!; });
  }
}
if (!isMainThread) { runJob(workerData as Job); parentPort!.postMessage(1); } else {
  const threads = Math.max(1, availableParallelism() - 2), sab = (n: number) => new SharedArrayBuffer(n * 4);
  const pass = (kind: Job['kind'], count: number, rays: number, shared: SharedArrayBuffer | null, out: SharedArrayBuffer, weight: (i: number) => number) => {
    const bins = Array.from({ length: threads }, () => ({ w: 0, ids: [] as number[] })); for (const i of Array.from({ length: count }, (_, k) => k).sort((a, b) => weight(b) - weight(a))) { const b = bins.reduce((m, q) => (q.w < m.w ? q : m)); b.ids.push(i); b.w += weight(i); }
    return Promise.all(bins.map((b) => new Promise<void>((ok, no) => { const w = new Worker(new URL(import.meta.url), { workerData: { kind, ids: b.ids, rays, shared, out } satisfies Job, execArgv: ['--import', 'tsx'] }); w.once('message', () => ok()); w.once('error', no); })));
  };
  /** Fill buried texels from valid neighbours, then a light edge-aware blur, per face. */
  const clean = (b: Float32Array, blur: boolean) => { for (const f of faces) {
    const at = (x: number, y: number) => ((f.y + y) * LM.w + f.x + x) * 3;
    for (let it = 0; it < 24; it++) { let miss = 0; const set: [number, number, number, number][] = []; for (let y = 0; y < f.h; y++) for (let x = 0; x < f.w; x++) { const i = at(x, y); if (b[i]! >= 0) continue; miss++; let n = 0, r = 0, g = 0, l = 0; for (const [q, w] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const) { const X = x + q, Y = y + w; if (X < 0 || Y < 0 || X >= f.w || Y >= f.h) continue; const j = at(X, Y); if (b[j]! < 0) continue; n++; r += b[j]!; g += b[j + 1]!; l += b[j + 2]!; } if (n) set.push([i, r / n, g / n, l / n]); } for (const [i, r, g, l] of set) { b[i] = r; b[i + 1] = g; b[i + 2] = l; } if (!miss || !set.length) break; }
    for (let y = 0; y < f.h; y++) for (let x = 0; x < f.w; x++) { const i = at(x, y); if (b[i]! < 0) b[i] = b[i + 1] = b[i + 2] = 0.05; }
    if (blur) for (let it = 0; it < 2; it++) { const c = new Float32Array(f.w * f.h * 3); for (let y = 0; y < f.h; y++) for (let x = 0; x < f.w; x++) { const i = at(x, y), L = b[i]! + b[i + 1]! + b[i + 2]! + 0.05; let w = 0, r = 0, g = 0, l = 0; for (let q = -1; q <= 1; q++) for (let p = -1; p <= 1; p++) { const X = x + p, Y = y + q; if (X < 0 || Y < 0 || X >= f.w || Y >= f.h) continue; const j = at(X, Y), d = Math.abs(b[j]! + b[j + 1]! + b[j + 2]! - L + 0.05) / L, k = (p && q ? 0.5 : 1) * Math.exp(-d * 5); w += k; r += b[j]! * k; g += b[j + 1]! * k; l += b[j + 2]! * k; } const o = (y * f.w + x) * 3; c[o] = r / w; c[o + 1] = g / w; c[o + 2] = l / w; } for (let y = 0; y < f.h; y++) for (let x = 0; x < f.w; x++) { const i = at(x, y), o = (y * f.w + x) * 3; b[i] = c[o]!; b[i + 1] = c[o + 1]!; b[i + 2] = c[o + 2]!; } }
  } };
  console.log(`${faces.length} faces, atlas rows used ${used}/${LM.h}, ${threads} threads`); if (used > LM.h) throw new Error('lightmap overflow');
  const t0 = Date.now(), quality = Number(process.argv[2] ?? 1), a = sab(N * 3), b = sab(N * 3), wf = (i: number) => faces[i]!.w * faces[i]!.h;
  await pass('faces', faces.length, Math.round(24 * quality), null, a, wf); clean(new Float32Array(a), true); console.log('bounce 1', Date.now() - t0);
  await pass('faces', faces.length, Math.round(72 * quality), a, b, wf); clean(new Float32Array(b), true); console.log('final', Date.now() - t0);
  const enc = (v: number, r: number) => Math.round(255 * Math.pow(Math.min(1, Math.max(0, v / r)), 1 / 2.2)), L = new Float32Array(b), img = Buffer.alloc(N * 3); for (let i = 0; i < N * 3; i++) img[i] = enc(L[i]!, LIGHTMAP_RANGE);
  mkdirSync('public/bake', { recursive: true }); await sharp(img, { raw: { width: LM.w, height: LM.h, channels: 3 } }).webp({ quality: 94, smartSubsample: true, effort: 5 }).toFile('public/bake/lightmap.webp');
  const layer = PROBE.nx * PROBE.nz, np = layer * PROBE.levels.length, ps = sab(np * 18); await pass('probes', np, Math.round(40 * quality), b, ps, () => 1); const pr = new Float32Array(ps);
  for (let it = 0; it < 12; it++) { const set: [number, Float32Array][] = []; for (let i = 0; i < np; i++) { if (pr[i * 18]! >= 0) continue; const l = Math.floor(i / layer), r = i % layer, x = r % PROBE.nx, z = Math.floor(r / PROBE.nx), s = new Float32Array(18); let n = 0; for (const [q, w] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const) { const X = x + q, Z = z + w; if (X < 0 || Z < 0 || X >= PROBE.nx || Z >= PROBE.nz) continue; const j = (l * layer + Z * PROBE.nx + X) * 18; if (pr[j]! < 0) continue; n++; for (let k = 0; k < 18; k++) s[k]! += pr[j + k]!; } if (n) set.push([i, s.map((v) => v / n)]); } for (const [i, s] of set) pr.set(s, i * 18); if (!set.length) break; }
  writeFileSync('public/bake/probes.bin', Uint8Array.from(pr, (v) => enc(v, PROBE_RANGE))); writeFileSync('public/bake/bake.json', JSON.stringify({ layout: layoutHash(faces), quality })); console.log('done', Date.now() - t0, 'ms');
}
