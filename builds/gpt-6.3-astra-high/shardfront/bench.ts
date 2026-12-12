import { Match } from './src/sim'
import { pos } from './src/world'
const m = new Match(0, 1)
for (let i = 0; i < 206; i++) {
  const s = i % 2,
    x = 12 + (i % 17) * 2,
    z = 14 + Math.floor(i / 17) * 3
  const u = m.spawn(s, 8 + (i % 5), pos(s ? 128 - x : x, s ? 128 - z : z))
  m.issue(s, [u.id], 'march', pos(64, 64))
}
const times: number[] = []
for (let i = 0; i < 500; i++) {
  const a = performance.now()
  m.step()
  times.push(performance.now() - a)
}
times.sort((a, b) => a - b)
console.log({ initialMobile: 220, ticks: m.tick, medianMs: times[250], p99Ms: times[495], hash: m.hash() })
