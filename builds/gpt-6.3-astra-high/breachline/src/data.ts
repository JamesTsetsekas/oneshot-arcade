export const guns = [
  // name, role, capacity, cycle, damage, range, spread, kick, reload, ADS seconds, zoom, automatic
  ['AR-4 Jackal', 'Assault rifle', 30, 0.0833, 30, 29, 0.021, 0.012, 1.8, 0.19, 68, true],
  ['M7 Kestrel', 'Compact', 36, 0.0666, 24, 16, 0.026, 0.009, 1.52, 0.14, 72, true],
  ['BR-12 Mesa', 'Battle rifle', 18, 0.1666, 49, 42, 0.024, 0.026, 2.08, 0.24, 46, false],
  ['SG-8 Breacher', 'Scattergun', 8, 0.68, 21, 11, 0.063, 0.055, 2.3, 0.21, 74, false],
  ['LMG-60 Anchor', 'Support', 60, 0.1, 33, 33, 0.032, 0.014, 3.45, 0.32, 62, true],
  ['MR-1 Warden', 'Marksman', 6, 1.02, 108, 48, 0.046, 0.057, 2.55, 0.29, 28, false],
  ['P9 Relay', 'Sidearm', 15, 0.136, 35, 18, 0.02, 0.019, 1.3, 0.14, 70, false],
  ['H3 Rook', 'Heavy pistol', 8, 0.24, 54, 26, 0.022, 0.025, 1.52, 0.17, 65, false],
  ['Cinder Auto', 'Auto pistol', 16, 0.067, 21, 11, 0.037, 0.02, 1.4, 0.14, 73, true],
].map((row) => {
  const [name, role, cap, cycle, damage, range, spread, kick, reload, ads, zoom, auto] = row as [
    string,
    string,
    number,
    number,
    number,
    number,
    number,
    number,
    number,
    number,
    number,
    boolean,
  ]
  return { name, role, cap, cycle, damage, range, spread, kick, reload, ads, zoom, auto }
})
export type Kit = { primary: number; side: number; mod: number; perk: number }
export const kits: Kit[] = [0, 1, 5, 3, 4].map((primary, i) => ({
  primary,
  side: 6 + (i % 3),
  mod: i % 3,
  perk: i % 3,
}))
export const validKit = (k: Kit) =>
  k &&
  [k.primary, k.side, k.mod, k.perk].every(Number.isInteger) &&
  k.primary >= 0 &&
  k.primary < 6 &&
  k.side >= 6 &&
  k.side < 9 &&
  k.mod >= 0 &&
  k.mod < 3 &&
  k.perk >= 0 &&
  k.perk < 3
export const mods = [
  'Reflex  /  Standard handling',
  '2× optic  /  Slower aim',
  'Light stock  /  More kick',
]
export const perks = [
  'Field Patch  /  Faster recovery',
  'Fleet Boots  /  Faster sprint',
  'Rapid Ready  /  Faster swaps',
]
export const supports = ['Recon sweep', 'Mortar mark', 'Team uplink'],
  tiers = [3, 5, 8]
export const teams = ['Vector', 'Helix']
export type Block = { x: number; z: number; w: number; d: number; h: number; kind: string; id: number }
export const walls: Block[] = []
function box(x: number, z: number, w: number, d: number, h: number, kind = 'building') {
  walls.push({ x, z, w, d, h, kind, id: walls.length })
}
box(-38, 0, 1, 96, 1.65, 'rim')
box(38, 0, 1, 96, 1.65, 'rim')
for (const s of [-1, 1]) {
  box(0, 47 * s, 76, 1, 2.3, 'rim')
  box(-26 * s, 41 * s, 15, 10, 6)
  box(24 * s, 41 * s, 17, 10, 5)
  box(-5 * s, 32 * s, 12, 4, 3.5, 'cargo')
  box(14 * s, 32 * s, 6, 3, 1.2, 'crate')
  box(27 * s, 29 * s, 12, 5, 2.8, 'cargo')
  box(-30 * s, 27 * s, 7, 4, 1.25, 'crate')
  box(-16 * s, 21 * s, 13, 14, 7.3)
  box(18 * s, 20 * s, 12, 12, 6)
  box(-3 * s, 21 * s, 4, 3, 1.12, 'crate')
  box(7 * s, 16 * s, 4, 6, 2.55, 'cargo')
  box(-28 * s, 12 * s, 9, 8, 4.7)
  box(30 * s, 10 * s, 5, 5, 3.7, 'tank')
  box(-12 * s, 9 * s, 7, 2, 1.2, 'crate')
  box(18 * s, 9 * s, 7, 2, 1.2, 'crate')
  box(6 * s, 6 * s, 4, 3, 1.12, 'crate')
  box(-30 * s, 2 * s, 7, 3, 2.5, 'cargo')
  box(-20 * s, 0, 7, 8, 5.4)
  box(-12 * s, 0, 3, 5, 2.5, 'cargo')
}
box(-2, 0, 8, 8, 4, 'dish')
export const spawns = [-14, -9, -4, 1, 6, 11, 15, 35, -35].map((x, i) => ({ x, z: i < 7 ? -41 : -39 }))
export const clamp = (v: number, min = 0, max = 1) => Math.max(min, Math.min(max, v))
export const mix = (a: number, b: number, t: number) => a + (b - a) * t
export const angle = (v: number) => Math.atan2(Math.sin(v), Math.cos(v))
export type Pos = { x: number; y: number; z: number }
export const dist = (a: Pos, b: Pos) => Math.hypot(a.x - b.x, a.z - b.z)
export function blocked(x: number, z: number, y = 0, r = 0.4) {
  return walls.find(
    (b) => b.h > y + 0.001 && Math.abs(x - b.x) < b.w / 2 + r && Math.abs(z - b.z) < b.d / 2 + r,
  )
}
// Slab intersection in world units, with a finite maximum ray length.
export function ray(x: number, y: number, z: number, dx: number, dy: number, dz: number, len = 150) {
  const ix = 1 / (dx || 1e-10),
    iy = 1 / (dy || 1e-10),
    iz = 1 / (dz || 1e-10)
  let near = dy < 0 ? Math.min(len, -y * iy) : len
  for (const b of walls) {
    const ax = (b.x - x - b.w * 0.5) * ix,
      bx = (b.x - x + b.w * 0.5) * ix
    const az = (b.z - z - b.d * 0.5) * iz,
      bz = (b.z - z + b.d * 0.5) * iz
    const lo = Math.max(0, Math.min(ax, bx), Math.min(az, bz))
    if (lo >= near || lo > Math.min(Math.max(ax, bx), Math.max(az, bz))) continue
    const ay = -y * iy,
      by = (b.h - y) * iy
    const t = Math.max(lo, Math.min(ay, by))
    if (t <= Math.min(Math.max(ay, by), Math.max(ax, bx), Math.max(az, bz))) near = Math.min(t, near)
  }
  return near
}
export function visible(a: Pos, b: Pos) {
  const d = dist(a, b) || 0.001
  return ray(a.x, a.y, a.z, (b.x - a.x) / d, (b.y - a.y) / d, (b.z - a.z) / d, d) >= d - 0.01
}
export const location = (x: number, z: number) =>
  Math.abs(z) > 29
    ? z < 0
      ? 'South dock'
      : 'North dock'
    : x < -23
      ? 'Operations'
      : x > 23
        ? 'East ridge'
        : Math.abs(z) < 11
          ? 'Dish court'
          : z < 0
            ? 'South approach'
            : 'North approach'
