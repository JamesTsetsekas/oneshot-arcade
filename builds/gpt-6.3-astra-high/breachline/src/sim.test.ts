import { it, expect } from 'vitest'
import { Match, defaults, idle, safeSpawn } from './sim'
import { guns, kits, dist, visible, validKit, blocked } from './data'
function duel() {
  const m = new Match({ ...defaults, size: 1 })
  m.units.forEach((u, i) =>
    Object.assign(u, { x: 0, z: -14 + i * 5, shield: 0, swap: 0, yaw: 0, ads: 1 }),
  )
  return m
}
it('rejects out of range kit selections', () => {
  expect(kits.every(validKit)).toBe(true)
  expect(validKit({ ...kits[0], side: 10 })).toBe(false)
})
it('walks up to solid cover without clipping', () => {
  const m = duel(),
    u = m.me
  for (let i = 0; i < 240; i++) m.act(u, { ...idle(), z: 1 })
  expect(u.z).toBeCloseTo(-4.4, 1)
  expect(blocked(u.x, u.z)).toBeFalsy()
})
it('blocks damage during protection and ignores own team', () => {
  const m = duel(),
    [a, b] = m.units
  b.shield = 1
  m.damage(a, b, 200, 'test')
  m.damage(a, a, 200, 'test')
  expect([a.hp, b.hp]).toEqual([100, 100])
})
it('records an assist independently of team points', () => {
  const m = new Match(),
    [a, b, c] = m.units
  b.shield = 0
  m.damage(a, b, 40, 'test')
  m.damage(c, b, 65, 'test')
  expect([a.assists, c.kills, m.score[0], b.dead]).toEqual([1, 1, 1, 3])
})
it('earns three tiers, excludes support and resets on death', () => {
  const m = duel(),
    [a, b] = m.units
  for (let i = 0; i < 9; i++) {
    m.damage(a, b, 150, 'test', false, i === 0)
    m.spawn(b)
    b.shield = 0
  }
  expect(a.ready).toEqual([true, true, true])
  expect(a.momentum).toBe(8)
  m.damage(b, a, 100, 'test')
  expect(a.momentum).toBe(0)
})
it('resolves ties with an additional five point target and a time cap', () => {
  const m = duel()
  m.left = 0.001
  m.tick()
  expect([m.left, m.goal]).toEqual([60, 5])
  m.left = 0.001
  m.tick()
  expect(m.over).toBe(true)
})
it('respects standing cover occlusion', () => {
  const m = duel(),
    [a, b] = m.units
  b.z = 8
  m.shoot(a)
  expect(b.hp).toBe(100)
})
for (let i = 0; i < guns.length; i++)
  it(guns[i].name + ' fires, spends ammo, kicks and reloads', () => {
    const m = duel(),
      [a, b] = m.units
    a.kit = { ...a.kit, primary: i }
    a.mag[0] = a.gun.cap
    m.shoot(a)
    expect(a.count).toBe(a.gun.cap - 1)
    expect(a.pitch).toBeGreaterThan(0)
    expect(b.hp).toBeLessThan(100)
    m.reload(a)
    for (let j = 0; j < 260; j++) m.act(a, idle())
    expect(a.count).toBe(a.gun.cap)
  })
it('prefers an unexposed spawn in 10000 randomized encounters', () => {
  const m = duel(),
    [a, b] = m.units
  for (let i = 0; i < 10000; i++) {
    b.x = m.random() * 60 - 30
    b.z = m.random() * 12 - 44
    const s = safeSpawn(a, m.units, m.random)
    s.y = 1.6
    if (dist(s, b) < 22 && visible(s, b.eye)) throw Error('unsafe spawn')
  }
})
it('plays a full default match with a stationary observer', () => {
  const m = new Match()
  while (!m.over && m.time < 550) {
    m.tick()
    m.events.length = 0
  }
  console.log(
    'Match',
    m.time,
    m.score,
    m.units.map((u) => u.kills),
  )
  expect(m.over).toBe(true)
  expect(Math.max(...m.score)).toBe(75)
}, 180000)
