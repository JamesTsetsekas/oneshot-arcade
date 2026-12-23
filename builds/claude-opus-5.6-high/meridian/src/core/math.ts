/** Small, allocation-light math helpers shared by the simulation and the renderer. */
export interface V3 { x: number; y: number; z: number }
export interface Quat { x: number; y: number; z: number; w: number }
export interface P2 { x: number; z: number }

export const TAU = Math.PI * 2;
export const DEG = Math.PI / 180;
export const clamp = (v: number, a: number, b: number): number => (v < a ? a : v > b ? b : v);
export const clamp01 = (v: number): number => clamp(v, 0, 1);
export const lerp = (a: number, b: number, t: number): number => a + (b - a) * t;
export const smoothstep = (a: number, b: number, v: number): number => {
  const t = clamp01((v - a) / (b - a));
  return t * t * (3 - 2 * t);
};
/** Frame-rate independent exponential approach. */
export const damp = (a: number, b: number, rate: number, dt: number): number => b + (a - b) * Math.exp(-rate * dt);
export const wrapAngle = (a: number): number => {
  a = (a + Math.PI) % TAU;
  if (a < 0) a += TAU;
  return a - Math.PI;
};
export const dampAngle = (a: number, b: number, rate: number, dt: number): number =>
  a + wrapAngle(b - a) * (1 - Math.exp(-rate * dt));
export const approach = (a: number, b: number, step: number): number =>
  a < b ? Math.min(b, a + step) : Math.max(b, a - step);
export const dist2 = (ax: number, az: number, bx: number, bz: number): number => Math.hypot(ax - bx, az - bz);
export const v3 = (x = 0, y = 0, z = 0): V3 => ({ x, y, z });
/** Heading convention: yaw 0 faces +z, positive yaw turns toward +x. */
export const yawOf = (dx: number, dz: number): number => Math.atan2(dx, dz);

export function quatFromYaw(yaw: number): Quat {
  return { x: 0, y: Math.sin(yaw / 2), z: 0, w: Math.cos(yaw / 2) };
}
/** Yaw (Y), then pitch (X), then roll (Z), intrinsic. */
export function quatFromYPR(yaw: number, pitch: number, roll: number): Quat {
  const cy = Math.cos(yaw / 2), sy = Math.sin(yaw / 2);
  const cp = Math.cos(pitch / 2), sp = Math.sin(pitch / 2);
  const cr = Math.cos(roll / 2), sr = Math.sin(roll / 2);
  return {
    x: cy * sp * cr + sy * cp * sr,
    y: sy * cp * cr - cy * sp * sr,
    z: cy * cp * sr - sy * sp * cr,
    w: cy * cp * cr + sy * sp * sr,
  };
}
export function rotate(q: Quat, v: V3, out: V3 = v3()): V3 {
  const { x, y, z, w } = q;
  const tx = 2 * (y * v.z - z * v.y), ty = 2 * (z * v.x - x * v.z), tz = 2 * (x * v.y - y * v.x);
  const vx = v.x, vy = v.y, vz = v.z;
  out.x = vx + w * tx + y * tz - z * ty;
  out.y = vy + w * ty + z * tx - x * tz;
  out.z = vz + w * tz + x * ty - y * tx;
  return out;
}
export function yawOfQuat(q: Quat): number {
  return Math.atan2(2 * (q.x * q.z + q.w * q.y), 1 - 2 * (q.x * q.x + q.y * q.y));
}
export function nlerpQuat(a: Quat, b: Quat, t: number, out: Quat): Quat {
  const s = a.x * b.x + a.y * b.y + a.z * b.z + a.w * b.w < 0 ? -1 : 1;
  out.x = lerp(a.x, b.x * s, t); out.y = lerp(a.y, b.y * s, t);
  out.z = lerp(a.z, b.z * s, t); out.w = lerp(a.w, b.w * s, t);
  const l = Math.hypot(out.x, out.y, out.z, out.w) || 1;
  out.x /= l; out.y /= l; out.z /= l; out.w /= l;
  return out;
}

/** Deterministic PRNG (mulberry32). */
export class Rng {
  private s: number;
  constructor(seed: number) { this.s = seed >>> 0; }
  next(): number {
    let t = (this.s += 0x6d2b79f5);
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }
  range(a: number, b: number): number { return a + (b - a) * this.next(); }
  int(a: number, b: number): number { return Math.floor(this.range(a, b + 1)); }
  chance(p: number): boolean { return this.next() < p; }
  pick<T>(arr: readonly T[]): T { return arr[Math.floor(this.next() * arr.length)]!; }
}
export const hash2 = (a: number, b: number): number => {
  let h = Math.imul(a | 0, 374761393) + Math.imul(b | 0, 668265263);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
};

/** Oriented rectangle on the ground plane; hw is along local x (right), hd along local z (forward). */
export interface Obb { x: number; z: number; yaw: number; hw: number; hd: number }
export function obbCorners(o: Obb, pad = 0): P2[] {
  const s = Math.sin(o.yaw), c = Math.cos(o.yaw), w = o.hw + pad, d = o.hd + pad;
  const p = (lx: number, lz: number): P2 => ({ x: o.x + c * lx + s * lz, z: o.z - s * lx + c * lz });
  return [p(-w, -d), p(w, -d), p(w, d), p(-w, d)];
}
export function obbOverlap(a: Obb, b: Obb, pad = 0): boolean {
  const dx = b.x - a.x, dz = b.z - a.z;
  const r = Math.hypot(a.hw + pad, a.hd + pad) + Math.hypot(b.hw, b.hd);
  if (dx * dx + dz * dz > r * r) return false;
  for (const o of [a, b]) {
    const s = Math.sin(o.yaw), c = Math.cos(o.yaw);
    for (const [ax, az] of [[c, -s], [s, c]] as const) {
      const d = Math.abs(dx * ax + dz * az);
      const ext = (q: Obb, p: number): number => {
        const qs = Math.sin(q.yaw), qc = Math.cos(q.yaw);
        return Math.abs(qc * ax - qs * az) * (q.hw + p) + Math.abs(qs * ax + qc * az) * (q.hd + p);
      };
      if (d > ext(a, pad) + ext(b, 0)) return false;
    }
  }
  return true;
}
export function toLocal(o: Obb, x: number, z: number): P2 {
  const dx = x - o.x, dz = z - o.z, s = Math.sin(o.yaw), c = Math.cos(o.yaw);
  return { x: dx * c - dz * s, z: dx * s + dz * c };
}
export function toWorld(o: { x: number; z: number; yaw: number }, lx: number, lz: number): P2 {
  const s = Math.sin(o.yaw), c = Math.cos(o.yaw);
  return { x: o.x + c * lx + s * lz, z: o.z - s * lx + c * lz };
}
export function pointInPoly(poly: readonly P2[], x: number, z: number): boolean {
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const a = poly[i]!, b = poly[j]!;
    if (a.z > z !== b.z > z && x < ((b.x - a.x) * (z - a.z)) / (b.z - a.z) + a.x) inside = !inside;
  }
  return inside;
}
export function polyArea(poly: readonly P2[]): number {
  let a = 0;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) a += poly[j]!.x * poly[i]!.z - poly[i]!.x * poly[j]!.z;
  return a / 2;
}
/** Clip polygon to the half plane n·p >= d. */
export function clipHalf(poly: readonly P2[], nx: number, nz: number, d: number): P2[] {
  const out: P2[] = [];
  for (let i = 0; i < poly.length; i++) {
    const a = poly[i]!, b = poly[(i + 1) % poly.length]!;
    const da = nx * a.x + nz * a.z - d, db = nx * b.x + nz * b.z - d;
    if (da >= 0) out.push(a);
    if (da >= 0 !== db >= 0) {
      const t = da / (da - db);
      out.push({ x: a.x + (b.x - a.x) * t, z: a.z + (b.z - a.z) * t });
    }
  }
  return out;
}
export function segClosest(ax: number, az: number, bx: number, bz: number, x: number, z: number): { t: number; d: number } {
  const dx = bx - ax, dz = bz - az;
  const t = clamp01(((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1));
  return { t, d: Math.hypot(ax + dx * t - x, az + dz * t - z) };
}
