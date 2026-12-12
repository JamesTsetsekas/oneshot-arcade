export type Point = { x: number; z: number }
export const pt = (x: number, z: number) => ({ x, z })
export const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v))
export const dist = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.z - b.z)
export const turn = (a: number) => Math.atan2(Math.sin(a), Math.cos(a))
export const heading = (a: Point, b: Point) => Math.atan2(b.x - a.x, b.z - a.z)
export const offset = (p: Point, a: number, r: number, f: number) =>
  pt(p.x + r * Math.cos(a) + f * Math.sin(a), p.z + f * Math.cos(a) - r * Math.sin(a))
export function random(seed: number) {
  return () => (seed = (Math.imul(1664525, seed) + 1013904223) >>> 0) / 4294967296
}
export const xs = [-400, -320, -240, -160, -80, 0],
  zs = [-160, -80, 0, 80, 160, 240]
export const blocks = xs.slice(1).flatMap((x) => zs.slice(1).map((z) => pt(x - 40, z - 40)))
export const garage = pt(7, -87),
  home = pt(3.75, -26)
export const stops = [
  { ...pt(-152, 163), name: 'Tide Market' },
  { ...pt(-393, -75), name: 'Foundry Row' },
  { ...pt(-86, -153), name: 'Canal Loop' },
  { ...pt(-312, 235), name: 'Glassline' },
  { ...pt(6, 228), name: 'North Pier' },
  { ...pt(-233, 4), name: 'Lantern Square' },
  { ...pt(8, -36), name: 'Breakwater' },
]
export const street = (x: number) => clamp(Math.round(x / 80) * 80, -400, 0)
export const avenue = (z: number) => clamp(Math.round(z / 80) * 80, -160, 240)
export const nearRoad = (p: Point) => Math.min(Math.abs(p.x - street(p.x)), Math.abs(p.z - avenue(p.z)))
export const district = (p: Point) =>
  p.x > -35
    ? 'Breakwater'
    : p.z < -110
      ? 'Canal Loop'
      : p.x < -290
        ? p.z > 70
          ? 'Glassline'
          : 'Foundry Row'
        : p.z > 100
          ? 'Tide Market'
          : 'Lantern Square'
export function blocked(p: Point, r: number) {
  return p.x > 13 - r || p.x < -413 + r || p.z > 253 - r || p.z < -173 + r || nearRoad(p) > 10.5 - r
}
export function clear(a: Point, b: Point, r = 0) {
  const n = Math.ceil(dist(a, b) / 1.4)
  for (let i = 1; i < n; i++)
    if (blocked(pt(a.x + ((b.x - a.x) * i) / n, a.z + ((b.z - a.z) * i) / n), r)) return false
  return true
}
// Project onto each accessible street and compare the four grid approaches.
export function route(a: Point, b: Point) {
  if (clear(a, b, 1)) return [a, b]
  // Stay on the current avenue when a single turn reaches the destination.
  for (const bend of [pt(street(a.x), avenue(b.z)), pt(street(b.x), avenue(a.z))]) {
    if (clear(a, bend, 0.75) && clear(bend, b, 0.75) && !blocked(bend, 1)) return [a, bend, b]
  }
  const options = (p: Point) => {
    const x = street(p.x),
      z = avenue(p.z),
      res: Point[][] = []
    if (Math.abs(x - p.x) < 10.6)
      for (const k of zs) if (Math.abs(k - p.z) < 80.1) res.push([pt(x, p.z), pt(x, k)])
    if (Math.abs(z - p.z) < 10.6)
      for (const k of xs) if (Math.abs(k - p.x) < 80.1) res.push([pt(p.x, z), pt(k, z)])
    return res
  }
  let best = [a, b],
    len = Infinity
  for (const [u, v] of options(a))
    for (const [s, t] of options(b)) {
      const p = [a, u, v, Math.abs(a.x - u.x) > 0 ? pt(t.x, v.z) : pt(v.x, t.z), t, s, b]
      const l = lengthOf(p)
      if (l < len) {
        len = l
        best = p
      }
    }
  return best.filter((p, i) => !i || dist(p, best[i - 1]) > 0.01)
}
export const lengthOf = (p: Point[]) => p.reduce((s, v, i) => s + (i ? dist(v, p[i - 1]) : 0), 0)
export const signal = (x: number, z: number, vertical: boolean, t: number) =>
  (t + (Math.abs(x + z) / 80) * 3 + (vertical ? 0 : 10)) % 20 < 8.5
export const specs = [
  { name: 'Kite 250', bike: true, max: 34, power: 12, turn: 2.04 },
  { name: 'Vela GT', bike: false, max: 39, power: 10, turn: 1.63 },
  { name: 'Ferry LX', bike: false, max: 30, power: 7, turn: 1.45 },
  { name: 'Porter', bike: false, max: 26, power: 5.6, turn: 1.24 },
  { name: 'Reef S', bike: false, max: 31, power: 8, turn: 1.76 },
  { name: 'Gull 90', bike: true, max: 26, power: 9, turn: 2.3 },
  { name: 'Lumen', bike: false, max: 33, power: 8, turn: 1.56 },
  { name: 'Quay Patrol', bike: false, max: 37, power: 11, turn: 1.64 },
]
export type Car = ReturnType<typeof car>
export function car(p: Point, a: number, type: number, color: string, moving = false) {
  return {
    ...p,
    a,
    type,
    color,
    moving,
    speed: moving ? 7 : 0,
    hp: 100,
    steer: 0,
    slide: 0,
    wait: 0,
    owned: false,
    stun: 0,
  }
}
export function population() {
  const rand = random(617)
  const cars = [
    car(pt(5.32, -23.1), -0.63, 0, '#ffb31c'),
    car(pt(-5.1, -16), Math.PI, 1, '#ee503d'),
    car(pt(5, -48), 0, 5, '#63e1ca'),
  ]
  cars[0].owned = true
  const paints = ['#fff5dc', '#ed6244', '#479fa8', '#2e535f', '#ffc049', '#86d7c2', '#ef9484', '#739bc6']
  for (let i = 0; i < 6; i++)
    for (let j = 0; j < 8; j++) {
      const v = j < 4,
        dir = j % 2 ? 1 : -1,
        lane = (v ? xs : zs)[i],
        s = (j % 4) * 98 + 38 + rand() * 35
      cars.push(
        car(
          v ? pt(lane + dir * 2.6, s - 160) : pt(s - 400, lane - dir * 2.6),
          v ? (dir === 1 ? 0 : Math.PI) : (Math.PI / 2) * dir,
          [1, 2, 3, 4, 6][Math.floor(rand() * 5)],
          paints[Math.floor(rand() * 8)],
          true,
        ),
      )
    }
  for (let i = 0; i < 20; i++)
    cars.push(
      car(
        pt(xs[i % 6] + (i % 6 === 5 ? -5.15 : 5.15), zs[Math.floor(i / 6)] + 26),
        0,
        i % 7,
        paints[i % 8],
      ),
    )
  const people = blocks.flatMap((b, i) =>
    Array.from({ length: 9 }, (_, j) => {
      const a = (Math.floor(rand() * 4) * Math.PI) / 2,
        p = offset(b, a, -32.8 + rand(), rand() * 60 - 30)
      return {
        ...p,
        a,
        center: b,
        phase: rand() * 6,
        pace: 0.82 + rand() * 0.74,
        style: i * 9 + j,
        fear: 0,
        down: 0,
        talk: 0,
      }
    }),
  )
  for (let i = 0; i < 15; i++)
    people.push({
      x: 7.45 + rand() * 2,
      z: -120 + i * 24,
      a: i % 2 ? 0 : Math.PI,
      center: pt(40, 0),
      phase: i,
      pace: 1.2,
      style: 300 + i,
      fear: 0,
      down: 0,
      talk: 0,
    })
  return { cars, people }
}
