import { Rng, toWorld } from '../core/math';
import { SITES } from '../world/layout';
import { type Building, type World, siteWalls } from '../world/world';
import type { Batch } from './ground';
import { type RGB, mix, mul, rgb } from './mesher';
import { SIGNS, SIGN_ROWS, SITE_SIGNS } from './textures';

export type LightFn = (x: number, z: number, r: number, c: RGB, power?: number) => void;
const MARKET = [0xf2e6cf, 0xe8b98a, 0xd98e6b, 0xf0d9a8, 0xbfcfc4, 0xe3c7b8].map((c) => rgb(c, 1.02)), DECO = [0xf3ead8, 0xe6d3b3, 0xd8dfd2, 0xe9c9ae, 0xcfd9dc, 0xefe0c4].map((c) => rgb(c)), HOUSE = [0xf7f1e4, 0xf0d5b0, 0xc9d9d6, 0xe7b9a0, 0xf4e3a9, 0xd6c8dd].map((c) => rgb(c)), SHED = [0xf5e9dc, 0xd9cfc4, 0xe9c3a6, 0xc9d0cc, 0xe2d5bf, 0xd2b9a7].map((c) => rgb(c, 1.05)), GLASS = [0xe8f6f4, 0xcfe6ee, 0xf4ead8, 0xd6efe6, 0xe0e6f2, 0xf0f0ea].map((c) => rgb(c, 1.1));
const AWN = [0xc8452f, 0x1f6d6a, 0xe0a83a, 0x27405c, 0xf0e4cb, 0x8a3b4a].map((c) => rgb(c));
export const NEON: RGB[] = [[1, 0.25, 0.18], [0.2, 0.9, 0.8], [1, 0.62, 0.2], [1, 0.3, 0.62], [0.35, 0.65, 1], [0.6, 0.95, 0.35]];
const STONE: RGB = [0.72, 0.67, 0.58], WHITE: RGB = [1, 1, 1], ROOF: RGB = [0.42, 0.4, 0.38];

function sign(b: Batch, m: { x: number; z: number }, yaw: number, y: number, lx: number, ly: number, lz: number, w: number, h: number, id: number, blade: boolean): void {
  const s = b('sign', m.x, m.z), c = id % 2, r = Math.floor(id / 2), u0 = c / 2 + 0.004, u1 = (c + 1) / 2 - 0.004, v1 = 1 - r / SIGN_ROWS - 0.003, v0 = 1 - (r + 1) / SIGN_ROWS + 0.003, k = b('solid', m.x, m.z); s.at(m.x, y, m.z, yaw); k.at(m.x, y, m.z, yaw); k.color = [0.035, 0.04, 0.05];
  if (blade) { // Vertical projecting sign, readable from both directions along the street.
    k.box(lx, ly, lz + w / 2 + 0.1, 0.2, h, w, 1, false);
    for (const d of [-1, 1]) { const X = lx + d * 0.112, a = lz + 0.1, e = lz + 0.1 + w, q = (z0: number, y0: number, u: number, v: number): number => s.vert(X, y0, z0, d, 0, 0, u, v, WHITE), y0 = ly - h / 2, y1 = ly + h / 2; const A = q(d > 0 ? a : e, y0, u0, v1), B = q(d > 0 ? e : a, y0, u0, v0), C = q(d > 0 ? e : a, y1, u1, v0), D = q(d > 0 ? a : e, y1, u1, v1); s.tri(A, B, C); s.tri(A, C, D); }
  } else { k.box(lx, ly, lz + 0.06, w + 0.1, h + 0.1, 0.12, 1, false); s.quad([lx + w / 2, ly - h / 2, lz + 0.13], [lx - w / 2, ly - h / 2, lz + 0.13], [lx - w / 2, ly + h / 2, lz + 0.13], [lx + w / 2, ly + h / 2, lz + 0.13], [u0, v0, u1, v1], WHITE); }
}

function one(w: World, b: Batch, B: Building, light: LightFn): void {
  const r = new Rng(B.seed), W = B.hw * 2, D = B.hd * 2, g = B.ground, H = B.h, st = B.style, x = B.x, z = B.z, P = (m: Parameters<Batch>[0]) => b(m, x, z).at(x, g, z, B.yaw);
  const tint = (st === 'market' ? MARKET : st === 'deco' ? DECO : st === 'house' ? HOUSE : st === 'shed' ? SHED : GLASS)[B.tint]!, soot = mul(tint, 0.72);
  const face = (m: Parameters<Batch>[0], side: number, hw: number, hd: number, y0: number, y1: number, uv: [number, number, number, number], cb: RGB = tint, ct: RGB = cb): void => {
    const c = [[[hw, hd], [-hw, hd]], [[hw, -hd], [hw, hd]], [[-hw, -hd], [hw, -hd]], [[-hw, hd], [-hw, -hd]]][side]!, a = c[0]!, e = c[1]!; P(m).quad([a[0]!, y0, a[1]!], [e[0]!, y0, e[1]!], [e[0]!, y1, e[1]!], [a[0]!, y1, a[1]!], uv, cb, ct);
  };
  const slab = (m: 'solid' | 'metal' | 'dirt' | 'glow', cx: number, cy: number, cz: number, bw: number, bh: number, bd: number, col: RGB, taper = 1): void => { const q = P(m); q.color = col; q.box(cx, cy, cz, bw, bh, bd, 0.2, false, taper); q.color = WHITE; };
  if (B.base < g - 0.01 || true) for (let i = 0; i < 4; i++) face('dirt', i, B.hw, B.hd, B.base - g - 0.6, 0.02, [0, 0, (i % 2 ? D : W) / 5, 0.4], mul(STONE, 0.9));
  if (st === 'prism') { prism(b, B, light); return; }
  const shop = !B.infill && (st === 'market' || st === 'deco' || st === 'glass'), gf = st === 'glass' ? 5 : st === 'house' ? 0.3 : st === 'shed' ? 0 : B.zone === 'market' || B.zone === 'seafront' ? 4.2 : 4.4, floors = Math.max(1, st === 'house' ? B.floors : B.floors - 1), bay = st === 'glass' ? 6 : st === 'house' ? 3.4 : 3.5;
  if (st === 'shed') {
    for (let i = 0; i < 4; i++) { const L = i % 2 ? D : W; face('shed', i, B.hw, B.hd, 0, H, [r.int(0, 3) / 4, 0, r.int(0, 3) / 4 + Math.round(L / 5) / 4, 1]); }
    const n = Math.max(2, Math.round(W / 7)), sw = W / n, q = P('dirt');
    if (B.tint % 2) for (let i = 0; i < n; i++) { const x0 = B.hw - i * sw, x1 = x0 - sw, y1 = H + 2.4; q.color = [0.5, 0.36, 0.3]; q.quad([x0, H, B.hd], [x1, H, B.hd], [x1, y1, B.hd], [x1, y1, B.hd], [0, 0, 1, 1]); q.quad([x1, H, -B.hd], [x0, H, -B.hd], [x1, y1, -B.hd], [x1, y1, -B.hd], [0, 0, 1, 1]); q.color = [0.5, 0.52, 0.5]; q.quad([x0, H, B.hd], [x1, y1, B.hd], [x1, y1, -B.hd], [x0, H, -B.hd], [0, 0, 1, 3]); const gl = P('glass'); gl.quad([x1, H, -B.hd], [x1, H, B.hd], [x1, y1, B.hd], [x1, y1, -B.hd], [0, 0.3, D / 24, 0.6], tint); q.color = WHITE; }
    else { const y1 = H + 3; q.color = [0.36, 0.42, 0.42]; q.quad([B.hw + 0.4, H - 0.1, B.hd + 0.3], [-B.hw - 0.4, H - 0.1, B.hd + 0.3], [-B.hw - 0.4, y1, 0], [B.hw + 0.4, y1, 0], [0, 0, W / 5, 2]); q.quad([-B.hw - 0.4, H - 0.1, -B.hd - 0.3], [B.hw + 0.4, H - 0.1, -B.hd - 0.3], [B.hw + 0.4, y1, 0], [-B.hw - 0.4, y1, 0], [0, 0, W / 5, 2]); q.color = [0.55, 0.4, 0.34]; for (const s of [-1, 1]) { const a = [s * B.hw, H, s * -B.hd], c = [s * B.hw, H, s * B.hd]; q.quad(a, c, [s * B.hw, y1, 0], [s * B.hw, y1, 0], [0, 0, 3, 1]); } q.color = WHITE; for (let i = -1; i < 2; i++) slab('metal', i * W * 0.28, y1 + 0.2, 0, 1.2, 0.9, 1.2, [0.35, 0.38, 0.37]); }
    const doors = r.int(1, 2); for (let i = 0; i < doors; i++) { const dx = (i - (doors - 1) / 2) * 9 + 1; slab('metal', dx, 2.1, B.hd + 0.05, 4.8, 4.2, 0.12, mul(rgb([0x2f5d62, 0xb5562f, 0x5d6d75][r.int(0, 2)]!), 0.9)); for (let k = 0; k < 7; k++) slab('metal', dx, 0.5 + k * 0.58, B.hd + 0.12, 4.8, 0.06, 0.06, [0.2, 0.22, 0.22]); slab('solid', dx, 4.45, B.hd + 0.35, 5.4, 0.12, 0.8, [0.2, 0.22, 0.22]); slab('glow', dx, 4.3, B.hd + 0.5, 0.7, 0.12, 0.2, [1, 0.8, 0.5]); const p = toWorld(B, dx, B.hd + 2.5); light(p.x, p.z, 9, [1, 0.62, 0.3], 0.9); }
    if (r.chance(0.35)) { const q2 = P('dirt'); q2.color = [0.62, 0.4, 0.32]; q2.lathe(B.hw * 0.6, 0, -B.hd * 0.5, [[1.3, 0], [1, H + 11], [1.25, H + 11.2], [1.25, H + 12], [0, H + 12]], 12); q2.color = WHITE; slab('solid', B.hw * 0.6, H + 9.5, -B.hd * 0.5, 2.3, 0.7, 2.3, [0.9, 0.86, 0.78]); }
    if (r.chance(0.5)) sign(b, B, B.yaw, g, -W * 0.2, H - 1.5, B.hd, 6.5, 1.5, r.int(0, 23), false);
    return;
  }
  const fh = (H - gf) / floors, top = H, setback = st === 'deco' && floors >= 4 && !B.infill, lowTop = setback ? H - fh * 1 : H;
  const mat = st, uo = r.int(0, 3) / 4, vo = r.int(0, 3) / 4;
  for (let i = 0; i < 4; i++) {
    const L = i % 2 ? D : W, bays = Math.max(1, Math.round(L / bay)), y0 = shop && i === 0 ? gf : st === 'house' ? 0 : gf;
    if (st !== 'house' && !(shop && i === 0)) face(st === 'glass' ? 'dirt' : mat, i, B.hw, B.hd, 0, gf, st === 'glass' ? [0, 0, L / 6, 1] : [uo + 0.02, 0.0, uo + 0.0205, 0.02], soot, tint);
    const vf = st === 'house' ? H / 3.2 : (lowTop - y0) / fh; face(mat, i, B.hw, B.hd, y0, lowTop, [uo, vo, uo + bays / (st === 'glass' ? 2 : 4), vo + Math.round(vf) / 4], st === 'house' ? mul(tint, 0.86) : tint, tint);
    if (setback) face(mat, i, B.hw - 1.1, B.hd - 1.1, lowTop, H, [uo, vo, uo + Math.max(1, bays - 1) / 4, vo + 0.25], tint);
  }
  const roofY = st === 'house' ? H : H, iw = setback ? B.hw - 1.1 : B.hw, id = setback ? B.hd - 1.1 : B.hd;
  if (shop) {
    const bays = Math.max(2, Math.round(W / 4)), u = r.int(0, 7) / 8, S = P('shop'); S.quad([B.hw, 0, B.hd], [-B.hw, 0, B.hd], [-B.hw, gf, B.hd], [B.hw, gf, B.hd], [u, 0, u + bays / 8, 1], mix(tint, WHITE, 0.5));
    slab('solid', 0, gf + 0.06, B.hd + 0.12, W + 0.1, 0.3, 0.34, mul(tint, 0.95));
    for (let i = 0; i < bays; i++) { const cx = B.hw - (i + 0.5) * (W / bays), q = P('solid'); if (st !== 'glass' && r.chance(0.55)) { const c0 = r.pick(AWN), c1: RGB = [0.86, 0.8, 0.68], n = 6, aw = W / bays - 0.35, y = gf - 0.85; for (let k = 0; k < n; k++) { const xa = cx + aw / 2 - (k * aw) / n, xb = xa - aw / n; q.color = k % 2 ? c0 : c1; q.quad([xa, y - 0.62, B.hd + 1.5], [xb, y - 0.62, B.hd + 1.5], [xb, y, B.hd + 0.05], [xa, y, B.hd + 0.05]); q.quad([xb, y - 0.64, B.hd + 1.5], [xa, y - 0.64, B.hd + 1.5], [xa, y - 0.02, B.hd + 0.05], [xb, y - 0.02, B.hd + 0.05], [0, 0, 1, 1], mul(q.color, 0.5)); q.quad([xa, y - 0.86, B.hd + 1.5], [xb, y - 0.86, B.hd + 1.5], [xb, y - 0.62, B.hd + 1.5], [xa, y - 0.62, B.hd + 1.5]); } q.color = WHITE; } }
    for (const f of [-0.3, 0.3]) { const p = toWorld(B, W * f, B.hd + 2.2); light(p.x, p.z, 7.5, [1, 0.64, 0.34], 0.6); }
    const id0 = r.int(0, SIGNS.length - 1), nc = NEON[id0 % 6]!;
    if (r.chance(0.72)) { sign(b, B, B.yaw, g, r.range(-0.15, 0.15) * W, gf - 0.42, B.hd + 0.05, Math.min(5.2, W * 0.45), 0.84, id0, false); const p = toWorld(B, 0, B.hd + 2.6); light(p.x, p.z, 8, nc, 1.6); }
    if (r.chance(B.zone === 'market' ? 0.6 : 0.42)) { const sh = Math.min(6.5, Math.max(3.4, (H - gf) * 0.55)), sx = (r.chance(0.5) ? 1 : -1) * (B.hw - 0.8); sign(b, B, B.yaw, g, sx, gf + 0.8 + sh / 2, B.hd, 1.35, sh, (id0 + 7) % SIGNS.length, true); const p = toWorld(B, sx, B.hd + 1.6); light(p.x, p.z, 10, NEON[(id0 + 7) % 6]!, 2.6); }
  }
  if (st === 'house') {
    const o = 0.65, ry = H + Math.min(B.hw, B.hd) * 0.55, q = P('roof'), long = B.hw >= B.hd, rx = long ? B.hw - B.hd * 0.75 : 0, rz = long ? 0 : B.hd - B.hw * 0.75, X = B.hw + o, Z = B.hd + o, y = H - 0.12, v = 3.2; q.color = r.chance(0.8) ? [1.1, 1, 0.95] : [0.75, 0.8, 0.85];
    q.quad([X, y, Z], [-X, y, Z], [-rx, ry, rz], [rx, ry, rz], [0, 0, W / v, 1.8]); q.quad([-X, y, -Z], [X, y, -Z], [rx, ry, -rz], [-rx, ry, -rz], [0, 0, W / v, 1.8]); q.quad([X, y, -Z], [X, y, Z], [rx, ry, rz], [rx, ry, -rz], [0, 0, D / v, 1.8]); q.quad([-X, y, Z], [-X, y, -Z], [-rx, ry, -rz], [-rx, ry, rz], [0, 0, D / v, 1.8]); q.color = WHITE;
    slab('solid', 0, y - 0.08, 0, X * 2, 0.16, Z * 2, [0.82, 0.77, 0.68]); slab('dirt', B.hw * 0.45, H + 1.7, -B.hd * 0.3, 0.8, 2.9, 0.8, [0.75, 0.5, 0.4]);
    if (!B.infill) { const dx = (r.chance(0.5) ? 1 : -1) * B.hw * 0.62, col = mul(r.pick(AWN), 0.75); slab('solid', dx, 1.15, B.hd + 0.04, 1.1, 2.3, 0.12, col); slab('solid', dx, 2.42, B.hd + 0.3, 1.7, 0.12, 0.8, [0.85, 0.8, 0.7]); slab('dirt', dx, 0, B.hd + 0.35, 1.6, 0.26, 0.7, [1, 0.96, 0.88]); slab('glow', dx + 0.8, 2.05, B.hd + 0.12, 0.14, 0.24, 0.14, [1, 0.72, 0.4]); const p = toWorld(B, dx, B.hd + 1.5); light(p.x, p.z, 6, [1, 0.62, 0.3], 0.7); }
    if (r.chance(0.5)) { const y1 = H * 0.52; slab('solid', 0, y1, B.hd + 0.55, B.hw * 0.9, 0.14, 1.1, [0.86, 0.82, 0.74]); for (let i = 0; i <= 8; i++) slab('metal', -B.hw * 0.45 + (i / 8) * B.hw * 0.9, y1 + 0.5, B.hd + 1.05, 0.035, 0.95, 0.035, [0.05, 0.08, 0.08]); slab('metal', 0, y1 + 0.98, B.hd + 1.05, B.hw * 0.9, 0.05, 0.05, [0.05, 0.08, 0.08]); }
    return;
  }
  // Flat roofs: gravel, parapet, plant and clutter.
  const rf = P('dirt'); rf.color = ROOF; rf.quad([iw, roofY, id], [-iw, roofY, id], [-iw, roofY, -id], [iw, roofY, -id], [0, 0, W / 6, D / 6]); if (setback) rf.quad([B.hw, lowTop, B.hd], [-B.hw, lowTop, B.hd], [-B.hw, lowTop, -B.hd], [B.hw, lowTop, -B.hd], [0, 0, W / 6, D / 6]); rf.color = WHITE;
  const cor = st === 'glass' ? [0.55, 0.6, 0.6] as RGB : mul(tint, 1.02), rim = (hw: number, hd: number, y: number, h: number, t: number, o: number): void => { slab('solid', 0, y, hd + o, hw * 2 + o * 2 + t, h, t, cor); slab('solid', 0, y, -hd - o, hw * 2 + o * 2 + t, h, t, cor); slab('solid', hw + o, y, 0, t, h, hd * 2 + o * 2, cor); slab('solid', -hw - o, y, 0, t, h, hd * 2 + o * 2, cor); };
  rim(iw, id, roofY + 0.3, 1.1, 0.26, 0); if (st !== 'glass') rim(iw, id, roofY - 0.3, 0.28, 0.4, 0.14); if (setback) { rim(B.hw, B.hd, lowTop + 0.2, 0.8, 0.26, 0); rim(B.hw, B.hd, lowTop - 0.3, 0.25, 0.36, 0.12); }
  for (let k = r.int(1, 4); k > 0; k--) { const bw = r.range(1.2, 2.8); slab('metal', r.range(-iw * 0.65, iw * 0.65), roofY + 0.65, r.range(-id * 0.65, id * 0.65), bw, 1.3, r.range(1.1, 2.2), [0.45, 0.47, 0.46]); }
  if (r.chance(0.35)) { const q = P('dirt'), tx = r.range(-iw * 0.5, iw * 0.5), tz = r.range(-id * 0.5, 0); q.color = [0.62, 0.46, 0.34]; q.lathe(tx, roofY + 1.6, tz, [[1.2, 0], [1.25, 2.3], [0, 3.1]], 10); q.color = WHITE; for (const [a, c] of [[-0.8, -0.8], [0.8, -0.8], [-0.8, 0.8], [0.8, 0.8]] as const) slab('metal', tx + a, roofY + 0.8, tz + c, 0.12, 1.6, 0.12, [0.15, 0.16, 0.16]); }
  if (r.chance(0.5)) { const ax = r.range(-iw * 0.7, iw * 0.7); slab('metal', ax, roofY + 2.2, 0, 0.06, 4.4, 0.06, [0.2, 0.2, 0.2]); slab('metal', ax, roofY + 3.8, 0, 1.3, 0.05, 0.05, [0.2, 0.2, 0.2]); slab('metal', ax, roofY + 3.2, 0, 0.9, 0.05, 0.05, [0.2, 0.2, 0.2]); }
  if (st === 'market') {
    const bays = Math.round(W / bay), bw = W / bays;
    for (let f = 0; f < floors; f++) for (let i = 0; i < bays; i++) if (!B.infill && r.chance(f === 0 ? 0.2 : 0.42)) { const cx = B.hw - (i + 0.5) * bw, y = gf + f * fh + 0.12, q = P('metal'); slab('solid', cx, y, B.hd + 0.5, bw * 0.82, 0.14, 1, mul(tint, 0.9)); q.color = [0.04, 0.07, 0.07]; for (let k = 0; k <= 7; k++) q.box(cx - bw * 0.39 + (k / 7) * bw * 0.78, y + 0.5, B.hd + 0.96, 0.03, 0.92, 0.03); q.box(cx, y + 0.98, B.hd + 0.96, bw * 0.82, 0.05, 0.05); for (const s of [-1, 1]) q.box(cx + s * bw * 0.4, y + 0.98, B.hd + 0.5, 0.05, 0.05, 0.96); q.color = WHITE; if (r.chance(0.4)) { const l = P('solid'); l.color = [0.16, 0.26, 0.09]; l.box(cx + r.range(-0.8, 0.8), y + 0.4, B.hd + 0.7, 0.9, 0.5, 0.35, 1, true, 1.25); l.color = WHITE; } else if (r.chance(0.35)) { const l = P('solid'); l.color = r.pick(AWN); l.box(cx, y + 0.55, B.hd + 1.0, 0.8, 0.75, 0.03, 1, false); l.color = WHITE; } }
  } else if (st === 'deco') {
    const n = Math.max(2, Math.round(W / 7)); for (let i = 0; i <= n; i++) { const cx = -B.hw + 0.35 + (i / n) * (W - 0.7); slab('solid', cx, (gf + lowTop) / 2 + 0.4, B.hd + 0.18, 0.55, lowTop - gf + 1.4, 0.36, mul(tint, 1.04)); slab('solid', cx, lowTop + 1.3, B.hd + 0.18, 0.4, 0.8, 0.3, [0.2, 0.42, 0.38], 0.4); }
    if (!B.infill) { for (let k = 0; k < 3; k++) slab('solid', 0, roofY + 0.8 + k * 0.7, id - 0.2, 5 - k * 1.5, 0.9, 0.5, mul(tint, 1.03)); slab('metal', 0, roofY + 3.6, id - 0.2, 0.14, 2.6, 0.14, [0.25, 0.5, 0.45], 0.3); }
  } else if (st === 'glass') {
    for (const s of [-1, 1]) for (const e of [-1, 1]) slab('metal', s * B.hw, (H + gf) / 2, e * B.hd, 0.5, H - gf + 1.8, 0.5, [0.5, 0.55, 0.55]);
    slab('metal', 0, H + 2, 0, W * 0.55, 3.4, D * 0.5, [0.3, 0.34, 0.35]); const nc = NEON[B.tint]!; for (const s of [-1, 1]) { slab('glow', 0, H + 0.95, s * (B.hd + 0.16), W + 0.4, 0.14, 0.08, nc); slab('glow', s * (B.hw + 0.16), H + 0.95, 0, 0.08, 0.14, D + 0.4, nc); }
    if (B.floors > 12) { slab('metal', W * 0.15, H + 8, 0, 0.22, 9, 0.22, [0.4, 0.4, 0.4], 0.3); slab('glow', W * 0.15, H + 12.5, 0, 0.35, 0.35, 0.35, [1, 0.1, 0.06]); }
    if (r.chance(0.5)) slab('solid', 0, gf + 0.1, B.hd + 1.4, W * 0.4, 0.22, 2.6, [0.7, 0.72, 0.7]);
  }
}

/** Glassline's landmark: a faceted tower that twists as it climbs and carries a light prism on top. */
function prism(b: Batch, B: Building, light: LightFn): void {
  const G = b('glass', B.x, B.z).at(B.x, B.ground, B.z), M = b('metal', B.x, B.z).at(B.x, B.ground, B.z), L = b('glow', B.x, B.z).at(B.x, B.ground, B.z), n = 23, ring = (i: number): [number, number, number][] => { const t = i / n, y = t * B.h, k = 1 - 0.42 * t, a = t * 0.62, o: [number, number, number][] = []; for (let q = 0; q < 4; q++) { const c = Math.PI / 4 + a + (q * Math.PI) / 2, w = Math.SQRT2 * B.hw * k; for (const d of [-0.16, 0.16]) o.push([Math.cos(c + d) * w * 0.94, y, Math.sin(c + d) * w * 0.94]); } return o; };
  for (let i = 0; i < n; i++) { const a = ring(i), c = ring(i + 1); for (let q = 0; q < 8; q++) { const p = q, s = (q + 1) % 8, wide = q % 2; G.quad(a[s]!, a[p]!, c[p]!, c[s]!, [0, i / 4, wide ? 1 : 0.125, (i + 1) / 4], wide ? [0.9, 1.25, 1.2] : [1.6, 1.3, 1]); if (!wide) { M.color = [0.75, 0.42, 0.28]; M.tube(a[p]!, c[p]!, 0.16, 0.16, 4); } } }
  const T = ring(n), cx = [0, B.h + 13, 0]; for (let q = 0; q < 8; q++) { const p = T[q]!, s = T[(q + 1) % 8]!; G.quad(s, p, cx, cx, [0, 0, 0.5, 0.5], [0.9, 1.6, 1.5]); L.color = [0.3, 1, 0.88]; L.tube(p, cx, 0.12, 0.05, 4); } M.color = WHITE;
  for (const y of [4.9, B.h]) { const R = ring(Math.round((y / B.h) * n)); for (let q = 0; q < 8; q++) { L.color = [0.3, 1, 0.88]; L.tube(R[q]!, R[(q + 1) % 8]!, 0.14, 0.14, 4); } } L.color = WHITE;
  for (let q = 0; q < 8; q++) light(B.x + Math.cos(q * 0.785) * 22, B.z + Math.sin(q * 0.785) * 22, 16, [0.25, 0.95, 0.85], 0.9);
}

/** Hollow, enterable buildings: walls match the collision segments exactly. */
export function buildSites(w: World, b: Batch, light: LightFn): void {
  for (const s of SITES) {
    const y0 = w.height(s.x, s.z), P = (m: Parameters<Batch>[0]) => b(m, s.x, s.z).at(s.x, y0, s.z, s.yaw), out: RGB = s.style === 'brick' ? [0.95, 0.62, 0.48] : s.style === 'tile' ? [0.62, 0.86, 0.82] : s.style === 'panel' ? [0.8, 0.86, 0.9] : [1, 0.86, 0.68], raw = s.id === 'warehouse' || s.id === 'garage', inn: RGB = raw ? [0.95, 0.9, 0.82] : s.id === 'police' || s.id === 'port' ? [0.62, 0.68, 0.7] : s.id === 'store' ? [0.8, 0.78, 0.68] : [0.8, 0.7, 0.55], dado: RGB = s.id === 'police' ? [0.1, 0.2, 0.42] : s.id === 'port' ? [0.42, 0.2, 0.12] : raw ? [0.34, 0.33, 0.3] : [0.1, 0.32, 0.31];
    const q = P('dirt'), smooth = P('solid'), T = 0.16;
    for (const g of siteWalls(s)) {
      const inner = Math.abs(g.z) < s.hd - 0.5 && g.alongX, front = g.alongX ? Math.sign(g.z) : Math.sign(g.x), a = g.len / 2, v0 = g.y / 5, v1 = (g.y + g.h) / 5, y1 = g.y + g.h;
      const put = (dir: number, col: RGB, inside = false): void => { const o = dir * T, k = inside && !raw ? smooth : q; if (inside && g.y === 0) { smooth.color = dado; const t = dir * (T + 0.02); if (g.alongX) { smooth.box(g.x, 0.5, g.z + t, g.len, 1, 0.03, 1, false); smooth.color = [0.85, 0.8, 0.7]; smooth.box(g.x, 1.02, g.z + t, g.len, 0.05, 0.06, 1, false); } else { smooth.box(g.x + t, 0.5, g.z, 0.03, 1, g.len, 1, false); smooth.color = [0.85, 0.8, 0.7]; smooth.box(g.x + t, 1.02, g.z, 0.06, 0.05, g.len, 1, false); } smooth.color = WHITE; } if (g.alongX) k.quad([g.x + a * dir, g.y, g.z + o], [g.x - a * dir, g.y, g.z + o], [g.x - a * dir, y1, g.z + o], [g.x + a * dir, y1, g.z + o], [0, v0, g.len / 5, v1], col); else k.quad([g.x + o, g.y, g.z - a * dir], [g.x + o, g.y, g.z + a * dir], [g.x + o, y1, g.z + a * dir], [g.x + o, y1, g.z - a * dir], [0, v0, g.len / 5, v1], col); };
      put(front, inner ? inn : out, inner); put(-front, inn, true);
      q.color = [0.75, 0.73, 0.68]; const e = P('solid'); e.color = [0.16, 0.2, 0.2]; // jamb ends
      if (g.alongX) { e.quad([g.x + a, g.y, g.z - T], [g.x + a, g.y, g.z + T], [g.x + a, y1, g.z + T], [g.x + a, y1, g.z - T]); e.quad([g.x - a, g.y, g.z + T], [g.x - a, g.y, g.z - T], [g.x - a, y1, g.z - T], [g.x - a, y1, g.z + T]); } else { e.quad([g.x + T, g.y, g.z + a], [g.x - T, g.y, g.z + a], [g.x - T, y1, g.z + a], [g.x + T, y1, g.z + a]); e.quad([g.x - T, g.y, g.z - a], [g.x + T, g.y, g.z - a], [g.x + T, y1, g.z - a], [g.x - T, y1, g.z - a]); }
      if (g.y > 0) e.quad([g.x + a, g.y, g.z + (g.alongX ? -T : a)], [g.x + a, g.y, g.z + (g.alongX ? T : -a)], [g.x - a, g.y, g.z + (g.alongX ? T : -a)], [g.x - a, g.y, g.z + (g.alongX ? -T : a)]);
      if (!inner && g.y === 0) { const so = P('solid'); so.color = mul(out, 0.45); if (g.alongX) so.box(g.x, 0.25, g.z + front * 0.2, g.len, 0.5, 0.08); else so.box(g.x + front * 0.2, 0.25, g.z, 0.08, 0.5, g.len); so.color = WHITE; }
      e.color = WHITE; q.color = WHITE;
    }
    const fl = P(s.id === 'warehouse' || s.id === 'garage' ? 'dirt' : s.id === 'safehouse' || s.id === 'kiosk' ? 'wood' : 'paving'); fl.quad([s.hw, 0.012, s.hd], [-s.hw, 0.012, s.hd], [-s.hw, 0.012, -s.hd], [s.hw, 0.012, -s.hd], [0, 0, s.hw / 2.6, s.hd / 2.6], [0.92, 0.88, 0.82]);
    const rf = P('dirt'); rf.color = [0.4, 0.4, 0.38]; rf.box(0, s.h + 0.17, 0, s.hw * 2 + 0.5, 0.32, s.hd * 2 + 0.5, 0.2, false); rf.color = WHITE; const k = P('solid'); k.color = mul(out, 0.8); for (const d of [-1, 1]) { k.box(0, s.h + 0.55, d * (s.hd + 0.15), s.hw * 2 + 0.5, 0.75, 0.22, 1, false); k.box(d * (s.hw + 0.15), s.h + 0.55, 0, 0.22, 0.75, s.hd * 2 + 0.5, 1, false); }
    const ac: RGB = s.id === 'police' ? [0.12, 0.3, 0.75] : s.id === 'port' ? [0.75, 0.3, 0.16] : [0.1, 0.36, 0.35]; k.color = ac; k.box(0, s.h - 0.25, s.hd + 0.24, s.hw * 2, 0.3, 0.1, 1, false); k.color = WHITE;
    { const dr = s.doors.filter((d) => d.side === 'front'), id = SIGNS.length + Object.keys(SITE_SIGNS).indexOf(s.id), wd = Math.min(6.2, s.hw * 1.1), lx = s.id === 'store' || s.id === 'police' || s.id === 'port' || s.id === 'kiosk' ? 0 : s.id === 'safehouse' ? -0.4 : s.id === 'garage' ? 0.2 : (dr[0]?.at ?? 0) - 6; sign(b, s, s.yaw, y0, lx, s.h + 0.62, s.hd + 0.16, wd, wd / 4, id, false); }
    const lamps = P('glow'); for (let i = -1; i <= 1; i++) for (const d of [-0.5, 0.5]) { lamps.color = [1, 0.86, 0.62]; lamps.box(i * s.hw * 0.6, s.h - 0.14, d * s.hd, 1.5, 0.06, 0.22, 1, false); const p = toWorld(s, i * s.hw * 0.6, d * s.hd); light(p.x, p.z, raw ? 11 : 8, [1, 0.82, 0.6], 1.5); } lamps.color = WHITE;
    for (const d of s.doors) { const p = toWorld(s, d.side === 'front' ? d.at : d.side === 'right' ? s.hw + 2 : d.side === 'left' ? -s.hw - 2 : d.at, d.side === 'front' ? s.hd + 2 : d.side === 'back' ? -s.hd - 2 : d.at); light(p.x, p.z, 8, s.id === 'police' ? [0.35, 0.55, 1] : [1, 0.66, 0.34], 1); if (d.side === 'front') { k.color = ac; k.box(d.at, d.h + 0.22, s.hd + 0.75, d.w + 0.9, 0.12, 1.3, 1, false); k.color = WHITE; } }
  }
}
export function buildBuildings(w: World, b: Batch, light: LightFn): void { for (const B of w.buildings) one(w, b, B, light); buildSites(w, b, light); }
