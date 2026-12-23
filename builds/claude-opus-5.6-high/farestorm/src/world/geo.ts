/** Engine-agnostic triangle accumulator. Winding is fixed up against a requested normal. */
import { V3 } from "../core/math";

export type RGB = readonly [number, number, number];
export interface Buf { p: number[]; n: number[]; uv: number[]; c: number[]; i: number[] }
export const newBuf = (): Buf => ({ p: [], n: [], uv: [], c: [], i: [] });

/** Parse "#rrggbb" into linear-space RGB (vertex colours multiply linear albedo). */
export function hex(h: string, mul = 1): RGB {
  const v = parseInt(h.slice(1), 16), f = (x: number): number => Math.pow(x / 255, 2.2) * mul;
  return [f((v >> 16) & 255), f((v >> 8) & 255), f(v & 255)];
}
export const shade = (c: RGB, k: number): RGB => [c[0] * k, c[1] * k, c[2] * k];

const sub = (a: V3, b: V3): V3 => ({ x: a.x - b.x, y: a.y - b.y, z: a.z - b.z });
export const crossV = (a: V3, b: V3): V3 => ({ x: a.y * b.z - a.z * b.y, y: a.z * b.x - a.x * b.z, z: a.x * b.y - a.y * b.x });
export const normV = (a: V3): V3 => { const l = Math.hypot(a.x, a.y, a.z) || 1; return { x: a.x / l, y: a.y / l, z: a.z / l }; };

export class GeoSet {
  readonly bufs = new Map<string, Buf>();
  chunk = "0";
  setChunkAt(x: number, z: number): void { this.chunk = `${Math.floor((x + 700) / 235)}_${Math.floor((z + 540) / 215)}`; }
  buf(mat: string): Buf {
    const k = `${mat}|${this.chunk}`;
    let b = this.bufs.get(k);
    if (!b) { b = newBuf(); this.bufs.set(k, b); }
    return b;
  }
  /** Triangle with per-vertex normals and uvs; `up` orients the winding. */
  tri(mat: string, a: V3, b: V3, c: V3, na: V3, nb: V3, nc: V3, ua: number[], ub: number[], uc: number[], col: RGB): void {
    const B = this.buf(mat), g = crossV(sub(b, a), sub(c, a));
    const flip = g.x * (na.x + nb.x + nc.x) + g.y * (na.y + nb.y + nc.y) + g.z * (na.z + nb.z + nc.z) < 0;
    const k = B.p.length / 3;
    B.p.push(a.x, a.y, a.z, b.x, b.y, b.z, c.x, c.y, c.z);
    B.n.push(na.x, na.y, na.z, nb.x, nb.y, nb.z, nc.x, nc.y, nc.z);
    B.uv.push(ua[0], ua[1], ub[0], ub[1], uc[0], uc[1]);
    for (let q = 0; q < 3; q++) B.c.push(col[0], col[1], col[2], 1);
    if (flip) B.i.push(k, k + 2, k + 1); else B.i.push(k, k + 1, k + 2);
  }
  /** Flat quad a-b-c-d (perimeter order) facing `n`. */
  quad(mat: string, a: V3, b: V3, c: V3, d: V3, n: V3, col: RGB, uv?: number[][]): void {
    const B = this.buf(mat), g = crossV(sub(b, a), sub(c, a)), g2 = crossV(sub(c, a), sub(d, a));
    const flip = (g.x + g2.x) * n.x + (g.y + g2.y) * n.y + (g.z + g2.z) * n.z < 0;
    const k = B.p.length / 3, u = uv ?? [a, b, c, d].map((q) => [q.x, q.z]);
    B.p.push(a.x, a.y, a.z, b.x, b.y, b.z, c.x, c.y, c.z, d.x, d.y, d.z);
    for (let q = 0; q < 4; q++) { B.n.push(n.x, n.y, n.z); B.uv.push(u[q][0], u[q][1]); B.c.push(col[0], col[1], col[2], 1); }
    if (flip) B.i.push(k, k + 2, k + 1, k, k + 3, k + 2); else B.i.push(k, k + 1, k + 2, k, k + 2, k + 3);
  }
  /** Regular grid surface; pos(u,v) for u,v in 0..1. Ground surfaces use world-space uvs. */
  patch(mat: string, nu: number, nv: number, pos: (u: number, v: number) => V3, col: RGB, sink?: (a: V3, b: V3, c: V3) => void): void {
    const pts: V3[][] = [];
    for (let a = 0; a <= nu; a++) { pts.push([]); for (let b = 0; b <= nv; b++) pts[a].push(pos(a / nu, b / nv)); }
    const nor = (a: number, b: number): V3 => {
      const a0 = pts[Math.max(0, a - 1)][b], a1 = pts[Math.min(nu, a + 1)][b], b0 = pts[a][Math.max(0, b - 1)], b1 = pts[a][Math.min(nv, b + 1)];
      const g = normV(crossV(sub(b1, b0), sub(a1, a0)));
      return g.y < 0 ? { x: -g.x, y: -g.y, z: -g.z } : g;
    };
    const B = this.buf(mat), k0 = B.p.length / 3;
    for (let a = 0; a <= nu; a++) for (let b = 0; b <= nv; b++) {
      const p = pts[a][b], n = nor(a, b);
      B.p.push(p.x, p.y, p.z); B.n.push(n.x, n.y, n.z); B.uv.push(p.x, p.z); B.c.push(col[0], col[1], col[2], 1);
    }
    const id = (a: number, b: number): number => k0 + a * (nv + 1) + b;
    for (let a = 0; a < nu; a++) for (let b = 0; b < nv; b++) {
      const A = pts[a][b], C = pts[a + 1][b], D = pts[a + 1][b + 1], E = pts[a][b + 1];
      const up = crossV(sub(C, A), sub(D, A)).y > 0;
      if (up) B.i.push(id(a, b), id(a + 1, b), id(a + 1, b + 1), id(a, b), id(a + 1, b + 1), id(a, b + 1));
      else B.i.push(id(a, b), id(a + 1, b + 1), id(a + 1, b), id(a, b), id(a, b + 1), id(a + 1, b + 1));
      if (sink) { sink(A, C, D); sink(A, D, E); }
    }
  }
  /** Oriented box centred at (x,y,z) with full sizes; yaw turns +z toward (sin, cos). */
  box(mat: string, x: number, y: number, z: number, sx: number, sy: number, sz: number, yaw: number, col: RGB, topCol: RGB = col, pitch = 0): void {
    const s = Math.sin(yaw), c = Math.cos(yaw), sp = Math.sin(pitch), cp = Math.cos(pitch);
    const P = (a: number, b: number, d: number): V3 => {
      const lx = (a * sx) / 2, ly0 = (b * sy) / 2, lz0 = (d * sz) / 2, ly = ly0 * cp + lz0 * sp, lz = lz0 * cp - ly0 * sp;
      return { x: x + lx * c + lz * s, y: y + ly, z: z - lx * s + lz * c };
    };
    const N = (a: number, b0: number, d0: number): V3 => { const b = b0 * cp + d0 * sp, d = d0 * cp - b0 * sp; return { x: a * c + d * s, y: b, z: -a * s + d * c }; };
    const uv = (w: number, h: number): number[][] => [[0, 0], [w, 0], [w, h], [0, h]];
    this.quad(mat, P(-1, 1, -1), P(1, 1, -1), P(1, 1, 1), P(-1, 1, 1), N(0, 1, 0), topCol, uv(sx, sz));
    this.quad(mat, P(-1, -1, -1), P(1, -1, -1), P(1, -1, 1), P(-1, -1, 1), N(0, -1, 0), col, uv(sx, sz));
    this.quad(mat, P(-1, -1, 1), P(1, -1, 1), P(1, 1, 1), P(-1, 1, 1), N(0, 0, 1), col, uv(sx, sy));
    this.quad(mat, P(-1, -1, -1), P(1, -1, -1), P(1, 1, -1), P(-1, 1, -1), N(0, 0, -1), col, uv(sx, sy));
    this.quad(mat, P(1, -1, -1), P(1, -1, 1), P(1, 1, 1), P(1, 1, -1), N(1, 0, 0), col, uv(sz, sy));
    this.quad(mat, P(-1, -1, -1), P(-1, -1, 1), P(-1, 1, 1), P(-1, 1, -1), N(-1, 0, 0), col, uv(sz, sy));
  }
  /** Vertical tapered cylinder / cone / prism. */
  cyl(mat: string, x: number, y0: number, z: number, r0: number, r1: number, h: number, seg: number, col: RGB, cap = true, rot = 0): void {
    const sl = (r0 - r1) / Math.max(0.01, h);
    for (let k = 0; k < seg; k++) {
      const a = rot + (k / seg) * Math.PI * 2, b = rot + ((k + 1) / seg) * Math.PI * 2;
      const P = (t: number, r: number, y: number): V3 => ({ x: x + Math.sin(t) * r, y, z: z + Math.cos(t) * r });
      const flat = seg <= 6, m = (a + b) / 2;
      const N = (t: number): V3 => normV({ x: Math.sin(flat ? m : t), y: sl, z: Math.cos(flat ? m : t) });
      this.tri(mat, P(a, r0, y0), P(b, r0, y0), P(b, r1, y0 + h), N(a), N(b), N(b), [k, 0], [k + 1, 0], [k + 1, h], col);
      if (r1 > 0.001) this.tri(mat, P(a, r0, y0), P(b, r1, y0 + h), P(a, r1, y0 + h), N(a), N(b), N(a), [k, 0], [k + 1, h], [k, h], col);
      if (cap && r1 > 0.001) { const U = { x: 0, y: 1, z: 0 }; this.tri(mat, { x, y: y0 + h, z }, P(a, r1, y0 + h), P(b, r1, y0 + h), U, U, U, [0, 0], [1, 0], [1, 1], col); }
    }
  }
  /** Ellipsoid, or an upper dome when `half`. */
  ball(mat: string, x: number, y: number, z: number, rx: number, ry: number, rz: number, seg: number, col: RGB, half = false, yaw = 0): void {
    const rings = Math.max(3, Math.floor(seg / 2)), s = Math.sin(yaw), c = Math.cos(yaw);
    const P = (a: number, e: number): [V3, V3] => {
      const lx = Math.cos(e) * Math.sin(a), ly = Math.sin(e), lz = Math.cos(e) * Math.cos(a);
      const w = (qx: number, qy: number, qz: number): V3 => ({ x: qx * c + qz * s, y: qy, z: -qx * s + qz * c });
      const p = w(lx * rx, ly * ry, lz * rz), n = normV(w(lx / rx, ly / ry, lz / rz));
      return [{ x: x + p.x, y: y + p.y, z: z + p.z }, n];
    };
    const e0 = half ? 0 : -Math.PI / 2;
    for (let r = 0; r < rings; r++) for (let k = 0; k < seg; k++) {
      const ea = lerpN(e0, Math.PI / 2, r / rings), eb = lerpN(e0, Math.PI / 2, (r + 1) / rings);
      const a = (k / seg) * Math.PI * 2, b = ((k + 1) / seg) * Math.PI * 2;
      const [p1, n1] = P(a, ea), [p2, n2] = P(b, ea), [p3, n3] = P(b, eb), [p4, n4] = P(a, eb), u = [0, 0];
      this.tri(mat, p1, p2, p3, n1, n2, n3, u, u, u, col);
      if (r < rings - 1) this.tri(mat, p1, p3, p4, n1, n3, n4, u, u, u, col);
    }
  }
  /** Round bar between two points. */
  bar(mat: string, a: V3, b: V3, r: number, col: RGB, seg = 6): void {
    const d = normV(sub(b, a)), ref = Math.abs(d.y) > 0.9 ? { x: 1, y: 0, z: 0 } : { x: 0, y: 1, z: 0 };
    const s = normV(crossV(ref, d)), t = crossV(d, s);
    for (let k = 0; k < seg; k++) {
      const N = (q: number): V3 => { const a0 = (q / seg) * Math.PI * 2, c0 = Math.cos(a0), s0 = Math.sin(a0); return { x: s.x * c0 + t.x * s0, y: s.y * c0 + t.y * s0, z: s.z * c0 + t.z * s0 }; };
      const n0 = N(k), n1 = N(k + 1), o = (p: V3, n: V3): V3 => ({ x: p.x + n.x * r, y: p.y + n.y * r, z: p.z + n.z * r }), u = [0, 0];
      this.tri(mat, o(a, n0), o(a, n1), o(b, n1), n0, n1, n1, u, u, u, col);
      this.tri(mat, o(a, n0), o(b, n1), o(b, n0), n0, n1, n0, u, u, u, col);
    }
  }
}
const lerpN = (a: number, b: number, t: number): number => a + (b - a) * t;
