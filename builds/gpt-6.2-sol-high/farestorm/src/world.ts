export type Point = { x: number; z: number };
export type Block = { x: number; z: number; width: number; depth: number; height: number; style: number; tone: number };
export const X_ROADS = [-126, -64, 0, 64, 126];
export const Z_ROADS = [-98, -42, 16, 74, 132, 190];
export const BOUNDS = { west: -143, east: 144, south: -115, north: 208 };
export const START = { x: -123.8, z: -34 };
export const ROAD_WIDTH = 16;
export const LANDMARKS = [
  { name: 'Breakwater Ferry', district: 'Harbor Loop', x: -123.8, z: 57, par: 24 },
  { name: 'Saltglass Terminal', district: 'Harbor Loop', x: -122, z: 115, par: 26 },
  { name: 'Pelican Exchange', district: 'Harbor Loop', x: -121, z: -70, par: 28 },
  { name: 'Kiteworks Market', district: 'Old Steps', x: -63, z: 38, par: 34 },
  { name: 'Meridian Dome', district: 'Civic Crown', x: 1, z: 112, par: 41 },
  { name: 'Sunward Lido', district: 'Sunward Beach', x: 67, z: 171, par: 52 },
  { name: 'Switchyard Hall', district: 'Highline', x: -16, z: 189, par: 43 },
  { name: 'Lantern Arcade', district: 'Lantern Ward', x: 122, z: 49, par: 54 },
  { name: 'Coral Junction', district: 'Lantern Ward', x: 125, z: -77, par: 55 },
  { name: 'Radio Gale', district: 'Civic Crown', x: 4, z: -65, par: 38 },
  { name: 'Daymark Gardens', district: 'Old Steps', x: -59, z: 159, par: 38 },
  { name: 'Seabank Hotel', district: 'Sunward Beach', x: 122, z: 156, par: 52 },
];

export const SHORTCUTS = [
  { name: 'Crate Run', a: { x: -117, z: 44 }, b: { x: -72, z: 44 }, ramp: true },
  { name: 'Market Passage', a: { x: -55, z: 102 }, b: { x: -8, z: 102 }, ramp: false },
  { name: 'Garden Steps', a: { x: 9, z: -14 }, b: { x: 56, z: -14 }, ramp: true },
  { name: 'Lantern Cut', a: { x: 73, z: 160 }, b: { x: 118, z: 160 }, ramp: false },
  { name: 'Dry Dock', a: { x: -117, z: 159 }, b: { x: -72, z: 159 }, ramp: false },
  { name: 'Studio Alley', a: { x: 73, z: 44 }, b: { x: 118, z: 44 }, ramp: false },
];

export function random(seed: number) {
  return () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
}
export function nearest(value: number, values: number[]) {
  return values.reduce((best, next) => Math.abs(next - value) < Math.abs(best - value) ? next : best);
}
export const distance = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.z - b.z);

const rand = random(807);
export const BUILDINGS: Block[] = [];
export const LOTS: { x: number; z: number; width: number; depth: number; arcade: boolean }[] = [];
for (let col = 0; col < X_ROADS.length - 1; col++) {
  for (let row = 0; row < Z_ROADS.length - 1; row++) {
    const x = (X_ROADS[col] + X_ROADS[col + 1]) / 2;
    const z = (Z_ROADS[row] + Z_ROADS[row + 1]) / 2;
    const arcade = SHORTCUTS.some(cut => Math.abs(cut.a.z - z) < 3 && cut.a.x < x && cut.b.x > x);
    LOTS.push({ x, z, width: X_ROADS[col + 1] - X_ROADS[col] - ROAD_WIDTH, depth: Z_ROADS[row + 1] - Z_ROADS[row] - ROAD_WIDTH, arcade });
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
      if ((row === 4 && col === 2 && sx === -1) || (col === 0 && row === 2 && sx === -1 && sz === 1)) continue;
      const width = 12 + rand() * 7;
      const height = 7 + rand() * (col === 0 ? 14 : 29);
      BUILDINGS.push({
        x: x + sx * 11.5, z: z + sz * (arcade ? 13.4 : 10.6), width,
        depth: arcade ? 9.8 : 13.5 + rand() * 4, height,
        style: Math.floor(rand() * 4), tone: Math.floor(rand() * 6),
      });
    }
  }
}

type Access = { axis: 'x' | 'z'; center: number; cross: number; snap: Point };
function accesses(p: Point): Access[] {
  const x = nearest(p.x, X_ROADS), z = nearest(p.z, Z_ROADS);
  const vertical: Access = { axis: 'z', center: x, cross: p.z, snap: { x, z: p.z } };
  const horizontal: Access = { axis: 'x', center: z, cross: p.x, snap: { x: p.x, z } };
  const a = Math.abs(p.x - x), b = Math.abs(p.z - z);
  if (a <= ROAD_WIDTH / 2 && b <= ROAD_WIDTH / 2) return [vertical, horizontal];
  return a <= b ? [vertical] : [horizontal];
}
export function routeTo(from: Point, target: Point): Point[] {
  let best: Point[] = [target];
  let lowest = Infinity;
  function consider(corners: Point[]) {
    const route = [...corners, target].filter((point, i, all) =>
      i === all.length - 1 || distance(point, i ? all[i - 1] : from) > 5);
    const cost = route.reduce((sum, point, i) => sum + distance(point, i ? route[i - 1] : from), 0);
    if (cost < lowest) {
      lowest = cost;
      best = route;
    }
  }
  for (const a of accesses(from)) for (const b of accesses(target)) {
    const entry = distance(a.snap, from) > ROAD_WIDTH / 2 ? [a.snap] : [];
    if (a.axis !== b.axis) {
      consider([...entry, a.axis === 'z' ? { x: a.center, z: b.center } : { x: b.center, z: a.center }]);
    } else if (a.center === b.center) {
      consider(entry);
    } else {
      for (const street of a.axis === 'z' ? Z_ROADS : X_ROADS) {
        const point = (center: number) => a.axis === 'z' ? { x: center, z: street } : { x: street, z: center };
        consider([...entry, point(a.center), point(b.center)]);
      }
    }
  }
  return best;
}

export function districtAt(point: Point) {
  if (point.x < -100) return 'Harbor Loop';
  if (point.z > 150) return point.x > 24 ? 'Sunward Beach' : 'Highline';
  if (point.x > 70) return 'Lantern Ward';
  return point.x < -29 ? 'Old Steps' : 'Civic Crown';
}
