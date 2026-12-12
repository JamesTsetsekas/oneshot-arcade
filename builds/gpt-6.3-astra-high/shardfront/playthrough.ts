import { Match } from './src/sim'
import { home, pos } from './src/world'
import { writeFileSync } from 'node:fs'
const m = new Match(0, 0)
const our = (k: number) => m.entities.filter((e) => !e.side && e.k === k)
const build = (w: number, k: number, x: number, z: number) => {
  const ok = m.issue(0, [our(6)[w].id], 'build', pos(x, z), undefined, k)
  if (!ok) console.log('Cannot place', k, x, z, m.alerts[0])
}
const train = (k: number, i = 0) => m.issue(0, [our(2)[i].id], 'train', home[0], undefined, k)
build(1, 2, 30, 104)
build(2, 5, 32, 98)
build(0, 1, 23, 94)
m.issue(0, [1], 'train', home[0], undefined, 6)
for (let i = 0; i < 14000 && m.winner < 0; i++) {
  const sec = i / 20
  if (sec === 20) {
    m.issue(0, [our(2)[0].id], 'rally', pos(25, 108))
    train(8)
    train(8)
    train(9)
  }
  if (sec === 36) build(3, 3, 20, 110)
  if (sec === 48) build(4, 2, 35, 103)
  if (sec === 62) build(2, 1, 19, 95)
  if (sec === 98) build(1, 1, 28, 95)
  if (sec === 117) build(3, 1, 30, 110)
  if (sec === 87 && our(3).length) m.issue(0, [our(3)[0].id], 'train', home[0], undefined, 20)
  if (sec > 53 && sec % 3 === 0 && sec < 198)
    our(2).forEach((bay, j) => {
      if (bay.active && bay.queue.length < 1 && m.teams[0].used < 58) {
        const a = [8, 8, 9, 11, 8, 10, 12, 8, 11]
        if (!train(a[(m.teams[0].made + j) % a.length], j)) train(8, j)
      }
    })
  if (sec === 170 || sec === 218 || sec === 300 || sec === 410 || sec === 510) {
    const units = m.entities.filter((e) => !e.side && e.k >= 8)
    m.issue(
      0,
      units.map((e) => e.id),
      'march',
      home[1],
    )
  }
  if (sec > 180 && sec % 8 === 0) {
    for (const e of m.entities)
      if (!e.side && e.k >= 9 && e.attacking && e.skill <= m.tick) m.issue(0, [e.id], 'ability', e)
  }
  if (sec % 50 === 0)
    console.log(
      sec,
      m.teams[0].ore,
      m.teams[0].used,
      our(2).map((b) => b.active),
      our(0)[0]?.hp,
      m.entities.find((e) => e.side === 1 && !e.k)?.hp,
      m.entities.filter((e) => !e.side && e.k >= 8 && e.x > 80).length,
    )
  m.step()
}
console.log('End', m.winner, m.tick, m.log.length, m.events)
if (m.winner < 0) process.exitCode = 1
else
  writeFileSync(
    'match.json',
    JSON.stringify({
      human: m.human,
      level: m.level,
      tutorial: false,
      ticks: m.tick,
      winner: m.winner,
      log: m.log,
      hashes: m.hashes,
    }),
  )
