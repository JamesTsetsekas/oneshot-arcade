/**
 * Deterministic math helpers. IEEE-754 guarantees identical results for + - * / and sqrt, but
 * not for sin/cos/atan2, so the simulation uses these polynomial versions everywhere.
 */
export const PI = 3.141592653589793;
export const TAU = 6.283185307179586;
const HALF_PI = 1.5707963267948966;

export function wrapAngle(a: number): number {
  while (a > PI) a -= TAU;
  while (a < -PI) a += TAU;
  return a;
}

export function dsin(a: number): number {
  a = wrapAngle(a);
  if (a > HALF_PI) a = PI - a;
  else if (a < -HALF_PI) a = -PI - a;
  const s = a * a;
  return a * (1 - s * (1 / 6 - s * (1 / 120 - s * (1 / 5040 - s * (1 / 362880)))));
}

export function dcos(a: number): number {
  return dsin(a + HALF_PI);
}

/** Angle convention used by the whole game: 0 faces +z, positive turns toward +x. */
export function heading(dx: number, dz: number): number {
  return datan2(dx, dz);
}

export function datan2(y: number, x: number): number {
  if (x === 0 && y === 0) return 0;
  const ax = x < 0 ? -x : x;
  const ay = y < 0 ? -y : y;
  const swap = ay > ax;
  const t = swap ? ax / ay : ay / ax;
  const s = t * t;
  let r = t * (0.9998660 + s * (-0.3302995 + s * (0.1801410 + s * (-0.0851330 + s * 0.0208351))));
  if (swap) r = HALF_PI - r;
  if (x < 0) r = PI - r;
  return y < 0 ? -r : r;
}

export function dist(ax: number, az: number, bx: number, bz: number): number {
  const dx = ax - bx;
  const dz = az - bz;
  return Math.sqrt(dx * dx + dz * dz);
}

/** Quantize positional state so tiny representation noise can never accumulate. */
export function quant(v: number): number {
  return Math.round(v * 4096) / 4096;
}

export function clamp(v: number, lo: number, hi: number): number {
  return v < lo ? lo : v > hi ? hi : v;
}

/** xorshift32: small, serializable, identical everywhere. */
export class Rng {
  state: number;
  constructor(seed: number) {
    this.state = (seed | 0) || 0x1f123bb5;
  }
  u32(): number {
    let s = this.state;
    s ^= s << 13;
    s ^= s >>> 17;
    s ^= s << 5;
    this.state = s | 0;
    return s >>> 0;
  }
  next(): number {
    return this.u32() / 4294967296;
  }
  range(lo: number, hi: number): number {
    return lo + (hi - lo) * this.next();
  }
  int(n: number): number {
    return this.u32() % n;
  }
}
