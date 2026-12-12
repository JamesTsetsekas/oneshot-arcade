import { Geo, V } from './geo'
import { Point, blocks, random, xs, zs, offset, garage, stops } from './world'
export const signs = [
  'MARÉ',
  'SOL HOTEL',
  'QUAY  08',
  'MERIDIAN',
  'TIDE MARKET',
  'LIDO',
  'ARCADE',
  'FERRY',
  'MOTO',
  'PORT   •   12',
  'PIER  04',
  'CAFE',
  'GELATO',
  'DELI',
  'BANK',
  'RADIO',
]
const cream = '#fff2cf',
  dark = '#253f50',
  iron = '#375361',
  mint = '#2aa59c',
  saffron = '#ffb62d'
const paint = ['#f9dfbf', '#ffd19d', '#eb8769', '#8bcbbe', '#faf1de', '#efb3a0', '#f8e7d0', '#ffa35d']
const trim = ['#149599', '#dd5045', '#2c6a80', '#ec8746', '#146c78', '#2c9990']
const glass = ['#356078', '#367d90', '#4d8794', '#5b91a4']
const foliage = ['#31866a', '#67aa53', '#196559', '#479557', '#97bb47']
function palm(g: Geo, x: number, z: number, h: number, k: number) {
  const rand = random(k),
    sx = x + 0.6 - rand() * 1.2,
    sz = z + 0.6 - rand() * 1.2
  g.rod('#866050', [x, 0, z], [sx, h, sz], 0.22, 0.115)
  for (let j = 0; j < 5; j++)
    g.rod(
      '#bb8660',
      [x + (sx - x) * j * 0.16, h * j * 0.16, z + (sz - z) * j * 0.16],
      [x + (sx - x) * j * 0.16, h * j * 0.16 + 0.09, z + (sz - z) * j * 0.16],
      0.24 - j * 0.018,
    )
  for (let i = 0; i < 15; i++) {
    const a = i * 2.4,
      r = 2.7 + rand() * 1.4,
      w = 0.45 + rand() * 0.25,
      up = i < 8 ? 1.3 : 0.58,
      drop = i < 8 ? 0.8 : 1.65
    const leaf = (t: number, f: number): V => [
      sx + r * t * Math.cos(a) - f * Math.sin(a),
      h + t * (up * 3 - (up * 2 + drop) * t) - Math.abs(f) * 0.52,
      sz + r * t * Math.sin(a) + f * Math.cos(a),
    ]
    for (const side of [-1, 1])
      for (let j = 0; j < 4; j++) {
        const t = j * 0.25,
          u = t + 0.25
        g.face(
          foliage[(i + (side === 1 ? 2 : 1)) % 5],
          leaf(t, 0),
          leaf(u, 0),
          leaf(u, side * w * Math.sin(u * Math.PI)),
          leaf(t, side * w * Math.sin(t * Math.PI)),
        )
      }
  }
}
function lamp(g: Geo, x: number, z: number, dir: number) {
  g.rod(iron, [x, 0, z], [x, 6.8, z], 0.105, 0.066)
  g.rod(iron, [x, 6.8, z], [x + dir * 2.5, 7.4, z], 0.073)
  g.box(dark, x + dir * 2.7, 7.4, z, 1.1, 0.15, 0.38)
  g.box(cream, x + dir * 2.7, 7.32, z, 0.86, 0.08, 0.33)
  g.box('#e65a37', x + dir * 0.59, 5.23, z, 1.1, 2.16, 0.04)
  g.box(saffron, x + dir * 0.59, 4.28, z, 1.11, 0.25, 0.06)
  g.rod(cream, [x + dir * 0.59, 5.5, z - 0.035], [x + dir * 0.59, 5.5, z + 0.035], 0.34, 0.34, 12)
  g.rod('#e65a37', [x + dir * 0.59, 5.5, z - 0.055], [x + dir * 0.59, 5.5, z + 0.055], 0.17, 0.17, 12)
}
export function sign(
  g: Geo,
  id: number,
  x: number,
  y: number,
  z: number,
  w: number,
  h: number,
  a: number,
) {
  const corners = (i: number, j: number): V => [
    x + i * w * 0.5 * Math.cos(a),
    y + j * h * 0.5,
    z - i * w * 0.5 * Math.sin(a),
  ]
  const u = (id % 4) / 4,
    v = 1 - Math.floor(id / 4) / 4
  g.face('#ffffff', corners(-1, -1), corners(1, -1), corners(1, 1), corners(-1, 1), [
    u,
    v - 0.25,
    u + 0.25,
    v - 0.25,
    u + 0.25,
    v,
    u,
    v,
  ])
}
export function block(b: Point, i: number, labels: Geo) {
  const g = new Geo(),
    r = random(i * 71731 + 340),
    x = b.x,
    z = b.z
  g.box('#b7b0a6', x, 0.006, z, 67.6, 0.19, 67.6)
  g.box('#f2dcbf', x, 0.055, z, 67.78, 0.105, 67.78)
  g.box('#d9c9b7', x, 0.09, z, 67.35, 0.04, 67.35)
  for (let j = -32; j <= 32; j += 4) {
    g.box('#bcae9f', x + j, 0.111, z, 0.029, 0.008, 67.4)
    g.box('#bcae9f', x, 0.111, z + j, 67.4, 0.008, 0.029)
  }
  for (let k = 0; k < 4; k++) {
    const a = (k * Math.PI) / 2
    const box = (c: string, u: number, y: number, d: number, w: number, h: number, l: number) => {
      const p = offset(b, a, u, d)
      g.box(c, p.x, y, p.z, w, h, l, a)
    }
    for (let j = 0; j < 3; j++) {
      const u = -19.66 + j * 19.66,
        id = Math.floor(r() * trim.length),
        c = paint[Math.floor(r() * paint.length)],
        accent = trim[id],
        pane = glass[Math.floor(r() * 4)]
      const floors = (x < -200 && z > 0 ? 6 : 2) + Math.floor(r() * 5),
        h = 4 + floors * 3.35
      box(c, u, h / 2, 19.6, 19.6, h, 19.8)
      box(cream, u, h, 19.7, 20, 0.5, 20.2)
      box(c, u, h + 0.46, 19.7, 19.4, 0.47, 19.9)
      box('#a69987', u, h + 1, 21, 5, 1.6, 4)
      box(dark, u, 1.85, 29.54, 19.4, 3.7, 0.16)
      for (let f = 0; f < floors; f++) {
        const y = 5.83 + f * 3.35
        if (id % 2 === 0) {
          box(pane, u, y, 29.53, 17.9, 2.03, 0.16)
          box('#95c4c1', u, y + 0.73, 29.63, 17.9, 0.43, 0.045)
          for (let m = -8; m <= 8; m += 2) box(c, u + m, y, 29.7, 0.13, 2.1, 0.2)
          box(cream, u, y - 1.15, 29.65, 18.7, 0.23, 0.65)
        } else {
          for (let m = -7.5; m <= 8; m += 3.75) {
            box(pane, u + m, y, 29.52, 2.48, 2.34, 0.17)
            box('#9bd4d0', u + m, y + 0.78, 29.62, 2.4, 0.39, 0.06)
            box(accent, u + m, y - 0.86, 29.96, 2.94, 0.72, 0.52)
            box(cream, u + m, y - 1.25, 29.78, 3.18, 0.21, 1.32)
          }
        }
      }
      for (let m = -9; m <= 9; m += 3) {
        box(cream, u + m, 1.86, 29.71, 0.25, 3.7, 0.35)
        box('#457683', u + m + 1.24, 1.66, 29.65, 2.1, 2.52, 0.055)
        box('#7ba6a3', u + m + 1.24, 2.46, 29.7, 2.08, 0.41, 0.06)
      }
      box(accent, u, 3.93, 29.75, 19.52, 1.1, 0.61)
      const p = offset(b, a, u, 30.08)
      sign(labels, Math.floor(r() * 16), p.x, 3.93, p.z, 5, 0.95, a + Math.PI)
      for (let m = 0; m < 15; m++)
        box(m % 2 ? accent : cream, u - 8.4 + m * 1.2, 3.14, 30.18, 1.201, 0.24, 1.44)
      if (j === 2) {
        box(accent, u + 7.45, 8.1, 30.33, 2.3, 6.3, 0.68)
        for (let m = 0; m < 3; m++) box(cream, u + 7.45, 10 - m * 0.48, 30.7, 1.5, 0.21, 0.11)
      }
    }
    for (const f of [-23, -5, 17]) {
      const p = offset(b, a, f, 32.92)
      if (k === 1 || k === 3) palm(g, p.x, p.z, 6 + r() * 3, i * 50 + k + f)
      else {
        g.rod('#674939', [p.x, 0, p.z], [p.x, 4, p.z], 0.19)
        g.oval('#438664', p.x, 4.55, p.z, 2.35, 2.35, 2.35, 6)
        g.oval('#82ab56', p.x + 0.7, 5.7, p.z, 1.8, 1.55, 1.7, 6)
      }
      box('#ae8b71', f, 0.26, 32.92, 1.45, 0.4, 1.45)
    }
    if (k % 2) {
      const p = offset(b, a, 9, 33.28)
      lamp(g, p.x, p.z, k === 1 ? 1 : -1)
    }
    box('#397276', -13, 0.64, 32.99, 1, 1.16, 0.7)
    box(dark, -13, 1.22, 32.99, 1.08, 0.21, 0.8)
    box('#ac674a', 24, 0.56, 32.38, 2.65, 0.15, 0.73)
    box('#96573f', 24, 0.9, 32.06, 2.65, 0.55, 0.11)
    for (const t of [-1, 1]) box(dark, 24 + t, 0.29, 32.38, 0.08, 0.58, 0.56)
  }
  return g
}
export function roads() {
  const g = new Geo()
  g.box('#535562', -200, -0.16, 40, 427, 0.31, 427)
  for (const v of [true, false])
    for (const n of v ? xs : zs) {
      const rect = (c: string, u: number, s: number, w: number, l: number, y = 0.004) =>
        g.box(c, v ? n + u : s, y, v ? s : n + u, v ? w : l, 0.008, v ? l : w)
      for (let m = 0; m < 5; m++) {
        const s = m * 80 + (v ? -120 : -360)
        for (const k of [-1, 1]) {
          rect('#f0b75e', k * 0.14, s, 0.096, 61)
          rect('#e1dbcd', k * 5.77, s, 0.108, 61)
          rect('#464b58', k * 6.03, s, 0.3, 61)
          for (let j = -30; j <= 30; j += 6) rect('#e8e1ce', k * 4.26, s + j, 0.117, 2.47)
          for (let j = -5; j <= 5; j++) rect('#e4ddcb', j, s + k * 32.28, 0.57, 2.14)
          rect('#f5e9cf', k * 2.8, s - k * 30.19, 5.1, 0.24)
          for (const f of [-1, 1]) rect('#4d505c', k * 2.56 + f * 0.78, s, 0.38, 56, 0.0005)
        }
      }
    }
  for (const x of xs)
    for (const z of zs)
      for (const k of [-1, 1]) {
        const u = x + 6.67 * k,
          f = z - 6.67 * k
        g.rod(iron, [u, 0, f], [u, 5, f], 0.108)
        g.box(dark, u, 4.6, f, 0.64, 1.77, 0.62)
        g.box('#1d3244', u, 5.53, f, 0.85, 0.13, 0.83)
      }
  return g
}
export function harbor(labels: Geo) {
  const g = new Geo(),
    rand = random(3712)
  g.box('#cfc0ad', 9.77, 0.001, 40, 7.05, 0.16, 426)
  g.box('#f7cf91', 12.67, 0.1, 40, 0.71, 0.28, 426)
  for (let j = -170; j < 253; j += 4) {
    g.box('#5a8084', 12.45, 0.58, j, 0.13, 1.05, 0.13)
    for (const y of [0.52, 1.02]) g.box('#537781', 12.45, y, j, 0.08, 0.085, 4.06)
    g.box('#a99d92', 9.42, 0.083, j, 6.1, 0.005, 0.03)
    if (j % 20 === -10 || j % 20 === 10) {
      palm(g, 10.7, j, 7 + rand() * 3, j + 5100)
      g.box(cream, 10.7, 0.27, j, 1.6, 0.47, 1.6)
      for (let i = -2; i <= 2; i++)
        g.oval(
          i % 2 ? '#589d43' : '#8dbd46',
          10.75 + 0.43 * Math.cos(i * 2),
          0.63,
          j + 0.47 * Math.sin(i * 2),
          0.47,
          0.46,
          0.47,
          5,
        )
      g.box('#649f52', 10.7, 0.56, j, 1.32, 0.38, 1.32)
    }
    if ((j + 150) % 40 === 0) lamp(g, 6.6, j, -1)
  }
  for (let j = -140; j < 240; j += 37) {
    const x = 18 + rand() * 47
    g.loft(
      cream,
      [
        [x, -1, j, 2, 7],
        [x, 0.13, j, 4, 10],
        [x, 0.47, j, 4, 10],
      ],
      0.9,
    )
    g.box(dark, x, 0.19, j, 4.1, 0.14, 6)
    g.rod(cream, [x, 0, j], [x, 12, j], 0.09, 0.05)
    g.face(j % 2 ? '#fff6dc' : '#ff754b', [x, 0.85, j - 4.6], [x, 11.95, j], [x, 1, j])
    g.face(cream, [x, 0.88, j + 0.39], [x, 10, j + 0.3], [x, 0.7, j + 4])
  }
  g.box('#30b7c4', 55, -1.26, 40, 1450, 0.6, 1390)
  for (let j = 0; j < 1650; j++)
    g.box(
      j % 3 ? '#6ed5cf' : '#ddffec',
      14 + rand() * 180,
      -0.931,
      -190 + rand() * 500,
      0.42 + rand() * 6,
      0.014,
      0.05 + rand() * 0.21,
    )
  // Paired pylons and a fan of cable stays over the harbor.
  for (const z of [93, 232]) {
    for (const x of [79, 89]) {
      g.loft(
        '#e66242',
        [
          [x, -1, z, 3.4, 6],
          [x, 48, z, 1.8, 2.4],
        ],
        0.14,
      )
      for (let j = 1; j <= 8; j++)
        for (const k of [-1, 1])
          g.rod('#ffdfb3', [x, 47 - j * 1.3, z], [x, 12, z + k * j * 9], 0.085, 0.085, 4)
    }
    for (const y of [11, 30, 43]) g.box('#c95741', 84, y, z, 11, 1.89, 2.36)
  }
  g.box('#647585', 84, 10.9, 40, 11, 1.9, 550)
  for (const x of [78.6, 89.4]) g.box('#ffe8b8', x, 12, 40, 0.56, 0.58, 550)
  for (let j = 0; j < 96; j++) {
    const s = rand() * 560 - 450,
      h = 9 + rand() * 60,
      x = j % 2 ? s : 202 + rand() * 127,
      z = j % 2 ? 295 + rand() * 100 : s + 170
    const c = ['#5e93af', '#7294b0', '#95a9b4', '#748ba5'][j % 4]
    g.box(c, x, h / 2, z, 21, h, 23)
    g.box(c, x, h, z, 15, 10, 17)
    for (let u = 8; u < h; u += 5) g.box('#bed4d6', x, u, z, 21.4, 1.3, 23.3)
  }
  for (let i = 0; i < 20; i++) {
    const a = i * 0.314
    g.rod(
      '#8196a7',
      [Math.cos(a) * 480, -18, Math.sin(a) * 460],
      [Math.cos(a) * 465, 55 + rand() * 100, Math.sin(a) * 451],
      172,
      26,
      6,
    )
  }
  // The market approach has hanging pennants and entry arches.
  for (const x of [-56, -94, -124, -145, -176, -213]) {
    for (const k of [-1, 1]) {
      g.rod(mint, [x, 0, 160 + k * 6.52], [x, 7.4, 160 + k * 6.52], 0.125)
      g.rod(cream, [x, 4.65, 160 + k * 6.52], [x, 6.43, 160 + k * 4.62], 0.118)
    }
    g.box(mint, x, 6.7, 160, 0.32, 0.53, 13.52)
    g.box(saffron, x, 7, 160, 0.34, 0.12, 13.63)
    if (x === -145 || x === -56) {
      g.box(dark, x, 7.17, 160, 0.42, 2.24, 11.22)
      sign(labels, 4, x + 0.225, 7.17, 160, 10.7, 2.14, -Math.PI / 2)
      sign(labels, 4, x - 0.225, 7.17, 160, 10.7, 2.14, Math.PI / 2)
    }
    for (let j = -8; j <= 8; j++) {
      const z = 160 + j * 0.72
      g.face(
        [cream, '#fa5949', saffron, '#22d2bc'][(j + 8) % 4],
        [x, 6.47, z - 0.34],
        [x, 6.47, z + 0.34],
        [x - 0.35, 5.49, z],
      )
    }
  }
  for (const x of [-110, -129, -182, -191, -199])
    for (const k of [-1, 1]) {
      const z = 160 + k * 8.87
      g.box('#c16841', x, 0.67, z, 3.3, 1.1, 1.21)
      for (const t of [-1, 1]) g.box(dark, x + t * 1.53, 1.39, z, 0.081, 2.61, 0.081)
      for (let i = 0; i < 8; i++) {
        g.loft(
          i % 2 ? cream : k > 0 ? '#ed4734' : mint,
          [
            [x - 1.75 + i * 0.5, 2.41, z, 0.5, 2.54],
            [x - 1.75 + i * 0.5, 2.96, z, 0.5, 1.1],
          ],
          0,
        )
        g.oval(i % 3 ? saffron : '#ef5238', x - 1.55 + i * 0.43, 1.31, z, 0.21, 0.21, 0.21, 6)
      }
    }
  // Glassline towers and an outer skyline on the inland side.
  for (let i = 0; i < 19; i++) {
    const h = 22 + rand() * 65,
      x = -435 - rand() * 75,
      z = -220 + i * 28
    g.box('#48738b', x, h * 0.5, z, 22, h, 22)
    for (let f = 0; f < h; f += 4) g.box('#81b5bf', x, f, z, 22.4, 2.1, 22.4)
  }
  // Capstan beacon on a small riprap island.
  for (let i = 0; i < 16; i++) {
    const a = (i * Math.PI) / 8
    g.oval(
      i % 2 ? '#69777d' : '#849298',
      36 + Math.cos(a) * 6,
      -0.48,
      50 + Math.sin(a) * 5,
      3.7,
      1.98,
      4.1,
      6,
    )
  }
  for (let i = 0; i < 5; i++)
    g.rod(
      i % 2 ? '#e84e3e' : cream,
      [36, i * 3, 50],
      [36, i * 3 + 3, 50],
      2.65 - 0.246 * i,
      2.65 - 0.246 * (i + 1),
      12,
    )
  g.rod(dark, [36, 15, 50], [36, 15.67, 50], 2.2, 2.2, 12)
  g.rod(cream, [36, 15.67, 50], [36, 18, 50], 1.33, 1.33, 12)
  for (let i = 0; i < 8; i++)
    g.box(
      dark,
      36 + 1.36 * Math.cos(i * 0.785),
      16.87,
      50 + 1.36 * Math.sin(i * 0.785),
      0.135,
      2.48,
      0.135,
    )
  g.rod('#ee4a39', [36, 18, 50], [36, 19.3, 50], 1.94, 0.19, 12)
  g.rod(dark, [36, 19, 50], [36, 21.4, 50], 0.058)
  const { x, z } = garage
  g.box('#198e9b', x + 3.5, 2, z, 3, 4, 8)
  g.box(cream, x + 3.5, 4.1, z, 4, 0.32, 9)
  sign(labels, 8, x + 1.95, 3, z, 5.8, 1.32, Math.PI / 2)
  for (const s of stops) {
    g.box('#ed9451', s.x - 0.8, 0.43, s.z, 0.91, 0.84, 0.85)
    g.box(dark, s.x - 0.8, 0.46, s.z, 0.925, 0.13, 0.865)
    g.box(cream, s.x - 0.334, 0.68, s.z, 0.025, 0.164, 0.31)
    g.box(cream, s.x - 0.8, 0.45, s.z, 0.12, 0.87, 0.86)
    g.box('#da7039', s.x - 0.63, 1.09, s.z, 0.74, 0.46, 0.67)
    g.box(cream, s.x - 0.63, 1.11, s.z, 0.76, 0.47, 0.093)
  }
  // Art deco tower at the bend.
  for (const [y, w, h] of [
    [16, 19, 32],
    [35, 14, 11],
    [44, 10, 9],
    [51, 6, 8],
    [57, 3, 5],
  ]) {
    g.box(cream, -20, y, 218, w, h, w)
    for (let m = -1; m <= 1; m++) g.box(mint, -20 + m * w * 0.29, y, 218 - w / 2, w * 0.16, h, 0.4)
    g.box(saffron, -20, y + h * 0.5, 218, w + 0.8, 0.52, w + 0.8)
  }
  g.rod('#ff9450', [-20, 57, 218], [-20, 72, 218], 0.32, 0.08)
  return g
}
