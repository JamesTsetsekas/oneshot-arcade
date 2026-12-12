import { Geo, sign, type V } from './mesh'
import { cars } from './world'
const dark = '#15223c',
  rim = '#414966',
  glass = '#163e60',
  ivory = '#fff2d5',
  rubber = '#12172a',
  red = '#ff2731',
  gold = '#ffcd26'
export function body(i: number, taxi = true) {
  const g = new Geo(),
    c = taxi
      ? cars[i].color
      : [
          '#18b2ab',
          '#fbce57',
          '#4a8efa',
          '#eb6861',
          '#a495e6',
          '#dfeff5',
          '#74cc71',
        ][i % 7]
  const trim = taxi ? cars[i].trim : ivory
  const wagon = i % 3 === 2,
    compact = i % 3 === 1
  const d = compact ? 1.91 : wagon ? 2.34 : 2.19,
    w = taxi ? 1.105 : 0.99
  const cabin = wagon ? -1.89 : compact ? -1.5 : -1.37,
    h = wagon ? 1.68 : 1.54
  function section(y: number, a: number, b: number, x: number, k: number): V[] {
    return [
      [-x + k, y, a],
      [x - k, y, a],
      [x, y, a + k],
      [x, y, b - k],
      [x - k, y, b],
      [-x + k, y, b],
      [-x, y, b - k],
      [-x, y, a + k],
    ]
  }
  const join = (a: V[], b: V[], col: string) => {
    for (let j = 0; j < 8; j++) {
      const k = (j + 1) % 8
      g.face(
        [a[j], b[j], b[k], a[k]],
        col,
        [0.86, 0.97, 1, 1, 0.92, 0.83, 0.74, 0.8][j],
      )
    }
  }
  const a = section(0.23, -d + 0.1, d - 0.09, w - 0.08, 0.2),
    b = section(0.47, -d, d, w, 0.17),
    e = section(0.95, -d + 0.035, d - 0.07, w, 0.18),
    f = section(1.02, -d + 0.135, d - 0.18, w - 0.09, 0.16)
  join(a, b, dark)
  join(b, e, c)
  join(e, f, c)
  g.face(f, c, 1.09)
  const r = section(1.025, cabin, 1.07, w - 0.11, 0.12),
    t = section(h, cabin + (wagon ? 0.18 : 0.51), 0.51, w - 0.28, 0.11)
  join(r, t, glass)
  g.face(t, c, 1.1)
  g.box(
    0,
    h + 0.028,
    (t[0][2] + 0.51) / 2,
    (w - 0.28) * 2,
    0.062,
    0.51 - t[0][2],
    c,
  )
  for (const k of [0, 1, 2, 3, 4, 5, 6, 7]) g.beam(r[k], t[k], 0.041, c, 4)
  for (const k of [-1, 1]) {
    g.beam(
      [k * (w - 0.106), 1.03, -0.23],
      [k * (w - 0.273), h, -0.23],
      0.049,
      dark,
      4,
    )
    g.box(k * w, 0.42, 0, 0.06, 0.12, d * 1.56, dark)
    g.box(k * (w + 0.018), 0.79, 0.038, 0.036, 0.095, 0.25, trim)
    g.box(k * (w + 0.04), 1.12, 0.66, 0.34, 0.15, 0.24, c)
    g.box(k * (w + 0.04), 1.116, 0.54, 0.27, 0.095, 0.022, '#94dded')
    g.box(k * (w - 0.42), 0.77, -d - 0.003, 0.57, 0.235, 0.084, red)
    g.box(k * (w - 0.42), 0.79, d - 0.03, 0.59, 0.22, 0.105, ivory)
    for (const s of [-1, 1]) {
      const z = s * (d - 0.75),
        x = k * (w - 0.104)
      g.beam(
        [x - k * 0.16, 0.384, z],
        [x + k * 0.16, 0.384, z],
        0.389,
        rubber,
        taxi ? 16 : 8,
      )
      g.beam(
        [x + k * 0.162, 0.384, z],
        [x + k * 0.185, 0.384, z],
        0.257,
        rim,
        12,
      )
      if (taxi) {
        g.beam(
          [x + k * 0.186, 0.384, z],
          [x + k * 0.2, 0.384, z],
          0.196,
          dark,
          12,
        )
        for (let q = 0; q < 6; q++)
          g.beam(
            [x + k * 0.205, 0.384, z],
            [
              x + k * 0.205,
              0.384 + 0.226 * Math.sin((q * Math.PI) / 3),
              z + 0.226 * Math.cos((q * Math.PI) / 3),
            ],
            0.03,
            ivory,
            4,
          )
        g.beam(
          [x + k * 0.21, 0.384, z],
          [x + k * 0.223, 0.384, z],
          0.085,
          gold,
          8,
        )
      }
    }
  }
  g.box(0, 0.72, -d - 0.046, 0.52, 0.18, 0.05, ivory)
  if (!taxi) return g
  // Rear glass facets and heater bars
  const p = (u: number, v: number): V => [
    u * (0.867 - v * 0.16),
    1.03 + (h - 1.025) * v,
    cabin + (t[0][2] - cabin) * v - 0.018,
  ]
  g.face([p(-1, 0.99), p(1, 0.99), p(1, 0.77), p(-1, 0.42)], '#326d91')
  g.face([p(-0.44, 0.98), p(0.25, 0.98), p(-0.24, 0), p(-0.88, 0)], '#407894')
  for (let j = 1; j < 5; j++)
    g.beam(p(-1, j / 6), p(1, j / 6), 0.006, '#142d49', 4)
  for (const s of [-1, 1]) {
    const x = s * 0.235
    g.box(
      x,
      h + 0.065,
      (t[0][2] + 0.51) / 2,
      0.235,
      0.008,
      0.51 - t[0][2],
      trim,
    )
    g.box(x, 1.026, 1.515, 0.235, 0.01, 0.86, trim)
    g.box(
      x,
      1.026,
      (cabin - d + 0.124) / 2,
      0.235,
      0.009,
      cabin + d - 0.125,
      trim,
    )
    g.box(s * 1.112, 0.64, 0, 0.024, 0.16, 1.94, trim)
    for (let i = 0; i < 10; i++)
      g.box(
        1.131 * s,
        i % 2 ? 0.6 : 0.68,
        -0.51 + 0.11 * i,
        0.014,
        0.08,
        0.11,
        dark,
      )
    g.box(s * 0.74, 0.771, -d - 0.038, 0.49, 0.27, 0.098, dark)
    for (let j = 0; j < 3; j++) {
      g.box(
        s * (0.59 + 0.141 * j),
        0.776,
        -d - 0.092,
        0.107,
        0.169,
        0.021,
        j === 2 ? '#ff9f12' : '#ff1f44',
      )
      g.box(
        s * (0.59 + 0.141 * j),
        0.809,
        -d - 0.105,
        0.106,
        0.064,
        0.014,
        '#ffb794',
      )
    }
    g.box(s * 0.83, 0.452, -d - 0.025, 0.365, 0.056, 0.055, '#ff3344')
    g.beam(
      [s * 0.73, 0.331, -d + 0.09],
      [s * 0.73, 0.331, -d - 0.119],
      0.143,
      rim,
      10,
    )
    g.beam(
      [s * 0.73, 0.331, -d - 0.119],
      [s * 0.73, 0.331, -d - 0.132],
      0.107,
      dark,
      10,
    )
    g.beam(
      [s * 0.73, 0.331, -d - 0.133],
      [s * 0.73, 0.331, -d - 0.14],
      0.065,
      '#35e1ff',
      10,
    )
    if (!wagon) g.box(s * 0.686, 1.1, -d + 0.25, 0.069, 0.176, 0.15, dark)
  }
  if (!wagon) {
    g.box(0, 1.19, -d + 0.21, 2.12, 0.064, 0.219, dark)
    g.box(0, 1.207, -d + 0.206, 2.18, 0.03, 0.226, c)
  }
  g.box(0, 0.782, -d - 0.038, 0.963, 0.243, 0.08, dark)
  sign(g, 'VOLT', 0, 0.784, -d - 0.082, 0.026, ivory)
  g.box(0, 0.531, -d - 0.051, 0.61, 0.212, 0.04, rubber)
  g.box(0, 0.531, -d - 0.079, 0.558, 0.187, 0.02, gold)
  sign(g, 'GP-0' + (i + 1), 0, 0.536, -d - 0.092, 0.023, dark)
  g.box(0, 0.278, -d + 0.008, 1.15, 0.14, 0.14, rubber)
  for (let j = -2; j < 3; j++)
    g.box(j * 0.195, 0.288, -d - 0.051, 0.035, 0.135, 0.12, rim)
  // Twin roof vents flank an illuminated taxi blade
  g.box(0, h + 0.119, -0.21, 1.28, 0.116, 0.415, dark)
  g.box(0, h + 0.306, -0.21, 0.98, 0.367, 0.366, dark)
  g.box(0, h + 0.311, -0.212, 0.907, 0.286, 0.39, '#ffda30')
  sign(g, 'TAXI', 0, h + 0.31, -0.41, 0.045, dark)
  for (const k of [-1, 1]) {
    g.beam(
      [k * 0.59, h + 0.226, -0.43],
      [k * 0.59, h + 0.226, 0.011],
      0.136,
      trim,
      10,
    )
    g.beam(
      [k * 0.59, h + 0.226, -0.432],
      [k * 0.59, h + 0.226, -0.446],
      0.102,
      dark,
      10,
    )
    g.beam(
      [k * 0.59, h + 0.226, -0.447],
      [k * 0.59, h + 0.226, -0.45],
      0.059,
      '#19e4e5',
      10,
    )
  }
  return g
}
