export interface V3 { x: number; y: number; z: number }
export const v3 = (x = 0, y = 0, z = 0): V3 => ({ x, y, z });
export const clamp = (v: number, a: number, b: number) => (v < a ? a : v > b ? b : v);
export const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
export const DEG = Math.PI / 180;
export const dist3 = (a: V3, b: V3) => Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z);
export const dist2 = (a: V3, b: V3) => Math.hypot(a.x - b.x, a.z - b.z);
export function wrapAngle(a: number) {
  a = (a + Math.PI) % (Math.PI * 2);
  if (a < 0) a += Math.PI * 2;
  return a - Math.PI;
}
export const lerpAngle = (a: number, b: number, t: number) => a + wrapAngle(b - a) * t;
export const smooth = (t: number) => { t = clamp(t, 0, 1); return t * t * (3 - 2 * t); };
/** yaw 0 faces +z, increases clockwise from above; pitch positive looks up. */
export function dirFrom(yaw: number, pitch: number, out: V3 = v3()): V3 {
  const c = Math.cos(pitch);
  out.x = Math.sin(yaw) * c; out.y = Math.sin(pitch); out.z = Math.cos(yaw) * c;
  return out;
}
export const yawTo = (a: V3, b: V3) => Math.atan2(b.x - a.x, b.z - a.z);
export const pitchTo = (a: V3, b: V3) => Math.atan2(b.y - a.y, Math.hypot(b.x - a.x, b.z - a.z));

/** Small deterministic PRNG (mulberry32). State is a single integer so it can be replayed. */
export class Rng {
  constructor(public s: number) { this.s = s >>> 0; }
  next() {
    let t = (this.s = (this.s + 0x6d2b79f5) >>> 0);
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }
  range(a: number, b: number) { return a + (b - a) * this.next(); }
  int(n: number) { return Math.floor(this.next() * n); }
  pick<T>(a: readonly T[]): T { return a[this.int(a.length)]; }
  chance(p: number) { return this.next() < p; }
  gauss() { return (this.next() + this.next() + this.next() + this.next() - 2) * 1.0; }
  shuffle<T>(a: T[]): T[] {
    for (let i = a.length - 1; i > 0; i--) { const j = this.int(i + 1); [a[i], a[j]] = [a[j], a[i]]; }
    return a;
  }
}
