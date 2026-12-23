import { Matrix, Quaternion, Vector3 } from '@babylonjs/core/Maths/math.vector';
import { angleDelta, clamp, damp, lerp, saturate, smoothstep } from '../shared/math';
import { AF } from '../shared/protocol';
import { MODE } from '../shared/sim/state';
import type { Stage } from './engine';
import { Geo, rgb, shade, type RGB } from './meshkit';
import { styled } from './style';
import { Instances } from './worldview';
import { buildItem, buildWeapon, type WeaponModel } from './weapons';

export interface Dye { name: string; a: RGB; b: RGB; c: RGB }
export const DYES: readonly Dye[] = [
  { name: 'Orchard', a: rgb(0x4f8a4b), b: rgb(0x5b4636), c: rgb(0xf0b13c) }, { name: 'Coral', a: rgb(0xd9583e), b: rgb(0x465a6b), c: rgb(0xf3e6c8) },
  { name: 'Skyglass', a: rgb(0x2b8fa3), b: rgb(0x75624f), c: rgb(0xffb45e) }, { name: 'Ochre', a: rgb(0xd9a03a), b: rgb(0x3d4f5c), c: rgb(0x2fa39a) },
  { name: 'Dusk', a: rgb(0x6d57b0), b: rgb(0x55496a), c: rgb(0xf08c66) }, { name: 'Limestone', a: rgb(0xe8dcc0), b: rgb(0x6d5a48), c: rgb(0xc4562e) },
  { name: 'Tidal', a: rgb(0x33558f), b: rgb(0x8d8171), c: rgb(0x7fe0d0) }, { name: 'Rosewood', a: rgb(0xa8405c), b: rgb(0x4a5a5e), c: rgb(0xe9d28c) },
];
export const OUTFITS = ['Wayfinder', 'Shroud', 'Brimhat', 'Ironcrest'] as const;
export const SAILS: readonly { name: string; a: RGB; b: RGB; level: number }[] = [
  { name: 'Sunrise', a: rgb(0xe8633c), b: rgb(0xf6d27a), level: 1 }, { name: 'Lagoon', a: rgb(0x2fa39a), b: rgb(0xe9f3e2), level: 1 }, { name: 'Harvest', a: rgb(0x7fa63c), b: rgb(0xf0c04a), level: 2 },
  { name: 'Midnight', a: rgb(0x39407f), b: rgb(0x8fd0ff), level: 3 }, { name: 'Bloom', a: rgb(0xd8568f), b: rgb(0xffe3d0), level: 5 }, { name: 'Riftglass', a: rgb(0x8055d8), b: rgb(0x9ff5ea), level: 8 },
];
const SKIN: readonly RGB[] = [rgb(0xe3b088), rgb(0x9a6340), rgb(0xf0c8a4), rgb(0x6d4630), rgb(0xc98e63)];

export interface ActorView {
  id: number; x: number; y: number; z: number; vx: number; vy: number; vz: number; yaw: number; pitch: number; mode: number; f: number; w: number;
  outfit: number; dye: number; sail: number; modeT: number;
  // animation memory
  phase: number; crouch: number; hipYaw: number; air: number; ads: number; kick: number; reload: number; lean: number; swing: number; lowT: number; hurt: number; useT: number; alpha: number; seen: boolean; land: number; glide: number;
  muzzle: { x: number; y: number; z: number }; dead?: number; fallDir?: number;
}
export const newView = (id: number, outfit = 0, dye = 0, sail = 0): ActorView => ({ id, x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, yaw: 0, pitch: 0, mode: 0, f: AF.GROUND, w: -1, outfit, dye, sail, modeT: 0, phase: 0, crouch: 0, hipYaw: 0, air: 0, ads: 0, kick: 0, reload: 0, lean: 0, swing: 0, lowT: 0, hurt: 0, useT: 0, alpha: 1, seen: false, land: 0, glide: 0, muzzle: { x: 0, y: 0, z: 0 } });

type PartName = 'pelvis' | 'torso' | 'trim' | 'pack' | 'head' | 'uarm' | 'farm' | 'thigh' | 'shin' | 'foot' | 'scarf' | 'hat0' | 'hat1' | 'hat2' | 'hat3' | 'coat' | 'sail' | 'spar';
const W: RGB = [1, 1, 1];
const v3 = (x = 0, y = 0, z = 0): Vector3 => new Vector3(x, y, z);
const T_UP = 0.29, T_LO = 0.27, L_UP = 0.44, L_LO = 0.44;

/** All characters drawn through shared thin-instanced body parts posed on the CPU. */
export class ActorRenderer {
  private parts = {} as Record<PartName, Instances>;
  readonly weapons: { inst: Instances; model: WeaponModel }[] = [];
  readonly items: Instances[] = [];
  private m0 = new Matrix(); private m1 = new Matrix(); private q = new Quaternion();

  constructor(stage: Stage) {
    const s = stage.scene, mat = styled(s, 'actor', 'actor'), two = styled(s, 'sail', 'solid', true);
    const reg = (n: PartName, g: Geo, cap = 28, m = mat): void => { const me = g.mesh(`p_${n}`, s); me.material = m; me.receiveShadows = true; stage.cast(me); this.parts[n] = new Instances(me, cap, true); };
    const DK: RGB = [0.40, 0.37, 0.36], MD: RGB = [0.62, 0.58, 0.55], LT: RGB = [1.15, 1.12, 1.05];
    let g = new Geo(); g.limb(-0.05, 0.07, 0.155, 0.15, W, 7, 1, 0.8, 12); g.box(0, 0.05, 0, 0.33, 0.055, 0.265, DK, 7); g.box(0, 0.05, 0.13, 0.07, 0.06, 0.02, [1.6, 1.2, 0.6], 3); for (const sx of [-1, 1]) g.box(sx * 0.165, -0.03, 0.02, 0.07, 0.13, 0.12, MD, 7); reg('pelvis', g);
    g = new Geo(); g.lathe([[0.001, -0.02], [0.13, 0], [0.15, 0.1], [0.185, 0.27], [0.195, 0.38], [0.15, 0.46], [0.07, 0.51], [0.055, 0.53]], 14, W, 7, 'y', 0, 0, 0, 1, 0.72); g.box(0, 0.24, 0.128, 0.018, 0.4, 0.02, DK, 7); for (const sx of [-1, 1]) { g.ball(sx * 0.185, 0.39, 0, 0.092, LT, 7, 1, 0.95, 0.95); g.box(sx * 0.075, 0.2, 0.132, 0.085, 0.075, 0.03, MD, 7); } reg('torso', g);
    g = new Geo(); for (const sx of [-1, 1]) { const f = g.verts; g.box(0, 0.24, 0.142, 0.045, 0.46, 0.016, W, 7); g.rot(f, 'z', sx * 0.22); g.xform(f, (p) => ({ x: p.x + sx * 0.07, y: p.y, z: p.z })); } g.box(0, 0.045, 0, 0.29, 0.05, 0.225, W, 7); g.ball(0.185, 0.42, 0, 0.1, W, 3, 1.05, 0.6, 1.05); reg('trim', g);
    g = new Geo(); g.box(0, 0.22, -0.235, 0.29, 0.36, 0.19, W, 7, 0.86, 0.9); g.box(0, 0.35, -0.24, 0.3, 0.09, 0.2, MD, 7, 0.95); g.lathe([[0.001, -0.19], [0.066, -0.185], [0.07, 0], [0.066, 0.185], [0.001, 0.19]], 12, [1.3, 1.1, 0.75], 7, 'z'); { const f = g.verts - 13 * 5; g.rot(f, 'y', Math.PI / 2); g.xform(f, (p) => ({ x: p.x, y: p.y + 0.46, z: p.z - 0.235 })); }
    for (const sx of [-1, 1]) g.box(sx * 0.16, 0.16, -0.22, 0.06, 0.17, 0.12, MD, 7); g.lathe([[0.001, 0], [0.034, 0], [0.034, 0.16], [0.001, 0.17]], 10, [1.7, 1.1, 0.7], 3, 'y', 0.2, 0.08, -0.29); reg('pack', g);
    g = new Geo(); g.limb(-0.05, 0.05, 0.055, 0.055, W, 0, 1, 1, 10); g.ball(0, 0.14, 0.005, 0.112, W, 0, 0.92, 1.12, 1, 16); g.box(0, 0.125, 0.112, 0.024, 0.04, 0.03, shade(W, 0.93), 0, 0.6); for (const sx of [-1, 1]) { g.ball(sx * 0.04, 0.155, 0.1, 0.0155, [0.06, 0.05, 0.05], 0, 1, 1.25, 0.6, 8); g.box(sx * 0.041, 0.186, 0.105, 0.036, 0.009, 0.012, [0.3, 0.2, 0.15], 0); g.ball(sx * 0.104, 0.135, 0, 0.024, shade(W, 0.92), 0, 0.5, 1.2, 0.9, 8); } g.box(0, 0.083, 0.103, 0.04, 0.007, 0.01, [0.55, 0.3, 0.28], 0); reg('head', g);
    g = new Geo(); g.limb(-T_UP, 0, 0.056, 0.074, W, 7); reg('uarm', g, 56);
    g = new Geo(); g.limb(-T_LO, 0, 0.044, 0.056, W, 7); g.lathe([[0.05, -0.2], [0.06, -0.19], [0.057, -0.12], [0.05, -0.11]], 10, DK, 7); g.ball(0, -T_LO - 0.035, 0.008, 0.05, DK, 7, 0.85, 1.15, 1.05, 10); reg('farm', g, 56);
    g = new Geo(); g.limb(-L_UP, 0, 0.066, 0.098, W, 7); reg('thigh', g, 56);
    g = new Geo(); g.limb(-L_LO, 0, 0.055, 0.068, W, 7); g.lathe([[0.062, -0.42], [0.076, -0.36], [0.08, -0.2], [0.07, -0.17]], 12, DK, 7); g.ball(0, 0.0, 0.035, 0.058, MD, 7, 1, 1.1, 0.7, 10); reg('shin', g, 56);
    g = new Geo(); g.box(0, -0.02, 0.045, 0.1, 0.085, 0.25, DK, 7, 0.82, 0.86); g.box(0, -0.058, 0.045, 0.108, 0.022, 0.262, [0.12, 0.1, 0.1], 7); reg('foot', g, 56);
    g = new Geo(); g.lathe([[0.075, -0.05], [0.12, -0.03], [0.125, 0.03], [0.08, 0.065]], 14, W, 7, 'y', 0, 0, 0, 1, 0.95); { const f = g.verts; g.box(0.05, -0.02, -0.19, 0.09, 0.02, 0.24, W, 7, 1, 1); g.rot(f, 'x', -0.55, 0, 0, -0.1); } reg('scarf', g);
    // Headgear: four silhouettes that read at distance.
    g = new Geo(); g.lathe([[0.123, 0.15], [0.127, 0.2], [0.1, 0.265], [0.045, 0.295], [0.001, 0.3]], 14, W, 7); g.box(0, 0.185, 0.135, 0.17, 0.018, 0.1, MD, 7); for (const sx of [-1, 1]) g.lathe([[0.001, 0.12], [0.03, 0.12], [0.036, 0.13], [0.036, 0.148], [0.001, 0.15]], 10, [1.7, 1.2, 0.6], 3, 'z', sx * 0.043, 0.235, 0); reg('hat0', g);
    g = new Geo(); g.lathe([[0.15, 0.0], [0.148, 0.1], [0.143, 0.2], [0.11, 0.275], [0.05, 0.31], [0.001, 0.315]], 16, W, 7, 'y', 0, 0, -0.022, 1, 1.05); g.box(0, 0.12, 0.09, 0.2, 0.09, 0.09, DK, 7, 0.96); g.xform(0, (p) => p.z > 0.05 && p.y > 0.09 && p.y < 0.24 && Math.abs(p.x) < 0.085 ? { x: p.x, y: p.y + 0.02, z: p.z - 0.05 } : p); for (const sx of [-1, 1]) g.box(sx * 0.045, 0.15, 0.137, 0.05, 0.022, 0.006, [0.6, 1.6, 1.5], 9); reg('hat1', g);
    g = new Geo(); g.lathe([[0.25, 0.185], [0.255, 0.195], [0.125, 0.205], [0.12, 0.27], [0.09, 0.325], [0.001, 0.32]], 20, W, 7); g.lathe([[0.127, 0.206], [0.13, 0.21], [0.128, 0.24]], 16, DK, 7); g.lathe([[0.001, 0.18], [0.25, 0.184]], 20, MD, 7); { const f = g.verts; g.box(0, 0.36, 0, 0.012, 0.2, 0.05, [1.6, 1.3, 0.8], 7, 0.3); g.rot(f, 'z', -0.5, 0, 0.26, 0); g.xform(f, (p) => ({ x: p.x + 0.12, y: p.y - 0.02, z: p.z - 0.03 })); } reg('hat2', g);
    g = new Geo(); g.lathe([[0.132, 0.06], [0.138, 0.15], [0.128, 0.22], [0.09, 0.285], [0.001, 0.31]], 16, W, 4); g.box(0, 0.14, 0.12, 0.21, 0.055, 0.05, DK, 4); g.box(0, 0.14, 0.147, 0.17, 0.022, 0.006, [1.7, 1.0, 0.4], 9); for (let i = 0; i < 5; i++) g.box(0, 0.31 - Math.abs(i - 1.5) * 0.02, 0.09 - i * 0.055, 0.022, 0.09, 0.05, [1.5, 0.9, 0.55], 7, 0.7); reg('hat3', g);
    g = new Geo(); g.lathe([[0.25, -0.34], [0.215, -0.16], [0.17, 0.02], [0.155, 0.06]], 14, W, 7, 'y', 0, 0, 0, 1, 0.82); reg('coat', g);
    // Wing-sail: a folding scallop-winged kite, not a parachute.
    g = new Geo(); const sp = (sx: number): void => { const n = 6; for (let i = 0; i < n; i++) { const t0 = i / n, t1 = (i + 1) / n, P = (t: number, b: number): { x: number; y: number; z: number } => ({ x: sx * t * 1.95, y: 0.32 * Math.sin(t * 2.2) - t * t * 0.34 - b * 0.1, z: 0.42 - t * 0.5 - b * (0.95 - t * 0.45 - (Math.abs(((t * n) % 1) - 0.5) < 0.01 ? 0.12 : 0)) }); const a = P(t0, 0), b = P(t1, 0), c = P(t1, 1), d = P(t0, 1); const col: RGB = i % 2 ? [1, 1, 1] : [0.8, 0.8, 0.8]; for (const s2 of [1, -1]) { const nn = { x: sx * t0 * 0.3, y: s2, z: 0 }, k = [a, b, c, d].map((p) => g.vert(p.x, p.y + s2 * 0.006, p.z, nn.x, nn.y, nn.z, col, 1, 0.2, 0, 15, 0.5)); g.tri(k[0]!, k[1]!, k[2]!); g.tri(k[0]!, k[2]!, k[3]!); } } }; sp(1); sp(-1); reg('sail', g, 28, two);
    g = new Geo(); for (const sx of [-1, 1]) { for (let i = 0; i < 6; i++) { const t = (i + 0.5) / 6, f = g.verts; g.box(0, 0, 0, 0.35, 0.03, 0.03, W, 3); g.rot(f, 'z', sx * (0.7 * Math.cos(t * 2.2) - t * 0.68) * 0.55); g.xform(f, (p) => ({ x: p.x + sx * t * 1.95, y: p.y + 0.32 * Math.sin(t * 2.2) - t * t * 0.34 + 0.02, z: p.z + 0.42 - t * 0.5 })); } g.box(sx * 0.27, -0.13, 0.1, 0.02, 0.44, 0.02, W, 3); } g.box(0, -0.35, 0.1, 0.62, 0.028, 0.028, W, 3); reg('spar', g);
    for (let i = 0; i < 9; i++) { const model = buildWeapon(i), me = model.geo.mesh(`w${i}`, s); me.material = mat; me.receiveShadows = true; stage.cast(me); this.weapons.push({ inst: new Instances(me, 80, true), model }); }
    for (let i = 0; i < 8; i++) { const me = buildItem(i).mesh(`i${i}`, s); me.material = mat; stage.cast(me); this.items.push(new Instances(me, 80, true)); }
  }

  begin(): void { for (const p of Object.values(this.parts)) p.begin(); for (const w of this.weapons) w.inst.begin(); for (const i of this.items) i.begin(); }
  end(): void { for (const p of Object.values(this.parts)) p.end(); for (const w of this.weapons) w.inst.end(); for (const i of this.items) i.end(); }

  private put(n: PartName, m: Matrix, c: RGB): void { this.parts[n].addMatrix(m, c[0], c[1], c[2]); }
  private joint(out: Matrix, x: number, y: number, z: number, yaw: number, pitch: number, roll: number, parent: Matrix): Matrix {
    Quaternion.RotationYawPitchRollToRef(yaw, pitch, roll, this.q); Matrix.FromQuaternionToRef(this.q, this.m0); this.m0.setTranslationFromFloats(x, y, z); this.m0.multiplyToRef(parent, out); return out;
  }
  /** Matrix whose -y axis runs from a to b, with +z biased toward pole. */
  private bone(a: Vector3, b: Vector3, pole: Vector3, scale = 1): Matrix {
    const y = a.subtract(b); const l = y.length() || 1; y.scaleInPlace(1 / l);
    const x = Vector3.Cross(y, pole); if (x.lengthSquared() < 1e-6) x.set(1, 0, 0); x.normalize(); const z = Vector3.Cross(x, y);
    return Matrix.FromValues(x.x * scale, x.y * scale, x.z * scale, 0, y.x, y.y, y.z, 0, z.x * scale, z.y * scale, z.z * scale, 0, a.x, a.y, a.z, 1);
  }
  private ik(a: Vector3, target: Vector3, l1: number, l2: number, pole: Vector3): { mid: Vector3; end: Vector3 } {
    const d = target.subtract(a); let L = d.length(); const max = (l1 + l2) * 0.998; if (L > max) { d.scaleInPlace(max / L); L = max; } if (L < 0.08) { d.set(0, -0.08, 0); L = 0.08; }
    const dir = d.scale(1 / L), k = (l1 * l1 - l2 * l2 + L * L) / (2 * L), h = Math.sqrt(Math.max(0, l1 * l1 - k * k));
    const p = pole.subtract(dir.scale(Vector3.Dot(pole, dir))); if (p.lengthSquared() < 1e-6) p.set(0, 0, 1); p.normalize();
    return { mid: a.add(dir.scale(k)).addInPlace(p.scaleInPlace(h)), end: a.add(d) };
  }

  /** Advance animation state and emit instance matrices for one character. */
  draw(a: ActorView, dt: number, time: number): void {
    const g = (a.f & AF.GROUND) !== 0, dead = a.dead !== undefined, mode = a.mode;
    const crouchT = a.f & AF.SLIDE ? 1 : a.f & AF.CROUCH ? 0.85 : 0; a.crouch += (crouchT - a.crouch) * damp(13, dt);
    const airT = mode === MODE.FOOT && !g ? 1 : 0; a.air += (airT - a.air) * damp(airT ? 9 : 16, dt); if (a.air > 0.5 && g) a.land = 0.22; a.land = Math.max(0, a.land - dt);
    a.ads += ((a.f & AF.ADS ? 1 : 0) - a.ads) * damp(16, dt); a.kick = Math.max(0, a.kick - dt * 7); a.swing = Math.max(0, a.swing - dt * 2.4); a.lowT += ((a.f & AF.SPRINT && !(a.f & AF.ADS) ? 1 : 0) - a.lowT) * damp(11, dt);
    a.reload += ((a.f & AF.RELOAD ? 1 : 0) - a.reload) * damp(11, dt); a.useT += ((a.f & AF.USE ? 1 : 0) - a.useT) * damp(12, dt); a.glide += ((mode === MODE.GLIDE ? 1 : 0) - a.glide) * damp(9, dt);
    const sy = Math.sin(a.yaw), cy = Math.cos(a.yaw), fwd = a.vx * sy + a.vz * cy, side = a.vx * cy - a.vz * sy, sp = Math.hypot(a.vx, a.vz);
    const back = fwd < -0.4, moveYaw = sp > 0.5 ? Math.atan2(back ? -side : side, back ? -fwd : fwd) : 0; a.hipYaw += angleDelta(a.hipYaw, clamp(moveYaw, -1, 1)) * damp(10, dt);
    a.lean += (clamp(side / 9, -0.16, 0.16) - a.lean) * damp(7, dt);
    a.phase += (sp * dt * (back ? -1 : 1) * Math.PI * 2) / lerp(1.7, 2.6, saturate(sp / 7.3)) * (a.crouch > 0.5 ? 1.25 : 1);
    const slide = a.f & AF.SLIDE ? 1 : 0, run = smoothstep(3.5, 7, sp) * (g ? 1 : 0), stride = saturate(sp / 4) * (g && !slide ? 1 : 0);
    const D = DYES[a.dye % DYES.length]!, SK = SKIN[(a.id * 7 + a.outfit) % SKIN.length]!, pal = { a: D.a, b: D.b, c: D.c };
    const flash = a.hurt > 0 ? 1 + a.hurt * 2.2 : 1; a.hurt = Math.max(0, a.hurt - dt * 5); if (flash > 1) { pal.a = shade(pal.a, flash); pal.b = shade(pal.b, flash); }

    // Root and torso orientation by movement mode.
    const root = this.m1; let rx = 0, rz = 0, yOff = 0, hipDrop = 0;
    if (mode === MODE.FREEFALL) { rx = lerp(0.95, 1.5, saturate(-a.pitch)); rz = -a.lean * 2; yOff = 0.5; } else if (mode === MODE.GLIDE) { rx = 0.42 + saturate(-a.pitch) * 0.4; rz = -a.lean * 2.4; } else if (mode === MODE.SWIM) { rx = sp > 1 ? 1.15 : 0.35; yOff = sp > 1 ? 0.62 : 0.12; } else if (mode === MODE.GRAPPLE) rx = -0.25;
    if (slide) { rx = -0.62; yOff = -0.02; }
    let fall = 0; if (dead) { a.dead! += dt; fall = Math.min(1, a.dead! * 2.1); fall = 1 - (1 - fall) * (1 - fall); rx = -1.5 * fall; yOff = 0.12 * fall; }
    hipDrop = a.crouch * (slide ? 0.42 : 0.4) + a.land * 0.7;
    this.joint(root, a.x, a.y + yOff, a.z, dead ? a.fallDir ?? a.yaw : a.yaw, rx, rz, Matrix.IdentityReadOnly as Matrix);
    const bob = Math.abs(Math.sin(a.phase)) * 0.045 * stride * (1 + run) - 0.02 * stride, breathe = Math.sin(time * 1.9 + a.id) * 0.006;
    const twoHand = a.w >= 0 && a.w < 256, armed = a.w >= 0 && !dead && mode !== MODE.FREEFALL && mode !== MODE.GLIDE && mode !== MODE.SWIM && mode !== MODE.MANTLE && mode !== MODE.ZIP && mode !== MODE.ASCEND;
    const pel = this.joint(new Matrix(), 0, 0.93 - hipDrop + bob, -a.crouch * 0.05, a.hipYaw, run * 0.1 + a.crouch * 0.18, a.lean * 0.4 + Math.sin(a.phase) * 0.05 * stride, root);
    const chestPitch = run * 0.16 + a.crouch * 0.3 - (armed ? a.pitch * 0.35 : 0) + breathe;
    const tor = this.joint(new Matrix(), 0, 0.06, 0, -a.hipYaw + (armed ? 0.32 * (1 - a.lowT) : 0) + Math.sin(a.phase) * -0.09 * stride, chestPitch, -a.lean * 0.3, pel);
    const headM = this.joint(new Matrix(), 0, 0.52, 0.01, armed ? -0.3 * (1 - a.lowT) : 0, -chestPitch - run * 0.1 - a.crouch * 0.18 - (mode === MODE.FREEFALL ? 0.8 : mode === MODE.GLIDE ? 0.3 : mode === MODE.SWIM ? 0.7 : 0) - a.pitch * 0.55, 0, tor);
    this.put('pelvis', pel, pal.b); this.put('torso', tor, pal.a); this.put('trim', tor, pal.c); this.put('pack', tor, shade(pal.b, 1.25)); this.put('head', headM, SK);
    this.put(`hat${a.outfit % 4}` as PartName, headM, a.outfit === 3 ? shade(pal.b, 1.6) : a.outfit === 1 ? pal.a : pal.b); this.put('scarf', this.joint(new Matrix(), 0, 0.49, 0, 0, Math.sin(time * 6 + a.phase) * 0.05 * (1 + run * 2), 0, tor), pal.c);
    if (a.outfit === 1 || a.outfit === 2) this.put('coat', pel, a.outfit === 1 ? pal.a : pal.b);

    // Legs: planted by IK from a gait cycle, or tucked for aerial modes.
    const hx = 0.095, fY = Math.cos(a.hipYaw), fX = Math.sin(a.hipYaw), poleF = Vector3.TransformNormal(v3(fX * 0.9, 0.15, fY), root);
    for (const s of [-1, 1]) {
      const hip = Vector3.TransformCoordinates(v3(s * hx, -0.03, 0), pel); let foot: Vector3; let toe = 0;
      const ph = a.phase + (s > 0 ? Math.PI : 0), amp = lerp(0.24, 0.5, run) * stride;
      if (dead) foot = v3(s * (0.13 + fall * 0.06), 0.06, 0.05 * s);
      else if (mode === MODE.FREEFALL || mode === MODE.SWIM) { const k = Math.sin(time * (mode === MODE.SWIM ? 9 : 5) + s * 1.6) * (mode === MODE.SWIM ? 0.16 : 0.05); foot = v3(s * (mode === MODE.FREEFALL ? 0.27 : 0.12), 0.16, -0.12 + k); toe = 0.9; } else if (mode === MODE.GLIDE || mode === MODE.ZIP || mode === MODE.GRAPPLE || mode === MODE.ASCEND) { foot = v3(s * 0.1, 0.2 + (s > 0 ? 0.12 : 0), -0.14 + Math.sin(time * 2.2 + s) * 0.05); toe = 0.7; }
      else if (mode === MODE.MANTLE) { foot = v3(s * 0.12, s > 0 ? 0.52 : 0.1, s > 0 ? 0.3 : -0.1); toe = 0.3; } else if (slide) { foot = v3(s * 0.12, s > 0 ? 0.36 : 0.12, s > 0 ? 0.7 : 0.42); toe = -0.4; }
      else {
        const swing = Math.cos(ph) * amp, lift = Math.max(0, -Math.sin(ph)) * lerp(0.13, 0.3, run) * stride, stand = 1 - stride;
        foot = v3(s * (0.1 + 0.05 * stand + a.crouch * 0.05) + fX * swing + (armed ? stand * s * 0.03 : 0), 0.085 + lift, fY * swing + stand * (s > 0 ? -0.12 : 0.13) - lift * 0.5); toe = lift * 2.4 - (Math.cos(ph) > 0.5 ? 0.25 * stride : 0);
        if (a.air > 0.02) { foot.y += a.air * (s > 0 ? 0.3 : 0.14); foot.z += a.air * (s > 0 ? 0.12 : -0.16); toe += a.air * 0.5; }
      }
      const tgt = Vector3.TransformCoordinates(foot, root), r = this.ik(hip, tgt, L_UP, L_LO, poleF); this.put('thigh', this.bone(hip, r.mid, poleF), pal.b); const shin = this.bone(r.mid, r.end, poleF); this.put('shin', shin, shade(pal.b, 0.86));
      const fm = this.joint(new Matrix(), 0, 0, 0, dead ? 0 : a.hipYaw, toe, 0, root); fm.setTranslationFromFloats(r.end.x, r.end.y, r.end.z); this.put('foot', fm, shade(pal.b, 1.2));
    }

    // Arms and held object.
    const shR = Vector3.TransformCoordinates(v3(0.2, 0.4, 0), tor), shL = Vector3.TransformCoordinates(v3(-0.2, 0.4, 0), tor);
    let hR: Vector3, hL: Vector3; let poR = Vector3.TransformNormal(v3(0.8, -0.9, -0.5), root), poL = Vector3.TransformNormal(v3(-0.8, -0.9, -0.2), root);
    const rt = (x: number, y: number, z: number): Vector3 => Vector3.TransformCoordinates(v3(x, y, z), root), base = 0.93 - hipDrop + bob;
    if (dead) { hR = rt(0.55, 0.95, 0.1); hL = rt(-0.5, 1.2, -0.05); } else if (mode === MODE.GLIDE) { hR = rt(0.3, 1.86, 0.18); hL = rt(-0.3, 1.86, 0.18); } else if (mode === MODE.FREEFALL) { const k = Math.sin(time * 9 + a.id) * 0.03; hR = rt(0.62, 1.52 + k, 0.1); hL = rt(-0.62, 1.52 - k, 0.1); } else if (mode === MODE.ZIP) { hR = rt(0.08, 2.08, 0.05); hL = rt(-0.32, 1.1, 0.16); } else if (mode === MODE.ASCEND) { hR = rt(0.24, 1.85, 0.12); hL = rt(-0.24, 1.7, 0.12); } else if (mode === MODE.MANTLE) { const t = saturate(a.modeT * 2.4); hR = rt(0.24, lerp(1.85, 1.0, t), 0.42); hL = rt(-0.24, lerp(1.85, 1.0, t), 0.42); }
    else if (mode === MODE.SWIM) { const p = time * 4.4; hR = rt(0.35, 1.55 + Math.cos(p) * 0.4, Math.sin(p) * 0.3 + 0.1); hL = rt(-0.35, 1.55 + Math.cos(p + Math.PI) * 0.4, Math.sin(p + Math.PI) * 0.3 + 0.1); } else if (mode === MODE.GRAPPLE) { hR = rt(0.12, 1.85, 0.42); hL = rt(-0.3, 1.0, 0.1); }
    else if (armed) {
      const isW = twoHand, wm = isW ? this.weapons[a.w & 15]!.model : null, pistol = isW && (a.w & 15) === 7;
      // Weapon frame in root space: raised to aim, lowered across the body when sprinting.
      const low = a.lowT, ry = lerp(base + (isW ? 0.42 : 0.24) + a.ads * 0.075, base + 0.1, low), kick = a.kick * 0.055;
      const px = lerp(pistol ? 0.08 : 0.15, 0.06, a.ads) * (1 - low) + low * 0.14, pz = (pistol ? 0.42 : isW ? 0.24 : 0.36) - kick - low * 0.06, pit = -a.pitch * (1 - low) - a.kick * 0.09 + a.reload * 0.35 + low * 0.5;
      const pivotY = base + 0.42, dy = ry - pivotY, cp = Math.cos(a.pitch * (1 - low)), spp = Math.sin(a.pitch * (1 - low));
      const wmx = this.joint(new Matrix(), px, pivotY + dy * cp + pz * spp, pz * cp - dy * spp, -low * 0.95 + a.reload * 0.25, pit, a.reload * 0.35 + low * 0.25, root);
      if (a.swing > 0) { const t = Math.sin(a.swing * Math.PI); wmx.multiplyToRef(Matrix.Identity(), wmx); hR = rt(0.12 - t * 0.25, ry, 0.45 + t * 0.35); } else hR = Vector3.TransformCoordinates(v3(0, -0.05, -0.01), wmx);
      if (wm) {
        hL = Vector3.TransformCoordinates(v3(pistol ? -0.035 : 0, wm.up - 0.03, wm.fore), wmx); if (a.reload > 0.05) { const t = 0.5 + 0.5 * Math.sin(time * 9); hL = Vector3.Lerp(hL, rt(-0.14, base + 0.08 + t * 0.14, 0.26), a.reload * 0.9); }
        this.weapons[a.w & 15]!.inst.addMatrix(wmx); const mz = Vector3.TransformCoordinates(v3(0, 0.03, wm.muzzle), wmx); a.muzzle.x = mz.x; a.muzzle.y = mz.y; a.muzzle.z = mz.z;
      } else {
        const it = a.w - 256, bring = a.useT; const m = this.joint(new Matrix(), 0.12 - bring * 0.06, base + 0.24 + bring * 0.18, 0.36 - bring * 0.06, 0, -0.2 - bring * 0.5, 0, root); hR = Vector3.TransformCoordinates(v3(0.02, -0.04, 0), m); hL = Vector3.Lerp(rt(-0.3, base - 0.06, 0.1), Vector3.TransformCoordinates(v3(-0.05, 0, 0.02), m), bring); this.items[it]?.addMatrix(m); a.muzzle.x = hR.x; a.muzzle.y = hR.y; a.muzzle.z = hR.z;
      }
      poR = Vector3.TransformNormal(v3(0.75, -1, -0.35), root); poL = Vector3.TransformNormal(v3(-0.85, -1, 0.1), root);
    } else {
      const sw = Math.cos(a.phase) * lerp(0.2, 0.36, run) * stride, bend = run * 0.3 + a.crouch * 0.12; hR = rt(0.29, base - 0.1 + bend * 0.7 + Math.max(0, sw) * 0.3, sw + bend * 0.45 + 0.03); hL = rt(-0.29, base - 0.1 + bend * 0.7 + Math.max(0, -sw) * 0.3, -sw + bend * 0.45 + 0.03); if (a.air > 0.1) { hR.y += a.air * 0.25; hL.y += a.air * 0.3; }
      if (a.swing > 0) { const t = Math.sin(a.swing * Math.PI); hR = Vector3.Lerp(hR, rt(-0.05, base + 0.4, 0.62), t); }
      poR = Vector3.TransformNormal(v3(0.5, -0.3, -1), root); poL = Vector3.TransformNormal(v3(-0.5, -0.3, -1), root);
    }
    for (const [sh, h, po] of [[shR, hR, poR], [shL, hL, poL]] as const) { const r = this.ik(sh, h, T_UP, T_LO + 0.03, po); this.put('uarm', this.bone(sh, r.mid, po), pal.a); this.put('farm', this.bone(r.mid, r.end, po), shade(pal.a, 0.9)); }
    if (a.glide > 0.03) { const k = a.glide, S = SAILS[a.sail % SAILS.length]!, m = this.joint(new Matrix(), 0, 2.2, 0.06, 0, -0.22, 0, root); const sc = Matrix.Scaling(k, k, k).multiply(m); this.put('sail', sc, S.a); this.put('spar', sc, S.b); }
  }
}
