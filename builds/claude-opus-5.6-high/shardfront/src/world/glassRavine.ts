import { dcos, dsin } from '../simulation-core/dmath';
/**
 * Glass Ravine. One half of the map is authored as a function of position and the other half is
 * its 180 degree rotation, so spawn fairness holds by construction. Dressing differs per side.
 */
export const MAP = 160;
export const LEVEL_H = 3.2;

export const F_BLOCK = 1; // cliffs, rock, rim: ground units and buildings blocked
export const F_CHASM = 2; // hover-only
export const F_BRUSH = 4; // hides units inside from distant eyes
export const F_BRIDGE = 8;
export const F_RAMP = 16;
export const F_NOBUILD = 32;

export type NodeKind = 'ore' | 'vent' | 'pylon' | 'pod' | 'barrier';
export interface MapEntity { kind: NodeKind; x: number; z: number; amount: number }
export interface BaseSite { x: number; z: number; name: string; side: 0 | 1 | -1; role: 'main' | 'natural' | 'side' | 'center' }
export interface MapDef {
  name: string;
  size: number;
  /** elevation in levels (fractional on ramps) per cell */
  level: Float32Array;
  flags: Uint8Array;
  entities: MapEntity[];
  bases: BaseSite[];
  starts: { x: number; z: number }[];
}

const R2 = Math.SQRT1_2;

function inRound(x: number, z: number, x0: number, z0: number, x1: number, z1: number, r: number): boolean {
  if (x < x0 || x > x1 || z < z0 || z > z1) return false;
  const dx = Math.max(x0 + r - x, x - (x1 - r), 0);
  const dz = Math.max(z0 + r - z, z - (z1 - r), 0);
  return dx * dx + dz * dz <= r * r;
}
const inDisc = (x: number, z: number, cx: number, cz: number, r: number) => (x - cx) * (x - cx) + (z - cz) * (z - cz) < r * r;

/** Rock outcrops: [x, z, radius]. */
const ROCKS = [[70, 124, 3.6], [90, 134, 4.2], [58, 72, 3], [30, 56, 3.4], [56, 142, 2.6]];
/** Brush patches: [x, z, radius]. */
const BRUSH = [[13.5, 54, 4.6], [61, 112, 4.2], [80, 142, 5], [44, 65, 3.4], [84, 116, 4], [101, 146, 3.6]];

/** level and flags for the south-west half (z >= x). */
function half(x: number, z: number): [number, number] {
  const u = (z - x) * R2;
  const s = (x + z - MAP) * R2;
  let level = 1;
  let flags = 0;

  if (inRound(x, z, -20, 70, 47, 126, 9)) level = 2;
  if (inRound(x, z, -20, 114, 53, 180, 13)) level = 3;

  // main ramp (north, into the natural), natural ramp (east, into the field), back path (north)
  if (x > 31 && x < 41 && z > 107 && z < 121) { level = 2 + (z - 107) / 14; flags |= F_RAMP | F_NOBUILD; }
  if (z > 84 && z < 97 && x > 43 && x < 57) { level = 2 - (x - 43) / 14; flags |= F_RAMP | F_NOBUILD; }
  if (x > 10 && x < 17.5 && z > 59 && z < 73) { level = 1 + (z - 59) / 14; flags |= F_RAMP | F_NOBUILD; }

  // canyon floor with one broad ramp per side
  if ((s / 29) * (s / 29) + (u / 17) * (u / 17) < 1) level = 0;
  const as = s < 0 ? -s : s;
  if (as < 8.5 && u > 12 && u < 25) { level = (u - 12) / 13; flags |= F_RAMP | F_NOBUILD; }

  // chasm arms, bridges
  const sx = as < 34 ? 34 - as : as > 58 ? as - 58 : 0;
  if (sx * sx + u * u < 81 || (as >= 34 && as <= 58 && u < 9)) { level = -4; flags = F_CHASM | F_NOBUILD; }
  if (as > 41.5 && as < 50.5 && u < 11.5) { level = 1; flags = F_BRIDGE | F_NOBUILD; }

  // rock wall between the south field and the enemy's risky expansion, with a gap for the barrier
  if (x > 112 && x < 118 && !(z > 137 && z < 151)) { if (z > 118) { level = 3; flags = F_BLOCK; } }

  for (const [rx, rz, r] of ROCKS) if (inDisc(x, z, rx, rz, r)) { level = 2.6; flags = F_BLOCK; }
  if (flags === 0) for (const [rx, rz, r] of BRUSH) if (inDisc(x, z, rx, rz, r)) flags = F_BRUSH | F_NOBUILD;

  // rim
  const edge = Math.min(x, z, MAP - x, MAP - z);
  if (edge < 3) { level = level < 1 ? 2 : level + 1; flags = F_BLOCK | F_NOBUILD; }
  return [level, flags];
}

function arc(cx: number, cz: number, dirX: number, dirZ: number, n: number, r: number, spread: number, amount: number, out: MapEntity[]): void {
  for (let i = 0; i < n; i++) {
    const t = n === 1 ? 0 : (i / (n - 1) - 0.5) * spread;
    // rotate (dirX, dirZ) by t; authoring-time only, result is snapped to whole cells
    const c = dcos(t);
    const s = dsin(t);
    const rr = r + (i % 2) * 1.2;
    out.push({ kind: 'ore', x: Math.round(cx + (dirX * c - dirZ * s) * rr), z: Math.round(cz + (dirX * s + dirZ * c) * rr), amount });
  }
}

export function buildGlassRavine(): MapDef {
  const n = MAP;
  const level = new Float32Array(n * n);
  const flags = new Uint8Array(n * n);
  for (let j = 0; j < n; j++) {
    for (let i = 0; i < n; i++) {
      const x = i + 0.5;
      const z = j + 0.5;
      const [l, f] = z >= x ? half(x, z) : half(n - x, n - z);
      level[j * n + i] = l;
      flags[j * n + i] = f;
    }
  }
  // Any walkable cell next to a sudden height change becomes cliff.
  const cliff = new Uint8Array(n * n);
  for (let j = 0; j < n; j++) {
    for (let i = 0; i < n; i++) {
      const k = j * n + i;
      if (flags[k] & F_CHASM) continue;
      for (const [di, dj] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const a = i + di;
        const b = j + dj;
        if (a < 0 || b < 0 || a >= n || b >= n) continue;
        const q = b * n + a;
        const drop = level[k] - level[q];
        if (drop > 0.4 && !(flags[k] & (F_BRIDGE | F_RAMP))) cliff[k] = 1;
        if (drop < -0.4 && !(flags[k] & F_RAMP)) cliff[k] = 1;
        if ((flags[k] & F_RAMP) && (drop > 0.4 || drop < -0.4)) cliff[k] = 1;
      }
    }
  }
  for (let k = 0; k < n * n; k++) if (cliff[k]) flags[k] = (flags[k] & ~F_BRUSH) | F_BLOCK | F_NOBUILD;

  const e: MapEntity[] = [];
  const main = { x: 24.5, z: 135.5 };
  const natural = { x: 23.5, z: 90.5 };
  const side = { x: 20.5, z: 20.5 };
  arc(main.x, main.z, -R2, R2, 8, 10.4, 2.5, 1100, e);
  e.push({ kind: 'vent', x: 11.5, z: 127.5, amount: 2400 }, { kind: 'vent', x: 35.5, z: 145.5, amount: 2400 });
  arc(natural.x, natural.z, -1, 0, 8, 10.4, 2.3, 1000, e);
  e.push({ kind: 'vent', x: 24.5, z: 78.5, amount: 2000 });
  arc(side.x, side.z, -R2, -R2, 7, 10.4, 2.2, 1000, e);
  e.push({ kind: 'vent', x: 32.5, z: 13.5, amount: 2400 });
  for (const [s, u] of [[12, -8], [10, 0], [12, 8]]) e.push({ kind: 'ore', x: Math.round(80 - s * R2 - u * R2), z: Math.round(80 - s * R2 + u * R2), amount: 350 });
  e.push({ kind: 'pylon', x: 66.5, z: 66.5, amount: 0 });
  e.push({ kind: 'pod', x: 73.5, z: 151.5, amount: 1 }, { kind: 'pod', x: 8.5, z: 46.5, amount: 1 });
  for (const z of [140, 144, 148]) e.push({ kind: 'barrier', x: 115, z, amount: 0 });

  const mirrored = e.map((m) => ({ ...m, x: n - m.x, z: n - m.z }));
  const m = (p: { x: number; z: number }) => ({ x: n - p.x, z: n - p.z });
  return {
    name: 'Glass Ravine',
    size: n,
    level,
    flags,
    entities: [...e, ...mirrored],
    starts: [main, m(main)],
    bases: [
      { ...main, name: 'Southwest shelf', side: 0, role: 'main' },
      { ...m(main), name: 'Northeast shelf', side: 1, role: 'main' },
      { ...natural, name: 'West terrace', side: 0, role: 'natural' },
      { ...m(natural), name: 'East terrace', side: 1, role: 'natural' },
      { ...side, name: 'North hollow', side: 0, role: 'side' },
      { ...m(side), name: 'South hollow', side: 1, role: 'side' },
      { x: 80.5, z: 80.5, name: 'Ravine floor', side: -1, role: 'center' },
    ],
  };
}

/** Footprint edge length in cells for map entities. */
export const NODE_SIZE: Record<NodeKind, number> = { ore: 2, vent: 3, pylon: 3, pod: 1, barrier: 4 };
