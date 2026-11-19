import { callings, enemies, makeItem, starter, xpNeeded } from './content.ts'
import type { Calling, Item, Skill, Slot } from './content.ts'
import { clamp, createMap, direction, distance, findPath, lineClear, offset, point, rng, walkable } from './world.ts'
import type { EnemyKind, MapPlan, Point, Zone } from './world.ts'

export const tick = 1 / 30
export type Difficulty = 'Normal' | 'Veteran'
export type Hero = {
  name: string; calling: Calling; visage: number; seed: number; level: number; xp: number; points: number
  gold: number; dust: number; difficulty: Difficulty; complete: boolean; spoken: boolean; waypoint: boolean
  rescued: boolean; shortcut: boolean; inventory: Item[]; equipment: Partial<Record<Slot, Item>>; stash: Item[]
  ranks: Record<string, number>; keys: string[]; belt: number[]; drops: Record<Zone, Loot[]>; cleared: string[]
  explored: Partial<Record<Zone, number>>; serial: number; durability: number; kills: number; huntBest: number | null
}
export type Actor = Point & {
  id: string; kind: EnemyKind; hp: number; max: number; elite: boolean; yaw: number; active: boolean
  phase: number; cycle: number; wait: number; rooted: number; mark: number; flash: number
  attack: Shape | null; moving: boolean
}
export type Shape = { kind: 'circle' | 'lane' | 'fan'; origin: Point; aim: Point; range: number; width: number; tone: string; time: number; duration: number; owner: string }
export type Loot = Point & { id: string; item: Item }
export type Effect = { kind: 'impact' | 'cast' | 'death' | 'gold' | 'heal' | 'move' | 'warn' | 'level' | 'trail' | 'loot'; at: Point; from?: Point; tone: string; label?: string; strong?: boolean }
type Intent = { kind: 'move'; at: Point } | { kind: 'attack' | 'interact'; id: string }
type Cast = { skill: Skill; shape: Shape; grade: number; aim: Point }
type Checkpoint = { zone: Zone; at: Point }

export function newHero(name: string, calling: Calling, visage: number, seed: number): Hero {
  const skills = callings[calling].skills
  return {
    name: name.trim().slice(0, 24) || 'Warden', calling, visage, seed, level: 1, xp: 0, points: 1,
    gold: 0, dust: 0, difficulty: 'Normal', complete: false, spoken: false, waypoint: false, rescued: false, shortcut: false,
    inventory: [], equipment: { weapon: starter(calling) }, stash: [], ranks: { [skills[1].id]: 1 },
    keys: skills.slice(1, 5).map(s => s.id), belt: [4, 3, 2, 2], drops: { refuge: [], march: [], archive: [], sanctum: [] },
    cleared: [], explored: {}, serial: 0, durability: 100, kills: 0, huntBest: null,
  }
}
export function inside(shape: Shape, p: Point) {
  const { origin, aim, range, width } = shape
  const dx = p.x - origin.x, dz = p.z - origin.z
  const along = aim.x * dx + aim.z * dz
  const d = Math.hypot(dx, dz)
  if (shape.kind === 'circle') return d <= range
  if (shape.kind === 'lane') return along >= -.3 && along <= range && Math.abs(dx * aim.z - dz * aim.x) <= width
  return d <= range && (along >= d * width || d < .55)
}
export const isBoss = (kind: EnemyKind) => kind === 'engine' || kind === 'toll'

export class Session {
  hero: Hero
  zone: Zone = 'refuge'
  map: MapPlan
  pos: Point
  previous: Point
  yaw = 0
  actors: Actor[] = []
  effects: Effect[] = []
  notices: string[] = []
  time = 0
  hp = 0
  focus = 0
  heat = 0
  guard = 0
  stance = 0
  cloak = 0
  tonic = 0
  blessing = 0
  evade = 3
  recharge = 0
  dodgeTime = 0
  dodgeDirection = point(0, 1)
  cooldowns: Record<string, number> = {}
  path: Point[] = []
  intent: Intent | null = null
  pending: Cast[] = []
  combo = 0
  attackClock = 0
  lock = 0
  animation = 0
  moving = false
  moved = 0
  target: string | null = null
  dialog: 'intro' | 'forge' | 'victory' | null = null
  death: string | null = null
  echo: (Point & { zone: Zone; gold: number }) | null = null
  channel = 0
  checkpoint: Checkpoint = { zone: 'refuge', at: point(0, 5) }
  origin: Checkpoint | null = null
  hunt = false
  huntStart = 0
  huntRewarded = false
  mapSerial = 0
  constructor(hero: Hero) {
    this.hero = hero
    this.map = createMap('refuge', hero.seed)
    this.pos = { ...this.map.start }
    this.previous = { ...this.pos }
    this.restore(false)
  }
  get kit() { return callings[this.hero.calling] }
  get loot() { return this.hero.drops[this.zone] }
  get veteran() { return this.hero.difficulty === 'Veteran' }
  hasRelic(slot: Slot) { return this.hero.equipment[slot]?.rarity === 'Relic' }
  get boss() { return this.actors.find(a => isBoss(a.kind) && a.active && a.hp > 0) }
  get stats() {
    const s = { power: this.kit.damage + (this.hero.level - 1) * 2.4, life: this.kit.health + (this.hero.level - 1) * 12, armor: this.hero.calling === 'cinder' ? 10 : 4, focus: 100, crit: 6, speed: 0 }
    for (const item of Object.values(this.hero.equipment)) for (const mod of item?.affixes ?? []) s[mod.stat] += mod.value * (.75 + this.hero.durability * .0025)
    s.life *= 1 + this.blessing
    return s
  }
  notify(s: string) { this.notices.push(s) }
  fx(kind: Effect['kind'], at: Point, tone: string, extra: Partial<Effect> = {}) { this.effects.push({ kind, at: { ...at }, tone, ...extra }) }
  restore(refill = true) {
    this.hp = this.stats.life
    this.focus = 75
    this.evade = 3
    if (refill) this.hero.belt = this.hero.belt.map((value, i) => Math.max(value, [4, 3, 2, 2][i]))
  }
  enter(zone: Zone, at?: Point, setCheckpoint = false) {
    this.zone = zone
    this.map = createMap(zone, this.hero.seed)
    this.pos = { ...(at ?? this.map.start) }
    this.previous = { ...this.pos }
    this.actors = this.map.spawns.map((s, i) => this.spawn(s.kind, s, zone + ':' + i, !!s.elite || (this.veteran && !isBoss(s.kind) && i % 5 === 1)))
      .filter(a => !this.hero.cleared.includes(a.id) || (this.hunt && isBoss(a.kind)))
    this.path = []
    this.intent = null
    this.pending = []
    this.channel = 0
    this.target = null
    this.dodgeTime = 0
    this.lock = 0
    this.animation = 0
    this.effects = []
    this.yaw = 0
    this.mapSerial++
    if (setCheckpoint) this.checkpoint = { zone, at: { ...this.pos } }
  }
  private spawn(kind: EnemyKind, at: Point, id: string, elite = false): Actor {
    const max = Math.round(enemies[kind].hp * (elite ? 1.7 : 1) * (this.veteran ? 1.48 : 1))
    return { x: at.x, z: at.z, id, kind, max, hp: max, elite, yaw: Math.PI, active: false, phase: 1, cycle: 0, wait: .4, rooted: 0, mark: 0, flash: 0, attack: null, moving: false }
  }
  getLandmarks() {
    return this.map.landmarks.filter(m => {
      if (m.id === 'smith') return this.hero.rescued
      if (m.id === 'rescue') return !this.hero.rescued
      if (m.id === 'cache') return !this.hero.cleared.includes('cache')
      if (m.id === 'hunt') return this.hero.complete
      if (m.id === 'return') return this.hero.cleared.includes('sanctum:0') && !this.hunt
      return true
    })
  }
  private interactables() {
    return [
      ...this.getLandmarks().map(m => ({ ...m, label: m.name })),
      ...this.loot.map(l => ({ ...l, label: l.item.name })),
      ...(this.echo?.zone === this.zone ? [{ ...this.echo, id: 'echo', label: 'Lost Echo' }] : []),
    ]
  }
  nearest() {
    return this.interactables().filter(a => distance(a, this.pos) < 3.25).sort((a, b) => distance(a, this.pos) - distance(b, this.pos))[0]
  }
  command(intent: Intent | null, announce = true) {
    this.intent = intent
    this.path = []
    this.target = intent?.kind === 'attack' ? intent.id : null
    if (intent) this.channel = 0
    if (intent?.kind === 'move') {
      this.path = findPath(this.map, this.pos, intent.at)
      const at = this.path.at(-1)
      if (announce) this.fx('move', at ?? this.pos, at && distance(at, intent.at) < 1.5 ? '#a9ded2' : '#e69771')
    }
  }
  private navigate(at: Point, stop: number, dt: number) {
    if (distance(this.pos, at) <= stop && lineClear(this.map, this.pos, at)) { this.path = []; return true }
    if (!this.path.length || distance(this.path.at(-1)!, at) > 1.25) this.path = findPath(this.map, this.pos, at)
    this.follow(dt)
    return false
  }
  private follow(dt: number) {
    const at = this.path[0]
    if (!at || this.lock > 0) return
    const d = direction(this.pos, at)
    const speed = this.kit.speed * (1 + this.stats.speed / 100 + (this.cloak > 0 ? .37 : 0))
    const step = Math.min(distance(this.pos, at), speed * dt)
    this.pos = offset(this.pos, d, step)
    this.yaw = Math.atan2(d.x, d.z)
    this.moving = step > .01
    this.moved = Math.min(4, this.moved + step)
    if (distance(this.pos, at) < .06) this.path.shift()
  }
  doEvade(at: Point) {
    if (this.death || this.dialog || this.evade < 1 || this.dodgeTime > 0) return false
    this.dodgeDirection = distance(this.pos, at) > .2 ? direction(this.pos, at) : point(Math.sin(this.yaw), Math.cos(this.yaw))
    this.dodgeTime = .27
    this.evade--
    this.lock = 0
    this.command(null)
    this.channel = 0
    this.fx('trail', this.pos, '#96d8d0', { from: offset(this.pos, this.dodgeDirection, -1.7) })
    return true
  }
  basic(at: Point, target?: Actor) {
    if (this.attackClock > 0 || this.lock > 0 || this.death || this.dialog || this.channel) return false
    const facing = direction(this.pos, at)
    this.yaw = Math.atan2(facing.x, facing.z)
    this.animation = .31
    this.lock = .17
    this.attackClock = this.stance > 0 ? .36 : .49
    this.combo = (this.combo + 1) % 3
    this.cloak = 0
    const ranged = this.hero.calling === 'veil'
    const specRange = this.kit.range
    const shape: Shape = { kind: ranged ? 'lane' : 'fan', origin: this.pos, aim: facing, range: specRange, width: ranged ? .65 : this.combo === 0 ? .22 : .48, tone: '#e5d4a5', time: 0, duration: 0, owner: 'hero' }
    const victims = ranged && target && distance(this.pos, target) <= specRange && lineClear(this.map, this.pos, target) ? [target]
      : this.actors.filter(a => a.hp > 0 && inside(shape, a) && lineClear(this.map, this.pos, a)).sort((a, b) => distance(this.pos, a) - distance(this.pos, b)).slice(0, ranged ? 1 : 4)
    const impact = ranged ? victims[0] ?? offset(this.pos, facing, specRange) : offset(this.pos, facing, 2)
    this.fx(ranged ? 'trail' : 'cast', impact, ranged ? '#d5eddb' : '#e7bb84', { from: this.pos })
    if (victims.length) this.focus = Math.min(this.stats.focus, this.focus + (this.hasRelic('weapon') ? 18 : 13))
    for (const a of victims) {
      if (ranged && this.moved > 1.8) a.mark = Math.min(3, a.mark + 1)
      this.hit(a, this.stats.power * (this.combo === 0 && !ranged ? 1.42 : 1))
    }
    this.moved = 0
    return true
  }
  cast(id: string, at: Point) {
    const skill = this.kit.skills.find(s => s.id === id)
    const grade = id === this.kit.skills[0].id ? (this.hero.ranks[id] ?? 0) + 1 : this.hero.ranks[id] ?? 0
    if (!skill || !grade || this.focus < skill.cost || (this.cooldowns[id] ?? 0) > 0 || this.lock > 0 || this.death || this.dialog || this.channel || this.dodgeTime > 0) return false
    const d = distance(this.pos, at) < .05 ? point(Math.sin(this.yaw), Math.cos(this.yaw)) : direction(this.pos, at)
    const aim = offset(this.pos, d, Math.min(distance(this.pos, at), skill.range))
    this.yaw = Math.atan2(d.x, d.z)
    this.focus -= skill.cost
    this.cooldowns[id] = skill.cooldown
    this.animation = Math.max(.28, skill.windup + .15)
    this.lock = Math.min(.24, skill.windup + .08)
    if (id !== 'moth') this.cloak = 0
    const shape: Shape = { kind: skill.type === 'line' ? 'lane' : skill.type === 'cone' ? 'fan' : 'circle',
      origin: skill.type === 'zone' ? aim : skill.type === 'rush' && id !== 'flask' ? aim : { ...this.pos },
      aim: d, range: skill.type === 'zone' || skill.type === 'rush' ? skill.width : skill.range, width: skill.width,
      tone: skill.color, time: 0, duration: skill.windup, owner: 'hero' }
    if (skill.type !== 'ward') this.fx('warn', shape.origin, skill.color)
    this.pending.push({ skill, shape, grade, aim })
    return true
  }
  private resolveCast(c: Cast) {
    const { skill, shape, grade } = c
    if (skill.id === 'heart') this.stance = 6
    if (skill.id === 'moth') this.cloak = 2.2
    if (skill.id === 'standard' || skill.id === 'bastion') this.guard = skill.id === 'standard' ? 4 : 2.4
    if (skill.type === 'rush') {
      const d = skill.id === 'flask' ? point(-shape.aim.x, -shape.aim.z) : shape.aim
      const old = this.pos
      let steps = Math.floor(distance(this.pos, c.aim) / .25)
      while (steps-- > 0 && walkable(this.map, offset(this.pos, d, .25))) this.pos = offset(this.pos, d, .25)
      this.fx('trail', this.pos, skill.color, { from: old })
      if (skill.id !== 'flask') shape.origin = this.pos
      this.moved = 4
    }
    this.fx('cast', shape.kind === 'circle' ? shape.origin : offset(shape.origin, shape.aim, shape.kind === 'lane' ? shape.range : shape.range * .55), skill.color, { from: shape.origin, strong: true })
    if (skill.type === 'ward') return
    const heat = skill.id === 'brand' ? this.heat : 0
    let hits = 0
    for (const a of this.actors) {
      if (a.hp <= 0 || !inside(shape, a) || !lineClear(this.map, shape.origin, a)) continue
      let extra = heat * .38
      if (skill.id === 'ghost') { extra += a.mark * 13; a.mark = 0 }
      if (skill.id === 'volley' && distance(a, this.pos) < 4) extra += 12
      this.hit(a, skill.damage * (1 + (grade - 1) * .26) + (this.stats.power - this.kit.damage) * .85 + extra)
      if (['chain', 'snare', 'standard', 'bastion'].includes(skill.id)) {
        a.rooted = isBoss(a.kind) ? .14 : skill.id === 'snare' ? 2.1 : .7
        if (!isBoss(a.kind)) a.attack = null
        if (skill.id === 'chain' && !isBoss(a.kind) && a.kind !== 'conduit') {
          const dest = offset(a, direction(a, this.pos), Math.min(3.5, Math.max(0, distance(a, this.pos) - 1.8)))
          if (lineClear(this.map, a, dest)) { a.x = dest.x; a.z = dest.z }
        }
      }
      hits++
    }
    if (hits && heat) this.heat = 0
  }
  private hit(a: Actor, amount: number) {
    if (a.hp <= 0) return
    a.active = true
    const random = rng(this.hero.seed ^ Math.imul(++this.hero.serial, 78271))
    const crit = random() * 100 < this.stats.crit
    const shielded = a.kind === 'engine' && a.phase === 2 && this.actors.some(e => e.kind === 'conduit' && e.hp > 0)
    const floor = a.kind === 'engine' && a.phase === 1 ? Math.ceil(a.max * .53) : shielded ? Math.ceil(a.max * .33) : 0
    const damage = Math.min(a.hp - floor, Math.round(Math.max(1, amount * (crit ? 1.65 : 1) * (shielded ? .1 : 1) * (this.stance > 0 ? 1.25 : 1))))
    a.hp -= damage
    a.flash = .16
    this.fx('impact', a, shielded ? '#baaac4' : crit ? '#ffe1a0' : '#f3e6cd', { label: shielded ? 'WARD · ' + damage : String(damage), strong: crit })
    if (a.hp > 0) return
    a.attack = null
    this.fx('death', a, enemies[a.kind].color, { strong: isBoss(a.kind) })
    if (a.kind === 'conduit') return
    if (!a.id.startsWith('add') && !this.hero.cleared.includes(a.id)) this.hero.cleared.push(a.id)
    this.hero.kills++
    this.awardXP(enemies[a.kind].xp * (a.elite ? 2 : 1))
    const gold = (isBoss(a.kind) ? 55 : a.elite ? 18 : 4) + Math.floor(random() * 7)
    this.hero.gold += gold
    this.fx('gold', a, '#e8c387', { label: '+' + gold })
    if (random() < .25 || a.kind === 'mite') {
      const belt = this.hero.belt
      const index = belt[0] < 4 ? 0 : 1
      if (belt[index] < 5) belt[index]++
    }
    if (isBoss(a.kind) || a.elite || random() < .46) this.drop(a, isBoss(a.kind) ? 2 : a.elite ? 1 : 0)
    if (a.kind === 'toll') this.notify('The toll is paid. Hollow Archive is open.')
    if (a.kind === 'engine') {
      this.hero.complete = true
      this.actors.filter(e => e.id.startsWith('add')).forEach(e => { e.hp = 0; e.attack = null })
      this.drop(offset(a, point(1, 0), 1.55), 3)
      this.notify(this.hunt ? 'Hunt complete. Claim the engine’s spoils.' : 'Covenant fulfilled. Veteran and Target Hunts unlocked.')
      if (this.hunt) {
        const elapsed = this.time - this.huntStart
        this.hero.huntBest = Math.min(elapsed, this.hero.huntBest ?? Infinity)
        this.huntRewarded = true
      }
    }
  }
  awardXP(amount: number) {
    if (this.hero.level >= 20) return
    this.hero.xp += amount
    while (this.hero.level < 20 && this.hero.xp >= xpNeeded(this.hero.level)) {
      this.hero.xp -= xpNeeded(this.hero.level)
      this.hero.level++
      this.hero.points++
      this.hp = Math.min(this.stats.life, this.hp + 38)
      this.focus = Math.min(this.stats.focus, this.focus + 30)
      this.fx('level', this.pos, '#f0ce8c', { label: 'LEVEL ' + this.hero.level, strong: true })
      this.notify('Level ' + this.hero.level + ' · Skill point available [K]')
    }
    if (this.hero.level === 20) this.hero.xp = 0
  }
  private drop(at: Point, minimum: number) {
    const id = 'loot-' + (++this.hero.serial)
    const item = makeItem(rng(this.hero.seed ^ Math.imul(this.hero.serial, 43583)), id, this.hero.level, this.hero.calling, this.veteran, minimum)
    const origin = this.loot.some(l => distance(l, at) < 1) ? offset(at, point(.8, .6), 1.1) : at
    this.loot.push({ id, x: origin.x, z: origin.z, item })
    this.fx('loot', origin, item.rarity === 'Relic' ? '#edaa66' : item.rarity === 'Inscribed' ? '#caa9f1' : '#8bd6c1')
  }

  equip(id: string) {
    const index = this.hero.inventory.findIndex(a => a.id === id)
    if (index < 0) return false
    const item = this.hero.inventory[index]
    const previous = this.hero.equipment[item.slot]
    this.hero.inventory.splice(index, 1, ...(previous ? [previous] : []))
    this.hero.equipment[item.slot] = item
    this.hp = Math.min(this.hp, this.stats.life)
    this.focus = Math.min(this.focus, this.stats.focus)
    this.notify(item.name + ' equipped')
    return true
  }
  stashItem(id: string, deposit: boolean) {
    const from = deposit ? this.hero.inventory : this.hero.stash
    const to = deposit ? this.hero.stash : this.hero.inventory
    const index = from.findIndex(a => a.id === id)
    if (this.zone !== 'refuge' || index < 0 || to.length >= 24) return false
    to.push(from.splice(index, 1)[0])
    return true
  }
  salvage(id: string) {
    const item = this.hero.inventory.find(a => a.id === id)
    if (this.dialog !== 'forge' || !item || item.favorite || item.rarity === 'Relic') return false
    this.hero.inventory = this.hero.inventory.filter(a => a.id !== id)
    this.hero.dust += item.rarity === 'Inscribed' ? 4 : item.rarity === 'Tempered' ? 2 : 1
    this.notify(item.name + ' reclaimed as dust')
    return true
  }
  temper(slot: Slot) {
    const item = this.hero.equipment[slot]
    if (!item || this.dialog !== 'forge' || this.hero.dust < 2 || this.hero.gold < 15) return false
    this.hero.dust -= 2
    this.hero.gold -= 15
    item.affixes[0].value += 3
    this.notify(item.name + ' tempered')
    return true
  }
  repair() {
    if (this.dialog !== 'forge' || this.hero.gold < 10 || this.hero.durability >= 100) return false
    this.hero.gold -= 10
    this.hero.durability = 100
    return true
  }
  train(id: string) {
    const rank = this.hero.ranks[id] ?? 0
    if (!this.kit.skills.some(s => s.id === id) || rank >= 3 || this.hero.points < 1) return false
    this.hero.ranks[id] = rank + 1
    this.hero.points--
    return true
  }
  assign(id: string, index: number) {
    if (!(this.hero.ranks[id] > 0) || !this.kit.skills.slice(1).some(s => s.id === id) || index < 0 || index > 3) return false
    const other = this.hero.keys.indexOf(id)
    if (other >= 0 && other !== index) this.hero.keys[other] = this.hero.keys[index]
    this.hero.keys[index] = id
    return true
  }
  respec() {
    const price = this.hero.level > 8 ? 30 : 0
    if (this.hero.gold < price) return false
    this.hero.gold -= price
    this.hero.points += Object.values(this.hero.ranks).reduce((a, b) => a + b, 0) - 1
    this.hero.ranks = { [this.kit.skills[1].id]: 1 }
    this.hero.keys = this.kit.skills.slice(1, 5).map(s => s.id)
    return true
  }
  potion(index: number) {
    if (!(this.hero.belt[index] > 0) || this.death) return false
    if (index === 0 && this.hp >= this.stats.life - .1 || index === 1 && this.focus >= this.stats.focus - .1) return false
    this.hero.belt[index]--
    if (index === 0) this.hp = Math.min(this.stats.life, this.hp + this.stats.life * (this.hasRelic('coat') ? .73 : .57))
    if (index === 1) this.focus = Math.min(this.stats.focus, this.focus + 53)
    if (index === 2) { this.heat = Math.min(100, this.heat + 25); this.evade = 3 }
    if (index === 3) this.tonic = 14
    this.fx('heal', this.pos, ['#ed8071', '#84ccd1', '#e0d9c6', '#e8c57f'][index], { label: ['MEND', 'FOCUS', 'REFRESH', 'FORTIFY'][index] })
    return true
  }
  townGate() {
    if (this.dialog || this.death) return
    if (this.zone === 'refuge') {
      if (this.origin) {
        this.enter(this.origin.zone, this.origin.at)
        this.origin = null
      } else if (this.hero.waypoint) {
        const at = createMap('march', this.hero.seed).landmarks.find(m => m.id === 'ashway')!
        this.enter('march', offset(at, point(0, -1), 1), true)
      } else this.notify('Attune the Ashway Shrine to travel from here.')
      return
    }
    this.command(null)
    this.channel = 2.1
    this.notify('Opening a town gate…')
  }
  interact(id?: string) {
    if (this.death || this.dialog || this.channel) return false
    const target = id ? this.interactables().find(o => o.id === id) : this.nearest()
    if (!target || distance(target, this.pos) > 3.25) return false
    this.intent = null
    this.path = []
    const found = this.loot.findIndex(l => l.id === target.id)
    if (found >= 0) {
      if (this.hero.inventory.length >= 24) { this.notify('Satchel full. Make room to collect this item.'); return false }
      const [loot] = this.loot.splice(found, 1)
      this.hero.inventory.push(loot.item)
      this.fx('loot', this.pos, '#dfc995', { label: loot.item.name, strong: loot.item.rarity === 'Relic' })
      this.notify(loot.item.name + ' · Collected [I]')
      return true
    }
    if (target.id === 'echo' && this.echo) {
      this.hero.gold += this.echo.gold
      this.blessing = .08
      this.hp = Math.min(this.stats.life, this.hp + 13)
      this.echo = null
      this.notify('Echo reclaimed · +8% maximum health this session')
      return true
    }
    return this.useLandmark(target.id)
  }
  private useLandmark(id: string) {
    const h = this.hero
    switch (id) {
      case 'keeper':
        this.dialog = 'intro'
        if (!h.spoken) { h.spoken = true; this.awardXP(35) }
        break
      case 'hearth': case 'archiveLight': case 'sanctumLight': case 'ashway':
        if (this.actors.some(a => a.active && a.hp > 0 && distance(a, this.pos) < 10)) { this.notify('Clear nearby enemies before resting.'); return false }
        this.restore()
        this.checkpoint = { zone: this.zone, at: { ...this.pos } }
        if (id === 'ashway' && !h.waypoint) { h.waypoint = true; this.awardXP(48) }
        this.fx('heal', this.pos, '#85ddc6', { label: id === 'ashway' ? 'ASHWAY ATTUNED' : 'RESTORED', strong: true })
        this.notify(id === 'ashway' ? 'Ashway attuned · [T] opens a town gate' : 'Restored · Belt resupplied')
        break
      case 'smith': this.dialog = 'forge'; break
      case 'march':
        if (!h.spoken) { this.notify('Speak to Keeper Vey before leaving.'); return false }
        this.enter('march')
        break
      case 'refuge': this.enter('refuge'); this.restore(); break
      case 'cache':
        h.cleared.push('cache')
        this.drop(this.pos, 1)
        h.gold += 22
        h.belt[0] = Math.min(5, h.belt[0] + 2)
        this.notify('Tollhouse cache opened')
        break
      case 'archive':
        if (!h.waypoint || !h.cleared.includes('march:13')) { this.notify('Attune Ashway and defeat the Toll-Keeper.'); return false }
        this.enter('archive', undefined, true)
        break
      case 'marchBack': this.enter('march', point(0, 68)); break
      case 'rescue':
        if (this.actors.some(a => a.hp > 0 && distance(a, this.pos) < 7.5)) { this.notify('Defeat the jailers around Solen.'); return false }
        h.rescued = true
        h.dust += 2
        this.awardXP(95)
        this.notify('Artificer rescued · The forge is open at Ember Refuge.')
        break
      case 'shortcut':
        if (!h.rescued) { this.notify('Solen is still trapped in the archive.'); return false }
        h.shortcut = true
        this.notify('The counterweight opens the sanctum.')
        break
      case 'sanctum':
        if (!h.shortcut) { this.notify('Raise the gate with the counterweight lever.'); return false }
        if (this.actors.some(a => a.elite && a.hp > 0)) { this.notify('Defeat the Archive’s elite guardian.'); return false }
        this.enter('sanctum', undefined, true)
        this.restore()
        break
      case 'archiveBack':
        if (this.hunt) { this.hunt = false; this.enter('refuge'); break }
        this.enter('archive', point(0, 59))
        break
      case 'return':
        this.enter('refuge')
        this.dialog = 'victory'
        this.restore()
        break
      case 'hunt':
        this.hunt = true
        this.huntRewarded = false
        this.huntStart = this.time
        this.enter('sanctum', undefined, true)
        this.restore()
        this.notify('Target Hunt · Defeat the Orison Engine')
        break
      default: return false
    }
    return true
  }
  newExpedition(difficulty: Difficulty) {
    if (difficulty === 'Veteran' && !this.hero.complete) return false
    Object.assign(this.hero, {
      difficulty, seed: (this.hero.seed + 139227) >>> 0, cleared: [], waypoint: false, rescued: false, shortcut: false,
      drops: { refuge: [], march: [], archive: [], sanctum: [] }, explored: {},
    })
    this.echo = null
    this.hunt = false
    this.origin = null
    this.dialog = null
    this.enter('refuge', undefined, true)
    this.restore()
    return true
  }
  damage(raw: number, source: string) {
    if (this.death || this.zone === 'refuge') return
    if (this.cloak > 0) {
      this.cloak = 0
      this.fx('heal', this.pos, '#aadccb', { label: 'VEILED' })
      return
    }
    let n = raw * (1 - this.stats.armor / (72 + raw + this.stats.armor))
    if (this.guard > 0) n *= .54
    if (this.tonic > 0) n *= .76
    if (this.hasRelic('ward') && this.evade === 3) n *= .86
    this.hp = Math.max(0, this.hp - n)
    if (this.channel) { this.channel = 0; this.notify('Town gate interrupted') }
    if (this.hero.calling === 'cinder') this.heat = Math.min(100, this.heat + n * (this.stance > 0 ? 2.4 : 1.5))
    this.fx('impact', this.pos, '#f48371', { label: '−' + Math.round(n), strong: n > 22 })
    if (this.hp > 0) return
    this.death = source
    this.hero.durability = Math.max(0, this.hero.durability - 5)
    this.blessing = 0
    const gold = this.echo ? this.echo.gold : Math.floor(this.hero.gold * .10)
    if (!this.echo) this.hero.gold -= gold
    this.echo = { ...this.pos, zone: this.zone, gold }
    this.command(null)
  }
  respawn() {
    if (!this.death) return
    this.death = null
    this.enter(this.checkpoint.zone, this.checkpoint.at)
    this.restore()
    this.notify('Recover your Echo where you fell.')
  }
  activeShapes() {
    return [...this.pending.map(c => c.shape).filter(s => s.range > 0), ...this.actors.flatMap(a => a.attack ? [a.attack] : [])]
  }
  private enemyAttack(a: Actor) {
    const spec = enemies[a.kind]
    const aim = direction(a, this.pos)
    let kind = spec.pattern
    let origin: Point = point(a.x, a.z)
    let radius = spec.range + .8
    let width = .45
    let windup = spec.windup
    let tone = a.kind === 'censer' || a.kind === 'scribe' ? '#d754a4' : '#fc7045'
    if (kind === 'circle' && spec.range > 5) { origin = { ...this.pos }; radius = 2.9 }
    if (kind === 'lane') { radius += 4; width = .83 }
    if (a.kind === 'toll' && a.cycle % 3 === 1) { kind = 'circle'; radius = 5.7; windup = 1.17 }
    if (a.kind === 'toll' && a.cycle % 3 === 2) { kind = 'lane'; radius = 11; width = 1.5 }
    if (a.kind === 'engine') {
      if (a.phase === 2 || a.cycle % 3 === 1) {
        kind = 'circle'; origin = { ...this.pos }; radius = a.phase === 3 ? 5.1 : 4.1; tone = '#d75fad'
      } else if (a.cycle % 3 === 2) {
        kind = 'circle'; radius = a.phase === 3 ? 9.8 : 8.5; tone = '#fc7547'
      } else { kind = 'lane'; radius = 31; width = a.phase === 3 ? 2.25 : 1.62 }
      windup = a.phase === 3 ? 1.02 : 1.25
    }
    if (a.elite) { tone = this.veteran && a.cycle % 2 === 1 ? '#82baef' : '#f1a454'; radius += .55 }
    if (this.veteran) windup *= .88
    a.cycle++
    a.attack = { kind, origin, aim, range: radius, width, tone, time: 0, duration: windup, owner: a.id }
    a.yaw = Math.atan2(aim.x, aim.z)
    this.fx('warn', origin, tone, { strong: isBoss(a.kind) })
  }
  private updateAI(dt: number) {
    let attacking = this.actors.filter(a => a.attack && !isBoss(a.kind)).length
    for (const a of this.actors) {
      if (a.hp <= 0 || a.kind === 'conduit') continue
      const spec = enemies[a.kind]
      a.flash = Math.max(0, a.flash - dt)
      a.wait -= dt
      a.rooted -= dt
      a.moving = false
      const d = distance(a, this.pos)
      if (d < (isBoss(a.kind) ? 14 : 9.2) && lineClear(this.map, a, this.pos)) a.active = true
      if (!a.active) continue
      if (a.kind === 'engine') {
        if (a.phase === 1 && a.hp / a.max <= .68) {
          a.phase = 2
          a.attack = null
          a.wait = 1.5
          for (const [x, z] of [[-6, 22], [6, 22], [0, 28]]) {
            this.actors.push(this.spawn('conduit', point(x, z), 'conduit-' + x))
            this.fx('cast', point(x, z), '#dba8ed', { strong: true })
          }
          this.notify('STARLOCK · Break the three conduits.')
        } else if (a.phase === 2 && !this.actors.some(e => e.kind === 'conduit' && e.hp > 0)) {
          a.phase = 3
          a.wait = 1.4
          this.fx('cast', a, '#8ee0d4', { strong: true })
          this.notify('FRACTURE · The Engine’s ward is broken.')
        }
      }
      if (a.attack) {
        a.attack.time += dt
        if (a.attack.time < a.attack.duration) continue
        const shape = a.attack
        if (inside(shape, this.pos)) this.damage(spec.damage * (this.veteran ? 1.32 : 1) * (a.elite ? 1.26 : 1), spec.name)
        this.fx('cast', shape.kind === 'circle' ? shape.origin : offset(shape.origin, shape.aim, shape.kind === 'lane' ? shape.range : shape.range * .55), shape.tone, { from: shape.origin, strong: isBoss(a.kind) })
        if (a.kind === 'toll' && a.cycle % 4 === 2 || a.kind === 'engine' && a.phase !== 2 && a.cycle % (this.veteran ? 3 : 4) === 2) {
          const kind = a.kind === 'engine' ? 'scribe' : 'mite'
          if (this.actors.filter(e => e.id.startsWith('add') && e.hp > 0).length < 2) {
            const p = point(clamp(a.x + (a.cycle % 3 === 2 ? 3.5 : -3.5), -this.map.span + .8, this.map.span - .8), clamp(a.z + 2, 1, this.map.end - 1))
            if (walkable(this.map, p)) this.actors.push(this.spawn(kind, p, 'add-' + a.kind + '-' + a.cycle))
          }
        }
        a.attack = null
        a.wait = spec.recover * (a.phase === 3 || this.veteran ? .74 : 1)
        if (!isBoss(a.kind)) attacking--
        if (this.death) return
        continue
      }
      if (a.rooted > 0) continue
      if (d < spec.range + (a.kind === 'engine' ? 3 : 0) && a.wait <= 0 && (isBoss(a.kind) || attacking < 3)) {
        this.enemyAttack(a)
        if (!isBoss(a.kind)) attacking++
        continue
      }
      const retreat = spec.range > 6 && d < 3.7
      if ((!retreat && d < spec.range * .82) || !spec.speed) continue
      let aim = direction(a, this.pos)
      if (retreat) aim = point(-aim.x, -aim.z)
      for (const other of this.actors) {
        if (other === a || other.hp <= 0 || distance(other, a) > 1.22) continue
        const spread = direction(other, a)
        aim = point(aim.x + spread.x * .54, aim.z + spread.z * .54)
      }
      const step = dt * spec.speed * (this.veteran ? 1.16 : 1)
      const candidates = [aim, point(aim.z, -aim.x), point(-aim.z, aim.x)]
      const at = candidates.map(v => offset(a, v, step)).find(next => walkable(this.map, next))
      if (at) {
        a.moving = true
        a.x = at.x; a.z = at.z
        a.yaw = Math.atan2(aim.x, aim.z)
      }
    }
  }
  update(dt = tick) {
    if (this.dialog || this.death) return
    this.time += dt
    this.previous = { ...this.pos }
    this.moving = false
    this.lock = Math.max(0, this.lock - dt)
    this.attackClock = Math.max(0, this.attackClock - dt)
    this.animation = Math.max(0, this.animation - dt)
    this.guard -= dt
    this.stance -= dt
    this.cloak -= dt
    this.tonic -= dt
    if (this.evade < 3) {
      this.recharge += dt
      if (this.recharge >= (this.hasRelic('boots') ? 2.15 : 2.8)) { this.evade++; this.recharge = 0 }
    }
    for (const id in this.cooldowns) this.cooldowns[id] = Math.max(0, this.cooldowns[id] - dt)
    this.focus = Math.min(this.stats.focus, this.focus + dt * (this.zone === 'refuge' ? 11 : this.hasRelic('charm') ? 4.3 : 2.3))
    if (this.channel > 0) {
      this.channel -= dt
      if (this.channel <= 0) {
        if (!this.hunt) this.origin = { at: this.pos, zone: this.zone }
        if (this.huntRewarded) { this.hunt = false; this.huntRewarded = false; this.origin = null }
        if (!this.hunt) {
          this.enter('refuge')
          this.restore()
          return
        }
        this.notify('The Engine seals the hunt. Use the archive gate to leave.')
      }
    }
    if (this.dodgeTime > 0) {
      this.dodgeTime -= dt
      const at = offset(this.pos, this.dodgeDirection, dt * 16.5)
      if (walkable(this.map, at)) this.pos = at
      this.yaw = Math.atan2(this.dodgeDirection.x, this.dodgeDirection.z)
      this.moving = true
      this.moved = 4
    } else if (!this.channel && this.intent) {
      const intent = this.intent
      if (intent.kind === 'move') {
        this.follow(dt)
        if (!this.path.length) this.intent = null
      } else if (intent.kind === 'attack') {
        const a = this.actors.find(o => o.id === intent.id && o.hp > 0)
        if (!a) this.command(null)
        else if (this.navigate(a, this.kit.range * .95, dt)) this.basic(a, a)
      } else {
        const at = this.interactables().find(o => o.id === intent.id)
        if (!at) this.command(null)
        else if (this.navigate(at, 2.2, dt)) { this.command(null); this.interact(intent.id) }
      }
    }
    for (const c of this.pending) c.shape.time += dt
    for (const c of this.pending.filter(c => c.shape.time >= c.shape.duration)) this.resolveCast(c)
    this.pending = this.pending.filter(c => c.shape.time < c.shape.duration)
    if (this.zone !== 'refuge') this.updateAI(dt)
    this.hero.explored[this.zone] = Math.max(this.hero.explored[this.zone] ?? 0, Math.min(this.map.end, this.pos.z + 10))
  }
}
