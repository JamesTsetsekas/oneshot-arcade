import test from 'node:test'
import assert from 'node:assert/strict'
import { makeItem, rarities } from '../src/content.ts'
import type { Calling } from '../src/content.ts'
import { checksum, defaults, unpack } from '../src/persistence.ts'
import { inside, newHero, Session, tick } from '../src/session.ts'
import type { Actor, Shape } from '../src/session.ts'
import { createMap, distance, findPath, lineClear, point, rng, walkable, zones } from '../src/world.ts'

const seeds = [0, 1, 7, 192, 4172, 92771, 4294967295]
const player = (calling: Calling = 'cinder') => new Session(newHero('Warden', calling, 0, 4172))
function advance(s: Session, seconds: number) {
  for (let time = 0; time < seconds; time += tick) s.update()
}
function approach(s: Session, id: string) {
  const item = s.getLandmarks().find(m => m.id === id) ?? s.loot.find(m => m.id === id)
  assert.ok(item, id + ' exists in ' + s.zone)
  s.command({ kind: 'interact', id })
  for (let i = 0; i < 600 && s.intent; i++) s.update()
  assert.ok(distance(item, s.pos) < 4 || !s.intent, id + ' is approachable')
}
function fight(s: Session, actor: Actor) {
  const core = s.kit.skills[0]
  for (let i = 0; i < 5500 && actor.hp > 0; i++) {
    if (s.death) throw Error('Fell to ' + s.death + ' while fighting ' + actor.kind)
    const target = s.actors.find(a => a.kind === 'conduit' && a.hp > 0) ?? actor
    const d = distance(s.pos, target)
    if (s.hp / s.stats.life < .48) s.potion(0)
    if (s.focus < 20) s.potion(1)
    if (s.evade === 0) s.potion(2)
    const warning = s.activeShapes().find(a => a.owner !== 'hero' && inside(a, s.pos) && a.time > a.duration * .37)
    if (warning && d < 14 && s.dodgeTime <= 0) {
      const samples = Array.from({ length: 12 }, (_, i) => {
        const r = i * Math.PI / 6
        return point(s.pos.x + Math.cos(r) * 4.6, s.pos.z + Math.sin(r) * 4.6)
      }).filter(p => walkable(s.map, p) && lineClear(s.map, s.pos, p) && !inside(warning, p))
      if (samples.length) s.doEvade(samples.sort((a,b) => distance(a, target) - distance(b, target))[0])
    }
    if (s.dodgeTime <= 0) {
      if (s.target !== target.id) s.command({ kind: 'attack', id: target.id })
      if (d < core.range * .96 && i % 3 === 0) s.cast(core.id, target)
      if (d < (s.hero.calling === 'veil' ? 15 : 5) && i % 5 === 0) s.cast(s.hero.keys[0], target)
    }
    s.update()
  }
  assert.equal(actor.hp, 0, actor.kind + ' defeated')
}
function sweep(s: Session, until = Infinity) {
  for (const a of [...s.actors]) if (a.z < until && a.hp > 0) fight(s, a)
}
test('fixture seeds produce stable plans with all reachable landmarks', () => {
  for (const seed of seeds) for (const zone of zones) {
    const map = createMap(zone, seed)
    assert.deepEqual(map, createMap(zone, seed))
    assert.equal(new Set(map.landmarks.map(m => m.id)).size, map.landmarks.length)
    for (const m of map.landmarks) {
      assert.ok(walkable(map, m), m.id)
      const path = findPath(map, map.start, m)
      assert.ok(path.length, m.id)
      let previous = map.start
      for (const step of path) { assert.ok(lineClear(map, previous, step)); previous = step }
      assert.ok(distance(previous, m) < .01)
    }
  }
  assert.notDeepEqual(createMap('march', 4172).blockers, createMap('march', 7).blockers)
})
test('destination projection and obstacle detour stay traversable', () => {
  const map = createMap('march', 4172)
  map.blockers = [{ x: 0, z: 10, r: 1.7 }]
  const path = findPath(map, point(0, 5), point(0, 21))
  assert.ok(path.length >= 2)
  assert.ok(walkable(map, findPath(map, point(0, 5), point(0, 10)).at(-1)!))
  assert.ok(walkable(map, findPath(map, point(0, 5), point(99, 99)).at(-1)!))
})
test('attack geometry has readable safe sides and bounded lanes', () => {
  const base = { origin: point(0,0), aim: point(0,1), range: 6, width: 1, tone: '#fff', owner: 'test', time: 0, duration: 1 }
  const lane: Shape = { ...base, kind: 'lane' }
  assert.ok(inside(lane, point(.9,5)))
  assert.ok(!inside(lane, point(1.1,5)))
  assert.ok(!inside(lane, point(0,7)))
  const fan: Shape = { ...base, kind: 'fan', width: .51 }
  assert.ok(inside(fan, point(1,5)))
  assert.ok(!inside(fan, point(4,0)))
  assert.ok(!inside(fan, point(0,-1)))
})
test('enemy damage waits for visible anticipation and allows avoidance', () => {
  const s = player()
  s.enter('march')
  const foe = s.actors[0]
  s.pos = point(foe.x, foe.z - 1.1)
  s.actors = [foe]
  advance(s, .43)
  assert.ok(foe.attack)
  const hp = s.hp
  advance(s, .28)
  assert.equal(s.hp, hp)
  s.pos = point(foe.x + 5, foe.z - 1.1)
  advance(s, .34)
  assert.equal(s.hp, hp)
  assert.ok(foe.wait > 0)
})
test('dodge uses finite charges and recovers on the fixed clock', () => {
  const s = player()
  const x = s.pos.x
  assert.ok(s.doEvade(point(9,5)))
  assert.equal(s.evade, 2)
  assert.ok(!s.doEvade(point(9,5)))
  advance(s, .31)
  assert.ok(s.pos.x >= x + 4)
  advance(s, 2.55)
  assert.equal(s.evade, 3)
})
test('two callings spend Focus on distinct abilities', () => {
  for (const calling of ['cinder', 'veil'] as const) {
    const s = player(calling)
    s.enter('march')
    const foe = s.actors[0], skill = s.kit.skills[0]
    s.pos = point(foe.x, foe.z - 2.2)
    assert.ok(s.cast(skill.id, foe))
    assert.equal(s.focus, 75 - skill.cost)
    assert.ok(!s.cast(skill.id, foe))
    advance(s, .28)
    assert.ok(foe.hp < foe.max)
  }
})
test('loot rolls are repeatable, level-scaled and without duplicate stats', () => {
  for (const seed of seeds) {
    const low = makeItem(rng(seed), 'a', 1, 'cinder', false, 2)
    const high = makeItem(rng(seed), 'a', 20, 'cinder', false, 2)
    assert.deepEqual(low, makeItem(rng(seed), 'a', 1, 'cinder', false, 2))
    assert.ok(rarities.indexOf(low.rarity) >= 2)
    assert.equal(low.affixes.length, new Set(low.affixes.map(a => a.stat)).size)
    assert.ok(high.affixes[0].value > low.affixes[0].value)
  }
})
test('gear comparison workflow preserves equipped item and respects stash capacity', () => {
  const s = player()
  const item = { ...s.hero.equipment.weapon!, id: 'found', name: 'New edge' }
  s.hero.inventory.push(item)
  assert.ok(s.equip(item.id))
  assert.equal(s.hero.equipment.weapon!.id, item.id)
  assert.equal(s.hero.inventory[0].id, 'starter')
  assert.ok(s.stashItem('starter', true))
  assert.equal(s.hero.stash.length, 1)
  assert.ok(s.stashItem('starter', false))
  s.enter('march')
  assert.ok(!s.stashItem('starter', true))
})
test('forge protects favorite and relic items while charging exact costs', () => {
  const s = player()
  s.dialog = 'forge'
  s.hero.inventory = [
    {...s.hero.equipment.weapon!, id: 'favorite', favorite: true},
    {...s.hero.equipment.weapon!, id: 'relic', rarity: 'Relic'},
    {...s.hero.equipment.weapon!, id: 'loose', rarity: 'Inscribed'},
  ]
  assert.ok(!s.salvage('favorite'))
  assert.ok(!s.salvage('relic'))
  assert.ok(s.salvage('loose'))
  assert.equal(s.hero.dust, 4)
  assert.ok(!s.temper('weapon'))
  s.hero.gold = 15
  const before = s.stats.power
  assert.ok(s.temper('weapon'))
  assert.equal(s.stats.power - before, 3)
  assert.equal(s.hero.gold, 0)
  assert.equal(s.hero.dust, 2)
})
test('skill learning, remapping, and respec conserve points', () => {
  const s = player('veil')
  assert.ok(s.train('horizon'))
  assert.equal(s.hero.points, 0)
  assert.ok(!s.train('flask'))
  assert.ok(s.assign('horizon', 3))
  assert.equal(s.hero.keys[3], 'horizon')
  assert.ok(s.respec())
  assert.equal(s.hero.points, 1)
  assert.equal(s.hero.ranks.horizon, undefined)
})
test('town gate interrupts on a hit and preserves return location', () => {
  const s = player()
  s.enter('march')
  s.townGate()
  assert.ok(s.channel > 0)
  s.damage(10, 'test')
  assert.equal(s.channel, 0)
  const previous = s.pos
  s.townGate()
  advance(s, 2.25)
  assert.equal(s.zone, 'refuge')
  s.townGate()
  assert.equal(s.zone, 'march')
  assert.deepEqual(s.pos, previous)
})
test('death taxes gold once and Echo is reclaimable', () => {
  const s = player()
  s.hero.gold = 100
  s.enter('march', undefined, true)
  s.damage(999, 'test')
  assert.equal(s.hero.gold, 90)
  assert.equal(s.hero.durability, 95)
  s.respawn()
  s.damage(999, 'test again')
  assert.equal(s.hero.gold, 90)
  s.respawn()
  assert.ok(s.interact('echo'))
  assert.equal(s.hero.gold, 100)
  assert.equal(s.blessing, .08)
  assert.ok(!s.interact('echo'))
})
test('save envelope detects damaged data and unknown versions', () => {
  const payload = JSON.stringify({version: 1, timestamp: '2026-11-19T00:00:00.000Z', hero: player().hero, settings: defaults})
  assert.equal(unpack({payload, checksum: checksum(payload)})?.hero.seed, 4172)
  assert.equal(unpack({payload: payload + ' ', checksum: checksum(payload)}), null)
  const future = payload.replace('"version":1', '"version":2')
  assert.equal(unpack({payload: future, checksum: checksum(future)}), null)
})
for (const calling of ['cinder','veil'] as const) test(calling + ' completes the real seeded expedition', () => {
  const s = player(calling)
  assert.ok(!s.newExpedition('Veteran'))
  approach(s, 'keeper')
  assert.equal(s.dialog, 'intro')
  s.dialog = null
  approach(s, 'march')
  assert.equal(s.zone, 'march')
  sweep(s, 38)
  approach(s, 'ashway')
  assert.ok(s.hero.waypoint)
  sweep(s)
  approach(s, 'archive')
  assert.equal(s.zone, 'archive')
  approach(s, 'archiveLight')
  sweep(s, 35)
  approach(s, 'rescue')
  assert.ok(s.hero.rescued)
  sweep(s)
  approach(s, 'shortcut')
  assert.ok(s.hero.shortcut)
  approach(s, 'sanctum')
  assert.equal(s.zone, 'sanctum')
  const engine = s.actors.find(a => a.kind === 'engine')!
  fight(s, engine)
  assert.equal(engine.phase, 3)
  assert.ok(s.hero.complete)
  for (const l of [...s.loot]) approach(s, l.id)
  assert.ok(s.hero.inventory.some(i => i.rarity === 'Relic'))
  approach(s, 'return')
  assert.equal(s.dialog, 'victory')
  s.dialog = null
  approach(s, 'hunt')
  assert.ok(s.hunt)
  assert.ok(s.actors.some(a => a.kind === 'engine' && a.hp > 0))
  assert.ok(s.newExpedition('Veteran'))
  assert.equal(s.hero.difficulty, 'Veteran')
  assert.equal(s.hero.complete, true)
  assert.equal(s.zone, 'refuge')
})


test('relic equipment changes a combat rule beyond its rolled stats', () => {
  const s = player()
  s.enter('march')
  const foe = s.actors[0]
  s.actors = [foe]
  s.pos = point(foe.x, foe.z - 2)
  s.hero.equipment.weapon!.rarity = 'Relic'
  const focus = s.focus
  assert.ok(s.basic(foe))
  assert.equal(s.focus, focus + 18)
})
test('Engine cannot be burst past the mandatory conduit phase', () => {
  const s = player()
  s.hero.equipment.weapon!.affixes[0].value = 2500
  s.enter('sanctum')
  const engine = s.actors[0]
  s.pos = point(engine.x, engine.z - 2)
  assert.ok(s.basic(engine))
  assert.ok(engine.hp > 0)
  s.update()
  assert.equal(engine.phase, 2)
  assert.equal(s.actors.filter(a => a.kind === 'conduit').length, 3)
  advance(s, .5)
  assert.ok(s.basic(engine))
  assert.ok(engine.hp >= Math.ceil(engine.max * .33))
})

