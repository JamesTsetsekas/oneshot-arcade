import test from 'node:test'
import assert from 'node:assert/strict'
import { Match, dt, segment } from '../src/sim'
import { heroes, bushes, dist, home, pos, items } from '../src/data'
const advance = (m: Match, sec: number) => {
  for (let i = 0; i < Math.round(sec / dt); i++) m.step()
}
test('draft seats three unique allies and three rivals for each pick', () => {
  for (let h = 0; h < 6; h++) {
    const m = new Match(h)
    assert.equal(m.player.hero, h)
    assert.equal(m.roster.length, 6)
    assert.equal(new Set(m.roster.map((a) => a.hero)).size, 6)
    assert.equal(m.roster.filter((a) => a.team === 1).length, 3)
  }
})
test('world bounds and swept projectile segment', () => {
  const m = new Match()
  assert.deepEqual(m.bound(pos(75, 50)), pos(53, 12.55))
  assert.equal(segment(pos(2, 1), pos(0, 0), pos(6, 0)), 1)
  assert.equal(segment(pos(9, 0), pos(0, 0), pos(6, 0)), 3)
})
test('purchase, undo, sale and shop range', () => {
  const m = new Match(),
    u = m.player,
    hp = u.hp
  assert.ok(m.buy(u, 2))
  assert.equal(u.hp, hp + 210)
  assert.equal(u.gold, 50)
  assert.ok(m.undoBuy())
  assert.equal(u.hp, hp)
  assert.equal(u.gold, 400)
  assert.ok(m.buy(u, 0))
  m.reward(u, 5)
  assert.ok(!m.undoBuy())
  m.sell(0)
  assert.equal(u.gold, 55 + Math.floor(items[0].cost * 0.65))
  m.reward(u, 500)
  Object.assign(u, pos(0, 0))
  assert.ok(!m.buy(u, 0))
})
test('skill ranks are gated at six and eleven', () => {
  const m = new Match(),
    u = m.player
  assert.ok(!m.cast(u, 3, u))
  assert.ok(!m.rank(u, 0))
  u.level = 5
  assert.ok(!m.rank(u, 3))
  u.level = 6
  assert.ok(m.rank(u, 3))
  assert.ok(!m.rank(u, 3))
  u.level = 11
  assert.ok(m.rank(u, 3))
  assert.ok(!m.rank(u, 3))
  assert.ok(m.rank(u, 0) && m.rank(u, 0) && m.rank(u, 0))
  assert.ok(!m.rank(u, 0))
  m.reward(u, 0, 100000)
  assert.equal(u.level, 12)
})
for (let id = 0; id < 6; id++)
  test(heroes[id].name + ' validates all four spells, spends mana and creates effects', () => {
    for (let i = 0; i < 4; i++) {
      const m = new Match(id),
        u = m.player,
        v = m.roster[3]
      Object.assign(u, pos(-2, 0))
      Object.assign(v, pos(1, 0))
      u.level = 6
      m.rank(u, 3)
      u.mp = 0
      assert.equal(m.cast(u, i, v), false)
      u.mp = 300
      u.stun = 1
      assert.equal(m.cast(u, i, v), false)
      u.stun = 0
      assert.ok(m.cast(u, i, v))
      assert.equal(u.mp, i === 3 ? 220 : 268)
      assert.ok(u.cd[i] > 0)
      assert.ok(!m.cast(u, i, v))
      for (let j = 0; j < 170; j++) m.effects()
      assert.ok(v.hp < v.max || u.shield > 0, heroes[id].skills[i].name)
    }
  })
test('movement charges a marksman strike and attacks consume it', () => {
  const m = new Match(1),
    u = m.player,
    v = m.roster[4]
  Object.assign(u, pos(-20, 0))
  for (let i = 0; i < 90; i++) m.walk(u, pos(0, 0))
  assert.equal(u.charge, 12)
  m.attack(u, v)
  assert.equal(u.charge, 0)
  assert.equal(m.missiles[0].power, u.atk * 1.5)
})
test('talent cooldown and blink cap', () => {
  const m = new Match(),
    u = m.player
  const start = pos(u.x, u.z)
  assert.ok(m.cast(u, 4, pos(12, -2)))
  assert.equal(dist(start, u), 5)
  assert.ok(!m.cast(u, 4, pos(0, 0)))
  u.hp = 15
  assert.ok(m.cast(u, 5, u))
  assert.ok(u.hp > 200)
})
test('brush conceals until a ward is placed or the enemy attacks', () => {
  const m = new Match(),
    u = m.player,
    v = m.roster[3]
  Object.assign(v, bushes[0])
  Object.assign(u, pos(v.x - 5, v.z))
  assert.equal(m.visible(v, 1), false)
  assert.ok(m.ward(u, v))
  assert.equal(m.visible(v, 1), true)
  assert.ok(m.ward(u, v))
  assert.equal(m.ward(u, v), false)
  m.units.filter((a) => a.kind === 'ward').forEach((a) => (a.life = dt / 2))
  m.step()
  assert.equal(m.visible(v, 1), false)
  m.hit(u, v, 12)
  assert.equal(m.visible(v, 1), true)
})
test('lane pressure and siege cadence', () => {
  const m = new Match()
  m.waveSpawn()
  assert.equal(m.units.filter((u) => u.creep).length, 24)
  m.waveSpawn()
  m.waveSpawn()
  assert.equal(m.units.filter((u) => u.kind === 'siege').length, 4)
})
test('last hits pay only the killer and share experience nearby', () => {
  const m = new Match(),
    [p, a, b] = m.roster
  Object.assign(b, pos(10, 10))
  const victim = m.spawn('guard', -1, 1, pos(-47, 0), 12, 10, 1, 4)
  m.hit(victim, p, 90)
  assert.equal(p.cs, 1)
  assert.equal(p.gold, 439)
  assert.equal(a.gold, 400)
  assert.ok(a.xp > 0 && a.xp === p.xp && b.xp === 0)
})
test('towers prefer creeps until hero aggression and ramp up repeated shots', () => {
  const m = new Match(),
    u = m.player,
    v = m.roster[3],
    t = m.structures.find((a) => a.kind === 'tower' && a.team === -1)!
  const p = pos(t.x - 4, t.z)
  Object.assign(u, p)
  Object.assign(v, t.origin)
  const g = m.spawn('guard', 1, -1, p, 200, 10, 1, 4)
  m.tick = 5 - (t.id % 5)
  m.tower(t)
  assert.equal(t.target, g)
  m.hit(v, u, 30)
  t.cool = 0
  m.tower(t)
  assert.equal(t.target, u)
  const n = m.missiles.at(-1)!.power
  t.cool = 0
  m.tower(t)
  assert.ok(m.missiles.at(-1)!.power > n)
})
test('recall cancels on enemy hero damage or new order and completes safely', () => {
  const m = new Match(),
    u = m.player
  Object.assign(u, pos(-31, 0))
  m.recall(u)
  assert.equal(u.recall, 7)
  m.hit(u, m.roster[3], 23)
  assert.equal(u.recall, 0)
  m.recall(u)
  m.move(u, pos(-31, -4))
  assert.equal(u.recall, 0)
  m.recall(u)
  advance(m, 7.1)
  assert.ok(dist(u, home(1)) < 1)
})
test('assists, death, passive income and respawn', () => {
  const m = new Match(),
    [p, a, , v] = m.roster
  m.hit(v, a, 44)
  m.hit(v, p, 5000)
  assert.equal(p.kills, 1)
  assert.equal(a.assists, 1)
  assert.equal(v.alive, false)
  assert.equal(v.deaths, 1)
  advance(m, 8)
  assert.ok(v.alive)
  assert.ok(p.gold >= 400 + 235 + 40)
})
test('camps leash and both catalysts and Colossus award timed team buffs', () => {
  const m = new Match(),
    p = m.player,
    camp = m.units.find((a) => a.kind === 'camp')!
  camp.hp = 50
  camp.target = p
  m.step()
  assert.ok(!camp.target && camp.hp > 50)
  const targets = m.units.filter((a) => a.kind === 'boss' || a.kind === 'catalyst')
  assert.deepEqual(
    targets.map((a) => a.dead),
    [55 - dt, 55 - dt, 150 - dt],
  )
  for (const v of targets) v.dead = dt
  m.step()
  for (const v of targets) {
    assert.ok(v.alive)
    m.hit(v, p, 10000)
    assert.equal(v.dead, 125)
  }
  assert.deepEqual(m.buffs[1], { gale: 120, forge: 120, boss: 95 })
  assert.ok(m.roster[1].gold > 400)
  m.step()
  assert.ok(m.buffs[1].boss < 95)
})
test('tower order, backdoor resistance, Seal, Vanguard, Core gates and one victory', () => {
  const m = new Match(),
    u = m.player
  const targets = m.structures.filter((a) => a.team === -1),
    cores = targets.filter((a) => a.kind === 'core'),
    engine = targets.find((a) => a.kind === 'engine')!
  const [outer, inner, seal] = targets.filter((a) => a.lane === -1 && a.kind !== 'core')
  for (const v of [seal, inner, cores[0], engine]) {
    m.hit(v, u, 50000)
    assert.equal(v.hp, v.max)
  }
  m.hit(outer, u, 100)
  assert.equal(outer.hp, outer.max - 15)
  m.spawn('guard', 1, -1, outer.origin, 120, 20, 1, 4)
  m.hit(outer, u, 100)
  assert.equal(outer.hp, outer.max - 115)
  for (const v of [outer, inner, seal]) {
    assert.ok(m.open(v))
    m.hit(v, u, 50000)
  }
  m.waveSpawn()
  const heavy = m.units.filter((a) => a.kind === 'vanguard')
  assert.equal(heavy.length, 1)
  assert.equal(heavy[0].team, 1)
  assert.equal(heavy[0].lane, -1)
  m.hit(cores[0], u, 50000)
  assert.ok(!m.open(engine))
  m.hit(cores[1], u, 50000)
  assert.ok(m.open(engine))
  m.hit(engine, u, 50000)
  assert.equal(m.winner, 1)
  m.step()
  assert.equal(m.tick, 0)
})
test('six-bot matches finish through the legal objective chain', () => {
  for (const i of [1, 4]) {
    const m = new Match(i)
    m.botPlayer = true
    for (let j = 0; j < 30 * 720 && !m.winner; j++) m.step()
    assert.ok(m.winner)
    const lost = m.structures.filter((a) => a.team === -m.winner && !a.alive)
    assert.ok(lost.some((a) => a.kind === 'seal'))
    assert.equal(lost.filter((a) => a.kind === 'core').length, 2)
    assert.equal(lost.filter((a) => a.kind === 'engine').length, 1)
    assert.ok(m.roster.some((a) => a.cs > 0) && m.roster.every((a) => a.bag.length > 0))
  }
})
