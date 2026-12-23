/** Turns visible collision primitives into render faces with a deterministic lightmap layout (shared with the baker). */
import type { Prim } from '../../shared/sim/world';
import type { MeshData } from './geo';

export interface LmFace {
  prim: number; /** 0 +x,1 -x,2 top,3 bottom,4 +z,5 -z in local space */ side: number;
  o: [number, number, number]; du: [number, number, number]; dv: [number, number, number]; n: [number, number, number]; lu: number; lv: number;
  /** Lightmap rectangle in texels. */ x: number; y: number; w: number; h: number; mat: string;
}
export const LM = { w: 2048, h: 1024, density: 5.5 };
/** Metres covered by one repeat of each tiling texture. */
export const TILE: Record<string, number> = { concrete: 3, asphalt: 6, panel: 2.4, interior: 3, floor: 2.4, ceiling: 1.8, steel: 2, corrugated: 2.4, orange: 2.7, grating: 1.2, rock: 4, gravel: 3.2, roof: 4, plating: 4, tunnel: 3.2, sheet: 1.6, crate: 1.2 };

function inside(prims: readonly Prim[], x: number, y: number, z: number, self: number): boolean {
  for (let i = 0; i < prims.length; i++) {
    const p = prims[i]!; if (i === self || !p.vis || p.pane >= 0 || p.k !== 'box' || y <= p.y0 || y >= p.y1) continue;
    const dx = x - p.x, dz = z - p.z, c = Math.cos(p.yaw), s = Math.sin(p.yaw); if (Math.abs(dx * c - dz * s) < p.hx && Math.abs(dx * s + dz * c) < p.hz) return true;
  }
  return false;
}

export function buildFaces(prims: readonly Prim[]): { faces: LmFace[]; used: number } {
  const faces: LmFace[] = [];
  prims.forEach((p, i) => {
    if (!p.vis || p.pane >= 0) return;
    const c = Math.cos(p.yaw), s = Math.sin(p.yaw), W = (x: number, y: number, z: number): [number, number, number] => [p.x + x * c + z * s, y, p.z - x * s + z * c], D = (x: number, y: number, z: number): [number, number, number] => [x * c + z * s, y, -x * s + z * c];
    const add = (side: number, a: [number, number, number], u: [number, number, number], v: [number, number, number], n: [number, number, number]) => {
      const lu = Math.hypot(...u), lv = Math.hypot(...v); if (lu < 0.02 || lv < 0.02) return;
      const o = W(...a), du = D(...u), dv = D(...v), nn = D(...n);
      // Drop faces that are entirely buried in neighbouring solids.
      const N = Math.min(12, Math.max(3, Math.ceil(Math.max(lu, lv) / 1.5))); let open = false;
      for (let q = 0; q < N && !open; q++) for (let r = 0; r < N && !open; r++) { const e = 0.02, a1 = (q + 0.5) / N, b1 = (r + 0.5) / N, x = o[0] + du[0] * a1 + dv[0] * b1 + nn[0] * e, y = o[1] + du[1] * a1 + dv[1] * b1 + nn[1] * e, z = o[2] + du[2] * a1 + dv[2] * b1 + nn[2] * e; if (Math.abs(x) < 57.7 && z > -47.3 && z < 47.7 && !inside(prims, x, y, z, i)) open = true; }
      if (!open) return; if (side === 3 && p.y0 < -0.35 && p.y0 > -0.45 && !(o[0] < 30 && Math.abs(p.x) < 31 && p.z < 4 && p.z > -34)) return; if (side === 3 && p.y0 < -3) return;
      faces.push({ prim: i, side, o, du, dv, n: nn, lu, lv, x: 0, y: 0, w: Math.max(2, Math.min(700, Math.round(lu * LM.density) + 1)), h: Math.max(2, Math.min(600, Math.round(lv * LM.density) + 1)), mat: side === 2 && p.floorMat ? p.floorMat : p.mat });
    };
    const { hx, hz, y0, y1, lo } = p, H = y1 - y0;
    if (p.k === 'box') {
      add(0, [hx, y0, -hz], [0, 0, 2 * hz], [0, H, 0], [1, 0, 0]); add(1, [-hx, y0, hz], [0, 0, -2 * hz], [0, H, 0], [-1, 0, 0]);
      add(4, [hx, y0, hz], [-2 * hx, 0, 0], [0, H, 0], [0, 0, 1]); add(5, [-hx, y0, -hz], [2 * hx, 0, 0], [0, H, 0], [0, 0, -1]);
      add(2, [-hx, y1, -hz], [2 * hx, 0, 0], [0, 0, 2 * hz], [0, 1, 0]); add(3, [-hx, y0, hz], [2 * hx, 0, 0], [0, 0, -2 * hz], [0, -1, 0]);
    } else if (p.k === 'ramp') {
      const k = Math.hypot(2 * hz, y1 - lo); add(2, [-hx, lo, -hz], [2 * hx, 0, 0], [0, y1 - lo, 2 * hz], [0, (2 * hz) / k, -(y1 - lo) / k]);
      add(0, [hx, y0, -hz], [0, 0, 2 * hz], [0, H, 0], [1, 0, 0]); add(1, [-hx, y0, hz], [0, 0, -2 * hz], [0, H, 0], [-1, 0, 0]); add(4, [hx, y0, hz], [-2 * hx, 0, 0], [0, H, 0], [0, 0, 1]);
      if (lo - y0 < 0.6) add(3, [-hx, y0, hz], [2 * hx, 0, 0], [0, 0, -2 * hz], [0, -1, 0]);
    }
  });
  // Shelf packing, tallest first; ties broken by index so the layout is stable.
  const order = faces.map((_, i) => i).sort((a, b) => faces[b]!.h - faces[a]!.h || a - b); let x = 0, y = 0, shelf = 0;
  for (const i of order) { const f = faces[i]!; if (x + f.w > LM.w) { x = 0; y += shelf; shelf = 0; } f.x = x; f.y = y; x += f.w; shelf = Math.max(shelf, f.h); }
  return { faces, used: y + shelf };
}
/** Lightmap UV for face coordinates (a,b) in 0..1; texel centres sit on the face edges. */
export const lmUv = (f: LmFace, a: number, b: number): [number, number] => [(f.x + 0.5 + a * (f.w - 1)) / LM.w, (f.y + 0.5 + b * (f.h - 1)) / LM.h];

export function layoutHash(faces: readonly LmFace[]): string { let h = 2166136261; for (const f of faces) for (const v of [f.x, f.y, f.w, f.h, Math.round(f.o[0] * 100), Math.round(f.o[1] * 100), Math.round(f.o[2] * 100)]) h = Math.imul(h ^ v, 16777619); return (h >>> 0).toString(16); }

export interface WorldPart extends MeshData { uv2: number[] }
export function meshWorld(prims: readonly Prim[], faces: readonly LmFace[]): Map<string, WorldPart> {
  const parts = new Map<string, WorldPart>();
  const get = (m: string) => { let p = parts.get(m); if (!p) parts.set(m, (p = { pos: [], nrm: [], uv: [], uv2: [], col: [], idx: [], bone: [] })); return p; };
  const quad = (g: WorldPart, f: LmFace, pts: [number, number, number][], ab: [number, number][], n: [number, number, number], tile: number) => {
    const b = g.pos.length / 3, ax = Math.abs(n[0]), ay = Math.abs(n[1]), az = Math.abs(n[2]);
    pts.forEach((q, i) => { g.pos.push(...q); g.nrm.push(...n); const u = ay > 0.7 ? q[0] : ax > az ? q[2] : q[0], v = ay > 0.7 ? q[2] : -q[1]; g.uv.push(u / tile, v / tile); g.uv2.push(...lmUv(f, ...ab[i]!)); });
    const [p, q, r] = pts as unknown as [number[], number[], number[]], e = q.map((v, i) => v - p[i]!), h = r.map((v, i) => v - p[i]!), d = (e[1]! * h[2]! - e[2]! * h[1]!) * n[0] + (e[2]! * h[0]! - e[0]! * h[2]!) * n[1] + (e[0]! * h[1]! - e[1]! * h[0]!) * n[2];
    if (d > 0) g.idx.push(b, b + 1, b + 2, b, b + 2, b + 3); else g.idx.push(b, b + 2, b + 1, b, b + 3, b + 2);
  };
  const P = (f: LmFace, a: number, b: number): [number, number, number] => [f.o[0] + f.du[0] * a + f.dv[0] * b, f.o[1] + f.du[1] * a + f.dv[1] * b, f.o[2] + f.du[2] * a + f.dv[2] * b];
  for (const f of faces) {
    const p = prims[f.prim]!, tile = TILE[f.mat] ?? 2; let g = get(f.mat);
    if (p.k === 'ramp' && f.side === 2 && p.stairs) {
      // Collision is a smooth ramp; the eye sees steps with orange nosings.
      const rise = f.dv[1], n = Math.max(2, Math.round(Math.abs(rise) / 0.18)), c = Math.cos(p.yaw), s = Math.sin(p.yaw), up = rise > 0;
      for (let i = 0; i < n; i++) {
        const b0 = i / n, b1 = (i + 1) / n, l0 = P(f, 0, b0), r0 = P(f, 1, b0), l1 = P(f, 0, b1), r1 = P(f, 1, b1), y = (up ? l1[1] : l0[1]) - 0.09, yb = y - Math.abs(rise) / n; const fz: [number, number, number] = up ? [-s, 0, -c] : [s, 0, c];
        quad(g, f, [[l0[0], y, l0[2]], [r0[0], y, r0[2]], [r1[0], y, r1[2]], [l1[0], y, l1[2]]], [[0, b0], [1, b0], [1, b1], [0, b1]], [0, 1, 0], tile);
        const A = up ? l0 : l1, B = up ? r0 : r1, bb = up ? b0 : b1; quad(g, f, [[A[0], yb, A[2]], [B[0], yb, B[2]], [B[0], y, B[2]], [A[0], y, A[2]]], [[0, bb], [1, bb], [1, bb], [0, bb]], fz, tile);
        g = get('orange'); const e = 0.004, nx = fz[0] * e, nz = fz[2] * e; quad(g, f, [[A[0] + nx, y - 0.035, A[2] + nz], [B[0] + nx, y - 0.035, B[2] + nz], [B[0] + nx, y + e, B[2] + nz], [A[0] + nx, y + e, A[2] + nz]], [[0, bb], [1, bb], [1, bb], [0, bb]], fz, 3); g = get(f.mat);
      }
      continue;
    }
    if (p.k === 'ramp' && (f.side === 0 || f.side === 1)) {
      const t = (z: number) => (p.lo + (p.y1 - p.lo) * z - p.y0) / (p.y1 - p.y0), a0 = f.side === 0 ? 0 : 1, h0 = t(a0), h1 = t(1 - a0);
      quad(g, f, [P(f, 0, 0), P(f, 1, 0), P(f, 1, h1), P(f, 0, h0)], [[0, 0], [1, 0], [1, h1], [0, h0]], f.n, tile); continue;
    }
    quad(g, f, [P(f, 0, 0), P(f, 1, 0), P(f, 1, 1), P(f, 0, 1)], [[0, 0], [1, 0], [1, 1], [0, 1]], f.n, tile);
  }
  return parts;
}
