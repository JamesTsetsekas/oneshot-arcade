import { Mesh } from '@babylonjs/core/Meshes/mesh';
import { VertexData } from '@babylonjs/core/Meshes/mesh.vertexData';
import type { Material } from '@babylonjs/core/Materials/material';
import type { Scene } from '@babylonjs/core/scene';
import type { P2 } from '../core/math';

export type RGB = readonly [number, number, number];
export const rgb = (hex: number, k = 1): RGB => { const f = (v: number): number => Math.pow(v / 255, 2.2) * k; return [f((hex >> 16) & 255), f((hex >> 8) & 255), f(hex & 255)]; };
export const mul = (c: RGB, k: number): RGB => [c[0] * k, c[1] * k, c[2] * k];
export const mix = (a: RGB, b: RGB, t: number): RGB => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];

/** Growable triangle soup with a local transform; everything static in the city is batched through this. */
export class Mesher {
  pos: number[] = []; nor: number[] = []; uv: number[] = []; col: number[] = []; idx: number[] = [];
  private ox = 0; private oy = 0; private oz = 0; private c = 1; private s = 0;
  color: RGB = [1, 1, 1];
  get empty(): boolean { return this.idx.length === 0; }
  at(x: number, y: number, z: number, yaw = 0): this { this.ox = x; this.oy = y; this.oz = z; this.c = Math.cos(yaw); this.s = Math.sin(yaw); return this; }
  vert(x: number, y: number, z: number, nx: number, ny: number, nz: number, u: number, v: number, col: RGB = this.color): number {
    const { c, s } = this;
    this.pos.push(this.ox + c * x + s * z, this.oy + y, this.oz - s * x + c * z); this.nor.push(c * nx + s * nz, ny, -s * nx + c * nz); this.uv.push(u, v); this.col.push(col[0], col[1], col[2], 1);
    return this.pos.length / 3 - 1;
  }
  tri(a: number, b: number, c: number): void { this.idx.push(a, b, c); }
  /** Corners in order: bottom-left, bottom-right, top-right, top-left as seen from the front. */
  quad(a: number[], b: number[], c: number[], d: number[], uv: [number, number, number, number] = [0, 0, 1, 1], colBottom: RGB = this.color, colTop: RGB = colBottom): void {
    const ux = c[0]! - a[0]!, uy = c[1]! - a[1]!, uz = c[2]! - a[2]!, vx = d[0]! - b[0]!, vy = d[1]! - b[1]!, vz = d[2]! - b[2]!; // diagonals, so triangles passed as quads still get a normal
    let nx = vy * uz - vz * uy, ny = vz * ux - vx * uz, nz = vx * uy - vy * ux; const l = Math.hypot(nx, ny, nz) || 1; nx /= l; ny /= l; nz /= l;
    const i = this.vert(a[0]!, a[1]!, a[2]!, nx, ny, nz, uv[0], uv[1], colBottom); this.vert(b[0]!, b[1]!, b[2]!, nx, ny, nz, uv[2], uv[1], colBottom); this.vert(c[0]!, c[1]!, c[2]!, nx, ny, nz, uv[2], uv[3], colTop); this.vert(d[0]!, d[1]!, d[2]!, nx, ny, nz, uv[0], uv[3], colTop);
    this.idx.push(i, i + 1, i + 2, i, i + 2, i + 3);
  }
  /** Axis-aligned box in the current local frame; UVs are in metres times `us`. */
  box(cx: number, cy: number, cz: number, w: number, h: number, d: number, us = 1, skipBottom = true, taper = 1): void {
    const x = w / 2, y = h / 2, z = d / 2, tx = x * taper, tz = z * taper;
    const P = (px: number, py: number, pz: number): number[] => [cx + px, cy + py, cz + pz];
    const f = (a: number[], b: number[], c: number[], e: number[], lw: number, lh: number): void => this.quad(a, b, c, e, [0, 0, lw * us, lh * us]);
    f(P(x, -y, z), P(-x, -y, z), P(-tx, y, tz), P(tx, y, tz), w, h); f(P(-x, -y, -z), P(x, -y, -z), P(tx, y, -tz), P(-tx, y, -tz), w, h);
    f(P(x, -y, -z), P(x, -y, z), P(tx, y, tz), P(tx, y, -tz), d, h); f(P(-x, -y, z), P(-x, -y, -z), P(-tx, y, -tz), P(-tx, y, tz), d, h);
    f(P(-tx, y, -tz), P(tx, y, -tz), P(tx, y, tz), P(-tx, y, tz), w, d); if (!skipBottom) f(P(-x, -y, z), P(x, -y, z), P(x, -y, -z), P(-x, -y, -z), w, d);
  }
  /** Surface of revolution around local y. profile = [radius, height][] from bottom to top. */
  lathe(cx: number, cy: number, cz: number, profile: readonly (readonly [number, number])[], seg = 10, flat = false, sx = 1, sz = 1): void {
    for (let j = 0; j + 1 < profile.length; j++) {
      const [r0, y0] = profile[j]!, [r1, y1] = profile[j + 1]!, dr = r1 - r0, dy = y1 - y0, l = Math.hypot(dr, dy) || 1, ny = -dr / l, nr = dy / l;
      for (let i = 0; i < seg; i++) {
        const a0 = (i / seg) * Math.PI * 2, a1 = ((i + 1) / seg) * Math.PI * 2, am = (a0 + a1) / 2, na0 = flat ? am : a0, na1 = flat ? am : a1;
        const v = (a: number, na: number, r: number, y: number, u: number, w: number): number => this.vert(cx + Math.cos(a) * r * sx, cy + y, cz + Math.sin(a) * r * sz, Math.cos(na) * nr, ny, Math.sin(na) * nr, u, w);
        const A = v(a0, na0, r0, y0, i / seg, y0), B = v(a1, na1, r0, y0, (i + 1) / seg, y0), C = v(a1, na1, r1, y1, (i + 1) / seg, y1), D = v(a0, na0, r1, y1, i / seg, y1);
        this.idx.push(A, B, C, A, C, D);
      }
    }
  }
  /** Tube between two points. */
  tube(a: readonly number[], b: readonly number[], r0: number, r1 = r0, seg = 6): void {
    const dx = b[0]! - a[0]!, dy = b[1]! - a[1]!, dz = b[2]! - a[2]!, l = Math.hypot(dx, dy, dz) || 1, d = [dx / l, dy / l, dz / l];
    const h = Math.abs(d[1]!) > 0.9 ? [1, 0, 0] : [0, 1, 0]; let ux = h[1]! * d[2]! - h[2]! * d[1]!, uy = h[2]! * d[0]! - h[0]! * d[2]!, uz = h[0]! * d[1]! - h[1]! * d[0]!; const ul = Math.hypot(ux, uy, uz); ux /= ul; uy /= ul; uz /= ul;
    const vx = d[1]! * uz - d[2]! * uy, vy = d[2]! * ux - d[0]! * uz, vz = d[0]! * uy - d[1]! * ux, base = this.pos.length / 3;
    for (let i = 0; i <= seg; i++) { const t = (i / seg) * Math.PI * 2, c = Math.cos(t), s = Math.sin(t), nx = ux * c + vx * s, ny = uy * c + vy * s, nz = uz * c + vz * s; this.vert(a[0]! + nx * r0, a[1]! + ny * r0, a[2]! + nz * r0, nx, ny, nz, i / seg, 0); this.vert(b[0]! + nx * r1, b[1]! + ny * r1, b[2]! + nz * r1, nx, ny, nz, i / seg, l); }
    for (let i = 0; i < seg; i++) { const q = base + i * 2; this.idx.push(q, q + 1, q + 3, q, q + 3, q + 2); }
  }
  /** Horizontal polygon fan for convex shapes. Winding is normalised so it faces up. */
  poly(pts: readonly P2[], y: (x: number, z: number) => number, us: number, col: RGB = this.color): void {
    let area = 0; for (let i = 0; i < pts.length; i++) { const p = pts[i]!, q = pts[(i + 1) % pts.length]!; area += p.x * q.z - q.x * p.z; }
    const P = area > 0 ? pts : [...pts].reverse(), b = this.pos.length / 3;
    for (const p of P) this.vert(p.x, y(p.x, p.z), p.z, 0, 1, 0, p.x * us, p.z * us, col);
    for (let i = 1; i + 1 < P.length; i++) this.idx.push(b, b + i, b + i + 1);
  }
  append(m: Mesher): void { const b = this.pos.length / 3; for (const v of m.pos) this.pos.push(v); for (const v of m.nor) this.nor.push(v); for (const v of m.uv) this.uv.push(v); for (const v of m.col) this.col.push(v); for (const i of m.idx) this.idx.push(i + b); }
  build(name: string, scene: Scene, mat: Material | null): Mesh {
    const m = new Mesh(name, scene), d = new VertexData();
    d.positions = new Float32Array(this.pos); d.normals = new Float32Array(this.nor); d.uvs = new Float32Array(this.uv); d.colors = new Float32Array(this.col); d.indices = this.pos.length / 3 > 65535 ? new Uint32Array(this.idx) : new Uint16Array(this.idx);
    d.applyToMesh(m, false); m.material = mat; m.isPickable = false; m.hasVertexAlpha = false; m.doNotSyncBoundingInfo = true;
    return m;
  }
}
export function freeze(m: Mesh, shadows = false): Mesh { m.freezeWorldMatrix(); m.receiveShadows = true; m.metadata = { shadows }; return m; }
