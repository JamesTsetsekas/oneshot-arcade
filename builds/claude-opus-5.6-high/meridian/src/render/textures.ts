import { Constants } from '@babylonjs/core/Engines/constants';
import { RawTexture } from '@babylonjs/core/Materials/Textures/rawTexture';
import type { Texture } from '@babylonjs/core/Materials/Textures/texture';
import type { Scene } from '@babylonjs/core/scene';
import { Rng } from '../core/math';

type Ctx = CanvasRenderingContext2D;
export interface TexSet { albedo: Texture; normal: Texture | null; orm: Texture | null; emissive: Texture | null }
const canvas = (w: number, h = w): Ctx => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c.getContext('2d', { willReadFrequently: true })!; };
const css = (r: number, g: number, b: number, a = 1): string => `rgba(${r | 0},${g | 0},${b | 0},${a})`;
const grey = (v: number, a = 1): string => css(v, v, v, a);

function upload(c: Ctx, scene: Scene, srgb: boolean, clamp = false, alpha = false): Texture {
  const { width: w, height: h } = c.canvas, d = c.getImageData(0, 0, w, h), flip = new Uint8Array(w * h * 4);
  for (let y = 0; y < h; y++) flip.set(d.data.subarray((h - 1 - y) * w * 4, (h - y) * w * 4), y * w * 4);
  const t = new RawTexture(flip, w, h, Constants.TEXTUREFORMAT_RGBA, scene, true, false, Constants.TEXTURE_TRILINEAR_SAMPLINGMODE); t.gammaSpace = srgb; t.anisotropicFilteringLevel = 8; t.hasAlpha = alpha;
  t.wrapU = t.wrapV = clamp ? Constants.TEXTURE_CLAMP_ADDRESSMODE : Constants.TEXTURE_WRAP_ADDRESSMODE; return t;
}
/** Height canvas to tangent-space normal map (wraps at the edges). */
function normalFrom(c: Ctx, scene: Scene, k: number): Texture {
  const { width: w, height: h } = c.canvas, s = c.getImageData(0, 0, w, h).data, o = new Uint8Array(w * h * 4), H = (x: number, y: number): number => s[(((y + h) % h) * w + ((x + w) % w)) * 4]! / 255;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const dx = (H(x - 1, y) - H(x + 1, y)) * k, dy = (H(x, y + 1) - H(x, y - 1)) * k, l = Math.hypot(dx, dy, 1), q = ((h - 1 - y) * w + x) * 4;
    o[q] = (dx / l * 0.5 + 0.5) * 255; o[q + 1] = (dy / l * 0.5 + 0.5) * 255; o[q + 2] = (1 / l * 0.5 + 0.5) * 255; o[q + 3] = 255;
  }
  const t = new RawTexture(o, w, h, Constants.TEXTUREFORMAT_RGBA, scene, true, false, Constants.TEXTURE_TRILINEAR_SAMPLINGMODE); t.anisotropicFilteringLevel = 4; t.wrapU = t.wrapV = Constants.TEXTURE_WRAP_ADDRESSMODE; return t;
}
function speckle(c: Ctx, r: Rng, n: number, lo: number, hi: number, a: number, size = 2): void { const { width: w, height: h } = c.canvas; for (let i = 0; i < n; i++) { c.fillStyle = grey(r.range(lo, hi), a * r.next()); const s = 1 + r.next() * size; c.fillRect(r.next() * w, r.next() * h, s, s); } }
function blotch(c: Ctx, r: Rng, n: number, v: number, a: number, rad: number): void { const { width: w, height: h } = c.canvas; for (let i = 0; i < n; i++) { const x = r.next() * w, y = r.next() * h, q = rad * (0.4 + r.next()); for (const ox of [-w, 0, w]) for (const oy of [-h, 0, h]) { if (x + ox + q < 0 || x + ox - q > w || y + oy + q < 0 || y + oy - q > h) continue; const g = c.createRadialGradient(x + ox, y + oy, 0, x + ox, y + oy, q); g.addColorStop(0, grey(v, a)); g.addColorStop(1, grey(v, 0)); c.fillStyle = g; c.fillRect(x + ox - q, y + oy - q, q * 2, q * 2); } } }

class Facade {
  a: Ctx; h: Ctx; o: Ctx; e: Ctx;
  constructor(readonly w: number, readonly hgt: number) { this.a = canvas(w, hgt); this.h = canvas(w, hgt); this.o = canvas(w, hgt); this.e = canvas(w, hgt); this.h.fillStyle = grey(128); this.h.fillRect(0, 0, w, hgt); this.e.fillStyle = '#000'; this.e.fillRect(0, 0, w, hgt); }
  /** ORM: green roughness, blue metalness (red kept as occlusion). */
  rect(x: number, y: number, w: number, h: number, col: string, height: number, rough: number, metal = 0, occ = 255): void { this.a.fillStyle = col; this.a.fillRect(x, y, w, h); this.h.fillStyle = grey(height); this.h.fillRect(x, y, w, h); this.o.fillStyle = css(occ, rough, metal); this.o.fillRect(x, y, w, h); }
  glow(x: number, y: number, w: number, h: number, col: string): void { this.e.fillStyle = col; this.e.fillRect(x, y, w, h); }
  shade(x: number, y: number, w: number, h: number, a: number): void { const g = this.a.createLinearGradient(0, y, 0, y + h); g.addColorStop(0, `rgba(0,0,0,${a})`); g.addColorStop(1, 'rgba(0,0,0,0)'); this.a.fillStyle = g; this.a.fillRect(x, y, w, h); }
  done(scene: Scene, k = 2.4): TexSet { return { albedo: upload(this.a, scene, true), normal: normalFrom(this.h, scene, k), orm: upload(this.o, scene, false), emissive: upload(this.e, scene, true) }; }
}
const WARM = ['#ffcf8a', '#ffb861', '#ffe2b0', '#f7a95a', '#fff0cf'], COOL = ['#bfe3ff', '#d8ecff', '#9fd0f0', '#ffe9c4'];
function litWindow(f: Facade, r: Rng, x: number, y: number, w: number, h: number, p: number, pal: string[]): void {
  if (!r.chance(p)) return; f.e.globalAlpha = r.range(0.35, 1); f.glow(x, y, w, h, r.pick(pal)); f.e.globalAlpha = 1;
  f.e.fillStyle = 'rgba(0,0,0,.55)'; if (r.chance(0.5)) f.e.fillRect(x, y, w * r.range(0.15, 0.45), h); if (r.chance(0.35)) f.e.fillRect(x, y, w, h * r.range(0.2, 0.5)); if (r.chance(0.3)) f.e.fillRect(x + w * r.next() * 0.7, y + h * 0.45, w * 0.18, h * 0.55);
}
function glass(f: Facade, r: Rng, x: number, y: number, w: number, h: number): void { const v = r.range(22, 46); f.rect(x, y, w, h, css(v * 0.8, v * 1.02, v * 1.2), 96, 22, 40); f.shade(x, y, w, h * 0.35, 0.5); if (r.chance(0.4)) { f.a.fillStyle = css(205, 198, 182, 0.32); f.a.fillRect(x, y, w * 0.24, h); f.a.fillRect(x + w * 0.76, y, w * 0.24, h); } else if (r.chance(0.4)) { f.a.fillStyle = css(215, 208, 190, 0.38); f.a.fillRect(x, y, w, h * r.range(0.2, 0.55)); } }

const N = 1024, B = 256;
/** Four bays by four floors per tile; buildings offset their UVs by whole bays so lit patterns never line up. */
export function facadeMarket(scene: Scene): TexSet {
  const f = new Facade(N, N), r = new Rng(11); f.rect(0, 0, N, N, '#e9e4d9', 128, 225); speckle(f.a, r, 9000, 190, 255, 0.25); blotch(f.a, r, 40, 120, 0.07, 160);
  for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) {
    const x = i * B, y = j * B; f.rect(x, y + 236, B, 20, '#f4f0e6', 165, 200); f.shade(x, y, B, 16, 0.35);
    f.rect(x + 72, y + 42, 112, 172, '#f3eee3', 158, 200); glass(f, r, x + 84, y + 54, 88, 156); litWindow(f, r, x + 84, y + 54, 88, 156, 0.42, WARM);
    f.rect(x + 125, y + 54, 6, 156, '#d9d2c2', 128, 190); f.rect(x + 84, y + 106, 88, 5, '#d9d2c2', 128, 190); f.rect(x + 64, y + 212, 128, 12, '#fffaf0', 200, 190); f.shade(x + 64, y + 224, 128, 14, 0.4);
    for (const s of [x + 28, x + 186]) { f.rect(s, y + 48, 42, 166, '#7d9a92', 176, 170); for (let q = 0; q < 16; q++) f.rect(s + 5, y + 54 + q * 10, 32, 4, '#5b7770', 140, 180); }
  }
  return f.done(scene);
}
export function facadeDeco(scene: Scene): TexSet {
  const f = new Facade(N, N), r = new Rng(12); f.rect(0, 0, N, N, '#e4dccb', 128, 215); speckle(f.a, r, 12000, 180, 250, 0.22); blotch(f.a, r, 30, 90, 0.06, 200);
  for (let i = 0; i < 4; i++) {
    const x = i * B; f.rect(x, 0, 34, N, '#efe8d8', 205, 205); f.rect(x + 14, 0, 6, N, '#cfc6b2', 170, 215); f.rect(x + 34, 0, 8, N, '#b9ae99', 120, 220);
    for (let j = 0; j < 4; j++) {
      const y = j * B; f.rect(x + 42, y + 178, 214, 78, '#d3c9b4', 140, 215); f.a.strokeStyle = '#a79a80'; f.h.strokeStyle = grey(196); f.a.lineWidth = f.h.lineWidth = 6;
      for (let q = 0; q < 5; q++) { const cx = x + 149; for (const c of [f.a, f.h]) { c.beginPath(); c.moveTo(cx - 92 + q * 18, y + 250); c.lineTo(cx, y + 188 + q * 12); c.lineTo(cx + 92 - q * 18, y + 250); c.stroke(); } }
      f.rect(x + 50, y + 168, 198, 12, '#f1ead9', 200, 200); f.shade(x + 50, y + 180, 198, 12, 0.4);
      for (const w of [x + 54, x + 154]) { glass(f, r, w, y + 26, 90, 142); litWindow(f, r, w, y + 26, 90, 142, 0.4, WARM); f.rect(w + 42, y + 26, 5, 142, '#3f5f5a', 130, 120, 120); f.rect(w, y + 72, 90, 5, '#3f5f5a', 130, 120, 120); f.rect(w, y + 118, 90, 5, '#3f5f5a', 130, 120, 120); }
    }
  }
  return f.done(scene, 2.8);
}
export function facadeHouse(scene: Scene): TexSet {
  const f = new Facade(N, N), r = new Rng(13); f.rect(0, 0, N, N, '#ece7dd', 128, 228); for (let y = 0; y < N; y += 16) { f.rect(0, y, N, 3, '#cbc4b6', 96, 235); f.rect(0, y + 3, N, 2, '#f7f3ea', 150, 220); } speckle(f.a, r, 6000, 200, 255, 0.2);
  for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) { const x = i * B, y = j * B, wide = (i + j) % 3 === 0, w = wide ? 150 : 96, x0 = x + (B - w) / 2; f.rect(x0 - 12, y + 52, w + 24, 152, '#fbf8f0', 185, 190); glass(f, r, x0, y + 64, w, 128); litWindow(f, r, x0, y + 64, w, 128, 0.5, WARM); f.rect(x0 + w / 2 - 3, y + 64, 6, 128, '#f2eee4', 160, 190); f.rect(x0, y + 126, w, 5, '#f2eee4', 160, 190); f.rect(x0 - 18, y + 200, w + 36, 12, '#fffdf6', 205, 190); f.shade(x0 - 18, y + 212, w + 36, 14, 0.35); }
  return f.done(scene, 2);
}
export function facadeGlass(scene: Scene): TexSet {
  const f = new Facade(N, N), r = new Rng(14); f.rect(0, 0, N, N, '#28363d', 110, 30, 90);
  for (let i = 0; i < 8; i++) for (let j = 0; j < 4; j++) {
    const x = i * 128, y = j * B, v = r.range(30, 62); f.rect(x, y, 128, B, css(v * 0.62, v * 0.98, v * 1.12), 118 + r.range(-3, 3), r.range(10, 26), 120); if (r.chance(0.3)) { f.a.fillStyle = css(180, 200, 205, 0.16); f.a.fillRect(x, y, 128, B * r.range(0.2, 0.7)); }
    if (r.chance(0.46)) { f.e.globalAlpha = r.range(0.25, 0.85); f.glow(x + 5, y + 8, 118, 178, r.pick(COOL)); f.e.globalAlpha = 1; f.e.fillStyle = 'rgba(0,0,0,.5)'; for (let q = 0; q < 3; q++) f.e.fillRect(x + r.next() * 100, y + 110 + r.next() * 30, 14 + r.next() * 20, 80); f.e.fillStyle = 'rgba(255,255,255,.5)'; f.e.fillRect(x + 8, y + 12, 112, 6); }
    f.rect(x, y + 196, 128, 60, css(62, 84, 88), 128, 70, 90); f.rect(x, 0, 7, N, '#9fb0b0', 190, 80, 200);
  }
  for (let j = 0; j < 4; j++) { f.rect(0, j * B + 190, N, 7, '#aebcbb', 200, 80, 200); f.rect(0, j * B + 249, N, 7, '#aebcbb', 200, 80, 200); f.e.fillStyle = '#000'; f.e.fillRect(0, j * B + 190, N, 66); }
  for (let i = 0; i < 8; i++) { f.e.fillStyle = '#000'; f.e.fillRect(i * 128, 0, 7, N); }
  return f.done(scene, 1.6);
}
export function facadeShed(scene: Scene): TexSet {
  const f = new Facade(N, N), r = new Rng(15);
  // Lower half brick, upper half corrugated cladding with clerestory windows: UVs map the whole wall height to one tile.
  f.rect(0, 0, N, N, '#a9b0ab', 128, 150, 60); for (let x = 0; x < N; x += 16) { f.rect(x, 0, 8, N * 0.5, '#bcc3bd', 165, 140, 80); f.rect(x + 8, 0, 8, N * 0.5, '#8f9792', 95, 150, 80); }
  for (let i = 0; i < 60; i++) { f.a.fillStyle = css(130, 70, 40, 0.05 + r.next() * 0.1); f.a.fillRect(r.next() * N, r.next() * 100, 3 + r.next() * 12, 60 + r.next() * 380); }
  for (let j = 0; j < 32; j++) for (let i = -1; i < 17; i++) { const v = r.range(0.75, 1.1), x = i * 64 + (j % 2) * 32, y = 512 + j * 16; f.rect(x, y, 64, 16, '#8d8175', 100, 235); f.rect(x + 2, y + 2, 60, 12, css(150 * v, 88 * v, 66 * v), 150, 220); }
  for (let i = 0; i < 4; i++) { const x = i * B + 28; f.rect(x - 8, 120, 216, 150, '#5e6a68', 180, 140, 120); for (let q = 0; q < 5; q++) for (let k = 0; k < 2; k++) { glass(f, r, x + q * 40, 128 + k * 68, 36, 62); litWindow(f, r, x + q * 40, 128 + k * 68, 36, 62, 0.4, ['#ffd9a0', '#ffe9c4']); } }
  f.rect(0, 500, N, 14, '#d8d2c4', 200, 200);
  return f.done(scene, 2);
}
/** Ground-floor strip: eight 4 m bays, one tile high. */
export function shopfronts(scene: Scene): TexSet {
  const f = new Facade(2048, 512), r = new Rng(16); f.rect(0, 0, 2048, 512, '#d9d2c4', 128, 205); const cols = ['#24534f', '#7c2f2b', '#27405c', '#c08a2e', '#3f4a3a', '#5a3550', '#1f5f6b', '#94472e'];
  for (let i = 0; i < 8; i++) {
    const x = i * 256, c = cols[i]!; f.rect(x, 0, 256, 100, c, 178, 120); f.rect(x, 96, 256, 8, '#f0e7d2', 200, 170); f.rect(x, 0, 14, 512, '#e6dfd0', 200, 200); f.rect(x + 242, 0, 14, 512, '#e6dfd0', 200, 200); f.rect(x + 14, 440, 228, 72, c, 165, 130); f.shade(x + 14, 104, 228, 60, 0.6);
    const door = i % 3 === 1, gl = (gx: number, w: number, h: number): void => { const v = r.range(20, 34); f.rect(gx, 112, w, h, css(v, v * 1.05, v * 1.1), 96, 18, 40); f.e.globalAlpha = r.range(0.55, 1); f.glow(gx, 112, w, h, r.pick(['#ffd59a', '#ffe7c2', '#ffc27a', '#d9f0ff'])); f.e.globalAlpha = 1; f.e.fillStyle = 'rgba(20,10,0,.55)'; for (let q = 0; q < 6; q++) f.e.fillRect(gx + r.next() * w * 0.9, 112 + h * r.range(0.45, 0.8), r.range(8, 30), h * 0.6); f.e.fillStyle = 'rgba(0,0,0,.9)'; f.e.fillRect(gx, 440, w, 72); };
    if (door) { gl(x + 26, 110, 320); gl(x + 150, 80, 376); f.rect(x + 144, 104, 6, 408, c, 180, 120); f.rect(x + 214, 300, 6, 40, '#e8d9a0', 200, 60, 220); } else { gl(x + 26, 100, 320); gl(x + 132, 100, 320); f.rect(x + 126, 104, 6, 336, c, 180, 120); }
    f.rect(x + 26, 172, 204, 5, c, 170, 120);
  }
  return f.done(scene, 2.2);
}
export const SIGNS = ['NIGHT NOODLES', 'TIDE & TACKLE', 'SALT LANTERN', 'HALYARD BOOKS', 'CAFE BOLLARD', 'THE LOW MOON', 'GULL & SONS', 'COPPER KETTLE', 'PILOT BAR', 'FERN & FIDDLE', 'SLUICE CLUB', 'MARROW BAKERY', 'ANCHOR DENTAL', 'QUAYSIDE VINYL', 'DOCTOR PEARL', 'LUCKY HERRING', 'HOTEL ESTUARY', 'NIGHT FERRY', 'PRISM OPTICS', 'KNOT WORKS', 'WET INK TATTOO', 'BRINE RADIO', 'OYSTER HOURS', 'LAST TRAM'];
/** Fascia boards for the enterable buildings, stored after the shop signs in the same atlas. */
export const SITE_SIGNS: Record<string, string> = { safehouse: 'KITTIWAKE COURIERS', store: 'BRIGHTWATER PROVISIONS', kiosk: 'SELVEDGE CLOTHING', garage: 'OYELARAN MOTOR WORKS', police: 'HARBOR WARDENS', warehouse: 'VELDMARK STOREHOUSE 9', port: 'PORT CONTROL', spare: 'SOUTH QUAY' };
export const SIGN_ROWS = 16;
export function signAtlas(scene: Scene): Texture {
  const c = canvas(1024, SIGN_ROWS * 128), cols = ['#ff5d4d', '#5fe0d0', '#ffc65a', '#ff8ac0', '#8fc7ff', '#b7f07a'];
  c.fillStyle = '#0d1218'; c.fillRect(0, 0, 1024, SIGN_ROWS * 128); c.textAlign = 'center'; c.textBaseline = 'middle';
  [...SIGNS, ...Object.values(SITE_SIGNS)].forEach((s, i) => { const x = (i % 2) * 512, y = Math.floor(i / 2) * 128, col = cols[i % 6]!; c.fillStyle = ['#14222b', '#2a1518', '#12262a', '#2a2114'][i % 4]!; c.fillRect(x, y, 512, 128); c.strokeStyle = col; c.lineWidth = 5; c.strokeRect(x + 10, y + 10, 492, 108); c.font = `700 ${s.length > 15 ? 40 : s.length > 11 ? 50 : 62}px "Josefin Sans", "Futura", sans-serif`; c.shadowColor = col; c.shadowBlur = 16; c.fillStyle = col; c.fillText(s, x + 256, y + 70, 460); c.shadowBlur = 0; c.globalAlpha = 0.75; c.fillStyle = '#fff'; c.fillText(s, x + 256, y + 70, 460); c.globalAlpha = 1; });
  return upload(c, scene, true, true);
}
export function asphalt(scene: Scene): TexSet {
  const r = new Rng(21), a = canvas(1024), h = canvas(1024); a.fillStyle = '#5a5956'; a.fillRect(0, 0, 1024, 1024); h.fillStyle = grey(128); h.fillRect(0, 0, 1024, 1024); speckle(a, r, 60000, 40, 130, 0.5, 2); speckle(h, r, 60000, 60, 200, 0.6, 2); blotch(a, r, 34, 40, 0.2, 140); blotch(a, r, 20, 120, 0.12, 160);
  for (let i = 0; i < 9; i++) { let x = r.next() * 1024, y = r.next() * 1024; for (const c of [a, h]) { c.strokeStyle = 'rgba(34,33,34,.42)'; c.lineWidth = 2; } a.beginPath(); h.beginPath(); a.moveTo(x, y); h.moveTo(x, y); for (let k = 0; k < 14; k++) { x += r.range(-46, 46); y += r.range(-46, 46); a.lineTo(x, y); h.lineTo(x, y); } a.stroke(); h.stroke(); }
  for (let i = 0; i < 4; i++) { a.fillStyle = 'rgba(48,47,47,.5)'; a.fillRect(r.next() * 850, r.next() * 850, r.range(60, 200), r.range(60, 150)); }
  return { albedo: upload(a, scene, true), normal: normalFrom(h, scene, 1.3), orm: null, emissive: null };
}
export function slabs(scene: Scene, base: [number, number, number], n: number, seed: number, vary = 0.1, plaza = false): TexSet {
  const r = new Rng(seed), S = 1024, q = S / n, a = canvas(S), h = canvas(S); a.fillStyle = css(base[0] * 0.55, base[1] * 0.55, base[2] * 0.55); a.fillRect(0, 0, S, S); h.fillStyle = grey(80); h.fillRect(0, 0, S, S);
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const k = 1 + r.range(-vary, vary), accent = plaza && (Math.abs(i - n / 2 + 0.5) + Math.abs(j - n / 2 + 0.5)) % 8 < 1; const c = accent ? [140 * k, 152 * k, 144 * k] : [base[0] * k, base[1] * k, base[2] * k]; a.fillStyle = css(c[0]!, c[1]!, c[2]!); a.fillRect(i * q + 2, j * q + 2, q - 4, q - 4); h.fillStyle = grey(140 + r.range(-10, 10)); h.fillRect(i * q + 3, j * q + 3, q - 6, q - 6); }
  speckle(a, r, 30000, 90, 220, 0.22); speckle(h, r, 20000, 100, 160, 0.3); blotch(a, r, 26, 60, 0.13, 130); return { albedo: upload(a, scene, true), normal: normalFrom(h, scene, 1.6), orm: null, emissive: null };
}
export function noiseGround(scene: Scene, cols: string[], seed: number, blades = 0): TexSet {
  const r = new Rng(seed), S = 1024, a = canvas(S), h = canvas(S); a.fillStyle = cols[0]!; a.fillRect(0, 0, S, S); h.fillStyle = grey(128); h.fillRect(0, 0, S, S);
  for (let i = 0; i < 5000; i++) { a.globalAlpha = 0.12 + r.next() * 0.2; a.fillStyle = r.pick(cols); const s = 6 + r.next() * 40; a.beginPath(); a.ellipse(r.next() * S, r.next() * S, s, s * 0.6, r.next() * 3, 0, 7); a.fill(); } a.globalAlpha = 1;
  for (let i = 0; i < blades; i++) { const x = r.next() * S, y = r.next() * S, l = 6 + r.next() * 12; a.strokeStyle = r.pick(cols); a.lineWidth = 1.5; a.beginPath(); a.moveTo(x, y); a.lineTo(x + r.range(-4, 4), y - l); a.stroke(); h.strokeStyle = grey(r.range(90, 230)); h.beginPath(); h.moveTo(x, y); h.lineTo(x + r.range(-4, 4), y - l); h.stroke(); }
  speckle(a, r, 24000, 60, 200, 0.2); speckle(h, r, 24000, 70, 190, 0.5); return { albedo: upload(a, scene, true), normal: normalFrom(h, scene, 1.5), orm: null, emissive: null };
}
export function planks(scene: Scene): TexSet {
  const r = new Rng(31), S = 512, a = canvas(S), h = canvas(S); for (let j = 0; j < 8; j++) { const v = r.range(0.8, 1.15); a.fillStyle = css(142 * v, 116 * v, 88 * v); a.fillRect(0, j * 64, S, 64); h.fillStyle = grey(150); h.fillRect(0, j * 64, S, 64); for (let k = 0; k < 40; k++) { a.strokeStyle = css(70, 52, 36, 0.25); a.beginPath(); const y = j * 64 + r.next() * 64; a.moveTo(0, y); a.lineTo(S, y + r.range(-3, 3)); a.stroke(); } for (const c of [a, h]) { c.fillStyle = 'rgba(14,10,8,.95)'; c.fillRect(0, j * 64, S, 4); } }
  return { albedo: upload(a, scene, true), normal: normalFrom(h, scene, 2), orm: null, emissive: null };
}
export function roofTiles(scene: Scene): TexSet {
  const r = new Rng(32), S = 512, a = canvas(S), h = canvas(S); for (let j = 0; j < 16; j++) for (let i = -1; i < 17; i++) { const v = r.range(0.75, 1.15), x = i * 32 + (j % 2) * 16, y = j * 32; a.fillStyle = css(172 * v, 104 * v, 78 * v); a.fillRect(x, y, 31, 32); const g = h.createLinearGradient(x, y, x, y + 32); g.addColorStop(0, grey(90)); g.addColorStop(1, grey(220)); h.fillStyle = g; h.fillRect(x, y, 31, 32); a.fillStyle = 'rgba(30,10,5,.4)'; a.fillRect(x, y, 31, 4); }
  return { albedo: upload(a, scene, true), normal: normalFrom(h, scene, 2.4), orm: null, emissive: null };
}
export function foliage(scene: Scene, kind: 'leaf' | 'palm'): Texture {
  const S = 512, c = canvas(S), r = new Rng(kind === 'leaf' ? 41 : 42); c.clearRect(0, 0, S, S);
  if (kind === 'leaf') for (let i = 0; i < 620; i++) { const a = r.next() * 6.283, d = Math.pow(r.next(), 0.6) * 220, x = 256 + Math.cos(a) * d, y = 256 + Math.sin(a) * d, v = r.range(0.55, 1.15) * (1.1 - (y / S) * 0.3); c.fillStyle = css(92 * v, 132 * v, 62 * v); c.beginPath(); c.ellipse(x, y, r.range(9, 19), r.range(5, 9), r.next() * 6, 0, 7); c.fill(); }
  else { c.strokeStyle = '#6d7a3c'; c.lineWidth = 9; c.beginPath(); c.moveTo(6, 256); c.lineTo(500, 256); c.stroke(); for (let x = 20; x < 500; x += 7) for (const s of [-1, 1]) { const l = 130 * Math.sin(Math.min(1, (x + 40) / 200) * 1.57) * (1 - Math.pow(x / 512, 3) * 0.8), v = r.range(0.7, 1.15); c.strokeStyle = css(88 * v, 128 * v, 58 * v); c.lineWidth = 7; c.beginPath(); c.moveTo(x, 256); c.lineTo(x + 46, 256 + s * l); c.stroke(); } }
  // Bleed colour under transparent texels so mips stay green.
  const d = c.getImageData(0, 0, S, S); for (let i = 0; i < d.data.length; i += 4) if (d.data[i + 3]! < 8) { d.data[i] = 78; d.data[i + 1] = 108; d.data[i + 2] = 54; } const o = canvas(S); o.putImageData(d, 0, 0);
  const w = S, raw = new Uint8Array(S * S * 4); for (let y = 0; y < S; y++) raw.set(d.data.subarray((S - 1 - y) * w * 4, (S - y) * w * 4), y * w * 4); const t = new RawTexture(raw, S, S, Constants.TEXTUREFORMAT_RGBA, scene, true, false, Constants.TEXTURE_TRILINEAR_SAMPLINGMODE); t.hasAlpha = true; t.gammaSpace = true; t.wrapU = t.wrapV = Constants.TEXTURE_CLAMP_ADDRESSMODE; return t;
}
export function radial(scene: Scene, soft = 1): Texture { const c = canvas(128), g = c.createRadialGradient(64, 64, 0, 64, 64, 64); g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(0.35 * soft, 'rgba(255,255,255,.5)'); g.addColorStop(1, 'rgba(255,255,255,0)'); c.fillStyle = g; c.fillRect(0, 0, 128, 128); return upload(c, scene, false, true, true); }
