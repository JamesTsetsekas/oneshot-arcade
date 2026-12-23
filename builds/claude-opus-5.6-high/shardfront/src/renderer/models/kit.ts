import * as THREE from 'three';

/** How a vertex moves. Evaluated in the vertex shader, so animation costs no CPU per part. */
export const RIG = {
  none: 0,
  /** swings about X with stride; a = phase offset, b = amplitude */
  leg: 1,
  /** follows the aim direction; a = 1 also recoils */
  turret: 2,
  /** recoils along +z without aiming */
  recoil: 3,
  /** flaps about Z; a = amplitude (sign gives side), b = frequency */
  flap: 4,
  /** spins about Y; a = speed */
  spin: 5,
  /** rolls about X with distance; a = rate */
  wheel: 6,
  /** organic sway; a = amount, b = phase */
  sway: 7,
  /** folds out about X (Z when b=1) while deployed; a = angle */
  deploy: 8,
  /** breathing scale about the pivot; a = amount, b = phase */
  pulse: 9,
  /** strikes about X during an attack; a = wind-up angle, b = strike angle */
  strike: 10,
  /** closes about X while a toggle mode is on; a = angle */
  mode: 11,
} as const;

interface MatState { c: THREE.Color; r: number; m: number; e: number; t: number }
interface RigState { type: number; a: number; b: number; p: [number, number, number] }
export interface MatOpts { r?: number; m?: number; e?: number; t?: number }

const tmpM = new THREE.Matrix4();
const tmpQ = new THREE.Quaternion();
const tmpE = new THREE.Euler();

/** Box with chamfered edges, so hard surfaces catch light along every edge. */
export function chamferBox(w: number, h: number, d: number, c: number): THREE.BufferGeometry {
  c = Math.min(c, w * 0.45, h * 0.45, d * 0.45);
  const x = w / 2;
  const y = h / 2;
  const z = d / 2;
  const pos: number[] = [];
  const V = (sx: number, sy: number, sz: number, axis: number): number[] => [sx * (axis === 0 ? x : x - c), sy * (axis === 1 ? y : y - c), sz * (axis === 2 ? z : z - c)];
  const tri = (a: number[], b: number[], q: number[]) => {
    // orient outward
    const nx = (b[1] - a[1]) * (q[2] - a[2]) - (b[2] - a[2]) * (q[1] - a[1]);
    const ny = (b[2] - a[2]) * (q[0] - a[0]) - (b[0] - a[0]) * (q[2] - a[2]);
    const nz = (b[0] - a[0]) * (q[1] - a[1]) - (b[1] - a[1]) * (q[0] - a[0]);
    const out = nx * (a[0] + b[0] + q[0]) + ny * (a[1] + b[1] + q[1]) + nz * (a[2] + b[2] + q[2]);
    if (out >= 0) pos.push(...a, ...b, ...q); else pos.push(...a, ...q, ...b);
  };
  const quad = (a: number[], b: number[], q: number[], e: number[]) => { tri(a, b, q); tri(a, q, e); };
  for (const s of [-1, 1]) {
    quad(V(s, -1, -1, 0), V(s, 1, -1, 0), V(s, 1, 1, 0), V(s, -1, 1, 0));
    quad(V(-1, s, -1, 1), V(1, s, -1, 1), V(1, s, 1, 1), V(-1, s, 1, 1));
    quad(V(-1, -1, s, 2), V(1, -1, s, 2), V(1, 1, s, 2), V(-1, 1, s, 2));
  }
  for (const a of [-1, 1]) for (const b of [-1, 1]) {
    quad(V(a, b, -1, 0), V(a, b, 1, 0), V(a, b, 1, 1), V(a, b, -1, 1));
    quad(V(a, -1, b, 0), V(a, 1, b, 0), V(a, 1, b, 2), V(a, -1, b, 2));
    quad(V(-1, a, b, 1), V(1, a, b, 1), V(1, a, b, 2), V(-1, a, b, 2));
    for (const q of [-1, 1]) tri(V(a, b, q, 0), V(a, b, q, 1), V(a, b, q, 2));
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.computeVertexNormals();
  return g;
}

/** Accumulates tinted, rigged primitives into a single draw-ready geometry. */
export class Kit {
  /** simple: coarse primitives for shadows and the Low preset */
  constructor(private readonly simple = false) {}
  private pos: number[] = [];
  private nor: number[] = [];
  private col: number[] = [];
  private mat4: number[] = [];
  private rigA: number[] = [];
  private piv: number[] = [];
  private m: MatState = { c: new THREE.Color(1, 1, 1), r: 0.6, m: 0, e: 0, t: 0 };
  private r: RigState = { type: 0, a: 0, b: 0, p: [0, 0, 0] };
  private frame = new THREE.Matrix4();

  mat(color: string | number, o: MatOpts = {}): this {
    this.m = { c: new THREE.Color(color as THREE.ColorRepresentation), r: o.r ?? 0.6, m: o.m ?? 0, e: o.e ?? 0, t: o.t ?? 0 };
    return this;
  }
  rig(type: number, p: [number, number, number] = [0, 0, 0], a = 0, b = 0): this {
    this.r = { type, a, b, p };
    return this;
  }
  still(): this { return this.rig(0); }

  /** Everything added inside fn is placed relative to this frame. Rig pivots stay in model space. */
  at(x: number, y: number, z: number, fn: () => void, ry = 0, scale = 1, rx = 0, rz = 0): this {
    const old = this.frame.clone();
    this.frame.multiply(new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz, 'YXZ')), new THREE.Vector3(scale, scale, scale)));
    fn();
    this.frame.copy(old);
    return this;
  }
  mirror(fn: (s: 1 | -1) => void): this { fn(1); fn(-1); return this; }

  geo(g: THREE.BufferGeometry, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, sx = 1, sy = 1, sz = 1, flat = false): this {
    let q = g;
    if (g.index) q = g.toNonIndexed();
    if (flat) q.computeVertexNormals();
    tmpM.compose(new THREE.Vector3(x, y, z), tmpQ.setFromEuler(tmpE.set(rx, ry, rz)), new THREE.Vector3(sx, sy, sz));
    tmpM.premultiply(this.frame);
    const nm = new THREE.Matrix3().getNormalMatrix(tmpM);
    const flip = tmpM.determinant() < 0;
    const p = q.getAttribute('position');
    const n = q.getAttribute('normal');
    const v = new THREE.Vector3();
    const idx = flip ? [0, 2, 1] : [0, 1, 2];
    for (let i = 0; i < p.count; i += 3) for (const k of idx) {
      v.fromBufferAttribute(p, i + k).applyMatrix4(tmpM);
      this.pos.push(v.x, v.y, v.z);
      v.fromBufferAttribute(n, i + k).applyMatrix3(nm).normalize();
      this.nor.push(v.x, v.y, v.z);
      this.col.push(this.m.c.r, this.m.c.g, this.m.c.b);
      this.mat4.push(this.m.r, this.m.m, this.m.e, this.m.t);
      this.rigA.push(this.r.type, this.r.a, this.r.b);
      this.piv.push(...this.r.p);
    }
    return this;
  }

  box(w: number, h: number, d: number, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, c = 0.06): this {
    if (this.simple) return Math.max(w, h, d) < 0.16 ? this : this.geo(new THREE.BoxGeometry(w, h, d), x, y, z, rx, ry, rz);
    return this.geo(chamferBox(w, h, d, c), x, y, z, rx, ry, rz);
  }
  cyl(rt: number, rb: number, h: number, seg: number, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, flat = true): this {
    return this.geo(new THREE.CylinderGeometry(rt, rb, h, this.simple ? Math.min(seg, 6) : seg), x, y, z, rx, ry, rz, 1, 1, 1, flat);
  }
  sph(r: number, x = 0, y = 0, z = 0, sx = 1, sy = 1, sz = 1, det = 10, rx = 0, ry = 0, rz = 0): this {
    if (this.simple) return r < 0.07 ? this : this.geo(new THREE.SphereGeometry(r, det > 10 ? 8 : 6, det > 10 ? 6 : 4), x, y, z, rx, ry, rz, sx, sy, sz);
    return this.geo(new THREE.SphereGeometry(r, det, Math.max(5, Math.round(det * 0.7))), x, y, z, rx, ry, rz, sx, sy, sz);
  }
  ico(r: number, x = 0, y = 0, z = 0, sx = 1, sy = 1, sz = 1, det = 0, rx = 0, ry = 0, rz = 0): this {
    return this.geo(new THREE.IcosahedronGeometry(r, this.simple ? 0 : det), x, y, z, rx, ry, rz, sx, sy, sz, true);
  }
  torus(r: number, t: number, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, arc = Math.PI * 2, seg = 20): this {
    return this.geo(new THREE.TorusGeometry(r, t, this.simple ? 3 : 6, this.simple ? Math.min(10, seg) : seg, arc), x, y, z, rx, ry, rz);
  }
  /** Tapered tube through points; r0 at the first point, r1 at the last. */
  tube(pts: [number, number, number][], r0: number, r1: number, seg = 10, sides = 6): this {
    if (this.simple) { seg = Math.max(2, Math.ceil(seg / 2)); sides = 3; }
    const curve = new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(...p)));
    const g = new THREE.TubeGeometry(curve, seg, 1, sides, false);
    const p = g.getAttribute('position');
    const n = g.getAttribute('normal');
    for (let i = 0; i <= seg; i++) {
      const c = curve.getPointAt(i / seg);
      const r = r0 + (r1 - r0) * (i / seg);
      for (let j = 0; j <= sides; j++) {
        const k = i * (sides + 1) + j;
        p.setXYZ(k, c.x + n.getX(k) * r, c.y + n.getY(k) * r, c.z + n.getZ(k) * r);
      }
    }
    this.geo(g);
    return r1 > 0.02 && !this.simple ? this.sph(r1, ...pts[pts.length - 1], 1, 1, 1, 6) : this;
  }
  /** Curved membrane: a lens-shaped sheet used for petals, wings and shells. */
  petal(len: number, wid: number, curl: number, x: number, y: number, z: number, rx = 0, ry = 0, rz = 0, thick = 0.05): this {
    const g = this.simple ? new THREE.SphereGeometry(0.5, 6, 4) : new THREE.SphereGeometry(0.5, 10, 8);
    const p = g.getAttribute('position');
    for (let i = 0; i < p.count; i++) {
      const u = p.getZ(i) + 0.5;
      const w = Math.sin(Math.min(1, u * 1.02) * Math.PI) ** 0.75;
      p.setXYZ(i, p.getX(i) * wid * (0.25 + w * 0.9), p.getY(i) * thick * 2 + curl * u * u, u * len);
    }
    g.computeVertexNormals();
    return this.geo(g, x, y, z, rx, ry, rz);
  }
  /** Faceted crystal prism with a pointed cap. */
  crystal(r: number, h: number, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, sides = 5): this {
    const body = new THREE.CylinderGeometry(r, r * 0.72, h * 0.7, sides);
    body.translate(0, h * 0.35, 0);
    this.geo(body, x, y, z, rx, ry, rz, 1, 1, 1, true);
    const cap = new THREE.ConeGeometry(r, h * 0.3, sides);
    cap.translate(0, h * 0.85, 0);
    return this.geo(cap, x, y, z, rx, ry, rz, 1, 1, 1, true);
  }
  /** Extruded polygon in the XZ plane, for plates and hull outlines. */
  plate(pts: [number, number][], h: number, x = 0, y = 0, z = 0, bevel = 0.05, ry = 0): this {
    const s = new THREE.Shape(pts.map(([a, b]) => new THREE.Vector2(a, -b)));
    const g = new THREE.ExtrudeGeometry(s, { depth: Math.max(0.01, h - bevel * 2), bevelEnabled: true, bevelThickness: bevel, bevelSize: bevel, bevelSegments: 1, curveSegments: 6 });
    g.rotateX(-Math.PI / 2);
    g.translate(0, bevel, 0);
    return this.geo(g, x, y, z, 0, ry, 0, 1, 1, 1, true);
  }

  get vertices(): number { return this.pos.length / 3; }
  /** Appends another kit's triangles; used to keep both detail levels in one buffer. */
  append(o: Kit): this {
    for (const k of ['pos', 'nor', 'col', 'mat4', 'rigA', 'piv'] as const) { const to = this[k]; for (const v of o[k]) to.push(v); }
    return this;
  }

  build(): THREE.BufferGeometry {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.pos, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(this.nor, 3));
    g.setAttribute('aCol', new THREE.Float32BufferAttribute(this.col, 3));
    g.setAttribute('aMat', new THREE.Float32BufferAttribute(this.mat4, 4));
    g.setAttribute('aRig', new THREE.Float32BufferAttribute(this.rigA, 3));
    g.setAttribute('aPiv', new THREE.Float32BufferAttribute(this.piv, 3));
    g.computeBoundingBox();
    g.computeBoundingSphere();
    return g;
  }
}
