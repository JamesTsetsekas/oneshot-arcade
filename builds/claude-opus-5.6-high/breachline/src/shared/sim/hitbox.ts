/** Analytic hit volumes shared by hitscan, melee and blast checks. The character rig is modelled around these. */
import type { HitZone } from '../content/weapons';
import type { V3 } from '../math';

export interface Pose { x: number; y: number; z: number; yaw: number; crouch: number }
export interface BodyHit { t: number; zone: HitZone }

function raySphere(ox: number, oy: number, oz: number, dx: number, dy: number, dz: number, cx: number, cy: number, cz: number, r: number): number {
  const mx = ox - cx, my = oy - cy, mz = oz - cz, b = mx * dx + my * dy + mz * dz, c = mx * mx + my * my + mz * mz - r * r;
  if (c > 0 && b > 0) return -1;
  const d = b * b - c; if (d < 0) return -1;
  return Math.max(0, -b - Math.sqrt(d));
}
/** Ray vs capsule a-b. Returns entry distance or -1. */
export function rayCapsule(ox: number, oy: number, oz: number, dx: number, dy: number, dz: number, ax: number, ay: number, az: number, bx: number, by: number, bz: number, r: number): number {
  const bax = bx - ax, bay = by - ay, baz = bz - az, oax = ox - ax, oay = oy - ay, oaz = oz - az;
  const baba = bax * bax + bay * bay + baz * baz, bard = bax * dx + bay * dy + baz * dz, baoa = bax * oax + bay * oay + baz * oaz;
  const rdoa = dx * oax + dy * oay + dz * oaz, oaoa = oax * oax + oay * oay + oaz * oaz;
  const a = baba - bard * bard, b = baba * rdoa - baoa * bard, c = baba * oaoa - baoa * baoa - r * r * baba;
  if (a > 1e-9) {
    const h = b * b - a * c; if (h < 0) return -1;
    const t = (-b - Math.sqrt(h)) / a, y = baoa + t * bard;
    if (y > 0 && y < baba) return t >= 0 ? t : -1;
    return y <= 0 ? raySphere(ox, oy, oz, dx, dy, dz, ax, ay, az, r) : raySphere(ox, oy, oz, dx, dy, dz, bx, by, bz, r);
  }
  return raySphere(ox, oy, oz, dx, dy, dz, bard > 0 ? ax : bx, bard > 0 ? ay : by, bard > 0 ? az : bz, r);
}

const mixc = (a: number, b: number, c: number) => a + (b - a) * c;
export const headY = (c: number) => mixc(1.66, 1.14, c);
export const chestY = (c: number) => mixc(1.3, 0.86, c);

export function rayBody(p: Pose, ox: number, oy: number, oz: number, d: V3, max: number, out: BodyHit): boolean {
  // Broad phase
  const c = p.crouch, h = mixc(1.82, 1.3, c);
  if (rayCapsule(ox, oy, oz, d.x, d.y, d.z, p.x, p.y + 0.3, p.z, p.x, p.y + h - 0.3, p.z, 0.72) < 0) return false;
  const sy = Math.sin(p.yaw), cy = Math.cos(p.yaw);
  let best = max, zone: HitZone = 3, hit = false;
  const cap = (z: HitZone, x0: number, y0: number, f0: number, x1: number, y1: number, f1: number, r: number) => {
    const t = rayCapsule(ox, oy, oz, d.x, d.y, d.z, p.x + x0 * cy + f0 * sy, p.y + y0, p.z - x0 * sy + f0 * cy, p.x + x1 * cy + f1 * sy, p.y + y1, p.z - x1 * sy + f1 * cy, r);
    if (t >= 0 && t < best) { best = t; zone = z; hit = true; }
  };
  const lean = c * 0.12;
  cap(0, 0, headY(c) - 0.03, 0.05 + lean, 0, headY(c) + 0.03, 0.05 + lean, 0.135);
  cap(1, 0, mixc(1.2, 0.76, c), lean, 0, mixc(1.42, 0.96, c), lean, 0.225);
  cap(2, 0, mixc(0.95, 0.5, c), 0, 0, mixc(1.1, 0.66, c), 0, 0.195);
  cap(3, -0.11, mixc(0.88, 0.48, c), 0, -0.13, 0.1, mixc(0, 0.12, c), 0.1);
  cap(3, 0.11, mixc(0.88, 0.48, c), 0, 0.13, 0.1, mixc(0, -0.2, c), 0.1);
  cap(3, 0.24, mixc(1.38, 0.92, c), lean, 0.14, mixc(1.22, 0.8, c), 0.34 + lean, 0.07);
  cap(3, -0.24, mixc(1.38, 0.92, c), lean, -0.04, mixc(1.28, 0.84, c), 0.5 + lean, 0.07);
  if (hit) { out.t = best; out.zone = zone; }
  return hit;
}
