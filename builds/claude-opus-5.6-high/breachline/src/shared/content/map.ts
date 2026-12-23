/**
 * Relay Station K-17. The whole level is authored here as data: collision, props, lamps, spawns, tactical
 * points and callouts. Coordinates are metres; +X east, +Z north. Tidewatch deploys west, Ironquay east.
 */
import type { MatId, Prim } from '../sim/world';
import { propColliders, type PropDef, type PropType } from './props';

export const MAP_ID = 'k17';
export const MAP_NAME = 'Relay Station K-17';
export const BOUNDS = { x0: -57.5, x1: 57.5, z0: -47, z1: 47.5 } as const;

export interface Lamp { x: number; y: number; z: number; r: number; g: number; b: number; i: number }
export interface SpawnPoint { x: number; y: number; z: number; yaw: number; group: string; side: 0 | 1 }
export interface TacPoint { x: number; y: number; z: number; name: string; lane: 0 | 1 | 2 | 3; kind: 'hold' | 'power' | 'flank'; yaw: number }
export interface Zone { name: string; x0: number; z0: number; x1: number; z1: number; y0: number; y1: number; indoor: boolean }

export const prims: Prim[] = [];
export const props: PropDef[] = [];
export const lamps: Lamp[] = [];
let paneCounter = 0;

interface Opt { solid?: boolean; shot?: boolean; vis?: boolean; yaw?: number; pane?: boolean; floorMat?: MatId; stairs?: boolean }
function box(x0: number, z0: number, x1: number, z1: number, y0: number, y1: number, mat: MatId, o: Opt = {}) {
  prims.push({
    k: 'box', x: (x0 + x1) / 2, z: (z0 + z1) / 2, hx: Math.abs(x1 - x0) / 2, hz: Math.abs(z1 - z0) / 2, y0, y1, lo: y1, yaw: o.yaw ?? 0, mat,
    solid: o.solid ?? true, shot: o.shot ?? true, vis: o.vis ?? true, pane: o.pane ? paneCounter++ : -1, floorMat: o.floorMat,
  });
}
const clip = (x0: number, z0: number, x1: number, z1: number, y0: number, y1: number) => box(x0, z0, x1, z1, y0, y1, 'clip', { shot: false, vis: false });

/** Ramp rising from `lo` to `hi` in direction dir: 'n' +z, 's' -z, 'e' +x, 'w' -x. */
function ramp(x0: number, z0: number, x1: number, z1: number, y0: number, lo: number, hi: number, dir: 'n' | 's' | 'e' | 'w', mat: MatId, stairs = false) {
  const alongX = dir === 'e' || dir === 'w';
  prims.push({
    k: 'ramp', x: (x0 + x1) / 2, z: (z0 + z1) / 2, hx: (alongX ? z1 - z0 : x1 - x0) / 2, hz: (alongX ? x1 - x0 : z1 - z0) / 2,
    y0, y1: hi, lo, yaw: { n: 0, s: Math.PI, e: Math.PI / 2, w: -Math.PI / 2 }[dir], mat, solid: true, shot: true, vis: true, pane: -1, stairs,
  });
}

interface Opening { a: number; b: number; y0?: number; y1?: number; glass?: boolean }
/** Straight wall along X (axis 'x', at z=at) or Z, split around openings. */
function wall(axis: 'x' | 'z', at: number, from: number, to: number, y0: number, y1: number, th: number, mat: MatId, openings: Opening[] = []) {
  const seg = (a: number, b: number, ya: number, yb: number, m: MatId, o: Opt = {}, t = th) => {
    if (b - a < 1e-4 || yb - ya < 1e-4) return;
    if (axis === 'x') box(a, at - t / 2, b, at + t / 2, ya, yb, m, o); else box(at - t / 2, a, at + t / 2, b, ya, yb, m, o);
  };
  let c = from;
  for (const op of [...openings].sort((p, q) => p.a - q.a)) {
    seg(c, op.a, y0, y1, mat);
    const a = op.y0 ?? y0, b = op.y1 ?? y0 + 2.35;
    seg(op.a, op.b, y0, a, mat); seg(op.a, op.b, b, y1, mat);
    if (op.glass) {
      const n = Math.max(1, Math.round((op.b - op.a) / 1.6)), w = (op.b - op.a) / n;
      for (let i = 0; i < n; i++) seg(op.a + w * i + 0.03, op.a + w * (i + 1) - 0.03, a, b, 'glass', { pane: true }, 0.05);
    }
    c = op.b;
  }
  seg(c, to, y0, y1, mat);
}

/** Horizontal slab with rectangular holes. */
function slab(x0: number, z0: number, x1: number, z1: number, y0: number, y1: number, mat: MatId, holes: [number, number, number, number][] = []) {
  const xs = [...new Set([x0, x1, ...holes.flatMap((h) => [h[0], h[2]])])].filter((x) => x >= x0 && x <= x1).sort((a, b) => a - b);
  for (let i = 0; i < xs.length - 1; i++) {
    const a = xs[i]!, b = xs[i + 1]!, mid = (a + b) / 2;
    const cut = holes.filter((h) => h[0] < mid && h[2] > mid).sort((p, q) => p[1] - q[1]);
    let z = z0;
    for (const h of cut) { if (h[1] > z) box(a, z, b, Math.min(h[1], z1), y0, y1, mat); z = Math.max(z, h[3]); }
    if (z < z1) box(a, z, b, z1, y0, y1, mat);
  }
}

function prop(t: PropType, x: number, z: number, yaw = 0, y = 0, s = 1, v = 0, text?: string) {
  props.push({ t, x, y, z, yaw, s, v, text });
  const c = Math.cos(yaw), sn = Math.sin(yaw);
  for (const [lx, lz, hx, hz, a, b, mat, k, shot] of propColliders(t, s, v)) {
    prims.push({ k: k ?? 'box', x: x + lx * c + lz * sn, z: z - lx * sn + lz * c, hx, hz, y0: y + a, y1: y + b, lo: y + b, yaw, mat, solid: true, shot: shot ?? true, vis: false, pane: -1 });
  }
}
const lamp = (x: number, y: number, z: number, i = 1, warm = 0) => {
  lamps.push({ x, y: y - 0.14, z, r: 1, g: warm ? 0.78 : 0.97, b: warm ? 0.52 : 0.92, i });
};
const E = Math.PI / 2;

// ───────────────────────── Ground, tunnel and ridge ─────────────────────────
const HOLE_A: [number, number, number, number] = [-29, -12.5, -20, -9.5];
const HOLE_B: [number, number, number, number] = [20, -6.5, 29, -3.5];
const HOLE_C: [number, number, number, number] = [-1.5, -23, 1.5, -14];
slab(-57.5, -47, -44, 26, -0.4, 0, 'asphalt');
slab(44, -47, 57.5, 26, -0.4, 0, 'asphalt');
slab(-44, 16, 44, 26, -0.4, 0, 'asphalt');
slab(-44, -47, 44, -18, -0.4, 0, 'gravel', [HOLE_C]);
slab(-44, -18, -20, -16, -0.4, 0, 'gravel'); slab(20, -18, 44, -16, -0.4, 0, 'gravel');
slab(-20, -18, 20, 16, -0.4, 0, 'plating', [HOLE_C]);
slab(-44, -16, -20, 16, -0.4, 0, 'floor', [HOLE_A]);
slab(20, -16, 44, 16, -0.4, 0, 'concrete', [HOLE_B]);

// Service tunnel: west stair → chamber → east stair, plus a south exit.
const TF = -3.2, TC = -0.4;
ramp(-29, -12.5, -20, -9.5, -3.6, 0, TF, 'e', 'concrete', true);
ramp(20, -6.5, 29, -3.5, -3.6, TF, 0, 'e', 'concrete', true);
ramp(-1.5, -23, 1.5, -14, -3.6, TF, 0, 's', 'concrete', true);
box(-20, -12.5, -7, -9.5, -3.6, TF, 'tunnel'); box(-7, -14, 7, -2, -3.6, TF, 'tunnel'); box(7, -6.5, 20, -3.5, -3.6, TF, 'tunnel');
wall('x', -9.35, -29, -7, -3.6, TC, 0.3, 'tunnel'); wall('x', -12.65, -29, -7, -3.6, TC, 0.3, 'tunnel');
wall('x', -3.35, 7, 29, -3.6, TC, 0.3, 'tunnel'); wall('x', -6.65, 7, 29, -3.6, TC, 0.3, 'tunnel');
wall('x', -1.85, -7.3, 7.3, -3.6, TC, 0.3, 'tunnel'); wall('x', -14.15, -7.3, 7.3, -3.6, TC, 0.3, 'tunnel', [{ a: -1.5, b: 1.5, y0: TF, y1: TC }]);
wall('z', -7.15, -14, -2, -3.6, TC, 0.3, 'tunnel', [{ a: -12.5, b: -9.5, y0: TF, y1: TC }]);
wall('z', 7.15, -14, -2, -3.6, TC, 0.3, 'tunnel', [{ a: -6.5, b: -3.5, y0: TF, y1: TC }]);
wall('z', -1.65, -23, -14.3, -3.6, TC, 0.3, 'tunnel'); wall('z', 1.65, -23, -14.3, -3.6, TC, 0.3, 'tunnel');
prop('pillar', -2.6, -8, 0, TF, 2.8); prop('pillar', 2.6, -8, 0, TF, 2.8);
prop('genset', 4.6, -12.6, 0, TF); prop('hardcase', -5.6, -3.2, 0.2, TF); prop('barrels', -5.9, -13, 1, TF); prop('hardcase', 5.7, -3, 0.1, TF);
prop('pipehigh', -13.5, -12.0, 0, TF - 0.8, 13); prop('pipehigh', 13.5, -6.0, 0, TF - 0.8, 13);
for (const [x, z] of [[-24, -11], [-16, -11], [-10, -11], [-4.5, -5], [4.5, -5], [0, -11.5], [10, -5], [16, -5], [24, -5]] as const) { prop('ceillamp', x, z, 0, TC, 1, 1); lamp(x, TC, z, 0.95, 1); }
lamp(0, -0.6, -16.5, 0.6, 1);

// North ridge (solid terrace) with retaining wall and crossings.
const R = 2.4;
box(-57.5, 26, 57.5, 47.5, -0.4, R, 'gravel');
ramp(-56.2, 14, -51.2, 26, -0.4, 0, R, 'n', 'concrete');
ramp(51.2, 14, 56.2, 26, -0.4, 0, R, 'n', 'concrete');
ramp(-14.5, 19.5, -10.5, 26, -0.4, 0, R, 'n', 'concrete', true);
ramp(10.5, 19.5, 14.5, 26, -0.4, 0, R, 'n', 'concrete', true);
ramp(-41, 19.5, -38, 26, -0.4, 0, R, 'n', 'concrete', true);
// Parapet along the southern lip of the ridge
for (const [a, b] of [[-51, -41.2], [-37.8, -28], [-25.5, -14.7], [-10.3, -4], [-1, 10.3], [14.7, 24], [27, 32.8], [36.2, 51]] as const) box(a, 26, b, 26.35, R, R + 0.95, 'concrete');
// Cross walls that break the marksman lane
wall('z', -44, 26, 47, R, R + 3, 0.5, 'concrete', [{ a: 29, b: 33, y1: R + 3 }, { a: 40, b: 43.5, y1: R + 3 }]);
wall('z', 44, 26, 47, R, R + 3, 0.5, 'concrete', [{ a: 29, b: 33, y1: R + 3 }, { a: 40, b: 43.5, y1: R + 3 }]);
prop('radome', 0, 37.5, 0, R);
prop('container', -26, 40, E + 0.05, R, 1, 0); prop('container', 26, 40.2, E - 0.06, R, 1, 1);
prop('rock', -40, 31.2, 0.4, R, 1.5, 0); prop('rock', 40, 31.2, 1.1, R, 1.5, 0);
prop('rock', -40.4, 41.8, 1.9, R, 1.4, 0); prop('rock', 40.4, 41.6, 0.7, R, 1.4, 0);
prop('rock', -16, 34, 0.3, R, 1.0, 1); prop('rock', 17, 33.6, 2.2, R, 1.0, 1); prop('rock', -9, 43.6, 1.2, R, 1.3, 0); prop('rock', 10, 43.8, 2.6, R, 1.3, 0);
prop('barrier', -31, 31, E, R); prop('barrier', 31, 31.2, E, R); prop('barrier', -20.5, 29.8, 0.3, R); prop('barrier', 21, 30, -0.3, R);
prop('barrier', -33.5, 44.2, E, R); prop('barrier', 33.5, 44.2, E, R); prop('genset', -19, 42.8, 0, R); prop('genset', 19, 42.8, 0, R);
prop('crate', -30.2, 36.4, 0.3, R); prop('crate', 30.3, 36.6, 0.6, R); prop('crate', -6.6, 31, 0.4, R); prop('crate', 6.8, 31.4, 0.1, R, 0.85); prop('mast', -7.5, 36.8, 0, R); prop('windsock', 55, 45, 0, R);
prop('acunit', 5.6, 41, 0.6, R); prop('barrels', 36, 37, 0, R); prop('barrels', -36, 38, 2, R);

// ───────────────────────── West operations wing ─────────────────────────
const H = 3.5, RF = 3.9;
const outer: MatId = 'panel', inner: MatId = 'interior';
wall('z', -44, -16, 16, 0, RF, 0.35, outer, [{ a: 10, b: 12.4 }, { a: -9, b: -6.6 }, { a: -2.5, b: 2.5, y0: 2.3, y1: 3.0, glass: true }]);
wall('z', -20, -16, 16, 0, RF, 0.35, outer, [{ a: 13, b: 15.4 }, { a: -15.4, b: -13 }, { a: -3.5, b: 4.7, y0: 1.0, y1: 2.7, glass: true }]);
wall('x', 16, -44.17, -19.83, 0, RF, 0.35, outer, [{ a: -30.4, b: -28 }, { a: -41, b: -37.8, y0: 1.2, y1: 2.5, glass: true }]);
wall('x', -16, -44.17, -19.83, 0, RF, 0.35, outer, [{ a: -38.2, b: -35.8 }, { a: -27.5, b: -24.3, y0: 1.2, y1: 2.5, glass: true }]);
slab(-44.3, -16.3, -19.7, 16.3, H, RF, 'ceiling');
box(-44.4, -16.4, -19.6, 16.4, RF, RF + 0.12, 'roof');
for (const [a, b, c, d] of [[-44.5, -16.5, -19.5, -16.1], [-44.5, 16.1, -19.5, 16.5], [-44.5, -16.1, -44.1, 16.1], [-19.9, -16.1, -19.5, 16.1]] as const) box(a, b, c, d, RF + 0.12, RF + 0.62, 'panel');
wall('z', -32, 6, 15.83, 0, H, 0.2, inner, [{ a: 7.6, b: 9.8 }]);
wall('x', 6, -43.83, -20.17, 0, H, 0.2, inner, [{ a: -35, b: -32.6 }, { a: -26.4, b: -24.2 }]);
wall('x', -5, -43.83, -20.17, 0, H, 0.2, inner, [{ a: -42, b: -39.8 }, { a: -35, b: -32.6 }, { a: -30.8, b: -28.6 }]);
wall('z', -35.1, -5, 6, 0, H, 0.2, inner, [{ a: -1.1, b: 1.1 }]);
wall('z', -32.5, -5, 6, 0, H, 0.2, inner, [{ a: -4.2, b: -1.8 }, { a: -1.6, b: 5.4, y0: 0.9, y1: 2.6, glass: true }]);
// Control room
prop('console', -21.2, 0.6, E, 0, 6); prop('console', -26.6, 1.8, 0.0, 0, 4.2); prop('desk', -29.6, 4.7, 0, 0, 2.4); prop('rack', -21.0, -4.2, 0); prop('rack', -22.0, -4.2, 0); prop('desk', -26.2, -2.3, 0, 0, 2.6, 1);
// Server room
for (const z of [-3.4, 1.9, 4.6]) for (let i = 0; i < 4; i++) prop('rack', -42.6 + i * 1.5, z, E);
// Break room / comms office
prop('desk', -39, 9.2, 0, 0, 2.4, 1); prop('lockers', -41.6, 15.4, 0, 0, 3); prop('bench', -36.8, 12.6, E, 0, 2); prop('shelf', -33.4, 14.0, E, 0, 2.6);
prop('desk', -28, 11.6, E, 0, 3); prop('desk', -24.4, 9.2, 0, 0, 2.6); prop('shelf', -21, 9.4, E, 0, 3); prop('console', -23.6, 14.2, 0, 0, 2.4); prop('hardcase', -30.7, 13.6, 0.3);
// Locker hall
prop('lockers', -39.4, -11.4, E, 0, 3.4); prop('lockers', -34.4, -9.6, E, 0, 3.6); prop('lockers', -34.4, -14.4, E, 0, 2.4); prop('bench', -37, -12, E, 0, 2); prop('hardcase', -24.4, -15.1, 0.05);
prop('lockers', -42.2, -15.5, 0, 0, 2.6); prop('crate', -30.8, -6.9, 0.2, 0, 0.9);
prop('railing', -24.5, -9.38, 0, 0, 9); prop('railing', -24.5, -12.62, 0, 0, 9);
for (const [x, z] of [[-41, 12], [-36, 9], [-29, 12.5], [-23.5, 11.5], [-29.5, 1.5], [-23.8, 1.5], [-26.5, -2.8], [-33.8, 3], [-33.8, -3], [-41, 0.4], [-37.4, 0.4], [-41, -12.5], [-36.8, -8], [-32, -13], [-25, -7.2], [-24.5, -14.3]] as const) { prop('ceillamp', x, z, 0, H, 1, 0); lamp(x, H, z, 1.15); }

// ───────────────────────── East maintenance bay ─────────────────────────
const BH = 8;
wall('z', 20, -16, 16, 0, BH, 0.3, 'corrugated', [{ a: 4, b: 11, y1: 4.4 }, { a: -12.6, b: -10.2 }, { a: -9, b: -1.5, y0: 4.15, y1: 5.7 }]);
wall('z', 44, -16, 16, 0, BH, 0.3, 'corrugated', [{ a: 8.4, b: 11.4, y1: 3 }, { a: -9.4, b: -6.8 }, { a: -2, b: 4, y0: 5, y1: 6.6, glass: true }]);
wall('x', 16, 19.85, 44.15, 0, BH, 0.3, 'corrugated', [{ a: 38, b: 40.4 }]);
wall('x', -16, 19.85, 44.15, 0, BH, 0.3, 'corrugated', [{ a: 26, b: 28.4 }, { a: 31, b: 41, y0: 5, y1: 6.6, glass: true }]);
// Bridge doorway is cut through the north wall by rebuilding that strip.
{
  const i = prims.findIndex((p) => p.mat === 'corrugated' && p.vis && Math.abs(p.z - 16) < 0.01 && p.y0 === 0 && p.x < 38 && p.hx > 5);
  prims.splice(i, 1);
  wall('x', 16, 19.85, 38, 0, BH, 0.3, 'corrugated', [{ a: 33, b: 36, y0: 3.2, y1: 5.6 }]);
}
slab(19.7, -16.3, 44.3, 16.3, BH, BH + 0.3, 'roof', [[24, -11, 40, -8], [24, -1.5, 40, 1.5], [24, 8, 40, 11]]);
for (const z of [-12.2, -7, -2.6, 2.6, 7, 12]) prop('truss', 32, z, 0, BH, 24);
prop('crane', 32, 3.6, 0, 6.6, 1);
// South/west catwalk: the penetrable power position over the courtyard
box(20.3, -15.7, 23, 1, 3.05, 3.2, 'grating'); box(23, -15.7, 43.7, -13.2, 3.05, 3.2, 'grating');
ramp(41, -13.2, 43.7, -4, 2.9, 0.1, 3.2, 's', 'grating', true); prims[prims.length - 1]!.y0 = 0;
box(22.94, -10.5, 23.0, 1, 3.2, 4.2, 'sheet'); box(20.3, 0.94, 23, 1, 3.2, 4.2, 'sheet');
prop('railing', 32, -13.24, 0, 3.2, 17.8); prop('railing', 22.97, -11.85, E, 3.2, 2.6); prop('railing', 40.98, -8.6, E, 0, 9.2, 320);
// North catwalk and bridge to the ridge
box(31, 13.2, 43.7, 15.7, 3.05, 3.2, 'grating'); ramp(22, 13.2, 31, 15.7, 0, 0, 3.2, 'e', 'grating', true);
prop('railing', 37.35, 13.24, 0, 3.2, 12.7);
ramp(33, 16, 36, 26.1, 2.1, 3.2, R, 'n', 'grating');
prims[prims.length - 1]!.y0 = 2.15;
prop('railing', 33.03, 21, E, 2.4, 10, 80); prop('railing', 35.97, 21, E, 2.4, 10, 80); prop('railing', 26.5, 13.18, 0, 0, 9, 320);
prop('crawler', 33.2, 1.6, 0.12); prop('forklift', 25.6, 12, -2.4); prop('container', 38.6, -5.6, E, 0, 1, 2);
prop('crate', 26, 1.4, 0.2); prop('crate', 27.3, 1.2, 0.05, 0, 0.9); prop('crate', 26.4, 1.3, 0.5, 1.2, 0.7); prop('shelf', 29.5, 12.2, 0, 0, 3.4); prop('hardcase', 24, -14.8, 0.1); prop('barrels', 43, 6.2, 0); prop('spool', 36.4, 9.4, 0.4);
prop('genset', 31, -9.2, E); prop('pallet', 40.6, 12, 0.1); prop('barrier', 24.6, -9.4, E); prop('hardcase', 21.2, -14.8, 0.05, 3.2); prop('hardcase', 21.1, -3.8, E, 3.2); prop('lockers', 43.5, -2.0, E, 0, 3); prop('hardcase', 41.8, 14.9, 0, 3.2);
prop('railing', 24.5, -3.38, 0, 0, 9); prop('railing', 24.5, -6.62, 0, 0, 9);
for (const [x, z] of [[26, -4], [32, -4], [38, -4], [26, 5], [32, 5.5], [38, 5], [26, -12], [38, -12], [38, 12]] as const) { prop('ceillamp', x, z, 0, 7.2, 1, 2); lamp(x, 7.2, z, 2.6, 1); }
lamp(28, 3.0, -14.5, 0.7, 1); lamp(37, 3.0, -14.5, 0.7, 1); lamp(37, 3.0, 14.5, 0.7, 1); prop('ceillamp', 28, -14.5, 0, 3.05, 1, 1); prop('ceillamp', 37, -14.5, 0, 3.05, 1, 1); prop('ceillamp', 37, 14.5, 0, 3.05, 1, 1);

// ───────────────────────── Central dish courtyard ─────────────────────────
prop('dish', 0, 4, 0.5);
prop('container', -12.6, 15.2, 0.0, 0, 1, 1); prop('container', 13.2, -11.2, E + 0.04, 0, 1, 0);
prop('barrier', -6.6, -4.4, 0.25); prop('barrier', 7.2, 12.2, 0.2); prop('barrier', -14.6, 3.4, E); prop('barrier', 14.4, 1.8, E); prop('barrier', 0.4, 14.8, 0.05); prop('barrier', 7.4, -4.2, -0.3); prop('barrier', -8.4, 9.6, E - 0.2);
prop('planter', -10.4, -10.4, E, 0, 3.4); prop('planter', 9.6, 7.0, E, 0, 3.0); prop('crate', 15.2, 7.8, 0.3); prop('crate', 16.4, 8.2, 0.1, 0, 0.85); prop('crate', -16.6, -7.8, 0.5); prop('hardcase', -15.4, -8.6, 0.9);
prop('genset', -3.4, -13.0, 0.0); prop('spool', 4.4, 18.6, 0.4); prop('acunit', -18.6, 8.6, E); prop('acunit', -18.6, 10.8, E); prop('barrels', 17.8, -6, 0.5); prop('pallet', 6.6, -15.6, 0.3); prop('barrels', -5.6, 21.4, 0.3);
prop('lamp', -9.2, 22.6, 0); prop('lamp', 9.2, 22.6, 0); prop('lamp', -17.6, -16.6, E); prop('lamp', 17.6, -16.6, -E); prop('container', 1.2, 23.6, 0, 0, 1, 2);
prop('railing', -1.62, -18.6, E, 0, 8.8); prop('railing', 1.62, -18.6, E, 0, 8.8); prop('railing', 0, -14.05, 0, 0, 3.2);
// Courtyard / utility divide: low walls with gaps
for (const [a, b] of [[-20, -14.5], [-11, -5], [5, 9.5], [13, 20]] as const) box(a, -18.2, b, -17.8, 0, 1.1, 'concrete');
// Alley dividers
box(-20.4, 16.2, -19.9, 21.4, 0, 3, 'panel'); box(19.9, 16.2, 20.4, 21.4, 0, 3, 'panel');
prop('container', -30.5, 21.6, 0.02, 0, 1, 2); prop('crate', -25.6, 18.2, 0.3); prop('container', 28, 22.8, 0, 0, 1, 1); prop('crate', 24.2, 19.4, 0.4); prop('barrels', 41, 24.6, 0); prop('acunit', -36, 17.2, 0); prop('hardcase', 31.4, 18.2, 0.4);

// ───────────────────────── Spawn yards ─────────────────────────
wall('z', -44, 16, 26, 0, 4.4, 0.4, 'panel', [{ a: 18.6, b: 21.6, y1: 3 }]); wall('z', 44, 16, 26, 0, 4.4, 0.4, 'panel', [{ a: 18.6, b: 21.6, y1: 3 }]);
wall('z', -44, -47, -16, 0, 3, 0.4, 'panel', [{ a: -22.4, b: -19.2, y1: 3 }, { a: -40.4, b: -37, y1: 3 }]); wall('z', 44, -47, -16, 0, 3, 0.4, 'panel', [{ a: -22.4, b: -19.2, y1: 3 }, { a: -40.4, b: -37, y1: 3 }]);
// Blast screens stand inside every yard opening so no lane can see into a spawn.
for (const s of [-1, 1] as const) {
  const scr = (x: number, a: number, b: number, y = 0, h = 2.7) => box(s * x - 0.12, a, s * x + 0.12, b, y, y + h, 'orange');
  scr(47.2, 17, 23.2); scr(47.4, -24, -17.6); scr(47.4, -42.6, -35); scr(47, 27.4, 34.6, R, 3); scr(47, 38.4, 45, R, 3); scr(46.9, -11, -4.8);
  if (s < 0) scr(46.9, 8.8, 13.8);
}
for (const s of [-1, 1] as const) {
  prop('container', s * 47.6, s < 0 ? 2.4 : 9.4, E, 0, 1, s < 0 ? 0 : 1); prop('barrier', s * 48.4, -13, 0); prop('barrier', s * 50.4, 14.4, 0.1); prop('hardcase', s * 55.8, -4, E); prop('crate', s * 55.6, 6, 0.2); prop('crate', s * 55.4, -8.2, 0.4, 0, 0.9);
  prop('pallet', s * 55.8, 9.4, 0); prop('lamp', s * 56, -15, s > 0 ? -E : E); prop('lamp', s * 56, 12, s > 0 ? -E : E); prop('container', s * 49.6, -24.6, 0.1, 0, 1, 2); prop('barrels', s * 55, -20, 0); prop('barrier', s * 49, -33, E); prop('genset', s * 55.4, -30, E); prop('rock', s * 54, -44, 1, 0, 1.2, 0);
}

// ───────────────────────── South utility route ─────────────────────────
for (const s of [-1, 1] as const) {
  prop('pipelow', s * 34, -26.4, 0, 0, 10); prop('pipelow', s * 19.2, -26.4, 0, 0, 11); prop('pipehigh', s * 27, -31, 0, 0, 30); prop('pipehigh', s * 27, -23, 0, -0.2, 32);
  prop('tank', s * 34.5, -37.5, s, 0, 1); prop('tank', s * 24.6, -41, s, 0, 0.9); prop('valve', s * 28.8, -26.4, 0); prop('valve', s * 24.9, -26.4, 0); prop('valve', s * 13.4, -26.4, 0);
  wall('z', s * 15, -47, -30, 0, 3, 0.4, 'concrete', [{ a: -36.6, b: -33.4, y1: 3 }, { a: -46.4, b: -43.6, y1: 3 }]);
  prop('container', s * 9.4, -24.6, s * 0.12, 0, 1, s < 0 ? 0 : 2); prop('barrels', s * 20, -33.4, 0); prop('crate', s * 29.6, -34.4, 0.2); prop('crate', s * 40.6, -30, 0.4); prop('barrier', s * 18.8, -21, E); prop('barrier', s * 40, -20.6, E); prop('genset', s * 29, -45.4, 0); prop('pallet', s * 38.8, -43.8, 0.4); prop('barrier', s * 20.4, -44.6, E); prop('acunit', s * 41.6, -33.6, E);
  prop('lamp', s * 27, -28.8, 0); prop('hardcase', s * 32.4, -21.6, 0.4); prop('spool', s * 26.4, -19.2, 1.2);
}
// Pump house
wall('z', -7, -42, -32, 0, 3.4, 0.3, 'panel', [{ a: -40.6, b: -38.2 }]); wall('z', 7, -42, -32, 0, 3.4, 0.3, 'panel', [{ a: -35.8, b: -33.4 }]);
wall('x', -32, -7.15, 7.15, 0, 3.4, 0.3, 'panel', [{ a: -4.6, b: -2.2 }, { a: 1.6, b: 5, y0: 1.2, y1: 2.4, glass: true }]); wall('x', -42, -7.15, 7.15, 0, 3.4, 0.3, 'panel', [{ a: 2, b: 4.4 }]);
slab(-7.3, -42.3, 7.3, -31.7, 3.4, 3.8, 'roof'); box(-7, -42, 7, -32, 0, 0.02, 'floor');
prop('genset', 0, -37, E); prop('valve', 4.9, -39.8, 0); prop('valve', -4.8, -35, 0); prop('hardcase', 5.4, -36.9, 0.3); prop('lockers', -2.6, -41.6, 0, 0, 2.4);
for (const [x, z] of [[-3.5, -37], [3.5, -37]] as const) { prop('ceillamp', x, z, 0, 3.4, 1, 1); lamp(x, 3.4, z, 1.1, 1); }
prop('mast', 0, -45.4, 0.4); prop('barrier', -10.8, -29.8, 0.4); prop('barrier', 10.8, -29.6, -0.4);

// ───────────────────────── Perimeter ─────────────────────────
for (const [a, b, c, d, y] of [[-57.5, -47, -57.1, 26, 0], [57.1, -47, 57.5, 26, 0], [-57.1, -47, 57.1, -46.6, 0], [-57.5, 26, -57.1, 47.5, R], [57.1, 26, 57.5, 47.5, R], [-57.1, 47.1, 57.1, 47.5, R]] as const) box(a, b, c, d, y - 0.4, y + 1.1, 'concrete');
clip(-59, -49, -57.1, 49, -1, 12); clip(57.1, -49, 59, 49, -1, 12); clip(-59, -49, 59, -46.6, -1, 12); clip(-59, 47.1, 59, 49, -1, 12);

// Signage and wall dressing (visual only). `s` is the sign width; text is drawn on a shared atlas.
const sign = (x: number, y: number, z: number, yaw: number, s: number, text: string, v = 0) => prop('sign', x, z, yaw, y, s, v, text);
sign(-44.2, 3.1, 6, -E, 5, 'OPS WING'); sign(-19.8, 3.25, 9.2, E, 4.4, 'OPS WING'); sign(19.82, 6.6, 7.5, -E, 6, 'BAY 2'); sign(44.18, 6.2, 9.9, E, 6, 'BAY 2');
sign(-19.8, 3.2, -9, E, 4, 'K-17', 1); sign(20.42, 2.3, 18.8, E, 2.4, 'RIDGE ↑', 2); sign(-20.42, 2.3, 18.8, -E, 2.4, 'RIDGE ↑', 2); sign(-43.78, 2.2, -29, E, 2.6, 'UTILITY', 2); sign(43.78, 2.2, -29, -E, 2.6, 'UTILITY', 2);
sign(0, 2.9, -31.82, 0, 3, 'PUMP HOUSE', 1); sign(-32, 3.2, 16.2, 0, 3, 'COMMS', 1); sign(-29.5, 2.8, -5.12, Math.PI, 2.2, 'CONTROL', 1); sign(0, -0.9, -2.02, Math.PI, 3.2, 'TUNNEL 01', 2); sign(32, 6.9, 16.18, 0, 6, 'K-17', 1); sign(32, 6.9, -16.18, Math.PI, 6, 'BAY 2', 0);
for (const [x, z, y] of [[-44.4, 13.6, 1.1], [-19.6, 11.8, 1.1], [44.3, 6.8, 1.1], [19.7, 12.2, 1.1]] as const) prop('extinguisher', x, z, x < 0 === x < -30 ? -E : E, y);

// ───────────────────────── Spawns, tactical points, callouts ─────────────────────────
export const spawns: SpawnPoint[] = [];
for (const side of [0, 1] as const) {
  const s = side === 0 ? -1 : 1, yaw = side === 0 ? E : -E;
  for (const [x, z] of [[54, 1], [52.4, -2], [54, -6], [51.6, -9], [53, 4.4], [52, 8], [53.6, -11.6], [51, 11.4]] as const) spawns.push({ x: s * x, y: 0, z, yaw, group: side ? 'East yard' : 'West yard', side });
  for (const [x, z] of [[54, 33], [51, 36], [54.6, 39], [51.5, 44]] as const) spawns.push({ x: s * x, y: R, z, yaw, group: side ? 'Northeast ridge' : 'Northwest ridge', side });
  for (const [x, z] of [[54, -26.6], [52, -35.4], [54.6, -37.6], [50.4, -42]] as const) spawns.push({ x: s * x, y: 0, z, yaw, group: side ? 'Southeast yard' : 'Southwest yard', side });
}
export const tacPoints: TacPoint[] = ([
  [-22.4, 0, -1.4, 'Control window', 1, 'power', E], [-24.6, 0, 7.4, 'Comms door', 1, 'hold', E], [-22, 0, 14.3, 'Ops north exit', 1, 'hold', E], [-21.6, 0, -14.2, 'Ops south exit', 1, 'hold', E],
  [-33.8, 0, 0, 'Ops corridor', 1, 'hold', 0], [-37, 0, 13, 'Break room', 1, 'flank', E], [-37, 0, -7, 'Locker hall', 1, 'flank', E],
  [21.6, 3.2, -4.2, 'Bay catwalk', 1, 'power', -E], [21.6, 3.2, -8, 'Bay overlook', 1, 'power', -E], [35, 3.2, -14.4, 'South catwalk', 1, 'flank', 0], [36, 3.2, 14.4, 'North catwalk', 0, 'hold', Math.PI], [24.4, 0, 8.6, 'Bay door', 1, 'hold', -E], [24, 0, -11.6, 'Bay side door', 1, 'hold', -E], [38, 0, 2, 'Crawler', 1, 'flank', -E], [29.8, 0, -12, 'Bay south', 1, 'flank', -E],
  [-6.8, 0, -5.6, 'Dish southwest', 1, 'hold', E], [7.6, 0, -5.6, 'Dish southeast', 1, 'hold', -E], [-9.6, 0, 9, 'Dish northwest', 1, 'hold', E], [7.2, 0, 13.6, 'Dish northeast', 1, 'hold', -E], [-15.8, 0, 3, 'Courtyard west', 1, 'hold', E], [15.8, 0, 2, 'Courtyard east', 1, 'hold', -E], [0.4, 0, 16.4, 'Courtyard north', 1, 'hold', Math.PI],
  [-11.6, 2.4, 28, 'West stair', 0, 'power', Math.PI], [12.6, 2.4, 28, 'East stair', 0, 'power', Math.PI], [-21, 2.4, 31.4, 'Ridge west', 0, 'hold', E], [21, 2.4, 31.6, 'Ridge east', 0, 'hold', -E], [-32.4, 2.4, 31, 'Ridge far west', 0, 'hold', E], [32.4, 2.4, 31, 'Ridge far east', 0, 'hold', -E], [-16, 2.4, 41, 'Radome west', 0, 'flank', E], [16, 2.4, 41, 'Radome east', 0, 'flank', -E],
  [-34, 0, 19, 'West alley', 0, 'flank', E], [32, 0, 19.4, 'East alley', 0, 'flank', -E], [0, 0, 20.6, 'North court', 0, 'hold', Math.PI],
  [-4.6, -3.2, -10.4, 'Tunnel west', 3, 'flank', E], [4.6, -3.2, -5.6, 'Tunnel east', 3, 'flank', -E], [0, -3.2, -12, 'Tunnel junction', 3, 'hold', Math.PI],
  [-10.8, 0, -28.4, 'Utility west', 2, 'hold', E], [10.8, 0, -28.4, 'Utility east', 2, 'hold', -E], [-26, 0, -34, 'Tank farm west', 2, 'hold', E], [26, 0, -34, 'Tank farm east', 2, 'hold', -E], [-4, 0, -39.4, 'Pump house', 2, 'hold', E], [4.4, 0, -34.6, 'Pump house east', 2, 'hold', -E], [-20, 0, -22.6, 'Pipes west', 2, 'flank', E], [20, 0, -22.6, 'Pipes east', 2, 'flank', -E], [-34, 0, -20, 'Ops south', 2, 'flank', E], [34, 0, -20, 'Bay flank', 2, 'flank', -E], [0, 0, -26, 'Tunnel mouth', 2, 'hold', 0],
] as [number, number, number, string, 0 | 1 | 2 | 3, TacPoint['kind'], number][]).map(([x, y, z, name, lane, kind, yaw]) => ({ x, y, z, name, lane, kind, yaw }));

export const zones: Zone[] = [
  { name: 'Service Tunnel', x0: -29, z0: -23, x1: 29, z1: -1.8, y0: -4, y1: -0.5, indoor: true },
  { name: 'Control Room', x0: -32.5, z0: -5, x1: -20, z1: 6, y0: -0.4, y1: 3.8, indoor: true },
  { name: 'Server Room', x0: -44, z0: -5, x1: -35, z1: 6, y0: -0.4, y1: 3.8, indoor: true },
  { name: 'Locker Hall', x0: -44, z0: -16, x1: -20, z1: -5, y0: -0.4, y1: 3.8, indoor: true },
  { name: 'Ops Wing', x0: -44, z0: -16, x1: -20, z1: 16, y0: -0.4, y1: 3.8, indoor: true },
  { name: 'Bay Catwalk', x0: 20, z0: -16, x1: 44, z1: 16, y0: 2.8, y1: 7.9, indoor: true },
  { name: 'Maintenance Bay', x0: 20, z0: -16, x1: 44, z1: 16, y0: -0.4, y1: 7.9, indoor: true },
  { name: 'Pump House', x0: -7, z0: -42, x1: 7, z1: -32, y0: -0.4, y1: 3.4, indoor: true },
  { name: 'North Ridge', x0: -44, z0: 26, x1: 44, z1: 47, y0: 1.5, y1: 20, indoor: false },
  { name: 'West Alley', x0: -44, z0: 16, x1: -20, z1: 26, y0: -0.4, y1: 20, indoor: false },
  { name: 'East Alley', x0: 20, z0: 16, x1: 44, z1: 26, y0: -0.4, y1: 20, indoor: false },
  { name: 'Dish Courtyard', x0: -20, z0: -18, x1: 20, z1: 26, y0: -0.4, y1: 20, indoor: false },
  { name: 'Utility Route', x0: -44, z0: -47, x1: 44, z1: -16, y0: -0.4, y1: 20, indoor: false },
  { name: 'West Yard', x0: -58, z0: -47, x1: -44, z1: 48, y0: -0.4, y1: 20, indoor: false },
  { name: 'East Yard', x0: 44, z0: -47, x1: 58, z1: 48, y0: -0.4, y1: 20, indoor: false },
];
export function zoneAt(x: number, y: number, z: number): Zone | null {
  for (const q of zones) if (x >= q.x0 && x <= q.x1 && z >= q.z0 && z <= q.z1 && y >= q.y0 && y <= q.y1) return q;
  return null;
}
