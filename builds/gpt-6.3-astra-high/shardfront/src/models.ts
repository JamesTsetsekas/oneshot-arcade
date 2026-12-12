import * as T from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
export const white = 0xd3dde0,
  light = 0xf2efde,
  steel = 0x526477,
  slate = 0x2e394e,
  dark = 0x151c2b,
  orange = 0xff811c,
  gold = 0xffb434,
  mint = 0x39fff5,
  violet = 0xa765ff,
  berry = 0x63266c,
  pink = 0xff69c2
export function random(seed: number) {
  return () => ((seed = (Math.imul(1664525, seed) + 1013904223) | 0) >>> 0) / 4294967296
}
export const mat = new T.MeshLambertMaterial({ vertexColors: true, flatShading: true, side: T.DoubleSide })
const geoCache = new Map<string, T.BufferGeometry>()
const cached = (k: string, make: () => T.BufferGeometry) => {
  if (!geoCache.has(k)) {
    let g = make()
    if (g.index) g = g.toNonIndexed()
    g.deleteAttribute('uv')
    geoCache.set(k, g)
  }
  return geoCache.get(k)!.clone()
}
export class Kit {
  parts: T.BufferGeometry[] = []
  put(g: T.BufferGeometry, c: number, x: number, y: number, z: number, a = 0, b = 0, d = 0, glow = 1) {
    g.rotateX(b)
    g.rotateZ(d)
    g.rotateY(a)
    g.translate(x, y, z)
    const n = g.getAttribute('position').count,
      color = new T.Color(c).multiplyScalar(glow),
      arr = new Float32Array(n * 3)
    for (let j = 0; j < n; j++) color.toArray(arr, j * 3)
    g.setAttribute('color', new T.BufferAttribute(arr, 3))
    this.parts.push(g)
  }
  box(
    c: number,
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    l: number,
    a = 0,
    b = 0,
    d = 0,
    g = 1,
  ) {
    this.put(cached('box', () => new T.BoxGeometry()).scale(w, h, l), c, x, y, z, a, b, d, g)
  }
  cyl(
    c: number,
    x: number,
    y: number,
    z: number,
    r: number,
    h: number,
    n = 8,
    top = 1,
    a = 0,
    b = 0,
    d = 0,
    g = 1,
  ) {
    this.put(
      cached(n + ':' + top, () => new T.CylinderGeometry(top, 1, 1, n)).scale(r, h, r),
      c,
      x,
      y,
      z,
      a,
      b,
      d,
      g,
    )
  }
  gem(
    c: number,
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    l: number,
    a = 0,
    b = 0,
    d = 0,
    g = 1,
  ) {
    this.put(cached('gem', () => new T.OctahedronGeometry()).scale(w, h, l), c, x, y, z, a, b, d, g)
  }
  stone(
    c: number,
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    l: number,
    a = 0,
    b = 0,
    d = 0,
    g = 1,
  ) {
    this.put(cached('rock', () => new T.DodecahedronGeometry()).scale(w, h, l), c, x, y, z, a, b, d, g)
  }
  ring(c: number, x: number, y: number, z: number, r: number, t: number, g = 1) {
    this.put(
      cached('ring' + t / r, () => new T.TorusGeometry(1, t / r, 5, 24)).scale(r, r, r),
      c,
      x,
      y,
      z,
      0,
      Math.PI / 2,
      0,
      g,
    )
  }
  radial(n: number, fn: (a: number, x: number, z: number) => void, rot = 0) {
    for (let i = 0; i < n; i++) {
      const a = (i * Math.PI * 2) / n + rot
      fn(a, Math.sin(a), Math.cos(a))
    }
  }
  finish() {
    const g = mergeGeometries(this.parts)
    this.parts = []
    g.computeBoundingSphere()
    return g
  }
}
const modelCache = new Map<number, T.BufferGeometry>()
export function model(f: number, k: number) {
  const key = 100 * f + k
  if (!modelCache.has(key)) {
    const b = new Kit()
    if (f < 0) resource(b, k)
    else if (k === 5) tap(b, f)
    else if (f) chorus(b, k)
    else if (k < 6) industrial(b, k)
    else mech(b, k)
    modelCache.set(key, b.finish())
  }
  return modelCache.get(key)!
}
function resource(b: Kit, k: number) {
  if (k === 0 || k === 4) {
    const rng = random(45 + k)
    b.stone(0x354859, 0, 0.17, 0, 1.32, 0.45, 1.15)
    for (let i = 0; i < 11; i++) {
      const a = i * 2.4,
        r = i ? 0.38 + rng() * 0.68 : 0,
        h = (i ? 0.5 + rng() * 1.65 : 2.94) * (k === 4 ? 1.45 : 1),
        w = 0.18 + h * 0.104,
        tilt = i ? 0.22 + rng() * 0.56 : 0.09
      const cx = Math.sin(a),
        cz = Math.cos(a)
      const crystal = (c: number, l: number, y: number, t: number, top: number, g: number) => {
        const off = r + Math.sin(tilt) * y
        b.cyl(c, cx * off, Math.cos(tilt) * y, cz * off, t, l, 5, top, a, tilt, 0, g)
      }
      crystal(k ? 0x7051ab : 0x007e95, h * 0.5, h * 0.25, w, 0.92, 1.05)
      crystal(k ? 0xb67aed : i % 2 ? 0x0bf0e6 : 0x00bfce, h * 0.38, h * 0.68, w * 0.92, 0.86, 1.24)
      crystal(k ? 0xffacef : i % 3 ? 0x72fff6 : 0x1cffff, h * 0.27, h * 0.998, w * 0.8, 0, 1.55)
    }
  } else if (k === 1) {
    b.cyl(dark, 0, 0.08, 0, 1.47, 0.13, 10)
    b.cyl(berry, 0, 0.15, 0, 1.15, 0.12, 10)
    b.ring(violet, 0, 0.24, 0, 0.95, 0.085, 2.4)
    b.radial(9, (a, x, z) => {
      b.stone(0x554170, x * 1.28, 0.28, z * 1.28, 0.46, 0.42, 0.37, a)
      b.gem(0xd477ff, x * 0.74, 0.42, z * 0.74, 0.17, 0.58, 0.18, a, 0.33, 0, 2)
    })
    b.gem(0xffc6ff, 0, 0.46, 0, 0.4, 0.8, 0.4, 0, 0, 0, 2)
  } else if (k === 2) {
    b.cyl(steel, 0, 0.3, 0, 1.7, 0.6, 6, 0.75)
    b.cyl(slate, 0, 1.65, 0, 0.78, 2.5, 6, 0.6)
    b.radial(3, (a, x, z) => {
      b.gem(white, x * 0.88, 2, z * 0.88, 0.44, 2, 0.34, a, 0.17)
      b.box(gold, x * 0.58, 2, z * 0.58, 0.14, 2, 0.14, a, 0, 0, 2)
    })
    b.gem(gold, 0, 3.75, 0, 0.68, 1.2, 0.68, 0, 0, 0, 1.8)
  } else {
    b.box(gold, 0, 0.48, 0, 1.4, 0.9, 1.25)
    for (const i of [-1, 1]) b.box(dark, 0.44 * i, 0.5, 0, 0.19, 1, 1.3)
    b.box(light, 0, 1, 0, 0.4, 0.06, 0.85)
  }
}
function tap(b: Kit, f: number) {
  b.cyl(dark, 0, 0.35, 0, 1.45, 0.7)
  b.cyl(violet, 0, 1.4, 0, 0.88, 1.8, 10, 0.68, 0, 0, 0, 1.8)
  b.radial(4, (a, x, z) => {
    b.box(f ? berry : white, x, 1.03, z, 0.56, 1.88, 0.46, a, -0.19)
    b.box(f ? pink : orange, x * 1.25, 0.83, z * 1.25, 0.3, 1.45, 0.22, a, -0.19)
  })
  b.cyl(slate, 0, 2.25, 0, 1, 0.32)
  b.ring(pink, 0, 2.45, 0, 0.62, 0.09, 2)
  b.gem(violet, 0, 2.75, 0, 0.31, 0.72, 0.31, 0, 0, 0, 2)
}
function industrial(b: Kit, k: number) {
  const r = [3.1, 1.4, 2.15, 1.8, 1.35][k]
  b.cyl(dark, 0, 0.22, 0, r, 0.44, 8, 0.94, Math.PI / 8)
  b.cyl(steel, 0, 0.52, 0, r * 0.9, 0.27, 8, 0.93, Math.PI / 8)
  if (k === 0) {
    b.cyl(slate, 0, 1.18, 0, 2.38, 1.3, 8, 0.94, Math.PI / 8)
    b.cyl(orange, 0, 1.8, 0, 2.25, 0.22, 8, 1, Math.PI / 8)
    b.cyl(white, 0, 2.06, 0, 2.31, 0.43, 8, 0.86, Math.PI / 8)
    b.cyl(dark, 0, 2.32, 0, 1.75, 0.2, 12)
    b.ring(gold, 0, 2.45, 0, 1.38, 0.066, 2)
    b.cyl(steel, 0, 2.48, 0, 1.18, 0.25, 8, 0.8)
    b.cyl(orange, 0, 2.65, 0, 0.96, 0.19, 8)
    b.cyl(dark, 0, 2.81, 0, 0.79, 0.18)
    b.ring(0xffce61, 0, 2.94, 0, 0.64, 0.09, 2.8)
    b.gem(orange, 0, 3.98, 0, 0.96, 1.39, 0.96, 0.22, 0, 0, 1.55)
    b.gem(0xffe081, 0, 4.12, 0, 0.69, 1.28, 0.69, 0.96, 0, 0, 2.7)
    b.radial(4, (a, x, z) => {
      b.box(dark, x * 2.55, 0.67, z * 2.55, 1.49, 0.85, 1.8, a)
      b.box(steel, x * 2.98, 0.98, z * 2.98, 1.18, 0.42, 0.82, a, 0.22)
      b.box(white, x * 2.5, 1.36, z * 2.5, 1.58, 0.79, 1.22, a, 0.15)
      b.box(orange, x * 2.51, 1.79, z * 2.51, 0.5, 0.16, 1.25, a, 0.15)
      b.box(dark, x * 3.16, 1.37, z * 3.16, 1.32, 0.19, 0.11, a)
      b.box(0xffe091, x * 3.24, 1.4, z * 3.24, 0.82, 0.09, 0.07, a, 0, 0, 3)
      for (let j = 0; j < 3; j++)
        b.box(dark, x * (1.61 + j * 0.13), 2.31, z * (1.61 + j * 0.13), 0.74, 0.06, 0.075, a)
    })
    b.radial(
      4,
      (a, x, z) => {
        b.box(slate, x * 2.28, 1.38, z * 2.28, 1.15, 1.85, 1.26, a, -0.26)
        b.box(white, x * 2.47, 1.49, z * 2.47, 1.03, 2.22, 0.85, a, -0.26)
        b.box(orange, x * 2.6, 1.74, z * 2.6, 1.08, 0.44, 0.95, a, -0.26)
        b.box(steel, x * 2.19, 2.74, z * 2.19, 0.66, 0.33, 0.62, a)
        b.box(gold, x * 2.19, 2.96, z * 2.19, 0.48, 0.13, 0.46, a, 0, 0, 1.8)
        b.box(white, x * 1.31, 3.1, z * 1.31, 0.48, 1.41, 0.48, a, 0.17)
        b.box(orange, x * 1.46, 3.88, z * 1.46, 0.5, 0.35, 0.51, a)
      },
      Math.PI / 4,
    )
    for (const i of [-1, 1]) {
      b.cyl(slate, 1.54 * i, 3.61, -1.78, 0.063, 2.2)
      b.cyl(gold, 1.54 * i, 4.81, -1.78, 0.085, 0.19, 6, 1, 0, 0, 0, 2)
    }
  } else if (k === 2) {
    b.box(dark, 0, 1.12, 0, 4, 1.5, 3.7)
    b.box(steel, 0, 1.68, -0.38, 3.94, 1.3, 2.9)
    for (const i of [-1, 1]) {
      b.box(white, i * 1.52, 1.5, 0.1, 1.1, 2.1, 3.75)
      b.box(orange, i * 1.52, 2.59, 0.6, 1.12, 0.16, 1.34)
      b.box(dark, i * 1.52, 2.6, -0.89, 0.75, 0.13, 1)
      for (let j = 0; j < 4; j++) b.box(steel, i * 1.52, 2.69, -1.25 + j * 0.24, 0.76, 0.06, 0.1)
      b.box(gold, i * 1.52, 1.69, 2, 0.6, 0.22, 0.08, 0, 0, 0, 2)
    }
    b.box(orange, 0, 2.14, 1.5, 2, 0.53, 0.95)
    b.box(dark, 0, 1.1, 1.88, 1.9, 1.6, 0.12)
    for (let i = 0; i < 4; i++) b.box(steel, 0, 0.13 + i * 0.1, 2.87 - 0.28 * i, 1.76, 0.12, 0.32)
    b.box(gold, 0, 1.75, 1.98, 1.7, 0.11, 0.1, 0, 0, 0, 2)
    b.cyl(white, 0, 2.44, -0.55, 0.82, 0.33, 6)
    b.cyl(dark, 0, 2.64, -0.55, 0.6, 0.16, 6)
  } else if (k === 4) {
    b.cyl(white, 0, 1, 0, 1.08, 1.5, 8, 0.65)
    b.cyl(orange, 0, 1.68, 0, 0.92, 0.24)
    b.box(slate, 0, 2, 0, 1.48, 0.78, 1.45)
    b.box(white, 0, 2.5, 0, 1.6, 0.38, 1.34)
    for (const i of [-1, 1]) {
      b.box(steel, 0.49 * i, 2, 0.94, 0.42, 0.48, 1.95)
      b.box(dark, 0.49 * i, 2, 1.88, 0.53, 0.55, 0.47)
      b.box(gold, 0.49 * i, 2, 2.13, 0.29, 0.32, 0.05, 0, 0, 0, 2)
    }
  } else {
    b.cyl(slate, 0, 1.47, 0, r * 0.69, 2.1, 6, 0.77)
    b.cyl(k === 3 ? mint : gold, 0, 2.8, 0, 0.47, 1.65, 6, 0.63, 0, 0, 0, 2)
    b.radial(k === 3 ? 5 : 3, (a, x, z) => {
      b.box(white, x * r * 0.63, 1.49, z * r * 0.63, 0.69, 2.34, 0.61, a, -0.16)
      b.box(orange, x * r * 0.54, 2.57, z * r * 0.54, 0.73, 0.53, 0.63, a, -0.16)
      b.box(dark, x * r * 0.83, 0.78, z * r * 0.83, 0.83, 0.75, 0.65, a)
    })
    if (k === 3) {
      b.ring(white, 0, 3, 0, 1.26, 0.17)
      b.ring(mint, 0, 3.32, 0, 1.16, 0.07, 1.6)
    } else b.cyl(white, 0, 3.65, 0, 0.46, 0.33, 6, 0.7)
  }
}
function mech(b: Kit, k: number) {
  const s = k === 6 ? 0.82 : k === 7 ? 0.93 : k === 12 ? 1.4 : k === 11 ? 1.22 : 1
  const arm = k === 8 || k === 9 || k === 12,
    paint = k === 6 || k === 11 ? orange : white
  for (const i of [-1, 1]) {
    if (arm) {
      b.box(dark, 0.33 * i, 0.45, 0, 0.29, 0.81, 0.39, 0, -0.25)
      b.box(steel, 0.36 * i, 0.48, 0.16, 0.37, 0.5, 0.42, 0, 0.2)
      b.box(white, 0.37 * i, 0.49, 0.38, 0.3, 0.31, 0.08)
      b.box(slate, 0.36 * i, 0.14, 0.03, 0.46, 0.24, 0.72)
      b.box(orange, 0.36 * i, 0.21, 0.34, 0.43, 0.14, 0.17)
    } else {
      for (const j of [-1, 1]) {
        b.cyl(dark, 0.53 * i, 0.32, 0.49 * j, 0.33, 0.33, 10, 1, 0, 0, 1.57)
        b.cyl(steel, 0.72 * i, 0.32, 0.49 * j, 0.19, 0.08, 8, 1, 0, 0, 1.57)
      }
      b.box(paint, 0.54 * i, 0.63, 0, 0.41, 0.25, 1.45)
      b.box(dark, 0.54 * i, 0.75, -0.24, 0.29, 0.06, 0.37)
    }
  }
  const h = arm ? 1.18 : 0.72
  b.box(slate, 0, h - 0.19, 0, 1, 0.58, 1.34)
  b.box(paint, 0, h + 0.14, -0.09, 0.95, 0.39, 1.23, 0, 0.06)
  b.box(dark, 0, h + 0.05, 0.53, 0.76, 0.34, 0.27, 0, 0.28)
  b.box(0xffda80, 0, h + 0.05, 0.69, 0.53, 0.11, 0.07, 0, 0, 0, 2.7)
  b.box(k === 6 ? white : orange, -0.17, h + 0.38, -0.08, 0.21, 0.07, 1.1, 0, 0.06)
  for (let j = 0; j < 3; j++) b.box(steel, 0.19, h + 0.38, -0.44 + j * 0.14, 0.22, 0.07, 0.064)
  if (k === 6) {
    for (const i of [-1, 1]) {
      b.box(slate, 0.42 * i, 0.46, 0.93, 0.19, 0.26, 0.88)
      b.box(white, 0.43 * i, 0.52, 1.32, 0.26, 0.33, 0.19)
    }
    b.cyl(steel, 0.36, 1.19, -0.5, 0.046, 0.7)
    b.gem(gold, 0.36, 1.59, -0.5, 0.11, 0.13, 0.11)
  } else if (k === 7) {
    b.box(orange, 0, 0.65, 0.97, 0.73, 0.37, 0.82, 0, 0.27)
    b.cyl(slate, 0, 1.27, -0.37, 0.06, 0.59)
    b.box(white, 0, 1.57, -0.37, 0.65, 0.17, 0.25)
  } else if (k === 10) {
    for (const i of [-1, 1])
      b.box(mint, 0, h + 0.39, 0, i < 0 ? 0.62 : 0.21, 0.09, i < 0 ? 0.21 : 0.72, 0, 0, 0, 1.8)
    b.ring(white, 0, 1.47, 0, 0.49, 0.07)
  } else if (k === 11) {
    b.cyl(slate, 0, 1.46, 0.25, 0.35, 1.68, 8, 1, 0, 0.62)
    b.cyl(orange, 0, 2.08, 0.7, 0.44, 0.31, 8, 1, 0, 0.62)
    b.cyl(dark, 0, 2.21, 0.8, 0.32, 0.19, 8, 1, 0, 0.62)
  } else
    for (const i of [-1, 1]) {
      b.box(steel, 0.66 * i, h, 0.32, 0.4, 0.5, 1.26)
      b.box(white, 0.66 * i, h + 0.29, -0.07, 0.55, 0.37, 0.88)
      b.box(orange, 0.66 * i, h + 0.48, 0.06, 0.55, 0.09, 0.24)
      if (i === 1 || k !== 9) {
        const l = k === 9 ? 2.2 : 1.18
        b.box(dark, 0.66 * i, h, 0.44 + l / 2, 0.25, 0.25, l)
        b.box(k === 9 ? mint : gold, 0.66 * i, h, 0.46 + l, 0.2, 0.19, 0.06, 0, 0, 0, 2)
      }
      if (k === 12) b.box(orange, 0.94 * i, h, 0, 0.16, 0.92, 1.25)
    }
  for (const g of b.parts) g.scale(s, s, s)
}
function chorus(b: Kit, k: number) {
  const unit = k >= 6,
    r = unit ? [0.61, 0.75, 0.62, 0.75, 0.78, 0.99, 1.02, 1.2][k - 6] : [3.2, 1.5, 2.2, 1.95, 1.45][k],
    h = unit ? r * 0.95 : r * 0.56
  const shell = 0x9260bf,
    edge = 0xe2b2ff
  if (!unit) {
    b.stone(berry, 0, h * 0.42, 0, r, h * 0.84, r)
    b.radial(9, (a, x, z) => {
      b.gem(0x402950, x * r * 0.75, h * 0.4, z * r * 0.75, 0.19 * r, h * 0.46, r * 0.52, a, 0.32)
    })
    b.radial(k === 2 ? 5 : 7, (a, x, z) => {
      b.stone(berry, x * r * 0.63, h, z * r * 0.63, 0.35 * r, h, 0.32 * r, a, -0.26)
      b.gem(shell, x * r * 0.72, h * 1.5, z * r * 0.72, r * 0.34, h * 1.06, r * 0.31, a, -0.23)
      b.gem(pink, x * r * 0.86, h * 1.65, z * r * 0.86, r * 0.095, h * 0.72, r * 0.14, a, -0.27, 0, 1.5)
      b.gem(edge, x * r * 0.61, h * 2.36, z * r * 0.61, r * 0.12, h * 0.5, r * 0.12, a, -0.23)
    })
    const tall = k === 3 || k === 1 || k === 4
    b.stone(violet, 0, h * 1.56, 0, 0.55 * r, h * 1.46, 0.55 * r, 0, 0, 0, 1.35)
    b.gem(pink, 0, h * 2.8, 0, r * 0.45, h * (tall ? 2.2 : 1.35), r * 0.45, 0, 0, 0, 2)
    if (!k || k === 3) b.ring(edge, 0, h * 2.83, 0, r * 0.56, 0.085, 1.6)
    if (k === 4) b.radial(3, (a, x, z) => b.gem(light, x * 0.5, h * 3, z * 0.5, 0.15, 1.85, 0.15, a, 0.71))
    if (k === 2) b.stone(dark, 0, 0.65, 1.56, 0.98, 0.89, 0.79)
  } else {
    for (const i of [-1, 1]) {
      for (let j = -1; j <= 1; j++) {
        b.gem(berry, i * 0.75 * r, h * 0.52, j * r * 0.65, 0.18 * r, h * 0.83, r * 0.26, 0, 0.26, i * 0.5)
        b.gem(shell, i * 0.55 * r, h * 0.96, j * r * 0.59, 0.34 * r, h * 0.44, r * 0.54, 0, -0.36, i * 0.33)
      }
      if (k === 7 || k === 10)
        b.gem(pink, r * i, h * 1.43, 0, 0.92 * r, 0.12 * r, 0.81 * r, 0.35 * i, 0, i * 0.39, 1.48)
      if (k === 8 || k >= 11)
        b.gem(edge, i * r * 0.55, h * 1.6, 0.72 * r, 0.15 * r, h, 0.18 * r, 0, 0.68, i * 0.44)
    }
    b.stone(k === 12 ? 0x452f6e : shell, 0, h, 0, r * 0.71, h * (k >= 12 ? 1.11 : 0.65), 1.19 * r)
    b.gem(pink, 0, h * 1.45, 0, r * 0.32, r * 0.52, r, 0, 0, 0, 1.85)
    b.gem(edge, 0, h, 0.89 * r, r * 0.55, h * 0.54, 0.66 * r)
    if (k === 9 || k === 11 || k === 13) {
      b.stone(berry, 0, h * 1.68, -0.57 * r, r * 0.57, h * 0.76, r * 0.6)
      b.stone(violet, 0, h * 2, -0.59 * r, r * 0.45, r * 0.52, r * 0.45, 0, 0, 0, 2)
    }
  }
}
