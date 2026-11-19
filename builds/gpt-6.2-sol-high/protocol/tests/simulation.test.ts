import test from 'node:test'
import assert from 'node:assert/strict'
import { RULES, TICK, WEAPONS } from '../src/content.ts'
import { blocked, canSee, distance, findPath, SITES, vaultAt } from '../src/map.ts'
import { emptyInput, equip, lineInSmoke, Match, type Agent, type Input } from '../src/simulation.ts'

const frames = (seconds: number) => Math.ceil(seconds / TICK)
const start = (game: Match) => game.step({ ...emptyInput(), ready: true })
const at = (actor: Agent, x: number, z: number) => Object.assign(actor, { x, y: 0, z, vx: 0, vz: 0, vy: 0 })

test('10 agents spawn safely and the player starts with a sidearm and the Cipher', () => {
  const game = new Match()
  assert.equal(game.agents.length, 10)
  assert.equal(game.agents.filter(actor => actor.side === 0).length, 5)
  assert.equal(game.agents.every(actor => !blocked(actor.x, actor.z)), true)
  assert.equal(game.spike.carrier, 0)
  assert.equal(equip(game.player).id, 'vela')
  assert.equal(game.phase, 'buy')
})

test('authoritative buy rules reject unaffordable, duplicate, side-locked, remote and late purchases', () => {
  const game = new Match()
  const p = game.player
  assert.equal(game.buy(p, 'aster'), false)
  assert.equal(game.buy(p, 'kit'), false)
  assert.equal(game.buy(p, 'vest'), true)
  assert.equal(game.buy(p, 'vest'), false)
  assert.equal(p.cash, 150)
  at(p, 0, 10)
  assert.equal(game.refund(p, 'vest'), false)
  at(p, 0, -33)
  assert.equal(game.refund(p, 'vest'), true)
  assert.equal(p.cash, 800)
  start(game)
  assert.equal(game.buy(p, 'veil'), false)
})

test('rifle refund restores prior item and cannot double-credit', () => {
  const game = new Match()
  const p = game.player
  p.cash = 8000
  assert.equal(game.buy(p, 'kite'), true)
  assert.equal(game.buy(p, 'sable'), false)
  assert.equal(game.refund(p, 'kite'), true)
  assert.equal(game.refund(p, 'kite'), false)
  assert.equal(equip(p).id, 'vela')
  assert.equal(p.cash, 8000)
})

test('gear carries forward for survivors and halftime resets side, kit and economy', () => {
  const game = new Match()
  const p = game.player
  p.cash = 5000
  assert.equal(game.buy(p, 'aster'), true)
  const gun = equip(p)
  gun.magazine = 9
  game.closeRound(0, 'fixture')
  game.beginRound()
  assert.equal(equip(p).magazine, 9)
  assert.equal(p.cash, 5350)
  game.beginRound()
  game.beginRound()
  assert.equal(p.side, 1)
  assert.equal(p.cash, 800)
  assert.equal(equip(p).id, 'vela')
  assert.equal(game.spike.carrier, 5)
  assert.equal(game.buy(p, 'kit'), true)
})

test('loss awards progress by tier and the amount is capped', () => {
  const game = new Match()
  game.player.cash = 0
  game.closeRound(1, 'fixture')
  assert.equal(game.player.cash, 1900)
  game.beginRound()
  game.closeRound(1, 'fixture')
  assert.equal(game.player.cash, 4200)
  game.beginRound()
  game.player.cash = 11900
  game.closeRound(1, 'fixture')
  assert.equal(game.player.cash, 12000)
})

test('buy barrier and cover block movement without trapping the center exit', () => {
  const game = new Match()
  const p = game.player
  for (let i = 0; i < frames(6); i++) game.step({ ...emptyInput(), forward: 1 })
  assert.ok(p.z <= -25.75)
  start(game)
  for (let i = 0; i < frames(5); i++) game.step({ ...emptyInput(), forward: 1 })
  assert.ok(p.z < -7 && p.z > -8.3)
})

test('both sides have reliable traversable routes to both vaults', () => {
  for (const z of [-33, 33]) for (const site of SITES) {
    const route = findPath({ x: 0, z }, { x: site.x + 4, z: site.z })
    assert.ok(route.length > 13)
    assert.equal(vaultAt(route.at(-1)!)?.id, site.id)
    for (let i = 1; i < route.length; i++) {
      const a = route[i - 1], b = route[i]
      assert.ok(distance(a, b) <= 2)
      assert.equal(blocked((a.x + b.x) / 2, (a.z + b.z) / 2), false)
    }
  }
  assert.equal(canSee({ x: 0, y: 1.65, z: -33 }, { x: 0, y: 1.65, z: 33 }), false)
})

test('either vault arms after continuous hold, and a release clears progress', () => {
  for (const site of SITES) {
    const game = new Match()
    start(game)
    at(game.player, site.x - 2.9, site.z - 2.7)
    const intents: Input[] = game.agents.map(actor => emptyInput(actor.yaw))
    intents[0].interact = true
    for (let i = 0; i < 100; i++) game.updateObjective(intents)
    assert.ok(game.action!.progress > 1.5)
    intents[0].interact = false
    game.updateObjective(intents)
    assert.equal(game.action, undefined)
    intents[0].interact = true
    for (let i = 0; i < frames(RULES.arm) - 1; i++) game.updateObjective(intents)
    assert.equal(game.phase, 'action')
    game.updateObjective(intents)
    assert.equal(game.phase, 'armed')
    assert.equal(game.spike.site, site.id)
    assert.equal(game.left, 35)
    assert.equal(game.player.cash, 1100)
  }
})

test('Cipher recovery observes a pickup delay and only Intrusion can carry', () => {
  const game = new Match()
  start(game)
  const p = game.player
  const mate = game.agents[1]
  at(mate, p.x, p.z)
  at(game.agents[5], p.x, p.z)
  game.dropSpike(p)
  at(p, 3, p.z)
  const intents = game.agents.map(() => emptyInput())
  game.updateObjective(intents)
  assert.equal(game.spike.carrier, undefined)
  game.time += 1
  game.updateObjective(intents)
  assert.equal(game.spike.carrier, mate.id)
})

test('disarm takes exactly 8 seconds normally or 5 with a kit and grants the arm bonus', () => {
  for (const kit of [false, true]) {
    const game = new Match()
    game.phase = 'armed'
    game.spike = { position: { x: -23, z: 8 }, pickupAt: 0, site: 'A' }
    const defender = at(game.agents[5], -23, 8.8)
    defender.kit = kit
    const before = defender.cash
    const intents = game.agents.map(() => emptyInput())
    intents[5].interact = true
    for (let i = 0; i < frames(kit ? 5 : 8) - 1; i++) game.updateObjective(intents)
    assert.equal(game.phase, 'armed')
    game.updateObjective(intents)
    assert.equal(game.phase, 'recap')
    assert.deepEqual(game.score, [0, 1])
    assert.equal(defender.defuses, 1)
    assert.equal(defender.cash, before + 3300)
    assert.equal(game.player.cash, 3300)
  }
})

test('armed objective continues after all attackers die and then resolves once', () => {
  const game = new Match()
  game.phase = 'armed'
  game.left = 2 * TICK
  game.spike = { position: { x: -22, z: 7 }, pickupAt: 0, site: 'A' }
  for (const actor of game.agents.slice(0, 5)) actor.hp = 0
  game.step()
  assert.equal(game.phase, 'armed')
  game.step()
  assert.equal(game.phase, 'recap')
  assert.deepEqual(game.score, [1, 0])
  assert.equal(game.log[0].reason, 'Cipher breach complete')
})

test('reload transfers only available reserve when the timer ends and obeys fire cadence', () => {
  const game = new Match()
  start(game)
  const p = game.player
  const gun = equip(p)
  gun.magazine = 7
  gun.reserve = 3
  game.handleEquipment(p, { ...emptyInput(), reload: true })
  assert.equal(gun.magazine, 7)
  game.time += WEAPONS.vela.reload + .01
  game.handleEquipment(p, emptyInput())
  assert.equal(gun.magazine, 10)
  assert.equal(gun.reserve, 0)
  game.handleEquipment(p, { ...emptyInput(), press: true })
  game.handleEquipment(p, { ...emptyInput(), press: true })
  assert.equal(gun.magazine, 9)
})

test('hitscan distinguishes torso and head and basalt walls take precedence', () => {
  const torso = new Match(88)
  start(torso)
  const p = at(torso.player, -12, -32)
  const target = at(torso.agents[5], -12, -27)
  p.pitch = .103
  target.armor = 100
  torso.shoot(p, equip(p))
  assert.equal(target.hp, 74)
  assert.equal(target.armor, 90)
  const head = new Match(88)
  start(head)
  at(head.player, -12, -32)
  at(head.agents[5], -12, -27)
  head.shoot(head.player, equip(head.player))
  assert.equal(head.agents[5].hp, 0)
  assert.equal(head.player.kills, 1)
  const cover = new Match(88)
  start(cover)
  at(cover.player, -12, -27)
  at(cover.agents[5], -12, -19)
  cover.shoot(cover.player, equip(cover.player))
  assert.equal(cover.agents[5].hp, 100)
})

test('weapon drops preserve ammunition through recovery', () => {
  const game = new Match()
  const p = game.player
  p.cash = 5000
  game.buy(p, 'kite')
  start(game)
  equip(p).magazine = 13
  game.dropPrimary(p)
  assert.equal(equip(p).id, 'vela')
  game.time += 1
  game.handleEquipment(p, { ...emptyInput(), interact: true })
  assert.equal(equip(p).id, 'kite')
  assert.equal(equip(p).magazine, 13)
})

test('Veil uses fixed-step fuse, bounded life and a shared line occlusion test', () => {
  const game = new Match()
  game.buy(game.player, 'veil')
  start(game)
  game.handleEquipment(game.player, { ...emptyInput(), throw: true })
  assert.equal(game.player.veil, false)
  for (let i = 0; i < frames(1.31); i++) game.updateUtility()
  assert.equal(game.tosses.length, 0)
  assert.equal(game.smoke.length, 1)
  const cloud = game.smoke[0]
  assert.equal(lineInSmoke({ ...cloud, x: cloud.x - 4 }, { ...cloud, x: cloud.x + 4 }, cloud), true)
  assert.equal(lineInSmoke({ ...cloud, x: cloud.x - 4, z: cloud.z + 4 }, { ...cloud, x: cloud.x + 4, z: cloud.z + 4 }, cloud), false)
  for (let i = 0; i < frames(17.1); i++) game.updateUtility()
  assert.equal(game.smoke.length, 0)
})

test('same-seed bot matches finish and reproduce the score, objective events and rounds', () => {
  function play() {
    const game = new Match(18742)
    for (let i = 0; i < frames(1100) && game.phase !== 'result'; i++) {
      game.step(emptyInput(), true)
      game.cues.length = 0
    }
    assert.equal(game.phase, 'result')
    assert.ok(game.round >= 4)
    assert.ok(game.round <= 9)
    assert.notEqual(...game.score)
    assert.ok(game.agents.reduce((sum, actor) => sum + actor.kills, 0) > 0)
    assert.ok(game.agents.reduce((sum, actor) => sum + actor.plants, 0) > 0)
    assert.ok(game.agents[0].side === 1)
    return [game.log, game.agents.map(actor => [actor.id, actor.kills, actor.cash])]
  }
  assert.deepEqual(play(), play())
})

