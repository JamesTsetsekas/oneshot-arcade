import { obbCorners } from '../core/math';
import { CANAL, DISTRICTS, HALF_EXTENT, SITES } from '../world/layout';
import { Surf } from '../world/terrain';
import type { World } from '../world/world';

export const MAP_PX = 2048;
const K = MAP_PX / (HALF_EXTENT * 2);
export const toMap = (x: number, z: number): [number, number] => [(x + HALF_EXTENT) * K, (HALF_EXTENT - z) * K];
export const fromMap = (mx: number, my: number): { x: number; z: number } => ({ x: mx / K - HALF_EXTENT, z: HALF_EXTENT - my / K });
export const INK = '#16293a', PAPER = '#eadfc6', CORAL = '#e4573d', COPPER = '#3f8f80', GOLD = '#c98a1b';

/** Draws the harbour chart once from the same data that builds colliders and streets, so the map cannot be wrong. */
export function drawChart(w: World): HTMLCanvasElement {
  const c = document.createElement('canvas'); c.width = c.height = MAP_PX; const g = c.getContext('2d')!;
  // Land, water and parks from the terrain raster.
  const N = 480, img = new ImageData(N, N), step = (HALF_EXTENT * 2) / N;
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
    const s = w.terrain.surfaceAt(-HALF_EXTENT + (i + 0.5) * step, HALF_EXTENT - (j + 0.5) * step), o = (j * N + i) * 4; let q: [number, number, number] = [226, 213, 184];
    if (s === Surf.Water) q = [143, 178, 176]; else if (s === Surf.Grass) q = [183, 196, 150]; else if (s === Surf.Dirt) q = [212, 193, 158]; else if (s === Surf.Wood) q = [205, 176, 132]; else if (s === Surf.Plaza) q = [240, 224, 190]; else if (s === Surf.Walk) q = [235, 224, 200];
    img.data[o] = q[0]; img.data[o + 1] = q[1]; img.data[o + 2] = q[2]; img.data[o + 3] = 255;
  }
  const t = document.createElement('canvas'); t.width = t.height = N; t.getContext('2d')!.putImageData(img, 0, 0); g.imageSmoothingQuality = 'high'; g.drawImage(t, 0, 0, MAP_PX, MAP_PX);
  // Engraved swell lines on open water.
  g.save(); g.globalAlpha = 0.28; g.strokeStyle = '#2f5d62'; g.lineWidth = 1.4;
  for (let y = 12; y < MAP_PX; y += 17) { let on = false; g.beginPath(); for (let x = 0; x < MAP_PX; x += 6) { const p = fromMap(x, y); const wet = w.terrain.surfaceAt(p.x, p.z) === Surf.Water && Math.sin(x * 0.021 + y * 1.7) > -0.2, yy = y + Math.sin(x * 0.045 + y) * 2.4; if (wet && on) g.lineTo(x, yy); else if (wet) g.moveTo(x, yy); on = wet; } g.stroke(); } g.restore();
  // Contours suggest the climb up Lantern Hill.
  g.save(); g.globalAlpha = 0.3; g.fillStyle = '#7a5a34'; for (let y = 0; y < MAP_PX; y += 3) for (let x = 0; x < MAP_PX * 0.5; x += 3) { const p = fromMap(x, y); if (p.z < 40) continue; const h = w.height(p.x, p.z); if (h > 2 && h % 4 < 0.28 && w.terrain.surfaceAt(p.x, p.z) !== Surf.Road) g.fillRect(x, y, 2, 2); } g.restore();
  g.lineCap = 'round'; g.lineJoin = 'round';
  const roads = (ink: boolean): void => { for (const e of w.roads.edges) { const a = w.roads.nodes[e.a]!, b = w.roads.nodes[e.b]!, [x0, y0] = toMap(a.x, a.z), [x1, y1] = toMap(b.x, b.z), wd = e.half * 2 * K * (e.cls === 'avenue' || e.cls === 'arterial' ? 1.05 : 0.95); g.strokeStyle = ink ? '#6b6350' : e.cls === 'avenue' ? '#fff3d2' : e.cls === 'arterial' ? '#fdf5e2' : '#f8f1df'; g.lineWidth = ink ? wd + 5 : wd; g.beginPath(); g.moveTo(x0, y0); g.lineTo(x1, y1); g.stroke(); } };
  roads(true); roads(false);
  for (const b of w.buildings) { const p = obbCorners(b); g.beginPath(); p.forEach((q, i) => { const [x, y] = toMap(q.x, q.z); if (i) g.lineTo(x, y); else g.moveTo(x, y); }); g.closePath(); g.fillStyle = b.style === 'house' ? '#c9ad83' : b.style === 'glass' || b.style === 'prism' ? '#a9b8b0' : b.style === 'shed' ? '#b9a78c' : '#c8b28e'; g.fill(); g.strokeStyle = 'rgba(40,40,40,.45)'; g.lineWidth = 1.4; g.stroke(); }
  for (const s of SITES) { const p = obbCorners(s); g.beginPath(); p.forEach((q, i) => { const [x, y] = toMap(q.x, q.z); if (i) g.lineTo(x, y); else g.moveTo(x, y); }); g.closePath(); g.fillStyle = '#3f8f80'; g.fill(); g.strokeStyle = INK; g.lineWidth = 2; g.stroke(); }
  void CANAL; return c;
}
export function drawNames(g: CanvasRenderingContext2D, w: World, px: number, tf: (x: number, z: number) => [number, number]): void {
  g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = `600 ${Math.max(13, px * 15)}px "Josefin Sans", sans-serif`; g.fillStyle = 'rgba(22,41,58,.72)'; g.letterSpacing = `${px * 4}px`; for (const d of DISTRICTS) { const [x, y] = tf(d.x, d.z); g.fillText(d.name.toUpperCase(), x, y); } g.letterSpacing = '0px';
  if (px < 1.1) return; const seen = new Set<string>(); g.font = `500 ${px * 7.4}px "Barlow Condensed", sans-serif`; g.fillStyle = 'rgba(22,41,58,.8)';
  for (const e of w.roads.edges) { if (seen.has(e.name) || e.len < 85) continue; seen.add(e.name); const a = w.roads.nodes[e.a]!, b = w.roads.nodes[e.b]!, [x, y] = tf((a.x + b.x) / 2, (a.z + b.z) / 2); g.save(); g.translate(x, y); let r = Math.atan2(-(b.z - a.z), b.x - a.x); if (r > Math.PI / 2) r -= Math.PI; if (r <= -Math.PI / 2 + 0.01) r += Math.PI; g.rotate(r); g.fillText(e.name, 0, 1); g.restore(); }
}
export type Pin = 'objective' | 'contact' | 'activity' | 'car' | 'optional' | 'search' | 'shop' | 'garage' | 'home' | 'wardens' | 'landmark' | 'bike' | 'waypoint';
export const PIN: Record<Pin, { col: string; glyph: string; label: string }> = {
  objective: { col: '#e4573d', glyph: '◆', label: 'Objective' }, contact: { col: '#3f8f80', glyph: '✉', label: 'Contact' }, activity: { col: '#3f8f80', glyph: '⚑', label: 'Activity' }, car: { col: '#e4573d', glyph: '▲', label: 'Mission vehicle' }, optional: { col: '#c98a1b', glyph: '✦', label: 'Optional goal' }, search: { col: '#e4573d', glyph: '?', label: 'Search area' },
  shop: { col: '#24506b', glyph: '¤', label: 'Shop' }, garage: { col: '#24506b', glyph: '⚙', label: 'Garage' }, home: { col: '#24506b', glyph: '⌂', label: 'Safehouse' }, wardens: { col: '#5b3f8f', glyph: '⚓', label: 'Warden station' }, landmark: { col: '#8a6a34', glyph: '★', label: 'Landmark' }, bike: { col: '#d9643a', glyph: '●', label: 'Your vehicle' }, waypoint: { col: '#b0307a', glyph: '✚', label: 'Waypoint' },
};
export function pin(g: CanvasRenderingContext2D, k: Pin, x: number, y: number, s = 11): void {
  const p = PIN[k]; g.beginPath(); if (k === 'objective' || k === 'car') { g.moveTo(x, y - s * 1.2); g.lineTo(x + s * 1.2, y); g.lineTo(x, y + s * 1.2); g.lineTo(x - s * 1.2, y); g.closePath(); } else if (k === 'landmark' || k === 'shop' || k === 'garage' || k === 'home' || k === 'wardens') g.roundRect(x - s, y - s, s * 2, s * 2, s * 0.35); else g.arc(x, y, s, 0, 7);
  g.fillStyle = p.col; g.fill(); g.lineWidth = Math.max(1.5, s * 0.18); g.strokeStyle = '#fff8e8'; g.stroke(); g.fillStyle = '#fff8e8'; g.font = `600 ${s * 1.25}px "Barlow", "Apple Symbols", "Segoe UI Symbol", sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(p.glyph, x, y + s * 0.08);
}
export function arrow(g: CanvasRenderingContext2D, x: number, y: number, yaw: number, s: number): void { g.save(); g.translate(x, y); g.rotate(yaw); g.beginPath(); g.moveTo(0, -s * 1.25); g.lineTo(s * 0.85, s); g.lineTo(0, s * 0.5); g.lineTo(-s * 0.85, s); g.closePath(); g.fillStyle = INK; g.strokeStyle = '#fff8e8'; g.lineWidth = s * 0.28; g.stroke(); g.fill(); g.restore(); }
