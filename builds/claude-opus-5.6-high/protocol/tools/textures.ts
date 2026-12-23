/** Generates every tiling surface texture from code (no third-party imagery). Output: public/tex/{albedo,normal}.webp vertical strips. */
import { mkdirSync } from 'node:fs';
import sharp from 'sharp';
import { MATS, TEX_LAYERS, TEX_SIZE as N } from '../src/map/materials';

const hash = (x: number, y: number, s: number) => { let h = Math.imul(x, 374761393) ^ Math.imul(y, 668265263) ^ Math.imul(s, 1274126177); h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
const sm = (t: number) => t * t * (3 - 2 * t);
/** tileable value noise with integer period p over [0,1) */
function vn(u: number, v: number, p: number, s: number) {
  const x = u * p, y = v * p, xi = Math.floor(x), yi = Math.floor(y), fx = sm(x - xi), fy = sm(y - yi);
  const w = (a: number) => ((a % p) + p) % p;
  const a = hash(w(xi), w(yi), s), b = hash(w(xi + 1), w(yi), s), c = hash(w(xi), w(yi + 1), s), d = hash(w(xi + 1), w(yi + 1), s);
  return a + (b - a) * fx + (c - a) * fy + (a - b - c + d) * fx * fy;
}
const fbm = (u: number, v: number, p: number, o: number, s: number) => { let a = 0.5, r = 0, t = 0; for (let i = 0; i < o; i++) { r += a * vn(u, v, p << i, s + i); t += a; a *= 0.5; } return r / t; };
/** worley distance to nearest feature point */
function wor(u: number, v: number, p: number, s: number) { const x = u * p, y = v * p, xi = Math.floor(x), yi = Math.floor(y); let d = 9; for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) { const cx = ((xi + i) % p + p) % p, cy = ((yi + j) % p + p) % p; const dx = xi + i + hash(cx, cy, s) - x, dy = yi + j + hash(cx, cy, s + 9) - y; d = Math.min(d, dx * dx + dy * dy); } return Math.sqrt(d); }
const st = (a: number, b: number, x: number) => sm(Math.min(1, Math.max(0, (x - a) / (b - a))));
const edge = (u: number, n: number) => { const f = (u * n) % 1; return Math.min(f, 1 - f) / n; }; // distance to grid line in tile units

type Px = { h: number; c: number; r: number; tint?: [number, number, number] };
/** each returns height (texture units), albedo multiplier, roughness */
const F: ((u: number, v: number, m: number) => Px)[] = [
  (u, v, m) => { // formed concrete: board joints, tie holes, pores, streaks
    const j = Math.min(edge(u, 2), edge(v, 2)) * m, joint = 1 - st(0.004, 0.012, j);
    const n = fbm(u, v, 4, 6, 1), fine = fbm(u, v, 64, 3, 7), pore = st(0.16, 0.05, wor(u, v, 34, 3)) * st(0.55, 0.7, vn(u, v, 12, 5));
    const hu = Math.abs(((u * 4) % 1) - 0.5) < 0.5 ? ((u * 4 + 0.5) % 1) - 0.5 : 0, hv = ((v * 4 + 0.5) % 1) - 0.5; void hu; void hv;
    const tx = ((u * 2) % 1) - 0.5, tz = ((v * 2) % 1); const hole = Math.min(...[-0.28, 0.28].flatMap((a) => [0.2, 0.8].map((b) => Math.hypot(tx - a, tz - b)))) * (m / 2); const tie = 1 - st(0.016, 0.022, hole);
    const cell = hash(Math.floor(u * 2), Math.floor(v * 2), 77), streak = vn(u, 0.3, 48, 11) * vn(u, v, 6, 12);
    return { h: -joint * 0.012 - pore * 0.005 - tie * 0.02 + fine * 0.0016 + n * 0.003, c: (0.86 + n * 0.22 + (cell - 0.5) * 0.09 + (fine - 0.5) * 0.12) * (1 - joint * 0.42) * (1 - pore * 0.25) * (1 - tie * 0.5) * (1 - streak * 0.14), r: 0.92 - n * 0.12 };
  },
  (u, v, m) => { // polished aggregate floor with saw-cut joints
    const j = Math.min(edge(u, 2), edge(v, 2)) * m, joint = 1 - st(0.003, 0.008, j);
    const ag = wor(u, v, 70, 21), ag2 = wor(u, v, 38, 22), n = fbm(u, v, 5, 5, 23), sp = hash(Math.floor(u * 70), Math.floor(v * 70), 5);
    const scuff = st(0.62, 0.78, fbm(u, v, 9, 4, 26));
    return { h: -joint * 0.008 + n * 0.0006, c: (0.86 + n * 0.2 + st(0.34, 0.2, ag) * (sp - 0.45) * 0.34 + st(0.3, 0.16, ag2) * 0.08) * (1 - joint * 0.55) * (1 - scuff * 0.1), r: 0.34 + n * 0.16 + joint * 0.5 + scuff * 0.24 };
  },
  (u, v, m) => { // acoustic panel: vertical slats
    const f = (u * 16) % 1, slat = st(0.08, 0.2, f) * st(0.92, 0.8, f), seam = 1 - st(0.004, 0.01, edge(v, 1) * m), n = fbm(u, v, 40, 3, 31);
    return { h: slat * 0.02 - seam * 0.02 + n * 0.001, c: (0.42 + slat * 0.72) * (0.86 + n * 0.28) * (1 - seam * 0.6), r: 0.74 + n * 0.2 };
  },
  (u, v) => { // corrugated container with scuffs and rust pinpoints
    const f = (u * 10) % 1, prof = st(0.1, 0.24, f) * st(0.76, 0.62, f), n = fbm(u, v, 6, 6, 41), scr = st(0.72, 0.8, fbm(u, v * 0.99 + 0.003, 14, 4, 43)), dirt = st(0.42, 0.8, fbm(u, v, 5, 5, 44));
    return { h: prof * 0.05 + n * 0.001, c: (0.84 + prof * 0.14) * (0.88 + n * 0.22) * (1 - dirt * 0.2) + scr * 0.14, r: 0.46 + n * 0.22 + scr * 0.12 };
  },
  (u, v, m) => { // brushed plate with rivets
    const j = Math.min(edge(u, 2), edge(v, 1)) * m, joint = 1 - st(0.004, 0.01, j), br = vn(u, v * 1, 4, 51) * 0.3 + hash(3, Math.floor(v * N), 52) * 0.35 + vn(u, v, 128, 53) * 0.25;
    const rx = ((u * 2) % 1), rv = ((v * 8) % 1) - 0.5, d = Math.hypot(Math.min(rx, 1 - rx) * (m / 2) - 0.05, rv * (m / 8)), riv = 1 - st(0.009, 0.014, d);
    return { h: -joint * 0.01 + riv * 0.008 + br * 0.0004, c: (0.82 + br * 0.26) * (1 - joint * 0.5) * (1 + riv * 0.1), r: 0.28 + br * 0.26 + joint * 0.4 };
  },
  (u, v) => { // asphalt
    const a = wor(u, v, 90, 61), b = wor(u, v, 60, 62), n = fbm(u, v, 4, 5, 63), t = hash(Math.floor(u * 90), Math.floor(v * 90), 64), crack = st(0.018, 0.004, Math.abs(fbm(u, v, 5, 5, 66) - 0.5)) * st(0.5, 0.65, vn(u, v, 3, 67));
    return { h: (1 - a) * 0.006 + (1 - b) * 0.003 - crack * 0.01, c: (0.72 + n * 0.42 + (t - 0.5) * 0.42 * st(0.45, 0.2, a)) * (1 - crack * 0.5), r: 0.9 - st(0.6, 0.75, n) * 0.25 };
  },
  (u, v, m) => { // composite service panel: orange with diagonal ticks = penetrable
    const j = Math.min(edge(u, 1), edge(v, 1)) * m, joint = 1 - st(0.006, 0.014, j), frame = 1 - st(0.05, 0.056, j), dg = ((u + v) * 6) % 1, tick = st(0.0, 0.02, dg - 0.42) * (1 - st(0.56, 0.58, dg)) * (v < 0.14 || v > 0.86 ? 1 : 0) * (1 - frame), n = fbm(u, v, 8, 5, 71), hx = wor(u, v, 24, 72);
    return { h: -joint * 0.012 + frame * 0.004 + hx * 0.001, c: (0.86 + n * 0.24) * (1 - joint * 0.6) * (1 - tick * 0.78) * (frame ? 0.8 : 1), r: 0.52 + n * 0.2, tint: tick > 0.5 ? [0.6, 0.8, 1.5] : [1, 1, 1] };
  },
  (u, v, m) => { // rubber tile, raised studs
    const j = Math.min(edge(u, 4), edge(v, 4)) * m, joint = 1 - st(0.003, 0.007, j), sx = ((u * 32) % 1) - 0.5, sy = ((v * 32) % 1) - 0.5, stud = 1 - st(0.24, 0.32, Math.hypot(sx, sy)), n = fbm(u, v, 6, 5, 81), cell = hash(Math.floor(u * 4), Math.floor(v * 4), 82);
    return { h: stud * 0.005 - joint * 0.008, c: (0.82 + n * 0.2 + stud * 0.12 + (cell - 0.5) * 0.12) * (1 - joint * 0.5), r: 0.6 + n * 0.2 - stud * 0.12 };
  },
  (u, v, m) => { // polymer transit crate: ribs, corner frame, label field
    const j = Math.min(edge(u, 1), edge(v, 1)) * m, frame = 1 - st(0.075, 0.085, j), rib = st(0.1, 0.2, (v * 6) % 1) * st(0.9, 0.8, (v * 6) % 1) * (1 - frame), n = fbm(u, v, 7, 5, 91), scr = st(0.7, 0.78, fbm(u, v, 18, 4, 93)), lab = u > 0.2 && u < 0.46 && v > 0.56 && v < 0.76 ? 1 : 0, bar = lab && v < 0.66 && hash(Math.floor(u * 90), 1, 94) > 0.5 ? 1 : 0;
    return { h: frame * 0.02 + rib * 0.009 * (1 - lab) + n * 0.001, c: (0.8 + n * 0.22 + frame * 0.1 + rib * 0.08 + scr * 0.12) * (lab ? 1.5 : 1) * (bar ? 0.3 : 1), r: 0.62 + n * 0.2 };
  },
  (u, v, m) => { // ceramic lab tile
    const j = Math.min(edge(u, 4), edge(v, 4)) * m, joint = 1 - st(0.003, 0.006, j), n = fbm(u, v, 5, 4, 101), cell = hash(Math.floor(u * 4), Math.floor(v * 4), 102);
    return { h: -joint * 0.006 + st(0, 0.02, j) * 0.002, c: (0.94 + (cell - 0.5) * 0.08 + n * 0.06) * (1 - joint * 0.42), r: 0.16 + n * 0.12 + joint * 0.6 };
  },
  (u, v) => { const n = fbm(u, v, 10, 6, 111), w = wor(u, v, 36, 112); return { h: n * 0.02 + (1 - w) * 0.012, c: 0.5 + n * 0.8 + (0.5 - w) * 0.3, r: 1 }; },
  () => ({ h: 0, c: 1, r: 0.5 }),
  (u, v) => { const n = fbm(u, v, 6, 6, 121), o = vn(u, v, 110, 122), scr = st(0.74, 0.8, fbm(u, v, 16, 4, 123)); return { h: o * 0.0007 + n * 0.0006, c: 0.93 + n * 0.12 - scr * 0.1, r: 0.42 + n * 0.22 }; },
  (u, v) => { const f = (u * 10) % 1, g = (v * 5) % 1, bar = st(0.0, 0.1, f) * st(0.5, 0.4, f), cr = st(0.0, 0.05, g) * st(0.2, 0.14, g), t = Math.max(bar, cr); return { h: t * 0.03, c: 0.25 + t * 0.95, r: 0.42 }; },
];

const alb = Buffer.alloc(N * N * 3 * TEX_LAYERS), nrm = Buffer.alloc(N * N * 3 * TEX_LAYERS);
const srgb = (x: number) => Math.round(255 * Math.min(1, Math.max(0, x <= 0.0031308 ? 12.92 * x : 1.055 * Math.pow(x, 1 / 2.4) - 0.055)));
for (let l = 0; l < TEX_LAYERS; l++) {
  const m = MATS[l], h = new Float32Array(N * N), f = F[l];
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const p = f((x + 0.5) / N, (y + 0.5) / N, m.metres), i = y * N + x, o = (l * N * N + i) * 3; h[i] = p.h;
    // paint-like layers stay neutral so per-solid tints read true
    for (let k = 0; k < 3; k++) alb[o + k] = srgb(m.albedo[k] * p.c * (p.tint ? p.tint[k] : 1));
    nrm[o + 2] = Math.round(255 * Math.min(1, Math.max(0.04, p.r)));
  }
  const px = m.metres / N;
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const at = (a: number, b: number) => h[((b + N) % N) * N + ((a + N) % N)], o = (l * N * N + y * N + x) * 3;
    const dx = (at(x + 1, y) - at(x - 1, y)) / (2 * px), dy = (at(x, y + 1) - at(x, y - 1)) / (2 * px), k = 1 / Math.hypot(dx, dy, 1);
    nrm[o] = Math.round(127.5 + 127.5 * -dx * k); nrm[o + 1] = Math.round(127.5 + 127.5 * -dy * k);
  }
}
mkdirSync('public/tex', { recursive: true });
const raw = { raw: { width: N, height: N * TEX_LAYERS, channels: 3 as const } };
const [a, b] = await Promise.all([sharp(alb, raw).webp({ quality: 88 }).toFile('public/tex/albedo.webp'), sharp(nrm, raw).webp({ quality: 90, nearLossless: true }).toFile('public/tex/normal.webp')]);
console.log('albedo', (a.size / 1e6).toFixed(2), 'MB normal', (b.size / 1e6).toFixed(2), 'MB');
