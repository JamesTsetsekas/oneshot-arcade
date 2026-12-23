import * as THREE from 'three';
import { MAP } from '../world/glassRavine';
import { softGround } from './heightfield';

export const MIN_H = 24;
export const MAX_H = 68;
const PITCH = (55 * Math.PI) / 180;

/** RTS camera. Runs on unscaled render time, so it never stalls with the simulation. */
export class CameraRig {
  readonly cam = new THREE.PerspectiveCamera(45, 16 / 9, 2, 420);
  x = 80;
  z = 80;
  height = 40;
  yaw = 0;
  private cx = 80;
  private cz = 80;
  private ch = 40;
  private cyaw = 0;
  private cy = 3;
  private shakeT = 0;
  /** free orbit used behind the main menu */
  cinematic: { t: number; x: number; z: number } | null = null;

  jump(x: number, z: number, instant = false): void {
    this.x = x;
    this.z = z;
    this.clamp();
    if (instant) { this.cx = this.x; this.cz = this.z; this.ch = this.height; this.cyaw = this.yaw; this.cy = softGround(this.x, this.z); }
  }
  zoom(f: number): void { this.height = Math.max(MIN_H, Math.min(MAX_H, this.height * f)); this.clamp(); }

  /** Pan in screen directions, in world units. */
  pan(right: number, down: number): void {
    const c = Math.cos(this.yaw);
    const s = Math.sin(this.yaw);
    this.x += right * c + down * s;
    this.z += -right * s + down * c;
    this.clamp();
  }
  private clamp(): void {
    const m = 9 + this.height * 0.14;
    this.x = Math.max(m, Math.min(MAP - m, this.x));
    this.z = Math.max(m * 0.9, Math.min(MAP - m * 0.72, this.z));
  }

  update(dt: number, shake: number): void {
    const k = 1 - Math.exp(-dt * 16);
    if (this.cinematic) {
      this.cinematic.t += dt;
      const t = this.cinematic.t * 0.035;
      const cx = this.cinematic.x + Math.sin(t) * 3;
      const cz = this.cinematic.z + Math.cos(t * 0.8) * 2.5;
      const r = 27;
      const a = 0.5 + Math.sin(t * 0.7) * 0.3;
      this.cam.position.set(cx + Math.sin(a) * r, 24 + Math.sin(t * 1.3) * 2, cz + Math.cos(a) * r);
      this.cam.lookAt(cx - 4, 7, cz - 4);
      this.cam.updateMatrixWorld();
      return;
    }
    this.cx += (this.x - this.cx) * k;
    this.cz += (this.z - this.cz) * k;
    this.ch += (this.height - this.ch) * (1 - Math.exp(-dt * 10));
    this.cyaw += (this.yaw - this.cyaw) * (1 - Math.exp(-dt * 9));
    this.cy += (softGround(this.cx, this.cz) * 0.8 - this.cy) * (1 - Math.exp(-dt * 5));
    const back = this.ch / Math.tan(PITCH);
    this.shakeT += dt * 47;
    const sh = shake * this.ch * 0.0035;
    const ox = Math.sin(this.shakeT * 1.3) * sh;
    const oy = Math.cos(this.shakeT * 1.7) * sh;
    this.cam.position.set(this.cx + Math.sin(this.cyaw) * back + ox, this.cy + this.ch + oy, this.cz + Math.cos(this.cyaw) * back);
    this.cam.rotation.set(-PITCH, this.cyaw, 0, 'YXZ');
    this.cam.updateMatrixWorld();
  }
  get smooth(): { x: number; z: number; h: number; y: number; yaw: number } { return { x: this.cx, z: this.cz, h: this.ch, y: this.cy, yaw: this.cyaw }; }
}
