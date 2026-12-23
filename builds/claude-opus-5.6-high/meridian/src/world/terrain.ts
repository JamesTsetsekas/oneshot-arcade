import { type P2, dist2, lerp, polyArea, smoothstep } from '../core/math';
import { BED_Y, CANAL_HALF, CURB, HALF_EXTENT, PROMENADE, ROAD, SIDEWALK, zoneAt } from './layout';
import { type RoadGraph, distToCanal } from './roadGraph';

export const enum Surf { Water = 0, Road = 1, Walk = 2, Paving = 3, Grass = 4, Dirt = 5, Wood = 6, Plaza = 7 }
export const RES = 0.5;
export const GRID_N = (HALF_EXTENT * 2) / RES;
const HILL_H = 36;

/** Staircase profile: flat at every road line, smooth ramps between, so streets never tilt sideways. */
function profile(lines: readonly number[], vals: readonly number[], v: number, flat: number): number {
  if (v <= lines[0]!) return vals[0]!;
  for (let i = 1; i < lines.length; i++) {
    if (v <= lines[i]!) return lerp(vals[i - 1]!, vals[i]!, smoothstep(lines[i - 1]! + flat, lines[i]! - flat, v));
  }
  return vals[vals.length - 1]!;
}
const HX = [-400, -290, -180, -70], HXV = [1, 0.66, 0.28, 0];
const HZ = [40, 160, 280, 400], HZV = [0, 0.42, 0.78, 1];

export function baseHeight(x: number, z: number): number {
  let h = 0;
  if (x < -70 && z > 40) h = HILL_H * profile(HX, HXV, x, 11) * profile(HZ, HZV, z, 11);
  const d = distToCanal(x, z);
  if (d < 42) h += 1.3 * (1 - smoothstep(12, 42, d));
  return h;
}

export const PIERS: { x: number; z: number; hw: number; hd: number }[] = [
  { x: -236, z: -346, hw: 5, hd: 34 }, { x: -20, z: -352, hw: 5, hd: 38 }, { x: 46, z: -346, hw: 4, hd: 30 }, { x: -330, z: -326, hw: 4, hd: 34 },
];
export const PLAZA = { x0: -150, x1: -83, z0: -283, z1: -98 };

export interface Ground { y: number; surf: Surf }

export class Terrain {
  readonly surf = new Uint8Array(GRID_N * GRID_N);
  /** Offset outline of the outside world: the floodwall and quay edge follow it. */
  readonly outer: { kerb: P2; edge: P2 }[] = [];
  constructor(readonly roads: RoadGraph) {
    const blocks = roads.faces.filter((f) => polyArea(f) > 0);
    const outside = roads.faces.find((f) => polyArea(f) < 0)!;
    for (const b of blocks) {
      let cx = 0, cz = 0;
      for (const p of b) { cx += p.x / b.length; cz += p.z / b.length; }
      const zone = zoneAt(cx, cz);
      const s = zone === 'hill' || zone === 'park' ? Surf.Grass : zone === 'dock' || zone === 'foundry' ? Surf.Dirt : zone === 'market' ? Surf.Plaza : Surf.Paving;
      this.fill(b, s);
    }
    this.carveCanal();
    for (const b of blocks) this.ring(b, SIDEWALK, Surf.Walk);
    const outerPts = this.offset(outside, PROMENADE);
    for (let i = 0; i < outside.length; i++) {
      const j = (i + 1) % outside.length;
      this.outer.push({ kerb: outside[i]!, edge: outerPts[i]! });
      this.fill([outside[i]!, outside[j]!, outerPts[j]!, outerPts[i]!], Surf.Walk);
    }
    for (const p of PIERS) this.fill([{ x: p.x - p.hw, z: p.z - p.hd }, { x: p.x + p.hw, z: p.z - p.hd }, { x: p.x + p.hw, z: p.z + p.hd }, { x: p.x - p.hw, z: p.z + p.hd }], Surf.Wood, true);
    for (const e of roads.edges) {
      const A = roads.nodes[e.a]!, B = roads.nodes[e.b]!, w = ROAD[e.cls].half, ox = -e.dz * w, oz = e.dx * w;
      this.fill([{ x: A.x - ox, z: A.z - oz }, { x: B.x - ox, z: B.z - oz }, { x: B.x + ox, z: B.z + oz }, { x: A.x + ox, z: A.z + oz }], Surf.Road);
    }
    for (const n of roads.nodes) this.fill(nodePolygon(n), Surf.Road);
  }

  /** Inward (left-hand) offset of a closed counter-clockwise polygon; outward for the outside face. */
  offset(poly: P2[], d: number): P2[] {
    const n = poly.length;
    return poly.map((p, i) => {
      const a = poly[(i - 1 + n) % n]!, b = poly[(i + 1) % n]!;
      const l1 = dist2(a.x, a.z, p.x, p.z) || 1, l2 = dist2(p.x, p.z, b.x, b.z) || 1;
      const n1 = { x: -(p.z - a.z) / l1, z: (p.x - a.x) / l1 }, n2 = { x: -(b.z - p.z) / l2, z: (b.x - p.x) / l2 };
      let mx = n1.x + n2.x, mz = n1.z + n2.z;
      const l = Math.hypot(mx, mz) || 1; mx /= l; mz /= l;
      const k = Math.min(1.6, 1 / Math.max(0.4, mx * n1.x + mz * n1.z));
      return { x: p.x + mx * d * k, z: p.z + mz * d * k };
    });
  }
  private ring(poly: P2[], d: number, s: Surf): void {
    const o = this.offset(poly, d);
    for (let i = 0; i < poly.length; i++) { const j = (i + 1) % poly.length; this.fill([poly[i]!, poly[j]!, o[j]!, o[i]!], s); }
  }
  private carveCanal(): void {
    for (let j = 0; j < GRID_N; j++) {
      const z = -HALF_EXTENT + (j + 0.5) * RES;
      for (let i = 0; i < GRID_N; i++) {
        const x = -HALF_EXTENT + (i + 0.5) * RES;
        if (x < 95) continue;
        if ((x < 125 || z > 205 && z < 235) && distToCanal(x, z) < CANAL_HALF) this.surf[j * GRID_N + i] = Surf.Water;
      }
    }
  }
  private fill(poly: P2[], s: Surf, onlyWater = false): void {
    let z0 = Infinity, z1 = -Infinity;
    for (const p of poly) { z0 = Math.min(z0, p.z); z1 = Math.max(z1, p.z); }
    const j0 = Math.max(0, Math.floor((z0 + HALF_EXTENT) / RES)), j1 = Math.min(GRID_N - 1, Math.ceil((z1 + HALF_EXTENT) / RES));
    const xs: number[] = [];
    for (let j = j0; j <= j1; j++) {
      const z = -HALF_EXTENT + (j + 0.5) * RES;
      xs.length = 0;
      for (let i = 0, k = poly.length - 1; i < poly.length; k = i++) {
        const a = poly[i]!, b = poly[k]!;
        if (a.z > z !== b.z > z) xs.push(((b.x - a.x) * (z - a.z)) / (b.z - a.z) + a.x);
      }
      xs.sort((p, q) => p - q);
      for (let q = 0; q + 1 < xs.length; q += 2) {
        const i0 = Math.max(0, Math.ceil((xs[q]! + HALF_EXTENT) / RES - 0.5)), i1 = Math.min(GRID_N - 1, Math.floor((xs[q + 1]! + HALF_EXTENT) / RES - 0.5));
        for (let i = i0; i <= i1; i++) { const c = j * GRID_N + i; if (!onlyWater || this.surf[c] === Surf.Water) this.surf[c] = s; }
      }
    }
  }
  surfaceAt(x: number, z: number): Surf {
    const i = Math.floor((x + HALF_EXTENT) / RES), j = Math.floor((z + HALF_EXTENT) / RES);
    return i < 0 || j < 0 || i >= GRID_N || j >= GRID_N ? Surf.Water : (this.surf[j * GRID_N + i] as Surf);
  }
  private cell(i: number, j: number): number {
    if (i < 0 || j < 0 || i >= GRID_N || j >= GRID_N) return -99;
    const s = this.surf[j * GRID_N + i]!;
    return s === Surf.Water ? -99 : s === Surf.Road ? 0 : CURB;
  }
  /** Ground height for feet and tyres. Kerbs are smoothed over one raster cell. */
  height(x: number, z: number): number {
    const fx = (x + HALF_EXTENT) / RES - 0.5, fz = (z + HALF_EXTENT) / RES - 0.5;
    const i = Math.floor(fx), j = Math.floor(fz), tx = fx - i, tz = fz - j;
    const a = this.cell(i, j), b = this.cell(i + 1, j), c = this.cell(i, j + 1), d = this.cell(i + 1, j + 1);
    if (a < -9 || b < -9 || c < -9 || d < -9) {
      const near = tz < 0.5 ? (tx < 0.5 ? a : b) : tx < 0.5 ? c : d;
      return near < -9 ? BED_Y : baseHeight(x, z) + near;
    }
    return baseHeight(x, z) + lerp(lerp(a, b, tx), lerp(c, d, tx), tz);
  }
  isLand(x: number, z: number): boolean { return this.surfaceAt(x, z) !== Surf.Water; }
  normal(x: number, z: number, out: { x: number; y: number; z: number }): typeof out {
    const e = 0.6, h = this.height(x, z);
    const f = (a: number): number => (a < BED_Y + 1 ? h : a);
    const dx = (f(this.height(x + e, z)) - f(this.height(x - e, z))) / (2 * e), dz = (f(this.height(x, z + e)) - f(this.height(x, z - e))) / (2 * e);
    const l = Math.hypot(dx, 1, dz);
    out.x = -dx / l; out.y = 1 / l; out.z = -dz / l;
    return out;
  }
}

export function nodePolygon(n: RoadGraph['nodes'][number]): P2[] {
  const poly: P2[] = [];
  for (const c of n.corners) poly.push(...c.pts);
  return poly;
}
