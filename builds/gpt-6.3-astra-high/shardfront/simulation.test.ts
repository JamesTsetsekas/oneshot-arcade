import { describe, it, expect } from 'vitest'
import { Match, Entity, nearest } from './src/sim'
import { home, natural, dist, pos, posts } from './src/world'

const step = (m: Match, n: number) => {
  for (let i = 0; i < n; i++) m.step()
}
const find = (m: Match, k: number, s = 0) => m.entities.find((e) => e.side === s && e.k === k)!
const order = (m: Match, u: Entity, k: number, x: number, z: number) =>
  m.issue(0, [u.id], 'build', pos(x, z), undefined, k)
describe('deployment and economy', () => {
  it.each([0, 1])('starts faction %s with six workers, a scout and a relay', (f) => {
    const m = new Match(f)
    expect(m.entities.filter((e) => !e.side).map((e) => e.k)).toEqual([0, 6, 6, 6, 6, 6, 6, 7])
    expect(m.teams[0].used).toBe(7)
    expect(find(m, 6).title).toBe(f ? 'Tender' : 'Fabricator')
    step(m, 400)
    expect(m.teams[0].earned).toBeGreaterThan(140)
  })
  it('debits a legal foundation, blocks overlap, and grants supply after construction', () => {
    const m = new Match(),
      w = find(m, 6)
    expect(order(m, w, 1, 24, 95)).toBe(true)
    expect(m.teams[0].ore).toBe(360)
    expect(order(m, w, 1, 24, 95)).toBe(false)
    expect(m.teams[0].cap).toBe(16)
    step(m, 320)
    expect(find(m, 1).active).toBe(true)
    expect(m.teams[0].cap).toBe(28)
  })
  it('refunds 75 percent for a canceled site', () => {
    const m = new Match()
    order(m, find(m, 6), 2, 26, 96)
    expect(m.issue(0, [find(m, 2).id], 'cancel')).toBe(true)
    expect(m.teams[0].ore).toBe(440 - 135 + 101)
  })
  it('requires a vent and converts it to flux', () => {
    const m = new Match(),
      w = find(m, 6)
    expect(order(m, w, 5, 24, 96)).toBe(false)
    expect(order(m, w, 5, 32, 98)).toBe(true)
    step(m, 420)
    expect(m.teams[0].flux).toBeGreaterThan(20)
  })
  it('blocks advanced troops before tech and upgrades after research', () => {
    const m = new Match(),
      bay = m.spawn(0, 2, pos(26, 96))
    expect(m.issue(0, [bay.id], 'train', bay, undefined, 11)).toBe(false)
    const tech = m.spawn(0, 3, pos(32, 104))
    m.teams[0].flux = 140
    expect(m.issue(0, [bay.id], 'train', bay, undefined, 11)).toBe(true)
    expect(m.issue(0, [tech.id], 'train', tech, undefined, 20)).toBe(true)
    step(m, 330)
    expect(m.teams[0].attack).toBe(1)
    expect(find(m, 11)).toBeDefined()
  })
  it('pauses a queue until supply returns, then respects rally', () => {
    const m = new Match(),
      bay = m.spawn(0, 2, pos(27, 96))
    for (let i = 0; i < 4; i++) m.spawn(0, 8, pos(20 + i * 2, 109))
    m.issue(0, [bay.id], 'rally', pos(35, 99))
    m.issue(0, [bay.id], 'train', bay, undefined, 8)
    step(m, 50)
    expect(bay.queue[0].t).toBe(0)
    m.spawn(0, 1, pos(31, 104))
    step(m, 141)
    expect(bay.queue).toHaveLength(0)
    expect(m.entities.filter((e) => !e.side && e.k === 8).at(-1)?.orders[0].x).toBe(35)
  })
})
describe('commands and battlefield', () => {
  it('rejects opposing IDs and hidden targets', () => {
    const m = new Match(),
      enemy = find(m, 0, 1)
    expect(m.issue(0, [enemy.id], 'train', enemy, undefined, 6)).toBe(false)
    expect(m.issue(0, [find(m, 7).id], 'attack', enemy, enemy.id)).toBe(false)
  })
  it('stores the last observed structure independently', () => {
    const m = new Match(),
      scout = find(m, 7),
      enemy = find(m, 0, 1)
    expect(m.memory[0].size).toBe(0)
    scout.x = 93
    scout.z = 27
    m.vision()
    scout.x = 20
    scout.z = 107
    enemy.hp -= 370
    m.vision()
    expect(m.memory[0].get(enemy.id)?.hp).toBe(enemy.d.hp)
    expect(m.visible(enemy)).toBe(false)
  })
  it('appends waypoints and stop clears them', () => {
    const m = new Match(),
      u = find(m, 7)
    m.issue(0, [u.id], 'move', pos(31, 104))
    m.issue(0, [u.id], 'move', pos(32, 106), undefined, undefined, true)
    expect(u.orders).toHaveLength(2)
    step(m, 15)
    expect(u.orders).toHaveLength(1)
    m.issue(0, [u.id], 'stop')
    expect(u.orders).toHaveLength(0)
  })
  it('enforces cooldown on a temporary vision ability', () => {
    const m = new Match(),
      u = find(m, 7),
      p = pos(53, 105)
    expect(m.issue(0, [u.id], 'ability', p)).toBe(true)
    step(m, 6)
    expect(m.see(0, p)).toBe(true)
    expect(m.issue(0, [u.id], 'ability', p)).toBe(false)
    step(m, 450)
    expect(m.see(0, p)).toBe(false)
  })
  it('requires 60 ticks to link a watch pylon', () => {
    const m = new Match()
    m.spawn(0, 8, pos(50, 45))
    const p = nearest(posts[0], m.entities, (e) => e.side === -1 && e.k === 2)!
    step(m, 59)
    expect(p.owner).toBe(-1)
    m.step()
    expect(p.owner).toBe(0)
  })
  it('resolves projectiles and ends on headquarters destruction', () => {
    const m = new Match(),
      enemy = find(m, 0, 1)
    for (let i = 0; i < 8; i++) m.spawn(0, 11, pos(94 + i, 32))
    m.vision()
    step(m, 5)
    expect(m.shots.length).toBeGreaterThan(0)
    expect(enemy.hp).toBe(enemy.d.hp)
    step(m, 300)
    expect(m.winner).toBe(0)
  })
  it('moves a 40-unit formation across the ravine', () => {
    const m = new Match(0, 0, true)
    const ids = Array.from(
      { length: 40 },
      (_, i) => m.spawn(0, 8, pos(38 + (i % 8) * 1.6, 68 + Math.floor(i / 8) * 1.6)).id,
    )
    m.issue(0, ids, 'move', pos(84, 69))
    step(m, 750)
    const crossed = ids.filter((id) => m.ids.get(id)!.x > 69).length
    expect(crossed).toBeGreaterThanOrEqual(36)
  }, 30000)
  it('spawns at equal expansion distance and with equal ore and sight', () => {
    const m = new Match()
    expect(dist(home[0], natural[0])).toBe(dist(home[1], natural[1]))
    const ore = home.map((p) =>
      m.entities.filter((a) => a.side === -1 && !a.k && dist(p, a) < 16).reduce((s, a) => s + a.stock, 0),
    )
    expect(ore[0]).toBe(ore[1])
    expect(m.fog[0].reduce((s, v) => s + v, 0)).toBe(m.fog[1].reduce((s, v) => s + v, 0))
  })
})
describe('authority', () => {
  it('keeps a side alive when only the expansion falls', () => {
    const m = new Match(),
      exp = m.spawn(1, 0, pos(84, 73))
    const shot = {
      a: pos(78, 73),
      b: pos(84, 73),
      target: exp.id,
      start: 0,
      end: 1,
      f: 0,
      side: 0,
      amount: 2500,
      k: 8,
    }
    m.damage(exp, shot, 1)
    m.step()
    expect(m.winner).toBe(-1)
    expect(m.ids.has(exp.id)).toBe(false)
    m.damage(find(m, 0), { ...shot, side: 1 }, 1)
    expect(m.winner).toBe(1)
  })
  it('establishes an expansion with a worker and increases capacity', () => {
    const m = new Match(),
      w = find(m, 6)
    m.issue(0, [w.id], 'move', natural[0])
    step(m, 310)
    expect(m.see(0, natural[0])).toBe(true)
    expect(order(m, w, 0, 39, 74)).toBe(true)
    step(m, 620)
    expect(m.teams[0].cap).toBe(32)
    expect(m.teams[0].expanded).toBeGreaterThan(0)
  })
  it('a salvage pod grants its fixed payout only once', () => {
    const m = new Match(),
      pod = find(m, 3, -1)
    m.spawn(0, 7, pod)
    step(m, 2)
    expect(m.teams[0].flux).toBe(55)
    expect(m.teams[0].ore).toBe(530)
  })
  it('a contested pylon interrupts capture', () => {
    const m = new Match(),
      p = nearest(posts[0], m.entities, (e) => e.side === -1 && e.k === 2)!
    m.spawn(0, 7, pos(51, 44.9))
    step(m, 40)
    m.spawn(1, 7, pos(51, 41))
    step(m, 30)
    expect(p.channel).toBe(0)
    expect(p.owner).toBe(-1)
  })
  it('replays the same command stream with identical hashes at different draw rates', () => {
    const m = new Match(1),
      copy = new Match(1)
    m.issue(0, [1], 'train', home[0], undefined, 6)
    step(m, 150)
    m.issue(0, [find(m, 7).id], 'move', pos(54, 64))
    step(m, 650)
    let cursor = 0
    for (let frame = 0; frame < 2400; frame++)
      if (frame % 3 === 0) {
        while (m.log[cursor]?.tick === copy.tick) copy.apply(m.log[cursor++])
        copy.step()
      }
    expect(copy.hashes).toEqual(m.hashes)
  })
  it('AI develops its economy and launches a visible attack without user intervention', () => {
    const m = new Match(0, 1)
    step(m, 5100)
    expect(m.teams[1].earned).toBeGreaterThan(500)
    expect(m.teams[1].gas).toBeGreaterThan(0)
    expect(m.wave).toBeGreaterThan(0)
    expect(m.scouted).toBe(true)
    expect(m.entities.filter((e) => e.side === 1 && e.k >= 8 && e.x < 70).length).toBeGreaterThan(0)
  }, 30000)
})
