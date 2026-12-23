import { hash32, noise2, Rng, smoothstep, type Vec3 } from '../math';
import { CollisionWorld, type Collider } from './collision';
import { coastDist, placeById, PLACES, riverDist, roadDist, Terrain, HALF } from './terrain';

/** Surface materials. The renderer draws procedural detail per id; audio uses them for footsteps. */
export const M = {
  LIMESTONE: 0, PLASTER: 1, WOOD: 2, COPPER: 3, STEEL: 4, ROCK: 5, TILE: 6, FABRIC: 7, PAVING: 8, GLOW: 9, CRATE: 10, CONTAINER: 11, HEAT: 12, CRYSTAL: 13, LEAF: 14, DISH: 15,
} as const;

export interface VisBox { x: number; y: number; z: number; hx: number; hy: number; hz: number; yaw: number; slope: number; mat: number; tint: number; steps: boolean }
export interface VisCyl { x: number; y0: number; y1: number; z: number; r0: number; r1: number; seg: number; mat: number; tint: number }
export interface VisSheet { p: [Vec3, Vec3, Vec3, Vec3]; sag: number; tint: number }
export interface Tree { x: number; y: number; z: number; s: number; yaw: number; kind: 0 | 1 | 2; tint: number }
export interface Rock { x: number; y: number; z: number; r: number; h: number; yaw: number; variant: number }
export interface Socket { x: number; y: number; z: number; tier: number; place: string; ground: boolean; cluster: number }
export interface ContainerSpot { x: number; y: number; z: number; yaw: number; tier: number; prob: number; type: 'chest' | 'locker'; vault: boolean; ground: boolean; cluster: number }
export interface Zipline { id: number; a: Vec3; b: Vec3; len: number }
export interface Ascender { id: number; x: number; z: number; y0: number; y1: number; exitX: number; exitZ: number }
export interface Vent { id: number; x: number; y: number; z: number; r: number; power: number }
export interface Hazard { x: number; z: number; hx: number; hz: number; yaw: number; y: number; dps: number }
export interface Spinner { x: number; y: number; z: number; yaw: number; r: number; blades: number; speed: number; kind: 'turbine' | 'fan' | 'dish' }
export interface Emitter { x: number; y: number; z: number; kind: 'smoke' | 'embers' | 'steam' }

export interface Layout {
  boxes: VisBox[]; cyls: VisCyl[]; sheets: VisSheet[]; trees: Tree[]; rocks: Rock[]; bushes: Tree[];
  sockets: Socket[]; containers: ContainerSpot[]; zips: Zipline[]; ascenders: Ascender[]; vents: Vent[]; hazards: Hazard[]; spinners: Spinner[]; emitters: Emitter[];
  pier: { x: number; y: number; z: number; w: number; d: number; yaw: number; spawns: Vec3[]; racks: Vec3[]; items: Vec3[]; targets: (Vec3 & { yaw: number; move: number })[] };
  clusters: number;
}

export const STEP_H = 3.2;
const CREAM = 0xf0e3c4, SAND = 0xe3cfa2, PEACH = 0xeab88f, TEAL = 0x7fc4b8, OCHRE = 0xdca752, ROSE = 0xd98c7a, WHITE = 0xf6efe0, SLATE = 0x7d8a93;
const COPPER = 0xc77b4a, VERD = 0x5fae9a, WOODC = 0xa87749, DARKW = 0x7a5233, IRON = 0x59636b, RUST = 0xa4553a;
const FABRICS = [0xe4573d, 0x2fa39a, 0xf0b13c, 0x7a5bc0, 0x3b7fc4, 0xe8804a];

interface Opening { c: number; w: number; y0: number; y1: number; frame?: boolean }

class Kit {
  readonly col: Collider[] = [];
  readonly out: Layout;
  ox = 0; oy = 0; oz = 0; oyaw = 0; c = 1; s = 0;
  tier = 0; place = ''; cluster = 0;
  constructor(readonly t: Terrain, readonly rng: Rng) {
    this.out = { boxes: [], cyls: [], sheets: [], trees: [], rocks: [], bushes: [], sockets: [], containers: [], zips: [], ascenders: [], vents: [], hazards: [], spinners: [], emitters: [],
      pier: { x: 0, y: 0, z: 0, w: 0, d: 0, yaw: 0, spawns: [], racks: [], items: [], targets: [] }, clusters: 0 };
  }
  at(x: number, y: number, z: number, yaw = 0): this { this.ox = x; this.oy = y; this.oz = z; this.oyaw = yaw; this.c = Math.cos(yaw); this.s = Math.sin(yaw); return this; }
  w(lx: number, ly: number, lz: number): Vec3 { return { x: this.ox + lx * this.c + lz * this.s, y: this.oy + ly, z: this.oz - lx * this.s + lz * this.c }; }

  /** Box with its base at ly. */
  box(lx: number, ly: number, lz: number, w: number, h: number, d: number, mat: number, tint: number,
    o: { yaw?: number; slope?: number; solid?: boolean; vis?: boolean; soft?: boolean; steps?: boolean; noclip?: boolean } = {}): void {
    const p = this.w(lx, ly, lz);
    const yaw = this.oyaw + (o.yaw ?? 0);
    if (o.vis !== false) this.out.boxes.push({ x: p.x, y: p.y + h / 2, z: p.z, hx: w / 2, hy: h / 2, hz: d / 2, yaw, slope: o.slope ?? 0, mat, tint, steps: o.steps ?? false });
    if (o.solid !== false) this.col.push({ id: 0, cyl: false, x: p.x, z: p.z, y0: p.y, y1: p.y + h, hx: w / 2, hz: d / 2, yaw, cos: Math.cos(yaw), sin: Math.sin(yaw), slope: o.slope ?? 0, mat, soft: o.soft ?? false, noclip: o.noclip ?? false });
  }
  deco(lx: number, ly: number, lz: number, w: number, h: number, d: number, mat: number, tint: number, yaw = 0, slope = 0): void { this.box(lx, ly, lz, w, h, d, mat, tint, { solid: false, yaw, slope }); }
  cyl(lx: number, ly: number, lz: number, r: number, h: number, mat: number, tint: number, o: { r1?: number; solid?: boolean; soft?: boolean; seg?: number; colr?: number } = {}): void {
    const p = this.w(lx, ly, lz);
    this.out.cyls.push({ x: p.x, z: p.z, y0: p.y, y1: p.y + h, r0: r, r1: o.r1 ?? r, seg: o.seg ?? 12, mat, tint });
    if (o.solid !== false) this.col.push({ id: 0, cyl: true, x: p.x, z: p.z, y0: p.y, y1: p.y + h, hx: o.colr ?? Math.max(r, o.r1 ?? r), hz: 0, yaw: 0, cos: 1, sin: 0, slope: 0, mat, soft: o.soft ?? false, noclip: false });
  }
  sheet(a: Vec3, b: Vec3, c: Vec3, d: Vec3, sag: number, tint: number): void { this.out.sheets.push({ p: [a, b, c, d], sag, tint }); }
  loot(lx: number, ly: number, lz: number, ground = ly < 1): void { const p = this.w(lx, ly, lz); this.out.sockets.push({ ...p, tier: this.tier, place: this.place, ground, cluster: this.cluster }); }
  chest(lx: number, ly: number, lz: number, yaw: number, prob = 0.75, vault = false): void { const p = this.w(lx, ly, lz); this.out.containers.push({ ...p, yaw: this.oyaw + yaw, tier: this.tier, prob, type: 'chest', vault, ground: ly < 1, cluster: this.cluster }); }
  locker(lx: number, ly: number, lz: number, yaw: number): void { const p = this.w(lx, ly, lz); this.out.containers.push({ ...p, yaw: this.oyaw + yaw, tier: this.tier, prob: 1, type: 'locker', vault: false, ground: ly < 1, cluster: this.cluster }); }
  newCluster(): void { this.cluster = this.out.clusters++; }
  zip(a: Vec3, b: Vec3): void { this.out.zips.push({ id: this.out.zips.length, a, b, len: Math.hypot(b.x - a.x, b.y - a.y, b.z - a.z) }); }

  /** A wall running along local x (axis 0) or z (axis 1), split around openings. */
  wall(axis: 0 | 1, from: number, to: number, at: number, y: number, h: number, mat: number, tint: number, ops: Opening[] = [], th = 0.3): void {
    const seg = (a: number, b: number, y0: number, y1: number): void => {
      if (b - a < 0.02 || y1 - y0 < 0.02) return;
      const m = (a + b) / 2;
      if (axis === 0) this.box(m, y + y0, at, b - a, y1 - y0, th, mat, tint); else this.box(at, y + y0, m, th, y1 - y0, b - a, mat, tint);
    };
    let cur = from;
    for (const o of [...ops].sort((p, q) => p.c - q.c)) {
      const a = o.c - o.w / 2, b = o.c + o.w / 2;
      seg(cur, a, 0, h);
      seg(a, b, 0, o.y0);
      seg(a, b, o.y1, h);
      cur = b;
      if (o.frame !== false) {
        const f = (l0: number, l1: number, y0: number, y1: number): void => {
          const m = (l0 + l1) / 2;
          if (axis === 0) this.deco(m, y + y0, at, l1 - l0, y1 - y0, th + 0.14, M.WOOD, DARKW); else this.deco(at, y + y0, m, th + 0.14, y1 - y0, l1 - l0, M.WOOD, DARKW);
        };
        f(a - 0.09, a + 0.05, o.y0, o.y1); f(b - 0.05, b + 0.09, o.y0, o.y1); f(a - 0.16, b + 0.16, o.y1, o.y1 + 0.16);
        if (o.y0 > 0.2) f(a - 0.16, b + 0.16, o.y0 - 0.12, o.y0);
      }
    }
    seg(cur, to, 0, h);
  }
  /** Horizontal slab with a rectangular hole (stairwell). */
  slab(y: number, w: number, d: number, mat: number, tint: number, hole?: { x0: number; x1: number; z0: number; z1: number }, th = 0.25): void {
    const part = (x0: number, x1: number, z0: number, z1: number): void => { if (x1 - x0 > 0.05 && z1 - z0 > 0.05) this.box((x0 + x1) / 2, y - th, (z0 + z1) / 2, x1 - x0, th, z1 - z0, mat, tint); };
    if (!hole) { part(-w / 2, w / 2, -d / 2, d / 2); return; }
    part(-w / 2, w / 2, -d / 2, hole.z0); part(-w / 2, w / 2, hole.z1, d / 2);
    part(-w / 2, hole.x0, hole.z0, hole.z1); part(hole.x1, w / 2, hole.z0, hole.z1);
  }
  stairs(lx: number, ly: number, lz: number, w: number, run: number, rise: number, yaw = 0, mat: number = M.WOOD, tint = WOODC): void {
    this.box(lx, ly + rise / 2 - 0.28, lz, w, 0.28, run, mat, tint, { yaw, slope: rise / run, steps: true });
  }
  crate(lx: number, ly: number, lz: number, s: number, yaw = 0, tint = WOODC): void { this.box(lx, ly, lz, s, s, s, M.CRATE, tint, { yaw }); }
}

const DOOR = (c: number): Opening => ({ c, w: 2, y0: 0, y1: 2.45 });
const WIN = (c: number, w = 1.5): Opening => ({ c, w, y0: 0.95, y1: 2.25 });

interface HouseOpts { w: number; d: number; floors: number; mat?: number; tint: number; roof: 'flat' | 'gable'; trim?: number; canopy?: boolean; chest?: number }

/** Compact enterable house: doors front and back, windows, alternating stairs, roof access. */
function house(k: Kit, x: number, z: number, yaw: number, o: HouseOpts): void {
  const y = k.t.height(x, z);
  k.at(x, y, z, yaw); k.newCluster();
  const { w, d, floors } = o, mat = o.mat ?? M.PLASTER, trim = o.trim ?? CREAM;
  const hw = w / 2, hd = d / 2;
  k.box(0, -2.2, 0, w + 0.5, 2.32, d + 0.5, M.LIMESTONE, SAND);
  const stairRun = 4.4, sw = 1.35;
  for (let f = 0; f < floors; f++) {
    const fy = 0.12 + f * STEP_H, side = f % 2 === 0 ? -1 : 1;
    const wx = w > 9 ? [-w * 0.3, w * 0.3] : [w * 0.26 * (f % 2 ? -1 : 1)];
    const front: Opening[] = f === 0 ? [DOOR(0), ...(w > 8 ? [WIN(-w * 0.33, 1.3), WIN(w * 0.33, 1.3)] : [])] : wx.map((c) => WIN(c));
    const back: Opening[] = f === 0 ? [DOOR(w * 0.18)] : [WIN(0, 1.8)];
    k.wall(0, -hw, hw, -hd + 0.15, fy, STEP_H - 0.25, mat, o.tint, front);
    k.wall(0, -hw, hw, hd - 0.15, fy, STEP_H - 0.25, mat, o.tint, back);
    k.wall(1, -hd + 0.3, hd - 0.3, -hw + 0.15, fy, STEP_H - 0.25, mat, o.tint, side === -1 ? [WIN(-hd * 0.62, 1.1)] : [WIN(0)]);
    k.wall(1, -hd + 0.3, hd - 0.3, hw - 0.15, fy, STEP_H - 0.25, mat, o.tint, side === 1 ? [WIN(-hd * 0.62, 1.1)] : [WIN(0)]);
    // String course and corner quoins.
    k.deco(0, fy + STEP_H - 0.32, 0, w + 0.24, 0.2, d + 0.24, M.LIMESTONE, trim);
    if (f === 0) for (const sx of [-1, 1]) for (const sz of [-1, 1]) k.deco(sx * (hw - 0.12), 0, sz * (hd - 0.12), 0.62, floors * STEP_H, 0.62, M.LIMESTONE, trim);
    const last = f === floors - 1;
    const needStairs = !last || o.roof === 'flat';
    const sx = side * (hw - 0.3 - sw / 2);
    const hole = { x0: sx - sw / 2 - 0.05, x1: sx + sw / 2 + 0.05, z0: hd - 0.6 - stairRun + 0.7, z1: hd - 0.6 };
    if (needStairs) k.stairs(sx, fy, hd - 0.6 - stairRun / 2, sw, stairRun, STEP_H);
    k.slab(fy + STEP_H, w - 0.02, d - 0.02, last ? M.PAVING : M.WOOD, last ? SAND : WOODC, needStairs ? hole : undefined);
    // Furniture and loot.
    const fx = -side * (hw - 1.3);
    if (f === 0) { k.box(fx, fy, -hd + 1.4, 1.5, 0.85, 0.8, M.WOOD, DARKW); k.loot(fx, fy + 0.02, -0.2, true); } else k.crate(fx, fy, -hd + 1.2, 0.95, 0.2);
    k.loot(-side * hw * 0.3, fy + 0.02, hd - 1.6, f === 0);
    if (f > 0) k.loot(side * hw * 0.35, fy + 0.02, -hd + 1.4, false);
  }
  const top = 0.12 + floors * STEP_H;
  if (o.chest) k.chest((floors % 2 === 1 ? -1 : 1) * 0.5, top - STEP_H, hd - 1.1, Math.PI, o.chest);
  if (floors > 1) k.locker(-hw + 1 + (floors % 2 ? 0 : 0.2), 0.12, -hd + 0.62, 0);
  if (o.roof === 'flat') {
    for (const [px, pz, pw, pd] of [[0, -hd + 0.15, w, 0.3], [0, hd - 0.15, w, 0.3], [-hw + 0.15, 0, 0.3, d - 0.6], [hw - 0.15, 0, 0.3, d - 0.6]] as const) {
      k.box(px, top, pz, pw, 0.75, pd, mat, o.tint); k.deco(px, top + 0.75, pz, pw + 0.16, 0.12, pd + 0.16, M.LIMESTONE, trim);
    }
    k.loot((floors % 2 ? -1 : 1) * hw * 0.3, top + 0.02, 0, false);
    if (o.canopy) {
      const cx0 = -hw + 0.4, cx1 = hw * 0.35, z0 = -hd + 0.4, z1 = hd * 0.2, h = 2.7;
      for (const [cx, cz] of [[cx0, z0], [cx1, z0], [cx0, z1], [cx1, z1]] as const) k.cyl(cx, top, cz, 0.06, h, M.WOOD, DARKW, { soft: true, seg: 6 });
      k.sheet(k.w(cx0 - 0.3, top + h, z0 - 0.3), k.w(cx1 + 0.3, top + h + 0.2, z0 - 0.3), k.w(cx1 + 0.3, top + h - 0.1, z1 + 0.3), k.w(cx0 - 0.3, top + h + 0.1, z1 + 0.3), 0.35, k.rng.pick(FABRICS));
      k.crate(cx0 + 0.9, top, z1 - 0.7, 0.9, 0.5);
    }
  } else {
    const rise = w * 0.26;
    const s = rise / (hw + 0.5);
    k.box(-(hw + 0.5) / 2, top + rise / 2 - 0.05, 0, d + 1, 0.22, hw + 0.5, M.TILE, RUST, { yaw: Math.PI / 2, slope: s });
    k.box((hw + 0.5) / 2, top + rise / 2 - 0.05, 0, d + 1, 0.22, hw + 0.5, M.TILE, RUST, { yaw: -Math.PI / 2, slope: s });
    for (const sz of [-1, 1]) for (let i = 0; i < 4; i++) k.box(0, top + (rise * i) / 4, sz * (hd - 0.15), w * (1 - (i + 0.5) / 4), rise / 4, 0.3, mat, o.tint);
    k.cyl(hw * 0.4, top + rise * 0.3, hd * 0.4, 0.32, rise * 0.9 + 0.6, M.LIMESTONE, SAND, { seg: 8 });
  }
  // Door awning and lamp.
  k.sheet(k.w(-1.5, 2.95, -hd), k.w(1.5, 2.95, -hd), k.w(1.6, 2.5, -hd - 1.4), k.w(-1.6, 2.5, -hd - 1.4), 0.06, k.rng.pick(FABRICS));
  k.deco(1.35, 1.95, -hd - 0.12, 0.2, 0.34, 0.2, M.GLOW, 0xffd9a0);
}

function stall(k: Kit, x: number, z: number, yaw: number, tint: number): void {
  k.at(x, k.t.height(x, z), z, yaw);
  k.box(0, 0, 0.5, 3.2, 1, 0.9, M.WOOD, WOODC);
  for (const sx of [-1.6, 1.6]) for (const sz of [-1.3, 1.1]) k.cyl(sx, 0, sz, 0.06, 2.6, M.WOOD, DARKW, { soft: true, seg: 6 });
  k.sheet(k.w(-1.9, 2.5, -1.6), k.w(1.9, 2.5, -1.6), k.w(1.9, 2.9, 1.4), k.w(-1.9, 2.9, 1.4), 0.18, tint);
  for (let i = 0; i < 4; i++) k.deco(-1.2 + i * 0.8, 1, 0.5, 0.5, 0.22, 0.5, M.CRATE, [0xd9763d, 0x7fb04a, 0xe3c052, 0xb5533c][i]!, i * 0.2);
}

function lowWall(k: Kit, x: number, z: number, yaw: number, len: number, h = 1.15): void {
  k.at(x, 0, z, yaw);
  const n = Math.max(1, Math.round(len / 3));
  for (let i = 0; i < n; i++) {
    const lx = (i + 0.5) * (len / n) - len / 2;
    const p = k.w(lx, 0, 0);
    const g = k.t.height(p.x, p.z);
    k.box(lx, g - 0.8, 0, len / n + 0.05, h + 0.8 + (hash32(i, x | 0, z | 0) % 100) / 400, 0.6, M.ROCK, 0xd8cba8);
  }
}

/** Broken cream masonry: natural-feeling hard cover scattered over open ground. */
function ruin(k: Kit, x: number, z: number, yaw: number): void {
  const y = Math.min(k.t.height(x, z), k.t.height(x + 2, z), k.t.height(x, z + 2), k.t.height(x - 2, z), k.t.height(x, z - 2));
  k.at(x, y, z, yaw);
  k.box(0, -1, 0, 4.4, 2.4 + 1, 0.7, M.LIMESTONE, CREAM); k.box(2.4, -1, 0, 0.9, 4.1, 0.9, M.LIMESTONE, SAND); k.box(-1.9, -1, 1.5, 0.7, 2.2, 3, M.LIMESTONE, CREAM); k.box(-0.6, -1, 3.4, 1.5, 1.7, 0.8, M.LIMESTONE, SAND, { yaw: 0.5 });
  k.deco(2.4, 3.1, 0, 1.15, 0.22, 1.15, M.LIMESTONE, WHITE);
}

function container(k: Kit, x: number, y: number, z: number, yaw: number, tint: number, open = false): void {
  k.at(x, y, z, yaw);
  if (!open) { k.box(0, 0, 0, 2.6, 2.7, 7, M.CONTAINER, tint); return; }
  k.box(-1.22, 0, 0, 0.16, 2.7, 7, M.CONTAINER, tint); k.box(1.22, 0, 0, 0.16, 2.7, 7, M.CONTAINER, tint); k.box(0, 2.55, 0, 2.6, 0.16, 7, M.CONTAINER, tint); k.box(0, 0, 0, 2.3, 0.1, 7, M.WOOD, DARKW);
}

function hall(k: Kit, w: number, d: number, h: number, mat: number, tint: number, doorW: number): void {
  const ops = (n: number, span: number): Opening[] => Array.from({ length: n }, (_, i) => ({ c: -span / 2 + ((i + 0.5) * span) / n, w: 2.4, y0: h * 0.55, y1: h * 0.55 + 1.7 }));
  k.box(0, -2.2, 0, w + 0.6, 2.32, d + 0.6, M.PAVING, 0xb9b2a2);
  for (const s of [-1, 1]) {
    k.wall(0, -w / 2, w / 2, s * (d / 2 - 0.2), 0.12, h, mat, tint, [{ c: 0, w: doorW, y0: 0, y1: 4 }], 0.4);
    k.wall(1, -d / 2 + 0.4, d / 2 - 0.4, s * (w / 2 - 0.2), 0.12, h, mat, tint, [...ops(Math.floor(d / 7), d - 4).filter((o) => Math.abs(o.c - d * 0.2 * s) > 2.6), { c: d * 0.2 * s, w: 2.4, y0: 0, y1: 2.6 }], 0.4);
  }
  for (const sx of [-1, 1]) for (let i = 0; i <= 4; i++) k.deco(sx * (w / 2 + 0.05), 0, -d / 2 + (i * d) / 4, 0.5, h + 0.3, 0.6, M.COPPER, COPPER);
}

function crane(k: Kit, x: number, z: number, yaw: number): void {
  const y = Math.max(k.t.height(x, z), 0.5);
  k.at(x, y, z, yaw);
  for (const sx of [-3, 3]) for (const sz of [-3, 3]) k.box(sx, -4, sz, 0.55, 20, 0.55, M.STEEL, OCHRE);
  for (const h of [5, 10.5]) { for (const s of [-3, 3]) { k.deco(s, h, 0, 0.3, 0.4, 6, M.STEEL, OCHRE); k.deco(0, h, s, 6, 0.4, 0.3, M.STEEL, OCHRE); } }
  k.box(0, 15.7, 0, 8, 0.35, 8, M.STEEL, IRON);
  k.box(0, 16.05, -1.8, 3.4, 2.7, 3, M.STEEL, OCHRE);
  k.box(0, 16.1, 15, 1.6, 0.9, 23, M.STEEL, OCHRE); k.box(0, 16.1, -7.5, 1.6, 0.9, 7, M.STEEL, OCHRE); k.box(0, 14.6, -10, 2.8, 2.4, 2.2, M.PAVING, SLATE);
  k.deco(0, 7, 25, 0.12, 9.1, 0.12, M.STEEL, IRON); k.deco(0, 5.8, 25, 1.4, 1.2, 1.4, M.CRATE, WOODC);
  k.cyl(0, 18.7, -1.8, 0.12, 5, M.STEEL, IRON, { solid: false, seg: 6 });
  for (const s of [-3.85, 3.85]) { k.box(s, 16.05, 0, 0.12, 1, 8, M.STEEL, IRON, { soft: true }); }
  const a = k.w(4.7, 0, 0), e = k.w(2.6, 0, 0);
  k.out.ascenders.push({ id: k.out.ascenders.length, x: a.x, z: a.z, y0: y + 0.1, y1: y + 16.2, exitX: e.x, exitZ: e.z });
  k.loot(2, 16.07, 2.4, false); k.chest(-2.4, 16.07, 1.6, Math.PI / 2, 1);
}

function aerie(k: Kit): void {
  const p = placeById('aerie');
  k.tier = 2; k.place = p.id;
  const cx = p.x, cz = p.z;
  // Central wind tower with an ascender and roof ziplines.
  const y = k.t.height(cx, cz);
  k.newCluster();
  k.at(cx, y, cz, 0);
  k.box(0, -1.5, 0, 15, 1.75, 15, M.PAVING, SAND); k.box(0, 0.25, 0, 12, 0.25, 12, M.PAVING, CREAM);
  const TH = 19;
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) k.box(sx * 3.2, 0.5, sz * 3.2, 1.3, TH, 1.3, M.LIMESTONE, CREAM);
  for (const h of [6.4, 12.8]) {
    k.box(0, h, 1.2, 7.7, 0.35, 5.3, M.WOOD, WOODC); k.deco(0, h - 0.35, 0, 8.4, 0.35, 8.4, M.COPPER, COPPER, 0, 0);
    k.loot(1.2, h + 0.37, 1.5, false);
  }
  for (let i = 0; i < 4; i++) { const a = (i * Math.PI) / 2; k.deco(Math.sin(a) * 3.2, 4.6, Math.cos(a) * 3.2, 5.2, 0.9, 1, M.LIMESTONE, SAND, a); k.deco(Math.sin(a) * 3.2, 17.4, Math.cos(a) * 3.2, 5.2, 1.6, 1, M.LIMESTONE, SAND, a); }
  k.box(0, TH + 0.5, 0, 9.4, 0.4, 9.4, M.PAVING, SAND);
  for (const s of [-1, 1]) { k.box(s * 4.55, TH + 0.9, 0, 0.3, 0.95, 9.4, M.LIMESTONE, CREAM); k.box(0, TH + 0.9, s * 4.55, 8.8, 0.95, 0.3, M.LIMESTONE, CREAM); }
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) k.box(sx * 3.6, TH + 0.9, sz * 3.6, 0.5, 3.6, 0.5, M.WOOD, DARKW, { soft: true });
  k.cyl(0, TH + 4.5, 0, 6.4, 3.4, M.TILE, 0x3f9e96, { r1: 0.3, seg: 8, colr: 4 });
  k.chest(0, TH + 0.9, 2.6, Math.PI, 1); k.loot(-2, TH + 0.92, -1, false);
  k.out.spinners.push({ ...k.w(0, TH + 10.4, 0), yaw: 0.6, r: 5, blades: 6, speed: 0.7, kind: 'fan' });
  k.cyl(0, TH + 7.5, 0, 0.2, 3, M.COPPER, COPPER, { solid: false, seg: 8 });
  const as = k.w(0, 0, -4.9), ex = k.w(0, 0, -2.6);
  k.out.ascenders.push({ id: k.out.ascenders.length, x: as.x, z: as.z, y0: y + 0.3, y1: y + TH + 1.95, exitX: ex.x, exitZ: ex.z });
  const topY = y + TH + 3.1;
  // Streets of houses in two rings.
  const inner: [number, number, HouseOpts][] = [
    [0, 31, { w: 10, d: 9, floors: 2, tint: PEACH, roof: 'flat', canopy: true, chest: 0.8 }],
    [51, 33, { w: 9, d: 9.5, floors: 3, tint: CREAM, roof: 'flat', canopy: true, chest: 0.9 }],
    [102, 32, { w: 10, d: 9, floors: 2, tint: TEAL, roof: 'flat', chest: 0.7 }],
    [154, 33, { w: 9, d: 9, floors: 2, tint: OCHRE, roof: 'flat', canopy: true, chest: 0.7 }],
    [206, 32, { w: 10, d: 9.5, floors: 3, tint: ROSE, roof: 'flat', chest: 0.8 }],
    [257, 33, { w: 9.5, d: 9, floors: 2, tint: WHITE, roof: 'flat', canopy: true, chest: 0.7 }],
    [309, 32, { w: 9, d: 9, floors: 2, tint: PEACH, roof: 'flat', chest: 0.7 }],
  ];
  const outer: [number, number, HouseOpts][] = [
    [24, 62, { w: 11, d: 9.5, floors: 2, tint: WHITE, roof: 'gable', chest: 0.6 }],
    [66, 64, { w: 9, d: 9, floors: 1, tint: OCHRE, roof: 'flat', canopy: true, chest: 0.5 }],
    [100, 65, { w: 11, d: 10, floors: 2, tint: ROSE, roof: 'gable', chest: 0.6 }],
    [137, 64, { w: 9, d: 9, floors: 2, tint: CREAM, roof: 'flat', chest: 0.6 }],
    [176, 62, { w: 11, d: 9.5, floors: 1, tint: TEAL, roof: 'gable', chest: 0.5 }],
    [213, 65, { w: 9, d: 10, floors: 2, tint: PEACH, roof: 'flat', canopy: true, chest: 0.6 }],
    [250, 64, { w: 11, d: 9.5, floors: 2, tint: CREAM, roof: 'gable', chest: 0.6 }],
    [289, 65, { w: 9, d: 9, floors: 1, tint: WHITE, roof: 'flat', chest: 0.5 }],
    [330, 63, { w: 10, d: 9.5, floors: 2, tint: OCHRE, roof: 'flat', canopy: true, chest: 0.6 }],
  ];
  const roofs: Vec3[] = [];
  for (const [deg, r, o] of [...inner, ...outer]) {
    const a = (deg * Math.PI) / 180, x = cx + Math.sin(a) * r, z = cz + Math.cos(a) * r;
    // Front doors face the tower.
    house(k, x, z, a, o);
    if (o.roof === 'flat') roofs.push({ x, y: k.t.height(x, z) + 0.12 + o.floors * STEP_H + 2.3, z });
  }
  for (const [i, sx, sz] of [[0, 3.8, 3.8], [4, -3.8, -3.8], [10, 3.8, -3.8]] as const) {
    const r = roofs[i]; if (!r) continue;
    k.zip({ x: cx + sx * 0.95, y: topY, z: cz + sz * 0.95 }, r);
    k.at(r.x, r.y - 2.3, r.z); k.cyl(0, 0, 0, 0.12, 2.9, M.STEEL, IRON, { seg: 6, soft: true });
  }
  // Plank bridges between neighbouring roofs of equal height.
  for (const [i, j] of [[2, 3], [5, 6]] as const) {
    const p0 = inner[i]!, p1 = inner[j]!;
    const a0 = (p0[0] * Math.PI) / 180, a1 = (p1[0] * Math.PI) / 180;
    const ax = cx + Math.sin(a0) * p0[1], az = cz + Math.cos(a0) * p0[1], bx = cx + Math.sin(a1) * p1[1], bz = cz + Math.cos(a1) * p1[1];
    const len = Math.hypot(bx - ax, bz - az) - 8;
    k.at((ax + bx) / 2, y + 0.12 + 2 * STEP_H + 0.75, (az + bz) / 2, Math.atan2(bx - ax, bz - az));
    k.box(0, 0.1, 0, 1.5, 0.14, len, M.WOOD, WOODC);
  }
  const rs = k.rng;
  for (let i = 0; i < 9; i++) { const a = (i / 9) * Math.PI * 2 + 0.33, r = 15.5 + (i % 2) * 3.5; stall(k, cx + Math.sin(a) * r, cz + Math.cos(a) * r, a + Math.PI, FABRICS[i % FABRICS.length]!); }
  k.newCluster();
  for (let i = 0; i < 16; i++) {
    const a = rs.range(0, 6.28), r = rs.range(43, 53), x = cx + Math.sin(a) * r, z = cz + Math.cos(a) * r;
    k.at(x, k.t.height(x, z), z, rs.range(0, 3));
    if (i % 3 === 0) k.cyl(0, 0, 0, 0.55, 1.2, M.WOOD, WOODC, { seg: 10 }); else { k.crate(0, 0, 0, 1.25); if (i % 2) k.crate(1.35, 0, 0.2, 0.9, 0.4); }
    if (i % 4 === 0) k.loot(0, 0.05, 1.8, true);
  }
  // Bunting between rooftops.
  for (let i = 0; i + 1 < 7; i += 1) {
    const a = roofs[i]!, b = roofs[i + 1]!; if (!a || !b) continue;
    const n = 7;
    for (let j = 1; j < n; j++) {
      const t = j / n, x = a.x + (b.x - a.x) * t, z = a.z + (b.z - a.z) * t, yy = a.y + (b.y - a.y) * t - Math.sin(t * Math.PI) * 1.6;
      const yaw = Math.atan2(b.x - a.x, b.z - a.z);
      k.at(x, yy, z, yaw);
      k.sheet(k.w(0, 0, -0.5), k.w(0, 0, 0.5), k.w(0.1, -0.7, 0.12), k.w(0.1, -0.7, -0.12), 0, FABRICS[(i + j) % FABRICS.length]!);
    }
  }
}

function kilnworks(k: Kit): void {
  const p = placeById('kiln');
  k.tier = 2; k.place = p.id;
  const y = p.h;
  // Two foundry halls with catwalks.
  for (const [ox, oz, yaw, w, d] of [[-34, 12, 0.35, 20, 34], [36, -6, 0.35, 18, 30]] as const) {
    k.newCluster(); k.at(p.x + ox, y, p.z + oz, yaw);
    hall(k, w, d, 9, M.PLASTER, 0xb5674a, 5);
    const rise = 2.6;
    for (const s of [-1, 1]) k.box((s * w) / 4, 9.12 + rise / 2 - 0.1, 0, d + 1.2, 0.25, w / 2 + 0.6, M.STEEL, SLATE, { yaw: (-s * Math.PI) / 2, slope: rise / (w / 2 + 0.6) });
    const cw = 4.6;
    k.box(w / 2 - 1.6, cw - 0.2, 0, 2.2, 0.2, d - 1, M.STEEL, IRON); k.box(-w / 2 + 1.6, cw - 0.2, 0, 2.2, 0.2, d - 1, M.STEEL, IRON); k.box(0, cw - 0.2, 0, w - 5.4, 0.2, 2.2, M.STEEL, IRON);
    k.box(w / 2 - 2.65, cw, 0, 0.1, 1, d - 1, M.STEEL, OCHRE, { soft: true }); k.box(-w / 2 + 2.65, cw, d / 4 + 0.6, 0.1, 1, d / 2 - 1.2, M.STEEL, OCHRE, { soft: true });
    k.stairs(-w / 2 + 3.6, 0.12, -d / 2 + 5.6, 1.6, 6.4, cw - 0.12, 0, M.STEEL, IRON);
    k.cyl(2, 0.12, -d / 4, 2.4, 4.2, M.COPPER, COPPER, { r1: 1.7, seg: 14 }); k.cyl(2, 4.3, -d / 4, 0.6, 9, M.COPPER, COPPER, { seg: 10 });
    k.box(-2, 0.12, d / 4, 4.2, 1.5, 2, M.STEEL, IRON); k.crate(4, 0.12, d / 4 + 2, 1.4, 0.3); k.crate(5.6, 0.12, d / 4 + 1.6, 1.1);
    k.loot(0, 0.14, d / 4 - 3, true); k.loot(-3, 0.14, -d / 4, true); k.loot(5, 0.14, 0, true); k.loot(w / 2 - 1.6, cw + 0.02, d / 4, false); k.loot(-w / 2 + 1.6, cw + 0.02, -d / 6, false);
    k.chest(w / 2 - 1.6, cw, -d / 2 + 1.8, 0, 0.9); k.chest(-2, 0.12, d / 2 - 1.6, Math.PI, 0.8); k.locker(-w / 2 + 1, 0.12, d / 4 + 4, Math.PI / 2);
    for (const cz of [-d / 3, d / 3]) { k.cyl(w / 2 + 3, 0, cz, 1.7, 21, M.LIMESTONE, 0xb06a4c, { r1: 1.15, seg: 14 }); k.deco(w / 2 + 3, 18, cz, 2.7, 0.5, 2.7, M.COPPER, COPPER); const e = k.w(w / 2 + 3, 21.4, cz); k.out.emitters.push({ ...e, kind: 'smoke' }); }
  }
  // Central vault raised over the heat channels.
  k.newCluster(); k.at(p.x + 1, y, p.z + 4, 0.35);
  k.box(0, -1, 0, 13, 2.4, 13, M.LIMESTONE, SAND);
  k.wall(0, -5, 5, -4.85, 1.4, 4.4, M.STEEL, 0x6d5a52, [DOOR(0)]); k.wall(0, -5, 5, 4.85, 1.4, 4.4, M.STEEL, 0x6d5a52, [DOOR(1.5)]); k.wall(1, -4.7, 4.7, -4.85, 1.4, 4.4, M.STEEL, 0x6d5a52); k.wall(1, -4.7, 4.7, 4.85, 1.4, 4.4, M.STEEL, 0x6d5a52);
  k.box(0, 5.8, 0, 11, 0.4, 11, M.COPPER, COPPER); k.cyl(0, 6.2, 0, 3.4, 2.2, M.COPPER, VERD, { r1: 0.6, seg: 10 });
  for (const s of [-1, 1]) k.stairs(0, 0, s * 8.1, 3, 3.4, 1.4, s > 0 ? Math.PI : 0, M.LIMESTONE, SAND);
  k.chest(-3.2, 1.4, 2.5, Math.PI / 2, 1, true); k.chest(3.2, 1.4, -2.5, -Math.PI / 2, 1, true); k.loot(0, 1.42, 0, true); k.loot(-3, 1.42, -3, true);
  k.deco(0, 4.9, 0, 0.6, 0.6, 0.6, M.GLOW, 0xffb469);
  // Heat channels: visible hazards beside the vault.
  for (const [lx, lz, w, d] of [[-10, 0, 4, 34], [10.5, 0, 4, 34]] as const) {
    const c = k.w(lx, 0, lz);
    k.out.hazards.push({ x: c.x, z: c.z, hx: w / 2, hz: d / 2, yaw: k.oyaw, y: y + 0.7, dps: 12 });
    k.deco(lx, 0.02, lz, w, 0.1, d, M.HEAT, 0xff7a2a);
    for (const s of [-1, 1]) for (const [zz, dd] of [[-10.5, 13], [10.5, 13]] as const) k.box(lx + s * (w / 2 + 0.25), -0.5, lz + zz, 0.5, 1.05, dd, M.PAVING, 0x9c8d7a);
    for (const zz of [0, -17.9, 17.9]) k.box(lx, -0.5, lz + zz, w + 1.6, 0.85, zz === 0 ? 5 : 1.4, M.PAVING, 0xa89a88);
    k.out.emitters.push({ ...k.w(lx, 0.4, lz + 8), kind: 'embers' }, { ...k.w(lx, 0.4, lz - 8), kind: 'embers' });
  }
  // Yard.
  const rs = k.rng;
  k.newCluster();
  for (const [ox, oz, yaw, tint, open] of [[-6, -44, 1.2, 0xc4622d, true], [14, -42, 0.2, 0x3f7f86, false], [22, 38, 1.7, 0xb98a3a, true], [-12, 48, 0.5, 0x8c4a3a, false], [52, 32, 0.9, 0x3f7f86, false], [-58, -26, 0.35, 0xb98a3a, false]] as const) {
    container(k, p.x + ox, y, p.z + oz, yaw, tint, open);
    if (open) { k.loot(0, 0.15, 1, true); k.chest(0, 0.1, -2.4, 0, 0.7); }
  }
  for (let i = 0; i < 12; i++) { const a = rs.range(0, 6.28), r = rs.range(46, 66), x = p.x + Math.sin(a) * r, z = p.z + Math.cos(a) * r; k.at(x, k.t.height(x, z), z, a); if (i % 2) k.cyl(0, 0, 0, 0.6, 1.25, M.COPPER, RUST, { seg: 10 }); else k.crate(0, 0, 0, 1.3); if (i % 3 === 0) k.loot(1.6, 0.05, 0, true); }
  house(k, p.x + 4, p.z - 62, 0.1, { w: 10, d: 9, floors: 2, tint: 0xc98a63, roof: 'flat', chest: 0.7 });
  k.zip({ x: p.x + 4, y: y + 0.12 + 2 * STEP_H + 2.3, z: p.z - 62 }, { x: p.x + 6, y: y + 8.4, z: p.z - 1 });
}

function sunkenArray(k: Kit): void {
  const p = placeById('array');
  k.tier = 1; k.place = p.id;
  const deck = 2.6;
  const dish = (ox: number, oz: number, yaw: number, r: number): void => {
    const x = p.x + ox, z = p.z + oz;
    k.newCluster(); k.at(x, 0, z, yaw);
    k.box(0, -4, 0, 9, 4 + deck, 9, M.PAVING, 0xcfc6ae); k.deco(0, deck - 0.35, 0, 9.5, 0.3, 9.5, M.COPPER, VERD);
    k.cyl(0, deck, 0, 1.5, 5, M.LIMESTONE, WHITE, { r1: 1, seg: 12 });
    k.out.spinners.push({ ...k.w(0, deck + 6.4, 0), yaw: yaw + 0.8, r, blades: 0, speed: 0, kind: 'dish' });
    k.stairs(0, -0.6, -6.4, 2.4, 4.6, deck + 0.6, 0, M.LIMESTONE, SAND);
    k.crate(3.2, deck, 3.2, 1.1, 0.2); k.loot(-3, deck + 0.02, 2.6, false); k.loot(3, deck + 0.02, -2, false); k.chest(-3.2, deck, -2, Math.PI / 2, 0.7);
  };
  dish(-34, 26, 0.4, 9); dish(30, 34, 2.2, 8); dish(36, -30, 3.6, 10); dish(-32, -34, 5.2, 8.5);
  // Control hub with raised causeways.
  house(k, p.x, p.z, 0.25, { w: 13, d: 11, floors: 2, tint: WHITE, roof: 'flat', trim: 0x9ed0c8, chest: 1 });
  const hubY = k.oy;
  k.at(p.x, 0, p.z, 0);
  for (const [ox, oz] of [[-34, 26], [30, 34], [36, -30], [-32, -34]] as const) {
    const l = Math.hypot(ox, oz), yaw = Math.atan2(ox, oz), len = l - 15;
    const mid = 9.5 + len / 2;
    k.at(p.x + Math.sin(yaw) * mid, 0, p.z + Math.cos(yaw) * mid, yaw);
    k.box(0, deck - 0.3, 1.2, 2.4, 0.3, len - 2.2, M.WOOD, WOODC);
    for (let i = 0; i < 3; i++) for (const s of [-1, 1]) k.box(s * 1.05, -4, -len / 2 + 3.5 + i * (len / 3), 0.25, deck + 4 - 0.3, 0.25, M.WOOD, DARKW);
    k.box(-1.15, deck, 1.2, 0.08, 0.9, len - 2.4, M.COPPER, COPPER, { soft: true });
    const g = Math.max(hubY - 0.2, -0.6);
    k.stairs(0, g, -len / 2 - 0.9, 2.2, 3.4, deck - g, 0, M.WOOD, WOODC);
  }
  // Service tunnels: roofed half-flooded cover.
  for (const [ox, oz, yaw] of [[0, 46, 1.57], [50, 4, 0], [-52, -4, 0.1]] as const) {
    k.newCluster(); k.at(p.x + ox, 0, p.z + oz, yaw);
    for (const s of [-1, 1]) k.wall(1, -9, 9, s * 2.2, -3, 5.7, M.LIMESTONE, 0xc5c2ab, [{ c: s * 3, w: 2.2, y0: 0, y1: 5 }], 0.5);
    k.box(0, 2.7, 0, 5, 0.4, 18.4, M.PAVING, 0xb7b29b); k.loot(0, Math.max(k.t.height(k.ox, k.oz), -0.9) + 0.05, 2, true);
    k.deco(0, 2.4, 4, 0.8, 0.2, 0.3, M.GLOW, 0x9ff0e0); k.deco(0, 2.4, -4, 0.8, 0.2, 0.3, M.GLOW, 0x9ff0e0);
    k.loot(0, 3.12, -5, false);
  }
  house(k, p.x - 74, p.z + 12, 1.57, { w: 9, d: 9, floors: 1, tint: TEAL, roof: 'flat', chest: 0.6 });
  house(k, p.x + 76, p.z - 10, -1.57, { w: 9, d: 9, floors: 2, tint: CREAM, roof: 'flat', canopy: true, chest: 0.6 });
}

function orchard(k: Kit): void {
  const p = placeById('orchard');
  k.tier = 0; k.place = p.id;
  const d45 = Math.PI / 4;
  const at = (a: number, b: number): [number, number] => [p.x + (a + b) * 0.7071, p.z + (a - b) * 0.7071];
  // Terrace stone walls with gaps; "a" runs uphill.
  for (let i = 0; i < 6; i++) {
    const a = -84 + 24 * (i + 1) - 3.6;
    for (const [b0, b1] of [[-66, -30], [-20, 14], [24, 64]] as const) { const [x, z] = at(a, (b0 + b1) / 2); lowWall(k, x, z, d45, b1 - b0, 1.05); }
  }
  for (let i = 0; i < 7; i++) for (let j = -6; j <= 6; j++) {
    const a = -76 + 24 * i, b = j * 10 + (i % 2) * 5;
    const [x, z] = at(a, b);
    if (Math.hypot(x - at(-4, 8)[0], z - at(-4, 8)[1]) < 15 || Math.hypot(x - at(44, -30)[0], z - at(44, -30)[1]) < 13 || Math.hypot(x - at(-52, -40)[0], z - at(-52, -40)[1]) < 12 || (j % 5 === 0 && i % 2)) continue;
    addTree(k, x, z, 0.72 + k.rng.next() * 0.18, 2);
  }
  const h = (a: number, b: number, o: HouseOpts, yaw = d45): void => { const [x, z] = at(a, b); house(k, x, z, yaw, o); };
  h(-4, 8, { w: 12, d: 10, floors: 2, tint: WHITE, roof: 'gable', chest: 0.9 });
  h(44, -30, { w: 10, d: 9, floors: 1, tint: OCHRE, roof: 'gable', chest: 0.7 });
  h(-52, -40, { w: 9, d: 9, floors: 2, tint: PEACH, roof: 'flat', chest: 0.7 }, d45 + Math.PI);
  h(46, 40, { w: 9, d: 9, floors: 1, tint: CREAM, roof: 'flat', canopy: true, chest: 0.6 });
  k.newCluster();
  for (const [a, b] of [[-28, 30], [20, -8], [20, 52], [-52, 12], [68, 6]] as const) { const [x, z] = at(a, b); k.at(x, k.t.height(x, z), z, k.rng.range(0, 3)); k.box(0, 0, 0, 2.2, 1.1, 1.3, M.CRATE, 0xb98a4f); k.deco(0, 1.1, 0, 1.8, 0.25, 1, M.LEAF, 0xd8552e); k.loot(2, 0.05, 0, true); }
  const [wx, wz] = at(66, -8);
  turbine(k, wx, wz, 15, 0.8);
}

function turbine(k: Kit, x: number, z: number, h: number, yaw: number): void {
  const y = k.t.height(x, z);
  k.at(x, y, z, yaw);
  k.cyl(0, -1.5, 0, 2.3, h * 0.3 + 1.5, M.LIMESTONE, CREAM, { r1: 1.7, seg: 12 }); k.cyl(0, h * 0.3, 0, 1.3, h * 0.7, M.COPPER, COPPER, { r1: 0.7, seg: 12 });
  k.box(0, h - 0.4, 0, 1.6, 1.6, 3.4, M.COPPER, VERD, { soft: true });
  k.out.spinners.push({ ...k.w(0, h + 0.4, -2.1), yaw, r: h * 0.55, blades: 3, speed: 0.9, kind: 'turbine' });
}

function abbey(k: Kit): void {
  const p = placeById('abbey');
  k.tier = 1; k.place = p.id;
  const y = p.h;
  k.newCluster(); k.at(p.x, y, p.z, 0.3);
  k.box(0, -2, 0, 20, 2.3, 40, M.PAVING, SAND);
  // Nave: two walls with tall windows, one collapsed.
  const tall = (c: number): Opening => ({ c, w: 1.8, y0: 1.3, y1: 5.2, frame: false });
  k.wall(1, -19, 19, -8.5, 0.3, 8, M.LIMESTONE, CREAM, [tall(-15), tall(-9.5), { c: -3, w: 2.4, y0: 0, y1: 3.4 }, tall(3.5), tall(9), tall(14.5)], 1);
  k.wall(1, -19, 2, 8.5, 0.3, 6.4, M.LIMESTONE, CREAM, [tall(-15), tall(-9.5), { c: -3, w: 2.4, y0: 0, y1: 3.4 }], 1);
  k.box(8.5, 0.3, 6, 1, 3, 8, M.LIMESTONE, CREAM); k.box(8.5, 0.3, 13, 1, 1.4, 5, M.LIMESTONE, CREAM); k.box(6, 0.3, 11, 2.6, 1.1, 1.4, M.LIMESTONE, SAND, { yaw: 0.6 });
  k.wall(0, -8, 8, 18.6, 0.3, 9, M.LIMESTONE, CREAM, [{ c: 0, w: 3.2, y0: 0, y1: 5 }], 1); k.wall(0, -8, 8, -18.6, 0.3, 9.6, M.LIMESTONE, CREAM, [{ c: 0, w: 3.6, y0: 0, y1: 5.4 }], 1);
  k.deco(0, 7.2, -19.2, 3, 3, 0.3, M.GLOW, 0x8fe4d8, 0);
  for (const s of [-1, 1]) for (let i = 0; i < 4; i++) { const zz = -13 + i * 8; const broke = s > 0 && i > 1; k.cyl(s * 4.6, 0.3, zz, 0.6, broke ? 2.2 : 7.4, M.LIMESTONE, WHITE, { r1: 0.5, seg: 10 }); if (!broke) k.deco(s * 4.6, 7.6, zz, 1.6, 0.5, 1.6, M.LIMESTONE, SAND); }
  for (let i = 0; i < 2; i++) k.box(0, 8.1, -13 + i * 8, 17, 0.7, 0.9, M.LIMESTONE, CREAM);
  k.box(-6.6, 4.9, -10, 3, 0.25, 15, M.WOOD, WOODC); k.stairs(-6.8, 0.3, 1.6, 1.8, 7.4, 4.85, Math.PI, M.LIMESTONE, SAND);
  k.loot(0, 0.32, 10, true); k.loot(2, 0.32, -8, true); k.loot(-2, 0.32, -14, true); k.loot(-6.6, 5.17, -12, false); k.loot(6, 0.32, -4, true);
  k.chest(0, 0.3, 15.5, Math.PI, 1); k.chest(-6.6, 5.15, -15.6, 0, 0.9);
  // Bell tower with ascender.
  k.newCluster(); k.at(p.x + 26, y, p.z + 14, 0.3);
  k.box(0, -2, 0, 9, 2.2, 9, M.LIMESTONE, SAND);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) k.box(sx * 3.2, 0.2, sz * 3.2, 1.6, 15, 1.6, M.LIMESTONE, CREAM);
  k.box(0, 15.2, 0, 8.6, 0.4, 8.6, M.PAVING, SAND); for (const s of [-1, 1]) { k.box(s * 4.1, 15.6, 0, 0.4, 0.95, 8.6, M.LIMESTONE, CREAM); k.box(0, 15.6, s * 4.1, 7.8, 0.95, 0.4, M.LIMESTONE, CREAM); }
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) k.box(sx * 3.4, 15.6, sz * 3.4, 0.7, 4, 0.7, M.LIMESTONE, CREAM, { soft: true });
  k.cyl(0, 19.6, 0, 6, 4.6, M.TILE, 0x3f8fa0, { r1: 0.2, seg: 8, colr: 4 }); k.cyl(0, 17.4, 0, 0.9, 1.3, M.COPPER, COPPER, { r1: 0.5, seg: 12, solid: false });
  const as = k.w(0, 0, -5), ex = k.w(0, 0, -2.4);
  k.out.ascenders.push({ id: k.out.ascenders.length, x: as.x, z: as.z, y0: y + 0.2, y1: y + 16.65, exitX: ex.x, exitZ: ex.z });
  k.chest(0, 15.6, 2.6, Math.PI, 1); k.loot(2, 15.62, 0, false); k.loot(0, 0.22, 0, true);
  const zipTop = k.w(3.2, 17.9, 0);
  // Air vents: launch and redeploy.
  for (const [ox, oz] of [[-26, -18], [18, -30], [-20, 28]] as const) vent(k, p.x + ox, p.z + oz, 27);
  house(k, p.x - 32, p.z + 4, 1.9, { w: 9, d: 9, floors: 1, mat: M.LIMESTONE, tint: CREAM, roof: 'gable', chest: 0.7 });
  house(k, p.x + 8, p.z - 36, 0.1 + Math.PI, { w: 9, d: 9, floors: 1, mat: M.LIMESTONE, tint: SAND, roof: 'flat', chest: 0.6 });
  const land = { x: -118, z: 118 };
  const ly = k.t.height(land.x, land.z);
  k.zip(zipTop, { x: land.x, y: ly + 3.4, z: land.z });
  k.at(land.x, ly, land.z); k.cyl(0, -0.5, 0, 0.14, 4.4, M.STEEL, IRON, { seg: 6, soft: true });
  for (let i = 0; i < 7; i++) { const a = i * 0.9 + 0.4, r = 38 + (i % 3) * 7; ruin(k, p.x + Math.sin(a) * r, p.z + Math.cos(a) * r, a * 2.1); }
}

function vent(k: Kit, x: number, z: number, power: number, yy?: number): void {
  const y = yy ?? k.t.height(x, z);
  k.at(x, y, z);
  k.cyl(0, -1, 0, 2.3, 1.18, M.LIMESTONE, SAND, { seg: 16 }); k.cyl(0, 0.18, 0, 1.7, 0.06, M.COPPER, COPPER, { seg: 16, solid: false }); k.cyl(0, 0.2, 0, 1.25, 0.08, M.GLOW, 0x8ff5e6, { seg: 16, solid: false });
  k.out.vents.push({ id: k.out.vents.length, x, y: y + 0.18, z, r: 1.8, power });
}

function docks(k: Kit): void {
  const p = placeById('docks');
  k.tier = 1; k.place = p.id;
  const y = p.h;
  for (const [ox, oz, yaw, tint] of [[-38, 22, 0.05, 0x8fb3b8], [8, 30, 0.05, 0xc7a06a], [50, 18, -0.15, 0xb5674a]] as const) {
    k.newCluster(); k.at(p.x + ox, y, p.z + oz, yaw);
    hall(k, 17, 24, 6.6, M.CONTAINER, tint, 5);
    const rise = 2;
    for (const s of [-1, 1]) k.box(s * 4.4, 6.72 + rise / 2 - 0.1, 0, 25, 0.22, 9, M.TILE, 0x5b6f78, { yaw: (-s * Math.PI) / 2, slope: rise / 9 });
    for (const [lx, lz, n] of [[-5, -5, 2], [4, 5, 3], [5, -6, 1], [-4.6, 6.5, 2]] as const) for (let i = 0; i < n; i++) k.crate(lx + (i === 1 ? 1.7 : 0), i === 2 ? 1.62 : 0.12, lz + (i === 2 ? 0.1 : i * 0.3), 1.5, i * 0.2);
    k.box(6.6, 3.3, 0, 3, 0.2, 14, M.WOOD, WOODC); k.stairs(6.8, 0.12, -9.2, 1.8, 4.6, 3.38, 0, M.WOOD, WOODC);
    k.loot(0, 0.14, 0, true); k.loot(-6, 0.14, 2, true); k.loot(2, 0.14, -9, true); k.loot(6.6, 3.52, 3, false); k.chest(6.8, 3.5, 6, Math.PI, 0.8); k.chest(-6.8, 0.12, 9.6, Math.PI, 0.6); k.locker(7.7, 0.12, 9.5, -Math.PI / 2);
  }
  // Container yard.
  const tints = [0xc4622d, 0x3f7f86, 0xb98a3a, 0x8c4a3a, 0x5b8f5a, 0x4a6fa0];
  k.newCluster();
  const yard: [number, number, number, number, boolean][] = [[-50, -8, 0, 1, false], [-46.8, -8, 0, 2, false], [-38, -14, 1.57, 1, true], [-24, -6, 0.1, 2, false], [-14, -16, 1.5, 1, false], [2, -4, 0, 1, true], [5.4, -4, 0, 2, false], [18, -14, 1.4, 1, false], [32, -8, 0.2, 2, false], [46, -14, 0, 1, true], [64, -4, 1.5, 1, false]];
  yard.forEach(([ox, oz, yaw, n, open], i) => { for (let j = 0; j < n; j++) container(k, p.x + ox, y + j * 2.7, p.z + oz, yaw + j * 0.08, tints[(i + j * 2) % 6]!, open && j === 0); if (open) { k.loot(0, 0.12, 1.5, true); k.chest(0, 0.1, -2.6, 0, 0.6); } });
  crane(k, p.x - 6, p.z - 34, Math.PI); crane(k, p.x + 44, p.z - 36, Math.PI + 0.2);
  // Piers over open water.
  for (const ox of [-34, 22]) {
    const x = p.x + ox; k.newCluster(); k.at(x, 0, p.z - 62, 0);
    k.box(0, 1.6, 0, 7, 0.4, 50, M.WOOD, WOODC);
    for (let i = 0; i < 6; i++) for (const s of [-1, 1]) k.cyl(s * 3, -13, -22 + i * 9, 0.3, 15.6, M.WOOD, DARKW, { seg: 7 });
    k.crate(-2, 2, -14, 1.4, 0.2); k.crate(2.2, 2, 2, 1.2, 0.5); k.crate(1.9, 2, -20, 1.5); k.loot(0, 2.02, -20, false); k.loot(1.4, 2.02, -4, false); k.chest(-1.8, 2, -23, 0, 0.5);
    k.stairs(0, 1.4, 26, 5, 5, 0.6, Math.PI, M.WOOD, WOODC);
  }
  const c1 = k.out.ascenders[k.out.ascenders.length - 2]!;
  k.zip({ x: c1.x, y: c1.y1 + 2.4, z: c1.z + 2 }, { x: p.x + 8, y: y + 11.2, z: p.z + 30 });
}

function landmarks(k: Kit): void {
  k.tier = 0;
  const flat = (id: string): { x: number; z: number; y: number } => { const p = placeById(id); k.place = id; return { x: p.x, z: p.z, y: k.t.height(p.x, p.z) }; };
  { // Watch huts on stilts with vent.
    const p = flat('huts');
    for (const [ox, oz, yaw] of [[-9, -6, 0.3], [10, 8, 2.2]] as const) {
      k.newCluster(); const x = p.x + ox, z = p.z + oz; k.at(x, k.t.height(x, z), z, yaw);
      for (const sx of [-2.5, 2.5]) for (const sz of [-2.5, 2.5]) k.box(sx, -1, sz, 0.35, 5, 0.35, M.WOOD, DARKW);
      k.box(0, 4, 0, 7, 0.25, 7, M.WOOD, WOODC); for (const s of [-1, 1]) k.wall(1, -3, 3, s * 3, 4.25, 2.6, M.WOOD, 0xb58a5c, [{ c: 0, w: 2.6, y0: 1, y1: 2 }], 0.2);
      k.wall(0, -3, 3, 3, 4.25, 2.6, M.WOOD, 0xb58a5c, [{ c: 0, w: 2, y0: 1, y1: 2 }], 0.2); k.wall(0, -3, 3, -3, 4.25, 2.6, M.WOOD, 0xb58a5c, [{ c: 1, w: 2, y0: 0, y1: 2.3 }], 0.2);
      k.cyl(0, 6.85, 0, 5.4, 2.6, M.TILE, RUST, { r1: 0.2, seg: 4, colr: 3.4 }); k.stairs(1, -0.1, -6.2, 1.8, 5.6, 4.35, 0, M.WOOD, WOODC);
      k.loot(-1.4, 4.27, 1, false); k.chest(1.6, 4.25, 2.1, Math.PI, 0.9); k.loot(0, 0.05, 0, true);
    }
    vent(k, p.x + 2, p.z - 16, 25);
  }
  { // Bridge over the gully.
    const p = placeById('bridge'); k.place = 'bridge'; k.newCluster();
    const yaw = Math.atan2(235 - 110, 185 - 85);
    const ends = [-31, 31].map((s) => k.t.height(p.x + Math.sin(yaw) * s, p.z + Math.cos(yaw) * s));
    const y0 = ends[0]!, y1 = ends[1]!, len = 64;
    k.at(p.x, (y0 + y1) / 2, p.z, yaw);
    k.box(0, -0.45, 0, 6.4, 0.5, len, M.WOOD, WOODC, { slope: (y1 - y0) / len });
    for (const s of [-1, 1]) { k.box(s * 3.1, 0.05, 0, 0.3, 1, len, M.LIMESTONE, CREAM, { slope: (y1 - y0) / len }); for (const zz of [-20, -7, 7, 20]) k.box(s * 2.6, -22, zz, 1.2, 21.6 + (zz * (y1 - y0)) / len, 1.6, M.LIMESTONE, SAND); }
    k.loot(0, 0.1, 0, false);
    k.box(-1.6, 0.05, 6, 1.4, 1.2, 1.4, M.CRATE, WOODC); k.box(1.6, -0.1, -8, 1.6, 1.3, 1, M.CRATE, WOODC);
    const hx = p.x + Math.sin(yaw) * 44 + Math.cos(yaw) * 11, hz = p.z + Math.cos(yaw) * 44 - Math.sin(yaw) * 11;
    house(k, hx, hz, yaw + Math.PI, { w: 9, d: 9, floors: 2, tint: ROSE, roof: 'flat', chest: 0.8 });
  }
  { // Quarry: cut blocks.
    const p = flat('quarry'); k.newCluster();
    for (const [ox, oz, w, h, d, yaw] of [[-10, 6, 6, 3, 4, 0.2], [-10, 6, 4, 4.6, 3, 0.2], [8, 12, 5, 2.4, 5, 0.6], [2, -12, 7, 3.4, 3, 1.1], [16, -8, 3, 1.4, 3, 0.1], [-18, -10, 4, 2.2, 6, 0.4], [0, 2, 2.4, 1.3, 2.4, 0.9]] as const) { k.at(p.x + ox, p.y, p.z + oz, yaw); k.box(0, -1, 0, w, h + 1, d, M.LIMESTONE, WHITE); }
    k.at(p.x, p.y, p.z, 0); k.loot(4, 0.05, 4, true); k.loot(-14, 0.05, 0, true); k.loot(10, 0.05, -14, true); k.chest(-4, 0.02, 15, Math.PI, 0.9); k.locker(12, 0.02, 3, -1.57); crane(k, p.x + 20, p.z + 16, 2.4);
  }
  { // Salvage camp tents.
    const p = flat('camp'); k.newCluster();
    for (let i = 0; i < 4; i++) {
      const a = i * 1.5 + 0.5, x = p.x + Math.sin(a) * 12, z = p.z + Math.cos(a) * 12, tint = FABRICS[i]!;
      k.at(x, k.t.height(x, z), z, a + Math.PI);
      for (const s of [-1, 1]) k.box(s * 1.25, 1.15 - 0.1, 0, 5, 0.14, 2.6, M.FABRIC, tint, { yaw: (-s * Math.PI) / 2, slope: 0.92, soft: true });
      k.wall(0, -2.3, 2.3, 2.3, 0, 1.2, M.FABRIC, tint, [], 0.1); k.loot(0, 0.05, 0.8, true);
    }
    k.at(p.x, p.y, p.z); k.cyl(0, 0, 0, 0.9, 0.3, M.ROCK, SLATE, { seg: 9 }); k.deco(0, 0.25, 0, 0.7, 0.3, 0.7, M.HEAT, 0xff8a3a, 0.5); k.out.emitters.push({ x: p.x, y: p.y + 0.5, z: p.z, kind: 'embers' });
    k.chest(5, 0, 3, -2, 1); k.locker(-5, 0, -2, 1.2); k.crate(4, 0, -4, 1.3, 0.4); k.crate(-3.4, 0, 5, 1.1);
  }
  { // Lone turbine.
    const p = flat('turbine'); k.newCluster(); turbine(k, p.x, p.z, 30, 0.4);
    k.at(p.x, p.y, p.z, 0.4); k.loot(4, 0.05, 2, true); k.loot(-4, 0.05, -3, true); k.chest(0, 0, 4.4, 0, 0.9);
    house(k, p.x + 15, p.z - 8, 0.9, { w: 9, d: 9, floors: 1, tint: CREAM, roof: 'gable', chest: 0.6 }); vent(k, p.x - 14, p.z - 6, 26);
  }
  { // Hollow cave: a rock-roofed chamber.
    const p = flat('cave'); k.newCluster(); k.at(p.x, p.y, p.z, 0.8);
    for (const [lx, lz, w, d, h] of [[-7, 0, 3, 16, 6], [7, 0, 3, 16, 6.4], [-4.5, 8, 5, 3, 6], [4.8, 8, 4.4, 3, 6], [-4.6, -8, 5.4, 3, 5.6], [4.8, -8, 4, 3, 6]] as const) k.box(lx, -2, lz, w, h + 2, d, M.ROCK, 0xc9b895, { yaw: lx * 0.01 });
    k.box(0, 4.6, 0, 16.5, 2.2, 19, M.ROCK, 0xbfae8a, { yaw: 0.05 }); k.box(1, 6.6, -1, 11, 1.4, 12, M.ROCK, 0x8fa060, { yaw: 0.3 });
    k.deco(-4.9, 0, 3, 0.7, 2.2, 0.7, M.CRYSTAL, 0x9f7bff, 0.4); k.deco(4.6, 0, -4, 0.6, 1.7, 0.6, M.CRYSTAL, 0x7fe8dc, 0.7); k.deco(-4.4, 0, 1.8, 0.4, 1.3, 0.4, M.CRYSTAL, 0x9f7bff, 0.9);
    k.chest(3.6, 0, 4, -2.2, 1); k.chest(-3.6, 0, -4, 1.2, 0.7); k.loot(0, 0.05, 0, true); k.loot(0, 0.05, 4.5, true); k.stairs(10.6, -0.4, 0, 2.6, 9, 7.3, 0, M.ROCK, 0xc9b895);
  }
  { // Relay shack.
    const p = flat('relay'); house(k, p.x, p.z, 0.8, { w: 9, d: 9, floors: 1, tint: 0x9ed0c8, roof: 'flat', chest: 0.9 });
    k.at(p.x + 10, k.t.height(p.x + 10, p.z - 4), p.z - 4); for (const s of [-1, 1]) for (const t of [-1, 1]) k.box(s * 0.9, 0, t * 0.9, 0.2, 20, 0.2, M.STEEL, RUST, { soft: true });
    for (let i = 1; i < 7; i++) k.deco(0, i * 3, 0, 2, 0.15, 2, M.STEEL, RUST); k.deco(0, 20, 0, 0.3, 3, 0.3, M.GLOW, 0xff6a5a); k.locker(3, 0, 2, 0.4); k.loot(-2.4, 0.05, 0, true); vent(k, p.x - 14, p.z + 6, 25);
  }
  { // Skiff wreck.
    const p = flat('wreck'); k.newCluster(); k.at(p.x, p.y, p.z, 0.7);
    k.box(0, -0.8, 0, 6, 2, 17, M.WOOD, 0x9a6b45, { slope: 0.09 }); k.box(-2.9, 0.8, -1, 0.3, 1.5, 14, M.WOOD, DARKW, { slope: 0.09 }); k.box(2.9, 0.8, 2, 0.3, 1.2, 9, M.WOOD, DARKW, { slope: 0.09 }); k.cyl(0, 1, 2, 0.24, 8, M.WOOD, DARKW, { seg: 7, soft: true });
    k.sheet(k.w(0, 8.6, 2), k.w(5, 5, 3), k.w(4.4, 2, -1), k.w(0, 3.2, 1), 0.6, 0xe4573d); k.chest(0, 1.75, 6, Math.PI, 1); k.loot(0, 0.9, -5, false); k.loot(6, 0.05, 0, true); k.loot(-6, 0.05, 4, true); k.crate(6, 0, -5, 1.3, 0.4);
  }
}

/** Floating staging pier; doubles as the Practice Range. */
function pier(k: Kit): void {
  const x = -462, z = -448, y = 46, yaw = Math.PI / 4;
  const W = 46, D = 104;
  k.place = 'pier'; k.tier = 0;
  k.at(x, y, z, yaw);
  k.box(0, -1.2, 0, W, 1.2, D, M.WOOD, WOODC); k.deco(0, -1.7, 0, W + 1, 0.6, D + 1, M.COPPER, COPPER); k.box(0, -0.05, 0, 9, 0.09, D - 2, M.PAVING, CREAM);
  for (let i = 0; i < 5; i++) { k.cyl(0, -16 - i * 0.5, -40 + i * 20, 1.2, 15, M.ROCK, 0xb9a57f, { r1: 13 - Math.abs(i - 2) * 1.6, seg: 9, solid: false }); }
  for (const s of [-1, 1]) { k.box(s * (W / 2 - 0.2), 0, 0, 0.3, 1.1, D, M.WOOD, DARKW, { soft: true }); k.box(0, 0, s * (D / 2 - 0.2), W, 1.1, 0.3, M.WOOD, DARKW, { soft: true }); }
  const pr = k.out.pier; Object.assign(pr, { x, y, z, w: W, d: D, yaw });
  for (let i = 0; i < 24; i++) pr.spawns.push(k.w(-7 + (i % 6) * 2.8, 0.05, -45 + Math.floor(i / 6) * 3));
  // Racks: nine weapons then eight items.
  for (let i = 0; i < 9; i++) { k.box(-17 + (i % 5) * 0 , 0, -44 + i * 3.4, 1.4, 0.7, 1.7, M.WOOD, DARKW); pr.racks.push(k.w(-17, 0.72, -44 + i * 3.4)); }
  for (let i = 0; i < 8; i++) { k.box(17, 0, -44 + i * 3.4, 1.2, 0.7, 1.4, M.WOOD, DARKW); pr.items.push(k.w(17, 0.72, -44 + i * 3.4)); }
  for (const s of [-1, 1]) k.sheet(k.w(s * 20.5, 4.2, -47), k.w(s * 14, 3.5, -47), k.w(s * 14, 3.5, -13), k.w(s * 20.5, 4.2, -13), 0.4, s > 0 ? 0x2fa39a : 0xe4573d);
  for (const s of [-1, 1]) for (const zz of [-47, -30, -13]) for (const xx of [14, 20.5]) k.cyl(s * xx, 0, zz, 0.09, xx > 15 ? 4.2 : 3.5, M.WOOD, DARKW, { soft: true, seg: 6 });
  // Firing lane targets, 15 to 60 m from the line.
  for (const [lx, lz, mv] of [[-3, 0, 0], [3, 8, 0], [-6, 18, 0], [0, 28, 4], [6, 38, 0], [-4, 47, 5]] as const) pr.targets.push({ ...k.w(lx, 0, lz), yaw: yaw + Math.PI, move: mv });
  // Movement course on the east side.
  k.box(17, 0, -10, 5, 0.65, 2, M.CRATE, WOODC); k.box(17, 0, -4, 5, 1.05, 2, M.CRATE, WOODC); k.box(17, 0, 3, 6, 1.45, 5, M.CRATE, WOODC); k.stairs(17, 0, 12, 3, 5, 3.4, 0, M.WOOD, WOODC); k.box(17, 3.15, 19, 5, 0.25, 9, M.WOOD, WOODC);
  for (const s of [-1, 1]) for (const zz of [15.5, 22.5]) k.box(17 + s * 2, 0, zz, 0.3, 3.2, 0.3, M.WOOD, DARKW);
  k.box(17, 0, 42, 7, 10, 7, M.LIMESTONE, CREAM); k.deco(17, 10, 42, 7.6, 0.3, 7.6, M.COPPER, COPPER);
  const as = k.w(12.6, 0, 42), ex = k.w(15.4, 0, 42);
  k.out.ascenders.push({ id: k.out.ascenders.length, x: as.x, z: as.z, y0: y + 0.05, y1: y + 10.2, exitX: ex.x, exitZ: ex.z });
  k.cyl(17, 10, 40, 0.14, 3.2, M.STEEL, IRON, { seg: 6, soft: true }); k.zip(k.w(17, 12.8, 40), k.w(-16, 2.9, 22)); k.cyl(-16, 0, 22, 0.14, 3.2, M.STEEL, IRON, { seg: 6, soft: true });
  const v = k.w(-16, 0, 34); vent(k, v.x, v.z, 20, y);
  k.at(x, y, z, yaw);
  k.box(-16, 0, 8, 4, 1.2, 0.8, M.LIMESTONE, CREAM); k.box(-12, 0, 13, 0.8, 1.9, 4, M.LIMESTONE, CREAM);
  for (const s of [-1, 1]) for (const zz of [-50, 50]) { k.cyl(s * 21, 0, zz, 0.5, 9, M.COPPER, COPPER, { r1: 0.3, seg: 10 }); k.out.spinners.push({ ...k.w(s * 21, 9.4, zz), yaw: yaw + Math.PI, r: 4.4, blades: 5, speed: 1.2, kind: 'fan' }); }
}

function addTree(k: Kit, x: number, z: number, s: number, kind: 0 | 1 | 2): void {
  const y = k.t.height(x, z);
  k.out.trees.push({ x, y, z, s, yaw: k.rng.range(0, 6.28), kind, tint: k.rng.next() });
  const r = (kind === 1 ? 0.26 : 0.34) * s;
  k.col.push({ id: 0, cyl: true, x, z, y0: y - 0.5, y1: y + (kind === 2 ? 2 : 3.6) * s, hx: r, hz: 0, yaw: 0, cos: 1, sin: 0, slope: 0, mat: M.WOOD, soft: true, noclip: false });
}

function scatter(k: Kit): void {
  const { t, rng } = k;
  const blocked = (x: number, z: number, m: number): boolean => PLACES.some((p) => Math.hypot(x - p.x, z - p.z) < (p.id === 'orchard' ? 112 : p.r + m));
  const vis = k.out;
  k.tier = 0; k.place = 'wild';
  // Forests from low-frequency density noise.
  for (let gx = -540; gx <= 540; gx += 11) for (let gz = -540; gz <= 540; gz += 11) {
    const x = gx + rng.range(-5, 5), z = gz + rng.range(-5, 5);
    const h = t.height(x, z);
    if (h < 2 || coastDist(x, z) < 26 || blocked(x, z, 8) || roadDist(x, z) < 6.5 || riverDist(x, z) < 26 || t.slope(x, z) > 0.62) continue;
    const den = smoothstep(-0.12, 0.42, noise2(x * 0.0125 + 9, z * 0.0125, 61) + noise2(x * 0.05, z * 0.05, 62) * 0.3);
    if (rng.next() > den * 0.6) continue;
    addTree(k, x, z, 0.85 + rng.next() * 0.65, noise2(x * 0.008, z * 0.008, 90) > 0.05 || h > 34 ? 1 : 0);
  }
  // Boulders keep every plausible final circle supplied with cover.
  for (let gx = -540; gx <= 540; gx += 23) for (let gz = -540; gz <= 540; gz += 23) {
    const x = gx + rng.range(-10, 10), z = gz + rng.range(-10, 10);
    const h = t.height(x, z);
    if (h < 0.6 || coastDist(x, z) < 6 || blocked(x, z, -2) || roadDist(x, z) < 4.5 || riverDist(x, z) < 9) continue;
    if (rng.next() > 0.62) continue;
    const n = rng.chance(0.3) ? 2 : 1;
    for (let i = 0; i < n; i++) {
      const r = rng.range(0.95, 2.5) * (i ? 0.6 : 1), rx = x + i * r * 2.6, rz = z + i * 1.2, hh = r * rng.range(0.85, 1.35);
      const y = Math.min(t.height(rx, rz), t.height(rx + r, rz), t.height(rx - r, rz), t.height(rx, rz + r), t.height(rx, rz - r));
      vis.rocks.push({ x: rx, y, z: rz, r, h: hh + (h - y) * 0.3, yaw: rng.range(0, 6.28), variant: rng.int(3) });
      k.col.push({ id: 0, cyl: true, x: rx, z: rz, y0: y - 1, y1: y + (hh + (h - y) * 0.3) * 0.94, hx: r * 0.9, hz: 0, yaw: 0, cos: 1, sin: 0, slope: 0, mat: M.ROCK, soft: false, noclip: false });
    }
  }
  // Ruins with the occasional roadside supply.
  for (let gx = -500; gx <= 500; gx += 76) for (let gz = -500; gz <= 500; gz += 76) {
    const x = gx + rng.range(-26, 26), z = gz + rng.range(-26, 26);
    if (t.height(x, z) < 2.5 || coastDist(x, z) < 30 || blocked(x, z, 14) || roadDist(x, z) < 8 || riverDist(x, z) < 30 || t.slope(x, z) > 0.35 || rng.next() > 0.72) continue;
    k.newCluster();
    ruin(k, x, z, rng.range(0, 6.28));
    k.at(x, t.height(x, z), z, k.oyaw);
    k.loot(0.4, k.t.height(k.w(0.4, 0, 1.6).x, k.w(0.4, 0, 1.6).z) - k.oy + 0.05, 1.6, true);
    if (rng.chance(0.4)) { const c = k.w(1.2, 0, -1.6); k.at(c.x, t.height(c.x, c.z), c.z, k.oyaw); k.chest(0, 0, 0, Math.PI, 0.6); }
  }
  for (let i = 0; i < 1500; i++) {
    const x = rng.range(-530, 530), z = rng.range(-530, 530), h = t.height(x, z);
    if (h < 1.6 || coastDist(x, z) < 18 || blocked(x, z, 4) || roadDist(x, z) < 4 || riverDist(x, z) < 20 || t.slope(x, z) > 0.6) continue;
    vis.bushes.push({ x, y: h, z, s: rng.range(0.5, 0.95), yaw: rng.range(0, 6.28), kind: 0, tint: rng.next() });
  }
}

export interface World { terrain: Terrain; layout: Layout; col: CollisionWorld; mapHash: number }

let cached: World | null = null;

/** Deterministic world build. Same code runs in the server worker and the client. */
export function buildWorld(fresh = false): World {
  if (cached && !fresh) return cached;
  const terrain = new Terrain();
  const k = new Kit(terrain, new Rng(0x5b1e));
  aerie(k); kilnworks(k); sunkenArray(k); orchard(k); abbey(k); docks(k); landmarks(k); pier(k); scatter(k);
  const col = new CollisionWorld(terrain);
  // Trees and rocks never intersect buildings: drop scenery whose collider overlaps a structure.
  col.build(k.col);
  for (const s of k.out.sockets) if (s.ground) { const f = col.floor(s.x, s.z, s.y + 1.2); s.y = f.y + 0.03; }
  // Quays and foundations that run into rising ground: lift anything the terrain would swallow.
  for (const s of [...k.out.sockets, ...k.out.containers]) { const f = col.floor(s.x, s.z, s.y + 1.4).y; if (f > s.y + 0.08) s.y = f + 0.02; }
  cached = { terrain, layout: k.out, col, mapHash: col.hash() };
  return cached;
}

export const WORLD_LIMIT = HALF - 6;
