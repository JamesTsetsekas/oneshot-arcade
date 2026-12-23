/**
 * Authored description of the South Quay district. Everything geometric is derived from this file,
 * so the road graph, colliders, nav data, minimap and render meshes can never disagree.
 */
export type RoadClass = 'avenue' | 'arterial' | 'collector' | 'street';
export type Zone = 'market' | 'deco' | 'hill' | 'glass' | 'foundry' | 'dock' | 'park' | 'seafront';

export interface NodeDef { id: string; x: number; z: number }
export interface EdgeDef { a: string; b: string; cls: RoadClass; name: string }

export const ROAD: Record<RoadClass, { half: number; lanes: number[]; speed: number; parking: boolean }> = {
  avenue: { half: 10.2, lanes: [3.4, 6.9], speed: 14, parking: false },
  arterial: { half: 8, lanes: [1.9, 5.4], speed: 14, parking: false },
  collector: { half: 6.3, lanes: [1.9], speed: 11.5, parking: true },
  street: { half: 5.9, lanes: [1.8], speed: 9.5, parking: true },
};
export const SIDEWALK = 4.2;
export const CURB = 0.15;
export const HALF_EXTENT = 480;
export const WATER_Y = -1.6;
export const BED_Y = -6;
export const CANAL_HALF = 9;
export const PROMENADE = 14;

const X = [-400, -290, -180, -70, 50, 170, 290, 400] as const;
const Z: readonly (readonly number[])[] = [
  [-240, -275, -295, -300, -300, -300, -285, -250],
  [-150, -175, -190, -195, -195, -190, -180, -165],
  [-60, -70, -80, -85, -85, -80, -75, -70],
  [40, 40, 40, 40, 42, 46, 50, 50],
  [160, 160, 160, 160, 160, 160, 160, 160],
  [280, 280, 280, 280, 280, 280, 280, 280],
  [400, 400, 400, 400, 400, 400, 400, 400],
];
const n = (c: number, r: number): string => `c${c}r${r}`;

export const NODES: NodeDef[] = [];
for (let r = 0; r < Z.length; r++) for (let c = 0; c < X.length; c++) NODES.push({ id: n(c, r), x: X[c]!, z: Z[r]![c]! });
NODES.push({ id: 'd5', x: 170, z: -385 }, { id: 'd6', x: 290, z: -385 }, { id: 'd7', x: 400, z: -372 });

const ROW_NAMES = ['Seawall Road', 'Netmaker Street', 'Tollhouse Street', 'Halyard Cross', 'Sluice Street', 'Copperline Street', 'Northgate Road'];
const COL_NAMES = ['Lantern Row', 'Terrace Street', 'Saltstair Street', 'Meridian Avenue', 'Prism Street', 'Wardens Way', 'Foundry Row', 'Breakwater Drive'];
const REMOVED = new Set(['c2r1-c3r1', 'c6r1-c6r2']);

export const EDGES: EdgeDef[] = [];
for (let r = 0; r < Z.length; r++) {
  for (let c = 0; c < X.length; c++) {
    if (c + 1 < X.length && !REMOVED.has(`${n(c, r)}-${n(c + 1, r)}`)) {
      const hill = c < 3 && r >= 3;
      const cls: RoadClass = r === 0 || r === 6 && !hill || r === 3 && !hill ? 'arterial' : hill && (r === 4 || r === 5) ? 'street' : 'collector';
      EDGES.push({ a: n(c, r), b: n(c + 1, r), cls, name: ROW_NAMES[r]! });
    }
    if (r + 1 < Z.length && !REMOVED.has(`${n(c, r)}-${n(c, r + 1)}`)) {
      const cls: RoadClass = c === 3 ? 'avenue' : c === 7 ? 'arterial' : c <= 2 ? 'street' : 'collector';
      EDGES.push({ a: n(c, r), b: n(c, r + 1), cls, name: COL_NAMES[c]! });
    }
  }
}
EDGES.push(
  { a: 'd5', b: 'c5r0', cls: 'collector', name: 'Gantry Road' },
  { a: 'd6', b: 'c6r0', cls: 'collector', name: 'Slip Road' },
  { a: 'd7', b: 'c7r0', cls: 'arterial', name: 'Breakwater Drive' },
  { a: 'd5', b: 'd6', cls: 'collector', name: 'Dock Road' },
  { a: 'd6', b: 'd7', cls: 'collector', name: 'Dock Road' },
);

/** Canal centre line: from the sea, north, then east out of the district. */
export const CANAL = [{ x: 110, z: -420 }, { x: 110, z: 220 }, { x: 520, z: 220 }] as const;

export function zoneAt(x: number, z: number): Zone {
  if (x > 160 && z < -290) return 'dock';
  if (x < -70 && z > 40) return x < -290 && z > 280 ? 'park' : 'hill';
  if (x > 170 && z < 45) return 'foundry';
  if (x > -180 && x < -70 && z < -80) return 'market';
  if (z < -190 && x < 170) return x < -180 ? 'seafront' : 'market';
  if (x > -70 && z > -85 && x < 290) return z > 280 && x > 50 ? 'deco' : 'glass';
  if (x >= 290 && z > 45) return 'glass';
  return 'deco';
}
export const DISTRICTS: { name: string; x: number; z: number; r: number }[] = [
  { name: 'Tide Market', x: -120, z: -190, r: 130 },
  { name: 'Foundry Row', x: 285, z: -110, r: 150 },
  { name: 'Glassline', x: 120, z: 120, r: 190 },
  { name: 'Lantern Hill', x: -260, z: 240, r: 210 },
  { name: 'Breakwater', x: 285, z: -340, r: 150 },
  { name: 'Canal Loop', x: 110, z: -120, r: 70 },
];
export function districtName(x: number, z: number): string {
  if (Math.abs(x - 110) < 34 && z < 230) return 'Canal Loop';
  switch (zoneAt(x, z)) {
    case 'market': case 'seafront': return 'Tide Market';
    case 'foundry': return 'Foundry Row';
    case 'dock': return 'Breakwater';
    case 'hill': case 'park': return 'Lantern Hill';
    default: return x < -70 ? 'Tide Market' : 'Glassline';
  }
}

/** Enterable, hollow buildings. yaw is the facing of the front wall. */
export interface DoorDef { side: 'front' | 'back' | 'left' | 'right'; at: number; w: number; h: number }
export interface SiteDef {
  id: string; name: string; x: number; z: number; yaw: number; hw: number; hd: number; h: number;
  doors: DoorDef[]; style: 'brick' | 'tile' | 'plaster' | 'panel'; partition?: { z: number; doorAt: number }[];
}
const E_ = Math.PI / 2, W_ = -Math.PI / 2, S_ = Math.PI;
export const SITES: SiteDef[] = [
  { id: 'safehouse', name: 'Kittiwake Depot', x: -197, z: -240, yaw: E_, hw: 8, hd: 6.5, h: 4.4, style: 'tile', doors: [{ side: 'front', at: -3.5, w: 1.6, h: 2.5 }, { side: 'front', at: 3.2, w: 4.2, h: 3.2 }] },
  { id: 'store', name: 'Brightwater Provisions', x: -48.5, z: -140, yaw: W_, hw: 7.5, hd: 6.5, h: 4.2, style: 'tile', doors: [{ side: 'front', at: 0, w: 2.2, h: 2.6 }] },
  { id: 'kiosk', name: 'Selvedge Clothing', x: -158, z: -150, yaw: E_, hw: 4.5, hd: 3.4, h: 3.6, style: 'plaster', doors: [{ side: 'front', at: 0, w: 4.6, h: 2.7 }] },
  { id: 'garage', name: 'Oyelaran Motor Works', x: 310.5, z: -335, yaw: W_, hw: 12, hd: 9.5, h: 6, style: 'brick', doors: [{ side: 'front', at: -4, w: 5.4, h: 4.2 }, { side: 'front', at: 4.5, w: 5.4, h: 4.2 }] },
  { id: 'police', name: 'Harbor Wardens, Glassline Station', x: 190.5, z: 104, yaw: W_, hw: 13, hd: 9, h: 5, style: 'panel', doors: [{ side: 'front', at: 0, w: 3, h: 2.8 }] },
  { id: 'warehouse', name: 'Veldmark Storehouse 9', x: 238, z: -158, yaw: S_, hw: 22, hd: 15, h: 8.5, style: 'brick', doors: [{ side: 'front', at: 8, w: 1.8, h: 2.6 }, { side: 'right', at: 6, w: 1.6, h: 2.5 }, { side: 'back', at: -8, w: 5, h: 4.5 }] },
  { id: 'port', name: 'Port Control', x: 374.5, z: -318, yaw: E_, hw: 16, hd: 12, h: 5, style: 'panel', doors: [{ side: 'front', at: 0, w: 3, h: 2.8 }, { side: 'left', at: -6, w: 1.6, h: 2.5 }], partition: [{ z: -2, doorAt: 9 }] },
];
export const siteById = (id: string): SiteDef => {
  const s = SITES.find((q) => q.id === id);
  if (!s) throw new Error(`unknown site ${id}`);
  return s;
};
