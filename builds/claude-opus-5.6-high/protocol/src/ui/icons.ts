import type { UtilityId, WeaponId } from '../content/weapons';
import { isUtility, WEAPONS } from '../content/weapons';
import type { Geo } from '../render/geo';
import { FINISHES } from '../render/renderer';
import { spikeGeo, utilGeo, weaponGeo } from '../render/models';

const ONE = [1, 1, 1];
const cache = new Map<string, string>();
/** Side-elevation illustration projected from the real in-game model, so shop art always matches the weapon. */
export function icon(id: WeaponId | UtilityId | 'spike', style: 'flat' | string = 'issue'): string {
  const key = id + style, hit = cache.get(key); if (hit) return hit;
  const g: Geo = id === 'spike' ? spikeGeo() : isUtility(id) ? utilGeo(id) : weaponGeo(id as WeaponId); const p = g.pos, side = id !== 'spike' && !isUtility(id);
  let a0 = 1e9, a1 = -1e9, b0 = 1e9, b1 = -1e9; for (let i = 0; i < p.length; i += 3) { const u = side ? p[i + 2] : p[i], v = p[i + 1]; if (v < -0.3) continue; a0 = Math.min(a0, u); a1 = Math.max(a1, u); b0 = Math.min(b0, v); b1 = Math.max(b1, v); }
  const fin = FINISHES.find((q) => q.id === style)?.tint ?? ONE;
  const W = side ? 420 : 120, H = side ? 150 : 120, c = document.createElement('canvas'); c.width = W; c.height = H; const x = c.getContext('2d')!; const long = side && WEAPONS[id as WeaponId].cls !== 'sidearm' && id !== 'tool', s = Math.min((W - 12) / Math.max(a1 - a0, long ? 0.98 : side ? 0.42 : 0.05), (H - 10) / (b1 - b0)); const ox = W / 2 + ((a0 + a1) / 2) * s * (side ? 1 : -1), oy = H / 2 + ((b0 + b1) / 2) * s;
  const t: { d: number; i: number }[] = []; for (let i = 0; i < g.idx.length; i += 3) { const [q, r, w] = [g.idx[i], g.idx[i + 1], g.idx[i + 2]]; const nx = side ? g.nrm[q * 3] : -g.nrm[q * 3 + 2]; if (nx < -0.02) continue; if (p[q * 3 + 1] < -0.3) continue; t.push({ i, d: side ? p[q * 3] + p[r * 3] + p[w * 3] : -(p[q * 3 + 2] + p[r * 3 + 2] + p[w * 3 + 2]) }); } t.sort((a, b) => a.d - b.d);
  for (const { i } of t) { const q = g.idx[i]; x.beginPath(); for (let k = 0; k < 3; k++) { const v = g.idx[i + k], u = side ? p[v * 3 + 2] : p[v * 3], X = side ? ox - u * s : ox + u * s, Y = oy - p[v * 3 + 1] * s; if (k) x.lineTo(X, Y); else x.moveTo(X, Y); } x.closePath();
    if (style === 'flat') x.fillStyle = x.strokeStyle = '#fff'; else { const ny = g.nrm[q * 3 + 1], nx = Math.abs(side ? g.nrm[q * 3] : g.nrm[q * 3 + 2]), l = 0.55 + 0.4 * ny + 0.25 * nx, gl = g.mat[q * 4 + 2]; const tint = Math.abs(g.col[q * 4 + 3] - 0.2) < 0.05 ? fin : ONE; const f = (k: number) => { const v = g.col[q * 4 + k] * tint[k]; return Math.round(255 * Math.min(1, gl > 0 ? 0.25 + v * 0.8 : Math.pow(v * 1.35 + 0.035, 0.42) * l)); }; x.fillStyle = x.strokeStyle = `rgb(${f(0)},${f(1)},${f(2)})`; } x.lineWidth = 0.7; x.fill(); x.stroke(); }
  const url = c.toDataURL(); cache.set(key, url); return url;
}
