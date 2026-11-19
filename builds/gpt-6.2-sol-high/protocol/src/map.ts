export type Side = 0 | 1
export type Point = { x: number; z: number }
export type Vec = Point & { y: number }
export type Block = Vec & { w: number; h: number; d: number; style: string }
export const WIDTH = 64
export const DEPTH = 80
export const SITES = [
  { id: 'A', name: 'Turbine', x: -19, z: 11, radius: 6 },
  { id: 'B', name: 'Hydroponics', x: 19, z: 11, radius: 6 },
] as const
export const SPAWNS = [{ x: 0, z: -33 }, { x: 0, z: 33 }]
export const SIDE_NAMES = ['Intrusion', 'Custodian'] as const
export const BLOCKS: Block[] = []
function add(x: number, z: number, w: number, d: number, h: number, style = 'mineral', bottom = 0) {
  BLOCKS.push({ x, z, y: bottom + h / 2, w, d, h, style })
}

add(-32, 0, 1, 80, 6); add(32, 0, 1, 80, 6)
add(0, -40, 64, 1, 6); add(0, 40, 64, 1, 6)
for (const z of [-23, 25]) {
  for (const x of [-29, -10, 10, 29]) add(x, z, x === -29 || x === 29 ? 6 : 11, 2, 5.2)
  for (const x of [-20, 0, 20]) add(x, z, 7, 2.2, 1.7, 'soffit', 3.5)
}
for (const x of [-10, 10]) {
  add(x, -12, 3, 10, 5.3)
  add(x, 3, 3, 9, 5.4)
  add(x, 18, 3, 8, 5)
  add(x, 11, 3.1, 5, 1.7, 'soffit', 3.6)
}
add(0, -4, 8, 6, 3.7, 'acoustic')
add(-3, -16, 5, 2.8, 1.8, 'cargo')
add(4, -10, 2.6, 3.2, 1.3, 'cargo')
add(3, 13, 7, 4, 3.1, 'acoustic')
add(-4, 19, 3.1, 2.7, 1.4, 'cargo')
add(-5, 29, 5, 2.5, 1.45, 'cargo')
add(6, -31, 5, 2.5, 1.45, 'cargo')
add(-17.4, -17, 5, 4, 2.6, 'cargo')
add(-26.4, -8, 7, 2, 3.1, 'acoustic')
add(-16, -5, 4, 4, 1.7, 'cargo')
add(-25, 2, 4.1, 4.2, 2.7, 'cargo')
add(-19, 11, 3.8, 3.8, 2.85, 'turbine')
add(-25, 16, 3.3, 4.1, 1.65, 'cargo')
add(-16, 20, 4.7, 2, 2.5, 'acoustic')
add(-29, 19, 3, 6, 3.8)
add(24, -17, 4.8, 3.4, 2.5, 'cargo')
add(17, -10, 4, 5, 1.7, 'planter')
add(25.5, -3, 1.15, 12, 4.2, 'glass')
add(18, 4, 6, 2.6, 1.4, 'planter')
add(21, 12.5, 3.5, 3.8, 2.15, 'lab')
add(28, 13, 3.1, 5, 1.45, 'planter')
add(16, 19, 4.2, 2.2, 2.5, 'lab')
add(26, 22, 4, 2.8, 1.55, 'planter')
add(-24, 32, 4, 5, 2.1, 'cargo')
add(23, -33, 4, 5, 2.1, 'cargo')
add(20, 32, 4, 5, 2.1, 'lab')
add(-23, -33, 4, 5, 2.1, 'cargo')

export const LOCATIONS = [
  { name: 'Freight Yard', x: 0, z: -32 }, { name: 'Security Atrium', x: 0, z: 32 },
  { name: 'Intake', x: -21, z: -12 }, { name: 'Glasswalk', x: 22, z: -12 },
  { name: 'Calibration', x: 0, z: 1 }, ...SITES,
]

export function distance(a: Point, b: Point) { return Math.hypot(a.x - b.x, a.z - b.z) }
export function vaultAt(point: Point) { return SITES.find(site => distance(point, site) <= site.radius) }
export function locationAt(point: Point) {
  return LOCATIONS.reduce((nearest, item) => distance(point, item) < distance(point, nearest) ? item : nearest).name
}

const groundBlocks = BLOCKS.filter(block => block.y - block.h / 2 < 1)
export function blocked(x: number, z: number, radius = 0.34, feet = 0) {
  if (Math.abs(x) > 31.5 - radius || Math.abs(z) > 39.5 - radius) return true
  for (const block of groundBlocks) {
    if (feet >= block.y + block.h / 2) continue
    if (Math.abs(x - block.x) > block.w / 2 + radius || Math.abs(z - block.z) > block.d / 2 + radius) continue
    const dx = Math.max(Math.abs(x - block.x) - block.w / 2, 0)
    const dz = Math.max(Math.abs(z - block.z) - block.d / 2, 0)
    if (dx * dx + dz * dz <= radius * radius) return true
  }
  return false
}

export function boxRay(origin: Vec, dir: Vec, center: Vec, half: Vec, limit: number) {
  let enter = 0
  let exit = limit
  for (const axis of ['x', 'y', 'z'] as const) {
    const offset = center[axis] - origin[axis]
    if (Math.abs(dir[axis]) < 0.00001) {
      if (Math.abs(offset) > half[axis]) return Infinity
      continue
    }
    const a = (offset - half[axis]) / dir[axis]
    const b = (offset + half[axis]) / dir[axis]
    enter = Math.max(enter, Math.min(a, b))
    exit = Math.min(exit, Math.max(a, b))
    if (enter > exit) return Infinity
  }
  return enter
}

export function wallRay(origin: Vec, dir: Vec, max: number) {
  let hit = max
  if (dir.y < 0) hit = Math.min(hit, -origin.y / dir.y)
  for (const block of BLOCKS) {
    hit = Math.min(hit, boxRay(origin, dir, block, { x: block.w / 2, y: block.h / 2, z: block.d / 2 }, hit))
  }
  return hit
}

export function direction(yaw: number, pitch = 0): Vec {
  const cos = Math.cos(pitch)
  return { x: Math.sin(yaw) * cos, y: -Math.sin(pitch), z: Math.cos(yaw) * cos }
}

export function canSee(origin: Vec, end: Vec) {
  const span = Math.hypot(end.x - origin.x, end.y - origin.y, end.z - origin.z)
  if (span < .01) return true
  return wallRay(origin, { x: (end.x - origin.x) / span, y: (end.y - origin.y) / span, z: (end.z - origin.z) / span }, span) >= span - .015
}

const COLS = 31
const ROWS = 39
const grid = Array.from({ length: COLS * ROWS }, (_, i) => ({
  x: (i % COLS) * 2 - 30, z: Math.floor(i / COLS) * 2 - 38,
}))
const valid = grid.map(p => !blocked(p.x, p.z, .58))
const neighbors = grid.map((p, i) => {
  if (!valid[i]) return []
  const result: number[] = []
  for (const offset of [-COLS, -1, 1, COLS]) {
    const next = i + offset
    const q = grid[next]
    if (q && valid[next] && distance(p, q) === 2 && !blocked((p.x + q.x) / 2, (p.z + q.z) / 2, .58)) result.push(next)
  }
  return result
})
function nearest(point: Point) {
  let best = -1
  let span = Infinity
  for (let i = 0; i < grid.length; i++) {
    if (!valid[i]) continue
    const d = (grid[i].x - point.x) ** 2 + (grid[i].z - point.z) ** 2
    if (d < span) { best = i; span = d }
  }
  return best
}

export function findPath(from: Point, to: Point): Point[] {
  const start = nearest(from)
  const goal = nearest(to)
  const parents = new Int16Array(grid.length).fill(-1)
  const queue = [start]
  parents[start] = start
  for (let i = 0; i < queue.length && parents[goal] === -1; i++) {
    const current = queue[i]
    for (const next of neighbors[current]) {
      if (parents[next] !== -1) continue
      parents[next] = current
      queue.push(next)
    }
  }
  if (parents[goal] < 0) return []
  const path: Point[] = []
  for (let i = goal; i !== start; i = parents[i]) path.push(grid[i])
  path.push(grid[start])
  return path.reverse()
}

