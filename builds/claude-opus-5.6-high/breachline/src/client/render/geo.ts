/**
 * Renderer-independent mesh builder. Every model in the game is authored in code with this, so the same geometry
 * is available to the browser and to the offline light baker. Triangles are wound so that cross(b-a, c-a) points outward.
 */
export type Rgb = readonly [number, number, number];
/** Swatches of the shared kit atlas (4x4). */
export const SW = { paint: 0, gunmetal: 1, polymer: 2, grip: 3, fabric: 4, webbing: 5, glass: 6, glow: 7, steel: 8, leather: 9, composite: 10, foliage: 11, screen: 12, leds: 13, hazard: 14, camo: 15 } as const;
export type Swatch = keyof typeof SW;
export const KIT = 'kit';

export interface MeshData { pos: number[]; nrm: number[]; uv: number[]; col: number[]; idx: number[]; bone: number[] }
const mesh = (): MeshData => ({ pos: [], nrm: [], uv: [], col: [], idx: [], bone: [] });
type M = Float64Array; // 3x4 row-major affine
const ident = (): M => Float64Array.of(1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0);
const mul = (a: M, b: M): M => { const o = new Float64Array(12); for (let r = 0; r < 3; r++) { for (let c = 0; c < 4; c++) o[r * 4 + c] = a[r * 4]! * b[c]! + a[r * 4 + 1]! * b[4 + c]! + a[r * 4 + 2]! * b[8 + c]!; o[r * 4 + 3]! += a[r * 4 + 3]!; } return o; };
/** Translation, then Y, X, Z rotation (matching the renderer's yaw-pitch-roll order), then scale. */
export function trs(x: number, y: number, z: number, rx = 0, ry = 0, rz = 0, sx = 1, sy = sx, sz = sx): M {
  const cx = Math.cos(rx), s1 = Math.sin(rx), cy = Math.cos(ry), s2 = Math.sin(ry), cz = Math.cos(rz), s3 = Math.sin(rz);
  return Float64Array.of(
    (cy * cz + s2 * s1 * s3) * sx, (-cy * s3 + s2 * s1 * cz) * sy, s2 * cx * sz, x,
    cx * s3 * sx, cx * cz * sy, -s1 * sz, y,
    (-s2 * cz + cy * s1 * s3) * sx, (s2 * s3 + cy * s1 * cz) * sy, cy * cx * sz, z);
}
export type P2 = readonly [number, number];

export class Geo {
  readonly parts = new Map<string, MeshData>();
  private m: M = ident(); private stack: M[] = [];
  mat = KIT; sw: number = SW.paint; tint: Rgb = [1, 1, 1]; bone = 0; /** metres per texture repeat for tiling materials */ tile = 2; private seed = 1; private lock = false;

  get cur(): MeshData { let p = this.parts.get(this.mat); if (!p) this.parts.set(this.mat, (p = mesh())); return p; }
  /** Select kit swatch and tint. */
  s(sw: Swatch, tint: Rgb = [1, 1, 1]) { this.mat = KIT; this.sw = SW[sw]; this.tint = tint; return this; }
  /** Select a tiling world material. */
  w(mat: string, tint: Rgb = [1, 1, 1], tile = 2) { this.mat = mat; this.tint = tint; this.tile = tile; return this; }
  at(x: number, y: number, z: number, f: () => void, rx = 0, ry = 0, rz = 0, s = 1, sy = s, sz = s) { this.stack.push(this.m); this.m = mul(this.m, trs(x, y, z, rx, ry, rz, s, sy, sz)); f(); this.m = this.stack.pop()!; return this; }

  /** Adds a convex or pre-triangulated face. Points and normals are in local space. */
  face(pts: readonly (readonly [number, number, number])[], nrms: readonly (readonly [number, number, number])[], tris?: readonly number[]) {
    const g = this.cur, m = this.m, base = g.pos.length / 3, wp: [number, number, number][] = [], det = m[0]! * (m[5]! * m[10]! - m[6]! * m[9]!) - m[1]! * (m[4]! * m[10]! - m[6]! * m[8]!) + m[2]! * (m[4]! * m[9]! - m[5]! * m[8]!);
    let ax = 0, ay = 0, az = 0;
    for (let i = 0; i < pts.length; i++) {
      const [x, y, z] = pts[i]!, [a, b, c] = nrms[i] ?? nrms[0]!;
      const px = m[0]! * x + m[1]! * y + m[2]! * z + m[3]!, py = m[4]! * x + m[5]! * y + m[6]! * z + m[7]!, pz = m[8]! * x + m[9]! * y + m[10]! * z + m[11]!;
      let nx = m[0]! * a + m[1]! * b + m[2]! * c, ny = m[4]! * a + m[5]! * b + m[6]! * c, nz = m[8]! * a + m[9]! * b + m[10]! * c; const l = Math.hypot(nx, ny, nz) || 1; nx /= l; ny /= l; nz /= l; ax += nx; ay += ny; az += nz;
      wp.push([px, py, pz]); g.pos.push(px, py, pz); g.nrm.push(nx, ny, nz); g.col.push(this.tint[0], this.tint[1], this.tint[2], 1); g.bone.push(this.bone);
    }
    this.project(g, wp, ax, ay, az);
    if (tris) for (let i = 0; i < tris.length; i += 3) det < 0 ? g.idx.push(base + tris[i]!, base + tris[i + 2]!, base + tris[i + 1]!) : g.idx.push(base + tris[i]!, base + tris[i + 1]!, base + tris[i + 2]!);
    else for (let i = 1; i < pts.length - 1; i++) det < 0 ? g.idx.push(base, base + i + 1, base + i) : g.idx.push(base, base + i, base + i + 1);
  }
  private project(g: MeshData, p: [number, number, number][], nx: number, ny: number, nz: number) {
    const ax = Math.abs(nx), ay = Math.abs(ny), az = Math.abs(nz), u = ax > ay && ax > az ? 2 : 0, v = ay >= ax && ay >= az ? 2 : 1;
    if (this.mat !== KIT) { for (const q of p) g.uv.push(q[u]! / this.tile, q[v]! / this.tile); return; }
    let u0 = 1e9, v0 = 1e9, u1 = -1e9, v1 = -1e9; for (const q of p) { u0 = Math.min(u0, q[u]!); u1 = Math.max(u1, q[u]!); v0 = Math.min(v0, q[v]!); v1 = Math.max(v1, q[v]!); }
    const fit = this.sw === SW.screen || this.sw === SW.leds, D = 1 / 0.5, du = u1 - u0 || 1e-4, dv = v1 - v0 || 1e-4;
    const su = fit ? 1 / du : Math.min(D, 1 / du), sv = fit ? 1 / dv : Math.min(D, 1 / dv); if (!this.lock) this.seed = (this.seed * 16807) % 2147483647; const ou = fit ? 0 : ((this.seed % 1000) / 1000) * (1 - du * su), ov = fit ? 0 : (((this.seed >> 10) % 1000) / 1000) * (1 - dv * sv);
    const cx = this.sw % 4, cy = this.sw >> 2, pad = 0.03;
    for (const q of p) { const a = (q[u]! - u0) * su + ou, b = (q[v]! - v0) * sv + ov; g.uv.push((cx + pad + a * (1 - 2 * pad)) / 4, (cy + pad + b * (1 - 2 * pad)) / 4); }
  }

  /** Chamfered box centred on the origin. Bevel normals blend between faces, which reads as a soft worn edge. */
  box(w: number, h: number, d: number, b = Math.min(w, h, d) * 0.08, x = 0, y = 0, z = 0) {
    const X = w / 2, Y = h / 2, Z = d / 2; b = Math.min(b, X * 0.95, Y * 0.95, Z * 0.95); const f = this; type V = [number, number, number];
    if (b <= 0.0004) {
      const q = (a: V, c: V, e: V, g: V, n: V) => f.face([a, c, e, g].map(([i, j, k]) => [i + x, j + y, k + z] as V), [n]);
      q([X, -Y, -Z], [X, Y, -Z], [X, Y, Z], [X, -Y, Z], [1, 0, 0]); q([-X, -Y, Z], [-X, Y, Z], [-X, Y, -Z], [-X, -Y, -Z], [-1, 0, 0]); q([-X, Y, -Z], [-X, Y, Z], [X, Y, Z], [X, Y, -Z], [0, 1, 0]); q([-X, -Y, Z], [-X, -Y, -Z], [X, -Y, -Z], [X, -Y, Z], [0, -1, 0]); q([X, -Y, Z], [X, Y, Z], [-X, Y, Z], [-X, -Y, Z], [0, 0, 1]); q([-X, -Y, -Z], [-X, Y, -Z], [X, Y, -Z], [X, -Y, -Z], [0, 0, -1]); return this;
    }
    const emit = (pts: V[], ns: V[]) => { // Orient outward by testing against the centre.
      const [p, q, r] = pts as [V, V, V], cx = (q[1] - p[1]) * (r[2] - p[2]) - (q[2] - p[2]) * (r[1] - p[1]), cy = (q[2] - p[2]) * (r[0] - p[0]) - (q[0] - p[0]) * (r[2] - p[2]), cz = (q[0] - p[0]) * (r[1] - p[1]) - (q[1] - p[1]) * (r[0] - p[0]);
      if (cx * p[0] + cy * p[1] + cz * p[2] < 0) { pts.reverse(); ns.reverse(); } this.face(pts.map(([i, j, k]) => [i + x, j + y, k + z] as V), ns); };
    const ax = [X, Y, Z], c = (s: V, face: number): V => { const o: V = [0, 0, 0]; for (let i = 0; i < 3; i++) o[i] = s[i]! * (ax[i]! - (i === face ? 0 : b)); return o; }, nn = (i: number, s: number): V => { const o: V = [0, 0, 0]; o[i] = s; return o; };
    for (let i = 0; i < 3; i++) for (const s of [-1, 1]) { const j = (i + 1) % 3, k = (i + 2) % 3, mk = (a: number, e: number): V => { const v: V = [0, 0, 0]; v[i] = s; v[j] = a; v[k] = e; return c(v, i); }; emit([mk(-1, -1), mk(1, -1), mk(1, 1), mk(-1, 1)], [nn(i, s), nn(i, s), nn(i, s), nn(i, s)]); }
    for (let i = 0; i < 3; i++) { const j = (i + 1) % 3, k = (i + 2) % 3; for (const sj of [-1, 1]) for (const sk of [-1, 1]) { const mk = (e: number, face: number): V => { const v: V = [0, 0, 0]; v[i] = e; v[j] = sj; v[k] = sk; return c(v, face); }; emit([mk(-1, j), mk(1, j), mk(1, k), mk(-1, k)], [nn(j, sj), nn(j, sj), nn(k, sk), nn(k, sk)]); } }
    for (const a of [-1, 1]) for (const e of [-1, 1]) for (const g of [-1, 1]) { const v: V = [a, e, g]; emit([c(v, 0), c(v, 1), c(v, 2)], [nn(0, a), nn(1, e), nn(2, g)]); }
    return this;
  }

  /** Surface of revolution around local Y from a [radius, y] profile listed bottom to top. */
  lathe(profile: readonly P2[], seg = 16, hard = 0.6, arc = Math.PI * 2) {
    this.seed = (this.seed * 16807) % 2147483647; const wasLocked = this.lock; this.lock = true; const n = profile.length, seg2: { nx: number; ny: number }[] = [];
    for (let i = 0; i < n - 1; i++) { const dr = profile[i + 1]![0] - profile[i]![0], dy = profile[i + 1]![1] - profile[i]![1], l = Math.hypot(dr, dy) || 1; seg2.push({ nx: dy / l, ny: -dr / l }); }
    for (let i = 0; i < n - 1; i++) {
      const [r0, y0] = profile[i]!, [r1, y1] = profile[i + 1]!, a = seg2[i]!, p = seg2[i - 1], q = seg2[i + 1];
      const na = p && p.nx * a.nx + p.ny * a.ny > hard ? norm2(p.nx + a.nx, p.ny + a.ny) : a, nb = q && q.nx * a.nx + q.ny * a.ny > hard ? norm2(q.nx + a.nx, q.ny + a.ny) : a;
      for (let s = 0; s < seg; s++) {
        const t0 = (s / seg) * arc, t1 = ((s + 1) / seg) * arc, c0 = Math.cos(t0), s0 = Math.sin(t0), c1 = Math.cos(t1), s1 = Math.sin(t1); const pts: [number, number, number][] = [], ns: [number, number, number][] = [];
        const add = (r: number, y: number, c: number, sn: number, nr: { nx: number; ny: number }) => { pts.push([r * c, y, r * sn]); ns.push([nr.nx * c, nr.ny, nr.nx * sn]); };
        if (r0 > 1e-6) { add(r0, y0, c1, s1, na); add(r0, y0, c0, s0, na); } else add(0, y0, c0, s0, na);
        if (r1 > 1e-6) { add(r1, y1, c0, s0, nb); add(r1, y1, c1, s1, nb); } else add(0, y1, c0, s0, nb);
        this.face(pts, ns);
      }
    }
    this.lock = wasLocked; return this;
  }
  /** Cylinder along Y, base at y0, with chamfered rims. */
  cyl(r: number, h: number, seg = 16, b = Math.min(r, h) * 0.12, r2 = r) { return this.lathe([[0, -h / 2], [r - b, -h / 2], [r, -h / 2 + b], [r2, h / 2 - b], [r2 - b, h / 2], [0, h / 2]], seg, 0.9); }
  /** Cylinder along local Z. */
  cylZ(r: number, len: number, x = 0, y = 0, z = 0, seg = 14, r2 = r, b?: number) { return this.at(x, y, z, () => this.cyl(r, len, seg, b, r2), Math.PI / 2); }
  tubeZ(ro: number, ri: number, len: number, x = 0, y = 0, z = 0, seg = 16) { return this.at(x, y, z, () => this.lathe([[ri, -len / 2], [ro, -len / 2], [ro, len / 2], [ri, len / 2], [ri, -len / 2]], seg, 0.95), Math.PI / 2); }
  sphere(r: number, seg = 14, rings = 9, sy = 1) { const p: P2[] = []; for (let i = 0; i <= rings; i++) { const a = -Math.PI / 2 + (Math.PI * i) / rings; p.push([Math.max(0, Math.cos(a) * r), Math.sin(a) * r * sy]); } return this.lathe(p, seg, -2); }
  capsule(ax: number, ay: number, az: number, bx: number, by: number, bz: number, r0: number, r1 = r0, seg = 10, rings = 3) {
    const dx = bx - ax, dy = by - ay, dz = bz - az, l = Math.hypot(dx, dy, dz) || 1e-4, p: P2[] = [];
    for (let i = 0; i <= rings; i++) { const a = -Math.PI / 2 + (Math.PI / 2) * (i / rings); p.push([Math.cos(a) * r0, Math.sin(a) * r0]); } for (let i = 0; i <= rings; i++) { const a = (Math.PI / 2) * (i / rings); p.push([Math.cos(a) * r1, l + Math.sin(a) * r1]); }
    // Rotate +Y onto the segment.
    return this.at(ax, ay, az, () => this.lathe(p, seg, -2), Math.acos(Math.max(-1, Math.min(1, dy / l))), Math.atan2(dx, dz));
  }
  /** Extrudes a counter-clockwise polygon given in (z, y) along X, centred, with chamfered rims. */
  extrudeX(poly: readonly P2[], width: number, bevel = 0.003, x = 0) {
    let area = 0; for (let i = 0; i < poly.length; i++) { const a = poly[i]!, b = poly[(i + 1) % poly.length]!; area += a[0] * b[1] - b[0] * a[1]; } const P = area < 0 ? [...poly].reverse() : poly, n = P.length, W = width / 2;
    const en = P.map((a, i) => { const b = P[(i + 1) % n]!, l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; return [(b[1] - a[1]) / l, -(b[0] - a[0]) / l] as const; });
    const inset = P.map((a, i) => { const p = en[(i + n - 1) % n]!, q = en[i]!, d = Math.max(0.35, 1 + p[0] * q[0] + p[1] * q[1]); return [a[0] - ((p[0] + q[0]) / d) * bevel, a[1] - ((p[1] + q[1]) / d) * bevel] as P2; });
    const tris = earcut(inset);
    for (const s of [-1, 1] as const) { const t = s > 0 ? flip(tris) : tris; this.face(inset.map((a) => [x + s * W, a[1], a[0]] as const), [[s, 0, 0]], t); }
    for (let i = 0; i < n; i++) {
      const j = (i + 1) % n, a = P[i]!, b = P[j]!, ia = inset[i]!, ib = inset[j]!, e = en[i]!, N: [number, number, number] = [0, e[1], e[0]], w = W - bevel;
      this.face([[x - w, a[1], a[0]], [x - w, b[1], b[0]], [x + w, b[1], b[0]], [x + w, a[1], a[0]]].reverse() as [number, number, number][], [N]);
      if (bevel > 0) for (const s of [-1, 1] as const) { const q: [number, number, number][] = [[x + s * w, a[1], a[0]], [x + s * w, b[1], b[0]], [x + s * W, ib[1], ib[0]], [x + s * W, ia[1], ia[0]]], ns: [number, number, number][] = [N, N, [s, 0, 0], [s, 0, 0]]; if (s > 0) { q.reverse(); ns.reverse(); } this.face(q, ns); }
    }
    return this;
  }
  /** Round tube along a polyline. */
  pipe(path: readonly (readonly [number, number, number])[], r: number, seg = 8) { for (let i = 0; i < path.length - 1; i++) { const a = path[i]!, b = path[i + 1]!; this.capsule(a[0], a[1], a[2], b[0], b[1], b[2], r, r, seg, r > 0.05 ? 2 : 1); } return this; }
  get tris() { let n = 0; for (const p of this.parts.values()) n += p.idx.length / 3; return n; }
}
const norm2 = (x: number, y: number) => { const l = Math.hypot(x, y) || 1; return { nx: x / l, ny: y / l }; };
const flip = (t: number[]) => { const o: number[] = []; for (let i = 0; i < t.length; i += 3) o.push(t[i]!, t[i + 2]!, t[i + 1]!); return o; };
/** Minimal ear clipping for the small simple polygons used here. */
function earcut(p: readonly P2[]): number[] {
  const ix = p.map((_, i) => i), out: number[] = []; let guard = 0;
  const cr = (a: P2, b: P2, c: P2) => (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);
  while (ix.length > 3 && guard++ < 500) {
    let cut = false;
    for (let i = 0; i < ix.length; i++) {
      const a = ix[(i + ix.length - 1) % ix.length]!, b = ix[i]!, c = ix[(i + 1) % ix.length]!, A = p[a]!, B = p[b]!, C = p[c]!; if (cr(A, B, C) <= 1e-12) continue;
      let ok = true; for (const k of ix) if (k !== a && k !== b && k !== c) { const q = p[k]!; if (cr(A, B, q) >= 0 && cr(B, C, q) >= 0 && cr(C, A, q) >= 0) { ok = false; break; } }
      if (ok) { out.push(a, b, c); ix.splice(i, 1); cut = true; break; }
    }
    if (!cut) { ix.splice(0, 1); }
  }
  if (ix.length === 3) out.push(ix[0]!, ix[1]!, ix[2]!); return out;
}
