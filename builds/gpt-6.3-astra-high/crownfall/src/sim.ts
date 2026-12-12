import {
  type Point,
  pos,
  dist,
  clamp,
  along,
  laneZ,
  home,
  brush,
  points,
  heroes,
  items,
  build,
} from './data'
export const dt = 1 / 30
type Kind =
  | 'hero'
  | 'guard'
  | 'bolt'
  | 'siege'
  | 'vanguard'
  | 'tower'
  | 'core'
  | 'seal'
  | 'engine'
  | 'ward'
  | 'camp'
  | 'catalyst'
  | 'boss'
export class Unit {
  x = 0
  z = 0
  hp = 0
  max = 0
  mp = 300
  atk = 0
  ap = 0
  armor = 0
  speed = 0
  rate = 1
  range = 0
  radius = 0.5
  level = 1
  xp = 0
  gold = 400
  earned = 400
  cs = 0
  kills = 0
  deaths = 0
  assists = 0
  damage = 0
  objectives = 0
  wards = 0
  ranks = [1, 1, 1, 0]
  cd = [0, 0, 0, 0, 0, 0]
  bag: number[] = []
  talents = [0, 1]
  charges = 2
  refill = 0
  casts = 0
  recalls = 0
  dead = 0
  target?: Unit
  focus?: Unit
  dest?: Point
  attackMove = false
  hold = false
  recall = 0
  angle = 0
  hit = 0
  swing = 0
  cool = 0
  slow = 0
  stun = 0
  silence = 0
  shield = 0
  shieldTime = 0
  haste = 0
  fury = 0
  charge = 0
  combat = 0
  aggro = 0
  ramp = 0
  retreat = false
  last = new Map<Unit, number>()
  notes = new Map<Unit, number>()
  life = 90
  constructor(
    public id: number,
    public kind: Kind,
    public team: number,
    public lane: number,
    public origin: Point,
    public hero = 0,
  ) {
    Object.assign(this, origin)
    this.angle = (team * Math.PI) / 2
  }
  get alive() {
    return this.hp > 0
  }
  get building() {
    return ['tower', 'seal', 'core', 'engine'].includes(this.kind)
  }
  get creep() {
    return this.team !== 0 && !this.building && this.kind !== 'hero' && this.kind !== 'ward'
  }
  get name() {
    return this.kind === 'hero'
      ? heroes[this.hero].name
      : {
          tower: 'Tower',
          core: 'Core Tower',
          engine: 'Crown Engine',
          seal: 'Seal',
          camp: 'Mossback',
          catalyst: this.z < 0 ? 'Gale Catalyst' : 'Forge Catalyst',
          boss: 'Aether Colossus',
          ward: 'Ward',
          guard: 'Guard',
          bolt: 'Bolt',
          siege: 'Siege',
          vanguard: 'Vanguard',
        }[this.kind]
  }
  get points() {
    return Math.max(
      0,
      Math.min(11, this.level + 2) + (this.level >= 11 ? 1 : 0) - this.ranks.reduce((a, b) => a + b, 0),
    )
  }
  get need() {
    return 120 + this.level * 41
  }
}
export type Event = {
  kind: string
  p: Point
  to?: Point
  color: string
  size: number
  dur: number
  text?: string
  team?: number
}
export type Zone = {
  owner: Unit
  kind: string
  p: Point
  end: Point
  r: number
  delay: number
  time: number
  power: number
  index: number
}
export type Missile = {
  owner: Unit
  target?: Unit
  p: Point
  end: Point
  speed: number
  power: number
  r: number
  hit: Set<Unit>
  skill: boolean
}
type Buff = { gale: number; forge: number; boss: number }
export class Match {
  tick = 0
  time = 0
  next = 0
  units: Unit[] = []
  roster: Unit[] = []
  structures: Unit[] = []
  player: Unit
  missiles: Missile[] = []
  zones: Zone[] = []
  winner = 0
  wave = 0
  botPlayer = false
  buffs: Record<number, Buff> = { 1: { gale: 0, forge: 0, boss: 0 }, '-1': { gale: 0, forge: 0, boss: 0 } }
  events: (e: Event) => void = () => {}
  undo?: { id: number; gold: number; hp: number }
  constructor(pick = 1, talents = [0, 1]) {
    for (const t of points) {
      this.spawn('engine', t, 0, pos(-43 * t, 0), 2350, 0, 0, 0, 2.4)
      for (const l of points) {
        this.spawn('core', t, l, pos(-38 * t, 4 * l), 1100, 117, 8.2, 0, 1.35)
        for (const d of [12, 26, 32])
          this.spawn(
            d === 32 ? 'seal' : 'tower',
            t,
            l,
            pos(-d * t, laneZ(-d * t, l)),
            d === 32 ? 740 : 1250,
            d === 32 ? 0 : 119,
            8.3,
            0,
            1.32,
          )
        this.spawn('camp', 0, l, pos(21 * t, l * 5), 670, 33, 2.1, 2.9, 1)
      }
    }
    for (const l of points) this.spawn('catalyst', 0, l, pos(0, 23 * l), 1600, 60, 3, 3, 1.5).dead = 55
    this.spawn('boss', 0, 0, pos(0, 0), 4700, 112, 4, 2, 2).dead = 150
    const picks = [pick, ...[0, 4, 1, 3, 2, 5].filter((i) => i !== pick).slice(0, 2)]
    for (const t of [1, -1])
      for (let i = 0; i < 3; i++) {
        const h = t === 1 ? picks[i] : [3, 2, 5, 0, 1, 4].filter((j) => !picks.includes(j))[i]
        const u = this.spawn(
          'hero',
          t,
          i === 1 ? 1 : -1,
          pos(-48 * t, (i - 1) * 2),
          heroes[h].hp,
          heroes[h].atk,
          heroes[h].range,
          5.7,
          0.72,
          h,
        )
        this.stats(u)
        this.roster.push(u)
      }
    this.player = this.roster[0]
    this.player.talents = [...talents]
    for (const u of this.units) if (u.dead) u.hp = 0
  }
  spawn(
    k: Kind,
    t: number,
    l: number,
    p: Point,
    hp: number,
    atk: number,
    range: number,
    speed: number,
    r = 0.5,
    h = 0,
  ) {
    const u = new Unit(this.next++, k, t, l, p, h)
    Object.assign(u, { hp, max: hp, atk, range, speed, radius: r })
    this.units.push(u)
    if (u.building) this.structures.push(u)
    return u
  }
  stats(u: Unit) {
    const h = heroes[u.hero],
      lvl = u.level - 1
    Object.assign(u, {
      max: h.hp + lvl * 84,
      atk: h.atk + lvl * 6,
      armor: 17 + lvl * 2,
      ap: lvl * 6,
      rate: 1 + lvl * 0.035,
      speed: 5.7,
    })
    for (const id of u.bag) {
      const g = items[id]
      u.max += g.hp || 0
      u.atk += g.ad || 0
      u.ap += g.ap || 0
      u.armor += g.armor || 0
      u.rate += g.as || 0
      u.speed += g.speed || 0
    }
    u.hp = Math.min(u.max, u.hp)
  }
  shop(u: Unit) {
    return dist(u, home(u.team)) <= 6 && u.alive
  }
  buy(u: Unit, id: number) {
    const it = items[id]
    if (!it || !this.shop(u) || u.gold < it.cost || u.bag.length >= 6 || u.bag.includes(id)) return false
    if (u === this.player) this.undo = { id, gold: u.gold, hp: u.hp }
    u.gold -= it.cost
    u.bag.push(id)
    this.stats(u)
    u.hp += it.hp || 0
    this.fx('buy', u, '#ffdc73', 1)
    return true
  }
  undoBuy() {
    const u = this.player,
      a = this.undo
    if (!a || !this.shop(u) || u.gold !== a.gold - items[a.id].cost || u.bag.at(-1) !== a.id) return false
    u.bag.pop()
    this.stats(u)
    u.hp = a.hp
    u.gold = a.gold
    this.undo = undefined
    return true
  }
  sell(i: number) {
    const u = this.player
    if (!this.shop(u) || !items[u.bag[i]]) return
    this.undo = undefined
    u.gold += Math.floor(items[u.bag.splice(i, 1)[0]].cost * 0.65)
    this.stats(u)
  }
  rank(u: Unit, i: number) {
    if (i < 0 || i > 3 || !u.points || u.ranks[i] >= 4 || (i === 3 && u.level < 6 + 5 * u.ranks[i]))
      return false
    u.ranks[i]++
    return true
  }
  reward(u: Unit, g: number, xp = 0) {
    u.gold += g
    u.earned += g
    u.xp += xp
    if (u === this.player && g > 8) this.fx('text', u, '#ffda67', 1, undefined, '+' + g + ' g')
    while (u.level < 12 && u.xp >= u.need) {
      u.xp -= u.need
      u.level++
      this.stats(u)
      u.hp += 84
      this.fx('level', u, '#ffe575', 2.2)
    }
  }
  fx(
    kind: string,
    p: Point,
    color: string,
    size: number,
    to?: Point,
    label?: string,
    dur = 0.45,
    team?: number,
  ) {
    this.events({ kind, p: pos(p.x, p.z), color, size, to: to && pos(to.x, to.z), text: label, dur, team })
  }
  say(t: string, team: number) {
    this.fx('feed', this.player, '', 1, undefined, t, 4, team)
  }
  open(u: Unit) {
    const same = this.structures.filter((v) => v.alive && v.team === u.team)
    if (u.kind === 'core' || u.kind === 'engine')
      return (
        same.filter((v) => v.kind === 'seal').length < 2 &&
        (u.kind !== 'engine' || !same.some((v) => v.kind === 'core'))
      )
    return !same.some((v) => v.kind === 'tower' && u.lane === v.lane && Math.abs(v.x) < Math.abs(u.x))
  }
  objective(team: number, lane: number, p: Point) {
    return this.closest(
      p,
      (v) =>
        v.team === -team &&
        v.building &&
        this.open(v) &&
        (v.kind === 'core' || v.kind === 'engine' || v.lane === lane),
      200,
    )!
  }
  visible(v: Unit, t: number) {
    if (v.team === t || v.building || !v.team) return true
    const b = brush(v)
    return this.units.some(
      (a) =>
        a.team === t &&
        a.alive &&
        dist(a, v) < (a.creep ? 8 : a.kind === 'ward' ? 12 : 13) &&
        (b < 0 || v.aggro > 0 || a.kind === 'ward' || brush(a) === b || dist(a, v) < 2),
    )
  }
  closest(p: Point, fn: (v: Unit) => boolean, r: number) {
    let best: Unit | undefined
    for (const v of this.units) {
      if (!v.alive) continue
      const d = dist(p, v)
      if (d <= r && fn(v)) {
        r = d
        best = v
      }
    }
    return best
  }
  waveSpawn() {
    this.wave++
    for (const team of points)
      for (const l of points) {
        const powered = this.structures.some(
          (v) => v.kind === 'seal' && v.lane === l && v.team === -team && !v.alive,
        )
        const list: Kind[] = ['guard', 'guard', 'guard', 'bolt', 'bolt', 'bolt']
        if (this.wave % 3 === 0) list.push('siege')
        if (powered) list.push('vanguard')
        for (const [i, k] of list.entries()) {
          const heavy = i >= 6,
            x = -team * (36 + Math.floor(i / 3) * 1.8),
            z = laneZ(x, l) + ((i % 3) - 1) * 1.35
          this.spawn(
            k,
            team,
            l,
            pos(x, z),
            (heavy ? 650 : k === 'guard' ? 280 : 195) + this.wave * 12,
            (heavy ? 59 : k === 'guard' ? 24 : 32) + this.wave * 2,
            k === 'guard' ? 1.45 : 5.6,
            4.25,
            heavy ? 0.83 : 0.49,
          )
        }
      }
  }
  move(u: Unit, p: Point) {
    if (!u.alive || u.stun) return
    this.stop(u)
    u.dest = this.bound(p)
    u.hold = false
  }
  bound(p: Point) {
    const x = clamp(p.x, -53, 53)
    return pos(
      x,
      clamp(p.z, -27 + Math.max(0, Math.abs(x) - 36) * 0.85, 27 - Math.max(0, Math.abs(x) - 36) * 0.85),
    )
  }
  stop(u: Unit) {
    u.recall = 0
    u.focus = u.dest = u.target = undefined
    u.attackMove = false
    u.hold = true
  }
  recall(u: Unit) {
    if (!u.alive || u.stun || this.shop(u) || u.recall) return
    this.stop(u)
    u.recall = this.buffs[u.team].boss > 0 ? 3.5 : 7
    this.fx('recall', u, '#80edff', 2)
  }
  ward(u: Unit, p: Point) {
    if (!u.alive || u.charges <= 0 || u.stun) return false
    const a = this.bound(along(u, p, Math.min(dist(u, p), 7)))
    this.spawn('ward', u.team, 0, a, 135, 0, 0, 0, 0.45)
    u.wards++
    u.charges--
    this.fx('ward', a, '#40e7ea', 2)
    return true
  }
  collapse(u: Unit, k: Unit) {
    u.hp = 0
    u.recall = 0
    this.fx('death', u, u.team === 1 ? '#68e9ff' : '#ff9c66', u.building ? 4 : 1.5)
    if (u.kind === 'engine') {
      this.winner = k.team
      return
    }
    if (u.kind === 'hero') {
      u.dead = 6 + u.level * 1.15
      u.deaths++
      this.stop(u)
      if (k.kind === 'hero') k.kills++
      for (const [a, t] of u.last)
        if (this.time - t < 8 && a !== k) {
          a.assists++
          this.reward(a, 75, 55)
        }
      u.last.clear()
      this.say(k.name + '  ›  ' + u.name, k.team)
    }
    if (u.building) this.say((u.team === 1 ? 'Allied ' : 'Enemy ') + u.name + ' fell', k.team)
    const merit = u.kind === 'boss' || u.kind === 'catalyst'
    if (!u.team) {
      u.dead = u.kind === 'camp' ? 50 : 125
      if (merit) {
        const buff = u.kind === 'boss' ? 'boss' : u.origin.z < 0 ? 'gale' : 'forge'
        this.buffs[k.team][buff] = buff === 'boss' ? 95 : 120
        this.say((k.team === 1 ? 'Allies' : 'Rivals') + ' claimed ' + u.name, k.team)
      }
    }
    if (!k.team) return
    const near = this.roster.filter((a) => a.team === k.team && a.alive && dist(a, u) < 14)
    if (merit || u.building)
      for (const a of this.roster) if (a.team === k.team) this.reward(a, merit ? 165 : 105, 65)
    if (k.kind === 'hero') {
      if (u.creep || !u.team) k.cs++
      if (u.building || merit) k.objectives++
      this.reward(k, u.kind === 'hero' ? 235 : !u.team ? 115 : u.creep ? 39 : 20)
    }
    for (const a of near)
      this.reward(a, 0, (u.kind === 'hero' ? 190 : u.creep ? 52 : 95) / Math.pow(near.length, 0.65))
  }
  hit(u: Unit, k: Unit, n: number, spell = false) {
    if (!u.alive || this.winner || u.team === k.team) return
    if (u.building) {
      if (!this.open(u)) return
      if (!this.units.some((a) => a.team === k.team && a.creep && dist(a, u) < 10)) n *= 0.15
      if (this.buffs[k.team]?.forge) n *= 1.3
    }
    if (k.kind === 'hero') {
      if (u.kind === 'hero') {
        u.last.set(k, this.time)
        k.aggro = 2.5
      }
      if (spell && k.hero === 4) {
        const count = (u.notes.get(k) || 0) + 1
        u.notes.set(k, count % 3)
        if (count === 3) n += 80
      }
      if (!spell && k.hero === 3 && !u.building) k.hp = Math.min(k.max, k.hp + n * 0.12)
    }
    if (u.kind === 'hero') {
      if (k.building || k.kind === 'hero') u.recall = 0
      if (u === this.player) this.undo = undefined
    }
    if (!u.team && dist(u, u.origin) < 7) u.target = k
    n = Math.round(
      (n * 100) / (100 + u.armor + (u.kind === 'hero' && u.hero === 0 && u.charge >= 3 ? 25 : 0)),
    )
    if (k.kind === 'hero') k.damage += Math.min(n, u.hp)
    if (k === this.player || (u === this.player && n >= 40))
      this.fx(
        'text',
        u,
        k === this.player ? (spell ? '#d6adff' : '#fff0ba') : '#ff8974',
        1,
        undefined,
        '' + n,
      )
    const absorbed = Math.min(n, u.shield)
    u.shield -= absorbed
    u.hp -= n - absorbed
    u.hit = 0.15
    u.combat = 3
    if (u.hp <= 0) this.collapse(u, k)
  }
  shield(u: Unit, n: number, k: Unit) {
    u.shield = Math.max(n, u.shield)
    u.shieldTime = 4
    if (k.hero === 2) u.hp = Math.min(u.max, u.hp + n * 0.2)
    this.fx('shield', u, '#5bfaff', 1.6)
  }
  valid(u: Unit, v: Unit) {
    return v.alive && v.team !== u.team && !v.building && v.kind !== 'ward'
  }
  cast(u: Unit, i: number, p: Point) {
    if (i < 0 || i > 5 || !u.alive || u.stun || u.silence || u.cd[i] > 0) return false
    const d = dist(u, p),
      h = heroes[u.hero],
      c = h.color
    if (i > 3) {
      const t = u.talents[i - 4]
      if (t === 5) {
        const a = this.closest(u, (v) => !v.team, 6)
        if (!a) return false
        this.hit(a, u, 700, true)
      }
      if (t === 0) Object.assign(u, this.bound(along(u, p, Math.min(5, d))))
      if (t === 1) u.hp = Math.min(u.max, u.hp + u.max * 0.3)
      if (t === 2) u.haste = 6
      if (t === 3) this.shield(u, u.max * 0.4, u)
      if (t === 4) u.fury = 5
      u.cd[i] = t === 5 ? 20 : 39
      u.recall = 0
      this.fx('spell', u, t === 1 ? '#72ffab' : '#fff398', 2.5)
      return true
    }
    const s = h.skills[i],
      cost = i === 3 ? 80 : 32
    if (!u.ranks[i] || u.mp < cost) return false
    u.casts++
    u.mp -= cost
    u.cd[i] = s.cd * (1 - 0.07 * (u.ranks[i] - 1))
    u.recall = 0
    u.swing = 0.25
    const from = pos(u.x, u.z),
      to = this.bound(along(u, p, Math.min(d, s.range))),
      end = along(u, p, s.range),
      r = s.radius
    const n =
      s.power * (1 + 0.23 * (u.ranks[i] - 1)) + u.ap * (s.kind === 'field' ? 0.22 : 0.73) + u.atk * 0.23
    if (d > 0.05) u.angle = Math.atan2(p.x - u.x, p.z - u.z)
    this.fx('cast', u, c, 1)
    const area = (kind: string, a: Point, b: Point, radius: number, t: number, power = n) =>
      this.zones.push({ kind, p: a, end: b, r: radius, delay: t, time: t, owner: u, index: i, power })
    switch (s.kind) {
      case 'shield':
        this.shield(u, n, u)
        if (r) for (const a of this.units) if (this.valid(u, a) && dist(a, u) < r) a.slow = 2
        break
      case 'aid':
        for (const a of this.roster)
          if (a.team === u.team && a.alive && dist(a, u) < r) {
            this.shield(a, n, u)
            a.haste = 3
          }
        break
      case 'bolt':
        this.missiles.push({ owner: u, p: from, end, speed: 23, power: n, r, hit: new Set(), skill: true })
        break
      case 'dash':
        Object.assign(u, to)
        u.dest = undefined
        this.fx('line', from, c, 1.4, to)
        for (const a of this.units)
          if (this.valid(u, a) && segment(a, from, to) < r) this.hit(a, u, n, true)
        if (u.hero === 1)
          for (const a of this.roster) if (a.team === u.team && segment(a, from, to) < 3) a.haste = 2
        if (u.hero === 0 || (i === 1 && u.hero === 5)) this.shield(u, 140, u)
        if (u.hero === 3) u.fury = 4
        break
      case 'cone':
        area('cone', from, end, r, 0.15)
        if (u.hero === 3) area('cone', from, end, r, 0.48)
        break
      case 'beam':
        area('beam', from, end, r, i === 3 ? 0.72 : 0.25)
        break
      case 'field':
        for (let j = 0; j < 7; j++) area('field', to, to, r, 0.25 + j * 0.65, n)
        break
      case 'rings':
        for (let j = 0; j < 3; j++)
          area(j === 2 ? 'stun' : 'bomb', to, to, r * (0.65 + 0.175 * j), 0.6 + j * 0.55)
        break
      default:
        area(s.kind, to, to, r, i === 3 ? 0.72 : 0.58)
    }
    return true
  }
  effects() {
    this.zones = this.zones.filter((a) => {
      a.time -= dt
      if (a.time > 0) return true
      const { owner: u, kind, p, end, r, power } = a,
        c = heroes[u.hero].color
      if (kind === 'leap' && u.alive) Object.assign(u, p)
      const line = kind === 'beam' || kind === 'cone'
      this.fx(line ? 'line' : 'spell', p, c, r, end)
      for (const v of this.units) {
        if (!v.alive || v.building) continue
        if ((line ? segment(v, p, end) : dist(v, p)) > r + v.radius * 0.4) continue
        if (v.team === u.team) {
          if (u.hero === 2 && line) this.shield(v, power * 0.75, u)
          continue
        }
        if (kind === 'cone' && (v.x - p.x) * (end.x - p.x) + (v.z - p.z) * (end.z - p.z) < 0) continue
        if (kind === 'cone' && u.hero === 5 && v.kind === 'ward') {
          v.hp = 0
          continue
        }
        if (kind === 'field' || kind === 'cone' || kind === 'bomb') v.slow = 1.6
        if (kind === 'stun' || kind === 'leap' || (line && u.hero === 2)) v.stun = 1.15
        if (line && u.hero === 4) v.silence = 1.45
        this.hit(v, u, power, true)
      }
      return false
    })
    this.missiles = this.missiles.filter((m) => {
      const end = m.target || m.end,
        d = dist(m.p, end),
        q = along(m.p, end, Math.min(d, m.speed * dt))
      if (m.target) {
        if (!m.target.alive) return false
        if (d <= m.speed * dt + 0.25) {
          this.hit(m.target, m.owner, m.power)
          return false
        }
      } else
        for (const v of this.units)
          if (this.valid(m.owner, v) && !m.hit.has(v) && segment(v, m.p, q) < m.r + v.radius * 0.5) {
            this.hit(v, m.owner, m.power, true)
            m.hit.add(v)
            if (m.owner.hero === 1 && m.hit.size === 1) {
              const other = this.closest(v, (a) => this.valid(m.owner, a) && a !== v, 4.5)
              if (other) {
                this.hit(other, m.owner, m.power * 0.6, true)
                this.fx('line', v, '#ffce69', 0.4, other)
              }
            }
          }
      m.p = q
      return d > m.speed * dt
    })
  }
  walk(u: Unit, p: Point, speed = u.speed) {
    const d = dist(p, u)
    if (d < 0.06) return
    const move = Math.min(
      d,
      speed * dt * (u.slow ? 0.57 : u.haste ? 1.5 : this.buffs[u.team]?.gale && !u.combat ? 1.2 : 1),
    )
    if (u.kind === 'hero' && u.hero === 1) u.charge = Math.min(12, u.charge + move)
    u.angle = Math.atan2(p.x - u.x, p.z - u.z)
    Object.assign(u, this.bound(along(u, p, move)))
  }
  attack(u: Unit, v: Unit) {
    if (u.cool > 0) return
    u.angle = Math.atan2(v.x - u.x, v.z - u.z)
    u.swing = 0.27
    u.cool = (u.building ? 1.13 : u.creep ? 1.24 : 0.98) / (u.rate * (u.fury ? 2 : 1))
    let n = u.atk
    if (u.kind === 'hero' && ((u.hero === 1 && u.charge >= 12) || (u.hero === 5 && u.charge))) {
      n *= u.hero === 1 ? 1.5 : 1.65
      u.charge = 0
      this.fx('spell', v, heroes[u.hero].color, 1.2)
    }
    if (u.creep && this.buffs[u.team].boss) n *= 1.7
    if (u.building) {
      if (v.kind === 'hero') {
        n *= 1 + u.ramp * 0.24
        u.ramp = Math.min(4, u.ramp + 1)
      } else u.ramp = 0
    }
    if (u.range < 3) {
      this.hit(v, u, n)
      this.fx('slash', v, u.team === 1 ? '#a7f8ff' : '#ffb483', u.creep ? 0.72 : 1.3)
    } else
      this.missiles.push({
        owner: u,
        p: pos(u.x, u.z),
        end: v,
        target: v,
        speed: u.building ? 17 : 21,
        power: n,
        r: 0.2,
        hit: new Set(),
        skill: false,
      })
  }
  inRange(u: Unit, v: Unit) {
    return dist(u, v) <= u.range + v.radius
  }
  enemy(u: Unit, v: Unit) {
    return v.team === -u.team && (!v.building || this.open(v)) && this.visible(v, u.team)
  }
  tower(u: Unit) {
    if (!u.atk) return
    if ((this.tick + u.id) % 5 === 0) {
      const last = u.target
      const a = this.closest(
        u,
        (v) => v.team === -u.team && v.kind === 'hero' && v.aggro > 0 && this.visible(v, u.team),
        u.range,
      )
      u.target =
        a ||
        (last?.alive && dist(last, u) < u.range && this.visible(last, u.team) ? last : undefined) ||
        this.closest(u, (v) => v.team === -u.team && v.creep, u.range) ||
        this.closest(u, (v) => v.team === -u.team && v.kind === 'hero' && this.visible(v, u.team), u.range)
      if (u.target !== last) u.ramp = 0
    }
    if (u.target?.alive && dist(u, u.target) <= u.range) this.attack(u, u.target)
  }
  lane(u: Unit) {
    if ((this.tick + u.id) % 7 === 0 || !u.target?.alive) {
      if (this.tick % 5 === u.id % 5 || u.target) {
        u.target =
          this.closest(
            u,
            (v) => v.team === -u.team && v.kind === 'hero' && v.aggro > 0 && this.visible(v, u.team),
            5.8,
          ) || this.closest(u, (v) => this.enemy(u, v), 7.2)
      }
    }
    const v = u.target
    if (v?.alive) {
      if (this.inRange(u, v)) this.attack(u, v)
      else this.walk(u, v)
      return
    }
    this.advance(u)
  }
  advance(u: Unit) {
    const v = this.objective(u.team, u.lane, u)
    if (!v) return
    if ((v.x - u.x) * u.team < 0) {
      this.walk(u, v)
      return
    }
    if (v.kind === 'core' || v.kind === 'engine') {
      if (dist(v, u) < 14 || u.team * u.x > 29) this.walk(u, v)
      else this.walk(u, pos(u.x + u.team * 3, laneZ(u.x + u.team * 3, u.lane)))
    } else if (dist(v, u) < 9) this.walk(u, v)
    else {
      const x = u.x + u.team * 3
      this.walk(u, pos(x, laneZ(x, u.lane) + ((u.id % 3) - 1) * 0.84))
    }
  }
  bot(u: Unit) {
    if ((this.tick + u.id) % 8 === 0) {
      if (u.points) {
        for (const i of [3, 0, 2, 1]) if (this.rank(u, i)) break
      }
      if (this.shop(u)) {
        for (const i of build(u.hero)) this.buy(u, i)
        if (u.hp > 0.9 * u.max) u.retreat = false
      }
      if (u.hp < u.max * 0.27) u.retreat = true
      if (u.retreat) {
        u.target = undefined
        if (
          !this.shop(u) &&
          !u.combat &&
          !this.closest(u, (v) => v.team === -u.team && this.visible(v, u.team), 9)
        )
          this.recall(u)
        else if (!u.cd[5] && u.hp < 0.4 * u.max) this.cast(u, 5, u)
        return
      }
      const ally = this.closest(u, (v) => v.team === u.team && v.creep, 12)
      const threat = this.closest(
        u,
        (v) => v.team === -u.team && v.building && v.atk > 0 && (!v.target?.creep || v.target.hp < 80),
        10,
      )
      const enemy = this.closest(
        u,
        (v) => v.team === -u.team && v.kind === 'hero' && this.visible(v, u.team),
        8.6,
      )
      const mob = this.closest(u, (v) => v.creep && v.team === -u.team && v.hp <= u.atk, 7)
      u.target = mob || enemy || this.closest(u, (v) => this.enemy(u, v), 9)
      if (!u.target && ally && Math.abs(u.x) < 6 && this.time > 55)
        u.target = this.closest(u, (v) => v.kind === 'catalyst', 10)
      u.dest = undefined
      if (threat && (!ally || dist(ally, threat) > 8)) {
        u.dest = pos(threat.x - 11 * u.team, laneZ(threat.x - 11 * u.team, u.lane))
        u.target = undefined
      } else if (u.target && !u.target.building) {
        const v = u.target
        for (const i of [3, 0, 2, 1]) {
          const s = heroes[u.hero].skills[i]
          if ((i === 3 && v.creep) || dist(v, u) > (s.range || 7) || (s.kind === 'dash' && dist(u, v) < 3))
            continue
          if (this.cast(u, i, v)) break
        }
      }
      if (
        u.charges &&
        Math.abs(u.x) < 10 &&
        !this.closest(u, (v) => v.team === u.team && v.kind === 'ward', 10)
      )
        this.ward(u, pos(u.x, 9 * u.lane))
    }
    if (u.recall) return
    if (u.retreat) {
      this.walk(u, home(u.team))
      return
    }
    if (u.dest) {
      this.walk(u, u.dest)
      return
    }
    if (u.target?.alive) {
      if (this.inRange(u, u.target)) this.attack(u, u.target)
      else this.walk(u, u.target)
    } else this.advance(u)
  }
  human(u: Unit) {
    if (u.focus && (!u.focus.alive || !this.visible(u.focus, u.team))) u.focus = undefined
    if (u.dest && dist(u.dest, u) < 0.15) {
      u.dest = undefined
      u.attackMove = false
    }
    if (u.dest && !u.attackMove) {
      this.walk(u, u.dest)
      return
    }
    u.target =
      u.focus ||
      this.closest(u, (v) => this.enemy(u, v) && v.kind === 'hero' && this.inRange(u, v), u.range + 1) ||
      this.closest(u, (v) => this.enemy(u, v) && this.inRange(u, v), u.range + 2.5)
    if (u.target) {
      if (this.inRange(u, u.target)) this.attack(u, u.target)
      else if (u.focus) this.walk(u, u.target)
    } else if (u.dest) this.walk(u, u.dest)
  }
  step() {
    if (this.winner) return
    if (this.tick % 600 === 0) this.waveSpawn()
    this.tick++
    this.time = this.tick * dt
    for (const b of Object.values(this.buffs))
      for (const k of ['boss', 'gale', 'forge'] as const) b[k] = Math.max(0, b[k] - dt)
    this.effects()
    for (const u of this.units) {
      if (!u.alive) {
        if (u.dead && (u.dead -= dt) <= 0) {
          u.dead = 0
          u.hp = u.max
          u.mp = 300
          u.retreat = false
          u.hold = false
          u.target = undefined
          u.shield = u.stun = u.slow = u.silence = 0
          Object.assign(u, u.origin)
          if (!u.team && u.kind !== 'camp') this.say(u.name + ' has risen', 0)
        }
        continue
      }
      for (const k of [
        'cool',
        'hit',
        'swing',
        'aggro',
        'combat',
        'slow',
        'stun',
        'silence',
        'haste',
        'fury',
        'shieldTime',
      ] as const)
        if (u[k]) u[k] = Math.max(0, u[k] - dt)
      if (!u.shieldTime) u.shield = 0
      if (u.kind === 'ward') {
        if ((u.life -= dt) <= 0) u.hp = 0
        continue
      }
      if (u.building) {
        this.tower(u)
        continue
      }
      if (u.stun) continue
      if (u.creep) {
        this.lane(u)
        continue
      }
      if (!u.team) {
        if (u.target && (!u.target.alive || dist(u.origin, u.target) > 9)) u.target = undefined
        if (u.target) {
          if (this.inRange(u, u.target)) this.attack(u, u.target)
          else this.walk(u, u.target)
        } else {
          this.walk(u, u.origin)
          u.hp = Math.min(u.max, u.hp + dt * u.max * 0.08)
        }
        continue
      }
      u.cd = u.cd.map((v) => Math.max(0, v - dt))
      if (u.hero === 0)
        u.charge = this.closest(u, (v) => v.team === -u.team && v.kind === 'hero', 6) ? u.charge + dt : 0
      if (u.hero === 5 && brush(u) >= 0) u.charge = 1
      if (u.charges < 2 && (u.refill += dt) >= 40) {
        u.charges++
        u.refill = 0
      }
      if (this.tick % 30 === 0) this.reward(u, 5, 4)
      const base = this.shop(u)
      if (!base && u === this.player) this.undo = undefined
      u.hp = Math.min(u.max, u.hp + dt * (base ? u.max * 0.33 : u.combat ? 1 : 6))
      u.mp = Math.min(300, u.mp + dt * (base ? 120 : 8))
      if (u.recall) {
        u.recall = Math.max(0, u.recall - dt)
        if (!u.recall) {
          u.recalls++
          Object.assign(u, home(u.team))
          u.hold = false
          this.fx('spell', u, '#5cfeff', 3)
        }
        continue
      }
      if (u !== this.player || this.botPlayer) this.bot(u)
      else this.human(u)
    }
    const movers = this.units.filter((a) => a.alive && !a.building && a.kind !== 'ward')
    for (let i = 0; i < movers.length; i++)
      for (let j = 0; j < i; j++) {
        const a = movers[i],
          b = movers[j],
          min = a.radius + b.radius
        if (Math.abs(a.x - b.x) > min || Math.abs(a.z - b.z) > min) continue
        const d = dist(a, b)
        if (d >= min) continue
        const m = (min - d) * 0.18,
          dx = d ? ((a.x - b.x) * m) / d : m,
          dz = d ? ((a.z - b.z) * m) / d : 0
        if (!a.recall) {
          a.x += dx
          a.z += dz
        }
        if (!b.recall) {
          b.x -= dx
          b.z -= dz
        }
      }
    this.units = this.units.filter((u) => u.alive || u.building || u.kind === 'hero' || !u.team)
  }
}
export function segment(p: Point, a: Point, b: Point) {
  const x = b.x - a.x,
    z = b.z - a.z,
    t = clamp(((p.x - a.x) * x + (p.z - a.z) * z) / (x * x + z * z || 1), 0, 1)
  return Math.hypot(p.x - a.x - x * t, p.z - a.z - z * t)
}
