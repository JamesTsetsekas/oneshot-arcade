import {
  angle,
  blocked,
  clamp,
  dist,
  guns,
  Kit,
  kits,
  mix,
  Pos,
  ray,
  spawns,
  supports,
  tiers,
  visible,
  walls,
} from './data'
import { path } from './nav'
export const dt = 1 / 60
const names = [
  'Rook',
  'Pixel',
  'Mercury',
  'Nash',
  'Talon',
  'Circuit',
  'Onyx',
  'Flint',
  'Sable',
  'Nomad',
  'Echo',
  'Lumen',
]
export type Rules = { limit: number; seconds: number; skill: number; size: number }
export const defaults: Rules = { limit: 75, seconds: 480, skill: 1, size: 6 }
export type Input = {
  x: number
  z: number
  ads: boolean
  fire: boolean
  sprint: boolean
  crouch: boolean
  press: Set<string>
}
export const idle = (): Input => ({
  x: 0,
  z: 0,
  ads: false,
  fire: false,
  sprint: false,
  crouch: false,
  press: new Set(),
})
export class Unit {
  x = 0
  y = 0
  z = 0
  vx = 0
  vz = 0
  vy = 0
  yaw = 0
  pitch = 0
  height = 1.68
  hp = 100
  shield = 2
  spawnTravel = 0
  dead = 0
  sinceHit = 10
  flash = 0
  kills = 0
  deaths = 0
  assists = 0
  shots = 0
  hits = 0
  best = 0
  streak = 0
  momentum = 0
  ready = [false, false, false]
  selected = 0
  mag = [0, 0]
  reserve = [0, 0]
  slot = 0
  cool = 0
  reload = 0
  duration = 0
  swap = 0
  ads = 0
  sprint = 0
  lower = 0
  fireHeld = false
  semi = false
  kick = 0
  bloom = 0
  step = 0
  mantle = 0
  melee = 0
  throwing = 0
  grenades = [1, 1]
  reveal = 0
  inspect = 0
  target = -1
  reaction = 0
  think = 0
  route: Pos[] = []
  burst = 0
  pause = 0
  roam = 0
  lane = 0
  stuck = 0
  log: { by: number; amount: number; time: number }[] = []
  recap = { by: 0, gun: '', distance: 0, yaw: 0 }
  constructor(
    public id: number,
    public team: number,
    public kit: Kit,
  ) {}
  get name() {
    return this.id === 0 ? 'You' : names[this.id]
  }
  get gunId() {
    return this.slot ? this.kit.side : this.kit.primary
  }
  get gun() {
    return guns[this.gunId]
  }
  get eye() {
    return { x: this.x, y: this.y + this.height, z: this.z }
  }
  get speed() {
    return Math.hypot(this.vx, this.vz)
  }
  get zoom() {
    return !this.slot && this.kit.mod === 1 ? Math.min(40, this.gun.zoom) : this.gun.zoom
  }
  get count() {
    return this.mag[this.slot]
  }
}
type Blast = Pos & { vx: number; vy: number; vz: number; owner: number; time: number; kind: number }
export type Event = { type: string; who: number; at: Pos; to?: Pos; value?: string }
export const direction = (yaw: number, pitch: number) => ({
  x: Math.sin(yaw) * Math.cos(pitch),
  y: Math.sin(pitch),
  z: Math.cos(yaw) * Math.cos(pitch),
})
export const point = (p: Pos, d: Pos, l: number) => ({
  x: p.x + d.x * l,
  y: p.y + d.y * l,
  z: p.z + d.z * l,
})
export function safeSpawn(u: Unit, units: Unit[], rand: () => number) {
  let best = -Infinity,
    pos = { x: 0, y: 0, z: 0 }
  for (const s of spawns) {
    const sign = u.team ? -1 : 1,
      spot = { x: s.x * sign, y: 1.6, z: s.z * sign }
    let score = rand() * 14 - Math.abs(s.x) * 0.24,
      unsafe = false
    for (const other of units) {
      if (other === u || other.dead) continue
      const d = dist(spot, other)
      if (other.team === u.team) {
        if (d < 3) score -= 40
        continue
      }
      score -= Math.max(0, 28 - d)
      if (visible(spot, other.eye)) {
        score -= 30
        if (d < 22) unsafe = true
      }
    }
    if (unsafe) score -= 10000
    if (score > best) {
      best = score
      pos = spot
    }
  }
  return { ...pos, y: 0 }
}
export class Match {
  units: Unit[] = []
  score = [0, 0]
  time = 0
  left: number
  over = false
  overtime = false
  goal: number
  winner = -1
  seed: number
  blasts: Blast[] = []
  events: Event[] = []
  radar = [0, 0]
  uplink = [0, 0]
  ping: Pos | null = null
  pingLife = 0
  feed: { by: number; victim: number; gun: string; time: number }[] = []
  constructor(
    public rules: Rules = defaults,
    public kit: Kit = kits[0],
    seed = 91,
  ) {
    this.left = rules.seconds
    this.goal = rules.limit
    this.seed = seed
    for (let i = 0; i < rules.size * 2; i++) {
      const u = new Unit(
        i,
        i % 2,
        i ? { ...kits[i % 5], primary: [0, 0, 1, 4, 0, 1, 2, 0, 4, 1, 0, 2][i] } : kit,
      )
      this.spawn(u)
      this.units.push(u)
    }
  }
  random = () => {
    this.seed = (Math.imul(this.seed, 1664525) + 1013904223) >>> 0
    return this.seed / 4294967296
  }
  get me() {
    return this.units[0]
  }
  spawn(u: Unit) {
    const fresh = new Unit(u.id, u.team, u.id ? u.kit : this.kit)
    Object.assign(
      u,
      fresh,
      {
        kills: u.kills,
        deaths: u.deaths,
        assists: u.assists,
        best: u.best,
        hits: u.hits,
        shots: u.shots,
      },
      safeSpawn(u, this.units, this.random),
    )
    if (!u.id && !u.deaths) {
      u.x = -5
      u.z = -39
    }
    u.yaw = (u.team ? Math.PI : 0) - Math.atan2(u.x * (u.team ? -1 : 1), 40)
    if (!u.id && !u.deaths) u.yaw = 0.062
    u.mag = [guns[u.kit.primary].cap, guns[u.kit.side].cap]
    u.reserve = u.mag.map((n) => n * 5)
    u.swap = 0.36
    u.lane = [-32, -20, -6, 0, 4, 10, 26, 34][Math.floor(this.random() * 8)]
  }
  emit(type: string, u: Unit, at: Pos = u.eye, to?: Pos, value?: string) {
    this.events.push({ type, who: u.id, at, to, value })
  }
  award(u: Unit, n: number) {
    u.momentum += n
    tiers.forEach((tier, i) => {
      if (u.momentum >= tier && u.momentum - n < tier) {
        u.ready[i] = true
        u.selected = i
        this.emit('ready', u, u.eye, undefined, supports[i])
      }
    })
  }
  damage(u: Unit, v: Unit, amount: number, label: string, head = false, support = false) {
    if (v.dead || v.shield > 0 || u.team === v.team || this.over) return
    const dmg = Math.min(v.hp, Math.round(amount))
    v.hp -= dmg
    v.sinceHit = 0
    v.log = v.log.filter((l) => this.time - l.time < 6)
    v.log.push({ by: u.id, amount: dmg, time: this.time })
    v.recap = {
      by: u.id,
      gun: label,
      distance: Math.round(dist(u, v)),
      yaw: Math.atan2(u.x - v.x, u.z - v.z),
    }
    this.emit('hurt', v, v.eye, u.eye)
    this.emit(v.hp ? 'hit' : 'kill', u, v.eye, undefined, (head ? 'HEADSHOT  ' : '') + v.name)
    if (v.hp) return
    v.dead = 3
    v.deaths++
    v.ready.fill(false)
    v.momentum = v.streak = 0
    u.kills++
    this.score[u.team]++
    if (!support && !u.dead) {
      u.best = Math.max(u.best, ++u.streak)
      this.award(u, 1)
    }
    for (const id of new Set(v.log.map((l) => l.by))) {
      if (id === u.id) continue
      const a = this.units[id]
      a.assists++
      if (!a.dead) this.award(a, 0.5)
      this.emit('assist', a, v.eye, undefined, v.name)
    }
    this.feed.unshift({ by: u.id, victim: v.id, gun: label, time: this.time })
    this.feed.length = Math.min(5, this.feed.length)
    if (this.score[u.team] >= this.goal) this.finish()
  }
  finish() {
    if (this.score[0] === this.score[1] && !this.overtime) {
      this.left = 60
      this.goal = this.score[0] + 5
      this.overtime = true
      return
    }
    this.over = true
    this.winner = this.score[0] === this.score[1] ? -1 : +(this.score[1] > this.score[0])
  }
  get xp() {
    return 100 + this.me.kills * 100 + this.me.assists * 50 + (this.winner === 0 ? 250 : 0)
  }
  shoot(u: Unit) {
    const g = u.gun,
      eye = u.eye
    u.shield = 0
    u.reveal = 1.4
    u.mag[u.slot]--
    u.shots++
    u.cool = Math.max(0, u.cool + dt) - dt + g.cycle
    u.kick = 1
    const cone =
      (g.spread + u.bloom + u.speed * 0.0014) *
      (u.gunId === 3 ? 1 : mix(1, 0.065, u.ads)) *
      (u.height < 1.4 ? 0.78 : 1)
    let hit = false
    for (let i = 0; i < (u.gunId === 3 ? 8 : 1); i++) {
      const a = this.random() * 6.283,
        r = Math.sqrt(this.random()) * cone
      const dir = direction(u.yaw + r * Math.cos(a), u.pitch + r * Math.sin(a))
      let len = ray(eye.x, eye.y, eye.z, dir.x, dir.y, dir.z),
        victim: Unit | undefined,
        zone = 0
      for (const v of this.units) {
        if (v.dead || v.team === u.team) continue
        const dx = v.x - u.x,
          dz = v.z - u.z,
          t = (dx * dir.x + dz * dir.z) / (1 - dir.y * dir.y)
        if (t <= 0 || t >= len) continue
        const off = Math.abs(dx * dir.z - dz * dir.x) / Math.hypot(dir.x, dir.z)
        const h = (eye.y + t * dir.y - v.y) / v.height
        if (h < 0 || h > 1.135 || off > (h > 0.88 ? 0.225 : 0.385)) continue
        zone = h > 0.88 ? 1.7 : h > 0.58 && off < 0.3 ? 1 : h > 0.38 ? 0.86 : 0.72
        victim = v
        len = t
      }
      const end = point(eye, dir, len)
      if (i === 0) this.emit('shot', u, eye, end)
      if (victim) {
        hit = true
        this.damage(
          u,
          victim,
          g.damage * zone * mix(1, 0.54, clamp((len - g.range) / g.range)),
          g.name,
          zone > 1,
        )
      } else if (i === 0 && len < 100) this.emit('impact', u, end)
    }
    if (hit) u.hits++
    u.bloom = Math.min(0.022, u.bloom + 0.003)
    u.pitch = clamp(
      u.pitch + g.kick * (!u.slot && u.kit.mod === 2 ? 1.25 : 1) * (u.id ? 1 : 0.68),
      -1.4,
      1.4,
    )
    u.yaw += (this.random() - 0.5) * g.kick
  }
  reload(u: Unit) {
    if (u.reload || u.swap || u.count === u.gun.cap || !u.reserve[u.slot]) return
    u.reload = u.duration = u.gun.reload + (u.count ? 0 : 0.36)
    this.emit('reload', u)
  }
  deploy(u: Unit) {
    const n = u.selected
    if (!u.ready[n]) return
    if (n === 0) this.radar[u.team] = 9
    if (n === 1) {
      const d = direction(u.yaw, u.pitch),
        p = point(u.eye, d, ray(u.x, u.eye.y, u.z, d.x, d.y, d.z, 42) - 0.45)
      p.y = 0.15
      for (let i = 0; i < 2; i++)
        this.blasts.push({ ...p, owner: u.id, kind: 2, time: 1.65 + i * 0.65, vx: 0, vy: 0, vz: 0 })
    }
    if (n === 2) {
      if (this.uplink[u.team] > 0) return
      this.uplink[u.team] = 20
    }
    u.ready[n] = false
    u.selected = Math.max(0, u.ready.lastIndexOf(true))
    this.emit('support', u, u.eye, undefined, supports[n])
  }
  projectiles() {
    for (const p of this.blasts) {
      const u = this.units[p.owner]
      if (p.kind !== 2) {
        const nx = p.x + p.vx * dt,
          nz = p.z + p.vz * dt
        if (blocked(nx, p.z, p.y, 0.08)) p.vx *= -0.45
        else p.x = nx
        if (blocked(p.x, nz, p.y, 0.08)) p.vz *= -0.45
        else p.z = nz
        p.vy -= 18 * dt
        const floor = (blocked(p.x, p.z, 0, 0.04)?.h || 0) + 0.1
        p.y += p.vy * dt
        if (p.y < floor) {
          p.y = floor
          p.vy *= -0.4
          p.vx *= 0.73
          p.vz *= 0.73
        }
      }
      p.time -= dt
      if (p.time > 0) continue
      this.emit('blast', u, { ...p })
      for (const v of this.units) {
        if (v.dead || v.team === u.team || !visible(p, v.eye)) continue
        const d = Math.hypot(dist(v, p), p.y - v.eye.y)
        if (p.kind === 1) {
          if (d < 13)
            v.flash =
              (1 - d / 14) * 3 * (Math.cos(v.yaw - Math.atan2(p.x - v.x, p.z - v.z)) > 0 ? 1 : 0.45)
        } else if (d < 7)
          this.damage(u, v, Math.min(140, (7 - d) * 33), p.kind ? 'Mortar' : 'Frag', false, p.kind === 2)
      }
    }
    this.blasts = this.blasts.filter((p) => p.time > 0)
  }

  bot(u: Unit) {
    const cmd = idle(),
      skill = this.rules.skill
    u.think -= dt
    u.pause -= dt
    u.roam -= dt
    if (u.think <= 0) {
      u.think = 0.115 + this.random() * 0.045
      let target = -1,
        best = 46
      for (const v of this.units) {
        if (v.dead || v.team === u.team || v.shield > 0 || u.flash > 0.2) continue
        const d = dist(u, v),
          diff = Math.abs(angle(Math.atan2(v.x - u.x, v.z - u.z) - u.yaw))
        if (diff > 1.35 && d > 6 && !(v.reveal && d < 24) && u.sinceHit > 1) continue
        const value = d - (v.id === u.target ? 6 : 0)
        if (value < best && visible(u.eye, v.eye)) {
          target = v.id
          best = value
        }
      }
      if (target !== u.target) {
        u.target = target
        u.reaction = 0.63 - 0.16 * skill + this.random() * 0.28
        u.burst = 0
        if (target < 0) u.route = []
      }
      if (u.count < 6 && target < 0) cmd.press.add('KeyR')
      if (u.ready[0] && u.target < 0) cmd.press.add('Digit4')
      if (target >= 0 && best > 12 && best < 23 && this.random() < 0.035 && u.grenades[0])
        cmd.press.add('KeyG')
    }
    const v = this.units[u.target]
    let move = 0,
      dir = u.yaw
    if (v && !v.dead) {
      u.route = []
      const a = Math.atan2(v.x - u.x, v.z - u.z),
        d = dist(u, v),
        noise = [0.075, 0.044, 0.023][skill]
      const b = Math.atan2(v.eye.y - 0.4 - u.eye.y, d)
      u.reaction -= dt
      u.yaw += clamp(angle(a - u.yaw), -0.088, 0.088)
      u.pitch += clamp(b - u.pitch, -0.05, 0.05)
      dir =
        a + Math.sign(Math.sin(this.time * 2.3 + u.id)) * (u.reload || d < 5 ? 2.45 : d > 25 ? 0.5 : 1.5)
      move = 0.56
      cmd.ads = d > 9
      if (
        u.reaction <= 0 &&
        Math.abs(angle(a - u.yaw)) < 0.13 &&
        u.pause <= 0 &&
        !u.reload &&
        u.flash <= 0.2 &&
        !u.fireHeld &&
        visible(u.eye, v.eye)
      ) {
        cmd.fire = true
        if (u.cool <= 0) {
          u.yaw += (this.random() - 0.5) * noise * 2
          u.pitch += (this.random() - 0.5) * noise * 1.45
          if (++u.burst >= 3 + skill) {
            u.burst = 0
            u.pause = 0.54 - skill * 0.08 + this.random() * 0.45
          }
        }
      }
    } else {
      if (!u.route.length || u.roam <= 0) {
        const lane = u.lane,
          side = u.team ? -1 : 1,
          far = u.z * side < -14
        const goal = { x: lane, z: far ? -6 * side : this.random() * 44 - 22, y: 0 }
        if (!far) u.lane = this.random() * 62 - 31
        u.route = path(u, goal)
        u.roam = 7
      }
      while (u.route.length && dist(u, u.route[u.route.length - 1]) < 0.64) u.route.pop()
      const next = u.route[u.route.length - 1]
      if (next) {
        dir = Math.atan2(next.x - u.x, next.z - u.z)
        move = 1
        u.yaw += clamp(angle(dir - u.yaw), -0.095, 0.095)
        u.pitch *= 0.85
        cmd.sprint = Math.abs(u.z) > 15
        if (u.speed < 0.65) u.stuck += dt
        else u.stuck = 0
        if (u.stuck > 0.42) {
          u.route = []
          u.stuck = 0
          cmd.press.add('Space')
        }
      }
    }
    cmd.x = move * Math.sin(dir - u.yaw)
    cmd.z = move * Math.cos(dir - u.yaw)
    return cmd
  }
  act(u: Unit, c: Input) {
    const key = (k: string) => c.press.has(k)
    u.sinceHit += dt
    if (u.sinceHit > (u.kit.perk === 0 ? 4.2 : 5)) u.hp = Math.min(100, u.hp + 22 * dt)
    for (const k of [
      'shield',
      'swap',
      'reveal',
      'throwing',
      'melee',
      'mantle',
      'lower',
      'flash',
      'inspect',
    ] as const)
      u[k] = Math.max(0, u[k] - dt)
    if (this.uplink[u.team] > 0 && Math.floor(this.uplink[u.team] * 60) % 300 === 0) u.grenades = [1, 1]
    u.kick = Math.max(0, u.kick - dt * 7)
    u.bloom = Math.max(0, u.bloom - dt * 0.042)
    u.cool = Math.max(-dt, u.cool - dt)
    if (key('Digit1') || key('Digit2') || key('switch')) {
      const s = key('switch') ? 1 - u.slot : +key('Digit2')
      if (s !== u.slot) {
        u.slot = s
        u.swap = u.kit.perk === 2 ? 0.19 : 0.32
        u.reload = 0
        u.semi = false
        u.cool = 0.14
        this.emit('swap', u)
      }
    }
    if (key('KeyV') && u.gun.auto) u.semi = !u.semi
    if (key('KeyB') && u.sinceHit > 3) u.inspect = 2
    if (c.fire || c.ads || u.reload || c.sprint || u.sinceHit < 1) u.inspect = 0
    if (key('KeyX')) {
      this.ping = point(u.eye, direction(u.yaw, u.pitch), ray(u.x, u.eye.y, u.z, ...this.vector(u), 60))
      this.pingLife = 6
    }
    if (key('Digit3'))
      for (let i = 1; i <= 3; i++)
        if (u.ready[(u.selected + i) % 3]) {
          u.selected = (u.selected + i) % 3
          break
        }
    if (key('Digit4')) this.deploy(u)
    if (u.reload) {
      u.reload = Math.max(0, u.reload - dt)
      if (u.reload < u.duration * 0.23 && u.reload + dt >= u.duration * 0.23) {
        const add = Math.min(u.reserve[u.slot], u.gun.cap - u.count)
        u.mag[u.slot] += add
        u.reserve[u.slot] -= add
        this.emit('swap', u)
      }
    }
    if (key('KeyR') || (!u.count && u.cool <= 0)) this.reload(u)
    const sprint = c.sprint && c.z > 0 && !c.crouch && !c.ads && !c.fire && !u.reload
    u.sprint = clamp(u.sprint + (sprint ? 1 : -1) * dt * 8)
    if (u.sprint > 0.9) u.lower = 0.19
    u.height = mix(u.height, c.crouch ? 1.15 : 1.68, 0.24)
    u.ads = clamp(
      u.ads +
        ((c.ads && !u.reload && !u.swap && !u.throwing && !u.melee ? 1 : -1) * dt) /
          (u.gun.ads + (!u.slot && u.kit.mod === 1 ? 0.055 : 0)),
    )
    const speed =
      ((c.crouch ? 2.8 : mix(5.2, u.kit.perk === 1 ? 7.65 : 7.1, u.sprint)) *
        mix(1, !u.slot && u.kit.mod === 2 ? 0.82 : 0.64, u.ads)) /
      Math.max(1, Math.hypot(c.x, c.z))
    const co = Math.cos(u.yaw),
      si = Math.sin(u.yaw)
    const acc = (u.y > 0 && u.vy !== 0 ? 9 : 36) * dt
    u.vx += clamp((co * c.x + si * c.z) * speed - u.vx, -acc, acc)
    u.vz += clamp((co * c.z - si * c.x) * speed - u.vz, -acc, acc)
    if (key('Space') && u.vy === 0) {
      const b = blocked(u.x + si * 0.9, u.z + co * 0.9, u.y)
      if (b && b.h <= 1.35 && c.z > 0) {
        u.vy = 7.7
        u.mantle = 0.48
      } else u.vy = 6.05
    }
    const nx = clamp(u.x + u.vx * dt, -37, 37),
      nz = clamp(u.z + u.vz * dt, -46, 46)
    if (!blocked(nx, u.z, u.y)) u.x = nx
    else u.vx = 0
    if (!blocked(u.x, nz, u.y)) u.z = nz
    else u.vz = 0
    const floor = blocked(u.x, u.z)?.h || 0
    u.vy -= 21 * dt
    u.y += u.vy * dt
    if (u.y <= floor) {
      u.y = floor
      u.vy = 0
    }
    const prev = u.step
    u.step += u.speed * dt * 1.85
    if (!u.vy && Math.floor(prev / Math.PI) !== Math.floor(u.step / Math.PI)) this.emit('step', u)
    if (u.shield && (u.spawnTravel += u.speed * dt) >= 5) u.shield = 0
    if (!u.throwing && !u.melee && !u.swap) {
      if (key('KeyF')) {
        u.melee = 0.5
        u.shield = u.reload = 0
        this.emit('swap', u)
        const v = this.units.find(
          (v) =>
            v.team !== u.team &&
            !v.dead &&
            dist(u, v) < 2.45 &&
            Math.abs(angle(Math.atan2(v.x - u.x, v.z - u.z) - u.yaw)) < 0.85 &&
            visible(u.eye, v.eye),
        )
        if (v) this.damage(u, v, 60, 'Melee')
      } else if (key('KeyG') || key('KeyQ')) {
        const kind = +key('KeyQ')
        if (u.grenades[kind]) {
          u.grenades[kind]--
          u.throwing = 0.51
          u.reload = u.shield = 0
          const d = direction(u.yaw, u.pitch + 0.23)
          this.blasts.push({
            ...u.eye,
            owner: u.id,
            kind,
            time: kind ? 1.27 : 1.8,
            vx: d.x * 19,
            vy: d.y * 19,
            vz: d.z * 19,
          })
          this.emit('swap', u)
        }
      } else if (
        c.fire &&
        !u.reload &&
        !u.mantle &&
        !u.lower &&
        u.cool <= 0 &&
        u.count &&
        ((u.gun.auto && !u.semi) || !u.fireHeld)
      )
        this.shoot(u)
    }
    u.fireHeld = c.fire && !u.lower && !u.swap
  }
  vector(u: Unit): [number, number, number] {
    const d = direction(u.yaw, u.pitch)
    return [d.x, d.y, d.z]
  }
  tick(input: Input = idle()) {
    if (this.over) return
    this.time += dt
    this.left -= dt
    this.pingLife -= dt
    for (let i = 0; i < 2; i++) {
      this.radar[i] = Math.max(0, this.radar[i] - dt)
      this.uplink[i] = Math.max(0, this.uplink[i] - dt)
    }
    if (this.left <= 0) this.finish()
    for (const u of this.units) {
      if (this.over) return
      if (u.dead) {
        u.dead -= dt
        if (u.dead <= 0) this.spawn(u)
        continue
      }
      this.act(u, u.id ? this.bot(u) : input)
    }
    this.projectiles()
  }
}
