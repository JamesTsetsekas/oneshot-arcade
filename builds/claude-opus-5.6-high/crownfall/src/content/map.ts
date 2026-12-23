import type { Team } from './constants';
/**
 * The Broken Diadem. Walkable space is authored as a union of capsules ("carve"
 * shapes) on the Azure half and mirrored across x = 0. Everything outside is cliff.
 * The same data drives navigation, projectile blocking, vision and the rendered terrain.
 * +x points to the Coral base; the default camera shows +x as "up-right".
 */
export interface Capsule { ax: number; az: number; bx: number; bz: number; r: number; kind: SurfaceKind }
export type SurfaceKind = 'lane' | 'base' | 'jungle' | 'river' | 'pit';
export interface P2 { x: number; z: number }

export const MAP_HALF_X = 75;
export const MAP_HALF_Z = 57.5;

const HALF: Capsule[] = [];
const cap = (kind: SurfaceKind, ax: number, az: number, bx: number, bz: number, r: number) => HALF.push({ kind, ax, az, bx, bz, r });
const circ = (kind: SurfaceKind, x: number, z: number, r: number) => cap(kind, x, z, x, z, r);
const line = (kind: SurfaceKind, r: number, ...p: number[]) => { for (let i = 0; i + 3 < p.length; i += 2) cap(kind, p[i], p[i + 1], p[i + 2], p[i + 3], r); };

/** Lane centre lines, Azure base -> river. */
export const LANE_HALF: Record<LaneId, P2[]> = {
  upper: [[-54, -6], [-50, -9], [-44, -15], [-37, -25], [-26, -33], [-13, -37], [0, -38]].map(([x, z]) => ({ x, z })),
  lower: [[-54, 6], [-50, 9], [-44, 15], [-38, 26], [-28, 34], [-14, 36.5], [0, 32]].map(([x, z]) => ({ x, z })),
};
export type LaneId = 'upper' | 'lower';
export const LANES: LaneId[] = ['upper', 'lower'];

// --- base -------------------------------------------------------------
circ('base', -66, 0, 6.5);
circ('base', -57, 0, 13);
cap('base', -60, -7, -52, -8, 5);
cap('base', -60, 7, -52, 8, 5);
// --- lanes ------------------------------------------------------------
for (const id of LANES) {
  const p = LANE_HALF[id];
  for (let i = 1; i + 1 < p.length; i++) cap('lane', p[i].x, p[i].z, p[i + 1].x, p[i + 1].z, 4.8);
}
// lane-side alcoves (brush)
circ('lane', -6.5, -43.2, 2.5);
circ('lane', -21.5, -40.6, 2.3);
circ('lane', -8, 40.2, 2.6);
circ('lane', -23, 41, 2.3);
// --- mid approach & ring round the pit ---------------------------------
line('jungle', 2.6, -46, 0, -36, 0, -26, -1, -16, -2, -12.8, -2);
line('jungle', 2.3, 0, -14, -8.6, -11.2, -12.6, -2, -9, 7.6, 0, 10.5);
circ('jungle', -8.9, -2, 1.5); // vision ledge notch
// --- upper quadrant ----------------------------------------------------
line('jungle', 2.3, -30, -31, -27, -23, -24, -18);
circ('jungle', -24, -18, 4.7);
line('jungle', 2.2, -24, -18, -13, -17.5, -11, -11);
circ('jungle', -13, -17.8, 3.7);
line('jungle', 2.2, -24, -18, -35, -11.5, -36, 0);
circ('jungle', -35.5, -11, 3.8);
line('jungle', 2.2, -35.5, -11, -42, -16);
line('jungle', 2.3, -14, -34, -11.5, -26, -4, -22);
line('jungle', 2.1, -24, -18, -11.5, -26);
// --- lower quadrant ----------------------------------------------------
line('jungle', 2.3, -30, 31, -27, 23, -25, 17);
circ('jungle', -25, 17, 4.7);
line('jungle', 2.2, -25, 17, -36, 10, -36, 0);
circ('jungle', -36.2, 9.8, 3.8);
line('jungle', 2.2, -25, 17, -18, 8, -11, 5);
line('jungle', 2.2, -25, 17, -13, 23, -4, 18);
circ('jungle', -13, 23, 3.8);
line('jungle', 2.3, -13, 23, -15, 34);
line('jungle', 2.2, -36.2, 9.8, -42, 15);
line('jungle', 2.1, -13, 23, -18, 8);
// --- river -------------------------------------------------------------
line('river', 3.6, 0, -38, 0, -8);
circ('river', 0, -22, 6);
line('river', 3.6, 0, 5, 0, 32);
circ('river', 0, 17.5, 6);
circ('pit', 0, -2, 6.8);

export const mirrorCapsule = (c: Capsule): Capsule => ({ ...c, ax: -c.ax, bx: -c.bx });
export const CARVE: Capsule[] = [...HALF, ...HALF.map(mirrorCapsule)];

export interface Brush { id: number; x: number; z: number; r: number }
const BRUSH_HALF: [number, number, number][] = [
  [-6.5, -43.2, 2.5], [-21.5, -40.6, 2.3], [-8, 40.2, 2.6], [-23, 41, 2.3],
  [-2.4, -30, 1.9], [-2.4, 25.6, 1.9], [-28.4, -26.5, 2], [-28.4, 27, 2],
  [-20, -1.6, 2.2], [-9.2, -2, 1.7], [-17.8, -22.6, 1.9], [-14.2, 29, 1.9], [-39.2, -14, 1.8], [-36, 4.6, 1.9],
];
export const BRUSHES: Brush[] = BRUSH_HALF.flatMap(([x, z, r]) => [{ x, z, r }, { x: -x, z, r }]).map((b, id) => ({ ...b, id }));

export type StructureType = 'tower' | 'seal' | 'core' | 'engine';
export type TowerTier = 'outer' | 'inner' | 'guard';
export interface StructureDef { type: StructureType; tier?: TowerTier; lane?: LaneId; team: Team; x: number; z: number }
const ST: Omit<StructureDef, 'team'>[] = [
  { type: 'tower', tier: 'outer', lane: 'upper', x: -14, z: -34.6 },
  { type: 'tower', tier: 'inner', lane: 'upper', x: -28.4, z: -28.6 },
  { type: 'tower', tier: 'guard', lane: 'upper', x: -40, z: -17.6 },
  { type: 'seal', lane: 'upper', x: -47.6, z: -10.6 },
  { type: 'tower', tier: 'outer', lane: 'lower', x: -15, z: 34 },
  { type: 'tower', tier: 'inner', lane: 'lower', x: -29.8, z: 29.6 },
  { type: 'tower', tier: 'guard', lane: 'lower', x: -40, z: 18.4 },
  { type: 'seal', lane: 'lower', x: -47.6, z: 10.6 },
  { type: 'core', x: -52.4, z: -3.2 },
  { type: 'core', x: -52.4, z: 3.2 },
  { type: 'engine', x: -58.6, z: 0 },
];
export const STRUCTURES: StructureDef[] = ([0, 1] as const).flatMap((team) => ST.map((s) => ({ ...s, team, x: team ? -s.x : s.x })));
export const FOUNTAINS: [P2, P2] = [{ x: -67, z: 0 }, { x: 67, z: 0 }];

export type CampType = 'thornling' | 'lanternback' | 'brasswing' | 'cairnhound' | 'cinderhorn' | 'deepnewt';
export interface CampDef { id: number; type: CampType; x: number; z: number; side: Team; buff: boolean }
const CAMPS_HALF: Omit<CampDef, 'id' | 'side'>[] = [
  { type: 'cinderhorn', x: -24, z: -18, buff: true },
  { type: 'cairnhound', x: -35.5, z: -11, buff: false },
  { type: 'thornling', x: -13, z: -18, buff: false },
  { type: 'deepnewt', x: -25, z: 17, buff: true },
  { type: 'lanternback', x: -36.2, z: 9.8, buff: false },
  { type: 'brasswing', x: -13, z: 23, buff: false },
];
export const CAMPS: CampDef[] = ([0, 1] as const).flatMap((side) => CAMPS_HALF.map((c) => ({ ...c, side, x: side ? -c.x : c.x }))).map((c, id) => ({ ...c, id }));

export type ObjectiveType = 'gale' | 'stone' | 'colossus';
export const OBJECTIVES: Record<ObjectiveType, P2> = {
  gale: { x: 0, z: -22 },
  stone: { x: 0, z: 17.5 },
  colossus: { x: 0, z: -2 },
};

/** Lane path for a team from its own base to the enemy base. */
export function lanePath(lane: LaneId, team: Team): P2[] {
  const h = LANE_HALF[lane];
  const full = [...h, ...h.slice(0, -1).reverse().map((p) => ({ x: -p.x, z: p.z }))];
  full.push({ x: 58.6, z: 0 });
  return team === 0 ? full : full.map((p) => ({ x: -p.x, z: p.z }));
}

export function distToCapsule(c: Capsule, x: number, z: number): number {
  const dx = c.bx - c.ax, dz = c.bz - c.az;
  const l2 = dx * dx + dz * dz;
  const t = l2 ? Math.max(0, Math.min(1, ((x - c.ax) * dx + (z - c.az) * dz) / l2)) : 0;
  return Math.hypot(x - c.ax - dx * t, z - c.az - dz * t);
}
const RIVER_CAPS = CARVE.filter((c) => c.kind === 'river');
export function inRiver(x: number, z: number): boolean {
  if (Math.abs(x) > 7) return false;
  for (const c of RIVER_CAPS) if (distToCapsule(c, x, z) < c.r) return true;
  return false;
}
export function brushAt(x: number, z: number): number {
  for (const b of BRUSHES) { const dx = x - b.x, dz = z - b.z; if (dx * dx + dz * dz < b.r * b.r) return b.id; }
  return -1;
}
