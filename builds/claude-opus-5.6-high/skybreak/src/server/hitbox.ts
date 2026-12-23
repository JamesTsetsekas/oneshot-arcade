import type { Vec3 } from '../shared/math';

/** Bounded pose used for hit tests: position plus stance, never client animation time. */
export interface Pose { x: number; y: number; z: number; low: boolean }
export type Zone = 'head' | 'torso' | 'limb';

function sphere(o: Vec3, d: Vec3, cx: number, cy: number, cz: number, r: number): number {
  const x = o.x - cx, y = o.y - cy, z = o.z - cz;
  const b = x * d.x + y * d.y + z * d.z, c = x * x + y * y + z * z - r * r, q = b * b - c;
  if (q < 0) return -1;
  const t = -b - Math.sqrt(q);
  return t >= 0 ? t : c < 0 ? 0 : -1;
}
function tube(o: Vec3, d: Vec3, cx: number, cz: number, y0: number, y1: number, r: number): number {
  const x = o.x - cx, z = o.z - cz, a = d.x * d.x + d.z * d.z, c = x * x + z * z - r * r;
  let t0 = -1e9, t1 = 1e9;
  if (a > 1e-9) { const b = x * d.x + z * d.z, q = b * b - a * c; if (q < 0) return -1; const s = Math.sqrt(q); t0 = (-b - s) / a; t1 = (-b + s) / a; } else if (c > 0) return -1;
  if (Math.abs(d.y) > 1e-9) { let p = (y0 - o.y) / d.y, q = (y1 - o.y) / d.y; if (p > q) { const w = p; p = q; q = w; } t0 = Math.max(t0, p); t1 = Math.min(t1, q); } else if (o.y < y0 || o.y > y1) return -1;
  if (t0 > t1 || t1 < 0) return -1;
  return Math.max(0, t0);
}

export function hitPose(o: Vec3, d: Vec3, p: Pose): { t: number; zone: Zone } | null {
  // Broad phase.
  const cx = p.x - o.x, cy = p.y + 0.9 - o.y, cz = p.z - o.z, along = cx * d.x + cy * d.y + cz * d.z;
  const m2 = cx * cx + cy * cy + cz * cz - along * along;
  if (m2 > 1.5 || along < -1.3) return null;
  const k = p.low ? 0.69 : 1;
  const h = sphere(o, d, p.x, p.y + 1.62 * k, p.z, 0.2), t = tube(o, d, p.x, p.z, p.y + 0.8 * k, p.y + 1.46 * k, 0.31), l = tube(o, d, p.x, p.z, p.y + 0.02, p.y + 0.8 * k, 0.25);
  let best = 1e9, zone: Zone = 'torso';
  if (h >= 0) { best = h; zone = 'head'; }
  if (t >= 0 && t < best) { best = t; zone = 'torso'; }
  if (l >= 0 && l < best) { best = l; zone = 'limb'; }
  return best < 1e9 ? { t: best, zone } : null;
}
