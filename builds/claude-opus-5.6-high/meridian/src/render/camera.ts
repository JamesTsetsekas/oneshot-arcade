import type { FreeCamera } from '@babylonjs/core/Cameras/freeCamera';
import { type V3, clamp, damp, dampAngle, lerp, smoothstep, wrapAngle, yawOf } from '../core/math';
import type { Sim } from '../session/sim';
import { G } from '../sim/physics';
import { rayActor } from '../combat/combat';
import { WEAPONS } from '../combat/weapons';
import { WATER_Y } from '../world/layout';

export interface CamOpts { fov: number; sens: number; aimSens: number; invertY: boolean; recenter: boolean; camReturn: number; reducedMotion: boolean; aimAssist: boolean }
const HV = (h: number, aspect: number): number => 2 * Math.atan(Math.tan((h * Math.PI) / 360) / Math.max(1.2, aspect));
/** Shoulder boom on foot, spring chase in vehicles, plus the crosshair ray both use to aim. */
export class CameraRig {
  yaw = Math.PI / 2; pitch = -0.08; side = 1; mode = 0; readonly pos: V3 = { x: 0, y: 3, z: 0 }; readonly fwd: V3 = { x: 0, y: 0, z: 1 }; readonly right: V3 = { x: 1, y: 0, z: 0 }; readonly up: V3 = { x: 0, y: 1, z: 0 }; aimPoint: V3 | null = null; aimOnTarget = false; indoors = false;
  private sideT = 1; private dist = 3.2; private fov = 85; private aim = 0; private free = 0; private freeYaw = 0; private freePitch = 0; private vyaw = 0; private vpos: V3 = { x: 0, y: 0, z: 0 }; private shake = 0; private t = 0; private wasIn = false; private boom = 5; private height = 0; private back = 0; cine: { from: V3; to: V3; look: V3; t: number; dur: number } | null = null;
  constructor(readonly cam: FreeCamera, private sim: Sim) {}
  bump(k: number): void { this.shake = Math.min(1, this.shake + k); }
  snap(): void { this.yaw = this.sim.player.actor.yaw; this.pitch = -0.08; this.wasIn = false; this.dist = 1; this.height = this.sim.player.pos.y; }
  update(dt: number, dx: number, dy: number, aiming: boolean, lookBack: boolean, alpha: number, o: CamOpts, vpose: { p: V3; q: { x: number; y: number; z: number; w: number } } | null, aspect: number): void {
    const p = this.sim.player, a = p.actor, v = p.vehicle, k = 0.0022 * o.sens * (aiming ? o.aimSens * WEAPONS[p.weapon].zoom / 0.72 : 1), iy = o.invertY ? -1 : 1; this.t += dt; this.aim = damp(this.aim, aiming && !a.swimming ? 1 : 0, 14, dt); this.sideT = damp(this.sideT, this.side, 10, dt);
    let px: number, py: number, pz: number, fov: number, roll = 0;
    if (v && vpose && a.pose !== 'enter') {
      if (!this.wasIn) { this.wasIn = true; this.vyaw = v.yaw; this.freeYaw = wrapAngle(this.yaw - v.yaw); this.freePitch = 0; this.free = 0.4; this.vpos = { ...vpose.p }; this.boom = 4; }
      if (Math.abs(dx) + Math.abs(dy) > 0.5) this.free = o.camReturn; if (aiming) this.free = Math.max(this.free, 0.3); this.free -= dt; this.freeYaw = wrapAngle(this.freeYaw + dx * k); this.freePitch = clamp(this.freePitch - dy * k * iy, -0.6, 0.5); if (this.free <= 0 && v.speed > 1.5) { this.freeYaw = damp(this.freeYaw, 0, 3.2, dt); this.freePitch = damp(this.freePitch, 0, 3.2, dt); }
      const rev = v.fwdSpeed < -1.5, vy = v.speed > 3 && !rev && v.grounded > 0 ? yawOf(v.vel.x, v.vel.z) : v.yaw, want = v.yaw + clamp(wrapAngle(vy - v.yaw), -0.7, 0.7) * 0.55; this.vyaw = v.grounded ? dampAngle(this.vyaw, want, 5.2, dt) : this.vyaw; this.back = damp(this.back, rev && this.free <= 0 ? 1 : 0, 3, dt);
      const yaw = lookBack ? v.yaw + Math.PI : this.vyaw + this.freeYaw + this.back * Math.PI * 0, base = v.spec.cam * (this.mode === 1 ? 1.4 : 1), sp = clamp(v.speed / 48, 0, 1); this.yaw = yaw; const pitch = clamp(-0.13 + this.freePitch, -0.75, 0.4); this.pitch = pitch;
      const e = 1 - Math.exp(-16 * dt), T = vpose.p; this.vpos.x += (T.x - this.vpos.x) * (1 - Math.exp(-30 * dt)); this.vpos.z += (T.z - this.vpos.z) * (1 - Math.exp(-30 * dt)); this.vpos.y += (T.y - this.vpos.y) * e; if (Math.hypot(T.x - this.vpos.x, T.z - this.vpos.z) > 4) this.vpos = { ...T };
      this.vpos.x = T.x; this.vpos.z = T.z; const cp = Math.cos(pitch), s = Math.sin(yaw), c = Math.cos(yaw);
      if (this.mode === 2 && !lookBack) { const h = v.toWorld(0, v.spec.height * (v.isBike ? 1.22 : 0.86), v.isBike ? 0.1 : v.spec.len * 0.12); px = h.x + (T.x - v.pos.x); py = h.y; pz = h.z + (T.z - v.pos.z); this.yaw = v.yaw + this.freeYaw; this.pitch = this.freePitch + (v.grounded > 1 ? Math.asin(clamp(v.fwd().y, -0.5, 0.5)) : 0) - 0.03; }
      else {
        const ox = this.vpos.x, oy = this.vpos.y + v.spec.height * 0.72 + 0.42, oz = this.vpos.z, len = base + sp * 1.1 + (aiming ? -1.6 : 0), side = aiming ? 0.7 : 0, d = { x: -s * cp + (c * side) / len, y: -Math.sin(pitch), z: -c * cp - (s * side) / len }, l = Math.hypot(d.x, d.y, d.z); d.x /= l; d.y /= l; d.z /= l;
        const hit = this.sim.phys.boom({ x: ox, y: oy, z: oz }, d, len, v.body) - 0.12; this.boom = hit < this.boom ? Math.max(0.9, hit) : damp(this.boom, Math.max(0.9, hit), 5, dt); px = ox + d.x * this.boom; py = oy + d.y * this.boom; pz = oz + d.z * this.boom;
      }
      fov = lerp(Math.max(78, o.fov - 7), Math.min(96, o.fov + 11), o.reducedMotion ? 0 : sp * sp * 0.4 + sp * 0.6) - this.aim * 14; this.height = a.pos.y; roll = v.isBike && !o.reducedMotion ? -v.lean * 0.1 : 0;
    } else {
      if (this.wasIn) { this.wasIn = false; this.pitch = clamp(this.pitch, -0.35, 0.2); this.dist = 3; } this.yaw = wrapAngle(this.yaw + dx * k + p.recoilYaw * dt * 6); this.pitch = clamp(this.pitch - dy * k * iy + p.recoilPitch * dt * 9, -1.25, 1.15);
      if (o.recenter && a.speed > 1.5 && !aiming && Math.abs(dx) < 0.5) this.yaw = dampAngle(this.yaw, a.yaw, 1.1, dt);
      const ax = lerp(a.prev.x, a.pos.x, alpha), ay = lerp(a.prev.y, a.pos.y, alpha), az = lerp(a.prev.z, a.pos.z, alpha), hide = a.crouch ? 1.08 : a.pose === 'down' ? 0.7 : a.swimming ? 1.55 : 1.38; this.height = damp(this.height, ay + hide, a.grounded ? 14 : 24, dt); if (Math.abs(this.height - ay - hide) > 1.5) this.height = ay + hide;
      const s = Math.sin(this.yaw), c = Math.cos(this.yaw), cp = Math.cos(this.pitch), sp = Math.sin(this.pitch), sh = this.sideT * lerp(0.42, 0.66, this.aim), O = { x: ax, y: this.height, z: az }, want = lerp(this.indoors ? 2.5 : 3.35, 2.05, this.aim);
      // Shoulder first, then the boom, so the lens never ends up inside a wall beside the player.
      const so = { x: c * Math.sign(sh), y: 0, z: -s * Math.sign(sh) }, sl = Math.max(0.05, Math.min(Math.abs(sh), this.sim.phys.boom(O, so, Math.abs(sh) + 0.05) - 0.03)), S = { x: O.x + so.x * sl, y: O.y + 0.12, z: O.z + so.z * sl }, d = { x: -s * cp, y: -sp, z: -c * cp }, hit = Math.max(0.35, this.sim.phys.boom(S, d, want) - 0.06); this.dist = hit < this.dist ? hit : damp(this.dist, hit, 7, dt);
      px = S.x + d.x * this.dist; py = S.y + d.y * this.dist + 0.1; pz = S.z + d.z * this.dist; fov = lerp(o.fov + (a.speed > 5.4 && !o.reducedMotion ? 4 : 0), o.fov * WEAPONS[p.weapon].zoom, this.aim);
    }
    const gh = this.sim.world.height(px, pz); py = Math.max(py, gh > -5 ? gh + 0.22 : WATER_Y + 0.25);
    this.shake = Math.max(0, this.shake - dt * 2.4); const q = o.reducedMotion ? 0 : this.shake * this.shake * 0.05, nx = Math.sin(this.t * 47) * q, ny = Math.sin(this.t * 61 + 2) * q; let yaw = this.yaw + nx, pitch = this.pitch + ny;
    if (this.cine) { const m = this.cine; m.t += dt; const e = smoothstep(0, 1, m.t / m.dur); px = lerp(m.from.x, m.to.x, e); py = lerp(m.from.y, m.to.y, e); pz = lerp(m.from.z, m.to.z, e); const lx = m.look.x - px, ly = m.look.y - py, lz = m.look.z - pz; yaw = yawOf(lx, lz); pitch = Math.atan2(ly, Math.hypot(lx, lz)); fov = 62; roll = 0; if (m.t >= m.dur) this.cine = null; }
    this.pos.x = px; this.pos.y = py; this.pos.z = pz; this.fov = this.cine ? fov : damp(this.fov, fov, 9, dt); const C = this.cam; C.position.set(px, py, pz); C.rotation.set(-pitch, yaw, roll); C.fov = HV(this.fov, aspect);
    const cp = Math.cos(pitch), sy = Math.sin(yaw), cy = Math.cos(yaw), sp = Math.sin(pitch); this.fwd.x = sy * cp; this.fwd.y = sp; this.fwd.z = cy * cp; this.right.x = cy; this.right.z = -sy; this.up.x = -sy * sp; this.up.y = cp; this.up.z = -cy * sp;
    const V = this.sim.viewer; V.x = px; V.y = py; V.z = pz; V.yaw = yaw; V.set = !this.cine;
    // What is under the crosshair? The muzzle then aims at that exact point.
    const F = this.fwd, near = v ? 2 : this.dist * 0.92, from = { x: px + F.x * near, y: py + F.y * near, z: pz + F.z * near }, h = this.sim.phys.cast(from, F, 240, G.STATIC | G.GROUND | G.VEHICLE | G.PROP, v?.body); let best = h ? h.dist : 240; this.aimOnTarget = false;
    if (aiming || p.armed) { let snap: { d: number; x: number; y: number; z: number } | null = null; for (const t of this.sim.actorsNear(px, pz, 120)) { if (t === a || t.dead) continue; const r = rayActor(from, F, t, best); if (r) { best = r.t; this.aimOnTarget = t.faction !== 'civ' && t.faction !== 'contact'; } else if (o.aimAssist && aiming && t.active && t.faction !== 'civ' && t.faction !== 'contact') { const dx2 = t.pos.x - from.x, dy2 = t.pos.y + 1.2 - from.y, dz2 = t.pos.z - from.z, l = Math.hypot(dx2, dy2, dz2), dot = (dx2 * F.x + dy2 * F.y + dz2 * F.z) / l; if (dot > 0.995 && l < 45 && (!snap || l < snap.d)) snap = { d: l, x: t.pos.x, y: t.pos.y + 1.2, z: t.pos.z }; } } if (snap && !this.aimOnTarget) { this.aimPoint = { x: snap.x, y: snap.y, z: snap.z }; this.aimOnTarget = true; return; } }
    this.aimPoint = { x: from.x + F.x * best, y: from.y + F.y * best, z: from.z + F.z * best };
  }
}
