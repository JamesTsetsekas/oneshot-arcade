import { blocked, dist, Pos } from './data'
const nodes: Pos[] = [],
  edges: number[][] = []
for (let x = -36; x <= 36; x += 2)
  for (let z = -44; z <= 44; z += 2) {
    if (!blocked(x, z, 0, 0.55)) nodes.push({ x, z, y: 0 })
  }
for (const a of nodes) {
  const e: number[] = []
  for (let i = 0; i < nodes.length; i++) {
    const b = nodes[i]
    if (
      a !== b &&
      Math.abs(a.x - b.x) <= 2 &&
      Math.abs(a.z - b.z) <= 2 &&
      !blocked((a.x + b.x) / 2, (a.z + b.z) / 2, 0, 0.55)
    )
      e.push(i)
  }
  edges.push(e)
}
function closest(a: Pos) {
  let best = 1e6,
    n = 0
  for (let i = 0; i < nodes.length; i++) {
    const b = nodes[i],
      d = (a.x - b.x) ** 2 + (a.z - b.z) ** 2
    if (d < best && !blocked((a.x + b.x) / 2, (a.z + b.z) / 2, 0, 0.35)) {
      best = d
      n = i
    }
  }
  return n
}
export function path(a: Pos, b: Pos) {
  const from = closest(a),
    to = closest(b),
    via = new Int16Array(nodes.length).fill(-1)
  const queue = [from]
  via[from] = from
  for (let i = 0; i < queue.length; i++) {
    const n = queue[i]
    if (n === to) break
    for (const q of edges[n])
      if (via[q] < 0) {
        via[q] = n
        queue.push(q)
      }
  }
  const list: Pos[] = []
  if (via[to] >= 0) for (let n = to; n !== from; n = via[n]) list.push(nodes[n])
  if (dist(a, nodes[from]) > 0.7) list.push(nodes[from])
  return list
}
