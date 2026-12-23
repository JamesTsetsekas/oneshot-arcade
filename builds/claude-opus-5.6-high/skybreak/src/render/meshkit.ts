import { Mesh } from '@babylonjs/core/Meshes/mesh';
import { VertexData } from '@babylonjs/core/Meshes/mesh.vertexData';
import type { Scene } from '@babylonjs/core/scene';
import type { Vec3 } from '../shared/math';

export type RGB = [number, number, number];
export const rgb = (hex: number): RGB => [((hex >> 16) & 255) / 255, ((hex >> 8) & 255) / 255, (hex & 255) / 255];
export const shade = (c: RGB, k: number): RGB => [c[0] * k, c[1] * k, c[2] * k];

/** Accumulates geometry with position, normal, colour (+AO in alpha) and a (u, v, material, random) attribute. */
export class Geo {
  p: number[] = []; n: number[] = []; c: number[] = []; m: number[] = []; i: number[] = [];
  get verts(): number { return this.p.length / 3; }

  vert(x: number, y: number, z: number, nx: number, ny: number, nz: number, c: RGB, ao: number, u: number, v: number, mat: number, r: number): number {
    this.p.push(x, y, z); this.n.push(nx, ny, nz); this.c.push(c[0], c[1], c[2], ao); this.m.push(u, v, mat, r);
    return this.verts - 1;
  }
  tri(a: number, b: number, c: number): void { this.i.push(a, b, c); }

  /** Quad from four corners (CCW seen from outside in Babylon's left-handed space), subdivided for AO. */
  quad(a: Vec3, b: Vec3, c: Vec3, d: Vec3, nrm: Vec3, col: RGB, mat: number, r: number, su: number, sv: number, u0: number, v0: number, u1: number, v1: number, ao?: (x: number, y: number, z: number, n: Vec3) => number): void {
    const base = this.verts;
    for (let j = 0; j <= sv; j++) for (let k = 0; k <= su; k++) {
      const s = k / su, t = j / sv;
      const x = (a.x * (1 - s) + b.x * s) * (1 - t) + (d.x * (1 - s) + c.x * s) * t;
      const y = (a.y * (1 - s) + b.y * s) * (1 - t) + (d.y * (1 - s) + c.y * s) * t;
      const z = (a.z * (1 - s) + b.z * s) * (1 - t) + (d.z * (1 - s) + c.z * s) * t;
      this.vert(x, y, z, nrm.x, nrm.y, nrm.z, col, ao ? ao(x, y, z, nrm) : 1, u0 + (u1 - u0) * s, v0 + (v1 - v0) * t, mat, r);
    }
    for (let j = 0; j < sv; j++) for (let k = 0; k < su; k++) { const q = base + j * (su + 1) + k; this.i.push(q, q + 1, q + su + 2, q, q + su + 2, q + su + 1); }
  }

  /** Axis-aligned box in local space, optionally tapered at the top. */
  box(cx: number, cy: number, cz: number, w: number, h: number, d: number, col: RGB, mat = 0, taper = 1, taperZ = taper): this {
    const x = w / 2, y = h / 2, z = d / 2, tx = x * taper, tz = z * taperZ, r = 0.5;
    const P = (sx: number, sy: number, sz: number): Vec3 => ({ x: cx + sx * (sy > 0 ? tx : x), y: cy + sy * y, z: cz + sz * (sy > 0 ? tz : z) });
    const q = (a: Vec3, b: Vec3, c: Vec3, e: Vec3, n: Vec3, u: number, v: number): void => this.quad(a, b, c, e, n, col, mat, r, 1, 1, 0, 0, u, v);
    q(P(-1, -1, -1), P(1, -1, -1), P(1, 1, -1), P(-1, 1, -1), { x: 0, y: 0, z: -1 }, w, h);
    q(P(1, -1, 1), P(-1, -1, 1), P(-1, 1, 1), P(1, 1, 1), { x: 0, y: 0, z: 1 }, w, h);
    q(P(1, -1, -1), P(1, -1, 1), P(1, 1, 1), P(1, 1, -1), { x: 1, y: 0, z: 0 }, d, h);
    q(P(-1, -1, 1), P(-1, -1, -1), P(-1, 1, -1), P(-1, 1, 1), { x: -1, y: 0, z: 0 }, d, h);
    q(P(-1, 1, -1), P(1, 1, -1), P(1, 1, 1), P(-1, 1, 1), { x: 0, y: 1, z: 0 }, w, d);
    q(P(-1, -1, 1), P(1, -1, 1), P(1, -1, -1), P(-1, -1, -1), { x: 0, y: -1, z: 0 }, w, d);
    return this;
  }

  /** Surface of revolution around an axis: profile is [radius, along] pairs. */
  lathe(profile: readonly (readonly [number, number])[], seg: number, col: RGB | ((t: number) => RGB), mat = 0, axis: 'y' | 'z' = 'y', ox = 0, oy = 0, oz = 0, sx = 1, sz = 1): this {
    const base = this.verts, N = profile.length;
    for (let j = 0; j < N; j++) {
      const [r, h] = profile[j]!, a = profile[Math.max(0, j - 1)]!, b = profile[Math.min(N - 1, j + 1)]!;
      const dr = b[0] - a[0], dh = b[1] - a[1], l = Math.hypot(dr, dh) || 1, nr = dh / l, nh = -dr / l;
      const cc = typeof col === 'function' ? col(j / (N - 1)) : col;
      for (let i = 0; i <= seg; i++) {
        const t = (i / seg) * Math.PI * 2, s = Math.sin(t), c = Math.cos(t);
        if (axis === 'y') this.vert(ox + s * r * sx, oy + h, oz + c * r * sz, s * nr, nh, c * nr, cc, 1, (i / seg) * r * 6.28, h, mat, 0.5);
        else this.vert(ox + s * r * sx, oy + c * r * sz, oz + h, s * nr, c * nr, nh, cc, 1, (i / seg) * r * 6.28, h, mat, 0.5);
      }
    }
    for (let j = 0; j + 1 < N; j++) for (let i = 0; i < seg; i++) {
      const q = base + j * (seg + 1) + i, w = q + seg + 1;
      if (axis === 'y') this.i.push(q, w + 1, q + 1, q, w, w + 1); else this.i.push(q, q + 1, w + 1, q, w + 1, w);
    }
    return this;
  }
  /** Rounded capsule-like limb between y0 and y1. */
  limb(y0: number, y1: number, r0: number, r1: number, col: RGB, mat = 7, sx = 1, sz = 1, seg = 10, ox = 0, oz = 0): this {
    const pr: [number, number][] = [];
    for (let i = 0; i <= 3; i++) { const a = -Math.PI / 2 + (i / 3) * (Math.PI / 2); pr.push([Math.max(0.0005, Math.cos(a) * r0), y0 + Math.sin(a) * r0]); }
    for (let i = 0; i <= 3; i++) { const a = (i / 3) * (Math.PI / 2); pr.push([Math.max(0.0005, Math.cos(a) * r1), y1 + Math.sin(a) * r1]); }
    return this.lathe(pr, seg, col, mat, 'y', ox, 0, oz, sx, sz);
  }
  ball(x: number, y: number, z: number, r: number, col: RGB, mat = 7, sx = 1, sy = 1, sz = 1, seg = 12): this {
    const pr: [number, number][] = [], n = Math.max(5, seg >> 1);
    for (let i = 0; i <= n; i++) { const a = -Math.PI / 2 + (i / n) * Math.PI; pr.push([Math.max(0.0005, Math.cos(a) * r), Math.sin(a) * r * sy]); }
    return this.lathe(pr, seg, col, mat, 'y', x, y, z, sx, sz);
  }

  /** Transform everything added since a vertex index. */
  xform(from: number, f: (v: Vec3) => Vec3, nf: (v: Vec3) => Vec3 = (v) => v): this {
    for (let k = from; k < this.verts; k++) {
      const v = f({ x: this.p[k * 3]!, y: this.p[k * 3 + 1]!, z: this.p[k * 3 + 2]! }); this.p[k * 3] = v.x; this.p[k * 3 + 1] = v.y; this.p[k * 3 + 2] = v.z;
      const n = nf({ x: this.n[k * 3]!, y: this.n[k * 3 + 1]!, z: this.n[k * 3 + 2]! }); this.n[k * 3] = n.x; this.n[k * 3 + 1] = n.y; this.n[k * 3 + 2] = n.z;
    }
    return this;
  }
  rot(from: number, axis: 'x' | 'y' | 'z', a: number, ox = 0, oy = 0, oz = 0): this {
    const c = Math.cos(a), s = Math.sin(a);
    const R = (v: Vec3): Vec3 => axis === 'x' ? { x: v.x, y: v.y * c - v.z * s, z: v.y * s + v.z * c } : axis === 'y' ? { x: v.x * c + v.z * s, y: v.y, z: -v.x * s + v.z * c } : { x: v.x * c - v.y * s, y: v.x * s + v.y * c, z: v.z };
    return this.xform(from, (v) => { const q = R({ x: v.x - ox, y: v.y - oy, z: v.z - oz }); return { x: q.x + ox, y: q.y + oy, z: q.z + oz }; }, R);
  }

  mesh(name: string, scene: Scene): Mesh {
    const m = new Mesh(name, scene), vd = new VertexData();
    vd.positions = new Float32Array(this.p); vd.normals = new Float32Array(this.n); vd.colors = new Float32Array(this.c);
    vd.indices = this.verts > 65535 ? new Uint32Array(this.i) : new Uint16Array(this.i);
    vd.applyToMesh(m);
    m.setVerticesData('matuv', new Float32Array(this.m), false, 4);
    m.isPickable = false; m.hasVertexAlpha = false; m.doNotSyncBoundingInfo = true;
    return m;
  }
}
