import { expect, it } from 'vitest'
import { Match, defaults, idle } from './sim'
import { kits } from './data'
it('records the attacker and equips the pending kit on respawn', () => {
  const m = new Match({ ...defaults, size: 1 })
  const [a, b] = m.units
  a.shield = 0
  m.damage(b, a, 120, 'Test')
  expect(a.log[0].amount).toBe(100)
  expect(a.recap.by).toBe(b.id)
  m.kit = kits[2]
  for (let i = 0; i < 182; i++) m.tick()
  expect(a.kit).toEqual(kits[2])
  expect(a.hp).toBe(100)
  expect(a.dead).toBe(0)
})
it('activates the selected reward only once', () => {
  const m = new Match(),
    a = m.me
  m.award(a, 8)
  m.deploy(a)
  expect(m.uplink[0]).toBe(20)
  expect(a.ready).toEqual([true, true, false])
  m.deploy(a)
  expect(m.blasts.length).toBe(2)
  m.deploy(a)
  expect(m.radar[0]).toBe(9)
  m.deploy(a)
  expect(a.ready.some(Boolean)).toBe(false)
})
it('resumes regeneration after recovery delay and stops on damage', () => {
  const m = new Match(),
    a = m.me
  a.shield = 0
  m.damage(m.units[1], a, 80, 'test')
  for (let i = 0; i < 240; i++) m.act(a, idle())
  expect(a.hp).toBe(20)
  for (let i = 0; i < 75; i++) m.act(a, idle())
  expect(a.hp).toBeGreaterThan(40)
  m.damage(m.units[1], a, 10, 'test')
  const hp = a.hp
  for (let i = 0; i < 30; i++) m.act(a, idle())
  expect(a.hp).toBe(hp)
})
it('blocks fire until sprint recovery and stops at empty', () => {
  const m = new Match(),
    a = m.me
  for (let i = 0; i < 60; i++) m.act(a, { ...idle(), sprint: true, z: 1 })
  for (let i = 0; i < 6; i++) m.act(a, { ...idle(), fire: true })
  expect(a.shots).toBe(0)
  for (let i = 0; i < 180; i++) m.act(a, { ...idle(), fire: true })
  expect(a.shots).toBe(30)
  expect(a.reload).toBeGreaterThan(0)
})
it('replays the same seed and input frames consistently', () => {
  const a = new Match(),
    b = new Match()
  for (let i = 0; i < 720; i++) {
    const c = { ...idle(), z: 1, fire: i > 300 }
    a.tick(c)
    b.tick(c)
  }
  expect(a.score).toEqual(b.score)
  expect(a.units).toEqual(b.units)
})
it('finishes once and freezes awards at the limit', () => {
  const m = new Match({ ...defaults, limit: 1 }),
    [a, b] = m.units
  b.shield = 0
  m.damage(a, b, 100, 'test')
  expect(m.winner).toBe(0)
  expect(m.xp).toBe(450)
  const t = m.time
  m.tick()
  expect(m.time).toBe(t)
})
