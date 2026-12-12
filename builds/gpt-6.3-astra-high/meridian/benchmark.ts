import { Game } from './src/game'
import { performance } from 'node:perf_hooks'
import assert from 'node:assert/strict'

const stepTimes: number[] = []
let result
for (let n = 0; n < 6; n++) {
  const g = new Game()
  g.interact()
  for (const [code, count] of [
    ['KeyW', 369],
    ['KeyS', 68],
    ['KeyA', 54],
    ['KeyW', 298],
    ['KeyS', 92],
  ] as const) {
    const keys = new Set([code])
    for (let i = 0; i < count; i++) {
      const t = performance.now()
      g.tick(keys)
      if (n > 0) stepTimes.push(performance.now() - t)
    }
  }
  assert.ok(g.atGoal)
  result = { x: g.p.x, z: g.p.z, seconds: g.timer, kmh: g.p.speed * 3.6, condition: g.ride!.hp }
}
stepTimes.sort((a, b) => a - b)
console.log('simulation only', result, {
  ticks: stepTimes.length,
  medianMs: stepTimes[Math.floor(stepTimes.length * 0.5)],
  p95Ms: stepTimes[Math.floor(stepTimes.length * 0.95)],
})
