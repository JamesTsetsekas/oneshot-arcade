import { clamp, dist2, dist3, hash32, lerp, Rng, type Vec3 } from '../shared/math';
import { ammoStack, rollChest, rollFloor, rollItem, rollLocker, rollWeapon, type LootSource, type LootState } from '../shared/content/loot';
import { BEACON, I_CELL, I_FLASK, I_MED, I_MIST, I_TRAUMA, ITEMS, THROW, VITALS, type Stack } from '../shared/content/items';
import { PACE, type Pace } from '../shared/content/storm';
import { AMMO_CAPS, falloffAt, weaponStats, WEAPONS, type WeaponStats } from '../shared/content/weapons';
import { MOVE } from '../shared/content/movement';
import {
  AF, INTEREST_RADIUS, LOOT_RADIUS, MAX_REWIND, RULES_VERSION, SNAP_EVERY, TICK,
  type Action, type ContainerType, type DamageCause, type Difficulty, type GameEvent, type MatchMode, type MatchResult, type NetActor, type NetContainer, type NetLoot, type NetProj, type Phase, type RosterEntry, type ServerMsg, type SkiffPath, type FieldPing,
} from '../shared/protocol';
import { heldWeapon, muzzleAt, pivotHeight } from '../shared/sim/aim';
import { addAmmo, cancelUse, stepPlayer, type SimCtx } from '../shared/sim/player';
import { B, clonePlayer, MODE, newPlayer, type Cmd, type PlayerSim } from '../shared/sim/state';
import type { World } from '../shared/world/layout';
import type { NavGrid } from '../shared/world/nav';
import { BotBrain, BOT_NAMES } from './bots';
import { hitPose, type Zone } from './hitbox';
import { fieldCandidates, Storm, type FieldCandidate } from './storm';

export const SEATS = 24;
const HIST = 12;

export interface Actor {
  id: number; name: string; sim: PlayerSim; bot: BotBrain | null; dummy: { x: number; y: number; z: number; move: number; yaw: number; respawn: number } | null;
  outfit: number; dye: number; sail: number;
  alive: boolean; place: number;
  hist: Float64Array; // ring of [time, x, y, z, low]
  contrib: Map<number, { dmg: number; t: number }>;
  hurtAt: number; hurtBy: number; hurtDir: [number, number];
  kills: number; assists: number; damage: number; taken: number; fired: number; hits: number; heads: number; stormDmg: number; distance: number; chests: number;
  lootLog: { t: number; s: Stack }[]; timeline: { t: number; text: string }[]; route: [number, number][];
  trail: { x: number; y: number; z: number; yaw: number; t: number }[]; trailT: number;
  px: number; pz: number; diedAt: number; heatT: number;
}

interface Session {
  id: number; actor: Actor; send(m: ServerMsg): void; queue: Cmd[]; ack: number; events: GameEvent[]; loot: Set<number>; boxes: Set<number>;
  spectate: number; spectateAt: number; budget: number; seenActs: Set<number>; ready: boolean; result: boolean;
}

export interface WorldLoot extends NetLoot { t: number; by?: number }
export interface Box extends NetContainer { tier: number; items: Stack[] | null; vy: number; radius: number }
interface Proj extends NetProj { owner: number; w: number; r: number; life: number; gravity: number; dist: number }

export interface MatchOptions { seed: number; mode: MatchMode; pace: Pace; difficulty: Difficulty; bots?: number; stagingTime?: number }

let candCache: FieldCandidate[] | null = null;

/** Authoritative match simulation. Transport-agnostic: runs in a worker, in Node, or inside tests. */
export class Match {
  readonly rng: Rng;
  readonly actors: Actor[] = [];
  private byId = new Map<number, Actor>();
  readonly loot = new Map<number, WorldLoot>();
  readonly boxes = new Map<number, Box>();
  readonly projs: Proj[] = [];
  readonly mists: { id: number; x: number; y: number; z: number; r: number; until: number; t0: number }[] = [];
  readonly sessions = new Map<number, Session>();
  storm: Storm | null = null;
  phase: Phase = 'staging';
  phaseEnds = 0;
  time = 0; tick = 0;
  skiff: SkiffPath | null = null;
  pings: FieldPing[] = [];
  drone: { x: number; y: number; z: number; yaw: number; hp: number; path: [number, number][]; i: number; pingT: number } | null = null;
  /** Gunshots and other sounds bots may legitimately hear this tick. */
  heard: { x: number; y: number; z: number; r: number; id: number; t: number }[] = [];
  lootState: LootState = { prototypes: 0 };
  winner: Actor | null = null;
  pathBudget = 0;
  private nextId = 1;
  private stormAnnounced = -1; private stormWarned = -1; private caravanDone = false; private capsules = 0;
  readonly deaths: { t: number; victim: number; killer: number; cause: DamageCause }[] = [];
  readonly tickMs: number[] = [];

  constructor(readonly world: World, readonly nav: NavGrid, readonly opts: MatchOptions) {
    this.rng = new Rng(opts.seed);
    this.phaseEnds = opts.mode === 'practice' ? 1e9 : (opts.stagingTime ?? 35);
    if (opts.mode === 'practice') this.setupPractice(); else this.setupPierGear();
    candCache ??= fieldCandidates(world, nav);
  }

  // ---------------------------------------------------------------- roster

  private spawnActor(name: string, outfit: number, dye: number, sail: number): Actor {
    const id = this.actors.length + 1;
    const pier = this.world.layout.pier, sp = pier.spawns[(id - 1) % pier.spawns.length]!;
    const a: Actor = {
      id, name, sim: newPlayer(id, sp.x, sp.y, sp.z, pier.yaw), bot: null, dummy: null, outfit, dye, sail, alive: true, place: 0,
      hist: new Float64Array(HIST * 5), contrib: new Map(), hurtAt: -99, hurtBy: 0, hurtDir: [0, 0], kills: 0, assists: 0, damage: 0, taken: 0, fired: 0, hits: 0, heads: 0, stormDmg: 0, distance: 0, chests: 0,
      lootLog: [], timeline: [], route: [], trail: [], trailT: 0, px: sp.x, pz: sp.z, diedAt: 0, heatT: 0,
    };
    this.actors.push(a); this.byId.set(id, a);
    return a;
  }

  join(clientId: number, info: { name: string; outfit: number; dye: number; sail: number }, send: (m: ServerMsg) => void): Actor {
    // Late arrivals during staging take over a bot's seat; the match never exceeds its seat count.
    const seat = this.actors.length >= SEATS ? this.actors.find((q) => q.bot && q.alive) : undefined;
    const a = seat ?? this.spawnActor('', 0, 0, 0);
    a.bot = null; Object.assign(a, { name: info.name.slice(0, 18) || 'Wayfarer', outfit: info.outfit | 0, dye: info.dye | 0, sail: info.sail | 0 });
    if (this.opts.mode === 'practice') { a.sim.hp = 55; a.sim.aegis = 10; }
    const s: Session = { id: clientId, actor: a, send, queue: [], ack: 0, events: [], loot: new Set(), boxes: new Set(), spectate: 0, spectateAt: 0, budget: 0.25, seenActs: new Set(), ready: false, result: false };
    this.sessions.set(clientId, s);
    if (seat) this.broadcast({ e: 'roster', r: this.roster() });
    return a;
  }

  /** Resume a seat a bot has been minding. Only a living actor can be taken back. */
  rejoin(clientId: number, actorId: number, send: (m: ServerMsg) => void): boolean {
    const a = this.byId.get(actorId);
    if (!a || !a.alive || !a.bot || this.phase === 'ended') return false;
    a.bot = null;
    this.sessions.set(clientId, { id: clientId, actor: a, send, queue: [], ack: 0, events: [], loot: new Set(), boxes: new Set(), spectate: 0, spectateAt: 0, budget: 0.25, seenActs: new Set(), ready: true, result: false });
    this.welcome(clientId);
    const s = this.sessions.get(clientId)!;
    if (this.skiff && this.phase === 'flight') s.events.push({ e: 'phase', phase: 'flight', ends: this.skiff.t1, skiff: this.skiff });
    if (this.storm) s.events.push({ e: 'storm', s: this.storm.view(this.time) }, { e: 'ping', p: this.pings });
    return true;
  }

  /** Bots take every seat humans did not. */
  fillBots(): void {
    if (this.opts.mode === 'practice') return;
    const names = this.rng.shuffle(BOT_NAMES.slice());
    const n = this.opts.bots ?? SEATS - this.actors.length;
    for (let i = 0; i < n; i++) {
      const a = this.spawnActor(names[i % names.length]!, this.rng.int(4), this.rng.int(8), this.rng.int(6));
      a.bot = new BotBrain(this, a, this.opts.difficulty, hash32(this.opts.seed, a.id));
    }
  }

  roster(): RosterEntry[] { return this.actors.map((a) => ({ id: a.id, name: a.name, bot: !!a.bot || !!a.dummy, outfit: a.outfit, dye: a.dye, sail: a.sail })); }

  welcome(clientId: number): void {
    const s = this.sessions.get(clientId)!;
    s.send({ t: 'welcome', id: s.actor.id, mode: this.opts.mode, seed: 0, mapHash: this.world.mapHash, rules: RULES_VERSION, roster: this.roster(), time: this.time });
    s.events.push({ e: 'phase', phase: this.phase, ends: this.phaseEnds });
  }

  leave(clientId: number): void {
    const s = this.sessions.get(clientId);
    if (!s) return;
    this.sessions.delete(clientId);
    if (s.actor.alive && this.phase !== 'ended') { // Hand a deserted seat to a bot instead of leaving a statue.
      s.actor.bot = new BotBrain(this, s.actor, 'relaxed', s.actor.id);
    }
  }

  get aliveActors(): Actor[] { return this.actors.filter((a) => a.alive && !a.dummy); }
  actor(id: number): Actor | undefined { return this.byId.get(id); }

  // ---------------------------------------------------------------- input

  input(clientId: number, cmds: Cmd[]): void {
    const s = this.sessions.get(clientId);
    if (!s) return;
    const lastQueued = s.queue.length ? s.queue[s.queue.length - 1]!.seq : s.ack;
    let last = lastQueued;
    for (const c of cmds) {
      if (!Number.isInteger(c.seq) || c.seq <= last || s.queue.length > 40) continue;
      if (![c.dt, c.mx, c.mz, c.yaw, c.pitch, c.vt].every(Number.isFinite)) continue;
      last = c.seq;
      s.queue.push({ seq: c.seq, dt: clamp(c.dt, 0.001, 0.05), mx: clamp(c.mx, -1, 1), mz: clamp(c.mz, -1, 1), yaw: c.yaw, pitch: clamp(c.pitch, -1.5, 1.5), b: c.b | 0, slot: clamp(c.slot | 0, 0, 4), vt: c.vt });
    }
  }

  action(clientId: number, n: number, act: Action): void {
    const s = this.sessions.get(clientId);
    if (!s || s.seenActs.has(n)) return; // retransmits never apply twice
    s.seenActs.add(n);
    s.events.push({ e: 'ack', n });
    const a = s.actor;
    switch (act.a) {
      case 'pickup': { const l = this.loot.get(act.id); if (l) this.pickup(a, l, act.swap); break; }
      case 'open': { const b = this.boxes.get(act.id); if (b) this.openBox(a, b); break; }
      case 'drop': this.dropSlot(a, act.slot | 0, act.n | 0); break;
      case 'dropAmmo': {
        const t = act.type | 0; if (t < 0 || t > 3) break;
        const k = clamp(act.n | 0, 0, a.sim.ammo[t]!); if (k > 0 && a.alive) { a.sim.ammo[t]! -= k; this.dropNear(a, { k: 2, id: t, r: 0, n: k }); } break;
      }
      case 'move': {
        const from = act.from | 0, to = act.to | 0, sl = a.sim.slots;
        if (from >= 0 && from < 5 && to >= 0 && to < 5 && from !== to && a.alive) {
          cancelUse(a.sim, this.ctxFor(a)); a.sim.reloadT = 0;
          const t = sl[from]!; const o = sl[to]!;
          if (t && o && t.k === 1 && o.k === 1 && t.id === o.id) { const m = Math.min(t.n, ITEMS[o.id]!.stack - o.n); o.n += m; t.n -= m; if (t.n <= 0) sl[from] = null; } else { sl[from] = o ?? null; sl[to] = t ?? null; }
        } break;
      }
      case 'ready': s.ready = true; if ([...this.sessions.values()].every((q) => q.ready) && this.phase === 'staging' && this.opts.mode === 'solo') this.phaseEnds = Math.min(this.phaseEnds, this.time + 3); break;
      case 'spectate': this.cycleSpectate(s, act.dir >= 0 ? 1 : -1); break;
      case 'reset': if (this.opts.mode === 'practice') this.respawnPractice(a); break;
    }
  }

  // ---------------------------------------------------------------- tick

  step(): void {
    const t0 = performance.now();
    this.tick++; this.time = this.tick * TICK;
    this.pathBudget = 3;
    if (this.tick % 15 === 0) this.heard = this.heard.filter((h) => this.time - h.t < 1.2);
    this.stepPhase();
    for (const s of this.sessions.values()) this.stepSession(s);
    for (const a of this.actors) {
      if (a.dummy) { this.stepDummy(a); continue; }
      if (a.bot && a.alive) stepPlayer(a.sim, a.bot.update(TICK), this.ctxFor(a));
      if (a.alive) this.stepVitals(a);
      this.record(a);
    }
    this.stepProjectiles();
    this.stepWorld();
    this.checkWinner();
    if (this.tick % SNAP_EVERY === 0) for (const s of this.sessions.values()) this.snapshot(s);
    this.flushEvents();
    const ms = performance.now() - t0;
    this.tickMs.push(ms); if (this.tickMs.length > 9000) this.tickMs.shift();
  }

  private stepSession(s: Session): void {
    const a = s.actor;
    // Time budget: a client may never simulate faster than real time beyond a small burst allowance.
    s.budget = Math.min(0.3, s.budget + TICK * 1.03);
    if (!a.alive) { const l = s.queue[s.queue.length - 1]; if (l) s.ack = l.seq; s.queue.length = 0; return; }
    const ctx = this.ctxFor(a);
    // Adaptive drain keeps the jitter buffer near one tick.
    let n = 0;
    while (s.queue.length && s.budget >= s.queue[0]!.dt - 1e-6 && n < 8) {
      const c = s.queue.shift()!;
      s.budget -= c.dt; s.ack = c.seq; n++;
      stepPlayer(a.sim, c, ctx);
      if (n >= 2 && s.queue.length <= 2) break;
    }
  }

  private ctxCache = new Map<number, SimCtx>();
  ctxFor(a: Actor): SimCtx {
    let c = this.ctxCache.get(a.id);
    if (!c) {
      c = {
        world: this.world, canFire: true, infinite: this.opts.mode === 'practice',
        onShot: (s, st, cam, len, dirs, cmd) => this.shoot(a, st, cam, len, dirs, cmd),
        onMove: (s, ev, v) => {
          if (ev === 'land' && v > MOVE.fallSafe && !this.peaceful) this.damage(a, (v - MOVE.fallSafe) * MOVE.fallDamage, null, 'fall', 'limb', -1);
          if (ev === 'touchdown') a.timeline.push({ t: this.time, text: `Landed at ${nearestPlace(s.x, s.z)}` });
          this.sound(ev, a.id, s.x, s.y, s.z, ev === 'sail' || ev === 'zip' || ev === 'vent' ? 70 : ev === 'jump' ? 16 : 26, v);
        },
        onUse: (s, item, stage) => { if (stage === 'done') this.applyItem(a, item); if (stage !== 'cancel') this.sound(stage === 'done' ? 'use-done' : 'use-start', a.id, s.x, s.y, s.z, 14, item); },
        onThrow: (s, item, dir) => {
          const m = muzzleAt(s);
          this.projs.push({ id: this.nextId++, kind: item === I_MIST ? 'mist' : 'orb', x: m.x, y: m.y + 0.2, z: m.z, vx: dir.x * THROW.speed + s.vx * 0.4, vy: dir.y * THROW.speed + 1.5, vz: dir.z * THROW.speed + s.vz * 0.4, owner: a.id, w: -1, r: 0, life: THROW.fuse, gravity: THROW.gravity, dist: 0 });
        },
        onBeacon: (s) => {
          const pts: [number, number, number, number, number][] = [];
          for (const o of this.actors) if (o !== a && !o.dummy) for (const p of o.trail) if (dist2(p.x, p.z, s.x, s.z) < BEACON.radius && this.time - p.t < BEACON.memory) pts.push([p.x, p.y, p.z, p.yaw, this.time - p.t]);
          this.emitTo(a, { e: 'trail', pts, until: this.time + BEACON.time });
          this.sound('beacon', a.id, s.x, s.y, s.z, 50);
        },
        onMelee: (s) => this.melee(a, s),
        onReload: (s, st, stage) => this.sound(stage === 'shell' ? 'shell' : `reload-${stage}`, a.id, s.x, s.y, s.z, 15, st.def.id),
        onCharge: (s) => this.sound('charge', a.id, s.x, s.y, s.z, 60),
        onEquip: () => undefined,
      };
      this.ctxCache.set(a.id, c);
    }
    c.canFire = this.phase !== 'flight' || a.sim.mode !== MODE.SKIFF;
    return c;
  }

  /** True while damage between players is disabled. */
  get peaceful(): boolean { return this.phase === 'staging' || this.phase === 'ended' || this.opts.mode === 'practice'; }

  private stepPhase(): void {
    if (this.opts.mode === 'practice') return;
    if (this.phase === 'staging' && this.time >= this.phaseEnds) this.launch();
    else if (this.phase === 'flight') {
      const k = this.skiff!, t = clamp((this.time - k.t0) / (k.t1 - k.t0), 0, 1);
      const x = lerp(k.x0, k.x1, t), z = lerp(k.z0, k.z1, t), yaw = Math.atan2(k.x1 - k.x0, k.z1 - k.z0);
      let aboard = 0;
      for (const a of this.actors) {
        if (a.sim.mode !== MODE.SKIFF) continue;
        const s = a.sim;
        const seat = a.id - 1; const lx = ((seat % 4) - 1.5) * 1.3, lz = (Math.floor(seat / 4) - 2.5) * 1.6;
        s.x = x + lx * Math.cos(yaw) + lz * Math.sin(yaw); s.z = z - lx * Math.sin(yaw) + lz * Math.cos(yaw); s.y = k.y;
        s.vx = ((k.x1 - k.x0) / (k.t1 - k.t0)); s.vz = (k.z1 - k.z0) / (k.t1 - k.t0); s.vy = 0;
        const sess = [...this.sessions.values()].find((q) => q.actor === a);
        const want = a.bot ? a.bot.wantsJump() : !!sess && sess.queue.some((c) => (c.b & B.JUMP) !== 0);
        if ((want && this.time >= k.open) || t >= 0.995) {
          s.mode = MODE.FREEFALL; s.modeT = 0; s.y -= 3; s.vy = -6; s.vx *= 0.5; s.vz *= 0.5; s.prevB = B.JUMP;
          this.sound('jump-out', a.id, s.x, s.y, s.z, 120);
        } else aboard++;
      }
      if (aboard === 0 && t >= 1) { this.phase = 'battle'; this.phaseEnds = 0; this.broadcast({ e: 'phase', phase: 'battle', ends: 0 }); }
    }
  }

  launch(): void {
    this.phase = 'flight';
    const r = this.rng, ang = r.range(0, Math.PI * 2), off = r.range(-130, 130), L = 560;
    const dx = Math.sin(ang), dz = Math.cos(ang), t0 = this.time, dur = (L * 2) / 34;
    const cl = (v: number): number => clamp(v, -585, 585);
    this.skiff = { x0: cl(-dx * L + dz * off), z0: cl(-dz * L - dx * off), x1: cl(dx * L + dz * off), z1: cl(dz * L - dx * off), y: 235, t0, t1: t0 + dur, open: t0 + 3 };
    this.loot.clear(); this.boxes.clear(); this.projs.length = 0; this.mists.length = 0;
    this.broadcast({ e: 'loot-', ids: [-1] }); this.broadcast({ e: 'box-', ids: [-1] });
    for (const s of this.sessions.values()) { s.loot.clear(); s.boxes.clear(); }
    this.seedLoot();
    for (const a of this.actors) {
      const n = newPlayer(a.id, this.skiff.x0, this.skiff.y, this.skiff.z0, Math.atan2(dx, dz));
      n.mode = MODE.SKIFF; n.prevB = a.sim.prevB; n.pitch = -0.4;
      Object.assign(a.sim, n);
      a.trail = []; a.distance = 0; a.fired = a.hits = a.heads = 0; a.damage = 0; a.lootLog = []; a.px = n.x; a.pz = n.z; a.route = []; a.timeline = [{ t: this.time, text: 'Skiff departed' }];
      a.bot?.chooseDrop();
    }
    this.storm = new Storm(this.opts.seed, candCache!, this.time, PACE[this.opts.pace]);
    this.phaseEnds = this.skiff.t1;
    this.broadcast({ e: 'phase', phase: 'flight', ends: this.skiff.t1, skiff: this.skiff });
    this.broadcast({ e: 'storm', s: this.storm.view(this.time) });
    this.broadcast({ e: 'announce', k: 'drop' });
  }

  private stepVitals(a: Actor): void {
    const s = a.sim, dt = TICK;
    if (s.aegisDelay > 0) s.aegisDelay -= dt;
    else if (s.aegis < VITALS.aegis) { if (s.aegis <= 0.01 || Math.abs(s.aegis % 50) < 0.01) this.emitTo(a, { e: 'sound', k: 'aegis-up', id: a.id, x: s.x, y: s.y, z: s.z }); s.aegis = Math.min(VITALS.aegis, s.aegis + VITALS.aegisRate * dt); }
    const d = dist2(s.x, s.z, a.px, a.pz);
    if (d < 6) a.distance += d; a.px = s.x; a.pz = s.z;
    a.trailT -= dt;
    if (a.trailT <= 0) {
      a.trailT = 0.5;
      if (s.grounded && Math.hypot(s.vx, s.vz) > 1) { a.trail.push({ x: s.x, y: s.y, z: s.z, yaw: Math.atan2(s.vx, s.vz), t: this.time }); if (a.trail.length > 44) a.trail.shift(); }
      if (this.tick % 90 < 15 && this.phase !== 'staging') a.route.push([Math.round(s.x), Math.round(s.z)]);
      // Footsteps bots can hear.
      if (s.grounded && !s.crouch && Math.hypot(s.vx, s.vz) > 4.9) this.heard.push({ x: s.x, y: s.y, z: s.z, r: s.sprint ? 17 : 11, id: a.id, t: this.time });
    }
    // Riftstorm.
    if (this.storm && s.mode !== MODE.SKIFF && this.phase !== 'ended' && this.tick % 15 === 0) {
      const c = this.storm.circle(this.time);
      if (c.active && dist2(s.x, s.z, c.x, c.z) > c.r) this.damage(a, c.dps * 0.5, null, 'storm', 'limb', -1);
    }
    // Heat channels.
    if (s.grounded) for (const h of this.world.layout.hazards) {
      if (s.y > h.y || Math.abs(s.x - h.x) > 25 || Math.abs(s.z - h.z) > 25 || s.y < h.y - 2) continue;
      const dx = s.x - h.x, dz = s.z - h.z, c = Math.cos(h.yaw), n = Math.sin(h.yaw);
      if (Math.abs(dx * c - dz * n) < h.hx && Math.abs(dx * n + dz * c) < h.hz) { a.heatT += dt; if (a.heatT > 0.25) { a.heatT = 0; this.damage(a, h.dps * 0.25, null, 'heat', 'limb', -1); } }
    }
    // Ammo and matching stacks are swept up on contact.
    if (this.tick % 4 === a.id % 4 && s.mode === MODE.FOOT) for (const l of this.loot.values()) {
      if (Math.abs(l.x - s.x) > 1.4 || Math.abs(l.z - s.z) > 1.4 || Math.abs(l.y - s.y) > 1.6 || this.time - l.t < 0.55 || l.by === a.id) continue; // never re-collect what you just dropped
      if (l.s.k === 2 && s.ammo[l.s.id]! < AMMO_CAPS[l.s.id as 0]!) this.pickup(a, l, false);
      else if (l.s.k === 1 && s.slots.some((q) => q && q.k === 1 && q.id === l.s.id && q.n + l.s.n <= ITEMS[l.s.id]!.stack)) this.pickup(a, l, false);
    }
    if (this.opts.mode !== 'solo' || this.phase === 'staging') { if (s.y < 25 && s.mode !== MODE.SKIFF) this.respawnPractice(a); }
  }

  private respawnPractice(a: Actor): void {
    const p = this.world.layout.pier.spawns[(a.id - 1) % 24]!;
    Object.assign(a.sim, { x: p.x, y: p.y, z: p.z, vx: 0, vy: 0, vz: 0, mode: MODE.FOOT, modeT: 0, grounded: 0, link: -1, slideT: 0 });
  }

  private record(a: Actor): void {
    const i = (this.tick % HIST) * 5, s = a.sim, h = a.hist;
    h[i] = this.time; h[i + 1] = s.x; h[i + 2] = s.y; h[i + 3] = s.z; h[i + 4] = s.crouch || s.slideT > 0 ? 1 : 0;
  }
  /** Pose at a past server time, interpolated between recorded ticks. */
  poseAt(a: Actor, time: number): { x: number; y: number; z: number; low: boolean } {
    const s = a.sim, h = a.hist;
    if (time >= this.time - 0.001) return { x: s.x, y: s.y, z: s.z, low: !!s.crouch || s.slideT > 0 };
    const f = time / TICK, k0 = Math.floor(f), t = f - k0;
    const i0 = (((k0 % HIST) + HIST) % HIST) * 5, i1 = (((k0 + 1) % HIST + HIST) % HIST) * 5;
    if (Math.abs(h[i0]! - k0 * TICK) > 0.02) return { x: s.x, y: s.y, z: s.z, low: !!s.crouch };
    if (Math.abs(h[i1]! - (k0 + 1) * TICK) > 0.02) return { x: h[i0 + 1]!, y: h[i0 + 2]!, z: h[i0 + 3]!, low: h[i0 + 4]! > 0 };
    return { x: lerp(h[i0 + 1]!, h[i1 + 1]!, t), y: lerp(h[i0 + 2]!, h[i1 + 2]!, t), z: lerp(h[i0 + 3]!, h[i1 + 3]!, t), low: h[i0 + 4]! > 0 };
  }

  // ---------------------------------------------------------------- combat

  private traceActors(o: Vec3, d: Vec3, maxT: number, shooter: number, time: number): { a: Actor; t: number; zone: Zone } | null {
    let best: { a: Actor; t: number; zone: Zone } | null = null;
    for (const a of this.actors) {
      if (!a.alive || a.id === shooter || a.sim.mode === MODE.SKIFF) continue;
      const h = hitPose(o, d, this.poseAt(a, time));
      if (h && h.t < maxT && (!best || h.t < best.t)) best = { a, t: h.t, zone: h.zone };
    }
    return best;
  }

  private shoot(a: Actor, st: WeaponStats, cam: Vec3, len: number, dirs: Vec3[], cmd: Cmd): void {
    const s = a.sim, d = st.def, col = this.world.col;
    const seen = a.bot ? this.time : clamp(cmd.vt, this.time - MAX_REWIND, this.time);
    a.fired++;
    const m = muzzleAt(s), ends: [number, number, number][] = [], hitMask: number[] = [];
    this.heard.push({ x: s.x, y: s.y, z: s.z, r: st.audible, id: a.id, t: this.time });
    const totals = new Map<Actor, { dmg: number; head: boolean; t: number }>();
    for (const dir of dirs) {
      // 1. Camera ray finds the point under the crosshair, starting level with the player.
      const o = { x: cam.x + dir.x * len, y: cam.y + dir.y * len, z: cam.z + dir.z * len };
      const wh = col.raycast(o.x, o.y, o.z, dir.x, dir.y, dir.z, d.range);
      const ah = this.traceActors(o, dir, wh ? wh.t : d.range, a.id, seen);
      const dt = this.traceDrone(o, dir, wh ? wh.t : d.range);
      const t = Math.min(ah ? ah.t + 0.15 : 1e9, dt ?? 1e9, wh ? wh.t : d.range);
      const target = { x: o.x + dir.x * t, y: o.y + dir.y * t, z: o.z + dir.z * t };
      // 2. Muzzle ray decides what is really hit, so corners cannot be cheated.
      let mx = target.x - m.x, my = target.y - m.y, mz = target.z - m.z;
      const ml = Math.hypot(mx, my, mz) || 1; mx /= ml; my /= ml; mz /= ml;
      const forward = mx * dir.x + my * dir.y + mz * dir.z > 0.2;
      const md = forward ? { x: mx, y: my, z: mz } : dir;
      if (d.projectile) {
        const p = d.projectile;
        this.projs.push({ id: this.nextId++, kind: d.mode === 'orb' ? 'gale' : 'rail', x: m.x, y: m.y, z: m.z, vx: md.x * st.projSpeed, vy: md.y * st.projSpeed + (d.mode === 'orb' ? 2 : 0), vz: md.z * st.projSpeed, owner: a.id, w: d.id, r: st.rarity, life: d.mode === 'orb' ? 4 : 2, gravity: p.gravity, dist: 0 });
        ends.push([target.x, target.y, target.z]); hitMask.push(0);
        continue;
      }
      const reach = Math.min(d.range, ml + 0.4);
      const wh2 = col.raycast(m.x, m.y, m.z, md.x, md.y, md.z, reach);
      const ah2 = this.traceActors(m, md, wh2 ? wh2.t : reach, a.id, seen);
      const dr = this.traceDrone(m, md, ah2 ? ah2.t : wh2 ? wh2.t : reach);
      if (dr !== null) {
        this.hitDrone(a, st.damage * falloffAt(d, dr)); ends.push([m.x + md.x * dr, m.y + md.y * dr, m.z + md.z * dr]); hitMask.push(2); continue;
      }
      if (ah2) {
        const mul = (ah2.zone === 'head' ? st.head : ah2.zone === 'limb' ? d.limb : 1) * falloffAt(d, ah2.t);
        const e = totals.get(ah2.a) ?? { dmg: 0, head: false, t: ah2.t };
        e.dmg += st.damage * mul; e.head ||= ah2.zone === 'head'; totals.set(ah2.a, e);
        ends.push([m.x + md.x * ah2.t, m.y + md.y * ah2.t, m.z + md.z * ah2.t]); hitMask.push(2);
      } else {
        const tt = wh2 ? wh2.t : reach;
        ends.push([m.x + md.x * tt, m.y + md.y * tt, m.z + md.z * tt]); hitMask.push(wh2 ? 1 : 0);
      }
    }
    if (totals.size) { a.hits++; if ([...totals.values()].some((e) => e.head)) a.heads++; }
    for (const [v, e] of totals) {
      const cap = d.aggregateCap ? d.aggregateCap * (st.damage / d.damage) : 1e9;
      this.damage(v, Math.min(cap, e.dmg), a, 'gun', e.head ? 'head' : 'torso', d.id);
      if (st.push > 0 && !d.projectile) this.shove(v, s.x, s.y, s.z, st.push);
    }
    this.near(s.x, s.z, Math.max(st.audible, 60), { e: 'shot', id: a.id, w: d.id, r: st.rarity, x: m.x, y: m.y, z: m.z, to: ends, hit: hitMask });
  }

  private melee(a: Actor, s: PlayerSim): void {
    this.sound('melee', a.id, s.x, s.y, s.z, 18);
    const fx = Math.sin(s.yaw), fz = Math.cos(s.yaw);
    let best: Actor | null = null, bd = 2.5;
    for (const o of this.actors) {
      if (o === a || !o.alive) continue;
      const dx = o.sim.x - s.x, dz = o.sim.z - s.z, d = Math.hypot(dx, dz);
      if (d < bd && Math.abs(o.sim.y - s.y) < 1.6 && (dx * fx + dz * fz) / (d || 1) > 0.5 && this.world.col.clear(s.x, s.y + 1.2, s.z, o.sim.x, o.sim.y + 1.1, o.sim.z)) { best = o; bd = d; }
    }
    if (best) { this.damage(best, 34, a, 'melee', 'torso', -1); this.shove(best, s.x, s.y, s.z, 5); }
  }

  shove(v: Actor, x: number, y: number, z: number, power: number): void {
    const s = v.sim;
    if (v.dummy || !v.alive || s.mode === MODE.SKIFF || s.mode === MODE.MANTLE) return;
    const dx = s.x - x, dz = s.z - z, d = Math.hypot(dx, dz) || 1;
    s.vx += (dx / d) * power; s.vz += (dz / d) * power; s.vy = Math.max(s.vy, power * 0.62); s.grounded = 0; s.slideT = 0; s.y += 0.05;
    if (s.mode === MODE.ZIP || s.mode === MODE.ASCEND) { s.mode = MODE.FOOT; s.modeT = 0; }
  }

  damage(v: Actor, amount: number, from: Actor | null, cause: DamageCause, zone: Zone, weapon: number): void {
    if (!v.alive || amount <= 0) return;
    const s = v.sim;
    if (this.peaceful && !v.dummy && !(this.opts.mode === 'practice' && (cause === 'heat' || cause === 'fall'))) return;
    if (this.opts.mode === 'practice' && !v.dummy) amount = Math.min(amount, Math.max(0, s.hp + s.aegis + s.reserve - 15));
    if (amount <= 0) return;
    const hadShield = s.aegis + s.reserve > 0.5;
    let left = amount;
    const a = Math.min(s.aegis, left); s.aegis -= a; left -= a;
    const r = Math.min(s.reserve, left); s.reserve -= r; left -= r;
    const h = Math.min(s.hp, left); s.hp -= h;
    const dealt = a + r + h, broke = hadShield && s.aegis + s.reserve <= 0.01;
    s.aegisDelay = VITALS.aegisDelay;
    if (s.useT > 0 && s.useItem >= 0 && ITEMS[s.useItem]!.interruptible) cancelUse(s, this.ctxFor(v));
    v.taken += dealt; v.hurtAt = this.time;
    if (cause === 'storm') v.stormDmg += dealt;
    let dx = 0, dz = 0;
    if (from && from !== v) {
      from.damage += dealt;
      const c = v.contrib.get(from.id) ?? { dmg: 0, t: 0 }; c.dmg += dealt; c.t = this.time; v.contrib.set(from.id, c);
      dx = from.sim.x - s.x; dz = from.sim.z - s.z; const l = Math.hypot(dx, dz) || 1; dx /= l; dz /= l;
      v.hurtBy = from.id; v.hurtDir = [dx, dz];
    }
    const dead = s.hp <= 0.01;
    this.emitTo(v, { e: 'hurt', dmg: dealt, dx, dz, cause, broke });
    if (from && from !== v) this.emitTo(from, { e: 'hit', dmg: dealt, kind: zone === 'head' ? (hadShield ? 'headshield' : 'head') : hadShield ? 'shield' : 'health', broke, kill: dead, x: s.x, y: s.y + 1.3, z: s.z, target: v.id });
    if (broke) this.sound('shield-break', v.id, s.x, s.y + 1, s.z, 45);
    if (dead) this.kill(v, from, cause, weapon, zone === 'head');
  }

  private kill(v: Actor, from: Actor | null, cause: DamageCause, weapon: number, head: boolean): void {
    if (v.dummy) { v.alive = false; v.dummy.respawn = 2.5; v.contrib.clear(); return; }
    // Environmental deaths credit the most damaging attacker of the last 12 seconds.
    const recent = [...v.contrib].filter(([, c]) => this.time - c.t < 12).sort((p, q) => q[1].dmg - p[1].dmg);
    const killer = from && from !== v ? from : recent.length ? this.byId.get(recent[0]![0])! : null;
    const place = this.aliveActors.length;
    v.alive = false; v.place = place; v.diedAt = this.time; v.sim.mode = MODE.DEAD; v.sim.vx = v.sim.vy = v.sim.vz = 0;
    v.timeline.push({ t: this.time, text: killer ? `Eliminated by ${killer.name}` : cause === 'storm' ? 'Lost to the Riftstorm' : 'Eliminated by the island' });
    const assist: number[] = [];
    for (const [id, c] of recent) if (c.dmg >= 20 && id !== killer?.id) { assist.push(id); this.byId.get(id)!.assists++; }
    if (killer) { killer.kills++; killer.timeline.push({ t: this.time, text: `Eliminated ${v.name}` }); killer.bot?.onKill(v); }
    this.deaths.push({ t: this.time, victim: v.id, killer: killer?.id ?? 0, cause });
    this.broadcast({ e: 'kill', killer: killer?.id ?? 0, victim: v.id, cause, w: weapon, head, assist, dist: killer ? dist3(killer.sim, v.sim) : 0 });
    this.spillInventory(v);
    for (const s of this.sessions.values()) {
      if (s.actor === v) { s.spectate = killer?.id ?? 0; s.spectateAt = this.time + 3; this.emitTo(v, { e: 'dead', place, by: killer?.id ?? 0 }); this.sendResult(s); }
      else if (s.spectate === v.id) { s.spectate = killer?.id ?? 0; s.spectateAt = this.time + 1.5; }
    }
  }

  // ---------------------------------------------------------------- inventory and loot

  private applyItem(a: Actor, item: number): void {
    const s = a.sim;
    if (item === I_MED) s.hp = Math.min(100, s.hp + VITALS.med);
    else if (item === I_TRAUMA) s.hp = 100;
    else if (item === I_FLASK) s.reserve = Math.min(VITALS.reserve, s.reserve + VITALS.flask);
    else if (item === I_CELL) s.aegisDelay = 0;
  }

  addLoot(x: number, y: number, z: number, s: Stack, from?: [number, number, number]): WorldLoot {
    const l: WorldLoot = { id: this.nextId++, x, y, z, s, t: this.time };
    if (from) l.from = from;
    this.loot.set(l.id, l);
    return l;
  }
  removeLoot(id: number): void { this.loot.delete(id); for (const s of this.sessions.values()) if (s.loot.delete(id)) s.events.push({ e: 'loot-', ids: [id], taken: true }); }
  private countLoot(l: WorldLoot): void { for (const s of this.sessions.values()) if (s.loot.has(l.id)) s.events.push({ e: 'lootn', id: l.id, n: l.s.n }); }

  /** Settled, reachable spot around a point. */
  private settle(x: number, y: number, z: number, i: number, r0 = 0.9): Vec3 {
    const col = this.world.col;
    for (let k = 0; k < 10; k++) {
      const a = i * 2.399 + k * 1.1, r = r0 + (i % 3) * 0.35 - k * 0.07, px = x + Math.sin(a) * r, pz = z + Math.cos(a) * r;
      const f = col.floor(px, pz, y + 0.9, 0.1).y;
      if (Math.abs(f - y) < 1.3 && col.clear(x, y + 0.8, z, px, f + 0.5, pz)) return { x: px, y: f + 0.03, z: pz };
    }
    return { x, y: col.floor(x, z, y + 0.6, 0.1).y + 0.03, z };
  }

  private dropNear(a: Actor, s: Stack): void {
    const q = a.sim, p = this.settle(q.x + Math.sin(q.yaw) * 1.1, q.y, q.z + Math.cos(q.yaw) * 1.1, this.nextId, 0.35);
    const l = this.addLoot(p.x, p.y, p.z, s, [q.x, q.y + 1.1, q.z]); l.by = a.id;
  }

  private dropSlot(a: Actor, slot: number, n: number): void {
    const s = a.sim, k = s.slots[slot];
    if (!k || !a.alive || s.mode === MODE.SKIFF) return;
    if (slot === s.slot) { cancelUse(s, this.ctxFor(a)); s.reloadT = 0; s.charge = 0; }
    if (k.k === 1 && n > 0 && n < k.n) { k.n -= n; this.dropNear(a, { ...k, n }); } else { s.slots[slot] = null; this.dropNear(a, k); }
    this.sound('drop', a.id, s.x, s.y, s.z, 12);
  }

  pickup(a: Actor, l: WorldLoot, swap: boolean): boolean {
    const s = a.sim;
    if (!a.alive || s.mode === MODE.SKIFF || Math.hypot(l.x - s.x, l.z - s.z) > 3.1 || Math.abs(l.y - s.y) > 2.6) return false;
    if (!this.world.col.clear(s.x, s.y + 1.3, s.z, l.x, l.y + 0.35, l.z)) return false;
    const it = l.s, got = (n: number): void => {
      this.emitTo(a, { e: 'got', s: { ...it }, n });
      if (it.k !== 2) { a.lootLog.push({ t: this.time, s: { ...it } }); if (a.lootLog.length > 40) a.lootLog.shift(); }
      this.sound('pickup', a.id, s.x, s.y, s.z, 14, it.r);
      if (this.opts.mode === 'practice' || this.phase === 'staging') this.restock(l);
    };
    if (it.k === 2) {
      const n = addAmmo(s, it.id, it.n);
      if (n <= 0) { this.emitTo(a, { e: 'full', why: 'Ammo pouch is full' }); return false; }
      it.n -= n; got(n);
      if (it.n <= 0) this.removeLoot(l.id); else this.countLoot(l);
      return true;
    }
    if (it.k === 1) {
      let left = it.n; const max = ITEMS[it.id]!.stack;
      for (const q of s.slots) if (q && q.k === 1 && q.id === it.id && q.n < max && left > 0) { const m = Math.min(left, max - q.n); q.n += m; left -= m; }
      if (left < it.n) { got(it.n - left); it.n = left; if (left <= 0) { this.removeLoot(l.id); return true; } this.countLoot(l); if (!swap) return true; }
    }
    let slot = s.slots[s.slot] === null ? s.slot : s.slots.indexOf(null);
    if (slot < 0) {
      if (!swap) { this.emitTo(a, { e: 'full', why: 'Inventory full. Hold E to swap' }); return false; }
      slot = s.slot;
      const old = s.slots[slot]!;
      s.slots[slot] = null; cancelUse(s, this.ctxFor(a)); s.reloadT = 0; s.charge = 0;
      this.addLoot(l.x, l.y, l.z, old).by = a.id;
    }
    s.slots[slot] = { ...it };
    if (slot === s.slot) s.equipT = it.k === 0 ? weaponStats(it.id, it.r).def.equip : 0.25;
    got(it.n);
    this.removeLoot(l.id);
    return true;
  }

  private restock(l: WorldLoot): void { if (this.loot.has(l.id) && (l.s.k !== 2 || l.s.n <= 0)) this.addLoot(l.x, l.y, l.z, { ...l.s, n: l.s.k === 0 ? weaponStats(l.s.id, l.s.r).mag : l.s.k === 1 ? ITEMS[l.s.id]!.stack : ammoStack(l.s.id, 2).n }).t = this.time + 1; }

  addBox(type: ContainerType, x: number, y: number, z: number, yaw: number, tier: number, items: Stack[] | null, extra: Partial<Box> = {}): Box {
    const b: Box = { id: this.nextId++, type, x, y, z, yaw, open: false, tier, items, vy: 0, radius: 0, ...extra };
    this.boxes.set(b.id, b);
    return b;
  }

  openBox(a: Actor, b: Box): boolean {
    const s = a.sim;
    if (!a.alive || b.open || b.vy !== 0 || Math.hypot(b.x - s.x, b.z - s.z) > 3 || Math.abs(b.y - s.y) > 2.4) return false;
    if (!this.world.col.clear(s.x, s.y + 1.3, s.z, b.x + Math.sin(b.yaw) * 0.3, b.y + 0.7, b.z + Math.cos(b.yaw) * 0.3)) return false;
    b.open = true; a.chests++;
    const src: LootSource = b.type === 'capsule' ? 'capsule' : b.type === 'caravan' ? 'caravan' : b.vault ? 'vault' : 'chest';
    const items = b.items ?? (b.type === 'locker' ? rollLocker(this.rng) : rollChest(this.rng, src, b.tier, this.lootState));
    const fx = b.x + Math.sin(b.yaw) * 0.75, fz = b.z + Math.cos(b.yaw) * 0.75;
    items.forEach((it, i) => { const p = this.settle(fx, b.y, fz, i, 0.65); this.addLoot(p.x, p.y, p.z, it, [b.x, b.y + 0.7, b.z]); });
    this.near(b.x, b.z, 140, { e: 'boxopen', id: b.id });
    this.sound('chest-open', a.id, b.x, b.y, b.z, 28);
    this.pings = this.pings.filter((p) => p.id !== b.id); this.broadcast({ e: 'ping', p: this.pings });
    return true;
  }

  private spillInventory(v: Actor): void {
    const s = v.sim, y = this.world.col.floor(s.x, s.z, s.y + 0.6).y;
    if (y < -1) return; // lost to the water
    const items = s.slots.filter((k): k is Stack => !!k).map((k) => ({ ...k }));
    s.ammo.forEach((n, t) => { if (n > 0) items.push({ k: 2, id: t, r: 0, n }); });
    s.slots = [null, null, null, null, null]; s.ammo = [0, 0, 0, 0];
    if (!items.length) return;
    // Two priority items stay visible; everything else waits inside the cache.
    const best = items.filter((i) => i.k === 0).sort((p, q) => q.r - p.r)[0], heal = items.find((i) => i.k === 1);
    [best, heal].forEach((it, i) => { if (!it) return; items.splice(items.indexOf(it), 1); const p = this.settle(s.x, y, s.z, i * 2 + 1, 1.2); this.addLoot(p.x, p.y, p.z, it, [s.x, y + 1, s.z]); });
    if (items.length) this.addBox('cache', s.x, y, s.z, s.yaw, 0, items, { label: v.name });
  }

  private seedLoot(): void {
    const l = this.world.layout, r = this.rng, st = this.lootState;
    const weaponIn = new Set<number>();
    for (const c of l.containers) {
      if (c.type === 'chest' && !r.chance(c.prob)) continue;
      const b = this.addBox(c.type, c.x, c.y, c.z, c.yaw, c.tier, null); if (c.vault) b.vault = true;
    }
    const order = r.shuffle(l.sockets.filter((s) => s.place !== 'pier'));
    for (const s of order) {
      // Every cluster is guaranteed one floor weapon; other sockets roll normally.
      const need = !weaponIn.has(s.cluster);
      if (!need && !r.chance(0.86)) continue;
      const items = rollFloor(r, s.tier, st, need);
      if (items[0]!.k === 0) weaponIn.add(s.cluster);
      items.forEach((it, i) => { if (i === 0) this.addLoot(s.x, s.y, s.z, it); else { const p = this.settle(s.x, s.y, s.z, i + r.int(6), 0.8); this.addLoot(p.x, p.y, p.z, it); } });
    }
  }

  private setupPierGear(): void {
    const p = this.world.layout.pier;
    p.racks.forEach((q, i) => this.addLoot(q.x, q.y, q.z, { k: 0, id: i, r: i % 5, n: weaponStats(i, i % 5).mag }));
    p.items.forEach((q, i) => this.addLoot(q.x, q.y, q.z, { k: 1, id: i, r: ITEMS[i]!.rarity, n: ITEMS[i]!.stack }));
    for (let i = 0; i < 4; i++) { const q = p.racks[i * 2]!; const f = Math.sin(p.yaw), g = Math.cos(p.yaw); this.addLoot(q.x + g * 1.8, p.y + 0.05, q.z - f * 1.8, ammoStack(i, 2)); }
  }
  private setupPractice(): void {
    this.setupPierGear();
    const p = this.world.layout.pier;
    p.targets.forEach((t, i) => {
      const a = this.spawnActor(`Target ${i + 1}`, 0, 5, 0);
      Object.assign(a.sim, { x: t.x, y: t.y, z: t.z, yaw: t.yaw, grounded: 1 });
      a.dummy = { x: t.x, y: t.y, z: t.z, move: t.move, yaw: t.yaw, respawn: 0 };
    });
  }
  private stepDummy(a: Actor): void {
    const d = a.dummy!, s = a.sim;
    if (!a.alive) { d.respawn -= TICK; if (d.respawn <= 0) { a.alive = true; s.hp = 100; s.aegis = 50; s.mode = MODE.FOOT; } }
    if (d.move) { const o = Math.sin(this.time * 0.9 + a.id) * d.move, v = Math.cos(this.time * 0.9 + a.id) * d.move * 0.9; s.x = d.x + Math.cos(d.yaw) * o; s.z = d.z - Math.sin(d.yaw) * o; s.vx = Math.cos(d.yaw) * v; s.vz = -Math.sin(d.yaw) * v; }
    if (s.aegisDelay > 0) s.aegisDelay -= TICK * 2; else { s.aegis = Math.min(50, s.aegis + 1); s.hp = Math.min(100, s.hp + 1); }
    this.record(a);
  }

  // ---------------------------------------------------------------- world events

  private stepProjectiles(): void {
    const col = this.world.col;
    for (let i = this.projs.length - 1; i >= 0; i--) {
      const p = this.projs[i]!, owner = this.byId.get(p.owner)!;
      let rem = TICK, done = false;
      const sp = Math.hypot(p.vx, p.vy, p.vz), n = Math.max(1, Math.ceil((sp * TICK) / 4));
      for (let k = 0; k < n && !done; k++) {
        const dt = TICK / n; rem -= dt;
        p.vy -= p.gravity * dt;
        const v = Math.hypot(p.vx, p.vy, p.vz) || 1, d = { x: p.vx / v, y: p.vy / v, z: p.vz / v }, L = v * dt;
        const wh = col.raycast(p.x, p.y, p.z, d.x, d.y, d.z, L, p.kind === 'rail' ? 0 : 0.12);
        const ah = this.traceActors(p, d, wh ? wh.t : L, p.owner, this.time);
        const dr = p.kind === 'rail' || p.kind === 'gale' ? this.traceDrone(p, d, ah ? ah.t : wh ? wh.t : L) : null;
        const t = dr ?? (ah ? ah.t : wh ? wh.t : L);
        p.x += d.x * t; p.y += d.y * t; p.z += d.z * t; p.dist += t;
        if (p.kind === 'rail') {
          if (dr !== null) { this.hitDrone(owner, weaponStats(p.w, p.r).damage); done = true; }
          else if (ah) {
            const st = weaponStats(p.w, p.r);
            owner.hits++; if (ah.zone === 'head') owner.heads++;
            this.damage(ah.a, st.damage * (ah.zone === 'head' ? st.head : ah.zone === 'limb' ? st.def.limb : 1), owner, 'gun', ah.zone, p.w); done = true;
          } else if (wh) { this.sound('impact', 0, p.x, p.y, p.z, 40); done = true; }
        } else if (p.kind === 'gale') { if (ah || wh || dr !== null) { if (dr !== null) this.hitDrone(owner, 60); this.blast(p, owner, WEAPONS[p.w]!.projectile!.radius, weaponStats(p.w, p.r).push, weaponStats(p.w, p.r).damage, p.w); done = true; } }
        else if (p.kind === 'orb') { if (ah || wh) { this.blast(p, owner, THROW.orbRadius, THROW.orbPush, THROW.orbDamage, -1); done = true; } }
        else if (wh) {
          const dot = p.vx * wh.nx + p.vy * wh.ny + p.vz * wh.nz;
          p.vx = (p.vx - 2 * dot * wh.nx) * 0.4; p.vy = (p.vy - 2 * dot * wh.ny) * 0.4; p.vz = (p.vz - 2 * dot * wh.nz) * 0.4; p.x += wh.nx * 0.05; p.y += wh.ny * 0.05; p.z += wh.nz * 0.05; p.life = Math.min(p.life, 0.45);
        }
      }
      p.life -= TICK;
      if (!done && (p.life <= 0 || p.y < -4)) {
        if (p.kind === 'mist') { this.mists.push({ id: p.id, x: p.x, y: p.y, z: p.z, r: THROW.mistRadius, until: this.time + THROW.mistTime, t0: this.time }); this.near(p.x, p.z, 160, { e: 'boom', k: 'mist', x: p.x, y: p.y, z: p.z, r: THROW.mistRadius }); }
        else if (p.kind !== 'rail') this.blast(p, owner, THROW.orbRadius, THROW.orbPush, THROW.orbDamage, p.w);
        done = true;
      }
      if (done) this.projs.splice(i, 1);
    }
    for (let i = this.mists.length - 1; i >= 0; i--) if (this.mists[i]!.until < this.time) this.mists.splice(i, 1);
  }

  private blast(p: Vec3 & { kind: string }, owner: Actor, r: number, push: number, dmg: number, w: number): void {
    this.near(p.x, p.z, 200, { e: 'boom', k: p.kind === 'gale' ? 'gale' : 'orb', x: p.x, y: p.y, z: p.z, r });
    this.heard.push({ x: p.x, y: p.y, z: p.z, r: 110, id: owner.id, t: this.time });
    for (const a of this.actors) {
      if (!a.alive || a.sim.mode === MODE.SKIFF) continue;
      const d = Math.hypot(a.sim.x - p.x, a.sim.y + 0.9 - p.y, a.sim.z - p.z);
      if (d > r || !this.world.col.clear(p.x, p.y + 0.3, p.z, a.sim.x, a.sim.y + 1, a.sim.z)) continue;
      const k = 1 - (d / r) * 0.6;
      if (a === owner) a.sim.safeFall = 1; else { this.damage(a, dmg * k, owner, 'blast', 'torso', w); if (w >= 0) owner.hits++; }
      if (!this.peaceful || a === owner) this.shove(a, p.x - 0.01, p.y, p.z, push * k * (a === owner ? 0.85 : 1));
    }
  }

  private traceDrone(o: Vec3, d: Vec3, maxT: number): number | null {
    const g = this.drone; if (!g) return null;
    const x = o.x - g.x, y = o.y - g.y, z = o.z - g.z, b = x * d.x + y * d.y + z * d.z, q = b * b - (x * x + y * y + z * z - 1.5 * 1.5);
    if (q < 0) return null;
    const t = -b - Math.sqrt(q);
    return t > 0 && t < maxT ? t : null;
  }
  private hitDrone(from: Actor, dmg: number): void {
    const g = this.drone; if (!g || this.peaceful) return;
    g.hp -= dmg; from.damage += dmg;
    this.emitTo(from, { e: 'hit', dmg, kind: 'shield', broke: g.hp <= 0, kill: false, x: g.x, y: g.y, z: g.z, target: 0 });
    if (g.hp > 0) return;
    const y = this.world.col.floor(g.x, g.z, g.y).y;
    this.drone = null; this.caravanDone = true;
    if (y > -1) this.addBox('caravan', g.x, y, g.z, g.yaw, 2, null);
    this.near(g.x, g.z, 300, { e: 'boom', k: 'orb', x: g.x, y: g.y, z: g.z, r: 4 });
    this.pings = this.pings.filter((p) => p.kind !== 'caravan'); this.broadcast({ e: 'ping', p: this.pings }); this.broadcast({ e: 'announce', k: 'caravan-down' });
  }

  private stepWorld(): void {
    const st = this.storm; if (!st || this.phase === 'ended') return;
    const i = st.index(this.time), leg = st.legs[i]!;
    if (i !== this.stormAnnounced) {
      this.stormAnnounced = i;
      this.broadcast({ e: 'storm', s: st.view(this.time) });
      if (i === 2 || i === 3) this.dropCapsules(i, leg.bx, leg.bz, leg.br);
      if (i === 2 && !this.drone && !this.caravanDone) this.startCaravan(leg.bx, leg.bz, leg.br);
      if (i === 5) this.broadcast({ e: 'announce', k: 'final' });
      if (i >= 4 && this.drone) { this.drone = null; this.caravanDone = true; this.pings = this.pings.filter((p) => p.kind !== 'caravan'); this.broadcast({ e: 'ping', p: this.pings }); }
    }
    if (this.stormWarned < i * 2 && leg.t1 - this.time < 15 && leg.t1 - leg.t0 > 16) { this.stormWarned = i * 2; this.broadcast({ e: 'announce', k: 'field-warn' }); }
    if (this.stormWarned < i * 2 + 1 && this.time >= leg.t1) { this.stormWarned = i * 2 + 1; this.broadcast({ e: 'announce', k: 'field-move' }); this.broadcast({ e: 'storm', s: st.view(this.time) }); }
    for (const b of this.boxes.values()) if (b.vy !== 0) {
      b.y += b.vy * TICK;
      const g = this.world.col.floor(b.x, b.z, b.y + 1).y;
      if (b.y <= g) { b.y = g; b.vy = 0; this.sound('capsule-land', 0, b.x, b.y, b.z, 160); }
      for (const s of this.sessions.values()) if (s.boxes.has(b.id) && this.tick % 2 === 0) s.events.push({ e: 'box+', c: [netBox(b)] });
    }
    const g = this.drone;
    if (g) {
      const t = g.path[g.i]!, dx = t[0] - g.x, dz = t[1] - g.z, d = Math.hypot(dx, dz);
      if (d < 3) g.i = (g.i + 1) % g.path.length;
      const yaw = Math.atan2(dx, dz); let dy = yaw - g.yaw; dy = Math.atan2(Math.sin(dy), Math.cos(dy)); g.yaw += clamp(dy, -0.03, 0.03);
      g.x += Math.sin(g.yaw) * 5 * TICK; g.z += Math.cos(g.yaw) * 5 * TICK;
      const top = this.world.col.floor(g.x, g.z, 200).y; g.y = lerp(g.y, Math.max(top, 0) + 4.2, 0.04);
      g.pingT -= TICK;
      if (g.pingT <= 0) { g.pingT = 6; const p = this.pings.find((q) => q.kind === 'caravan'); if (p) { p.x = g.x + this.rng.range(-18, 18); p.z = g.z + this.rng.range(-18, 18); } this.broadcast({ e: 'ping', p: this.pings }); }
    }
  }

  private dropCapsules(i: number, x: number, z: number, r: number): void {
    const n = i === 2 ? 2 : 1;
    for (let k = 0; k < n; k++) for (let q = 0; q < 40; q++) {
      const a = this.rng.range(0, 6.28), d = this.rng.range(0.15, 0.8) * r, px = x + Math.sin(a) * d, pz = z + Math.cos(a) * d;
      const g = this.world.col.floor(px, pz, 300);
      if (!this.nav.reachable(px, pz) || g.y < 0.5 || Math.abs(g.y - this.nav.heightAt(px, pz)) > 0.6 || this.world.terrain.slope(px, pz) > 0.4) continue;
      const b = this.addBox('capsule', px, g.y + 150, pz, this.rng.range(0, 6), 2, null, { vy: -7.5 });
      this.pings.push({ id: b.id, kind: 'capsule', x: px, z: pz, r: 0 }); this.capsules++;
      break;
    }
    this.broadcast({ e: 'ping', p: this.pings }); this.broadcast({ e: 'announce', k: 'capsule' });
  }
  private startCaravan(x: number, z: number, r: number): void {
    const path: [number, number][] = []; const a0 = this.rng.range(0, 6.28);
    for (let k = 0; k < 7; k++) path.push([x + Math.sin(a0 + k * 0.9) * r * 0.72, z + Math.cos(a0 + k * 0.9) * r * 0.72]);
    this.drone = { x: path[0]![0], y: 60, z: path[0]![1], yaw: 0, hp: 320, path, i: 1, pingT: 0 };
    this.pings.push({ id: -1, kind: 'caravan', x: path[0]![0], z: path[0]![1], r: 24 }); this.broadcast({ e: 'announce', k: 'caravan' });
  }

  private checkWinner(): void {
    if (this.opts.mode !== 'solo' || this.phase === 'staging' || this.phase === 'ended') return;
    const alive = this.aliveActors;
    if (alive.length > 1) return;
    // Everyone fell on the same tick: latest death wins, then eliminations, then damage, then lowest id.
    const w = alive[0] ?? [...this.actors].sort((a, b) => b.diedAt - a.diedAt || b.kills - a.kills || b.damage - a.damage || a.id - b.id)[0]!;
    this.winner = w; w.place = 1; w.timeline.push({ t: this.time, text: 'Last one standing' });
    this.phase = 'ended'; this.phaseEnds = this.time;
    this.broadcast({ e: 'phase', phase: 'ended', ends: this.time });
    for (const s of this.sessions.values()) this.sendResult(s);
  }

  private sendResult(s: Session): void {
    const a = s.actor, start = this.skiff?.t0 ?? 0;
    const r: MatchResult = {
      place: a.place || 1, total: this.actors.length, winner: this.winner?.id ?? 0, winnerName: this.winner?.name ?? '', kills: a.kills, assists: a.assists, damage: Math.round(a.damage), taken: Math.round(a.taken),
      shots: a.fired, hits: a.hits, heads: a.heads, survival: Math.round((a.alive ? this.time : a.diedAt) - start), distance: Math.round(a.distance), stormDamage: Math.round(a.stormDmg), chests: a.chests,
      loot: a.lootLog.map((l) => ({ t: Math.round(l.t - start), s: l.s })), timeline: a.timeline.map((l) => ({ t: Math.max(0, Math.round(l.t - start)), text: l.text })), route: a.route, seed: this.opts.seed, rules: RULES_VERSION, ticks: this.tick,
    };
    s.events.push({ e: 'result', r });
  }

  // ---------------------------------------------------------------- replication

  sound(k: string, id: number, x: number, y: number, z: number, r: number, v?: number): void { this.near(x, z, r, v === undefined ? { e: 'sound', k, id, x, y, z } : { e: 'sound', k, id, x, y, z, v }); }
  private viewPos(s: Session): { x: number; z: number } { const v = !s.actor.alive && s.spectate && this.time >= s.spectateAt ? this.byId.get(s.spectate) ?? s.actor : s.actor; return v.sim; }
  near(x: number, z: number, r: number, ev: GameEvent): void { for (const s of this.sessions.values()) { const p = this.viewPos(s); if (dist2(p.x, p.z, x, z) <= r) s.events.push(ev); } }
  broadcast(ev: GameEvent): void { for (const s of this.sessions.values()) s.events.push(ev); }
  emitTo(a: Actor, ev: GameEvent): void { for (const s of this.sessions.values()) if (s.actor === a) s.events.push(ev); }

  private cycleSpectate(s: Session, dir: number): void {
    if (s.actor.alive) return;
    const al = this.aliveActors; if (!al.length) return;
    const i = al.findIndex((a) => a.id === s.spectate);
    s.spectate = al[(i + dir + al.length) % al.length]!.id; s.spectateAt = this.time;
  }

  private snapshot(s: Session): void {
    const me = s.actor;
    if (!me.alive && s.spectateAt <= this.time) { const v = this.byId.get(s.spectate); if (!v || !v.alive) { const al = this.aliveActors; if (al.length) s.spectate = al[0]!.id; } }
    const watching = !me.alive && s.spectate && this.time >= s.spectateAt ? this.byId.get(s.spectate)! : me;
    const p = watching.sim;
    // Spatial interest: only actors that could matter are ever serialised.
    const list: NetActor[] = [];
    for (const a of this.actors) {
      if (a === me || !a.alive || a.sim.mode === MODE.SKIFF) continue;
      const q = a.sim, air = q.mode === MODE.FREEFALL || q.mode === MODE.GLIDE;
      if (dist2(q.x, q.z, p.x, p.z) > (air ? 420 : INTEREST_RADIUS)) continue;
      list.push(netActor(a));
    }
    // Loot and containers enter/leave the relevance set through reliable events.
    if (this.tick % 6 === 0) {
      const add: NetLoot[] = [], addB: NetContainer[] = [];
      const air = p.mode === MODE.SKIFF || p.mode === MODE.FREEFALL;
      if (!air) {
        for (const l of this.loot.values()) { const near = Math.abs(l.x - p.x) < LOOT_RADIUS && Math.abs(l.z - p.z) < LOOT_RADIUS; if (near && !s.loot.has(l.id)) { s.loot.add(l.id); add.push(netLoot(l)); } }
        for (const id of s.loot) { const l = this.loot.get(id); if (!l || Math.abs(l.x - p.x) > LOOT_RADIUS + 12 || Math.abs(l.z - p.z) > LOOT_RADIUS + 12) { s.loot.delete(id); s.events.push({ e: 'loot-', ids: [id] }); } }
      }
      for (const b of this.boxes.values()) { const R = b.type === 'capsule' ? 900 : 130, near = dist2(b.x, b.z, p.x, p.z) < R && !air; if (near && !s.boxes.has(b.id)) { s.boxes.add(b.id); addB.push(netBox(b)); } else if (!near && s.boxes.has(b.id) && dist2(b.x, b.z, p.x, p.z) > R + 20) { s.boxes.delete(b.id); s.events.push({ e: 'box-', ids: [b.id] }); } }
      if (add.length) s.events.push({ e: 'loot+', l: add });
      if (addB.length) s.events.push({ e: 'box+', c: addB });
    } else {
      // Fresh drops near the viewer replicate at once so interactions feel instant.
      const add: NetLoot[] = [];
      for (const l of this.loot.values()) if (this.time - l.t < 0.3 && !s.loot.has(l.id) && dist2(l.x, l.z, p.x, p.z) < 40) { s.loot.add(l.id); add.push(netLoot(l)); }
      if (add.length) s.events.push({ e: 'loot+', l: add });
    }
    const g = this.drone;
    s.send({
      t: 'snap', tick: this.tick, time: this.time, ack: s.ack, phase: this.phase, phaseEnds: this.phaseEnds, self: me.alive ? clonePlayer(me.sim) : null, view: watching.id,
      viewVitals: watching !== me ? [p.hp, p.aegis, p.reserve] : null, actors: list,
      projs: this.projs.filter((q) => dist2(q.x, q.z, p.x, p.z) < INTEREST_RADIUS).map(({ id, kind, x, y, z, vx, vy, vz }) => ({ id, kind, x, y, z, vx, vy, vz })),
      mists: this.mists.filter((q) => dist2(q.x, q.z, p.x, p.z) < INTEREST_RADIUS).map((q) => [q.x, q.y, q.z, q.r, q.until]),
      drone: g && dist2(g.x, g.z, p.x, p.z) < INTEREST_RADIUS ? [g.x, g.y, g.z, g.yaw, g.hp / 320] : null,
      alive: this.opts.mode === 'practice' ? 0 : this.aliveActors.length, kills: me.kills,
    });
  }

  private flushEvents(): void { for (const s of this.sessions.values()) if (s.events.length) { s.send({ t: 'ev', time: this.time, ev: s.events }); s.events = []; } }

  /** Mist blocks bot sight exactly where it blocks human sight. */
  throughMist(a: Vec3, b: Vec3): boolean {
    for (const m of this.mists) {
      const dx = b.x - a.x, dy = b.y - a.y, dz = b.z - a.z, l2 = dx * dx + dy * dy + dz * dz;
      const t = clamp(((m.x - a.x) * dx + (m.y + 1 - a.y) * dy + (m.z - a.z) * dz) / (l2 || 1), 0, 1);
      if (Math.hypot(a.x + dx * t - m.x, a.y + dy * t - m.y - 1, a.z + dz * t - m.z) < m.r * 0.92) return true;
    }
    return false;
  }
}

function netLoot(l: WorldLoot): NetLoot { const o: NetLoot = { id: l.id, x: l.x, y: l.y, z: l.z, s: { ...l.s } }; if (l.from) o.from = l.from; return o; }
function netBox(b: Box): NetContainer { const o: NetContainer = { id: b.id, type: b.type, x: b.x, y: b.y, z: b.z, yaw: b.yaw, open: b.open }; if (b.vault) o.vault = true; if (b.label) o.label = b.label; return o; }

export function netActor(a: Actor): NetActor {
  const s = a.sim, k = s.slots[s.slot];
  const f = (s.grounded ? AF.GROUND : 0) | (s.crouch ? AF.CROUCH : 0) | (s.slideT > 0 ? AF.SLIDE : 0) | (s.sprint ? AF.SPRINT : 0) | (s.ads > 0.5 ? AF.ADS : 0) | (s.reloadT > 0 ? AF.RELOAD : 0) | (s.useT > 0 ? AF.USE : 0) | (s.aegis + s.reserve > 0.5 ? AF.SHIELD : 0) | (s.charge > 0 ? AF.CHARGE : 0) | (s.shoulder > 0 ? AF.SHOULDER : 0);
  const n: NetActor = { id: a.id, x: s.x, y: s.y, z: s.z, vx: s.vx, vy: s.vy, vz: s.vz, yaw: s.yaw, pitch: s.pitch, mode: s.mode, f, w: !k ? -1 : k.k === 0 ? k.id + k.r * 16 : 256 + k.id };
  if (a.dummy) n.dummy = true;
  return n;
}

import { PLACES } from '../shared/world/terrain';
export function nearestPlace(x: number, z: number): string {
  let best = 'the wilds', bd = 130;
  for (const p of PLACES) { const d = dist2(p.x, p.z, x, z) - p.r * 0.6; if (d < bd) { bd = d; best = p.name; } }
  return best;
}
export { heldWeapon, pivotHeight, rollItem, rollWeapon };
