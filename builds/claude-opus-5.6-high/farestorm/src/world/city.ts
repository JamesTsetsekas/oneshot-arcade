/**
 * Assembles Galeport from the layout and authored content: ground triangles (shared by
 * renderer and physics), colliders, building lots, landmark lots, props, rails and
 * shortcut gates. Deterministic, and independent of Babylon and Rapier.
 */
import { clamp, lerp, V2, V3 } from "../core/math";
import { Rng } from "../core/rng";
import { CELL_KINDS, CellKind, DEST_DEFS, DestDef, SHORTCUT_DEFS, ShortcutDef } from "./content";
import { GeoSet, hex, RGB } from "./geo";
import { buildLayout, Cell, cellPos, cellSize, CellSide, COLS, CURB, District, edgeHeight, edgePoint, edgeStations, Layout, projectEdge, REdge, RNode, ROWS, SIDEWALK } from "./layout";

export type Surface = "asphalt" | "cobble" | "grass" | "sand" | "metal" | "wood" | "shallow";
export interface TriSoup { v: number[]; i: number[] }
export interface BoxCol { x: number; y: number; z: number; hx: number; hy: number; hz: number; yaw: number; pitch: number }
export interface Building {
  quad: [V2, V2, V2, V2]; // front0, front1, back1, back0
  base: number; y0: number; top: number; district: District; seed: number; frontRise: number; nx: number; nz: number;
}
export interface Landmark { def: DestDef; x: number; z: number; y: number; yaw: number; w: number; d: number; base: number }
export interface Spot { id: number; edge: REdge; t: number; lat: number; x: number; y: number; z: number; yaw: number; district: District; walkX: number; walkZ: number }
export interface Destination extends Spot { def: DestDef }
export type PropKind =
  | "lamp" | "palm" | "tree" | "cypress" | "bench" | "planter" | "cone" | "crate" | "umbrella" | "stall" | "bin" | "barrel" | "lantern" | "sign" | "buoy" | "pine" | "flag";
export interface Prop { kind: PropKind; x: number; y: number; z: number; yaw: number; s: number; tint: number }
export interface Shortcut { def: ShortcutDef; index: number; pts: V3[]; a: V3; m: V3; b: V3; r: number }
export interface DeckPath { pts: V3[]; half: number }

export interface City {
  layout: Layout; geo: GeoSet; phys: Map<Surface, TriSoup>; walls: TriSoup; boxes: BoxCol[]; hulls: number[][];
  buildings: Building[]; landmarks: Landmark[]; destinations: Destination[]; spots: Spot[]; props: Prop[]; shortcuts: Shortcut[];
  highline: DeckPath; pillars: { x: number; z: number; y0: number; y1: number }[]; lights: { x: number; y: number; z: number; col: RGB }[];
  tokens: V3[]; sparks: V3[]; hubs: { x: number; y: number; z: number; yaw: number; name: string }[];
}

const C = {
  road: hex("#ffffff"), walk: hex("#fff6e6"), plaza: hex("#ffeccd"), cobble: hex("#e8d2bd"), cobbleDark: hex("#a99cc0"), concrete: hex("#d9d4cc"),
  grass: hex("#8fd06a"), sand: hex("#ffe2a8"), wood: hex("#d8a270"), rock: hex("#c9a98c"), wall: hex("#e9d3b4"), wallDark: hex("#9a8fa8"),
  white: hex("#fff7e8"), yellow: hex("#ffb52e"), coral: hex("#ff6f59"), teal: hex("#2fb7b0"), steel: hex("#7e93b8"), deck: hex("#f3e4c8"), black: hex("#2a2738"), red: hex("#e8483f"), hill: hex("#7fb75c"),
};
const UP: V3 = { x: 0, y: 1, z: 0 };

export function buildCity(): City {
  const L = buildLayout(), geo = new GeoSet(), phys = new Map<Surface, TriSoup>(), walls: TriSoup = { v: [], i: [] };
  const boxes: BoxCol[] = [], hulls: number[][] = [], buildings: Building[] = [], landmarks: Landmark[] = [], props: Prop[] = [];
  const pillars: City["pillars"] = [], lights: City["lights"] = [], tokens: V3[] = [], sparks: V3[] = [];
  const rng = new Rng(7741);
  const mouths: { x: number; z: number; r: number }[] = [];

  const push = (s: TriSoup, a: V3, b: V3, c: V3): void => { const k = s.v.length / 3; s.v.push(a.x, a.y, a.z, b.x, b.y, b.z, c.x, c.y, c.z); s.i.push(k, k + 1, k + 2); };
  const sink = (s: Surface) => { let t = phys.get(s); if (!t) { t = { v: [], i: [] }; phys.set(s, t); } const T = t; return (a: V3, b: V3, c: V3): void => push(T, a, b, c); };
  const ground = (mat: string, surf: Surface, nu: number, nv: number, pos: (u: number, v: number) => V3, col: RGB): void => geo.patch(mat, nu, nv, pos, col, sink(surf));
  /** Vertical wall ribbon under a polyline: rendered and solid. */
  const wall = (pts: V3[], yBottom: (p: V3) => number, col: RGB, nx: number, nz: number, mat = "stone", solid = true): void => {
    for (let k = 0; k < pts.length - 1; k++) {
      const a = pts[k], b = pts[k + 1], a0 = { x: a.x, y: Math.min(a.y, yBottom(a)), z: a.z }, b0 = { x: b.x, y: Math.min(b.y, yBottom(b)), z: b.z };
      const len = Math.hypot(b.x - a.x, b.z - a.z);
      geo.quad(mat, a, b, b0, a0, { x: nx, y: 0, z: nz }, col, [[0, a.y], [len, b.y], [len, b0.y], [0, a0.y]]);
      if (solid) { push(walls, a, b, b0); push(walls, a, b0, a0); }
    }
  };
  const boxCol = (x: number, y: number, z: number, sx: number, sy: number, sz: number, yaw: number, pitch = 0): void => { boxes.push({ x, y, z, hx: sx / 2, hy: sy / 2, hz: sz / 2, yaw, pitch }); };
  /** Rail or parapet following a polyline, rendered as posts and a coloured beam. */
  const rail = (pts: V3[], h: number, style: "rail" | "parapet", col: RGB): void => {
    for (let k = 0; k < pts.length - 1; k++) {
      const a = pts[k], b = pts[k + 1], dx = b.x - a.x, dz = b.z - a.z, dy = b.y - a.y, len = Math.hypot(dx, dz);
      if (len < 0.05) continue;
      const yaw = Math.atan2(dx, dz), pitch = Math.atan2(dy, len), x = (a.x + b.x) / 2, y = (a.y + b.y) / 2, z = (a.z + b.z) / 2, l3 = Math.hypot(len, dy);
      geo.setChunkAt(x, z);
      if (style === "parapet") {
        geo.box("solid", x, y + h / 2 - 0.2, z, 0.35, h + 0.4, l3 + 0.05, yaw, col, C.white, pitch);
      } else {
        geo.box("solid", x, y + h - 0.12, z, 0.22, 0.24, l3 + 0.05, yaw, col, col, pitch);
        geo.box("solid", x, y + h * 0.5, z, 0.12, 0.16, l3 + 0.05, yaw, C.white, C.white, pitch);
        geo.box("solid", a.x, a.y + h / 2, a.z, 0.26, h, 0.26, yaw, C.white);
      }
      boxCol(x, y + h / 2 + 0.3, z, 0.4, h + 0.9, l3 + 0.2, yaw, pitch);
    }
  };

  // ------------------------------------------------------------------ roads
  const paint = (e: REdge, t0: number, t1: number, l0: number, l1: number, col: RGB): void => {
    const n = Math.max(1, Math.ceil((t1 - t0) / 4)), up = 0.03;
    for (let k = 0; k < n; k++) {
      const a = lerp(t0, t1, k / n), b = lerp(t0, t1, (k + 1) / n);
      const P = (t: number, l: number): V3 => { const p = edgePoint(e, t, l); p.y += up; return p; };
      geo.quad("paint", P(a, l0), P(b, l0), P(b, l1), P(a, l1), UP, col);
    }
  };
  for (const e of L.edges) {
    const n = edgeStations(e), hw = e.w / 2, t0 = e.padA, t1 = e.len - e.padB, T = (u: number): number => lerp(t0, t1, u);
    const mid = edgePoint(e, e.len / 2, 0);
    geo.setChunkAt(mid.x, mid.z);
    ground("asphalt", "asphalt", n, 2, (u, v) => edgePoint(e, T(u), lerp(-hw, hw, v)), C.road);
    for (const s of [-1, 1]) {
      const at = (u: number, l: number, dy: number): V3 => { const p = edgePoint(e, T(u), s * l); p.y += dy; return p; };
      geo.patch("kerb", n, 1, (u, v) => at(u, hw + v * 0.35, v * CURB), C.white, sink("asphalt"));
      ground("walk", "asphalt", n, 1, (u, v) => at(u, hw + 0.35 + v * (SIDEWALK - 0.35), CURB), C.walk);
      const nx = e.dz * s, nz = -e.dx * s;
      const outer: V3[] = []; for (let k = 0; k <= n; k++) outer.push(at(k / n, hw + SIDEWALK, CURB));
      wall(outer, (p) => p.y - 0.6, C.concrete, nx, nz, "stone", false);
    }
    // Lane paint: double amber centre on avenues, broken white elsewhere.
    if (e.avenue) { for (const l of [-0.22, 0.22]) paint(e, t0 + 5, t1 - 5, l - 0.08, l + 0.08, C.yellow); }
    for (let t = t0 + 5; t < t1 - 6; t += 7.5) {
      if (e.avenue) { paint(e, t, t + 3, 4.6, 4.76, C.white); paint(e, t, t + 3, -4.76, -4.6, C.white); }
      else paint(e, t, t + 3, -0.09, 0.09, C.white);
    }
    for (const end of [0, 1]) { // crossings and stop bars
      const base = end ? t1 - 4 : t0 + 1;
      for (let l = -hw + 0.8; l < hw - 0.8; l += 1.3) paint(e, base, base + 3, l, l + 0.65, C.white);
      const stop = end ? t1 - 5.2 : t0 + 4.8, right = end ? 1 : -1;
      paint(e, stop, stop + 0.4, right > 0 ? 0.4 : -hw + 0.5, right > 0 ? hw - 0.5 : -0.4, C.white);
    }
  }
  const outDir = (n: RNode, c1: V2): V2 => { const dx = c1.x - n.x, dz = c1.z - n.z, l = Math.hypot(dx, dz); return { x: dx / l, z: dz / l }; };
  for (const n of L.nodes) {
    geo.setChunkAt(n.x, n.z);
    const at = (p: V2, dy = 0): V3 => ({ x: p.x, y: n.y + dy, z: p.z }), ctr = at(n);
    const ring: V2[] = [];
    const end = (k: number, lat: number): V2 => { const I = n.inc[k], pad = I.out === 1 ? I.edge.padA : I.edge.padB; return { x: n.x + I.dx * pad + I.dz * lat, z: n.z + I.dz * pad - I.dx * lat }; };
    n.corners.forEach((c) => {
      const A = n.inc[c.a].edge, B = n.inc[c.b].edge, Q = 8;
      const R = end(c.a, A.w / 2), L2 = end(c.b, -B.w / 2), Ro = end(c.a, A.w / 2 + SIDEWALK), Lo = end(c.b, -B.w / 2 - SIDEWALK);
      ring.push(end(c.a, -A.w / 2));
      const inner: V2[] = [], outer: V2[] = [];
      for (let q = 0; q <= Q; q++) {
        const s = q / Q, a = (1 - s) * (1 - s), b = 2 * s * (1 - s), d = s * s;
        inner.push({ x: a * R.x + b * c.c0.x + d * L2.x, z: a * R.z + b * c.c0.z + d * L2.z });
        outer.push(s < 0.5 ? { x: lerp(Ro.x, c.c1.x, s * 2), z: lerp(Ro.z, c.c1.z, s * 2) } : { x: lerp(c.c1.x, Lo.x, s * 2 - 1), z: lerp(c.c1.z, Lo.z, s * 2 - 1) });
      }
      ring.push(...inner);
      const step = (q: number, w: number): V2 => { const i = inner[q], o = outer[q], l = Math.hypot(o.x - i.x, o.z - i.z) || 1; return { x: lerp(i.x, o.x, w / l), z: lerp(i.z, o.z, w / l) }; };
      geo.patch("kerb", Q, 1, (u, v) => { const q = Math.round(u * Q); return v < 0.5 ? at(inner[q]) : at(step(q, 0.35), CURB); }, C.white, sink("asphalt"));
      ground("walk", "asphalt", Q, 1, (u, v) => { const q = Math.round(u * Q); return v < 0.5 ? at(step(q, 0.35), CURB) : at(outer[q], CURB); }, C.walk);
    });
    const put = sink("asphalt");
    for (let k = 0; k < ring.length; k++) {
      const a = at(ring[k]), b = at(ring[(k + 1) % ring.length]);
      geo.tri("asphalt", ctr, a, b, UP, UP, UP, [ctr.x, ctr.z], [a.x, a.z], [b.x, b.z], C.road);
      put(ctr, a, b);
    }
  }

  // ------------------------------------------------------------------ building lots
  type SideMap = { len: number; depth: number; uv: (a: number, d: number) => [number, number] };
  const sideMap = (c: Cell, side: CellSide): SideMap => {
    const { lu, lv } = cellSize(c);
    switch (side) {
      case "S": return { len: lu, depth: lv, uv: (a, d) => [a, d / lv] };
      case "N": return { len: lu, depth: lv, uv: (a, d) => [a, 1 - d / lv] };
      case "W": return { len: lv, depth: lu, uv: (a, d) => [d / lu, a] };
      case "E": return { len: lv, depth: lu, uv: (a, d) => [1 - d / lu, a] };
    }
  };
  const FLOORS: Record<District, [number, number]> = { beach: [3, 7], steps: [2, 4], civic: [4, 8], lantern: [3, 7], harbor: [2, 3], highline: [5, 12] };
  const addLot = (c: Cell, side: CellSide, a0: number, a1: number, d0: number, d1: number, floors?: number): Building => {
    const M = sideMap(c, side), P = (a: number, d: number): V3 => { const [u, v] = M.uv(a, d); return cellPos(c, u, v); };
    const f0 = P(a0, d0), f1 = P(a1, d0), b1 = P(a1, d1), b0 = P(a0, d1), fm = P((a0 + a1) / 2, d0);
    const lo = Math.min(f0.y, f1.y, b0.y, b1.y), hi = Math.max(f0.y, f1.y, b0.y, b1.y), [mn, mx] = FLOORS[c.district];
    const fl = floors ?? Math.round(rng.range(mn, mx)), ux = (f0.x + f1.x - b0.x - b1.x), uz = (f0.z + f1.z - b0.z - b1.z), l = Math.hypot(ux, uz) || 1;
    const b: Building = {
      quad: [f0, f1, b1, b0], base: lo - 1.5, y0: fm.y, top: Math.max(fm.y, hi - 1) + 0.9 + fl * 3.5, district: c.district,
      seed: rng.int(1e6), frontRise: Math.abs(f0.y - f1.y), nx: ux / l, nz: uz / l,
    };
    buildings.push(b);
    const h: number[] = [];
    for (const q of b.quad) h.push(q.x, b.base, q.z, q.x, b.top, q.z);
    hulls.push(h);
    return b;
  };
  const destAt = (i: number, j: number, side: CellSide): DestDef | undefined => DEST_DEFS.find((d) => d.i === i && d.j === j && d.side === side);
  const landmarkLot = (c: Cell, d: DestDef): void => {
    const M = sideMap(c, d.side), set = d.set ?? 0.5, P = (a: number, q: number): V3 => { const [u, v] = M.uv(a, q); return cellPos(c, u, v); };
    const f = P(d.at, 0), m = P(d.at, set + d.d / 2), ha = d.w / 2 / M.len;
    const cs = [P(d.at - ha, set), P(d.at + ha, set), P(d.at + ha, set + d.d), P(d.at - ha, set + d.d)];
    const y = Math.max(...cs.map((q) => q.y)), base = Math.min(...cs.map((q) => q.y)) - 1.5;
    landmarks.push({ def: d, x: m.x, z: m.z, y, yaw: Math.atan2(f.x - m.x, f.z - m.z), w: d.w, d: d.d, base });
    const front = [P(d.at - ha, set - 1), P(d.at + ha, set - 1), cs[2], cs[3]]; // includes the front steps
    hulls.push(front.flatMap((q) => [q.x, base, q.z, q.x, y + 8, q.z]));
  };
  /** Fill one frontage with lots, leaving room for a destination landmark. */
  const row = (c: Cell, side: CellSide, depth: number, from: number, to: number, floors?: number): void => {
    const M = sideMap(c, side), d = destAt(c.i, c.j, side), segs: [number, number][] = [];
    if (d && d.set === undefined) {
      const h = (d.w / 2 + 0.6) / M.len;
      segs.push([from, d.at - h], [d.at + h, to]);
      landmarkLot(c, d);
    } else segs.push([from, to]);
    for (const [a, b] of segs) {
      const L0 = (b - a) * M.len;
      if (L0 < 6) continue;
      const n = Math.max(1, Math.round(L0 / rng.range(13, 20)));
      for (let k = 0; k < n; k++) addLot(c, side, lerp(a, b, k / n), lerp(a, b, (k + 1) / n), 0.4, depth, floors);
    }
  };

  const baseMat = (d: District): [string, Surface, RGB] =>
    d === "steps" ? ["cobble", "cobble", C.cobble] : d === "lantern" ? ["cobble", "cobble", C.cobbleDark] : d === "harbor" ? ["concrete", "asphalt", C.concrete] : ["plaza", "asphalt", C.plaza];
  const full = (c: Cell, mat: string, surf: Surface, col: RGB, mod?: (u: number, v: number) => number): void => {
    const { lu, lv } = cellSize(c);
    ground(mat, surf, Math.ceil(lu / 4), Math.ceil(lv / 4), (u, v) => { const p = cellPos(c, u, v); if (mod) p.y += mod(u, v); return p; }, col);
  };
  /** Strip through the middle of a block. a runs along the axis, b across (-1..1). */
  const stripPos = (c: Cell, ax: "x" | "z", hw: number) => {
    const { lu, lv } = cellSize(c), k = hw / (ax === "x" ? lv : lu);
    return (a: number, b: number): V3 => (ax === "x" ? cellPos(c, a, 0.5 + b * k) : cellPos(c, 0.5 + b * k, a));
  };
  const threeWay = (c: Cell, ax: "x" | "z", hw: number, side: [string, Surface, RGB], mid: [string, Surface, RGB] | null): void => {
    const { lu, lv } = cellSize(c), k = hw / (ax === "x" ? lv : lu), P = (a: number, b: number): V3 => (ax === "x" ? cellPos(c, a, b) : cellPos(c, b, a));
    const na = Math.ceil((ax === "x" ? lu : lv) / 4);
    ground(side[0], side[1], na, 6, (a, b) => P(a, lerp(0, 0.5 - k, b)), side[2]);
    ground(side[0], side[1], na, 6, (a, b) => P(a, lerp(0.5 + k, 1, b)), side[2]);
    if (mid) ground(mid[0], mid[1], na, 3, (a, b) => P(a, lerp(0.5 - k, 0.5 + k, b)), mid[2]);
  };
  const twoRows = (c: Cell, ax: "x" | "z", hw: number, floors?: number, gap = 0.6): void => {
    const { lu, lv } = cellSize(c), depth = (ax === "x" ? lv : lu) / 2 - hw - gap;
    if (ax === "x") { row(c, "S", depth, 0.005, 0.995, floors); row(c, "N", depth, 0.005, 0.995, floors); }
    else { row(c, "W", depth, 0.005, 0.995, floors); row(c, "E", depth, 0.005, 0.995, floors); }
  };
  const prop = (kind: PropKind, p: V3, yaw = 0, s = 1, tint = rng.next()): void => { props.push({ kind, x: p.x, y: p.y, z: p.z, yaw, s, tint }); };
  const mouth = (c: Cell, ax: "x" | "z", hw: number): void => {
    const S = stripPos(c, ax, hw);
    for (const a of [0, 1]) { const p = S(a, 0); mouths.push({ x: p.x, z: p.z, r: hw + 4 }); }
  };
  const box = (x: number, y: number, z: number, sx: number, sy: number, sz: number, yaw: number, col: RGB, top = col, pitch = 0, mat = "solid"): void => { geo.box(mat, x, y, z, sx, sy, sz, yaw, col, top, pitch); boxCol(x, y, z, sx, sy, sz, yaw, pitch); };

  // ---- Canal and Highline need continuous paths across several blocks.
  const CANAL_Y = 0.4;
  const canalFloor = (kind: CellKind, a: number, g: number): number =>
    kind === "canal-in" ? lerp(g, CANAL_Y, clamp(a / 0.8, 0, 1)) : kind === "canal-out" ? lerp(CANAL_Y, g, clamp((a - 0.2) / 0.8, 0, 1)) : CANAL_Y;
  const CHW = 6;
  let prevCanal: { l: V3; r: V3; yl: number; yr: number } | null = null;

  const buildCell = (c: Cell, kind: CellKind): void => {
    const m = cellPos(c, 0.5, 0.5), { lu, lv } = cellSize(c), base = baseMat(c.district), D = c.district;
    geo.setChunkAt(m.x, m.z);
    const alley = (ax: "x" | "z", hw: number, mat: [string, Surface, RGB]): void => { threeWay(c, ax, hw, base, mat); twoRows(c, ax, hw); mouth(c, ax, hw); };
    switch (kind) {
      case "bldg": {
        full(c, ...base);
        const dp = 17;
        row(c, "S", dp, 0.005, 0.995); row(c, "N", dp, 0.005, 0.995);
        row(c, "W", dp, (dp + 0.6) / lv, 1 - (dp + 0.6) / lv); row(c, "E", dp, (dp + 0.6) / lv, 1 - (dp + 0.6) / lv);
        if (!destAt(c.i, c.j, "S") && !destAt(c.i, c.j, "N") && !destAt(c.i, c.j, "W") && !destAt(c.i, c.j, "E")) for (let k = 0; k < 4; k++) prop(D === "steps" ? "cypress" : "tree", cellPos(c, rng.range(0.35, 0.65), rng.range(0.35, 0.65)), 0, rng.range(1, 1.4));
        break;
      }
      case "alley-x": alley("x", 5.5, D === "steps" ? ["cobble", "cobble", C.cobble] : ["asphalt", "asphalt", C.road]); break;
      case "alley-z": alley("z", 5.5, ["cobble", "cobble", D === "lantern" ? C.cobbleDark : C.cobble]); break;
      case "arcade-z": {
        alley("z", 6, ["plaza", "asphalt", C.plaza]);
        const S = stripPos(c, "z", 6), n = 8;
        for (let k = 0; k <= n; k++) { // glazed vault over the shopping lane
          const a = lerp(0.04, 0.96, k / n), l = S(a, -1), r = S(a, 1), y = Math.max(l.y, r.y) + 6.5;
          for (let q = 0; q < 6; q++) {
            const A = (t: number): V3 => ({ x: lerp(l.x, r.x, 0.5 - 0.5 * Math.cos(t)), y: y + Math.sin(t) * 2.6, z: lerp(l.z, r.z, 0.5 - 0.5 * Math.cos(t)) });
            geo.bar("solid", A((q / 6) * Math.PI), A(((q + 1) / 6) * Math.PI), 0.16, C.teal);
          }
          if (k < n) { const a2 = lerp(0.04, 0.96, (k + 1) / n), l2 = S(a2, -1), r2 = S(a2, 1); for (const [p, p2] of [[l, l2], [r, r2]]) geo.bar("solid", { ...p, y }, { ...p2, y: Math.max(l2.y, r2.y) + 6.5 }, 0.14, C.teal); prop("lantern", { x: (l.x + r.x) / 2, y: y + 1.2, z: (l.z + r.z) / 2 }, 0, 1.2); }
        }
        break;
      }
      case "market-x": {
        alley("x", 6.5, ["cobble", "cobble", C.cobble]);
        const S = stripPos(c, "x", 6.5);
        for (let k = 0; k < 9; k++) { const s = k % 2 ? 1 : -1, p = S(lerp(0.1, 0.9, k / 8), s * 0.68); prop("stall", p, s > 0 ? Math.PI : 0, 1); prop("crate", S(lerp(0.13, 0.93, k / 8), s * 0.55), rng.range(0, 3)); }
        break;
      }
      case "tram-x": {
        alley("x", 6, ["concrete", "asphalt", C.concrete]);
        const S = stripPos(c, "x", 6);
        for (const b of [-0.45, -0.2, 0.2, 0.45]) for (let k = 0; k < 22; k++) { const p = S(k / 22, b), q = S((k + 1) / 22, b); geo.bar("solid", { ...p, y: p.y + 0.02 }, { ...q, y: q.y + 0.02 }, 0.06, C.steel, 4); }
        break;
      }
      case "stairs-z": {
        alley("z", 5, ["cobble", "cobble", C.cobble]);
        // Visual treads over a smooth drivable slope, plus a centre handrail-free line.
        const S = stripPos(c, "z", 5), n = Math.floor(lv / 0.9);
        for (let k = 2; k < n - 2; k++) { const p = S(k / n, -0.92), q = S(k / n, 0.92); geo.bar("solid", { ...p, y: p.y + 0.01 }, { ...q, y: q.y + 0.01 }, 0.07, k % 6 === 0 ? C.coral : C.white, 4); }
        for (let k = 1; k < 6; k++) for (const s of [-0.86, 0.86]) prop("planter", S(k / 6, s), 0, 0.8);
        break;
      }
      case "garage-x": {
        threeWay(c, "x", 9, ["concrete", "asphalt", C.concrete], ["asphalt", "asphalt", C.road]);
        row(c, "S", lv / 2 - 9.6, 0.005, 0.995, 3); row(c, "N", lv / 2 - 9.6, 0.005, 0.995, 3); mouth(c, "x", 9);
        const S = stripPos(c, "x", 9), top = Math.max(S(0.02, 0).y, S(0.98, 0).y);
        for (let f = 0; f < 3; f++) for (let k = 0; k < 10; k++) { // open parking decks over the lane
          const a0 = lerp(0.03, 0.97, k / 10), a1 = lerp(0.03, 0.97, (k + 1) / 10), y = top + 4.6 + f * 3.3;
          const q = [S(a0, -1), S(a1, -1), S(a1, 1), S(a0, 1)].map((p) => ({ ...p, y }));
          for (const [dy, nn] of [[0, 1], [-0.5, -1]]) { const w = q.map((p) => ({ ...p, y: p.y + dy })); geo.quad("solid", w[0], w[1], w[2], w[3], { x: 0, y: nn, z: 0 }, f % 2 ? C.deck : C.white); if (!f) { push(walls, w[0], w[1], w[2]); push(walls, w[0], w[2], w[3]); } }
        }
        for (const a of [0.03, 0.97]) for (let f = 0; f < 3; f++) { const p = S(a, 0), l = S(a, -1), r = S(a, 1), y = top + 4.6 + f * 3.3; box(p.x, y + 0.15, p.z, 18, 1.5, 0.4, Math.atan2(r.z - l.z, -(r.x - l.x)) + Math.PI / 2 + Math.PI / 2, f % 2 ? C.coral : C.yellow); }
        for (let k = 0; k <= 6; k++) for (const b of [-0.42, 0.42]) { const p = S(lerp(0.06, 0.94, k / 6), b), h = top + 4.2 - p.y; box(p.x, p.y + h / 2, p.z, 0.8, h, 0.8, 0, k % 2 ? C.yellow : C.black); }
        break;
      }
      case "canal-in": case "canal": case "canal-tunnel": case "canal-out": {
        const roof = kind === "canal-tunnel";
        threeWay(c, "x", CHW, base, roof ? ["plaza", "asphalt", C.plaza] : null);
        if (roof) { row(c, "S", lv / 2 - CHW - 8, 0.005, 0.995); row(c, "N", lv / 2 - CHW - 8, 0.005, 0.995); } else twoRows(c, "x", CHW, undefined, 3.4);
        const S = stripPos(c, "x", CHW), n = 20;
        const fl = (a: number, b: number): V3 => { const p = S(a, b); return { x: p.x, z: p.z, y: canalFloor(kind, a, p.y) }; };
        ground("canalbed", "shallow", n, 2, (a, b) => fl(a, b * 2 - 1), C.cobbleDark);
        for (const s of [-1, 1]) {
          const top: V3[] = []; for (let k = 0; k <= n; k++) { const p = S(k / n, s); top.push({ ...p, y: Math.max(p.y, fl(k / n, s).y) }); }
          const w0 = S(0.5, -s), w1 = S(0.5, s), wl = Math.hypot(w1.x - w0.x, w1.z - w0.z);
          wall(top, (p) => Math.min(p.y, CANAL_Y - 0.3), C.wallDark, (w0.x - w1.x) / wl, (w0.z - w1.z) / wl);
          if (!roof) rail(top.map((p) => ({ x: p.x + ((w1.x - w0.x) / wl) * 0.25, y: p.y, z: p.z + ((w1.z - w0.z) / wl) * 0.25 })), 0.95, "rail", C.red);
        }
        if (roof) for (let k = 0; k < n; k++) { const q = [S(k / n, -1), S((k + 1) / n, -1), S((k + 1) / n, 1), S(k / n, 1)].map((p) => ({ ...p, y: p.y - 0.5 })); geo.quad("stone", q[0], q[1], q[2], q[3], { x: 0, y: -1, z: 0 }, C.wallDark); if (k % 4 === 2) { const p = S(k / n, 0); lights.push({ x: p.x, y: p.y - 0.8, z: p.z, col: hex("#ff5db8") }); geo.box("neon", p.x, p.y - 0.65, p.z, 7, 0.15, 0.3, 0, hex(k % 8 === 2 ? "#ff4fb0" : "#35e0ff", 1.6)); } }
        const mk = (a: number): { l: V3; r: V3; yl: number; yr: number } => { const l = S(a, -1), r = S(a, 1); return { l, r, yl: fl(a, -1).y, yr: fl(a, 1).y }; };
        const start = mk(0);
        if (prevCanal) { // passage beneath the street between two canal blocks
          const p = prevCanal, F = (u: number, v: number): V3 => ({ x: lerp(lerp(p.l.x, p.r.x, v), lerp(start.l.x, start.r.x, v), u), y: CANAL_Y, z: lerp(lerp(p.l.z, p.r.z, v), lerp(start.l.z, start.r.z, v), u) });
          ground("canalbed", "shallow", 4, 2, F, C.cobbleDark);
          for (const v of [0, 1]) { const a = v ? p.r : p.l, b = v ? start.r : start.l; wall([{ ...a, y: a.y - 0.4 }, { ...b, y: b.y - 0.4 }], () => CANAL_Y - 0.3, C.wallDark, 0, v ? -1 : 1); }
          const q = [p.l, start.l, start.r, p.r].map((k) => ({ ...k, y: k.y - 0.55 })); geo.quad("stone", q[0], q[1], q[2], q[3], { x: 0, y: -1, z: 0 }, C.wallDark);
          for (const [l, r, nx] of [[p.l, p.r, -1], [start.l, start.r, 1]] as const) { geo.quad("stone", l, r, { ...r, y: r.y - 0.55 }, { ...l, y: l.y - 0.55 }, { x: nx, y: 0, z: 0 }, C.wall); const pts = [0, 0.5, 1].map((v) => ({ x: lerp(l.x, r.x, v), y: lerp(l.y, r.y, v), z: lerp(l.z, r.z, v) })); rail(pts, 1.0, "parapet", C.coral); }
        }
        if (kind === "canal-out") { prevCanal = null; const p = S(1, 0); mouths.push({ x: p.x, z: p.z, r: CHW + 4 }); } else prevCanal = mk(1);
        if (kind === "canal-in") { const p = S(0, 0); mouths.push({ x: p.x, z: p.z, r: CHW + 4 }); }
        break;
      }
      case "park": case "terrace": {
        const bumps = kind === "terrace" ? (u: number, v: number): number => { const s = (u + 1 - v) / 2, e = Math.min(1, 6 * Math.min(u, v, 1 - u, 1 - v)); return e * 1.5 * Math.pow(Math.max(0, Math.sin(s * Math.PI * 6)), 1.5); } : undefined;
        full(c, "grass", "grass", C.grass, bumps);
        for (const side of ["S", "N", "W", "E"] as const) { const d = destAt(c.i, c.j, side); if (d) landmarkLot(c, d); }
        const kindOf: PropKind = D === "beach" ? "palm" : D === "steps" ? "cypress" : "tree", alongNE = c.i === 6 && c.j === 5;
        for (let k = 0; k < 46; k++) {
          const u = rng.range(0.06, 0.94), v = rng.range(0.06, 0.94), dg = kind === "terrace" ? Math.abs(u + v - 1) : alongNE ? Math.abs(u - v) : 1;
          if (dg < 0.2) continue;
          const p = cellPos(c, u, v); if (bumps) p.y += bumps(u, v);
          if (landmarks.some((l) => Math.hypot(l.x - p.x, l.z - p.z) < Math.max(l.w, l.d) * 0.75)) continue;
          prop(kindOf, p, rng.range(0, 6), rng.range(0.9, 1.5));
        }
        if (alongNE || kind === "terrace") for (const [u, v] of alongNE ? [[0, 0], [1, 1]] : [[0, 1], [1, 0]]) { const p = cellPos(c, u, v); mouths.push({ x: p.x, z: p.z, r: 9 }); }
        break;
      }
      case "plaza": case "arena": {
        full(c, "plaza", "asphalt", C.plaza);
        const d = destAt(c.i, c.j, "S"); if (d) landmarkLot(c, d);
        const k0: PropKind = D === "beach" ? "palm" : "tree";
        for (let k = 0; k < 6; k++) for (const v of [0.05, 0.95]) prop(k0, cellPos(c, lerp(0.06, 0.94, k / 5), v), 0, 1.2);
        for (let k = 0; k < 8; k++) prop(k % 2 ? "umbrella" : "bench", cellPos(c, k < 4 ? rng.range(0.05, 0.16) : rng.range(0.84, 0.95), rng.range(0.15, 0.85)), rng.range(0, 6));
        break;
      }
      case "hl-start": case "under": case "under-exit": {
        threeWay(c, "x", 13, base, ["concrete", "asphalt", C.concrete]);
        const dN = lv / 2 - 13.6, dS = kind === "under-exit" ? lv / 2 - 17 : dN;
        row(c, "S", dS, 0.005, 0.995); row(c, "N", dN, 0.005, 0.995); mouth(c, "x", 13);
        break;
      }
      case "hl-z": case "hl-end": threeWay(c, "z", 13, base, ["concrete", "asphalt", C.concrete]); twoRows(c, "z", 13); mouth(c, "z", 13); break;
      case "hl-turn": {
        full(c, "grass", "grass", C.grass);
        for (let k = 0; k < 26; k++) { const u = rng.next(), v = rng.next(); if (u > 0.68 || v > 0.68) prop("tree", cellPos(c, clamp(u, 0.05, 0.95), clamp(v, 0.05, 0.95)), 0, rng.range(0.9, 1.4)); }
        mouth(c, "x", 13); mouth(c, "z", 13);
        break;
      }
      case "construct-a": case "construct-b": {
        const HW = 6; threeWay(c, "x", HW, ["dirt", "grass", hex("#d9b07c")], ["dirt", "grass", hex("#d9b07c")]);
        row(c, "S", lv / 2 - HW - 9, 0.005, 0.995); row(c, "N", lv / 2 - HW - 9, 0.005, 0.995); mouth(c, "x", HW);
        const S = stripPos(c, "x", HW), A = kind === "construct-a", g0 = S(0, 0).y, g1 = S(1, 0).y;
        const yOf = (a: number): number => A ? lerp(g0 + 0.02, g1 + 5.2, clamp(a / 0.86, 0, 1)) + (a > 0.86 ? ((a - 0.86) / 0.14) * 2.1 : 0) : lerp(g0 + 2.6, g1 + 0.02, clamp((a - 0.08) / 0.8, 0, 1));
        const top = (a: number, b: number): V3 => { const p = S(a, b); return { x: p.x, y: Math.max(p.y + 0.02, A && a < 0.02 ? p.y + 0.02 : yOf(a)), z: p.z }; };
        ground("wood", "wood", 26, 2, (a, b) => top(a, b * 2 - 1), C.wood);
        for (const s of [-1, 1]) {
          const pts: V3[] = []; for (let k = 0; k <= 26; k++) pts.push(top(k / 26, s));
          wall(pts, (p) => p.y - 9, C.yellow, 0, s, "stone"); rail(pts.slice(A ? 3 : 0, A ? 27 : 22), 1, "rail", C.yellow);
        }
        const a = A ? 1 : 0, l = top(a, -1), r = top(a, 1); wall([l, r], (p) => p.y - 9, C.black, A ? 1 : -1, 0);
        for (let k = 0; k < 7; k++) for (const s of [-1.35, 1.35]) { const p = S(lerp(0.08, 0.92, k / 6), s); geo.box("solid", p.x, p.y + 6, p.z, 0.4, 12, 0.4, 0, C.coral); }
        for (let k = 0; k < 6; k++) prop(k % 2 ? "cone" : "barrel", S(A ? 0.01 : 0.99, k < 3 ? -1.3 - k * 0.2 : 1.3 + (k - 3) * 0.2), 0, 1);
        break;
      }
      case "yard-z": {
        threeWay(c, "z", 7, ["concrete", "asphalt", C.concrete], ["concrete", "asphalt", C.concrete]); mouth(c, "z", 7);
        const cols = [C.coral, C.teal, C.yellow, hex("#3f6fe0"), hex("#e9e2d4"), hex("#c65bd0")];
        const w0 = destAt(c.i, c.j, "W"), n0 = destAt(c.i, c.j, "N"); void w0; void n0;
        for (const s of [-1, 1]) for (let r = 0; r < 3; r++) for (let k = 0; k < 6; k++) {
          const a = lerp(0.09, 0.91, k / 5), off = 7 + 2.2 + r * 6.4, u = 0.5 + (s * off) / lu, p = cellPos(c, u, a), n = r === 0 ? 2 + rng.int(2) : 1 + rng.int(4);
          if (u < 0.04 || u > 0.96) continue;
          const q = cellPos(c, u, a + 0.01), yaw = Math.atan2(q.x - p.x, q.z - p.z);
          for (let h = 0; h < n; h++) geo.box("container", p.x, p.y + 1.3 + h * 2.62, p.z, 2.5, 2.6, 12, yaw, cols[rng.int(6)]);
          boxCol(p.x, p.y + n * 1.31, p.z, 2.5, n * 2.62, 12, yaw);
        }
        break;
      }
      case "basin": {
        // Quay ring around open water, with a moored ferry whose car deck is a through road.
        const r = 13, ru = r / lu, rv = r / lv;
        const seg = (u0: number, u1: number, v0: number, v1: number): void => ground("concrete", "asphalt", Math.ceil(((u1 - u0) * lu) / 5), Math.ceil(((v1 - v0) * lv) / 5), (u, v) => cellPos(c, lerp(u0, u1, u), lerp(v0, v1, v)), C.concrete);
        seg(0, 1, 0, rv); seg(0, 1, 1 - rv, 1); seg(0, ru, rv, 1 - rv); seg(1 - ru, 1, rv, 1 - rv);
        const edge = (u0: number, v0: number, u1: number, v1: number, nx: number, nz: number, open: boolean): void => {
          const pts: V3[] = []; for (let k = 0; k <= 12; k++) pts.push(cellPos(c, lerp(u0, u1, k / 12), lerp(v0, v1, k / 12)));
          wall(pts, () => -2, C.concrete, nx, nz);
          if (open) { rail(pts.slice(0, 6), 0.9, "rail", C.coral); rail(pts.slice(7), 0.9, "rail", C.coral); } else rail(pts, 0.9, "rail", C.coral);
        };
        edge(ru, rv, 1 - ru, rv, 0, 1, false); edge(ru, 1 - rv, 1 - ru, 1 - rv, 0, -1, false);
        const hw = 6.2, kv = hw / lv, gy = (cellPos(c, ru, 0.5).y + cellPos(c, 1 - ru, 0.5).y) / 2 + 0.9;
        for (const e of [0, 1]) {
          const u = e ? 1 - ru : ru, s = e ? -1 : 1, nx = s;
          for (const [v0, v1] of [[rv, 0.5 - kv], [0.5 + kv, 1 - rv]]) { const pts = [cellPos(c, u, v0), cellPos(c, u, (v0 + v1) / 2), cellPos(c, u, v1)]; wall(pts, () => -2, C.concrete, nx, 0); rail(pts, 0.9, "rail", C.coral); }
          wall([cellPos(c, u, 0.5 - kv), cellPos(c, u, 0.5 + kv)], () => -2, C.concrete, nx, 0);
          // Linkspan ramp: quay up to a short hop onto the deck.
          const Lr = 9 / lu;
          ground("metal", "metal", 3, 2, (a, b) => { const q = cellPos(c, u - s * Lr + s * a * (Lr + 5.6 / lu), 0.5 + (b * 2 - 1) * kv * 0.85); return { x: q.x, y: lerp(q.y + 0.03, gy + 0.06, a), z: q.z }; }, C.steel);
        }
        const u0 = ru + 7.5 / lu, u1 = 1 - ru - 7.5 / lu, F = (a: number, b: number): V3 => { const q = cellPos(c, lerp(u0, u1, a), 0.5 + b * kv); return { x: q.x, y: gy, z: q.z }; };
        ground("metal", "metal", 8, 2, (a, b) => F(a, b * 2 - 1), C.steel);
        const f0 = F(0, 0), f1 = F(1, 0), yaw = Math.atan2(f1.x - f0.x, f1.z - f0.z), len = Math.hypot(f1.x - f0.x, f1.z - f0.z), fm = F(0.5, 0), sx = Math.cos(yaw), sz = -Math.sin(yaw);
        for (const s of [-1, 1]) { const o = 6.7 * s; box(fm.x + sx * o, gy + 1.6, fm.z + sz * o, 1.0, 6.2, len, yaw, C.white, C.white); geo.box("solid", fm.x + sx * o * 1.09, gy - 1.2, fm.z + sz * o * 1.09, 0.3, 2.2, len + 1, yaw, hex("#2456c8")); }
        geo.box("solid", fm.x, gy + 4.9, fm.z, 14.6, 0.5, len * 0.72, yaw, C.white); boxCol(fm.x, gy + 5, fm.z, 14.6, 0.5, len * 0.72, yaw);
        geo.box("solid", fm.x, gy + 6.6, fm.z, 11, 3, len * 0.42, yaw, hex("#fff1d6"), C.teal); geo.box("glass", fm.x, gy + 7, fm.z, 11.3, 1.3, len * 0.43, yaw, hex("#2a7d92"));
        geo.cyl("solid", fm.x, gy + 8, fm.z, 1.6, 1.4, 4.5, 14, C.coral); geo.cyl("solid", fm.x, gy + 10.6, fm.z, 1.62, 1.55, 0.9, 14, C.white);
        mouth(c, "x", 7);
        break;
      }
    }
  };
  for (const c of L.cells) { const k = CELL_KINDS[c.j][c.i]; if (!k.startsWith("canal")) buildCell(c, k); }
  for (let i = 3; i <= 7; i++) { const c = L.cell(i, 1); buildCell(c, CELL_KINDS[1][i]); }

  // ------------------------------------------------------------------ Highline viaduct
  const mid = (i: number, j: number, ax: "x" | "z", a: number): V3 => (ax === "x" ? cellPos(L.cell(i, j), a, 0.5) : cellPos(L.cell(i, j), 0.5, a));
  let hp: V3[] = [];
  for (let i = 3; i <= 9; i++) for (let a = 0; a <= 1.001; a += 0.1) hp.push(mid(i, 4, "x", a));
  const h0 = mid(10, 4, "x", 0), h2 = mid(10, 4, "z", 0), h1 = { x: h2.x + (h2.x - mid(10, 3, "z", 1).x) * 0.2, y: 0, z: h0.z };
  for (let q = 0; q <= 14; q++) { const s = q / 14; hp.push({ x: (1 - s) ** 2 * h0.x + 2 * s * (1 - s) * h1.x + s * s * h2.x, y: 0, z: (1 - s) ** 2 * h0.z + 2 * s * (1 - s) * h1.z + s * s * h2.z }); }
  for (const j of [3, 2]) for (let a = 1; a >= -0.001; a -= 0.1) hp.push(mid(10, j, "z", a));
  hp = resample(hp, 5);
  for (let it = 0; it < 12; it++) for (let k = 2; k < hp.length - 2; k++) { hp[k].x = (hp[k - 1].x + hp[k].x * 2 + hp[k + 1].x) / 4; hp[k].z = (hp[k - 1].z + hp[k].z * 2 + hp[k + 1].z) / 4; }
  hp = resample(hp, 5);
  const hs = cum(hp), HL = hs[hs.length - 1], yS = mid(3, 4, "x", 0).y, yE = mid(10, 2, "z", 0).y, cruise = yS + 1.5, dropAt = HL - 330;
  hp.forEach((p, k) => { const s = hs[k]; p.y = s < 50 ? lerp(yS, cruise, s / 50) : s < dropAt ? cruise : cruise + (yE - cruise) * hillEase((s - dropAt) / (HL - dropAt)); });
  const highline: DeckPath = { pts: hp, half: 7 };
  const hDir = (k: number): V2 => { const a = hp[Math.max(0, k - 1)], b = hp[Math.min(hp.length - 1, k + 1)], l = Math.hypot(b.x - a.x, b.z - a.z); return { x: (b.x - a.x) / l, z: (b.z - a.z) / l }; };
  /** Deck cross-fall matches the sloping street where the viaduct begins, then levels out. */
  const startEdge = L.v(3, 4), endEdge = L.h(10, 2);
  const slopeAt = (e: REdge): number => (edgeHeight(e, e.len / 2 + 5) - edgeHeight(e, e.len / 2 - 5)) / 10;
  const rollS = slopeAt(startEdge) * -1, rollE = slopeAt(endEdge) * -1;
  const deck = (k: number, lat: number): V3 => {
    const p = hp[k], d = hDir(k), roll = rollS * clamp(1 - hs[k] / 35, 0, 1) + rollE * clamp(1 - (HL - hs[k]) / 25, 0, 1);
    return { x: p.x + d.z * lat, y: p.y + roll * lat, z: p.z - d.x * lat };
  };
  const nearRoad = (x: number, z: number, m: number): boolean => L.edges.some((e) => projectEdge(e, x, z).d < e.w / 2 + m);
  // Exit lane: leaves the southern parapet before Regent Street and dives to Mainmast Avenue.
  const xCell = L.cell(7, 4), exitEnd = cellPos(xCell, 1, 0.5 - 11.2 / cellSize(xCell).lv), kExit0 = hp.findIndex((p) => p.x > xCell.sw.x - 44), kExit1 = hp.findIndex((p) => p.x > xCell.sw.x + 10);
  const kEnd = hp.findIndex((p) => p.x >= exitEnd.x), exitPts: V3[] = [];
  for (let k = kExit0; k <= kEnd; k++) { const p = deck(k, 11.2), s = clamp((k - kExit1) / (kEnd - kExit1), 0, 1); p.y = lerp(p.y, exitEnd.y, hillEase(s)); exitPts.push(p); }
  exitPts[exitPts.length - 1] = exitEnd;
  const groundUnder = (x: number, z: number): number => {
    for (const c of L.cells) {
      const u = (x - c.sw.x) / (c.se.x - c.sw.x), v = (z - lerp(c.sw.z, c.se.z, clamp(u, 0, 1))) / (lerp(c.nw.z, c.ne.z, clamp(u, 0, 1)) - lerp(c.sw.z, c.se.z, clamp(u, 0, 1)));
      if (u > -0.02 && u < 1.02 && v > -0.02 && v < 1.02) return cellPos(c, clamp(u, 0, 1), clamp(v, 0, 1)).y;
    }
    let best = L.edges[0], bd = 1e9; for (const e of L.edges) { const q = projectEdge(e, x, z).d; if (q < bd) { bd = q; best = e; } }
    return edgeHeight(best, projectEdge(best, x, z).t);
  };
  const deckRun = (P: (k: number, s: number) => V3, n: number, half: number, skipRight: (k: number) => boolean, skipLeft: (k: number) => boolean): void => {
    for (let k = 0; k < n; k++) {
      const a = P(k, 0); geo.setChunkAt(a.x, a.z);
      ground("asphalt", "asphalt", 1, 2, (u, v) => P(k + Math.round(u), (v * 2 - 1) * half), C.road);
      const q = [P(k, -half), P(k + 1, -half), P(k + 1, half), P(k, half)];
      const under = q.map((p) => ({ ...p, y: p.y - 0.9 }));
      geo.quad("solid", under[0], under[1], under[2], under[3], { x: 0, y: -1, z: 0 }, C.deck);
      const d = { x: q[1].x - q[0].x, z: q[1].z - q[0].z }, l = Math.hypot(d.x, d.z), rx = d.z / l, rz = -d.x / l;
      for (const [s, i0, i1] of [[-1, 0, 1], [1, 3, 2]] as const) {
        geo.quad("solid", q[i0], q[i1], under[i1], under[i0], { x: rx * s, y: 0, z: rz * s }, C.deck);
        if (!(s > 0 ? skipRight(k) : skipLeft(k))) rail([q[i0], q[i1]], 1.05, "parapet", C.coral);
        // Close the wedge where the deck meets the ground.
        const g0 = groundUnder(q[i0].x, q[i0].z), g1 = groundUnder(q[i1].x, q[i1].z);
        if (q[i0].y - g0 < 5 && !nearRoad(q[i0].x, q[i0].z, 0)) wall([under[i0], under[i1]], (p) => Math.min(g0, g1, p.y) - 0.5, C.wall, rx * s, rz * s);
      }
      if (k % 7 === 4) {
        const c0 = P(k, 0), g = groundUnder(c0.x, c0.z);
        if (c0.y - g > 4.5 && !nearRoad(c0.x, c0.z, 7)) for (const s of [-1, 1]) {
          const p = P(k, s * (half - 1.2)), g1 = groundUnder(p.x, p.z);
          pillars.push({ x: p.x, z: p.z, y0: g1, y1: p.y - 0.9 }); geo.cyl("solid", p.x, g1 - 0.5, p.z, 0.75, 0.75, p.y - g1 - 0.6, 10, C.deck); geo.cyl("solid", p.x, p.y - 2.6, p.z, 0.8, 1.7, 1.7, 10, C.teal); geo.cyl("solid", p.x, g1, p.z, 1.1, 1.0, 1.2, 10, C.yellow); boxCol(p.x, (p.y + g1) / 2, p.z, 1.5, p.y - g1, 1.5, 0);
        }
      }
    }
  };
  deckRun(deck, hp.length - 1, 7, (k) => k >= kExit0 && k < kExit1 + 2, () => false);
  const exitDir = (k: number): V2 => { const a = exitPts[Math.max(0, k - 1)], b = exitPts[Math.min(exitPts.length - 1, k + 1)], l = Math.hypot(b.x - a.x, b.z - a.z); return { x: (b.x - a.x) / l, z: (b.z - a.z) / l }; };
  const exitP = (k: number, lat: number): V3 => { const p = exitPts[k], d = exitDir(k), nose = k === 0 && lat > 0 ? 0.2 : 1; return { x: p.x + d.z * lat * nose, y: k === exitPts.length - 1 ? cellPosYNear(xCell, p, d, lat * nose) : p.y, z: p.z - d.x * lat * nose }; };
  deckRun(exitP, exitPts.length - 1, 4.2, () => false, (k) => k < kExit1 - kExit0 + 2);
  // Blocks the taxi from wedging itself under the last metres of deck.
  for (const [from, dir] of [[0, 1], [hp.length - 1, -1]] as const) for (let k = from; k >= 0 && k < hp.length; k += dir) { const p = deck(k, 0), g = groundUnder(p.x, p.z); if (p.y - g > 4) { const d = hDir(k), h = p.y - 0.9 - g; box(p.x, g + h / 2, p.z, 14, h, 0.5, Math.atan2(d.x, d.z), C.wall); break; } }
  for (let k = 0; k < exitPts.length; k++) { const p = exitPts[k], g = groundUnder(p.x, p.z); if (k > 14 && p.y - g < 4) { const h = p.y - 0.9 - g; if (h > 0.3) box(p.x, g + h / 2, p.z, 8.4, h, 0.5, Math.PI / 2, C.wall); break; } }
  for (let k = 4; k < hp.length - 4; k++) { const P = (q: number, l: number): V3 => { const p = deck(q, l); p.y += 0.03; return p; }; geo.setChunkAt(hp[k].x, hp[k].z); for (const l of [-0.2, 0.2]) geo.quad("paint", P(k, l - 0.08), P(k + 1, l - 0.08), P(k + 1, l + 0.08), P(k, l + 0.08), UP, C.yellow); }
  // Driveway aprons across the pavement at both ends.
  const apron = (e: REdge, lat: number, half: number): void => { const t = e.len / 2; geo.setChunkAt(e.a.x, e.a.z); geo.patch("asphalt", 6, 1, (u, v) => { const p = edgePoint(e, t + lerp(-half, half, u), lat * lerp(e.w / 2 - 0.2, e.w / 2 + SIDEWALK + 0.1, v)); p.y += v * CURB + 0.035; return p; }, C.road); };
  apron(startEdge, 1, 7); apron(endEdge, -1, 7);

  // ------------------------------------------------------------------ waterfront, cliffs and hillside
  const outer = (e: REdge, lat: 1 | -1): { a: V2; b: V2; oa: V2; ob: V2 } => {
    const pick = (n: RNode): V2 => { let best = n.corners[0].c1, bd = -1e9; for (const c of n.corners) { const d = ((c.c1.x - n.x) * e.dz - (c.c1.z - n.z) * e.dx) * lat; const isOut = n.corners.length < 4 ? d : -1e9; if (isOut > bd) { bd = isOut; best = c.c1; } } return best; };
    const a = pick(e.a), b = pick(e.b);
    return { a, b, oa: outDir(e.a, a), ob: outDir(e.b, b) };
  };
  const strip = (e: REdge, lat: 1 | -1) => {
    const o = outer(e, lat);
    return (a: number, d: number): V3 => {
      const x = lerp(o.a.x, o.b.x, a), z = lerp(o.a.z, o.b.z, a), t = (x - e.a.x) * e.dx + (z - e.a.z) * e.dz;
      return { x: x + lerp(o.oa.x, o.ob.x, a) * d, y: edgeHeight(e, t) + CURB, z: z + lerp(o.oa.z, o.ob.z, a) * d };
    };
  };
  const beachDrop = (d: number): number => (d < 8 ? 0 : d < 62 ? -((d - 8) / 54) * 3.3 : -3.3 - (d - 62) * 0.09);
  const edgeLine = (P: (a: number, d: number) => V3, d: number, a0 = 0, a1 = 1, n = 24): V3[] => { const r: V3[] = []; for (let k = 0; k <= n; k++) r.push(P(lerp(a0, a1, k / n), d)); return r; };
  for (let i = 0; i < COLS - 1; i++) {
    const e = L.h(i, 0), P = strip(e, 1), m = P(0.5, 20); geo.setChunkAt(m.x, m.z);
    if (i <= 3) {
      ground("wood", "wood", 24, 1, (a, b) => P(a, b * 8), C.wood);
      ground("sand", "sand", 20, 14, (a, b) => { const d = 8 + b * 88, p = P(a, d); p.y += beachDrop(d); return p; }, C.sand);
      for (let k = 0; k < 9; k++) { const d = rng.range(12, 46), p = P(rng.next(), d); p.y += beachDrop(d); if (Math.abs(d - 30) > 6) prop(k % 3 ? "umbrella" : "crate", p, 0, 1.1); }
      for (let k = 0; k < 5; k++) prop("palm", P((k + 0.5) / 5, 6.8), rng.range(0, 6), rng.range(1, 1.35));
    } else {
      const prom = i >= 8;
      const D = prom ? 15 : 2.5, gap: [number, number] = [0.42, 0.58];
      const piece = (a0: number, a1: number): void => { ground(prom ? "wood" : "walk", prom ? "wood" : "asphalt", 12, 2, (a, b) => P(lerp(a0, a1, a), b * D), prom ? C.wood : C.walk); const pts = edgeLine(P, D, a0, a1, 12); const q = pts[1], q0 = P(0.5, D - 1), l = Math.hypot(P(0.5, D).x - q0.x, P(0.5, D).z - q0.z); wall(pts, () => -2, C.wall, (P(0.5, D).x - q0.x) / l, (P(0.5, D).z - q0.z) / l); void q; rail(pts, 1, "rail", C.teal); };
      if (i === 9) {
        piece(0, gap[0]); piece(gap[1], 1);
        for (const [g, s] of [[gap[0], -1], [gap[1], 1]] as const) { // promenade kickers either side of the missing span
          ground("metal", "metal", 4, 2, (a, b) => { const p = P(g + s * (1 - a) * 0.11, 1.5 + b * 12); p.y += 0.02 + a * 1.7; return p; }, C.yellow);
          wall([{ ...P(g, 1.5), y: P(g, 1.5).y + 1.7 }, { ...P(g, 13.5), y: P(g, 13.5).y + 1.7 }], (p) => p.y - 1.7, C.black, -s, 0); wall([P(g, 0), P(g, D)], () => -2, C.wall, -s, 0);
        }
        const line = edgeLine(P, 0, gap[0] - 0.02, gap[1] + 0.02, 8); rail(line, 1, "rail", C.teal); wall(edgeLine(P, 0, gap[0], gap[1], 6), () => -2, C.wall, 0, -1);
      } else piece(0, 1);
      if (i === 8) { const l = [P(0, 0.4), P(0, 7.5), P(0, D)]; rail(l, 1, "rail", C.teal); wall(l, () => -2, C.wall, -1, 0); }
      if (i === 10) { const l = [P(1, 0.4), P(1, 7.5), P(1, D)]; rail(l, 1, "rail", C.teal); wall(l, () => -2, C.wall, 1, 0); }
    }
  }
  { // groyne at the eastern end of the beach, and a rocky one in the west
    const P = strip(L.h(3, 0), 1), W = strip(L.h(0, 0), 1);
    for (const [Q, a] of [[P, 1], [W, 0]] as const) for (let d = 1; d < 96; d += 6) { const p = Q(a, d + 3), q = Q(a, d + 4), y = p.y + beachDrop(d); geo.setChunkAt(p.x, p.z); box(p.x, y - 0.4, p.z, 3.4, 4.6, 6.4, Math.atan2(q.x - p.x, q.z - p.z) , C.rock, shadeTop(C.rock)); }
  }
  for (let j = 0; j < ROWS - 1; j++) {
    { // west: cliff down to the sea
      const e = L.v(0, j), P = strip(e, -1), m = P(0.5, 20); geo.setChunkAt(m.x, m.z);
      geo.patch("grass", 24, 1, (a, b) => P(a, b * 4), C.hill, sink("grass"));
      const beach = (a: number): number => (j === 0 ? clamp(1 - a * 2.2, 0, 1) : 0);
      geo.patch("rock", 24, 8, (a, b) => { const d = 4 + b * 60, p = P(a, d), cl = lerp(p.y, -4, Math.pow(b, 0.7)) + (b > 0.05 && b < 0.95 ? Math.sin(a * 17 + j * 5 + b * 9) * 1.8 * (1 - beach(a)) * Math.min(1, p.y / 12) : 0); p.y = lerp(cl, p.y + beachDrop(d), beach(a)); return p; }, C.rock);
      rail(edgeLine(P, 0.5), 1.15, "rail", C.coral);
      for (let k = 0; k < 4; k++) prop("cypress", P((k + 0.5) / 4, 2.6), 0, rng.range(0.8, 1.2));
    }
    { // east: working quay
      const e = L.v(COLS - 1, j), P = strip(e, 1), m = P(0.5, 4); geo.setChunkAt(m.x, m.z);
      const wide = j === 1; const D = wide ? 34 : 2.5;
      ground(wide ? "concrete" : "walk", "asphalt", 24, 2, (a, b) => P(a, b * D), wide ? C.concrete : C.walk);
      const q0 = P(0.5, 0), q1 = P(0.5, 10), l = Math.hypot(q1.x - q0.x, q1.z - q0.z);
      wall(edgeLine(P, D), () => -2, C.wall, (q1.x - q0.x) / l, (q1.z - q0.z) / l); rail(edgeLine(P, D), 1.1, "rail", C.teal);
      if (wide) for (const a of [0, 1]) { const pts = [P(a, 2.5), P(a, 18), P(a, 34)]; wall(pts, () => -2, C.wall, 0, a ? 1 : -1); rail(pts, 1.1, "rail", C.teal); }
    }
  }
  for (let i = 0; i < COLS - 1; i++) { // north: retaining wall and rising hillside
    const e = L.h(i, ROWS - 1), P = strip(e, -1), m = P(0.5, 20); geo.setChunkAt(m.x, m.z);
    const pts = edgeLine(P, 0.4).map((p) => ({ ...p, y: p.y + 2.2 }));
    const q0 = P(0.5, 0), q1 = P(0.5, 10), l = Math.hypot(q1.x - q0.x, q1.z - q0.z);
    wall(pts, (p) => p.y - 3, C.wall, (q0.x - q1.x) / l, (q0.z - q1.z) / l);
    const H = (a: number, b: number): V3 => { const p = P(a, 0.4 + b * 130); p.y += 2.2 + Math.pow(b, 0.8) * 46 + (b > 0 ? Math.sin(a * 6 + i * 2.1) * 6 * b : 0); return p; };
    geo.patch("grass", 24, 10, H, C.hill);
    for (let k = 0; k < 16; k++) prop(rng.chance(0.5) ? "pine" : "cypress", H(rng.next(), rng.range(0.04, 0.8)), 0, rng.range(1.1, 2));
  }

  // Waterfront landmarks outside the grid.
  const destinations: Destination[] = [];
  const spotOn = (id: number, e: REdge, t: number, side: 1 | -1, district: District): Spot => {
    const lat = side * (e.w / 2 - 2.6), p = edgePoint(e, t, lat), w = edgePoint(e, t, side * (e.w / 2 + 2.2));
    return { id, edge: e, t, lat, x: p.x, y: p.y, z: p.z, yaw: Math.atan2(e.dx * side, e.dz * side), district, walkX: w.x, walkZ: w.z };
  };
  DEST_DEFS.forEach((def, id) => {
    let e: REdge, side: 1 | -1, p: V3, dist: District;
    if (def.j < 0) { e = L.h(def.i, 0); side = 1; const P = strip(e, 1); const f = P(def.at, 0), m = P(def.at, 14 + def.d / 2); p = m; p.y = f.y; landmarks.push({ def, x: m.x, z: m.z, y: f.y, yaw: Math.atan2(f.x - m.x, f.z - m.z), w: def.w, d: def.d, base: -3 }); dist = "beach"; geo.setChunkAt(m.x, m.z); }
    else if (def.i >= COLS - 1) { e = L.v(COLS - 1, def.j); side = 1; const P = strip(e, 1); const f = P(def.at, 0), m = P(def.at, 5 + def.d / 2); p = m; landmarks.push({ def, x: m.x, z: m.z, y: m.y, yaw: Math.atan2(f.x - m.x, f.z - m.z), w: def.w, d: def.d, base: m.y - 2 }); dist = "harbor"; }
    else {
      const c = L.cell(def.i, def.j); e = c[def.side]; side = def.side === "N" || def.side === "W" ? (def.side === "N" ? 1 : 1) : -1; dist = c.district;
      const { lu, lv } = cellSize(c); void lu; void lv;
      p = def.side === "S" ? cellPos(c, def.at, 0) : def.side === "N" ? cellPos(c, def.at, 1) : def.side === "W" ? cellPos(c, 0, def.at) : cellPos(c, 1, def.at);
    }
    if (def.j < 0 || def.i >= COLS - 1) { const l = landmarks[landmarks.length - 1]; if (def.kind === "ferris") { for (const s of [-1, 1]) boxCol(l.x + Math.cos(l.yaw) * s * 10, l.y - 1, l.z - Math.sin(l.yaw) * s * 10, 2, 8, 10, l.yaw); } else boxCol(l.x, l.y + 4, l.z, 14, 8, 14, l.yaw); }
    const t = clamp(projectEdge(e, p.x, p.z).t, e.padA + 8, e.len - e.padB - 8);
    destinations.push({ ...spotOn(id, e, t, side, dist), def });
  });

  // ------------------------------------------------------------------ pickup spots
  const spots: Spot[] = [];
  const clearOfMouth = (x: number, z: number, m: number): boolean => !mouths.some((q) => Math.hypot(q.x - x, q.z - z) < q.r + m);
  for (const e of L.edges) for (const side of [1, -1] as const) for (const f of [0.34, 0.66]) {
    const t = e.len * f, p = edgePoint(e, t, side * (e.w / 2 + 4));
    if (t < e.padA + 7 || t > e.len - e.padB - 7 || !clearOfMouth(p.x, p.z, 4)) continue;
    const slope = Math.abs(edgeHeight(e, t + 3) - edgeHeight(e, t - 3)) / 6;
    if (slope > 0.13) continue;
    spots.push(spotOn(spots.length, e, t, side, districtNear(L, e, side)));
  }

  // ------------------------------------------------------------------ street furniture
  for (const e of L.edges) for (const side of [1, -1] as const) {
    const D = districtNear(L, e, side), hw = e.w / 2;
    const clear = (p: V3, r: number): boolean => clearOfMouth(p.x, p.z, r) && !destinations.some((d) => Math.hypot(d.walkX - p.x, d.walkZ - p.z) < 7);
    for (let t = e.padA + 6, k = 0; t < e.len - e.padB - 5; t += 12.5, k++) {
      const p = edgePoint(e, t, side * (hw + 0.95)); p.y += CURB;
      const inward = Math.atan2(-e.dz * side, e.dx * side);
      if (!clear(p, 1.5)) continue;
      if (k % 2 === (side > 0 ? 0 : 1)) { prop("lamp", p, inward); continue; }
      const r = rng.next();
      if (D === "beach") prop(r < 0.75 ? "palm" : "bench", p, inward, rng.range(0.85, 1.15));
      else if (D === "steps") prop(r < 0.35 ? "cypress" : r < 0.7 ? "planter" : "umbrella", p, inward, 0.9);
      else if (D === "civic") prop(r < 0.65 ? "tree" : r < 0.85 ? "bench" : "planter", p, inward, rng.range(0.85, 1.1));
      else if (D === "lantern") prop(r < 0.4 ? "sign" : r < 0.7 ? "bin" : "planter", p, inward, 1);
      else if (D === "harbor") prop(r < 0.35 ? "crate" : r < 0.65 ? "barrel" : r < 0.85 ? "buoy" : "palm", p, inward, 1);
      else prop(r < 0.6 ? "tree" : r < 0.8 ? "flag" : "bench", p, inward, 0.95);
    }
  }

  // ------------------------------------------------------------------ shortcuts and risk pickups
  const shortcuts: Shortcut[] = SHORTCUT_DEFS.map((def, index) => {
    const s = def.path; let pts: V3[] = [];
    if (s.t === "x") for (let i = s.i0; i <= s.i1; i++) for (let a = 0; a <= 1.001; a += 0.125) { const k = CELL_KINDS[s.j][i], p = cellPos(L.cell(i, s.j), a, 0.5); if (k.startsWith("canal")) p.y = canalFloor(k, a, p.y); if (k === "construct-a") p.y += 7 * a; if (k === "construct-b") p.y += 2.6 * (1 - a) + (i === s.i0 ? 0 : 3 * (1 - a) ** 3); pts.push(p); }
    else if (s.t === "z") for (let j = s.j0; j <= s.j1; j++) for (let a = 0; a <= 1.001; a += 0.125) pts.push(cellPos(L.cell(s.i, j), 0.5, a));
    else if (s.t === "diag") for (let a = 0; a <= 1.001; a += 0.1) pts.push(cellPos(L.cell(s.i, s.j), lerp(0.03, 0.97, a), s.dir === "ne" ? lerp(0.03, 0.97, a) : lerp(0.97, 0.03, a)));
    else if (s.t === "beach") for (let i = 0; i <= 3; i++) { const P = strip(L.h(i, 0), 1); for (let a = i === 0 ? 0.25 : 0; a <= (i === 3 ? 0.76 : 1.001); a += 0.125) { const p = P(a, 30); p.y += beachDrop(30); pts.push(p); } }
    else if (s.t === "seawall") for (let i = 8; i <= 10; i++) { const P = strip(L.h(i, 0), 1); for (let a = i === 8 ? 0.4 : 0; a <= (i === 10 ? 0.61 : 1.001); a += 0.1) pts.push(P(a, 7.5)); }
    else pts = exitPts.slice(4);
    pts = resample(pts.filter((p, k) => !k || Math.hypot(p.x - pts[k - 1].x, p.z - pts[k - 1].z) > 0.3), 5);
    const c = cum(pts), at = (f: number): V3 => { const q = f * c[c.length - 1]; let k = 0; while (k < c.length - 2 && c[k + 1] < q) k++; const w = (q - c[k]) / Math.max(0.01, c[k + 1] - c[k]); return { x: lerp(pts[k].x, pts[k + 1].x, w), y: lerp(pts[k].y, pts[k + 1].y, w), z: lerp(pts[k].z, pts[k + 1].z, w) }; };
    const r = s.t === "beach" ? 18 : s.t === "diag" ? 12 : s.t === "x" && s.j === 4 ? 13 : 9;
    if (index % 2 === 0) tokens.push(at(0.5)); else if (index % 4 === 1) sparks.push(at(0.5)); else tokens.push(at(0.35));
    return { def, index, pts, a: at(0.03), m: at(0.5), b: at(0.97), r };
  });
  // Tokens also reward sidewalks and the Highline.
  for (const f of [0.3, 0.55, 0.8]) tokens.push({ ...hp[Math.floor(hp.length * f)] });

  const hub = (e: REdge, f: number, dir: 1 | -1, name: string): City["hubs"][number] => { const p = edgePoint(e, e.len * f, dir * (e.w / 4)); return { x: p.x, y: p.y, z: p.z, yaw: Math.atan2(e.dx * dir, e.dz * dir), name }; };
  const hubs = [hub(L.h(5, 2), 0.4, 1, "Tideway Rank"), hub(L.h(8, 0), 0.4, -1, "Harbor Rank"), hub(L.h(2, 0), 0.45, 1, "Beach Rank")];
  return { layout: L, geo, phys, walls, boxes, hulls, buildings, landmarks, destinations, spots, props, shortcuts, highline, pillars, lights, tokens, sparks, hubs };
}

const shadeTop = (c: RGB): RGB => [c[0] * 1.15, c[1] * 1.15, c[2] * 1.1];
const hillEase = (s: number): number => { const r = 0.12, k = 1 / (1 - r); return s <= 0 ? 0 : s >= 1 ? 1 : s < r ? (k * s * s) / (2 * r) : s > 1 - r ? 1 - (k * (1 - s) ** 2) / (2 * r) : k * (s - r / 2); };
function districtNear(L: Layout, e: REdge, side: 1 | -1): District {
  const i = e.axis === "h" ? e.i : side > 0 ? e.i : e.i - 1, j = e.axis === "h" ? (side > 0 ? e.j - 1 : e.j) : e.j;
  return L.cell(clamp(i, 0, COLS - 2), clamp(j, 0, ROWS - 2)).district;
}
function cellPosYNear(c: Cell, p: V3, d: V2, lat: number): number {
  const { lv } = cellSize(c), v = 0.5 + ((p.z - d.x * lat) - cellPos(c, 1, 0.5).z) / lv;
  return cellPos(c, 1, clamp(v, 0, 1)).y;
}
export function cum(p: { x: number; z: number }[]): number[] { const r = [0]; for (let k = 1; k < p.length; k++) r.push(r[k - 1] + Math.hypot(p[k].x - p[k - 1].x, p[k].z - p[k - 1].z)); return r; }
export function resample(p: V3[], step: number): V3[] {
  const c = cum(p), L = c[c.length - 1], n = Math.max(1, Math.round(L / step)), r: V3[] = [];
  for (let q = 0, k = 0; q <= n; q++) {
    const s = (q / n) * L; while (k < c.length - 2 && c[k + 1] < s) k++;
    const w = clamp((s - c[k]) / Math.max(1e-6, c[k + 1] - c[k]), 0, 1);
    r.push({ x: lerp(p[k].x, p[k + 1].x, w), y: lerp(p[k].y, p[k + 1].y, w), z: lerp(p[k].z, p[k + 1].z, w) });
  }
  return r;
}
