import type { Solid, Surface } from '../sim/collision';
import type { V3 } from '../sim/math';

/** Texture-array layers. Penetrable surfaces own a dedicated look: composite (hazard ticks), crate, glass, foliage. */
export const MAT = {
  concrete: 0, floor: 1, panel: 2, container: 3, metal: 4, asphalt: 5, composite: 6, tile: 7,
  crate: 8, ceramic: 9, soil: 10, light: 11, paint: 12, grate: 13, glass: 14, leaf: 15,
} as const;

type RGB = [number, number, number];
interface Opt {
  mat?: number; tint?: RGB; emit?: RGB; surface?: Surface; yaw?: number; bevel?: boolean; deco?: boolean; hidden?: boolean; uvRot?: boolean;
}
type Hole = [from: number, to: number, y0: number, y1: number];

export interface Zone { name: string; short: string; x0: number; x1: number; z0: number; z1: number; y0?: number; y1?: number }
export interface Sign { x: number; y: number; z: number; yaw: number; w: number; h: number; text: string; color: string; bg?: string; style?: 'big' | 'plate' | 'floor' }
export interface Lamp { x: number; y: number; z: number; hx: number; hy: number; hz: number; color: RGB }

export const WORLD = { x0: -36, x1: 36, z0: -36, z1: 36 };

export interface MapData {
  name: string;
  solids: Solid[];
  zones: Zone[];
  signs: Sign[];
  vaults: { id: 'A' | 'B'; x0: number; x1: number; z0: number; z1: number; y: number }[];
  spawns: { attack: V3[]; defend: V3[] };
  buyZones: { attack: Zone; defend: Zone };
}

const PALE: RGB = [1, 1, 1];
const WARM: RGB = [1.0, 0.96, 0.9];
const DARK: RGB = [0.62, 0.64, 0.7];
export const LIGHT = {
  white: [7, 7.4, 8] as RGB, warm: [9, 6.2, 3.4] as RGB, magenta: [7.5, 0.9, 4.6] as RGB,
  grow: [6.2, 2.6, 6.8] as RGB, amber: [9, 4.2, 0.7] as RGB, cyan: [0.9, 5.2, 6.8] as RGB,
};

export function buildAnnex(): MapData {
  const S: Solid[] = [];
  const signs: Sign[] = [];

  const box = (x0: number, x1: number, y0: number, y1: number, z0: number, z1: number, o: Opt = {}): Solid => {
    const yaw = o.yaw ?? 0;
    const s: Solid = {
      kind: 'box', x: (x0 + x1) / 2, y: (y0 + y1) / 2, z: (z0 + z1) / 2,
      hx: Math.abs(x1 - x0) / 2, hy: Math.abs(y1 - y0) / 2, hz: Math.abs(z1 - z0) / 2,
      yaw, sin: Math.sin(yaw), cos: Math.cos(yaw), surface: o.surface ?? 'hard',
      mat: o.mat ?? MAT.concrete, tint: o.tint ?? PALE, emit: o.emit, bevel: o.bevel ?? false, deco: o.deco ?? false, hidden: o.hidden ?? false, uvRot: o.uvRot ?? false,
    };
    S.push(s); return s;
  };
  /** centre + size prop, bevelled */
  const prop = (x: number, y0: number, z: number, w: number, h: number, d: number, o: Opt = {}) =>
    box(x - w / 2, x + w / 2, y0, y0 + h, z - d / 2, z + d / 2, { bevel: true, ...o });
  const cyl = (x: number, y0: number, z: number, r: number, h: number, o: Opt = {}): Solid => {
    const s = box(x - r, x + r, y0, y0 + h, z - r, z + r, { bevel: true, ...o });
    s.kind = 'cyl'; s.hz = r; return s;
  };
  const wall = (axis: 'x' | 'z', at: number, a: number, b: number, h: number, holes: Hole[] = [], o: Opt & { y0?: number; t?: number; frame?: boolean } = {}) => {
    const t = (o.t ?? 0.4) / 2, base = o.y0 ?? 0;
    const put = (s: number, e: number, y0: number, y1: number, oo: Opt = o) => {
      if (e - s < 0.01 || y1 - y0 < 0.01) return;
      if (axis === 'x') box(s, e, y0, y1, at - t, at + t, oo); else box(at - t, at + t, y0, y1, s, e, oo);
    };
    let cur = a;
    for (const [s, e, y0, y1] of [...holes].sort((p, q) => p[0] - q[0])) {
      put(cur, s, base, h);
      put(s, e, base, y0);
      put(s, e, y1, h);
      if (o.frame !== false && y1 - y0 > 1.8) {
        const f: Opt = { mat: MAT.paint, tint: [0.16, 0.17, 0.2], deco: true };
        const T = t + 0.035;
        const fr = (p: number, q: number, yy0: number, yy1: number) => axis === 'x' ? box(p, q, yy0, yy1, at - T, at + T, f) : box(at - T, at + T, yy0, yy1, p, q, f);
        fr(s - 0.16, s + 0.012, y0, y1 + 0.16); fr(e - 0.012, e + 0.16, y0, y1 + 0.16); fr(s + 0.012, e - 0.012, y1 - 0.012, y1 + 0.16);
      }
      cur = e;
    }
    put(cur, b, base, h);
  };
  const floor = (x0: number, x1: number, z0: number, z1: number, mat: number, tint: RGB = PALE, y = 0) => box(x0, x1, y - 0.4, y, z0, z1, { mat, tint });
  const roof = (x0: number, x1: number, z0: number, z1: number, y: number, o: Opt = {}) => box(x0, x1, y, y + 0.3, z0, z1, { mat: MAT.panel, tint: DARK, ...o });
  /** roof with glazed openings along x or z */
  const skyRoof = (x0: number, x1: number, z0: number, z1: number, y: number, axis: 'x' | 'z', strips: [number, number][], inset: number, o: Opt = {}) => {
    const u0 = axis === 'x' ? z0 : x0, u1 = axis === 'x' ? z1 : x1;
    const v0 = axis === 'x' ? x0 : z0, v1 = axis === 'x' ? x1 : z1;
    const slab = (a: number, b: number, c: number, d: number, oo: Opt = o) => axis === 'x' ? roof(c, d, a, b, y, oo) : roof(a, b, c, d, y, oo);
    let cur = u0;
    for (const [a, b] of strips) {
      slab(cur, a, v0, v1); slab(a, b, v0, v0 + inset); slab(a, b, v1 - inset, v1);
      slab(a, b, v0 + inset, v1 - inset, { mat: MAT.glass, surface: 'glass' });
      // mullions
      const n = Math.max(1, Math.round((v1 - v0 - inset * 2) / 2.4));
      for (let i = 1; i < n; i++) {
        const c = v0 + inset + ((v1 - v0 - inset * 2) * i) / n;
        slab(a, b, c - 0.06, c + 0.06, { mat: MAT.paint, tint: [0.85, 0.87, 0.9], surface: 'metal' });
      }
      cur = b;
    }
    slab(cur, u1, v0, v1);
  };
  const lamp = (x0: number, x1: number, y0: number, y1: number, z0: number, z1: number, c: RGB) =>
    box(x0, x1, y0, y1, z0, z1, { mat: MAT.light, emit: c, deco: true });
  const stairs = (axis: 'x' | 'z', dir: 1 | -1, start: number, a: number, b: number, y0: number, n: number, rise: number, run: number, o: Opt = {}) => {
    for (let i = 0; i < n; i++) {
      const s = start + dir * i * run, e = start + dir * (i + 1) * run, y = y0 + (i + 1) * rise;
      const oo: Opt = { mat: MAT.floor, tint: [0.86, 0.88, 0.92], ...o };
      if (axis === 'z') { box(a, b, y0, y, Math.min(s, e), Math.max(s, e), oo); box(a, b, y - 0.035, y + 0.004, dir > 0 ? s - 0.02 : s - 0.05, dir > 0 ? s + 0.05 : s + 0.02, { mat: MAT.paint, tint: [0.95, 0.62, 0.12], deco: true }); }
      else box(Math.min(s, e), Math.max(s, e), y0, y, a, b, oo);
    }
  };
  const rail = (axis: 'x' | 'z', at: number, a: number, b: number, y: number) => {
    const o: Opt = { mat: MAT.paint, tint: [0.92, 0.66, 0.2], surface: 'rail' };
    const bar = (p: number, q: number, y0: number, y1: number, t = 0.03) => axis === 'x' ? box(p, q, y0, y1, at - t, at + t, o) : box(at - t, at + t, y0, y1, p, q, o);
    bar(a, b, y + 1.0, y + 1.06); bar(a, b, y + 0.52, y + 0.56, 0.02);
    const n = Math.max(1, Math.round((b - a) / 1.6));
    for (let i = 0; i <= n; i++) { const c = a + 0.03 + ((b - a - 0.06) * i) / n; bar(c - 0.03, c + 0.03, y, y + 1.0); }
  };
  const crate = (x: number, z: number, w: number, h: number, d: number, o: Opt = {}, y0 = 0) => prop(x, y0, z, w, h, d, { mat: MAT.crate, surface: 'crate', tint: [0.93, 0.86, 0.72], ...o });
  const planter = (x0: number, x1: number, z0: number, z1: number) => {
    box(x0, x1, 0, 0.82, z0, z1, { mat: MAT.ceramic, bevel: true, tint: [0.96, 0.98, 1] });
    box(x0 + 0.1, x1 - 0.1, 0.82, 0.85, z0 + 0.1, z1 - 0.1, { mat: MAT.soil, deco: true });
    box(x0 + 0.06, x1 - 0.06, 0.85, 1.72, z0 + 0.06, z1 - 0.06, { mat: MAT.leaf, surface: 'foliage', hidden: true });
    const long = z1 - z0 > x1 - x0;
    const cx = (x0 + x1) / 2, cz = (z0 + z1) / 2;
    if (long) lamp(cx - 0.07, cx + 0.07, 3.05, 3.12, z0 + 0.3, z1 - 0.3, LIGHT.grow); else lamp(x0 + 0.3, x1 - 0.3, 3.05, 3.12, cz - 0.07, cz + 0.07, LIGHT.grow);
    // hangers
    const hang = (hx: number, hz: number) => box(hx - 0.015, hx + 0.015, 3.12, 4.6, hz - 0.015, hz + 0.015, { mat: MAT.paint, tint: [0.3, 0.32, 0.35], deco: true });
    if (long) { hang(cx, z0 + 0.6); hang(cx, z1 - 0.6); } else { hang(x0 + 0.6, cz); hang(x1 - 0.6, cz); }
  };
  const conduit = (axis: 'x' | 'z', at: number, y: number, a: number, b: number, glow = true) => {
    const o: Opt = { mat: MAT.paint, tint: [0.2, 0.21, 0.25] };
    const q = (p: number, r: number, y0: number, y1: number, t: number, oo: Opt) => axis === 'x' ? box(p, r, y0, y1, at - t, at + t, oo) : box(at - t, at + t, y0, y1, p, r, oo);
    q(a, b, y, y + 0.22, 0.16, o);
    if (glow) q(a + 0.1, b - 0.1, y - 0.018, y, 0.05, { mat: MAT.light, emit: LIGHT.magenta, deco: true });
  };
  const rack = (x: number, z: number, along: 'x' | 'z', len: number, h = 2.3) => {
    const w = along === 'x' ? len : 0.8, d = along === 'x' ? 0.8 : len;
    prop(x, 0, z, w, h, d, { mat: MAT.panel, tint: [0.42, 0.45, 0.52], surface: 'metal' });
    const n = Math.round(len / 0.8);
    for (let i = 0; i < n; i++) {
      const c = -len / 2 + (len * (i + 0.5)) / n;
      const col = i % 3 === 1 ? LIGHT.magenta : LIGHT.cyan;
      const e: RGB = [col[0] * 0.35, col[1] * 0.35, col[2] * 0.35];
      for (const s of [-1, 1]) {
        if (along === 'x') lamp(x + c - 0.02, x + c + 0.02, 0.35, h - 0.35, z + s * 0.4 - 0.012, z + s * 0.4 + 0.012, e);
        else lamp(x + s * 0.4 - 0.012, x + s * 0.4 + 0.012, 0.35, h - 0.35, z + c - 0.02, z + c + 0.02, e);
      }
    }
  };
  const turbine = (x: number, z: number, r: number, h: number) => {
    cyl(x, 0, z, r + 0.18, 0.45, { mat: MAT.paint, tint: [0.18, 0.2, 0.24] });
    cyl(x, 0.45, z, r, h, { mat: MAT.metal, tint: [0.78, 0.82, 0.88] });
    for (const y of [1.3, 2.75, 4.2]) if (y < h) {
      cyl(x, y, z, r + 0.03, 0.09, { mat: MAT.light, emit: [LIGHT.magenta[0] * 0.8, LIGHT.magenta[1] * 0.8, LIGHT.magenta[2] * 0.8], deco: true, bevel: false });
      cyl(x, y - 0.12, z, r + 0.035, 0.12, { mat: MAT.paint, tint: [0.16, 0.17, 0.2], deco: true, bevel: false });
      cyl(x, y + 0.09, z, r + 0.035, 0.12, { mat: MAT.paint, tint: [0.16, 0.17, 0.2], deco: true, bevel: false });
    }
    cyl(x, 0.45 + h, z, r + 0.12, 0.3, { mat: MAT.paint, tint: [0.2, 0.22, 0.26] });
    cyl(x, 0.75 + h, z, r * 0.45, 9.0 - 0.75 - h, { mat: MAT.paint, tint: [0.75, 0.77, 0.8] });
  };
  const pillar = (x: number, z: number, h: number, w = 0.7) => {
    prop(x, 0, z, w, h, w, { mat: MAT.concrete });
    prop(x, 0, z, w + 0.07, 0.35, w + 0.07, { mat: MAT.paint, tint: [0.95, 0.62, 0.12], deco: true });
  };
  const sign = (x: number, y: number, z: number, yaw: number, text: string, w = 2.4, h = 0.6, style: Sign['style'] = 'plate', color = '#f3f6f7', bg = '#1b2027') => signs.push({ x, y, z, yaw, w, h, text, color, bg, style });

  // ---------------------------------------------------------------- outer shell
  const BLUFF: Opt = { mat: MAT.concrete, tint: WARM };
  wall('x', -36.2, -36.4, 36.4, 6.5, [], BLUFF);
  wall('x', 36.2, -36.4, 36.4, 7, [], BLUFF);
  wall('z', -36.2, -36, 36, 6.5, [], BLUFF);
  wall('z', 36.2, -36, 36, 6.5, [], BLUFF);

  // ---------------------------------------------------------------- YARD (Intrusion spawn, open air)
  floor(-14, 14, -36, -18, MAT.asphalt);
  wall('z', -14, -36, -18.2, 5.2, [[-29, -24.4, 0, 4]], { mat: MAT.concrete });
  wall('z', 14, -36, -18.2, 5.2, [[-30, -25.4, 0, 4]], { mat: MAT.concrete });
  wall('x', -18, -14.2, 14.2, 8.4, [[-8, -3.5, 0, 3.2]], { mat: MAT.concrete });
  box(-14.2, 14.2, 8.4, 8.7, -18.4, -17.6, { mat: MAT.paint, tint: [0.2, 0.22, 0.26] });
  // dark plinth and conduit across the facade
  conduit('x', -18.36, 4.1, -14, 14);
  // containers
  const CYANC: RGB = [0.16, 0.42, 0.5], RUST: RGB = [0.72, 0.36, 0.16], BONE: RGB = [0.82, 0.82, 0.78], NAVY: RGB = [0.2, 0.26, 0.38];
  prop(-1.2, 0, -25.3, 6.1, 2.6, 2.44, { mat: MAT.container, tint: RUST, surface: 'metal' });
  prop(9.6, 0, -21, 6.1, 2.6, 2.44, { mat: MAT.container, tint: CYANC, surface: 'metal' });
  prop(9.2, 2.6, -21, 6.1, 2.6, 2.44, { mat: MAT.container, tint: BONE, surface: 'metal', yaw: 0.06 });
  prop(-11.6, 0, -33.4, 2.44, 2.6, 4.6, { mat: MAT.container, tint: NAVY, surface: 'metal' });
  prop(11.4, 0, -33.4, 4.6, 2.6, 2.44, { mat: MAT.container, tint: BONE, surface: 'metal' });
  crate(-10.6, -20.2, 1.3, 1.25, 1.3); crate(-12, -20.3, 1.2, 1.2, 1.2, { yaw: 0.2 }); crate(-11.3, -20.25, 1.1, 1.0, 1.1, { yaw: -0.3 }, 1.25);
  crate(4.2, -20.4, 1.4, 1.1, 1.4); crate(6, -30.6, 1.2, 1.1, 1.2, { yaw: 0.5 });
  // gantry crane over the yard
  for (const x of [-13.4, 13.4]) for (const z of [-31.5, -22.6]) prop(x, 0, z, 0.35, 5.8, 0.35, { mat: MAT.paint, tint: [0.92, 0.6, 0.14], surface: 'metal' });
  for (const z of [-31.5, -22.6]) prop(0, 5.8, z, 27.4, 0.55, 0.4, { mat: MAT.paint, tint: [0.92, 0.6, 0.14] });
  prop(3.4, 5.65, -27, 1.1, 0.5, 9.3, { mat: MAT.paint, tint: [0.25, 0.27, 0.3] });
  lamp(3.1, 3.7, 5.6, 5.65, -29, -25, LIGHT.white);
  for (const x of [-7.5, 7.5]) { lamp(x - 0.9, x + 0.9, 5.7, 5.78, -35.98, -35.9, LIGHT.warm); }

  // ---------------------------------------------------------------- DOCK (west, open air)
  floor(-36, -14, -36, -20, MAT.asphalt, [0.95, 0.96, 1]);
  wall('x', -20, -36, -14.2, 6.6, [[-31, -26, 0, 3.4]], { mat: MAT.concrete });
  conduit('x', -20.36, 3.9, -36, -14);
  crate(-24.5, -21.2, 1.5, 1.4, 1.5); crate(-22.8, -21.3, 1.4, 1.1, 1.4, { yaw: 0.15 });
  prop(-33.6, 0, -27.5, 2.44, 2.6, 6.1, { mat: MAT.container, tint: CYANC, surface: 'metal' });
  prop(-19.5, 0, -33.2, 6.1, 2.6, 2.44, { mat: MAT.container, tint: RUST, surface: 'metal' });
  prop(-26, 0, -34.6, 3.2, 1.1, 1.6, { mat: MAT.paint, tint: [0.6, 0.63, 0.66], surface: 'metal' });
  prop(-34.8, 0, -21.6, 1.8, 1.9, 1.8, { mat: MAT.metal, tint: [0.6, 0.64, 0.7], surface: 'metal' });

  // ---------------------------------------------------------------- CONDUIT hall -> A main
  floor(-32, -24, -20, 2, MAT.floor);
  wall('z', -32.2, -20, 2, 6.6, [], { mat: MAT.concrete });
  wall('z', -24, -19.8, 1.8, 6.6, [[-12.4, -9.4, 0, 2.6]], { mat: MAT.concrete });
  skyRoof(-32, -24, -19.8, 1.8, 4.4, 'z', [[-29.2, -26.8]], 1.2);
  conduit('z', -31.7, 3.5, -19.6, 1.6); conduit('z', -31.7, 3.05, -19.6, 1.6, false);
  conduit('z', -24.45, 3.6, -19.6, 1.6);
  box(-32, -31.93, 0, 1.15, -19.8, 1.8, { mat: MAT.panel, tint: [0.5, 0.53, 0.6] });
  pillar(-29.6, -9.6, 4.4, 0.8);
  crate(-25.2, -3.6, 1.4, 1.35, 1.4); crate(-25.1, -5, 1.1, 0.9, 1.1, { yaw: 0.12 });
  crate(-31, -14.4, 1.4, 1.2, 1.4);
  prop(-31.3, 0, -2.2, 1.0, 2.1, 2.2, { mat: MAT.metal, tint: [0.62, 0.66, 0.72], surface: 'metal' });
  for (const z of [-16, -8, 0]) lamp(-25.6, -25.45, 4.32, 4.4, z - 1, z + 1, LIGHT.white);

  // ---------------------------------------------------------------- LOFT -> gantry
  floor(-24, -14, -16, 2, MAT.tile);
  wall('x', -16, -23.8, -14, 7.4, [], { mat: MAT.concrete });
  wall('z', -14, -16.2, 1.8, 9.2, [], { mat: MAT.concrete });
  roof(-24, -14, -16, 1.8, 7.0);
  stairs('z', 1, -11, -17.6, -15, 0, 16, 0.2, 0.4);
  box(-20, -14.2, 0, 3.2, -4.6, 1.8, { mat: MAT.concrete });
  box(-15, -14.2, 0, 3.2, -11, -4.6, { mat: MAT.panel, tint: DARK });
  rail('z', -20, -4.6, 1.8, 3.2); rail('x', -4.6, -20, -17.7, 3.2);
  rail('z', -17.65, -11, -10.2, 0);
  crate(-21, -14.6, 1.4, 1.3, 1.4); crate(-22.6, -14.7, 1.2, 1.1, 1.2, { yaw: 0.25 });
  crate(-22.9, -0.2, 1.3, 1.2, 1.3);
  crate(-15.2, 0.3, 1.1, 1.1, 1.1, {}, 3.2);
  lamp(-22.4, -21.6, 6.92, 7, -8, -2, LIGHT.white); lamp(-16.8, -15.8, 6.92, 7, -9, -1, LIGHT.warm);
  conduit('x', -15.6, 4.8, -23.8, -14.2);

  // ---------------------------------------------------------------- VAULT A: turbine hall
  floor(-36, -14, 2, 24, MAT.floor);
  wall('x', 2, -36, -24, 9.2, [[-30, -26.4, 0, 3]], { mat: MAT.concrete });
  wall('x', 2, -20, -14, 9.2, [[-19.4, -17, 3.2, 5.6]], { mat: MAT.concrete });
  box(-24, -20, 2.7, 9.2, 1.8, 2.2, { mat: MAT.concrete });
  box(-24, -20, 0, 2.7, 1.9, 2.1, { mat: MAT.composite, surface: 'thin' }); // service wall, wallbang from Loft
  wall('z', -14, 2.2, 23.8, 9.2, [[5, 8, 0, 2.6]], { mat: MAT.concrete });
  wall('x', 24, -36, -14, 9.2, [[-35.4, -33, 0, 2.6], [-20, -16.8, 0, 2.6]], { mat: MAT.concrete });
  skyRoof(-36, -14.2, 2.2, 23.8, 9.0, 'x', [[4.6, 7.6], [11.4, 14.6], [18.4, 21.2]], 2.0);
  // gantry
  const deckO: Opt = { mat: MAT.grate, surface: 'metal', tint: [0.7, 0.73, 0.78] };
  box(-20, -14.2, 3.0, 3.2, 2.2, 4.6, deckO); box(-16.6, -14.2, 3.0, 3.2, 4.6, 15, deckO);
  rail('z', -20, 2.2, 4.6, 3.2); rail('x', 4.6, -20, -16.6, 3.2); rail('z', -16.6, 4.6, 15, 3.2);
  stairs('z', -1, 21.4, -16.6, -14.2, 0, 16, 0.2, 0.4, { mat: MAT.grate, tint: [0.75, 0.78, 0.82] });
  for (const z of [4.4, 9.6, 14.8]) box(-16.55, -16.3, 0, 3.0, z - 0.12, z + 0.12, { mat: MAT.paint, tint: [0.25, 0.27, 0.32], surface: 'metal' });
  // machinery and cover
  turbine(-31.2, 13.6, 1.5, 5); turbine(-23.4, 6.6, 1.4, 5); turbine(-24.6, 21, 1.4, 5);
  crate(-24.4, 13.6, 2.2, 1.35, 1.4); crate(-22.6, 14.1, 1.2, 1.0, 1.2, { yaw: 0.35 });
  crate(-28.6, 17.4, 1.4, 1.4, 1.4); crate(-20.6, 9.4, 1.4, 1.4, 1.4); crate(-20.6, 9.4, 1.0, 0.8, 1.0, { yaw: 0.3 }, 1.4);
  prop(-27.4, 0, 9.0, 1.9, 1.05, 0.9, { mat: MAT.paint, tint: [0.74, 0.77, 0.8], surface: 'metal' });
  prop(-27.4, 1.05, 9.0, 1.5, 0.04, 0.6, { mat: MAT.light, emit: [0.5, 2.6, 3.4], deco: true });
  box(-20.1, -19.9, 0, 2.6, 15.6, 20.4, { mat: MAT.composite, surface: 'thin' }); // free-standing service wall
  prop(-20, 0, 15.5, 0.34, 2.75, 0.2, { mat: MAT.paint, tint: [0.2, 0.22, 0.26], surface: 'metal' }); prop(-20, 0, 20.5, 0.34, 2.75, 0.2, { mat: MAT.paint, tint: [0.2, 0.22, 0.26], surface: 'metal' });
  rack(-32.4, 19.6, 'z', 6.4); rack(-34.9, 7.2, 'z', 4.8);
  conduit('x', 2.36, 6.6, -36, -14.2); conduit('x', 23.64, 6.6, -36, -14.2); conduit('z', -35.7, 6.6, 2.4, 23.6);
  box(-35.98, -35.9, 0, 1.6, 2.2, 23.8, { mat: MAT.panel, tint: [0.55, 0.58, 0.66] });
  for (const z of [9.6, 16.5]) for (const x of [-31, -21]) lamp(x - 1.6, x + 1.6, 8.9, 9.0, z - 0.12, z + 0.12, LIGHT.white);
  lamp(-19.6, -17.2, 2.75, 2.82, 23.72, 23.79, LIGHT.warm); lamp(-29.4, -27, 3.2, 3.28, 2.21, 2.28, LIGHT.amber);
  box(-28, -20, 0, 0.012, 9.92, 10, { mat: MAT.paint, tint: [0.95, 0.6, 0.12], deco: true }); box(-28, -20, 0, 0.012, 17, 17.08, { mat: MAT.paint, tint: [0.95, 0.6, 0.12], deco: true });
  box(-28.08, -28, 0, 0.012, 9.92, 17.08, { mat: MAT.paint, tint: [0.95, 0.6, 0.12], deco: true }); box(-20, -19.92, 0, 0.012, 9.92, 17.08, { mat: MAT.paint, tint: [0.95, 0.6, 0.12], deco: true });

  // ---------------------------------------------------------------- RELAY (A <-> mid)
  floor(-14, -9, 4.4, 8.6, MAT.tile);
  wall('x', 4.2, -13.8, -9.2, 3.6, [], { mat: MAT.panel, tint: DARK }); wall('x', 8.8, -13.8, -9.2, 3.6, [], { mat: MAT.panel, tint: DARK });
  roof(-13.8, -9.2, 4.2, 8.8, 3.0);
  conduit('x', 8.4, 2.6, -13.7, -9.3); lamp(-11.8, -11.2, 2.93, 3.0, 5.6, 7.4, LIGHT.white);

  // ---------------------------------------------------------------- RAMP (yard -> mid)
  floor(-8, -3.5, -18, -6, MAT.floor);
  wall('z', -8.2, -17.8, -6.2, 3.8, [], { mat: MAT.concrete }); wall('z', -3.3, -17.8, -6.2, 3.8, [], { mat: MAT.concrete });
  roof(-8, -3.5, -17.8, -6.2, 3.4);
  conduit('z', -7.75, 2.7, -17.6, -6.4);
  for (const z of [-15, -11, -7.6]) lamp(-6.6, -4.9, 3.33, 3.4, z - 0.1, z + 0.1, LIGHT.warm);
  crate(-4.3, -11.6, 1.1, 1.15, 1.3);

  // ---------------------------------------------------------------- MID: calibration chamber
  floor(-9, 9, -6, 8.6, MAT.floor, [0.94, 0.95, 0.98]);
  wall('x', -6, -9.2, 9.2, 8.4, [[-7.6, -3.9, 0, 3]], { mat: MAT.concrete });
  wall('z', -9, -5.8, 12.8, 8.4, [[5, 8, 0, 2.6]], { mat: MAT.concrete });
  wall('z', 9, -5.8, 12.8, 8.4, [[1, 4, 0, 2.6]], { mat: MAT.concrete });
  wall('x', 13, -9.2, 9.2, 8.4, [[3.2, 6.8, 1.6, 4.3]], { mat: MAT.concrete });
  skyRoof(-9.2, 9.2, -6.2, 13.2, 8.2, 'x', [[-2.5, 1], [5.5, 9]], 3);
  box(-8.8, 8.8, 0, 1.6, 8.6, 12.8, { mat: MAT.concrete, tint: [0.92, 0.93, 0.96] });
  stairs('z', 1, 5.4, 3.4, 6.2, 0, 8, 0.2, 0.4); stairs('z', 1, 5.4, -6.2, -3.4, 0, 8, 0.2, 0.4);
  for (const [a, b] of [[-8.8, -6.4], [-3.2, 3.2], [6.4, 8.8]]) { box(a, b, 1.6, 2.5, 8.6, 8.85, { mat: MAT.concrete }); box(a, b, 2.5, 2.54, 8.57, 8.88, { mat: MAT.paint, tint: [0.2, 0.22, 0.26], deco: true }); }
  // core
  cyl(0, 0, 3.4, 2.0, 0.5, { mat: MAT.paint, tint: [0.2, 0.22, 0.26] });
  cyl(0, 0.5, 3.4, 1.7, 3.4, { mat: MAT.metal, tint: [0.86, 0.88, 0.92] });
  cyl(0, 3.9, 3.4, 2.1, 0.35, { mat: MAT.paint, tint: [0.2, 0.22, 0.26] });
  for (const y of [1.1, 3.4]) cyl(0, y, 3.4, 1.735, 0.1, { mat: MAT.light, emit: LIGHT.magenta, deco: true, bevel: false });
  cyl(0, 4.25, 3.4, 0.55, 3.95, { mat: MAT.paint, tint: [0.75, 0.78, 0.82] });
  crate(-6.6, 0.4, 1.5, 1.3, 1.5); crate(6.4, -3.2, 1.5, 1.35, 1.5); crate(7.7, -3.5, 1.1, 1.0, 1.1, { yaw: 0.2 });
  prop(2.6, 0, -3.4, 2.6, 1.1, 0.7, { mat: MAT.concrete });
  crate(-1.9, 11.6, 1.3, 1.2, 1.3, {}, 1.6);
  conduit('z', -8.64, 5.2, -5.6, 12.6); conduit('z', 8.64, 5.2, -5.6, 12.6); conduit('x', 12.64, 5.2, -8.6, 8.6);
  for (const x of [-6, 6]) lamp(x - 0.12, x + 0.12, 8.1, 8.2, -4, 11, LIGHT.white);
  lamp(3.8, 6.2, 4.5, 4.58, 12.72, 12.79, LIGHT.warm);

  // ---------------------------------------------------------------- LAB (B <-> mid)
  floor(9, 14, 0.4, 4.6, MAT.tile);
  wall('x', 0.2, 9.2, 13.8, 3.6, [], { mat: MAT.panel, tint: DARK }); wall('x', 4.8, 9.2, 13.8, 3.6, [], { mat: MAT.panel, tint: DARK });
  roof(9.2, 13.8, 0.2, 4.8, 3.0);
  conduit('x', 0.6, 2.6, 9.3, 13.7); lamp(11.2, 11.8, 2.93, 3.0, 1.6, 3.4, LIGHT.white);

  // ---------------------------------------------------------------- PIPES (east, open air)
  floor(14, 36, -36, -20, MAT.asphalt, [0.95, 0.96, 1]);
  wall('x', -20, 14.2, 36, 6.6, [[17.8, 21, 0, 2.7], [28, 32.4, 0, 3.4]], { mat: MAT.concrete });
  conduit('x', -20.36, 3.9, 14, 36);
  for (const [z, r, y] of [[-34.6, 0.42, 0.9], [-35.2, 0.3, 1.9]] as const) { const p = prop(26, y, z, 18, r * 2, r * 2, { mat: MAT.paint, tint: [0.82, 0.84, 0.86], surface: 'metal' }); p.bevel = true; }
  for (const x of [19, 24, 29, 34]) prop(x, 0, -34.9, 0.4, 2.9, 1.8, { mat: MAT.concrete });
  crate(24.6, -21.2, 1.5, 1.4, 1.5); crate(26.2, -21.2, 1.3, 1.1, 1.3, { yaw: -0.2 });
  prop(34, 0, -26.5, 2.44, 2.6, 6.1, { mat: MAT.container, tint: BONE, surface: 'metal' });
  prop(18.4, 0, -32, 2.44, 2.6, 2.44, { mat: MAT.container, tint: NAVY, surface: 'metal' });
  crate(34.4, -21.3, 1.3, 1.3, 1.3);

  // ---------------------------------------------------------------- PUMP room + CRAWL
  floor(16, 24, -20, -7, MAT.tile);
  wall('z', 16, -19.8, -7.2, 6.6, [], { mat: MAT.concrete }); wall('z', 24, -19.8, -7.2, 6.6, [], { mat: MAT.concrete });
  wall('x', -7, 15.8, 24.2, 6.6, [[20.5, 22.2, 0, 1.4]], { mat: MAT.concrete });
  roof(16, 24, -19.8, -7.2, 3.7);
  cyl(17.6, 0, -9.2, 1.0, 2.6, { mat: MAT.metal, tint: [0.4, 0.62, 0.66], surface: 'metal' }); cyl(17.6, 0, -12, 1.0, 2.6, { mat: MAT.metal, tint: [0.4, 0.62, 0.66], surface: 'metal' });
  crate(22.9, -14.6, 1.4, 1.3, 1.4); conduit('z', 23.6, 2.8, -19.6, -7.4); conduit('z', 16.45, 3.0, -19.6, -7.4, false);
  lamp(19.2, 20.8, 3.63, 3.7, -16.2, -16, LIGHT.warm); lamp(19.2, 20.8, 3.63, 3.7, -11, -10.8, LIGHT.warm);
  floor(20.4, 22.3, -7, 0, MAT.grate);
  box(20.1, 20.5, 0, 2, -6.8, -0.2, { mat: MAT.metal, tint: [0.6, 0.63, 0.68] }); box(22.2, 22.6, 0, 2, -6.8, -0.2, { mat: MAT.metal, tint: [0.6, 0.63, 0.68] });
  box(20.1, 22.6, 1.4, 2, -6.8, -0.2, { mat: MAT.metal, tint: [0.5, 0.53, 0.58] });
  lamp(21.25, 21.45, 1.37, 1.4, -4.4, -2.6, [5, 2.2, 0.5]);

  // ---------------------------------------------------------------- GLASS corridor
  floor(24.2, 36, -20, 0, MAT.soil, [0.75, 0.95, 0.6], -0.02);
  floor(27.6, 33, -20, 0, MAT.floor);
  for (const x of [27.4, 33.2]) {
    box(x - 0.2, x + 0.2, 0, 0.85, -19.8, -0.2, { mat: MAT.concrete });
    box(x - 0.05, x + 0.05, 0.85, 3.3, -19.8, -0.2, { mat: MAT.glass, surface: 'glass' });
    box(x - 0.2, x + 0.2, 3.3, 3.6, -19.8, -0.2, { mat: MAT.paint, tint: [0.88, 0.9, 0.92] });
    for (let i = 0; i <= 8; i++) { const z = -19.7 + (19.4 * i) / 8; box(x - 0.1, x + 0.1, 0.85, 3.3, z - 0.07, z + 0.07, { mat: MAT.paint, tint: [0.88, 0.9, 0.92], surface: 'metal' }); }
  }
  for (let i = 0; i <= 8; i++) { const z = -19.7 + (19.4 * i) / 8; box(27.2, 33.4, 3.6, 3.78, z - 0.08, z + 0.08, { mat: MAT.paint, tint: [0.88, 0.9, 0.92] }); }
  box(27.2, 33.4, 3.6, 3.66, -19.8, -0.2, { mat: MAT.glass, surface: 'glass' });
  prop(28.35, 0, -8.6, 1.4, 1.2, 1.6, { mat: MAT.concrete }); crate(32.1, -14.4, 1.3, 1.25, 1.3);
  // outside planting beds (scenery only, sealed off)
  for (const [x, z] of [[25.8, -16], [25.6, -10.5], [25.9, -4], [34.8, -15], [34.7, -8], [34.9, -2.6]]) box(x - 0.8, x + 0.8, 0, 1.5, z - 1.4, z + 1.4, { mat: MAT.leaf, surface: 'foliage', hidden: true });

  // ---------------------------------------------------------------- VAULT B: hydroponics
  floor(14, 36, 0, 22, MAT.ceramic, [0.94, 0.97, 0.98]);
  wall('x', 0, 14.2, 36, 7, [[20.5, 22.2, 0, 1.4], [28.4, 32, 0, 2.8]], { mat: MAT.concrete });
  wall('z', 14, 0, 21.8, 7, [[1, 4, 0, 2.6]], { mat: MAT.concrete });
  wall('x', 22, 14, 36, 7, [[16.4, 19.6, 0, 2.7], [31, 33.8, 0, 2.7]], { mat: MAT.concrete });
  skyRoof(14.2, 36, 0.2, 21.8, 4.6, 'z', [[16.4, 19], [23.4, 26.4], [30.2, 33]], 1.6, { mat: MAT.panel, tint: [0.95, 0.97, 1] });
  planter(17.4, 18.6, 6.6, 13.6); planter(21.4, 22.6, 4.6, 9.4); planter(26.6, 27.8, 3.4, 8.6); planter(31.2, 32.4, 8.6, 15.6); planter(21.6, 27.4, 17.2, 18.4);
  cyl(25.8, 0, 13.2, 1.05, 2.2, { mat: MAT.metal, tint: [0.62, 0.9, 0.8], surface: 'metal' });
  cyl(25.8, 0.9, 13.2, 1.075, 0.5, { mat: MAT.light, emit: [0.4, 3.2, 1.5], deco: true, bevel: false });
  cyl(25.8, 2.2, 13.2, 0.18, 2.4, { mat: MAT.paint, tint: [0.7, 0.75, 0.75] });
  crate(23.4, 15.2, 1.3, 1.2, 1.3); crate(28.8, 11.2, 1.3, 1.25, 1.3); crate(29.6, 20.7, 1.5, 1.4, 1.5); crate(15.2, 18.6, 1.4, 1.3, 1.4); crate(35, 3, 1.4, 1.3, 1.4);
  prop(35.4, 0, 18.4, 0.9, 1.9, 3.4, { mat: MAT.metal, tint: [0.7, 0.8, 0.8], surface: 'metal' });
  for (const x of [20.5, 29]) for (const z of [6, 15]) lamp(x - 0.14, x + 0.14, 4.52, 4.6, z - 2.4, z + 2.4, LIGHT.white);
  conduit('x', 21.64, 3.7, 14.4, 35.8); conduit('z', 35.7, 3.7, 0.4, 21.6);
  lamp(16.8, 19.2, 2.85, 2.93, 21.72, 21.79, LIGHT.warm);
  const Y: Opt = { mat: MAT.paint, tint: [0.95, 0.6, 0.12], deco: true };
  box(22.5, 30, 0, 0.012, 10.12, 10.2, Y); box(22.5, 30, 0, 0.012, 16.4, 16.48, Y); box(22.42, 22.5, 0, 0.012, 10.12, 16.48, Y); box(30, 30.08, 0, 0.012, 10.12, 16.48, Y);

  // ---------------------------------------------------------------- SPINE (atrium -> mid deck)
  box(2.6, 7.4, 0, 1.6, 13.2, 18.8, { mat: MAT.floor });
  stairs('z', -1, 22, 2.6, 7.4, 0, 8, 0.2, 0.4);
  wall('z', 2.4, 13.2, 21.8, 5, [], { mat: MAT.concrete }); wall('z', 7.6, 13.2, 21.8, 5, [], { mat: MAT.concrete });
  roof(2.4, 7.6, 13.2, 21.8, 4.7);
  conduit('z', 2.95, 4.1, 13.4, 21.6); for (const z of [15, 19.4]) lamp(4.2, 5.8, 4.62, 4.7, z - 0.1, z + 0.1, LIGHT.white);
  crate(6.7, 15.2, 1.1, 1.1, 1.1, {}, 1.6);

  // ---------------------------------------------------------------- ATRIUM (Custodian spawn)
  floor(-12, 12, 22, 36, MAT.floor, [0.98, 0.98, 1]);
  wall('x', 22, -14, 14, 7.4, [[3, 7, 0, 3.6]], { mat: MAT.concrete });
  wall('z', -12, 22.2, 36, 7.4, [[25, 28.4, 0, 2.8]], { mat: MAT.concrete });
  wall('z', 12, 22.2, 36, 7.4, [[23.4, 26.8, 0, 2.8]], { mat: MAT.concrete });
  skyRoof(-12.2, 12.2, 22.2, 36, 7.2, 'x', [[25.6, 28.8], [31, 34]], 2.4);
  prop(-1.5, 0, 26.6, 4.4, 1.15, 1.1, { mat: MAT.panel, tint: [0.6, 0.64, 0.72] }); prop(-1.5, 1.15, 26.6, 4.6, 0.06, 1.25, { mat: MAT.paint, tint: [0.9, 0.92, 0.94], deco: true });
  for (const x of [-7.4, 7.4]) for (const z of [29.6]) pillar(x, z, 7.2, 0.9);
  for (const x of [-10.4, 10.4]) rack(x, 33.6, 'z', 3.2);
  crate(9.6, 28.6, 1.3, 1.2, 1.3);
  conduit('x', 35.7, 4.2, -11.8, 11.8); conduit('x', 22.36, 4.6, -11.8, 11.8);
  for (const x of [-5, 5]) lamp(x - 0.12, x + 0.12, 7.1, 7.2, 23.4, 35, LIGHT.white);

  // ---------------------------------------------------------------- ARCHIVE + GREENWAY (rotation halls)
  floor(-36, -12, 24, 30, MAT.tile); wall('x', 30, -36, -12.2, 4.6, [], { mat: MAT.concrete });
  skyRoof(-36, -12.2, 24.2, 29.8, 4.0, 'x', [[27.6, 29]], 2);
  rack(-25.6, 29.2, 'x', 6.4); crate(-14, 28.9, 1.3, 1.2, 1.3); crate(-30.4, 25.1, 1.3, 1.2, 1.3);
  conduit('x', 24.5, 3.2, -35.8, -12.4); for (const x of [-32, -25, -18]) lamp(x - 1, x + 1, 3.92, 4, 26, 26.2, LIGHT.white);
  floor(12, 36, 22, 28, MAT.tile, [0.9, 1, 0.95]); wall('x', 28, 12.2, 36, 4.6, [], { mat: MAT.concrete });
  skyRoof(12.2, 36, 22.2, 27.8, 4.0, 'x', [[25.4, 27]], 2);
  planter(22.6, 28.4, 26.5, 27.6); crate(14.2, 27, 1.3, 1.2, 1.3); crate(34.9, 27, 1.3, 1.3, 1.3);
  conduit('x', 22.5, 3.2, 12.4, 35.8); for (const x of [18, 25, 32]) lamp(x - 1, x + 1, 3.92, 4, 24, 24.2, LIGHT.white);

  // facade masses that hide the voids between rooms
  box(-14, 14, 8.2, 8.4, -17.8, -6.2, { mat: MAT.paint, tint: [0.5, 0.52, 0.55] });

  // ---------------------------------------------------------------- signage
  sign(-28.5, 5.25, -20.22, 0, 'A', 1.9, 1.9, 'big', '#14181d', '#ffb13b');
  sign(30.2, 5.25, -20.22, 0, 'B', 1.9, 1.9, 'big', '#14181d', '#38d6e8');
  sign(-14.0 + 0.22, 4.55, -26.7, -Math.PI / 2, '‹ A  TURBINE', 3.6, 0.7, 'plate', '#ffc46b');
  sign(14.0 - 0.22, 4.55, -27.7, Math.PI / 2, 'B  HYDRO ›', 3.6, 0.7, 'plate', '#7be9f5');
  sign(-5.75, 3.72, -18.22, 0, 'CALIBRATION', 3.4, 0.6, 'plate');
  sign(2, 6.3, -18.22, 0, 'APERTURE ANNEX', 9.4, 1.3, 'big', '#2a3038', '');
  sign(-28.2, 5.3, 2.22, Math.PI, 'A', 2.2, 2.2, 'big', '#14181d', '#ffb13b');
  sign(-20.6, 7.75, 23.78, 0, 'VAULT A', 7, 1.7, 'big', '#14181d', '#ffb13b');
  sign(-18.4, 3.2, 23.78, 0, 'ARCHIVE', 2.2, 0.5);
  sign(-14.22, 3.9, 11, Math.PI / 2, 'GANTRY', 2.4, 0.5);
  sign(-14.22, 2.86, 6.5, Math.PI / 2, 'RELAY', 1.7, 0.42);
  sign(-24.22, 3.1, -10.9, Math.PI / 2, 'LOFT', 1.6, 0.45);
  sign(0, 6.6, 12.78, 0, 'CALIBRATION', 6, 1.1, 'big', '#2a3038', '');
  sign(-8.78, 3.1, 6.5, -Math.PI / 2, '‹ RELAY · A', 2.6, 0.5, 'plate', '#ffc46b');
  sign(8.78, 3.1, 2.5, Math.PI / 2, 'LAB · B ›', 2.4, 0.5, 'plate', '#7be9f5');
  sign(5, 4.95, 12.78, 0, 'SPINE', 1.7, 0.42);
  sign(24.9, 2.75, 21.78, 0, 'VAULT B', 3.8, 0.95, 'big', '#0d1a1c', '#38d6e8');
  sign(14.22, 2.95, 2.5, -Math.PI / 2, 'LAB', 1.3, 0.42);
  sign(30.2, 3.6, 0.22, Math.PI, 'GLASS', 1.7, 0.45);
  sign(21.35, 1.75, 0.22, Math.PI, 'CRAWL', 1.4, 0.38, 'plate', '#ffd27a');
  sign(21.35, 1.78, -7.22, 0, 'CRAWL · B', 1.8, 0.4, 'plate', '#ffd27a');
  sign(19.4, 3.15, -20.22, 0, 'PUMP', 1.6, 0.45);
  sign(-11.78, 3.3, 26.7, -Math.PI / 2, '‹ ARCHIVE · A', 3.2, 0.55, 'plate', '#ffc46b');
  sign(11.78, 3.3, 25.1, Math.PI / 2, 'GREENWAY · B ›', 3.4, 0.55, 'plate', '#7be9f5');
  sign(5, 4.1, 22.22, Math.PI, 'SPINE · MID', 2.6, 0.5);
  sign(0, 5.4, 35.98, 0, 'CUSTODIAN SECURITY', 9, 1.1, 'big', '#2a3038', '');
  sign(-24, 0.02, 13.4, 0, 'A', 3.2, 3.2, 'floor', '#f2a127', ''); sign(28.4, 0.02, 14.4, 0, 'B', 2.6, 2.6, 'floor', '#18a5b8', '');

  const zones: Zone[] = [
    { name: 'Gantry', short: 'GANTRY', x0: -20.2, x1: -14, z0: 2, z1: 21.6, y0: 1.8 },
    { name: 'Vault A', short: 'VAULT A', x0: -29, x1: -19, z0: 9, z1: 18 },
    { name: 'Backlane', short: 'BACKLANE', x0: -36, x1: -32.6, z0: 11, z1: 24 },
    { name: 'Turbine', short: 'TURBINE', x0: -36, x1: -14, z0: 2, z1: 24 },
    { name: 'Relay', short: 'RELAY', x0: -14, x1: -9, z0: 4, z1: 9 },
    { name: 'Conduit', short: 'CONDUIT', x0: -32.4, x1: -24, z0: -20, z1: 2 },
    { name: 'Loft', short: 'LOFT', x0: -24, x1: -14, z0: -16.2, z1: 2 },
    { name: 'Dock', short: 'DOCK', x0: -36, x1: -14, z0: -36, z1: -20 },
    { name: 'Yard', short: 'YARD', x0: -14, x1: 14, z0: -36, z1: -18 },
    { name: 'Ramp', short: 'RAMP', x0: -8.2, x1: -3.3, z0: -18, z1: -6 },
    { name: 'Deck', short: 'DECK', x0: -9, x1: 9, z0: 7, z1: 13, y0: 0.8 },
    { name: 'Core', short: 'CORE', x0: -9, x1: 9, z0: -6, z1: 13 },
    { name: 'Lab', short: 'LAB', x0: 9, x1: 14, z0: 0, z1: 5 },
    { name: 'Vault B', short: 'VAULT B', x0: 21.5, x1: 31, z0: 9.2, z1: 17.2 },
    { name: 'Hydro', short: 'HYDRO', x0: 14, x1: 36, z0: 0, z1: 22 },
    { name: 'Glass', short: 'GLASS', x0: 27.2, x1: 33.4, z0: -20, z1: 0 },
    { name: 'Crawl', short: 'CRAWL', x0: 20, x1: 22.7, z0: -7.2, z1: 0 },
    { name: 'Pump', short: 'PUMP', x0: 16, x1: 24, z0: -20, z1: -7 },
    { name: 'Pipes', short: 'PIPES', x0: 14, x1: 36, z0: -36, z1: -20 },
    { name: 'Spine', short: 'SPINE', x0: 2.4, x1: 7.6, z0: 13, z1: 22 },
    { name: 'Atrium', short: 'ATRIUM', x0: -12, x1: 12, z0: 22, z1: 36 },
    { name: 'Archive', short: 'ARCHIVE', x0: -36, x1: -12, z0: 24, z1: 30 },
    { name: 'Greenway', short: 'GREENWAY', x0: 12, x1: 36, z0: 22, z1: 28 },
  ];

  return {
    name: 'Aperture Annex',
    solids: S, zones, signs,
    vaults: [
      { id: 'A', x0: -28, x1: -20, z0: 10, z1: 17, y: 0 },
      { id: 'B', x0: 22.5, x1: 30, z0: 10.2, z1: 16.4, y: 0 },
    ],
    spawns: {
      attack: [[-3.4, -30.6], [-1.2, -31.8], [1.2, -30.8], [3.4, -32], [0, -33.8]].map(([x, z]) => ({ x, y: 0, z })),
      defend: [[-3.4, 31.4], [-1.2, 32.8], [1.2, 31.6], [3.4, 32.8], [0, 34.2]].map(([x, z]) => ({ x, y: 0, z })),
    },
    buyZones: {
      attack: { name: 'Yard', short: 'YARD', x0: -13.8, x1: 13.8, z0: -36, z1: -26.6 },
      defend: { name: 'Atrium', short: 'ATRIUM', x0: -11.8, x1: 11.8, z0: 28, z1: 36 },
    },
  };
}

let cached: MapData | null = null;
export const getAnnex = () => (cached ??= buildAnnex());

export function zoneAt(m: MapData, x: number, y: number, z: number): Zone | null {
  for (const q of m.zones) if (x >= q.x0 && x <= q.x1 && z >= q.z0 && z <= q.z1 && (q.y0 === undefined || y >= q.y0) && (q.y1 === undefined || y <= q.y1)) return q;
  return null;
}
export const callout = (m: MapData, p: V3) => zoneAt(m, p.x, p.y, p.z)?.name ?? 'Annex';
export function vaultAt(m: MapData, p: V3): 'A' | 'B' | null {
  for (const v of m.vaults) if (p.x >= v.x0 && p.x <= v.x1 && p.z >= v.z0 && p.z <= v.z1 && Math.abs(p.y - v.y) < 1) return v.id;
  return null;
}
