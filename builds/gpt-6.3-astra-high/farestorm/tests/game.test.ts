import { test } from 'node:test'
import assert from 'node:assert/strict'
import { Game, idle, grade, rank, type Input } from '../src/game'
import {
  dist,
  stops,
  cuts,
  blocks,
  inside,
  route,
  point,
  cars,
} from '../src/world'
import { Playback, append, decode, restore, createTape } from '../src/replay'
import { makeTraffic, moveTraffic } from '../src/traffic'
function run(g: Game, n: number, u: Partial<Input> = {}) {
  for (let i = 0; i < n; i++) g.step({ ...idle, ...u })
}
function practice() {
  const g = new Game()
  g.traffic = []
  return g
}
function atPickup() {
  const g = practice(),
    p = g.options[0]
  g.x = p.x
  g.z = p.z
  run(g, 44)
  return g
}
test('32 stops can be reached by road and offered across seeds', () => {
  assert.equal(stops.length, 32)
  const ids = new Set<number>()
  for (let seed = 1; seed <= 80; seed++) {
    const g = new Game(0, 0, 1, seed)
    assert.ok(g.options.length >= 10)
    for (const p of g.options) {
      ids.add(p.goal.id)
      assert.ok(p.par >= 20 && p.par <= 80)
      let a = point(p.x, p.z)
      for (const q of route(p, p.goal)) {
        for (let i = 0; i <= 10; i++) {
          const w = point(
            a.x + ((q.x - a.x) * i) / 10,
            a.z + ((q.z - a.z) * i) / 10,
          )
          assert.ok(!blocks.some((b) => inside(w, b, 1.2)))
        }
        a = q
      }
    }
  }
  assert.equal(ids.size, 32)
})
test('18 shortcut centerlines pass through collision safely and earn landing + discovery', () => {
  assert.equal(cuts.length, 18)
  for (const c of cuts) {
    const g = practice()
    g.x = c.x - (c.ns ? 0 : 51)
    g.z = c.z - (c.ns ? 51 : 0)
    g.yaw = g.dir = c.ns ? 0 : Math.PI / 2
    g.v = 24
    let airborne = false
    for (let i = 0; i < 215 && !g.discovered.has(c.id); i++) {
      run(g, 1, { gas: 1 })
      if (g.air > 1) airborne = true
    }
    assert.ok(airborne && g.discovered.has(c.id))
    assert.equal(g.collisions, 0)
    assert.equal(g.air, 0)
  }
})
test('keyboard style gas and brake run through pickup, delivery, shift timeout and rank in traffic', () => {
  for (const i of [0, 1, 2]) {
    const g = new Game(i)
    let brake = false,
      time = 0
    for (let k = 0; k < 1800 && !g.delivered; k++) {
      if (g.hold > 0) brake = false
      else if (dist(g, g.target) < Math.max(9, (g.v * g.v) / 42 + g.v * 0.34))
        brake = true
      time = g.clock
      run(g, 1, { gas: +!brake, brake: +brake })
    }
    assert.equal(
      g.delivered,
      1,
      JSON.stringify([
        i,
        g.z,
        g.elapsed,
        g.speed,
        g.fare?.goal.name,
        g.collisions,
      ]),
    )
    assert.ok(g.score >= 900 && g.clock > time + 3 && g.totalTips >= 250)
    assert.ok(g.options.length >= 5)
    assert.ok(!g.fare)
    run(g, 4600)
    assert.ok(g.done)
    assert.notEqual(rank(g.score), 'D')
  }
})
test('time grade boundaries include personal grace', () => {
  assert.deepEqual(
    [10, 9, 4, 3, 0, -2, -2.01].map((n) => grade(n, 40)),
    [0, 1, 1, 2, 3, 3, 4],
  )
})
test('approach at speed does not board and idle stop cleanly boards', () => {
  const g = practice()
  g.z = -155
  g.v = 14
  run(g, 1)
  assert.equal(Boolean(g.fare), false)
  g.v = 0
  run(g, 1)
  assert.equal(g.fare?.goal.id, 2)
  assert.equal(g.tips, 250)
})
test('late passenger cancels without fare or extension', () => {
  const g = atPickup()
  g.patience = -1.99
  run(g, 2)
  assert.equal(g.fare, null)
  assert.equal(g.score, 0)
  assert.equal(g.failed, 1)
  assert.equal(g.timeBonus, 0)
})
test('shift grace requires already entering destination', () => {
  const g = atPickup()
  g.clock = 0.001
  g.z = g.fare!.goal.z
  run(g, 1)
  assert.ok(!g.done && g.clock > 3)
  const h = atPickup()
  h.clock = 0.001
  run(h, 1)
  assert.ok(h.done)
})
test('Quick Shift takes no delivery time bonus', () => {
  const g = new Game(0, 1)
  g.z = -155
  run(g, 43)
  g.z = g.fare!.goal.z
  run(g, 1)
  assert.equal(g.delivered, 1)
  assert.equal(g.timeBonus, 0)
})
test('trial seed fixes traffic, input and fare route', () => {
  const a = new Game(1, 2, 0, 222),
    b = new Game(1, 2, 2, 355)
  for (const g of [a, b]) run(g, 250, { gas: 1 })
  assert.deepEqual(a.traffic, b.traffic)
  assert.deepEqual(a.options, b.options)
  assert.equal(a.z, b.z)
})
test('stationary, repeated and boosted actions do not generate unlimited Pulse', () => {
  const g = practice()
  g.charge = 0
  run(g, 240, { slide: true, steer: 1 })
  g.style('Drift', 100)
  assert.equal(g.chain, 0)
  g.v = 18
  for (let i = 0; i < 30; i++) g.style('Drift', 100)
  assert.equal(g.chain, 3)
  assert.ok(g.charge < 0.27)
  assert.equal(g.mult, 2)
  g.boost = true
  const before = g.charge
  g.style('Landing', 200)
  assert.equal(g.charge, before)
  g.v = 0
  run(g, 211)
  assert.equal(g.chain, 0)
})
test('Pulse multiplier steps down on impact and clears on crash', () => {
  const g = practice()
  g.v = 20
  for (let i = 0; i < 8; i++) g.style(i % 2 ? 'Drift' : 'Landing', 50)
  assert.equal(g.mult, 5)
  g.crash(9)
  assert.equal(g.mult, 3)
  g.hit = 0
  g.crash(25)
  assert.equal(g.mult, 1)
})
test('Surge timed after brake, Tailwind depletion, reset penalties', () => {
  const g = practice()
  run(g, 2, { brake: 1 })
  run(g, 1, { gas: 1 })
  assert.ok(g.v >= 8)
  run(g, 100, { gas: 1, boost: true })
  assert.equal(g.charge, 0)
  g.score = 250
  const t = g.clock
  run(g, 73, { reset: true })
  assert.equal(g.score, 150)
  assert.ok(g.clock < t - 4)
})
test('all cabs have different launch and tops', () => {
  const speeds = cars.map((_, i) => {
    const g = new Game(i)
    g.traffic = []
    run(g, 300, { gas: 1 })
    return g.speed
  })
  assert.ok(speeds[1] > speeds[0] && speeds[0] > speeds[2])
  assert.equal(new Set(cars.map((c) => c.max)).size, 3)
})
test('traffic soak stays on roads for 5 simulated minutes', () => {
  const cars = makeTraffic(78)
  for (let i = 0; i < 18000; i++) {
    moveTraffic(cars, i / 60, 1 / 60)
    if (i % 300 === 0)
      for (const c of cars)
        assert.ok(
          Number.isFinite(c.x + c.z) && !blocks.some((b) => inside(c, b)),
        )
  }
})
test('a persisted recording reproduces a full Arcade Shift exactly', () => {
  const g = new Game(0, 0, 1, 812563)
  const tape = createTape(g)
  let braking = false
  while (!g.done && g.ticks < 6000) {
    if (g.hold > 0) braking = false
    else if (dist(g, g.target) < Math.max(9, (g.v * g.v) / 42 + g.v * 0.34))
      braking = true
    const u = g.delivered ? idle : { ...idle, gas: +!braking, brake: +braking }
    g.step(decode(append(tape, u)))
  }
  assert.ok(g.done && g.delivered === 1)
  const json = JSON.stringify(tape)
  assert.ok(json.length < 1000)
  const copy = new Playback(restore(json)!)
  for (let i = 0; i < g.ticks; i++) copy.step()
  assert.deepEqual(copy.game.traffic, g.traffic)
  assert.deepEqual(
    [copy.game.score, copy.game.z, copy.game.done],
    [g.score, g.z, true],
  )
  assert.equal(restore('{"version":99}'), null)
  assert.equal(restore('bad json'), null)
})

test('clock sparks are single use, arcade only and capped at three', () => {
  const g = practice()
  for (const id of [0, 0, 2, 4, 6]) {
    const c = cuts[id]
    g.cut = -1
    g.air = g.vy = 0
    g.v = 22
    g.dir = g.yaw = c.ns ? 0 : Math.PI / 2
    g.x = c.x
    g.z = c.z
    run(g, 1)
  }
  assert.equal(g.sparks.size, 3)
  assert.equal(g.timeBonus, 3)
  assert.ok(!new Game(0, 1).sparkVisible(0))
})
test('threading two cars scores once per car, reversing over a ramp does not jump', () => {
  const g = practice()
  g.v = 20
  g.traffic = makeTraffic(2)
  g.traffic.forEach((c, i) =>
    Object.assign(c, {
      x: g.x + (i ? 3 : -3),
      z: g.z + 0.34,
      yaw: 0,
      hit: 0,
      near: 0,
    }),
  )
  g.drive(idle)
  assert.equal(g.chain, 2)
  assert.equal(g.last, 'Needle')
  g.drive(idle)
  assert.equal(g.chain, 2)
  g.traffic = []
  g.x = cuts[0].x
  g.z = cuts[0].z
  g.v = -11
  g.drive(idle)
  assert.equal(g.air, 0)
})
