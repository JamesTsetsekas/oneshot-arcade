import { Matrix, Quaternion, Vector3 } from '@babylonjs/core/Maths/math.vector';
import type { Mesh } from '@babylonjs/core/Meshes/mesh';
import { RARITIES } from '../shared/content/rarity';
import type { NetContainer, NetLoot, SkiffPath } from '../shared/protocol';
import { M } from '../shared/world/layout';
import type { ActorRenderer } from './actors';
import type { Stage } from './engine';
import { Geo, rgb, type RGB } from './meshkit';
import { shared, styled } from './style';
import type { Vfx } from './vfx';
import { buildAmmo } from './weapons';
import { Instances } from './worldview';

export interface LootView extends NetLoot { t: number }
export interface BoxView extends NetContainer { t: number; openT: number }

/** Chests, lockers, caches, capsules, loose loot, the skiff and the caravan drone. */
export class PropRenderer {
  private inst: Record<string, Instances> = {};
  private ammo: Instances[] = [];
  readonly skiff: Mesh; private readonly sails: Mesh; private readonly drone: Mesh; private readonly chute: Instances;
  colorblind = false;

  constructor(stage: Stage, private readonly actors: ActorRenderer, private readonly fx: Vfx) {
    const s = stage.scene, mat = styled(s, 'props', 'solid', true), am = styled(s, 'ammo', 'actor');
    const COP = rgb(0xc77b4a), CREAM = rgb(0xf0e3c4), TEAL = rgb(0x2fa39a), DK = rgb(0x4a3a2c), WD = rgb(0x9b6a42), GOLD = rgb(0xe8b04a), GL = rgb(0x8ff5e6), VIO = rgb(0x9f7bff), IRON = rgb(0x5b666e), RED = rgb(0xe4573d);
    const reg = (n: string, g: Geo, cap = 60): void => { const m = g.mesh(n, s); m.material = mat; m.receiveShadows = true; stage.cast(m); this.inst[n] = new Instances(m, cap, true); };
    const chest = (body: RGB, trim: RGB, glow: RGB, base: string, lid: string): void => {
      let g = new Geo(); g.box(0, 0.3, 0, 1.05, 0.5, 0.62, body, M.WOOD); g.box(0, 0.07, 0, 1.15, 0.12, 0.72, trim, M.COPPER); for (const x of [-0.44, 0.44]) g.box(x, 0.3, 0, 0.12, 0.54, 0.68, trim, M.COPPER); g.box(0, 0.51, 0, 0.92, 0.06, 0.5, glow, M.GLOW); g.lathe([[0.001, 0], [0.12, 0], [0.1, 0.05], [0.001, 0.05]], 14, glow, M.GLOW, 'z', 0, 0.36, 0.31); g.lathe([[0.12, 0], [0.16, 0.02], [0.15, 0.06], [0.11, 0.05]], 14, trim, M.COPPER, 'z', 0, 0.36, 0.3); reg(base, g);
      g = new Geo(); for (let i = 0; i < 5; i++) { const a = (i - 2) * 0.52, f = g.verts; g.box(0, 0.3, 0, 1.05, 0.05, 0.2, body, M.WOOD); for (const x of [-0.44, 0.44]) g.box(x, 0.31, 0, 0.12, 0.07, 0.2, trim, M.COPPER); g.rot(f, 'x', a); } for (const x of [-0.5, 0.5]) g.lathe([[0.001, 0], [0.3, 0], [0.3, 0.03], [0.001, 0.03]], 10, body, M.WOOD, 'z'), void x; g.xform(0, (p) => ({ x: p.x, y: p.y * 0.85, z: p.z + 0.31 })); reg(lid, g);
    };
    chest(TEAL, GOLD, GL, 'chest', 'chestLid'); chest(rgb(0x4d3f73), GOLD, VIO, 'vault', 'vaultLid');
    let g = new Geo(); g.box(0, 0.95, 0, 0.95, 1.9, 0.55, rgb(0x5e8a94), M.STEEL); g.box(0, 1.92, 0, 1.05, 0.08, 0.65, COP, M.COPPER); g.box(0, 0.04, 0, 1.05, 0.1, 0.65, COP, M.COPPER); g.box(0, 0.98, 0.24, 0.8, 1.66, 0.02, rgb(0x24353b), M.PLASTER); for (const y of [0.55, 1.05, 1.5]) g.box(0, y, 0.2, 0.8, 0.04, 0.16, COP, M.COPPER); reg('locker', g);
    g = new Geo(); for (const x of [-0.22, 0.22]) g.box(x, 0.98, 0.02, 0.42, 1.7, 0.05, rgb(0x7fb0b8), M.STEEL); for (const x of [-0.22, 0.22]) { g.box(x, 1.5, 0.05, 0.24, 0.05, 0.02, GL, M.GLOW); g.box(x * 0.3, 0.95, 0.06, 0.04, 0.26, 0.04, COP, M.COPPER); } reg('lockerDoor', g);
    g = new Geo(); g.box(0, 0.2, 0, 0.66, 0.36, 0.42, WD, M.FABRIC, 0.85); g.box(0, 0.37, 0, 0.5, 0.06, 0.3, GOLD, M.GLOW, 0.8); g.box(0, 0.2, 0.22, 0.2, 0.14, 0.05, COP, M.COPPER); for (const x of [-0.24, 0.24]) g.box(x, 0.21, 0, 0.06, 0.4, 0.45, DK, M.PLASTER); reg('cache', g);
    g = new Geo(); g.lathe([[0.4, 0], [0.72, 0.12], [0.78, 0.5], [0.72, 1.2], [0.5, 1.55], [0.16, 1.7], [0.001, 1.7]], 16, CREAM, M.DISH); g.lathe([[0.79, 0.5], [0.83, 0.55], [0.83, 0.68], [0.78, 0.72]], 16, GOLD, M.COPPER); for (let i = 0; i < 4; i++) { const f = g.verts; g.box(0.74, 0.95, 0, 0.06, 0.36, 0.3, GOLD, M.GLOW); g.box(0.7, 0.1, 0, 0.34, 0.12, 0.18, IRON, M.STEEL); g.rot(f, 'y', (i * Math.PI) / 2); } reg('capsule', g, 8);
    g = new Geo(); for (let i = 0; i < 10; i++) { const a = (i / 10) * 6.283, b = ((i + 1) / 10) * 6.283, P = (t: number, r: number, y: number): Vector3 => new Vector3(Math.sin(t) * r, y, Math.cos(t) * r); for (const [r0, y0, r1, y1] of [[0.01, 7.4, 1.6, 7.0], [1.6, 7.0, 2.6, 5.8]] as const) g.quad(P(a, r1, y1), P(b, r1, y1), P(b, r0, y0), P(a, r0, y0), { x: Math.sin(a) * 0.6, y: 0.8, z: Math.cos(a) * 0.6 }, i % 2 ? RED : CREAM, M.DISH, 0.5, 1, 1, 0, 0, 1, 1); const f = g.verts; g.box(0, 3.8, 0, 0.02, 4.6, 0.02, DK, M.PLASTER); g.rot(f, 'z', -0.5, 0, 1.6, 0); g.rot(f, 'y', a); } reg('chute', g, 8); this.chute = this.inst['chute']!;
    for (let i = 0; i < 4; i++) { const m = buildAmmo(i).mesh(`ammo${i}`, s); m.material = am; this.ammo.push(new Instances(m, 60, true)); }

    // Transit skiff: an open-decked wind barge under canvas vanes.
    g = new Geo();
    const hull = (z: number): number => 3.1 * Math.sqrt(Math.max(0.02, 1 - Math.pow(Math.abs(z) / 9.4, 2.6))); const N = 14;
    for (let i = 0; i < N; i++) { const z0 = -9 + (i / N) * 18, z1 = -9 + ((i + 1) / N) * 18, w0 = hull(z0), w1 = hull(z1); for (const sx of [-1, 1]) { const rows: [number, number][] = [[1, 0.95], [0.97, 0.1], [0.72, -0.9], [0.0, -1.5]]; for (let r = 0; r < 3; r++) { const [k0, y0] = rows[r]!, [k1, y1] = rows[r + 1]!; const A = new Vector3(sx * w0 * k0, y0 + z0 * z0 * 0.008, z0), B = new Vector3(sx * w1 * k0, y0 + z1 * z1 * 0.008, z1), C = new Vector3(sx * w1 * k1, y1 + z1 * z1 * 0.012, z1), D = new Vector3(sx * w0 * k1, y1 + z0 * z0 * 0.012, z0); g.quad(A, B, C, D, { x: sx * 0.9, y: -r * 0.35, z: 0 }, r === 0 ? TEAL : WD, M.WOOD, 0.3 + r * 0.2, 1, 1, z0, 0, z1, 1); } } g.box(0, -0.06, (z0 + z1) / 2, (w0 + w1) * 0.97, 0.1, 18 / N + 0.01, WD, M.WOOD); }
    for (const sx of [-1, 1]) for (const z of [-5, 0, 5]) { g.lathe([[0.09, 0], [0.07, 4.6]], 8, COP, M.COPPER, 'y', sx * 2.7, 0, z); } g.box(0, 4.6, 0, 0.24, 0.24, 13, COP, M.COPPER); for (const z of [-5, 0, 5]) g.box(0, 4.6, z, 5.6, 0.16, 0.16, COP, M.COPPER); g.lathe([[0.001, 9], [0.3, 9.2], [0.14, 11.4], [0.001, 11.5]], 10, GOLD, M.COPPER, 'z', 0, 1, 0); g.box(0, 0.6, -7.3, 1.6, 1.2, 1.1, CREAM, M.DISH); g.box(0, 1.3, -7.3, 1.2, 0.1, 0.8, GL, M.GLOW);
    for (const sx of [-1, 1]) { g.lathe([[0.9, -1.3], [1.15, -0.8], [1.15, 0.6], [0.8, 1.2], [0.7, 1.2], [0.9, 0.5]], 16, CREAM, M.DISH, 'z', sx * 4.3, 0.3, -4.5); g.lathe([[0.001, -1.28], [0.86, -1.28]], 16, GL, M.GLOW, 'z', sx * 4.3, 0.3, -4.5); g.box(sx * 3.3, 0.3, -4.5, 1.5, 0.3, 0.6, COP, M.COPPER); }
    this.skiff = g.mesh('skiff', s); this.skiff.material = mat; this.skiff.receiveShadows = true;
    g = new Geo(); for (const [w, z0, z1, y0, y1, c] of [[3.6, -7, -1.2, 5, 8.6, RED], [4.6, -1, 5, 5, 9.8, CREAM], [3, 5.2, 9.5, 4.8, 7.8, GOLD]] as const) for (const sx of [-1, 1]) for (const f of [1, -1]) { const base = g.verts; for (let j = 0; j <= 5; j++) for (let i = 0; i <= 6; i++) { const u = i / 6, v = j / 5; g.vert(sx * (0.15 + u * w) , y1 - (y1 - y0) * u * u + Math.sin(v * 3.14) * 0.5, z0 + (z1 - z0) * v, sx * u * 0.5, f, 0, i % 2 ? c : [c[0] * 0.88, c[1] * 0.88, c[2] * 0.88], 1, u * w, v * 5, M.DISH, 0.2); } for (let j = 0; j < 5; j++) for (let i = 0; i < 6; i++) { const q = base + j * 7 + i; g.i.push(q, q + 1, q + 8, q, q + 8, q + 7); } } g.box(0, 6.6, 0, 0.14, 4.4, 0.14, COP, M.COPPER);
    this.sails = g.mesh('skiffSails', s); this.sails.material = mat; this.sails.parent = this.skiff; stage.cast(this.skiff, this.sails);
    for (const m of [this.skiff, this.sails]) { m.alwaysSelectAsActiveMesh = true; m.setEnabled(false); }

    g = new Geo(); g.ball(0, 0, 0, 0.95, CREAM, M.DISH, 1, 0.72, 1.25, 18); g.lathe([[0.97, -0.08], [1.05, 0], [0.97, 0.08]], 20, GOLD, M.COPPER, 'y', 0, 0, 0, 1, 1.25); g.ball(0, 0.05, 1.1, 0.32, VIO, M.GLOW); for (const sx of [-1, 1]) for (const sz of [-1, 1]) { g.box(sx * 1.15, 0.25, sz * 0.75, 0.9, 0.08, 0.14, COP, M.COPPER); g.lathe([[0.42, 0.2], [0.5, 0.26], [0.42, 0.34]], 14, TEAL, M.COPPER, 'y', sx * 1.55, 0.05, sz * 0.8); g.lathe([[0.001, 0.27], [0.4, 0.275]], 14, GL, M.GLOW, 'y', sx * 1.55, 0.05, sz * 0.8); } g.box(0, -0.85, 0, 0.9, 0.6, 0.9, WD, M.CRATE);
    this.drone = g.mesh('drone', s); this.drone.material = mat; this.drone.setEnabled(false); this.drone.alwaysSelectAsActiveMesh = true; stage.cast(this.drone);
  }

  private q = new Quaternion(); private m = new Matrix(); private v = new Vector3(); private one = new Vector3(1, 1, 1);
  private place(x: number, y: number, z: number, yaw: number, pitch = 0, roll = 0, s = 1): Matrix { Quaternion.RotationYawPitchRollToRef(yaw, pitch, roll, this.q); this.one.set(s, s, s); this.v.set(x, y, z); Matrix.ComposeToRef(this.one, this.q, this.v, this.m); return this.m; }
  rarity(r: number): RGB { return rgb(parseInt((this.colorblind ? RARITIES[r]!.cbColor : RARITIES[r]!.color).slice(1), 16)); }

  update(now: number, cam: Vector3, loot: Iterable<LootView>, boxes: Iterable<BoxView>, focus: number, dt: number): void {
    for (const i of Object.values(this.inst)) i.begin(); for (const a of this.ammo) a.begin();
    for (const l of loot) {
      const d = Math.hypot(l.x - cam.x, l.z - cam.z); if (d > 90) continue;
      let x = l.x, y = l.y, z = l.z; const t = now - l.t;
      if (l.from && t < 0.5) { const k = t / 0.5; x = l.from[0] + (l.x - l.from[0]) * k; z = l.from[2] + (l.z - l.from[2]) * k; y = l.from[1] + (l.y - l.from[1]) * k + Math.sin(k * Math.PI) * 0.9; }
      const spin = shared.time * 0.9 + l.id, hover = 0.34 + Math.sin(shared.time * 1.8 + l.id) * 0.045, foc = l.id === focus;
      if (l.s.k === 0) this.actors.weapons[l.s.id]!.inst.addMatrix(this.place(x, y + hover + 0.08, z, spin, 0, 0.22, foc ? 1.2 : 1.08)); else if (l.s.k === 1) this.actors.items[l.s.id]!.addMatrix(this.place(x, y + hover, z, spin, 0, 0, foc ? 1.35 : 1.15)); else { this.ammo[l.s.id]!.addMatrix(this.place(x, y + 0.02, z, l.id * 1.7, 0, 0, foc ? 1.15 : 1)); if (!foc && d > 14) continue; }
      if (t > 0.45 || !l.from) {
        const c = l.s.k === 2 ? ([0.75, 0.75, 0.7] as RGB) : this.rarity(l.s.r), k = foc ? 1.6 : 0.8;
        if (d < 45) this.fx.disc(x, y + 0.04, z, l.s.k === 2 ? 0.3 : 0.48, [c[0] * k, c[1] * k, c[2] * k], 0.8);
        if (l.s.k !== 2 && d < 34) this.fx.beam(x, y, z, l.s.r >= 3 ? 2.6 : 1.1 + l.s.r * 0.35, 0.16, [c[0] * 0.9, c[1] * 0.9, c[2] * 0.9], foc ? 0.9 : 0.45);
      }
    }
    for (const b of boxes) {
      const d = Math.hypot(b.x - cam.x, b.z - cam.z); if (d > 140 && b.type !== 'capsule') continue;
      if (b.open) b.openT = Math.min(1, b.openT + dt * 3.2); const k = b.openT, e = 1 - (1 - k) * (1 - k), sy = Math.sin(b.yaw), cy = Math.cos(b.yaw), foc = b.id === focus;
      if (b.type === 'chest') {
        const n = b.vault ? 'vault' : 'chest', hum = b.open ? 0 : Math.max(0, Math.sin(shared.time * 3 + b.id)) * 0.012; this.inst[n]!.addMatrix(this.place(b.x, b.y, b.z, b.yaw)); this.inst[`${n}Lid`]!.addMatrix(this.place(b.x - sy * 0.31, b.y + 0.55 + hum, b.z - cy * 0.31, b.yaw, -e * 1.75));
        if (!b.open && d < 40) this.fx.dot(b.x + sy * 0.34, b.y + 0.45, b.z + cy * 0.34, 0.5 + Math.sin(shared.time * 3 + b.id) * 0.08, b.vault ? [0.6, 0.4, 1.3] : [0.35, 1.0, 0.95], foc ? 0.75 : 0.4);
      } else if (b.type === 'locker') { this.inst['locker']!.addMatrix(this.place(b.x, b.y, b.z, b.yaw)); const o = e * 0.62; this.inst['lockerDoor']!.addMatrix(this.place(b.x + sy * 0.27 + cy * o * 0.9, b.y, b.z + cy * 0.27 - sy * o * 0.9, b.yaw)); } else if (b.type === 'cache' || b.type === 'caravan') { if (!b.open || k < 1) { this.inst['cache']!.addMatrix(this.place(b.x, b.y, b.z, b.yaw, 0, 0, (b.type === 'caravan' ? 1.7 : 1) * (1 - e * 0.9))); this.fx.beam(b.x, b.y, b.z, b.type === 'caravan' ? 14 : 2.4, 0.3, [1.2, 0.8, 0.3], 0.6); } }
      else { this.inst['capsule']!.addMatrix(this.place(b.x, b.y, b.z, b.yaw, 0, 0, 1)); const falling = b.y > 0 && now - b.t < 0.4 && !b.open; if (falling) this.chute.addMatrix(this.place(b.x, b.y, b.z, b.yaw + Math.sin(shared.time) * 0.1, 0, Math.sin(shared.time * 1.3) * 0.05)); if (!b.open) this.fx.beam(b.x, b.y, b.z, 90, 0.9, [1.3, 0.85, 0.25], 0.55); }
    }
    for (const i of Object.values(this.inst)) i.end(); for (const a of this.ammo) a.end();
  }

  updateSkiff(p: SkiffPath | null, time: number): boolean {
    const on = !!p && time > p.t0 - 1 && time < p.t1 + 6; this.skiff.setEnabled(on); this.sails.setEnabled(on); if (!on || !p) return false;
    const k = (time - p.t0) / (p.t1 - p.t0), yaw = Math.atan2(p.x1 - p.x0, p.z1 - p.z0);
    this.skiff.position.set(p.x0 + (p.x1 - p.x0) * k, p.y + Math.sin(time * 0.9) * 0.25, p.z0 + (p.z1 - p.z0) * k); this.skiff.rotation.set(Math.sin(time * 0.7) * 0.012, yaw, Math.sin(time * 0.5) * 0.02);
    return true;
  }
  updateDrone(d: [number, number, number, number, number] | null, t: number): void {
    this.drone.setEnabled(!!d); if (!d) return; this.drone.position.set(d[0], d[1] + Math.sin(t * 2) * 0.15, d[2]); this.drone.rotation.set(0.08, d[3], Math.sin(t * 1.4) * 0.05);
    this.fx.dot(d[0], d[1] - 0.3, d[2], 1.8, [0.7, 0.45, 1.4], 0.35);
  }
}
