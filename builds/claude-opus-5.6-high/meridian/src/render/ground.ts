import earcut from 'earcut';
import { type P2, clipHalf, dist2, polyArea } from '../core/math';
import { BED_Y, CANAL_HALF, CURB, ROAD, SIDEWALK, zoneAt } from '../world/layout';
import { distToCanal } from '../world/roadGraph';
import { PIERS, baseHeight, nodePolygon } from '../world/terrain';
import { type World, isFloodwall } from '../world/world';
import type { MatId } from './materials';
import type { Mesher, RGB } from './mesher';

export type Batch = (mat: MatId, x: number, z: number) => Mesher;
const W: RGB = [1, 1, 1];

function subtractRect(poly: P2[], x0: number, x1: number, z0: number, z1: number): P2[][] {
  const out: P2[][] = [], a = clipHalf(poly, -1, 0, -x0), b = clipHalf(poly, 1, 0, x1), mid = clipHalf(clipHalf(poly, 1, 0, x0), -1, 0, -x1);
  out.push(a, b, clipHalf(mid, 0, -1, -z0), clipHalf(mid, 0, 1, z1)); return out.filter((p) => p.length > 2 && Math.abs(polyArea(p)) > 0.05);
}
const hilly = (x: number, z: number): boolean => (x < -58 && z > 28) || distToCanal(x, z) < 56;

/** Drapes a (possibly concave) polygon over the terrain, only tessellating where the ground actually bends. */
export function drape(b: Batch, mat: MatId, poly: P2[], lift: number, us: number, col: RGB = W): void {
  let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9; for (const p of poly) { x0 = Math.min(x0, p.x); x1 = Math.max(x1, p.x); z0 = Math.min(z0, p.z); z1 = Math.max(z1, p.z); }
  const cell = (P: P2[], cx: number, cz: number): void => {
    if (P.length < 3 || Math.abs(polyArea(P)) < 0.01) return;
    const flat: number[] = []; for (const p of P) flat.push(p.x, p.z); const m = b(mat, cx, cz), base = m.pos.length / 3;
    for (const p of P) { const e = 0.5, h = baseHeight(p.x, p.z), dx = (baseHeight(p.x + e, p.z) - h) / e, dz = (baseHeight(p.x, p.z + e) - h) / e, l = Math.hypot(dx, 1, dz); m.vert(p.x, h + lift, p.z, -dx / l, 1 / l, -dz / l, p.x * us, p.z * us, col); }
    const t = earcut(flat);
    for (let i = 0; i < t.length; i += 3) { const [i0, i1, i2] = [t[i]!, t[i + 1]!, t[i + 2]!], A = P[i0]!, B = P[i1]!, C = P[i2]!, ccw = (B.x - A.x) * (C.z - A.z) - (C.x - A.x) * (B.z - A.z) > 0; if (ccw) m.tri(base + i0, base + i1, base + i2); else m.tri(base + i0, base + i2, base + i1); }
  };
  const S = 24;
  for (let gx = Math.floor(x0 / S); gx * S < x1; gx++) { const col1 = clipHalf(clipHalf(poly, 1, 0, gx * S), -1, 0, -(gx + 1) * S); if (col1.length < 3) continue;
    for (let gz = Math.floor(z0 / S); gz * S < z1; gz++) {
      const c = clipHalf(clipHalf(col1, 0, 1, gz * S), 0, -1, -(gz + 1) * S), cx = (gx + 0.5) * S, cz = (gz + 0.5) * S; if (c.length < 3) continue;
      if (!hilly(cx, cz)) { cell(c, cx, cz); continue; }
      const q = 4; for (let i = 0; i < S / q; i++) { const s = clipHalf(clipHalf(c, 1, 0, gx * S + i * q), -1, 0, -(gx * S + (i + 1) * q)); if (s.length < 3) continue; for (let j = 0; j < S / q; j++) cell(clipHalf(clipHalf(s, 0, 1, gz * S + j * q), 0, -1, -(gz * S + (j + 1) * q)), cx, cz); }
    } }
}
/** A flat ribbon along a segment, following the terrain. Offsets are to the left of travel. */
function strip(b: Batch, mat: MatId, ax: number, az: number, bx: number, bz: number, o0: number, o1: number, lift: number, us: number, col: RGB, world = true): void {
  const len = dist2(ax, az, bx, bz); if (len < 0.01) return; const dx = (bx - ax) / len, dz = (bz - az) / len, n = hilly((ax + bx) / 2, (az + bz) / 2) || hilly(ax, az) || hilly(bx, bz) ? Math.max(1, Math.ceil(len / 3)) : Math.max(1, Math.ceil(len / 40));
  for (let i = 0; i < n; i++) {
    const t0 = (len * i) / n, t1 = (len * (i + 1)) / n, m = b(mat, ax + dx * t0, az + dz * t0);
    const v = (t: number, o: number): number => { const x = ax + dx * t - dz * o, z = az + dz * t + dx * o, h = baseHeight(x, z), e = 0.5, sx = (baseHeight(x + e, z) - h) / e, sz = (baseHeight(x, z + e) - h) / e, l = Math.hypot(sx, 1, sz); return m.vert(x, h + lift, z, -sx / l, 1 / l, -sz / l, (world ? x : t) * us, (world ? z : o) * us, col); };
    const A = v(t0, o0), B = v(t1, o0), C = v(t1, o1), D = v(t0, o1); if (o1 > o0) { m.tri(A, B, C); m.tri(A, C, D); } else { m.tri(A, C, B); m.tri(A, D, C); }
  }
}
function wallStrip(b: Batch, mat: MatId, a: P2, c: P2, y0: (x: number, z: number) => number, y1: (x: number, z: number) => number, us: number, col: RGB): void {
  const len = dist2(a.x, a.z, c.x, c.z), n = Math.max(1, Math.ceil(len / (hilly(a.x, a.z) || hilly(c.x, c.z) ? 3 : 40))), m = b(mat, a.x, a.z);
  for (let i = 0; i < n; i++) { const p = (t: number): P2 => ({ x: a.x + (c.x - a.x) * t, z: a.z + (c.z - a.z) * t }), P = p(i / n), Q = p((i + 1) / n), u0 = (len * i) / n, u1 = (len * (i + 1)) / n; m.quad([P.x, y0(P.x, P.z), P.z], [Q.x, y0(Q.x, Q.z), Q.z], [Q.x, y1(Q.x, Q.z), Q.z], [P.x, y1(P.x, P.z), P.z], [u0 * us, y0(P.x, P.z) * us, u1 * us, y1(P.x, P.z) * us], col); }
}

export function buildGround(w: World, b: Batch): void {
  const R = w.roads, T = w.terrain, white: RGB = [0.78, 0.78, 0.74], yellow: RGB = [0.85, 0.55, 0.12], kerb: RGB = [1.05, 1.03, 0.98], h = baseHeight;
  for (const f of R.faces) {
    const inside = polyArea(f) > 0, ring = T.offset(f, inside ? SIDEWALK : 14), top = T.offset(f, 0.28);
    if (inside) {
      let cx = 0, cz = 0; for (const p of f) { cx += p.x / f.length; cz += p.z / f.length; } const zone = zoneAt(cx, cz);
      const mat: MatId = zone === 'hill' || zone === 'park' ? 'grass' : zone === 'dock' || zone === 'foundry' ? 'dirt' : zone === 'market' ? 'plaza' : 'paving';
      const C = CANAL_HALF; for (const p of subtractRect(ring, 110 - C, 110 + C, -430, 220 + C)) for (const q of subtractRect(p, 110 + C, 540, 220 - C, 220 + C)) drape(b, mat, q, CURB, mat === 'plaza' ? 1 / 10 : mat === 'paving' ? 1 / 7 : 1 / 6);
    }
    for (let i = 0; i < f.length; i++) {
      const j = (i + 1) % f.length, a = f[i]!, c = f[j]!, ra = ring[i]!, rc = ring[j]!, ta = top[i]!, tc = top[j]!;
      if (dist2(a.x, a.z, c.x, c.z) < 0.01) continue;
      wallStrip(b, 'walk', a, c, (x, z) => h(x, z) - 0.02, (x, z) => h(x, z) + CURB, 0.25, [0.8, 0.79, 0.76]);
      drape(b, 'walk', [a, c, tc, ta], CURB + 0.004, 0.11, kerb); drape(b, 'walk', [ta, tc, rc, ra], CURB, 1 / 5.4, inside ? W : [1, 0.97, 0.92]);
    }
  }
  // Quay and floodwalls.
  const O = T.outer;
  for (let i = 0; i < O.length; i++) {
    const a = O[i]!.edge, c = O[(i + 1) % O.length]!.edge; if (dist2(a.x, a.z, c.x, c.z) < 0.02) continue;
    wallStrip(b, 'dirt', c, a, () => BED_Y, (x, z) => h(x, z) + CURB, 0.2, [0.62, 0.6, 0.56]);
    const mx = (a.x + c.x) / 2, mz = (a.z + c.z) / 2, len = dist2(a.x, a.z, c.x, c.z), yaw = Math.atan2(c.x - a.x, c.z - a.z);
    if (isFloodwall(mx, mz)) {
      const n = Math.max(1, Math.round(len / 12));
      for (let k = 0; k < n; k++) { const t = (k + 0.5) / n, x = a.x + (c.x - a.x) * t, z = a.z + (c.z - a.z) * t, y = h(x, z), m = b('dirt', x, z), L = len / n; m.at(x, y, z, yaw); m.color = [0.88, 0.85, 0.79]; m.box(0, 2.4, 0, 0.7, 9.2, L + 0.05, 0.15); m.color = [0.7, 0.67, 0.62]; m.box(0, 3, L / 2 - 0.4, 1.3, 8.6, 0.9, 0.15); m.box(0, 7.15, 0, 1.15, 0.35, L + 0.05, 0.15); const g = b('solid', x, z); g.at(x, y, z, yaw); g.color = [0.12, 0.3, 0.3]; g.box(0.37, 3.4, 0, 0.06, 0.5, L, 1); g.box(-0.37, 3.4, 0, 0.06, 0.5, L, 1); g.color = [0.85, 0.32, 0.2]; g.box(0.37, 2.95, 0, 0.06, 0.12, L, 1); g.box(-0.37, 2.95, 0, 0.06, 0.12, L, 1); m.color = W; }
    }
  }
  // Rails follow the exact same boxes the physics uses.
  for (const c of w.colliders) if (c.kind === 'rail') {
    const m = b('metal', c.x, c.z), L = c.hd * 2, n = Math.max(1, Math.round(L / 2)), y = c.y - c.hh; m.at(c.x, y, c.z, c.yaw); m.color = [0.1, 0.2, 0.2];
    for (let i = 0; i < n; i++) m.box(0, 0.5, -c.hd + (i + 0.5) * (L / n), 0.07, 1, 0.07); m.color = [0.16, 0.32, 0.31]; m.box(0, 1.02, 0, 0.09, 0.07, L); m.color = [0.1, 0.2, 0.2]; for (const q of [0.35, 0.68]) m.box(0, q, 0, 0.035, 0.035, L, 1, false); m.color = W;
  }
  // Canal walls and coping.
  const C = CANAL_HALF, canalWall = (a: P2, c: P2): void => { wallStrip(b, 'dirt', a, c, () => BED_Y, (x, z) => h(x, z) + CURB, 0.2, [0.55, 0.53, 0.48]); };
  canalWall({ x: 110 - C, z: 229 }, { x: 110 - C, z: -300 }); canalWall({ x: 110 + C, z: -300 }, { x: 110 + C, z: 211 }); canalWall({ x: 410, z: 229 }, { x: 110 - C, z: 229 }); canalWall({ x: 110 + C, z: 211 }, { x: 410, z: 211 });
  for (const p of PIERS) {
    const P = [{ x: p.x - p.hw, z: p.z - p.hd }, { x: p.x + p.hw, z: p.z - p.hd }, { x: p.x + p.hw, z: p.z + p.hd }, { x: p.x - p.hw, z: p.z + p.hd }]; drape(b, 'wood', P, CURB + 0.01, 0.32);
    const m = b('solid', p.x, p.z); m.at(p.x, 0, p.z); m.color = [0.12, 0.085, 0.06]; m.box(0, -0.1, 0, p.hw * 2 + 0.1, 0.42, p.hd * 2 + 0.1, 1, false); for (let z = -p.hd + 1; z < p.hd; z += 6) for (const s of [-1, 1]) m.lathe(s * (p.hw - 0.2), -6, z, [[0.22, 0], [0.22, 7], [0, 7.05]], 7); m.color = W;
  }
  // Carriageways.
  for (const e of R.edges) {
    const A = R.nodes[e.a]!, B = R.nodes[e.b]!, p = (t: number, o = 0): P2 => ({ x: A.x + e.dx * t - e.dz * o, z: A.z + e.dz * t + e.dx * o }), t0 = e.cutA, t1 = e.len - e.cutB, a = p(t0), c = p(t1), hw = e.half;
    drape(b, 'asphalt', [p(t0, hw), p(t0, -hw), p(t1, -hw), p(t1, hw)], 0, 1 / 9, e.cls === 'street' ? [0.96, 0.93, 0.9] : [0.86, 0.87, 0.9]);
    const s0 = t0 + 4.2, s1 = t1 - 4.2, ln = (o: number, wd: number, col: RGB, dash = 0, gap = 0, from = s0, to = s1): void => { if (!dash) { const q = p(from), r = p(to); strip(b, 'mark', q.x, q.z, r.x, r.z, o - wd / 2, o + wd / 2, 0.012, 1, col); return; } for (let t = from; t < to; t += dash + gap) { const q = p(t), r = p(Math.min(to, t + dash)); strip(b, 'mark', q.x, q.z, r.x, r.z, o - wd / 2, o + wd / 2, 0.012, 1, col); } };
    if (e.cls === 'avenue') { for (const s of [-1, 1]) { ln(s * 1.5, 0.12, yellow); ln(s * 5.15, 0.12, white, 3, 5); ln(s * 8.7, 0.12, white); } const m = b('walk', a.x, a.z); void m; }
    else if (e.cls === 'arterial') { ln(-0.14, 0.1, yellow); ln(0.14, 0.1, yellow); for (const s of [-1, 1]) { ln(s * 3.65, 0.12, white, 3, 5); ln(s * 7.3, 0.12, white); } }
    else { ln(0, 0.11, e.cls === 'collector' ? yellow : white, 2.4, 3.2); for (const s of [-1, 1]) for (let t = t0 + 9.7; t < t1 - 9; t += 6.6) { const q = p(t, s * (hw - 1.3)); if (distToCanal(q.x, q.z) < 28) continue; const x0 = p(t, s * (hw - 2.4)), x1 = p(t, s * (hw - 0.1)); strip(b, 'mark', x0.x, x0.z, x1.x, x1.z, -0.05, 0.05, 0.012, 1, white); } }
    for (const [t, s] of [[t0, 1], [t1, -1]] as const) {
      const n = Math.floor((hw * 2 - 0.8) / 1.1), node = s > 0 ? A : B; if (node.arms.length < 3 && !node.signal) continue;
      for (let i = 0; i < n; i++) { const o = -hw + 0.7 + i * ((hw * 2 - 1.4) / (n - 1)), q = p(t + s * 0.6, o), r = p(t + s * 3.1, o); strip(b, 'mark', q.x, q.z, r.x, r.z, -0.27, 0.27, 0.012, 1, white); }
      const lane = s > 0 ? 1 : -1, q = p(t + s * 3.9, lane * 0.25), r = p(t + s * 3.9, lane * (hw - 0.4)); strip(b, 'mark', q.x, q.z, r.x, r.z, -0.16, 0.16, 0.012, 1, white);
    }
    // Bridge deck underside where the road crosses water.
    for (let t = t0; t < t1; t += 2) { const q = p(t); if (distToCanal(q.x, q.z) > C + 1) continue; for (const s of [-1, 1]) { const r = p(t, s * (hw + SIDEWALK)), m = b('dirt', r.x, r.z), y = h(r.x, r.z); m.at(r.x, y, r.z, Math.atan2(e.dx, e.dz)); m.color = [0.8, 0.76, 0.7]; m.box(0, -0.5, 1, 0.5, 1.4, 2.05, 0.2, false); m.color = [0.72, 0.7, 0.64]; m.box(0, 0.62, 1, 0.34, 0.95, 2.02, 0.2, false); m.color = [0.95, 0.9, 0.82]; m.box(0, 1.14, 1, 0.48, 0.14, 2.02, 0.2, false); m.color = W; } }
  }
  for (const n of R.nodes) { const P = nodePolygon(n); drape(b, 'asphalt', P, 0, 1 / 9, [0.86, 0.87, 0.9]); }
}
void ROAD;
