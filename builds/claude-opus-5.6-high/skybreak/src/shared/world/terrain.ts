import { clamp, fbm, lerp, noise2, saturate, segDist, smoothstep } from '../math';

/** Island heightfield. Same grid is used for collision, rendering, navigation and the map. */
export const WORLD_SIZE = 1200;
export const HALF = WORLD_SIZE / 2;
export const GRID_STEP = 2;
export const GRID_N = WORLD_SIZE / GRID_STEP + 1;
export const WATER_LEVEL = 0;
export const SEA_FLOOR = -14;

export interface Pad { id: string; name: string; x: number; z: number; r: number; blend: number; h: number; tier: number; major: boolean }

/** Named locations and landmarks. Tier drives loot quality; 2 = hot. */
export const PLACES: readonly Pad[] = [
  { id: 'aerie', name: 'Aerie Market', x: 20, z: 20, r: 92, blend: 46, h: 22, tier: 2, major: true },
  { id: 'array', name: 'Sunken Array', x: -290, z: -70, r: 82, blend: 50, h: -0.7, tier: 1, major: true },
  { id: 'kiln', name: 'Kilnworks', x: 290, z: 215, r: 78, blend: 44, h: 15, tier: 2, major: true },
  { id: 'orchard', name: 'Orchard Steps', x: 190, z: -235, r: 0, blend: 1, h: 18, tier: 0, major: true },
  { id: 'abbey', name: 'Wind Abbey', x: -215, z: 250, r: 52, blend: 34, h: 58, tier: 1, major: true },
  { id: 'docks', name: 'Breaker Docks', x: -80, z: -385, r: 82, blend: 44, h: 3.2, tier: 1, major: true },
  { id: 'huts', name: 'Watch Huts', x: 415, z: 60, r: 22, blend: 30, h: 26, tier: 0, major: false },
  { id: 'bridge', name: 'Bridge Station', x: 178, z: 146, r: 0, blend: 1, h: 12, tier: 0, major: false },
  { id: 'quarry', name: 'Old Quarry', x: -390, z: 130, r: 34, blend: 12, h: 9, tier: 0, major: false },
  { id: 'camp', name: 'Salvage Camp', x: -40, z: -190, r: 22, blend: 30, h: 16, tier: 0, major: false },
  { id: 'turbine', name: 'Lone Turbine', x: -30, z: 395, r: 22, blend: 32, h: 24, tier: 0, major: false },
  { id: 'cave', name: 'Hollow Cave', x: -130, z: 110, r: 20, blend: 24, h: 24, tier: 1, major: false },
  { id: 'relay', name: 'Relay Shack', x: 375, z: -130, r: 18, blend: 28, h: 22, tier: 0, major: false },
  { id: 'wreck', name: 'Skiff Wreck', x: 60, z: -300, r: 20, blend: 30, h: 10, tier: 0, major: false },
];
export const placeById = (id: string): Pad => PLACES.find((p) => p.id === id)!;

/** River gully from the north lake to the eastern shore. */
export const RIVER: readonly (readonly [number, number])[] = [
  [70, 560], [95, 420], [110, 300], [150, 205], [205, 95], [285, 30], [365, -25], [450, -50], [580, -70],
];

/** Footpaths, painted and lightly flattened, that teach the routes between places. */
export const ROADS: readonly (readonly (readonly [number, number])[])[] = [
  [[20, 20], [110, 85], [178, 146], [235, 185], [290, 215]],
  [[20, 20], [-70, 70], [-130, 110], [-175, 180], [-215, 250]],
  [[20, 20], [-90, -20], [-190, -50], [-290, -70]],
  [[20, 20], [-5, -90], [-40, -190], [-65, -290], [-80, -385]],
  [[20, 20], [90, -90], [150, -170], [190, -235]],
  [[190, -235], [290, -190], [375, -130], [400, -40], [415, 60]],
  [[415, 60], [370, 140], [290, 215]],
  [[-215, 250], [-120, 340], [-30, 395], [80, 372], [180, 300], [290, 215]],
  [[-290, -70], [-360, 30], [-390, 130], [-320, 210], [-215, 250]],
  [[-80, -385], [0, -340], [60, -300], [130, -270], [190, -235]],
  [[-290, -70], [-230, -200], [-150, -310], [-80, -385]],
];

function polyDist(x: number, z: number, pts: readonly (readonly [number, number])[]): number {
  let best = 1e9;
  for (let i = 0; i + 1 < pts.length; i++) {
    const a = pts[i]!, b = pts[i + 1]!;
    const { d } = segDist(x, z, a[0], a[1], b[0], b[1]);
    if (d < best) best = d;
  }
  return best;
}

export function roadDist(x: number, z: number): number {
  let best = 1e9;
  for (const r of ROADS) best = Math.min(best, polyDist(x, z, r));
  return best;
}
export const riverDist = (x: number, z: number): number => polyDist(x, z, RIVER);

/** Positive inside the coast, negative at sea. */
export function coastDist(x: number, z: number): number {
  const r = Math.hypot(x, z);
  const wob = fbm(x * 0.0055 + 3, z * 0.0055 - 7, 3, 91) * 62;
  return 505 + wob - r;
}

const ORCHARD = placeById('orchard');

function rawHeight(x: number, z: number): number {
  const cd = coastDist(x, z);
  const inland = smoothstep(-26, 95, cd);
  if (inland <= 0) return SEA_FLOOR;
  let hills = 15 + fbm(x * 0.0052, z * 0.0052, 4, 5) * 15;
  const rid = 1 - Math.abs(fbm(x * 0.0066 + 40, z * 0.0066 - 12, 3, 33));
  hills += Math.pow(saturate(rid), 5) * 11;
  // Soft terracing gives legible shelves and hard cover without breaking walkability.
  const stepH = 6.5;
  const t = hills / stepH, ft = t - Math.floor(t);
  const terr = (Math.floor(t) + smoothstep(0.32, 0.68, ft)) * stepH;
  const tMask = smoothstep(0.02, 0.38, noise2(x * 0.009, z * 0.009, 71)) * 0.85;
  hills = lerp(hills, terr, tMask);
  // Abbey massif.
  const ab = placeById('abbey');
  const da = Math.hypot(x - ab.x, z - ab.z);
  hills += 44 * Math.pow(saturate(1 - da / 175), 1.35) + (da < 170 ? fbm(x * 0.03, z * 0.03, 2, 8) * 3 : 0);
  let h = lerp(SEA_FLOOR, hills, inland);
  // A thin beach shelf.
  if (cd > -14 && cd < 34) h = lerp(h, 0.9 + (cd - 4) * 0.055, 0.62);
  h += fbm(x * 0.045, z * 0.045, 2, 13) * 0.75 * inland;

  // Orchard terraces: broad steps climbing north-east.
  {
    const dx = x - ORCHARD.x, dz = z - ORCHARD.z;
    const w = smoothstep(118, 84, Math.max(Math.abs(dx + dz) * 0.7071 * 1.02, Math.abs(dx - dz) * 0.7071));
    if (w > 0) {
      const along = (dx + dz) * 0.7071;
      const s = (along + 84) / 24;
      const f = s - Math.floor(s);
      const terrH = 8.5 + (Math.floor(s) + smoothstep(0.84, 1, f)) * 2.5;
      h = lerp(h, terrH, w);
    }
  }
  // Roads flatten slightly so they stay walkable.
  const rd = roadDist(x, z);
  if (rd < 12) {
    const smooth = 15 + fbm(x * 0.0052, z * 0.0052, 2, 5) * 15;
    const keep = Math.hypot(x - ab.x, z - ab.z) < 190 || Math.hypot(x - ORCHARD.x, z - ORCHARD.z) < 130;
    if (!keep) h = lerp(h, smooth, smoothstep(12, 3, rd) * 0.55 * inland);
  }
  for (const p of PLACES) {
    if (p.r <= 0) continue;
    const d = Math.hypot(x - p.x, z - p.z) + noise2(x * 0.03, z * 0.03, 55) * 5;
    if (d < p.r + p.blend) h = lerp(h, p.h, smoothstep(p.r + p.blend, p.r, d));
  }
  // Array basin undulates around the waterline.
  {
    const p = placeById('array');
    const d = Math.hypot(x - p.x, z - p.z);
    if (d < p.r + 12) h += (fbm(x * 0.035, z * 0.035, 2, 20) * 1.9 - 0.35) * smoothstep(p.r + 12, p.r - 20, d);
  }
  // Quarry pit: a stepped bowl inside a rim.
  {
    const p = placeById('quarry');
    const d = Math.hypot(x - p.x, z - p.z);
    if (d < 74) h += 6.5 * smoothstep(38, 54, d) * smoothstep(74, 58, d) * (Math.abs(z - p.z) < 10 && x > p.x ? 0.1 : 1);
  }
  const river = riverDist(x, z);
  if (river < 44) {
    const bank = smoothstep(44, 9, river + noise2(x * 0.05, z * 0.05, 4) * 3);
    h = lerp(h, Math.min(h, -2.3), bank);
  }
  return Math.max(h, SEA_FLOOR);
}

export class Terrain {
  readonly h: Float32Array;
  constructor() {
    const h = new Float32Array(GRID_N * GRID_N);
    for (let j = 0; j < GRID_N; j++) for (let i = 0; i < GRID_N; i++) h[j * GRID_N + i] = rawHeight(i * GRID_STEP - HALF, j * GRID_STEP - HALF);
    this.h = h;
  }

  /** Triangle-exact height; matches the LOD0 render mesh (diagonal from (1,0) to (0,1)). */
  height(x: number, z: number): number {
    const gx = (x + HALF) / GRID_STEP, gz = (z + HALF) / GRID_STEP;
    if (gx < 0 || gz < 0 || gx >= GRID_N - 1 || gz >= GRID_N - 1) return SEA_FLOOR;
    const i = Math.floor(gx), j = Math.floor(gz);
    const fx = gx - i, fz = gz - j;
    const k = j * GRID_N + i;
    const h00 = this.h[k]!, h10 = this.h[k + 1]!, h01 = this.h[k + GRID_N]!, h11 = this.h[k + GRID_N + 1]!;
    if (fx + fz <= 1) return h00 + (h10 - h00) * fx + (h01 - h00) * fz;
    return h11 + (h01 - h11) * (1 - fx) + (h10 - h11) * (1 - fz);
  }

  normal(x: number, z: number, e = 1): { x: number; y: number; z: number } {
    const dx = this.height(x - e, z) - this.height(x + e, z);
    const dz = this.height(x, z - e) - this.height(x, z + e);
    const l = Math.hypot(dx, 2 * e, dz);
    return { x: dx / l, y: (2 * e) / l, z: dz / l };
  }

  /** Rise over run. */
  slope(x: number, z: number): number {
    const n = this.normal(x, z);
    return Math.sqrt(Math.max(0, 1 - n.y * n.y)) / n.y;
  }
}

export const inBounds = (x: number, z: number): boolean => Math.abs(x) < HALF - 4 && Math.abs(z) < HALF - 4;
export const clampWorld = (v: number): number => clamp(v, -HALF + 5, HALF - 5);
