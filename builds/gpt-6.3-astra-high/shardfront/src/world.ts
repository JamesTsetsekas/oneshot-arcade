export type Point = { x: number; z: number }
export const N = 128
export const pos = (x: number, z: number) => ({ x, z })
export const clamp = (x: number, l = 1, h = N - 1) => Math.max(l, Math.min(h, x))
export const dist = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.z - b.z)
export const mirror = (a: Point) => pos(N - a.x, N - a.z)
export const home = [pos(23, 102), pos(105, 26)]
export const natural = [pos(39, 74), pos(89, 54)]
export const posts = [pos(51, 43), pos(77, 85)]
export const cliffs: number[][] = []
for (const c of [
  [5, 104, 3, 23],
  [18, 118, 16, 4],
  [13, 88, 11, 3],
  [33, 92, 5, 2.6],
  [37, 116, 4, 6],
  [46, 97, 6, 4],
  [31, 63, 12, 4],
  [18, 72, 4, 6],
  [12, 42, 7, 4],
  [28, 20, 4, 10],
  [47, 27, 7, 5],
  [53, 59, 3, 9],
  [51, 81, 3, 7],
  [55, 111, 4, 9],
  [10, 10, 6, 5],
  [38, 44, 6, 4],
]) {
  cliffs.push(c, [128 - c[0], 128 - c[1], c[2], c[3]])
}
export const crossings = [26, 64, 102]
export function pit(x: number, z: number) {
  return Math.abs(x - 64) < 5.2 + Math.sin(z * 0.55) * 0.8 && crossings.every((c) => Math.abs(c - z) > 5.6)
}
export function rock(x: number, z: number, b = 0) {
  return cliffs.some(([a, c, r, s]) => ((x - a) / (r + b)) ** 2 + ((z - c) / (s + b)) ** 2 < 1)
}
export const index = (p: Point) => Math.floor(p.z) * N + Math.floor(p.x)
export const terrain = new Uint8Array(N * N)
for (let i = 0; i < N * N; i++) {
  const x = (i % N) + 0.5,
    z = Math.floor(i / N) + 0.5
  terrain[i] = +(x < 1 || x > 127 || z < 1 || z > 127 || pit(x, z) || rock(x, z, 0.2))
}
const axes = [1, -1, N, -N]
const offsets = [1, -1, N, -N, 1 + N, 1 - N, -1 + N, -1 - N]
export class Nav {
  cells = terrain.slice()
  flows = new Map<number, Uint16Array>()
  reset(obstacles: (Point & { r: number })[]) {
    this.cells.set(terrain)
    this.flows.clear()
    for (const p of obstacles)
      for (let x = Math.floor(p.x - p.r - 1); x <= p.x + p.r + 1; x++)
        for (let z = Math.floor(p.z - p.r - 1); z <= p.z + p.r + 1; z++)
          if (Math.hypot(x + 0.5 - p.x, z + 0.5 - p.z) < p.r + 0.22) this.cells[z * N + x] = 1
  }
  step(a: Point, b: Point) {
    const key = index(b),
      i = index(a)
    let flow = this.flows.get(key)
    if (!flow) {
      if (this.flows.size >= 120) this.flows.clear()
      flow = new Uint16Array(N * N)
      this.flows.set(key, flow)
      const q = new Int32Array(N * N)
      let l = 0,
        h = 1
      q[0] = key
      flow[key] = 1
      while (l < h) {
        const at = q[l++],
          v = flow[at]
        for (const o of axes) {
          const j = at + o
          if (
            !flow[j] &&
            (!this.cells[j] ||
              (this.cells[at] && v < 6 && j > N && j < N * (N - 1) && j % N > 0 && j % N < 127))
          ) {
            flow[j] = v + 1
            q[h++] = j
          }
        }
      }
    }
    let best = i,
      w = flow[i] || 99999
    for (const o of offsets) {
      const k = i + o
      if (Math.abs(o) === 127 || Math.abs(o) === 129) {
        const vertical = o > 0 ? N : -N
        if (this.cells[i + vertical] || this.cells[k - vertical]) continue
      }
      if (this.cells[k] || !flow[k]) continue
      const score = flow[k] + 0.004 * Math.hypot((k % N) + 0.5 - b.x, Math.floor(k / N) + 0.5 - b.z)
      if (score < w) {
        best = k
        w = score
      }
    }
    return best === i ? b : pos((best % N) + 0.5, Math.floor(best / N) + 0.5)
  }
}
