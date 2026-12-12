import {
  type P,
  dist,
  point,
  snap,
  clamp,
  wrap,
  inside,
  blocks,
  bounds,
  cuts,
  cars,
  route,
  length,
  stops,
  random,
  people,
  jobs,
} from './world'
import { makeTraffic, moveTraffic } from './traffic'
export const dt = 1 / 60
export const modes = [
  'Arcade Shift',
  'Quick Shift',
  'Time Trial',
  'Skill School',
]
export type Input = {
  gas: number
  brake: number
  steer: number
  slide: boolean
  boost: boolean
  reset: boolean
}
export const idle: Input = {
  gas: 0,
  brake: 0,
  steer: 0,
  slide: false,
  boost: false,
  reset: false,
}
export type Fare = P & {
  goal: (typeof stops)[number]
  tier: number
  par: number
  who: number
  meters: number
}
export const grade = (left: number, par: number) =>
  left >= par * 0.25
    ? 0
    : left >= par * 0.1
      ? 1
      : left > 0
        ? 2
        : left >= -2
          ? 3
          : 4
export const grades = ['Blazing', 'Fast', 'Close', 'Late', 'Failed']
export function rank(score: number) {
  return score >= 6400
    ? 'S'
    : score >= 4100
      ? 'A'
      : score >= 2300
        ? 'B'
        : score >= 900
          ? 'C'
          : 'D'
}
export const lessons = [
  'Reach 50 km/h',
  'Stop in a passenger ring',
  'Use Tailwind • Shift',
  'Deliver your passenger',
]
export type Sound =
  | 'start'
  | 'pickup'
  | 'style'
  | 'fail'
  | 'win'
  | 'hit'
  | 'boost'
  | 'end'
  | 'warn'
export class Game {
  x = 244
  z = -209
  yaw = 0
  dir = 0
  v = 0
  steer = 0
  air = 0
  ramp = 0
  vy = 0
  drift = 0
  boost = false
  charge = 0.56
  skid = false
  clock = 60
  elapsed = 0
  ticks = 0
  done = false
  grace = 0
  hold = 0
  reset = 0
  hit = 0
  lastBrake = 0
  release = 9
  lastGas = 0
  grip = 0
  fare: Fare | null = null
  options: Fare[] = []
  patience = 0
  delivered = 0
  failed = 0
  collisions = 0
  score = 0
  tips = 0
  totalTips = 0
  sparks = new Set<number>()
  timeBonus = 0
  base = 0
  distance = 0
  actual = 0
  optimal = 0
  tripDistance = 0
  discovery = 0
  chain = 0
  bestChain = 0
  pulse = 0
  last = ''
  repeat = 0
  speedTime = 0
  wrong = 0
  lastNear = -9
  note = ''
  noteTime = 0
  bark = ''
  barkTime = 0
  receipt = ''
  receiptTime = 0
  lesson = 0
  discovered = new Set<number>()
  cut = -1
  entry = 0
  jumped = false
  recent: number[] = []
  sound: (s: Sound) => void = () => {}
  traffic
  rng
  car
  constructor(
    public taxi = 0,
    public mode = 0,
    public density = 1,
    public seed = 96,
  ) {
    this.rng = random(mode === 2 ? 55 : seed)
    this.car = cars[taxi]
    this.traffic = makeTraffic(mode === 2 ? 48 : [22, 48, 78][density])
    this.clock = [60, 300, 180, 600][mode]
    this.populate()
  }
  get mult() {
    return this.chain >= 8 ? 5 : this.chain >= 5 ? 3 : this.chain >= 3 ? 2 : 1
  }
  get target() {
    return (
      this.fare?.goal ??
      this.options.reduce((a, b) => (dist(a, this) < dist(b, this) ? a : b))
    )
  }
  get inRing() {
    return dist(this, this.target) < (this.fare ? 6 : 4.6)
  }
  get speed() {
    return Math.abs(this.v) * 3.6
  }
  get efficiency() {
    return this.actual
      ? Math.min(100, Math.round((this.optimal / this.actual) * 100))
      : 0
  }
  populate() {
    const list: Fare[] = []
    const trial = [
      [244, -155, 1],
      [236, 89, 12],
      [4, 25, 16],
    ]
    const add = (x: number, z: number, tier: number, id?: number) => {
      const p = { x, z }
      const sizes = stops.map((s) => length(p, route(p, s)))
      const pool = stops.filter(
        (s) =>
          sizes[s.id] > 135 &&
          (sizes[s.id] < 315 ? 0 : sizes[s.id] < 570 ? 1 : 2) === tier &&
          !this.recent.includes(s.id),
      )
      const goal =
        id !== undefined
          ? stops[id]
          : pool[Math.floor(this.rng() * pool.length)]
      if (!goal) return
      const meters = Math.round(sizes[goal.id])
      const par = Math.round(
        clamp(meters / 14 + 12, [20, 35, 55][tier], [35, 55, 80][tier]),
      )
      list.push({
        x,
        z,
        goal,
        tier,
        meters,
        par,
        who: Math.floor(this.rng() * 24),
      })
    }
    if (this.mode === 2) {
      const [x, z, id] = trial[Math.min(this.delivered, 2)]
      add(x, z, this.delivered === 0 ? 0 : 1, id)
    } else {
      if (!this.delivered && !this.failed) {
        add(244, -155, 0, 2)
        add(123, -66, 1)
        add(236, -32, 2)
      } else {
        const g = this.recent[0],
          s = stops[g]
        if (s) {
          const side =
            s.z > 260 ? -1 : s.z < -130 ? 1 : Math.cos(this.yaw) >= 0 ? 1 : -1
          add(s.x + side * 4, s.z + side * 36, 0)
          add(s.x - side * 4, s.z - side * 38, 1)
        }
      }
      for (const s of stops) {
        const side = this.rng() > 0.5 ? 1 : -1,
          p = point(s.x + side * 4, s.z + side * 17)
        if (dist(p, this) > 42 && list.every((q) => dist(q, p) > 55))
          add(p.x, p.z, (s.id + this.delivered) % 3)
      }
    }
    this.options = list
  }
  toast(s: string) {
    this.note = s
    this.noteTime = 1.35
  }
  say(s: string) {
    this.bark = s
    this.barkTime = 2.3
  }
  board(f: Fare) {
    this.fare = f
    this.hold = 0.65
    if (this.mode === 3) this.charge = 1
    this.v = 0
    this.tripDistance = 0
    this.discovery = 0
    const clean = dist(this, f) < 2.5
    this.tips = clean ? 250 : 0
    this.patience = f.par - (clean ? 0 : 1)
    this.say(
      [
        'Catch some air!',
        'Easy on the corners!',
        'Show me the coast!',
        'Keep that chain going!',
        'Let’s fly!',
        'Slide it sideways!',
      ][f.who % 6],
    )
    if (clean) this.toast('Clean pickup  +250')
    this.sound('pickup')
    if (this.mode === 3) this.lesson = 2
  }
  finish() {
    const f = this.fare!,
      i = grade(this.patience, f.par)
    this.recent.unshift(f.goal.id)
    this.recent.length = Math.min(4, this.recent.length)
    if (i < 4) {
      const accuracy = dist(this, f.goal) < 2.7 ? 250 : 60
      const fare = Math.round(220 + f.meters * 1.7),
        speed = Math.max(0, Math.ceil(this.patience * 13))
      const extra =
        this.mode === 0 ? Math.max(0, 3 - i) + (i === 3 ? 0 : 1 + f.tier) : 0
      const sum = fare + speed + this.tips + this.discovery + accuracy
      this.score += sum
      this.base += fare
      this.totalTips += this.tips
      this.timeBonus += extra
      this.clock += extra
      this.delivered++
      this.charge = Math.min(1, this.charge + 0.26)
      this.optimal += f.meters
      this.actual += this.tripDistance
      this.receipt =
        grades[i] +
        '!  +$' +
        sum +
        (extra ? '   +' + extra + 's' : '') +
        '|Fare ' +
        fare +
        '  •  Time ' +
        speed +
        '  •  Tips ' +
        this.tips +
        '  •  Stop ' +
        accuracy +
        (this.discovery ? '  •  Find ' + this.discovery : '')
      this.sound('win')
      this.hold = 0.5
      this.v = 0
      if ((this.mode === 2 && this.delivered === 3) || this.mode === 3)
        this.end()
    } else {
      this.failed++
      this.receipt = 'Fare lost|Patience ran out. Find another rider.'
      this.sound('fail')
      if (this.mode === 2) this.end()
    }
    this.receiptTime = 2.35
    this.tips = 0
    this.fare = null
    this.barkTime = 0
    this.populate()
  }
  style(name: string, value: number) {
    if (this.speed < 28 && name !== 'Landing') return
    this.repeat = this.last === name ? this.repeat + 1 : 0
    this.last = name
    if (this.repeat > 2) return
    this.chain++
    this.bestChain = Math.max(this.bestChain, this.chain)
    this.pulse = 3.5
    const who = this.fare ? this.fare.who % 6 : -1
    const fave = [
      'Landing',
      'Clean run',
      'Shortcut',
      'Chain',
      'Oncoming',
      'Drift',
    ][who]
    const bonus = fave === name || (who === 3 && this.chain > 3)
    const n = Math.round(
      (value * this.mult * (bonus ? 1.5 : 1)) / (1 + this.repeat),
    )
    if (this.fare) this.tips += n
    if (!this.boost)
      this.charge = Math.min(1, this.charge + 0.14 / (1 + this.repeat))
    this.toast(name + (this.fare ? '  +' + n : '  ×' + this.mult))
    this.sound('style')
    if (bonus && this.barkTime <= 0) this.say('That’s my style!')
  }
  crash(strength: number) {
    if (this.hit > 0 || strength < 3) return
    this.hit = 0.48
    this.collisions++
    this.chain =
      strength > 16
        ? 0
        : this.chain >= 8
          ? 7
          : this.chain >= 5
            ? 4
            : this.chain >= 3
              ? 2
              : 0
    this.speedTime = 0
    this.drift = 0
    this.toast('Impact!')
    this.sound('hit')
    if (this.fare && this.barkTime <= 0) this.say('Watch the paint!')
  }
  recover() {
    const ns = Math.abs(this.x - snap(this.x)) < Math.abs(this.z - snap(this.z))
    if (ns) this.x = clamp(snap(this.x), -480, 240)
    else this.z = clamp(snap(this.z), -240, 360)
    const g = this.target
    this.yaw = this.dir = ns
      ? g.z > this.z
        ? 0
        : Math.PI
      : ((g.x > this.x ? 1 : -1) * Math.PI) / 2
    this.air = this.vy = this.v = this.reset = this.chain = 0
    this.cut = -1
    this.clock -= 3
    this.score = Math.max(0, this.score - 100)
    this.hit = 1
    this.toast('Reset  −3s  −$100')
  }
  sparkVisible(id: number) {
    return (
      this.mode === 0 &&
      id % 2 === 0 &&
      this.sparks.size < 3 &&
      !this.sparks.has(id)
    )
  }
  drive(u: Input) {
    const c = this.car,
      was = this.boost
    this.boost = u.boost && this.charge > 0 && this.v >= 0
    if (this.boost) {
      if (!was) this.sound('boost')
      this.charge = Math.max(0, this.charge - dt / 2.2)
      if (this.lesson === 2) this.lesson = 3
    }
    this.release += dt
    this.grip -= dt
    if (this.lastBrake > 0 && u.brake === 0) this.release = 0
    if (u.gas && !this.lastGas && this.release < 0.23) {
      if (Math.abs(this.v) < 3) {
        this.v = 8
        this.toast('Surge start!')
      } else if (this.drift > 0.1) {
        this.grip = 0.43
        this.toast('Grip turn!')
      }
    }
    this.lastBrake = u.brake
    this.lastGas = u.gas
    const a = Math.abs(this.v)
    this.steer += (u.steer - this.steer) * dt * (u.steer === 0 ? 14 : 10)
    const drift =
      u.slide && a > 9.7 && Math.abs(this.steer) > 0.2 && this.air <= 0
    this.skid = drift
    const s = this.steer * Math.sign(this.v) * Math.min(1, a / 5)
    const turn =
      c.turn *
      (1 - 0.45 * clamp((a - 10) / 38, 0, 1)) *
      (drift ? c.drift : 1) *
      (this.grip > 0 ? 1.22 : 1)
    this.yaw += s * turn * dt * (this.air > 0 ? 0.27 : 1)
    this.dir +=
      wrap(this.yaw - this.dir) * Math.min(1, dt * (drift ? 3.3 : c.grip + 3))
    if (this.air <= 0) {
      if (u.brake) {
        let decel = this.v > 0 ? 21 : 6
        if (this.v > 1) {
          // Keep the stop forgiving for keyboard players who are lined up with a ring.
          const t = this.target,
            dx = t.x - this.x,
            dz = t.z - this.z
          const ahead = dx * Math.sin(this.dir) + dz * Math.cos(this.dir)
          const offset = Math.abs(
            dx * Math.cos(this.dir) - dz * Math.sin(this.dir),
          )
          if (
            ahead > 0 &&
            ahead < (a * a) / 42 + Math.max(7, a * 0.52) &&
            offset < (this.fare ? 5.7 : 4.2)
          )
            decel = clamp(
              (a * a) / (2 * Math.max(0.1, ahead - 0.5)),
              Math.min(6, a * 1.7),
              34,
            )
        }
        this.v = Math.max(-11, this.v - decel * dt * u.brake)
        if (this.inRing && this.v < 1.25 && this.v > -2) this.v = 0
      } else if (u.gas || this.boost)
        this.v +=
          dt *
          ((this.v < 0 ? 19 : c.acc * (1 - (0.21 * a) / c.max)) * u.gas +
            (this.boost ? 17 : 0))
      else this.v = Math.sign(this.v) * Math.max(0, a - dt * 4)
      if (u.slide)
        this.v =
          Math.sign(this.v) *
          Math.max(0, Math.abs(this.v) - dt * (drift ? 7 : 17))
      this.v = Math.min(
        this.v,
        Math.max(c.max + (this.boost ? 9 : 0), a - 12 * dt),
      )
    }
    if (drift && Math.abs(wrap(this.dir - this.yaw)) > 0.24) this.drift += dt
    else if (!drift) {
      if (this.drift > 0.36 && this.hit <= 0)
        this.style('Drift', Math.round(80 * Math.min(3, this.drift)))
      this.drift = 0
    }
    const dx = Math.sin(this.dir) * dt * this.v,
      dz = Math.cos(this.dir) * dt * this.v
    const oldX = this.x,
      oldZ = this.z
    this.x = clamp(this.x + dx, bounds.l, bounds.r)
    if (blocks.some((b) => inside(this, b, 1.15))) this.x = oldX
    this.z = clamp(this.z + dz, bounds.b, bounds.t)
    if (blocks.some((b) => inside(this, b, 1.15))) this.z = oldZ
    const stopX = Math.abs(this.x - oldX - dx) > 0.0001,
      stopZ = Math.abs(this.z - oldZ - dz) > 0.0001
    if (stopX || stopZ) {
      const hard = Math.abs(stopX ? dx : dz) / dt
      this.crash(hard)
      if (hard > a * 0.82) {
        this.v *= -0.19
        this.dir = this.yaw
      } else {
        this.v *= 0.966
        const slide = stopX
          ? Math.cos(this.yaw) > 0
            ? 0
            : Math.PI
          : (Math.sign(Math.sin(this.yaw)) * Math.PI) / 2
        this.yaw += wrap(slide - this.yaw) * 0.17
        this.dir += wrap(slide - this.dir) * 0.36
      }
    }
    const move = Math.hypot(this.x - oldX, this.z - oldZ)
    this.distance += move
    this.tripDistance += move
    if (this.mode === 3 && this.lesson === 0 && this.speed >= 50)
      this.lesson = 1
    if (this.air > 0 || this.vy > 0) {
      this.air += this.vy * dt
      this.vy -= 17 * dt
      if (this.air <= 0) {
        this.air = 0
        if (this.vy < -4) this.style('Landing', 170)
        this.vy = 0
      }
    }
    this.ramp = 0
    for (const r of cuts) {
      const d = r.ns ? this.z - r.z : this.x - r.x,
        w = r.ns ? this.x - r.x : this.z - r.z
      if (Math.abs(d) < 49 && Math.abs(w) < 6) {
        if (this.cut !== r.id) {
          this.cut = r.id
          this.entry = Math.sign(d)
          this.jumped = false
        }
        if (!this.jumped && Math.abs(d) < 11 && this.air === 0) {
          // Follow the inclined takeoff surface up to its crest.
          this.ramp = 1.35 * (1 - Math.abs(d) / 11)
        }
        if (!this.jumped && Math.abs(d) < 1 && this.v > 10) {
          this.jumped = true
          this.ramp = 0
          this.air = 1.35
          this.vy = 5.5
          this.v += 5
          if (this.sparkVisible(r.id) && Math.abs(w) < 2.5) {
            this.sparks.add(r.id)
            this.timeBonus++
            this.clock++
            this.toast('Clock spark  +1s')
            this.sound('pickup')
          }
        }
      } else if (this.cut === r.id) {
        if (this.entry * d < -48) {
          this.style('Shortcut', 200)
          if (!this.discovered.has(r.id)) {
            this.discovered.add(r.id)
            if (this.fare) this.discovery += 300
          }
        }
        this.cut = -1
      }
    }
    for (const t of this.traffic) {
      const x = t.x + t.dx - this.x,
        z = t.z + t.dz - this.z
      if (x * x + z * z > 40 || this.air > 1.25 || t.hit > 0) continue
      const cross = Math.abs(Math.sin(t.yaw - this.dir))
      const side = x * Math.cos(this.dir) - z * Math.sin(this.dir),
        forward = x * Math.sin(this.dir) + z * Math.cos(this.dir)
      if (
        Math.abs(side) < 1.86 + cross * 0.98 &&
        Math.abs(forward) < 3.85 - cross * 0.8
      ) {
        this.crash(a + 4)
        t.hit = 1.45
        t.near = 3
        t.dx += Math.cos(this.dir) * Math.sign(side) * 2.6
        t.dz -= Math.sin(this.dir) * Math.sign(side) * 2.6
        this.v *= 0.55 + 0.09 * c.mass
      } else if (
        Math.abs(forward) < 0.65 &&
        Math.abs(side) < 3.95 &&
        this.speed > 50 &&
        t.near <= 0
      ) {
        t.near = 6
        this.style(
          this.elapsed - this.lastNear < 0.7 ? 'Needle' : 'Near miss',
          130,
        )
        this.lastNear = this.elapsed
      }
    }
    this.speedTime = this.fare && this.speed > 75 ? this.speedTime + dt : 0
    if (this.speedTime >= 10) {
      this.style('Clean run', 180)
      this.speedTime = 0
    }
    const ns = Math.abs(Math.cos(this.dir)) > 0.94
    const lane = ns
      ? (this.x - snap(this.x)) * Math.cos(this.dir)
      : -(this.z - snap(this.z)) * Math.sin(this.dir)
    this.wrong =
      this.speed > 70 &&
      lane < -1.5 &&
      lane > -9 &&
      (ns || Math.abs(Math.sin(this.dir)) > 0.94) &&
      !stopX &&
      !stopZ
        ? this.wrong + dt
        : 0
    if (this.wrong > 2) {
      this.style('Oncoming', 110)
      this.wrong = 0
    }
  }
  end() {
    this.done = true
    this.sound('end')
  }
  step(u: Input) {
    if (this.done) return
    this.ticks++
    this.elapsed += dt
    this.noteTime -= dt
    this.barkTime -= dt
    this.receiptTime -= dt
    this.hit -= dt
    this.pulse -= dt
    if (this.pulse <= 0) this.chain = 0
    moveTraffic(this.traffic, this.elapsed, dt)
    if (this.hold > 0) {
      this.hold -= dt
      return
    }
    this.reset = u.reset ? this.reset + dt : 0
    if (this.reset >= 1.2) this.recover()
    if (this.mode !== 3) this.clock -= dt
    if (this.clock <= 1e-8) {
      if (!this.fare || !this.inRing || (this.grace += dt) > 2) {
        this.end()
        return
      }
    } else this.grace = 0
    this.drive(u)
    if (this.fare) {
      if (this.mode !== 3) this.patience -= dt
      if (this.patience < -2 || (this.inRing && this.speed < 8)) this.finish()
      else if (this.patience <= 7 && this.patience > 7 - dt) {
        this.say('Time’s almost up!')
        this.sound('warn')
      }
    } else if (this.speed < 5 && this.inRing) this.board(this.target as Fare)
  }
  get passenger() {
    const i = this.fare?.who ?? 0
    return people[i] + ' • ' + jobs[i % 6]
  }
}
