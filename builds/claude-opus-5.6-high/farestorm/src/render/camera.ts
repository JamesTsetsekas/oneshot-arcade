/** Spring chase camera: speed FOV, drift lean, look-ahead, free-look, glances and wall avoidance. */
import { UniversalCamera } from "@babylonjs/core/Cameras/universalCamera";
import { Vector3 } from "@babylonjs/core/Maths/math.vector";
import type { Scene } from "@babylonjs/core/scene";
import { clamp, damp, lerp, V3, wrapAngle } from "../core/math";

export interface CamTarget { pos: V3; yaw: number; vel: V3; slip: number; speed: number; boost: boolean; air: number; reversing: boolean }
export interface CamInput { lookX: number; lookY: number; glance: number; back: boolean }
export type CamMode = "near" | "far" | "bumper";
export class ChaseCamera {
  readonly cam: UniversalCamera; mode: CamMode = "near"; private yaw = 0; private y = 0; private roll = 0; private fov = 0.86; private shake = 0; private free = 0; private freeY = 0; private idle = 9; private dist = 6.2; private airPull = 0; private t = 0;
  shakeScale = 1; fovScale = 1; reduced = false; cast: ((from: V3, dir: V3, len: number) => number) | null = null;
  constructor(scene: Scene) { this.cam = new UniversalCamera("chase", new Vector3(0, 10, -10), scene); this.cam.minZ = 0.25; this.cam.maxZ = 2400; this.cam.inputs.clear(); this.cam.fov = this.fov; }
  snap(t: CamTarget): void { this.yaw = t.yaw; this.y = t.pos.y; this.free = 0; this.roll = 0; }
  hit(impact: number): void { this.shake = Math.min(1, this.shake + impact * 0.035); }
  update(t: CamTarget, i: CamInput, dt: number): void {
    this.t += dt; const sp = Math.hypot(t.vel.x, t.vel.z), dir = sp > 4 && !t.reversing ? Math.atan2(t.vel.x, t.vel.z) : t.yaw, want = t.yaw + wrapAngle(dir - t.yaw) * 0.55;
    this.yaw += wrapAngle(want - this.yaw) * (1 - Math.exp(-(t.reversing ? 2.5 : 6.2) * dt));
    if (Math.abs(i.lookX) + Math.abs(i.lookY) > 0.01) { this.idle = 0; this.free = clamp(this.free + i.lookX, -2.6, 2.6); this.freeY = clamp(this.freeY + i.lookY, -0.25, 0.6); } else { this.idle += dt; if (this.idle > 0.8) { this.free = damp(this.free, 0, 5, dt); this.freeY = damp(this.freeY, 0, 5, dt); } }
    const off = i.back ? Math.PI : i.glance * 1.15 + this.free, yaw = this.yaw + off, k = clamp(sp / 46, 0, 1), bump = this.mode === "bumper";
    const targetFov = (lerp(0.87, 1.09, k) + (t.boost ? (this.reduced ? 0.03 : 0.11) : 0)) * this.fovScale; this.fov = damp(this.fov, targetFov, 4, dt); this.cam.fov = this.fov;
    this.airPull = damp(this.airPull, t.air > 0.3 && !this.reduced ? 1 : 0, 3, dt); this.y = damp(this.y, t.pos.y, t.air > 0 ? 9 : 14, dt);
    const D = bump ? -1.3 : (this.mode === "far" ? 9.2 : 6.4) + this.airPull * 1.6, H = bump ? 0.75 : (this.mode === "far" ? 3.7 : 2.45) + this.airPull * 0.7 - (t.boost && !this.reduced ? 0.35 : 0) + this.freeY * 4;
    this.dist = D; const s = Math.sin(yaw), c = Math.cos(yaw), base = { x: t.pos.x, y: this.y + 0.9, z: t.pos.z }; let dx = -s * D, dy = H - 0.9, dz = -c * D; const L = Math.hypot(dx, dy, dz);
    if (!bump && this.cast) { const free = this.cast(base, { x: dx / L, y: dy / L, z: dz / L }, L + 0.4), q = clamp((free - 0.4) / L, 0.18, 1); dx *= q; dz *= q; dy = dy * q + (1 - q) * 0.9; }
    this.shake = Math.max(0, this.shake - dt * 3.2); const sh = this.reduced ? 0 : this.shake * this.shake * 0.4 * this.shakeScale;
    this.cam.position.set(base.x + dx + Math.sin(this.t * 71) * sh, base.y + dy + Math.sin(this.t * 83) * sh, base.z + dz + Math.cos(this.t * 67) * sh);
    const ahead = i.back ? 4 : lerp(3, 9, k); this.cam.setTarget(new Vector3(t.pos.x + s * (bump ? 12 : ahead), this.y + (bump ? 0.7 : 1.25) - this.freeY * 2, t.pos.z + c * (bump ? 12 : ahead)));
    this.roll = damp(this.roll, this.reduced ? 0 : clamp(-t.slip * 0.09, -0.06, 0.06), 5, dt); this.cam.rotation.z = this.roll;
  }
  /** Slow beauty orbit for menus. */
  orbit(p: V3, a: number, dist: number, h: number, aimY: number, shift: number, dt: number): void { this.fov = damp(this.fov, 0.72, 4, dt); this.cam.fov = this.fov; const s = Math.sin(a), c = Math.cos(a); this.cam.position.set(p.x + s * dist, p.y + h, p.z + c * dist); this.cam.setTarget(new Vector3(p.x + c * shift, p.y + aimY, p.z - s * shift)); this.cam.rotation.z = 0; }
  get modeDist(): number { return this.dist; }
}
