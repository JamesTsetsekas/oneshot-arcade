import { Vector3 as V } from '@babylonjs/core/Maths/math.vector'
import { Color3 } from '@babylonjs/core/Maths/math.color'
import { Mesh } from '@babylonjs/core/Meshes/mesh'
import { VertexData } from '@babylonjs/core/Meshes/mesh.vertexData'
import { Scene } from '@babylonjs/core/scene'
import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial'
export { V, Color3, Mesh, Scene, StandardMaterial }
export const v = (x: number, y: number, z: number) => new V(x, y, z)
export const rgb = (hex: string) => Color3.FromHexString('#' + hex)
const X = v(1, 0, 0),
  Y = v(0, 1, 0),
  Z = v(0, 0, 1)
export class Geo {
  p: number[] = []
  n: number[] = []
  uv: number[] = []
  c: number[] = []
  ix: number[] = []
  face(a: V, b: V, c: V, d: V, tint: string, n?: V, shade = 1, uv?: number[]) {
    const k = this.p.length / 3,
      col = rgb(tint)
    n = n || V.Cross(b.subtract(a), c.subtract(a)).normalize()
    for (const pt of [a, b, c, d]) {
      this.p.push(pt.x, pt.y, pt.z)
      this.n.push(n.x, n.y, n.z)
      this.c.push(col.r * shade, col.g * shade, col.b * shade, 1)
      if (!uv)
        this.uv.push(
          (Math.abs(n.x) > 0.65 ? pt.z : pt.x) * 0.21,
          (Math.abs(n.y) > 0.65 ? pt.z : pt.y) * 0.21,
        )
    }
    if (uv) this.uv.push(...uv)
    this.ix.push(k, k + 2, k + 1, k, k + 3, k + 2)
  }
  box(x: number, y: number, z: number, w: number, h: number, d: number, col: string, rot = 0, tilt = 0) {
    const sn = Math.sin(rot),
      co = Math.cos(rot),
      a = Math.sin(tilt),
      b = Math.cos(tilt)
    this.cube(
      v(x, y, z),
      v(co, 0, -sn).scale(w / 2),
      v(sn * a, b, co * a).scale(h / 2),
      v(sn * b, -a, co * b).scale(d / 2),
      col,
    )
  }
  cube(o: V, i: V, j: V, k: V, col: string) {
    for (const [p, q, r] of [
      [i, j, k],
      [j, k, i],
      [k, i, j],
    ])
      for (const s of [-1, 1]) {
        const m = o.add(r.scale(s))
        this.face(
          m.subtract(p).subtract(q),
          m.add(p).subtract(q),
          m.add(p).add(q),
          m.subtract(p).add(q),
          col,
          r.scale(s).normalize(),
        )
      }
  }
  rod(a: V, b: V, r: number, col: string, sides = 8, end = r) {
    const axis = b.subtract(a).normalize(),
      i = V.Cross(axis, Math.abs(axis.y) > 0.98 ? Z : Y).normalize(),
      j = V.Cross(axis, i)
    const ring = (t: number) => i.scale(Math.cos(t)).add(j.scale(Math.sin(t)))
    for (let k = 0; k < sides; k++) {
      const p = ring((Math.PI * 2 * k) / sides),
        q = ring((Math.PI * 2 * (k + 1)) / sides)
      const A = a.add(p.scale(r)),
        B = a.add(q.scale(r)),
        C = b.add(q.scale(end)),
        D = b.add(p.scale(end))
      this.face(A, B, C, D, col)
      this.face(a, B, A, a, col, axis.negate())
      this.face(b, D, C, b, col, axis)
    }
  }
  beam(a: V, b: V, w: number, col: string, h = w) {
    const dir = b.subtract(a).normalize(),
      across = V.Cross(Math.abs(dir.y) > 0.98 ? Z : Y, dir).normalize()
    this.cube(
      V.Center(a, b),
      across.scale(w * 0.5),
      V.Cross(dir, across).scale(h * 0.5),
      b.subtract(a).scale(0.5),
      col,
    )
  }
  mesh(scene: Scene, mat: StandardMaterial, name = 'surface') {
    const data = new VertexData(),
      mesh = new Mesh(name, scene)
    data.positions = this.p
    data.normals = this.n
    data.indices = this.ix
    data.colors = this.c
    data.uvs = this.uv
    data.applyToMesh(mesh)
    mesh.material = mat
    mesh.isPickable = false
    return mesh
  }
}
export function material(scene: Scene, name: string, spec = 0.08) {
  const m = new StandardMaterial(name, scene)
  m.backFaceCulling = false
  m.specularColor = new Color3(spec, spec, spec)
  m.specularPower = 28
  return m
}
export const dark = '253744',
  metal = '647989',
  white = 'e9e8d9',
  orange = 'fa6326',
  cyan = '4aeeff',
  yellow = 'ffb22e'
export function seeded(start: number) {
  return () => (start = Math.imul(start, 16807) >>> 0) / 4294967296
}
