import { DT, ECONOMY, FORMATS, HISTORY_TICKS, MAX_REWIND_TICKS, RULES, RULESET_VERSION, SNAPSHOT_EVERY, TICK_RATE, type MatchFormat } from '../content/rules';
import { isUtility, isWeapon, UTILITY, WEAPONS, type HitZone, type ItemId, type UtilityId, type WeaponDef, type WeaponId } from '../content/weapons';
import { getAnnex, vaultAt, type MapData } from '../map/annex';
import { NavGrid } from '../map/nav';
import type { ActorSnap, Cmd, DropSnap, GameEvent, GunState, JoinOptions, MatchResult, Phase, Request, RosterRow, RoundLog, SelfState, Snapshot, SoundKind, SpikeInfo, Team, WinReason, Difficulty } from '../protocol/types';
import { BTN } from '../protocol/types';
import { activeDef, activeGun, activeItem, bestSlot, carrySpeed, newArms, newGun, stepArms, type ArmsEvent } from './arms';
import { damage, trace, type TraceTarget } from './ballistics';
import { eyeHeight, newBody, speedOf, stepBody } from './body';
import { CollisionWorld, collisionHash, seeThrough } from './collision';
import { addMoney, applyBuy, applyRefund, buyError, equipValue, nextStreak, roundIncome } from './economy';
import { clamp, DEG, dirFrom, dist3, lerp, lerpAngle, Rng, v3, wrapAngle, type V3 } from './math';
import { launch, NADE_R, stepNade, veilBlocks, veilPath, veilRadius, type NadeBody, type Veil } from './nades';
import { newPlayer, type Player } from './player';
import { Pose, rayPose, solvePose, type PoseIn } from './pose';
import { Brains } from '../bots/brains';

export interface Nade extends NadeBody { id: number; kind: UtilityId; owner: number; squad: 0 | 1; age: number; pulses: number; hp: number }
export interface Fire { id: number; cells: number[]; pos: [number, number, number][]; age: number; life: number; owner: number; squad: 0 | 1; tick: number }
export interface Drop { id: number; x: number; y: number; z: number; yaw: number; gun: GunState; at: number; from: number }
export interface Spike { state: SpikeInfo['state']; x: number; y: number; z: number; vault: 'A' | 'B' | ''; time: number; carrier: number; beep: number; seenByDef: boolean }

interface Client {
  id: number; queue: Cmd[]; credit: number; events: GameEvent[]; spec: number; lastSeen: Map<number, number>; ack: number; starve: number; rosterTick: number;
}

const BOT_NAMES = ['Marlow', 'Quill', 'Tamsin', 'Oduya', 'Birch', 'Sefton', 'Ilse', 'Varga', 'Nook', 'Pell', 'Corvin', 'Hale', 'Juno', 'Wick'];
const q2 = (n: number) => Math.round(n * 100) / 100;
const q3 = (n: number) => Math.round(n * 1000) / 1000;

export interface RoomOptions { mode: 'match' | 'practice'; format: MatchFormat['id']; difficulty: Difficulty; seed: number; bots?: boolean }

let sharedWorld: { world: CollisionWorld; nav: NavGrid; hash: string } | null = null;
export function mapRuntime() {
  if (!sharedWorld) { const map = getAnnex(); const world = new CollisionWorld(map.solids); sharedWorld = { world, nav: new NavGrid(world, map), hash: collisionHash(map.solids) }; }
  return sharedWorld;
}

/** Authoritative match. Owns every mutable gameplay fact; clients only submit Cmd and Request. */
export class Room {
  readonly map: MapData = getAnnex();
  readonly world: CollisionWorld; readonly nav: NavGrid; readonly mapHash: string;
  readonly fmt: MatchFormat;
  tick = 0;
  players: Player[] = [];
  phase: Phase = 'warmup'; timer: number = RULES.warmupTime; round = 0;
  attackSquad: 0 | 1 = 0;
  score: [number, number] = [0, 0]; streak: [number, number] = [0, 0];
  nades: Nade[] = []; veils: Veil[] = []; fires: Fire[] = []; drops: Drop[] = [];
  spike: Spike = { state: 'none', x: 0, y: 0, z: 0, vault: '', time: 0, carrier: -1, beep: 0, seenByDef: false };
  log: RoundLog[] = []; private firstBlood: RoundLog['first'] = null; private roundMoney: [number, number] = [0, 0]; private roundEquip: [number, number] = [0, 0];
  armedThisRound = false; roundOver = false;
  paused = false; fast = false; infinite = false;
  result: MatchResult | null = null;
  rng: Rng; private secret: Rng;
  brains: Brains;
  clients = new Map<number, Client>();
  /** quantised contact marks per squad */
  contacts: [Map<number, { x: number; z: number; tick: number }>, Map<number, { x: number; z: number; tick: number }>] = [new Map(), new Map()];
  private nextId = 100;
  private visCache = new Map<number, boolean>(); private visTick = -1;
  practiceMoving = false; practiceBots = true;

  constructor(readonly opts: RoomOptions) {
    const rt = mapRuntime(); this.world = rt.world; this.nav = rt.nav; this.mapHash = rt.hash;
    this.fmt = FORMATS[opts.format];
    this.rng = new Rng(opts.seed); this.secret = new Rng((opts.seed ^ 0x5bd1e995) >>> 0);
    this.brains = new Brains(this);
  }

  // ------------------------------------------------------------------ setup
  start(humans: { name: string; side: Team | 'random' }[]): number[] {
    const names = this.rng.shuffle([...BOT_NAMES]);
    const side = humans[0]?.side ?? 'random';
    this.attackSquad = side === 'attack' ? 0 : side === 'defend' ? 1 : (this.rng.chance(0.5) ? 0 : 1);
    const ids: number[] = [];
    if (this.opts.mode === 'practice') {
      this.attackSquad = 0;
      const p = this.addPlayer(humans[0]?.name ?? 'You', 0, false); ids.push(p.id);
      this.phase = 'practice'; this.infinite = true; this.timer = 0;
      this.spawnPractice(); return ids;
    }
    for (let s = 0 as 0 | 1; s < 2; s++) for (let i = 0; i < RULES.teamSize; i++) {
      const h = humans[ids.length];
      const human = h && ((ids.length % 2 === 0) === (s === 0)) && i < Math.ceil(humans.length / 2);
      const p = this.addPlayer(human ? h.name : names.pop()!, s, !human);
      if (human) ids.push(p.id);
    }
    for (const p of this.players) p.money = ECONOMY.start;
    this.placeAll(true);
    return ids;
  }
  private addPlayer(name: string, squad: 0 | 1, bot: boolean): Player {
    const p = newPlayer(this.players.length, name, squad, bot, HISTORY_TICKS);
    this.players.push(p); return p;
  }
  join(id: number) {
    const c: Client = { id, queue: [], credit: 0, events: [], spec: -1, lastSeen: new Map(), ack: 0, starve: 0, rosterTick: -999 };
    this.clients.set(id, c); this.players[id].bot = false; this.players[id].connected = true;
    this.emitTo(id, { t: 'phase', phase: this.phase, round: this.round });
  }
  /** A dropped client keeps its seat; the seat idles until the same token rejoins. */
  leave(id: number) { this.clients.delete(id); this.players[id].connected = false; }

  sideOf(p: Player): Team { return p.squad === this.attackSquad ? 'attack' : 'defend'; }
  squadPlayers(s: 0 | 1) { return this.players.filter((p) => p.squad === s); }
  living(s: 0 | 1) { return this.players.filter((p) => p.squad === s && p.alive && !p.dummy); }

  private placeAll(resetGear: boolean) {
    for (const s of [0, 1] as const) {
      const side: Team = s === this.attackSquad ? 'attack' : 'defend';
      const sp = this.rng.shuffle([...this.map.spawns[side]]);
      this.squadPlayers(s).forEach((p, i) => {
        const o = sp[i % sp.length];
        p.body = newBody(o.x, 0, o.z, side === 'attack' ? 0 : Math.PI); p.lastCmd = { ...p.lastCmd, yaw: p.body.yaw, pitch: 0, btn: 0, slot: -1 };
        if (resetGear || !p.alive) { p.arms = newArms(); p.armor = 0; p.helmet = false; p.kit = false; } else {
          const a = p.arms; a.reload = 0; a.scope = 0; a.throwing = 0; a.shots = 0; a.rp = a.ry = 0; a.sustain = 0; a.burst = 0;
          for (const g of [a.primary, a.sidearm]) if (g) { g.mag = WEAPONS[g.id].mag; g.reserve = WEAPONS[g.id].reserve; }
          a.slot = bestSlot(a);
        }
        if (side === 'attack') p.kit = false;
        p.alive = true; p.hp = 100; p.spike = false; p.act = ''; p.actT = 0; p.blind = 0; p.blindMax = 0; p.receipts = []; p.hurtBy.clear(); p.killedBy = -1; p.rk = p.rdmg = p.robj = 0; p.lastShot = -99; p.poseTick = -1;
        for (let k = 0; k < HISTORY_TICKS; k++) this.record(p, k);
      });
    }
  }

  private respawnPractice(p: Player) {
    p.alive = true; p.hp = 100; p.blind = 0; p.hurtBy.clear();
    p.body = newBody(-6.4, 0, -32.6, 0); p.arms = newArms(); p.money = ECONOMY.cap; p.armor = 100; p.helmet = true; p.arms.primary = newGun('aster'); p.arms.slot = 0; p.arms.util = ['veil', 'flash', 'thermite', 'frag'];
  }
  private spawnPractice() {
    this.respawnPractice(this.players[0]);
    const spots: [number, number, number, number][] = [[-9.3, 0, -23, Math.PI], [-3.2, 0, -21, Math.PI], [-6.4, 0, -11.5, Math.PI], [-5.2, 0, 1.5, Math.PI], [-24, 0, 11.5, Math.PI], [-18, 3.2, 6.5, -2.4], [0, 1.6, 10.6, Math.PI], [26, 0, 9.6, Math.PI]];
    spots.forEach(([x, y, z, yaw], i) => { const d = this.addPlayer(`Target ${i + 1}`, 1, true); d.dummy = true; this.resetDummy(d, x, y, z, yaw); this.dummySpots.set(d.id, [x, y, z, yaw]); });
  }
  private dummySpots = new Map<number, [number, number, number, number]>();
  private resetDummy(d: Player, x: number, y: number, z: number, yaw: number) {
    d.body = newBody(x, y, z, yaw); d.alive = true; d.hp = 100; d.armor = 100; d.helmet = d.id % 2 === 0; d.arms = newArms(); d.arms.primary = newGun('krait'); d.arms.slot = 0; d.lastCmd = { ...d.lastCmd, yaw, pitch: 0, btn: 0 }; d.hurtBy.clear();
    for (let k = 0; k < HISTORY_TICKS; k++) this.record(d, k);
  }

  // ------------------------------------------------------------------ client I/O
  pushCmds(id: number, cmds: Cmd[]) {
    const c = this.clients.get(id); if (!c) return;
    for (const m of cmds) {
      if (![m.seq, m.btn, m.yaw, m.pitch, m.slot, m.view].every(Number.isFinite) || m.seq <= c.ack || (c.queue.length && m.seq <= c.queue[c.queue.length - 1].seq)) continue; // stale or duplicated
      if (c.queue.length > 48) c.queue.shift();
      c.queue.push({ seq: m.seq | 0, btn: m.btn & 4095, yaw: wrapAngle(m.yaw), pitch: clamp(m.pitch, -1.54, 1.54), slot: clamp(m.slot | 0, -1, 6), view: m.view });
    }
  }

  request(id: number, r: Request) {
    const p = this.players[id], c = this.clients.get(id); if (!p || !c) return;
    const practice = this.opts.mode === 'practice';
    switch (r.t) {
      case 'buy': case 'refund': {
        if (p.txs.has(r.tx)) return; // idempotent
        p.txs.add(r.tx);
        if (r.t === 'refund') { if (!this.canBuy(p) || !applyRefund(p, r.item)) this.emitTo(id, { t: 'deny', why: 'Cannot refund that item' }); else this.emitTo(id, { t: 'bought', item: r.item, refund: true }); return; }
        const why = this.buy(p, r.item);
        this.emitTo(id, why ? { t: 'deny', why } : { t: 'bought', item: r.item, refund: false });
        return;
      }
      case 'dropGun': if (p.alive) this.dropActive(p); return;
      case 'radio': this.brains.order(p, r.order); return;
      case 'ping': if (p.alive && [r.x, r.y, r.z].every(Number.isFinite)) for (const m of this.squadPlayers(p.squad)) this.emitTo(m.id, { t: 'ping', id, x: q2(r.x), y: q2(r.y), z: q2(r.z), label: '' }); return;
      case 'spectate': c.spec = this.nextSpec(p, c.spec, r.dir); return;
      case 'skipBuy': if (this.clients.size === 1 && (this.phase === 'buy' || this.phase === 'warmup' || this.phase === 'halftime') && this.timer > 1.5) this.timer = 1.5; return;
      case 'fast': this.fast = r.on && this.clients.size === 1; return;
      case 'pause': this.paused = r.on && this.clients.size === 1; return;
      case 'practice':
        if (!practice) return;
        if (r.what === 'infinite') this.infinite = !!r.on;
        if (r.what === 'moving') this.practiceMoving = !!r.on;
        if (r.what === 'bots') { this.practiceBots = !!r.on; for (const [did, s] of this.dummySpots) { const d = this.players[did]; if (r.on) this.resetDummy(d, ...s); else d.alive = false; } }
        if (r.what === 'reset') { p.body = newBody(-6.4, 0, -32.6, 0); this.veils = []; this.fires = []; this.nades = []; this.drops = []; }
        return;
    }
  }
  canBuy(p: Player) { return p.alive && (this.phase === 'practice' || this.phase === 'buy'); }
  /** Shared by humans and bots. Returns a refusal reason or null. */
  buy(p: Player, item: ItemId): string | null {
    if (!isWeapon(item) && !isUtility(item) && !['vest', 'helmet', 'kit'].includes(item)) return 'Unknown item';
    if (!this.canBuy(p)) return 'Buying is closed';
    const why = buyError(p, item, this.sideOf(p)); if (why) return why;
    const { dropped } = applyBuy(p, item);
    if (dropped && dropped.id !== 'vela') this.spawnDrop(p, dropped);
    if (this.phase === 'practice') p.money = ECONOMY.cap;
    return null;
  }

  // ------------------------------------------------------------------ events
  emitTo(id: number, e: GameEvent) { this.clients.get(id)?.events.push(e); }
  emitAll(e: GameEvent) { for (const c of this.clients.values()) c.events.push(e); }
  private ears(c: Client): Player { const p = this.players[c.id]; return p.alive || c.spec < 0 ? p : this.players[c.spec]; }
  /** Positional audibility event: clients in range get a 0.5 m quantised origin; bots get an uncertain one. */
  sound(k: SoundKind, src: Player | null, x: number, y: number, z: number, radius: number, w?: string, includeSelf = false) {
    for (const c of this.clients.values()) {
      const e = this.ears(c);
      if (src && c.id === src.id && !includeSelf) continue;
      const d = Math.hypot(e.body.x - x, e.body.y - y, e.body.z - z);
      if (d < radius) c.events.push({ t: 'sound', k, id: src?.id ?? -1, x: Math.round(x * 2) / 2, y: Math.round(y * 2) / 2, z: Math.round(z * 2) / 2, v: q2(1 - d / radius), w });
    }
    if (src) this.brains.hear(src, x, y, z, radius, k);
  }

  // ------------------------------------------------------------------ visibility
  eye(p: Player): V3 { return { x: p.body.x, y: p.body.y + eyeHeight(p.body), z: p.body.z }; }
  /** Generous potential-visibility test used to decide whether a client may receive an enemy transform. */
  potentiallyVisible(viewer: Player, target: Player): boolean {
    if (this.visTick !== this.tick) { this.visCache.clear(); this.visTick = this.tick; }
    const key = viewer.id * 64 + target.id; const c = this.visCache.get(key); if (c !== undefined) return c;
    const e = this.eye(viewer), b = target.body, vb = viewer.body, lead = 0.12;
    let ok = false;
    const px = -(b.z - e.z), pz = b.x - e.x, pl = Math.hypot(px, pz) || 1;
    outer: for (const ld of [0, lead]) for (const side of [0, 0.4, -0.4]) for (const h of [eyeHeight(b) + 0.1, 0.9, 0.15]) {
      const tx = b.x + b.vx * ld + (px / pl) * side, ty = b.y + h, tz = b.z + b.vz * ld + (pz / pl) * side;
      const ox = e.x + vb.vx * ld, oz = e.z + vb.vz * ld;
      if (this.world.blocked(ox, e.y, oz, tx, ty, tz, looseSight)) continue;
      let inVeil = 0; for (const v of this.veils) inVeil += veilPath(v, ox, e.y, oz, tx, ty, tz);
      if (inVeil < 2.4) { ok = true; break outer; }
    }
    this.visCache.set(key, ok); return ok;
  }
  /** Strict sight test for bots and radar: opaque world, foliage and veils all block. */
  sees(ex: number, ey: number, ez: number, t: Player): number {
    const b = t.body, h = eyeHeight(b); let n = 0;
    for (const dy of [h, h * 0.62, 0.25]) if (!this.world.blocked(ex, ey, ez, b.x, b.y + dy, b.z, seeThrough) && !veilBlocks(this.veils, ex, ey, ez, b.x, b.y + dy, b.z)) n++;
    return n;
  }

  // ------------------------------------------------------------------ main step
  /** Advance one authoritative 64 Hz tick. */
  step() {
    if (this.paused) return;
    this.tick++;
    this.brains.update();
    for (const p of this.players) {
      if (p.dummy) { this.stepDummy(p); continue; }
      const c = this.clients.get(p.id);
      if (c) this.runClient(p, c); else if (p.bot && p.alive) { const cmd = this.brains.command(p); this.runCmd(p, cmd); } else if (p.alive) this.runCmd(p, { ...p.lastCmd, btn: 0, slot: -1 });
    }
    for (const p of this.players) if (p.alive) this.record(p, this.tick % HISTORY_TICKS);
    this.stepNades(); this.stepFields(); this.stepSpike(); this.autoPickup(); this.stepPhase();
    if (this.tick % 8 === 0) this.updateContacts();
  }

  private runClient(p: Player, c: Client) {
    // Client commands are spent from a time budget, so late packets catch up but nobody can run faster than real time.
    c.credit = Math.min(16, c.credit + 1);
    let ran = 0;
    while (c.queue.length && c.credit >= 1) { const m = c.queue.shift()!; c.credit--; c.ack = m.seq; ran++; if (p.alive) this.runCmd(p, m); else p.lastCmd = m; }
    if (ran) c.starve = 0; else if (++c.starve > 20 && p.alive) this.runCmd(p, { ...p.lastCmd, btn: 0, slot: -1 });
    if (!p.alive && (c.spec < 0 || !this.players[c.spec]?.alive)) c.spec = this.nextSpec(p, c.spec, 1);
  }
  private nextSpec(p: Player, cur: number, dir: 1 | -1): number {
    const mates = this.players.filter((q) => q.squad === p.squad && q.alive && q.id !== p.id);
    if (!mates.length) return -1;
    const i = mates.findIndex((q) => q.id === cur);
    return mates[(i + dir + mates.length) % mates.length].id;
  }

  /** Movement, weapon and interaction for one command. */
  private runCmd(p: Player, cmd: Cmd) {
    const live = this.phase !== 'buy' && this.phase !== 'halftime' && this.phase !== 'matchEnd' && this.phase !== 'warmup';
    p.lastCmd = cmd;
    this.interact(p, cmd, live);
    const frozen = p.act !== '' || this.phase === 'halftime' || this.phase === 'matchEnd';
    const out = stepBody(p.body, cmd, this.world, carrySpeed(p.arms), frozen);
    if (this.phase === 'buy') clampToZone(p.body, this.map.buyZones[this.sideOf(p)]);
    const b = p.body;
    if (out.step && !(cmd.btn & BTN.walk) && b.crouch < 0.5 && speedOf(b) > 2.6) this.sound('step', p, b.x, b.y, b.z, 19); else if (out.step) this.sound('step', p, b.x, b.y, b.z, 3.2);
    if (out.landed > 2.5) this.sound('land', p, b.x, b.y, b.z, 17);
    if (out.landed > 10.5) this.hurt(p, null, 'fall', Math.floor((out.landed - 10) * 14), 0, 'leg', 0, false);
    if (p.blind > 0) p.blind = Math.max(0, p.blind - DT);
    stepArms(p.arms, b, cmd, frozen || !live, this.infinite && this.opts.mode === 'practice', (e) => this.onArms(p, cmd, e));
  }

  private onArms(p: Player, cmd: Cmd, e: ArmsEvent) {
    const b = p.body, y = b.y + 1.2;
    switch (e.k) {
      case 'fire': this.fire(p, cmd, e.def, e.spread, e.rp, e.ry); break;
      case 'melee': this.melee(p); break;
      case 'dry': this.sound('dry', p, b.x, y, b.z, 6); break;
      case 'reload': this.sound('reload', p, b.x, y, b.z, 14, e.def.id); break;
      case 'draw': this.sound('draw', p, b.x, y, b.z, 7); break;
      case 'scope': this.sound('scope', p, b.x, y, b.z, 6); break;
      case 'throw': this.throwNade(p, e.util, e.under); break;
      case 'reloaded': break;
    }
  }

  // ------------------------------------------------------------------ history / lag compensation
  private record(p: Player, slot: number) {
    const b = p.body, h = p.hist, o = slot * 10;
    h[o] = b.x; h[o + 1] = b.y; h[o + 2] = b.z; h[o + 3] = b.yaw; h[o + 4] = b.pitch; h[o + 5] = b.crouch; h[o + 6] = b.phase; h[o + 7] = speedOf(b); h[o + 8] = Math.atan2(b.vx, b.vz); h[o + 9] = b.ground ? 1 : 0;
  }
  private rewound = new Map<number, Pose>();
  /** Pose of a target at a fractional past tick, never older than MAX_REWIND_TICKS. */
  poseAt(t: Player, view: number): Pose {
    const at = clamp(view, this.tick - MAX_REWIND_TICKS, this.tick - 1);
    const a = Math.max(0, Math.floor(at)), f = at - a, h = t.hist;
    const o = (a % HISTORY_TICKS) * 10, n = ((a + 1) % HISTORY_TICKS) * 10;
    let pose = this.rewound.get(t.id); if (!pose) this.rewound.set(t.id, (pose = new Pose()));
    const pin: PoseIn = {
      x: lerp(h[o], h[n], f), y: lerp(h[o + 1], h[n + 1], f), z: lerp(h[o + 2], h[n + 2], f), yaw: lerpAngle(h[o + 3], h[n + 3], f), pitch: lerp(h[o + 4], h[n + 4], f),
      crouch: lerp(h[o + 5], h[n + 5], f), phase: Math.abs(h[n + 6] - h[o + 6]) > 100 ? h[n + 6] : lerp(h[o + 6], h[n + 6], f), speed: lerp(h[o + 7], h[n + 7], f), move: h[n + 8], ground: h[n + 9] > 0, weapon: activeItem(t.arms), act: t.act,
    };
    return solvePose(pose, pin);
  }

  private targets(p: Player, view: number): TraceTarget[] {
    const out: TraceTarget[] = [];
    for (const t of this.players) {
      if (!t.alive || t.id === p.id || t.squad === p.squad) continue; // unranked: no friendly bullet damage
      const pose = this.poseAt(t, view);
      out.push({ id: t.id, ray: (ox, oy, oz, dx, dy, dz, max) => rayPose(pose, ox, oy, oz, dx, dy, dz, max) });
    }
    return out;
  }

  private fire(p: Player, cmd: Cmd, def: WeaponDef, spread: number, rp: number, ry: number) {
    const e = this.eye(p), view = p.bot ? this.tick : cmd.view;
    p.lastShot = this.tick;
    const tg = this.targets(p, view);
    const lines: { x: number; y: number; z: number; n?: [number, number, number]; s?: string }[] = [];
    const sum = new Map<number, { hp: number; armor: number; zone: HitZone; armored: boolean; wall: boolean }>();
    const baseYaw = cmd.yaw + ry * DEG, basePitch = clamp(cmd.pitch + rp * DEG, -1.55, 1.55);
    for (let i = 0; i < def.pellets; i++) {
      const r = Math.sqrt(this.secret.next()) * spread * DEG * (def.pellets > 1 ? 1 : 0.55 + 0.45 * this.secret.next()), a = this.secret.next() * Math.PI * 2;
      const d = dirFrom(baseYaw + (Math.cos(a) * r) / Math.max(0.2, Math.cos(basePitch)), basePitch + Math.sin(a) * r);
      const res = trace(this.world, tg, def, e.x, e.y, e.z, d.x, d.y, d.z);
      for (const h of res.hits) {
        const t = this.players[h.id], s = sum.get(h.id), left = t.armor - (s?.armor ?? 0);
        const dm = damage(def, h.zone, h.dist, h.energy, left, t.helmet);
        const m = s ?? { hp: 0, armor: 0, zone: h.zone, armored: dm.armored, wall: h.walls > 0 };
        m.hp += dm.hp; m.armor += dm.armor; if (h.zone === 'head') m.zone = 'head';
        sum.set(h.id, m);
        this.emitNear(h.x, h.y, h.z, 50, { t: 'blood', x: q2(h.x), y: q2(h.y), z: q2(h.z), dx: q2(d.x), dy: q2(d.y), dz: q2(d.z), armor: dm.armored });
      }
      const im = res.impacts[0];
      lines.push(im ? { x: q2(im.x), y: q2(im.y), z: q2(im.z), n: [q2(im.nx), q2(im.ny), q2(im.nz)], s: im.solid.surface } : { x: q2(res.end.x), y: q2(res.end.y), z: q2(res.end.z) });
      for (const k of res.impacts.slice(1, 4)) lines.push({ x: q2(k.x), y: q2(k.y), z: q2(k.z), n: [q2(k.nx), q2(k.ny), q2(k.nz)], s: k.solid.surface });
      // Pulse Shards can be shot
      for (const n of this.nades) if (n.kind === 'pulse' && n.squad !== p.squad) {
        const tx = n.x - e.x, ty = n.y - e.y, tz = n.z - e.z, al = tx * d.x + ty * d.y + tz * d.z;
        if (al > 0 && al < Math.hypot(res.end.x - e.x, res.end.y - e.y, res.end.z - e.z) + 0.3 && Math.hypot(tx - d.x * al, ty - d.y * al, tz - d.z * al) < 0.16) n.hp = 0;
      }
    }
    for (const c of this.clients.values()) {
      const l = this.ears(c), dist = dist3(l.body, p.body);
      if (dist > def.loud && c.id !== p.id) continue;
      const seen = c.id === p.id || l.squad === p.squad || this.potentiallyVisible(l, p);
      const Q = seen ? 100 : 1;
      c.events.push({ t: 'shot', id: seen ? p.id : -1, weapon: def.id, x: Math.round(e.x * Q) / Q, y: Math.round(e.y * Q) / Q, z: Math.round(e.z * Q) / Q, lines, seen });
    }
    this.brains.hear(p, e.x, e.y, e.z, def.loud, 'shot');
    for (const [id, m] of sum) this.hurt(this.players[id], p, def.id, m.hp, m.armor, m.zone, dist3(p.body, this.players[id].body), m.wall, m.armored);
  }

  private melee(p: Player) {
    const e = this.eye(p), d = dirFrom(p.body.yaw, p.body.pitch);
    this.sound('melee', p, e.x, e.y, e.z, 9);
    let best: { t: Player; d: number } | null = null;
    for (const t of this.players) {
      if (!t.alive || t.squad === p.squad) continue;
      const tx = t.body.x - e.x, tz = t.body.z - e.z, L = Math.hypot(tx, tz);
      if (L > 1.75 || Math.abs(t.body.y + 1 - e.y) > 1.4 || (tx * d.x + tz * d.z) / (L || 1) < 0.72 || this.world.blocked(e.x, e.y, e.z, t.body.x, t.body.y + 1.1, t.body.z)) continue;
      if (!best || L < best.d) best = { t, d: L };
    }
    if (!best) return;
    const t = best.t, behind = Math.cos(wrapAngle(t.body.yaw - p.body.yaw)) > 0.5;
    this.sound('meleeHit', p, e.x, e.y, e.z, 14, undefined, true);
    this.emitNear(t.body.x, t.body.y + 1.2, t.body.z, 40, { t: 'blood', x: t.body.x, y: t.body.y + 1.2, z: t.body.z, dx: d.x, dy: 0, dz: d.z, armor: false });
    this.hurt(t, p, 'tool', behind ? 120 : WEAPONS.tool.damage, 0, 'chest', best.d, false, false);
  }
  private emitNear(x: number, y: number, z: number, r: number, e: GameEvent) { for (const c of this.clients.values()) { const l = this.ears(c).body; if (Math.hypot(l.x - x, l.y - y, l.z - z) < r) c.events.push(e); } }

  // ------------------------------------------------------------------ damage
  hurt(v: Player, by: Player | null, weapon: WeaponId | UtilityId | 'spike' | 'fall', hp: number, armor: number, zone: HitZone, dist: number, wall: boolean, armored = false) {
    if (!v.alive || hp <= 0) return;
    if (this.roundOver && by) return; // damage locks once a round is decided
    if (this.phase === 'buy' || this.phase === 'warmup' || this.phase === 'halftime' || this.phase === 'matchEnd') return;
    const dealt = Math.min(v.hp, hp);
    v.hp -= dealt; v.armor = Math.max(0, v.armor - armor); if (v.armor === 0) v.helmet = v.helmet && false;
    const foe = by && by.squad !== v.squad;
    const util = weapon !== 'fall' && weapon !== 'spike' && isUtility(weapon);
    if (foe) {
      by.dmg += dealt; by.rdmg += dealt; if (util) by.udmg += dealt;
      const h = v.hurtBy.get(by.id); if (h) { h.dmg += dealt; h.tick = this.tick; } else v.hurtBy.set(by.id, { dmg: dealt, tick: this.tick });
      this.emitTo(by.id, { t: 'hit', dmg: dealt, zone, kill: v.hp <= 0, helmet: armored && zone === 'head', victim: v.id });
      if (this.opts.mode === 'practice') this.emitTo(by.id, { t: 'dmglog', text: `${v.name} −${dealt} ${zone} · ${dist.toFixed(1)} m${armored ? ' · armor −' + armor : ''}${wall ? ' · through cover' : ''}` });
    }
    this.emitTo(v.id, { t: 'hurt', dmg: dealt, from: by ? { x: Math.round(by.body.x), z: Math.round(by.body.z) } : null, zone: util ? (weapon === 'thermite' ? 'burn' : 'blast') : zone, armor: armored });
    if (by) this.brains.onHurt(v, by);
    if (v.hp <= 0) this.kill(v, by && by.id !== v.id ? by : null, weapon, zone === 'head' && !util, wall);
  }

  private kill(v: Player, by: Player | null, weapon: WeaponId | UtilityId | 'spike' | 'fall', head: boolean, wall: boolean) {
    v.alive = false; v.d++; v.diedAt = this.tick; v.killedBy = by?.id ?? -1; v.act = '';
    let assist = -1, ad = 24;
    for (const [id, h] of v.hurtBy) if (id !== by?.id && h.dmg > ad && this.tick - h.tick < TICK_RATE * 15) { ad = h.dmg; assist = id; }
    if (assist >= 0) this.players[assist].a++;
    let dx = 0, dz = 1;
    if (by) {
      by.k++; by.rk++; if (head) by.hs++;
      if (isWeapon(weapon)) addMoney(by, WEAPONS[weapon].reward); else addMoney(by, 300);
      if (!this.firstBlood && !v.dummy) { this.firstBlood = { killer: by.id, victim: v.id }; by.first++; }
      for (const m of this.players) if (m.squad === by.squad && !m.alive && m.killedBy === v.id && this.tick - m.diedAt < TICK_RATE * 4) { by.trades++; break; }
      dx = v.body.x - by.body.x; dz = v.body.z - by.body.z; const l = Math.hypot(dx, dz) || 1; dx /= l; dz /= l;
    }
    const b = v.body;
    // transform is included only because the death itself is public in the kill feed; position is not revealed to clients that could not see it
    for (const c of this.clients.values()) {
      const l = this.ears(c), vis = l.squad === v.squad || this.potentiallyVisible(l, v) || c.id === by?.id || c.id === v.id;
      c.events.push({ t: 'kill', killer: by?.id ?? -1, victim: v.id, assist, weapon, head, wall, x: vis ? q2(b.x) : 0, y: vis ? q2(b.y) : -50, z: vis ? q2(b.z) : 0, dx: q2(dx), dz: q2(dz), yaw: q2(b.yaw), crouch: q2(b.crouch) });
    }
    if (v.dummy) { v.diedAt = this.tick; return; }
    if (v.spike) this.dropSpike(v);
    const g = v.arms.primary ?? (v.arms.sidearm && v.arms.sidearm.id !== 'vela' ? v.arms.sidearm : null);
    if (g) this.spawnDrop(v, g);
    v.arms.primary = null; v.arms.sidearm = null; v.arms.util = []; v.arms.slot = 2; v.armor = 0; v.helmet = false; v.kit = false;
    this.brains.onKill(v, by);
    this.checkElimination();
  }

  private checkElimination() {
    if (this.roundOver || (this.phase !== 'live' && this.phase !== 'armed')) return;
    const d = (1 - this.attackSquad) as 0 | 1, a = this.attackSquad;
    if (this.living(d).length === 0) return this.endRound('attack', 'elimination');
    if (this.living(a).length === 0 && this.phase === 'live') return this.endRound('defend', 'elimination');
  }

  // ------------------------------------------------------------------ drops
  spawnDrop(p: Player, gun: GunState, toss = 0) {
    const b = p.body, d = dirFrom(b.yaw, 0);
    let x = b.x, z = b.z;
    if (toss) { const h = this.world.raycast(b.x, b.y + 0.9, b.z, d.x, 0, d.z, toss + 0.3); const L = h ? Math.max(0, h.t - 0.35) : toss; x += d.x * L; z += d.z * L; } else { x += (this.rng.next() - 0.5) * 0.4; z += (this.rng.next() - 0.5) * 0.4; }
    const s = this.world.support(x, z, 0.05, b.y + 0.6, 0.02, 12);
    this.drops.push({ id: this.nextId++, x, y: (s === -Infinity ? b.y : s) + 0.03, z, yaw: b.yaw + 1.2, gun, at: this.tick, from: p.id });
    if (this.drops.length > 24) this.drops.shift();
    this.sound('drop', p, x, b.y, z, 12);
  }
  private dropActive(p: Player) {
    const g = activeGun(p.arms);
    if (!g) { if (p.spike) this.dropSpike(p, true); return; }
    if (g.id === 'vela' && this.phase !== 'practice') return;
    this.spawnDrop(p, g, 2.2);
    p.receipts = p.receipts.filter((r) => r.item !== g.id); // no refund after a drop
    if (p.arms.slot === 0) p.arms.primary = null; else p.arms.sidearm = null;
    p.arms.slot = bestSlot(p.arms); p.arms.draw = 0.4; p.arms.reload = 0; p.arms.scope = 0;
  }
  private take(p: Player, d: Drop) {
    const slot = WEAPONS[d.gun.id].slot, a = p.arms;
    const cur = slot === 0 ? a.primary : a.sidearm;
    this.drops.splice(this.drops.indexOf(d), 1);
    if (cur && cur.id !== 'vela') this.spawnDrop(p, cur);
    if (slot === 0) a.primary = d.gun; else a.sidearm = d.gun;
    a.last = a.slot; a.slot = slot; a.draw = WEAPONS[d.gun.id].draw; a.reload = 0; a.scope = 0; a.shots = 0; a.burst = 0; a.throwing = 0;
    this.sound('pickup', p, p.body.x, p.body.y, p.body.z, 9, undefined, true);
  }
  nearestDrop(p: Player, r = 1.7): Drop | null {
    let best: Drop | null = null, bd = r;
    for (const d of this.drops) { const l = Math.hypot(d.x - p.body.x, (d.y - p.body.y) * 0.8, d.z - p.body.z); if (l < bd) { bd = l; best = d; } }
    return best;
  }
  private autoPickup() {
    for (const p of this.players) {
      if (!p.alive || p.dummy) continue;
      if (!p.arms.primary) { const d = this.nearestDrop(p, 0.9); if (d && WEAPONS[d.gun.id].slot === 0 && this.tick - d.at > (d.from === p.id ? 96 : 24)) this.take(p, d); }
      const s = this.spike;
      if (s.state === 'dropped' && this.sideOf(p) === 'attack' && Math.hypot(s.x - p.body.x, s.z - p.body.z) < 0.95 && Math.abs(s.y - p.body.y) < 1.2 && s.time <= 0) {
        s.state = 'carried'; s.carrier = p.id; p.spike = true; this.spikeEvent('picked', p); this.sound('pickup', p, s.x, s.y, s.z, 9, 'spike', true);
      }
    }
  }

  // ------------------------------------------------------------------ objective
  private spikeEvent(what: Extract<GameEvent, { t: 'spike' }>['what'], who: Player | null) {
    const pub = what === 'armed' || what === 'disarmed' || what === 'detonated';
    for (const c of this.clients.values()) if (pub || this.players[c.id].squad === this.attackSquad) c.events.push({ t: 'spike', what, vault: this.spike.vault, who: who?.id ?? -1 });
  }
  private dropSpike(p: Player, toss = false) {
    p.spike = false;
    const d = dirFrom(p.body.yaw, 0); let x = p.body.x, z = p.body.z;
    if (toss) { const h = this.world.raycast(x, p.body.y + 0.8, z, d.x, 0, d.z, 2.3); const L = h ? Math.max(0, h.t - 0.4) : 2; x += d.x * L; z += d.z * L; }
    const s = this.world.support(x, z, 0.1, p.body.y + 0.5, 0.02, 12);
    this.spike = { ...this.spike, state: 'dropped', x, y: s === -Infinity ? p.body.y : s, z, carrier: -1, time: 0.8, seenByDef: false };
    this.spikeEvent('dropped', p); this.sound('drop', p, x, p.body.y, z, 14, 'spike', true);
  }

  private wasUse = new Set<number>();
  private interact(p: Player, cmd: Cmd, live: boolean) {
    const use = (cmd.btn & BTN.use) !== 0 && live && !this.roundOver;
    const edge = use && !this.wasUse.has(p.id);
    if (use) this.wasUse.add(p.id); else this.wasUse.delete(p.id);
    const s = this.spike, side = this.sideOf(p);
    if (p.act === 'arm') {
      if (!use || !p.spike || !vaultAt(this.map, p.body)) { p.act = ''; p.actT = 0; return; }
      p.actT += DT;
      if (Math.floor(p.actT / 0.4) !== Math.floor((p.actT - DT) / 0.4)) this.sound('arming', p, p.body.x, p.body.y, p.body.z, 13, undefined, true);
      if (p.actT >= RULES.armTime) this.armed(p);
      return;
    }
    if (p.act === 'disarm') {
      if (!use || s.state !== 'armed' || !this.canReachSpike(p)) { p.act = ''; p.actT = 0; return; }
      p.actT += DT;
      if (Math.floor(p.actT / 0.7) !== Math.floor((p.actT - DT) / 0.7)) this.sound('disarming', p, s.x, s.y, s.z, 12, undefined, true);
      if (p.actT >= p.actMax) { p.act = ''; p.defuses++; p.robj += 2; addMoney(p, ECONOMY.disarmPersonal); s.state = 'disarmed'; this.spikeEvent('disarmed', p); this.endRound('defend', 'disarm'); }
      return;
    }
    if (!use) return;
    if (p.body.ground && speedOf(p.body) < 3.5) {
      if (side === 'attack' && p.spike && this.phase === 'live' && vaultAt(this.map, p.body)) { p.act = 'arm'; p.actT = 0; p.actMax = RULES.armTime; p.arms.scope = 0; p.arms.reload = 0; this.spikeEvent('arming', p); return; }
      if (side === 'defend' && s.state === 'armed' && this.canReachSpike(p)) { p.act = 'disarm'; p.actT = 0; p.actMax = p.kit ? RULES.disarmTimeKit : RULES.disarmTime; p.arms.scope = 0; p.arms.reload = 0; return; }
    }
    if (edge) { const d = this.nearestDrop(p); if (d) this.take(p, d); }
  }
  canReachSpike(p: Player) {
    const s = this.spike, e = this.eye(p);
    return Math.hypot(s.x - p.body.x, s.z - p.body.z) < RULES.interactRange && Math.abs(s.y - p.body.y) < 1.2 && !this.world.blocked(e.x, e.y, e.z, s.x, s.y + 0.35, s.z, looseSight);
  }
  private armed(p: Player) {
    const d = dirFrom(p.body.yaw, 0), v = vaultAt(this.map, p.body)!;
    let x = p.body.x + d.x * 0.45, z = p.body.z + d.z * 0.45; if (!this.world.fits(x, z, 0.16, p.body.y, 0.5, 0.05)) { x = p.body.x; z = p.body.z; }
    p.act = ''; p.spike = false; p.plants++; p.robj += 2; addMoney(p, ECONOMY.armPersonal);
    this.spike = { state: 'armed', x, y: p.body.y, z, vault: v, time: RULES.armedTime, carrier: -1, beep: 0, seenByDef: true };
    this.armedThisRound = true; this.phase = 'armed'; this.timer = RULES.armedTime;
    this.spikeEvent('armed', p); this.emitAll({ t: 'phase', phase: 'armed', round: this.round });
    this.brains.onArmed(v);
  }
  /** Fixed, readable beep schedule: interval depends only on time remaining. */
  static beepInterval(left: number) { return left > 20 ? 1 : left > 10 ? 0.6 : left > 5 ? 0.35 : 0.17; }
  private stepSpike() {
    const s = this.spike;
    if (s.state === 'carried') { const p = this.players[s.carrier]; if (p) { s.x = p.body.x; s.y = p.body.y; s.z = p.body.z; } } else if (s.state === 'dropped') {
      s.time = Math.max(0, s.time - DT);
      if (!s.seenByDef && this.tick % 16 === 0) for (const d of this.living((1 - this.attackSquad) as 0 | 1)) { const e = this.eye(d); if (Math.hypot(s.x - e.x, s.z - e.z) < 30 && !this.world.blocked(e.x, e.y, e.z, s.x, s.y + 0.2, s.z)) { s.seenByDef = true; break; } }
    } else if (s.state === 'armed' && !this.roundOver) {
      s.time = this.timer; s.beep -= DT;
      if (s.beep <= 0) { s.beep += Room.beepInterval(this.timer); this.emitNear(s.x, s.y, s.z, 70, { t: 'sound', k: 'beep', id: -1, x: q2(s.x), y: q2(s.y), z: q2(s.z), v: 1 }); }
    }
  }
  private detonate() {
    const s = this.spike; s.state = 'detonated'; this.spikeEvent('detonated', null);
    this.emitAll({ t: 'boom', kind: 'spike', x: s.x, y: s.y, z: s.z });
    this.endRound('attack', 'detonation');
    for (const p of this.players) if (p.alive) { const d = Math.hypot(p.body.x - s.x, p.body.y - s.y, p.body.z - s.z); if (d < 19) this.hurt(p, null, 'spike', Math.floor(260 * (1 - d / 19)), 30, 'chest', d, false, p.armor > 0); }
  }

  // ------------------------------------------------------------------ utility
  throwNade(p: Player, kind: UtilityId, under: boolean) {
    const e = this.eye(p), b = launch(this.world, e.x, e.y, e.z, p.body.yaw, p.body.pitch, p.body.vx, p.body.vy, p.body.vz, under);
    p.receipts = p.receipts.filter((r) => r.item !== kind);
    this.nades.push({ ...b, id: this.nextId++, kind, owner: p.id, squad: p.squad, age: 0, pulses: 0, hp: 1 });
    this.sound('throw', p, e.x, e.y, e.z, 12, kind);
    this.brains.onThrow(p, kind);
  }
  private stepNades() {
    for (const n of [...this.nades]) {
      const own = this.players[n.owner];
      n.age += DT;
      const imp = stepNade(n, this.world, n.kind);
      if (imp > 1.2) this.sound('bounce', own, n.x, n.y, n.z, 16, n.kind, true);
      const def = UTILITY[n.kind];
      if (n.kind === 'pulse') {
        if (n.hp <= 0) { this.remove(n); this.emitNear(n.x, n.y, n.z, 40, { t: 'boom', kind: 'pulse', x: q2(n.x), y: q2(n.y), z: q2(n.z) }); continue; }
        if (n.age > def.fuse + n.pulses * 1.7) { n.pulses++; this.pulse(n); }
        if (n.pulses >= 2 && n.age > def.fuse + 2.2) this.remove(n);
        continue;
      }
      if (n.kind === 'thermite' && imp > 0 && n.vy >= 0 && this.world.support(n.x, n.z, 0.05, n.y, 0.05, 0.25) > -Infinity) { this.ignite(n); continue; }
      if (n.age < def.fuse) continue;
      this.remove(n);
      if (n.kind === 'veil') { this.veils.push({ id: n.id, x: n.x, y: n.y + 1.15, z: n.z, r: def.radius, age: 0, life: def.duration }); this.boom(n); } else if (n.kind === 'flash') { this.boom(n); this.flash(n); } else if (n.kind === 'frag') { this.boom(n); this.frag(n); } else this.ignite(n);
    }
  }
  private remove(n: Nade) { const i = this.nades.indexOf(n); if (i >= 0) this.nades.splice(i, 1); }
  private boom(n: Nade) { this.emitNear(n.x, n.y, n.z, 60, { t: 'boom', kind: n.kind, x: q2(n.x), y: q2(n.y), z: q2(n.z) }); this.brains.hear(this.players[n.owner], n.x, n.y, n.z, 40, 'throw'); }
  private ignite(n: Nade) {
    this.remove(n);
    const f = this.world.support(n.x, n.z, 0.05, n.y + 0.1, 0.02, 3);
    const cells = f === -Infinity ? [] : this.nav.flood({ x: n.x, y: f, z: n.z }, UTILITY.thermite.radius, 90);
    this.boom(n);
    if (cells.length) this.fires.push({ id: n.id, cells, pos: cells.map((c) => [q2(this.nav.x[c]), q2(this.nav.y[c]), q2(this.nav.z[c])]), age: 0, life: UTILITY.thermite.duration, owner: n.owner, squad: n.squad, tick: 0 });
  }
  /** Flash strength 0..1 for an eye: distance, facing and occlusion. */
  flashStrength(p: Player, x: number, y: number, z: number): number {
    const e = this.eye(p), dx = x - e.x, dy = y - e.y, dz = z - e.z, d = Math.hypot(dx, dy, dz);
    if (d > UTILITY.flash.radius || this.world.blocked(e.x, e.y, e.z, x, y + 0.05, z) || veilBlocks(this.veils, e.x, e.y, e.z, x, y, z)) return 0;
    const f = dirFrom(p.body.yaw, p.body.pitch), dot = d < 0.3 ? 1 : (dx * f.x + dy * f.y + dz * f.z) / d;
    const facing = dot > 0.55 ? 1 : dot > -0.1 ? 0.55 : 0.18;
    return facing * clamp(1.25 - d / 26, 0.25, 1);
  }
  private flash(n: Nade) {
    const o = this.players[n.owner];
    for (const p of this.players) {
      if (!p.alive || p.dummy) continue;
      const s = this.flashStrength(p, n.x, n.y, n.z); if (s < 0.12) continue;
      const dur = 0.35 + 2.7 * s; p.blind = Math.max(p.blind, dur); p.blindMax = Math.max(p.blind, 0.01);
      if (p.squad !== o.squad && dur > 0.9) o.blinds++;
      this.emitTo(p.id, { t: 'blind', dur }); this.brains.onBlind(p, dur);
    }
  }
  private frag(n: Nade) {
    const R = UTILITY.frag.radius, o = this.players[n.owner];
    for (const p of this.players) {
      if (!p.alive || (p.squad === n.squad && p.id !== n.owner)) continue;
      const c = { x: p.body.x, y: p.body.y + 0.9, z: p.body.z }, d = Math.hypot(c.x - n.x, c.y - n.y, c.z - n.z); if (d > R) continue;
      const open = [0.3, 0.9, 1.5].filter((h) => !this.world.blocked(n.x, n.y + 0.1, n.z, p.body.x, p.body.y + h, p.body.z)).length / 3; if (!open) continue;
      let dm = 112 * Math.pow(1 - d / R, 1.2) * (0.4 + 0.6 * open); const arm = p.armor > 0; if (arm) dm *= 0.62;
      this.hurt(p, o, 'frag', Math.floor(dm), arm ? 14 : 0, 'chest', d, false, arm);
    }
  }
  private pulse(n: Nade) {
    const wedges = new Set<number>(), R = UTILITY.pulse.radius;
    for (const p of this.players) {
      if (!p.alive || p.squad === n.squad) continue;
      const dx = p.body.x - n.x, dz = p.body.z - n.z, d = Math.hypot(dx, dz);
      if (d < R && Math.abs(p.body.y - n.y) < 4 && (speedOf(p.body) > 1.2 || p.dummy)) wedges.add(Math.round(((Math.atan2(dx, dz) + Math.PI * 2) % (Math.PI * 2)) / (Math.PI / 4)) % 8);
    }
    const w = [...wedges];
    for (const c of this.clients.values()) if (this.players[c.id].squad === n.squad || Math.hypot(this.ears(c).body.x - n.x, this.ears(c).body.z - n.z) < 24) c.events.push({ t: 'pulse', x: q2(n.x), y: q2(n.y), z: q2(n.z), wedges: this.players[c.id].squad === n.squad ? w : [], range: R });
    this.brains.onPulse(n.squad, n.x, n.z, w);
  }
  private stepFields() {
    for (const v of this.veils) v.age += DT;
    if (this.veils.length && this.veils[0].age > this.veils[0].life) this.veils = this.veils.filter((v) => v.age <= v.life);
    for (const f of this.fires) {
      f.age += DT;
      // a veil smothers the cells it covers
      if (this.tick % 8 === 0 && this.veils.length) { const keep = f.cells.map((_, i) => !this.veils.some((v) => Math.hypot(f.pos[i][0] - v.x, f.pos[i][2] - v.z) < veilRadius(v.age, v.life, v.r) * 0.9 && Math.abs(f.pos[i][1] - v.y) < 2.5)); if (keep.includes(false)) { f.cells = f.cells.filter((_, i) => keep[i]); f.pos = f.pos.filter((_, i) => keep[i]); if (!f.cells.length) f.age = f.life; } }
      if (++f.tick % 13 !== 0) continue; // ~5 Hz
      const owner = this.players[f.owner];
      for (const p of this.players) {
        if (!p.alive || (p.squad === f.squad && p.id !== f.owner)) continue;
        if (f.pos.some((c) => Math.abs(c[0] - p.body.x) < 0.38 && Math.abs(c[2] - p.body.z) < 0.38 && Math.abs(c[1] - p.body.y) < 0.6)) this.hurt(p, owner, 'thermite', 8, 0, 'leg', 0, false);
      }
    }
    if (this.fires.some((f) => f.age >= f.life)) this.fires = this.fires.filter((f) => f.age < f.life);
  }

  // ------------------------------------------------------------------ round flow
  private setPhase(ph: Phase, time: number) { this.phase = ph; this.timer = time; this.emitAll({ t: 'phase', phase: ph, round: this.round }); }
  private stepPhase() {
    if (this.phase === 'practice') { const p = this.players[0]; if (!p.alive && this.tick - p.diedAt > TICK_RATE * 1.5) this.respawnPractice(p); return; }
    this.timer -= DT;
    if (this.timer > 0) return;
    switch (this.phase) {
      case 'warmup': this.beginRound(true); break;
      case 'buy': this.recordRoundStart(); this.setPhase('live', RULES.roundTime); this.brains.onLive(); break;
      case 'live': this.endRound('defend', 'time'); break;
      case 'armed': this.detonate(); break;
      case 'roundEnd': this.nextRound(); break;
      case 'halftime': this.beginRound(true); break;
      case 'matchEnd': this.timer = 0; break;
    }
  }
  private recordRoundStart() {
    for (const s of [0, 1] as const) { const ps = this.squadPlayers(s); this.roundMoney[s] = ps.reduce((n, p) => n + p.money, 0); this.roundEquip[s] = ps.reduce((n, p) => n + equipValue(p), 0); }
  }
  private beginRound(reset: boolean) {
    this.round++; this.roundOver = false; this.armedThisRound = false; this.firstBlood = null; this.fast = false;
    this.nades = []; this.veils = []; this.fires = []; this.drops = []; this.contacts[0].clear(); this.contacts[1].clear();
    this.placeAll(reset);
    for (const c of this.clients.values()) { c.spec = -1; c.lastSeen.clear(); }
    const atk = this.living(this.attackSquad), bots = atk.filter((p) => p.bot), human = atk.find((p) => !p.bot);
    // a human attacker carries about one round in three; bots cover the rest
    const carrier = human && (!bots.length || this.rng.chance(0.35)) ? human : this.rng.pick(bots.length ? bots : atk);
    carrier.spike = true;
    this.spike = { state: 'carried', x: 0, y: 0, z: 0, vault: '', time: 0, carrier: carrier.id, beep: 0, seenByDef: false };
    this.setPhase('buy', RULES.buyTime);
    this.brains.onBuy();
  }
  endRound(winner: Team, reason: WinReason) {
    if (this.roundOver) return;
    this.roundOver = true;
    const ws = (winner === 'attack' ? this.attackSquad : 1 - this.attackSquad) as 0 | 1;
    this.score[ws]++;
    const income: [number, number] = [0, 0];
    for (const s of [0, 1] as const) {
      const won = s === ws; this.streak[s] = nextStreak(this.streak[s], won);
      income[s] = roundIncome({ won, team: s === this.attackSquad ? 'attack' : 'defend', streak: this.streak[s], reason, armed: this.armedThisRound });
      for (const p of this.squadPlayers(s)) addMoney(p, income[s]);
    }
    const cand = this.squadPlayers(ws).slice().sort((a, b) => (b.rk * 100 + b.rdmg * 0.4 + b.robj * 60) - (a.rk * 100 + a.rdmg * 0.4 + a.robj * 60));
    const m = cand[0], why = m.robj >= 2 && m.rk < 3 ? (reason === 'disarm' ? 'disarmed the Cipher' : `armed the Cipher${m.rk ? ` and took ${m.rk}` : ''}`) : m.rk ? `${m.rk} elimination${m.rk > 1 ? 's' : ''}, ${m.rdmg} damage` : `${m.rdmg} damage`;
    this.log.push({ round: this.round, winner, squad: ws, reason, vault: this.spike.vault, money: [...this.roundMoney], equip: [...this.roundEquip], alive: [this.living(0).length, this.living(1).length], mvp: m.id, first: this.firstBlood });
    for (const c of this.clients.values()) { const s = this.players[c.id].squad; c.events.push({ t: 'roundEnd', winner, reason, mvp: m.id, mvpWhy: why, income: income[s], note: s === ws ? 'Round win' : reason === 'time' && s === this.attackSquad ? 'Reduced loss reward: never armed' : `Loss bonus tier ${this.streak[s]}` }); }
    this.setPhase('roundEnd', RULES.roundEndTime);
  }
  private matchOver(): boolean {
    const [a, b] = this.score, hi = Math.max(a, b);
    return (hi >= this.fmt.roundsToWin && Math.abs(a - b) >= RULES.winBy) || a + b >= this.fmt.maxRounds;
  }
  private nextRound() {
    if (this.matchOver()) return this.finish();
    const played = this.score[0] + this.score[1], half = this.fmt.halfAfter;
    const ot = played >= half * 2 && (played - half * 2) % 2 === 0;
    if (played === half || ot) {
      this.attackSquad = (1 - this.attackSquad) as 0 | 1; this.streak = [0, 0];
      for (const p of this.players) { p.money = ot ? ECONOMY.overtime : ECONOMY.start; p.spike = false; }
      this.placeAll(true); this.spike.state = 'none'; this.nades = []; this.veils = []; this.fires = []; this.drops = [];
      this.emitAll({ t: 'swap' }); this.setPhase('halftime', RULES.halftimeTime);
      return;
    }
    this.beginRound(false);
  }
  private finish() {
    let w: 0 | 1 | -1 = this.score[0] > this.score[1] ? 0 : this.score[1] > this.score[0] ? 1 : -1;
    if (w === -1) { const d = (s: 0 | 1) => this.squadPlayers(s).reduce((n, p) => n + p.dmg, 0); w = d(0) >= d(1) ? 0 : 1; } // round-cap tie-break: total damage
    this.setPhase('matchEnd', 9999);
    for (const c of this.clients.values()) {
      this.result = {
        id: `${this.opts.seed.toString(36)}-${this.tick}`, ruleset: RULESET_VERSION, mapHash: this.mapHash, format: this.fmt.id, difficulty: this.opts.difficulty,
        winnerSquad: w, you: this.players[c.id].squad, score: [...this.score], rounds: this.log, roster: this.players.map((p) => ({ ...this.row(p, true), squad: p.squad })), endedAt: Date.now(), seconds: Math.round(this.tick / TICK_RATE),
      };
      c.events.push({ t: 'matchEnd', result: this.result });
    }
    if (!this.clients.size) this.result = { id: 'headless', ruleset: RULESET_VERSION, mapHash: this.mapHash, format: this.fmt.id, difficulty: this.opts.difficulty, winnerSquad: w, you: 0, score: [...this.score], rounds: this.log, roster: this.players.map((p) => ({ ...this.row(p, true), squad: p.squad })), endedAt: 0, seconds: Math.round(this.tick / TICK_RATE) };
  }

  private stepDummy(d: Player) {
    if (!d.alive) { if (this.practiceBots && this.tick - d.diedAt > TICK_RATE * 2) this.resetDummy(d, ...this.dummySpots.get(d.id)!); return; }
    let btn = 0; const s = this.dummySpots.get(d.id)!;
    if (this.practiceMoving) { const t = ((this.tick / TICK_RATE + d.id * 0.7) % 3); btn = t < 1.1 ? BTN.left : t > 1.5 && t < 2.6 ? BTN.right : 0; }
    this.runCmd(d, { ...d.lastCmd, btn, yaw: s[3], slot: -1 });
  }

  private updateContacts() {
    for (const s of [0, 1] as const) {
      const m = this.contacts[s];
      for (const [k, c] of m) if (this.tick - c.tick > TICK_RATE * 2.5) m.delete(k);
      for (const v of this.living(s)) {
        if (v.blind > 0.4) continue; const e = this.eye(v), f = dirFrom(v.body.yaw, v.body.pitch);
        for (const t of this.players) {
          if (!t.alive || t.squad === s || (m.get(t.id)?.tick === this.tick)) continue;
          const dx = t.body.x - e.x, dz = t.body.z - e.z, L = Math.hypot(dx, dz) || 1;
          if ((dx * f.x + dz * f.z) / L < 0.55 || !this.sees(e.x, e.y, e.z, t)) continue;
          m.set(t.id, { x: Math.round(t.body.x), z: Math.round(t.body.z), tick: this.tick });
        }
      }
    }
  }

  // ------------------------------------------------------------------ snapshots
  private row(p: Player, full: boolean): RosterRow {
    const a = p.arms;
    return {
      id: p.id, name: p.name, team: this.sideOf(p), bot: p.bot, alive: p.alive, k: p.k, d: p.d, a: p.a, dmg: p.dmg, hs: p.hs, plants: p.plants, defuses: p.defuses, first: p.first, trades: p.trades, udmg: p.udmg, blinds: p.blinds, connected: p.connected,
      money: full ? p.money : -1, hp: full ? p.hp : p.alive ? 100 : 0, loadout: '', prim: full && a.primary ? a.primary.id : '', side: full && a.sidearm ? a.sidearm.id : '', armor: full ? (p.armor > 0 ? (p.helmet ? 2 : 1) : 0) : 0, util: full ? [...a.util] : [], kit: full && p.kit, spike: full && p.spike,
    };
  }
  private actor(p: Player, first: boolean): ActorSnap {
    const b = p.body, a = p.arms, g = activeGun(a), d = activeDef(a);
    return {
      id: p.id, x: q3(b.x), y: q3(b.y), z: q3(b.z), yaw: q3(b.yaw), pitch: q3(b.pitch), crouch: q2(b.crouch), phase: q2(b.phase), speed: q2(speedOf(b)), move: q2(Math.atan2(b.vx, b.vz)), ground: b.ground,
      weapon: activeItem(a), spike: p.spike, act: p.act, reload: a.reload > 0 && d.reload ? q2(1 - a.reload / d.reload) : 0, blind: p.blind > 0.5, scope: a.scope,
      first: first ? { rp: q3(a.rp), ry: q3(a.ry), mag: g?.mag ?? 0, reserve: g?.reserve ?? 0, hp: p.hp, armor: p.armor, helmet: p.helmet, draw: d.draw ? q2(a.draw / d.draw) : 0, util: [...a.util], blind: q2(p.blind) } : undefined,
    };
  }

  /** Interest-filtered state for one client. Hidden live enemies are never included. */
  snapshot(id: number): Snapshot {
    const c = this.clients.get(id)!, p = this.players[id], side = this.sideOf(p);
    const viewer = p.alive || c.spec < 0 ? p : this.players[c.spec];
    const actors: ActorSnap[] = [];
    for (const t of this.players) {
      if (!t.alive || t.id === id) continue;
      if (t.squad === p.squad) { actors.push(this.actor(t, t.id === c.spec && !p.alive)); continue; }
      if (viewer.alive && this.potentiallyVisible(viewer, t)) c.lastSeen.set(t.id, this.tick);
      if (this.tick - (c.lastSeen.get(t.id) ?? -999) <= 8) actors.push(this.actor(t, false));
    }
    const s = this.spike, knows = side === 'attack' || s.state === 'armed' || s.state === 'disarmed' || s.state === 'detonated' || (s.state === 'dropped' && s.seenByDef);
    const drops: DropSnap[] = this.drops.filter((d) => Math.hypot(d.x - viewer.body.x, d.z - viewer.body.z) < 45).map((d) => ({ id: d.id, x: q2(d.x), y: q2(d.y), z: q2(d.z), yaw: q2(d.yaw), item: d.gun.id }));
    let self: SelfState | null = null;
    if (p.alive) self = {
      ack: c.ack, body: { ...p.body }, arms: { ...p.arms, primary: p.arms.primary && { ...p.arms.primary }, sidearm: p.arms.sidearm && { ...p.arms.sidearm }, util: [...p.arms.util] },
      hp: p.hp, armor: p.armor, helmet: p.helmet, kit: p.kit, spike: p.spike, money: p.money, act: p.act, actT: q2(p.actT), actMax: p.actMax, blind: q2(p.blind), blindMax: q2(p.blindMax), canBuy: this.canBuy(p), infinite: this.infinite, refunds: p.receipts.map((r) => r.item),
    };
    const events = c.events; c.events = [];
    const contacts = [...this.contacts[p.squad].values()].map((k) => ({ x: k.x, z: k.z, age: q2((this.tick - k.tick) / TICK_RATE) }));
    const snap: Snapshot = {
      tick: this.tick, time: this.tick / TICK_RATE, self, team: side, spectating: p.alive ? -1 : c.spec, actors,
      nades: this.nades.map((n) => ({ id: n.id, kind: n.kind, x: q2(n.x), y: q2(n.y), z: q2(n.z), team: n.squad === this.attackSquad ? 'attack' as const : 'defend' as const })).filter((n) => this.nades.find((k) => k.id === n.id)!.squad === p.squad || !this.world.blocked(viewer.body.x, viewer.body.y + eyeHeight(viewer.body), viewer.body.z, n.x, n.y + NADE_R, n.z, looseSight)),
      veils: this.veils.map((v) => ({ id: v.id, x: q2(v.x), y: q2(v.y), z: q2(v.z), r: v.r, age: q2(v.age), life: v.life })),
      fires: this.fires.map((f) => ({ id: f.id, cells: f.pos, age: q2(f.age), life: f.life, team: f.squad === this.attackSquad ? 'attack' : 'defend' })),
      drops, pulses: [],
      spike: knows ? { state: s.state, x: q2(s.x), y: q2(s.y), z: q2(s.z), vault: s.vault, time: q2(s.time), known: true } : { state: s.state === 'dropped' ? 'carried' : s.state, x: 0, y: 0, z: 0, vault: '', time: 0, known: false },
      round: { phase: this.phase, round: this.round, time: Math.max(0, q2(this.timer)), score: { attack: this.score[this.attackSquad], defend: this.score[1 - this.attackSquad] }, half: this.score[0] + this.score[1] >= this.fmt.halfAfter ? 2 : 1, format: this.fmt.id, paused: this.paused },
      contacts, events, mates: this.living(p.squad).map((m) => ({ id: m.id, x: q2(m.body.x), y: q2(m.body.y), z: q2(m.body.z), yaw: q2(m.body.yaw) })),
    };
    if (this.tick - c.rosterTick >= 12) { c.rosterTick = this.tick; snap.roster = this.players.filter((q) => !q.dummy).map((q) => this.row(q, q.squad === p.squad || this.phase === 'matchEnd')); }
    return snap;
  }
}

const looseSight = (s: { surface: string }) => s.surface === 'glass' || s.surface === 'rail' || s.surface === 'foliage';
export function clampToZone(b: { x: number; z: number; vx: number; vz: number }, z: { x0: number; x1: number; z0: number; z1: number }) {
  const x = clamp(b.x, z.x0, z.x1), zz = clamp(b.z, z.z0, z.z1);
  if (x !== b.x) { b.x = x; b.vx = 0; } if (zz !== b.z) { b.z = zz; b.vz = 0; }
}
export const SNAP_EVERY = SNAPSHOT_EVERY;
export { v3 };
export type { JoinOptions };
