/** Every texture in the game is painted here at boot. No image files are shipped. */
import { Texture } from "@babylonjs/core/Materials/Textures/texture";
import { RawTexture } from "@babylonjs/core/Materials/Textures/rawTexture";
import { DynamicTexture } from "@babylonjs/core/Materials/Textures/dynamicTexture";
import type { Scene } from "@babylonjs/core/scene";
import { Rng } from "../core/rng";

export type Ctx = CanvasRenderingContext2D;
export const canvas = (w: number, h: number): [HTMLCanvasElement, Ctx] => { const c = document.createElement("canvas"); c.width = w; c.height = h; return [c, c.getContext("2d", { willReadFrequently: true })!]; };

/** Upload a canvas, flipped so v runs upward, with mips and anisotropy. */
export function fromCanvas(scene: Scene, c: HTMLCanvasElement, aniso = 8, clampUv = false): Texture {
  const t = new DynamicTexture("tx", c, scene, true, Texture.TRILINEAR_SAMPLINGMODE);
  t.update(true); t.anisotropicFilteringLevel = aniso;
  t.wrapU = t.wrapV = clampUv ? Texture.CLAMP_ADDRESSMODE : Texture.WRAP_ADDRESSMODE; return t;
}
/** Tangent-space normal map from the luminance of a height canvas (tileable). */
export function normalFrom(scene: Scene, c: HTMLCanvasElement, strength: number): Texture {
  const w = c.width, h = c.height, src = c.getContext("2d")!.getImageData(0, 0, w, h).data, out = new Uint8Array(w * h * 4), H = (x: number, y: number): number => src[(((y + h) % h) * w + ((x + w) % w)) * 4] / 255;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const dx = (H(x + 1, y) - H(x - 1, y)) * strength, dy = (H(x, y + 1) - H(x, y - 1)) * strength, l = Math.hypot(dx, dy, 1), k = ((h - 1 - y) * w + x) * 4;
    out[k] = (-dx / l) * 127 + 128; out[k + 1] = (dy / l) * 127 + 128; out[k + 2] = (1 / l) * 127 + 128; out[k + 3] = 255;
  }
  const t = RawTexture.CreateRGBATexture(out, w, h, scene, true, false, Texture.TRILINEAR_SAMPLINGMODE); t.wrapU = t.wrapV = Texture.WRAP_ADDRESSMODE; t.anisotropicFilteringLevel = 4; return t;
}
function speckle(g: Ctx, r: Rng, n: number, size: number, cols: string[], alpha: number): void {
  const { width: w, height: h } = g.canvas; g.globalAlpha = alpha;
  for (let k = 0; k < n; k++) { g.fillStyle = r.pick(cols); const s = r.range(0.4, 1) * size; g.fillRect(r.next() * w, r.next() * h, s, s); } g.globalAlpha = 1;
}
/** Soft tileable blotches. */
function blotch(g: Ctx, r: Rng, n: number, rad: number, cols: string[], alpha: number): void {
  const { width: w, height: h } = g.canvas;
  for (let k = 0; k < n; k++) { const x = r.next() * w, y = r.next() * h, q = rad * r.range(0.5, 1), c = r.pick(cols); for (const ox of [-w, 0, w]) for (const oy of [-h, 0, h]) { if (x + ox + q < 0 || x + ox - q > w || y + oy + q < 0 || y + oy - q > h) continue; const f = g.createRadialGradient(x + ox, y + oy, 0, x + ox, y + oy, q); f.addColorStop(0, c); f.addColorStop(1, c + "00"); g.globalAlpha = alpha; g.fillStyle = f; g.fillRect(x + ox - q, y + oy - q, q * 2, q * 2); } } g.globalAlpha = 1;
}
export interface Surf { albedo: HTMLCanvasElement; height?: HTMLCanvasElement; strength?: number; scale: number; rough: number; orm?: HTMLCanvasElement; glow?: HTMLCanvasElement }

export function groundTextures(): Record<string, Surf> {
  const r = new Rng(99), S = 512, out: Record<string, Surf> = {};
  { const [c, g] = canvas(S, S); g.fillStyle = "#757082"; g.fillRect(0, 0, S, S); blotch(g, r, 26, 130, ["#837d8d", "#66627a", "#7b7381"], 0.5); speckle(g, r, 9000, 2.4, ["#938e9c", "#5a566a", "#a29ca6"], 0.4);
    g.strokeStyle = "#5b5769"; g.lineWidth = 2; g.globalAlpha = 0.55; for (let k = 0; k < 5; k++) { let x = r.next() * S, y = r.next() * S; g.beginPath(); g.moveTo(x, y); for (let q = 0; q < 9; q++) { x += r.range(-26, 26); y += r.range(-10, 30); g.lineTo(x, y); } g.stroke(); } g.globalAlpha = 1;
    const [h, q] = canvas(S, S); q.fillStyle = "#808080"; q.fillRect(0, 0, S, S); speckle(q, r, 14000, 3, ["#a0a0a0", "#606060"], 0.6); out.asphalt = { albedo: c, height: h, strength: 0.7, scale: 9, rough: 0.82 }; }
  const tiles = (name: string, n: number, base: string, vary: string[], grout: string, scale: number, rough: number, stagger: boolean, inlay?: string): void => {
    const [c, g] = canvas(S, S), [h, q] = canvas(S, S), s = S / n; g.fillStyle = grout; g.fillRect(0, 0, S, S); q.fillStyle = "#303030"; q.fillRect(0, 0, S, S);
    for (let y = 0; y < n; y++) for (let x = -1; x < n; x++) { const ox = stagger && y % 2 ? s / 2 : 0; g.fillStyle = r.next() < 0.5 ? base : r.pick(vary); if (inlay && (x + y * 3) % 8 === 0) g.fillStyle = inlay; const px = x * s + ox, py = y * s; g.beginPath(); g.roundRect(px + 2, py + 2, s - 4, s - 4, 5); g.fill(); q.fillStyle = "#c8c8c8"; q.beginPath(); q.roundRect(px + 3, py + 3, s - 6, s - 6, 6); q.fill(); }
    speckle(g, r, 5000, 2.5, ["#ffffff", "#8a7a6a"], 0.14); out[name] = { albedo: c, height: h, strength: 1.4, scale, rough };
  };
  tiles("walk", 6, "#e6d8c3", ["#dccbb4", "#eee2cf", "#e2d0bb"], "#b8a58e", 6, 0.78, true);
  tiles("plaza", 8, "#f0dfc4", ["#e8d3b3", "#f6e9d3", "#ecd9ba"], "#c7ad8c", 12, 0.6, false, "#64b8b4");
  tiles("concrete", 2, "#cfc9c3", ["#c6c0bb", "#d6d1cb"], "#a7a09c", 9, 0.85, false);
  { const [c, g] = canvas(S, S), [h, q] = canvas(S, S); g.fillStyle = "#8c7a72"; g.fillRect(0, 0, S, S); q.fillStyle = "#202020"; q.fillRect(0, 0, S, S); const n = 14, s = S / n;
    for (let y = 0; y < n; y++) for (let x = -1; x < n; x++) { const px = x * s + (y % 2 ? s / 2 : 0), py = y * s, w = s - 3; g.fillStyle = r.pick(["#cdb8a8", "#c2ab9b", "#d9c6b4", "#b9a59b", "#d2bba0"]); g.beginPath(); g.roundRect(px + 1.5, py + 1.5, w, w, 9); g.fill(); const f = q.createRadialGradient(px + s / 2, py + s / 2, 2, px + s / 2, py + s / 2, s * 0.6); f.addColorStop(0, "#ffffff"); f.addColorStop(1, "#404040"); q.fillStyle = f; q.beginPath(); q.roundRect(px + 1.5, py + 1.5, w, w, 9); q.fill(); }
    out.cobble = { albedo: c, height: h, strength: 1.8, scale: 6, rough: 0.72 }; }
  { const [c, g] = canvas(S, S); g.fillStyle = "#9ec46a"; g.fillRect(0, 0, S, S); blotch(g, r, 40, 90, ["#b4d678", "#84b05a", "#c6dc84"], 0.55); g.lineWidth = 1.6; for (let k = 0; k < 5200; k++) { g.strokeStyle = r.pick(["#bfe07f", "#7fae55", "#d7e88f", "#6f9f4e"]); g.globalAlpha = 0.55; const x = r.next() * S, y = r.next() * S; g.beginPath(); g.moveTo(x, y); g.lineTo(x + r.range(-3, 3), y - r.range(4, 9)); g.stroke(); } g.globalAlpha = 1; out.grass = { albedo: c, scale: 7, rough: 0.95 }; }
  { const [c, g] = canvas(S, S), [h, q] = canvas(S, S); g.fillStyle = "#f3dcb0"; g.fillRect(0, 0, S, S); blotch(g, r, 24, 120, ["#fbe8c2", "#e6c994"], 0.5); speckle(g, r, 8000, 2, ["#fff4da", "#d3b47c"], 0.4); q.fillStyle = "#808080"; q.fillRect(0, 0, S, S); q.lineWidth = 7; for (let y = 0; y < S; y += 21) { q.strokeStyle = y % 42 ? "#a8a8a8" : "#8d8d8d"; q.beginPath(); for (let x = 0; x <= S; x += 8) q.lineTo(x, y + Math.sin((x / S) * Math.PI * 4 + y) * 6); q.stroke(); } out.sand = { albedo: c, height: h, strength: 1, scale: 8, rough: 0.96 }; }
  { const [c, g] = canvas(S, S), [h, q] = canvas(S, S); q.fillStyle = "#303030"; q.fillRect(0, 0, S, S); const n = 10, s = S / n; for (let y = 0; y < n; y++) { g.fillStyle = r.pick(["#e2bd93", "#d5ab7e", "#c99c70", "#ebcaa3"]); g.fillRect(0, y * s, S, s); q.fillStyle = "#c0c0c0"; q.fillRect(0, y * s + 2, S, s - 4); g.strokeStyle = "#a87b53"; g.globalAlpha = 0.35; for (let k = 0; k < 6; k++) { const yy = y * s + r.next() * s; g.beginPath(); g.moveTo(0, yy); g.bezierCurveTo(S / 3, yy + 4, (2 * S) / 3, yy - 4, S, yy); g.stroke(); } g.globalAlpha = 1; g.fillStyle = "#7d5a3c"; g.fillRect(0, y * s, S, 2.5); } out.wood = { albedo: c, height: h, strength: 1.2, scale: 5, rough: 0.7 }; }
  { const [c, g] = canvas(S, S), [h, q] = canvas(S, S); g.fillStyle = "#b9c2cc"; g.fillRect(0, 0, S, S); q.fillStyle = "#606060"; q.fillRect(0, 0, S, S); for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) { const cx = x * 32 + 16, cy = y * 32 + 16; for (const [cc, col] of [[g, "#d5dde4"], [q, "#ffffff"]] as const) { cc.save(); cc.translate(cx, cy); cc.rotate((x + y) % 2 ? 0.8 : -0.8); cc.fillStyle = col; cc.beginPath(); cc.roundRect(-11, -3, 22, 6, 3); cc.fill(); cc.restore(); } } out.metal = { albedo: c, height: h, strength: 1.4, scale: 4, rough: 0.42 }; }
  { const [c, g] = canvas(S, S), [h, q] = canvas(S, S); g.fillStyle = "#b3a08d"; g.fillRect(0, 0, S, S); q.fillStyle = "#2a2a2a"; q.fillRect(0, 0, S, S); const n = 8, s = S / n; for (let y = 0; y < n; y++) for (let x = -1; x < 5; x++) { const w = S / 5, px = x * w + (y % 2 ? w / 2 : 0); g.fillStyle = r.pick(["#dccab4", "#d1bca4", "#e6d7c3", "#cbb59c"]); g.fillRect(px + 2, y * s + 2, w - 4, s - 4); q.fillStyle = `hsl(0,0%,${r.range(62, 88)}%)`; q.fillRect(px + 3, y * s + 3, w - 6, s - 6); } speckle(g, r, 4000, 3, ["#ffffff", "#8f7d6a"], 0.16); out.stone = { albedo: c, height: h, strength: 1.6, scale: 6, rough: 0.88 }; }
  { const [c, g] = canvas(S, S), [h, q] = canvas(S, S); g.fillStyle = "#d8b592"; g.fillRect(0, 0, S, S); blotch(g, r, 60, 70, ["#eccda9", "#b98f6c", "#c7a27e"], 0.7); q.fillStyle = "#777"; q.fillRect(0, 0, S, S); blotch(q, r, 90, 50, ["#ffffff", "#000000"], 0.55); out.rock = { albedo: c, height: h, strength: 4, scale: 14, rough: 0.95 }; }
  { const [c, g] = canvas(S, S); g.fillStyle = "#e6c79c"; g.fillRect(0, 0, S, S); blotch(g, r, 40, 80, ["#f1d9b2", "#caa273"], 0.6); speckle(g, r, 5000, 3, ["#fff0d2", "#a27e55"], 0.35); out.dirt = { albedo: c, scale: 7, rough: 0.97 }; }
  { const [c, g] = canvas(S, S), [h, q] = canvas(S, S); g.fillStyle = "#7c8f9c"; g.fillRect(0, 0, S, S); blotch(g, r, 40, 90, ["#5d7f8d", "#93a5a8", "#4b6b80"], 0.6); q.fillStyle = "#808080"; q.fillRect(0, 0, S, S); blotch(q, r, 120, 34, ["#ffffff", "#000000"], 0.4); out.canalbed = { albedo: c, height: h, strength: 1.6, scale: 8, rough: 0.14 }; }
  { const [c, g] = canvas(256, 64), [h, q] = canvas(256, 64); g.fillStyle = "#fff"; g.fillRect(0, 0, 256, 64); for (let x = 0; x < 256; x += 16) { const f = q.createLinearGradient(x, 0, x + 16, 0); f.addColorStop(0, "#222"); f.addColorStop(0.3, "#ddd"); f.addColorStop(0.7, "#ddd"); f.addColorStop(1, "#222"); q.fillStyle = f; q.fillRect(x, 0, 16, 64); g.fillStyle = "rgba(40,30,50,.16)"; g.fillRect(x, 0, 4, 64); } out.container = { albedo: c, height: h, strength: 1.6, scale: 2.6, rough: 0.55 }; }
  return out;
}

/** Facade tile: 4 bays by 4 floors (14 x 14 m). Walls stay near white so vertex colour tints them. */
export function facadeTextures(): Record<string, Surf> {
  const r = new Rng(4242), S = 1024, B = S / 4, out: Record<string, Surf> = {};
  const make = (name: string, wall: string, draw: (p: { a: Ctx; h: Ctx; o: Ctx; e: Ctx }, x: number, y: number, i: number, j: number) => void, base?: (p: { a: Ctx; h: Ctx; o: Ctx; e: Ctx }) => void, rough = 0.85): void => {
    const [ca, a] = canvas(S, S), [ch, h] = canvas(S, S), [co, o] = canvas(S, S), [ce, e] = canvas(S, S);
    a.fillStyle = wall; a.fillRect(0, 0, S, S); h.fillStyle = "#909090"; h.fillRect(0, 0, S, S); o.fillStyle = `rgb(255,${Math.round(rough * 255)},0)`; o.fillRect(0, 0, S, S); e.fillStyle = "#000"; e.fillRect(0, 0, S, S);
    blotch(a, r, 26, 200, ["#ffffff", "#d8c8b8"], 0.25); base?.({ a, h, o, e }); for (let j = 0; j < 4; j++) for (let i = 0; i < 4; i++) draw({ a, h, o, e }, i * B, j * B, i, j);
    out[name] = { albedo: ca, height: ch, strength: 2, scale: 1, rough: 1, orm: co, glow: ce };
  };
  type P = { a: Ctx; h: Ctx; o: Ctx; e: Ctx };
  /** Glazing: glossy teal with a sky gradient, a few lit rooms. */
  const glass = (p: P, x: number, y: number, w: number, hh: number, lit: number, arch = 0): void => {
    const path = (c: Ctx): void => { c.beginPath(); if (arch) { c.moveTo(x, y + hh); c.lineTo(x, y + arch); c.quadraticCurveTo(x, y, x + w / 2, y); c.quadraticCurveTo(x + w, y, x + w, y + arch); c.lineTo(x + w, y + hh); c.closePath(); } else c.rect(x, y, w, hh); };
    const f = p.a.createLinearGradient(x, y, x + w * 0.5, y + hh); f.addColorStop(0, "#5fa9b8"); f.addColorStop(0.55, "#2f6f86"); f.addColorStop(1, "#234c68"); p.a.fillStyle = f; path(p.a); p.a.fill();
    p.h.fillStyle = "#202020"; path(p.h); p.h.fill(); p.o.fillStyle = "rgb(255,28,150)"; path(p.o); p.o.fill();
    if (r.next() < lit) { p.e.fillStyle = r.pick(["#ffb964", "#ffd08a", "#ff9d55"]); path(p.e); p.e.fill(); p.a.fillStyle = "#ffdca0"; path(p.a); p.a.fill(); }
  };
  make("stucco", "#fff8ee", (p, x, y, i, j) => { const w = 104, hh = 156, px = x + (B - w) / 2, py = y + 48; p.a.fillStyle = "#fffdf6"; p.a.fillRect(px - 16, py - 20, w + 32, hh + 32); p.h.fillStyle = "#c8c8c8"; p.h.fillRect(px - 16, py - 20, w + 32, hh + 32); glass(p, px, py, w, hh, 0.14, 40); p.a.fillStyle = "#fffaf0"; p.a.fillRect(px + w / 2 - 4, py, 8, hh); p.a.fillRect(px, py + 62, w, 7);
    p.a.fillStyle = "#4fb3a9"; for (const s of [-1, 1]) { const sx = s < 0 ? px - 50 : px + w + 14; p.a.fillRect(sx, py + 12, 36, hh - 12); p.h.fillStyle = "#e0e0e0"; p.h.fillRect(sx, py + 12, 36, hh - 12); p.a.fillStyle = "#3c958c"; for (let q = 0; q < 10; q++) p.a.fillRect(sx + 4, py + 20 + q * 14, 28, 4); p.a.fillStyle = "#4fb3a9"; } p.a.fillStyle = "#e7d7c0"; p.a.fillRect(px - 22, py + hh + 8, w + 44, 12); p.h.fillStyle = "#ffffff"; p.h.fillRect(px - 22, py + hh + 8, w + 44, 12); void i; void j; });
  make("glass", "#e9f4f3", (p, x, y) => { for (let k = 0; k < 2; k++) glass(p, x + 5 + (k * B) / 2, y + 46, B / 2 - 10, B - 54, 0.12); p.a.fillStyle = "#f6fbf8"; p.a.fillRect(x, y, B, 40); p.h.fillStyle = "#e8e8e8"; p.h.fillRect(x, y, B, 40); p.a.fillStyle = "#bcd9d6"; p.a.fillRect(x, y + 34, B, 6); }, undefined, 0.5);
  make("deco", "#fff6ea", (p, x, y, i) => { p.a.fillStyle = "#fffef8"; p.a.fillRect(x, y + 18, B, 22); p.h.fillStyle = "#f8f8f8"; p.h.fillRect(x, y + 18, B, 22); const wide = i % 4 !== 3; if (wide) glass(p, x + (i % 4 === 0 ? 24 : 0), y + 72, B - (i % 4 === 0 ? 24 : i % 4 === 2 ? 24 : 0), 112, 0.14); else { p.a.fillStyle = "#ffe0d4"; p.a.fillRect(x + 40, y + 40, B - 80, B); glass(p, x + 78, y + 80, B - 156, 100, 0.3, 50); } p.a.fillStyle = "#ffffff"; p.a.fillRect(x + B / 2 - 3, y + 72, 6, 112); p.a.fillStyle = "#f0dcc8"; p.a.fillRect(x, y + 196, B, 8); });
  make("brick", "#f6e4d8", (p, x, y) => { const w = 92, hh = 140, px = x + (B - w) / 2, py = y + 62; p.a.fillStyle = "#fff6ea"; p.a.fillRect(px - 12, py - 24, w + 24, 24); p.a.fillRect(px - 16, py + hh, w + 32, 14); p.h.fillStyle = "#f0f0f0"; p.h.fillRect(px - 12, py - 24, w + 24, 24); p.h.fillRect(px - 16, py + hh, w + 32, 14); glass(p, px, py, w, hh, 0.22); p.a.fillStyle = "#fff6ea"; p.a.fillRect(px + w / 2 - 4, py, 8, hh); p.a.fillRect(px, py + hh / 2 - 4, w, 8); }, (p) => { for (let y = 0; y < 64; y++) for (let x = -1; x < 32; x++) { const bw = 32, px = x * bw + (y % 2 ? 16 : 0); p.a.fillStyle = r.pick(["#f0d2c2", "#e6c0ae", "#f7e0d2", "#ddb5a2"]); p.a.fillRect(px + 1, y * 16 + 1, bw - 2, 14); p.h.fillStyle = "#a8a8a8"; p.h.fillRect(px + 1, y * 16 + 1, bw - 2, 14); } });
  make("shed", "#f3f3f0", (p, x, y, i, j) => { if (j % 2 === 0 && i % 2 === 0) { glass(p, x + 30, y + 80, B * 2 - 60, 76, 0.2); p.a.fillStyle = "#fff"; for (let q = 1; q < 6; q++) p.a.fillRect(x + 30 + (q * (B * 2 - 60)) / 6 - 3, y + 80, 6, 76); } }, (p) => { for (let x = 0; x < S; x += 32) { const f = p.h.createLinearGradient(x, 0, x + 32, 0); f.addColorStop(0, "#404040"); f.addColorStop(0.5, "#f0f0f0"); f.addColorStop(1, "#404040"); p.h.fillStyle = f; p.h.fillRect(x, 0, 32, S); p.a.fillStyle = "rgba(60,50,80,.13)"; p.a.fillRect(x, 0, 7, S); } }, 0.6);
  make("neon", "#8d80a8", (p, x, y, i, j) => { const w = 132, hh = 128, px = x + (B - w) / 2, py = y + 66; p.a.fillStyle = "#6d5f8c"; p.a.fillRect(px - 10, py - 10, w + 20, hh + 20); glass(p, px, py, w, hh, 0.55); p.a.fillStyle = "#4a3f69"; p.a.fillRect(px + w / 2 - 4, py, 8, hh); if ((i + j) % 4 === 0) { const c = r.pick(["#ff3fa4", "#27f0c8", "#ffb43d", "#6d7bff"]); for (const g of [p.a, p.e]) { g.fillStyle = c; g.fillRect(x + 6, y + 30, B - 12, 12); } } });
  { // ground-floor shopfronts, four units per tile (14 x 4.2 m)
    const W = 1024, H = 320, [ca, a] = canvas(W, H), [ch, h] = canvas(W, H), [co, o] = canvas(W, H), [ce, e] = canvas(W, H), p = { a, h, o, e };
    a.fillStyle = "#efe2cf"; a.fillRect(0, 0, W, H); h.fillStyle = "#a0a0a0"; h.fillRect(0, 0, W, H); o.fillStyle = "rgb(255,200,0)"; o.fillRect(0, 0, W, H); e.fillStyle = "#000"; e.fillRect(0, 0, W, H); const cols = ["#ff6f59", "#2fb7b0", "#ffb43d", "#3f6fe0"], names = ["TEA & TIDE", "BUNS", "KELP", "RADIO", "NOODLES", "KEYS", "PRESS", "SHELLS"];
    for (let i = 0; i < 4; i++) { const x = i * 256; a.fillStyle = cols[i]; a.fillRect(x + 8, 14, 240, 58); h.fillStyle = "#e8e8e8"; h.fillRect(x + 8, 14, 240, 58); a.fillStyle = "#fffaf0"; a.font = "400 34px Bungee, sans-serif"; a.textAlign = "center"; a.textBaseline = "middle"; a.fillText(names[i + (i % 2 ? 4 : 0)], x + 128, 45, 220); glass(p, x + 18, 96, 142, 164, 1); a.fillStyle = "#ffcf8e"; a.fillRect(x + 18, 96, 142, 164); e.fillStyle = "#7a4a22"; e.fillRect(x + 18, 96, 142, 164); for (let q = 0; q < 7; q++) { a.fillStyle = r.pick(["#c9372c", "#fff2df", "#2f6fe0", "#5fbf57", "#7a3f20"]); a.beginPath(); a.arc(x + 32 + q * 19, 238 - r.range(0, 50), r.range(8, 15), 0, 7); a.fill(); } a.fillStyle = "#6d4a35"; a.fillRect(x + 174, 92, 66, 228); glass(p, x + 184, 104, 46, 110, 0.7); a.fillStyle = "#8c6248"; a.fillRect(x + 8, 268, 160, 52); }
    out.shop = { albedo: ca, height: ch, strength: 1.4, scale: 1, rough: 1, orm: co, glow: ce }; }
  return out;
}

/** Landmark name boards: 2 columns x 16 rows. */
export function signAtlas(names: { name: string; color: string }[]): HTMLCanvasElement {
  const [c, g] = canvas(2048, 2048), W = 1024, H = 128;
  names.forEach((n, k) => { const x = (k % 2) * W, y = Math.floor(k / 2) * H; g.fillStyle = "#23203f"; g.fillRect(x, y, W, H); g.fillStyle = n.color; g.fillRect(x + 6, y + 6, W - 12, H - 12); g.fillStyle = "#23203f"; g.fillRect(x + 14, y + 14, W - 28, H - 28); g.fillStyle = "#fffaf0"; g.font = "400 72px Bungee, sans-serif"; g.textAlign = "center"; g.textBaseline = "middle"; g.fillText(n.name.toUpperCase(), x + W / 2, y + H / 2 + 5, W - 70); });
  return c;
}
