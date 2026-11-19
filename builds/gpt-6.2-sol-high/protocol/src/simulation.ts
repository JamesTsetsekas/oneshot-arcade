import { EQUIPMENT, RECOIL, RULES, TICK, WEAPONS, type Item, type WeaponId } from './content.ts'
import { blocked, boxRay, canSee, direction, distance, findPath, SITES, SPAWNS, vaultAt, wallRay, type Point, type Side, type Vec } from './map.ts'

export type Phase = 'buy' | 'action' | 'armed' | 'recap' | 'result'
export type Input = {
  forward: number; strafe: number; yaw: number; pitch: number
  fire?: boolean; press?: boolean; reload?: boolean; interact?: boolean; walk?: boolean
  crouch?: boolean; jump?: boolean; ready?: boolean; throw?: boolean; select?: 1 | 2; drop?: boolean
}
export type Weapon = { id: WeaponId; magazine: number; reserve: number }
export type Agent = Vec & {
  id: number; name: string; team: Side; side: Side; yaw: number; pitch: number; hp: number; armor: number
  cash: number; kills: number; deaths: number; plants: number; defuses: number
  primary?: Weapon; pistol: Weapon; slot: 1 | 2; veil: boolean; kit: boolean; crouch: number; vy: number
  vx: number; vz: number; reload: number; nextShot: number; lastShot: number; shotCount: number
  kick: number; steps: number; landing: number; bot: Brain; receipts: Receipt[]
}
type Receipt = { item: Item; cost: number; undo: () => void }
type Brain = {
  lane: number; goal?: Point; path: Point[]; cursor: number
  enemy?: number; noticeAt: number; planAt: number; attentionAt: number; sidestep: number
}
export type Cue =
  | { kind: 'shot'; source: number; from: Vec; to: Vec; weapon: WeaponId; hit: boolean; head: boolean }
  | { kind: 'down'; source: number; target: number; weapon: WeaponId; head: boolean }
  | { kind: 'step' | 'reload' | 'bloom' | 'beep'; source: number; at: Vec }
  | { kind: 'arm' | 'defuse' | 'burst'; at: Vec }
export type RoundLog = { round: number; winner: Side; side: Side; reason: string; economy: [number, number] }
export type Smoke = Point & { y: number; life: number; radius: number }
export type Spike = { carrier?: number; position?: Point; site?: string; pickupAt: number }
type Toss = Vec & { vx: number; vy: number; vz: number; fuse: number; source: number }
type Drop = Point & { weapon: Weapon; pickupAt: number }

export const emptyInput = (yaw = 0, pitch = 0): Input => ({ forward: 0, strafe: 0, yaw, pitch })
export const equip = (actor: Agent) => actor.slot === 1 && actor.primary ? actor.primary : actor.pistol
export const eye = (actor: Agent): Vec => ({ x: actor.x, y: actor.y + 1.65 - .47 * actor.crouch, z: actor.z })
export const foe = (side: Side): Side => side === 0 ? 1 : 0
const clamp = (x: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, x))
const approach = (x: number, target: number, delta: number) => x + clamp(target - x, -delta, delta)
const weapon = (id: WeaponId): Weapon => ({ id, magazine: WEAPONS[id].mag, reserve: WEAPONS[id].reserve })
const names = ['You', 'Vale', 'Morrow', 'Wren', 'Slate', 'Ibis', 'Rime', 'Kepler', 'Voss', 'Hale']
const laneTargets = [{ x: -20, z: 8 }, { x: 0, z: 5 }, { x: 19, z: 8 }]

export function lineInSmoke(from: Vec, to: Vec, smoke: Smoke) {
  const dx = to.x - from.x
  const dy = to.y - from.y
  const dz = to.z - from.z
  const length = dx * dx + dy * dy + dz * dz
  const t = length ? clamp(((smoke.x - from.x) * dx + (smoke.y - from.y) * dy + (smoke.z - from.z) * dz) / length, 0, 1) : 0
  return Math.hypot(from.x + dx * t - smoke.x, from.y + dy * t - smoke.y, from.z + dz * t - smoke.z) < smoke.radius
}

export class Match {
  agents: Agent[] = []
  phase: Phase = 'buy'
  time = 0
  left = RULES.buy
  round = 0
  score: [number, number] = [0, 0]
  streak: [number, number] = [0, 0]
  log: RoundLog[] = []
  spike: Spike = { pickupAt: 0 }
  action?: { type: 'arm' | 'defuse'; actor: number; progress: number; duration: number }
  smoke: Smoke[] = []
  tosses: Toss[] = []
  drops: Drop[] = []
  cues: Cue[] = []
  nextBeep = 0
  seed: number
  difficulty: 'standard' | 'relaxed'
  constructor(seed = 18742, difficulty: 'standard' | 'relaxed' = 'standard') {
    this.seed = seed >>> 0
    this.difficulty = difficulty
    for (let id = 0; id < 10; id++) {
      const team: Side = id < 5 ? 0 : 1
      this.agents.push({
        id, name: names[id], team, side: team, x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, yaw: 0, pitch: 0, hp: 0,
        armor: 0, kit: false, veil: false, cash: RULES.startingMoney, kills: 0, deaths: 0, plants: 0, defuses: 0,
        pistol: weapon('vela'), slot: 2, crouch: 0, nextShot: 0, lastShot: -100, shotCount: 0,
        reload: 0, kick: 0, steps: 0, landing: 0, receipts: [],
        bot: { lane: 0, path: [], cursor: 0, noticeAt: 0, planAt: 0, attentionAt: 0, sidestep: 1 },
      })
    }
    this.beginRound()
  }

  get player() { return this.agents[0] }
  get attackTeam(): Side { return this.round > RULES.swapAfter ? 1 : 0 }

  random() {
    this.seed = (Math.imul(this.seed, 1664525) + 1013904223) >>> 0
    return this.seed / 4294967296
  }

  beginRound() {
    this.round++
    this.phase = 'buy'
    this.left = RULES.buy
    this.smoke = []
    this.tosses = []
    this.drops = []
    this.action = undefined
    const swap = this.round === RULES.swapAfter + 1
    if (swap) this.streak = [0, 0]
    const offset = [0, -4, 4, -8, 8]
    const carrier = this.agents.find(actor => actor.team === this.attackTeam)!
    this.spike = { carrier: carrier.id, pickupAt: this.time }
    const plan = this.round % 2 === 1 ? 0 : 2
    for (const actor of this.agents) {
      if (actor.hp <= 0 || swap) {
        actor.primary = undefined
        actor.pistol = weapon('vela')
        actor.armor = 0
        actor.veil = false
        actor.kit = false
      }
      if (swap) actor.cash = RULES.startingMoney
      actor.side = actor.team === this.attackTeam ? 0 : 1
      actor.x = offset[actor.id % 5]
      actor.z = SPAWNS[actor.side].z + (actor.id % 2)
      actor.y = actor.vx = actor.vy = actor.vz = actor.crouch = actor.steps = actor.kick = actor.landing = 0
      actor.yaw = actor.side === 0 ? 0 : Math.PI
      actor.pitch = 0
      actor.hp = 100
      actor.nextShot = actor.reload = actor.shotCount = 0
      actor.lastShot = -100
      actor.slot = actor.primary ? 1 : 2
      actor.receipts = []
      const slot = actor.id % 5
      const lane = actor.side === 0 ? [plan, plan, 2 - plan, 1, plan][slot] : [1, 0, 2, 0, 2][slot]
      actor.bot = { lane, path: [], cursor: 0, noticeAt: 0, planAt: 0, attentionAt: 0, sidestep: this.random() < .5 ? -1 : 1 }
    }
    for (const actor of this.agents.slice(1)) {
      if (!actor.primary) this.buy(actor, actor.cash >= 3500 ? 'aster' : 'kite')
      if (actor.cash >= 650 && actor.armor < 40) this.buy(actor, 'vest')
      if (actor.side === 1 && actor.id % 2 === 0) this.buy(actor, 'kit')
    }
  }

  buy(actor: Agent, item: Item) {
    if (this.phase !== 'buy' || actor.hp <= 0 || distance(actor, SPAWNS[actor.side]) > 16) return false
    const spec = item in WEAPONS ? WEAPONS[item as WeaponId] : EQUIPMENT[item as keyof typeof EQUIPMENT]
    if (!spec || spec.cost === 0 || actor.cash < spec.cost || actor.receipts.some(entry => entry.item === item)) return false
    let undo: () => void
    if (item === 'vest') {
      if (actor.armor === 100) return false
      const before = actor.armor
      actor.armor = 100
      undo = () => { actor.armor = before }
    } else if (item === 'kit') {
      if (actor.side !== 1 || actor.kit) return false
      actor.kit = true
      undo = () => { actor.kit = false }
    } else if (item === 'veil') {
      if (actor.veil) return false
      actor.veil = true
      undo = () => { actor.veil = false }
    } else {
      if (actor.receipts.some(entry => entry.item in WEAPONS) || actor.primary?.id === item) return false
      const before = actor.primary
      actor.primary = weapon(item)
      actor.slot = 1
      undo = () => { actor.primary = before; actor.slot = before ? 1 : 2 }
    }
    actor.cash -= spec.cost
    actor.receipts.push({ item, cost: spec.cost, undo })
    return true
  }

  refund(actor: Agent, item: Item) {
    if (this.phase !== 'buy' || distance(actor, SPAWNS[actor.side]) > 16) return false
    const index = actor.receipts.findIndex(entry => entry.item === item)
    if (index < 0) return false
    const [receipt] = actor.receipts.splice(index, 1)
    receipt.undo()
    actor.cash += receipt.cost
    return true
  }

  step(input = emptyInput(this.player.yaw, this.player.pitch), autoplay = false) {
    if (this.phase === 'result') return
    this.time += TICK
    this.left -= TICK
    if (this.phase === 'recap') {
      if (this.left <= 0) {
        if (this.round >= RULES.maxRounds || (Math.max(...this.score) >= RULES.winRounds && Math.abs(this.score[0] - this.score[1]) >= RULES.winMargin)) {
          this.phase = 'result'
        } else {
          this.beginRound()
        }
      }
      return
    }
    if (this.phase === 'buy' && (this.left <= 0 || input.ready)) {
      this.phase = 'action'
      this.left = RULES.action
      for (const actor of this.agents) actor.receipts = []
    }
    const intents = this.agents.map(actor => actor.id === 0 && !autoplay ? input : this.botInput(actor))
    for (let i = 0; i < this.agents.length; i++) {
      const actor = this.agents[i]
      if (actor.hp > 0) this.move(actor, intents[i])
    }
    if (this.phase === 'buy') return
    this.updateUtility()
    for (let i = 0; i < this.agents.length; i++) {
      const actor = this.agents[i]
      if (actor.hp > 0) this.handleEquipment(actor, intents[i])
    }
    this.updateObjective(intents)
    if (this.phase === 'action') {
      if (!this.agents.some(actor => actor.side === 0 && actor.hp > 0)) this.closeRound(1, 'Intrusion eliminated')
      else if (!this.agents.some(actor => actor.side === 1 && actor.hp > 0)) this.closeRound(0, 'Custodian eliminated')
      else if (this.left <= 0) this.closeRound(1, 'Vaults secured · time expired')
    } else if (this.phase === 'armed') {
      if (!this.agents.some(actor => actor.side === 1 && actor.hp > 0)) this.closeRound(0, 'Retake team eliminated')
      else if (this.left <= 0) {
        this.cues.push({ kind: 'burst', at: { ...this.spike.position!, y: .4 } })
        this.closeRound(0, 'Cipher breach complete')
      } else if (this.time >= this.nextBeep) {
        this.cues.push({ kind: 'beep', source: -1, at: { ...this.spike.position!, y: .4 } })
        this.nextBeep = this.time + .15 + .038 * this.left
      }
    }
  }

  move(actor: Agent, input: Input) {
    actor.yaw = input.yaw
    actor.pitch = clamp(input.pitch, -1.49, 1.49)
    if (input.select === 1 && actor.primary && actor.slot !== 1 || input.select === 2 && actor.slot !== 2) {
      actor.slot = input.select!
      actor.reload = 0
      actor.kick = 0
      actor.shotCount = 0
    }
    actor.crouch = approach(actor.crouch, Number(!!input.crouch), 7 * TICK)
    actor.kick = approach(actor.kick, 0, .35 * TICK)
    actor.landing = Math.max(0, actor.landing - TICK)
    const holding = input.interact && (this.canArm(actor) || this.canDefuse(actor))
    const speed = WEAPONS[equip(actor).id].speed * (input.walk ? .52 : 1) * (1 - .6 * actor.crouch)
    const factor = holding ? 0 : speed / Math.max(1, Math.hypot(input.forward, input.strafe))
    const dx = Math.sin(actor.yaw) * input.forward + Math.cos(actor.yaw) * input.strafe
    const dz = Math.cos(actor.yaw) * input.forward - Math.sin(actor.yaw) * input.strafe
    const targetX = dx * factor
    const targetZ = dz * factor
    const accel = (actor.y > 0 ? .3 : 1) * (Math.hypot(targetX, targetZ) < Math.hypot(actor.vx, actor.vz) ? 30 : 24) * TICK
    const span = Math.hypot(targetX - actor.vx, targetZ - actor.vz)
    const t = Math.min(1, accel / Math.max(.0001, span))
    actor.vx += (targetX - actor.vx) * t
    actor.vz += (targetZ - actor.vz) * t
    if (input.jump && actor.y === 0 && actor.crouch < .15 && !holding) actor.vy = 5.45
    if (actor.y > 0 || actor.vy > 0) {
      actor.vy -= 19 * TICK
      actor.y = Math.max(0, actor.y + actor.vy * TICK)
      if (actor.y === 0) { actor.vy = 0; actor.landing = .24 }
    }
    let x = actor.x + actor.vx * TICK
    let z = actor.z + actor.vz * TICK
    if (!blocked(x, actor.z, .34, actor.y)) actor.x = x
    else actor.vx = 0
    if (!blocked(actor.x, z, .34, actor.y)) actor.z = z
    else actor.vz = 0
    if (this.phase === 'buy') {
      const home = SPAWNS[actor.side]
      actor.z = actor.side === 0 ? Math.min(actor.z, home.z + 7.25) : Math.max(actor.z, home.z - 6)
    }
    const movement = Math.hypot(actor.vx, actor.vz)
    if (!input.walk && actor.crouch < .35 && movement > 2.1 && actor.y === 0 && this.phase !== 'buy') {
      actor.steps += movement * TICK
      if (actor.steps > 2.15) {
        actor.steps = 0
        this.cues.push({ kind: 'step', source: actor.id, at: { x: actor.x, y: actor.y, z: actor.z } })
      }
    }
  }

  canArm(actor: Agent) {
    return this.phase === 'action' && this.spike.carrier === actor.id && !!vaultAt(actor) && actor.y < .15
  }

  canDefuse(actor: Agent) {
    return this.phase === 'armed' && actor.side === 1 && actor.y < .15 && !!this.spike.position &&
      distance(actor, this.spike.position) < 2.25 && canSee(eye(actor), { ...this.spike.position, y: .2 })
  }

  handleEquipment(actor: Agent, input: Input) {
    const gun = equip(actor)
    const spec = WEAPONS[gun.id]
    if (actor.reload && actor.reload <= this.time) {
      const load = Math.min(spec.mag - gun.magazine, gun.reserve)
      gun.magazine += load
      gun.reserve -= load
      actor.reload = 0
    }
    if (input.drop) {
      if (this.spike.carrier === actor.id) this.dropSpike(actor)
      else if (actor.slot === 1 && actor.primary) this.dropPrimary(actor)
      return
    }
    if (input.interact && !this.canArm(actor) && !this.canDefuse(actor) && !actor.primary) {
      const index = this.drops.findIndex(drop => drop.pickupAt <= this.time && distance(drop, actor) < 1.8)
      if (index >= 0) {
        const [drop] = this.drops.splice(index, 1)
        actor.primary = drop.weapon
        actor.slot = 1
        actor.reload = 0
        return
      }
    }
    if (input.interact && (this.canArm(actor) || this.canDefuse(actor))) return
    if (input.throw && actor.veil) {
      const aim = direction(actor.yaw, actor.pitch - .20)
      const pos = eye(actor)
      this.tosses.push({ ...pos, vx: aim.x * 14, vz: aim.z * 14, vy: aim.y * 14 + 1.3, fuse: 1.30, source: actor.id })
      actor.veil = false
    }
    const trigger = input.press || (spec.auto && input.fire)
    if (!actor.reload && (input.reload || trigger && gun.magazine === 0) && gun.reserve > 0 && gun.magazine < spec.mag) {
      actor.reload = this.time + spec.reload
      this.cues.push({ kind: 'reload', source: actor.id, at: eye(actor) })
    }
    if (!actor.reload && trigger && gun.magazine > 0 && actor.nextShot <= this.time) this.shoot(actor, gun)
  }

  shoot(actor: Agent, gun: Weapon) {
    const spec = WEAPONS[gun.id]
    if (this.time - actor.lastShot > .44) actor.shotCount = 0
    const coil = Math.min(actor.shotCount, 10)
    const move = Math.max(0, Math.hypot(actor.vx, actor.vz) - .45) * .006 + (actor.y > 0 ? .101 : actor.landing * .16)
    const spread = spec.spread * (1 - actor.crouch * .24) + move + coil * .0017
    const aim = direction(actor.yaw + RECOIL[actor.shotCount % RECOIL.length] * coil * .003 + (this.random() - .5) * spread * 2,
      actor.pitch - coil * spec.kick * .29 + (this.random() - .5) * spread * 2)
    const from = eye(actor)
    let span = wallRay(from, aim, 110)
    let hit: Agent | undefined
    let zone = 'chest'
    for (const target of this.agents) {
      if (target.team === actor.team || target.hp <= 0) continue
      const height = 1.7 - .46 * target.crouch
      const poses = [
        { name: 'head', at: height - .12, h: .14, w: .16 },
        { name: 'chest', at: height * .66, h: .27, w: .31 },
        { name: 'legs', at: height * .24, h: .27, w: .28 },
      ]
      for (const pose of poses) {
        const intersect = boxRay(from, aim, { x: target.x, y: target.y + pose.at, z: target.z }, { x: pose.w, y: pose.h, z: pose.w }, span)
        if (intersect < span) { span = intersect; hit = target; zone = pose.name }
      }
    }
    const to = { x: from.x + aim.x * span, y: from.y + aim.y * span, z: from.z + aim.z * span }
    actor.shotCount++
    actor.nextShot = this.time + spec.interval
    actor.lastShot = this.time
    actor.kick = Math.min(.15, actor.kick + spec.kick * 2.2)
    gun.magazine--
    this.cues.push({ kind: 'shot', source: actor.id, from, to, weapon: gun.id, hit: !!hit, head: zone === 'head' })
    if (hit) {
      const scale = zone === 'head' ? 2.85 : zone === 'legs' ? .74 : 1
      const distanceScale = clamp(1 - Math.max(0, span - spec.range) * .009, .54, 1)
      this.damage(actor, hit, spec.damage * scale * distanceScale, gun.id, zone === 'head')
    }
  }

  damage(source: Agent, target: Agent, amount: number, id: WeaponId, head: boolean) {
    if (this.phase !== 'action' && this.phase !== 'armed' || target.hp <= 0 || source.team === target.team) return
    const absorption = head ? 0 : Math.min(target.armor, Math.ceil(amount * (id === 'kite' ? .34 : .26)))
    target.armor -= absorption
    target.hp = Math.max(0, target.hp - Math.round(amount - absorption))
    if (target.hp > 0) return
    target.deaths++
    source.kills++
    this.reward(source, 260)
    this.cues.push({ kind: 'down', source: source.id, target: target.id, weapon: id, head })
    if (this.spike.carrier === target.id) this.dropSpike(target)
    if (target.primary) this.dropPrimary(target)
  }

  dropSpike(actor: Agent) {
    this.spike = { position: { x: actor.x, z: actor.z }, pickupAt: this.time + .85 }
  }

  dropPrimary(actor: Agent) {
    this.drops.push({ x: actor.x, z: actor.z, weapon: actor.primary!, pickupAt: this.time + .8 })
    actor.primary = undefined
    actor.slot = 2
    actor.reload = 0
  }

  updateObjective(intents: Input[]) {
    const prior = this.action
    this.action = undefined
    if (this.phase === 'action' && this.spike.carrier === undefined && this.spike.position && this.time >= this.spike.pickupAt) {
      const picker = this.agents.find(actor => actor.hp > 0 && actor.side === 0 && distance(actor, this.spike.position!) < 1.25)
      if (picker) this.spike = { carrier: picker.id, pickupAt: 0 }
    }
    const actor = this.agents.find(a => a.hp > 0 && intents[a.id].interact && (this.canArm(a) || this.canDefuse(a)))
    if (!actor) return
    const type = this.phase === 'action' ? 'arm' : 'defuse'
    const duration = type === 'arm' ? RULES.arm : actor.kit ? RULES.kitDefuse : RULES.defuse
    const progress = (prior?.actor === actor.id && prior.type === type ? prior.progress : 0) + TICK
    this.action = { type, duration, progress, actor: actor.id }
    if (progress < duration) return
    this.action = undefined
    if (type === 'arm') {
      this.spike = { position: { x: actor.x, z: actor.z }, site: vaultAt(actor)!.id, pickupAt: 0 }
      this.phase = 'armed'
      this.left = RULES.armed
      this.nextBeep = this.time
      actor.plants++
      this.reward(actor, 300)
      this.cues.push({ kind: 'arm', at: { ...this.spike.position!, y: .4 } })
    } else {
      actor.defuses++
      this.reward(actor, 300)
      this.cues.push({ kind: 'defuse', at: { ...this.spike.position!, y: .4 } })
      this.closeRound(1, 'Cipher disarmed')
    }
  }

  updateUtility() {
    this.smoke = this.smoke.filter(cloud => (cloud.life -= TICK) > 0)
    this.tosses = this.tosses.filter(toss => {
      const nextX = toss.x + toss.vx * TICK
      const nextZ = toss.z + toss.vz * TICK
      if (wallRay(toss, { x: Math.sign(toss.vx), y: 0, z: 0 }, Math.abs(nextX - toss.x) + .11) < Math.abs(nextX - toss.x) + .10) toss.vx *= -.46
      else toss.x = nextX
      if (wallRay(toss, { x: 0, y: 0, z: Math.sign(toss.vz) }, Math.abs(nextZ - toss.z) + .11) < Math.abs(nextZ - toss.z) + .10) toss.vz *= -.46
      else toss.z = nextZ
      const dy = toss.vy * TICK
      const verticalHit = wallRay(toss, { x: 0, y: Math.sign(dy), z: 0 }, Math.abs(dy) + .1)
      toss.vy -= 15 * TICK
      if (verticalHit < Math.abs(dy) + .09) {
        toss.vy *= -.35
        toss.vx *= .78
        toss.vz *= .78
      } else toss.y += dy
      toss.fuse -= TICK
      if (toss.fuse > 0) return true
      if (this.smoke.length >= 4) this.smoke.shift()
      this.smoke.push({ x: toss.x, y: Math.max(1.25, Math.min(2, toss.y)), z: toss.z, life: 17, radius: 3.2 })
      this.cues.push({ kind: 'bloom', source: toss.source, at: toss })
      return false
    })
  }

  reward(actor: Agent, amount: number) { actor.cash = Math.min(RULES.moneyCap, actor.cash + amount) }

  closeRound(winnerSide: Side, reason: string) {
    if (this.phase === 'recap' || this.phase === 'result') return
    const winner = winnerSide === 0 ? this.attackTeam : foe(this.attackTeam)
    this.score[winner]++
    this.streak[winner] = Math.max(0, this.streak[winner] - 1)
    const loser = foe(winner)
    const loss = Math.min(3100, 1900 + this.streak[loser] * 400)
    this.streak[loser]++
    for (const actor of this.agents) {
      const timedSave = reason.includes('time expired') && actor.side === 0 && actor.hp > 0
      this.reward(actor, actor.team === winner ? 3000 : timedSave ? 1100 : loss)
      if (this.spike.site && actor.side === 0) this.reward(actor, 600)
    }
    const economy: [number, number] = [0, 0]
    for (const actor of this.agents) economy[actor.team] += actor.cash
    this.log.push({ round: this.round, winner, side: winnerSide, reason, economy })
    this.phase = 'recap'
    this.left = RULES.recap
    this.action = undefined
  }

  botInput(actor: Agent): Input {
    const brain = actor.bot
    const input = emptyInput(actor.yaw, actor.pitch)
    if (actor.hp <= 0 || this.phase === 'buy') return input
    if (this.canArm(actor) || this.canDefuse(actor) && !brain.enemy) {
      input.interact = true
      return input
    }
    const arms = eye(actor)
    if (this.time >= brain.attentionAt) {
      brain.attentionAt = this.time + .09 + this.random() * .055
      const seen = this.agents.filter(other => {
        if (other.hp <= 0 || other.team === actor.team) return false
        const range = distance(actor, other)
        const end = eye(other)
        const facing = ((other.x - actor.x) * Math.sin(actor.yaw) + (other.z - actor.z) * Math.cos(actor.yaw)) / (range || 1)
        return range < 46 && (facing > .15 || range < 3.2) && canSee(arms, end) && !this.smoke.some(cloud => lineInSmoke(arms, end, cloud))
      }).sort((a, b) => distance(actor, a) - distance(actor, b))[0]
      if (seen?.id !== brain.enemy) brain.noticeAt = this.time + .19 + this.random() * .30 + (this.difficulty === 'relaxed' && actor.team === 1 ? .19 : 0)
      brain.enemy = seen?.id
    }
    const enemy = brain.enemy === undefined ? undefined : this.agents[brain.enemy]
    if (enemy && enemy.hp > 0) {
      const range = distance(actor, enemy)
      const target = eye(enemy)
      input.yaw = Math.atan2(enemy.x - actor.x, enemy.z - actor.z)
      input.pitch = -Math.atan2(target.y - .43 - arms.y, range)
      if (this.time >= brain.noticeAt) {
        input.strafe = Math.sin(this.time * 1.7 + actor.id) > .65 ? .35 * brain.sidestep : 0
        if (this.time >= actor.nextShot && this.time - actor.lastShot >= .29 + (actor.id % 3) * .064) {
          const wave = this.time * (4.1 + actor.id * .14) + actor.id
          const error = (this.difficulty === 'relaxed' && actor.team === 1 ? 1.75 : 1) * (.010 + .2 / Math.max(3, range))
          input.yaw += Math.sin(wave) * error
          input.pitch += Math.cos(wave * 1.35) * error
          input.press = true
        }
      }
      return input
    }

    let goal: Point = laneTargets[brain.lane]
    const site = SITES[brain.lane === 2 ? 1 : 0]
    const carrier = this.spike.carrier === undefined ? undefined : this.agents[this.spike.carrier]
    if (this.phase === 'armed' && actor.side === 1) goal = this.spike.position!
    else if (this.phase === 'armed') {
      const plant = this.spike.position!
      goal = { x: plant.x + (actor.id % 2 ? 3 : -3), z: plant.z + (actor.id % 3 - 1) * 4 }
    } else if (actor.side === 0 && this.spike.position) goal = this.spike.position
    else if (actor.side === 0 && carrier && carrier.id !== 0 && carrier.id === actor.id) goal = { x: site.x + 3.7, z: site.z - 2 }
    else if (actor.side === 1 && this.left < 46 && actor.id % 2 === 0) goal = { x: goal.x, z: -10 }
    else if (actor.side === 0 && this.left < 45) goal = { x: site.x + (actor.id % 2 ? -3.5 : 4), z: site.z + 5 }
    else if (actor.side === 0) goal = { x: goal.x + (actor.id % 2 ? -3 : 3), z: goal.z + (actor.id % 3 - 1) * 2 }
    else goal = { x: goal.x + (actor.id % 2 ? -4 : 4), z: 14 + actor.id % 3 * 2 }
    if (this.time >= brain.planAt && (!brain.goal || distance(goal, brain.goal) > 1.5 || brain.cursor >= brain.path.length && distance(actor, goal) > 2.6)) {
      brain.goal = goal
      brain.path = findPath(actor, goal)
      brain.cursor = 0
      brain.planAt = this.time + 1.5 + this.random()
    }
    let next = brain.path[brain.cursor]
    if (next && distance(actor, next) < .65) next = brain.path[++brain.cursor]
    if (!next && distance(actor, goal) > .85 && (actor.side === 1 && this.phase === 'armed' || actor.side === 0 && this.spike.position && this.phase === 'action')) next = goal
    if (next) {
      input.yaw = Math.atan2(next.x - actor.x, next.z - actor.z)
      input.pitch = 0
      input.forward = 1
    } else {
      input.yaw = (actor.side === 0 ? 0 : Math.PI) + .55 * Math.sin(this.time * .6 + actor.id)
      input.pitch = 0
    }
    const equipped = equip(actor)
    input.reload = equipped.magazine < WEAPONS[equipped.id].mag * .44 && this.time - actor.lastShot > 1.5
    input.interact = true
    return input
  }
}

