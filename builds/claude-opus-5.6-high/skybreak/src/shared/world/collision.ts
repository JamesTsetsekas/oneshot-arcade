import type { Vec3 } from '../math';
import { HALF, Terrain, WATER_LEVEL } from './terrain';

/**
 * Collision primitives: yaw-rotated boxes whose top and bottom may be sheared along local z (ramps, stairs,
 * gabled roofs) and vertical cylinders. The server, client prediction, bots and camera all query this class.
 */
export interface Collider {
  id: number;
  cyl: boolean;
  x: number; z: number;
  y0: number; y1: number;
  hx: number; hz: number;   // half extents; hx = radius for cylinders
  cos: number; sin: number; // yaw
  yaw: number;
  slope: number;            // dy per metre of local z
  mat: number;
  soft: boolean;            // ignored by the camera (thin canopies, poles)
  noclip: boolean;          // blocks bullets/sight only
}

export interface RayHit { t: number; nx: number; ny: number; nz: number; mat: number; id: number }
export const MAT_TERRAIN = -1;
const CELL = 8;
const GN = Math.ceil((HALF * 2) / CELL);
const EPS = 1e-9;

export class CollisionWorld {
  readonly colliders: Collider[] = [];
  private cells: Int32Array[] = [];
  private stamp = new Int32Array(0);
  private mark = 0;
  constructor(readonly terrain: Terrain) {}

  build(list: Collider[]): void {
    this.colliders.length = 0;
    const buckets: number[][] = Array.from({ length: GN * GN }, () => []);
    list.forEach((c, i) => {
      c.id = i;
      this.colliders.push(c);
      const ex = c.cyl ? c.hx : Math.abs(c.cos) * c.hx + Math.abs(c.sin) * c.hz;
      const ez = c.cyl ? c.hx : Math.abs(c.sin) * c.hx + Math.abs(c.cos) * c.hz;
      const x0 = cellOf(c.x - ex - 0.8), x1 = cellOf(c.x + ex + 0.8), z0 = cellOf(c.z - ez - 0.8), z1 = cellOf(c.z + ez + 0.8);
      for (let z = z0; z <= z1; z++) for (let x = x0; x <= x1; x++) buckets[z * GN + x]!.push(i);
    });
    this.cells = buckets.map((b) => Int32Array.from(b));
    this.stamp = new Int32Array(list.length);
  }

  near(x: number, z: number): Int32Array { return this.cells[cellOf(z) * GN + cellOf(x)]!; }

  /** Highest walkable surface under (x, z) that is no higher than maxY. */
  floor(x: number, z: number, maxY: number, r = 0.22): { y: number; id: number } {
    const th = this.terrain.height(x, z);
    // Terrain is always solid: even if we are somehow under it, it is the floor.
    let y = th, id = MAT_TERRAIN;
    const cell = this.near(x, z);
    for (let k = 0; k < cell.length; k++) {
      const c = this.colliders[cell[k]!]!;
      if (c.noclip) continue;
      const dx = x - c.x, dz = z - c.z;
      let top: number;
      if (c.cyl) {
        const rr = c.hx + r;
        if (dx * dx + dz * dz > rr * rr) continue;
        top = c.y1;
      } else {
        const lx = dx * c.cos - dz * c.sin, lz = dx * c.sin + dz * c.cos;
        if (Math.abs(lx) > c.hx + r || Math.abs(lz) > c.hz + r) continue;
        top = c.y1 + (c.slope !== 0 ? c.slope * Math.max(-c.hz, Math.min(c.hz, lz)) : 0);
      }
      if (top <= maxY && top > y) { y = top; id = c.id; }
    }
    return { y, id };
  }

  /** Lowest underside above minY. */
  ceiling(x: number, z: number, minY: number, r = 0.2): number {
    let y = 1e9;
    const cell = this.near(x, z);
    for (let k = 0; k < cell.length; k++) {
      const c = this.colliders[cell[k]!]!;
      if (c.noclip) continue;
      const dx = x - c.x, dz = z - c.z;
      let bot: number;
      if (c.cyl) {
        const rr = c.hx + r;
        if (dx * dx + dz * dz > rr * rr) continue;
        bot = c.y0;
      } else {
        const lx = dx * c.cos - dz * c.sin, lz = dx * c.sin + dz * c.cos;
        if (Math.abs(lx) > c.hx + r || Math.abs(lz) > c.hz + r) continue;
        bot = c.y0 + (c.slope !== 0 ? c.slope * Math.max(-c.hz, Math.min(c.hz, lz)) : 0);
      }
      if (bot >= minY && bot < y) y = bot;
    }
    return y;
  }

  /** Push a vertical capsule out of walls. Mutates p. Returns true if anything was touched. */
  resolve(p: Vec3, r: number, h: number, step: number): boolean {
    let touched = false;
    const lo = p.y + step, hi = p.y + h;
    for (let iter = 0; iter < 3; iter++) {
      let moved = false;
      const cell = this.near(p.x, p.z);
      for (let k = 0; k < cell.length; k++) {
        const c = this.colliders[cell[k]!]!;
        if (c.noclip) continue;
        const dx = p.x - c.x, dz = p.z - c.z;
        if (c.cyl) {
          if (c.y1 <= lo || c.y0 >= hi) continue;
          const rr = c.hx + r, d2 = dx * dx + dz * dz;
          if (d2 >= rr * rr) continue;
          const d = Math.sqrt(d2);
          if (d < 1e-5) p.x += rr; else { p.x = c.x + (dx / d) * rr; p.z = c.z + (dz / d) * rr; }
          moved = touched = true;
          continue;
        }
        const lx = dx * c.cos - dz * c.sin, lz = dx * c.sin + dz * c.cos;
        const qx = lx < -c.hx ? -c.hx : lx > c.hx ? c.hx : lx;
        const qz = lz < -c.hz ? -c.hz : lz > c.hz ? c.hz : lz;
        const sh = c.slope * qz;
        if (c.y1 + sh <= lo || c.y0 + sh >= hi) continue;
        let ex = lx - qx, ez = lz - qz;
        const d2 = ex * ex + ez * ez;
        if (d2 >= r * r) continue;
        let ox: number, oz: number;
        if (d2 > EPS) {
          const d = Math.sqrt(d2), push = r - d;
          ex /= d; ez /= d;
          ox = ex * push; oz = ez * push;
        } else {
          const px = c.hx + r - Math.abs(lx), pz = c.hz + r - Math.abs(lz);
          if (px < pz) { ox = lx < 0 ? -px : px; oz = 0; } else { ox = 0; oz = lz < 0 ? -pz : pz; }
        }
        p.x += ox * c.cos + oz * c.sin;
        p.z += -ox * c.sin + oz * c.cos;
        moved = touched = true;
      }
      if (!moved) break;
    }
    return touched;
  }

  /** True when a capsule fits here without touching walls or ceilings. */
  fits(x: number, y: number, z: number, r: number, h: number): boolean {
    if (this.terrain.height(x, z) > y + 0.35) return false;
    const cell = this.near(x, z);
    for (let k = 0; k < cell.length; k++) {
      const c = this.colliders[cell[k]!]!;
      if (c.noclip) continue;
      const dx = x - c.x, dz = z - c.z;
      if (c.cyl) {
        if (c.y1 <= y + 0.12 || c.y0 >= y + h) continue;
        if (dx * dx + dz * dz < (c.hx + r) * (c.hx + r)) return false;
        continue;
      }
      const lx = dx * c.cos - dz * c.sin, lz = dx * c.sin + dz * c.cos;
      const qx = Math.max(-c.hx, Math.min(c.hx, lx)), qz = Math.max(-c.hz, Math.min(c.hz, lz));
      const sh = c.slope * qz;
      if (c.y1 + sh <= y + 0.12 || c.y0 + sh >= y + h) continue;
      if ((lx - qx) ** 2 + (lz - qz) ** 2 < r * r) return false;
    }
    return true;
  }

  /** Closest hit along a normalised ray. `inflate` turns it into an approximate sphere cast. */
  raycast(ox: number, oy: number, oz: number, dx: number, dy: number, dz: number, maxT: number, inflate = 0, camera = false, terrain = true): RayHit | null {
    let best = maxT, nx = 0, ny = 0, nz = 0, mat = -2, id = -2;
    // Boxes through a 2D DDA.
    this.mark++;
    let cx = cellOf(ox), cz = cellOf(oz);
    const stepX = dx > 0 ? 1 : -1, stepZ = dz > 0 ? 1 : -1;
    const tdx = Math.abs(dx) > EPS ? CELL / Math.abs(dx) : 1e9, tdz = Math.abs(dz) > EPS ? CELL / Math.abs(dz) : 1e9;
    let tx = Math.abs(dx) > EPS ? ((cx + (dx > 0 ? 1 : 0)) * CELL - HALF - ox) / dx : 1e9;
    let tz = Math.abs(dz) > EPS ? ((cz + (dz > 0 ? 1 : 0)) * CELL - HALF - oz) / dz : 1e9;
    let enter = 0;
    for (let guard = 0; guard < 400; guard++) {
      if (enter > best) break;
      const cell = this.cells[cz * GN + cx]!;
      for (let k = 0; k < cell.length; k++) {
        const ci = cell[k]!;
        if (this.stamp[ci] === this.mark) continue;
        this.stamp[ci] = this.mark;
        const c = this.colliders[ci]!;
        if (camera && c.soft) continue;
        const rx = ox - c.x, rz = oz - c.z;
        if (c.cyl) {
          const R = c.hx + inflate;
          const a = dx * dx + dz * dz, b = rx * dx + rz * dz, q = rx * rx + rz * rz - R * R;
          let t0 = -1e9, t1 = 1e9;
          if (a > EPS) {
            const disc = b * b - a * q;
            if (disc < 0) continue;
            const s = Math.sqrt(disc);
            t0 = (-b - s) / a; t1 = (-b + s) / a;
          } else if (q > 0) continue;
          let ta = -1e9, tb = 1e9;
          if (Math.abs(dy) > EPS) {
            ta = (c.y0 - inflate - oy) / dy; tb = (c.y1 + inflate - oy) / dy;
            if (ta > tb) { const w = ta; ta = tb; tb = w; }
          } else if (oy < c.y0 - inflate || oy > c.y1 + inflate) continue;
          const t = Math.max(t0, ta);
          if (t < 0 || t > Math.min(t1, tb) || t >= best) continue;
          best = t; mat = c.mat; id = ci;
          if (ta > t0) { nx = 0; ny = dy > 0 ? -1 : 1; nz = 0; } else { nx = (rx + dx * t) / R; ny = 0; nz = (rz + dz * t) / R; }
          continue;
        }
        const lx = rx * c.cos - rz * c.sin, lz = rx * c.sin + rz * c.cos;
        const ldx = dx * c.cos - dz * c.sin, ldz = dx * c.sin + dz * c.cos;
        const ly = oy - c.slope * lz, ldy = dy - c.slope * ldz; // shear so the box is axis aligned
        let t0 = -1e9, t1 = 1e9, axis = 0;
        const hx = c.hx + inflate, hz = c.hz + inflate, y0 = c.y0 - inflate, y1 = c.y1 + inflate;
        if (Math.abs(ldx) > EPS) {
          let a = (-hx - lx) / ldx, b = (hx - lx) / ldx;
          if (a > b) { const w = a; a = b; b = w; }
          if (a > t0) { t0 = a; axis = 0; }
          if (b < t1) t1 = b;
        } else if (lx < -hx || lx > hx) continue;
        if (Math.abs(ldz) > EPS) {
          let a = (-hz - lz) / ldz, b = (hz - lz) / ldz;
          if (a > b) { const w = a; a = b; b = w; }
          if (a > t0) { t0 = a; axis = 2; }
          if (b < t1) t1 = b;
        } else if (lz < -hz || lz > hz) continue;
        if (Math.abs(ldy) > EPS) {
          let a = (y0 - ly) / ldy, b = (y1 - ly) / ldy;
          if (a > b) { const w = a; a = b; b = w; }
          if (a > t0) { t0 = a; axis = 1; }
          if (b < t1) t1 = b;
        } else if (ly < y0 || ly > y1) continue;
        if (t0 > t1 || t0 < 0 || t0 >= best) continue;
        best = t0; mat = c.mat; id = ci;
        if (axis === 0) { const s = ldx > 0 ? -1 : 1; nx = s * c.cos; ny = 0; nz = -s * c.sin; }
        else if (axis === 2) { const s = ldz > 0 ? -1 : 1; nx = s * c.sin; ny = 0; nz = s * c.cos; }
        else {
          const s = ldy > 0 ? -1 : 1, l = Math.hypot(1, c.slope);
          nx = (-c.slope * c.sin * s) / l; ny = s / l; nz = (-c.slope * c.cos * s) / l;
        }
      }
      if (tx < tz) { enter = tx; tx += tdx; cx += stepX; } else { enter = tz; tz += tdz; cz += stepZ; }
      if (cx < 0 || cz < 0 || cx >= GN || cz >= GN) break;
    }
    // Terrain by marching, then bisection.
    const tr = this.terrain;
    if (!terrain) return mat === -2 ? null : { t: best, nx, ny, nz, mat, id };
    if (oy > 75 && dy >= 0) return mat === -2 ? null : { t: best, nx, ny, nz, mat, id };
    let prev = 0;
    let prevD = oy - inflate - tr.height(ox, oz);
    let t = 0;
    while (t < best) {
      const stepT = Math.max(0.9, Math.min(8, prevD * 0.45));
      t = Math.min(best, t + stepT);
      const y = oy + dy * t;
      if (y > 78 && dy >= 0) break;
      const d = y - inflate - tr.height(ox + dx * t, oz + dz * t);
      if (d < 0) {
        if (prevD < 0) { prev = 0; t = 0; }
        let a = prev, b = t;
        for (let i = 0; i < 8; i++) {
          const m = (a + b) / 2;
          if (oy + dy * m - inflate - tr.height(ox + dx * m, oz + dz * m) < 0) b = m; else a = m;
        }
        const n = tr.normal(ox + dx * a, oz + dz * a, 0.8);
        return { t: a, nx: n.x, ny: n.y, nz: n.z, mat: MAT_TERRAIN, id: MAT_TERRAIN };
      }
      prev = t; prevD = d;
      if (t >= best) break;
    }
    return mat === -2 ? null : { t: best, nx, ny, nz, mat, id };
  }

  /** Line of sight between two points, ignoring actors. */
  clear(ax: number, ay: number, az: number, bx: number, by: number, bz: number): boolean {
    const dx = bx - ax, dy = by - ay, dz = bz - az;
    const l = Math.hypot(dx, dy, dz);
    if (l < 0.01) return true;
    return this.raycast(ax, ay, az, dx / l, dy / l, dz / l, l - 0.05) === null;
  }

  waterDepth(x: number, z: number): number { return WATER_LEVEL - this.terrain.height(x, z); }

  /** Stable fingerprint, compared between client and server at join. */
  hash(): number {
    let h = 2166136261;
    const mix = (v: number): void => { h ^= Math.round(v * 64) | 0; h = Math.imul(h, 16777619); };
    for (let i = 0; i < this.terrain.h.length; i += 7) mix(this.terrain.h[i]!);
    for (const c of this.colliders) { mix(c.x); mix(c.z); mix(c.y0); mix(c.y1); mix(c.hx); mix(c.hz); mix(c.yaw); mix(c.slope); }
    return h >>> 0;
  }
}

function cellOf(v: number): number {
  const c = Math.floor((v + HALF) / CELL);
  return c < 0 ? 0 : c >= GN ? GN - 1 : c;
}
