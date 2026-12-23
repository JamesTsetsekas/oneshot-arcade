import type { Scene } from '@babylonjs/core/scene';
import type { Mesh } from '@babylonjs/core/Meshes/mesh';
import type { ShaderMaterial } from '@babylonjs/core/Materials/shaderMaterial';
import type { BaseTexture } from '@babylonjs/core/Materials/Textures/baseTexture';
import { TAU, clamp, lerp } from '../core/math';
import type { DamageType } from '../content/stats';
import { RARITY_INFO } from '../content/items';
import type { World } from '../sim/world';
import type { SimEvent } from '../core/events';
import { MARK, Marks, Particles, SHAPE, Trails } from './fx';
import { Geo, MAT, rgb } from './geo';

type C3 = [number, number, number];
/** Meaning-carrying colours: friendly teal and gold, hostile ember, pale frost, violet blight, bone-white physical. */
export const HUE = {
  friend: [0.16, 0.85, 0.72] as C3, gold: [1, 0.62, 0.18] as C3, foe: [1, 0.2, 0.045] as C3, frost: [0.4, 0.75, 1] as C3, blight: [0.55, 0.16, 0.95] as C3, phys: [0.85, 0.85, 0.9] as C3, ember: [1, 0.36, 0.07] as C3, ash: [0.3, 0.28, 0.28] as C3, dust: [0.34, 0.3, 0.26] as C3, blood: [0.075, 0.005, 0.006] as C3, oil: [0.04, 0.035, 0.03] as C3, soul: [0.55, 1, 0.9] as C3,
};
const DMG: Record<DamageType, C3> = { physical: HUE.phys, ember: HUE.ember, frost: HUE.frost, blight: HUE.blight };
const FOE: Record<DamageType, C3> = { physical: [1, 0.24, 0.07], ember: HUE.foe, frost: [0.3, 0.62, 1], blight: [0.72, 0.16, 1] };
const colorblind = { on: false };
export const setColorblind = (v: boolean) => { colorblind.on = v; };
const teleColor = (t: DamageType, friendly: boolean): C3 => (friendly ? (t === 'ember' ? HUE.gold : HUE.friend) : colorblind.on && (t === 'physical' || t === 'ember') ? [1, 0.75, 0.02] : FOE[t]);
export interface DynLight { x: number; y: number; z: number; c: readonly number[]; radius: number; power: number; t: number; life: number }
const R = Math.random, rr = (a: number, b: number) => a + (b - a) * R();

/** Turns simulation state and events into light, debris and ground marks. Never feeds anything back. */
export class Effects {
  p: Particles; m: Marks; trails: Trails; lights: DynLight[] = []; gore = true; bolts: { x0: number; z0: number; x1: number; z1: number; t: number; c: C3 }[] = []; private loot: { mesh: Mesh; buf: Float32Array; n: number }[] = []; time = 0; private ambT = 0; flashes = true;
  constructor(scene: Scene, noise: BaseTexture, mat: ShaderMaterial) {
    this.p = new Particles(scene, noise); this.m = new Marks(scene, noise); this.trails = new Trails(scene);
    const make = (f: (g: Geo) => void) => { const g = new Geo(); f(g); const mesh = g.mesh('loot', scene), buf = new Float32Array(64 * 16); mesh.material = mat; mesh.alwaysSelectAsActiveMesh = true; mesh.doNotSyncBoundingInfo = true; mesh.thinInstanceSetBuffer('matrix', buf, 16, false); mesh.thinInstanceCount = 0; this.loot.push({ mesh, buf, n: 0 }); };
    const brass = { c: 0xe0a83c, m: MAT.metal, gloss: 1, glow: 0.12 }, steel = { c: 0xa8adb8, m: MAT.metal, gloss: 1 };
    make((g) => { for (let i = 0; i < 9; i++) g.cyl(Math.sin(i * 2.4) * 0.05 * i * 0.5, 0.02 + (i % 3) * 0.03, Math.cos(i * 2.4) * 0.05 * i * 0.5, 0.07, 0.07, 0.025, brass, 8, [i % 2 ? 0.2 : 0, 0, i % 3 ? 0.15 : 0]); });
    make((g) => { g.box(0, 0.12, 0, 0.42, 0.2, 0.32, { c: 0x6b4c30, m: MAT.cloth }, 0.85, 0.85); g.box(0, 0.16, 0, 0.07, 0.22, 0.36, brass); g.box(0.1, 0.3, 0, 0.07, 0.75, 0.03, steel, 0.4, 1, [0, 0], [0.5, 0.5, 0.9]); g.box(-0.02, 0.2, -0.1, 0.24, 0.05, 0.06, brass, 1, 1, [0, 0], [0.5, 0.5, 0.9]); });
    make((g) => { g.lathe(0, 0, 0, [[0.03, 0], [0.13, 0.05], [0.13, 0.16], [0.045, 0.24], [0.045, 0.32]], 9, { c: 0xd8302a, glow: 0.35, gloss: 1 }); g.cyl(0, 0.34, 0, 0.05, 0.05, 0.05, { c: 0x8a6a44 }, 6); });
    make((g) => { g.slab([[-0.12, 0], [0, -0.17], [0.12, 0], [0, 0.17]], 0.07, { c: 0x5ce6f0, glow: 0.7 }, 0, 0.25, 0, [0.3, 0, 0], 0.4); });
  }
  light(x: number, z: number, c: readonly number[], radius: number, power: number, life: number, y = 1) { this.lights.push({ x, y, z, c, radius, power: this.flashes ? power : power * 0.45, t: 0, life }); }
  /** Radial debris. */
  burst(x: number, y: number, z: number, n: number, c: C3, o: { sp?: number; up?: number; size?: number; life?: number; shape?: number; g?: number; add?: number; dir?: number; cone?: number; end?: number; drag?: number; stretch?: number; ground?: boolean; alpha?: number; spin?: number } = {}) {
    for (let i = 0; i < n; i++) { const a = o.dir === undefined ? R() * TAU : o.dir + (R() - 0.5) * (o.cone ?? 1), s = (o.sp ?? 4) * rr(0.35, 1.1), sz = (o.size ?? 0.08) * rr(0.6, 1.4); this.p.emit({ x: x + Math.sin(a) * 0.1, y: y + rr(-0.15, 0.15), z: z + Math.cos(a) * 0.1, vx: Math.sin(a) * s, vy: (o.up ?? 2.5) * rr(0.2, 1.1), vz: Math.cos(a) * s, size: sz, end: sz * (o.end ?? 0.3), life: (o.life ?? 0.5) * rr(0.6, 1.3), c, shape: o.shape ?? SHAPE.spark, g: o.g ?? 9, add: o.add ?? 1, drag: o.drag ?? 1.5, stretch: o.stretch ?? (o.shape === undefined || o.shape === SHAPE.spark ? 0.22 : 0), ground: o.ground ?? true, alpha: o.alpha ?? 1, spin: o.spin ?? 0 }); }
  }
  smoke(x: number, y: number, z: number, n: number, c: C3, size: number, life: number, alpha = 0.5, sp = 0.8, up = 0.6) { for (let i = 0; i < n; i++) { const a = R() * TAU; this.p.emit({ x: x + Math.sin(a) * size * 0.4, y, z: z + Math.cos(a) * size * 0.4, vx: Math.sin(a) * sp * R(), vy: up * rr(0.4, 1), vz: Math.cos(a) * sp * R(), size: size * rr(0.6, 1), end: size * rr(1.5, 2.2), life: life * rr(0.7, 1.2), c, shape: SHAPE.smoke, add: 0, alpha, drag: 1.4, spin: rr(-0.5, 0.5), fadeIn: 0.15 }); } }
  ring(x: number, z: number, r: number, c: C3, life = 0.35, alpha = 0.9) { this.p.emit({ x, y: 0.15, z, size: r * 0.3, end: r * 1.18, life, c, shape: SHAPE.ring, alpha: alpha * 0.0 }); this.rings.push({ x, z, r, c, t: 0, life, a: alpha }); }
  rings: { x: number; z: number; r: number; c: C3; t: number; life: number; a: number }[] = [];
  flames(x: number, z: number, r: number, n: number, life = 0.6, h = 1.6) { for (let i = 0; i < n; i++) { const a = R() * TAU, d = Math.sqrt(R()) * r; this.p.emit({ x: x + Math.sin(a) * d, y: 0.25, z: z + Math.cos(a) * d, vy: h * rr(0.6, 1.2), vx: Math.sin(a) * 0.5, vz: Math.cos(a) * 0.5, size: rr(0.25, 0.5), end: 0.08, life: life * rr(0.6, 1.2), c: [1, rr(0.25, 0.42), 0.05], shape: SHAPE.flame, alpha: 0.85, drag: 1 }); } }
  embers(x: number, y: number, z: number, n: number, r = 0.5) { for (let i = 0; i < n; i++) this.p.emit({ x: x + rr(-r, r), y: y + rr(0, 0.4), z: z + rr(-r, r), vx: rr(-0.4, 0.4), vy: rr(0.6, 1.8), vz: rr(-0.4, 0.4), size: rr(0.02, 0.045), end: 0.01, life: rr(0.7, 1.7), c: [1, 0.45, 0.1], shape: SHAPE.glow, g: -0.3 }); }

  /** Continuous visuals for everything currently alive in the simulation. */
  frame(w: World, dt: number, alpha: number, actors: Iterable<{ x: number; z: number; r: number; dead: boolean; hero: boolean; hide: boolean }>, lite: boolean) {
    this.time += dt; const m = this.m, t = this.time, P = this.p; m.begin(); P.update(dt); m.drawStains(dt);
    for (const a of actors) if (!a.hide) m.put(false, a.x, a.z, 0, a.r * 1.9, a.r * 1.9, MARK.shadow, [0, 0, 0], a.dead ? 0.4 : 0.8, 1, 3.2, 0, 0.02);
    this.rings = this.rings.filter((q) => (q.t += dt) < q.life); for (const q of this.rings) { const k = q.t / q.life, e = 1 - (1 - k) * (1 - k); m.put(true, q.x, q.z, 0, q.r * lerp(0.25, 1.05, e), q.r * lerp(0.25, 1.05, e), MARK.ring, q.c, q.a * (1 - k), 1, 0.12 * (1 - k * 0.6)); }
    for (const q of w.telegraphs) { const c = teleColor(q.type, q.friendly), k = q.dur > 0 ? clamp((q.t + alpha / 30) / q.dur, 0, 1) : 1, a = (q.friendly ? 0.5 : 0.95) * clamp(q.t * 9 + 0.25, 0, 1); if (q.shape === 'line') m.put(true, q.x + Math.sin(q.a) * q.len / 2, q.z + Math.cos(q.a) * q.len / 2, q.a, q.width / 2, q.len / 2, MARK.lane, c, a, k); else m.put(true, q.x, q.z, q.a, q.r, q.r, MARK.area, c, a, k, q.angle >= 359 ? 3.2 : (q.angle * Math.PI) / 360); }
    for (const q of w.pools) {
      if (q.t < 0) continue; const f = clamp(q.t * 5, 0, 1) * clamp((q.dur - q.t) * 2, 0, 1), c = q.friendly ? (q.type === 'blight' ? [0.42, 0.75, 0.16] as C3 : HUE.gold) : FOE[q.type];
      if (q.look.startsWith('quad:')) { m.put(false, q.x, q.z, Number(q.look.slice(5)), q.r, q.r, MARK.pool, c, f, 1, Math.PI / 4); if (R() < 0.7) { const a = Number(q.look.slice(5)) + rr(-0.75, 0.75), d = rr(2, q.r); this.smoke(q.x + Math.sin(a) * d, 0.2, q.z + Math.cos(a) * d, 1, [0.25, 0.07, 0.4], 0.8, 1.1, 0.35); } continue; }
      m.put(false, q.x, q.z, q.id, q.r, q.r, MARK.pool, c, 0.9 * f, 1, 3.2, q.id);
      const n = dt * (q.type === 'ember' ? 14 : 8) * q.r; if (R() < n) { const a = R() * TAU, d = Math.sqrt(R()) * q.r * 0.9, x = q.x + Math.sin(a) * d, z = q.z + Math.cos(a) * d; if (q.type === 'ember') { this.flames(x, z, 0.1, 1, 0.5, 1.1); if (R() < 0.3) this.embers(x, 0.2, z, 1, 0.1); } else this.p.emit({ x, y: 0.1, z, vy: rr(0.3, 0.9), size: rr(0.05, 0.13), end: 0.02, life: rr(0.5, 1), c, shape: SHAPE.glow, alpha: 0.8 }); if (q.look === 'smoke' && R() < 0.5) this.smoke(x, 0.4, z, 1, [0.3, 0.12, 0.08], 0.9, 1.3, 0.4); }
    }
    for (const q of w.traps) { const arm = q.t >= q.arm, a = arm ? 0.55 + 0.25 * Math.sin(t * 6) : 0.3; m.put(true, q.x, q.z, t * 0.6, 0.5, 0.5, MARK.select, HUE.friend, a + 0.2); m.put(false, q.x, q.z, 0, q.r, q.r, MARK.ring, HUE.friend, arm ? 0.16 : 0.06, 1, 0.012); for (let i = 0; i < 5; i++) { const b = (i / 5) * TAU + q.id, o = arm ? 0.24 : 0.1; P.now(q.x + Math.sin(b) * o, 0.14, q.z + Math.cos(b) * o, Math.sin(b) * 0.7, 0.7, Math.cos(b) * 0.7, 0.05, 2.4, SHAPE.flake, [0.2, 0.42, 0.2], 0, 1); } P.now(q.x, 0.2, q.z, 0, 0, 0, 0.22, 0, SHAPE.glow, [0.5, 0.95, 0.3], 1, a); }
    for (const q of w.standards) { const f = clamp(q.t * 3, 0, 1) * clamp((q.dur - q.t) * 2, 0, 1); m.put(true, q.x, q.z, 0, q.r, q.r, MARK.ring, HUE.gold, 0.6 * f, 1, 0.025); m.put(false, q.x, q.z, 0, q.r, q.r, MARK.pool, HUE.gold, 0.16 * f, 1, 3.2, 3); for (let y = 0; y < 6; y++) P.now(q.x, 0.25 + y * 0.42, q.z, 0, 1, 0, 0.055, 4.4, SHAPE.flake, [0.32, 0.22, 0.12], 0, f); for (let y = 0; y < 5; y++) { const o = Math.sin(t * 3 - y * 0.8) * 0.06; P.now(q.x + 0.28 + o, 2.45 - y * 0.24, q.z - 0.28 - o, 0, 0, 0, 0.32, 0, SHAPE.flake, y === 2 ? [0.95, 0.6, 0.2] : [0.5, 0.09, 0.05], 0, f * 0.95); } if (R() < dt * 20) this.embers(q.x, 2.4, q.z, 1, 0.2); if (R() < dt * 9) { const a = R() * TAU; this.flames(q.x + Math.sin(a) * q.r, q.z + Math.cos(a) * q.r, 0.1, 1, 0.6, 1); } }
    for (const q of w.blasts) if (q.friendly && q.look === 'ring' && q.t < q.dur) { const k = q.t / q.dur; for (let i = 0; i < 3; i++) { const a = R() * TAU, d = q.r * lerp(1, 0.25, k); this.p.emit({ x: q.x + Math.sin(a) * d, y: 0.2, z: q.z + Math.cos(a) * d, vx: -Math.sin(a) * 5, vz: -Math.cos(a) * 5, vy: 0.6, size: 0.09, end: 0.03, life: 0.28, c: HUE.gold, shape: SHAPE.glow }); } }
    for (const q of w.projectiles) this.shot(q, lerp(q.px, q.x, alpha), lerp(q.pz, q.z, alpha), dt);
    for (const b of this.bolts) { b.t += dt; const k = 1 - b.t / 0.32, dx = b.x1 - b.x0, dz = b.z1 - b.z0, l = Math.hypot(dx, dz) || 1, n = Math.ceil(l / 0.26), ext = clamp(b.t / 0.07, 0, 1); for (let i = 0; i < n * ext; i++) P.now(b.x0 + (dx * i) / n, 1.05 + Math.sin(i * 0.5 + b.t * 40) * 0.05 * k, b.z0 + (dz * i) / n, dx / l, i % 2 ? 0.5 : -0.5, dz / l, 0.07, 0.7, SHAPE.flake, i % 2 ? [0.5, 0.48, 0.46] : [0.3, 0.28, 0.28], 0, clamp(k * 3, 0, 1)); P.now(b.x0 + dx * ext, 1.05, b.z0 + dz * ext, dx / l, 0, dz / l, 0.3, 0.8, SHAPE.spark, b.c, 1, k); } this.bolts = this.bolts.filter((b) => b.t < 0.32);
    this.boss(w, dt); this.pickups(w, t); this.objects(w, dt, t); if (!lite) this.ambient(w, dt);
    for (const l of this.lights) l.t += dt; this.lights = this.lights.filter((l) => l.t < l.life);
    m.end(); P.flush(); this.trails.update(dt);
  }
  private shot(q: World['projectiles'][number], x: number, z: number, dt: number) {
    const sp = Math.hypot(q.vx, q.vz) || 1, dx = q.vx / sp, dz = q.vz / sp, P = this.p, foe = !q.friendly, y = 1.05, c = foe ? FOE[q.type] : q.look === 'arrow' || q.look === 'splinter' ? [0.75, 0.95, 0.9] as C3 : HUE.soul;
    switch (q.look) {
      case 'wave': { for (let i = -3; i <= 3; i++) { const o = i * 0.28; P.now(x + dz * o - dx * Math.abs(i) * 0.12, 0.35, z - dx * o - dz * Math.abs(i) * 0.12, dx, 0.35, dz, 0.24, 1.2, SHAPE.spark, [0.9, 0.75, 0.5], 1, 0.75); } if (R() < 0.8) this.smoke(x, 0.2, z, 1, HUE.dust, 0.5, 0.5, 0.4); this.m.put(true, x, z, Math.atan2(dx, dz), 1.1, 0.35, MARK.scorch, [0.8, 0.6, 0.35], 0.4); break; }
      case 'ghost': { P.now(x, y, z, dx, 0, dz, 0.2, 7, SHAPE.spark, HUE.soul, 1, 1); P.now(x, y, z, 0, 0, 0, 0.55, 0, SHAPE.glow, HUE.soul, 1, 0.8); for (let i = 0; i < 2; i++) this.p.emit({ x: x - dx * R() * 1.2, y: y + rr(-0.1, 0.1), z: z - dz * R() * 1.2, vx: dz * rr(-0.8, 0.8), vz: -dx * rr(-0.8, 0.8), vy: rr(-0.2, 0.4), size: 0.16, end: 0.02, life: 0.45, c: HUE.soul, shape: SHAPE.glow, alpha: 0.7 }); break; }
      case 'ink': case 'star': case 'mirror': { P.now(x, y, z, 0, 0, 0, 0.5, 0, SHAPE.glow, c, 1, 0.9); P.now(x, y, z, dx, 0, dz, 0.2, 1.2, SHAPE.flake, q.look === 'ink' ? [0.1, 0.02, 0.18] : [0.85, 0.95, 1], 0, 1, 0); P.now(x, y, z, 0, 0, 0, 0.17, 0, SHAPE.glow, [1, 0.9, 1], 1, 1); if (R() < dt * 60) this.p.emit({ x, y, z, vx: rr(-0.4, 0.4), vz: rr(-0.4, 0.4), vy: rr(-0.3, 0.5), size: 0.15, end: 0.02, life: 0.4, c, shape: SHAPE.glow, alpha: 0.8 }); break; }
      default: { P.now(x - dx * 0.3, y, z - dz * 0.3, dx, 0, dz, 0.035, 11, SHAPE.flake, foe ? [0.28, 0.1, 0.05] : [0.42, 0.36, 0.28], 0, 1); P.now(x, y, z, dx, 0, dz, foe ? 0.12 : 0.085, foe ? 5 : 9, SHAPE.spark, c, 1, 0.95); if (foe) P.now(x, y, z, 0, 0, 0, 0.3, 0, SHAPE.glow, c, 1, 0.8); if (q.trace) P.now(x, y, z, 0, 0, 0, 0.26, 0, SHAPE.glow, HUE.friend, 1, 0.9); }
    }
    if (foe) this.m.put(true, x, z, Math.atan2(dx, dz), q.w + 0.12, 0.5, MARK.shadow, [c[0] * 0.8, c[1] * 0.8, c[2] * 0.8], 0.5);
  }
  private boss(w: World, dt: number) {
    const a = w.bossActive, ar = w.plan.arena; if (!a || a.dead || !a.boss || !ar) return; const b = a.boss;
    if (b.beam > 0) for (let i = 0; i < b.beams; i++) { const an = b.beamA + (i / b.beams) * TAU, s = Math.sin(an), c = Math.cos(an), L = ar.r - 1; this.m.put(true, a.x + s * (1.6 + L / 2), a.z + c * (1.6 + L / 2), an, 0.62, L / 2, MARK.beam, HUE.foe, 1); for (let k = 1; k <= 5; k++) this.p.now(a.x + s * (1.5 + (L * k) / 5.4), 0.7, a.z + c * (1.5 + (L * k) / 5.4), s, 0, c, 0.42, 2.6, SHAPE.spark, [1, 0.42, 0.12], 1, 0.75); if (R() < dt * 40) { const d = rr(2, L); this.embers(a.x + s * d, 0.1, a.z + c * d, 1, 0.2); } if (this.lights.length < 9 && R() < 0.3) this.light(a.x + s * 6, a.z + c * 6, HUE.ember, 6, 1.2, 0.12, 0.8); }
    if (b.race > 0) { const k = b.race; if (R() < dt * 60 * (0.3 + k)) { const an = R() * TAU, d = rr(8, 13); this.p.emit({ x: a.x + Math.sin(an) * d, y: rr(0.2, 2.5), z: a.z + Math.cos(an) * d, vx: -Math.sin(an) * d * 1.1, vz: -Math.cos(an) * d * 1.1, vy: 1.2, size: 0.12, end: 0.04, life: 0.85, c: HUE.gold, shape: SHAPE.spark, stretch: 0.12 }); } }
    if (a.def!.id === 'engine') { const f = b.broken > 0 ? 0.4 : 1; this.p.now(a.x, 3.1, a.z, 0, 0, 0, 1.9 + 0.15 * Math.sin(this.time * 5), 0, SHAPE.glow, a.untargetable ? HUE.frost : [1, 0.5, 0.16], 1, 0.5 * f); if (a.untargetable) for (const id of b.conduits) { const q = w.byId.get(id); if (!q || q.dead) continue; const n = 9; for (let i = 0; i < n; i++) { const k = (i / n + this.time * 0.35) % 1; this.p.now(lerp(q.x, a.x, k), 1.2 + 1.9 * k + Math.sin(k * 3.14) * 0.9, lerp(q.z, a.z, k), a.x - q.x, 1.5, a.z - q.z, 0.1, 0.16, SHAPE.spark, HUE.frost, 1, 0.9); } } }
  }
  private pickups(w: World, t: number) {
    for (const l of this.loot) l.n = 0; const put = (k: number, x: number, y: number, z: number, rot: number, s: number) => { const l = this.loot[k]!; if (l.n >= 64) return; const o = l.n++ * 16, b = l.buf, c = Math.cos(rot) * s, q = Math.sin(rot) * s; b.fill(0, o, o + 16); b[o] = c; b[o + 2] = -q; b[o + 5] = s; b[o + 8] = q; b[o + 10] = c; b[o + 12] = x; b[o + 13] = y; b[o + 14] = z; b[o + 15] = 1; };
    for (const k of w.pickups) {
      if (Math.abs(k.x - w.player.x) > 22 || Math.abs(k.z - w.player.z) > 22) continue; const f = clamp(k.t / 0.42, 0, 1), x = lerp(k.ox, k.x, f), z = lerp(k.oz, k.z, f), y = Math.sin(f * Math.PI) * 1.3;
      if (k.kind === 'gold') { put(0, x, y, z, k.id, 1); this.p.now(x, y + 0.12, z, 0, 0, 0, 0.3, 0, SHAPE.glow, HUE.gold, 1, 0.35 + 0.15 * Math.sin(t * 5 + k.id)); }
      else if (k.kind === 'item') { const ri = RARITY_INFO[k.item!.rarity], c = rgb(parseInt(ri.color.slice(1), 16)); put(1, x, y, z, k.id * 1.7, 1.15); const rk = { worn: 0, tempered: 1, inscribed: 2, relic: 3 }[k.item!.rarity] ?? 0; if (rk && f >= 1) { const h = [0, 0.7, 1.5, 2.6][rk]!; this.p.now(x, h, z, 0, 1, 0, 0.16 + rk * 0.05, h * 4.2, SHAPE.spark, c, 1, 0.5 + 0.12 * Math.sin(t * 3)); this.p.now(x, 0.15, z, 0, 0, 0, 0.55 + rk * 0.12, 0, SHAPE.glow, c, 1, 0.5); if (rk === 3 && R() < 0.12) this.p.emit({ x: x + rr(-0.3, 0.3), y: 0.1, z: z + rr(-0.3, 0.3), vy: rr(1, 2.4), size: 0.06, end: 0.01, life: 1, c, shape: SHAPE.glow }); } }
      else if (k.kind === 'glyph') { put(3, x, y + 0.08 * Math.sin(t * 3), z, t * 2, 1); this.p.now(x, 0.3, z, 0, 0, 0, 0.45, 0, SHAPE.glow, HUE.friend, 1, 0.5); }
      else if (k.kind === 'dust') { put(3, x, y, z, t, 0.6); this.p.now(x, 0.2, z, 0, 0, 0, 0.3, 0, SHAPE.glow, [0.6, 0.75, 1], 1, 0.5); }
      else if (k.kind === 'potion') { put(2, x, y, z, k.id, 1.2); this.p.now(x, 0.2, z, 0, 0, 0, 0.3, 0, SHAPE.glow, [1, 0.2, 0.15], 1, 0.4); }
      else { this.p.now(x, 0.45 + 0.08 * Math.sin(t * 4) + y, z, 0, 0, 0, 0.42, 0, SHAPE.glow, [1, 0.1, 0.08], 1, 0.9); this.p.now(x, 0.45 + 0.08 * Math.sin(t * 4) + y, z, 0, 0, 0, 0.16, 0, SHAPE.glow, [1, 0.6, 0.5], 1, 1); }
    }
    for (const l of this.loot) { l.mesh.thinInstanceCount = l.n; l.mesh.isVisible = l.n > 0; if (l.n) l.mesh.thinInstanceBufferUpdated('matrix'); }
  }
  private objects(w: World, dt: number, t: number) {
    const p = w.player; for (const o of w.objects) {
      const d = Math.abs(o.x - p.x) + Math.abs(o.z - p.z); if (d > 26) continue; const ty = o.plan.type;
      if (ty === 'waypoint' && w.char.waypoints.includes(o.plan.wp!)) { if (R() < dt * 7) { const a = R() * TAU; this.p.emit({ x: o.x + Math.sin(a) * 1.1, y: 0.1, z: o.z + Math.cos(a) * 1.1, vy: rr(0.5, 1.3), size: 0.07, end: 0.01, life: 1.5, c: HUE.soul, shape: SHAPE.glow }); } }
      else if (o.id === 'townPortal') { this.p.now(o.x, 1.35, o.z, 0, 0, 0, 1.25 + 0.06 * Math.sin(t * 4), 0, SHAPE.glow, HUE.friend, 1, 0.8); if (R() < dt * 25) { const a = R() * TAU; this.p.emit({ x: o.x + Math.sin(a) * 0.8, y: rr(0.4, 2.3), z: o.z + Math.cos(a) * 0.3, vy: 0.4, size: 0.08, end: 0.01, life: 0.8, c: HUE.soul, shape: SHAPE.glow }); } }
      else if (o.id === 'echo') { this.p.now(o.x, 1.1, o.z, 0, 0, 0, 1, 0, SHAPE.glow, HUE.soul, 1, 0.55); if (R() < dt * 14) this.smoke(o.x, 0.4, o.z, 1, [0.2, 0.42, 0.4], 0.5, 1.1, 0.4, 0.4, 1.1); }
      else if (ty === 'shrine' && o.state === 'idle') { if (R() < dt * 8) this.embers(o.x, 1.5, o.z, 1, 0.25); }
      else if (ty === 'brazier' && o.state === 'fuse') { if (R() < 0.8) this.burst(o.x, 1.1, o.z, 1, HUE.gold, { sp: 1.5, up: 4, life: 0.4, size: 0.05 }); }
      else if (ty === 'seal' && o.state === 'done') { if (R() < dt * 26) this.embers(o.x + rr(-2, 2), 0.2, o.z, 1, 0.2); }
    }
    if (w.gateT > 0) { const k = w.gateT; void k; this.m.put(true, p.x, p.z, t * 1.4, 1.5, 1.5, MARK.select, HUE.friend, 0.9); if (R() < 0.7) { const a = R() * TAU; this.p.emit({ x: p.x + Math.sin(a) * 1.2, y: 0.1, z: p.z + Math.cos(a) * 1.2, vy: 2.4, vx: -Math.sin(a), vz: -Math.cos(a), size: 0.09, end: 0.02, life: 0.7, c: HUE.friend, shape: SHAPE.glow }); } }
    // status dressing
    for (const a of [...w.actors, p]) { if (a.dead || Math.abs(a.x - p.x) > 18 || Math.abs(a.z - p.z) > 18) continue; const h = a.height * a.scale; for (const s of a.statuses) { if (s.id === 'burn' && R() < dt * 14) this.p.emit({ x: a.x + rr(-0.3, 0.3), y: rr(0.2, h * 0.8), z: a.z + rr(-0.3, 0.3), vy: 1.3, size: rr(0.12, 0.24), end: 0.03, life: 0.4, c: [1, 0.38, 0.06], shape: SHAPE.flame, alpha: 0.8 }); else if (s.id === 'poison' && R() < dt * 7) this.p.emit({ x: a.x + rr(-0.3, 0.3), y: rr(0.4, h), z: a.z + rr(-0.3, 0.3), vy: 0.6, size: 0.09, end: 0.02, life: 0.7, c: HUE.blight, shape: SHAPE.glow }); else if ((s.id === 'chill' || s.id === 'frozen') && R() < dt * 7) this.p.emit({ x: a.x + rr(-0.4, 0.4), y: rr(0.2, h), z: a.z + rr(-0.4, 0.4), vy: -0.3, size: 0.06, end: 0.02, life: 0.8, c: HUE.frost, shape: SHAPE.flake, spin: 2 }); else if (s.id === 'root') this.m.put(true, a.x, a.z, 1, a.radius * 2, a.radius * 2, MARK.scorch, [0.2, 0.5, 0.15], 0.55, 1, 3.2, 2); else if (s.id === 'stun' || s.id === 'stagger') for (let i = 0; i < 3; i++) { const q = t * 5 + (i * TAU) / 3; this.p.now(a.x + Math.sin(q) * 0.32, h + 0.18, a.z + Math.cos(q) * 0.32, 0, 0, 0, 0.09, 0, SHAPE.glow, [1, 0.9, 0.4], 1, 1); } }
      if (a.marks > 0) for (let i = 0; i < a.marks; i++) { const q = -t * 1.8 + (i * TAU) / Math.max(1, a.marks); this.p.now(a.x + Math.sin(q) * (a.radius * a.scale + 0.35), h * 0.6, a.z + Math.cos(q) * (a.radius * a.scale + 0.35), 0, 1, 0, 0.09, 1.2, SHAPE.flake, HUE.soul, 0.7, 1); }
      if (a.ward > 0) { this.p.now(a.x, h * 0.5, a.z, 0, 0, 0, h * 0.85 + a.radius, 0, SHAPE.ring, HUE.blight, 1, 0.2 + 0.05 * Math.sin(t * 5)); }
      if (a.mirror > 0) { this.p.now(a.x, h * 0.5, a.z, 0, 0, 0, h * 0.75 + a.radius, 0, SHAPE.ring, [0.9, 0.95, 1], 1, 0.7 + 0.2 * Math.sin(t * 12)); }
      if (a.elite && a.kind === 'enemy' && (w.plan.theme !== 'archive' || w.explored[Math.floor(a.z) * w.plan.w + Math.floor(a.x)])) { const c = a.elite.template === 'revenant' ? HUE.blight : a.elite.template === 'warlord' ? HUE.foe : HUE.gold; this.m.put(true, a.x, a.z, t * 0.7, a.radius * a.scale * 1.7 + 0.2, a.radius * a.scale * 1.7 + 0.2, MARK.select, c, 0.55); }
    }
    if (w.hasBuff('guard')) this.p.now(p.x, 1, p.z, 0, 0, 0, 1.2, 0, SHAPE.ring, HUE.gold, 1, 0.45 + 0.1 * Math.sin(t * 7)); if (w.hasBuff('furnace') && R() < dt * 26) { this.flames(p.x, p.z, 0.35, 1, 0.45, 1.6); } if (w.hasBuff('mothcloak') && R() < dt * 30) this.p.emit({ x: p.x + rr(-0.4, 0.4), y: rr(0.2, 1.7), z: p.z + rr(-0.4, 0.4), vx: rr(-1, 1), vy: rr(0, 1), vz: rr(-1, 1), size: 0.09, end: 0.03, life: 0.6, c: [0.5, 0.55, 0.6], add: 0.3, shape: SHAPE.flake, spin: 6 });
  }
  private ambient(w: World, dt: number) { // drifting ash; the sky is still falling, slowly
    const p = w.player, amt = w.plan.theme === 'march' ? 26 : w.plan.theme === 'refuge' ? 16 : 6; this.ambT += dt * amt; while (this.ambT > 1) { this.ambT--; this.p.emit({ x: p.x + rr(-15, 15), y: rr(3, 7), z: p.z + rr(-15, 15), vx: rr(0.2, 0.9), vy: rr(-0.8, -0.35), vz: rr(-0.3, 0.3), size: rr(0.018, 0.045), life: rr(5, 8), c: [0.42, 0.4, 0.4], shape: SHAPE.flake, add: 0.15, alpha: 0.65, spin: rr(-2, 2), fadeIn: 0.12 }); }
    if (w.plan.id === 'refuge') for (let i = 0; i < 2; i++) if (R() < dt * 17) { const a = R() * TAU, d = Math.sqrt(R()) * 0.75; this.p.emit({ x: 26 + Math.sin(a) * d, y: 0.55, z: 26 + Math.cos(a) * d, vx: -Math.sin(a) * d * 0.7, vz: -Math.cos(a) * d * 0.7, vy: rr(1.6, 2.7), size: rr(0.6, 1.0), end: 0.2, life: rr(0.5, 0.95), c: [1, rr(0.2, 0.36), 0.03], shape: SHAPE.flame, alpha: 0.75, add: 0.25 }); if (R() < 0.12) this.embers(26, 1.6, 26, 1, 0.5); }
    for (const l of w.plan.lights) if (l.flicker > 0.15 && l.r > l.b && Math.abs(l.x - p.x) < 17 && Math.abs(l.z - p.z) < 17) { if (R() < dt * 9) this.p.emit({ x: l.x + rr(-0.12, 0.12), y: l.y - 0.18, z: l.z + rr(-0.12, 0.12), vy: rr(0.7, 1.3), size: rr(0.13, 0.26) * Math.min(1.6, l.power + 0.3), end: 0.04, life: rr(0.35, 0.65), c: [1, rr(0.3, 0.42), 0.06], shape: SHAPE.flame, alpha: 0.9 }); if (R() < dt * 1.6) this.embers(l.x, l.y, l.z, 1, 0.15); }
  }

  /** One-shot reactions. */
  event(e: SimEvent, w: World) {
    switch (e.e) {
      case 'hit': {
        if (e.dot) { if (R() < 0.5) this.burst(e.x, e.h * 0.6, e.z, 1, DMG[e.type], { sp: 1, up: 1.5, life: 0.3 }); break; }
        const c = DMG[e.type], n = (e.crit ? 15 : 7) + (e.heavy ? 6 : 0), a = w.byId.get(e.id), fam = a?.def?.family; this.burst(e.x, e.h * 0.6, e.z, n, e.toPlayer ? HUE.foe : e.type === 'physical' ? [1, 0.8, 0.5] : c, { dir: e.dir, cone: 1.5, sp: e.crit ? 8 : 5.5, up: 2.6, size: 0.075, life: 0.32 });
        this.p.emit({ x: e.x, y: e.h * 0.6, z: e.z, size: e.crit ? 0.95 : 0.55, end: 0.1, life: 0.12, c: e.crit ? [1, 0.85, 0.5] : c, shape: SHAPE.glow, alpha: 0.9 });
        if (this.gore && !e.toPlayer && fam && fam !== 'machine') { this.burst(e.x, e.h * 0.6, e.z, e.crit ? 7 : 3, HUE.blood, { dir: e.dir, cone: 1.2, sp: 4, up: 2.4, size: 0.055, shape: SHAPE.flake, add: 0, life: 0.55, stretch: 0 }); if (R() < 0.35) this.m.stain(e.x + Math.sin(e.dir) * rr(0.3, 1), e.z + Math.cos(e.dir) * rr(0.3, 1), rr(0.25, 0.5), HUE.blood, 0.75, 14); }
        if (e.heavy || e.crit) this.light(e.x, e.z, c, 4, 1.6, 0.14); break;
      }
      case 'block': this.burst(e.x, 1.1, e.z, 9, [1, 0.9, 0.6], { sp: 6, life: 0.25 }); this.p.emit({ x: e.x, y: 1.1, z: e.z, size: 0.5, end: 1, life: 0.16, c: [1, 0.9, 0.7], shape: SHAPE.ring }); break;
      case 'heal': if (e.amount > 3) for (let i = 0; i < 6; i++) this.p.emit({ x: e.x + rr(-0.4, 0.4), y: rr(0.2, 1), z: e.z + rr(-0.4, 0.4), vy: rr(1, 2), size: 0.08, end: 0.02, life: 0.8, c: [0.35, 1, 0.45], shape: SHAPE.glow }); break;
      case 'kill': {
        const mach = e.family === 'machine', beast = e.family === 'beast'; this.smoke(e.x, 0.5, e.z, 5, mach ? [0.12, 0.1, 0.1] : HUE.ash, 0.7, 0.9, 0.5); this.burst(e.x, 0.8, e.z, mach ? 14 : 9, mach ? HUE.gold : [0.5, 0.46, 0.42], { dir: e.dir, cone: 2.4, sp: 5, up: 4, shape: SHAPE.flake, add: mach ? 0.8 : 0, size: 0.09, stretch: 0, life: 0.9, spin: 8 });
        this.m.stain(e.x + Math.sin(e.dir) * 0.4, e.z + Math.cos(e.dir) * 0.4, rr(0.7, 1.1), mach ? HUE.oil : this.gore ? (beast ? [0.06, 0.016, 0.006] : HUE.blood) : HUE.oil, 0.8, 22); this.embers(e.x, 0.6, e.z, 6); if (e.elite) { this.ring(e.x, e.z, 3.2, HUE.gold, 0.5); this.light(e.x, e.z, HUE.gold, 8, 3, 0.4); this.burst(e.x, 1, e.z, 26, HUE.gold, { sp: 8, up: 5, life: 0.8 }); } break;
      }
      case 'swing': {
        if (!e.radius) break; const fire = e.skill === 'brandArc' || w.hasBuff('furnace'), n = fire ? 26 : 8, h = (e.angle * Math.PI) / 360; for (let i = 0; i < n; i++) { const a = e.a + rr(-h, h), d = e.radius * rr(0.6, 1); if (fire) this.p.emit({ x: e.x + Math.sin(a) * d, y: rr(0.4, 1.1), z: e.z + Math.cos(a) * d, vx: Math.sin(a) * 2.5, vz: Math.cos(a) * 2.5, vy: rr(0.5, 1.6), size: rr(0.25, 0.5), end: 0.06, life: rr(0.25, 0.5), c: [1, rr(0.28, 0.45), 0.05], shape: SHAPE.flame }); else this.p.emit({ x: e.x + Math.sin(a) * d, y: 0.15, z: e.z + Math.cos(a) * d, vx: Math.sin(a) * 1.5, vz: Math.cos(a) * 1.5, vy: 0.6, size: 0.22, end: 0.5, life: 0.4, c: HUE.dust, shape: SHAPE.smoke, add: 0, alpha: 0.35 }); }
        if (fire) { this.light(e.x + Math.sin(e.a) * 1.6, e.z + Math.cos(e.a) * 1.6, HUE.ember, 8, 3.2, 0.3); this.arcs.push({ x: e.x, z: e.z, a: e.a, r: e.radius, h, t: 0, c: HUE.ember }); this.m.stain(e.x + Math.sin(e.a) * 1.7, e.z + Math.cos(e.a) * 1.7, 1.5, [0.02, 0.015, 0.012], 0.55, 7, MARK.scorch); } else this.arcs.push({ x: e.x, z: e.z, a: e.a, r: e.radius, h, t: 0, c: [0.8, 0.78, 0.72] });
        if (e.combo === 2) { const x = e.x + Math.sin(e.a) * 1.7, z = e.z + Math.cos(e.a) * 1.7; this.ring(x, z, 1.9, [0.95, 0.8, 0.55], 0.3); this.smoke(x, 0.2, z, 6, HUE.dust, 0.6, 0.7, 0.45, 2); } break;
      }
      case 'cast': break;
      case 'enemyCue': if (e.heavy) { const a = w.byId.get(e.id); this.p.emit({ x: e.x, y: (a?.height ?? 1.8) * (a?.scale ?? 1) + 0.4, z: e.z, size: 0.6, end: 0.1, life: 0.35, c: HUE.foe, shape: SHAPE.glow }); } break;
      case 'enemyStrike': { const c = e.type === 'physical' ? [0.9, 0.5, 0.35] as C3 : FOE[e.type]; if (e.shape === 'circle') { this.ring(e.x, e.z, e.radius, c, 0.32); this.smoke(e.x, 0.2, e.z, 8, HUE.dust, 0.8, 0.8, 0.5, 3); this.burst(e.x, 0.3, e.z, 14, e.type === 'physical' ? [0.4, 0.36, 0.32] : c, { sp: 6, up: 4.5, shape: SHAPE.flake, add: e.type === 'physical' ? 0 : 1, stretch: 0, life: 0.6 }); this.m.stain(e.x, e.z, e.radius * 0.7, [0.03, 0.025, 0.02], 0.5, 9, MARK.scorch); if (e.type === 'ember') { this.flames(e.x, e.z, e.radius * 0.9, 24, 0.6, 2.2); this.light(e.x, e.z, HUE.ember, 11, 4, 0.4); } } else if (e.shape === 'arc') this.arcs.push({ x: e.x, z: e.z, a: e.a, r: e.radius, h: (e.angle * Math.PI) / 360, t: 0, c }); else if (e.shape === 'line') { const n = Math.ceil(e.radius * 1.6); for (let i = 1; i <= n; i++) { const d = (i / n) * e.radius; this.burst(e.x + Math.sin(e.a) * d, 0.2, e.z + Math.cos(e.a) * d, 2, c, { sp: 2, up: 3.4, life: 0.35 }); } this.smoke(e.x + Math.sin(e.a) * e.radius * 0.6, 0.2, e.z + Math.cos(e.a) * e.radius * 0.6, 5, HUE.dust, 0.7, 0.6, 0.4, 2); } break; }
      case 'blast': this.blast(e.x, e.z, e.r, e.type, e.look); break;
      case 'impact': { const c = e.look === 'ink' || e.look === 'star' || e.look === 'soot' || e.look === 'mirror' ? FOE[e.type] : HUE.soul; this.burst(e.x, 1, e.z, e.look === 'ghost' ? 14 : 6, c, { sp: 3.5, up: 2, life: 0.3 }); this.p.emit({ x: e.x, y: 1, z: e.z, size: 0.45, end: 0.1, life: 0.12, c, shape: SHAPE.glow }); break; }
      case 'chain': this.bolts.push({ x0: e.x0, z0: e.z0, x1: e.x1, z1: e.z1, t: 0, c: e.friendly ? HUE.gold : HUE.foe }); break;
      case 'detonate': this.ring(e.x, e.z, 1.4 + e.marks * 0.3, HUE.soul, 0.35); this.burst(e.x, 1, e.z, 10 + e.marks * 6, HUE.soul, { sp: 7, up: 3, life: 0.45 }); this.light(e.x, e.z, HUE.soul, 6, 2 + e.marks, 0.25); break;
      case 'loot': if (e.rarity === 'relic') { const c = rgb(parseInt(RARITY_INFO.relic.color.slice(1), 16)); this.ring(e.x, e.z, 4, c, 0.8); this.light(e.x, e.z, c, 9, 4, 0.9); this.burst(e.x, 0.6, e.z, 40, c, { sp: 5, up: 7, life: 1.2 }); } break;
      case 'levelUp': { const p = w.player; this.ring(p.x, p.z, 5, HUE.gold, 0.8); this.ring(p.x, p.z, 3, HUE.friend, 0.6); this.light(p.x, p.z, HUE.gold, 12, 4, 1.1); for (let i = 0; i < 50; i++) { const a = R() * TAU, d = rr(0.4, 1.3); this.p.emit({ x: p.x + Math.sin(a) * d, y: rr(0, 0.5), z: p.z + Math.cos(a) * d, vy: rr(2, 5.5), size: 0.09, end: 0.02, life: rr(0.6, 1.4), c: i % 3 ? HUE.gold : HUE.soul, shape: SHAPE.spark, stretch: 0.3, drag: 0.8 }); } break; }
      case 'evade': this.smoke(e.x, 0.25, e.z, 6, HUE.dust, 0.55, 0.6, 0.5, 1.5); this.burst(e.x, 0.6, e.z, 8, HUE.friend, { dir: e.a + Math.PI, cone: 0.9, sp: 4, up: 1, life: 0.3 }); break;
      case 'potion': { const p = w.player, c: C3 = e.potion === 'focus' ? [0.25, 0.5, 1] : e.potion === 'health' ? [1, 0.15, 0.12] : HUE.gold; for (let i = 0; i < 16; i++) { const a = R() * TAU; this.p.emit({ x: p.x + Math.sin(a) * 0.5, y: 0.2, z: p.z + Math.cos(a) * 0.5, vy: rr(1, 3), size: 0.12, end: 0.02, life: 0.7, c, shape: SHAPE.glow }); } this.light(p.x, p.z, c, 5, 1.6, 0.4); break; }
      case 'object': {
        if (e.type === 'urn') { this.burst(e.x, 0.4, e.z, 14, [0.5, 0.38, 0.27], { shape: SHAPE.flake, add: 0, sp: 3.5, up: 3.5, stretch: 0, size: 0.1, life: 0.8, spin: 9 }); this.smoke(e.x, 0.3, e.z, 4, HUE.ash, 0.5, 0.8, 0.5); } else if (e.type === 'barricade') { this.burst(e.x, 0.8, e.z, 46, [0.32, 0.23, 0.15], { shape: SHAPE.flake, add: 0, sp: 6, up: 5, stretch: 0, size: 0.17, life: 1.1, spin: 9 }); this.smoke(e.x, 0.6, e.z, 12, HUE.dust, 1.2, 1.2, 0.55, 3); }
        else if (e.type === 'chest') { this.burst(e.x, 0.7, e.z, 22, HUE.gold, { sp: 2.5, up: 5, life: 0.9 }); this.light(e.x, e.z, HUE.gold, 7, 2.4, 0.7); } else if (e.type === 'gate' || e.type === 'lever' || e.type === 'seal' || e.type === 'cage') { this.smoke(e.x, 0.3, e.z, 8, HUE.dust, 0.9, 1.2, 0.5, 2); } else if (e.type === 'shrine') { this.ring(e.x, e.z, 3.4, HUE.gold, 0.7); this.light(e.x, e.z, HUE.gold, 9, 3, 0.8); this.embers(e.x, 1.2, e.z, 24, 0.7); } else if (e.type === 'waypoint') { this.ring(e.x, e.z, 3.4, HUE.friend, 0.8); this.light(e.x, e.z, HUE.friend, 10, 3, 1); this.burst(e.x, 0.3, e.z, 40, HUE.soul, { sp: 2, up: 7, life: 1.2 }); } break;
      }
      case 'bossPhase': { const a = w.bossActive; if (a) { this.ring(a.x, a.z, 9, HUE.foe, 0.8); this.ring(a.x, a.z, 6, HUE.gold, 0.6); this.light(a.x, a.z, HUE.ember, 16, 5, 0.8, 2); this.flames(a.x, a.z, 3, 50, 0.9, 3.5); } break; }
      case 'armorBreak': this.ring(e.x, e.z, 4, [0.9, 0.95, 1], 0.45); this.burst(e.x, 1.4, e.z, 34, [0.8, 0.75, 0.6], { sp: 7, up: 5, shape: SHAPE.flake, stretch: 0, add: 0.5, size: 0.13, life: 1, spin: 10 }); this.light(e.x, e.z, [1, 0.95, 0.8], 9, 4, 0.3); break;
      case 'interrupt': this.burst(e.x, 1.6, e.z, 12, HUE.friend, { sp: 4, up: 3, life: 0.35 }); break;
      case 'victory': { const p = w.bossActive ?? w.player; this.ring(p.x, p.z, 12, HUE.gold, 1.4); break; }
      default:
    }
  }
  arcs: { x: number; z: number; a: number; r: number; h: number; t: number; c: C3 }[] = [];
  /** Fading crescents that show the true reach of a swing. */
  drawArcs(dt: number) { for (const q of this.arcs) { q.t += dt; const k = q.t / 0.2; if (k >= 1) continue; const n = 14, open = clamp(k * 3.2, 0, 1); for (let i = 0; i < n * open; i++) { const f = i / (n - 1), a = q.a + q.h * (1 - 2 * f) * 0.95, d = q.r * 0.84; this.p.now(q.x + Math.sin(a) * d, 0.85, q.z + Math.cos(a) * d, Math.cos(a), 0, -Math.sin(a), 0.2, 1.7, SHAPE.spark, q.c, 1, (1 - k) * (0.35 + 0.65 * f)); } } this.arcs = this.arcs.filter((q) => q.t < 0.2); }
  private blast(x: number, z: number, r: number, type: DamageType, look: string) {
    const c = DMG[type];
    switch (look) {
      case 'rain': for (let i = 0; i < 9; i++) { const a = R() * TAU, d = Math.sqrt(R()) * r; this.p.emit({ x: x + Math.sin(a) * d - 0.6, y: 5.5 + R() * 2, z: z + Math.cos(a) * d - 0.6, vx: 2.4, vz: 2.4, vy: -26, size: 0.075, end: 0.07, life: 0.24, c: HUE.soul, shape: SHAPE.spark, stretch: 0.2 }); } this.ring(x, z, r, HUE.friend, 0.28, 0.6); this.smoke(x, 0.2, z, 3, HUE.dust, 0.6, 0.6, 0.4, 2); this.burst(x, 0.2, z, 8, HUE.soul, { sp: 4, up: 2.5, life: 0.3 }); this.light(x, z, HUE.friend, 6, 1.4, 0.2); break;
      case 'nova': this.ring(x, z, r, HUE.frost, 0.4); this.burst(x, 0.4, z, 34, HUE.frost, { sp: 10, up: 2, life: 0.4 }); this.smoke(x, 0.2, z, 8, [0.4, 0.55, 0.7], 0.9, 0.9, 0.35, 4); this.light(x, z, HUE.frost, 9, 3, 0.35); break;
      case 'snare': this.ring(x, z, r, [0.5, 0.95, 0.3], 0.4); this.burst(x, 0.3, z, 30, [0.45, 0.9, 0.25], { sp: 7, up: 4, life: 0.5 }); this.smoke(x, 0.3, z, 8, [0.16, 0.3, 0.1], 0.9, 1.1, 0.45, 2.5); this.m.stain(x, z, r, [0.05, 0.09, 0.03], 0.6, 6, MARK.scorch); this.light(x, z, [0.4, 1, 0.3], 7, 2.2, 0.35); break;
      case 'flask': this.smoke(x, 0.3, z, 8, [0.2, 0.36, 0.1], 0.9, 1, 0.45, 2); this.ring(x, z, r, [0.5, 0.95, 0.3], 0.3, 0.6); break;
      case 'pulse': this.ring(x, z, r, HUE.gold, 0.55, 0.8); for (let i = 0; i < 16; i++) { const a = (i / 16) * TAU; this.flames(x + Math.sin(a) * r * 0.85, z + Math.cos(a) * r * 0.85, 0.2, 1, 0.5, 1.8); } this.light(x, z, HUE.gold, 9, 2, 0.4); break;
      case 'standard': this.ring(x, z, r, HUE.gold, 0.6); this.smoke(x, 0.2, z, 10, HUE.dust, 0.9, 1, 0.5, 4); this.light(x, z, HUE.gold, 11, 3.4, 0.6); this.embers(x, 0.5, z, 26, 1.6); break;
      case 'erupt': case 'burrow': this.smoke(x, 0.3, z, 12, HUE.dust, 1, 1, 0.6, 3); this.burst(x, 0.2, z, 22, [0.36, 0.31, 0.27], { sp: 5, up: 7, shape: SHAPE.flake, add: 0, stretch: 0, size: 0.14, life: 0.9, spin: 7 }); this.m.stain(x, z, r * 0.8, [0.03, 0.025, 0.02], 0.7, 12, MARK.scorch); break;
      case 'censer': this.smoke(x, 0.4, z, 9, [0.32, 0.12, 0.07], 1, 1.3, 0.5, 1.8); this.ring(x, z, r, HUE.foe, 0.3, 0.6); break;
      default: { const big = look === 'orison' ? 3 : 1; this.ring(x, z, r, c, 0.42); this.flames(x, z, r * 0.8, Math.min(70, 16 + r * 9) * big * 0.8, 0.65, 3); this.burst(x, 0.5, z, 30 * big, type === 'ember' ? HUE.gold : c, { sp: 5 + r * 1.6, up: 5, life: 0.6 }); this.smoke(x, 0.6, z, 8 * big, [0.14, 0.11, 0.1], 1.2, 1.4, 0.5, 2.5, 1.5); this.m.stain(x, z, r * 0.85, [0.015, 0.012, 0.01], 0.75, 14, MARK.scorch); this.light(x, z, c, 6 + r * 2, 5, 0.45); this.embers(x, 0.6, z, 20, r * 0.5); }
    }
  }
  clear() { this.p.clear(); this.m.clear(); this.lights = []; this.rings = []; this.arcs = []; this.bolts = []; }
}
