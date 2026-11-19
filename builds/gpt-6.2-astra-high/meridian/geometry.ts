import { Mesh } from "@babylonjs/core/Meshes/mesh";
import { VertexData } from "@babylonjs/core/Meshes/mesh.vertexData";
import { StandardMaterial } from "@babylonjs/core/Materials/standardMaterial";
import { Color3 } from "@babylonjs/core/Maths/math.color";
import { Scene } from "@babylonjs/core/scene";
export type P = [number, number, number];
const palette = new Map<string, number[]>();
function color(c: string) {
  let got = palette.get(c);
  if (got) return got;
  const n = parseInt(c.replace("#", ""), 16),
    rgb = [(n >> 16) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255];
  palette.set(c, rgb);
  return rgb;
}
export class Batch {
  p: number[] = [];
  n: number[] = [];
  c: number[] = [];
  idx: number[] = [];
  face(points: P[], col: string, normal?: P) {
    let a = points[0],
      b = points[1],
      d = points[2],
      u = b.map((v, k) => v - a[k]),
      v = d.map((x, k) => x - a[k]);
    let nn = normal ?? [
      u[1] * v[2] - u[2] * v[1],
      u[2] * v[0] - u[0] * v[2],
      u[0] * v[1] - u[1] * v[0],
    ];
    let l = Math.hypot(...nn) || 1,
      off = this.p.length / 3,
      rgb = color(col);
    for (const p of points) {
      this.p.push(...p);
      this.n.push(nn[0] / l, nn[1] / l, nn[2] / l);
      this.c.push(...rgb, 1);
    }
    for (let i = 1; i < points.length - 1; i++)
      this.idx.push(off, off + i + 1, off + i);
  }
  box(
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    col: string,
    yaw = 0,
  ) {
    const pt = (i: number, j: number, k: number): P => [
      x + (w * i * Math.cos(yaw) + d * k * Math.sin(yaw)) / 2,
      y + (h * j) / 2,
      z + (d * k * Math.cos(yaw) - w * i * Math.sin(yaw)) / 2,
    ];
    let [a, b, c, e, f, g, h1, j] = [
      pt(-1, -1, -1),
      pt(1, -1, -1),
      pt(1, 1, -1),
      pt(-1, 1, -1),
      pt(-1, -1, 1),
      pt(1, -1, 1),
      pt(1, 1, 1),
      pt(-1, 1, 1),
    ];
    for (const q of [
      [e, c, b, a],
      [f, g, h1, j],
      [a, f, j, e],
      [b, c, h1, g],
      [e, j, h1, c],
      [a, b, g, f],
    ])
      this.face(q, col);
  }
  tube(a: P, b: P, r: number, r2: number, col: string, seg = 8) {
    let v = b.map((n, i) => n - a[i]),
      l = Math.hypot(...v) || 1;
    v = v.map((n) => n / l);
    let u = Math.abs(v[1]) > 0.9 ? [1, 0, 0] : [v[2], 0, -v[0]],
      ul = Math.hypot(...u);
    u = u.map((n) => n / ul);
    let k = [
      v[1] * u[2] - v[2] * u[1],
      v[2] * u[0] - v[0] * u[2],
      v[0] * u[1] - v[1] * u[0],
    ];
    let A: P[] = [],
      B: P[] = [];
    for (let i = 0; i < seg; i++) {
      let theta = (i * 2 * Math.PI) / seg,
        offset = u.map((n, j) => n * Math.cos(theta) + k[j] * Math.sin(theta));
      A.push(a.map((n, j) => n + r * offset[j]) as P);
      B.push(b.map((n, j) => n + r2 * offset[j]) as P);
    }
    for (let i = 0; i < seg; i++) {
      let j = (i + 1) % seg;
      this.face([A[i], A[j], B[j], B[i]], col);
    }
    this.face(B, col);
    this.face(A.reverse(), col);
  }
  orb(
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    col: string,
    seg = 10,
    rows = 6,
  ) {
    const pt = (i: number, j: number): P => {
      let a = (i * Math.PI * 2) / seg,
        b = (j * Math.PI) / rows - Math.PI / 2;
      return [
        x + w * Math.cos(b) * Math.cos(a),
        y + h * Math.sin(b),
        z + d * Math.cos(b) * Math.sin(a),
      ];
    };
    for (let j = 0; j < rows; j++)
      for (let i = 0; i < seg; i++)
        this.face(
          [pt(i, j), pt(i, j + 1), pt(i + 1, j + 1), pt(i + 1, j)],
          col,
        );
  }
  mesh(name: string, scene: Scene, mat: StandardMaterial) {
    let m = new Mesh(name, scene),
      d = new VertexData();
    d.positions = this.p;
    d.indices = this.idx;
    d.normals = this.n;
    d.colors = this.c;
    d.applyToMesh(m);
    m.material = mat;
    m.receiveShadows = true;
    return m;
  }
}
export function material(scene: Scene) {
  let m = new StandardMaterial("paint", scene);
  m.backFaceCulling = false;
  m.specularColor = Color3.Black();
  return m;
}
export const rand = (seed: number) => {
  let n = seed;
  return () => (n = (Math.imul(n, 1664525) + 1013904223) >>> 0) / 4294967296;
};
