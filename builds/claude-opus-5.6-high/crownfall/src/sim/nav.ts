import { CARVE, MAP_HALF_X, MAP_HALF_Z, distToCapsule, type P2 } from '../content/map';

export interface Blocker { id: number; x: number; z: number; r: number }
export interface RayHit { x: number; z: number; dist: number; nx: number; nz: number; blocker: number }

const CELL = 0.5;
const W = Math.round((MAP_HALF_X * 2) / CELL);
const H = Math.round((MAP_HALF_Z * 2) / CELL);

/** 1D squared distance transform (Felzenszwalb & Huttenlocher). */
function edt1d(f: Float64Array, n: number, d: Float64Array, v: Int32Array, z: Float64Array) {
  let k = 0; v[0] = 0; z[0] = -Infinity; z[1] = Infinity;
  for (let q = 1; q < n; q++) {
    let s = 0;
    for (;;) {
      const p = v[k];
      s = (f[q] + q * q - (f[p] + p * p)) / (2 * q - 2 * p);
      if (s <= z[k] && k > 0) k--; else break;
    }
    if (s <= z[k]) { v[0] = q; z[0] = -Infinity; z[1] = Infinity; k = 0; continue; }
    k++; v[k] = q; z[k] = s; z[k + 1] = Infinity;
  }
  k = 0;
  for (let q = 0; q < n; q++) { while (z[k + 1] < q) k++; const p = v[k]; d[q] = (q - p) * (q - p) + f[p]; }
}
function edt(mask: Uint8Array): Float32Array {
  const INF = 1e8, out = new Float32Array(W * H), n = Math.max(W, H);
  const f = new Float64Array(n), d = new Float64Array(n), v = new Int32Array(n), z = new Float64Array(n + 1);
  for (let i = 0; i < W * H; i++) out[i] = mask[i] ? 0 : INF;
  for (let x = 0; x < W; x++) { for (let y = 0; y < H; y++) f[y] = out[y * W + x]; edt1d(f, H, d, v, z); for (let y = 0; y < H; y++) out[y * W + x] = d[y]; }
  for (let y = 0; y < H; y++) { for (let x = 0; x < W; x++) f[x] = out[y * W + x]; edt1d(f, W, d, v, z); for (let x = 0; x < W; x++) out[y * W + x] = Math.sqrt(d[x]) * CELL; }
  return out;
}

let baked: Float32Array | null = null;
/** Signed distance to the nearest cliff; positive on walkable ground. Baked once per process. */
export function bakeSdf(): Float32Array {
  if (baked) return baked;
  const inside = new Uint8Array(W * H), outside = new Uint8Array(W * H), approx = new Float32Array(W * H);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const wx = (x + 0.5) * CELL - MAP_HALF_X, wz = (y + 0.5) * CELL - MAP_HALF_Z;
    let best = -1e9;
    for (const c of CARVE) best = Math.max(best, c.r - distToCapsule(c, wx, wz));
    const i = y * W + x; approx[i] = best;
    if (best > 0) inside[i] = 1; else outside[i] = 1;
  }
  const din = edt(outside), dout = edt(inside);
  baked = new Float32Array(W * H);
  // Near the edge the analytic value has sub-cell precision; away from it the exact transform wins.
  for (let i = 0; i < W * H; i++) {
    const e = inside[i] ? din[i] - CELL / 2 : -(dout[i] - CELL / 2);
    baked[i] = Math.abs(approx[i]) < 0.8 ? approx[i] : e;
  }
  return baked;
}

// Coarse A* grid -----------------------------------------------------------
const GW = MAP_HALF_X * 2, GH = Math.ceil(MAP_HALF_Z * 2);
const GN = GW * GH;
const HERO_R = 0.55;

export class Nav {
  readonly sdf = bakeSdf();
  readonly blockers: Blocker[] = [];
  private base = new Uint8Array(GN);
  private blocked = new Uint8Array(GN);
  private penalty = new Float32Array(GN);
  private g = new Float32Array(GN);
  private stamp = new Uint32Array(GN);
  private closed = new Uint32Array(GN);
  private parent = new Int32Array(GN);
  private heap = new Int32Array(GN * 4);
  private hkey = new Float32Array(GN * 4);
  private run = 0;
  pathQueries = 0;

  constructor() {
    for (let gz = 0; gz < GH; gz++) for (let gx = 0; gx < GW; gx++) {
      const c = this.clearance(gx + 0.5 - MAP_HALF_X, gz + 0.5 - MAP_HALF_Z);
      const i = gz * GW + gx;
      this.base[i] = c >= HERO_R ? 0 : 1;
      this.penalty[i] = c < 1.3 ? (1.3 - c) * 0.6 : 0;
    }
  }

  /** Bilinear signed clearance from cliffs (ignores dynamic blockers). */
  clearance(x: number, z: number): number {
    const fx = (x + MAP_HALF_X) / CELL - 0.5, fz = (z + MAP_HALF_Z) / CELL - 0.5;
    const ix = Math.max(0, Math.min(W - 2, Math.floor(fx))), iz = Math.max(0, Math.min(H - 2, Math.floor(fz)));
    const tx = Math.max(0, Math.min(1, fx - ix)), tz = Math.max(0, Math.min(1, fz - iz));
    const i = iz * W + ix, s = this.sdf;
    return (s[i] * (1 - tx) + s[i + 1] * tx) * (1 - tz) + (s[i + W] * (1 - tx) + s[i + W + 1] * tx) * tz;
  }
  gradient(x: number, z: number): [number, number] {
    const e = 0.35;
    const gx = this.clearance(x + e, z) - this.clearance(x - e, z), gz = this.clearance(x, z + e) - this.clearance(x, z - e);
    const l = Math.hypot(gx, gz) || 1;
    return [gx / l, gz / l];
  }

  addBlocker(b: Blocker) { this.blockers.push(b); this.restamp(); }
  removeBlocker(id: number) {
    for (let i = this.blockers.length - 1; i >= 0; i--) if (this.blockers[i].id === id) this.blockers.splice(i, 1);
    this.restamp();
  }
  private restamp() {
    this.blocked.fill(0);
    for (const b of this.blockers) {
      const r = b.r + HERO_R - 0.1;
      for (let gz = Math.floor(b.z - r + MAP_HALF_Z); gz <= b.z + r + MAP_HALF_Z; gz++) for (let gx = Math.floor(b.x - r + MAP_HALF_X); gx <= b.x + r + MAP_HALF_X; gx++) {
        if (gx < 0 || gz < 0 || gx >= GW || gz >= GH) continue;
        if (Math.hypot(gx + 0.5 - MAP_HALF_X - b.x, gz + 0.5 - MAP_HALF_Z - b.z) < r) this.blocked[gz * GW + gx] = 1;
      }
    }
  }

  isOpen(x: number, z: number, r = HERO_R): boolean {
    if (this.clearance(x, z) < r) return false;
    for (const b of this.blockers) if (Math.hypot(x - b.x, z - b.z) < b.r + r - 0.05) return false;
    return true;
  }

  /** Swept test: can a disc of radius r travel the segment? */
  segmentClear(x0: number, z0: number, x1: number, z1: number, r: number, blockers = true): boolean {
    const dx = x1 - x0, dz = z1 - z0, len = Math.hypot(dx, dz);
    if (len < 1e-4) return true;
    const ux = dx / len, uz = dz / len;
    if (blockers) for (const b of this.blockers) {
      const t = Math.max(0, Math.min(len, (b.x - x0) * ux + (b.z - z0) * uz));
      if (Math.hypot(x0 + ux * t - b.x, z0 + uz * t - b.z) < b.r + r - 0.05) return false;
    }
    let t = 0;
    while (t < len) {
      const c = this.clearance(x0 + ux * t, z0 + uz * t) - r;
      if (c < -0.02) return false;
      t += Math.max(0.22, c * 0.9);
    }
    return this.clearance(x1, z1) >= r - 0.02;
  }

  /** Line of sight for vision: cliffs only. */
  los(x0: number, z0: number, x1: number, z1: number): boolean {
    const dx = x1 - x0, dz = z1 - z0, len = Math.hypot(dx, dz);
    if (len < 0.5) return true;
    const ux = dx / len, uz = dz / len;
    let t = 0;
    while (t < len) {
      const c = this.clearance(x0 + ux * t, z0 + uz * t);
      if (c < -0.55) return false;
      t += Math.max(0.45, c * 0.9);
    }
    return true;
  }

  /** First terrain (or blocker) hit along a ray; used by ricochets, tethers and dashes. */
  raycast(x: number, z: number, ux: number, uz: number, max: number, r = 0.1, blockers = true): RayHit | null {
    let t = 0, hit = -1, blk = -1;
    while (t <= max) {
      const c = this.clearance(x + ux * t, z + uz * t) - r;
      if (c <= 0.02) { hit = t; break; }
      t += Math.max(0.08, c * 0.9);
    }
    if (blockers) for (const b of this.blockers) {
      const rx = x - b.x, rz = z - b.z, R = b.r + r;
      const bb = rx * ux + rz * uz, cc = rx * rx + rz * rz - R * R;
      if (cc < 0) continue;
      const disc = bb * bb - cc; if (disc < 0) continue;
      const tt = -bb - Math.sqrt(disc);
      if (tt >= 0 && tt <= max && (hit < 0 || tt < hit)) { hit = tt; blk = b.id; }
    }
    if (hit < 0) return null;
    const hx = x + ux * hit, hz = z + uz * hit;
    if (blk >= 0) { const b = this.blockers.find((q) => q.id === blk && Math.hypot(hx - q.x, hz - q.z) < q.r + r + 0.1)!; const l = Math.hypot(hx - b.x, hz - b.z) || 1; return { x: hx, z: hz, dist: hit, nx: (hx - b.x) / l, nz: (hz - b.z) / l, blocker: blk }; }
    const [nx, nz] = this.gradient(hx, hz);
    return { x: hx, z: hz, dist: hit, nx, nz, blocker: -1 };
  }

  /** Nearest standable point, used for blocked endpoints, blinks and knockbacks. */
  nearestOpen(x: number, z: number, r = HERO_R): P2 {
    if (this.isOpen(x, z, r)) return { x, z };
    // Short gradient climb first, then an outward ring search.
    let px = x, pz = z;
    for (let i = 0; i < 12; i++) {
      const c = this.clearance(px, pz); if (c >= r) break;
      const [gx, gz] = this.gradient(px, pz); px += gx * (r - c + 0.05); pz += gz * (r - c + 0.05);
    }
    if (this.isOpen(px, pz, r) && Math.hypot(px - x, pz - z) < 4) return { x: px, z: pz };
    for (let R = 0.5; R < 40; R += 0.5) {
      const n = Math.max(8, Math.round(R * 6));
      for (let i = 0; i < n; i++) { const a = (i / n) * Math.PI * 2; const qx = x + Math.cos(a) * R, qz = z + Math.sin(a) * R; if (this.isOpen(qx, qz, r)) return { x: qx, z: qz }; }
    }
    return { x: 0, z: 0 };
  }

  /** Push a disc out of cliffs and dynamic blockers. */
  resolve(p: P2, r: number, skipBlocker = -1): void {
    for (const b of this.blockers) {
      if (b.id === skipBlocker) continue;
      const dx = p.x - b.x, dz = p.z - b.z, d = Math.hypot(dx, dz), R = b.r + r;
      if (d < R) { if (d < 1e-3) p.x += R; else { p.x = b.x + (dx / d) * R; p.z = b.z + (dz / d) * R; } }
    }
    for (let i = 0; i < 3; i++) {
      const c = this.clearance(p.x, p.z);
      if (c >= r) return;
      const [gx, gz] = this.gradient(p.x, p.z);
      p.x += gx * (r - c); p.z += gz * (r - c);
    }
  }

  private cellOk(i: number) { return !this.base[i] && !this.blocked[i]; }
  private cellNear(x: number, z: number): number {
    const gx = Math.max(0, Math.min(GW - 1, Math.floor(x + MAP_HALF_X))), gz = Math.max(0, Math.min(GH - 1, Math.floor(z + MAP_HALF_Z)));
    if (this.cellOk(gz * GW + gx)) return gz * GW + gx;
    let best = -1, bd = 1e9;
    for (let R = 1; R < 6 && best < 0; R++) for (let dz = -R; dz <= R; dz++) for (let dx = -R; dx <= R; dx++) {
      const nx = gx + dx, nz = gz + dz; if (nx < 0 || nz < 0 || nx >= GW || nz >= GH) continue;
      const i = nz * GW + nx; if (!this.cellOk(i)) continue;
      const d = (nx + 0.5 - MAP_HALF_X - x) ** 2 + (nz + 0.5 - MAP_HALF_Z - z) ** 2;
      if (d < bd) { bd = d; best = i; }
    }
    return best;
  }

  /** A* on the coarse grid followed by string pulling. Returns waypoints excluding the start. */
  findPath(x0: number, z0: number, tx: number, tz: number): P2[] {
    const goal = this.nearestOpen(tx, tz);
    if (this.segmentClear(x0, z0, goal.x, goal.z, HERO_R - 0.08)) return [goal];
    this.pathQueries++;
    const s = this.cellNear(x0, z0), e = this.cellNear(goal.x, goal.z);
    if (s < 0 || e < 0) return [goal];
    const run = ++this.run, { g, stamp, closed, parent, heap, hkey } = this;
    const ex = e % GW, ez = (e / GW) | 0;
    const h = (i: number) => { const dx = Math.abs((i % GW) - ex), dz = Math.abs(((i / GW) | 0) - ez); return dx > dz ? dx + 0.4142 * dz : dz + 0.4142 * dx; };
    let n = 0;
    const push = (i: number, k: number) => { let c = n++; while (c > 0) { const p = (c - 1) >> 1; if (hkey[p] <= k) break; heap[c] = heap[p]; hkey[c] = hkey[p]; c = p; } heap[c] = i; hkey[c] = k; };
    const pop = () => { const top = heap[0]; const li = heap[--n], lk = hkey[n]; let c = 0; for (;;) { let m = c * 2 + 1; if (m >= n) break; if (m + 1 < n && hkey[m + 1] < hkey[m]) m++; if (hkey[m] >= lk) break; heap[c] = heap[m]; hkey[c] = hkey[m]; c = m; } heap[c] = li; hkey[c] = lk; return top; };
    g[s] = 0; stamp[s] = run; parent[s] = -1; push(s, h(s));
    let found = false;
    while (n > 0) {
      const i = pop(); if (closed[i] === run) continue; closed[i] = run;
      if (i === e) { found = true; break; }
      const cx = i % GW, cz = (i / GW) | 0;
      for (let dz = -1; dz <= 1; dz++) for (let dx = -1; dx <= 1; dx++) {
        if (!dx && !dz) continue;
        const nx = cx + dx, nz = cz + dz; if (nx < 0 || nz < 0 || nx >= GW || nz >= GH) continue;
        const j = nz * GW + nx; if (closed[j] === run || !this.cellOk(j)) continue;
        if (dx && dz && (!this.cellOk(cz * GW + nx) || !this.cellOk(nz * GW + cx))) continue;
        const ng = g[i] + (dx && dz ? 1.4142 : 1) + this.penalty[j];
        if (stamp[j] !== run || ng < g[j]) { stamp[j] = run; g[j] = ng; parent[j] = i; push(j, ng + h(j)); }
      }
    }
    if (!found) return [goal];
    const pts: P2[] = [goal];
    for (let i = parent[e]; i >= 0 && i !== s; i = parent[i]) pts.push({ x: (i % GW) + 0.5 - MAP_HALF_X, z: ((i / GW) | 0) + 0.5 - MAP_HALF_Z });
    pts.reverse();
    // String pull.
    const out: P2[] = []; let cx = x0, cz = z0, i = 0;
    while (i < pts.length) {
      let far = i;
      for (let j = Math.min(pts.length - 1, i + 40); j > i; j--) if (this.segmentClear(cx, cz, pts[j].x, pts[j].z, HERO_R - 0.08)) { far = j; break; }
      out.push(pts[far]); cx = pts[far].x; cz = pts[far].z; i = far + 1;
    }
    return out;
  }
}

export function pathLength(x: number, z: number, p: P2[]): number {
  let l = 0; for (const q of p) { l += Math.hypot(q.x - x, q.z - z); x = q.x; z = q.z; } return l;
}
export const SDF_INFO = { cell: CELL, w: W, h: H };
