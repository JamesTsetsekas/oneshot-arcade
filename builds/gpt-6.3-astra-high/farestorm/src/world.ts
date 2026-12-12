export type P = { x: number; z: number }
export const point = (x: number, z: number) => ({ x, z }),
  dist = (a: P, b: P) => Math.hypot(a.x - b.x, a.z - b.z)
export const clamp = (x: number, a: number, b: number) =>
  Math.max(a, Math.min(x, b))
export const wrap = (r: number) => Math.atan2(Math.sin(r), Math.cos(r))
export const snap = (x: number) => Math.round(x / 120) * 120
export const height = (x: number) =>
  clamp((120 - x) / 120, 0, 1) * 11 + clamp((-120 - x) / 120, 0, 1) * 16
export const xs = [-480, -360, -240, -120, 0, 120, 240],
  zs = [-240, -120, 0, 120, 240, 360]
export const bounds = { l: -491, r: 251, b: -251, t: 371 }
export type Rect = typeof bounds
export const inside = (p: P, b: Rect, r = 0) =>
  p.x > b.l - r && p.x < b.r + r && p.z > b.b - r && p.z < b.t + r
export const blocks: Rect[] = [],
  cuts: (P & { ns: boolean; id: number })[] = []
for (let i = 0; i < 6; i++)
  for (let j = 0; j < 5; j++) {
    const x = xs[i] + 60,
      z = zs[j] + 60
    const b = { l: x - 47, r: x + 47, b: z - 47, t: z + 47 }
    if ((i + j * 2) % 5 < 3) {
      const ns = (i + j) % 2 === 0
      cuts.push({ x, z, ns, id: cuts.length })
      blocks.push(
        ...(ns
          ? [
              { ...b, r: x - 6 },
              { ...b, l: x + 6 },
            ]
          : [
              { ...b, t: z - 6 },
              { ...b, b: z + 6 },
            ]),
      )
    } else blocks.push(b)
  }
export const names = [
  'Marina Club',
  'Pearl Pier',
  'North Jetty',
  'Bridge Park',
  'Skyport',
  'Ember Arcade',
  'Coral Court',
  'Sunray Hotel',
  'Canary Works',
  'Atlas Plaza',
  'Salt Market',
  'Palm Cinema',
  'Opal Gardens',
  'Mint Station',
  'Helio Tower',
  'Luna Café',
  'Comet Records',
  'The Aquadrome',
  'Grand Post',
  'Muse Hall',
  'Cloud Diner',
  'Crown Club',
  'Vista Studios',
  'Cobalt Mall',
  'Westport Gate',
  'Hilltop Inn',
  'Aurora Bowl',
  'Sol Observatory',
  'Tram Depot',
  'Surf Palace',
  'Skyline Pool',
  'Kite Hill',
]
export const stops = names.map((name, i) => ({
  ...point(240 - 120 * Math.floor(i / 5), (i % 5) * 120 - 180),
  name,
  id: i,
}))
export const tiers = [
  { name: 'Short', color: '#54ffab', icon: '●' },
  { name: 'Medium', color: '#ffc739', icon: '◆' },
  { name: 'Long', color: '#ff72cb', icon: '★' },
]
export const people =
  'Pip Bea Rio Nico Ace Joy Rae Mar Kit Zed June Sky Max Sol Nia Leo Finn Lux Kai Izzy Rue Milo Eve Koa'.split(
    ' ',
  )
export const jobs = ['Surfer', 'Courier', 'Tourist', 'DJ', 'Pilot', 'Skater']
export function district(p: P) {
  if (p.x > 176) return p.z > 100 ? 'Harbor Loop' : 'Sunward Beach'
  if (p.x < -300) return 'Highline'
  if (p.x < -100) return 'Old Steps'
  return p.z < 0 ? 'Lantern Ward' : 'Civic Crown'
}
export function random(seed: number) {
  return () =>
    (seed = (Math.imul(1664525, seed) + 1013904223) >>> 0) / 4294967296
}
// Project onto a boulevard and choose one of its two endpoints. Cuts are intentionally unpriced.
export function route(p: P, g: P) {
  const nx = snap(p.x),
    nz = snap(p.z),
    ns = Math.abs(nx - p.x) <= Math.abs(nz - p.z)
  const start = ns ? point(nx, p.z) : point(p.x, nz)
  const path = [start]
  if (!(ns && Math.abs(nx - g.x) < 12)) {
    const a = ns ? Math.floor(p.z / 120) * 120 : nz
    const b = ns ? a + 120 : nz
    const cost = (z: number) => Math.abs(z - p.z) + Math.abs(g.z - z)
    const k = clamp(cost(a) < cost(b) ? a : b, -240, 360)
    if (ns) path.push(point(nx, k))
    path.push(point(snap(g.x), k))
  }
  path.push(g)
  return path.filter(
    (n, i) => i === path.length - 1 || dist(n, path[i + 1]) > 1,
  )
}
export function length(p: P, points: P[]) {
  let n = 0
  for (const q of points) {
    n += dist(p, q)
    p = q
  }
  return n
}
export const cars = [
  {
    name: 'Breaker Sedan',
    color: '#ff4935',
    trim: '#fff2c6',
    max: 46,
    acc: 6.4,
    turn: 1.83,
    grip: 7.2,
    mass: 1,
    drift: 1.3,
  },
  {
    name: 'Gull Compact',
    color: '#00ced4',
    trim: '#fff8e0',
    max: 42,
    acc: 7,
    turn: 2.05,
    grip: 6.6,
    mass: 0.8,
    drift: 1.45,
  },
  {
    name: 'Tempest Wagon',
    color: '#a16dff',
    trim: '#ffe36b',
    max: 50,
    acc: 5.9,
    turn: 1.64,
    grip: 8.4,
    mass: 1.4,
    drift: 1.21,
  },
]
