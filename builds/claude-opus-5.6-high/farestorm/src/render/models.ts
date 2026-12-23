/** Original procedural models: taxis, traffic, people and street furniture. Local +z is forward. */
import { lerp, V3 } from "../core/math";
import type { Passenger } from "../fares/passengers";
import { TaxiId, TAXIS } from "../vehicle/taxis";
import type { PropKind } from "../world/city";
import { GeoSet, hex, normV, RGB, shade } from "../world/geo";

const WHITE = hex("#fffaf0"), DARK = hex("#1f1c30"), RUB = hex("#23212e"), GLASS = hex("#1b4a5e"), CHROME = hex("#dfe6ee"), AMBER = hex("#ffb52e"), CORAL = hex("#ff6f59"), TEAL = hex("#2fb7b0"), LAMP = hex("#fff3cf", 1.8), TAIL = hex("#ff2f3a", 1.3);
type Sec = { z: number; w: number; y0: number; y1: number; r?: number };
/** Smooth hull through rounded-rectangle sections; colour may vary by height and side. */
function loft(g: GeoSet, mat: string, S: Sec[], n: number, col: (y: number, x: number, z: number) => RGB, pow = 4): void {
  const ring = (s: Sec): V3[] => { const p: V3[] = [], cy = (s.y0 + s.y1) / 2, h = (s.y1 - s.y0) / 2, e = 2 / (s.r ?? pow); for (let k = 0; k < n; k++) { const a = (k / n) * Math.PI * 2, c = Math.cos(a), q = Math.sin(a); p.push({ x: Math.sign(c) * Math.pow(Math.abs(c), e) * s.w, y: cy + Math.sign(q) * Math.pow(Math.abs(q), e) * h, z: s.z }); } return p; };
  const R = S.map(ring), N = (a: number, k: number): V3 => { const A = R[Math.max(0, a - 1)][k], B = R[Math.min(R.length - 1, a + 1)][k], C = R[a][(k + n - 1) % n], D = R[a][(k + 1) % n], u = { x: B.x - A.x, y: B.y - A.y, z: B.z - A.z }, v = { x: D.x - C.x, y: D.y - C.y, z: D.z - C.z }; const q = normV({ x: u.y * v.z - u.z * v.y, y: u.z * v.x - u.x * v.z, z: u.x * v.y - u.y * v.x }), p = R[a][k], cy = (S[a].y0 + S[a].y1) / 2; return q.x * p.x + q.y * (p.y - cy) < 0 ? { x: -q.x, y: -q.y, z: -q.z } : q; };
  for (let a = 0; a < R.length - 1; a++) for (let k = 0; k < n; k++) { const j = (k + 1) % n, p = R[a][k], q = R[a + 1][k], r = R[a + 1][j], t = R[a][j], c = col((p.y + r.y) / 2, (p.x + r.x) / 2, (p.z + r.z) / 2), u = [0, 0]; g.tri(mat, p, q, r, N(a, k), N(a + 1, k), N(a + 1, j), u, u, u, c); g.tri(mat, p, r, t, N(a, k), N(a + 1, j), N(a, j), u, u, u, c); }
  for (const [a, z] of [[0, -1], [R.length - 1, 1]] as const) { const c = { x: 0, y: (S[a].y0 + S[a].y1) / 2, z: S[a].z }, nn = { x: 0, y: 0, z }; for (let k = 0; k < n; k++) { const p = R[a][k], q = R[a][(k + 1) % n]; g.tri(mat, c, p, q, nn, nn, nn, [0, 0], [0, 0], [0, 0], col(p.y, 0, S[a].z)); } }
}
function wheel(g: GeoSet, x: number, y: number, z: number, r: number, w: number, hub: RGB): void { // axle along x
  const n = 18, P = (a: number, q: number, dx: number): V3 => ({ x: x + dx, y: y + Math.cos(a) * q, z: z + Math.sin(a) * q }), u = [0, 0];
  for (let k = 0; k < n; k++) { const a = (k / n) * 6.2832, b = ((k + 1) / n) * 6.2832, na = { x: 0, y: Math.cos(a), z: Math.sin(a) }, nb = { x: 0, y: Math.cos(b), z: Math.sin(b) };
    g.tri("solid", P(a, r, -w / 2), P(b, r, -w / 2), P(b, r, w / 2), na, nb, nb, u, u, u, RUB); g.tri("solid", P(a, r, -w / 2), P(b, r, w / 2), P(a, r, w / 2), na, nb, na, u, u, u, RUB);
    for (const s of [-1, 1]) { const N = { x: s, y: 0, z: 0 }; g.quad("solid", P(a, r, (s * w) / 2), P(b, r, (s * w) / 2), P(b, r * 0.62, (s * w) / 2), P(a, r * 0.62, (s * w) / 2), N, RUB); g.quad("solid", P(a, r * 0.64, s * (w / 2 + 0.012)), P(b, r * 0.64, s * (w / 2 + 0.012)), P(b, r * 0.5, s * (w / 2 + 0.03)), P(a, r * 0.5, s * (w / 2 + 0.03)), N, CHROME); g.tri("solid", P(0, 0, s * (w / 2 + 0.035)), P(a, r * 0.5, s * (w / 2 + 0.02)), P(b, r * 0.5, s * (w / 2 + 0.02)), N, N, N, u, u, u, k % 6 < 3 ? hub : DARK); } }
}
const arch = (g: GeoSet, x: number, y: number, z: number, r: number, col: RGB): void => { for (let k = 0; k < 9; k++) { const a = -1.75 + (k / 9) * 3.5, b = -1.75 + ((k + 1) / 9) * 3.5; g.bar("gloss", { x, y: y + Math.cos(a) * r, z: z + Math.sin(a) * r }, { x, y: y + Math.cos(b) * r, z: z + Math.sin(b) * r }, 0.05, col, 6); } const s = Math.sign(x), n = 14; for (let k = 0; k < n; k++) { const a = (k / n) * 6.2832, b = ((k + 1) / n) * 6.2832, X = x - s * 0.02, N = { x: s, y: 0, z: 0 }; g.tri("solid", { x: X, y, z }, { x: X, y: y + Math.cos(a) * r, z: z + Math.sin(a) * r }, { x: X, y: y + Math.cos(b) * r, z: z + Math.sin(b) * r }, N, N, N, [0, 0], [0, 0], [0, 0], DARK); } };

export interface TaxiPaint { id: string; name: string; body: string; top: string; trim: string }
export const PAINTS: TaxiPaint[] = [
  { id: "coral", name: "Coral Squall", body: "#ff5a45", top: "#fff4e2", trim: "#1f2f6b" }, { id: "cobalt", name: "Cobalt Surge", body: "#2457e6", top: "#fff4e2", trim: "#ff7a4d" },
  { id: "mint", name: "Mint Breeze", body: "#2fc4b2", top: "#fff7e6", trim: "#ff5d8f" }, { id: "plum", name: "Lantern Plum", body: "#8a3fd6", top: "#ffe9c9", trim: "#27f0c8" }, { id: "ink", name: "Midnight Gale", body: "#23264d", top: "#ff8a3c", trim: "#37d6ff" },
];
/** Body, wheel and turbine geometry for a playable taxi. Origin is the physics body centre. */
export function taxiModel(id: TaxiId, paint: TaxiPaint): { body: GeoSet; wheel: GeoSet; turbine: GeoSet; turbineAt: V3; hatch: number } {
  const T = TAXIS[id], [W, , L] = T.half, g = new GeoSet(), B = hex(paint.body), C = hex(paint.top), K = hex(paint.trim), wagon = id === "tempest", small = id === "gull", H = wagon ? 1.06 : small ? 0.95 : 0.9, y0 = -0.3, belt = wagon ? 0.42 : 0.36, wz = T.wheelbase / 2, wy = -0.12 - T.half[1] + 0.24 + T.wheelR - 0.24;
  const two = (y: number, _x: number, z: number): RGB => (y < y0 + 0.13 ? DARK : y > belt - 0.13 && y < belt - 0.05 ? K : Math.abs(z) > L * 2 ? K : B);
  loft(g, "gloss", [{ z: -L, w: W * 0.88, y0: y0 + 0.14, y1: belt - 0.06 }, { z: -L + 0.12, w: W * 0.965, y0: y0 + 0.06, y1: belt + 0.02 }, { z: -L * 0.72, w: W * 0.99, y0, y1: belt + 0.06 }, { z: -L * 0.2, w: W, y0, y1: belt + 0.03 }, { z: L * 0.3, w: W, y0, y1: belt }, { z: L * 0.62, w: W * 0.99, y0, y1: belt - 0.04 }, { z: L * 0.86, w: W * 0.95, y0: y0 + 0.03, y1: belt - 0.12 }, { z: L - 0.1, w: W * 0.92, y0: y0 + 0.07, y1: belt - 0.2 }, { z: L, w: W * 0.8, y0: y0 + 0.16, y1: belt - 0.28 }], 32, two, 5);
  // cabin glass then painted roof, pillars and fins
  const zb = wagon ? -L * 0.9 : small ? -L * 0.74 : -L * 0.62, zf = small ? L * 0.5 : L * 0.42, rb = wagon ? zb + 0.12 : zb + 0.38, rf = zf - 0.72;
  loft(g, "glass", [{ z: zb, w: W * 0.78, y0: belt - 0.12, y1: belt + 0.06 }, { z: (zb + rb) / 2, w: W * 0.82, y0: belt - 0.12, y1: belt + H * 0.42 }, { z: rb, w: W * 0.8, y0: belt - 0.12, y1: belt + H * 0.62 }, { z: rf, w: W * 0.8, y0: belt - 0.12, y1: belt + H * 0.62 }, { z: (zf + rf) / 2, w: W * 0.82, y0: belt - 0.12, y1: belt + H * 0.36 }, { z: zf, w: W * 0.8, y0: belt - 0.12, y1: belt + 0.02 }], 28, () => GLASS, 4.5);
  loft(g, "gloss", [{ z: rb - 0.14, w: W * 0.66, y0: belt + H * 0.55, y1: belt + H * 0.62 }, { z: rb + 0.1, w: W * 0.8, y0: belt + H * 0.53, y1: belt + H * 0.72 }, { z: (rb + rf) / 2, w: W * 0.82, y0: belt + H * 0.54, y1: belt + H * 0.76 }, { z: rf - 0.05, w: W * 0.8, y0: belt + H * 0.53, y1: belt + H * 0.71 }, { z: rf + 0.18, w: W * 0.66, y0: belt + H * 0.53, y1: belt + H * 0.6 }], 24, () => C, 4);
  for (const s of [-1, 1]) {
    const yR = belt + H * 0.58, xT = s * W * 0.79, xB = s * W * 0.9;
    for (const [z0, z1] of [[zf - 0.04, rf + 0.06], [zb + 0.05, rb - 0.02], [(rb + rf) / 2 - 0.1, (rb + rf) / 2 - 0.1]]) g.bar("gloss", { x: xB * 0.95, y: belt, z: z0 }, { x: xT, y: yR, z: z1 }, 0.05, C, 6);
    if (wagon) g.bar("solid", { x: s * W * 0.7, y: belt + H * 0.78, z: rb }, { x: s * W * 0.7, y: belt + H * 0.78, z: rf }, 0.045, CHROME, 6);
    for (const z of [-wz, wz]) arch(g, s * (W - 0.015), wy, z, T.wheelR + 0.075, B);
    // checker band, original wave motif: rising steps along each flank
    for (let k = 0; k < 9; k++) g.box("gloss", s * (W + 0.004), belt - 0.27 + Math.sin(k * 0.75) * 0.05, lerp(-wz + 0.62, wz - 0.62, k / 8), 0.03, 0.12, 0.17, 0, k % 2 ? C : K);
    g.box("gloss", s * (W + 0.1), belt + 0.13, zf - 0.32, 0.24, 0.15, 0.12, 0, B); g.box("solid", s * W * 0.97, belt - 0.02, -0.2, 0.05, 0.04, 0.2, 0, CHROME);
    g.ball("neon", s * W * 0.62, belt - 0.32, L - 0.06, 0.19, 0.13, 0.1, 12, LAMP); g.bar("solid", { x: s * W * 0.62 - 0.2, y: belt - 0.16, z: L - 0.07 }, { x: s * W * 0.62 + 0.2, y: belt - 0.16, z: L - 0.1 }, 0.03, CHROME);
    g.box("neon", s * W * 0.68, belt - 0.13, -L + 0.03, 0.34, 0.12, 0.1, 0, TAIL); g.cyl("solid", s * W * 0.5, y0 + 0.02, -L + 0.02, 0.07, 0.07, 0.09, 8, CHROME);
    if (!wagon) g.box("gloss", s * W * 0.86, belt + 0.12, -L * 0.8, 0.07, small ? 0.14 : 0.2, L * 0.36, 0, K, K, 0.12);
  }
  g.box("solid", 0, y0 + 0.13, L - 0.02, W * 1.5, 0.13, 0.12, 0, CHROME); g.box("solid", 0, y0 + 0.15, -L + 0.02, W * 1.7, 0.13, 0.12, 0, CHROME); g.box("solid", 0, belt - 0.36, L - 0.01, W * 0.72, 0.14, 0.06, 0, DARK);
  for (const x of [-0.2, 0.2]) g.box("gloss", x, belt + 0.012, L * 0.62, 0.11, 0.03, L * 0.5, 0, C, C, -0.07); // bonnet stripes
  // driver
  g.cyl("solid", -W * 0.38, belt - 0.2, -0.05, 0.2, 0.17, 0.36, 8, hex("#264a8e")); g.ball("solid", -W * 0.38, belt + 0.32, -0.02, 0.16, 0.18, 0.17, 10, hex("#c98b62")); g.box("solid", -W * 0.38, belt + 0.45, 0.02, 0.32, 0.07, 0.36, 0, K);
  // fare display under the turbine
  const ry = belt + H * 0.76, rz = rf - 0.16, hatch = wagon ? rb + 0.75 : rb + 0.32; g.cyl("solid", 0, ry - 0.06, hatch, 0.33, 0.31, 0.07, 16, DARK); g.box("solid", 0, ry + 0.07, rz, W * 1.1, 0.2, 0.36, 0, DARK); for (const f of [-1, 1]) g.box("neon", 0, ry + 0.08, rz + f * 0.185, W * 0.95, 0.12, 0.01, 0, hex("#ffcf4a", 1.7)); g.cyl("solid", 0, ry + 0.17, rz, 0.07, 0.06, 0.12, 8, CHROME);
  const w = new GeoSet(); wheel(w, 0, 0, 0, T.wheelR, 0.26, K);
  const t = new GeoSet(); for (let k = 0; k < 6; k++) { const a = (k / 6) * 6.2832; for (let q = 0; q < 3; q++) { const y = q * 0.09, tw = a + q * 0.35, r0 = 0.05, r1 = 0.3 - q * 0.03; t.bar("gloss", { x: Math.sin(tw) * r0, y, z: Math.cos(tw) * r0 }, { x: Math.sin(tw) * r1, y: y + 0.05, z: Math.cos(tw) * r1 }, 0.035, k % 2 ? C : B, 5); } } t.ball("gloss", 0, 0.28, 0, 0.09, 0.08, 0.09, 8, K);
  return { body: g, wheel: w, turbine: t, turbineAt: { x: 0, y: ry + 0.27, z: rz }, hatch };
}

/** Traffic body in two parts so paint can be instanced: `paint` is tinted, `rest` is not. */
export function trafficModel(type: string, half: readonly [number, number, number]): { paint: GeoSet; rest: GeoSet } {
  const p = new GeoSet(), g = new GeoSet(), [W, HH, L] = half, b = -HH, tall = type === "bus" || type === "truck" || type === "van", r = type === "bus" || type === "truck" ? 0.48 : 0.34, y0 = b - 0.02, belt = tall ? b + 0.85 : b + 0.68, wz = L * (type === "bus" ? 0.62 : 0.62), one = (): RGB => WHITE;
  if (type === "bus") {
    loft(p, "gloss", [{ z: -L, w: W * 0.9, y0: y0 + 0.1, y1: HH - 0.1 }, { z: -L + 0.2, w: W, y0, y1: HH }, { z: L - 0.3, w: W, y0, y1: HH }, { z: L, w: W * 0.9, y0: y0 + 0.1, y1: HH - 0.2 }], 28, (y) => (y > HH - 0.5 ? hex("#fff4e2") : WHITE), 9);
    for (const s of [-1, 1]) for (let k = 0; k < 6; k++) g.box("glass", s * W * 0.995, 0.45, lerp(-L * 0.82, L * 0.7, k / 5), 0.05, 0.95, L * 0.26, 0, GLASS); g.box("glass", 0, 0.35, L - 0.02, W * 1.6, 1.25, 0.08, 0, GLASS); g.box("neon", 0, 1.18, L - 0.02, W * 1.2, 0.26, 0.1, 0, hex("#ffb43d", 1.3)); g.box("glass", 0, 0.5, -L + 0.01, W * 1.4, 0.8, 0.06, 0, GLASS);
  } else if (type === "truck") {
    loft(p, "gloss", [{ z: L * 0.32, w: W * 0.94, y0, y1: HH * 0.55 }, { z: L * 0.86, w: W * 0.96, y0, y1: HH * 0.55 }, { z: L, w: W * 0.86, y0: y0 + 0.1, y1: -0.05 }], 24, one, 7); g.box("glass", 0, 0.2, L * 0.92, W * 1.62, 0.75, 0.3, 0, GLASS, GLASS, 0.25); for (const s of [-1, 1]) g.box("glass", s * W * 0.95, 0.2, L * 0.65, 0.05, 0.6, 0.8, 0, GLASS);
    g.box("solid", 0, 0.32, -L * 0.36, W * 2, HH * 1.72, L * 1.26, 0, hex("#fff4e2"), WHITE); for (const s of [-1, 1]) { g.box("solid", s * (W + 0.01), 0.35, -L * 0.36, 0.03, 0.5, L * 1.2, 0, TEAL); g.ball("solid", s * (W + 0.02), 0.35, -L * 0.36, 0.03, 0.62, 0.62, 14, CORAL); } g.box("solid", 0, b + 0.16, -0.2, W * 1.5, 0.22, L * 1.7, 0, DARK);
  } else {
    const nose = type === "van" ? 0.35 : type === "coupe" ? -0.04 : 0, tail = type === "pickup" ? -0.02 : 0; loft(p, "gloss", [{ z: -L, w: W * 0.8, y0: y0 + 0.12, y1: belt - 0.1 }, { z: -L + 0.15, w: W * 0.95, y0, y1: belt + tail }, { z: 0, w: W, y0, y1: belt + 0.02 }, { z: L * 0.55, w: W * 0.99, y0, y1: belt + nose * 0.4 - 0.03 }, { z: L - 0.15, w: W * 0.92, y0: y0 + 0.04, y1: belt - 0.16 + nose * 0.5 }, { z: L, w: W * 0.74, y0: y0 + 0.14, y1: belt - 0.26 + nose * 0.4 }], 24, one, 5);
    const zb = type === "van" ? -L * 0.94 : type === "hatch" ? -L * 0.86 : type === "pickup" ? -L * 0.12 : -L * 0.62, zf = type === "van" ? L * 0.72 : L * 0.42, top = HH, rb = zb + (type === "coupe" ? 0.8 : type === "sedan" ? 0.45 : 0.14), rf = zf - (type === "van" ? 0.5 : 0.68);
    loft(g, "glass", [{ z: zb, w: W * 0.8, y0: belt - 0.1, y1: belt + 0.05 }, { z: rb, w: W * 0.82, y0: belt - 0.1, y1: top - 0.08 }, { z: rf, w: W * 0.82, y0: belt - 0.1, y1: top - 0.08 }, { z: zf, w: W * 0.8, y0: belt - 0.1, y1: belt }], 24, () => GLASS, 5); loft(p, "gloss", [{ z: rb - 0.08, w: W * 0.7, y0: top - 0.16, y1: top - 0.07 }, { z: rb + 0.1, w: W * 0.82, y0: top - 0.17, y1: top }, { z: rf - 0.05, w: W * 0.82, y0: top - 0.17, y1: top }, { z: rf + 0.14, w: W * 0.7, y0: top - 0.16, y1: top - 0.08 }], 20, one, 4);
    for (const s of [-1, 1]) for (const [a, q] of [[zf, rf], [zb, rb]]) p.bar("gloss", { x: s * W * 0.84, y: belt - 0.02, z: a }, { x: s * W * 0.8, y: top - 0.1, z: q }, 0.045, WHITE, 5);
    if (type === "van") { g.box("solid", 0, top + 0.06, -0.3, W * 1.3, 0.1, L, 0, hex("#e9dcc8")); for (const s of [-1, 1]) p.box("gloss", s * W * 0.87, (belt + top) / 2 - 0.05, -L * 0.36, 0.05, top - belt - 0.1, L * 0.95, 0, WHITE); }
    if (type === "pickup") { g.box("solid", 0, belt - 0.02, -L * 0.58, W * 1.6, 0.06, L * 0.72, 0, DARK); for (const k of [0, 1, 2]) g.box("solid", (k - 1) * 0.5, belt + 0.25, -L * 0.5 - (k % 2) * 0.3, 0.5, 0.5, 0.6, k * 0.3, [CORAL, AMBER, TEAL][k]); }
  }
  for (const s of [-1, 1]) { g.box("neon", s * W * 0.66, b + (tall ? 0.55 : 0.4), L - 0.03, 0.3, 0.17, 0.1, 0, LAMP); g.box("neon", s * W * 0.7, b + (tall ? 0.6 : 0.5), -L + 0.02, 0.3, 0.14, 0.08, 0, TAIL); for (const z of [-wz, wz]) { arch(g, s * (W + 0.004), b - 0.28 + r, z, r + 0.09, shade(DARK, 1.2)); wheel(g, s * (W - 0.06), b - 0.28 + r, z, r, 0.24, CHROME); } }
  g.box("solid", 0, b + 0.12, L - 0.02, W * 1.6, 0.14, 0.1, 0, CHROME); g.box("solid", 0, b + 0.12, -L + 0.02, W * 1.6, 0.14, 0.1, 0, CHROME);
  return { paint: p, rest: g };
}
export const TRAFFIC_COLORS = ["#ffffff", "#f3e3c5", "#7fd1c7", "#ff8d75", "#5d8df0", "#ffc861", "#b7c4d6", "#e2566b", "#8d6fd1", "#6fb46a", "#33415f", "#ffa9c0"].map((c) => hex(c));

/** Chunky toy-like figure. Arms are separate so waiting passengers can hail. */
export function personModel(p: Passenger): { body: GeoSet; arm: GeoSet; shoulder: V3 } {
  const g = new GeoSet(), a = new GeoSet(), S = hex(p.skin), T = hex(p.top), L = hex(p.legs), H = hex(p.hatCol), k = p.size, v = (x: number, y: number, z: number): V3 => ({ x: x * k, y: y * k, z: z * k });
  const ball = (x: number, y: number, z: number, rx: number, ry: number, rz: number, c: RGB, half = false): void => g.ball("solid", x * k, y * k, z * k, rx * k, ry * k, rz * k, 14, c, half), cyl = (x: number, y: number, z: number, r0: number, r1: number, h: number, c: RGB, n = 12): void => g.cyl("solid", x * k, y * k, z * k, r0 * k, r1 * k, h * k, n, c);
  for (const s of [-1, 1]) { g.bar("solid", v(0.13 * s, 0.08, 0), v(0.13 * s, 0.75, 0), 0.115 * k, L, 8); ball(0.13 * s, 0.07, 0.07, 0.12, 0.08, 0.19, DARK); ball(0.085 * s, 1.72, 0.255, 0.032, 0.045, 0.02, DARK); }
  cyl(0, 0.7, 0, 0.27, 0.31, 0.24, L); cyl(0, 0.9, 0, 0.31, 0.22, 0.52, T); ball(0, 1.42, 0, 0.225, 0.1, 0.2, T); ball(0, 1.68, 0, 0.27, 0.29, 0.27, S); ball(0, 1.66, 0.27, 0.035, 0.04, 0.04, shade(S, 0.85)); g.bar("solid", v(-0.29, 1.36, 0), v(-0.37, 0.88, 0.05), 0.085 * k, T, 7); ball(-0.38, 0.84, 0.05, 0.09, 0.09, 0.09, S);
  switch (p.hat) {
    case "cap": ball(0, 1.76, 0, 0.29, 0.24, 0.29, H, true); g.box("solid", 0, 1.79 * k, 0.33 * k, 0.36 * k, 0.04, 0.24 * k, 0, shade(H, 0.75)); break; case "sun": cyl(0, 1.84, 0, 0.56, 0.5, 0.05, H, 20); ball(0, 1.87, 0, 0.27, 0.22, 0.27, H, true); cyl(0, 1.87, 0, 0.285, 0.28, 0.07, CORAL, 16); break;
    case "beanie": ball(0, 1.75, 0, 0.29, 0.3, 0.29, H, true); ball(0, 2.07, 0, 0.08, 0.08, 0.08, WHITE); break; case "top": cyl(0, 1.87, 0, 0.42, 0.42, 0.04, H, 18); cyl(0, 1.9, 0, 0.26, 0.3, 0.42, H, 16); break;
    case "bun": ball(0, 1.76, -0.03, 0.285, 0.25, 0.28, H, true); ball(0, 2.02, -0.08, 0.14, 0.13, 0.14, H); break; case "hood": ball(0, 1.68, -0.05, 0.31, 0.33, 0.29, H); break; case "helmet": ball(0, 1.72, -0.01, 0.33, 0.32, 0.33, H, true); g.box("glass", 0, 1.74 * k, 0.27 * k, 0.42 * k, 0.14 * k, 0.1 * k, 0, GLASS); break;
    case "beret": ball(0.05, 1.9, 0, 0.33, 0.1, 0.32, H); break; case "crown": for (let q = 0; q < 9; q++) { const an = (q / 9) * 6.28; ball(Math.sin(an) * 0.25, 1.72 + Math.cos(q) * 0.02, Math.cos(an) * 0.2 - 0.07, 0.12, 0.16, 0.12, H); } ball(0, 1.86, -0.03, 0.27, 0.16, 0.26, H, true); break; default: ball(0, 1.76, -0.03, 0.285, 0.22, 0.28, H, true);
  }
  if (p.item === "case") g.box("solid", -0.42 * k, 0.6 * k, 0.08 * k, 0.14, 0.36, 0.5, 0, hex("#a35b36"), hex("#c98b5f")); if (p.item === "parcel") { g.box("solid", 0, 1.08 * k, 0.4 * k, 0.5, 0.36, 0.38, 0, hex("#ffd9a8"), WHITE); g.box("solid", 0, 1.08 * k, 0.4 * k, 0.1, 0.38, 0.4, 0, CORAL); } if (p.item === "guitar") { g.ball("solid", 0.1, 1.0 * k, -0.33, 0.3, 0.36, 0.11, 12, hex("#c9372c")); g.bar("solid", v(0.18, 1.2, -0.33), v(0.42, 2.0, -0.33), 0.05, hex("#7a3f20")); }
  if (p.item === "board") g.ball("solid", -0.55, 1.2 * k, 0, 0.06, 1.25, 0.3, 14, AMBER); if (p.item === "flower") { cyl(-0.4, 0.62, 0.12, 0.14, 0.2, 0.26, CORAL); ball(-0.4, 1.0, 0.12, 0.22, 0.2, 0.22, hex("#6fbf5a")); ball(-0.4, 1.2, 0.14, 0.1, 0.1, 0.1, hex("#ff8fb3")); } if (p.item === "camera") g.box("solid", 0, 1.2 * k, 0.32 * k, 0.24, 0.17, 0.16, 0, DARK, CHROME);
  a.bar("solid", { x: 0, y: 0, z: 0 }, v(0, 0.5, 0.04), 0.085 * k, T, 7); a.ball("solid", 0, 0.55 * k, 0.04 * k, 0.1 * k, 0.1 * k, 0.1 * k, 10, S);
  return { body: g, arm: a, shoulder: v(0.29, 1.36, 0) };
}
/** Three-part walker for instancing: each part takes its own tint. */
export function walkerParts(): { top: GeoSet; skin: GeoSet; legs: GeoSet } {
  const top = new GeoSet(), skin = new GeoSet(), legs = new GeoSet(); top.cyl("solid", 0, 0.88, 0, 0.3, 0.2, 0.55, 8, WHITE); for (const s of [-1, 1]) { top.bar("solid", { x: 0.25 * s, y: 1.36, z: 0 }, { x: 0.36 * s, y: 0.92, z: 0.06 * s }, 0.08, WHITE, 5); legs.bar("solid", { x: 0.12 * s, y: 0.05, z: 0.1 * s }, { x: 0.12 * s, y: 0.92, z: 0 }, 0.11, WHITE, 6); } skin.ball("solid", 0, 1.65, 0, 0.25, 0.27, 0.25, 10, WHITE); legs.ball("solid", 0, 1.74, -0.03, 0.265, 0.21, 0.26, 10, WHITE, true); return { top, skin, legs };
}

export function propModel(kind: PropKind): GeoSet {
  const g = new GeoSet(), TR = hex("#b98a62"), b = (x: number, y: number, z: number, sx: number, sy: number, sz: number, c: RGB, t: RGB = c, yaw = 0, pitch = 0): void => g.box("solid", x, y, z, sx, sy, sz, yaw, c, t, pitch);
  switch (kind) {
    case "lamp": g.cyl("solid", 0, 0, 0, 0.17, 0.12, 0.6, 8, TEAL); g.bar("solid", { x: 0, y: 0.5, z: 0 }, { x: 0, y: 5.4, z: 0 }, 0.075, hex("#2a6f86")); for (let k = 0; k < 5; k++) { const a = (k / 5) * 1.5708, c = ((k + 1) / 5) * 1.5708; g.bar("solid", { x: 0, y: 5.4 + Math.sin(a) * 0.9, z: 1.3 - Math.cos(a) * 1.3 }, { x: 0, y: 5.4 + Math.sin(c) * 0.9, z: 1.3 - Math.cos(c) * 1.3 }, 0.06, hex("#2a6f86")); } g.cyl("solid", 0, 5.95, 1.4, 0.42, 0.12, 0.35, 10, CORAL); g.ball("neon", 0, 5.93, 1.4, 0.26, 0.2, 0.26, 8, hex("#ffeec0", 1.5)); break;
    case "palm": { let p = { x: 0, y: 0, z: 0 }; for (let k = 1; k <= 6; k++) { const n = { x: Math.sin(k * 0.22) * 0.9, y: k * 1.25, z: 0.05 * k * k * 0.3 }; g.bar("solid", p, n, 0.24 - k * 0.018, k % 2 ? TR : shade(TR, 0.85), 7); p = n; } for (let k = 0; k < 9; k++) { const a = (k / 9) * 6.2832, up = k % 2 ? 0.55 : 0.15, c = k % 3 ? hex("#5fb651") : hex("#7ccb5e"); let q = p; for (let t = 1; t <= 4; t++) { const r = t * 0.85, n = { x: p.x + Math.sin(a) * r, y: p.y + up * r - 0.145 * r * r, z: p.z + Math.cos(a) * r }, w = 0.62 * (1 - t / 4.6), w0 = 0.62 * (1 - (t - 1) / 4.6), sx = Math.cos(a), sz = -Math.sin(a); for (const s of [-1, 1]) g.quad("foliage", q, n, { x: n.x + sx * w * s, y: n.y - 0.2 * w, z: n.z + sz * w * s }, { x: q.x + sx * w0 * s, y: q.y - 0.2 * w0, z: q.z + sz * w0 * s }, { x: 0, y: 1, z: 0 }, shade(c, s > 0 ? 1 : 0.85)); q = n; } } for (let k = 0; k < 3; k++) g.ball("solid", p.x + Math.sin(k * 2.1) * 0.25, p.y - 0.2, p.z + Math.cos(k * 2.1) * 0.25, 0.17, 0.17, 0.17, 6, hex("#a35b36")); break; }
    case "tree": g.bar("solid", { x: 0, y: 0, z: 0 }, { x: 0.1, y: 2.4, z: 0 }, 0.17, TR, 7); for (const [x, y, z, r, c] of [[0, 3.6, 0, 1.55, "#6fbf55"], [0.9, 3.1, 0.4, 1.05, "#86cf62"], [-0.8, 3.2, -0.3, 1.1, "#5bab4c"], [0.1, 4.6, -0.2, 1.05, "#94d86c"], [-0.2, 3.0, 0.9, 0.95, "#79c65a"]] as const) g.ball("foliage", x, y, z, r, r * 0.88, r, 9, hex(c)); break;
    case "cypress": g.cyl("solid", 0, 0, 0, 0.16, 0.14, 0.7, 6, TR); g.ball("foliage", 0, 3.3, 0, 0.78, 2.9, 0.78, 9, hex("#4f9a5a")); g.ball("foliage", 0.12, 2.3, 0.1, 0.8, 1.7, 0.8, 8, hex("#62ad62")); break;
    case "pine": g.cyl("solid", 0, 0, 0, 0.22, 0.18, 1.2, 6, TR); for (let k = 0; k < 3; k++) g.cyl("foliage", 0, 1 + k * 1.5, 0, 2 - k * 0.5, 0.15, 2.4, 9, hex(["#4a9460", "#58a56a", "#6db877"][k])); break;
    case "bench": b(0, 0.45, 0, 1.8, 0.08, 0.5, hex("#d8a270")); b(0, 0.8, -0.26, 1.8, 0.4, 0.07, hex("#d8a270")); for (const s of [-0.7, 0.7]) b(s, 0.22, 0, 0.1, 0.44, 0.5, TEAL); break;
    case "planter": g.cyl("solid", 0, 0, 0, 0.42, 0.55, 0.62, 10, CORAL); g.ball("foliage", 0, 0.8, 0, 0.6, 0.45, 0.6, 9, hex("#6fbf5a")); for (let k = 0; k < 6; k++) g.ball("solid", Math.sin(k * 1.05) * 0.4, 1.02 + (k % 2) * 0.12, Math.cos(k * 1.05) * 0.4, 0.12, 0.12, 0.12, 6, k % 2 ? hex("#ff8fb3") : AMBER); break;
    case "cone": b(0, 0.04, 0, 0.55, 0.08, 0.55, DARK); g.cyl("solid", 0, 0.08, 0, 0.22, 0.14, 0.3, 10, CORAL); g.cyl("solid", 0, 0.38, 0, 0.14, 0.09, 0.18, 10, WHITE); g.cyl("solid", 0, 0.56, 0, 0.09, 0.03, 0.2, 10, CORAL); break;
    case "crate": b(0, 0.42, 0, 0.84, 0.84, 0.84, hex("#d8a270"), hex("#e8bd8a")); for (const s of [-1, 1]) { b(s * 0.43, 0.42, 0, 0.05, 0.12, 0.9, hex("#a87b53")); b(0, 0.42, s * 0.43, 0.9, 0.12, 0.05, hex("#a87b53")); } break;
    case "barrel": g.cyl("solid", 0, 0, 0, 0.36, 0.42, 0.5, 12, TEAL); g.cyl("solid", 0, 0.5, 0, 0.42, 0.36, 0.5, 12, TEAL); g.cyl("solid", 0, 0.45, 0, 0.44, 0.44, 0.1, 12, WHITE); break;
    case "umbrella": g.bar("solid", { x: 0, y: 0, z: 0 }, { x: 0, y: 2.4, z: 0 }, 0.05, WHITE); for (let k = 0; k < 8; k++) { const a = (k / 8) * 6.2832, c = ((k + 1) / 8) * 6.2832, m = (a + c) / 2; g.tri("foliage", { x: 0, y: 2.75, z: 0 }, { x: Math.sin(a) * 1.5, y: 2.15, z: Math.cos(a) * 1.5 }, { x: Math.sin(c) * 1.5, y: 2.15, z: Math.cos(c) * 1.5 }, normV({ x: Math.sin(m), y: 2, z: Math.cos(m) }), normV({ x: Math.sin(m), y: 2, z: Math.cos(m) }), normV({ x: Math.sin(m), y: 2, z: Math.cos(m) }), [0, 0], [0, 0], [0, 0], k % 2 ? WHITE : CORAL); } g.cyl("solid", 0, 0.7, 0, 0.55, 0.55, 0.06, 12, WHITE); for (const s of [-1, 1]) g.cyl("solid", s * 0.85, 0, 0.2, 0.2, 0.22, 0.45, 8, TEAL); break;
    case "stall": b(0, 0.5, 0, 2.6, 1, 1.1, hex("#c98b5f"), hex("#ffe2b8")); for (const x of [-1.25, 1.25]) g.bar("solid", { x, y: 0, z: 0.5 }, { x, y: 2.5, z: 0.5 }, 0.05, WHITE); for (let k = 0; k < 6; k++) g.quad("foliage", { x: -1.4 + k * 0.467, y: 2.75, z: -0.7 }, { x: -0.933 + k * 0.467, y: 2.75, z: -0.7 }, { x: -0.933 + k * 0.467, y: 2.3, z: 1 }, { x: -1.4 + k * 0.467, y: 2.3, z: 1 }, { x: 0, y: 1, z: 0.25 }, k % 2 ? WHITE : TEAL); for (let k = 0; k < 14; k++) g.ball("solid", -1.1 + (k % 7) * 0.37, 1.1, k < 7 ? -0.2 : 0.25, 0.15, 0.14, 0.15, 6, [CORAL, AMBER, hex("#7bc950"), hex("#c65bd0")][(k * 3) % 4]); break;
    case "bin": g.cyl("solid", 0, 0, 0, 0.28, 0.32, 0.85, 10, TEAL); g.cyl("solid", 0, 0.85, 0, 0.35, 0.2, 0.16, 10, DARK); break;
    case "lantern": g.ball("neon", 0, 0, 0, 0.42, 0.5, 0.42, 10, hex("#ff7a4d", 1.6)); g.cyl("solid", 0, 0.42, 0, 0.2, 0.2, 0.1, 8, DARK); break;
    case "sign": g.bar("solid", { x: 0, y: 0, z: 0 }, { x: 0, y: 3, z: 0 }, 0.06, DARK); b(0, 2.5, 0.05, 1, 1.3, 0.14, DARK); g.box("neon", 0, 2.5, 0.14, 0.8, 1.1, 0.04, 0, hex("#ff3fa4", 1.3)); g.box("neon", 0, 2.6, 0.18, 0.5, 0.2, 0.03, 0, hex("#27f0c8", 1.5)); break;
    case "buoy": g.ball("solid", 0, 0.42, 0, 0.45, 0.42, 0.45, 10, CORAL); g.cyl("solid", 0, 0.75, 0, 0.14, 0.08, 0.6, 8, WHITE); break;
    case "flag": g.bar("solid", { x: 0, y: 0, z: 0 }, { x: 0, y: 6, z: 0 }, 0.05, CHROME); for (let k = 0; k < 4; k++) g.quad("foliage", { x: 0.05 + k * 0.4, y: 5.8, z: Math.sin(k) * 0.12 }, { x: 0.45 + k * 0.4, y: 5.8, z: Math.sin(k + 1) * 0.12 }, { x: 0.45 + k * 0.4, y: 4.6, z: Math.sin(k + 1) * 0.12 }, { x: 0.05 + k * 0.4, y: 4.6, z: Math.sin(k) * 0.12 }, { x: 0, y: 0, z: 1 }, k % 2 ? WHITE : CORAL); break;
  }
  return g;
}
