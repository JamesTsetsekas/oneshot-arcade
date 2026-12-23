import { type Quat, type V3, clamp, dist2, lerp, toLocal } from '../core/math';
import type { Sim } from '../session/sim';
import type { Settings } from '../app/settings';
import { SITES } from '../world/layout';
import type { World } from '../world/world';
import { CameraRig } from './camera';
import { CityView } from './city';
import { type Body, CrowdView } from './crowd';
import { pbr } from './env';
import { Fx } from './fx';
import { type Mats, makeMaterials, updateMaterials } from './materials';
import { Mesher, type RGB } from './mesher';
import { Sky } from './sky';
import { PRESETS, type Stage } from './stage';
import { VehicleView, rot } from './vehicles';
import type { Mesh } from '@babylonjs/core/Meshes/mesh';
import { Matrix } from '@babylonjs/core/Maths/math';

const CORAL: RGB = [1, 0.36, 0.22], TEAL: RGB = [0.25, 0.9, 0.8], GOLD: RGB = [1, 0.75, 0.3];
/** Reads the simulation and draws it. Never writes to it, apart from the camera cone used to hide spawns. */
export class GameView {
  mats!: Mats; city!: CityView; sky!: Sky; cars!: VehicleView; crowd!: CrowdView; fx!: Fx; rig!: CameraRig; time = 0; private small!: Mesh; private smallN = 0; private smallM = new Float32Array(16 * 48); private smallC = new Float32Array(4 * 48); private smokeT = 0; private droneM!: Mesh; private off: (() => void)[] = []; indoors: string | null = null; private indoorK = 0;
  constructor(readonly stage: Stage, readonly world: World, private settings: () => Settings) {}
  async load(sim: Sim, tick: (p: number, what: string) => Promise<void>): Promise<void> {
    const st = this.stage; st.env.update(sim.clock, 0, 0, 0, 0); await tick(0.08, 'Mixing the paint'); let n = 0; this.mats = await makeMaterials(st.scene, st.env, () => tick(0.08 + Math.min(0.3, ++n * 0.025), 'Mixing the paint'));
    this.city = new CityView(st.scene, this.world, this.mats, st.env); await this.city.build((p, w) => tick(0.38 + p * 0.5, w)); this.sky = new Sky(st.scene, st.env); this.cars = new VehicleView(st.scene, st.env, this.mats); const cloth = pbr('cloth', st.scene, st.env, { rough: 0.78 }); this.crowd = new CrowdView(st.scene, cloth); this.fx = new Fx(st.scene, this.world, st.env);
    { const m = new Mesher(); m.lathe(0, 0, 0, [[0, -0.5], [0.5, -0.4], [0.5, 0.4], [0, 0.5]], 8); this.small = m.build('small', st.scene, this.mats.lamp); this.small.alwaysSelectAsActiveMesh = true; }
    { const m = new Mesher(); m.color = [0.05, 0.06, 0.07]; m.box(0, 0, 0, 0.5, 0.16, 0.7, 1, false); for (const x of [-1, 1]) for (const z of [-1, 1]) { m.tube([0, 0, 0], [x * 0.7, 0.1, z * 0.7], 0.03, 0.03, 5); m.color = [0.25, 0.27, 0.28]; m.lathe(x * 0.7, 0.12, z * 0.7, [[0.36, 0], [0.36, 0.015], [0, 0.02]], 14); m.color = [0.05, 0.06, 0.07]; } this.droneM = m.build('drone', st.scene, this.mats.solid); this.droneM.isVisible = false; }
    st.setCasters([...this.city.casters, ...this.cars.casters, this.crowd.mesh]); this.bind(sim); await tick(0.94, 'Waking the neighbours');
  }
  bind(sim: Sim): void {
    for (const f of this.off) f(); this.off = []; this.rig = new CameraRig(this.stage.camera, sim); this.city.bindLoose(sim.phys.loose); this.city.refresh(); const E = sim.events, fx = this.fx, near = (x: number, z: number, r: number): boolean => dist2(x, z, this.rig.pos.x, this.rig.pos.z) < r;
    this.off.push(E.on('shot', (e) => { const stun = e.weapon === 'stun'; fx.muzzle(e.from, stun); fx.tracer(e.from, e.to, stun); if (e.by === sim.player.actor.id) this.rig.bump(e.weapon === 'shotgun' || e.weapon === 'marksman' ? 0.35 : 0.14); }),
      E.on('impact', (e) => { if (e.mat === 'flesh') { fx.dust(e.p, e.n, this.settings().gore ? [0.45, 0.05, 0.04] : [0.75, 0.68, 0.6], 4, 0.18); return; } if (e.mat === 'metal') fx.sparks(e.p, e.n, 8); else if (e.mat === 'glass') fx.dust(e.p, e.n, [0.75, 0.9, 0.92], 7, 0.12); else fx.dust(e.p, e.n, e.mat === 'wood' ? [0.45, 0.32, 0.2] : [0.66, 0.62, 0.56], 5, 0.24); }),
      E.on('crash', (e) => { if (near(e.x, e.z, 120)) { fx.sparks(e, { x: 0, y: 1, z: 0 }, Math.min(26, 5 + e.power * 2)); if (e.power > 5) fx.dust(e, { x: 0, y: 1, z: 0 }, [0.6, 0.6, 0.6], 6, 0.7); } if (e.id === sim.player.vehicle?.id) this.rig.bump(clamp(e.power / 14, 0.12, 0.8)); }),
      E.on('splash', (e) => fx.splash(e.x, e.z, e.big)), E.on('stun', (e) => { fx.sparks(e, { x: 0, y: 1, z: 0 }, 10, 0.6); }), E.on('hurt', (e) => { if (e.id === sim.player.actor.id) this.rig.bump(0.25); }), E.on('footstep', (e) => { if (e.player && this.stage.env.wet > 0.5 && e.run) for (let i = 0; i < 2; i++) fx.smoke.add({ x: e.x, y: e.y + 0.05, z: e.z, vy: 0.8, life: 0.3, s0: 0.03, s1: 0.16, a: 0.3, r: 0.75, g: 0.82, b: 0.9, grav: 3 }); }), E.on('respawn', () => this.rig.snap()));
  }
  applySettings(): void { const s = this.settings(); if (this.stage.quality !== s.quality || !this.stage.shadows) this.stage.setQuality(s.quality, s.scale); else this.stage.engine.setHardwareScalingLevel(1 / (PRESETS[s.quality].scale * s.scale)); this.city.density = PRESETS[s.quality].density; this.city.refresh(); this.fx.reduced = s.reducedFlash; }
  private dot(p: V3, s: number, c: RGB, q: Quat | null = null): void { if (this.smallN >= 48) return; void q; const o = this.smallN++; Matrix.Scaling(s, s, s).multiply(Matrix.Translation(p.x, p.y, p.z)).copyToArray(this.smallM, o * 16); this.smallC.set([c[0], c[1], c[2], 1], o * 4); }

  frame(sim: Sim, alpha: number, dt: number, look: { dx: number; dy: number; aim: boolean; back: boolean }, live = true): void {
    const st = this.stage, s = this.settings(), e = st.env, P = sim.player, a = P.actor; this.time += dt; if (live) { /* world time drives waves, neon and rain */ }
    this.indoors = null; for (const site of SITES) { const l = toLocal({ x: site.x, z: site.z, yaw: site.yaw, hw: 0, hd: 0 }, a.pos.x, a.pos.z); if (Math.abs(l.x) < site.hw && Math.abs(l.z) < site.hd && a.pos.y < sim.world.height(site.x, site.z) + site.h) this.indoors = site.id; }
    this.indoorK += ((this.indoors ? 1 : 0) - this.indoorK) * Math.min(1, dt * 3); e.update(sim.clock, sim.rain, sim.wet, this.time, sim.night); e.indoor = this.indoorK; e.exposure *= lerp(1, 1.3 - 0.2 * sim.night, this.indoorK);
    this.cars.update(sim.vehicles, alpha, this.rig.pos.x, this.rig.pos.z, sim.night, this.time, s.reducedFlash); const vp = P.vehicle ? this.cars.poses.get(P.vehicle.id) ?? null : null; this.rig.indoors = !!this.indoors;
    this.rig.update(dt, look.dx, look.dy, look.aim, look.back, alpha, s, vp, st.engine.getRenderWidth() / st.engine.getRenderHeight()); const c = this.rig.pos, F = this.rig.fwd;
    // People, including anyone sitting in a vehicle.
    const bodies: Body[] = [], hood = this.rig.mode === 2 && !!P.vehicle && !look.back; for (const q of sim.actors) { if (q === a && (hood || (!P.vehicle && this.closeUp()))) continue; if (q.vehicle && q.pose !== 'enter') { const v = this.cars.poses.get(q.vehicle.id); if (v) bodies.push({ a: q, at: this.seat(q.vehicle.spec, v, q.seat) }); } else if (!q.vehicle && q.visible) bodies.push({ a: q }); }
    for (const v of sim.vehicles) if (v.rider && v !== P.vehicle && dist2(v.pos.x, v.pos.z, c.x, c.z) < 75) { const po = this.cars.poses.get(v.id); if (po) bodies.push({ a: this.driverOf(v.id, v.rider, v), at: this.seat(v.spec, po, 0) }); }
    this.crowd.rainy = sim.rain; this.crowd.update(bodies, alpha, Math.min(dt, 0.1), c, F.x, F.z);
    for (const v of sim.vehicles) if (dist2(v.pos.x, v.pos.z, c.x, c.z) < 90 && live) this.fx.wheels(v, dt, sim.wet);
    if (live && (this.smokeT -= dt) <= 0) { this.smokeT = 0.07; for (const k of sim.combat.smokes) for (let i = 0; i < 3; i++) this.fx.smoke.add({ x: k.x + (Math.random() - 0.5) * k.r * 1.5, y: k.y + 0.3 + Math.random() * k.r * 0.6, z: k.z + (Math.random() - 0.5) * k.r * 1.5, vy: 0.25, vx: (Math.random() - 0.5) * 0.5, vz: (Math.random() - 0.5) * 0.5, life: 2.4, s0: 1, s1: 2.6, a: 0.34, r: 0.8, g: 0.83, b: 0.84 }); }
    // Small moving things: thrown gadgets, spikes, drone lights, ghosts.
    this.smallN = 0; for (const t of sim.combat.thrown) this.dot(t.p, 0.14, t.kind === 'smoke' ? [0.7, 0.8, 0.8] : Math.sin(this.time * 20) > 0 ? [1.5, 0.7, 0.2] : [0.3, 0.12, 0.05]); for (const k of sim.police.spikes) for (let i = -5; i <= 5; i++) { const x = k.x + Math.cos(k.yaw) * i * 0.75, z = k.z - Math.sin(k.yaw) * i * 0.75; this.dot({ x, y: sim.world.height(x, z) + 0.07, z }, 0.16, i % 2 ? [0.9, 0.2, 0.05] : [0.2, 0.2, 0.2]); }
    const D = sim.police.drone; this.droneM.isVisible = D.active; if (D.active) { this.droneM.position.set(D.x, D.y, D.z); this.droneM.rotation.y = D.yaw; this.dot({ x: D.x + 0.4, y: D.y, z: D.z }, 0.2, [2, 0.1, 0.05]); this.dot({ x: D.x - 0.4, y: D.y, z: D.z }, 0.2, [0.05, 0.3, 2]); }
    const g = sim.missions.ghostPose(); if (g) { const y = sim.world.height(g.x, g.z); for (let i = -3; i <= 3; i++) this.dot({ x: g.x + Math.sin(g.yaw) * i * 0.34, y: y + 0.55 + (Math.abs(i) < 2 ? 0.3 : 0), z: g.z + Math.cos(g.yaw) * i * 0.34 }, 0.32, [0.1, 0.55, 0.5]); }
    this.small.isVisible = this.smallN > 0; if (this.smallN) { this.small.thinInstanceSetBuffer('matrix', this.smallM, 16, false); this.small.thinInstanceSetBuffer('color', this.smallC, 4, false); this.small.thinInstanceCount = this.smallN; }
    this.fx.markers(sim.missions.markers.filter((m) => m.kind !== 'search' && dist2(m.x, m.z, c.x, c.z) < 420).map((m) => ({ x: m.x, z: m.z, r: m.kind === 'car' ? 0.55 : Math.min(m.r ?? 1.3, 9), h: m.kind === 'car' ? 9 : m.kind === 'objective' ? 11 : 4.5, col: m.kind === 'objective' || m.kind === 'car' ? CORAL : m.kind === 'optional' ? GOLD : TEAL })), this.time);
    this.lights(sim, s.reducedFlash); this.fx.update(dt, c, this.rig.right, this.rig.up, !!this.indoors); st.light(); updateMaterials(this.mats, e); this.sky.update(); this.city.update(c.x, c.z, sim.clock, sim.signals, this.time); st.scene.render();
  }
  private closeUp(): boolean { const a = this.rig.pos, p = this.rig['sim'].player.pos; return Math.hypot(a.x - p.x, a.y - p.y - 1.4, a.z - p.z) < 0.62; }
  private seat(s: { seatX: number; seatY: number; seatZ: number; cls: string }, v: { p: V3; q: Quat }, i: number): { p: V3; q: Quat } { const bike = s.cls === 'bike', o = rot(v.q, i % 2 ? -s.seatX : s.seatX, s.seatY - 0.93 + (bike ? 0.08 : 0.1), s.seatZ - (i > 1 ? 0.9 : 0) - (bike ? 0.08 : 0)); return { p: { x: v.p.x + o.x, y: v.p.y + o.y, z: v.p.z + o.z }, q: v.q }; }
  private drivers = new Map<number, Body['a']>();
  private driverOf(id: number, look: Body['a']['look'], v: Body['a']['vehicle']): Body['a'] { let d = this.drivers.get(id); if (!d) { if (this.drivers.size > 80) this.drivers.clear(); d = Object.assign(Object.create(Object.getPrototypeOf(this.rig['sim'].player.actor) as object) as Body['a'], this.rig['sim'].player.actor, { id: 1e6 + id, faction: 'civ', weapon: null, aiming: false, dead: false, stun: 0, reloadT: 0, fireT: 9, meleeT: 9, hitT: 9, speed: 0, swimming: false, crouch: false }); this.drivers.set(id, d); } d.look = look; d.vehicle = v; d.pose = v!.isBike ? 'ride' : 'drive'; d.poseT = this.time; return d; }
  /** The nearest siren washes the street in colour; the player's headlights throw a real cone. */
  private lights(sim: Sim, soft: boolean): void {
    const e = this.stage.env, B = e.beacon, H = e.head, c = this.rig.pos; let bd = 70, bv = null as (typeof sim.vehicles)[number] | null; for (const v of sim.vehicles) if (v.siren) { const d = dist2(v.pos.x, v.pos.z, c.x, c.z); if (d < bd) { bd = d; bv = v; } }
    if (bv) { const f = soft ? 0.5 : Math.floor(this.time * 5) % 2, k = 0.35 + e.night * 0.65; B.x = bv.pos.x; B.y = bv.pos.y + 1.6; B.z = bv.pos.z; B.r = 17; B.cr = k * (soft ? 0.5 : f ? 1.4 : 0.05); B.cg = k * 0.1; B.cb = k * (soft ? 0.7 : f ? 0.08 : 1.8); } else B.r = 0;
    const v = sim.player.vehicle; if (v && v.lights && (sim.night > 0.15 || sim.rain > 0.5)) { const p = v.toWorld(0, 0.7, v.spec.len * 0.4), f = v.fwd(); H.x = p.x; H.y = p.y; H.z = p.z; H.dx = f.x; H.dy = f.y - 0.05; H.dz = f.z; H.on = 0.35 + 0.65 * sim.night; } else H.on = 0;
  }
}
