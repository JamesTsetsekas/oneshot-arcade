import { clamp, hash32, lerp, lookDir, Rng, type Vec3 } from '../math';
import type { World } from '../world/layout';
import { weaponStats, type WeaponStats } from '../content/weapons';
import { MODE, type PlayerSim } from './state';

export const BOOM = { len: 3.1, side: 0.55, up: 0.35 } as const;

export const pivotHeight = (s: { crouch: number; slideT: number; mode: number }): number => (s.mode === MODE.SWIM ? 1.45 : s.crouch || s.slideT > 0 ? 1.12 : 1.58);

export function heldWeapon(s: PlayerSim): WeaponStats | null {
  const k = s.slots[s.slot];
  return k && k.k === 0 ? weaponStats(k.id, k.r) : null;
}

/**
 * Over-the-shoulder camera placement. The server uses the same function, so the crosshair and the
 * authoritative shot agree. `pivotY` lets the renderer pass a smoothed stance height.
 */
export function cameraAt(w: World, x: number, y: number, z: number, yaw: number, pitch: number, shoulder: number, ads: number, adsBoom: number, pivot: number, out: Vec3): number {
  const d = lookDir(yaw, pitch), rx = Math.cos(yaw), rz = -Math.sin(yaw);
  const len = lerp(BOOM.len, adsBoom, ads), side = lerp(BOOM.side, 0.5, ads) * shoulder, up = lerp(BOOM.up, 0.2, ads);
  const py = y + pivot;
  // Shoulder first, then boom, each as a sphere cast.
  const sl = Math.hypot(side, up), sh = w.col.raycast(x, py, z, (rx * side) / sl, up / sl, (rz * side) / sl, sl + 0.1, 0.16, true);
  const st = sh ? Math.max(0, sh.t - 0.05) / sl : 1, sk = clamp(st, 0, 1);
  const sx = x + rx * side * sk, sy = py + up * sk, sz = z + rz * side * sk;
  const h = w.col.raycast(sx, sy, sz, -d.x, -d.y, -d.z, len + 0.15, 0.18, true);
  const l = h ? clamp(h.t - 0.12, 0.25, len) : len;
  out.x = sx - d.x * l; out.y = sy - d.y * l; out.z = sz - d.z * l;
  return l;
}

export function muzzleAt(s: PlayerSim): Vec3 {
  const rx = Math.cos(s.yaw), rz = -Math.sin(s.yaw), f = lookDir(s.yaw, s.pitch);
  return { x: s.x + rx * 0.24 * s.shoulder + f.x * 0.45, y: s.y + pivotHeight(s) - 0.16 + f.y * 0.45, z: s.z + rz * 0.24 * s.shoulder + f.z * 0.45 };
}

/** Current cone half-angle including stance, motion, bloom. */
export function spreadOf(s: PlayerSim, st: WeaponStats): number {
  let sp = lerp(st.spreadHip, st.spreadAds, s.ads);
  const v = Math.hypot(s.vx, s.vz);
  sp *= 1 + clamp(v / 7, 0, 1.2) * lerp(0.7, 0.9, s.ads);
  if (s.crouch && s.grounded) sp *= 0.78;
  if (!s.grounded && s.mode === MODE.FOOT) sp = sp * 1.7 + 0.008;
  return (sp + s.bloom * lerp(1, 0.55, s.ads)) * st.pelletSpread;
}

/** Deterministic pellet directions for one shot. */
export function shotDirs(s: PlayerSim, st: WeaponStats, spread: number): Vec3[] {
  const rng = new Rng(hash32(s.id + 1, s.shots, 0x5eed)), n = st.def.pellets, out: Vec3[] = [];
  const yaw = s.yaw + s.recY, pitch = s.pitch + s.recP;
  for (let i = 0; i < n; i++) {
    let r: number, a: number;
    if (n > 1) { const ring = i === 0 ? 0 : i < n * 0.45 ? 0.5 : 0.95; r = spread * ring * rng.range(0.85, 1.1); a = i * 2.399 + rng.range(-0.25, 0.25); }
    else { r = spread * Math.sqrt(rng.next()); a = rng.next() * Math.PI * 2; }
    out.push(lookDir(yaw + (Math.cos(a) * r) / Math.max(0.2, Math.cos(pitch)), clamp(pitch + Math.sin(a) * r, -1.55, 1.55)));
  }
  return out;
}
