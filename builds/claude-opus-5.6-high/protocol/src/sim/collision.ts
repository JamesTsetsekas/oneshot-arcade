import { MOVE } from '../content/rules';
import type { V3 } from './math';

/** How a surface treats bullets and sight. */
export type Surface = 'hard' | 'thin' | 'crate' | 'metal' | 'glass' | 'foliage' | 'rail';

/** Penetration cost per metre of material, relative to WeaponDef.penetration. Infinity = never. */
export const PEN_COST: Record<Surface, number> = {
  hard: Infinity, thin: 1.0, crate: 0.32, metal: 3.2, glass: 0.4, foliage: 0.02, rail: 4,
};

export interface Solid {
  kind: 'box' | 'cyl';
  x: number; y: number; z: number; // centre
  hx: number; hy: number; hz: number; // half extents (cyl: hx = radius)
  yaw: number; sin: number; cos: number;
  surface: Surface;
  // --- render/bake description (ignored by collision) ---
  mat: number;
  tint: [number, number, number];
  emit?: [number, number, number];
  bevel: boolean;
  /** decorative trim: rendered and baked but not collidable; must protrude <= 4 cm */
  deco: boolean;
  /** collidable but not drawn as a plain solid (e.g. foliage volume drawn as leaves) */
  hidden: boolean;
  uvRot: boolean;
}

export interface RayHit { t: number; solid: Solid; nx: number; ny: number; nz: number }
interface Interval { tin: number; tout: number; solid: Solid; nx: number; ny: number; nz: number }

const EPS = 1e-9;

export class CollisionWorld {
  solids: Solid[];
  // broadphase grid for walking queries
  private cell = 2;
  private gx0 = 0; private gz0 = 0; private gw = 0; private gh = 0;
  private grid: Int32Array[] = [];
  private stamp: Int32Array; private stampId = 0;
  // BVH for rays
  private bmin!: Float32Array; private bmax!: Float32Array;
  private left!: Int32Array; private count!: Int32Array; private order!: Int32Array;
  private smin!: Float32Array; private smax!: Float32Array;
  private stack = new Int32Array(64);

  constructor(solids: Solid[], includeDeco = false) {
    this.solids = solids.filter((s) => includeDeco || !s.deco);
    this.stamp = new Int32Array(this.solids.length);
    this.buildBvh();
    this.buildGrid();
  }

  private buildBvh() {
    const n = this.solids.length;
    this.smin = new Float32Array(n * 3); this.smax = new Float32Array(n * 3);
    this.solids.forEach((s, i) => {
      let ex = s.hx, ez = s.kind === 'cyl' ? s.hx : s.hz;
      if (s.kind === 'box') {
        ex = Math.abs(s.hx * s.cos) + Math.abs(s.hz * s.sin);
        ez = Math.abs(s.hx * s.sin) + Math.abs(s.hz * s.cos);
      }
      this.smin.set([s.x - ex - 1e-4, s.y - s.hy - 1e-4, s.z - ez - 1e-4], i * 3);
      this.smax.set([s.x + ex + 1e-4, s.y + s.hy + 1e-4, s.z + ez + 1e-4], i * 3);
    });
    const cap = Math.max(2, n * 2);
    this.bmin = new Float32Array(cap * 3); this.bmax = new Float32Array(cap * 3);
    this.left = new Int32Array(cap); this.count = new Int32Array(cap);
    const order = Array.from({ length: n }, (_, i) => i);
    let nodes = 1;
    const build = (node: number, a: number, b: number) => {
      const mn = [Infinity, Infinity, Infinity], mx = [-Infinity, -Infinity, -Infinity];
      for (let i = a; i < b; i++) for (let k = 0; k < 3; k++) {
        mn[k] = Math.min(mn[k], this.smin[order[i] * 3 + k]); mx[k] = Math.max(mx[k], this.smax[order[i] * 3 + k]);
      }
      this.bmin.set(mn, node * 3); this.bmax.set(mx, node * 3);
      if (b - a <= 3) { this.left[node] = a; this.count[node] = b - a; return; }
      let ax = 0;
      for (let k = 1; k < 3; k++) if (mx[k] - mn[k] > mx[ax] - mn[ax]) ax = k;
      const part = order.slice(a, b).sort((p, q) => (this.smin[p * 3 + ax] + this.smax[p * 3 + ax]) - (this.smin[q * 3 + ax] + this.smax[q * 3 + ax]) || p - q);
      for (let i = a; i < b; i++) order[i] = part[i - a];
      const m = (a + b) >> 1;
      const l = nodes; nodes += 2;
      this.left[node] = l; this.count[node] = 0;
      build(l, a, m); build(l + 1, m, b);
    };
    if (n) build(0, 0, n);
    this.order = Int32Array.from(order);
  }

  private buildGrid() {
    if (!this.solids.length) return;
    let x0 = Infinity, z0 = Infinity, x1 = -Infinity, z1 = -Infinity;
    for (let i = 0; i < this.solids.length; i++) {
      x0 = Math.min(x0, this.smin[i * 3]); z0 = Math.min(z0, this.smin[i * 3 + 2]);
      x1 = Math.max(x1, this.smax[i * 3]); z1 = Math.max(z1, this.smax[i * 3 + 2]);
    }
    this.gx0 = x0; this.gz0 = z0;
    this.gw = Math.ceil((x1 - x0) / this.cell) + 1; this.gh = Math.ceil((z1 - z0) / this.cell) + 1;
    const lists: number[][] = Array.from({ length: this.gw * this.gh }, () => []);
    for (let i = 0; i < this.solids.length; i++) {
      const a = Math.floor((this.smin[i * 3] - x0) / this.cell), b = Math.floor((this.smax[i * 3] - x0) / this.cell);
      const c = Math.floor((this.smin[i * 3 + 2] - z0) / this.cell), d = Math.floor((this.smax[i * 3 + 2] - z0) / this.cell);
      for (let gz = c; gz <= d; gz++) for (let gx = a; gx <= b; gx++) lists[gz * this.gw + gx].push(i);
    }
    this.grid = lists.map((l) => Int32Array.from(l));
  }

  private near: Int32Array = new Int32Array(256);
  private nearCount = 0;
  private gather(x: number, z: number, r: number, y0: number, y1: number) {
    this.nearCount = 0;
    this.stampId++;
    const a = Math.max(0, Math.floor((x - r - this.gx0) / this.cell)), b = Math.min(this.gw - 1, Math.floor((x + r - this.gx0) / this.cell));
    const c = Math.max(0, Math.floor((z - r - this.gz0) / this.cell)), d = Math.min(this.gh - 1, Math.floor((z + r - this.gz0) / this.cell));
    for (let gz = c; gz <= d; gz++) for (let gx = a; gx <= b; gx++) {
      const l = this.grid[gz * this.gw + gx];
      for (let i = 0; i < l.length; i++) {
        const s = l[i];
        if (this.stamp[s] === this.stampId) continue;
        this.stamp[s] = this.stampId;
        if (this.smax[s * 3 + 1] < y0 || this.smin[s * 3 + 1] > y1) continue;
        if (this.nearCount < 256) this.near[this.nearCount++] = s;
      }
    }
  }

  /** Push a vertical cylinder out of solids horizontally. Solids whose top is within stepUp are ignored. */
  resolveCircle(p: V3, r: number, y: number, height: number, step: number): boolean {
    let touched = false;
    for (let iter = 0; iter < 4; iter++) {
      this.gather(p.x, p.z, r + 0.05, y, y + height);
      let moved = false;
      for (let k = 0; k < this.nearCount; k++) {
        const s = this.solids[this.near[k]];
        const top = s.y + s.hy, bot = s.y - s.hy;
        if (top <= y + step + 1e-4 || bot >= y + height - 1e-4) continue;
        const dx = p.x - s.x, dz = p.z - s.z;
        if (s.kind === 'cyl') {
          const d = Math.hypot(dx, dz), m = r + s.hx;
          if (d < m - 1e-6) {
            const n = d > 1e-6 ? 1 / d : 0;
            p.x = s.x + (n ? dx * n : 1) * m; p.z = s.z + (n ? dz * n : 0) * m;
            moved = touched = true;
          }
          continue;
        }
        const lx = dx * s.cos - dz * s.sin, lz = dx * s.sin + dz * s.cos;
        const cx = lx < -s.hx ? -s.hx : lx > s.hx ? s.hx : lx, cz = lz < -s.hz ? -s.hz : lz > s.hz ? s.hz : lz;
        let ox = lx - cx, oz = lz - cz;
        const d2 = ox * ox + oz * oz;
        if (d2 >= (r - 1e-6) * (r - 1e-6)) continue;
        let nx: number, nz: number;
        if (d2 > 1e-10) {
          const d = Math.sqrt(d2); ox /= d; oz /= d;
          nx = cx + ox * r; nz = cz + oz * r;
        } else {
          const px = s.hx - Math.abs(lx), pz = s.hz - Math.abs(lz);
          if (px < pz) { nx = (lx < 0 ? -1 : 1) * (s.hx + r); nz = lz; } else { nz = (lz < 0 ? -1 : 1) * (s.hz + r); nx = lx; }
        }
        p.x = s.x + nx * s.cos + nz * s.sin; p.z = s.z - nx * s.sin + nz * s.cos;
        moved = touched = true;
      }
      if (!moved) break;
    }
    return touched;
  }

  private overlaps(s: Solid, x: number, z: number, r: number) {
    const dx = x - s.x, dz = z - s.z;
    if (s.kind === 'cyl') return dx * dx + dz * dz < (r + s.hx) * (r + s.hx);
    const lx = Math.abs(dx * s.cos - dz * s.sin) - s.hx, lz = Math.abs(dx * s.sin + dz * s.cos) - s.hz;
    if (lx <= 0 && lz <= 0) return true;
    const ax = lx > 0 ? lx : 0, az = lz > 0 ? lz : 0;
    return ax * ax + az * az < r * r;
  }

  /** Highest support surface under a circle within [y - down, y + up]; -Infinity if none. */
  support(x: number, z: number, r: number, y: number, up: number, down: number): number {
    this.gather(x, z, r, y - down - 0.01, y + up + 0.01);
    let best = -Infinity;
    for (let k = 0; k < this.nearCount; k++) {
      const s = this.solids[this.near[k]];
      const top = s.y + s.hy;
      if (top > y + up + 1e-4 || top < y - down - 1e-4 || top <= best) continue;
      if (this.overlaps(s, x, z, r)) best = top;
    }
    return best;
  }

  /** Lowest ceiling above y for a circle; Infinity if clear up to y + reach. */
  ceiling(x: number, z: number, r: number, y: number, reach: number): number {
    this.gather(x, z, r, y, y + reach);
    let best = Infinity;
    for (let k = 0; k < this.nearCount; k++) {
      const s = this.solids[this.near[k]];
      const bot = s.y - s.hy;
      if (bot < y || bot >= best) continue;
      if (this.overlaps(s, x, z, r)) best = bot;
    }
    return best;
  }

  /** True when a standing cylinder fits with its feet at y. */
  fits(x: number, z: number, r: number, y: number, height: number, step: number): boolean {
    this.gather(x, z, r, y, y + height);
    for (let k = 0; k < this.nearCount; k++) {
      const s = this.solids[this.near[k]];
      if (s.y + s.hy <= y + step + 1e-4 || s.y - s.hy >= y + height - 1e-4) continue;
      if (this.overlaps(s, x, z, r - 1e-4)) return false;
    }
    return true;
  }

  private iv: Interval = { tin: 0, tout: 0, solid: null as unknown as Solid, nx: 0, ny: 0, nz: 0 };
  private raySolid(s: Solid, ox: number, oy: number, oz: number, dx: number, dy: number, dz: number): boolean {
    const px = ox - s.x, py = oy - s.y, pz = oz - s.z;
    let tin = -Infinity, tout = Infinity, nx = 0, ny = 0, nz = 0;
    // y slab shared by both shapes
    if (Math.abs(dy) < EPS) { if (Math.abs(py) > s.hy) return false; } else {
      const a = (-s.hy - py) / dy, b = (s.hy - py) / dy;
      const lo = a < b ? a : b, hi = a < b ? b : a;
      if (lo > tin) { tin = lo; nx = 0; nz = 0; ny = dy > 0 ? -1 : 1; }
      if (hi < tout) tout = hi;
    }
    if (s.kind === 'cyl') {
      const A = dx * dx + dz * dz, B = px * dx + pz * dz, C = px * px + pz * pz - s.hx * s.hx;
      if (A < EPS) { if (C > 0) return false; } else {
        const D = B * B - A * C;
        if (D <= 0) return false;
        const q = Math.sqrt(D), lo = (-B - q) / A, hi = (-B + q) / A;
        if (lo > tin) { tin = lo; ny = 0; nx = (px + dx * lo) / s.hx; nz = (pz + dz * lo) / s.hx; }
        if (hi < tout) tout = hi;
      }
    } else {
      const lx = px * s.cos - pz * s.sin, lz = px * s.sin + pz * s.cos;
      const ex = dx * s.cos - dz * s.sin, ez = dx * s.sin + dz * s.cos;
      if (Math.abs(ex) < EPS) { if (Math.abs(lx) > s.hx) return false; } else {
        const a = (-s.hx - lx) / ex, b = (s.hx - lx) / ex, lo = a < b ? a : b, hi = a < b ? b : a;
        if (lo > tin) { tin = lo; const q = ex > 0 ? -1 : 1; nx = q * s.cos; nz = -q * s.sin; ny = 0; }
        if (hi < tout) tout = hi;
      }
      if (Math.abs(ez) < EPS) { if (Math.abs(lz) > s.hz) return false; } else {
        const a = (-s.hz - lz) / ez, b = (s.hz - lz) / ez, lo = a < b ? a : b, hi = a < b ? b : a;
        if (lo > tin) { tin = lo; const q = ez > 0 ? -1 : 1; nx = q * s.sin; nz = q * s.cos; ny = 0; }
        if (hi < tout) tout = hi;
      }
    }
    if (tin > tout || tout < 0) return false;
    const v = this.iv;
    v.tin = tin; v.tout = tout; v.solid = s; v.nx = nx; v.ny = ny; v.nz = nz;
    return true;
  }

  private traverse(ox: number, oy: number, oz: number, dx: number, dy: number, dz: number, maxT: number, visit: () => number): void {
    if (!this.solids.length) return;
    const ix = 1 / (Math.abs(dx) < EPS ? EPS : dx), iy = 1 / (Math.abs(dy) < EPS ? EPS : dy), iz = 1 / (Math.abs(dz) < EPS ? EPS : dz);
    const st = this.stack; let sp = 0; st[sp++] = 0;
    const mn = this.bmin, mx = this.bmax;
    while (sp) {
      const n = st[--sp], q = n * 3;
      const ax = (mn[q] - ox) * ix, bx = (mx[q] - ox) * ix, ay = (mn[q + 1] - oy) * iy, by = (mx[q + 1] - oy) * iy, az = (mn[q + 2] - oz) * iz, bz = (mx[q + 2] - oz) * iz;
      const lo = Math.max(Math.min(ax, bx), Math.min(ay, by), Math.min(az, bz), 0), hi = Math.min(Math.max(ax, bx), Math.max(ay, by), Math.max(az, bz), maxT);
      if (lo > hi) continue;
      const c = this.count[n], l = this.left[n];
      if (c) {
        for (let i = l; i < l + c; i++) {
          if (this.raySolid(this.solids[this.order[i]], ox, oy, oz, dx, dy, dz) && this.iv.tin <= maxT) {
            maxT = visit();
            if (maxT < 0) return;
          }
        }
      } else { st[sp++] = l; st[sp++] = l + 1; }
    }
  }

  /** Nearest hit with tin >= 0. `skip` filters surfaces (return true to pass through). */
  raycast(ox: number, oy: number, oz: number, dx: number, dy: number, dz: number, max: number, skip?: (s: Solid) => boolean): RayHit | null {
    let best = max; let hit: RayHit | null = null;
    this.traverse(ox, oy, oz, dx, dy, dz, max, () => {
      const v = this.iv;
      if (v.tin >= 0 && v.tin < best && !(skip && skip(v.solid))) { best = v.tin; hit = { t: v.tin, solid: v.solid, nx: v.nx, ny: v.ny, nz: v.nz }; }
      return best;
    });
    return hit;
  }

  /** Any opaque blocker between two points? */
  blocked(ax: number, ay: number, az: number, bx: number, by: number, bz: number, skip: (s: Solid) => boolean = seeThrough): boolean {
    let dx = bx - ax, dy = by - ay, dz = bz - az;
    const d = Math.hypot(dx, dy, dz);
    if (d < 1e-6) return false;
    dx /= d; dy /= d; dz /= d;
    let hit = false;
    this.traverse(ax, ay, az, dx, dy, dz, d, () => {
      if (!skip(this.iv.solid)) { hit = true; return -1; }
      return d;
    });
    return hit;
  }

  /** All solid intervals along a ray, sorted by entry. */
  rayAll(ox: number, oy: number, oz: number, dx: number, dy: number, dz: number, max: number): Interval[] {
    const out: Interval[] = [];
    this.traverse(ox, oy, oz, dx, dy, dz, max, () => {
      if (this.iv.tin >= 0) out.push({ ...this.iv });
      return max;
    });
    return out.sort((a, b) => a.tin - b.tin);
  }

  /** Is a point strictly inside any solid? */
  inside(x: number, y: number, z: number, skip?: (s: Solid) => boolean): boolean {
    this.gather(x, z, 0.01, y, y);
    for (let k = 0; k < this.nearCount; k++) {
      const s = this.solids[this.near[k]];
      if (skip && skip(s)) continue;
      if (y <= s.y - s.hy + 1e-3 || y >= s.y + s.hy - 1e-3) continue;
      const dx = x - s.x, dz = z - s.z;
      if (s.kind === 'cyl') { if (dx * dx + dz * dz < (s.hx - 1e-3) ** 2) return true; continue; }
      if (Math.abs(dx * s.cos - dz * s.sin) < s.hx - 1e-3 && Math.abs(dx * s.sin + dz * s.cos) < s.hz - 1e-3) return true;
    }
    return false;
  }
}

/** Sight passes glass and thin rails; foliage blocks it. */
export const seeThrough = (s: Solid) => s.surface === 'glass' || s.surface === 'rail';

export const standHeight = (crouch: number) => MOVE.height + (MOVE.crouchHeight - MOVE.height) * crouch;

/** FNV-1a over quantised collision geometry. Client and server must agree. */
export function collisionHash(solids: Solid[]): string {
  let h = 0x811c9dc5;
  const mix = (n: number) => { h ^= n & 0xffff; h = Math.imul(h, 0x01000193); h ^= (n >> 16) & 0xffff; h = Math.imul(h, 0x01000193); };
  for (const s of solids) {
    if (s.deco) continue;
    for (const v of [s.x, s.y, s.z, s.hx, s.hy, s.hz, s.yaw]) mix(Math.round(v * 1000));
    mix(s.kind === 'box' ? 1 : 2);
    for (let i = 0; i < s.surface.length; i++) mix(s.surface.charCodeAt(i));
  }
  return (h >>> 0).toString(16).padStart(8, '0');
}
