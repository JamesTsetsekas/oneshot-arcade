import * as T from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import { heroes } from './data'
import type { Unit } from './sim'
const white = 0xffedc0,
  stone = 0x889ca7,
  gold = 0xf1ad45,
  ink = 0x20213a,
  dark = 0x333950
export const teamColor = (t: number) => (t === 1 ? 0x33ddff : t === -1 ? 0xff495d : 0xff65f1)
const mat = new T.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: 0.82 })
const pool = new Map<string, T.BufferGeometry>()
type Color = T.ColorRepresentation
export class Sculpt {
  parts: T.BufferGeometry[] = []
  add(
    key: string,
    init: () => T.BufferGeometry,
    c: Color,
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    rz = 0,
    ry = 0,
    rx = 0,
  ) {
    if (!pool.has(key)) pool.set(key, init())
    const g = pool.get(key)!.clone(),
      color = new T.Color(c)
    g.deleteAttribute('uv')
    const n = g.getAttribute('position').count,
      values = new Float32Array(n * 3)
    for (let i = 0; i < n; i++) color.toArray(values, i * 3)
    g.setAttribute('color', new T.BufferAttribute(values, 3))
    g.scale(w, h, d)
    g.rotateX(rx)
    g.rotateZ(rz)
    g.rotateY(ry)
    g.translate(x, y, z)
    this.parts.push(g)
  }
  box(c: Color, x: number, y: number, z: number, w: number, h: number, d: number, rz = 0, ry = 0, rx = 0) {
    this.add('box', () => new T.BoxGeometry(), c, x, y, z, w, h, d, rz, ry, rx)
  }
  gem(c: Color, x: number, y: number, z: number, w: number, h = w, d = w, rz = 0, ry = 0, rx = 0) {
    this.add('oct', () => new T.OctahedronGeometry(), c, x, y, z, w, h, d, rz, ry, rx)
  }
  orb(c: Color, x: number, y: number, z: number, w: number, h = w, d = w, rz = 0, ry = 0, rx = 0) {
    this.add('orb', () => new T.DodecahedronGeometry(), c, x, y, z, w, h, d, rz, ry, rx)
  }
  cyl(
    c: Color,
    x: number,
    y: number,
    z: number,
    a: number,
    b: number,
    h: number,
    n = 10,
    rz = 0,
    ry = 0,
    rx = 0,
  ) {
    this.add(
      'c' + n + '-' + a + '-' + b,
      () => new T.CylinderGeometry(a, b, 1, n),
      c,
      x,
      y,
      z,
      1,
      h,
      1,
      rz,
      ry,
      rx,
    )
  }
  ring(c: Color, x: number, y: number, z: number, r: number, w: number) {
    this.add(
      'r' + r + '-' + w,
      () => new T.TorusGeometry(r, w, 5, 32),
      c,
      x,
      y,
      z,
      1,
      1,
      1,
      0,
      0,
      Math.PI / 2,
    )
  }
  mesh() {
    const parts = this.parts.map((g) => (g.index ? g.toNonIndexed() : g))
    const geom = mergeGeometries(parts)
    this.parts = []
    return new T.Mesh(geom, mat)
  }
}
const library = new Map<string, T.Mesh>()
export function model(u: Unit) {
  const id = u.kind + u.team + u.hero + (u.kind === 'catalyst' ? u.lane : 0)
  if (library.has(id)) return library.get(id)!.clone()
  const a = new Sculpt(),
    c = teamColor(u.team),
    pair = [-1, 1]
  if (u.building) {
    const r = u.radius,
      big = u.kind === 'engine',
      seal = u.kind === 'seal'
    a.cyl(dark, 0, 0.19, 0, r * 1.1, r * 1.25, 0.46, 12)
    a.cyl(gold, 0, 0.43, 0, r * 1.05, r * 1.13, 0.13, 12)
    a.cyl(stone, 0, 0.56, 0, r * 0.93, r * 1.05, 0.23, 12)
    a.ring(c, 0, 0.68, 0, r * 0.82, 0.075)
    if (!seal && !big) {
      a.cyl(ink, 0, 1.55, 0, 0.63, 0.92, 2, 8)
      a.cyl(c, 0, 2.52, 0, 0.68, 0.72, 0.16, 8)
      a.cyl(gold, 0, 2.75, 0, 1, 0.65, 0.38, 8)
      a.cyl(dark, 0, 2.96, 0, 0.85, 1, 0.16, 8)
      a.gem(c, 0, 3.88, 0, 0.72, 1.23, 0.72)
      a.gem(0xfffee5, 0, 4.18, 0, 0.5, 0.8, 0.5)
    } else {
      a.gem(c, 0, big ? 2.9 : 1.63, 0, r * 0.66, big ? 2.6 : 1.16, r * 0.66)
      a.ring(gold, 0, big ? 2.85 : 1.63, 0, r * 0.81, 0.116)
      a.ring(c, 0, big ? 2.55 : 1.35, 0, r * 0.84, 0.039)
    }
    for (let i = 0; i < 6; i++) {
      const t = (i * Math.PI) / 3,
        x = Math.sin(t),
        z = Math.cos(t)
      if (!big && !seal) {
        a.box(white, x * 0.74, 1.58, z * 0.74, 0.39, 1.95, 0.35, 0, t, -0.15)
        a.box(gold, x * 0.9, 1.04, z * 0.9, 0.42, 0.28, 0.42, 0, t)
      }
      const y = seal ? 1 : big ? 1.67 : 3.18
      a.gem(gold, x * r * 0.65, y, z * r * 0.65, 0.29, big ? 1.42 : 0.68, 0.29, 0, t, 0.32)
      a.gem(white, x * r * 0.71, y + 0.32, z * r * 0.71, 0.21, big ? 1.32 : 0.6, 0.21, 0, t, 0.38)
    }
  } else if (u.kind === 'ward') {
    a.cyl(gold, 0, 0.61, 0, 0.12, 0.24, 1.25)
    a.gem(c, 0, 1.46, 0, 0.42, 0.55, 0.42)
    a.ring(white, 0, 1.42, 0, 0.5, 0.05)
  } else if (u.creep) {
    const bolt = u.kind === 'bolt',
      team = u.team === 1 ? 0x297fcf : 0xce3751
    a.cyl(team, 0, 0.5, 0, 0.32, 0.43, 0.69, 6)
    a.orb(ink, 0, 0.96, 0, 0.39, 0.4, 0.36)
    a.box(c, 0, 0.98, 0.29, 0.43, 0.12, 0.145)
    a.cyl(team, 0, 1.21, 0, bolt ? 0.02 : 0.32, 0.47, bolt ? 0.73 : 0.35, 7)
    a.cyl(gold, 0, 1.07, 0, 0.44, 0.43, 0.067, 7)
    if (bolt) {
      a.cyl(gold, 0.46, 0.8, 0.26, 0.05, 0.06, 1.32, 5)
      a.gem(c, 0.46, 1.52, 0.26, 0.18, 0.29, 0.18)
    } else {
      a.box(team, -0.31, 0.58, 0.38, 0.54, 0.75, 0.18)
      a.gem(gold, -0.31, 0.57, 0.49, 0.13, 0.27, 0.07)
      a.gem(white, 0.48, 1, 0.45, 0.12, 0.61, 0.105, -0.22)
    }
    for (const s of pair) a.orb(dark, s * 0.24, 0.17, 0.06, 0.2, 0.19, 0.23)
  } else if (!u.team) {
    const skin =
      u.kind === 'camp' ? 0x438f68 : u.kind === 'boss' ? 0x8042c2 : u.lane === 1 ? 0xd54f26 : 0x349da2
    a.orb(skin, 0, 1, 0, 1, 1, 1.05)
    a.orb(ink, 0, 1.2, 0.65, 0.72, 0.53, 0.61)
    for (const s of pair) {
      a.orb(skin, s * 0.91, 0.66, 0.33, 0.55, 0.68, 0.53)
      a.gem(white, s * 0.61, 1.88, 0.56, 0.22, 0.79, 0.22, -s * 0.5)
      a.gem(0xffdd62, s * 0.25, 1.31, 1.2, 0.16, 0.12, 0.09)
      a.gem(skin, s * 0.6, 1.94, -0.36, 0.42, 0.82, 0.47, -s * 0.3)
      a.gem(gold, s * 0.87, 0.62, 0.82, 0.18, 0.35, 0.16)
    }
    a.gem(u.kind === 'camp' ? 0xa4e854 : c, 0, 2, -0.36, 0.52, 0.91, 0.47)
  } else {
    const i = u.hero,
      col = heroes[i].color,
      skin = [0x95644c, 0xe18a63, 0x343053, 0x436451, 0xefbb9e, 0x69567d][i],
      hair = [0xdee5ea, 0xb22817, 0x50deb3, 0x68aa46, 0x9454cd, 0xe8d2ef][i]
    for (const s of pair) {
      a.box(ink, s * 0.25, 0.42, s * 0.11, 0.33, 0.75, 0.37, s * 0.1)
      a.box(gold, s * 0.25, 0.28, s * 0.11, 0.38, 0.12, 0.4)
      a.orb(dark, s * 0.26, 0.14, 0.1 + s * 0.11, 0.24, 0.21, 0.32)
      a.gem(i === 1 ? 0xe83117 : hair, s * 0.35, 0.97, -0.54, 0.48, 1.05, 0.24, s * 0.3, 0, 0.56)
    }
    a.cyl(dark, 0, 1.07, 0, 0.52, 0.34, 0.85, 7)
    a.cyl(gold, 0, 0.87, 0, 0.41, 0.43, 0.15, 7)
    a.gem(col, 0, 1.25, 0.39, 0.31, 0.37, 0.16)
    for (const s of pair) {
      a.orb(i === 0 ? white : gold, s * 0.55, 1.43, 0, i === 0 ? 0.49 : 0.31, 0.29, 0.4)
      a.orb(dark, s * 0.57, 1.09, 0.25, 0.23, 0.36, 0.24, 0, 0, -0.6)
      a.orb(gold, s * 0.59, 1, 0.47, 0.21, 0.21, 0.23)
    }
    a.orb(skin, 0, 1.94, 0.05, 0.46, 0.52, 0.47)
    a.orb(hair, 0, 2.17, -0.07, 0.54, 0.48, 0.54)
    a.box(i === 1 ? 0xee3423 : ink, 0, 1.71, 0.32, 0.76, 0.22, 0.33)
    for (const s of pair) {
      a.gem(col, s * 0.19, 2, 0.48, 0.11, 0.055, 0.05, s * 0.18)
      a.gem(i === 0 ? gold : hair, s * 0.39, 2.22, 0.12, 0.2, 0.56, 0.26, -s * 0.52)
    }
    if (i === 0) {
      a.cyl(gold, 0.98, 1.3, 0.47, 0.08, 0.1, 2.16, 8, -0.29)
      a.box(dark, 1.29, 2.18, 0.47, 1.12, 0.74, 0.69, -0.3)
      for (const s of pair) a.box(white, 1.29 + s * 0.52, 2.18 - s * 0.16, 0.47, 0.2, 0.85, 0.8, -0.3)
      a.gem(col, 1.29, 2.2, 0.85, 0.24, 0.27, 0.11)
    } else if (i === 1) {
      a.gem(0xff4917, 0, 2.25, -0.74, 0.42, 0.99, 0.41, -0.4, 0, 0.89)
      a.gem(0xffbd43, 0.13, 2.4, -0.68, 0.34, 0.82, 0.3, -0.4, 0, 0.99)
      for (const s of pair) {
        a.gem(gold, 0.7, 1.14 + s * 0.58, 0.69, 0.15, 0.75, 0.16, s * 0.16, 0, -s * 0.43)
        a.gem(col, 0.7, 1.14 + s * 0.89, 0.73, 0.12, 0.45, 0.11, s * 0.19)
      }
      a.gem(white, 0.7, 1.17, 0.88, 0.09, 0.11, 0.87)
    } else if (i === 2 || i === 4) {
      a.cyl(gold, 0.76, 1.4, 0.46, 0.065, 0.08, 2.6, 8, -0.14)
      a.gem(col, 0.94, 2.85, 0.46, 0.33, 0.55, 0.33)
      for (const s of pair) {
        a.gem(i === 4 ? 0x573591 : col, s * 0.79, 1.72, -0.54, 0.46, 1.1, 0.21, -s * 0.65)
        a.gem(gold, s * 1.06, 2.13, -0.45, 0.13, 0.6, 0.11, -s * 0.65)
      }
      a.cyl(hair, 0, 0.64, 0, 0.34, 0.69, 0.96, 8)
    } else
      for (const s of pair) {
        a.gem(col, s * 0.86, 1.41, 0.71, 0.19, 0.88, 0.19, -s * 0.45, 0, 0.5)
        a.gem(white, s * 0.96, 1.69, 0.84, 0.12, 0.62, 0.12, -s * 0.45, 0, 0.5)
      }
  }
  const mesh = a.mesh()
  library.set(id, mesh)
  return mesh.clone()
}
