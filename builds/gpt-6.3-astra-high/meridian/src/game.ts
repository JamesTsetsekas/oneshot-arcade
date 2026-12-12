import {
  Car,
  Point,
  avenue,
  blocked,
  car,
  clamp,
  clear,
  dist,
  garage,
  heading,
  home,
  offset,
  population,
  pt,
  route,
  signal,
  specs,
  stops,
  street,
  turn,
} from './world'

export type Job = 'first' | 'rush' | 'signal' | 'free' | 'circuit' | 'recovery'
export const gates = [pt(0, 0), pt(0, 160), pt(-160, 160), pt(-160, 0)]
export type Save = {
  version: 1
  money: number
  trust: number
  finished: number
  time: number
  best: number
  kit: number
  charge: number
  record: number
}
export const fresh = (): Save => ({
  version: 1,
  money: 120,
  trust: 0,
  finished: 0,
  time: 0,
  best: 0,
  kit: 1,
  charge: 6,
  record: 0,
})
export function decode(raw: string | null): Save | null {
  try {
    const s = JSON.parse(raw || 'null')
    if (s?.version === 1 && s.record === undefined) s.record = 0
    if (s?.version === 1 && Object.keys(fresh()).every((k) => Number.isFinite(s[k]) && s[k] >= 0))
      return s
  } catch {}
  return null
}
export const dt = 1 / 60
type Cop = Car & { way: Point[]; refresh: number }
export class Game {
  data: Save
  actors = population()
  p = { ...home, a: 0, y: 0, vy: 0, hp: 100, phase: 0, speed: 0, crouch: false, stamina: 8 }
  ride: Car | null = null
  cam = 0
  aim = false
  job: Job = 'first'
  recovery: Car | null = null
  stop = 0
  gate = 0
  launched = false
  timer = 0
  waypoint: Point | null = null
  started = false
  harmed = 0
  alert = 0
  report = 0
  evidence = 0
  unseen = 0
  last = pt(0, 0)
  police: Cop[] = []
  caught = 0
  hurt = 0
  cooldown = 0
  pulse = 0
  reload = 0
  toast = ''
  toastTime = 0
  result = ''
  saved = false
  effects: { p: Point; life: number; color: string }[] = []
  sound = (id: string) => {}
  onSave = (s: Save) => {}
  constructor(data = fresh()) {
    this.data = data
    if (data.finished) this.job = 'free'
  }
  get bike() {
    return this.actors.cars[0]
  }
  get target(): Point | null {
    return this.recovery
      ? this.ride === this.recovery
        ? garage
        : this.recovery
      : this.job === 'circuit'
        ? gates[this.gate % 4]
        : this.job === 'first' && !this.started
          ? this.bike
          : this.job === 'free'
            ? this.waypoint
            : stops[this.stop]
  }
  get atGoal() {
    return this.recovery
      ? this.ride === this.recovery && dist(this.p, garage) < 8
      : this.job !== 'circuit' &&
          this.job !== 'free' &&
          this.started &&
          dist(this.p, stops[this.stop]) < 10
  }
  get status() {
    return this.report > 0
      ? 'Witness calling'
      : this.alert === 0
        ? 'Clear'
        : this.unseen > 4
          ? 'Cooling'
          : this.unseen > 0.7
            ? 'Search'
            : 'Pursuit'
  }
  get notice() {
    if (this.recovery)
      return this.alert || this.report
        ? 'Lose the patrols'
        : this.ride === this.recovery
          ? 'Return to Quay Service'
          : 'Collect the marked Porter'
    return this.job === 'circuit'
      ? !this.ride
        ? 'Get a vehicle'
        : !this.launched
          ? 'Cross the start gate'
          : 'Lap ' + Math.ceil(this.gate / 4) + ' / 3　·　Gate ' + (((this.gate - 1) % 4) + 1) + ' / 4'
      : this.job === 'first' && !this.started
        ? 'Mount your courier bike'
        : this.job === 'free'
          ? this.waypoint
            ? 'Follow your waypoint'
            : 'Open phone for contracts'
          : this.alert || this.report
            ? 'Lose the patrols'
            : 'Deliver to ' + stops[this.stop].name
  }
  get near() {
    if (this.job === 'first' && !this.started && dist(this.p, this.bike) < 4.6) return this.bike
    if (this.recovery && dist(this.p, this.recovery) < 4.6) return this.recovery
    return this.actors.cars
      .filter((c) => Math.abs(c.speed) < 10 && dist(this.p, c) < 4.6)
      .sort((a, b) => dist(a, this.p) - dist(b, this.p))[0]
  }
  get person() {
    return this.actors.people.find((h) => dist(h, this.p) < 2.6 && h.down <= 0)
  }
  get prompt() {
    if (this.atGoal && !this.alert && !this.report)
      return Math.abs(this.p.speed) > 3
        ? 'S|Brake to deliver'
        : this.recovery
          ? 'E|Return Porter'
          : 'E|Hand over parcel'
    if (dist(this.p, garage) < 8 && !this.alert && !this.report) return 'E|Quay service'
    if (this.ride) return Math.abs(this.p.speed) < 4 ? 'F|Dismount' : ''
    const c = this.near
    if (c === this.recovery && c) return 'E|Recover Porter'
    if (c)
      return c.owned
        ? 'E|Ride ' + specs[c.type].name
        : 'E|Take ' + specs[c.type].name + ' · May be reported'
    if (this.person) return 'E|Talk to resident'
    return ''
  }
  say(msg: string) {
    this.toast = msg
    this.toastTime = 3.2
  }
  save() {
    this.onSave({ ...this.data })
    this.saved = true
  }
  get availableVans() {
    return this.actors.cars.filter(
      (c) => c.type === 3 && !c.moving && c !== this.ride && dist(c, garage) > 80,
    )
  }
  startRecovery() {
    const vans = this.availableVans
    if (!vans.length || this.job !== 'free' || this.alert || this.report) return
    this.recovery = vans[this.data.finished % vans.length]
    this.job = 'recovery'
    this.started = true
    this.timer = this.harmed = 0
    this.waypoint = null
    this.say('Van reported missing · Bring it back intact')
    this.sound('start')
  }
  startRace() {
    if (this.job !== 'free' || this.report || this.alert) return
    this.job = 'circuit'
    this.gate = this.timer = this.harmed = 0
    this.started = true
    this.launched = false
    this.waypoint = null
    this.say('Street Circuit · Three laps · $350')
    this.sound('start')
  }
  race() {
    if (!this.ride || dist(this.p, gates[this.gate % 4]) > 11) return
    if (!this.launched) {
      this.timer = 0
      this.launched = true
    }
    this.gate++
    if (this.gate <= 12) {
      this.sound('start')
      return
    }
    const clean = !this.harmed
    const best = clean && (!this.data.record || this.timer < this.data.record)
    if (best) this.data.record = this.timer
    const pay = Math.max(0, 350 - this.harmed * 90)
    this.data.money += pay
    this.data.finished++
    if (clean) this.data.trust = Math.min(5, this.data.trust + 1)
    this.result =
      (best ? 'S' : clean ? 'A' : 'C') +
      '|' +
      pay +
      '|' +
      this.timer.toFixed(2) +
      '|' +
      (best ? 'New personal best' : clean ? 'Three laps complete' : 'Civilian penalty applied') +
      '|race'
    this.job = 'free'
    this.started = this.launched = false
    this.sound('reward')
    this.save()
  }
  start(job: 'rush' | 'signal') {
    if (this.job !== 'free' || this.alert || this.report || (job === 'signal' && !this.data.trust))
      return
    this.job = job
    this.timer = 0
    this.harmed = 0
    this.started = true
    this.waypoint = null
    this.stop = (this.data.finished * 3 + 1) % stops.length
    if (dist(this.p, stops[this.stop]) < 120) this.stop = (this.stop + 2) % stops.length
    if (job === 'signal') this.crime(2, true)
    this.sound('start')
  }
  finish() {
    if (!this.atGoal || this.alert || this.report || Math.abs(this.p.speed) > 3) return
    const bonus =
      (this.recovery ? this.recovery.hp >= 95 : this.timer < (this.job === 'first' ? 50 : 65)) &&
      !this.harmed
    const pay = Math.max(
      0,
      (this.recovery ? 260 : this.job === 'signal' ? 320 : 180) + (bonus ? 75 : 0) - this.harmed * 90,
    )
    if (this.job === 'first') this.data.best = this.timer
    this.data.finished++
    this.data.money += pay
    if (!this.harmed) this.data.trust = Math.min(5, this.data.trust + 1)
    this.result =
      (this.harmed ? 'C' : bonus ? 'S' : 'A') +
      '|' +
      pay +
      '|' +
      Math.ceil(this.timer) +
      '|' +
      (this.harmed ? 'Civilian penalty applied' : bonus ? 'Clean run  +$75 included' : 'Safe delivery') +
      (this.recovery ? '|recovery' : '')
    this.recovery = null
    this.job = 'free'
    this.started = false
    this.waypoint = null
    this.sound('reward')
    this.save()
  }
  abandon() {
    this.recovery = null
    this.job = 'free'
    this.started = false
    this.waypoint = null
    this.say('Contract closed')
  }
  reset(reason: string) {
    const job = this.job
    this.data.money = Math.max(0, this.data.money - 35)
    Object.assign(this, new Game(this.data), { sound: this.sound, onSave: this.onSave })
    this.job = job === 'first' ? 'first' : 'free'
    this.say(reason + ' · $35 fee · Back at Breakwater')
    this.save()
  }
  interact(exit = false) {
    if (!exit && this.atGoal) {
      this.finish()
      return
    }
    if (this.ride) {
      const c = this.ride
      if (Math.abs(c.speed) > 4) {
        this.say('Brake before getting off')
        return
      }
      for (const d of [-1.65, 1.65, -2.6, 2.6]) {
        const q = offset(c, c.a, d, 0)
        if (blocked(q, 0.4) || this.actors.cars.some((o) => o !== c && dist(o, q) < 1.4)) continue
        Object.assign(this.p, q, { speed: 0 })
        this.ride = null
        c.speed = 0
        this.sound('door')
        return
      }
      this.say('Move to a clear spot')
      return
    }
    const c = this.near
    if (!c) {
      const h = this.person
      if (h) {
        h.talk = 4
        this.say(
          [
            '“Repairs? Blue bay, down by the harbor.”',
            '“Cut around a block to shake the patrol.”',
            '“The port runs on coffee and loose change.”',
            '“Take the coast road for a clear run.”',
          ][h.style % 4],
        )
      }
      return
    }
    if (this.job === 'first' && !this.started && c !== this.bike) {
      this.say('Your yellow Kite is marked on the map')
      return
    }
    if (c === this.bike && c.a === -0.63 && c.z === -23.1) c.a = 0
    this.aim = false
    const occupied = c.moving
    this.ride = c
    c.moving = false
    if (!c.owned) {
      c.owned = true
      if (c !== this.recovery) this.crime(1, false, occupied)
    }
    this.cam = c.a
    Object.assign(this.p, pt(c.x, c.z), { a: c.a, y: 0, vy: 0, crouch: false })
    if (this.job === 'first' && !this.started) {
      this.started = true
      this.timer = 0
      this.say('Parcel loaded · Follow the gold route')
    }
    this.sound('door')
  }
  buy(k: 'repair' | 'kit' | 'charge') {
    const price = { repair: 60, kit: 40, charge: 20 }[k]
    if (dist(this.p, garage) > 8 || this.alert || this.report || price > this.data.money) return
    if (k === 'repair') {
      if (!this.ride || this.ride.hp >= 100) return
      this.ride.hp = 100
    } else if (k === 'kit') {
      if (this.data.kit >= 2) return
      this.data.kit++
    } else {
      if (this.data.charge >= 6) return
      this.data.charge = 6
    }
    this.data.money -= price
    this.sound('reward')
    this.save()
  }
  crime(level: number, seen = false, driver = false) {
    const p = this.p
    for (const h of this.actors.people) if (dist(h, p) < 24) h.fear = 5 + (h.style % 5)
    const witness = driver || this.actors.people.some((h) => !h.down && dist(h, p) < 26 && clear(h, p))
    if (seen || this.police.some((c) => dist(c, p) < 45 && clear(c, p))) {
      this.raise(level)
    } else if (witness) {
      this.report = this.report || 2.5
      this.evidence = Math.min(5, this.evidence + level)
      this.last = pt(p.x, p.z)
    }
  }
  raise(level: number) {
    this.alert = Math.min(5, this.alert + level)
    this.report = this.evidence = this.unseen = 0
    this.last = pt(this.p.x, this.p.z)
    this.sound('alert')
    while (this.police.length < Math.min(this.alert + 1, 5)) {
      const i = this.police.length
      const x = street(this.p.x),
        z = avenue(this.p.z)
      const spots = [pt(x, z - 80), pt(x - 80, z), pt(x + 80, z), pt(x, z + 80)].filter(
        (q) => !blocked(q, 1) && dist(q, this.p) > 42,
      )
      const q = spots[i % spots.length] || pt(x, z)
      this.police.push({
        ...car(pt(q.x + i * 1.3 - 2, q.z), heading(q, this.p), 7, '#243552'),
        way: [],
        refresh: 0,
      })
    }
  }
  action(kind: string) {
    const p = this.p
    if (kind === 'heal' && p.hp < 100 && this.data.kit) {
      this.data.kit--
      p.hp = Math.min(100, p.hp + 60)
      this.sound('start')
      return
    }
    if (this.ride) return
    if (kind === 'jump' && p.y === 0) p.vy = 4.1
    if (kind === 'reload' && this.data.charge < 6 && !this.reload) {
      this.reload = 1.45
      this.sound('door')
    }
    if (kind !== 'pulse' || this.cooldown || this.reload) return
    if (!this.data.charge) {
      this.say('R  ·  Recharge pulse')
      return
    }
    this.cooldown = 0.48
    this.data.charge--
    this.pulse = 0.26
    this.sound('pulse')
    this.crime(1)
    for (const c of [...this.police, ...this.actors.cars])
      if (dist(c, p) < 16 && Math.abs(turn(this.cam - heading(p, c))) < 0.45 && clear(p, c)) {
        c.stun = 4
        c.speed = 0
      }
  }
  pursuit() {
    if (this.report > 0 && (this.report -= dt) <= 0) this.raise(this.evidence)
    if (!this.alert) return
    const p = this.p
    const seen = this.police.some(
      (c) => !c.stun && dist(c, p) < (p.crouch ? 17 : 34 + this.alert * 3) && clear(c, p),
    )
    if (seen) {
      this.last = pt(p.x, p.z)
      this.unseen = 0
    } else this.unseen += dt
    if (this.unseen > 8 + this.alert * 2) {
      this.alert = this.caught = this.unseen = 0
      this.police = []
      this.say('All clear · Patrols stood down')
      this.sound('start')
      return
    }
    let close = false
    for (const c of this.police) {
      if (c.stun) {
        c.stun = Math.max(0, c.stun - dt)
        continue
      }
      if ((c.refresh -= dt) < 0) {
        c.way = route(c, this.last).slice(1)
        c.refresh = 0.65
      }
      while (c.way.length > 1 && dist(c, c.way[0]) < 2.2) c.way.shift()
      const t = c.way[0] || this.last,
        d = dist(c, p)
      if (d < 4 && seen) close = true
      c.a += clamp(turn(heading(c, t) - c.a), -dt * 3, dt * 3)
      const v = clamp((dist(c, t) - 1) * 2, 0, 13 + this.alert * 2)
      c.speed += clamp(v - c.speed, -dt * 32, dt * 10)
      const q = offset(c, c.a, 0, c.speed * dt)
      if (!blocked(q, 1)) Object.assign(c, q)
      else {
        c.speed = 0
        c.refresh = 0
      }
    }
    this.caught = clamp(this.caught + dt * (close ? 1 : -1.5), 0, 4)
    if (this.caught > 3) this.reset('Detained')
  }
  drive(keys: Set<string>, throttle: number, side: number) {
    const c = this.ride!,
      v = specs[c.type],
      hand = keys.has('Space')
    const direction = Math.sign(c.speed),
      brake = throttle * direction < 0
    const power = v.power * (0.55 + (0.45 * c.hp) / 100)
    c.speed += dt * throttle * (brake ? 21 : power)
    c.speed = clamp(c.speed, -9, v.max)
    c.speed -=
      Math.sign(c.speed) *
      Math.min(Math.abs(c.speed), dt * (hand ? 14 : !throttle ? 3 : 0.45 + c.speed * c.speed * 0.003))
    c.steer += (side - c.steer) * dt * (v.bike ? 10 : 7)
    const rate =
      (c.steer * v.turn * clamp(c.speed / 5, -1, 1) * (hand ? 1.32 : 1)) /
      (1 + Math.abs(c.speed) * 0.028)
    c.a += rate * dt
    const align = (Math.round(c.a / (Math.PI / 2)) * Math.PI) / 2 - c.a
    if (!side && Math.abs(c.steer) < 0.09 && Math.abs(align) < 0.087 && Math.abs(c.speed) > 3)
      c.a += align * dt * 4
    c.slide += (rate * (hand ? 0.55 : 0.095) - c.slide) * dt * (hand ? 4 : 9)
    const q = offset(c, c.a - c.slide, 0, c.speed * dt),
      radius = v.bike ? 0.64 : 1.35
    const hit = this.actors.cars.find(
      (o) =>
        c !== o && dist(q, o) < radius + (specs[o.type].bike ? 0.6 : 1.32) && dist(q, o) < dist(c, o),
    )
    if (hit || blocked(q, radius)) {
      const speed = Math.abs(c.speed)
      if (speed > 4) {
        c.hp = Math.max(0, c.hp - speed * 0.93)
        this.damage(speed * 0.36)
        this.effects.push({ p: q, life: 0.5, color: '#ffad40' })
      }
      if (hit) {
        hit.speed = 0
        hit.wait = 1
      }
      c.speed *= -0.27
      c.slide = 0
    } else Object.assign(c, q)
    Object.assign(this.p, pt(c.x, c.z), { a: c.a, speed: c.speed })
    if (c.hp <= 0) this.reset('Vehicle wrecked')
  }
  damage(n: number) {
    if (this.hurt > 0) return
    this.p.hp = Math.max(0, this.p.hp - n)
    this.hurt = 0.6
    this.sound('crash')
  }
  walk(keys: Set<string>, f: number, s: number) {
    const p = this.p
    p.crouch = keys.has('ControlLeft')
    const sprint = !p.crouch && !this.aim && keys.has('ShiftLeft') && p.stamina > 0 && !!(f || s)
    p.stamina = clamp(p.stamina + dt * (sprint ? -1 : keys.has('ShiftLeft') ? 0 : 0.7), 0, 8)
    p.speed = f || s ? (p.crouch ? 1.8 : this.aim ? 2.1 : sprint ? 6.2 : 4.4) : 0
    const h = this.cam + Math.atan2(s, f)
    p.a += turn((this.aim ? this.cam : h) - p.a) * 0.22
    p.vy -= dt * 9.8
    p.y = Math.max(0, p.y + p.vy * dt)
    if (!p.y) p.vy = 0
    p.phase += p.speed * dt * 3
    const q = offset(p, h, 0, p.speed * dt)
    const valid = (a: Point) =>
      !blocked(a, 0.34) &&
      !this.actors.cars.some(
        (c) => !c.moving && dist(a, c) < (specs[c.type].bike ? 0.68 : 1.32) && dist(a, c) < dist(p, c),
      )
    if (valid(pt(q.x, p.z))) p.x = q.x
    if (valid(pt(p.x, q.z))) p.z = q.z
  }
  traffic() {
    const { cars, people } = this.actors,
      p = this.p
    for (const c of cars) {
      if (!c.moving) continue
      const v = Math.abs(Math.cos(c.a)) > 0.5,
        dir = Math.sign(v ? Math.cos(c.a) : Math.sin(c.a))
      const x = street(c.x),
        z = avenue(c.z),
        gap = dir * (v ? z - c.z : x - c.x)
      const ahead = (o: Point) => {
        const a = dir * (v ? o.z - c.z : o.x - c.x)
        return a > 0 && a < 7 && Math.abs(v ? o.x - c.x : o.z - c.z) < 1.95
      }
      const stop =
        (gap > 8.7 && gap < 14 && !signal(x, z, v, this.data.time)) ||
        cars.some((o) => o !== c && ahead(o)) ||
        ahead(p) ||
        this.police.some(ahead)
      c.wait = Math.max(0, c.wait - dt)
      c.stun = Math.max(0, c.stun - dt)
      c.speed += clamp((stop || c.wait || c.stun ? 0 : 8 + c.type * 0.55) - c.speed, -dt * 18, dt * 4)
      Object.assign(c, offset(c, c.a, 0, c.speed * dt))
      if (!this.ride && dist(c, p) < 1.6 && c.speed > 3) {
        this.damage(20)
        c.speed = 0
        c.wait = 2
      }
      const edge = v ? c.z + 160 : c.x + 400
      if (edge < -10 || edge > 410) {
        c.a = turn(c.a + Math.PI)
        if (v) c.x = x - dir * 2.6
        else c.z = z + dir * 2.6
      }
    }
    for (const h of people) {
      if (h.down > 0) {
        h.down -= dt
        continue
      }
      if (h.talk > 0) {
        h.talk -= dt
        continue
      }
      const d = dist(h, p)
      if (this.ride && d < 1.37 && Math.abs(p.speed) > 6) {
        h.down = 5
        this.harmed++
        this.crime(2, true)
        this.say('Civilian hurt · Delivery penalty')
        continue
      }
      if (d < 7 && Math.abs(p.speed) > 7) h.fear = 3
      h.fear = Math.max(0, h.fear - dt)
      if (h.center.x === 40) {
        if (Math.abs(h.z - 40) > 200) h.a = h.z > 40 ? Math.PI : 0
      } else {
        const b = h.center,
          dx = h.x - b.x,
          dz = h.z - b.z
        // Follow a clockwise sidewalk loop, with a small corner tolerance.
        if (Math.cos(h.a) > 0.9 && dz > 32) h.a = Math.PI / 2
        else if (Math.sin(h.a) > 0.9 && dx > 32) h.a = Math.PI
        else if (Math.cos(h.a) < -0.9 && dz < -32) h.a = -Math.PI / 2
        else if (Math.sin(h.a) < -0.9 && dx < -32) h.a = 0
      }
      const speed = h.fear ? 4 : h.pace
      Object.assign(h, offset(h, h.a, 0, speed * dt))
      h.phase += speed * dt * 3.9
    }
  }
  tick(keys: Set<string>) {
    this.data.time += dt
    this.toastTime -= dt
    for (const k of ['hurt', 'cooldown', 'pulse'] as const) this[k] = Math.max(0, this[k] - dt)
    if (this.reload > 0 && (this.reload = Math.max(0, this.reload - dt)) === 0) this.data.charge = 6
    if (this.started) this.timer += dt
    if (this.job === 'circuit') this.race()
    const f = Number(keys.has('KeyW')) - Number(keys.has('KeyS')),
      s = Number(keys.has('KeyD')) - Number(keys.has('KeyA'))
    if (this.ride) this.drive(keys, f, s)
    else this.walk(keys, f, s)
    this.traffic()
    this.pursuit()
    if (this.p.hp <= 0) this.reset('Medical pickup')
    if (this.waypoint && dist(this.p, this.waypoint) < 6) {
      this.waypoint = null
      this.say('Waypoint reached')
    }
    this.effects = this.effects.filter((e) => (e.life -= dt) > 0)
  }
}
