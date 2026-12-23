import { type Obb, type P2, Rng, clamp, dist2, obbCorners, obbOverlap, segClosest, toLocal, toWorld, polyArea } from '../core/math';
import { CANAL_HALF, HALF_EXTENT, ROAD, SIDEWALK, SITES, type SiteDef, type Zone, siteById, zoneAt } from './layout';
import { NavGrid } from './navgrid';
import { type Prop, PROP_SHAPE, type PropType } from './props';
import { RoadGraph, distToCanal } from './roadGraph';
import { PLAZA, Surf, Terrain } from './terrain';

export type Material = 'stone' | 'metal' | 'wood' | 'glass' | 'thin';
export interface ColliderBox {
  x: number; y: number; z: number; hw: number; hh: number; hd: number; yaw: number; pitch?: number;
  kind: 'building' | 'wall' | 'rail' | 'prop' | 'ramp' | 'roof'; mat: Material;
}
export type BuildingStyle = 'market' | 'deco' | 'house' | 'glass' | 'shed' | 'prism';
export interface Building extends Obb { base: number; ground: number; h: number; floors: number; style: BuildingStyle; seed: number; tint: number; zone: Zone; infill: boolean }
export interface Anchor { x: number; z: number; yaw: number; name: string }
export interface CameraSpot { x: number; y: number; z: number; yaw: number; range: number }

export class World {
  readonly roads = new RoadGraph();
  readonly terrain = new Terrain(this.roads);
  readonly nav = new NavGrid();
  readonly buildings: Building[] = [];
  readonly props: Prop[] = [];
  readonly colliders: ColliderBox[] = [];
  readonly cameras: CameraSpot[] = [];
  readonly anchors: Anchor[] = [];
  readonly benches: Anchor[] = [];
  readonly browse: Anchor[] = [];
  readonly parkingLots: { x: number; z: number; yaw: number }[] = [];
  readonly containers: Prop[] = [];
  private reserved: Obb[] = [];

  constructor(readonly seed = 7411) {
    this.reserve();
    this.placeLandmarks();
    this.placeBuildings();
    this.placeSites();
    this.placeYards();
    this.placePlaza();
    this.placeStreetFurniture();
    this.placeCourtyards();
    this.placeEdges();
    this.placeCanal();
    this.bakeColliders();
    this.bakeNav();
    this.extendPedGraph();
    this.placeAnchors();
  }

  height(x: number, z: number): number { return this.terrain.height(x, z); }

  private reserve(): void {
    const r = (x0: number, x1: number, z0: number, z1: number): void => { this.reserved.push({ x: (x0 + x1) / 2, z: (z0 + z1) / 2, hw: (x1 - x0) / 2, hd: (z1 - z0) / 2, yaw: 0 }); };
    r(PLAZA.x0, PLAZA.x1, PLAZA.z0, PLAZA.z1);
    for (const s of SITES) this.reserved.push({ x: s.x, z: s.z, yaw: s.yaw, hw: s.hw + 2.5, hd: s.hd + 2.5 });
    r(208, 262, -141, -118); r(262, 352, -178, -98); // Foundry loading yard
    r(56, 164, -35, -15); // canal jump run-up
    r(300, 340, 84, 122); // Glassline car park
    r(-374, -316, 306, 374); // Lantern park
  }

  private addBuilding(b: Omit<Building, 'base' | 'ground'>): boolean {
    if (this.reserved.some((r) => obbOverlap(b, r)) || this.buildings.some((o) => obbOverlap(b, o, 0.05))) return false;
    const c = Math.cos(b.yaw), s = Math.sin(b.yaw), t = this.terrain;
    let lo = Infinity, hi = -Infinity;
    const nx = Math.ceil(b.hw / 1.5), nz = Math.ceil(b.hd / 1.5);
    for (let i = -nx; i <= nx; i++) for (let j = -nz; j <= nz; j++) {
      const lx = (i / nx) * b.hw, lz = (j / nz) * b.hd, x = b.x + c * lx + s * lz, z = b.z - s * lx + c * lz, sf = t.surfaceAt(x, z);
      if (sf === Surf.Water || sf === Surf.Road || sf === Surf.Walk || distToCanal(x, z) < CANAL_HALF + 8) return false;
      const h = t.height(x, z); lo = Math.min(lo, h); hi = Math.max(hi, h);
    }
    this.buildings.push({ ...b, base: lo, ground: hi });
    return true;
  }

  private placeLandmarks(): void {
    this.addBuilding({ x: -10, z: 220, yaw: Math.PI, hw: 17, hd: 17, h: 92, floors: 26, style: 'prism', seed: 1, tint: 0, zone: 'glass', infill: false });
    this.reserved.push({ x: -10, z: 220, yaw: 0, hw: 30, hd: 30 });
  }

  private placeBuildings(): void {
    const rng = new Rng(this.seed), roads = this.roads;
    for (const n0 of roads.edges) for (const dir of [0, 1]) {
      const A = roads.nodes[dir ? n0.b : n0.a]!, B = roads.nodes[dir ? n0.a : n0.b]!;
      const dx = dir ? -n0.dx : n0.dx, dz = dir ? -n0.dz : n0.dz, nx = -dz, nz = dx; // left normal points into the block
      const setback = n0.half + SIDEWALK + 0.15;
      const mid = { x: (A.x + B.x) / 2 + nx * (setback + 12), z: (A.z + B.z) / 2 + nz * (setback + 12) };
      const zone = zoneAt(mid.x, mid.z);
      if (zone === 'dock' || zone === 'park') continue;
      const yaw = Math.atan2(-nx, -nz);
      for (let t = 8; t < n0.len - 8;) {
        const spec = lot(zone, rng), w = spec.w;
        const cx = A.x + dx * (t + w / 2) + nx * (setback + spec.d / 2), cz = A.z + dz * (t + w / 2) + nz * (setback + spec.d / 2);
        const ok = this.addBuilding({ x: cx, z: cz, yaw, hw: w / 2, hd: spec.d / 2, h: spec.h, floors: spec.floors, style: spec.style, seed: rng.int(1, 1e6), tint: rng.int(0, 5), zone, infill: false });
        t += ok ? w + (rng.chance(spec.gapP) ? rng.range(2.6, 4.5) : 0.06) : 1.5;
      }
    }
    for (const f of roads.faces) {
      if (polyArea(f) <= 0) continue;
      let cx = 0, cz = 0;
      for (const p of f) { cx += p.x / f.length; cz += p.z / f.length; }
      const zone = zoneAt(cx, cz);
      if (zone === 'dock' || zone === 'park') continue;
      for (let k = 0; k < 26; k++) {
        const spec = lot(zone, rng), x = cx + rng.range(-48, 48), z = cz + rng.range(-48, 48);
        const o: Obb = { x, z, yaw: rng.pick([0, Math.PI / 2, Math.PI, -Math.PI / 2]), hw: spec.w / 2, hd: spec.d / 2 };
        if (this.buildings.some((b) => obbOverlap(o, b, 3.6))) continue;
        this.addBuilding({ ...o, h: spec.h * 0.85, floors: Math.max(1, Math.round(spec.floors * 0.85)), style: spec.style, seed: rng.int(1, 1e6), tint: rng.int(0, 5), zone, infill: true });
      }
    }
    for (const b of this.buildings) {
      const top = b.ground + b.h, hh = (top - b.base + 2) / 2;
      this.colliders.push({ x: b.x, y: top - hh, z: b.z, hw: b.hw, hh, hd: b.hd, yaw: b.yaw, kind: 'building', mat: 'stone' });
    }
  }

  prop(type: PropType, x: number, z: number, yaw = 0, s = 1, v = 0, dy = 0): Prop {
    const p: Prop = { type, x, y: this.height(x, z) + dy, z, yaw, s, v };
    this.props.push(p);
    return p;
  }

  private placeSites(): void {
    for (const s of SITES) {
      const y0 = this.height(s.x, s.z), T = 0.16;
      const wall = (ax: number, az: number, len: number, alongX: boolean, y: number, h: number): void => {
        if (len < 0.05) return;
        const w = toWorld(s, ax, az);
        this.colliders.push({ x: w.x, y: y0 + y + h / 2, z: w.z, hw: alongX ? len / 2 : T, hh: h / 2, hd: alongX ? T : len / 2, yaw: s.yaw, kind: 'wall', mat: 'stone' });
      };
      for (const seg of siteWalls(s)) wall(seg.x, seg.z, seg.len, seg.alongX, seg.y, seg.h);
      this.colliders.push({ x: s.x, y: y0 + s.h + 0.15, z: s.z, hw: s.hw + 0.2, hh: 0.15, hd: s.hd + 0.2, yaw: s.yaw, kind: 'roof', mat: 'stone' });
    }
    const put = (id: string, type: PropType, lx: number, lz: number, yaw = 0, v = 0): void => {
      const s = siteById(id), w = toWorld(s, lx, lz);
      this.prop(type, w.x, w.z, s.yaw + yaw, 1, v);
    };
    put('safehouse', 'bed', -6.6, -5, 0); put('safehouse', 'desk', -2.5, -5.6, 0); put('safehouse', 'board', 0.8, -6.2, 0); put('safehouse', 'rack', 6.8, -5.6, 0); put('safehouse', 'crate', 5, -5.5); put('safehouse', 'shelf', -7.3, 1.8, Math.PI / 2);
    for (const z of [-3.6, -1, 1.6]) { put('store', 'shelf', -3.6, z); put('store', 'shelf', 0, z); }
    put('store', 'counter', 5, 1.5, Math.PI / 2); put('store', 'shelf', 5.2, -5.9);
    put('kiosk', 'counter', 2.6, -2.2); put('kiosk', 'rack', -3.6, -2.4); put('kiosk', 'rack', -2.2, -2.4); put('kiosk', 'rack', -0.9, -2.4);
    for (const x of [-6.6, -1.4, 2, 7]) put('garage', 'lift', x, -1); for (const x of [-10, -7.4, 9]) put('garage', 'shelf', x, -8.8); put('garage', 'barrel', 10.8, 6); put('garage', 'barrel', 10.8, 5.2); put('garage', 'counter', 9.8, -3.5, Math.PI / 2);
    put('police', 'counter', -2, -2); put('police', 'counter', 1.2, -2); put('police', 'desk', -8, -5.5); put('police', 'desk', 6, -5.5); put('police', 'desk', 9.5, -5.5); put('police', 'bench', -11, 3, Math.PI / 2); put('police', 'bench', -11, 6, Math.PI / 2); put('police', 'board', 5, -8.7);
    const W: [PropType, number, number, number][] = [
      ['pallet', -16, 8, 0], ['pallet', -14.4, 8, 0], ['pallet', -16, 6.4, 0], ['pallet', -9, 9, 0], ['pallet', -9, 4, 0], ['pallet', -7.4, 4, 0], ['pallet', 0, 7, 0], ['pallet', 1.6, 7, 0], ['pallet', 0, 1, 0],
      ['pallet', 10, 0, 0], ['pallet', 11.6, 0, 0], ['pallet', 10, -1.6, 0], ['pallet', 15, 7, 0], ['spool', 17, -3, 0], ['spool', 4, -7, 0], ['pallet', -4, -6, 0], ['pallet', -5.6, -6, 0], ['spool', -14, -2, 0],
      ['shelf', -20, -14, 0], ['shelf', -17, -14, 0], ['shelf', 14, -14, 0], ['shelf', 17, -14, 0], ['desk', -18, -9, 0], ['desk', -15.6, -9, 0], ['rack', -21, -11, Math.PI / 2], ['pallet', 6, -12, 0], ['pallet', 7.6, -12, 0],
    ];
    for (const [t, x, z, y] of W) put('warehouse', t, x, z, y);
    put('port', 'counter', -3, 4); put('port', 'counter', 0, 4); put('port', 'bench', 12, 9); put('port', 'bench', 9, 9); put('port', 'planter', 14.5, 3); put('port', 'planter', -14, 10);
    for (const x of [-14, -12.6, -11.2, -9.8]) { put('port', 'rack', x, -11); put('port', 'rack', x, -7.4); }
    put('port', 'terminal', -3.5, -10.8, 0, 1); put('port', 'desk', 0, -7); put('port', 'desk', 3, -7); put('port', 'desk', 0, -10); put('port', 'desk', 4, -10); put('port', 'terminal', -8, -4, Math.PI, 2);
    const cam = (id: string, lx: number, lz: number, y: number, yaw: number, range: number): void => {
      const s = siteById(id), w = toWorld(s, lx, lz);
      this.cameras.push({ x: w.x, y: this.height(w.x, w.z) + y, z: w.z, yaw: s.yaw + yaw, range });
    };
    cam('warehouse', 0, 15.4, 4.5, 0, 22); cam('warehouse', -21.5, 2, 5, Math.PI / 2, 22); cam('warehouse', 21, -14, 5, -0.8, 18);
    cam('port', 6, 12.4, 4, 0, 24); cam('port', 15.4, 11.4, 4, Math.PI + 0.7, 18); cam('port', 15.4, -11.4, 4, -0.8, 18);
  }

  private stack(x: number, z: number, yaw: number, n: number, rng: Rng): void {
    for (let k = 0; k < n; k++) this.containers.push(this.prop('container', x, z, yaw, 1, rng.int(0, 6), k * 2.62));
  }
  private placeYards(): void {
    const rng = new Rng(this.seed + 5);
    // Breakwater container terminal: east-west aisles wide enough to drive.
    for (const z of [-371, -367.6, -353, -349.6, -334, -330.6, -315, -311.6]) for (let x = 190; x < 278; x += 13.1) {
      const cross = Math.abs(x - 229.3) < 7;
      if (cross || rng.chance(0.14)) continue;
      this.stack(x, z, Math.PI / 2, rng.int(1, 3), rng);
    }
    for (const [x, z, y] of [[276, -112, 0], [279.2, -112, 0], [292, -108, 0], [330, -150, Math.PI / 2], [330, -146.6, Math.PI / 2], [344, -120, 0], [340.6, -120, 0], [306, -135, Math.PI / 2]] as const) this.stack(x, z, y, rng.int(1, 2), rng);
    for (let k = 0; k < 26; k++) { const x = rng.range(266, 348), z = rng.range(-174, -102); if (this.openSpot(x, z, 2.4)) this.prop(rng.pick(['crate', 'barrel', 'pallet', 'spool', 'cone'] as const), x, z, rng.range(0, 6)); }
    for (let k = 0; k < 16; k++) { const x = rng.range(300, 392), z = rng.range(-378, -290); if (this.openSpot(x, z, 3)) this.prop(rng.pick(['crate', 'barrel', 'pallet', 'cone', 'spool'] as const), x, z, rng.range(0, 6)); }
    for (const x of [205, 252, 345]) this.prop('crane', x, -398.5);
    for (const x of [205, 252, 345]) for (const sx of [-9, 9]) for (const dz of [-3.6, 4]) this.colliders.push({ x: x + sx, y: 9, z: -398.5 + dz, hw: 0.6, hh: 9, hd: 0.6, yaw: 0, kind: 'prop', mat: 'metal' });
    for (let i = 0; i < 2; i++) for (let x = 305; x <= 336; x += 3.2) this.parkingLots.push({ x, z: i ? 116 : 92, yaw: i ? Math.PI : 0 });
    for (const [x, z, y] of [[338, -332, 0.3], [338, -344, 0], [296, -170, 1.2], [270, -150, 0], [318, -166, Math.PI / 2], [-210, -262, 0]] as const) this.parkingLots.push({ x, z, yaw: y });
    const yaw = Math.PI / 2;
    this.prop('ramp', 92, -25, yaw); this.prop('ramp', 128, -25, -yaw); this.prop('ramp', -20, -372, Math.PI);
    for (const p of this.props) if (p.type === 'ramp') this.colliders.push({ x: p.x, y: p.y + 0.62, z: p.z, hw: 2.6, hh: 0.12, hd: 5, yaw: p.yaw, pitch: -0.21, kind: 'ramp', mat: 'wood' });
  }

  private openSpot(x: number, z: number, r: number): boolean {
    const sf = this.terrain.surfaceAt(x, z);
    if (sf === Surf.Water || sf === Surf.Road) return false;
    const o: Obb = { x, z, yaw: 0, hw: r / 2, hd: r / 2 };
    if (this.buildings.some((b) => obbOverlap(o, b)) || SITES.some((s) => obbOverlap(o, { x: s.x, z: s.z, yaw: s.yaw, hw: s.hw + 1, hd: s.hd + 4 }))) return false;
    return !this.props.some((p) => { const c = PROP_SHAPE[p.type]; return c && dist2(p.x, p.z, x, z) < r / 2 + Math.max(c.hw, c.hd) + 0.2; });
  }

  private placePlaza(): void {
    const rng = new Rng(this.seed + 9), cx = (PLAZA.x0 + PLAZA.x1) / 2;
    // Tide clock tower: solid base registered as a wall-like collider, drawn by the landmark renderer.
    this.colliders.push({ x: cx, y: 12, z: -192, hw: 3.4, hh: 12, hd: 3.4, yaw: 0, kind: 'building', mat: 'stone' });
    this.prop('fountain', cx, -240); this.prop('fountain', cx, -136);
    for (const [x0, z0, rows, cols] of [[-143, -274, 2, 5], [-143, -247, 6, 1], [-131, -225, 3, 1], [-103, -247, 6, 1], [-143, -173, 4, 1], [-131, -173, 2, 1], [-103, -173, 4, 2], [-143, -116, 1, 5]] as const) {
      for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
        const x = x0 + c * 13, z = z0 + r * 11;
        if (Math.abs(x - cx) < 7 && (Math.abs(z + 240) < 7 || Math.abs(z + 136) < 7 || Math.abs(z + 192) < 9)) continue;
        this.prop('stall', x, z, r % 2 ? Math.PI : 0, 1, rng.int(0, 7));
        for (const o of [-0.8, 0.75]) this.browse.push({ x: x + o + rng.range(-0.2, 0.2), z: z + (r % 2 ? -1 : 1) * rng.range(1.75, 2.1), yaw: (r % 2 ? 0 : Math.PI) + rng.range(-0.25, 0.25), name: 'stall' });
        if (rng.chance(0.7)) this.prop('crate', x + 2.3, z + rng.range(-0.6, 0.6), rng.range(0, 1));
      }
    }
    for (const [x, z] of [[-147, -205], [-86, -205], [-147, -150], [-86, -150], [-147, -250], [-86, -250], [-105, -280], [-128, -280], [-105, -104], [-128, -104]] as const) this.prop('palm', x, z, rng.range(0, 6), rng.range(0.9, 1.2));
    for (const [x, z, y] of [[cx - 5.5, -240, -Math.PI / 2], [cx + 5.5, -240, Math.PI / 2], [cx - 5.5, -136, -Math.PI / 2], [cx + 5.5, -136, Math.PI / 2], [cx, -183, 0], [cx, -201, Math.PI]] as const) { this.prop('bench', x, z, y); this.benches.push({ x, z, yaw: y, name: 'bench' }); }
    for (let k = 0; k < 9; k++) {
      const x = -92 + rng.range(-3, 5), z = -188 - k * 6 - 40 * (k > 3 ? 1 : 0);
      if (!this.openSpot(x, z, 2.4)) continue;
      this.prop('table', x, z); this.prop('chair', x + 0.8, z, -Math.PI / 2); this.prop('chair', x - 0.8, z, Math.PI / 2);
    }
    // Lantern park on the summit.
    this.colliders.push({ x: -345, y: 36 + 12, z: 340, hw: 3.6, hh: 14, hd: 3.6, yaw: 0, kind: 'building', mat: 'stone' });
    for (let k = 0; k < 10; k++) { const a = (k / 10) * Math.PI * 2, x = -345 + Math.cos(a) * 24, z = 340 + Math.sin(a) * 24; this.prop('cypress', x, z, a, 0.9 + (k % 3) * 0.12); }
    for (let k = 0; k < 4; k++) { const a = (k / 4) * Math.PI * 2 + 0.4, x = -345 + Math.cos(a) * 12, z = 340 + Math.sin(a) * 12, y = Math.PI / 2 - a; this.prop('bench', x, z, y); this.benches.push({ x, z, yaw: y, name: 'bench' }); }
  }

  private placeStreetFurniture(): void {
    const rng = new Rng(this.seed + 21), g = this.roads;
    for (const e of g.edges) {
      const A = g.nodes[e.a]!;
      for (const side of [1, -1]) {
        let k = side > 0 ? 0 : 1;
        for (let t = e.cutA + 7; t < e.len - e.cutB - 6; t += 9.5, k++) {
          const off = (e.half + 0.75) * side, x = A.x + e.dx * t + e.dz * off, z = A.z + e.dz * t - e.dx * off;
          const face = Math.atan2(-e.dz * side, e.dx * side), zone = zoneAt(x + e.dz * side * 12, z - e.dx * side * 12);
          const bridge = distToCanal(x, z) < 16;
          if (SITES.some((s) => dist2(s.x, s.z, x, z) < Math.max(s.hw, s.hd) + 9 && doorNear(s, x, z))) continue;
          if (k % 3 === 0) { this.prop('lamp', x, z, face); continue; }
          if (bridge || zone === 'dock' && rng.chance(0.6)) continue;
          if (k % 3 === 1) {
            if (zone === 'foundry' || zone === 'dock') { if (rng.chance(0.4)) this.prop(rng.pick(['barrel', 'bin', 'cone'] as const), x, z, rng.range(0, 6)); }
            else this.prop(e.cls === 'avenue' || zone === 'market' || zone === 'seafront' ? 'palm' : zone === 'hill' || zone === 'park' ? (rng.chance(0.6) ? 'cypress' : 'plane') : 'plane', x, z, rng.range(0, 6), rng.range(0.85, 1.2));
          } else {
            const q = rng.next();
            if (q < 0.3) this.prop('bin', x, z, face);
            else if (q < 0.45) { this.prop('bench', x, z, face); this.benches.push({ x, z, yaw: face, name: 'bench' }); }
            else if (q < 0.55) this.prop('hydrant', x, z, face);
            else if (q < 0.68) this.prop('planter', x, z, face + Math.PI / 2);
            else if (q < 0.78) this.prop('newsbox', x, z, face, 1, rng.int(0, 3));
            else if (q < 0.82 && e.cls !== 'street') this.prop('shelter', x + e.dz * side * 0.7, z - e.dx * side * 0.7, face);
          }
        }
      }
      if (e.cls === 'avenue') for (let t = e.cutA + 9; t < e.len - e.cutB - 8; t += 19) this.prop('pillar', A.x + e.dx * t, A.z + e.dz * t);
    }
    for (const n of g.nodes) {
      if (!n.signal) continue;
      n.arms.forEach((a, i) => {
        // Signal head stands on the approaching driver's right, at the stop line.
        const t = a.cut + 0.5, w = -(a.half + 0.7);
        this.prop('signal', n.x + a.dx * t - a.dz * w * -1, n.z + a.dz * t + a.dx * w * -1, Math.atan2(a.dx, a.dz), 1, n.idx * 8 + i);
      });
      if (zoneAt(n.x + 20, n.z + 20) === 'glass' || n.id === 'c3r1' || n.id === 'c3r3') { const c = n.arms[0]!; this.cameras.push({ x: n.x + c.dx * c.cut - c.dz * (c.half + 0.9), y: this.height(n.x, n.z) + 6, z: n.z + c.dz * c.cut + c.dx * (c.half + 0.9), yaw: Math.atan2(-c.dx, -c.dz), range: 34 }); }
    }
  }

  /** Trees, planters and clutter behind the street fronts and across the market square. */
  private placeCourtyards(): void {
    const rng = new Rng(this.seed + 41);
    for (const f of this.roads.faces) {
      if (polyArea(f) <= 0) continue;
      let cx = 0, cz = 0; for (const p of f) { cx += p.x / f.length; cz += p.z / f.length; }
      const zone = zoneAt(cx, cz); if (zone === 'dock') continue;
      for (let k = 0; k < (zone === 'park' ? 70 : 34); k++) {
        const x = cx + rng.range(-52, 52), z = cz + rng.range(-52, 52), sf = this.terrain.surfaceAt(x, z);
        if (sf === Surf.Walk || (zone === 'market' && x > PLAZA.x0 && x < PLAZA.x1 && z > PLAZA.z0 && z < PLAZA.z1) || distToCanal(x, z) < 17 || !this.openSpot(x, z, 3.4) || this.reserved.some((r, i) => i > 0 && obbOverlap({ x, z, yaw: 0, hw: 1, hd: 1 }, r))) continue;
        const t = zone === 'foundry' ? rng.pick(['barrel', 'crate', 'pallet', 'spool'] as const) : zone === 'hill' || zone === 'park' ? rng.pick(['cypress', 'plane', 'cypress', 'plane', 'planter'] as const) : rng.pick(['plane', 'plane', 'planter', 'bin', 'palm'] as const);
        this.prop(t, x, z, rng.range(0, 6), t === 'plane' || t === 'cypress' || t === 'palm' ? rng.range(0.8, 1.25) : 1);
      }
    }
  }
  /** Quay railings, floodwalls and the backs of the district. */
  private placeEdges(): void {
    const O = this.terrain.outer;
    for (let i = 0; i < O.length; i++) {
      const a = O[i]!.edge, b = O[(i + 1) % O.length]!.edge, len = dist2(a.x, a.z, b.x, b.z);
      if (len < 0.4) continue;
      const mx = (a.x + b.x) / 2, mz = (a.z + b.z) / 2, yaw = Math.atan2(b.x - a.x, b.z - a.z), wall = isFloodwall(mx, mz);
      const seg = wall ? Math.ceil(len / 24) : Math.ceil(len / 12);
      for (let k = 0; k < seg; k++) {
        const x = a.x + ((b.x - a.x) * (k + 0.5)) / seg, z = a.z + ((b.z - a.z) * (k + 0.5)) / seg, y = this.landHeight(x, z);
        if (wall) this.colliders.push({ x, y: y + 3, z, hw: 0.6, hh: 6, hd: len / seg / 2 + 0.3, yaw, kind: 'wall', mat: 'stone' });
        else if (!this.nearPier(x, z)) this.colliders.push({ x, y: y + 0.5, z, hw: 0.14, hh: 0.5, hd: len / seg / 2, yaw, kind: 'rail', mat: 'metal' });
      }
    }
  }
  private nearPier(x: number, z: number): boolean { return [-236, -20, 46, -330].some((p) => Math.abs(x - p) < 7) && z > -330 && z < -255; }
  landHeight(x: number, z: number): number {
    for (const [dx, dz] of [[0, 0], [1.5, 0], [-1.5, 0], [0, 1.5], [0, -1.5]] as const) if (this.terrain.isLand(x + dx, z + dz)) return this.height(x + dx, z + dz);
    return 0;
  }
  private placeCanal(): void {
    const rng = new Rng(this.seed + 31), W = CANAL_HALF + 0.35;
    const line = (x0: number, z0: number, x1: number, z1: number): void => {
      const len = dist2(x0, z0, x1, z1), n = Math.ceil(len / 6), yaw = Math.atan2(x1 - x0, z1 - z0);
      for (let i = 0; i < n; i++) {
        const t = (i + 0.5) / n, x = x0 + (x1 - x0) * t, z = z0 + (z1 - z0) * t;
        const s1 = this.terrain.surfaceAt(x, z), sx = x + (Math.cos(yaw) > 0.5 ? (x < 110 ? 2.4 : -2.4) : 0), sz = z + (Math.abs(Math.sin(yaw)) > 0.5 ? (z < 220 ? 2.4 : -2.4) : 0);
        if (s1 === Surf.Road || s1 === Surf.Walk || this.terrain.surfaceAt(sx, sz) !== Surf.Water) continue;
        if (Math.abs(z + 25) < 6) continue; // stunt jump gap
        this.colliders.push({ x, y: this.height(x, z) + 0.45, z, hw: 0.1, hh: 0.45, hd: len / n / 2, yaw, kind: 'rail', mat: 'metal' });
      }
    };
    line(110 - W, -284, 110 - W, 220 + W); line(110 + W, -284, 110 + W, 220 - W);
    line(110 - W, 220 + W, 430, 220 + W); line(110 + W, 220 - W, 430, 220 - W);
    // Bridge parapets.
    for (const e of this.roads.edges) {
      const A = this.roads.nodes[e.a]!;
      for (let t = e.cutA; t < e.len - e.cutB; t += 4) for (const s of [-1, 1]) {
        const o = s * (e.half + SIDEWALK), x = A.x + e.dx * t - e.dz * o, z = A.z + e.dz * t + e.dx * o;
        if (distToCanal(x, z) < CANAL_HALF + 2) this.colliders.push({ x, y: this.height(A.x + e.dx * t, A.z + e.dz * t) + 0.65, z, hw: 0.17, hh: 0.6, hd: 2.05, yaw: Math.atan2(e.dx, e.dz), kind: 'wall', mat: 'stone' });
      }
    }
    for (let z = -270; z < 200; z += 17) for (const s of [-1, 1]) {
      const x = 110 + s * (CANAL_HALF + 6);
      if (this.terrain.surfaceAt(x, z) === Surf.Walk || this.terrain.surfaceAt(x, z) === Surf.Road || Math.abs(z + 25) < 12) continue;
      if (rng.chance(0.75)) this.prop('plane', x, z, rng.range(0, 6), rng.range(0.8, 1.05));
      else { this.prop('bench', x, z, s > 0 ? -Math.PI / 2 : Math.PI / 2); this.benches.push({ x, z, yaw: s > 0 ? -Math.PI / 2 : Math.PI / 2, name: 'bench' }); }
    }
    for (const [x, z, y] of [[106, -240, 0.05], [113, -120, 0], [106, 20, 0], [114, 110, 0.04], [240, 224, 1.57], [350, 217, 1.6], [-248, -350, 0], [-224, -340, 0.1], [-34, -360, 0], [-8, -345, 0.06], [60, -352, 0], [160, -430, 1.4]] as const) this.props.push({ type: 'boat', x, y: -1.6, z, yaw: y, s: 1, v: rng.int(0, 4) });
  }

  private bakeColliders(): void {
    for (const p of this.props) {
      const s = PROP_SHAPE[p.type];
      if (!s || s.loose) continue;
      this.colliders.push({ x: p.x, y: p.y + s.hh, z: p.z, hw: s.hw, hh: s.hh, hd: s.hd, yaw: p.yaw, kind: 'prop', mat: p.type === 'container' || p.type === 'lamp' || p.type === 'signal' || p.type === 'rack' ? 'metal' : p.type === 'stall' || p.type === 'pallet' || p.type === 'bench' || p.type === 'desk' ? 'wood' : 'stone' });
    }
  }

  private bakeNav(): void {
    const nav = this.nav, n = nav.n;
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) if (!this.terrain.isLand(i + 0.5 - HALF_EXTENT, j + 0.5 - HALF_EXTENT)) nav.blocked[j * n + i] = 1;
    for (const c of this.colliders) {
      if (c.kind === 'roof' || c.kind === 'ramp') continue;
      const g = this.landHeight(c.x, c.z);
      if (c.y - c.hh > g + 1.5 || c.y + c.hh < g + 0.42) continue;
      // Thin walls must always cover at least one cell across, but keep door openings clear along their length.
      const thin = c.kind === 'wall' || c.kind === 'rail', post = c.hw < 0.3 && c.hd < 0.3, o: Obb = { x: c.x, z: c.z, yaw: c.yaw, hw: c.hw, hd: c.hd };
      const padX = post ? 0.25 : thin ? (c.hw < 0.3 ? 0.52 - c.hw : 0.12) : 0.42, padZ = post ? 0.25 : thin ? (c.hd < 0.3 ? 0.52 - c.hd : 0.12) : 0.42;
      const r = Math.hypot(c.hw, c.hd) + 1.2;
      for (let z = Math.floor(c.z - r); z <= c.z + r; z++) for (let x = Math.floor(c.x - r); x <= c.x + r; x++) {
        const l = toLocal(o, x + 0.5, z + 0.5);
        if (Math.abs(l.x) <= c.hw + padX && Math.abs(l.z) <= c.hd + padZ) nav.blocked[nav.idx(x + 0.5, z + 0.5)] = 1;
      }
    }
  }

  private extendPedGraph(): void {
    const P = this.roads.peds;
    const link = (a: number, b: number): void => {
      const A = P[a]!, B = P[b]!, len = dist2(A.x, A.z, B.x, B.z);
      A.links.push({ to: b, kind: 'walk', node: -1, arm: -1, len }); B.links.push({ to: a, kind: 'walk', node: -1, arm: -1, len });
    };
    const attach = (idx: number): void => {
      const N = P[idx]!;
      let best: { a: number; b: number; t: number; d: number } | null = null;
      for (let a = 0; a < P.length; a++) for (const l of P[a]!.links) {
        if (l.kind !== 'walk' || l.to < a || a === idx || l.to === idx) continue;
        const A = P[a]!, B = P[l.to]!, r = segClosest(A.x, A.z, B.x, B.z, N.x, N.z);
        if (r.d < (best?.d ?? 45) && this.nav.clear(N.x, N.z, A.x + (B.x - A.x) * r.t, A.z + (B.z - A.z) * r.t)) best = { a, b: l.to, t: r.t, d: r.d };
      }
      if (!best) return;
      const A = P[best.a]!, B = P[best.b]!;
      P.push({ x: A.x + (B.x - A.x) * best.t, z: A.z + (B.z - A.z) * best.t, links: [] });
      const m = P.length - 1, { a, b } = best;
      A.links = A.links.filter((l) => !(l.to === b && l.kind === 'walk')); B.links = B.links.filter((l) => !(l.to === a && l.kind === 'walk'));
      link(a, m); link(m, b); link(m, idx);
    };
    const xs = [-145.5, -124, -109, -88], zs = [-278, -250, -212, -178, -152, -122, -104], grid: number[][] = [];
    for (const z of zs) grid.push(xs.map((x) => { const q = this.nav.nearestFree(x, z) ?? { x, z }; P.push({ x: q.x, z: q.z, links: [] }); return P.length - 1; }));
    grid.forEach((row, r) => row.forEach((id, c) => {
      for (const o of [row[c + 1], grid[r + 1]?.[c]]) if (o !== undefined && this.nav.clear(P[id]!.x, P[id]!.z, P[o]!.x, P[o]!.z)) link(id, o);
    }));
    for (const id of [grid[0]![0]!, grid[0]![3]!, grid[2]![3]!, grid[4]![3]!, grid[6]![0]!, grid[6]![3]!]) attach(id);
    for (const x of [97.5, 122.5]) for (const [z0, z1] of [[-272, -208], [-176, -98], [-66, 24], [60, 144]] as const) {
      P.push({ x, z: z0, links: [] }); const a = P.length - 1; P.push({ x, z: z1, links: [] }); const b = P.length - 1;
      link(a, b); attach(a); attach(b);
    }
  }

  private placeAnchors(): void {
    const rng = new Rng(this.seed + 77);
    for (const e of this.roads.edges) {
      if (!rng.chance(0.62)) continue;
      const A = this.roads.nodes[e.a]!, side = rng.chance(0.5) ? 1 : -1, t = rng.range(e.cutA + 16, e.len - e.cutB - 16), off = (e.half + 2.4) * side;
      const x = A.x + e.dx * t + e.dz * off, z = A.z + e.dz * t - e.dx * off;
      if (distToCanal(x, z) < 22 || !this.nav.free(x, z)) continue;
      this.anchors.push({ x, z, yaw: Math.atan2(-e.dz * side, e.dx * side), name: `${rng.int(2, 98)} ${e.name}` });
    }
  }
  roadClearance(e: number): number { return ROAD[this.roads.edges[e]!.cls].half; }
}

function doorNear(s: SiteDef, x: number, z: number): boolean {
  const l = toLocal({ x: s.x, z: s.z, yaw: s.yaw, hw: 0, hd: 0 }, x, z);
  return l.z > 0 && Math.abs(l.x) < s.hw;
}
export function isFloodwall(x: number, z: number): boolean { return x < -404 && z > -258 || x > 404 && z > -392 || z > 404; }

export interface WallSeg { x: number; z: number; len: number; alongX: boolean; y: number; h: number }
/** Splits a hollow building's walls around its door openings, in local space. */
export function siteWalls(s: SiteDef): WallSeg[] {
  const out: WallSeg[] = [];
  const run = (fixed: number, half: number, alongX: boolean, doors: { at: number; w: number; h: number }[]): void => {
    const push = (a: number, b: number, y: number, h: number): void => { if (b - a > 0.02) out.push({ x: alongX ? (a + b) / 2 : fixed, z: alongX ? fixed : (a + b) / 2, len: b - a, alongX, y, h }); };
    let c = -half;
    for (const d of [...doors].sort((p, q) => p.at - q.at)) { push(c, d.at - d.w / 2, 0, s.h); push(d.at - d.w / 2, d.at + d.w / 2, d.h, s.h - d.h); c = d.at + d.w / 2; }
    push(c, half, 0, s.h);
  };
  const on = (side: string): SiteDef['doors'] => s.doors.filter((d) => d.side === side);
  run(s.hd, s.hw, true, on('front')); run(-s.hd, s.hw, true, on('back')); run(s.hw, s.hd, false, on('right')); run(-s.hw, s.hd, false, on('left'));
  for (const p of s.partition ?? []) run(p.z, s.hw, true, [{ at: p.doorAt, w: 1.8, h: 2.5 }]);
  return out;
}

interface Lot { w: number; d: number; h: number; floors: number; style: BuildingStyle; gapP: number }
function lot(zone: Zone, r: Rng): Lot {
  const fl = (n: number, fh: number, g: number): number => g + (n - 1) * fh;
  switch (zone) {
    case 'hill': { const f = r.int(2, 3); return { w: r.range(8, 11.5), d: r.range(9, 12), floors: f, h: fl(f, 3.1, 3.4), style: 'house', gapP: 0.45 }; }
    case 'market': case 'seafront': { const f = r.int(3, zone === 'market' ? 5 : 6); return { w: r.range(9.5, 14), d: r.range(11, 14), floors: f, h: fl(f, 3.3, 4.2), style: r.chance(0.3) ? 'deco' : 'market', gapP: 0.12 }; }
    case 'glass': { const deco = r.chance(0.3), f = deco ? r.int(6, 10) : clamp(r.int(8, 19), 8, 18); return { w: r.range(20, 31), d: r.range(18, 24), floors: f, h: fl(f, 3.5, 5), style: deco ? 'deco' : 'glass', gapP: 0.6 }; }
    case 'foundry': return { w: r.range(20, 34), d: r.range(16, 22), floors: 1, h: r.range(7, 10.5), style: 'shed', gapP: 0.7 };
    default: { const f = r.int(4, 7); return { w: r.range(14, 21), d: r.range(12, 16), floors: f, h: fl(f, 3.3, 4.4), style: 'deco', gapP: 0.2 }; }
  }
}
