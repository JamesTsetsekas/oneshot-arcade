import { RARITIES } from '../shared/content/rarity';
import type { Stack } from '../shared/content/items';
import type { Geo } from '../render/meshkit';
import { buildAmmo, buildItem, buildWeapon } from '../render/weapons';
import { settings } from '../client/settings';

/** Icons are flat-shaded side views of the real meshes, drawn once with a painter's sort. */
const cache = new Map<string, string>();
function paint(g: Geo, w: number, h: number, yaw: number, pitch: number, pad = 0.08): string {
  const c = document.createElement('canvas'); c.width = w; c.height = h; const x = c.getContext('2d')!, cy = Math.cos(yaw), sy = Math.sin(yaw), cp = Math.cos(pitch), sp = Math.sin(pitch), n = g.verts, P = new Float32Array(n * 3);
  let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9;
  for (let i = 0; i < n; i++) { const a = g.p[i * 3]!, b = g.p[i * 3 + 1]!, d = g.p[i * 3 + 2]!, rx = d * cy + a * sy, rz = -d * sy + a * cy, ry = b * cp - rz * sp, dz = b * sp + rz * cp; P[i * 3] = rx; P[i * 3 + 1] = ry; P[i * 3 + 2] = dz; x0 = Math.min(x0, rx); x1 = Math.max(x1, rx); y0 = Math.min(y0, ry); y1 = Math.max(y1, ry); }
  const k = Math.min((w * (1 - pad * 2)) / (x1 - x0), (h * (1 - pad * 2)) / (y1 - y0)), ox = w / 2 - ((x0 + x1) / 2) * k, oy = h / 2 + ((y0 + y1) / 2) * k, T: { z: number; i: number }[] = [];
  for (let i = 0; i < g.i.length; i += 3) T.push({ i, z: P[g.i[i]! * 3 + 2]! + P[g.i[i + 1]! * 3 + 2]! + P[g.i[i + 2]! * 3 + 2]! });
  T.sort((a, b) => a.z - b.z);
  for (const t of T) {
    const [a, b, d] = [g.i[t.i]!, g.i[t.i + 1]!, g.i[t.i + 2]!], nx = g.n[a * 3]! + g.n[b * 3]! + g.n[d * 3]!, ny = g.n[a * 3 + 1]! + g.n[b * 3 + 1]! + g.n[d * 3 + 1]!, nz = g.n[a * 3 + 2]! + g.n[b * 3 + 2]! + g.n[d * 3 + 2]!, l = Math.hypot(nx, ny, nz) || 1;
    const vz = (-nz * sy + nx * cy) / l, lit = Math.min(1.25, 0.5 + Math.max(0, ny / l) * 0.55 + Math.max(0, vz) * 0.4), glow = g.m[a * 4 + 2] === 9 ? 1.2 : lit, f = (q: number): number => Math.min(255, Math.round(g.c[a * 4 + q]! * glow * 255));
    x.fillStyle = x.strokeStyle = `rgb(${f(0)},${f(1)},${f(2)})`; x.lineWidth = 0.7; x.beginPath(); x.moveTo(ox + P[a * 3]! * k, oy - P[a * 3 + 1]! * k); x.lineTo(ox + P[b * 3]! * k, oy - P[b * 3 + 1]! * k); x.lineTo(ox + P[d * 3]! * k, oy - P[d * 3 + 1]! * k); x.closePath(); x.fill(); x.stroke();
  }
  return c.toDataURL();
}
export function iconOf(s: { k: number; id: number }): string {
  const key = `${s.k}_${s.id}`; let u = cache.get(key);
  if (!u) { u = s.k === 0 ? paint(buildWeapon(s.id).geo, 220, 104, 0.12, 0.16, 0.05) : s.k === 1 ? paint(buildItem(s.id), 128, 128, 0.7, 0.4, 0.12) : paint(buildAmmo(s.id), 96, 96, 0.6, 0.45, 0.1); cache.set(key, u); }
  return u;
}
export const rarityColor = (r: number): string => (settings.colorblind ? RARITIES[r]!.cbColor : RARITIES[r]!.color);
const SHAPES = { circle: '<circle cx="8" cy="8" r="4.6"/>', chevron: '<path d="M2.5 11.5 8 5l5.5 6.5-2 1.7L8 9l-3.500 4.200z"/>', diamond: '<path d="M8 1.800 14.200 8 8 14.200 1.800 8z"/>', crown: '<path d="M2 13V4.500l3.300 3L8 2.600l2.700 4.900 3.300-3V13z"/>', star: '<path d="m8 1.200 2 4.500 4.900.5-3.700 3.300 1.100 4.800L8 11.800l-4.300 2.500 1.100-4.800L1.100 6.200 6 5.700z"/>' };
/** Rarity mark: shape first, colour second. */
export const rarityMark = (r: number): string => `<svg class="mark" viewBox="0 0 16 16" fill="${rarityColor(r)}" aria-hidden="true">${SHAPES[RARITIES[r]!.shape]}</svg>`;
export const stackKey = (s: Stack | null): string => (s ? `${s.k}.${s.id}.${s.r}.${s.n}` : '-');
