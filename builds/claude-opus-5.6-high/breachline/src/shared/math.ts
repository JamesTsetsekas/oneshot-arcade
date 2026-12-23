/** Small allocation-conscious math helpers shared by simulation, server and client. */
export interface V3 { x: number; y: number; z: number }

export const v3 = (x = 0, y = 0, z = 0): V3 => ({ x, y, z });
export const clamp = (v: number, a: number, b: number) => (v < a ? a : v > b ? b : v);
export const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
export const saturate = (v: number) => clamp(v, 0, 1);
export const smooth = (t: number) => { const x = saturate(t); return x * x * (3 - 2 * x); };
/** Frame-rate independent exponential approach. */
export const damp = (a: number, b: number, rate: number, dt: number) => lerp(a, b, 1 - Math.exp(-rate * dt));
export const approach = (a: number, b: number, d: number) => (a < b ? Math.min(b, a + d) : Math.max(b, a - d));
export const DEG = Math.PI / 180;
export const TAU = Math.PI * 2;

export function wrapAngle(a: number): number {
  a = (a + Math.PI) % TAU;
  if (a < 0) a += TAU;
  return a - Math.PI;
}
export const lerpAngle = (a: number, b: number, t: number) => a + wrapAngle(b - a) * t;

export const dist2 = (ax: number, az: number, bx: number, bz: number) => Math.hypot(ax - bx, az - bz);
export const dist3 = (a: V3, b: V3) => Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z);

/**
 * View convention: left-handed, Y up. yaw 0 looks along +Z (north), positive yaw turns
 * toward +X (east). Positive pitch looks DOWN (matches the renderer's camera).
 */
export function dirFromAngles(yaw: number, pitch: number, out: V3): V3 {
  const cp = Math.cos(pitch);
  out.x = Math.sin(yaw) * cp; out.y = -Math.sin(pitch); out.z = Math.cos(yaw) * cp;
  return out;
}
export const yawTo = (dx: number, dz: number) => Math.atan2(dx, dz);
export const pitchTo = (dx: number, dy: number, dz: number) => -Math.atan2(dy, Math.hypot(dx, dz));

/** Deterministic 32-bit hash -> [0,1). Used for per-shot spread so both sides agree. */
export function hash01(a: number, b = 0, c = 0): number {
  let h = Math.imul(a | 0, 0x9e3779b1) ^ Math.imul((b | 0) + 0x7f4a7c15, 0x85ebca6b) ^ Math.imul((c | 0) + 0x165667b1, 0xc2b2ae35);
  h ^= h >>> 15; h = Math.imul(h, 0x2c1b3c6d); h ^= h >>> 12; h = Math.imul(h, 0x297a2d39); h ^= h >>> 15;
  return (h >>> 0) / 4294967296;
}

export class Rng {
  private s: number;
  constructor(seed: number) { this.s = seed >>> 0 || 1; }
  next(): number {
    this.s = (this.s + 0x6d2b79f5) >>> 0;
    let t = this.s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }
  range(a: number, b: number) { return a + (b - a) * this.next(); }
  int(n: number) { return Math.floor(this.next() * n); }
  chance(p: number) { return this.next() < p; }
  pick<T>(arr: readonly T[]): T { return arr[this.int(arr.length)]!; }
  /** Approximate gaussian, sigma 1. */
  gauss() { return (this.next() + this.next() + this.next() + this.next() - 2) * 1.732; }
}
