/** Deterministic seeded RNG (sfc32) with named forks so streams never interfere. */
export function hashString(s: string): number {
  let h = 2166136261 >>> 0;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

export class Rng {
  private a: number; private b: number; private c: number; private d: number;
  constructor(seed: number | string) {
    const s = typeof seed === 'string' ? hashString(seed) : seed >>> 0;
    this.a = 0x9e3779b9 ^ s; this.b = 0x243f6a88 + s; this.c = 0xb7e15162 ^ Math.imul(s, 31); this.d = 1;
    for (let i = 0; i < 12; i++) this.next();
  }
  next(): number {
    this.a |= 0; this.b |= 0; this.c |= 0; this.d |= 0;
    const t = (((this.a + this.b) | 0) + this.d) | 0;
    this.d = (this.d + 1) | 0;
    this.a = this.b ^ (this.b >>> 9);
    this.b = (this.c + (this.c << 3)) | 0;
    this.c = (this.c << 21) | (this.c >>> 11);
    this.c = (this.c + t) | 0;
    return (t >>> 0) / 4294967296;
  }
  range(lo: number, hi: number) { return lo + (hi - lo) * this.next(); }
  int(lo: number, hi: number) { return lo + Math.floor(this.next() * (hi - lo + 1)); }
  chance(p: number) { return this.next() < p; }
  pick<T>(arr: readonly T[]): T { return arr[Math.floor(this.next() * arr.length)]!; }
  weighted<T>(arr: readonly T[], w: (t: T) => number): T {
    let sum = 0;
    for (const x of arr) sum += Math.max(0, w(x));
    let r = this.next() * sum;
    for (const x of arr) { r -= Math.max(0, w(x)); if (r <= 0) return x; }
    return arr[arr.length - 1]!;
  }
  shuffle<T>(arr: T[]): T[] {
    for (let i = arr.length - 1; i > 0; i--) {
      const j = Math.floor(this.next() * (i + 1));
      [arr[i], arr[j]] = [arr[j]!, arr[i]!];
    }
    return arr;
  }
  fork(name: string) { return new Rng((Math.floor(this.next() * 0xffffffff) ^ hashString(name)) >>> 0); }
}
