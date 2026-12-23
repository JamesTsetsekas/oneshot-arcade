import { rgb } from './mesher';
import type { Look } from '../character/actor';
import type { WeaponId } from '../combat/weapons';

export const enum J { Hips, Chest, Head, UAL, FAL, HaL, UAR, FAR, HaR, ThL, ShL, FoL, ThR, ShR, FoR }
export const JOINTS = 15;
export const PARENT = [-1, 0, 1, 1, 3, 4, 1, 6, 7, 0, 9, 10, 0, 12, 13];
/** Bind-pose joint positions, arms hanging. +x is the character's right. */
export const BIND = new Float32Array([0, 0.93, 0, 0, 1.13, 0, 0, 1.5, 0.01, -0.195, 1.41, 0, -0.215, 1.13, 0, -0.22, 0.88, 0.01, 0.195, 1.41, 0, 0.215, 1.13, 0, 0.22, 0.88, 0.01, -0.095, 0.9, 0, -0.1, 0.49, 0.01, -0.1, 0.085, -0.01, 0.095, 0.9, 0, 0.1, 0.49, 0.01, 0.1, 0.085, -0.01]);
export const enum S { Skin, Hair, Top, Bottom, Shoes, Accent, Dark, White, Steel, Wood, TopD, Glow }
export const SLOTS = 12;

/** Skinned mesh template: two bones per vertex, colour resolved per actor from its look. */
export class Template {
  p: number[] = []; n: number[] = []; b: number[] = []; w: number[] = []; s: number[] = []; i: number[] = [];
  P!: Float32Array; N!: Float32Array; B!: Uint8Array; W!: Float32Array; C!: Uint8Array; I!: Uint16Array; count = 0;
  v(x: number, y: number, z: number, nx: number, ny: number, nz: number, b0: number, b1: number, w: number, s: number): number { this.p.push(x, y, z); this.n.push(nx, ny, nz); this.b.push(b0, b1); this.w.push(w); this.s.push(s); return this.p.length / 3 - 1; }
  /** Stack of elliptical rings along y. */
  tube(rings: { y: number; x?: number; z?: number; rx: number; rz: number; b0: number; b1?: number; w?: number; s: number }[], seg: number, capTop = true, capBot = true): void {
    let prev = -1; const R = rings;
    for (let j = 0; j < R.length; j++) {
      const r = R[j]!, a = R[Math.max(0, j - 1)]!, c = R[Math.min(R.length - 1, j + 1)]!, sl = ((a.rx + a.rz) - (c.rx + c.rz)) / 2 / ((c.y - a.y) || 1e-3), base = this.p.length / 3;
      for (let k = 0; k <= seg; k++) { const t = (k / seg) * Math.PI * 2, cs = Math.cos(t), sn = Math.sin(t), nx = cs / (r.rx || 1e-3), nz = sn / (r.rz || 1e-3), l = Math.hypot(nx, nz), ny = sl, q = Math.hypot(1, ny) * Math.sign(c.y - a.y || 1) || 1; this.v((r.x ?? 0) + cs * r.rx, r.y, (r.z ?? 0) + sn * r.rz, nx / l / Math.abs(q), ny / Math.abs(q), nz / l / Math.abs(q), r.b0, r.b1 ?? r.b0, r.w ?? 1, r.s); }
      const up = j > 0 && r.y > R[j - 1]!.y;
      if (prev >= 0) for (let k = 0; k < seg; k++) { const A = prev + k, B = prev + k + 1, C = base + k + 1, D = base + k; if (up) this.i.push(A, B, C, A, C, D); else this.i.push(A, C, B, A, D, C); }
      prev = base;
    }
    const cap = (r: (typeof rings)[number], ny: number): void => { const c = this.v(r.x ?? 0, r.y, r.z ?? 0, 0, ny, 0, r.b0, r.b1 ?? r.b0, r.w ?? 1, r.s), st = this.p.length / 3; for (let k = 0; k <= seg; k++) { const t = (k / seg) * Math.PI * 2; this.v((r.x ?? 0) + Math.cos(t) * r.rx, r.y, (r.z ?? 0) + Math.sin(t) * r.rz, 0, ny, 0, r.b0, r.b1 ?? r.b0, r.w ?? 1, r.s); } for (let k = 0; k < seg; k++) if (ny > 0) this.i.push(c, st + k, st + k + 1); else this.i.push(c, st + k + 1, st + k); };
    const lo = R[0]!, hi = R[R.length - 1]!; if (capTop) cap(hi.y > lo.y ? hi : lo, 1); if (capBot) cap(hi.y > lo.y ? lo : hi, -1);
  }
  box(cx: number, cy: number, cz: number, w: number, h: number, d: number, b: number, s: number, tz = 1): void {
    const X = w / 2, Y = h / 2, Z = d / 2; const f = (n: number[], c: number[][]): void => { const q = c.map((p) => this.v(cx + p[0]!, cy + p[1]!, cz + p[2]!, n[0]!, n[1]!, n[2]!, b, b, 1, s)); this.i.push(q[0]!, q[1]!, q[2]!, q[0]!, q[2]!, q[3]!); }; const T = Z * tz;
    f([0, 0, 1], [[X, -Y, Z], [-X, -Y, Z], [-X, Y, T], [X, Y, T]]); f([0, 0, -1], [[-X, -Y, -Z], [X, -Y, -Z], [X, Y, -Z], [-X, Y, -Z]]); f([1, 0, 0], [[X, -Y, -Z], [X, -Y, Z], [X, Y, T], [X, Y, -Z]]); f([-1, 0, 0], [[-X, -Y, Z], [-X, -Y, -Z], [-X, Y, -Z], [-X, Y, T]]); f([0, 1, 0], [[-X, Y, -Z], [X, Y, -Z], [X, Y, T], [-X, Y, T]]); f([0, -1, 0], [[-X, -Y, Z], [X, -Y, Z], [X, -Y, -Z], [-X, -Y, -Z]]);
  }
  done(): this { this.P = new Float32Array(this.p); this.N = new Float32Array(this.n); this.B = new Uint8Array(this.b); this.W = new Float32Array(this.w); this.C = new Uint8Array(this.s); this.I = new Uint16Array(this.i); this.count = this.p.length / 3; this.p = this.n = this.b = this.w = this.s = this.i = []; return this; }
}
export const lookKey = (l: Look, lod: number): string => (lod ? 'lod' : `${l.hat}${l.hairStyle}${l.bag ? 1 : 0}${l.vest ? 1 : 0}`);

export function human(l: Look, lod: number): Template {
  const t = new Template(), A = lod ? 6 : 10, B = lod ? 5 : 8;
  // Trunk: jacket hem, waist, chest, shoulders, collar.
  const T = S.Top; t.tube([{ y: 0.84, rx: 0.135, rz: 0.1, b0: J.Hips, s: S.Bottom }, { y: 0.93, rx: 0.158, rz: 0.115, b0: J.Hips, s: S.Bottom }, { y: 0.94, rx: 0.172, rz: 0.128, b0: J.Hips, s: T }, { y: 1.04, rx: 0.157, rz: 0.116, b0: J.Hips, b1: J.Chest, w: 0.6, s: T }, { y: 1.15, rx: 0.165, rz: 0.12, b0: J.Chest, b1: J.Hips, w: 0.75, s: T }, { y: 1.29, rx: 0.19, rz: 0.13, b0: J.Chest, s: T }, { y: 1.4, rx: 0.195, rz: 0.115, b0: J.Chest, s: T }, { y: 1.455, rx: 0.135, rz: 0.095, b0: J.Chest, s: T }, { y: 1.49, rx: 0.075, rz: 0.075, z: 0.005, b0: J.Chest, s: S.Accent }, { y: 1.51, rx: 0.062, rz: 0.062, z: 0.008, b0: J.Chest, s: S.Accent }], A);
  t.tube([{ y: 1.47, rx: 0.052, rz: 0.054, z: 0.01, b0: J.Chest, b1: J.Head, w: 0.5, s: S.Skin }, { y: 1.57, rx: 0.052, rz: 0.056, z: 0.018, b0: J.Head, s: S.Skin }], lod ? 5 : 8, false, false);
  // Head: jaw to crown.
  const hd: [number, number, number, number][] = [[1.545, 0.045, 0.05, 0.035], [1.57, 0.062, 0.072, 0.03], [1.61, 0.073, 0.088, 0.02], [1.66, 0.078, 0.096, 0.012], [1.71, 0.077, 0.096, 0.006], [1.755, 0.066, 0.082, 0.002], [1.785, 0.04, 0.05, 0], [1.793, 0.012, 0.015, 0]];
  t.tube((lod ? hd.filter((_, i) => i % 2 === 0 || i === 7) : hd).map(([y, rx, rz, z]) => ({ y, rx, rz, z, b0: J.Head, s: S.Skin })), A);
  if (!lod) { t.box(0, 1.643, 0.113, 0.022, 0.042, 0.03, J.Head, S.Skin, 0.3); for (const x of [-0.03, 0.03]) { t.box(x, 1.672, 0.1, 0.02, 0.011, 0.01, J.Head, S.Dark); t.box(x, 1.69, 0.1, 0.03, 0.007, 0.012, J.Head, S.Hair); t.box(x * 2.62, 1.655, 0.012, 0.014, 0.045, 0.03, J.Head, S.Skin); } t.box(0, 1.608, 0.104, 0.036, 0.007, 0.01, J.Head, S.Accent); }
  // Hair and headgear.
  const cap = (y0: number, k: number, slot: S, z: number): void => { t.tube([[y0, 1.05], [1.71, 1.1], [1.755, 1.13], [1.79, 1], [1.812, 0.4]].map(([y, m]) => { const e = Math.sqrt(Math.max(0.05, 1 - Math.pow(Math.max(0, (y! - 1.68) / 0.145), 2))); return { y: y!, rx: 0.079 * m! * k * Math.min(1, e + 0.12), rz: 0.094 * m! * k * Math.min(1, e + 0.12), z, b0: J.Head, s: slot }; }), A); };
  if (l.hat === 1) { cap(1.7, 1.06, S.Accent, 0.002); t.box(0, 1.712, 0.13, 0.13, 0.014, 0.1, J.Head, S.Accent, 0.9); } else if (l.hat === 2) cap(1.66, 1.12, S.TopD, -0.004); else if (l.hat === 3) { cap(1.72, 1.08, S.TopD, 0); t.box(0, 1.722, 0.115, 0.14, 0.014, 0.07, J.Head, S.Dark, 0.9); t.box(0, 1.76, 0.1, 0.03, 0.03, 0.01, J.Head, S.Accent); }
  if (l.hat !== 2) { t.tube([{ y: l.hairStyle === 2 ? 1.5 : l.hairStyle === 1 ? 1.57 : 1.63, rx: 0.066, rz: 0.055, z: -0.042, b0: J.Head, s: S.Hair }, { y: 1.68, rx: 0.084, rz: 0.075, z: -0.03, b0: J.Head, s: S.Hair }, { y: 1.72, rx: 0.084, rz: 0.08, z: -0.022, b0: J.Head, s: S.Hair }], lod ? 5 : 8); if (!l.hat) cap(1.715, 1.03, S.Hair, -0.008); if (l.hairStyle === 2 && !lod) t.tube([{ y: 1.7, rx: 0.045, rz: 0.045, z: -0.12, b0: J.Head, s: S.Hair }, { y: 1.75, rx: 0.05, rz: 0.05, z: -0.125, b0: J.Head, s: S.Hair }, { y: 1.79, rx: 0.02, rz: 0.02, z: -0.115, b0: J.Head, s: S.Hair }], 6); }
  for (const sd of [-1, 1]) {
    const L = sd < 0, ua = L ? J.UAL : J.UAR, fa = L ? J.FAL : J.FAR, ha = L ? J.HaL : J.HaR, th = L ? J.ThL : J.ThR, sh = L ? J.ShL : J.ShR, fo = L ? J.FoL : J.FoR, x = (q: number): number => q * sd;
    t.tube([{ y: 1.445, x: x(0.165), rx: 0.05, rz: 0.055, b0: J.Chest, b1: ua, w: 0.4, s: T }, { y: 1.41, x: x(0.195), rx: 0.066, rz: 0.066, b0: ua, b1: J.Chest, w: 0.75, s: T }, { y: 1.3, x: x(0.204), rx: 0.056, rz: 0.06, b0: ua, s: T }, { y: 1.18, x: x(0.21), rx: 0.047, rz: 0.051, b0: ua, s: T }, { y: 1.13, x: x(0.215), rx: 0.046, rz: 0.05, b0: ua, b1: fa, w: 0.5, s: T }, { y: 1.08, x: x(0.217), rx: 0.044, rz: 0.047, b0: fa, s: T }, { y: 0.95, x: x(0.22), z: 0.004, rx: 0.035, rz: 0.039, b0: fa, s: T }, { y: 0.925, x: x(0.22), z: 0.005, rx: 0.038, rz: 0.042, b0: fa, s: S.TopD }, { y: 0.905, x: x(0.22), z: 0.006, rx: 0.028, rz: 0.03, b0: fa, s: S.Skin }], B, true, false);
    t.tube([{ y: 0.91, x: x(0.22), z: 0.006, rx: 0.026, rz: 0.029, b0: fa, b1: ha, w: 0.5, s: S.Skin }, { y: 0.865, x: x(0.222), z: 0.012, rx: 0.025, rz: 0.042, b0: ha, s: S.Skin }, { y: 0.81, x: x(0.221), z: 0.018, rx: 0.022, rz: 0.04, b0: ha, s: S.Skin }, { y: 0.765, x: x(0.217), z: 0.022, rx: 0.014, rz: 0.028, b0: ha, s: S.Skin }], lod ? 4 : 6);
    t.tube([{ y: 0.93, x: x(0.078), rx: 0.092, rz: 0.108, b0: J.Hips, b1: th, w: 0.5, s: S.Bottom }, { y: 0.8, x: x(0.095), rx: 0.085, rz: 0.098, b0: th, s: S.Bottom }, { y: 0.62, x: x(0.098), z: 0.004, rx: 0.068, rz: 0.076, b0: th, s: S.Bottom }, { y: 0.52, x: x(0.1), z: 0.01, rx: 0.058, rz: 0.066, b0: th, b1: sh, w: 0.65, s: S.Bottom }, { y: 0.46, x: x(0.1), z: 0.008, rx: 0.056, rz: 0.063, b0: sh, b1: th, w: 0.7, s: S.Bottom }, { y: 0.32, x: x(0.1), z: -0.006, rx: 0.053, rz: 0.06, b0: sh, s: S.Bottom }, { y: 0.13, x: x(0.1), z: -0.008, rx: 0.045, rz: 0.05, b0: sh, s: S.Bottom }, { y: 0.1, x: x(0.1), z: -0.008, rx: 0.047, rz: 0.053, b0: sh, s: S.Bottom }], B, false, true);
    t.tube([{ y: 0, x: x(0.103), z: 0.04, rx: 0.046, rz: 0.13, b0: fo, s: S.Dark }, { y: 0.025, x: x(0.103), z: 0.04, rx: 0.049, rz: 0.134, b0: fo, s: S.Dark }, { y: 0.03, x: x(0.103), z: 0.038, rx: 0.046, rz: 0.128, b0: fo, s: S.Shoes }, { y: 0.075, x: x(0.102), z: 0.012, rx: 0.044, rz: 0.092, b0: fo, s: S.Shoes }, { y: 0.13, x: x(0.1), z: -0.008, rx: 0.042, rz: 0.05, b0: fo, b1: sh, w: 0.6, s: S.Shoes }], lod ? 5 : 8);
  }
  if (l.vest && !lod) { t.tube([{ y: 1.0, rx: 0.176, rz: 0.138, b0: J.Hips, b1: J.Chest, w: 0.5, s: S.Accent }, { y: 1.03, rx: 0.178, rz: 0.139, b0: J.Hips, b1: J.Chest, w: 0.5, s: S.Dark }, { y: 1.2, rx: 0.188, rz: 0.142, b0: J.Chest, s: S.Dark }, { y: 1.24, rx: 0.194, rz: 0.144, b0: J.Chest, s: S.Accent }, { y: 1.27, rx: 0.197, rz: 0.144, b0: J.Chest, s: S.Dark }, { y: 1.38, rx: 0.17, rz: 0.13, b0: J.Chest, s: S.Dark }], A, false, false); t.box(-0.09, 1.31, 0.142, 0.06, 0.05, 0.02, J.Chest, S.Dark); t.box(0.08, 1.33, 0.142, 0.05, 0.022, 0.012, J.Chest, S.White); }
  else if (!lod) { t.box(0, 1.2, 0.121, 0.012, 0.36, 0.012, J.Chest, S.TopD); }
  if (l.bag) { t.box(0, 1.23, -0.185, 0.27, 0.36, 0.14, J.Chest, S.Accent); t.box(0, 1.37, -0.2, 0.28, 0.1, 0.17, J.Chest, S.TopD, 0.9); if (!lod) { t.box(0, 1.17, -0.262, 0.18, 0.13, 0.03, J.Chest, S.TopD); t.box(0, 1.3, -0.258, 0.2, 0.018, 0.02, J.Chest, S.White); for (const x of [-0.1, 0.1]) t.box(x, 1.27, 0.128, 0.032, 0.3, 0.012, J.Chest, S.Dark); } }
  return t.done();
}
/** Held items, modelled in hand space (bind pose: hand hangs at the right hip, fingers down). */
export type Item = WeaponId | 'phone' | 'umbrella' | 'broom' | 'cup' | 'parcel';
export function item(k: Item): Template | null {
  const t = new Template(), x = 0.222, y = 0.82, z = 0.03, b = J.HaR, D = S.Dark, St = S.Steel;
  // Guns point along -y in bind pose, so a raised arm aims them forward. Sights face +z... the hand rolls them upright.
  const gun = (len: number, body: number, stock: number, mag: number, slot: S): void => { t.box(x, y - body / 2 + 0.03, z + 0.06, 0.034, body, 0.06, b, slot); t.box(x, y - body - len / 2 + 0.03, z + 0.07, 0.018, len, 0.018, b, St); t.box(x, y, z + 0.0, 0.03, 0.045, 0.11, b, D); if (mag) t.box(x, y - 0.12, z - 0.02 - mag / 2 + 0.03, 0.024, 0.05, mag, b, D); if (stock) { t.box(x, y + stock / 2 + 0.02, z + 0.045, 0.028, stock, 0.05, b, slot); } t.box(x, y - body + 0.04, z + 0.1, 0.008, 0.02, 0.02, b, D); };
  switch (k) {
    case 'pistol': gun(0.04, 0.19, 0, 0, D); break; case 'stun': gun(0.03, 0.17, 0, 0, S.Accent); t.box(x, y - 0.17, z + 0.06, 0.05, 0.03, 0.05, b, S.Glow); break;
    case 'smg': gun(0.1, 0.27, 0.16, 0.15, D); break; case 'carbine': gun(0.2, 0.42, 0.22, 0.17, D); break; case 'shotgun': gun(0.32, 0.36, 0.26, 0, S.Wood); break; case 'marksman': gun(0.36, 0.42, 0.28, 0.1, S.Wood); t.box(x, y - 0.12, z + 0.13, 0.034, 0.2, 0.034, b, D); break;
    case 'baton': t.tube([{ y: y + 0.1, x, z, rx: 0.017, rz: 0.017, b0: b, s: D }, { y: y - 0.1, x, z, rx: 0.017, rz: 0.017, b0: b, s: D }, { y: y - 0.48, x, z, rx: 0.012, rz: 0.012, b0: b, s: St }], 6); break;
    case 'phone': t.box(x - 0.02, y - 0.01, z + 0.03, 0.075, 0.15, 0.012, b, D); t.box(x - 0.02, y - 0.01, z + 0.022, 0.064, 0.13, 0.004, b, S.Glow); break;
    case 'umbrella': { const r = (q: number): number => q; t.tube([{ y: y + 0.05, x, z, rx: 0.012, rz: 0.012, b0: b, s: D }, { y: y - 0.75, x, z, rx: 0.009, rz: 0.009, b0: b, s: D }], 5); t.tube([{ y: y - 0.52, x, z, rx: r(0.56), rz: r(0.56), b0: b, s: S.Accent }, { y: y - 0.64, x, z, rx: r(0.44), rz: r(0.44), b0: b, s: S.Accent }, { y: y - 0.74, x, z, rx: r(0.22), rz: r(0.22), b0: b, s: S.Accent }, { y: y - 0.77, x, z, rx: 0.02, rz: 0.02, b0: b, s: S.Accent }], 9); break; }
    case 'cup': t.tube([{ y: y - 0.09, x, z: z + 0.05, rx: 0.035, rz: 0.035, b0: b, s: S.White }, { y: y + 0.02, x, z: z + 0.05, rx: 0.028, rz: 0.028, b0: b, s: S.White }], 7); break;
    case 'broom': t.tube([{ y: y + 0.7, x, z, rx: 0.013, rz: 0.013, b0: b, s: S.Wood }, { y: y - 0.65, x, z, rx: 0.013, rz: 0.013, b0: b, s: S.Wood }], 5); t.box(x, y - 0.7, z, 0.3, 0.12, 0.06, b, S.Accent); break;
    case 'parcel': t.box(0, 1.12, 0.33, 0.36, 0.26, 0.28, J.Chest, S.Wood); t.box(0, 1.12, 0.33, 0.06, 0.264, 0.284, J.Chest, S.Accent); break;
    default: return null;
  }
  return t.done();
}
export function slotColors(l: Look, out: Float32Array): Float32Array {
  const set = (i: number, c: readonly [number, number, number], k = 1): void => { out[i * 3] = c[0] * k; out[i * 3 + 1] = c[1] * k; out[i * 3 + 2] = c[2] * k; };
  set(S.Skin, rgb(l.skin)); set(S.Hair, rgb(l.hair)); set(S.Top, rgb(l.top)); set(S.Bottom, rgb(l.bottom)); set(S.Shoes, rgb(l.shoes)); set(S.Accent, rgb(l.accent)); set(S.Dark, [0.022, 0.024, 0.028]); set(S.White, [0.8, 0.79, 0.74]); set(S.Steel, [0.16, 0.17, 0.18]); set(S.Wood, [0.32, 0.18, 0.08]); set(S.TopD, rgb(l.top), 0.5); set(S.Glow, [0.3, 0.9, 0.85]); return out;
}
