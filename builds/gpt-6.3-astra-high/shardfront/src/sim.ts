import { def, name, products, upgrade, type Def } from './data'
import { N, Nav, clamp, pos, dist, index, terrain, home, natural, mirror, posts, type Point } from './world'
import { brain } from './ai'
export type Order =
  | 'move'
  | 'attack'
  | 'march'
  | 'mine'
  | 'work'
  | 'follow'
  | 'patrol'
  | 'hold'
  | 'stop'
  | 'rally'
  | 'build'
  | 'train'
  | 'cancel'
  | 'ability'
  | 'resign'
export type Action = Point & { op: Order; target?: number; kind?: number; append?: boolean; origin?: Point }
export type Input = Action & { tick: number; seq: number; side: number; ids: number[] }
export type Item = { k: number; t: number; d: Def }
export class Entity {
  hp: number
  d: Def
  r: number
  old: Point
  angle = 0
  lastShot = -100
  hit = -100
  cool = 0
  skill = 0
  buff = 0
  shield = 0
  braced = false
  moving = false
  cargo = 0
  gather = 0
  built = 1
  orders: Action[] = []
  queue: Item[] = []
  rally?: Action
  stock = 4200
  owner = -1
  channel = 0
  goal?: Point
  attacking = 0
  constructor(
    public id: number,
    public side: number,
    public f: number,
    public k: number,
    public x: number,
    public z: number,
  ) {
    this.d = def(f, k)
    this.hp = this.d.hp
    this.r = this.d.r
    this.old = pos(x, z)
    this.angle = side === 1 ? -1 : 2.3
  }
  get unit() {
    return this.k >= 6
  }
  get title() {
    return name(this.f, this.k)
  }
  get hover() {
    return this.k === 7 && this.f === 1
  }
  get active() {
    return this.hp > 0 && this.built >= 1
  }
  get range() {
    return this.d.range + (this.braced && this.k === 8 ? 3 : 0)
  }
}
export type Shot = {
  a: Point
  b: Point
  target: number
  start: number
  end: number
  f: number
  side: number
  amount: number
  k: number
}
export type Effect = Point & { t: number; type: string; f: number; r: number }
const team = () => ({
  ore: 440,
  flux: 20,
  used: 7,
  cap: 16,
  attack: 0,
  armor: 0,
  earned: 0,
  gas: 0,
  kills: 0,
  lost: 0,
  made: 0,
  expanded: 0,
  army: [] as number[],
  income: [] as number[],
})
export function nearest<T extends Point>(a: Point, list: T[], valid: (b: T) => boolean, max = Infinity) {
  let best: T | undefined
  for (const b of list) {
    if (valid(b)) {
      const d = (a.x - b.x) ** 2 + (a.z - b.z) ** 2
      if (d < max * max) {
        max = Math.sqrt(d)
        best = b
      }
    }
  }
  return best
}
export const time = (tick: number) =>
  Math.floor(tick / 1200)
    .toString()
    .padStart(2, '0') +
  ':' +
  (Math.floor(tick / 20) % 60).toString().padStart(2, '0')
export class Match {
  tick = 0
  winner = -1
  next = 1
  seq = 0
  entities: Entity[] = []
  ids = new Map<number, Entity>()
  teams = [team(), team()]
  nav = new Nav()
  dirty = true
  fog = [new Uint8Array(N * N), new Uint8Array(N * N)]
  memory = [new Map<number, Entity>(), new Map<number, Entity>()]
  spikes: (Point & { end: number; side: number })[] = []
  shots: Shot[] = []
  fx: Effect[] = []
  alerts: (Point & { t: number; msg: string; alarm: boolean })[] = []
  events: { t: number; msg: string }[] = []
  log: Input[] = []
  flags = new Set<string>()
  wave = 0
  scouted = false
  phase = 'Opening'
  hashes: number[] = []
  constructor(
    public human = 0,
    public level = 1,
    public tutorial = false,
  ) {
    for (let s = 0; s < 2; s++) {
      const flip = (a: Point) => (s ? mirror(a) : a)
      this.spawn(s, 0, home[s])
      for (let i = 0; i < 6; i++) {
        const node = this.spawn(-1, 0, flip(pos(12 + Math.abs(i - 2.5) * 0.97, 95 + i * 2.58)))
        const w = this.spawn(s, 6, flip(pos(18.1 + (i % 2) * 1.75, 97 + i * 1.55)))
        w.orders = [{ op: 'mine', target: node.id, x: node.x, z: node.z }]
      }
      this.spawn(s, 7, flip(pos(28, 105)))
      this.spawn(-1, 1, flip(pos(32, 98)))
      for (const p of [natural[s], flip(pos(14, 28))]) {
        for (let i = 0; i < 5; i++)
          this.spawn(-1, 0, pos(p.x + (s ? 1 : -1) * (7 + Math.sin(i * 0.8)), p.z - 5 + 2.5 * i))
        this.spawn(-1, 1, pos(p.x + (s ? -6 : 6), p.z + 2))
      }
      this.spawn(-1, 2, posts[s])
      this.spawn(-1, 3, flip(pos(48, 67)))
      this.spawn(-1, 3, flip(pos(32, 85)))
      for (let j = 0; j < 4; j++) this.spawn(-1, 4, flip(pos(57, 22 + j * 2.7)))
      for (let i = 0; i < 3; i++) this.spawn(-1, 0, flip(pos(55, 63 + i * 2.6))).stock = 700
    }
    this.refresh()
    this.vision()
    this.event('Deployment • Glass Ravine')
  }
  spawn(side: number, k: number, p: Point) {
    const e = new Entity(this.next++, side, side < 0 ? -1 : side ? 1 - this.human : this.human, k, p.x, p.z)
    this.entities.push(e)
    this.ids.set(e.id, e)
    if (!e.unit) this.dirty = true
    return e
  }
  refresh() {
    if (this.dirty) {
      this.nav.reset(this.entities.filter((e) => !e.unit && (e.side >= 0 || (e.k !== 1 && e.k !== 3))))
      this.dirty = false
    }
    this.teams.forEach((t, s) => {
      t.used = 0
      t.cap = 0
      for (const e of this.entities)
        if (e.side === s) {
          t.used += e.d.supply
          if (e.active) t.cap += e.k === 0 ? 16 : e.k === 1 ? 12 : 0
        }
    })
  }
  see(s: number, p: Point) {
    return this.fog[s][index(p)] === 2
  }
  visible(e: Entity) {
    return e.side <= 0 || this.see(0, e)
  }
  vision() {
    for (let s = 0; s < 2; s++) {
      const fog = this.fog[s]
      for (let i = 0; i < fog.length; i++) if (fog[i] === 2) fog[i] = 1
      const reveal = (p: Point, r: number) => {
        for (let z = Math.max(0, Math.floor(p.z - r)); z <= Math.min(127, p.z + r); z++) {
          const w = Math.sqrt(Math.max(0, r * r - (z + 0.5 - p.z) ** 2))
          fog.fill(2, z * N + Math.max(0, Math.floor(p.x - w)), z * N + Math.min(128, Math.ceil(p.x + w)))
        }
      }
      if (this.tick >= 21600 && this.tick % 1800 < 160) fog.fill(2)
      for (const e of this.entities) if (e.side === s || e.owner === s) reveal(e, e.active ? e.d.sight : 5)
      for (const p of this.spikes) if (p.side === s) reveal(p, 16)
      const mem = this.memory[s]
      for (const [id, m] of mem) if (this.see(s, m) && !this.ids.has(id)) mem.delete(id)
      for (const e of this.entities)
        if (e.side === 1 - s && !e.unit && this.see(s, e)) {
          const m = Object.assign(new Entity(e.id, e.side, e.f, e.k, e.x, e.z), {
            hp: e.hp,
            built: e.built,
            hit: this.tick,
          })
          mem.set(e.id, m)
        }
    }
  }
  event(msg: string) {
    this.events.push({ t: this.tick, msg })
  }
  alert(msg: string, p: Point = home[0], alarm = false) {
    if (this.alerts.some((a) => a.msg === msg && this.tick - a.t < (alarm ? 130 : 40))) return
    this.alerts.unshift({ x: p.x, z: p.z, msg, alarm, t: this.tick })
    this.alerts.length = Math.min(10, this.alerts.length)
  }
  effect(p: Point, type: string, f: number, r = 1) {
    if (this.see(0, p)) this.fx.push({ x: p.x, z: p.z, t: this.tick, type, f, r })
  }
  cost(s: number, k: number) {
    const t = this.teams[s]
    return k >= 20 ? upgrade(k, k === 20 ? t.attack : t.armor) : def(s ? 1 - this.human : this.human, k)
  }
  check(s: number, k: number) {
    const t = this.teams[s],
      d = this.cost(s, k)
    if (!d) return 'Invalid blueprint'
    if (
      k >= 20 &&
      ((k === 20 ? t.attack : t.armor) >= 3 ||
        this.entities.some((e) => e.side === s && e.queue.some((q) => q.k === k)))
    )
      return 'Max level or already queued'
    if (k >= 10 && k < 20 && !this.entities.some((e) => e.side === s && e.k === 3 && e.active))
      return 'Requires ' + name(s ? 1 - this.human : this.human, 3)
    if (t.ore < d.ore) return 'Need ' + (d.ore - t.ore) + ' more ore'
    if (t.flux < d.flux) return 'Need ' + (d.flux - t.flux) + ' more flux'
    return ''
  }
  site(s: number, k: number, p: Point) {
    const d = this.cost(s, k)
    if (!d || k < 0 || k > 5) return 'Invalid structure'
    if (k === 5 && !nearest(p, this.entities, (e) => e.side < 0 && e.k === 1, 0.65))
      return 'Place on a violet flux vent'
    if (
      k !== 0 &&
      k !== 5 &&
      !this.entities.some((e) => e.side === s && e.active && (e.k === 0 || e.k === 1) && dist(p, e) <= 16)
    )
      return 'Outside build radius'
    if (!this.see(s, p)) return 'Scout this location first'
    if (
      this.entities.some(
        (e) => !e.unit && !(e.side < 0 && e.k === 1 && k === 5) && dist(p, e) < d.r + e.r + 0.6,
      )
    )
      return 'Site occupied'
    for (let x = -d.r; x <= d.r; x += 0.5)
      for (let z = -d.r; z <= d.r; z += 0.5)
        if (
          x * x + z * z <= d.r * d.r &&
          (terrain[index(pos(x + p.x, z + p.z))] ||
            Math.abs(x + p.x - 64) < 6 ||
            x + p.x < 1 ||
            z + p.z < 1 ||
            x + p.x >= 127 ||
            z + p.z >= 127)
        )
          return 'Uneven terrain'
    return ''
  }
  issue(
    side: number,
    ids: number[],
    op: Order,
    p: Point = home[side],
    target?: number,
    kind?: number,
    append = false,
  ) {
    const c: Input = {
      x: clamp(p.x),
      z: clamp(p.z),
      ids: [...ids],
      op,
      target,
      kind,
      append,
      side,
      tick: this.tick,
      seq: this.seq++,
    }
    return this.apply(c)
  }
  apply(c: Input): boolean {
    const { side: s, op, target, append, kind: k = 0 } = c
    if (
      this.winner >= 0 ||
      !Number.isFinite(c.x + c.z) ||
      c.tick !== this.tick ||
      ![0, 1].includes(s) ||
      c.x < 1 ||
      c.z < 1 ||
      c.x > 127 ||
      c.z > 127
    )
      return false
    const group = c.ids
      .map((id) => this.ids.get(id))
      .filter((e): e is Entity => !!e && e.side === s && e.hp > 0)
    const fail = (msg: string) => {
      if (!s) this.alert(msg)
      return false
    }
    const ok = () => {
      if (!s) {
        this.log.push(c)
        this.flags.add(op)
      }
      return true
    }
    if (op === 'resign') {
      this.winner = 1 - s
      return ok()
    }
    if (!group.length) return false
    const t = this.teams[s],
      e = group[0],
      b = this.ids.get(target ?? -1)
    if (b && b.side === 1 - s && !this.see(s, b)) return false
    const pay = (d: Def, m = -1) => {
      t.ore += Math.floor(m * d.ore)
      t.flux += Math.floor(m * d.flux)
    }
    if (op === 'train') {
      if (!e.active || !(products(e.f, e.k).includes(k) || (e.k === 3 && (k === 20 || k === 21))))
        return false
      if (e.queue.length >= 6) return fail('Queue full')
      const why = this.check(s, k)
      if (why) return fail(why)
      const d = this.cost(s, k)
      pay(d)
      e.queue.push({ k, t: 0, d })
      return ok()
    }
    if (op === 'cancel') {
      if (!e.active) {
        e.hp = 0
        pay(e.d, 0.75)
        this.dirty = true
        return ok()
      }
      if (!e.queue[k]) return false
      pay(e.queue.splice(k, 1)[0].d, 1)
      return ok()
    }
    if (op === 'build') {
      const w = nearest(c, group, (u) => u.k === 6)
      if (!w) return false
      const why = this.site(s, k, c) || this.check(s, k)
      if (why) return fail(why)
      const a = this.spawn(s, k, c)
      a.built = 0.01
      a.hp = Math.ceil(a.d.hp * 0.1)
      pay(a.d)
      if (!append) w.orders = []
      w.orders.push({ x: a.x, z: a.z, op: 'work', target: a.id })
      return ok()
    }
    if (op === 'ability') {
      let used = false
      for (const u of group) {
        if (!u.unit || u.skill > this.tick) continue
        if ((u.k === 8 && !u.f) || (u.k === 12 && u.f)) {
          u.braced = !u.braced
          u.skill = this.tick + 6
        } else {
          if (u.k === 7) {
            if (dist(u, c) > 32) return fail('Outside sensor range')
            this.spikes.push({ ...pos(c.x, c.z), side: s, end: this.tick + 440 })
          }
          if (u.k === 6 && u.f) {
            if (
              !this.entities.some((a) => a.side === s && a.k < 2 && dist(c, a) < 12) ||
              this.nav.cells[index(c)]
            )
              return fail('Choose open ground near a root')
            u.x = c.x
            u.z = c.z
            u.orders = []
          }
          if (u.k === 6 && !u.f) {
            const a = nearest(u, this.entities, (a) => a.side === s && !a.unit && a.hp < a.d.hp, 9)
            if (!a) return fail('No damaged building nearby')
            if (t.flux < 5) return fail('Requires 5 flux')
            t.flux -= 5
            a.hp = Math.min(a.d.hp, a.hp + 60)
          }
          if (u.k === 10 || u.k === 13)
            for (const a of this.entities)
              if (a.unit && a.side === s && dist(a, u) < 8) a.hp = Math.min(a.d.hp, a.hp + 65)
          if (u.k === 12) u.shield = 120
          u.buff = this.tick + (u.k === 12 ? 160 : 120)
          u.skill = this.tick + 360
        }
        this.effect(u, 'pulse', u.f, 3)
        used = true
      }
      return used ? ok() : fail('Ability cooling down')
    }
    let n = 0
    const cols = Math.ceil(Math.sqrt(group.length))
    for (const a of group) {
      if (!a.unit) {
        if (op === 'rally' && [0, 2].includes(a.k)) {
          a.rally = { x: c.x, z: c.z, op: b?.side === -1 && b.k === 0 ? 'mine' : 'march', target }
          n++
        }
        continue
      }
      if (
        op === 'rally' ||
        (op === 'mine' && (!b || b.side !== -1 || b.k !== 0 || a.k !== 6)) ||
        (op === 'attack' && (!b || !(b.side === 1 - s || (b.side === -1 && b.k === 4)) || !a.d.damage)) ||
        (op === 'work' && (!b || b.side !== s || a.k !== 6)) ||
        (op === 'follow' && (!b || b.side !== s || a === b))
      )
        continue
      if (!append || op === 'stop') a.orders = []
      if (op !== 'stop') {
        let p = pos(c.x, c.z)
        if (group.length > 1 && ['march', 'move', 'patrol'].includes(op)) {
          const q = pos(
            clamp(p.x + ((n % cols) - (cols - 1) / 2) * 1.65),
            clamp(p.z + (Math.floor(n / cols) - (Math.ceil(group.length / cols) - 1) / 2) * 1.65),
          )
          if (!this.nav.cells[index(q)]) p = q
        }
        a.orders.push({ ...p, op, target, origin: pos(a.x, a.z) })
      }
      n++
    }
    return n ? ok() : false
  }
  move(e: Entity, p: Point, range: number) {
    const d = dist(e, p)
    if (d <= range) return true
    if (e.braced) return false
    e.goal = p
    let q = p
    if (!e.hover) {
      const count = Math.ceil(d)
      for (let j = 1; j < count; j++) {
        const v = pos(e.x + ((p.x - e.x) * j) / d, e.z + ((p.z - e.z) * j) / d)
        if (this.nav.cells[index(v)] && dist(v, p) > range - 0.25) {
          q = this.nav.step(e, p)
          break
        }
      }
    }
    const l = dist(e, q) || 1
    const speed =
      (e.d.speed / 20) * (e.cool > this.tick ? 0.63 : 1) * (e.k === 8 && e.f && e.buff > this.tick ? 1.7 : 1)
    e.angle = Math.atan2(q.x - e.x, q.z - e.z)
    e.moving = true
    const x = clamp(e.x + ((q.x - e.x) / l) * Math.min(l, speed)),
      z = clamp(e.z + ((q.z - e.z) / l) * Math.min(l, speed))
    if (e.hover || !this.nav.cells[index(pos(x, z))] || this.nav.cells[index(e)]) {
      e.x = x
      e.z = z
    } else if (d < range + 1.1) return true
    else {
      const next = this.nav.step(e, p),
        l = dist(next, e) || 1
      const xx = e.x + ((next.x - e.x) * speed) / l,
        zz = e.z + ((next.z - e.z) * speed) / l
      if (!this.nav.cells[index(pos(xx, zz))]) {
        e.x = xx
        e.z = zz
      } else if (!this.nav.cells[index(pos(xx, e.z))]) e.x = xx
      else if (!this.nav.cells[index(pos(e.x, zz))]) e.z = zz
    }
    return false
  }
  gather(e: Entity, b?: Entity) {
    if (e.cargo) {
      const base = nearest(e, this.entities, (a) => a.side === e.side && !a.k && a.active)
      if (base && this.move(e, base, base.r + e.r + 0.42)) {
        const t = this.teams[e.side]
        t.ore += e.cargo
        t.earned += e.cargo
        e.cargo = 0
        this.effect(e, 'credit', e.f)
        if (!e.side) this.flags.add('delivery')
      }
      return
    }
    if (!b || b.stock <= 0) {
      b = nearest(e, this.entities, (a) => a.side === -1 && !a.k && a.stock > 0, 36)
      if (!b) {
        e.orders.shift()
        return
      }
      e.orders[0] = { op: 'mine', target: b.id, x: b.x, z: b.z }
    }
    if (this.move(e, b, b.r + e.r + 0.33)) {
      e.angle = Math.atan2(b.x - e.x, b.z - e.z)
      if (++e.gather >= 32) {
        e.cargo = Math.min(this.tick >= 21600 ? 14 : 12, b.stock)
        b.stock -= e.cargo
        e.gather = 0
        if (!b.stock) {
          b.hp = 0
          if (!e.side) this.alert('Ore seam depleted', b)
        }
      }
    } else e.gather = 0
  }
  structure(e: Entity) {
    const t = this.teams[e.side]
    if (e.k === 5 && this.tick % 20 === 0) {
      const rate = this.tick >= 21600 && this.tick % 40 === 0 ? 4 : 3
      t.flux += rate
      t.gas += rate
    }
    const q = e.queue[0]
    if (!q) return
    if (q.d.supply && q.d.supply + t.used > t.cap) {
      if (!e.side && this.tick % 120 === 0) this.alert('Supply blocked • Build ' + name(e.f, 1), e)
      return
    }
    if (++q.t < q.d.seconds * 20) return
    e.queue.shift()
    if (q.k >= 20) {
      if (q.k === 20) t.attack++
      else t.armor++
      if (!e.side) {
        this.alert(q.d.role + ' complete', e)
        this.event(q.d.role + ' upgraded')
      }
      return
    }
    const p = e.rally ?? pos(e.x + 4, e.z + (e.side ? -6 : 6))
    let x = e.x,
      z = e.z
    for (let i = 0; i < 32; i++) {
      const ang = Math.atan2(p.x - e.x, p.z - e.z) + i * 0.42
      x = clamp(e.x + Math.sin(ang) * (e.r + q.d.r + 0.6))
      z = clamp(e.z + Math.cos(ang) * (e.r + q.d.r + 0.6))
      if (!this.nav.cells[index(pos(x, z))]) break
    }
    const a = this.spawn(e.side, q.k, pos(x, z))
    t.used += a.d.supply
    t.made++
    if (e.rally) a.orders.push({ ...e.rally, op: a.k === 6 ? e.rally.op : 'march' })
    else if (a.k === 6) a.orders.push({ ...pos(x, z), op: 'mine' })
    if (!e.side) {
      this.alert(a.title + ' ready', e)
      if (q.k >= 8) this.flags.add('troop')
    }
  }
  update(e: Entity) {
    e.old = pos(e.x, e.z)
    e.moving = false
    e.goal = undefined
    e.attacking = 0
    if (!e.active || e.side < 0) return
    if (!e.unit) this.structure(e)
    if (e.f && e.unit && this.tick % 20 === 0 && this.tick - e.hit > 80) e.hp = Math.min(e.d.hp, e.hp + 2)
    if (e.k === 13 && this.tick % 20 === 0)
      for (const a of this.entities)
        if (a.side === e.side && a.unit && dist(a, e) < 7) a.hp = Math.min(a.d.hp, a.hp + 4)
    const o = e.orders[0],
      b = o?.target ? this.ids.get(o.target) : undefined
    if (o?.op === 'mine') {
      this.gather(e, b)
      return
    }
    if (o?.op === 'work') {
      if (!b || b.hp <= 0 || (b.active && b.hp >= b.d.hp)) {
        e.orders.shift()
        if (!e.orders.length) e.orders.push({ ...pos(e.x, e.z), op: 'mine' })
        return
      }
      if (this.move(e, b, b.r + e.r + 0.6)) {
        e.angle = Math.atan2(b.x - e.x, b.z - e.z)
        if (!b.active) {
          b.built = Math.min(1, b.built + 1 / (20 * b.d.seconds))
          b.hp = Math.min(b.d.hp, b.hp + (b.d.hp * 0.9) / (20 * b.d.seconds))
          if (b.active) {
            if (b.k === 0) this.teams[e.side].expanded = this.tick
            if (!e.side) {
              this.alert(b.title + ' complete', b)
              this.event(b.title + ' operational')
              this.flags.add('built' + b.k)
            }
          }
        } else b.hp = Math.min(b.d.hp, b.hp + 1)
      }
      return
    }
    if (e.k === 10 && this.tick - e.lastShot > 19) {
      const hurt = nearest(
        e,
        this.entities,
        (a) => a.side === e.side && a !== e && a.unit && a.hp < a.d.hp,
        e.range,
      )
      if (hurt) {
        hurt.hp = Math.min(hurt.d.hp, hurt.hp + 16)
        this.effect(hurt, 'pulse', e.f)
        e.lastShot = this.tick
      }
    }
    let target: Entity | undefined
    if (o?.op === 'attack') {
      if (!b || b.hp <= 0) {
        e.orders.shift()
        return
      }
      if (b.side >= 0 && !this.see(e.side, b)) {
        e.orders[0] = { op: 'march', x: o.x, z: o.z }
        return
      }
      target = b
    } else if (e.d.damage && o?.op !== 'move' && e.k !== 6) {
      let score = Infinity
      for (const a of this.entities) {
        if (a.side !== 1 - e.side || a.hp <= 0) continue
        const d = dist(e, a) - a.r
        if (
          d >
            e.range +
              (o?.op === 'march' || o?.op === 'patrol' || o?.op === 'follow' ? 4 : e.range < 3 ? 3 : 0) ||
          !this.see(e.side, a) ||
          (e.k === 11 && d < 3)
        )
          continue
        const v = d - (a.d.damage ? 3 : 0) - (a.hover && e.k === 4 ? 6 : 0)
        if (v < score) {
          target = a
          score = v
        }
      }
    }
    if (target) {
      const a = target,
        dd = dist(e, a) - a.r
      e.attacking = a.id
      if (e.k === 11 && dd < 3) {
        if (o?.op === 'attack')
          this.move(e, pos(clamp(e.x + (e.x - a.x) * 4), clamp(e.z + (e.z - a.z) * 4)), 0.5)
        return
      }
      if (dd <= e.range + 0.05) {
        e.angle = Math.atan2(a.x - e.x, a.z - e.z)
        if (
          this.tick - e.lastShot >=
          e.d.period * 20 * (e.buff > this.tick && [9, 11].includes(e.k) ? 0.55 : 1)
        ) {
          e.lastShot = this.tick
          const bonus =
            e.k === 9 && !e.f && a.d.armor >= 2
              ? 19
              : e.k === 8 && !e.f && a.d.armor < 2
                ? 6
                : e.k === 11 && !a.unit
                  ? 44
                  : 0
          this.shots.push({
            a: pos(e.x, e.z),
            b: pos(a.x, a.z),
            target: a.id,
            start: this.tick,
            end: this.tick + (e.k === 11 ? 20 : Math.max(2, Math.ceil(dd * 0.85))),
            f: e.f,
            side: e.side,
            k: e.k,
            amount: (e.d.damage + bonus) * (1 + this.teams[e.side].attack * 0.1),
          })
          this.effect(e, 'fire', e.f, e.r)
        }
        return
      }
      if (e.unit && o?.op !== 'hold') this.move(e, a, e.range + a.r - 0.1)
      return
    }
    if (o && o.op !== 'hold') {
      if (o.op === 'follow') {
        if (b) this.move(e, b, b.r + 2)
        else e.orders.shift()
        return
      }
      if (this.move(e, o, 0.4) || (this.nav.cells[index(o)] && dist(e, o) < 4)) {
        if (o.op === 'patrol' && o.origin) {
          const p = pos(o.x, o.z)
          o.x = o.origin.x
          o.z = o.origin.z
          o.origin = p
        } else e.orders.shift()
      }
    }
  }
  damage(a: Entity, q: Shot, scale: number) {
    if (a.hp <= 0) return
    let n = Math.max(
      1,
      Math.round(
        q.amount *
          scale *
          (a.braced && a.f ? 0.35 : 1) *
          (a.side < 0 ? 1 : 1 - 0.08 * this.teams[a.side].armor) -
          a.d.armor,
      ),
    )
    if (a.shield && a.buff > this.tick) {
      const v = Math.min(a.shield, n)
      a.shield -= v
      n -= v
    }
    a.hp -= n
    a.hit = this.tick
    if (q.k === 9 && q.f) a.cool = this.tick + 30
    if (!a.side) this.alert(a.unit ? 'Units under attack' : 'Base under attack', a, true)
    this.effect(a, 'impact', q.f, a.r)
    if (a.hp <= 0) {
      this.effect(a, 'death', a.f, a.r)
      if (a.side >= 0) {
        this.teams[q.side].kills++
        this.teams[a.side].lost++
        if (a.k === 0 && a.built === 1 && dist(a, home[a.side]) < 0.01) {
          this.winner = q.side
          this.event(a.title + ' destroyed')
        }
      }
    }
  }
  separate() {
    const grid = new Map<number, Entity[]>()
    for (const a of this.entities)
      if (a.unit) {
        const key = Math.floor(a.x / 3) + Math.floor(a.z / 3) * 50
        for (const off of [-51, -50, -49, -1, 0, 1, 49, 50, 51]) {
          const list = grid.get(key + off)
          if (!list) continue
          for (const b of list) {
            const d = dist(a, b),
              r = a.r + b.r + 0.08
            if (d >= r || a.hover !== b.hover) continue
            const amount = ((r - d) * 0.49) / (d || 1)
            const dx = (d ? a.x - b.x : 1) * amount,
              dz = (a.z - b.z) * amount
            this.push(a, dx, dz)
            this.push(b, -dx, -dz)
          }
        }
        if (!grid.has(key)) grid.set(key, [])
        grid.get(key)!.push(a)
        if (!a.hover)
          for (const b of this.entities)
            if (!b.unit && (b.side !== -1 || (b.k !== 1 && b.k !== 3))) {
              const r = a.r + b.r + 0.05
              if (Math.abs(a.x - b.x) > r || Math.abs(a.z - b.z) > r) continue
              const d = dist(a, b)
              if (d < r) {
                a.x = b.x + (d ? (a.x - b.x) / d : 1) * r
                a.z = b.z + (d ? (a.z - b.z) / d : 0) * r
              }
            }
        a.x = clamp(a.x)
        a.z = clamp(a.z)
      }
  }
  push(e: Entity, x: number, z: number) {
    if (e.hover || !this.nav.cells[index(pos(e.x + x, e.z + z))]) {
      e.x += x
      e.z += z
    }
  }
  step() {
    if (this.winner >= 0) return
    this.tick++
    this.refresh()
    if (this.tick % 5 === 0) this.vision()
    if (this.tick % [60, 36, 24][this.level] === 0) brain(this)
    for (const e of this.entities) this.update(e)
    this.separate()
    for (const q of this.shots)
      if (q.end <= this.tick) {
        const a = this.ids.get(q.target)
        if (q.k === 11) {
          for (const b of this.entities)
            if (b.side === 1 - q.side && dist(b, q.b) < 2.6 + b.r) this.damage(b, q, b === a ? 1 : 0.6)
          this.effect(q.b, 'death', q.f, 1)
        }
        if (a && (q.k !== 11 || a.side < 0)) this.damage(a, q, 1)
      }
    for (const e of this.entities) {
      if (e.side === -1 && e.k === 2) {
        let mask = 0
        for (const u of this.entities) if (u.unit && dist(e, u) < 4) mask |= 1 << u.side
        if (mask === 1 || mask === 2) {
          const s = mask - 1
          if (e.owner === s) e.channel = 0
          else {
            if ((s && e.channel > 0) || (!s && e.channel < 0)) e.channel = 0
            e.channel += s ? -1 : 1
            if (Math.abs(e.channel) >= 60) {
              e.owner = s
              e.channel = 0
              this.alert(s ? 'Enemy holds a watch pylon' : 'Watch pylon secured', e)
            }
          }
        } else e.channel = 0
      }
      if (e.side === -1 && e.k === 3) {
        const u = nearest(e, this.entities, (a) => a.unit, 2)
        if (u) {
          this.teams[u.side].ore += 90
          this.teams[u.side].flux += 35
          e.hp = 0
          if (!u.side) this.alert('Salvaged 90 ore + 35 flux', e)
        }
      }
      if (e.hp <= 0) {
        this.ids.delete(e.id)
        if (!e.unit) this.dirty = true
      }
    }
    this.entities = this.entities.filter((e) => e.hp > 0)
    this.shots = this.shots.filter((q) => q.end > this.tick)
    this.spikes = this.spikes.filter((q) => q.end > this.tick)
    this.fx = this.fx.filter((q) => q.t > this.tick - 20)
    if (this.tick % 100 === 0) {
      this.hashes.push(this.hash())
      this.teams.forEach((t, s) => {
        t.army.push(
          this.entities.reduce((v, a) => v + (a.side === s && a.k >= 8 ? a.d.ore + a.d.flux : 0), 0),
        )
        t.income.push(t.earned + t.gas)
      })
    }
    if (this.tick === 21600) this.alert('Surge • Enhanced yields and reveal pulses')
  }
  hash() {
    let h = 123
    for (const e of this.entities)
      for (const n of [e.id, e.k, e.x * 100, e.z * 100, e.hp, e.queue[0]?.t ?? 0, e.stock])
        h = Math.imul(h ^ n, 16777619)
    for (const t of this.teams) h = Math.imul(h ^ t.ore ^ t.flux, 16777619)
    return h >>> 0
  }
}
