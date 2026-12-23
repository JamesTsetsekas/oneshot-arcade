import type { World } from './layout';
import { GRID_N, HALF, WATER_LEVEL } from './terrain';

/** Two-level navigation: a 0.8 m walkability grid plus an 8 m route graph built over it. */
export const NAV_CELL = 0.8;
export const NAV_N = Math.round((HALF * 2) / NAV_CELL);
const COARSE = 10; // fine cells per coarse cell
export const CN = NAV_N / COARSE;
export const F_BLOCK = 1, F_WATER = 2, F_SLAB = 4, F_HEAT = 8, F_REACH = 16;
const H_SCALE = 50;
const WIN = 104; // local search window, cells

export interface NavPoint { x: number; y: number; z: number }
const DIRS: readonly (readonly [number, number])[] = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]];

export const cellX = (v: number): number => Math.max(0, Math.min(NAV_N - 1, Math.floor((v + HALF) / NAV_CELL)));
export const cellPos = (c: number): number => (c + 0.5) * NAV_CELL - HALF;

class Heap {
  private k: Float64Array; private v: Int32Array; n = 0;
  constructor(cap: number) { this.k = new Float64Array(cap); this.v = new Int32Array(cap); }
  clear(): void { this.n = 0; }
  push(key: number, val: number): void {
    if (this.n >= this.k.length) return;
    let i = this.n++;
    while (i > 0) { const p = (i - 1) >> 1; if (this.k[p]! <= key) break; this.k[i] = this.k[p]!; this.v[i] = this.v[p]!; i = p; }
    this.k[i] = key; this.v[i] = val;
  }
  pop(): number {
    const out = this.v[0]!, key = this.k[--this.n]!, val = this.v[this.n]!;
    let i = 0;
    for (;;) {
      let c = i * 2 + 1;
      if (c >= this.n) break;
      if (c + 1 < this.n && this.k[c + 1]! < this.k[c]!) c++;
      if (this.k[c]! >= key) break;
      this.k[i] = this.k[c]!; this.v[i] = this.v[c]!; i = c;
    }
    this.k[i] = key; this.v[i] = val;
    return out;
  }
}

export class NavGrid {
  readonly flags = new Uint8Array(NAV_N * NAV_N);
  readonly h = new Int16Array(NAV_N * NAV_N);
  private rep = new Int32Array(CN * CN).fill(-1);
  private edge = new Float32Array(CN * CN * 8).fill(-1);
  private g = new Float32Array(WIN * WIN);
  private from = new Int32Array(WIN * WIN);
  private heap = new Heap(WIN * WIN * 8);
  private cg = new Float32Array(CN * CN);
  private cf = new Int32Array(CN * CN);

  constructor(world: World) {
    const { terrain, col, layout } = world;
    const n = NAV_N;
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
      const h = terrain.height(cellPos(i), cellPos(j)), k = j * n + i;
      this.h[k] = h * H_SCALE;
      if (h < WATER_LEVEL - 9) this.flags[k] = F_BLOCK; else if (h < WATER_LEVEL - 0.9) this.flags[k] = F_WATER;
    }
    const each = (c: (typeof col.colliders)[number], grow: number, fn: (k: number, topAt: number, botAt: number) => void): void => {
      const ex = (c.cyl ? c.hx : Math.abs(c.cos) * c.hx + Math.abs(c.sin) * c.hz) + grow, ez = (c.cyl ? c.hx : Math.abs(c.sin) * c.hx + Math.abs(c.cos) * c.hz) + grow;
      for (let j = cellX(c.z - ez); j <= cellX(c.z + ez); j++) for (let i = cellX(c.x - ex); i <= cellX(c.x + ex); i++) {
        const dx = cellPos(i) - c.x, dz = cellPos(j) - c.z;
        let lz = 0;
        if (c.cyl) { if (Math.hypot(dx, dz) > c.hx + grow) continue; } else {
          const lx = dx * c.cos - dz * c.sin; lz = dx * c.sin + dz * c.cos;
          const qx = Math.max(0, Math.abs(lx) - c.hx), qz = Math.max(0, Math.abs(lz) - c.hz);
          if (qx * qx + qz * qz > grow * grow) continue;
          lz = Math.max(-c.hz, Math.min(c.hz, lz));
        }
        fn(j * n + i, c.y1 + c.slope * lz, c.y0 + c.slope * lz);
      }
    };
    // Ground floors become walkable surface when they sit within a step of the terrain (or a slab below).
    const slabs = col.colliders.filter((c) => !c.cyl && c.hx > 0.7 && c.hz > 0.7).sort((a, b) => a.y1 - b.y1);
    for (const c of slabs) each(c, 0, (k, top) => {
      const g = this.h[k]! / H_SCALE;
      if (top > g && top - g < (c.slope !== 0 ? 1.7 : 0.55)) { this.h[k] = top * H_SCALE; this.flags[k] = (this.flags[k]! | F_SLAB) & ~F_WATER; }
    });
    for (const c of col.colliders) each(c, 0.32, (k, top, bot) => {
      const g = this.h[k]! / H_SCALE;
      if (bot < g + 1.75 && top > g + 0.5) this.flags[k]! |= F_BLOCK;
    });
    for (const hz of layout.hazards) {
      const c = Math.cos(hz.yaw), s = Math.sin(hz.yaw), ex = Math.max(hz.hx, hz.hz) + 1;
      for (let j = cellX(hz.z - ex); j <= cellX(hz.z + ex); j++) for (let i = cellX(hz.x - ex); i <= cellX(hz.x + ex); i++) {
        const dx = cellPos(i) - hz.x, dz = cellPos(j) - hz.z, k = j * n + i;
        if (Math.abs(dx * c - dz * s) < hz.hx + 0.5 && Math.abs(dx * s + dz * c) < hz.hz && this.h[k]! / H_SCALE < hz.y) this.flags[k]! |= F_HEAT;
      }
    }
    this.flood(20, 38);
    this.buildCoarse();
  }

  private passable(a: number, b: number): boolean {
    if (this.flags[b]! & F_BLOCK) return false;
    const dh = (this.h[b]! - this.h[a]!) / H_SCALE;
    const lim = (this.flags[a]! | this.flags[b]!) & F_SLAB ? 0.6 : 0.95;
    return dh < lim && dh > -2.2;
  }

  /** Mark every cell that can be reached from, and can return to, the island centre. */
  private flood(x: number, z: number): void {
    const n = NAV_N, q = new Int32Array(n * n);
    let head = 0, tail = 0;
    const s = this.nearestFree(x, z, 20, false);
    if (s < 0) return;
    this.flags[s]! |= F_REACH; q[tail++] = s;
    while (head < tail) {
      const k = q[head++]!, i = k % n, j = (k / n) | 0;
      for (let d = 0; d < 4; d++) {
        const ni = i + DIRS[d]![0], nj = j + DIRS[d]![1];
        if (ni < 0 || nj < 0 || ni >= n || nj >= n) continue;
        const m = nj * n + ni;
        if (this.flags[m]! & F_REACH || !this.passable(k, m) || !this.passable(m, k)) continue;
        this.flags[m]! |= F_REACH; q[tail++] = m;
      }
    }
  }

  nearestFree(x: number, z: number, maxR: number, reach = true): number {
    const ci = cellX(x), cj = cellX(z);
    for (let r = 0; r <= maxR; r++) {
      let best = -1, bd = 1e9;
      for (let j = -r; j <= r; j++) for (let i = -r; i <= r; i += Math.abs(j) === r ? 1 : Math.max(1, 2 * r)) {
        const a = ci + i, b = cj + j;
        if (a < 0 || b < 0 || a >= NAV_N || b >= NAV_N) continue;
        const k = b * NAV_N + a, f = this.flags[k]!;
        if (f & F_BLOCK || (reach && !(f & F_REACH))) continue;
        const d = i * i + j * j;
        if (d < bd) { bd = d; best = k; }
      }
      if (best >= 0) return best;
    }
    return -1;
  }

  reachable(x: number, z: number): boolean { return (this.flags[cellX(z) * NAV_N + cellX(x)]! & F_REACH) !== 0; }
  heightAt(x: number, z: number): number { return this.h[cellX(z) * NAV_N + cellX(x)]! / H_SCALE; }
  point(k: number): NavPoint { return { x: cellPos(k % NAV_N), y: this.h[k]! / H_SCALE, z: cellPos((k / NAV_N) | 0) }; }

  private buildCoarse(): void {
    for (let cj = 0; cj < CN; cj++) for (let ci = 0; ci < CN; ci++) {
      let best = -1, bd = 1e9;
      for (let j = 0; j < COARSE; j++) for (let i = 0; i < COARSE; i++) {
        const k = (cj * COARSE + j) * NAV_N + ci * COARSE + i;
        if (!(this.flags[k]! & F_REACH)) continue;
        const d = (i - 4.5) ** 2 + (j - 4.5) ** 2 + (this.flags[k]! & (F_WATER | F_HEAT) ? 60 : 0);
        if (d < bd) { bd = d; best = k; }
      }
      this.rep[cj * CN + ci] = best;
    }
    for (let cj = 0; cj < CN; cj++) for (let ci = 0; ci < CN; ci++) {
      const a = cj * CN + ci;
      if (this.rep[a]! < 0) continue;
      for (const d of [0, 2, 4, 5]) {
        const ni = ci + DIRS[d]![0], nj = cj + DIRS[d]![1];
        if (ni < 0 || nj < 0 || ni >= CN || nj >= CN) continue;
        const b = nj * CN + ni;
        if (this.rep[b]! < 0) continue;
        // Straight walkable lines are common; only search when they fail.
        const ka = this.rep[a]!, kb = this.rep[b]!;
        let cost = this.lineCost(ka, kb);
        if (cost < 0) { const p = this.fine(ka, kb, 30, 700); cost = p ? this.lastCost : -1; }
        const inv = d === 0 ? 1 : d === 2 ? 3 : d === 4 ? 7 : 6;
        this.edge[a * 8 + d] = cost; this.edge[b * 8 + inv] = cost;
      }
    }
  }

  private cellCost(k: number): number { const f = this.flags[k]!; return f & F_HEAT ? 14 : f & F_WATER ? 2.6 : 1; }

  /** Cost of walking a straight line between cells, or -1 when blocked. */
  lineCost(a: number, b: number): number {
    const x0 = a % NAV_N, z0 = (a / NAV_N) | 0, x1 = b % NAV_N, z1 = (b / NAV_N) | 0;
    const n = Math.max(Math.abs(x1 - x0), Math.abs(z1 - z0));
    if (n === 0) return 0;
    const step = Math.hypot(x1 - x0, z1 - z0) / n;
    let prev = a, cost = 0;
    for (let i = 1; i <= n; i++) {
      const x = Math.round(x0 + ((x1 - x0) * i) / n), z = Math.round(z0 + ((z1 - z0) * i) / n), k = z * NAV_N + x;
      if (!this.passable(prev, k)) return -1;
      // Diagonal steps must not clip corners.
      const px = prev % NAV_N, pz = (prev / NAV_N) | 0;
      if (px !== x && pz !== z && (this.flags[pz * NAV_N + x]! & F_BLOCK || this.flags[z * NAV_N + px]! & F_BLOCK)) return -1;
      cost += step * this.cellCost(k); prev = k;
    }
    return cost;
  }

  private lastCost = 0;
  /** Bounded local A*. Returns fine cells from start to goal. */
  private fine(start: number, goal: number, win: number, budget: number): number[] | null {
    const sx = start % NAV_N, sz = (start / NAV_N) | 0, gx = goal % NAV_N, gz = (goal / NAV_N) | 0;
    const w = Math.min(WIN, win), ox = Math.round((sx + gx) / 2 - w / 2), oz = Math.round((sz + gz) / 2 - w / 2);
    const inside = (x: number, z: number): boolean => x >= ox && z >= oz && x < ox + w && z < oz + w && x >= 0 && z >= 0 && x < NAV_N && z < NAV_N;
    if (!inside(sx, sz) || !inside(gx, gz)) return null;
    this.g.fill(1e9, 0, w * w); this.heap.clear();
    const hDist = (x: number, z: number): number => { const a = Math.abs(x - gx), b = Math.abs(z - gz); return a > b ? a + 0.414 * b : b + 0.414 * a; };
    const s = (sz - oz) * w + (sx - ox), t = (gz - oz) * w + (gx - ox);
    this.g[s] = 0; this.from[s] = -1; this.heap.push(hDist(sx, sz), s);
    let it = 0;
    while (this.heap.n > 0 && it++ < budget) {
      const c = this.heap.pop();
      if (c === t) {
        this.lastCost = this.g[t]!;
        const out: number[] = [];
        for (let k = t; k >= 0; k = this.from[k]!) out.push((((k / w) | 0) + oz) * NAV_N + (k % w) + ox);
        return out.reverse();
      }
      const x = (c % w) + ox, z = ((c / w) | 0) + oz, wk = z * NAV_N + x, gc = this.g[c]!;
      for (let d = 0; d < 8; d++) {
        const nx = x + DIRS[d]![0], nz = z + DIRS[d]![1];
        if (!inside(nx, nz)) continue;
        const nk = nz * NAV_N + nx;
        if (!this.passable(wk, nk)) continue;
        if (d > 3 && (this.flags[z * NAV_N + nx]! & F_BLOCK || this.flags[nz * NAV_N + x]! & F_BLOCK)) continue;
        const nc = (nz - oz) * w + (nx - ox);
        const ng = gc + (d > 3 ? 1.414 : 1) * this.cellCost(nk);
        if (ng < this.g[nc]! - 1e-4) { this.g[nc] = ng; this.from[nc] = c; this.heap.push(ng + hDist(nx, nz), nc); }
      }
    }
    return null;
  }

  /** Coarse route as world points. `avoid` adds cost, e.g. for storm or known fights. */
  route(ax: number, az: number, bx: number, bz: number, avoid?: (x: number, z: number) => number): NavPoint[] | null {
    const cc = (v: number): number => Math.max(0, Math.min(CN - 1, Math.floor((v + HALF) / (NAV_CELL * COARSE))));
    const pickRep = (x: number, z: number): number => {
      const i = cc(x), j = cc(z);
      for (let r = 0; r < 6; r++) for (let b = -r; b <= r; b++) for (let a = -r; a <= r; a++) {
        if (Math.max(Math.abs(a), Math.abs(b)) !== r) continue;
        const ii = i + a, jj = j + b;
        if (ii >= 0 && jj >= 0 && ii < CN && jj < CN && this.rep[jj * CN + ii]! >= 0) return jj * CN + ii;
      }
      return -1;
    };
    const s = pickRep(ax, az), t = pickRep(bx, bz);
    if (s < 0 || t < 0) return null;
    this.cg.fill(1e9); this.heap.clear();
    const tx = t % CN, tz = (t / CN) | 0;
    const hd = (k: number): number => Math.hypot((k % CN) - tx, ((k / CN) | 0) - tz) * COARSE;
    this.cg[s] = 0; this.cf[s] = -1; this.heap.push(hd(s), s);
    while (this.heap.n > 0) {
      const c = this.heap.pop();
      if (c === t) {
        const out: NavPoint[] = [];
        for (let k = t; k >= 0; k = this.cf[k]!) out.push(this.point(this.rep[k]!));
        return out.reverse();
      }
      const gc = this.cg[c]!;
      for (let d = 0; d < 8; d++) {
        const e = this.edge[c * 8 + d]!;
        if (e < 0) continue;
        const m = c + DIRS[d]![0] + DIRS[d]![1] * CN;
        let add = 0;
        if (avoid) { const p = this.rep[m]!; add = avoid(cellPos(p % NAV_N), cellPos((p / NAV_N) | 0)) * COARSE; }
        const ng = gc + e + add;
        if (ng < this.cg[m]! - 1e-3) { this.cg[m] = ng; this.cf[m] = c; this.heap.push(ng + hd(m), m); }
      }
    }
    return null;
  }

  /** Detailed path for a short leg (up to ~70 m), string-pulled. */
  local(ax: number, az: number, bx: number, bz: number): NavPoint[] | null {
    const s = this.nearestFree(ax, az, 5, false), t = this.nearestFree(bx, bz, 5, false);
    if (s < 0 || t < 0) return null;
    if (this.lineCost(s, t) >= 0 && !(this.flags[t]! & F_HEAT)) return [this.point(t)];
    const cells = this.fine(s, t, WIN, 7000);
    if (!cells) return null;
    const out: NavPoint[] = [];
    let i = 0;
    while (i < cells.length - 1) {
      let j = Math.min(cells.length - 1, i + 40);
      while (j > i + 1 && this.pullCost(cells[i]!, cells[j]!, j - i) === false) j -= Math.max(1, (j - i) >> 2);
      out.push(this.point(cells[j]!)); i = j;
    }
    return out;
  }
  private pullCost(a: number, b: number, n: number): boolean { const c = this.lineCost(a, b); return c >= 0 && c <= n * 1.5; }

  isWater(x: number, z: number): boolean { return (this.flags[cellX(z) * NAV_N + cellX(x)]! & F_WATER) !== 0; }
}
export { GRID_N };
