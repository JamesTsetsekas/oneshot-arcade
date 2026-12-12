import test from 'node:test'
import assert from 'node:assert/strict'
import { Game, decode, dt, fresh } from '../src/game'
import { blocked, clear, dist, garage, home, pt, route, signal, specs, stops, car } from '../src/world'

const run = (g: Game, seconds: number, ...code: string[]) => {
  const keys = new Set(code)
  for (let i = 0; i < Math.round(seconds / dt); i++) g.tick(keys)
}
function free() {
  return new Game({ ...fresh(), finished: 1, trust: 1 })
}
test('First Shift mounts the assigned bike, then scores and pays once at rest', () => {
  const g = new Game()
  assert.equal(g.near, g.bike)
  assert.equal(g.target, g.bike)
  g.interact()
  assert.equal(g.ride, g.bike)
  assert.equal(g.target, stops[0])
  g.finish()
  assert.equal(g.data.finished, 0)
  Object.assign(g.p, stops[0], { speed: 10 })
  g.finish()
  assert.equal(g.job, 'first')
  g.p.speed = 0
  g.interact()
  g.finish()
  assert.equal(g.data.money, 375)
  assert.equal(g.data.trust, 1)
  assert.equal(g.job, 'free')
  assert.equal(new Game(g.data).job, 'free')
})
test('coast road reaches market with one left turn and every pair of jobs is connected', () => {
  const path = route(new Game().bike, stops[0])
  assert.equal(path.length, 3)
  assert.deepEqual(path[1], pt(0, 160))
  for (const a of stops)
    for (const b of stops) {
      const r = route(a, b)
      for (let i = 1; i < r.length; i++) assert.ok(clear(r[i - 1], r[i]), a.name + ' to ' + b.name)
    }
})
test('steering, braking, reverse, dismount and remount work for the civilian fleet', () => {
  for (const [type] of specs.entries()) {
    const g = free(),
      c = car(home, 0, type, '#fff')
    c.owned = true
    g.actors.cars = [c]
    g.interact()
    assert.equal(g.ride, c)
    run(g, 0.75, 'KeyW')
    assert.ok(c.speed > 3)
    run(g, 0.08, 'KeyA')
    assert.ok(c.a < 0)
    run(g, 1, 'KeyS')
    assert.ok(c.speed < 0)
    run(g, 1, 'Space')
    assert.equal(c.speed, 0)
    g.interact(true)
    assert.equal(g.ride, null)
    assert.ok(!blocked(g.p, 0.34))
    g.interact()
    assert.equal(g.ride, c)
  }
})
test('on-foot sprint, crouch, jump and landing', () => {
  const g = free()
  g.actors.cars = []
  run(g, 0.5, 'KeyW', 'ShiftLeft')
  assert.ok(dist(g.p, home) > 3)
  run(g, 0.5, 'KeyW', 'ControlLeft')
  assert.equal(g.p.speed, 1.8)
  g.action('jump')
  run(g, 0.4)
  assert.ok(g.p.y > 0.79)
  run(g, 0.6)
  assert.equal(g.p.y, 0)
})
test('signals have exclusive phases and a clearing interval', () => {
  for (let i = 0; i < 200; i++) assert.ok(!signal(0, 0, true, i / 10) || !signal(0, 0, false, i / 10))
  assert.ok(!signal(0, 0, true, 9) && !signal(0, 0, false, 9))
})
test('traffic stops for a blocked lane and starts when it clears', () => {
  const g = free(),
    c = car(pt(2.6, 21), 0, 2, '#fff', true)
  g.actors.cars = [c, car(pt(2.6, 27), 0, 1, '#fff')]
  run(g, 1)
  assert.equal(c.speed, 0)
  g.actors.cars.pop()
  run(g, 1)
  assert.ok(c.speed > 2)
})
test('unobserved event creates no report, driver testimony has delay and response is capped', () => {
  const g = free()
  g.actors.people = []
  g.crime(1)
  assert.equal(g.report, 0)
  g.crime(1, false, true)
  assert.ok(g.report > 0)
  run(g, 2)
  assert.equal(g.alert, 0)
  run(g, 0.6)
  assert.equal(g.alert, 1)
  g.crime(8, true)
  assert.equal(g.alert, 5)
  assert.equal(g.police.length, 5)
})
test('breaking sight transitions through search and clears', () => {
  const g = free()
  g.crime(2, true)
  Object.assign(g.p, pt(-400, 240))
  run(g, 2)
  assert.equal(g.status, 'Search')
  run(g, 4)
  assert.equal(g.status, 'Cooling')
  run(g, 7)
  assert.equal(g.alert, 0)
  assert.equal(g.police.length, 0)
})
test('a patrol holding contact detains, charges fee, releases player', () => {
  const g = free()
  g.raise(1)
  Object.assign(g.police[0], pt(g.p.x, g.p.z))
  run(g, 3.2)
  assert.equal(g.data.money, 85)
  assert.equal(g.alert, 0)
  assert.equal(g.job, 'free')
})
test('civilian penalty removes bonus and Trust gain and cannot generate negative rewards', () => {
  const g = free()
  g.start('rush')
  g.harmed = 3
  Object.assign(g.p, stops[g.stop])
  g.finish()
  assert.equal(g.data.money, 120)
  assert.equal(g.data.trust, 1)
  assert.equal(g.data.finished, 2)
})
test('patrols block handoff, abandoning prevents accidental rewards', () => {
  const g = free()
  g.start('signal')
  Object.assign(g.p, stops[g.stop])
  g.finish()
  assert.equal(g.job, 'signal')
  g.abandon()
  g.finish()
  assert.equal(g.data.money, 120)
})
test('service charges only on a valid purchase in range', () => {
  const g = free()
  g.buy('kit')
  assert.equal(g.data.money, 120)
  Object.assign(g.p, garage)
  g.buy('kit')
  g.buy('kit')
  assert.equal(g.data.money, 80)
  g.p.hp = 10
  g.action('heal')
  assert.equal(g.p.hp, 70)
  assert.equal(g.data.kit, 1)
})
test('stun field cools down and recharges, no double-spend', () => {
  const g = free()
  g.action('pulse')
  g.action('pulse')
  assert.equal(g.data.charge, 5)
  g.action('reload')
  run(g, 1.6)
  assert.equal(g.data.charge, 6)
})
test('snapshot rejects corrupted, incomplete, future and negative states', () => {
  for (const bad of [
    '{',
    '{}',
    JSON.stringify({ ...fresh(), version: 3 }),
    JSON.stringify({ ...fresh(), money: -1 }),
  ])
    assert.equal(decode(bad), null)
  const s = free().data
  assert.deepEqual(decode(JSON.stringify(s)), s)
})
test('keyboard-only tutorial drive reaches the zone and pays the clean bonus', () => {
  const game = new Game()
  run(game, 39 / 60)
  game.interact()
  for (const [k, t] of [
    ['W', 369],
    ['S', 68],
    ['A', 54],
    ['W', 298],
    ['S', 92],
  ] as const)
    run(game, t / 60, 'Key' + k)
  assert.ok(game.atGoal)
  assert.equal(game.ride?.hp, 100)
  game.interact()
  assert.equal(game.data.money, 375)
})
test('circuit needs vehicle and twelve consecutive gates after launch and pays once', () => {
  const g = free()
  g.startRace()
  Object.assign(g.p, g.target)
  g.race()
  assert.equal(g.gate, 0)
  Object.assign(g.p, home)
  g.interact()
  assert.ok(g.ride)
  for (let i = 0; i < 13; i++) {
    Object.assign(g.p, g.target)
    g.timer += 5
    g.race()
  }
  assert.equal(g.data.money, 470)
  assert.equal(g.data.record, 60)
  assert.equal(g.job, 'free')
  g.finish()
  assert.equal(g.data.money, 470)
})
test('a clean getaway on the coast actually outruns the response', () => {
  const g = free()
  g.start('signal')
  g.interact()
  run(g, 320 / 60, 'KeyW')
  run(g, 90 / 60, 'KeyS')
  run(g, 625 / 60)
  assert.equal(g.alert, 0)
  assert.equal(g.job, 'signal')
  assert.equal(g.data.money, 120)
})
test('recovery requires the assigned van, respects damage and clears its reservation', () => {
  const g = free()
  g.startRecovery()
  const van = g.recovery!
  assert.ok(van && !van.moving)
  Object.assign(g.p, garage)
  g.finish()
  assert.equal(g.job, 'recovery')
  Object.assign(g.p, pt(van.x, van.z))
  g.interact()
  assert.equal(g.ride, van)
  assert.equal(g.report, 0)
  van.hp = 80
  Object.assign(g.p, garage)
  g.finish()
  g.finish()
  assert.equal(g.data.money, 380)
  assert.equal(g.recovery, null)
  g.startRecovery()
  g.abandon()
  assert.equal(g.recovery, null)
})
test('older version one saves default the newly added circuit record', () => {
  const { record, ...s } = fresh()
  assert.equal(decode(JSON.stringify(s))?.record, 0)
})
test('reset keeps the completed tutorial and cash after the fee', () => {
  const g = free()
  g.interact()
  g.reset('Recovery')
  assert.equal(g.job, 'free')
  assert.equal(g.ride, null)
  assert.equal(g.data.money, 85)
  assert.equal(dist(g.p, home), 0)
})
