import { Mesh } from '@babylonjs/core/Meshes/mesh';
import { VertexData } from '@babylonjs/core/Meshes/mesh.vertexData';
import { VertexBuffer } from '@babylonjs/core/Buffers/buffer';
import type { Material } from '@babylonjs/core/Materials/material';
import type { Scene } from '@babylonjs/core/scene';
import type { Actor } from '../character/actor';
import { type Quat, type V3, clamp, lerp, wrapAngle } from '../core/math';
import { WEAPONS } from '../combat/weapons';
import { BIND, J, JOINTS, type Item, PARENT, SLOTS, type Template, human, item, lookKey, slotColors } from './humans';
import { rot } from './vehicles';

const MAX_V = 46000, MAX_I = 230000;
interface Anim { r: Float32Array; hy: number; hz: number; col: Float32Array; look: unknown; t: number; seen: number }
export interface Body { a: Actor; at?: { p: V3; q: Quat } }
const LIMB = (r: Float32Array, j: number, x: number, y = 0, z = 0): void => { r[j * 3] = x; r[j * 3 + 1] = y; r[j * 3 + 2] = z; };

/** Every visible person is skinned on the CPU into one dynamic mesh: one draw call, one shadow draw, no per-actor scene nodes. */
export class CrowdView {
  readonly mesh: Mesh; private P = new Float32Array(MAX_V * 3); private N = new Float32Array(MAX_V * 3); private C = new Float32Array(MAX_V * 4).fill(1); private I = new Uint32Array(MAX_I); private templates = new Map<string, Template>(); private items = new Map<Item, Template | null>(); private anims = new Map<number, Anim>();
  private nv = 0; private ni = 0; private M = new Float32Array(JOINTS * 12); private frame = 0; count = 0; private lastI = 0; private tmp = new Float32Array(JOINTS * 3);
  rainy = 0; heads = new Map<number, V3>();
  constructor(scene: Scene, mat: Material) {
    this.mesh = new Mesh('crowd', scene); const d = new VertexData(); d.positions = this.P; d.normals = this.N; d.colors = this.C; d.indices = this.I; d.applyToMesh(this.mesh, true); this.mesh.material = mat; this.mesh.alwaysSelectAsActiveMesh = true; this.mesh.receiveShadows = true; this.mesh.hasVertexAlpha = false; this.mesh.isPickable = false; this.mesh.freezeWorldMatrix();
  }
  private pose(a: Actor, an: Anim, dt: number): { hy: number; hz: number; item: Item | null } {
    const r = this.tmp; r.fill(0); let hy = 0, hz = 0, it: Item | null = null, k = 11; const s = a.speed, ph = a.phase, t = a.poseT + a.id * 1.7, sk = a.look.tall, br = Math.sin(t * 1.7) * 0.025;
    const arms = (sw: number, bend: number): void => { LIMB(r, J.UAL, sw * 0.9, 0, -0.07); LIMB(r, J.UAR, -sw * 0.9, 0, 0.07); LIMB(r, J.FAL, -bend); LIMB(r, J.FAR, -bend); };
    const legs = (l: number, kl: number, q: number, kr: number): void => { LIMB(r, J.ThL, -l); LIMB(r, J.ShL, kl); LIMB(r, J.ThR, -q); LIMB(r, J.ShR, kr); LIMB(r, J.FoL, (l - kl) * 0.5); LIMB(r, J.FoR, (q - kr) * 0.5); };
    const walk = (): void => {
      const run = clamp((s - 2.6) / 2.4, 0, 1), f = (ph / (lerp(0.74, 1.12, run) * sk)) * Math.PI, m = Math.min(1, s / 1.4), sw = Math.sin(f), A = lerp(0.46, 0.86, run) * m, lk = (q: number): number => (0.12 + Math.max(0, Math.cos(q)) * lerp(0.72, 1.75, run)) * m;
      legs(sw * A + run * 0.12, lk(f), -sw * A + run * 0.12, lk(f + Math.PI)); arms(sw * lerp(0.4, 0.95, run) * m, lerp(0.22, 1.45, run) * Math.max(0.3, m)); hy = -Math.abs(Math.cos(f)) * lerp(0.018, 0.05, run) * m + run * 0.02 * Math.abs(sw); LIMB(r, J.Hips, run * 0.1, -sw * 0.1 * m, 0); LIMB(r, J.Chest, run * 0.12 + br, sw * 0.17 * m, 0); LIMB(r, J.Head, -run * 0.18, 0, 0);
      if (s < 0.25) { LIMB(r, J.UAL, 0.03, 0, -0.1); LIMB(r, J.UAR, 0.03, 0, 0.1); r[J.ThL * 3 + 2] = -0.05; r[J.ThR * 3 + 2] = 0.05; r[J.Head * 3 + 1] = Math.sin(t * 0.43) * 0.3; }
      if (!a.grounded && !a.swimming) { legs(0.55, 0.9, 0.05, 0.6); LIMB(r, J.UAL, -0.7, 0, -0.7); LIMB(r, J.UAR, -0.5, 0, 0.7); }
      if (a.crouch) { const c = 0.95; r[J.ThL * 3]! -= c; r[J.ThR * 3]! -= c; r[J.ShL * 3]! += c * 1.55; r[J.ShR * 3]! += c * 1.55; r[J.FoL * 3]! -= c * 0.5; r[J.FoR * 3]! -= c * 0.5; r[J.Hips * 3]! += 0.25; r[J.Chest * 3]! += 0.32; r[J.Head * 3]! -= 0.5; hy -= 0.3; }
    };
    const w = a.weapon; if (w && w !== 'fists') it = w;
    switch (a.pose) {
      case 'move': case 'enter': case 'talk': case 'phone': case 'film': case 'handsUp': case 'browse': case 'work': case 'music': case 'lean': case 'type': walk(); break;
      case 'sit': legs(1.52, 1.5, 1.45, 1.42); LIMB(r, J.UAL, -0.55, 0, 0.12); LIMB(r, J.UAR, -0.55, 0, -0.12); LIMB(r, J.FAL, -0.7); LIMB(r, J.FAR, -0.7); LIMB(r, J.Chest, 0.06 + br); LIMB(r, J.Head, 0.05, Math.sin(t * 0.4) * 0.4); hy = -0.43; hz = -0.05; break;
      case 'drive': { legs(1.5, 0.75, 1.42, 0.7); const st = clamp((a.vehicle?.steerAngle ?? 0) * 1.6, -0.6, 0.6); LIMB(r, J.UAL, -1.0 - st * 0.35, 0, 0.18); LIMB(r, J.UAR, -1.0 + st * 0.35, 0, -0.18); LIMB(r, J.FAL, -0.62); LIMB(r, J.FAR, -0.62); LIMB(r, J.Hips, -0.2); LIMB(r, J.Head, 0.15, st * 0.8); k = 9; break; }
      case 'ride': LIMB(r, J.Hips, 0.42); LIMB(r, J.Chest, 0.2); LIMB(r, J.Head, -0.5); LIMB(r, J.ThL, -1.42, 0, -0.22); LIMB(r, J.ThR, -1.42, 0, 0.22); LIMB(r, J.ShL, 1.62); LIMB(r, J.ShR, 1.62); LIMB(r, J.UAL, -1.38, 0, -0.18); LIMB(r, J.UAR, -1.38, 0, 0.18); LIMB(r, J.FAL, -0.42); LIMB(r, J.FAR, -0.42); break;
      case 'cower': legs(1.5, 2.3, 1.4, 2.2); LIMB(r, J.Hips, 0.35); LIMB(r, J.Chest, 0.55 + Math.sin(t * 19) * 0.015); LIMB(r, J.Head, 0.45); LIMB(r, J.UAL, -2.3, 0, 0.2); LIMB(r, J.UAR, -2.3, 0, -0.2); LIMB(r, J.FAL, -2); LIMB(r, J.FAR, -2); hy = -0.5; break;
      case 'down': case 'stunned': { const e = Math.min(1, a.poseT * 3.4); LIMB(r, J.Hips, -1.5 * e, 0, 0.06); LIMB(r, J.Chest, 0.05, 0.16); LIMB(r, J.Head, 0.06, 0.5); LIMB(r, J.UAL, -0.25, 0, -1.05 * e); LIMB(r, J.UAR, -0.15, 0, 0.75 * e); LIMB(r, J.FAL, -0.45); LIMB(r, J.FAR, -0.7); LIMB(r, J.ThL, -0.1, 0, -0.16); LIMB(r, J.ThR, -0.42, 0, 0.1); LIMB(r, J.ShR, 0.75); hy = -0.81 * e; if (a.pose === 'stunned') for (let i = 3; i < 45; i++) r[i]! += Math.sin(a.poseT * 60 + i * 2.1) * 0.05 * Math.max(0, 1 - a.poseT / 1.6); k = 14; break; }
      case 'cuffed': LIMB(r, J.UAL, 0.55, 0, 0.12); LIMB(r, J.UAR, 0.55, 0, -0.12); LIMB(r, J.FAL, 0.2, 0, 0.6); LIMB(r, J.FAR, 0.2, 0, -0.6); LIMB(r, J.ThL, 0.05); LIMB(r, J.ThR, 0.05); LIMB(r, J.ShL, 1.55); LIMB(r, J.ShR, 1.55); LIMB(r, J.Head, 0.4); hy = -0.42; break;
      case 'swim': { const f = t * 3.4; LIMB(r, J.Hips, 0.95); LIMB(r, J.Head, -0.75); LIMB(r, J.UAL, -2.2 - Math.sin(f) * 0.7, 0, -0.5); LIMB(r, J.UAR, -2.2 + Math.sin(f) * 0.7, 0, 0.5); LIMB(r, J.FAL, -0.4); LIMB(r, J.FAR, -0.4); legs(Math.sin(f * 1.4) * 0.35, 0.3, -Math.sin(f * 1.4) * 0.35, 0.3); hy = 0.28; break; }
      case 'vault': { const e = clamp(a.poseT / 0.55, 0, 1), m = Math.sin(e * Math.PI); legs(1.5 * m, 1.6 * m, 0.9 * m, 1.9 * m); LIMB(r, J.UAL, -1.1 * m, 0, -0.25); LIMB(r, J.UAR, -0.9 * m, 0, 0.7 * m); LIMB(r, J.FAL, -0.3); LIMB(r, J.Chest, 0.5 * m); hy = 0.05 * m; k = 18; break; }
    }
    if (a.swimming && a.pose === 'move') { const f = t * 3.4 + ph; LIMB(r, J.Hips, 0.9); LIMB(r, J.Chest, 0); LIMB(r, J.Head, -0.75); LIMB(r, J.UAL, -2.2 - Math.sin(f) * 0.8, 0, -0.4); LIMB(r, J.UAR, -2.2 + Math.sin(f) * 0.8, 0, 0.4); LIMB(r, J.FAL, -0.4); LIMB(r, J.FAR, -0.4); legs(Math.sin(f * 1.5) * 0.35, 0.3, -Math.sin(f * 1.5) * 0.35, 0.3); hy = 0.25; it = null; }
    // Upper-body overlays.
    const g = Math.sin(t * 2.6), h = Math.sin(t * 1.7 + 1);
    switch (a.pose) {
      case 'talk': LIMB(r, J.UAR, -0.55 - g * 0.18, 0, 0.12); LIMB(r, J.FAR, -1.25 + h * 0.35); LIMB(r, J.UAL, -0.2 + h * 0.1, 0, -0.1); LIMB(r, J.FAL, -0.7 - g * 0.2); LIMB(r, J.Head, g * 0.06, h * 0.14); break;
      case 'phone': LIMB(r, J.UAR, -0.75, 0, -0.08); LIMB(r, J.FAR, -1.75, 0, -0.25); LIMB(r, J.Head, 0.34); it = 'phone'; break;
      case 'film': LIMB(r, J.UAR, -1.45, 0, -0.12); LIMB(r, J.FAR, -0.42); LIMB(r, J.UAL, -1.35, 0, 0.32); LIMB(r, J.FAL, -0.6); it = 'phone'; break;
      case 'handsUp': LIMB(r, J.UAL, -2.6, 0, -0.35); LIMB(r, J.UAR, -2.6, 0, 0.35); LIMB(r, J.FAL, -0.55); LIMB(r, J.FAR, -0.55); it = null; k = 16; break;
      case 'browse': LIMB(r, J.UAR, -0.95 - g * 0.2, 0, 0.05); LIMB(r, J.FAR, -0.7 + h * 0.2); LIMB(r, J.Chest, 0.16); LIMB(r, J.Head, 0.28, h * 0.4); break;
      case 'work': if (a.id % 3 === 0) { it = 'broom'; LIMB(r, J.UAR, -0.7 + g * 0.25, 0, 0.1); LIMB(r, J.FAR, -0.75); LIMB(r, J.UAL, -0.9 + g * 0.25, 0, 0.35); LIMB(r, J.FAL, -0.8); LIMB(r, J.Chest, 0.18, g * 0.15); } else { LIMB(r, J.UAR, -0.95 + g * 0.3); LIMB(r, J.FAR, -0.9); LIMB(r, J.UAL, -0.95 - g * 0.3); LIMB(r, J.FAL, -0.9); LIMB(r, J.Chest, 0.2); LIMB(r, J.Head, 0.25); } break;
      case 'type': LIMB(r, J.UAR, -0.7); LIMB(r, J.FAR, -1.0 + g * 0.06); LIMB(r, J.UAL, -0.7); LIMB(r, J.FAL, -1.0 - g * 0.06); LIMB(r, J.Head, 0.22); break;
      case 'music': LIMB(r, J.UAR, -0.75, 0, -0.1); LIMB(r, J.FAR, -1.2 + Math.sin(t * 9) * 0.3); LIMB(r, J.UAL, -0.9, 0, -0.2); LIMB(r, J.FAL, -1.55); LIMB(r, J.Head, Math.sin(t * 4.5) * 0.12, 0.2); break;
      case 'lean': LIMB(r, J.UAL, -0.55, 0, 0.35); LIMB(r, J.FAL, -1.7, 0, 0.6); LIMB(r, J.UAR, -0.55, 0, -0.35); LIMB(r, J.FAR, -1.7, 0, -0.6); LIMB(r, J.Hips, -0.1); LIMB(r, J.ThL, -0.5); LIMB(r, J.ShL, 0.95); break;
    }
    const rec = Math.max(0, 1 - a.fireT * 9);
    if (a.active && w && w !== 'fists' && (a.pose === 'move' || a.pose === 'drive')) {
      const W = WEAPONS[w], long = W.slot === 'long';
      if (W.slot !== 'melee' && (a.aiming || a.fireT < 0.6)) { const p = a.aimPitch, cr = a.crouch ? 0.3 : 0; if (long) { LIMB(r, J.UAR, -1.05 - p - cr + rec * 0.15, 0, 0.32); LIMB(r, J.FAR, -0.62, 0, -0.42); LIMB(r, J.HaR, 0.12); LIMB(r, J.UAL, -1.32 - p - cr, 0, 0.55); LIMB(r, J.FAL, -0.36); r[J.Chest * 3 + 1] = 0.22; r[J.Head * 3 + 1] = -0.2; } else { LIMB(r, J.UAR, -1.48 - p - cr - rec * 0.25, 0, -0.1); LIMB(r, J.FAR, -0.09); LIMB(r, J.UAL, -1.36 - p - cr, 0, 0.42); LIMB(r, J.FAL, -0.42); } r[J.Head * 3] = -p * 0.5 - (a.crouch ? 0.4 : 0); k = 20; }
      else if (long) { LIMB(r, J.UAR, -0.35, 0, 0.12); LIMB(r, J.FAR, -0.95, 0, -0.55); LIMB(r, J.UAL, -0.75, 0, 0.5); LIMB(r, J.FAL, -0.9); }
      if (a.reloadT > 0) { LIMB(r, J.UAR, -0.85, 0, 0); LIMB(r, J.FAR, -1.05); LIMB(r, J.UAL, -0.75, 0, 0.35 + Math.sin(a.reloadT * 9) * 0.12); LIMB(r, J.FAL, -1.35 + Math.sin(a.reloadT * 9) * 0.35); LIMB(r, J.Head, 0.3); }
    }
    if (a.meleeT < 0.5 && a.active && !a.vehicle) { const e = a.meleeT / 0.5, sw = e < 0.3 ? e / 0.3 : 1 - (e - 0.3) / 0.7; LIMB(r, J.UAR, -2.5 + (e < 0.3 ? 0 : (e - 0.3) * 2.6), 0, 0.5 * (1 - e)); LIMB(r, J.FAR, -1.5 * (1 - sw)); r[J.Chest * 3 + 1] = e < 0.3 ? 0.5 : -0.5 * sw; r[J.Hips * 3]! += 0.15 * sw; k = 26; }
    if (a.hitT < 0.22 && a.active) { r[J.Chest * 3]! -= 0.3; r[J.Head * 3]! += 0.25; k = 22; }
    if (this.rainy > 0.35 && a.faction === 'civ' && !it && (a.pose === 'move' || a.pose === 'talk') && s < 2.6 && a.id % 5 < 3 && !a.vehicle) { it = 'umbrella'; LIMB(r, J.UAR, -0.62, 0, 0.05); LIMB(r, J.FAR, -2.05, 0, -0.1); }
    if (a.pose !== 'move' && a.pose !== 'drive' && it === w) it = a.pose === 'enter' ? null : it; if (a.faction === 'player' && a.vehicle && !a.aiming) it = null;
    const e = 1 - Math.exp(-k * dt); for (let i = 0; i < r.length; i++) an.r[i]! += (r[i]! - an.r[i]!) * e; an.hy += (hy - an.hy) * e; an.hz += (hz - an.hz) * e; return { hy: an.hy, hz: an.hz, item: it };
  }
  /** Forward kinematics into skinning matrices (3x4, row-major), including the actor's root transform. */
  private solve(an: Anim, px: number, py: number, pz: number, q: Quat, tall: number): void {
    const M = this.M, r = an.r;
    for (let j = 0; j < JOINTS; j++) {
      const ax = r[j * 3]!, ay = r[j * 3 + 1]!, az = r[j * 3 + 2]!, cx = Math.cos(ax), sx = Math.sin(ax), cy = Math.cos(ay), sy = Math.sin(ay), cz = Math.cos(az), sz = Math.sin(az);
      // R = Rx * Rz * Ry: swing first, then splay, then twist.
      const m00 = cz * cy, m01 = -sz, m02 = cz * sy, m10 = cx * sz * cy + sx * sy, m11 = cx * cz, m12 = cx * sz * sy - sx * cy, m20 = sx * sz * cy - cx * sy, m21 = sx * cz, m22 = sx * sz * sy + cx * cy;
      const o = j * 12, bx = BIND[j * 3]!, by = BIND[j * 3 + 1]!, bz = BIND[j * 3 + 2]!; let X: number, Y: number, Z: number;
      if (j === 0) {
        const { x, y, z, w } = q, a = 1 - 2 * (y * y + z * z), b = 2 * (x * y - w * z), c = 2 * (x * z + w * y), d = 2 * (x * y + w * z), e = 1 - 2 * (x * x + z * z), f = 2 * (y * z - w * x), g = 2 * (x * z - w * y), h = 2 * (y * z + w * x), i = 1 - 2 * (x * x + y * y), hy = by * tall + an.hy, hz = bz + an.hz;
        X = px + b * hy + c * hz; Y = py + e * hy + f * hz; Z = pz + h * hy + i * hz;
        M[0] = a * m00 + b * m10 + c * m20; M[1] = a * m01 + b * m11 + c * m21; M[2] = a * m02 + b * m12 + c * m22; M[4] = d * m00 + e * m10 + f * m20; M[5] = d * m01 + e * m11 + f * m21; M[6] = d * m02 + e * m12 + f * m22; M[8] = g * m00 + h * m10 + i * m20; M[9] = g * m01 + h * m11 + i * m21; M[10] = g * m02 + h * m12 + i * m22;
      } else {
        const p = PARENT[j]! * 12, dx = bx - BIND[PARENT[j]! * 3]!, dy = (by - BIND[PARENT[j]! * 3 + 1]!) * tall, dz = bz - BIND[PARENT[j]! * 3 + 2]!, a = M[p]!, b = M[p + 1]!, c = M[p + 2]!, d = M[p + 4]!, e = M[p + 5]!, f = M[p + 6]!, g = M[p + 8]!, h = M[p + 9]!, i = M[p + 10]!;
        X = this.J[PARENT[j]! * 3]! + a * dx + b * dy + c * dz; Y = this.J[PARENT[j]! * 3 + 1]! + d * dx + e * dy + f * dz; Z = this.J[PARENT[j]! * 3 + 2]! + g * dx + h * dy + i * dz;
        M[o] = a * m00 + b * m10 + c * m20; M[o + 1] = a * m01 + b * m11 + c * m21; M[o + 2] = a * m02 + b * m12 + c * m22; M[o + 4] = d * m00 + e * m10 + f * m20; M[o + 5] = d * m01 + e * m11 + f * m21; M[o + 6] = d * m02 + e * m12 + f * m22; M[o + 8] = g * m00 + h * m10 + i * m20; M[o + 9] = g * m01 + h * m11 + i * m21; M[o + 10] = g * m02 + h * m12 + i * m22;
      }
      this.J[j * 3] = X; this.J[j * 3 + 1] = Y; this.J[j * 3 + 2] = Z;
    }
    for (let j = 0; j < JOINTS; j++) { const o = j * 12, bx = BIND[j * 3]!, by = BIND[j * 3 + 1]! * tall, bz = BIND[j * 3 + 2]!; for (let k = 0; k < 3; k++) M[o + k * 4 + 3] = this.J[j * 3 + k]! - (M[o + k * 4]! * bx + M[o + k * 4 + 1]! * by + M[o + k * 4 + 2]! * bz); }
  }
  private J = new Float32Array(JOINTS * 3);
  private emit(t: Template, col: Float32Array, build: number, tall: number): void {
    if (this.nv + t.count > MAX_V || this.ni + t.I.length > MAX_I) return;
    const { P, N, C, M } = this, tp = t.P, tn = t.N, tb = t.B, tw = t.W, tc = t.C; let o = this.nv * 3, oc = this.nv * 4;
    for (let v = 0, i = 0; v < t.count; v++, i += 3, o += 3, oc += 4) {
      const x = tp[i]! * build, y = tp[i + 1]! * tall, z = tp[i + 2]! * build, nx = tn[i]!, ny = tn[i + 1]!, nz = tn[i + 2]!, a = tb[v * 2]! * 12, w = tw[v]!;
      let X = M[a]! * x + M[a + 1]! * y + M[a + 2]! * z + M[a + 3]!, Y = M[a + 4]! * x + M[a + 5]! * y + M[a + 6]! * z + M[a + 7]!, Z = M[a + 8]! * x + M[a + 9]! * y + M[a + 10]! * z + M[a + 11]!, A = M[a]! * nx + M[a + 1]! * ny + M[a + 2]! * nz, B = M[a + 4]! * nx + M[a + 5]! * ny + M[a + 6]! * nz, D = M[a + 8]! * nx + M[a + 9]! * ny + M[a + 10]! * nz;
      if (w < 1) { const b = tb[v * 2 + 1]! * 12, u = 1 - w; X = X * w + (M[b]! * x + M[b + 1]! * y + M[b + 2]! * z + M[b + 3]!) * u; Y = Y * w + (M[b + 4]! * x + M[b + 5]! * y + M[b + 6]! * z + M[b + 7]!) * u; Z = Z * w + (M[b + 8]! * x + M[b + 9]! * y + M[b + 10]! * z + M[b + 11]!) * u; A = A * w + (M[b]! * nx + M[b + 1]! * ny + M[b + 2]! * nz) * u; B = B * w + (M[b + 4]! * nx + M[b + 5]! * ny + M[b + 6]! * nz) * u; D = D * w + (M[b + 8]! * nx + M[b + 9]! * ny + M[b + 10]! * nz) * u; }
      P[o] = X; P[o + 1] = Y; P[o + 2] = Z; N[o] = A; N[o + 1] = B; N[o + 2] = D; const c = tc[v]! * 3; C[oc] = col[c]!; C[oc + 1] = col[c + 1]!; C[oc + 2] = col[c + 2]!;
    }
    const I = this.I, ti = t.I, b = this.nv; let n = this.ni; for (let k = 0; k < ti.length; k++) I[n++] = ti[k]! + b; this.ni = n; this.nv += t.count;
  }
  private item(k: Item): Template | null { let t = this.items.get(k); if (t === undefined) this.items.set(k, (t = item(k))); return t; }

  update(list: readonly Body[], alpha: number, dt: number, cam: V3, fx: number, fz: number): void {
    this.nv = this.ni = 0; this.frame++; this.count = 0; this.heads.clear();
    for (const { a, at } of list) {
      const x = at ? at.p.x : lerp(a.prev.x, a.pos.x, alpha), y = at ? at.p.y : lerp(a.prev.y, a.pos.y, alpha), z = at ? at.p.z : lerp(a.prev.z, a.pos.z, alpha), dx = x - cam.x, dz = z - cam.z, d = Math.hypot(dx, dz);
      if (d > 130 || (d > 6 && dx * fx + dz * fz < -4 && d > 25)) continue;
      let an = this.anims.get(a.id); if (!an) this.anims.set(a.id, (an = { r: new Float32Array(JOINTS * 3), hy: 0, hz: 0, col: new Float32Array(SLOTS * 3), look: null, t: 0, seen: 0 })); if (an.look !== a.look) { slotColors(a.look, an.col); an.look = a.look; } const first = this.frame - an.seen > 30; an.seen = this.frame;
      const p = this.pose(a, an, first ? 9 : dt), yaw = a.prevYaw + wrapAngle(a.yaw - a.prevYaw) * alpha, q = at ? at.q : { x: 0, y: Math.sin(yaw / 2), z: 0, w: Math.cos(yaw / 2) }, lod = d > 34 ? 1 : 0, key = lookKey(a.look, lod); let t = this.templates.get(key); if (!t) this.templates.set(key, (t = human(a.look, lod)));
      this.solve(an, x, y, z, q, a.look.tall); this.emit(t, an.col, a.look.build, a.look.tall); if (p.item && d < 70) { const w = this.item(p.item); if (w) this.emit(w, an.col, 1, a.look.tall); } this.count++;
      if (d < 40) this.heads.set(a.id, { x: this.J[J.Head * 3]!, y: this.J[J.Head * 3 + 1]! + 0.2, z: this.J[J.Head * 3 + 2]! });
    }
    if (this.frame % 600 === 0) for (const [id, an] of this.anims) if (this.frame - an.seen > 1200) this.anims.delete(id);
    for (let k = this.ni; k < this.lastI; k++) this.I[k] = 0; const used = Math.max(this.ni, this.lastI); this.lastI = this.ni; void used;
    const m = this.mesh; m.isVisible = this.ni > 0; if (!this.ni) return;
    const up = (k: string, data: Float32Array, st: number): void => { const b = m.getVertexBuffer(k)!; b.updateDirectly(data.subarray(0, this.nv * st), 0); }; up(VertexBuffer.PositionKind, this.P, 3); up(VertexBuffer.NormalKind, this.N, 3); up(VertexBuffer.ColorKind, this.C, 4); m.updateIndices(this.I.subarray(0, this.ni), 0, true); const sm = m.subMeshes[0]!; sm.indexStart = 0; sm.indexCount = this.ni; sm.verticesStart = 0; sm.verticesCount = this.nv;
  }
}
export { rot };
