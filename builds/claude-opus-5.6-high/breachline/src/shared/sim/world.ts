/**
 * Static collision world. Primitives are vertical prisms: yaw-rotated boxes, linear ramps and
 * upright cylinders, held in a uniform XZ grid. Pure TypeScript and allocation-free in queries, so the
 * browser client, the in-page practice server and the Node server run bit-identical code.
 */
export type MatId =
  | 'concrete' | 'asphalt' | 'panel' | 'interior' | 'floor' | 'ceiling' | 'steel' | 'corrugated' | 'orange' | 'grating'
  | 'rock' | 'gravel' | 'roof' | 'glass' | 'plating' | 'tunnel' | 'sheet' | 'crate' | 'clip' | 'foliage';

/** Penetration energy consumed per metre of material, plus the audio/VFX surface family. */
export const MATERIALS: Record<MatId, { pen: number; surf: Surface }> = {
  concrete: { pen: 30, surf: 'stone' }, asphalt: { pen: 99, surf: 'stone' }, panel: { pen: 6, surf: 'metal' }, interior: { pen: 2.6, surf: 'plaster' },
  floor: { pen: 99, surf: 'stone' }, ceiling: { pen: 8, surf: 'plaster' }, steel: { pen: 40, surf: 'metal' }, corrugated: { pen: 5, surf: 'metal' },
  orange: { pen: 12, surf: 'metal' }, grating: { pen: 1.5, surf: 'metal' }, rock: { pen: 99, surf: 'stone' }, gravel: { pen: 99, surf: 'dirt' },
  roof: { pen: 20, surf: 'stone' }, glass: { pen: 1, surf: 'glass' }, plating: { pen: 30, surf: 'metal' }, tunnel: { pen: 99, surf: 'stone' },
  sheet: { pen: 5, surf: 'metal' }, crate: { pen: 0.75, surf: 'wood' }, clip: { pen: 0, surf: 'stone' }, foliage: { pen: 0, surf: 'dirt' },
};
export type Surface = 'stone' | 'metal' | 'plaster' | 'glass' | 'wood' | 'dirt' | 'flesh';
export const SURFACES: readonly Surface[] = ['stone', 'metal', 'plaster', 'glass', 'wood', 'dirt', 'flesh'];

export interface Prim {
  k: 'box' | 'ramp' | 'cyl';
  x: number; z: number; hx: number; hz: number; y0: number; y1: number; yaw: number;
  /** Ramp only: top height at local -Z edge. y1 is the height at local +Z. */
  lo: number;
  mat: MatId;
  /** Blocks players / bullets+sight. */
  solid: boolean; shot: boolean;
  /** Drawn by the generic world mesher (props bring their own mesh). */
  vis: boolean;
  /** Breakable pane index, or -1. */
  pane: number;
  stairs?: boolean;
  floorMat?: MatId;
}

export interface RayHit { hit: boolean; t: number; nx: number; ny: number; nz: number; prim: number; exit: number }
export const newHit = (): RayHit => ({ hit: false, t: 0, nx: 0, ny: 1, nz: 0, prim: -1, exit: 0 });

const CELL = 4, ORG = 64, DIM = 32;
export const NO_GROUND = -999;

export class World {
  readonly cells: Int32Array[] = [];
  readonly cos: Float64Array; readonly sin: Float64Array;
  private readonly stamp: Int32Array; private stampId = 0;
  readonly broken: Uint8Array;
  readonly paneCount: number;
  groundPrim = -1;
  private tn = 0; private tx = 0; private nX = 0; private nY = 0; private nZ = 0;

  constructor(readonly prims: readonly Prim[]) {
    const n = prims.length;
    this.cos = new Float64Array(n); this.sin = new Float64Array(n); this.stamp = new Int32Array(n);
    const lists: number[][] = Array.from({ length: DIM * DIM }, () => []);
    let panes = 0;
    prims.forEach((p, i) => {
      this.cos[i] = Math.cos(p.yaw); this.sin[i] = Math.sin(p.yaw);
      if (p.pane >= 0) panes = Math.max(panes, p.pane + 1);
      const c = Math.abs(this.cos[i]!), s = Math.abs(this.sin[i]!);
      const ex = p.k === 'cyl' ? p.hx : p.hx * c + p.hz * s, ez = p.k === 'cyl' ? p.hx : p.hx * s + p.hz * c;
      const m = 0.5;
      for (let cz = cellOf(p.z - ez - m); cz <= cellOf(p.z + ez + m); cz++)
        for (let cx = cellOf(p.x - ex - m); cx <= cellOf(p.x + ex + m); cx++) lists[cz * DIM + cx]!.push(i);
    });
    this.cells = lists.map((l) => Int32Array.from(l));
    this.paneCount = panes; this.broken = new Uint8Array(panes);
  }

  private active(p: Prim) { return p.pane < 0 || this.broken[p.pane] === 0; }

  /** Top height of a primitive at the point of it closest to (x,z); records nothing. */
  topAt(i: number, x: number, z: number): number {
    const p = this.prims[i]!;
    if (p.k !== 'ramp') return p.y1;
    const dx = x - p.x, dz = z - p.z;
    let lz = dx * this.sin[i]! + dz * this.cos[i]!;
    lz = lz < -p.hz ? -p.hz : lz > p.hz ? p.hz : lz;
    return p.lo + (p.y1 - p.lo) * ((lz + p.hz) / (2 * p.hz));
  }

  /** Highest walkable surface under a small disc, no higher than maxY. Sets groundPrim. */
  groundHeight(x: number, z: number, maxY: number, r = 0.22): number {
    let best = NO_GROUND; this.groundPrim = -1;
    const list = this.cells[cellOf(z) * DIM + cellOf(x)]!;
    for (let q = 0; q < list.length; q++) {
      const i = list[q]!, p = this.prims[i]!;
      if (!p.solid || p.y0 > maxY || !this.active(p)) continue;
      const dx = x - p.x, dz = z - p.z;
      if (p.k === 'cyl') { if (dx * dx + dz * dz > (p.hx + r) * (p.hx + r)) continue; }
      else {
        const lx = dx * this.cos[i]! - dz * this.sin[i]!, lz = dx * this.sin[i]! + dz * this.cos[i]!;
        const ox = Math.max(0, Math.abs(lx) - p.hx), oz = Math.max(0, Math.abs(lz) - p.hz);
        if (ox * ox + oz * oz > r * r) continue;
      }
      const top = this.topAt(i, x, z);
      if (top <= maxY && top > best) { best = top; this.groundPrim = i; }
    }
    return best;
  }

  /** Lowest ceiling above fromY within a disc. */
  ceilingHeight(x: number, z: number, fromY: number, r = 0.26): number {
    let best = 1e9;
    const list = this.cells[cellOf(z) * DIM + cellOf(x)]!;
    for (let q = 0; q < list.length; q++) {
      const i = list[q]!, p = this.prims[i]!;
      if (!p.solid || p.y0 < fromY || p.y0 >= best || !this.active(p)) continue;
      const dx = x - p.x, dz = z - p.z;
      if (p.k === 'cyl') { if (dx * dx + dz * dz > (p.hx + r) * (p.hx + r)) continue; }
      else {
        const lx = dx * this.cos[i]! - dz * this.sin[i]!, lz = dx * this.sin[i]! + dz * this.cos[i]!;
        const ox = Math.max(0, Math.abs(lx) - p.hx), oz = Math.max(0, Math.abs(lz) - p.hz);
        if (ox * ox + oz * oz > r * r) continue;
      }
      best = p.y0;
    }
    return best;
  }

  /**
   * Pushes an upright cylinder (feet..head, radius r) out of walls. `pos` is mutated.
   * Returns true if anything was touched; the accumulated push normal is written to out.
   */
  resolve(pos: { x: number; z: number }, yLow: number, yHigh: number, r: number, vel: { vx: number; vz: number } | null): boolean {
    let touched = false;
    for (let iter = 0; iter < 4; iter++) {
      let moved = false;
      const list = this.cells[cellOf(pos.z) * DIM + cellOf(pos.x)]!;
      for (let q = 0; q < list.length; q++) {
        const i = list[q]!, p = this.prims[i]!;
        if (!p.solid || p.y0 >= yHigh || p.y1 <= yLow || !this.active(p)) continue;
        const dx = pos.x - p.x, dz = pos.z - p.z;
        let nx: number, nz: number, d: number;
        if (p.k === 'cyl') {
          const l = Math.hypot(dx, dz);
          if (l >= p.hx + r) continue;
          nx = l > 1e-6 ? dx / l : 1; nz = l > 1e-6 ? dz / l : 0; d = p.hx + r - l;
        } else {
          const c = this.cos[i]!, s = this.sin[i]!;
          const lx = dx * c - dz * s, lz = dx * s + dz * c;
          const qx = lx < -p.hx ? -p.hx : lx > p.hx ? p.hx : lx, qz = lz < -p.hz ? -p.hz : lz > p.hz ? p.hz : lz;
          let ex = lx - qx, ez = lz - qz; const l2 = ex * ex + ez * ez;
          if (l2 >= r * r) continue;
          if (p.k === 'ramp' && this.topAt(i, pos.x, pos.z) <= yLow + 0.02) continue;
          if (l2 > 1e-12) { const l = Math.sqrt(l2); ex /= l; ez /= l; d = r - l; }
          else {
            const px = p.hx - Math.abs(lx), pz = p.hz - Math.abs(lz);
            if (px < pz) { ex = lx < 0 ? -1 : 1; ez = 0; d = px + r; } else { ex = 0; ez = lz < 0 ? -1 : 1; d = pz + r; }
          }
          nx = ex * c + ez * s; nz = -ex * s + ez * c;
        }
        pos.x += nx * (d + 1e-5); pos.z += nz * (d + 1e-5); moved = touched = true;
        if (vel) { const vn = vel.vx * nx + vel.vz * nz; if (vn < 0) { vel.vx -= vn * nx; vel.vz -= vn * nz; } }
      }
      if (!moved) break;
    }
    return touched;
  }

  /** True if an upright cylinder overlaps any solid. */
  blocked(x: number, z: number, yLow: number, yHigh: number, r: number): boolean {
    const list = this.cells[cellOf(z) * DIM + cellOf(x)]!;
    for (let q = 0; q < list.length; q++) {
      const i = list[q]!, p = this.prims[i]!;
      if (!p.solid || p.y0 >= yHigh || p.y1 <= yLow || !this.active(p)) continue;
      const dx = x - p.x, dz = z - p.z;
      if (p.k === 'cyl') { if (dx * dx + dz * dz < (p.hx + r) * (p.hx + r)) return true; continue; }
      const lx = dx * this.cos[i]! - dz * this.sin[i]!, lz = dx * this.sin[i]! + dz * this.cos[i]!;
      const ox = Math.max(0, Math.abs(lx) - p.hx), oz = Math.max(0, Math.abs(lz) - p.hz);
      if (ox * ox + oz * oz < r * r && !(p.k === 'ramp' && this.topAt(i, x, z) <= yLow + 0.02)) return true;
    }
    return false;
  }

  /** Ray vs one primitive. Fills tn/tx and normal; returns entry within (0,max). */
  private test(i: number, ox: number, oy: number, oz: number, dx: number, dy: number, dz: number, max: number): boolean {
    const p = this.prims[i]!;
    let tn = -1e9, tx = 1e9, nx = 0, ny = 0, nz = 0;
    const rx = ox - p.x, rz = oz - p.z;
    if (p.k !== 'ramp') {
      if (Math.abs(dy) < 1e-9) { if (oy < p.y0 || oy > p.y1) return false; }
      else {
        let a = (p.y0 - oy) / dy, b = (p.y1 - oy) / dy, s = -1;
        if (a > b) { const t = a; a = b; b = t; s = 1; }
        tn = a; ny = s; tx = b;
      }
    }
    if (p.k === 'cyl') {
      const A = dx * dx + dz * dz, B = rx * dx + rz * dz, C = rx * rx + rz * rz - p.hx * p.hx;
      if (A < 1e-12) { if (C > 0) return false; }
      else {
        const D = B * B - A * C; if (D < 0) return false;
        const q = Math.sqrt(D), a = (-B - q) / A, b = (-B + q) / A;
        if (a > tn) { tn = a; nx = (rx + dx * a) / p.hx; nz = (rz + dz * a) / p.hx; ny = 0; }
        if (b < tx) tx = b;
      }
    } else {
      const c = this.cos[i]!, s = this.sin[i]!;
      const lx = rx * c - rz * s, lz = rx * s + rz * c, ex = dx * c - dz * s, ez = dx * s + dz * c;
      let lnx = 0, lnz = 0;
      if (Math.abs(ex) < 1e-9) { if (Math.abs(lx) > p.hx) return false; }
      else {
        const inv = 1 / ex; let a = (-p.hx - lx) * inv, b = (p.hx - lx) * inv, g = -1;
        if (a > b) { const t = a; a = b; b = t; g = 1; }
        if (a > tn) { tn = a; lnx = g; lnz = 0; ny = 0; } if (b < tx) tx = b;
      }
      if (Math.abs(ez) < 1e-9) { if (Math.abs(lz) > p.hz) return false; }
      else {
        const inv = 1 / ez; let a = (-p.hz - lz) * inv, b = (p.hz - lz) * inv, g = -1;
        if (a > b) { const t = a; a = b; b = t; g = 1; }
        if (a > tn) { tn = a; lnz = g; lnx = 0; ny = 0; } if (b < tx) tx = b;
      }
      if (p.k === 'ramp') {
        if (Math.abs(dy) < 1e-9) { if (oy < p.y0) return false; }
        else {
          const a = (p.y0 - oy) / dy;
          if (dy > 0) { if (a > tn) { tn = a; lnx = lnz = 0; ny = -1; } } else if (a < tx) tx = a;
        }
        const k = (p.y1 - p.lo) / (2 * p.hz), den = dy - k * ez, num = p.lo + k * p.hz - (oy - k * lz);
        if (Math.abs(den) < 1e-9) { if (num < 0) return false; }
        else {
          const a = num / den;
          if (den < 0) { if (a > tn) { tn = a; const m = 1 / Math.hypot(1, k); lnx = 0; lnz = -k * m; ny = m; } } else if (a < tx) tx = a;
        }
      }
      nx = lnx * c + lnz * s; nz = -lnx * s + lnz * c;
    }
    if (tn > tx || tx <= 1e-6 || tn >= max || tn < -1e8) return false;
    if (tn <= 0) return false; // Started inside: ignore so muzzles clipped into cover still work.
    this.tn = tn; this.tx = tx; this.nX = nx; this.nY = ny; this.nZ = nz;
    return true;
  }

  /** Nearest hit. dir must be normalized. `skip` ignores one primitive (used after penetration). */
  raycast(ox: number, oy: number, oz: number, dx: number, dy: number, dz: number, max: number, out: RayHit, skip = -1): boolean {
    out.hit = false; out.t = max; out.prim = -1;
    const id = ++this.stampId;
    let cx = cellOf(ox), cz = cellOf(oz);
    const sx = dx > 0 ? 1 : -1, sz = dz > 0 ? 1 : -1;
    const tdx = Math.abs(dx) > 1e-9 ? CELL / Math.abs(dx) : 1e9, tdz = Math.abs(dz) > 1e-9 ? CELL / Math.abs(dz) : 1e9;
    let tmx = Math.abs(dx) > 1e-9 ? ((cx + (dx > 0 ? 1 : 0)) * CELL - ORG - ox) / dx : 1e9;
    let tmz = Math.abs(dz) > 1e-9 ? ((cz + (dz > 0 ? 1 : 0)) * CELL - ORG - oz) / dz : 1e9;
    for (let guard = 0; guard < 80; guard++) {
      const list = this.cells[cz * DIM + cx]!;
      for (let q = 0; q < list.length; q++) {
        const i = list[q]!;
        if (this.stamp[i] === id) continue;
        this.stamp[i] = id;
        const p = this.prims[i]!;
        if (!p.shot || i === skip || !this.active(p)) continue;
        if (this.test(i, ox, oy, oz, dx, dy, dz, out.t)) {
          out.hit = true; out.t = this.tn; out.exit = this.tx; out.nx = this.nX; out.ny = this.nY; out.nz = this.nZ; out.prim = i;
        }
      }
      const te = Math.min(tmx, tmz);
      if (te >= out.t) break;
      if (tmx < tmz) { cx += sx; tmx += tdx; } else { cz += sz; tmz += tdz; }
      if (cx < 0 || cz < 0 || cx >= DIM || cz >= DIM) break;
    }
    return out.hit;
  }

  private readonly losHit = newHit();
  /** Line of sight between two points (glass is transparent). */
  los(ax: number, ay: number, az: number, bx: number, by: number, bz: number): boolean {
    let dx = bx - ax, dy = by - ay, dz = bz - az;
    const d = Math.hypot(dx, dy, dz); if (d < 1e-4) return true;
    dx /= d; dy /= d; dz /= d;
    let o = 0, skip = -1;
    for (let n = 0; n < 5; n++) {
      if (!this.raycast(ax + dx * o, ay + dy * o, az + dz * o, dx, dy, dz, d - o - 0.02, this.losHit, skip)) return true;
      const p = this.prims[this.losHit.prim]!;
      if (p.mat !== 'glass') return false;
      o += this.losHit.exit + 1e-3; skip = this.losHit.prim;
      if (o >= d) return true;
    }
    return false;
  }
  /** Open sky above a point? Used by support-action validation. */
  skyAbove(x: number, y: number, z: number) { return !this.raycast(x, y + 0.1, z, 0.0001, 1, 0.0001, 60, this.losHit); }
}
const cellOf = (v: number) => { const c = Math.floor((v + ORG) / CELL); return c < 0 ? 0 : c >= DIM ? DIM - 1 : c; };
