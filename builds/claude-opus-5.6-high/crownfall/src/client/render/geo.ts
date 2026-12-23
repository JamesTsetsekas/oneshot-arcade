import * as THREE from 'three';
type V3 = [number, number, number];
export interface PO { p?: V3; r?: V3; s?: V3 | number; e?: number; m?: number; part?: number; pivot?: number }
/** Tiny merged-geometry builder: primitives in, one flat-shaded vertex-coloured mesh out. */
export class GB {
  private pos: number[] = []; private nor: number[] = []; private col: number[] = []; private ax: number[] = []; private part: number[] = [];
  add(g: THREE.BufferGeometry, color: string | number, o: PO = {}, smooth = false): this {
    const q = g.index ? (smooth ? g : g.toNonIndexed()) : g; const s = o.s === undefined ? new THREE.Vector3(1, 1, 1) : typeof o.s === 'number' ? new THREE.Vector3(o.s, o.s, o.s) : new THREE.Vector3(...o.s);
    const M = new THREE.Matrix4().compose(new THREE.Vector3(...(o.p ?? [0, 0, 0])), new THREE.Quaternion().setFromEuler(new THREE.Euler(...(o.r ?? [0, 0, 0]))), s); const c = new THREE.Color(color);
    const t = (smooth ? q.clone() : q) as THREE.BufferGeometry; const u = t === g ? g.clone() : t; u.applyMatrix4(M); if (!smooth) u.computeVertexNormals(); const f = smooth && u.index ? u.toNonIndexed() : u;
    const P = f.attributes.position as THREE.BufferAttribute, N = f.attributes.normal as THREE.BufferAttribute; const flip = s.x * s.y * s.z < 0;
    for (let i = 0; i < P.count; i++) { const j = flip ? i - (i % 3) + (2 - (i % 3)) : i; this.pos.push(P.getX(j), P.getY(j), P.getZ(j)); const k = flip && !smooth ? -1 : 1; this.nor.push(N.getX(j) * k, N.getY(j) * k, N.getZ(j) * k); this.col.push(c.r, c.g, c.b); this.ax.push(o.e ?? 0, o.m ?? 0); this.part.push(o.part ?? 0, o.pivot ?? 0); }
    return this;
  }
  box(w: number, h: number, d: number, c: string, o?: PO) { return this.add(new THREE.BoxGeometry(w, h, d), c, o); }
  /** Box whose top is scaled by t. */
  taper(w: number, h: number, d: number, t: number, c: string, o?: PO) { const g = new THREE.BoxGeometry(w, h, d).toNonIndexed(), P = g.attributes.position as THREE.BufferAttribute; for (let i = 0; i < P.count; i++) if (P.getY(i) > 0) { P.setX(i, P.getX(i) * t); P.setZ(i, P.getZ(i) * t); } return this.add(g, c, o); }
  cyl(rt: number, rb: number, h: number, n: number, c: string, o?: PO) { return this.add(new THREE.CylinderGeometry(rt, rb, h, n), c, o); }
  cone(r: number, h: number, n: number, c: string, o?: PO) { return this.add(new THREE.ConeGeometry(r, h, n), c, o); }
  ico(r: number, d: number, c: string, o?: PO) { return this.add(new THREE.IcosahedronGeometry(r, d), c, o); }
  oct(r: number, c: string, o?: PO) { return this.add(new THREE.OctahedronGeometry(r), c, o); }
  ball(r: number, c: string, o?: PO) { return this.add(new THREE.SphereGeometry(r, 12, 9), c, o, true); }
  torus(r: number, t: number, c: string, o?: PO, arc = Math.PI * 2, seg = 20) { return this.add(new THREE.TorusGeometry(r, t, 6, seg, arc), c, o); }
  lathe(pts: [number, number][], n: number, c: string, o?: PO) { return this.add(new THREE.LatheGeometry(pts.map((p) => new THREE.Vector2(p[0], p[1])), n), c, o); }
  build(): THREE.BufferGeometry {
    const g = new THREE.BufferGeometry(); const f = (a: number[], n: number) => new THREE.Float32BufferAttribute(a, n);
    g.setAttribute('position', f(this.pos, 3)); g.setAttribute('normal', f(this.nor, 3)); g.setAttribute('color', f(this.col, 3)); g.setAttribute('aX', f(this.ax, 2)); g.setAttribute('aPart', f(this.part, 2)); g.computeBoundingSphere(); return g;
  }
}
