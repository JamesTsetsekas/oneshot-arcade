/** Tiny modelling kit: every character, weapon and item in the game is authored in code with these primitives. */
export type RGB = readonly [number, number, number];
export interface Surf { c: RGB; metal?: number; rough?: number; glow?: number; /** tint slot: team colour or finish */ slot?: 'team' | 'finish' }
type P2 = readonly [number, number];
type P3 = readonly [number, number, number];

export class Geo {
  pos: number[] = []; nrm: number[] = []; col: number[] = []; mat: number[] = []; idx: number[] = [];
  bone = 0;
  private m: number[] = [1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0]; // 3 axes + origin
  private stack: number[][] = [];
  push(x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) {
    this.stack.push(this.m); const [cx, sx, cy, sy, cz, sz] = [Math.cos(rx), Math.sin(rx), Math.cos(ry), Math.sin(ry), Math.cos(rz), Math.sin(rz)];
    // R = Ry * Rx * Rz (left-handed, same yaw sense as gameplay)
    const X = [cy * cz + sy * sx * sz, cx * sz, -sy * cz + cy * sx * sz], Y = [-cy * sz + sy * sx * cz, cx * cz, sy * sz + cy * sx * cz], Z = [sy * cx, -sx, cy * cx];
    const o = this.xf([x, y, z]), a = this.dir(X), b = this.dir(Y), c = this.dir(Z); this.m = [...a, ...b, ...c, ...o]; return this;
  }
  pop() { this.m = this.stack.pop()!; return this; }
  private dir(v: P3 | number[]): number[] { const m = this.m; return [m[0] * v[0] + m[3] * v[1] + m[6] * v[2], m[1] * v[0] + m[4] * v[1] + m[7] * v[2], m[2] * v[0] + m[5] * v[1] + m[8] * v[2]]; }
  private xf(v: P3 | number[]): number[] { const d = this.dir(v), m = this.m; return [d[0] + m[9], d[1] + m[10], d[2] + m[11]]; }
  private v(p: P3 | number[], n: P3 | number[], s: Surf) {
    this.pos.push(...this.xf(p)); this.nrm.push(...this.dir(n)); this.col.push(s.c[0], s.c[1], s.c[2], s.slot === 'team' ? 0.7 : s.slot === 'finish' ? 0.2 : 1); this.mat.push(s.metal ?? 0, s.rough ?? 0.6, s.glow ?? 0, this.bone); return this.pos.length / 3 - 1;
  }
  /** planar polygon wound so it faces n */
  face(pts: (P3 | number[])[], n: P3 | number[], s: Surf) {
    const b = pts.map((p) => this.v(p, n, s)); const [p, q, r] = pts;
    const cx = (q[1] - p[1]) * (r[2] - p[2]) - (q[2] - p[2]) * (r[1] - p[1]), cy = (q[2] - p[2]) * (r[0] - p[0]) - (q[0] - p[0]) * (r[2] - p[2]), cz = (q[0] - p[0]) * (r[1] - p[1]) - (q[1] - p[1]) * (r[0] - p[0]);
    const flip = cx * n[0] + cy * n[1] + cz * n[2] < 0;
    for (let i = 1; i < b.length - 1; i++) if (flip) this.idx.push(b[0], b[i + 1], b[i]); else this.idx.push(b[0], b[i], b[i + 1]);
  }
  private quadN(a: P3 | number[], b: P3 | number[], c: P3 | number[], d: P3 | number[], s: Surf, out: P3 | number[]) {
    const u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], w = [d[0] - a[0], d[1] - a[1], d[2] - a[2]]; let n = [u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]]; const l = Math.hypot(...n) || 1; n = n.map((v) => v / l);
    if (n[0] * out[0] + n[1] * out[1] + n[2] * out[2] < 0) n = n.map((v) => -v); this.face([a, b, c, d], n, s);
  }
  /** chamfered box centred at (x,y,z) */
  box(x: number, y: number, z: number, w: number, h: number, d: number, s: Surf, ch = Math.min(w, h, d) * 0.14) {
    const X = w / 2, Y = h / 2, Z = d / 2, c = Math.min(ch, X, Y, Z); this.push(x, y, z);
    const F = (n: P3, a: P3, b: P3, N: number, A: number, B: number) => this.face([[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([i, j]) => [0, 1, 2].map((k) => n[k] * N + a[k] * i * (A - c) + b[k] * j * (B - c))), n, s);
    for (const g of [1, -1]) { F([g, 0, 0], [0, 1, 0], [0, 0, 1], X, Y, Z); F([0, g, 0], [1, 0, 0], [0, 0, 1], Y, X, Z); F([0, 0, g], [1, 0, 0], [0, 1, 0], Z, X, Y); }
    if (c > 0) for (const a of [1, -1]) for (const b of [1, -1]) {
      this.quadN([a * X, b * (Y - c), -(Z - c)], [a * (X - c), b * Y, -(Z - c)], [a * (X - c), b * Y, Z - c], [a * X, b * (Y - c), Z - c], s, [a, b, 0]);
      this.quadN([a * X, -(Y - c), b * (Z - c)], [a * (X - c), -(Y - c), b * Z], [a * (X - c), Y - c, b * Z], [a * X, Y - c, b * (Z - c)], s, [a, 0, b]);
      this.quadN([-(X - c), a * Y, b * (Z - c)], [-(X - c), a * (Y - c), b * Z], [X - c, a * (Y - c), b * Z], [X - c, a * Y, b * (Z - c)], s, [0, a, b]);
      for (const e of [1, -1]) { const k = 0.57735; this.face([[a * X, b * (Y - c), e * (Z - c)], [a * (X - c), b * Y, e * (Z - c)], [a * (X - c), b * (Y - c), e * Z]], [a * k, b * k, e * k], s); }
    }
    return this.pop();
  }
  /** lathe along an axis with radius profile [t, r]; smooth normals */
  lathe(x: number, y: number, z: number, axis: 'x' | 'y' | 'z', prof: P2[], s: Surf, seg = 14, sx = 1, sy = 1) {
    this.push(x, y, z); const map = (r: number, a: number, t: number): number[] => { const p = Math.cos(a) * r * sx, q = Math.sin(a) * r * sy; return axis === 'z' ? [p, q, t] : axis === 'y' ? [p, t, q] : [t, p, q]; };
    for (let i = 0; i < prof.length - 1; i++) {
      const [t0, r0] = prof[i], [t1, r1] = prof[i + 1]; const dt = t1 - t0, dr = r1 - r0, l = Math.hypot(dt, dr) || 1, nr = dt / l, nt = -dr / l; const b = this.pos.length / 3, sg = Math.sign(dt || 1);
      for (let k = 0; k <= seg; k++) { const a = (k / seg) * Math.PI * 2; const n = map(nr * sg || 0, a, nt * sg); if (dt === 0) { const q = map(0, 0, dr < 0 ? 1 : -1); n[0] = q[0]; n[1] = q[1]; n[2] = q[2]; } this.v(map(r0, a, t0), n, s); this.v(map(r1, a, t1), n, s); }
      const p0 = map(r0 || 1e-3, 0, t0), p1 = map(r1 || 1e-3, 0, t1), p2 = map(Math.max(r0, 1e-3), 0.4, t0); const u = p1.map((v, k) => v - p0[k]), w = p2.map((v, k) => v - p0[k]); const cr = [u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]];
      const n0 = dt === 0 ? map(0, 0, dr < 0 ? 1 : -1) : map(nr * sg, 0.2, nt * sg); const fl = cr[0] * n0[0] + cr[1] * n0[1] + cr[2] * n0[2] < 0;
      for (let k = 0; k < seg; k++) { const a = b + k * 2; if (fl) this.idx.push(a, a + 2, a + 1, a + 1, a + 2, a + 3); else this.idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
    }
    return this.pop();
  }
  cyl(x: number, y: number, z: number, axis: 'x' | 'y' | 'z', r: number, len: number, s: Surf, seg = 14, ch = r * 0.12) { const h = len / 2; return this.lathe(x, y, z, axis, [[-h, 0], [-h, r - ch], [-h + ch, r], [h - ch, r], [h, r - ch], [h, 0]], s, seg); }
  /** hollow tube, open muzzle look */
  tube(x: number, y: number, z: number, r: number, ri: number, len: number, s: Surf, seg = 14) { const h = len / 2; return this.lathe(x, y, z, 'z', [[-h, 0], [-h, r], [h, r], [h, ri], [h - 0.03, ri], [h - 0.03, 0]], s, seg); }
  ball(x: number, y: number, z: number, rx: number, ry: number, rz: number, s: Surf, seg = 16, y0 = -1, y1 = 1) {
    this.push(x, y, z); const n = 9, b = this.pos.length / 3;
    for (let j = 0; j <= n; j++) { const v = y0 + ((y1 - y0) * j) / n, a = Math.asin(Math.max(-1, Math.min(1, v))), r = Math.cos(a); for (let k = 0; k <= seg; k++) { const t = (k / seg) * Math.PI * 2, nx = Math.cos(t) * r, nz = Math.sin(t) * r; const q = [nx / rx, v / ry, nz / rz], l = Math.hypot(...q) || 1; this.v([nx * rx, v * ry, nz * rz], q.map((w) => w / l), s); } }
    for (let j = 0; j < n; j++) for (let k = 0; k < seg; k++) { const a = b + j * (seg + 1) + k, c = a + seg + 1; this.idx.push(a, c, a + 1, a + 1, c, c + 1); }
    return this.pop();
  }
  /** side-profile extrusion: points are [z, y], thickness along x, chamfered silhouette */
  plate(x: number, pts: P2[], w: number, s: Surf, ch = 0.004) {
    const n = pts.length; let area = 0; for (let i = 0; i < n; i++) { const a = pts[i], b = pts[(i + 1) % n]; area += a[0] * b[1] - b[0] * a[1]; }
    const P = area < 0 ? [...pts].reverse() : [...pts]; const h = w / 2; ch = Math.min(ch, h);
    const inset = P.map((p, i) => { const a = P[(i + n - 1) % n], b = P[(i + 1) % n]; let e1 = [p[0] - a[0], p[1] - a[1]], e2 = [b[0] - p[0], b[1] - p[1]]; const l1 = Math.hypot(...e1) || 1, l2 = Math.hypot(...e2) || 1; e1 = [e1[0] / l1, e1[1] / l1]; e2 = [e2[0] / l2, e2[1] / l2]; const nx = -(e1[1] + e2[1]), ny = e1[0] + e2[0], l = Math.hypot(nx, ny) || 1, c = Math.max(0.45, (nx * -e1[1] + ny * e1[0]) / l); return [p[0] + (nx / l) * (ch / c), p[1] + (ny / l) * (ch / c)] as P2; });
    const tris = earclip(inset); this.push(x, 0, 0);
    for (const g of [1, -1]) {
      const base = inset.map((p) => this.v([g * h, p[1], p[0]], [g, 0, 0], s)); const [a, b, c] = tris[0]; const A = inset[a], B = inset[b], C = inset[c]; const nx = (B[1] - A[1]) * (C[0] - A[0]) - (B[0] - A[0]) * (C[1] - A[1]);
      for (const [i, j, k] of tris) if (nx * g > 0) this.idx.push(base[i], base[j], base[k]); else this.idx.push(base[i], base[k], base[j]);
      for (let i = 0; i < n; i++) { const p = P[i], q = P[(i + 1) % n], ip = inset[i], iq = inset[(i + 1) % n], oy = -(q[0] - p[0]), oz = q[1] - p[1]; this.quadN([g * (h - ch), p[1], p[0]], [g * (h - ch), q[1], q[0]], [g * h, iq[1], iq[0]], [g * h, ip[1], ip[0]], s, [g * 0.5, oy, oz]); }
    }
    for (let i = 0; i < n; i++) { const p = P[i], q = P[(i + 1) % n]; this.quadN([-(h - ch), p[1], p[0]], [-(h - ch), q[1], q[0]], [h - ch, q[1], q[0]], [h - ch, p[1], p[0]], s, [0, -(q[0] - p[0]), q[1] - p[1]]); }
    return this.pop();
  }
  /** copy every vertex under a new bone with the current transform left untouched */
  on(bone: number, fn: () => void) { const b = this.bone; this.bone = bone; fn(); this.bone = b; return this; }
}

function earclip(p: P2[]): [number, number, number][] {
  const idx = p.map((_, i) => i), out: [number, number, number][] = []; const cr = (a: P2, b: P2, c: P2) => (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);
  let guard = 500;
  while (idx.length > 3 && guard--) {
    let cut = false;
    for (let i = 0; i < idx.length; i++) { const a = idx[(i + idx.length - 1) % idx.length], b = idx[i], c = idx[(i + 1) % idx.length]; if (cr(p[a], p[b], p[c]) <= 1e-10) continue; if (idx.some((k) => k !== a && k !== b && k !== c && cr(p[a], p[b], p[k]) >= 0 && cr(p[b], p[c], p[k]) >= 0 && cr(p[c], p[a], p[k]) >= 0)) continue; out.push([a, b, c]); idx.splice(i, 1); cut = true; break; }
    if (!cut) { out.push([idx[0], idx[1], idx[2]]); idx.splice(1, 1); }
  }
  out.push([idx[0], idx[1], idx[2]]); return out;
}
