export type Point = { x: number; z: number }
export type Zone = 'refuge' | 'march' | 'archive' | 'sanctum'
export type EnemyKind = 'crawler' | 'husk' | 'archer' | 'scribe' | 'mite' | 'pilgrim' | 'warden' | 'hound' | 'censer' | 'quill' | 'toll' | 'engine' | 'conduit'
export type Landmark = Point & { id: string; name: string; detail: string; kind: 'person' | 'gate' | 'waypoint' | 'cache' | 'lever' }
export type Block = Point & { r: number }
export type Spawn = Point & { kind: EnemyKind; elite?: boolean }
export type MapPlan = { zone: Zone; name: string; subtitle: string; start: Point; span: number; end: number; landmarks: Landmark[]; blockers: Block[]; spawns: Spawn[]; road: Point[] }
export const zones: Zone[] = ['refuge', 'march', 'archive', 'sanctum']
export const point = (x: number, z: number): Point => ({ x, z })
export const distance = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.z - b.z)
export const clamp = (n: number, min: number, max: number) => Math.max(min, Math.min(n, max))
export function direction(a: Point, b: Point): Point {
  const d = distance(a, b) || 1
  return point((b.x - a.x) / d, (b.z - a.z) / d)
}
export function offset(p: Point, d: Point, amount: number): Point {
  return point(p.x + d.x * amount, p.z + d.z * amount)
}
export function rng(seed: number) {
  let state = seed >>> 0
  return () => {
    state = (state + 0x6D2B79F5) >>> 0
    let n = Math.imul(state ^ state >>> 15, 1 | state)
    n ^= n + Math.imul(n ^ n >>> 7, 61 | n)
    return ((n ^ n >>> 14) >>> 0) / 4294967296
  }
}
const mark = (id: string, name: string, kind: Landmark['kind'], x: number, z: number, detail: string): Landmark => ({ id, name, kind, x, z, detail })
export function createMap(zone: Zone, seed: number): MapPlan {
  const random = rng(seed ^ ((zones.indexOf(zone) + 1) * 91427))
  const side = random() < .5 ? 1 : -1
  const span = zone === 'sanctum' ? 16 : 18
  const end = { refuge: 29, march: 74, archive: 65, sanctum: 37 }[zone]
  const road = zone === 'march' ? [point(0, 0), point(1, 15), point(side * 6, 27), point(side * 5, 39), point(-side * 4, 50), point(0, 66), point(0, end)]
    : zone === 'archive' ? [point(0, 0), point(0, 15), point(-side * 5, 28), point(-side * 5, 38), point(0, 51), point(0, end)]
    : [point(0, 0), point(0, end)]
  const landmarks = {
    refuge: [
      mark('keeper', 'Keeper Vey', 'person', -3, 10, 'Keeper of the last flame'),
      mark('hearth', 'Ember Hearth', 'waypoint', 3, 9, 'Restore health, Focus, and belt'),
      mark('smith', 'Artificer Solen', 'person', 7, 17, 'Temper gear, salvage, and resupply'),
      mark('march', 'The Soot March', 'gate', 0, 24, 'Leave the refuge'),
      mark('hunt', 'Hunt Gate', 'gate', -8, 20, 'Return to the Orison Engine'),
    ],
    march: [
      mark('refuge', 'Ember Refuge', 'gate', 0, 1, 'Return to the refuge'),
      mark('cache', 'Tollhouse Cache', 'cache', -side * 5, 24, 'Search the fallen tollhouse'),
      mark('ashway', 'Ashway Shrine', 'waypoint', side * 5, 38, 'Attune the Ashway waypoint'),
      mark('archive', 'Hollow Archive', 'gate', 0, 70, 'Open the sealed descent'),
    ],
    archive: [
      mark('marchBack', 'The Soot March', 'gate', 0, 1, 'Return to Ashway'),
      mark('archiveLight', 'Archive Lantern', 'waypoint', -2, 6, 'Restore health, Focus, and belt'),
      mark('rescue', 'Artificer Solen', 'person', -side * 5, 28, 'Free Solen from the binding cage'),
      mark('shortcut', 'Counterweight Lever', 'lever', 2, 47, 'Raise the inner gate'),
      mark('sanctum', 'Orison Sanctum', 'gate', 0, 62, 'Enter the star chamber'),
    ],
    sanctum: [
      mark('archiveBack', 'Hollow Archive', 'gate', 0, 1, 'Return to the archive'),
      mark('sanctumLight', 'Threshold Ember', 'waypoint', -4, 5, 'Restore health, Focus, and belt'),
      mark('return', 'Refuge Portal', 'gate', 0, 30, 'Return with the star-heart'),
    ],
  }[zone]
  const spawns: Spawn[] = []
  const pack = (x: number, z: number, kinds: EnemyKind[], elite = false) => {
    kinds.forEach((kind, i) => spawns.push({ kind, x: x + (i - (kinds.length - 1) / 2) * 1.9, z: z + random() * 2.8, elite: elite && i === 1 }))
  }
  if (zone === 'march') {
    pack(1, 13, ['crawler', 'husk', 'crawler'])
    pack(-side * 4, 22, ['archer', 'hound', 'mite'])
    pack(side * 6, 31, ['mite', 'pilgrim', 'archer', 'crawler'], true)
    pack(-side * 4, 49, ['hound', 'censer', 'pilgrim'])
    spawns.push({ kind: 'toll', x: 0, z: 63 })
  }
  if (zone === 'archive') {
    pack(0, 13, ['warden', 'quill', 'mite'])
    pack(-side * 5, 23, ['scribe', 'warden', 'quill'])
    pack(3, 38, ['pilgrim', 'censer', 'quill'])
    pack(0, 52, ['scribe', 'warden', 'husk', 'archer'], true)
  }
  if (zone === 'sanctum') spawns.push({ kind: 'engine', x: 0, z: 22 })
  const blockers: Block[] = []
  for (let i = 0; i < (zone === 'march' ? 28 : zone === 'archive' ? 22 : 0); i++) {
    const p = point((random() - .5) * (span * 2 - 3), 4 + random() * (end - 9))
    if (roadDistance(p, road) < 4 || landmarks.some(m => distance(m, p) < 3) || spawns.some(m => distance(m, p) < 2) || blockers.some(m => distance(m, p) < 2.5)) continue
    blockers.push({ ...p, r: .75 + random() * .75 })
  }
  const name = { refuge: 'Ember Refuge', march: 'The Soot March', archive: 'Hollow Archive', sanctum: 'Orison Sanctum' }[zone]
  const subtitle = { refuge: 'THE LAST HEARTH', march: 'THE VARROW FRONTIER', archive: 'THE BURIED RECORD', sanctum: 'HEART OF THE FALLEN STAR' }[zone]
  return { zone, name, subtitle, start: point(0, 5), span, end, landmarks, blockers, spawns, road }
}
export function roadDistance(p: Point, road: Point[]): number {
  let best = Infinity
  for (let i = 1; i < road.length; i++) {
    const a = road[i - 1], b = road[i]
    const dx = b.x - a.x, dz = b.z - a.z
    const t = clamp(((p.x - a.x) * dx + (p.z - a.z) * dz) / (dx * dx + dz * dz), 0, 1)
    best = Math.min(best, Math.hypot(p.x - a.x - dx * t, p.z - a.z - dz * t))
  }
  return best
}
export function walkable(map: MapPlan, p: Point, radius = .32) {
  return p.x >= -map.span + radius && p.x <= map.span - radius && p.z >= radius && p.z <= map.end - radius
    && !map.blockers.some(b => distance(b, p) < b.r + radius)
}
export function lineClear(map: MapPlan, a: Point, b: Point) {
  const steps = Math.ceil(distance(a, b) / .42)
  for (let i = 1; i <= steps; i++) if (!walkable(map, point(a.x + (b.x - a.x) * i / steps, a.z + (b.z - a.z) * i / steps))) return false
  return true
}
export function findPath(map: MapPlan, from: Point, goal: Point): Point[] {
  let to = point(clamp(goal.x, -map.span + .4, map.span - .4), clamp(goal.z, .4, map.end - .4))
  if (!walkable(map, to)) {
    const choices: Point[] = []
    for (let r = .5; r < 4; r += .5)
      for (let i = 0; i < 12; i++) {
        const p = offset(to, point(Math.cos(i * Math.PI / 6), Math.sin(i * Math.PI / 6)), r)
        if (walkable(map, p)) choices.push(p)
      }
    const next = choices.sort((a, b) => distance(a, goal) - distance(b, goal))[0]
    if (!next) return []
    to = next
  }
  if (lineClear(map, from, to)) return [to]
  const root = { p: from, g: 0, f: distance(from, to), back: null } as Node
  type Node = { p: Point; g: number; f: number; back: Node | null }
  const queue = [root]
  const seen = new Map<string, number>()
  while (queue.length && seen.size < 2700) {
    queue.sort((a, b) => b.f - a.f)
    const node = queue.pop()!
    if (distance(node.p, to) < 2.1 && lineClear(map, node.p, to)) {
      const path = [to]
      for (let n: Node | null = node; n?.back; n = n.back) path.unshift(n.p)
      const shortened: Point[] = []
      let anchor = from
      for (let i = 0; i < path.length; i++) {
        while (i + 1 < path.length && lineClear(map, anchor, path[i + 1])) i++
        anchor = path[i]
        shortened.push(anchor)
      }
      return shortened
    }
    for (const dx of [-1, 0, 1]) for (const dz of [-1, 0, 1]) {
      if (!dx && !dz) continue
      const p = point(node.p.x + dx, node.p.z + dz)
      const key = Math.round(p.x - from.x) + ',' + Math.round(p.z - from.z)
      const g = node.g + Math.hypot(dx, dz)
      if ((seen.get(key) ?? Infinity) <= g || !lineClear(map, node.p, p)) continue
      seen.set(key, g)
      queue.push({ p, g, f: g + distance(p, to), back: node })
    }
  }
  return []
}
