import { Mesh } from '@babylonjs/core/Meshes/mesh'
import { VertexData } from '@babylonjs/core/Meshes/mesh.vertexData'
import type { Scene } from '@babylonjs/core/scene'
import type { Material } from '@babylonjs/core/Materials/material'
export type V = [number, number, number]
const add = (a: V, b: V): V => [a[0] + b[0], a[1] + b[1], a[2] + b[2]]
const mul = (a: V, v: number): V => [a[0] * v, a[1] * v, a[2] * v]
const cross = (a: V, b: V): V => [
  a[1] * b[2] - a[2] * b[1],
  a[2] * b[0] - a[0] * b[2],
  a[0] * b[1] - a[1] * b[0],
]
const unit = (a: V) => mul(a, 1 / (Math.hypot(...a) || 1))
const colors = new Map<string, V>()
function color(c: string): V {
  let v = colors.get(c)
  if (!v) {
    const n = parseInt(c.slice(1), 16)
    v = [(n >> 16) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255]
    colors.set(c, v)
  }
  return v
}
export class Geo {
  pos: number[] = []
  idx: number[] = []
  col: number[] = []
  norm: number[] = []
  uv: number[] = []
  face(c: string, a: V, b: V, d: V, e?: V, uv?: number[]) {
    const l = this.pos.length / 3,
      n = unit(cross(add(d, mul(a, -1)), add(b, mul(a, -1))))
    this.idx.push(l, l + 1, l + 2)
    if (e) this.idx.push(l, l + 2, l + 3)
    const rgb = color(c)
    for (const p of e ? [a, b, d, e] : [a, b, d]) {
      this.pos.push(...p)
      this.col.push(...rgb, 1)
      this.norm.push(...n)
    }
    if (uv) this.uv.push(...uv)
  }
  // Rings wind clockwise viewed from above in the left-handed scene.
  loft(c: string, rows: [number, number, number, number, number, number?][], cut = 0.16) {
    let prev: V[] = []
    for (const [x, y, z, w, l, s = 0] of rows) {
      const a = w / 2,
        b = l / 2,
        r = Math.min(a, b) * cut
      const ps = cut
        ? [
            [a - r, b],
            [a, b - r],
            [a, -b + r],
            [a - r, -b],
            [-a + r, -b],
            [-a, -b + r],
            [-a, b - r],
            [-a + r, b],
          ]
        : [
            [a, b],
            [a, -b],
            [-a, -b],
            [-a, b],
          ]
      const ring: V[] = ps.map(([u, v]) => [
        x + u * Math.cos(s) + v * Math.sin(s),
        y,
        z + v * Math.cos(s) - u * Math.sin(s),
      ])
      if (prev.length)
        ring.forEach((v, i) => {
          const j = (i + 1) % ring.length
          this.face(c, prev[i], v, ring[j], prev[j])
        })
      else for (let i = 1; i < ring.length - 1; i++) this.face(c, ring[0], ring[i], ring[i + 1])
      prev = ring
    }
    for (let i = 1; i < prev.length - 1; i++) this.face(c, prev[0], prev[i + 1], prev[i])
  }
  box(c: string, x: number, y: number, z: number, w: number, h: number, l: number, a = 0) {
    this.loft(
      c,
      [
        [x, y - h / 2, z, w, l, a],
        [x, y + h / 2, z, w, l, a],
      ],
      0,
    )
  }
  rod(c: string, a: V, b: V, r: number, t = r, n = 7) {
    const v = unit(add(b, mul(a, -1))),
      p = unit(cross(v, Math.abs(v[1]) > 0.9 ? [1, 0, 0] : [0, 1, 0])),
      q = cross(v, p)
    const axis = (i: number) =>
      add(mul(p, Math.cos((i * 2 * Math.PI) / n)), mul(q, Math.sin((i * 2 * Math.PI) / n)))
    for (let i = 0; i < n; i++) {
      const m = axis(i),
        k = axis(i + 1),
        A = add(a, mul(m, r)),
        B = add(a, mul(k, r)),
        C = add(b, mul(k, t)),
        D = add(b, mul(m, t))
      this.face(c, A, D, C, B)
      this.face(c, a, A, B)
      this.face(c, b, C, D)
    }
  }
  oval(c: string, x: number, y: number, z: number, w: number, h: number, l: number, n = 9) {
    const v = (i: number, j: number): V => {
      const a = (i * 2 * Math.PI) / n,
        b = (j / 6 - 0.5) * Math.PI
      return [x + w * Math.cos(a) * Math.cos(b), y + h * Math.sin(b), z + l * Math.sin(a) * Math.cos(b)]
    }
    for (let i = 0; i < n; i++)
      for (let j = 0; j < 6; j++) this.face(c, v(i, j), v(i + 1, j), v(i + 1, j + 1), v(i, j + 1))
  }
  mesh(name: string, scene: Scene, mat: Material) {
    const g = new Mesh(name, scene),
      v = new VertexData()
    v.positions = this.pos
    v.indices = this.idx
    v.normals = this.norm
    v.colors = this.col
    if (this.uv.length) v.uvs = this.uv
    v.applyToMesh(g)
    g.material = mat
    g.isPickable = false
    g.receiveShadows = true
    return g
  }
}
