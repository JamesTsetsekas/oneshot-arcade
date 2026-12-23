import { Skeleton } from '@babylonjs/core/Bones/skeleton';
import { Bone } from '@babylonjs/core/Bones/bone';
import { Matrix, Quaternion, Vector3 } from '@babylonjs/core/Maths/math.vector';
import type { Mesh } from '@babylonjs/core/Meshes/mesh';
import type { Scene } from '@babylonjs/core/scene';
import { clamp, lerp, smooth } from '../core/math';

export interface JointDef { name: string; parent: number; at: [number, number, number] }
/** Joint offsets are relative to the parent; `abs` gives model-space rest positions for modelling. */
export class RigDef {
  index: Record<string, number> = {}; abs: [number, number, number][] = [];
  constructor(public joints: JointDef[]) {
    joints.forEach((j, i) => { this.index[j.name] = i; const p = j.parent >= 0 ? this.abs[j.parent]! : [0, 0, 0]; this.abs.push([p[0]! + j.at[0], p[1]! + j.at[1], p[2]! + j.at[2]]); });
  }
}
export type Pose = Record<string, [number, number, number] | [number, number, number, number, number, number]>;
/** Every attack is a coil (anticipation) and a strike pose. Sim timings drive the clock; poses only follow. */
export interface Clip { coil: Pose; strike: Pose; settle?: Pose }

const q = new Quaternion(), v = new Vector3(), one = new Vector3(1, 1, 1);
export class RigInstance {
  skeleton: Skeleton; bones: Bone[] = []; rot: Float32Array; off: Float32Array; scl: Float32Array;
  constructor(public def: RigDef, mesh: Mesh, scene: Scene) {
    this.skeleton = new Skeleton('s', 's', scene); this.skeleton.useTextureToStoreBoneMatrices = true;
    def.joints.forEach((j, i) => { this.bones.push(new Bone(j.name, this.skeleton, j.parent >= 0 ? this.bones[j.parent]! : null, Matrix.Translation(...j.at))); this.bones[i]!._index = i; });
    mesh.skeleton = this.skeleton; const n = def.joints.length;
    this.rot = new Float32Array(n * 3); this.off = new Float32Array(n * 3); this.scl = new Float32Array(n).fill(1);
  }
  reset() { this.rot.fill(0); this.off.fill(0); this.scl.fill(1); }
  add(name: string, x: number, y: number, z: number) { const i = this.def.index[name]; if (i === undefined) return; this.rot[i * 3]! += x; this.rot[i * 3 + 1]! += y; this.rot[i * 3 + 2]! += z; }
  move(name: string, x: number, y: number, z: number) { const i = this.def.index[name]; if (i === undefined) return; this.off[i * 3]! += x; this.off[i * 3 + 1]! += y; this.off[i * 3 + 2]! += z; }
  scale(name: string, s: number) { const i = this.def.index[name]; if (i !== undefined) this.scl[i] = s; }
  /** Blend toward an absolute pose for the named joints. */
  blend(p: Pose, w: number) {
    if (w <= 0) return;
    for (const k in p) { const i = this.def.index[k]; if (i === undefined) continue; const t = p[k]!; for (let a = 0; a < 3; a++) this.rot[i * 3 + a] = lerp(this.rot[i * 3 + a]!, t[a]!, w); if (t.length > 3) for (let a = 0; a < 3; a++) this.off[i * 3 + a] = lerp(this.off[i * 3 + a]!, t[a + 3]!, w); }
  }
  commit() {
    for (let i = 0; i < this.bones.length; i++) {
      const j = this.def.joints[i]!, r = this.rot, o = this.off;
      Quaternion.RotationYawPitchRollToRef(r[i * 3 + 1]!, r[i * 3]!, r[i * 3 + 2]!, q);
      v.set(j.at[0] + o[i * 3]!, j.at[1] + o[i * 3 + 1]!, j.at[2] + o[i * 3 + 2]!); one.setAll(this.scl[i]!);
      Matrix.ComposeToRef(one, q, v, this.bones[i]!.getLocalMatrix());
    }
    (this.skeleton as unknown as { _isDirty: boolean })._isDirty = true;
  }
  /** Joint position in model space after commit (for weapon trails and muzzle points). */
  jointPos(name: string, tip: [number, number, number], out: Vector3) {
    const i = this.def.index[name]; if (i === undefined) { out.set(0, 1, 0); return out; }
    let x = tip[0], y = tip[1], z = tip[2];
    for (let b = i; b >= 0; b = this.def.joints[b]!.parent) { const m = this.bones[b]!.getLocalMatrix().m; const X = x * m[0]! + y * m[4]! + z * m[8]! + m[12]!, Y = x * m[1]! + y * m[5]! + z * m[9]! + m[13]!, Z = x * m[2]! + y * m[6]! + z * m[10]! + m[14]!; x = X; y = Y; z = Z; }
    out.set(x, y, z); return out;
  }
  dispose() { this.skeleton.dispose(); }
}

/* ---------- humanoid ---------- */
export const HUMAN = new RigDef([
  { name: 'hips', parent: -1, at: [0, 0.95, 0] }, { name: 'spine', parent: 0, at: [0, 0.12, 0] }, { name: 'chest', parent: 1, at: [0, 0.24, 0] }, { name: 'head', parent: 2, at: [0, 0.34, 0] },
  { name: 'armR', parent: 2, at: [0.27, 0.2, 0] }, { name: 'foreR', parent: 4, at: [0.03, -0.3, 0] }, { name: 'handR', parent: 5, at: [0, -0.28, 0.02] },
  { name: 'armL', parent: 2, at: [-0.27, 0.2, 0] }, { name: 'foreL', parent: 7, at: [-0.03, -0.3, 0] }, { name: 'handL', parent: 8, at: [0, -0.28, 0.02] },
  { name: 'legR', parent: 0, at: [0.12, -0.03, 0] }, { name: 'shinR', parent: 10, at: [0, -0.44, 0] }, { name: 'legL', parent: 0, at: [-0.12, -0.03, 0] }, { name: 'shinL', parent: 12, at: [0, -0.44, 0] },
  { name: 'cloak', parent: 2, at: [0, 0.2, -0.17] }, { name: 'cloak2', parent: 14, at: [0, -0.45, -0.04] }, { name: 'extra', parent: 2, at: [0, 0, 0] },
]);
export const H = HUMAN.index as Record<string, number>;

/** Weapon hangs from the hand pointing up-forward: rest grip tilts it so idle looks held, not dangling. */
export const CLIPS: Record<string, Clip> = {
  swing: { coil: { chest: [-0.1, 0.75, 0], spine: [0, 0.3, 0], armR: [-1.1, 0.3, 1.5], foreR: [-1.3, 0, 0], handR: [0.3, 0, 0], armL: [-0.7, 0, -0.3], foreL: [-1, 0, 0], hips: [0, 0.2, 0, 0, -0.05, -0.06] }, strike: { chest: [0.32, -0.85, 0], spine: [0.12, -0.35, 0], armR: [-1.35, -0.9, 0.35], foreR: [-0.25, 0, 0], handR: [1.1, 0, 0], armL: [0.3, 0, -0.6], foreL: [-0.8, 0, 0], hips: [0, -0.25, 0, 0, -0.1, 0.14], legR: [0.45, 0, 0], legL: [-0.5, 0, 0] } },
  swing2: { coil: { chest: [0, -0.9, 0], spine: [0, -0.3, 0], armR: [-1.4, -1.2, 0.2], foreR: [-1.2, 0, 0], handR: [0.4, 0, 0], armL: [-0.5, 0, -0.4], foreL: [-1.1, 0, 0] }, strike: { chest: [0.18, 0.8, 0], spine: [0.1, 0.35, 0], armR: [-1.2, 0.6, 1.25], foreR: [-0.2, 0, 0], handR: [1.1, 0, 0], armL: [0.2, 0, -0.7], foreL: [-0.7, 0, 0], hips: [0, 0.2, 0, 0, -0.08, 0.12], legL: [0.45, 0, 0], legR: [-0.45, 0, 0] } },
  overhead: { coil: { chest: [-0.4, 0.15, 0], spine: [-0.25, 0, 0], armR: [-2.9, 0, 0.25], foreR: [-0.7, 0, 0], handR: [0, 0, 0], armL: [-2.8, 0, -0.25], foreL: [-0.8, 0, 0], head: [0.25, 0, 0], hips: [0, 0, 0, 0, 0.05, -0.1] }, strike: { chest: [0.75, 0, 0], spine: [0.4, 0, 0], armR: [-1.05, -0.25, 0], foreR: [-0.1, 0, 0], handR: [1.2, 0, 0], armL: [-1, 0.25, 0], foreL: [-0.2, 0, 0], head: [-0.4, 0, 0], hips: [0.1, 0, 0, 0, -0.2, 0.18], legR: [0.3, 0, 0], legL: [-0.65, 0, 0], shinL: [0.6, 0, 0] } },
  sweep: { coil: { chest: [0, 1.25, 0], spine: [0, 0.5, 0], armR: [-1.3, 0.6, 1.5], foreR: [-0.7, 0, 0], handR: [0.8, 0, 0], armL: [-1, 0.6, 0], foreL: [-0.9, 0, 0], hips: [0, 0.3, 0, 0, -0.1, -0.08] }, strike: { chest: [0.15, -1.35, 0], spine: [0.1, -0.55, 0], armR: [-1.45, -0.7, 0.5], foreR: [0, 0, 0], handR: [1.4, 0, 0], armL: [0.2, 0, -1], foreL: [-0.4, 0, 0], hips: [0, -0.45, 0, 0, -0.16, 0.1], legR: [0.5, 0, 0], legL: [-0.5, 0, 0], shinL: [0.35, 0, 0] } },
  slam: { coil: { chest: [-0.3, 0, 0], armR: [-2.7, 0, 0.3], foreR: [-0.6, 0, 0], armL: [-2.7, 0, -0.3], foreL: [-0.6, 0, 0], head: [0.2, 0, 0], hips: [0, 0, 0, 0, 0.06, 0] }, strike: { chest: [0.7, 0, 0], spine: [0.35, 0, 0], armR: [-0.9, -0.2, 0], foreR: [-0.2, 0, 0], handR: [0.9, 0, 0], armL: [-0.9, 0.2, 0], foreL: [-0.2, 0, 0], hips: [0, 0, 0, 0, -0.34, 0], legR: [-0.9, 0, 0.1], shinR: [1.4, 0, 0], legL: [0.3, 0, -0.1], shinL: [0.9, 0, 0] } },
  throw: { coil: { chest: [-0.1, 0.8, 0], armR: [-1.7, 0.4, 1.3], foreR: [-1.4, 0, 0], armL: [-1.4, 0.2, 0], foreL: [-0.2, 0, 0] }, strike: { chest: [0.3, -0.7, 0], spine: [0.15, -0.2, 0], armR: [-1.55, -0.2, 0], foreR: [0, 0, 0], armL: [0.4, 0, -0.5], foreL: [-0.8, 0, 0], legR: [0.4, 0, 0], legL: [-0.5, 0, 0] } },
  shoot: { coil: { chest: [0, 1.15, 0], spine: [0, 0.25, 0], head: [0, -1.25, 0], armL: [-1.5, 0.35, -1.1], foreL: [0, 0, 0], handL: [1.45, 0, 0], armR: [-1.5, -0.4, 0.4], foreR: [-2.1, 0.3, 0], legR: [0.25, 0, 0.12], legL: [-0.2, 0, -0.12] }, strike: { chest: [0.05, 1.1, 0], spine: [0, 0.25, 0], head: [0, -1.2, 0], armL: [-1.55, 0.3, -1.1], foreL: [0, 0, 0], handL: [1.55, 0, 0], armR: [-1.4, 0.5, 1.1], foreR: [-1.3, 0, 0], legR: [0.25, 0, 0.12], legL: [-0.2, 0, -0.12] } },
  shootSky: { coil: { chest: [-0.45, 1.1, 0], head: [-0.3, -1, 0], armL: [-2.3, 0.35, -1], foreL: [0, 0, 0], handL: [1.4, 0, 0], armR: [-2, -0.4, 0.4], foreR: [-2.1, 0.3, 0], hips: [0, 0, 0, 0, -0.15, 0], legR: [0.4, 0, 0.1], legL: [-0.4, 0, -0.1] }, strike: { chest: [-0.5, 1.1, 0], head: [-0.3, -1, 0], armL: [-2.4, 0.3, -1], foreL: [0, 0, 0], handL: [1.5, 0, 0], armR: [-1.4, 0.7, 1.3], foreR: [-1, 0, 0] } },
  cast: { coil: { chest: [-0.2, 0, 0], armR: [-2.4, 0, 0.6], foreR: [-0.9, 0, 0], armL: [-2.4, 0, -0.6], foreL: [-0.9, 0, 0], head: [-0.25, 0, 0] }, strike: { chest: [0.35, 0, 0], armR: [-1.5, 0, 0.1], foreR: [0, 0, 0], armL: [-1.5, 0, -0.1], foreL: [0, 0, 0], head: [0.2, 0, 0] } },
  thrust: { coil: { chest: [0, 0.9, 0], armR: [-0.4, 0.3, 0.7], foreR: [-1.9, 0, 0], handR: [0.8, 0, 0], armL: [-1.2, 0.3, 0], foreL: [-1, 0, 0] }, strike: { chest: [0.25, -0.5, 0], spine: [0.2, -0.2, 0], armR: [-1.5, -0.2, 0], foreR: [0, 0, 0], handR: [1.5, 0, 0], armL: [-0.6, 0, -0.5], foreL: [-1.2, 0, 0], hips: [0, 0, 0, 0, -0.12, 0.25], legL: [-0.7, 0, 0], legR: [0.5, 0, 0] } },
  bash: { coil: { chest: [-0.1, -0.7, 0], armL: [-0.7, 0, -0.5], foreL: [-1.6, 0, 0] }, strike: { chest: [0.3, 0.7, 0], armL: [-1.5, 0.3, 0], foreL: [-0.5, 0, 0], hips: [0, 0, 0, 0, -0.08, 0.2], legL: [-0.5, 0, 0], legR: [0.4, 0, 0] } },
  charge: { coil: { chest: [0.3, 0.5, 0], armL: [-1.2, 0.2, 0], foreL: [-1.3, 0, 0], armR: [0.6, 0, 0.4], foreR: [-0.9, 0, 0] }, strike: { chest: [0.55, 0.3, 0], spine: [0.25, 0, 0], armL: [-1.4, 0.3, 0], foreL: [-0.9, 0, 0], armR: [0.9, 0, 0.5], foreR: [-0.8, 0, 0], legR: [0.8, 0, 0], legL: [-0.8, 0, 0], shinL: [0.8, 0, 0] } },
  roar: { coil: { chest: [0.35, 0, 0], armR: [-0.5, 0, 0.5], foreR: [-1.8, 0, 0], armL: [-0.5, 0, -0.5], foreL: [-1.8, 0, 0], head: [0.4, 0, 0] }, strike: { chest: [-0.45, 0, 0], armR: [0.2, 0, 1.3], foreR: [-0.6, 0, 0], armL: [0.2, 0, -1.3], foreL: [-0.6, 0, 0], head: [-0.4, 0, 0] } },
  evadeCast: { coil: { chest: [0.5, 0, 0], armR: [-1, -0.6, 0], foreR: [-1.2, 0, 0], armL: [-1, 0.6, 0], foreL: [-1.2, 0, 0], hips: [0, 0, 0, 0, -0.2, 0] }, strike: { chest: [0.2, 0, 0], armR: [0.4, 0, 1.1], armL: [0.4, 0, -1.1] } },
};
CLIPS.shootHeavy = CLIPS.shoot!;

export interface HumanStyle { hunch?: number; armRest?: number; robe?: boolean; twoHand?: boolean; stride?: number; bow?: boolean; shield?: boolean; sway?: number; heavy?: boolean }
/** Locomotion and idle layer; attacks blend over it. */
export function poseHuman(r: RigInstance, st: HumanStyle, t: number, phase: number, move: number, turnLean: number) {
  const s = Math.sin(phase), c = Math.cos(phase), k = (st.stride ?? 0.75) * move, hv = st.heavy ? 1.25 : 1;
  r.add('hips', 0, s * 0.12 * move, 0); r.move('hips', 0, -Math.abs(c) * 0.045 * move * hv + Math.sin(t * 1.7) * 0.008 - (st.hunch ?? 0) * 0.08, 0);
  r.add('spine', (st.hunch ?? 0) * 0.5 + 0.1 * move, -s * 0.1 * move, turnLean); r.add('chest', (st.hunch ?? 0) * 0.6 + Math.sin(t * 1.7) * 0.02 + 0.06 * move, -s * 0.22 * move, 0); r.add('head', -(st.hunch ?? 0) * 0.7 - 0.08 * move, s * 0.1 * move + Math.sin(t * 0.6) * 0.06 * (1 - move), 0);
  r.add('legR', -s * k, 0, 0.05); r.add('shinR', Math.max(0, -c) * k * 1.3 + 0.08, 0, 0); r.add('legL', s * k, 0, -0.05); r.add('shinL', Math.max(0, c) * k * 1.3 + 0.08, 0, 0);
  const ar = st.armRest ?? 0;
  if (st.twoHand) { r.add('armR', -0.55 + s * 0.12 * move, -0.35, 0.25); r.add('foreR', -1.0, 0, 0); r.add('handR', 0.5, 0, 0.5); r.add('armL', -0.7 - s * 0.1 * move, 0.5, -0.1); r.add('foreL', -1.05, 0, 0); }
  else if (st.bow) { r.add('armL', -0.35 - s * 0.2 * move, 0.1, -0.3); r.add('foreL', -0.55, 0, 0); r.add('handL', 0.5, 0, 0); r.add('armR', s * 0.45 * move - 0.05, 0, 0.18); r.add('foreR', -0.5 - 0.3 * move, 0, 0); }
  else { r.add('armR', s * 0.4 * move - 0.15 - ar, 0, 0.22); r.add('foreR', -0.55 - ar * 0.5, 0, 0); r.add('handR', 0.15, 0, 0); if (st.shield) { r.add('armL', -0.55, 0.15, -0.3); r.add('foreL', -1.15, 0.25, 0); } else { r.add('armL', -s * 0.4 * move - 0.05 - ar, 0, -0.22); r.add('foreL', -0.4 - ar * 0.5, 0, 0); } }
}
export function poseClip(r: RigInstance, name: string, combo: number, t: number, windup: number, execute: number, recover: number) {
  let c = CLIPS[name]; if (!c) return; if (name === 'swing' && combo === 1) c = CLIPS.swing2!; if (name === 'swing' && combo === 2) c = CLIPS.overhead!;
  const hit = Math.min(70, windup * 0.35);
  if (t < windup - hit) r.blend(c.coil, smooth(clamp(t / Math.max(1, windup - hit) * 1.35, 0, 1)));
  else if (t < windup) { r.blend(c.coil, 1); r.blend(c.strike, Math.pow((t - windup + hit) / hit, 1.6)); }
  else { const k = clamp((t - windup - execute * 0.8) / Math.max(1, recover), 0, 1), hold = 1 - smooth((k - 0.22) / 0.78); r.blend(c.strike, hold); }
}
