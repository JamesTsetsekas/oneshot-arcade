import { Geo, sign, tau, type V } from './mesh'
import { blocks, xs, zs, height, cuts, random, type Rect, stops } from './world'
import type { ShaderMaterial } from '@babylonjs/core/Materials/shaderMaterial'
const navy = '#233857',
  white = '#fff6d9',
  coral = '#ff5037',
  gold = '#ffcb35',
  teal = '#0ab8b4',
  road = '#535972',
  shade = '#373d59'
const rand = random(441),
  pick = <T>(a: T[]) => a[Math.floor(rand() * a.length)]
function palm(g: Geo, x: number, y: number, z: number, h: number) {
  const top: V = [x + 0.55, y + h, z]
  g.beam([x, y, z], top, 0.27, '#a96949', 7, 0.165)
  for (let i = 0; i < 9; i++) {
    const a = i * 2.4 + z,
      R = h * (0.34 + 0.09 * rand()),
      H = (i % 3) * 0.74 - 0.4
    const f = (r: number, s: number, t: number): V => [
      top[0] + R * r * Math.cos(a) + Math.sin(a) * s,
      y + h + t,
      top[2] + R * r * Math.sin(a) - Math.cos(a) * s,
    ]
    const col = pick(['#32b956', '#0d9860', '#94d738', '#38cc65', '#1c9666'])
    const p = f(0.48, 0, 1 + H * 0.62),
      tip = f(1, 0, H - 1.1),
      q = f(0.55, 0.68, 0.64 + H * 0.62),
      w = f(0.55, -0.68, 0.64 + H * 0.62)
    g.face([top, p, q], col, 0.94)
    g.face([top, p, w], col, 1.08)
    g.face([tip, p, q], col, 0.79)
    g.face([tip, p, w], col)
  }
}
function roads(g: Geo) {
  const line = (
    x: number,
    z: number,
    w: number,
    d: number,
    c: string,
    h = 0.033,
  ) => g.flat(x, h, z, w, d, c)
  for (const x of xs) {
    for (const dx of [-6.5, 6.5]) g.flat(x + dx, 0, 60, 13, 628, road, 0.25)
    for (const z of zs) {
      if (x < 240) g.flat(x + 60, 0, z, 94, 26, road, 0.25)
      for (const ns of [true, false]) {
        if (ns ? z === 360 : x === 240) continue
        const rect = (
          a: number,
          b: number,
          w: number,
          d: number,
          c: string,
          y = 0.025,
        ) =>
          ns ? line(x + a, z + b, w, d, c, y) : line(x + b, z + a, d, w, c, y)
        for (const s of [-1, 1]) {
          rect(s * 0.19, 60, 0.14, 92, gold)
          rect(s * 9.75, 60, 0.19, 94, white)
          rect(s * 11.75, 60, 2.4, 94, '#c9bda8', 0.021)
          for (let i = 0; i < 15; i++) {
            rect(s * 10.6, 15 + i * 6.4, 0.45, 3.2, i % 2 ? white : coral)
            rect(s * 5.74, 15 + i * 6.4, 0.145, 2.9, '#e1e7da')
          }
          for (let i = 0; i < 13; i++)
            rect(-9 + i * 1.5, s > 0 ? 11 : 109, 0.8, 3.3, '#fffcdd')
          rect(4.95 * s, s > 0 ? 14 : 106, 9.35, 0.4, white)
        }
      }
    }
  }
  for (const r of cuts) {
    const { x, z, ns } = r
    g.flat(x, 0.009, z, ns ? 12 : 94, ns ? 94 : 12, '#42516b', 0.25)
    const f = (d: number, w: number, y: number): V => [
      x + (ns ? w : d),
      y,
      z + (ns ? d : w),
    ]
    for (const s of [-1, 1]) {
      const y = (d: number) => 0.05 + Math.max(0, 1 - Math.abs(d) / 11) * 1.34
      g.face(
        [
          f(0, -5, y(0)),
          f(0, 5, y(0)),
          f(11 * s, 5, 0.05),
          f(11 * s, -5, 0.05),
        ],
        '#19bec2',
      )
      for (const d of [3, 6, 9, 35, 40, 45])
        for (const k of [-1, 1]) {
          const v = (a: number, b: number) =>
            f(s * (d + a), b * k, y(d + a) + 0.035)
          g.face(
            [v(0, 0), v(2, 4), v(3.4, 4), v(1.4, 0)],
            d > 10 ? gold : white,
          )
        }
    }
  }
  for (let i = 1; i < g.pos.length; i += 3) g.pos[i] += height(g.pos[i - 1])
}
function building(g: Geo, b: Rect) {
  const X = (b.l + b.r) / 2,
    Z = (b.b + b.t) / 2,
    W = b.r - b.l,
    D = b.t - b.b
  const y = height(b.l),
    H = Math.max(4, y - height(b.r) + 3)
  g.box(
    X,
    y + 1 - H / 2,
    Z,
    W,
    H,
    D,
    pick(['#efad7a', '#f9c78a', '#8bafb7', '#86c7bd']),
    false,
  )
  g.box(X, y + 1, Z, W + 0.1, 0.3, D + 0.1, white, false)
  const nx = W > 60 ? 3 : 1,
    nz = D > 60 ? 3 : 1
  const tones = [
    '#ffe6bd',
    '#fff0d5',
    '#ff996e',
    '#fc7770',
    '#ffbf52',
    '#5ad2cd',
    '#ffeece',
    '#ffdfa6',
  ]
  for (let i = 0; i < nx; i++)
    for (let j = 0; j < nz; j++) {
      const x = b.l + ((i + 0.5) * W) / nx,
        z = b.b + ((j + 0.5) * D) / nz
      const w = W / nx - 1 - rand() * 3,
        d = D / nz - 1 - rand() * 3
      const high = rand() < 0.31,
        levels = high ? 7 + Math.floor(rand() * 11) : 2 + Math.floor(rand() * 5)
      const h = 4 + levels * 3.45,
        col = pick(tones),
        glass = pick(['#2e91a6', '#3278a1', '#267188', '#396286', '#2fa5ad'])
      g.box(x, y + h / 2, z, w, h, d, col, false)
      g.box(x, y + 2.4, z, w + 0.25, 3.5, d + 0.25, navy, false)
      g.box(x, y + 4.3, z, w + 0.92, 0.6, d + 0.92, white, false)
      for (let k = 0; k < levels; k++) {
        const l = y + 6.05 + k * 3.45
        g.box(x, l, z, w + 0.12, high ? 2.96 : 2.12, d + 0.12, glass, false)
        g.box(
          x,
          l + 0.87,
          z,
          w + 0.17,
          0.3,
          d + 0.17,
          high ? '#64d4dd' : '#64b9ba',
          false,
        )
        if (!high && k % 2 === 0)
          g.box(x, l - 1.31, z, w + 0.93, 0.34, d + 0.93, white)
      }
      for (let k = -2; k <= 2; k++) {
        const u = (k * w) / 5,
          v = (k * d) / 5
        g.box(x + u, y + h / 2, z, high ? 0.36 : 1.9, h, d + 0.29, col, false)
        g.box(x, y + h / 2, z + v, w + 0.29, h, high ? 0.36 : 1.9, col, false)
      }
      g.box(x, y + h, z, w + 0.68, 1, d + 0.68, white)
      g.box(x, y + h + 1, z, w * 0.56, 2.5, d * 0.47, '#ddd2b1', false)
      if (high) g.beam([x, y + h, z], [x, y + h + 10, z], 0.2, coral, 5, 0.07)
      const accent = pick([coral, teal, gold, '#f55992'])
      for (const s of [-1, 1]) {
        if (s < 0 ? i === 0 : i === nx - 1) {
          const xx = x + s * (w / 2 + 0.8)
          for (let k = 0; k < 12; k++)
            g.box(
              xx,
              y + 3.75,
              z + ((k - 5.5) * d) / 12,
              1.6,
              0.66,
              d / 12,
              k % 2 ? white : accent,
            )
          if (rand() < 0.62) {
            g.box(xx, y + 8, z, 0.6, 3.1, 17, accent)
            sign(
              g,
              pick([
                'SURF',
                'CAFE',
                'FRESH',
                'HOTEL',
                'COAST',
                'PALM',
                'CLUB',
                'WAVES',
              ]),
              xx + s * 0.32,
              y + 8,
              z,
              0.43,
              white,
              s,
            )
          }
        }
        if (s < 0 ? j === 0 : j === nz - 1) {
          const zz = z + s * (d / 2 + 0.8)
          for (let k = 0; k < 11; k++)
            g.box(
              x + ((k - 5) * w) / 11,
              y + 3.68,
              zz,
              w / 11,
              0.82,
              1.7,
              k % 2 ? accent : white,
            )
        }
      }
    }
  for (const s of [-1, 1]) {
    for (let i = -1; i <= 1; i++) {
      const x = X + s * (W / 2 + 0.95),
        z = Z + i * D * 0.32
      if (W > 50 || i !== 0) palm(g, x, height(x), z, 6 + rand() * 5)
      const a = X + i * W * 0.32,
        c = Z + s * (D / 2 + 0.9)
      if (D > 50 || i !== 0) palm(g, a, height(a), c, 5 + rand() * 5)
    }
  }
}
function skyline(g: Geo) {
  g.flat(0, -3, 0, 2800, 2800, teal, 0.05)
  for (let i = 0; i < 62; i++) {
    const a = (tau * i) / 62,
      x = -120 + Math.sin(a) * 780,
      z = 60 + Math.cos(a) * 731
    const h = 30 + rand() * 120
    g.beam(
      [x, -15, z],
      [x + 45, h, z],
      123,
      pick(['#637ab1', '#6d9ab0', '#6889a5']),
      7,
      22,
    )
    if (x < 330 || z > 460)
      for (let j = 0; j < 6; j++) {
        const k = rand() * 118 + 18,
          xx = x * 0.73 + rand() * 60,
          zz = z * 0.75 + rand() * 60
        g.box(
          xx,
          k / 2 - 6,
          zz,
          19,
          k,
          20,
          pick(['#6099b4', '#9fc3c3', '#55a9b8', '#eac3a2']),
          false,
        )
        for (let l = 10; l < k - 6; l += 6)
          g.box(xx, l, zz, 19.2, 1.4, 20.2, '#c9dedd', false)
      }
  }
  for (let i = 0; i < 29; i++) {
    const x = 282 + rand() * 267,
      z = rand() * 690 - 265
    g.box(x, -2.7, z, 3, 2, 10, white)
    g.beam([x, -2, z], [x, 14, z], 0.1, navy)
    g.face(
      [
        [x, -0.8, z],
        [x, 13, z],
        [x + 4, -0.8, z - 4],
      ],
      i % 2 ? white : gold,
    )
    g.face(
      [
        [x, -0.8, z + 1],
        [x, 10, z + 1],
        [x - 3, -0.8, z + 5],
      ],
      i % 2 ? coral : white,
    )
  }
  // Twin-tower strait bridge
  const col = '#ff5839'
  g.box(442, 24, 174, 560, 4, 16, col)
  g.box(442, 26, 174, 560, 1, 17, white)
  for (const x of [299, 552]) {
    for (const z of [166, 182]) {
      g.box(x, 47, z, 6, 105, 5, col)
      g.box(x, 97, z, 6.3, 3, 5.4, white)
      g.box(x, 5, z, 9, 18, 10, '#abb5b6')
    }
    for (const y of [42, 72, 92]) g.box(x, y, 174, 5, 5, 19, col)
  }
  for (const z of [166, 182])
    for (let i = -11; i < 34; i++) {
      const pt = (i: number): V => [
        299 + i * 11.5,
        32 + 65 * Math.pow((i - 11) / 11, 2),
        z,
      ]
      const p = pt(i),
        q = pt(i + 1)
      if (i < 0) p[1] = 97 + i * 6
      if (i < -1) q[1] = 97 + (i + 1) * 6
      if (i >= 22) {
        p[1] = 97 - (i - 22) * 5.3
        q[1] = p[1] - 5.3
      }
      g.beam(p, q, 0.69, col, 5)
      g.beam([p[0], 26, z], p, 0.19, col, 4)
    }
  // Coastal promenade
  g.box(249, -1.61, 60, 15, 3.17, 628, '#ffe0a0')
  for (const s of [-1, 1]) {
    const x = s === 1 ? 251.9 : -491.9
    g.box(x, height(x) + 0.35, 60, 0.6, 0.79, 625, white)
    for (const z of zs.slice(0, -1))
      for (let i = 0; i < 6; i++) {
        const zz = z + i * 20 + 6,
          y = height(x)
        g.box(x, y + 0.44, zz, 0.63, 0.52, 8, s > 0 ? teal : gold)
        g.box(x, y + 0.95, zz, 0.28, 1.9, 0.28, navy)
        g.box(x, y + 1.53, zz + 10, 0.14, 0.17, 20, navy)
        const h = 7.5 + rand() * 5
        palm(g, x + s * 1.65, y, zz + 1, h)
        if (s === 1) {
          const u = x + 1.65 - h * 0.87,
            w = zz + 1 - h * 0.64
          g.face(
            [
              [x, 0.038, zz - 0.36],
              [x, 0.038, zz + 0.19],
              [u, 0.038, w + 0.19],
              [u, 0.038, w - 0.16],
            ],
            shade,
          )
          for (let j = 0; j < 10; j++) {
            const a = j * 2.4,
              r = h * (0.29 + 0.09 * Math.sin(j))
            const f = (d: number, l: number): V => [
              u + r * d * Math.cos(a) - l * Math.sin(a),
              0.038,
              w + r * d * Math.sin(a) + l * Math.cos(a),
            ]
            g.face([f(0, 0), f(0.43, 0.53), f(1, 0), f(0.46, -0.49)], shade)
          }
        }
        if (i % 2 === 0) {
          const a: V = [x, y + 8, zz - 3],
            b: V = [x - s * 3.6, y + 9.2, zz - 3]
          g.beam([x, y, zz - 3], a, 0.13, navy)
          g.beam(a, b, 0.14, navy)
          g.box(b[0], b[1], b[2], 1.9, 0.21, 0.6, white)
          g.box(
            x - s * 0.9,
            y + 5.4,
            zz - 3,
            1.6,
            3.8,
            0.1,
            i % 4 ? coral : teal,
          )
          g.box(x - s * 0.9, y + 4.18, zz - 3, 1.61, 0.38, 0.112, white)
          const u = x - s * 0.9
          g.face(
            [
              [u - 0.63, y + 5.13, zz - 3.06],
              [u + 0.54, y + 6.61, zz - 3.06],
              [u + 0.37, y + 5.91, zz - 3.06],
              [u - 0.6, y + 4.9, zz - 3.06],
            ],
            white,
          )
          g.face(
            [
              [u - 0.35, y + 5.45, zz - 3.07],
              [u + 0.64, y + 5.64, zz - 3.07],
              [u - 0.35, y + 4.68, zz - 3.07],
            ],
            white,
          )
        }
      }
    for (let x = -492; x < 252; x += 12) {
      const z = s > 0 ? 372 : -252
      const v = (dx: number, dy: number): V => [x + dx, height(x + dx) + dy, z]
      g.face(
        [v(0, 0), v(12, 0), v(12, 1.4), v(0, 1.4)],
        (x + 492) % 24 ? coral : white,
      )
      g.beam(v(0, 1.4), v(12, 1.4), 0.14, navy)
    }
  }
  // Boardwalk observation wheel
  const x = 299,
    z = -27
  g.box(x, -1.7, z, 73, 3, 30, '#e9b96a')
  for (const s of [-1, 1]) {
    g.beam([x + 16 * s, 0, z], [x, 34, z], 1.2, white)
    const pos = (i: number, r: number): V => [
      x + r * Math.cos((tau * i) / 32),
      34 + r * Math.sin((tau * i) / 32),
      z + s * 1.4,
    ]
    for (let i = 0; i < 32; i++) {
      g.beam(pos(i, 30), pos(i + 1, 30), 0.59, coral)
      g.beam(pos(i, 27), pos(i + 1, 27), 0.24, white)
      g.beam(pos(i, 30), pos(i + 14, 30), 0.14, white, 4)
      if (i % 2 === 0 && s > 0) {
        const [u, v] = pos(i, 30)
        g.box(
          u,
          v - 1,
          z,
          4,
          3.5,
          4.4,
          [teal, gold, coral, '#fd639a'][(i / 2) % 4],
        )
        g.box(u, v - 0.4, z, 4.1, 1.6, 4.5, navy)
      }
    }
  }
  g.beam([x, 34, z - 3], [x, 34, z + 3], 4, gold, 14)
}
export function city(m: ShaderMaterial) {
  const build = (g: Geo, n: string) => {
    const v = g.mesh(n, m)
    v.freezeWorldMatrix()
  }
  const g = new Geo()
  roads(g)
  build(g, 'avenues')
  const b = new Geo()
  skyline(b)
  build(b, 'bay')
  for (const block of blocks) {
    const q = new Geo()
    building(q, block)
    build(q, 'block')
  }
  const decor = new Geo()
  for (const s of stops) {
    const x = s.x + (s.x === -480 ? 1 : -1) * 11.45,
      y = height(x),
      z = s.z
    decor.beam([x, y, z], [x, y + 6, z], 0.18, navy)
    decor.box(x, y + 5.5, z, 1, 2.5, 12, navy)
    const k = s.x === -480 ? -1 : 1
    sign(decor, s.name.toUpperCase(), x + k * 0.52, y + 5.5, z, 0.218, white, k)
    decor.box(x, y + 4.45, z, 1.1, 0.32, 12.1, gold)
    for (let j = 0; j < 2; j++)
      human(decor, x, y + 0.12, z + 5 + j * 1.4, s.id + j, false)
  }
  for (const z of zs)
    for (const x of xs) {
      const y = height(x - 10.7)
      decor.beam(
        [x - 10.7, y, z + 10.6],
        [x - 10.7, y + 6, z + 10.6],
        0.12,
        navy,
      )
      decor.box(x - 8.3, y + 5.97, z + 10.6, 5, 0.24, 0.25, navy)
      decor.box(x - 6, y + 5.26, z + 10.6, 0.97, 2, 0.57, navy)
      for (let j = 0; j < 3; j++)
        decor.box(
          x - 6,
          y + 5.9 - j * 0.65,
          z + 10.3,
          0.53,
          0.45,
          0.12,
          ['#fa5951', '#ffaa39', '#35ffc4'][j],
        )
    }
  build(decor, 'promenade')
}
export function human(
  g: Geo,
  x: number,
  y: number,
  z: number,
  i: number,
  hail = true,
) {
  const c = [coral, teal, gold, '#ac68ef', '#ff72ce', '#66d062'][i % 6],
    skin = ['#d78a59', '#ffbc89', '#885342', '#fca973'][i % 4]
  for (const k of [-1, 1]) {
    g.box(x + 0.135 * k, y + 0.43, z, 0.2, 0.72, 0.24, navy)
    g.box(x + 0.135 * k, y + 0.1, z - 0.055, 0.23, 0.18, 0.35, white)
    const pt: V = [x + 0.48 * k, y + (k > 0 && hail ? 1.95 : 0.96), z]
    g.beam([x + 0.21 * k, y + 1.33, z], pt, 0.095, skin)
    g.box(...pt, 0.17, 0.22, 0.18, skin)
  }
  g.box(x, y + 1.09, z, 0.54, 0.7, 0.36, c)
  g.box(x, y + 1.65, z, 0.42, 0.48, 0.42, skin)
  g.box(x, y + 1.86, z, 0.46, 0.19, 0.45, i % 2 ? navy : '#8c422e')
  g.box(x, y + 1.69, z - 0.212, 0.42, 0.106, 0.04, navy)
  if (i % 2 === 0) g.box(x, y + 1.95, z - 0.08, 0.55, 0.12, 0.61, c)
}
