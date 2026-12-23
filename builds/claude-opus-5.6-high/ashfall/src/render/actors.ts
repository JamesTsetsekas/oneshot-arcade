import type { Mesh } from '@babylonjs/core/Meshes/mesh';
import type { ShaderMaterial } from '@babylonjs/core/Materials/shaderMaterial';
import type { Scene } from '@babylonjs/core/scene';
import { Vector3 } from '@babylonjs/core/Maths/math.vector';
import { angleDiff, clamp, lerp, lerpAngle, smooth } from '../core/math';
import type { Actor, WorldObj } from '../sim/types';
import type { World } from '../sim/world';
import type { Character } from '../progression/character';
import { enemyModel, npcModel, playerModel, type Model } from './characters';
import { RigInstance, poseClip, poseHuman } from './rig';
import { newFx, type MeshFx } from './shader';

const masters = new Map<Model, Mesh>(); const tmp = new Vector3();
/** Draws one simulated actor: interpolates it, poses its rig, and carries its hit flash, outline and death. */
export class ActorView {
  mesh: Mesh; rig: RigInstance; fx: MeshFx = newFx(); x: number; z: number; a: number; phase = Math.random() * 6; move = 0; flash = 0; flashC: [number, number, number] = [1, 1, 1]; freeze = 0; recoil = 0; recoilA = 0; deadT = -1; deadDir = 0; lean = 0; t = Math.random() * 10; seen = 0; tipA: number[] | null = null; tipB: number[] | null = null; private lastA: number; private spin = 0; private dieRoll = Math.random(); swingLive = false; y = 0;
  constructor(public model: Model, scene: Scene, mat: ShaderMaterial, x: number, z: number, a: number, private casters: { add(m: Mesh): void; remove(m: Mesh): void }, own = false) {
    if (own) this.mesh = model.geo.mesh('hero', scene, true); else { let m = masters.get(model); if (!m || m.isDisposed()) { m = model.geo.mesh('master', scene, true); m.setEnabled(false); masters.set(model, m); } this.mesh = m.clone('actor')!; this.mesh.setEnabled(true); }
    this.mesh.material = mat; this.mesh.numBoneInfluencers = 1; this.mesh.metadata = { fx: this.fx }; this.mesh.alwaysSelectAsActiveMesh = true; this.rig = new RigInstance(model.rig, this.mesh, scene); this.x = x; this.z = z; this.a = this.lastA = a; casters.add(this.mesh);
  }
  hit(c: [number, number, number], k: number, dir: number) { this.flash = Math.max(this.flash, k); this.flashC = c; this.recoil = Math.max(this.recoil, k); this.recoilA = dir; }
  update(dt: number, alpha: number, w: World, ac: Actor, o: { hover: boolean; visible: number; veil: boolean }) {
    if (this.freeze > 0) { this.freeze -= dt; this.flash = Math.max(0, this.flash - dt * 3); this.applyFx(ac, o); return; }
    this.t += dt; const nx = lerp(ac.px, ac.x, alpha), nz = lerp(ac.pz, ac.z, alpha), na = lerpAngle(ac.pa, ac.a, alpha); const sp = Math.hypot(nx - this.x, nz - this.z) / Math.max(dt, 1e-3);
    this.x = nx; this.z = nz; this.a = lerpAngle(this.a, na, 1 - Math.exp(-dt * 22)); const turn = angleDiff(this.lastA, this.a) / Math.max(dt, 1e-3); this.lastA = this.a; this.lean = lerp(this.lean, clamp(-turn * 0.02, -0.16, 0.16), 1 - Math.exp(-dt * 8));
    const mv = clamp(sp / 4.2, 0, 1.25); this.move = lerp(this.move, sp > 30 ? 0 : mv, 1 - Math.exp(-dt * 14)); const len = (ac.kind === 'player' ? 2.25 : 2.0) * (ac.scale || 1); this.phase += (Math.min(sp, 9) * dt / len) * 6.283 * (1 / (this.model.anim === 'human' ? 0.86 : 0.55));
    this.flash = Math.max(0, this.flash - dt * 7); this.recoil = Math.max(0, this.recoil - dt * 6);
    const r = this.rig; r.reset(); let sink = 0, sc = ac.scale || 1;
    if (ac.spawnT > 0) { const k = clamp(ac.spawnT / 0.7, 0, 1); sink = -k * (ac.height + 0.4) * 0.9; }
    if (ac.state === 'burrow') sink = -3;
    const A = ac.action, at = A ? A.t + alpha * 33 * A.speed * 0 : 0, stunned = !ac.dead && ac.statuses.some((s) => s.id === 'stun' || s.id === 'stagger'), froz = ac.statuses.some((s) => s.id === 'frozen');
    if (!froz || ac.dead) this.pose(at, A, ac, w, stunned, alpha);
    if (ac.dead) { if (this.deadT < 0) { this.deadT = 0; this.deadDir = angleDiff(ac.a, this.recoilA); } this.deadT += dt; this.die(ac); sink = ac.kind === 'player' ? 0 : -Math.max(0, this.deadT - 1.6) * 0.5; if (this.model.anim === 'human') sink += -0.0; } else this.deadT = -1;
    r.commit(); this.y = sink; this.mesh.position.set(this.x, sink, this.z); this.mesh.rotation.y = this.a + this.spin; this.mesh.scaling.setAll(sc); this.applyFx(ac, o);
    this.swingLive = !!A && !ac.dead && A.t > A.windup - 75 && A.t < A.windup + 110 && !!this.model.tip;
    if (this.swingLive) { const [b, tip] = this.model.tip!; const c = Math.cos(this.a), s = Math.sin(this.a), wp = (v: [number, number, number]) => { r.jointPos(b, v, tmp); return [this.x + (tmp.x * c + tmp.z * s) * sc, sink + tmp.y * sc, this.z + (-tmp.x * s + tmp.z * c) * sc]; }; this.tipB = wp(tip); this.tipA = wp([tip[0] * 0.45, tip[1] * 0.45, tip[2] * 0.45]); }
  }
  private pose(at: number, A: Actor['action'], ac: Actor, w: World, stunned: boolean, alpha: number) {
    const r = this.rig, m = this.model, t = this.t, atx = at + alpha * 33 * (A ? A.speed : 1) - 33 * (A ? 1 : 0); const hit = this.recoil;
    const wind = A ? clamp(atx / Math.max(1, A.windup), 0, 1) : 0, after = A && atx > A.windup ? clamp((atx - A.windup) / Math.max(60, A.execute + A.recover), 0, 1) : 0, strike = A ? (atx < A.windup ? 0 : 1 - smooth(after * 1.2)) : 0, coil = A ? (atx < A.windup ? smooth(wind * 1.4) : 0) : 0;
    switch (m.anim) {
      case 'human': {
        poseHuman(r, m.style, t, this.phase, this.move, this.lean); r.add('cloak', 0.12 + 0.55 * this.move + Math.sin(t * 2.1) * 0.04, this.lean * 0.5, 0); r.add('cloak2', 0.05 + 0.35 * this.move + Math.sin(t * 2.1 - 0.9) * 0.06, 0, 0);
        if (A) poseClip(r, A.clip, A.combo, Math.max(0, atx), A.windup, A.execute, A.recover);
        if (ac.kind === 'player' && w.dash && !ac.dead) { const k = clamp(w.dash.t / Math.max(0.01, w.dash.dur), 0, 1), b = Math.sin(k * Math.PI); if (w.dash.evade) { r.add('spine', 0.7 * b, 0, 0); r.add('legR', -0.9 * b, 0, 0); r.add('legL', 0.7 * b, 0, 0); r.add('shinL', 0.9 * b, 0, 0); r.move('hips', 0, -0.28 * b, 0); r.add('cloak', 0.8 * b, 0, 0); } else { r.add('spine', 0.4, 0, 0); r.add('cloak', 0.7, 0, 0); } }
        if (stunned) { r.add('head', 0.5, Math.sin(t * 3) * 0.3, 0); r.add('chest', 0.35, 0, Math.sin(t * 2.2) * 0.12); r.add('armR', 0.3, 0, 0); r.add('armL', 0.3, 0, 0); }
        r.add('chest', -0.4 * hit * Math.cos(angleDiff(this.a, this.recoilA) + Math.PI), 0.35 * hit * Math.sin(angleDiff(this.a, this.recoilA)), 0); r.add('head', -0.3 * hit, 0, 0); r.move('hips', 0, -0.05 * hit, -0.06 * hit); break;
      }
      case 'insect': {
        for (let i = 0; i < 6; i++) { const p = this.phase * 1.6 + (i % 2 ? 0 : Math.PI) + Math.floor(i / 2) * Math.PI; r.add(`leg${i}`, Math.sin(p) * 0.15 * this.move, Math.sin(p) * 0.55 * this.move, (i % 2 ? -1 : 1) * Math.max(0, Math.cos(p)) * 0.45 * this.move); }
        r.move('body', 0, Math.sin(t * 3) * 0.015 + 0.02 * Math.sin(this.phase * 3.2) * this.move, 0); r.add('tail', -0.15 + Math.sin(t * 2.5) * 0.1, 0, 0); r.add('jawR', 0, -0.25 - 0.4 * coil + 0.4 * strike, 0); r.add('jawL', 0, 0.25 + 0.4 * coil - 0.4 * strike, 0);
        r.add('body', -0.5 * coil + 0.35 * strike, 0, 0); r.move('body', 0, 0.12 * coil, -0.16 * coil + 0.45 * strike); r.add('tail', -0.6 * coil, 0, 0); r.add('body', -0.25 * hit, 0, 0.2 * hit); if (stunned) r.add('body', 0, 0, Math.sin(t * 9) * 0.15); break;
      }
      case 'quad': {
        const s = Math.sin(this.phase * 1.25), c = Math.cos(this.phase * 1.25), mv = Math.min(1.2, this.move); r.add('legFR', -s * 0.75 * mv, 0, 0); r.add('legBL', -s * 0.7 * mv, 0, 0); r.add('legFL', s * 0.75 * mv, 0, 0); r.add('legBR', s * 0.7 * mv, 0, 0);
        for (const [k, q] of [['shinFR', c], ['shinBL', c], ['shinFL', -c], ['shinBR', -c]] as const) r.add(k, Math.max(0, -q) * 0.8 * mv, 0, 0);
        r.move('body', 0, Math.abs(c) * 0.06 * mv, 0); r.add('body', s * 0.05 * mv, 0, this.lean); r.add('head', 0.12 - 0.1 * mv + Math.sin(t * 1.3) * 0.06, Math.sin(t * 0.7) * 0.18 * (1 - mv), 0); r.add('tail', 0.2 + Math.sin(t * 4) * 0.08, Math.sin(t * 3) * 0.25, 0); r.add('jaw', 0.12 + 0.5 * coil + 0.15 * Math.sin(t * 6) * 0.3, 0, 0);
        r.move('body', 0, -0.22 * coil + 0.1 * strike, -0.25 * coil + 0.3 * strike); r.add('body', 0.18 * coil - 0.28 * strike, 0, 0); r.add('head', -0.4 * coil + 0.3 * strike, 0, 0); if (strike > 0.3) { r.add('legFR', -1 * strike, 0, 0); r.add('legFL', -1 * strike, 0, 0); r.add('legBR', 0.8 * strike, 0, 0); r.add('legBL', 0.8 * strike, 0, 0); }
        r.add('body', 0, 0.3 * hit, 0.15 * hit); if (stunned) r.add('head', 0.4, Math.sin(t * 5) * 0.4, 0); break;
      }
      case 'mite': { const k = m.rig.joints; for (let i = 1; i < k.length; i++) { const n = k[i]!.name; if (i > 2) r.add(n, Math.sin(this.phase * 1.8 + i * Math.PI) * 0.6 * this.move, 0, 0); else r.add(n, 0, 0, Math.sin(this.t * 38) * 0.5); } const sw = coil; r.move(k[0]!.name, 0, Math.abs(Math.sin(this.phase * 1.8)) * 0.1 * this.move, 0); r.scale(k[0]!.name, 1 + 0.35 * sw + (sw > 0 ? Math.sin(t * 50) * 0.04 : 0)); r.add(k[0]!.name, 0.1 * this.move, 0, Math.sin(this.phase * 1.8) * 0.12 * this.move); break; }
      case 'swarm': { const k = m.rig.joints; for (let i = 1; i < k.length; i++) { const f = t * (1.6 + i * 0.23) + i * 1.7, R = (0.42 + 0.14 * Math.sin(t * 1.3 + i)) * (1 - 0.45 * coil + 0.8 * strike); r.move(k[i]!.name, Math.sin(f) * R, Math.sin(f * 1.7 + i) * 0.28, Math.cos(f) * R); r.add(k[i]!.name, Math.sin(t * 9 + i) * 0.5, -f, Math.sin(t * 11 + i * 2) * 0.6); } r.move(k[0]!.name, 0, Math.sin(t * 2.2) * 0.12, 0); break; }
      case 'float': { const k = m.rig.joints[0]!.name; r.move(k, 0, Math.sin(t * 1.6) * 0.1, 0); r.add(k, 0, t * 0.8, 0); for (let i = 1; i < m.rig.joints.length; i++) r.add(m.rig.joints[i]!.name, 0, Math.sin(t + i) * 0.4, 0); break; }
      case 'engine': {
        const b = ac.boss, rage = b?.enrage ? 1.8 : 1, brk = b && b.broken > 0 ? 1 : 0, sp = (0.35 + 1.4 * coil + 0.6 * strike) * rage * (1 - brk * 0.85); this.spin = 0; const T = (this.phase += 0.016 * sp * 3);
        r.add('ring1', 0.35 + 0.25 * Math.sin(T * 0.4), T * 0.9, 0.2); r.add('ring2', -0.5 + 0.2 * Math.cos(T * 0.35), -T * 0.7, 0.6); r.move('core', 0, Math.sin(t * 1.4) * 0.12 - 0.5 * brk, 0); r.add('core', 0, T * 0.5, 0); r.scale('core', 1 + 0.18 * coil - 0.1 * brk + 0.05 * Math.sin(t * 6)); r.add('crown', 0, -T * 0.25, 0); r.move('crown', 0, 0.25 * coil - 0.4 * brk, 0);
        for (let i = 0; i < 6; i++) { const q = `rib${i}`, a = (i / 6) * 6.283, o = 0.18 * coil + 0.1 * Math.sin(t * 1.2 + i) * (1 - brk) - 0.22 * brk; r.add(q, Math.cos(a) * o, 0, -Math.sin(a) * o); } break;
      }
      default: { r.add(m.rig.joints[0]!.name, -0.35 * hit * Math.cos(angleDiff(this.a, this.recoilA)), 0, 0.35 * hit * Math.sin(angleDiff(this.a, this.recoilA))); }
    }
  }
  private die(ac: Actor) {
    const r = this.rig, t = this.deadT, k = smooth(clamp(t / 0.55, 0, 1)), m = this.model;
    if (m.anim === 'human') { const f = this.dieRoll > 0.45 || ac.kind === 'player' ? -1 : 1; r.rot.fill(0); r.off.fill(0); r.add('hips', f * 1.5 * k, 0, (this.dieRoll - 0.5) * 0.5 * k); r.move('hips', 0, -0.74 * k * k, f * 0.35 * k); r.add('chest', f * 0.15 * k, 0.2 * k, 0); r.add('head', f * 0.3 * k, 0.4 * k, 0); r.add('armR', -0.4 * k, 0, 1.2 * k); r.add('armL', 0.3 * k, 0, -1.0 * k); r.add('foreR', -0.5 * k, 0, 0); r.add('foreL', -0.7 * k, 0, 0); r.add('legR', -f * 0.25 * k, 0, 0.15 * k); r.add('legL', f * 0.2 * k, 0, -0.2 * k); r.add('shinR', 0.6 * k, 0, 0); r.add('cloak', 0.1, 0, 0); }
    else if (m.anim === 'engine') { r.move('ring1', 0, -2.6 * k, 0); r.move('ring2', 0, -2.7 * k, 0.4 * k); r.move('core', 0, -2.2 * k, 0); r.move('crown', 0, -3.6 * smooth(clamp(t / 1.1, 0, 1)), 0); r.scale('core', 1 - 0.7 * k); for (let i = 0; i < 6; i++) { const a = (i / 6) * 6.283; r.add(`rib${i}`, Math.cos(a) * 1.1 * k, 0, -Math.sin(a) * 1.1 * k); } }
    else if (m.anim === 'insect' || m.anim === 'quad') { const b = m.rig.joints[0]!.name; r.add(b, 0, 0, (this.dieRoll > 0.5 ? 1 : -1) * 1.6 * k); r.move(b, 0, -m.rig.joints[0]!.at[1] * 0.62 * k, 0); if (m.anim === 'insect') for (let i = 0; i < 6; i++) r.add(`leg${i}`, 0, 0, (i % 2 ? -1 : 1) * 0.9 * k); }
    else if (m.anim === 'swarm' || m.anim === 'float') { for (const j of m.rig.joints) r.scale(j.name, 1 - k); }
    else { r.scale(m.rig.joints[0]!.name, 1 - 0.8 * k); }
  }
  private applyFx(ac: Actor, o: { hover: boolean; visible: number; veil: boolean }) {
    const f = this.fx; f.r = this.flashC[0]; f.g = this.flashC[1]; f.b = this.flashC[2]; f.a = this.flash * 0.38; f.glow = 1;
    if (f.a < 0.05 && !ac.dead) { const st = ac.statuses; if (st.some((s) => s.id === 'frozen')) { f.r = 0.35; f.g = 0.6; f.b = 0.9; f.a = 0.3; } else if (st.some((s) => s.id === 'chill')) { f.r = 0.25; f.g = 0.45; f.b = 0.75; f.a = 0.1; } else if (st.some((s) => s.id === 'poison')) { f.r = 0.4; f.g = 0.12; f.b = 0.6; f.a = 0.1; } }
    if (o.hover && f.a < 0.12) { f.r = 1; f.g = 0.62; f.b = 0.42; f.a = 0.1; }
    const A = ac.action; if (A && ac.kind === 'enemy' && !ac.dead && A.attack && A.t < A.windup) { const k = clamp(A.t / A.windup, 0, 1); f.glow = 1 + k * 0.8; if (A.attack.heavy && k > 0.7 && f.a < 0.1) { f.r = 1; f.g = 0.35; f.b = 0.08; f.a = 0.16 * (0.5 + 0.5 * Math.sin(this.t * 40)); } }
    f.fade = o.veil ? 0.45 : o.visible; f.dissolve = ac.dead && ac.kind === 'enemy' ? clamp((this.deadT - 0.75) / 1.1, 0, 1) : 0; if (ac.dead) f.glow = clamp(1 - this.deadT * 1.2, 0, 1);
    const vis = f.dissolve < 0.98 && ac.state !== 'burrow' && f.fade > 0.02; if (this.mesh.isVisible !== vis) this.mesh.isVisible = vis;
  }
  dispose() { this.casters.remove(this.mesh); this.rig.dispose(); this.mesh.dispose(false, false); }
}
export const heroModel = (c: Character) => playerModel(c.cls, c.body ?? 0, c.equipment);
export { enemyModel, npcModel };
/** Refuge folk: same rig, idle only. */
export class NpcView {
  mesh: Mesh; rig: RigInstance; t = Math.random() * 9; fx = newFx();
  constructor(public obj: WorldObj, scene: Scene, mat: ShaderMaterial, private casters: { add(m: Mesh): void; remove(m: Mesh): void }) { const m = npcModel(obj.plan.npc!); this.mesh = m.geo.mesh('npc', scene, true); this.mesh.material = mat; this.mesh.metadata = { fx: this.fx }; this.mesh.position.set(obj.x, 0, obj.z); this.mesh.rotation.y = obj.plan.rot; this.rig = new RigInstance(m.rig, this.mesh, scene); this.style = m.style; casters.add(this.mesh); }
  private style: Model['style'];
  update(dt: number, px: number, pz: number, hover: boolean) { this.t += dt; const r = this.rig; r.reset(); poseHuman(r, this.style, this.t, 0, 0, 0); const d = Math.hypot(px - this.obj.x, pz - this.obj.z), look = d < 6 ? clamp(angleDiff(this.obj.plan.rot, Math.atan2(px - this.obj.x, pz - this.obj.z)), -0.9, 0.9) : Math.sin(this.t * 0.4) * 0.3; r.add('head', 0, look * 0.7, 0); r.add('chest', 0, look * 0.25, 0); r.add('cloak', 0.1 + Math.sin(this.t * 1.5) * 0.03, 0, 0); r.commit(); this.fx.r = 0.6; this.fx.g = 0.9; this.fx.b = 0.8; this.fx.a = hover ? 0.12 : 0; const v = this.obj.state !== 'broken'; if (this.mesh.isVisible !== v) this.mesh.isVisible = v; }
  dispose() { this.casters.remove(this.mesh); this.rig.dispose(); this.mesh.dispose(false, false); }
}
