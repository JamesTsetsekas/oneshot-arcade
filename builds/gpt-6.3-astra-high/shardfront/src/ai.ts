import { type Match, nearest } from './sim'
import { home, dist, natural, pos } from './world'
export function brain(m: Match) {
  const t = m.teams[1],
    own = m.entities.filter((e) => e.side === 1 && e.hp > 0),
    base = own.find((e) => !e.k)
  if (!base) return
  const all = (k: number) => own.filter((e) => e.k === k)
  const count = (k: number) => all(k).length
  const workers = all(6),
    army = own.filter((e) => e.k >= 8)
  const threats = m.entities.filter((e) => !e.side && m.see(1, e))
  const raid = nearest(base, threats, () => true, 23)
  const worker = nearest(base, workers, (e) => e.orders[0]?.op !== 'work')
  const build = (k: number, x: number, z: number) => {
    if (!worker || m.check(1, k)) return false
    for (let i = 0; i < 50; i++) {
      const p = pos(x + Math.sin(i * 2.4) * i * 0.24, z + Math.cos(i * 2.4) * i * 0.24)
      if (!m.site(1, k, p)) return m.issue(1, [worker.id], 'build', p, undefined, k)
    }
    return false
  }
  const train = (id: number, k: number) => m.issue(1, [id], 'train', base, undefined, k)
  const easy = m.level === 0,
    hard = m.level === 2
  const cap = m.tutorial ? 3 : easy ? 9 : hard ? 36 : 23
  const time = m.tick / 20
  if (worker) {
    const broken = own.find((e) => !e.active && !workers.some((w) => w.orders[0]?.target === e.id))
    if (broken) m.issue(1, [worker.id], 'work', broken, broken.id)
    else if (!count(2)) build(2, 98, 24)
    else if (t.cap - t.used < 5 && t.cap < 130) build(1, 105, 19)
    else if (!count(5)) build(5, 96, 30)
    else if (!count(1)) build(1, 110, 20)
    else if (!count(4) && time > 50) build(4, 96, 36)
    else if (time > (easy ? 180 : 85) && !count(3)) build(3, 101, 32)
    else if (!easy && count(2) < 2 && time > 120) build(2, 96, 17)
    else if (!easy && time > 180 && count(0) < 2) build(0, natural[1].x, natural[1].z)
    else if (base.hp < base.d.hp) m.issue(1, [worker.id], 'work', base, base.id)
  }
  for (const h of all(0))
    if (h.active && !h.queue.length && workers.length < (easy ? 7 : hard ? 13 : 10) + 4 * (count(0) - 1))
      train(h.id, 6)
  const tech = all(3)[0]
  if (tech?.active && !tech.queue.length && t.ore > 300 && time > 170)
    train(tech.id, t.attack <= t.armor ? 20 : 21)
  const scout = all(7)[0]
  if (scout && !m.scouted && time > 55 && !m.tutorial) {
    m.scouted = true
    m.phase = 'Scout'
    m.issue(1, [scout.id], 'move', pos(31, 103))
    m.issue(1, [scout.id], 'move', home[1], undefined, undefined, true)
  }
  if (time > (easy ? 30 : 10) && army.length < cap) {
    for (const bay of all(2))
      if (bay.active && !bay.queue.length) {
        const roster = tech?.active ? [8, 9, 8, 12, 9, 11, 10, 8, 9, 8, 11, bay.f ? 13 : 12] : [8, 8, 9]
        const k = roster[(t.made + bay.id) % roster.length]
        if (!train(bay.id, k)) train(bay.id, 8)
      }
  }
  if (raid) {
    m.phase = 'Defend'
    m.issue(
      1,
      army.map((e) => e.id),
      'march',
      raid,
    )
    return
  }
  if (m.tutorial) return
  const first = easy ? 320 : hard ? 125 : 210
  if (time >= first + m.wave * (easy ? 180 : hard ? 85 : 125) && army.length >= (easy ? 4 : 7)) {
    m.phase = 'Assault'
    m.wave++
    const goal = [...m.memory[1].values()].find((e) => e.k === 0) ?? home[0]
    m.issue(
      1,
      army.map((e) => e.id),
      'march',
      goal,
    )
  } else {
    const idle = army.filter((e) => !e.orders.length && dist(base, e) < 13)
    if (idle.length)
      m.issue(
        1,
        idle.map((e) => e.id),
        'march',
        pos(93, 38),
      )
  }
  for (const a of army)
    if (a.attacking && a.skill <= m.tick && a.k !== 8 && a.k !== 12) m.issue(1, [a.id], 'ability', a)
}
