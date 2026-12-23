import type { CollisionWorld, Solid } from '../sim/collision';
import { MAT, WORLD } from './annex';

/**
 * Deterministic map tessellation. The light baker and the renderer both call this, so
 * lightmap charts always line up with what is drawn.
 */
export const LM_W = 2048;
const DENSITY = 6; // texels per metre
export const CYL_SEG = 28;

export interface Chart {
  solid: number; kind: 'quad' | 'side' | 'cap';
  /** origin, u axis, v axis (metres), normal */
  o: [number, number, number]; u: [number, number, number]; v: [number, number, number]; n: [number, number, number];
  lu: number; lv: number;
  px: number; py: number; pw: number; ph: number;
  r: number;
}
export interface MapMesh {
  pos: Float32Array; nrm: Float32Array; uv: Float32Array; lm: Float32Array;
  /** layer, bevel flag, face length u, face length v */
  face: Float32Array;
  /** tint rgb, emissive scale */
  col: Float32Array;
  idx: Uint32Array; charts: Chart[]; lmH: number;
}
const opaque = (s: Solid) => s.mat !== MAT.glass && s.surface !== 'foliage';

export function buildMapMesh(solids: Solid[], world: CollisionWorld): MapMesh {
  const charts: Chart[] = [];
  solids.forEach((s, si) => {
    if (s.hidden || s.mat === MAT.glass) return;
    const rot = (x: number, z: number): [number, number] => [x * s.cos + z * s.sin, -x * s.sin + z * s.cos];
    const add = (n: [number, number, number], u: [number, number, number], v: [number, number, number], lu: number, lv: number) => {
      const c: [number, number, number] = [s.x + n[0] * (Math.abs(n[1]) > 0.5 ? s.hy : 0), 0, 0]; void c;
      const hn = Math.abs(n[1]) > 0.5 ? s.hy : Math.abs(n[0] * s.cos - n[2] * s.sin) > 0.5 ? s.hx : s.hz;
      const o: [number, number, number] = [s.x + n[0] * hn - (u[0] * lu + v[0] * lv) / 2, s.y + n[1] * hn - (u[1] * lu + v[1] * lv) / 2, s.z + n[2] * hn - (u[2] * lu + v[2] * lv) / 2];
      // cull faces nobody can see: buried, beneath the ground, or outside the shell
      if (n[1] < -0.5 && o[1] < 0.02) return;
      const mx = o[0] + (u[0] * lu + v[0] * lv) / 2, mz = o[2] + (u[2] * lu + v[2] * lv) / 2;
      if ((mx <= WORLD.x0 - 0.3 && n[0] < -0.5) || (mx >= WORLD.x1 + 0.3 && n[0] > 0.5) || (mz <= WORLD.z0 - 0.3 && n[2] < -0.5) || (mz >= WORLD.z1 + 0.3 && n[2] > 0.5)) return;
      if (n[1] > 0.5 && o[1] > 8.85) return;
      const nu = Math.min(9, Math.max(3, Math.ceil(lu / 1.2))), nv = Math.min(9, Math.max(3, Math.ceil(lv / 1.2))); let open = false;
      const eu = Math.min(0.02, lu * 0.1), ev = Math.min(0.02, lv * 0.1);
      for (let j = 0; j < nv && !open; j++) for (let i = 0; i < nu && !open; i++) {
        const a = eu + ((lu - 2 * eu) * i) / (nu - 1), b = ev + ((lv - 2 * ev) * j) / (nv - 1);
        const x = o[0] + u[0] * a + v[0] * b + n[0] * 0.006, y = o[1] + u[1] * a + v[1] * b + n[1] * 0.006, z = o[2] + u[2] * a + v[2] * b + n[2] * 0.006;
        if (!world.inside(x, y, z, notOpaque)) open = true;
      }
      if (!open) return;
      charts.push({ solid: si, kind: 'quad', o, u, v, n, lu, lv, px: 0, py: 0, pw: 0, ph: 0, r: 0 });
    };
    if (s.kind === 'cyl') {
      charts.push({ solid: si, kind: 'side', o: [s.x, s.y - s.hy, s.z], u: [0, 0, 0], v: [0, 1, 0], n: [0, 0, 0], lu: Math.PI * 2 * s.hx, lv: s.hy * 2, px: 0, py: 0, pw: 0, ph: 0, r: s.hx });
      if (s.y + s.hy < 8.9) charts.push({ solid: si, kind: 'cap', o: [s.x - s.hx, s.y + s.hy, s.z - s.hx], u: [1, 0, 0], v: [0, 0, 1], n: [0, 1, 0], lu: s.hx * 2, lv: s.hx * 2, px: 0, py: 0, pw: 0, ph: 0, r: s.hx });
      if (s.y - s.hy > 0.02) charts.push({ solid: si, kind: 'cap', o: [s.x - s.hx, s.y - s.hy, s.z - s.hx], u: [1, 0, 0], v: [0, 0, 1], n: [0, -1, 0], lu: s.hx * 2, lv: s.hx * 2, px: 0, py: 0, pw: 0, ph: 0, r: s.hx });
      return;
    }
    const X = rot(1, 0), Z = rot(0, 1), w = s.hx * 2, h = s.hy * 2, d = s.hz * 2;
    const up: [number, number, number] = [0, 1, 0];
    add([X[0], 0, X[1]], [Z[0], 0, Z[1]], up, d, h); add([-X[0], 0, -X[1]], [-Z[0], 0, -Z[1]], up, d, h);
    add([Z[0], 0, Z[1]], [-X[0], 0, -X[1]], up, w, h); add([-Z[0], 0, -Z[1]], [X[0], 0, X[1]], up, w, h);
    add([0, 1, 0], [X[0], 0, X[1]], [Z[0], 0, Z[1]], w, d); add([0, -1, 0], [X[0], 0, X[1]], [Z[0], 0, Z[1]], w, d);
  });

  // chart sizes, then shelf packing sorted by height
  for (const c of charts) {
    const s = solids[c.solid];
    if (s.emit) { c.pw = c.ph = 1; continue; }
    const k = s.deco ? 3 : DENSITY;
    c.pw = Math.min(LM_W - 4, Math.max(2, Math.ceil(c.lu * k) + 1)); c.ph = Math.max(2, Math.ceil(c.lv * k) + 1);
  }
  const order = charts.map((_, i) => i).sort((a, b) => charts[b].ph - charts[a].ph || charts[b].pw - charts[a].pw || a - b);
  let x = 0, y = 0, sh = 0;
  for (const i of order) { const c = charts[i]; if (x + c.pw > LM_W) { x = 0; y += sh; sh = 0; } c.px = x; c.py = y; x += c.pw; sh = Math.max(sh, c.ph); }
  const lmH = y + sh;

  const pos: number[] = [], nrm: number[] = [], uv: number[] = [], lm: number[] = [], face: number[] = [], col: number[] = [], idx: number[] = [];
  for (const c of charts) {
    const s = solids[c.solid], e = s.emit;
    const vert = (px: number, py: number, pz: number, nx: number, ny: number, nz: number, a: number, b: number) => {
      const i = pos.length / 3; pos.push(px, py, pz); nrm.push(nx, ny, nz); uv.push(a * c.lu, b * c.lv);
      lm.push((c.px + 0.5 + a * (c.pw - 1)) / LM_W, (c.py + 0.5 + b * (c.ph - 1)) / lmH);
      face.push(s.mat, s.bevel && c.kind === 'quad' ? 1 : 0, c.lu, c.lv);
      if (e) { let m = Math.max(...e, 1e-3); const accent = Math.min(...e) / m < 0.36; col.push(e[0] / m, e[1] / m, e[2] / m, accent ? m * 0.45 : m); } else col.push(...s.tint, 0);
      return i;
    };
    if (c.kind === 'quad') {
      const P = (a: number, b: number) => vert(c.o[0] + c.u[0] * c.lu * a + c.v[0] * c.lv * b, c.o[1] + c.u[1] * c.lu * a + c.v[1] * c.lv * b, c.o[2] + c.u[2] * c.lu * a + c.v[2] * c.lv * b, ...c.n, a, b);
      const i = P(0, 0); P(1, 0); P(1, 1); P(0, 1);
      const cr = cross(c.u, c.v), f = cr[0] * c.n[0] + cr[1] * c.n[1] + cr[2] * c.n[2] > 0;
      if (f) idx.push(i, i + 1, i + 2, i, i + 2, i + 3); else idx.push(i, i + 2, i + 1, i, i + 3, i + 2);
    } else if (c.kind === 'side') {
      for (let k = 0; k <= CYL_SEG; k++) { const a = k / CYL_SEG, t = a * Math.PI * 2, nx = Math.cos(t), nz = Math.sin(t); vert(c.o[0] + nx * c.r, c.o[1], c.o[2] + nz * c.r, nx, 0, nz, a, 0); vert(c.o[0] + nx * c.r, c.o[1] + c.lv, c.o[2] + nz * c.r, nx, 0, nz, a, 1); }
      const b = pos.length / 3 - (CYL_SEG + 1) * 2;
      for (let k = 0; k < CYL_SEG; k++) { const i = b + k * 2; idx.push(i, i + 1, i + 2, i + 1, i + 3, i + 2); }
    } else {
      const b = vert(c.o[0] + c.r, c.o[1], c.o[2] + c.r, 0, c.n[1], 0, 0.5, 0.5);
      for (let k = 0; k <= CYL_SEG; k++) { const t = (k / CYL_SEG) * Math.PI * 2, a = 0.5 + Math.cos(t) * 0.5, d = 0.5 + Math.sin(t) * 0.5; vert(c.o[0] + a * c.lu, c.o[1], c.o[2] + d * c.lv, 0, c.n[1], 0, a, d); }
      for (let k = 0; k < CYL_SEG; k++) if (c.n[1] > 0) idx.push(b, b + 2 + k, b + 1 + k); else idx.push(b, b + 1 + k, b + 2 + k);
    }
  }
  return { pos: new Float32Array(pos), nrm: new Float32Array(nrm), uv: new Float32Array(uv), lm: new Float32Array(lm), face: new Float32Array(face), col: new Float32Array(col), idx: new Uint32Array(idx), charts, lmH };
}
const notOpaque = (s: Solid) => !opaque(s);
const cross = (a: number[], b: number[]) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];

/** World position and normal of a lightmap texel. */
export function texelPoint(c: Chart, i: number, j: number, out: { p: number[]; n: number[] }) {
  const a = c.pw > 1 ? i / (c.pw - 1) : 0.5, b = c.ph > 1 ? j / (c.ph - 1) : 0.5;
  if (c.kind === 'side') { const t = a * Math.PI * 2, x = Math.cos(t), z = Math.sin(t); out.p = [c.o[0] + x * c.r, c.o[1] + b * c.lv, c.o[2] + z * c.r]; out.n = [x, 0, z]; return; }
  let u = a, v = b;
  if (c.kind === 'cap') { const dx = a - 0.5, dz = b - 0.5, l = Math.hypot(dx, dz); if (l > 0.49) { u = 0.5 + (dx / l) * 0.49; v = 0.5 + (dz / l) * 0.49; } }
  out.p = [c.o[0] + c.u[0] * c.lu * u + c.v[0] * c.lv * v, c.o[1] + c.u[1] * c.lu * u + c.v[1] * c.lv * v, c.o[2] + c.u[2] * c.lu * u + c.v[2] * c.lv * v]; out.n = c.n;
}
