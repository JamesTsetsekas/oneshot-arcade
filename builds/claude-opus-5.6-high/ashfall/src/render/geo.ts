import { Mesh } from '@babylonjs/core/Meshes/mesh';
import { VertexData } from '@babylonjs/core/Meshes/mesh.vertexData';
import type { Scene } from '@babylonjs/core/scene';
import { Rng } from '../core/rng';

/** Surface kinds understood by the ash shader; stored per vertex in uv.y. */
export const MAT = { cloth: 0, stone: 1, brick: 2, wood: 3, metal: 4, flesh: 5, ground: 6, tile: 7 } as const;
export type Hex = number;
export interface Style { c: Hex; m?: number; glow?: number; gloss?: number; /** vertical shade: multiplier at bottom */ shade?: number; jitter?: number }
type V3 = [number, number, number];
const lin = (v: number) => Math.pow(v, 2.2);
export const rgb = (h: Hex): V3 => [lin(((h >> 16) & 255) / 255), lin(((h >> 8) & 255) / 255), lin((h & 255) / 255)];

/** Tiny modelling kernel: every model in the game is composed from these calls. Row-vector 3x4 transforms. */
export class Geo {
  pos: number[] = []; nor: number[] = []; col: number[] = []; uv: number[] = []; idx: number[] = []; bi: number[] = []; bw: number[] = [];
  bone = 0; private stack: number[][] = []; private m: number[] = [1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0]; private rng = new Rng(7);
  /** Joint rest positions in model space, so parts can be authored relative to their bone. */
  joints: V3[] = [];
  at(b: number, f: () => void) { const old = this.bone; this.bone = b; const j = this.joints[b] ?? [0, 0, 0]; this.push(j[0], j[1], j[2]); f(); this.pop(); this.bone = old; return this; }
  push(x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, s: number | V3 = 1) {
    this.stack.push(this.m);
    const cx = Math.cos(rx), sx = Math.sin(rx), cy = Math.cos(ry), sy = Math.sin(ry), cz = Math.cos(rz), sz = Math.sin(rz);
    // v * Rz * Rx * Ry (matches Babylon yaw-pitch-roll)
    const Z = [cz, sz, 0, -sz, cz, 0, 0, 0, 1], X = [1, 0, 0, 0, cx, sx, 0, -sx, cx], Y = [cy, 0, -sy, 0, 1, 0, sy, 0, cy];
    const mul = (a: number[], b: number[]) => { const o: number[] = []; for (let r = 0; r < 3; r++) for (let c = 0; c < 3; c++) o.push(a[r * 3]! * b[c]! + a[r * 3 + 1]! * b[3 + c]! + a[r * 3 + 2]! * b[6 + c]!); return o; };
    let R = mul(mul(Z, X), Y); const sc: V3 = typeof s === 'number' ? [s, s, s] : s;
    R = R.map((v, i) => v * sc[Math.floor(i / 3)]!);
    const p = this.m, M = mul(R, p.slice(0, 9));
    this.m = [...M, x * p[0]! + y * p[3]! + z * p[6]! + p[9]!, x * p[1]! + y * p[4]! + z * p[7]! + p[10]!, x * p[2]! + y * p[5]! + z * p[8]! + p[11]!];
    return this;
  }
  pop() { this.m = this.stack.pop()!; return this; }
  private tp(x: number, y: number, z: number): V3 { const m = this.m; return [x * m[0]! + y * m[3]! + z * m[6]! + m[9]!, x * m[1]! + y * m[4]! + z * m[7]! + m[10]!, x * m[2]! + y * m[5]! + z * m[8]! + m[11]!]; }
  private vert(p: V3, n: V3, s: Style, k: number) {
    const c = rgb(s.c), j = 1 + (this.rng.next() - 0.5) * (s.jitter ?? 0.12), f = k * j;
    this.pos.push(...p); this.nor.push(...n); this.col.push(c[0] * f, c[1] * f, c[2] * f, s.glow ?? 0); this.uv.push(s.gloss ?? (s.m === MAT.metal ? 0.75 : 0.12), s.m ?? 0);
    this.bi.push(this.bone, 0, 0, 0); this.bw.push(1, 0, 0, 0);
    return this.pos.length / 3 - 1;
  }
  /** Flat-shaded polygon from local points. */
  poly(pts: V3[], s: Style, shade: number[] | number = 1) {
    const w = pts.map((p) => this.tp(...p)), a = w[0]!; let nx = 0, ny = 0, nz = 0;
    for (let i = 1; i < w.length - 1; i++) { const b = w[i]!, c = w[i + 1]!; const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2]; nx += uy * vz - uz * vy; ny += uz * vx - ux * vz; nz += ux * vy - uy * vx; }
    const l = Math.hypot(nx, ny, nz) || 1, n: V3 = [nx / l, ny / l, nz / l];
    const base = this.pos.length / 3; w.forEach((p, i) => this.vert(p, n, s, typeof shade === 'number' ? shade : shade[i]!));
    for (let i = 1; i < w.length - 1; i++) this.idx.push(base, base + i, base + i + 1);
    return this;
  }
  /** Box centred at (x,y,z); `tx,tz` scale the top face, `lean` shifts it. */
  box(x: number, y: number, z: number, w: number, h: number, d: number, s: Style, tx = 1, tz = 1, lean: [number, number] = [0, 0], r: V3 = [0, 0, 0]) {
    this.push(x, y, z, ...r);
    const a = w / 2, b = h / 2, c = d / 2, A = a * tx, C = c * tz, [lx, lz] = lean, lo = s.shade ?? 0.72;
    const p: V3[] = [[-a, -b, -c], [a, -b, -c], [a, -b, c], [-a, -b, c], [-A + lx, b, -C + lz], [A + lx, b, -C + lz], [A + lx, b, C + lz], [-A + lx, b, C + lz]];
    const q = (i: number, j: number, k: number, l: number) => this.poly([p[i]!, p[j]!, p[k]!, p[l]!], s, [i, j, k, l].map((v) => (v < 4 ? lo : 1)));
    q(4, 7, 6, 5); q(0, 1, 2, 3); q(0, 4, 5, 1); q(1, 5, 6, 2); q(2, 6, 7, 3); q(3, 7, 4, 0);
    return this.pop();
  }
  /** Lathe around Y from [radius, y] rows, bottom to top. */
  lathe(x: number, y: number, z: number, rows: [number, number][], seg: number, s: Style, smooth = true, r: V3 = [0, 0, 0], sq: [number, number] = [1, 1]) {
    this.push(x, y, z, ...r); const n = rows.length, y0 = rows[0]![1], y1 = rows[n - 1]![1], lo = s.shade ?? 0.72;
    const P = (i: number, k: number): V3 => { const a = (k / seg) * Math.PI * 2; return [Math.sin(a) * rows[i]![0] * sq[0], rows[i]![1], Math.cos(a) * rows[i]![0] * sq[1]]; };
    const sh = (i: number) => lo + (1 - lo) * ((rows[i]![1] - y0) / (y1 - y0 || 1));
    if (!smooth) { for (let i = 0; i < n - 1; i++) for (let k = 0; k < seg; k++) this.poly([P(i, k), P(i, k + 1), P(i + 1, k + 1), P(i + 1, k)], s, [sh(i), sh(i), sh(i + 1), sh(i + 1)]); }
    else {
      const base = this.pos.length / 3;
      for (let i = 0; i < n; i++) for (let k = 0; k <= seg; k++) {
        const a = (k / seg) * Math.PI * 2, i0 = Math.max(0, i - 1), i1 = Math.min(n - 1, i + 1), dr = rows[i1]![0] - rows[i0]![0], dy = rows[i1]![1] - rows[i0]![1], l = Math.hypot(dr, dy) || 1;
        this.vert(this.tp(...P(i, k)), this.dir(Math.sin(a) * (dy / l), -dr / l, Math.cos(a) * (dy / l)), s, sh(i));
      }
      for (let i = 0; i < n - 1; i++) for (let k = 0; k < seg; k++) { const a = base + i * (seg + 1) + k, b = a + 1, c = a + seg + 1, d = c + 1; this.idx.push(a, b, d, a, d, c); }
    }
    return this.pop();
  }
  private dir(x: number, y: number, z: number): V3 { const m = this.m, X = x * m[0]! + y * m[3]! + z * m[6]!, Y = x * m[1]! + y * m[4]! + z * m[7]!, Z = x * m[2]! + y * m[5]! + z * m[8]!, l = Math.hypot(X, Y, Z) || 1; return [X / l, Y / l, Z / l]; }
  cyl(x: number, y: number, z: number, r0: number, r1: number, h: number, s: Style, seg = 8, r: V3 = [0, 0, 0], smooth = true) {
    return this.lathe(x, y, z, [[0, -h / 2], [r0, -h / 2], [r0, -h / 2], [r1, h / 2], [r1, h / 2], [0, h / 2]], seg, s, smooth, r);
  }
  ball(x: number, y: number, z: number, r: number, s: Style, seg = 8, sq: V3 = [1, 1, 1]) {
    const rows: [number, number][] = []; const n = Math.max(4, seg - 2); for (let i = 0; i <= n; i++) { const a = -Math.PI / 2 + (i / n) * Math.PI; rows.push([Math.cos(a) * r, Math.sin(a) * r]); }
    this.push(x, y, z, 0, 0, 0, sq); this.lathe(0, 0, 0, rows, seg, s); return this.pop();
  }
  /** Extrude a 2D outline (counter-clockwise in XY, facing -Z) by depth d around z=0. */
  slab(pts: [number, number][], d: number, s: Style, x = 0, y = 0, z = 0, r: V3 = [0, 0, 0], bevel = 0) {
    this.push(x, y, z, ...r); const h = d / 2, cx = pts.reduce((a, p) => a + p[0], 0) / pts.length, cy = pts.reduce((a, p) => a + p[1], 0) / pts.length;
    const inner = pts.map(([a, b]) => [cx + (a - cx) * (1 - bevel), cy + (b - cy) * (1 - bevel)] as [number, number]);
    let area = 0; pts.forEach((p, i) => { const q = pts[(i + 1) % pts.length]!; area += p[0] * q[1] - q[0] * p[1]; });
    const o = area < 0 ? [...pts].reverse() : pts, inn = area < 0 ? [...inner].reverse() : inner;
    this.poly(inn.map((p) => [p[0], p[1], h] as V3), s); this.poly([...inn].reverse().map((p) => [p[0], p[1], -h] as V3), s, 0.9);
    const e = h * (bevel ? 0.35 : 1);
    for (let i = 0; i < o.length; i++) {
      const p = o[i]!, q = o[(i + 1) % o.length]!, P = inn[i]!, Q = inn[(i + 1) % o.length]!;
      this.poly([[p[0], p[1], e], [p[0], p[1], -e], [q[0], q[1], -e], [q[0], q[1], e]], s, 0.8);
      if (bevel) { this.poly([[P[0], P[1], h], [p[0], p[1], e], [q[0], q[1], e], [Q[0], Q[1], h]], s, 1.05); this.poly([[Q[0], Q[1], -h], [q[0], q[1], -e], [p[0], p[1], -e], [P[0], P[1], -h]], s, 0.9); }
    }
    return this.pop();
  }
  /** Bent tube through points, tapering r0 to r1. */
  tube(pts: V3[], r0: number, r1: number, s: Style, seg = 5) {
    for (let i = 0; i < pts.length - 1; i++) {
      const a = pts[i]!, b = pts[i + 1]!, dx = b[0] - a[0], dy = b[1] - a[1], dz = b[2] - a[2], l = Math.hypot(dx, dy, dz), t0 = i / (pts.length - 1), t1 = (i + 1) / (pts.length - 1);
      const yaw = Math.atan2(dx, dz), pitch = Math.acos(Math.max(-1, Math.min(1, dy / (l || 1))));
      this.push(a[0], a[1], a[2], pitch, yaw, 0); const ra = r0 + (r1 - r0) * t0, rb = r0 + (r1 - r0) * t1;
      this.lathe(0, 0, 0, [[ra * 0.9, -ra * 0.4], [ra, 0], [rb, l], [rb * 0.6, l + rb * 0.4]], seg, { ...s, shade: s.shade ?? 0.85 }); this.pop();
    }
    return this;
  }
  /** Faceted boulder: displaced, flat-shaded sphere. */
  rock(x: number, y: number, z: number, r: V3, seed: number, s: Style, seg = 7) {
    const g = new Rng(seed), rows = 5, P: V3[][] = [];
    for (let i = 0; i <= rows; i++) { const a = -Math.PI / 2 + (i / rows) * Math.PI, row: V3[] = [], pole = i === 0 || i === rows; const k0 = 0.78 + g.next() * 0.35; for (let k = 0; k < seg; k++) { const b = (k / seg) * Math.PI * 2 + i * 0.4, q = pole ? k0 : 0.72 + g.next() * 0.42; row.push([Math.cos(a) * Math.sin(b) * q * r[0], Math.sin(a) * q * r[1], Math.cos(a) * Math.cos(b) * q * r[2]]); } P.push(row); }
    this.push(x, y, z); const lo = s.shade ?? 0.6;
    for (let i = 0; i < rows; i++) for (let k = 0; k < seg; k++) { const k2 = (k + 1) % seg, sh = (j: number) => lo + (1 - lo) * (j / rows); this.poly([P[i]![k]!, P[i]![k2]!, P[i + 1]![k2]!], s, [sh(i), sh(i), sh(i + 1)]); this.poly([P[i]![k]!, P[i + 1]![k2]!, P[i + 1]![k]!], s, [sh(i), sh(i + 1), sh(i + 1)]); }
    return this.pop();
  }
  get tris() { return this.idx.length / 3; }
  mesh(name: string, scene: Scene, skinned = false): Mesh {
    const m = new Mesh(name, scene), d = new VertexData();
    d.positions = this.pos; d.normals = this.nor; d.colors = this.col; d.uvs = this.uv;
    // Babylon is left-handed: flip winding so outward faces are front faces.
    const ix = new Array<number>(this.idx.length); for (let i = 0; i < this.idx.length; i += 3) { ix[i] = this.idx[i]!; ix[i + 1] = this.idx[i + 2]!; ix[i + 2] = this.idx[i + 1]!; }
    d.indices = ix; if (skinned) { d.matricesIndices = this.bi; d.matricesWeights = this.bw; }
    d.applyToMesh(m); if (skinned) m.numBoneInfluencers = 1;
    m.isPickable = false; m.useVertexColors = true; m.hasVertexAlpha = false;
    return m;
  }
}
