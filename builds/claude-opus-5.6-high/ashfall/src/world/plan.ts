/** Plain-data zone description. Generated off-thread, consumed by simulation, renderer and automap. */
export type ZoneId = 'refuge' | 'march' | 'archive1' | 'archive2' | 'archive3' | 'cell' | 'huntToll' | 'huntEngine';
export type Theme = 'refuge' | 'march' | 'archive' | 'cell';
export type WaypointId = 'refuge' | 'ashway' | 'vault' | 'sanctum';
export const CELL = 0.5;
export const SOLID = { free: 0, tall: 1, low: 2, pit: 3 } as const;
export const FLOOR = { none: 0, ash: 1, path: 2, stone: 3, scorch: 4, bog: 5, tile: 6, grate: 7, carpet: 8 } as const;

export interface PropPlan { kind: string; x: number; z: number; rot: number; s: number }
export interface LightPlan { x: number; y: number; z: number; r: number; g: number; b: number; radius: number; power: number; flicker: number }
export type ObjType = 'exit' | 'waypoint' | 'chest' | 'urn' | 'brazier' | 'lever' | 'gate' | 'shrine' | 'npc' | 'stash' | 'cage' | 'barricade' | 'spikes' | 'dummyConsole' | 'camp' | 'seal';
export interface ObjPlan {
  id: string; type: ObjType; x: number; z: number; rot: number; label: string;
  to?: ZoneId; toPoint?: string; wp?: WaypointId; npc?: string; gate?: string; tier?: number; buff?: string;
  /** Footprint half extents, stamped into the nav grid while closed/intact. */
  hx?: number; hz?: number;
}
export interface PackMember { enemy: string; dx: number; dz: number }
export interface PackPlan { id: string; x: number; z: number; members: PackMember[]; elite?: 'champion' | 'warlord' | 'revenant'; mods?: number; tag?: 'guardian' | 'event' | 'camp' | 'jailer' | 'boss'; dormant?: boolean }
export interface NodePlan { id: number; x: number; z: number; r: number; template: string; role: string; name: string }
export interface EdgePlan { a: number; b: number; kind: 'main' | 'branch' | 'loop' | 'shortcut' | 'gated' }
export interface ZonePlan {
  id: ZoneId; seed: number; name: string; subtitle: string; theme: Theme; w: number; h: number;
  solid: Uint8Array; floor: Uint8Array; height: Float32Array | null; node: Uint8Array;
  props: PropPlan[]; lights: LightPlan[]; objects: ObjPlan[]; packs: PackPlan[]; nodes: NodePlan[]; edges: EdgePlan[];
  points: Record<string, { x: number; z: number; a: number }>;
  level: [number, number]; safe: boolean; arena?: { x: number; z: number; r: number; boss: string };
}

/** Collision footprints for props: r = circle, box = half extents. Everything not listed is walk-through dressing. */
export const PROP_SOLID: Record<string, { r?: number; box?: [number, number]; tall?: boolean }> = {
  tree: { r: 0.45, tall: true }, treeBig: { r: 0.7, tall: true }, stump: { r: 0.45 }, rock: { r: 0.8 }, boulder: { r: 1.5, tall: true }, grave: { r: 0.4 }, tomb: { box: [0.6, 1.1] },
  fence: { box: [1.3, 0.2] }, wall: { box: [2, 0.4], tall: true }, wallLow: { box: [2, 0.4] }, pillar: { r: 0.6, tall: true }, pillarBroken: { r: 0.6 }, cart: { box: [0.8, 1.4] }, crate: { r: 0.5 }, statue: { r: 0.8, tall: true },
  obelisk: { r: 0.8, tall: true }, shard: { r: 0.7 }, gallows: { r: 0.3 }, well: { r: 1 }, house: { box: [2.6, 2], tall: true }, kiln: { r: 1.6, tall: true }, wreck: { r: 1.9, tall: true }, tent: { r: 1.5, tall: true }, campfire: { r: 0.5 },
  lantern: { r: 0.25 }, bowl: { r: 0.4 }, arch: {}, sarcophagus: { box: [0.7, 1.2] }, shelf: { box: [1.45, 0.4], tall: true }, table: { box: [0.9, 0.6] }, candles: { r: 0.3 }, machine: { r: 1.1, tall: true }, altar: { box: [1.2, 0.7] }, lectern: { r: 0.4 },
  gatehouse: {}, aqueduct: { box: [0.9, 0.9], tall: true }, stall: { box: [1.5, 0.8] }, anvil: { r: 0.6 }, chapel: { box: [3, 2.2], tall: true }, stones: { r: 0.7, tall: true }, organ: { box: [3, 0.8], tall: true }, tollhouse: { box: [3, 1.6], tall: true }, crypt: { box: [3.2, 1.6], tall: true },
};

export class PlanBuilder {
  solid: Uint8Array; floor: Uint8Array; node: Uint8Array; gw: number; gh: number;
  props: PropPlan[] = []; lights: LightPlan[] = []; objects: ObjPlan[] = []; packs: PackPlan[] = []; nodes: NodePlan[] = []; edges: EdgePlan[] = [];
  points: ZonePlan['points'] = {};
  private n = 0;
  constructor(public w: number, public h: number) {
    this.gw = w * 2; this.gh = h * 2;
    this.solid = new Uint8Array(this.gw * this.gh).fill(1);
    this.floor = new Uint8Array(w * h); this.node = new Uint8Array(w * h);
  }
  id(p: string) { return `${p}${this.n++}`; }
  stampBox(x: number, z: number, rot: number, hx: number, hz: number, v: number, onlyFree = true) {
    const c = Math.cos(rot), s = Math.sin(rot), R = Math.hypot(hx, hz) + 0.5;
    for (let gz = Math.floor((z - R) / CELL); gz <= (z + R) / CELL; gz++) for (let gx = Math.floor((x - R) / CELL); gx <= (x + R) / CELL; gx++) {
      if (gx < 0 || gz < 0 || gx >= this.gw || gz >= this.gh) continue;
      const dx = (gx + 0.5) * CELL - x, dz = (gz + 0.5) * CELL - z;
      // Local axes for facing angle `rot`: right = (cos, -sin), forward = (sin, cos).
      const lx = dx * c - dz * s, lz = dx * s + dz * c;
      if (Math.abs(lx) <= hx + 0.12 && Math.abs(lz) <= hz + 0.12) { const i = gz * this.gw + gx; if (!onlyFree || this.solid[i] === 0) this.solid[i] = v; }
    }
  }
  stampCircle(x: number, z: number, r: number, v: number, onlyFree = true) {
    for (let gz = Math.floor((z - r) / CELL); gz <= (z + r) / CELL; gz++) for (let gx = Math.floor((x - r) / CELL); gx <= (x + r) / CELL; gx++) {
      if (gx < 0 || gz < 0 || gx >= this.gw || gz >= this.gh) continue;
      const dx = (gx + 0.5) * CELL - x, dz = (gz + 0.5) * CELL - z;
      if (dx * dx + dz * dz <= r * r) { const i = gz * this.gw + gx; if (!onlyFree || this.solid[i] === 0) this.solid[i] = v; }
    }
  }
  isFree(x: number, z: number, r = 0) {
    for (let gz = Math.floor((z - r) / CELL); gz <= (z + r) / CELL; gz++) for (let gx = Math.floor((x - r) / CELL); gx <= (x + r) / CELL; gx++)
      if (gx < 0 || gz < 0 || gx >= this.gw || gz >= this.gh || this.solid[gz * this.gw + gx] !== 0) return false;
    return true;
  }
  prop(kind: string, x: number, z: number, rot = 0, s = 1) {
    this.props.push({ kind, x, z, rot, s });
    const d = PROP_SOLID[kind];
    if (!d) return;
    const v = d.tall ? SOLID.tall : SOLID.low;
    if (d.box) this.stampBox(x, z, rot, d.box[0] * s, d.box[1] * s, v); else if (d.r) this.stampCircle(x, z, d.r * s, v);
  }
  light(x: number, y: number, z: number, rgb: [number, number, number], radius: number, power: number, flicker = 0) {
    this.lights.push({ x, y, z, r: rgb[0], g: rgb[1], b: rgb[2], radius, power, flicker });
  }
  obj(o: Omit<ObjPlan, 'id' | 'rot'> & { id?: string; rot?: number }) {
    const full: ObjPlan = { rot: 0, ...o, id: o.id ?? this.id(o.type) };
    this.objects.push(full);
    return full;
  }
  setFloor(x: number, z: number, v: number) { const ix = Math.floor(x), iz = Math.floor(z); if (ix >= 0 && iz >= 0 && ix < this.w && iz < this.h) this.floor[iz * this.w + ix] = v; }
  done(o: Pick<ZonePlan, 'id' | 'seed' | 'name' | 'subtitle' | 'theme' | 'level' | 'safe'> & Partial<ZonePlan>): ZonePlan {
    return { height: null, ...o, w: this.w, h: this.h, solid: this.solid, floor: this.floor, node: this.node, props: this.props, lights: this.lights, objects: this.objects, packs: this.packs, nodes: this.nodes, edges: this.edges, points: this.points };
  }
}
export const LIGHT = { fire: [1, 0.48, 0.16] as [number, number, number], cyan: [0.3, 0.95, 1] as [number, number, number], moon: [0.55, 0.68, 1] as [number, number, number], blight: [0.62, 0.3, 1] as [number, number, number], brass: [1, 0.72, 0.36] as [number, number, number] };

/* ---- lattice graph shared by wilderness and crypt ---- */
import type { Rng } from '../core/rng';
export interface Lattice { cells: [number, number][]; main: number[]; edges: EdgePlan[] }
/** Self-avoiding main path, side branches, then at least one loop and one shortcut. */
export function buildLattice(rng: Rng, cols: number, rows: number, mainLen: [number, number], total: [number, number], opts: { sealLast: number }): Lattice {
  const key = (x: number, y: number) => y * cols + x;
  for (let attempt = 0; ; attempt++) {
    const want = rng.int(mainLen[0], mainLen[1]);
    const cells: [number, number][] = [[0, rng.int(0, Math.min(1, rows - 1))]];
    const used = new Map<number, number>([[key(...cells[0]!), 0]]);
    while (cells.length < want) {
      const [x, y] = cells[cells.length - 1]!;
      const opt = ([[1, 0], [0, 1], [0, -1], [-1, 0]] as const).map(([dx, dy]) => [x + dx, y + dy] as [number, number]).filter(([a, b]) => a >= 0 && b >= 0 && a < cols && b < rows && !used.has(key(a, b)));
      if (!opt.length) break;
      const n = rng.weighted(opt, ([a]) => (a > x ? 2.2 : 1));
      used.set(key(...n), cells.length); cells.push(n);
    }
    if (cells.length < want) continue;
    const main = cells.map((_, i) => i);
    const edges: EdgePlan[] = main.slice(1).map((i) => ({ a: i - 1, b: i, kind: i > main.length - 1 - opts.sealLast ? 'gated' as const : 'main' as const }));
    const open = main.length - opts.sealLast; // nodes at or past this index only connect through their gate
    const goal = rng.int(total[0], total[1]);
    let guard = 0;
    while (cells.length < goal && guard++ < 200) {
      const from = rng.int(1, cells.length - 1);
      if (from >= open && from < main.length) continue;
      const [x, y] = cells[from]!;
      const [dx, dy] = rng.pick([[1, 0], [0, 1], [0, -1], [-1, 0]] as const);
      const a = x + dx, b = y + dy;
      if (a < 0 || b < 0 || a >= cols || b >= rows || used.has(key(a, b))) continue;
      used.set(key(a, b), cells.length); edges.push({ a: from, b: cells.length, kind: 'branch' }); cells.push([a, b]);
    }
    if (cells.length < total[0]) continue;
    const linked = (a: number, b: number) => edges.some((e) => (e.a === a && e.b === b) || (e.a === b && e.b === a));
    const extra: [number, number][] = [];
    for (let i = 0; i < cells.length; i++) for (let j = i + 1; j < cells.length; j++) {
      if ((i >= open && i < main.length) || (j >= open && j < main.length)) continue;
      const [ax, ay] = cells[i]!, [bx, by] = cells[j]!;
      if (Math.abs(ax - bx) + Math.abs(ay - by) === 1 && !linked(i, j)) extra.push([i, j]);
    }
    if (extra.length < 2) continue;
    rng.shuffle(extra);
    edges.push({ a: extra[0]![0], b: extra[0]![1], kind: 'loop' }, { a: extra[1]![0], b: extra[1]![1], kind: 'shortcut' });
    return { cells, main, edges };
  }
}
