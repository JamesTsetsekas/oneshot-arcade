import { point, dist, random, xs, zs, snap, clamp } from './world'
export function makeTraffic(n: number) {
  const rng = random(857)
  return Array.from({ length: n }, (_, i) => {
    if (i === 0)
      return {
        x: 236,
        z: -127,
        path: [
          point(116, -236),
          point(116, -124),
          point(236, -124),
          point(236, -236),
        ],
        k: 2,
        yaw: Math.PI,
        v: 10,
        max: 10,
        id: i,
        hit: 0,
        near: 0,
        dx: 0,
        dz: 0,
      }
    const a = i % 6,
      b = (i * 3 + Math.floor(i / 6)) % 5
    const l = xs[a],
      r = xs[Math.min(6, a + 1 + Math.floor(rng() * 4))],
      z = zs[b],
      t = zs[Math.min(5, b + 1 + Math.floor(rng() * 3))]
    const path = [
      point(l - 4, z - 4),
      point(r + 4, z - 4),
      point(r + 4, t + 4),
      point(l - 4, t + 4),
    ]
    const k = Math.floor(rng() * 4),
      p = path[k],
      q = path[(k + 1) % 4],
      u = rng() * 0.8 + 0.1
    const v = 8 + rng() * 7
    return {
      x: p.x + (q.x - p.x) * u,
      z: p.z + (q.z - p.z) * u,
      path,
      k,
      yaw: Math.atan2(q.x - p.x, q.z - p.z),
      v,
      max: v,
      id: i,
      hit: 0,
      near: 0,
      dx: 0,
      dz: 0,
    }
  })
}
export type Traffic = ReturnType<typeof makeTraffic>[number]
export function signal(x: number, z: number, time: number) {
  return (
    (Math.floor(time / 6) +
      Math.abs(Math.round(x / 120) + Math.round(z / 120))) %
      2 ===
    0
  )
}
export function moveTraffic(all: Traffic[], time: number, dt: number) {
  for (const c of all) {
    c.hit -= dt
    c.near -= dt
    const q = c.path[(c.k + 1) % 4],
      d = dist(q, c)
    if (d < 0.45) {
      c.k = (c.k + 1) % 4
      continue
    }
    const x = (q.x - c.x) / d,
      z = (q.z - c.z) / d
    const h = Math.abs(x) > 0.5,
      ix = snap(c.x + x * 15),
      iz = snap(c.z + z * 15)
    const ahead = (ix - c.x) * x + (iz - c.z) * z
    let speed = c.max
    if (ahead > 12 && ahead < 25 && signal(ix, iz, time) === h)
      speed = Math.min(speed, (ahead - 12) * 1.4)
    for (const o of all) {
      const f = (o.x - c.x) * x + (o.z - c.z) * z
      if (
        o !== c &&
        f > 0 &&
        f < 11 &&
        Math.abs((o.x - c.x) * z - (o.z - c.z) * x) < 2.1 &&
        Math.cos(o.yaw - c.yaw) > 0.8
      )
        speed = Math.min(speed, Math.max(0, (f - 5.2) * 1.6))
    }
    c.v += clamp(speed - c.v, -10 * dt, 4 * dt)
    c.x += x * c.v * dt
    c.z += z * c.v * dt
    c.yaw = Math.atan2(x, z)
    c.dx *= 0.967
    c.dz *= 0.967
  }
}
