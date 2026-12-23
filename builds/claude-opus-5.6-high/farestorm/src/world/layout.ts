/**
 * Galeport's road skeleton: a warped 12x9 street grid with authored heights.
 * Pure data and maths: no rendering or physics imports, so the sim, the tests
 * and the renderer all read the same city.
 *
 * Axes: +x east, +z north, +y up. Heading yaw: forward = (sin yaw, cos yaw).
 */
import { clamp, clamp01, lerp, V2, V3 } from "../core/math";

export const COLS = 12, ROWS = 9;
export const SIDEWALK = 4, CURB = 0.16, WATER_Y = 0;
export type District = "beach" | "steps" | "civic" | "lantern" | "harbor" | "highline";

export interface RNode { id: number; i: number; j: number; x: number; z: number; y: number; inc: Inc[]; corners: Corner[] }
export interface Inc { edge: REdge; out: 1 | -1; dx: number; dz: number; ang: number }
/** Corner between inc[k] and inc[k+1] (clockwise). c0 = kerb corner, c1 = outer sidewalk corner. */
export interface Corner { a: number; b: number; c0: V2; c1: V2 }
export interface REdge {
  id: number; a: RNode; b: RNode; axis: "h" | "v"; i: number; j: number;
  avenue: boolean; w: number; len: number; dx: number; dz: number; padA: number; padB: number; name: string;
}

// South (row 0, the waterfront) to north (row 8).
const HEIGHTS: number[][] = [
  [3, 3, 3, 3, 3.5, 4, 4, 3.5, 3, 3, 3, 3],
  [6, 6, 6, 6.2, 6.2, 6.2, 6.2, 6, 5, 3.2, 3.2, 3],
  [13, 15, 13, 9, 7, 6.6, 6.6, 6.6, 5, 3.4, 3.4, 3.2],
  [24, 29, 24, 15, 10, 7.5, 8, 9, 6.5, 4.5, 4, 3.5],
  [36, 42, 36, 26, 17, 12, 14, 15, 11, 7, 5, 4],
  [47, 55, 48, 36, 26, 22, 24, 23, 18, 11, 7, 5],
  [55, 64, 58, 45, 32, 25, 25, 25, 20, 14, 9, 6],
  [53, 60, 54, 43, 32, 26, 25, 25, 20, 15, 11, 8],
  [46, 51, 47, 39, 31, 26, 25, 24, 19, 15, 12, 9],
];
const H_NAMES = ["Seawall Drive", "Lampwick Street", "Tideway Avenue", "Copper Lane", "Viaduct Street", "Crown Street", "Terrace Avenue", "Bellows Row", "Ridge Parade"];
const V_NAMES = ["Cliff Parade", "Goat Street", "Oven Lane", "Steps Avenue", "Kiln Street", "Eel Street", "Mercer Street", "Regent Street", "Mainmast Avenue", "Rope Walk", "Chandler Street", "Breakwater Drive"];

const AV_ROW = new Set([0, 2, 6, 8]), AV_COL = new Set([0, 3, 8, 11]);

export function districtOfCell(i: number, j: number): District {
  if (i <= 3 && j <= 1) return "beach";
  if (i <= 3) return "steps";
  if (i >= 8 && j <= 3) return "harbor";
  if (i >= 8) return "highline";
  return j <= 2 ? "lantern" : "civic";
}

const cross = (ax: number, az: number, bx: number, bz: number): number => ax * bz - az * bx;

export function cornerPoint(n: V2, A: Inc, B: Inc, extra: number): { p: V2; s: number; t: number } {
  const oA = A.edge.w / 2 + extra, oB = B.edge.w / 2 + extra;
  const rA = { x: A.dz * oA, z: -A.dx * oA }, lB = { x: -B.dz * oB, z: B.dx * oB };
  const c = cross(A.dx, A.dz, B.dx, B.dz);
  if (Math.abs(c) < 0.12) return { p: { x: n.x + (rA.x + lB.x) / 2, z: n.z + (rA.z + lB.z) / 2 }, s: 0, t: 0 };
  const qx = lB.x - rA.x, qz = lB.z - rA.z;
  const s = cross(qx, qz, B.dx, B.dz) / c;
  const p = { x: n.x + rA.x + A.dx * s, z: n.z + rA.z + A.dz * s };
  const t = (p.x - n.x - lB.x) * B.dx + (p.z - n.z - lB.z) * B.dz;
  return { p, s, t };
}

/** Trapezoid-velocity easing: linear hill with short rounded crests, so hills still launch the taxi. */
function hill(s: number): number {
  const r = 0.09, k = 1 / (1 - r);
  if (s <= 0) return 0;
  if (s >= 1) return 1;
  if (s < r) return (k * s * s) / (2 * r);
  if (s > 1 - r) return 1 - (k * (1 - s) * (1 - s)) / (2 * r);
  return k * (s - r / 2);
}

/** Road height, piecewise-linear between ~4 m stations so paint, lanes, colliders and mesh agree exactly. */
export function edgeHeight(e: REdge, t: number): number {
  const L = Math.max(1, e.len - e.padA - e.padB), n = Math.ceil(L / 4), s = clamp01((t - e.padA) / L) * n;
  const k = Math.min(n - 1, Math.floor(s));
  return lerp(e.a.y, e.b.y, lerp(hill(k / n), hill((k + 1) / n), s - k));
}
export const edgeStations = (e: REdge): number => Math.ceil(Math.max(1, e.len - e.padA - e.padB) / 4);
/** Point on an edge: `t` metres from node a, `lat` metres to the right of a->b. */
export function edgePoint(e: REdge, t: number, lat: number): V3 {
  return { x: e.a.x + e.dx * t + e.dz * lat, y: edgeHeight(e, t), z: e.a.z + e.dz * t - e.dx * lat };
}
export const edgeYaw = (e: REdge, dir: 1 | -1 = 1): number => Math.atan2(e.dx * dir, e.dz * dir);

export type CellSide = "S" | "E" | "N" | "W";
export interface Cell {
  i: number; j: number; district: District;
  sw: V2; se: V2; nw: V2; ne: V2;
  S: REdge; N: REdge; W: REdge; E: REdge;
}

const project = (e: REdge, p: V2): number => (p.x - e.a.x) * e.dx + (p.z - e.a.z) * e.dz;

/** Coons patch over a city block: heights match the surrounding sidewalks exactly. */
export function cellPos(c: Cell, u: number, v: number): V3 {
  const sx = lerp(c.sw.x, c.se.x, u), sz = lerp(c.sw.z, c.se.z, u), nx = lerp(c.nw.x, c.ne.x, u), nz = lerp(c.nw.z, c.ne.z, u);
  const wx = lerp(c.sw.x, c.nw.x, v), wz = lerp(c.sw.z, c.nw.z, v), ex = lerp(c.se.x, c.ne.x, v), ez = lerp(c.se.z, c.ne.z, v);
  const hS = edgeHeight(c.S, project(c.S, { x: sx, z: sz })), hN = edgeHeight(c.N, project(c.N, { x: nx, z: nz }));
  const hW = edgeHeight(c.W, project(c.W, { x: wx, z: wz })), hE = edgeHeight(c.E, project(c.E, { x: ex, z: ez }));
  const bl = lerp(lerp(c.S.a.y, c.S.b.y, u), lerp(c.N.a.y, c.N.b.y, u), v);
  const y = lerp(hS, hN, v) + lerp(hW, hE, u) - bl;
  return { x: lerp(sx, nx, v), y: y + CURB, z: lerp(sz, nz, v) };
}
/** Block dimensions measured through its middle. */
export function cellSize(c: Cell): { lu: number; lv: number } {
  const m = (a: V2, b: V2): V2 => ({ x: (a.x + b.x) / 2, z: (a.z + b.z) / 2 });
  const w = m(c.sw, c.nw), e = m(c.se, c.ne), s = m(c.sw, c.se), n = m(c.nw, c.ne);
  return { lu: Math.hypot(e.x - w.x, e.z - w.z), lv: Math.hypot(n.x - s.x, n.z - s.z) };
}

export interface Layout { nodes: RNode[]; edges: REdge[]; cells: Cell[]; node(i: number, j: number): RNode; cell(i: number, j: number): Cell; h(i: number, j: number): REdge; v(i: number, j: number): REdge }

export function buildLayout(): Layout {
  const nodes: RNode[] = [], edges: REdge[] = [], cells: Cell[] = [];
  for (let j = 0; j < ROWS; j++) for (let i = 0; i < COLS; i++) {
    // Warping bends the grid into long curving boulevards and a bowed waterfront.
    const x = -640 + i * 116.4 + 15 * Math.sin(j * 0.75 + i * 0.35) + (j - 4) * 3.5;
    const z = -420 + j * 105 + 20 * Math.sin(i * 0.52 + 0.5) * (1 - j * 0.07) + 7 * Math.sin(j * 1.3 + i * 0.9);
    nodes.push({ id: nodes.length, i, j, x, z, y: HEIGHTS[j][i], inc: [], corners: [] });
  }
  const node = (i: number, j: number): RNode => nodes[j * COLS + i];
  const hMap = new Map<string, REdge>(), vMap = new Map<string, REdge>();
  const add = (a: RNode, b: RNode, axis: "h" | "v", i: number, j: number): void => {
    const len = Math.hypot(b.x - a.x, b.z - a.z), avenue = axis === "h" ? AV_ROW.has(j) : AV_COL.has(i);
    const e: REdge = {
      id: edges.length, a, b, axis, i, j, avenue, w: avenue ? 21 : 14.5, len, dx: (b.x - a.x) / len, dz: (b.z - a.z) / len,
      padA: 0, padB: 0, name: axis === "h" ? H_NAMES[j] : V_NAMES[i],
    };
    edges.push(e);
    (axis === "h" ? hMap : vMap).set(`${i},${j}`, e);
    a.inc.push({ edge: e, out: 1, dx: e.dx, dz: e.dz, ang: 0 });
    b.inc.push({ edge: e, out: -1, dx: -e.dx, dz: -e.dz, ang: 0 });
  };
  for (let j = 0; j < ROWS; j++) for (let i = 0; i < COLS; i++) {
    if (i < COLS - 1) add(node(i, j), node(i + 1, j), "h", i, j);
    if (j < ROWS - 1) add(node(i, j), node(i, j + 1), "v", i, j);
  }
  for (const n of nodes) {
    for (const k of n.inc) k.ang = Math.atan2(k.dx, k.dz); // clockwise from north
    n.inc.sort((p, q) => p.ang - q.ang);
    for (const k of n.inc) { if (k.out === 1) k.edge.padA = 7; else k.edge.padB = 7; }
  }
  for (const n of nodes) {
    n.inc.forEach((A, k) => {
      const bi = (k + 1) % n.inc.length, B = n.inc[bi];
      const c0 = cornerPoint(n, A, B, 0), c1 = cornerPoint(n, A, B, SIDEWALK);
      n.corners.push({ a: k, b: bi, c0: c0.p, c1: c1.p });
      const grow = (I: Inc, s: number): void => {
        if (I.out === 1) I.edge.padA = Math.max(I.edge.padA, s + 1.5); else I.edge.padB = Math.max(I.edge.padB, s + 1.5);
      };
      grow(A, c1.s); grow(B, c1.t);
    });
  }
  const h = (i: number, j: number): REdge => hMap.get(`${i},${j}`)!, v = (i: number, j: number): REdge => vMap.get(`${i},${j}`)!;
  const cornerOf = (n: RNode, ea: REdge, eb: REdge): V2 => n.corners.find((c) => n.inc[c.a].edge === ea && n.inc[c.b].edge === eb)!.c1;
  for (let j = 0; j < ROWS - 1; j++) for (let i = 0; i < COLS - 1; i++) {
    const S = h(i, j), N = h(i, j + 1), W = v(i, j), E = v(i + 1, j);
    cells.push({
      i, j, district: districtOfCell(i, j), S, N, W, E,
      sw: cornerOf(node(i, j), W, S), nw: cornerOf(node(i, j + 1), N, W),
      ne: cornerOf(node(i + 1, j + 1), E, N), se: cornerOf(node(i + 1, j), S, E),
    });
  }
  return { nodes, edges, cells, node, h, v, cell: (i, j) => cells[j * (COLS - 1) + i] };
}

/** Closest point on a road edge. */
export function projectEdge(e: REdge, x: number, z: number): { t: number; lat: number; d: number } {
  const px = x - e.a.x, pz = z - e.a.z;
  const raw = px * e.dx + pz * e.dz, t = clamp(raw, 0, e.len), lat = px * e.dz - pz * e.dx;
  return { t, lat, d: Math.hypot(raw - t, lat) };
}
