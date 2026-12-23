import { DT } from '../content/rules';
import { UTILITY, type UtilityId } from '../content/weapons';
import type { CollisionWorld } from './collision';
import { dirFrom, type V3 } from './math';

export const NADE_R = 0.07;
export interface NadeBody { x: number; y: number; z: number; vx: number; vy: number; vz: number; rest: boolean }
const G = 12;

/** Launch state from an eye pose. Shared by the server and the Practice preview so they match exactly. */
export function launch(world: CollisionWorld, ex: number, ey: number, ez: number, yaw: number, pitch: number, vx: number, vy: number, vz: number, under: boolean): NadeBody {
  const d = dirFrom(yaw, Math.min(1.45, pitch + (under ? 0.22 : 0.1)));
  const sp = under ? 8 : 17.5;
  let fwd = 0.35;
  const h = world.raycast(ex, ey, ez, d.x, d.y, d.z, fwd + NADE_R, noFoliage);
  if (h) fwd = Math.max(0, h.t - NADE_R - 0.02);
  return { x: ex + d.x * fwd, y: ey + d.y * fwd - (under ? 0.2 * Math.min(1, fwd / 0.35) : 0), z: ez + d.z * fwd, vx: d.x * sp + vx * 0.6, vy: d.y * sp + vy * 0.3, vz: d.z * sp + vz * 0.6, rest: false };
}
const noFoliage = (s: { surface: string }) => s.surface === 'foliage';

/** Fixed-step swept collision with per-type restitution and deterministic sleep. Returns impact speed (0 = none). */
export function stepNade(b: NadeBody, world: CollisionWorld, kind: UtilityId): number {
  if (b.rest) return 0;
  const def = UTILITY[kind];
  b.vy -= G * DT;
  let left = DT, impact = 0;
  for (let i = 0; i < 3 && left > 1e-5; i++) {
    const sp = Math.hypot(b.vx, b.vy, b.vz);
    if (sp < 1e-4) break;
    const dx = b.vx / sp, dy = b.vy / sp, dz = b.vz / sp, dist = sp * left;
    const h = world.raycast(b.x, b.y, b.z, dx, dy, dz, dist + NADE_R, noFoliage);
    if (!h) { b.x += dx * dist; b.y += dy * dist; b.z += dz * dist; break; }
    const go = Math.max(0, h.t - NADE_R / Math.max(0.25, Math.abs(dx * h.nx + dy * h.ny + dz * h.nz)));
    const adv = Math.min(go, dist);
    b.x += dx * adv; b.y += dy * adv; b.z += dz * adv;
    if (go >= dist) break;
    left -= adv / sp;
    const vn = b.vx * h.nx + b.vy * h.ny + b.vz * h.nz;
    if (vn < 0) {
      impact = Math.max(impact, -vn);
      const e = def.restitution, fr = def.friction;
      const tx = b.vx - vn * h.nx, ty = b.vy - vn * h.ny, tz = b.vz - vn * h.nz;
      b.vx = tx * fr - vn * h.nx * e; b.vy = ty * fr - vn * h.ny * e; b.vz = tz * fr - vn * h.nz * e;
      if (h.ny > 0.7 && Math.hypot(b.vx, b.vy, b.vz) < 0.7) { b.rest = true; b.vx = b.vy = b.vz = 0; break; }
    } else { b.x += h.nx * 0.002; b.y += h.ny * 0.002; b.z += h.nz * 0.002; }
  }
  // shallow grazes can leave the centre closer to the floor than its radius
  const g = world.raycast(b.x, b.y, b.z, 0, -1, 0, NADE_R, noFoliage); if (g) b.y += NADE_R - g.t;
  return impact;
}

/** Simulate to fuse/impact; used by bots for validated lineups and by Practice preview. */
export function predict(world: CollisionWorld, b0: NadeBody, kind: UtilityId, every = 0, path?: V3[]): V3 {
  const b = { ...b0 }; const n = Math.round(UTILITY[kind].fuse / DT);
  for (let i = 0; i < n; i++) {
    const imp = stepNade(b, world, kind);
    if (path && every && i % every === 0) path.push({ x: b.x, y: b.y, z: b.z });
    if (kind === 'thermite' && imp > 0 && b.vy >= 0 && world.support(b.x, b.z, 0.05, b.y, 0.05, 0.25) > -Infinity) break;
  }
  return { x: b.x, y: b.y, z: b.z };
}

export interface Veil { id: number; x: number; y: number; z: number; r: number; age: number; life: number }
export const VEIL_BLOOM = 0.7;
/** Current authoritative radius; the renderer uses the same function. */
export function veilRadius(age: number, life: number, r: number): number {
  const g = Math.min(1, age / VEIL_BLOOM), k = 1 - (1 - g) * (1 - g);
  const fade = Math.max(0, Math.min(1, (life - age) / 1.4));
  return r * k * (0.35 + 0.65 * fade) * (fade <= 0 ? 0 : 1);
}
export const VEIL_SQUASH = 0.78; // vertical scale
/** Length of a segment inside a veil volume. */
export function veilPath(v: Veil, ax: number, ay: number, az: number, bx: number, by: number, bz: number): number {
  const r = veilRadius(v.age, v.life, v.r);
  if (r < 0.2) return 0;
  const q = 1 / VEIL_SQUASH;
  const ox = ax - v.x, oy = (ay - v.y) * q, oz = az - v.z, dx = bx - ax, dy = (by - ay) * q, dz = bz - az;
  const A = dx * dx + dy * dy + dz * dz; if (A < 1e-8) return 0;
  const B = ox * dx + oy * dy + oz * dz, D = B * B - A * (ox * ox + oy * oy + oz * oz - r * r);
  if (D <= 0) return 0;
  const s = Math.sqrt(D), t0 = Math.max(0, (-B - s) / A), t1 = Math.min(1, (-B + s) / A);
  return t1 > t0 ? (t1 - t0) * Math.hypot(bx - ax, by - ay, bz - az) : 0;
}
export const veilBlocks = (vs: Veil[], ax: number, ay: number, az: number, bx: number, by: number, bz: number) => {
  let sum = 0; for (const v of vs) { sum += veilPath(v, ax, ay, az, bx, by, bz); if (sum > 0.9) return true; }
  return false;
};
