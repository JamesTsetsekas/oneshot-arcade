import { Game, type Input } from './game'
// Each run is a count followed by three 8-bit axes and three flags.
export type Tape = {
  version: 1
  taxi: number
  mode: number
  density: number
  seed: number
  runs: [number, number][]
}
export function createTape(g: Game): Tape {
  return {
    version: 1,
    taxi: g.taxi,
    mode: g.mode,
    density: g.density,
    seed: g.seed,
    runs: [],
  }
}
export function append(t: Tape, u: Input) {
  const n =
    Math.round(u.gas * 255) |
    (Math.round(u.brake * 255) << 8) |
    (Math.round(u.steer * 127 + 127) << 16) |
    (+u.slide << 24) |
    (+u.boost << 25) |
    (+u.reset << 26)
  const prev = t.runs.at(-1)
  if (prev && prev[1] === n) prev[0]++
  else t.runs.push([1, n])
  return n
}
export function decode(n: number): Input {
  return {
    gas: (n & 255) / 255,
    brake: ((n >> 8) & 255) / 255,
    steer: (((n >> 16) & 255) - 127) / 127,
    slide: !!(n & (1 << 24)),
    boost: !!(n & (1 << 25)),
    reset: !!(n & (1 << 26)),
  }
}
export function restore(json: string): Tape | null {
  try {
    const t = JSON.parse(json) as Tape
    const index = (i: number, max: number) =>
      Number.isInteger(i) && i >= 0 && i <= max
    if (
      t.version === 1 &&
      index(t.taxi, 2) &&
      index(t.mode, 3) &&
      index(t.density, 2) &&
      Number.isSafeInteger(t.seed) &&
      Array.isArray(t.runs) &&
      t.runs.length &&
      t.runs.length < 50000 &&
      t.runs.every(
        ([n, c]) =>
          n > 0 &&
          index(n, 60000) &&
          index(c, 134217727) &&
          ((c >> 16) & 255) !== 255,
      ) &&
      t.runs.reduce((a, r) => a + r[0], 0) <= 60000
    )
      return t
  } catch {}
  return null
}
export class Playback {
  game: Game
  index = 0
  count = 0
  constructor(public tape: Tape) {
    this.game = new Game(tape.taxi, tape.mode, tape.density, tape.seed)
  }
  step() {
    const run = this.tape.runs[this.index]
    if (!run) {
      this.game.done = true
      return
    }
    this.game.step(decode(run[1]))
    if (++this.count === run[0]) {
      this.index++
      this.count = 0
    }
  }
}
