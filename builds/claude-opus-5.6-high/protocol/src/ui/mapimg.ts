import { getAnnex, WORLD } from '../map/annex';
export const MAP_PX = 14; // pixels per metre
let img: HTMLCanvasElement | null = null;
/** Tactical plan drawn from the collision geometry. North up. */
export function mapImage(): HTMLCanvasElement {
  if (img) return img; const m = getAnnex(), S = MAP_PX, N = (WORLD.x1 - WORLD.x0) * S, c = document.createElement('canvas'); c.width = c.height = N; const x = c.getContext('2d')!; const X = (v: number) => (v - WORLD.x0) * S, Z = (v: number) => (WORLD.z1 - v) * S;
  for (const s of m.solids) { if (s.deco || s.kind !== 'box' || Math.abs(s.y + s.hy) > 0.05 || s.hx * s.hz < 2) continue; x.fillStyle = '#2b3641'; x.fillRect(X(s.x - s.hx), Z(s.z + s.hz), s.hx * 2 * S, s.hz * 2 * S); }
  for (const s of m.solids) { if (s.deco || s.kind !== 'box' || s.surface === 'rail') continue; const top = s.y + s.hy, bot = s.y - s.hy; if (top < 0.25 || bot > 3.05 || (top < 1.7 && bot < 0.1 && s.hx * s.hz > 1.5 && top > 0.19 && s.mat <= 1)) { if (top > 0.15 && top <= 1.65 && bot < 0.1 && s.mat <= 1) { x.fillStyle = `rgba(120,150,170,${0.05 + top * 0.13})`; x.fillRect(X(s.x - s.hx), Z(s.z + s.hz), s.hx * 2 * S, s.hz * 2 * S); } continue; } if (bot > 2.2 && s.mat !== 13) continue; x.save(); x.translate(X(s.x), Z(s.z)); x.rotate(s.yaw); x.fillStyle = s.mat === 13 ? 'rgba(120,150,170,.35)' : s.surface === 'glass' ? '#74cfe0' : s.surface === 'thin' ? '#f0a03c' : s.surface === 'foliage' ? '#4a8a54' : top < 1.6 ? '#66747f' : '#aeb9c0'; x.fillRect(-s.hx * S, -s.hz * S, s.hx * 2 * S, s.hz * 2 * S); x.restore(); }
  for (const s of m.solids) if (s.kind === 'cyl' && !s.deco && s.y - s.hy < 1) { x.fillStyle = '#aeb9c0'; x.beginPath(); x.arc(X(s.x), Z(s.z), s.hx * S, 0, 7); x.fill(); }
  for (const v of m.vaults) { x.fillStyle = v.id === 'A' ? 'rgba(255,177,59,.16)' : 'rgba(56,214,232,.16)'; x.strokeStyle = v.id === 'A' ? '#ffb13b' : '#38d6e8'; x.lineWidth = 3; const a: [number, number, number, number] = [X(v.x0), Z(v.z1), (v.x1 - v.x0) * S, (v.z1 - v.z0) * S]; x.fillRect(...a); x.strokeRect(...a); x.fillStyle = x.strokeStyle; x.font = '700 50px "Saira Condensed", sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.globalAlpha = 1; x.fillText(v.id, a[0] + 20, a[1] - 26); x.globalAlpha = 1; }
  return (img = c);
}
