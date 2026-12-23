/**
 * Authoritative match simulation. Runs identically inside the browser (Practice / Quick Play against bots) and in
 * the Node room server. Nothing in here knows about rendering, DOM or sockets.
 */
import { prims, zoneAt } from '../content/map';
import { DT, HEALTH, MELEE, REWIND_MAX, SCORE, SPAWN, TICK_RATE, type MatchRules } from '../content/rules';
import { EQUIPMENT, SUPPORTS, SUPPORT_IDS, type EquipId, type Loadout, DEFAULT_LOADOUTS } from '../content/loadout';
import { damageAt, WEAPONS, zoneMul, type HitZone, type WeaponDef, type WeaponId } from '../content/weapons';
import { clamp, dirFromAngles, Rng, v3, wrapAngle, yawTo, type V3 } from '../math';
import { chestY, headY, rayBody, type BodyHit, type Pose } from './hitbox';
import { BTN, bodyHeight, emptyCmd, eyeHeight, makeKit, PlayerState, resetForSpawn, shotDirection, stepPlayer, type InputCmd, type Kit, type StepSink } from './player';
import { chooseSpawn, openYaw, type SpawnChoice } from './spawn';
import { MATERIALS, newHit, World } from './world';
import { NavGrid } from './nav';
import type { Addressed, DamageSource, GameEvent, RecapHit, ScoreKind, ShotEnd } from './events';
import { BotBrain, BOT_NAMES } from './bots';

export const PHASE = { WARMUP: 0, LIVE: 1, SUDDEN: 2, POST: 3 } as const;
const HIST = 64;

export interface WeaponTally { shots: number; hits: number; kills: number; heads: number; dmg: number }
interface DmgEntry extends RecapHit { tick: number }

export class SimPlayer {
  s = new PlayerState(); cmd = emptyCmd(); queue: InputCmd[] = []; tokens = 0; ack = 0; starve = 0;
  kit: Kit; nextLoadout: Loadout;
  alive = false; health: number = HEALTH.max; lastHurt = -99; respawnAt = 0; diedAt = -99;
  pingAt = 0; protectUntil = 0; spawnX = 0; spawnZ = 0;
  kills = 0; deaths = 0; assists = 0; score = 0; momentum = 0; streak = 0; bestStreak = 0; supportsDown = 0; objective = 0;
  /** Earned and ready support per tier; `earned` tracks once-per-life thresholds. */
  ready: [boolean, boolean, boolean] = [false, false, false]; earned = 0;
  markUntil = 0; markBy = -1; loudUntil = 0; blindUntil = 0; blindAmt = 0; lastKiller = -1; lastKillAt = -99; multi = 0;
  dmgLog: DmgEntry[] = []; weapons = new Map<string, WeaponTally>(); ping = 0; rechargeAt = 0; podAt = 0; connected = true;
  hist = new Float32Array(HIST * 6); brain: BotBrain | null = null; exposure = 0; equipKills = 0; supportUses = 0;
  constructor(readonly id: number, public name: string, readonly team: 0 | 1, loadout: Loadout) { this.kit = makeKit(loadout); this.nextLoadout = loadout; }
  get bot() { return this.brain !== null; }
}

export type EntKind = EquipId | 'pod' | 'drone' | 'cloud' | 'mortarmark' | 'flightmark';
export const ENT_KINDS: readonly EntKind[] = ['frag', 'sticky', 'mine', 'flash', 'smoke', 'dart', 'pod', 'drone', 'cloud', 'mortarmark', 'flightmark'];
export interface Entity {
  id: number; kind: EntKind; team: 0 | 1; owner: number; x: number; y: number; z: number; vx: number; vy: number; vz: number; yaw: number;
  born: number; dieAt: number; hp: number; stuck: boolean; stuckTo: number; sx: number; sy: number; sz: number; n: number; nextAt: number; armed: boolean;
}

export class MatchSim {
  readonly world = new World(prims); readonly nav: NavGrid; readonly rng: Rng;
  players: SimPlayer[] = []; ents: Entity[] = []; out: Addressed[] = [];
  tick = 0; phase: number = PHASE.WARMUP; clock: number; phaseEnds = 0; score: [number, number] = [0, 0]; winner = -1; private suddenBase: [number, number] = [0, 0];
  uplinkUntil: [number, number] = [0, 0]; tier8Until: [number, number] = [0, 0]; private firstBlood = false;
  deathsLog: { x: number; y: number; z: number; team: number; t: number }[] = []; private spawnRecent = new Float64Array(64).fill(-99);
  sounds: { x: number; y: number; z: number; r: number; team: number; id: number; t: number }[] = [];
  lastSpawn: SpawnChoice | null = null; spawnAudit: string[] = [];
  private nextEnt = 1; private readonly hit = newHit(); private readonly body: BodyHit = { t: 0, zone: 1 }; private readonly dir = v3(); private readonly pose: Pose = { x: 0, y: 0, z: 0, yaw: 0, crouch: 0 };
  private current: SimPlayer | null = null; private readonly sink: StepSink; pathBudget = 0;

  constructor(readonly rules: MatchRules, readonly seed: number, nav?: NavGrid) {
    this.nav = nav ?? new NavGrid(this.world); this.rng = new Rng(seed); this.clock = rules.timeLimit; this.phaseEnds = rules.warmup;
    this.sink = {
      onShot: (s, w, n) => this.fire(this.current!, s, w, n),
      onMelee: () => this.melee(this.current!),
      onThrow: (s, k, cook) => this.throwEquip(this.current!, s, k, cook),
      onReload: (_s, stage) => { if (stage === 0) this.emit({ e: 'reload', id: this.current!.id, stage }, { except: this.current!.id }); },
      onLand: (s, sp) => { if (sp > 3 && !this.current!.kit.perks.has('mantle')) this.noise(s.x, s.y, s.z, 14, this.current!); },
    };
  }
  get time() { return this.tick * DT; }

  emit(ev: GameEvent, a: { to?: number; team?: number; except?: number } = {}) { this.out.push({ ev, to: a.to ?? -1, team: a.team ?? -1, except: a.except ?? -1 }); }
  noise(x: number, y: number, z: number, r: number, by: SimPlayer) { this.sounds.push({ x, y, z, r, team: by.team, id: by.id, t: this.time }); }

  // ── Roster ──
  addPlayer(name: string, team: 0 | 1, loadout: Loadout, bot = false): SimPlayer {
    let id = 0; while (this.players.some((p) => p.id === id)) id++;
    const p = new SimPlayer(id, name, team, loadout);
    if (bot) p.brain = new BotBrain(p, this.rules.botSkill, new Rng(this.seed * 31 + id * 977 + 5));
    this.players.push(p); this.players.sort((a, b) => a.id - b.id);
    p.respawnAt = this.time + (this.phase === PHASE.WARMUP ? 0 : 1);
    return p;
  }
  addBot(team: 0 | 1): SimPlayer {
    const used = new Set(this.players.map((p) => p.name)), free = BOT_NAMES.filter((n) => !used.has(n));
    const lo = DEFAULT_LOADOUTS[[0, 1, 0, 3, 2, 1, 4, 0][this.rng.int(8)]!]!;
    const l = structuredClone(lo) as Loadout;
    if (l.primary === 'jackal' && this.rng.chance(0.4)) { l.primary = 'mesa'; l.attachments = ['reflex']; }
    return this.addPlayer(this.rng.pick(free), team, l, true);
  }
  removePlayer(id: number) { this.players = this.players.filter((p) => p.id !== id); }
  player(id: number) { return this.players.find((p) => p.id === id); }
  fillBots() { for (const t of [0, 1] as const) while (this.players.filter((p) => p.team === t).length < this.rules.teamSize) this.addBot(t); }

  // ── Tick ──
  step() {
    this.tick++; this.pathBudget = 2;
    const now = this.time;
    this.stepPhase();
    if (this.sounds.length && now - this.sounds[0]!.t > 0.35) this.sounds = this.sounds.filter((s) => now - s.t < 0.35);
    if (this.tick % 60 === 0) { this.nav.decayHeat(0.965); this.deathsLog = this.deathsLog.filter((d) => now - d.t < 12); }
    for (const p of this.players) this.stepOne(p);
    this.stepEntities(); this.stepPulses();
    for (const p of this.players) this.record(p);
  }

  private stepPhase() {
    const now = this.time;
    if (this.phase === PHASE.WARMUP) { this.clock = this.rules.timeLimit; if (now >= this.phaseEnds) this.setPhase(PHASE.LIVE); return; }
    if (this.phase === PHASE.POST) return;
    this.clock = Math.max(0, this.clock - DT);
    const [a, b] = this.score, lim = this.phase === PHASE.SUDDEN ? Math.min(this.suddenBase[0], this.suddenBase[1]) + this.rules.suddenScore : this.rules.scoreLimit;
    if (a >= lim || b >= lim) return this.finish(a > b ? 0 : b > a ? 1 : -1);
    if (this.clock <= 0) {
      if (a !== b) return this.finish(a > b ? 0 : 1);
      if (this.phase === PHASE.SUDDEN) return this.finish(-1);
      this.suddenBase = [a, b]; this.clock = this.rules.suddenTime; this.setPhase(PHASE.SUDDEN);
    }
  }
  private setPhase(p: number) { this.phase = p; this.emit({ e: 'phase', phase: p }); }
  private finish(w: number) { this.winner = w; this.phaseEnds = this.time + this.rules.postMatch; this.setPhase(PHASE.POST); this.emit({ e: 'end', winner: w }); }
  get playing() { return this.phase === PHASE.LIVE || this.phase === PHASE.SUDDEN; }

  private stepOne(p: SimPlayer) {
    const now = this.time;
    if (!p.alive) {
      if (this.phase !== PHASE.POST && now >= p.respawnAt) this.spawn(p);
      if (p.queue.length) { p.ack = p.queue[p.queue.length - 1]!.seq; p.queue.length = 0; }
      return;
    }
    const frozen = !this.playing;
    if (p.brain) this.apply(p, p.brain.think(this, p), frozen);
    else {
      // Token bucket: at most ~60 commands/s with a small burst for jitter, so speed hacks cannot buy time.
      p.tokens = Math.min(12, p.tokens + 1.02);
      let n = 0;
      while (p.queue.length && p.tokens >= 1 && n < 4) { const c = p.queue.shift()!; p.tokens--; n++; this.apply(p, c, frozen); p.ack = c.seq; if (p.queue.length <= 2) break; }
      if (n) p.starve = 0; else if (++p.starve > 20) { const c = p.cmd; c.buttons = 0; c.mx = c.mz = 0; this.apply(p, c, frozen); }
    }
    if (!p.alive) return;
    // Regeneration, protection, footsteps
    const delay = HEALTH.regenDelay - (p.kit.perks.has('patch') ? 0.8 : 0);
    if (p.health < HEALTH.max && now - p.lastHurt > delay) p.health = Math.min(HEALTH.max, p.health + HEALTH.regenRate * DT);
    if (p.protectUntil > now && Math.hypot(p.s.x - p.spawnX, p.s.z - p.spawnZ) > SPAWN.protectDist) p.protectUntil = 0;
    const sp = Math.hypot(p.s.vx, p.s.vz);
    if (this.tick % 20 === p.id % 20 && sp > 2 && p.s.grounded) this.noise(p.s.x, p.s.y, p.s.z, p.s.crouch > 0.5 ? 4 : p.s.sprint > 0.5 ? 19 : 11, p);
    if (this.uplinkUntil[p.team]! > now && now > p.rechargeAt) {
      p.rechargeAt = now + 5;
      if (p.s.lethal < EQUIPMENT[p.kit.lethal].count) p.s.lethal++; if (p.s.tactical < EQUIPMENT[p.kit.tactical].count) p.s.tactical++;
    }
  }

  /** Points something out to the team. Only marks what the player can actually see, once a second at most. */
  private pingAt(p: SimPlayer) {
    if (!p.alive || this.time < p.pingAt) return; p.pingAt = this.time + 1; const s = p.s, d = dirFromAngles(s.yaw, s.pitch, this.dir), oy = s.y + eyeHeight(s), h = this.hit; let t = this.world.raycast(s.x, oy, s.z, d.x, d.y, d.z, 120, h) ? h.t : 0, foe = false; if (!t) return;
    for (const q of this.players) { if (q.team === p.team || !q.alive) continue; const b = q.s; if (rayBody(b, s.x, oy, s.z, d, t, this.body)) { t = this.body.t; foe = true; } }
    const x = s.x + d.x * t, y = oy + d.y * t, z = s.z + d.z * t; this.emit({ e: 'ping', id: p.id, x, y, z, foe }, { team: p.team }); if (foe) for (const m of this.players) if (m.team === p.team && m.brain && m.alive) m.brain.hint(this, x, y, z);
  }

  apply(p: SimPlayer, cmd: InputCmd, frozen: boolean) {
    const fresh = cmd.buttons & ~p.s.prev, deploy = fresh & BTN.DEPLOY;
    this.current = p; p.cmd = cmd;
    stepPlayer(p.s, cmd, p.kit, this.world, this.sink, frozen);
    if (fresh & BTN.PING && !frozen) this.pingAt(p);
    if (deploy && !frozen) this.deploySupport(p, clamp(cmd.support | 0, 0, 2) as 0 | 1 | 2);
  }

  private record(p: SimPlayer) { const o = (this.tick % HIST) * 6, h = p.hist, s = p.s; h[o] = s.x; h[o + 1] = s.y; h[o + 2] = s.z; h[o + 3] = s.yaw; h[o + 4] = s.crouch; h[o + 5] = p.alive ? this.tick : -1; }

  /** Pose of a target at a (fractional) past tick, clamped to the rewind limit. */
  poseAt(p: SimPlayer, tick: number, out: Pose): Pose {
    const min = this.tick - Math.round(REWIND_MAX * TICK_RATE), t = clamp(tick, min, this.tick);
    const a = Math.floor(t), f = t - a, i = (((a % HIST) + HIST) % HIST) * 6, j = ((((a + 1) % HIST) + HIST) % HIST) * 6, h = p.hist;
    const s = p.s;
    if (a >= this.tick || h[i + 5] !== a || h[j + 5] !== a + 1) { out.x = s.x; out.y = s.y; out.z = s.z; out.yaw = s.yaw; out.crouch = s.crouch; return out; }
    out.x = h[i]! + (h[j]! - h[i]!) * f; out.y = h[i + 1]! + (h[j + 1]! - h[i + 1]!) * f; out.z = h[i + 2]! + (h[j + 2]! - h[i + 2]!) * f;
    out.yaw = h[i + 3]! + wrapAngle(h[j + 3]! - h[i + 3]!) * f; out.crouch = h[i + 4]! + (h[j + 4]! - h[i + 4]!) * f;
    return out;
  }

  // ── Spawning ──
  spawnContext(team: 0 | 1, self = -1) {
    const now = this.time;
    const live = (t: number) => this.players.filter((q) => q.alive && q.team === t && q.id !== self).map((q) => q.s);
    return {
      world: this.world, team, enemies: live(1 - team), mates: live(team), now, recent: this.spawnRecent, rand: () => this.rng.next(),
      deaths: this.deathsLog.filter((d) => d.team === team).map((d) => ({ x: d.x, y: d.y, z: d.z, age: now - d.t })),
      dangers: this.ents.filter((e) => e.team !== team && e.kind !== 'pod' && e.kind !== 'drone' && e.kind !== 'cloud' && e.kind !== 'dart').map((e) => ({ x: e.x, y: e.y, z: e.z, r: e.kind === 'mortarmark' || e.kind === 'flightmark' ? 12 : 7 })),
    };
  }
  spawn(p: SimPlayer) {
    const c = chooseSpawn(this.spawnContext(p.team, p.id));
    this.lastSpawn = c; this.spawnAudit.push(`${this.time.toFixed(1)}s ${p.name} → ${c.reason} (${c.score.toFixed(0)})`); if (this.spawnAudit.length > 60) this.spawnAudit.shift();
    p.kit = makeKit(p.nextLoadout);
    resetForSpawn(p.s, p.kit, c.point.x, c.point.y, c.point.z, openYaw(this.world, c.point));
    p.s.prev = 0xffff; // Held buttons must be released before they act.
    p.alive = true; p.health = HEALTH.max; p.lastHurt = -99; p.protectUntil = this.time + SPAWN.protectTime; p.spawnX = c.point.x; p.spawnZ = c.point.z;
    p.momentum = 0; p.streak = 0; p.earned = 0; p.dmgLog = []; p.markUntil = 0; p.blindUntil = 0; p.multi = 0; p.loudUntil = 0; p.queue.length = 0;
    p.brain?.reset();
    this.emit({ e: 'spawn', id: p.id });
  }

  // ── Gunfire ──
  private tally(p: SimPlayer, k: string): WeaponTally { let t = p.weapons.get(k); if (!t) p.weapons.set(k, (t = { shots: 0, hits: 0, kills: 0, heads: 0, dmg: 0 })); return t; }

  private fire(p: SimPlayer, s: PlayerState, w: WeaponDef, shot: number) {
    const now = this.time; p.protectUntil = 0;
    if (!w.suppressed) p.loudUntil = now + 1.1;
    this.noise(s.x, s.y, s.z, w.loudness, p);
    const t = this.tally(p, w.id); t.shots++;
    const ends: ShotEnd[] = []; let landed = false; const total = new Map<number, { dmg: number; zone: HitZone; x: number; y: number; z: number }>();
    const ox = s.x, oy = s.y + eyeHeight(s), oz = s.z, view = p.bot ? this.tick : p.cmd.viewTick || this.tick;
    for (let i = 0; i < w.pellets; i++) {
      const d = shotDirection(s, w, shot, i, p.id + 1, this.dir);
      ends.push(this.trace(p, w, ox, oy, oz, d, view, total));
    }
    for (const [id, h] of total) {
      landed = true; const v = this.player(id)!;
      t.dmg += Math.min(h.dmg, v.health); if (h.zone === 0) t.heads++;
      this.damage(v, p, h.dmg, w.id, h.zone, yawTo(ox - v.s.x, oz - v.s.z), h);
    }
    if (landed) t.hits++;
    this.emit({ e: 'shot', id: p.id, w: w.id, sup: w.suppressed, ends }, { except: p.bot ? -1 : p.id });
  }

  private trace(p: SimPlayer, w: WeaponDef, ox: number, oy: number, oz: number, d: V3, view: number, total: Map<number, { dmg: number; zone: HitZone; x: number; y: number; z: number }>): ShotEnd {
    let o = 0, energy = w.penetration, mul = 1, skip = -1; const range = 160, dx = d.x, dy = d.y, dz = d.z;
    for (let n = 0; n < 5; n++) {
      const hit = this.world.raycast(ox + dx * o, oy + dy * o, oz + dz * o, dx, dy, dz, range - o, this.hit, skip);
      const wall = hit ? o + this.hit.t : range;
      // Bodies before the wall
      let victim: SimPlayer | null = null, bt = wall, bz: HitZone = 1;
      for (const q of this.players) {
        if (!q.alive || q.team === p.team) continue;
        if (rayBody(this.poseAt(q, view, this.pose), ox, oy, oz, d, bt, this.body) && this.body.t >= o - 0.05) { victim = q; bt = this.body.t; bz = this.body.zone; }
      }
      const ent = this.rayEntity(p.team, ox, oy, oz, d, Math.min(bt, wall));
      if (ent) { this.hurtEntity(ent, p, damageAt(w, dist3(ent, ox, oy, oz)) * mul); return { x: ent.x, y: ent.y, z: ent.z, nx: -dx, ny: -dy, nz: -dz, surf: 'metal' }; }
      if (victim) {
        const x = ox + dx * bt, y = oy + dy * bt, z = oz + dz * bt, dmg = damageAt(w, bt) * zoneMul(w, bz) * mul;
        const c = total.get(victim.id);
        if (c) { c.dmg += dmg; if (bz < c.zone) c.zone = bz; } else total.set(victim.id, { dmg, zone: bz, x, y, z });
        return { x, y, z, nx: -dx, ny: -dy, nz: -dz, surf: 'flesh' };
      }
      if (!hit) return { x: ox + dx * 120, y: oy + dy * 120, z: oz + dz * 120, nx: 0, ny: 1, nz: 0, surf: null };
      const pi = this.hit.prim, pr = this.world.prims[pi]!, m = MATERIALS[pr.mat];
      if (pr.pane >= 0) { this.breakPane(pr.pane); o = wall + this.hit.exit - this.hit.t + 1e-3; skip = pi; continue; }
      const cost = Math.max(0.12, (this.hit.exit - this.hit.t) * m.pen), end: ShotEnd = { x: ox + dx * wall, y: oy + dy * wall, z: oz + dz * wall, nx: this.hit.nx, ny: this.hit.ny, nz: this.hit.nz, surf: m.surf };
      if (cost >= energy) return end;
      mul *= 1 - 0.55 * (cost / energy); energy -= cost; o = wall + (this.hit.exit - this.hit.t) + 1e-3; skip = pi;
    }
    return { x: ox + dx * o, y: oy + dy * o, z: oz + dz * o, nx: -dx, ny: -dy, nz: -dz, surf: null };
  }
  breakPane(pane: number) { if (this.world.broken[pane]) return; this.world.broken[pane] = 1; this.emit({ e: 'glass', pane }); }

  private melee(p: SimPlayer) {
    p.protectUntil = 0; this.emit({ e: 'melee', id: p.id }, { except: p.bot ? -1 : p.id });
    const s = p.s, d = dirFromAngles(s.yaw, s.pitch, this.dir), oy = s.y + eyeHeight(s);
    let best: SimPlayer | null = null, bd: number = MELEE.range + 0.2;
    for (const q of this.players) {
      if (!q.alive || q.team === p.team) continue;
      this.poseAt(q, p.bot ? this.tick : p.cmd.viewTick || this.tick, this.pose);
      const dx = this.pose.x - s.x, dy = this.pose.y + chestY(this.pose.crouch) - oy, dz = this.pose.z - s.z, l = Math.hypot(dx, dy, dz);
      if (l < bd && (dx * d.x + dy * d.y * 0.4 + dz * d.z) / Math.max(l, 0.01) > MELEE.arc && this.world.los(s.x, oy, s.z, this.pose.x, this.pose.y + chestY(this.pose.crouch), this.pose.z)) { best = q; bd = l; }
    }
    if (best) { const b = best.s; this.damage(best, p, MELEE.damage, 'melee', 1, yawTo(s.x - b.x, s.z - b.z), { x: b.x, y: b.y + 1.2, z: b.z }); return; }
    if (this.world.raycast(s.x, oy, s.z, d.x, d.y, d.z, MELEE.range, this.hit)) { const pr = this.world.prims[this.hit.prim]!; if (pr.pane >= 0) this.breakPane(pr.pane); }
    for (const e of this.ents) if (e.team !== p.team && (e.kind === 'mine' || e.kind === 'pod') && dist3(e, s.x, s.y + 0.6, s.z) < MELEE.range) { this.hurtEntity(e, p, 100); break; }
  }

  // ── Damage ──
  damage(v: SimPlayer, att: SimPlayer | null, dmg: number, src: DamageSource, zone: HitZone, fromYaw: number, at: { x: number; y: number; z: number }) {
    const now = this.time;
    if (!v.alive || !this.playing || (v.protectUntil > now && att !== v)) return;
    if (att && att !== v && att.team === v.team) return;
    dmg = Math.round(dmg * 10) / 10;
    const dealt = Math.min(dmg, v.health);
    v.health -= dmg; v.lastHurt = now; v.dmgLog.push({ att: att?.id ?? -1, dmg: Math.round(dealt), zone, src, ago: 0, tick: this.tick });
    v.brain?.onHurt(this, att, fromYaw);
    const kill = v.health <= 0;
    if (att && att !== v) this.emit({ e: 'hit', victim: v.id, dmg: Math.round(dealt), zone, kill, x: at.x, y: at.y, z: at.z }, { to: att.id });
    const flinch = src in WEAPONS ? WEAPONS[src as WeaponId].flinch : 1.4;
    this.emit({ e: 'hurt', att: att?.id ?? -1, dmg: Math.round(dealt), yaw: fromYaw, src, flinch }, { to: v.id });
    if (kill) this.kill(v, att, src, zone === 0, fromYaw);
  }

  private award(p: SimPlayer, kind: ScoreKind, pts: number) { p.score += pts; this.emit({ e: 'score', kind, pts }, { to: p.id }); }
  addMomentum(p: SimPlayer, n: number) {
    if (!p.alive) return;
    p.momentum = Math.min(12, p.momentum + n);
    p.kit.loadout.supports.forEach((s, i) => { if (p.momentum >= SUPPORTS[s].cost && !(p.earned & (1 << i))) { p.earned |= 1 << i; p.ready[i] = true; this.emit({ e: 'supportEarned', kind: s }, { to: p.id }); } });
  }

  private kill(v: SimPlayer, att: SimPlayer | null, src: DamageSource, head: boolean, fromYaw: number) {
    const now = this.time; v.alive = false; v.health = 0; v.deaths++; v.diedAt = now; v.respawnAt = now + this.rules.respawn; v.momentum = 0;
    const bySupport = (SUPPORT_IDS as readonly string[]).includes(src), s = v.s;
    this.deathsLog.push({ x: s.x, y: s.y, z: s.z, team: v.team, t: now }); this.nav.addHeat(v.team, s.x, s.y, s.z, 0.9);
    const assists: number[] = [], dealt = new Map<number, number>();
    for (const d of v.dmgLog) if (d.att >= 0 && now - d.tick * DT < 10) dealt.set(d.att, (dealt.get(d.att) ?? 0) + d.dmg);
    if (att && att !== v) {
      att.kills++; att.streak++; att.bestStreak = Math.max(att.bestStreak, att.streak); this.score[att.team]++;
      if (src in WEAPONS || src === 'melee') this.tally(att, src).kills++; else att.equipKills++;
      this.award(att, bySupport ? 'supportKill' : head ? 'headshot' : src === 'melee' ? 'melee' : 'kill', SCORE.kill + (head ? SCORE.headshot : 0));
      if (!this.firstBlood) { this.firstBlood = true; this.award(att, 'firstBlood', 50); }
      att.multi = now - att.lastKillAt < 4 ? att.multi + 1 : 1; att.lastKillAt = now;
      if (att.multi === 2) this.award(att, 'double', 25); else if (att.multi === 3) this.award(att, 'triple', 50); else if (att.multi > 3) this.award(att, 'multi', 75);
      if (att.streak === 5) this.award(att, 'streak5', 50);
      if (att.lastKiller === v.id && att.alive) { this.award(att, 'revenge', 25); att.lastKiller = -1; }
      if (src in WEAPONS && Math.hypot(att.s.x - s.x, att.s.z - s.z) > 40) this.award(att, 'longshot', 25);
      if (!bySupport) this.addMomentum(att, 1);
      for (const q of this.players) {
        if (q === att || q.team !== att.team) continue;
        const shared = this.uplinkUntil[q.team]! > now && q.alive && Math.hypot(q.s.x - s.x, q.s.z - s.z) < 22;
        const spotted = v.markBy === q.id && v.markUntil > now;
        if ((dealt.get(q.id) ?? 0) >= 20 || shared || spotted) { assists.push(q.id); q.assists++; this.award(q, 'assist', SCORE.assist); this.addMomentum(q, 0.5); }
      }
      v.lastKiller = att.id;
      if (att.kit.perks.has('scavenger') && att.alive) this.resupply(att, 0.5, false);
    }
    const a = att ?? v;
    this.emit({ e: 'kill', killer: att?.id ?? v.id, victim: v.id, src, head, assists, dx: -Math.sin(fromYaw), dz: -Math.cos(fromYaw) });
    // The recap only contains what the victim's own damage log knows.
    this.emit({ e: 'recap', att: a.id, src, dist: Math.hypot(a.s.x - s.x, a.s.y - s.y, a.s.z - s.z), yaw: fromYaw, attHealth: Math.max(0, Math.ceil(a.health)), hits: v.dmgLog.filter((d) => now - d.tick * DT < 10).slice(-8).map((d) => ({ att: d.att, dmg: d.dmg, zone: d.zone, src: d.src, ago: (this.tick - d.tick) * DT })) }, { to: v.id });
    v.brain?.onDeath();
  }
  private resupply(p: SimPlayer, frac: number, equip: boolean) {
    const [a, b] = p.kit.weapons; const cap = (w: WeaponDef) => Math.round(w.mag * w.reserveMags);
    p.s.res0 = Math.min(cap(a), p.s.res0 + Math.ceil(a.mag * frac * 2)); p.s.res1 = Math.min(cap(b), p.s.res1 + Math.ceil(b.mag * frac * 2));
    if (equip) { p.s.lethal = Math.min(EQUIPMENT[p.kit.lethal].count, p.s.lethal + 1); p.s.tactical = Math.min(EQUIPMENT[p.kit.tactical].count, p.s.tactical + 1); }
    this.emit({ e: 'resupply' }, { to: p.id });
  }

  // ── Equipment and entities ──
  private ent(kind: EntKind, p: SimPlayer, x: number, y: number, z: number, life: number, hp = 1): Entity {
    const e: Entity = { id: this.nextEnt++ & 0xffff, kind, team: p.team, owner: p.id, x, y, z, vx: 0, vy: 0, vz: 0, yaw: p.s.yaw, born: this.time, dieAt: this.time + life, hp, stuck: false, stuckTo: -1, sx: 0, sy: 0, sz: 0, n: 0, nextAt: 0, armed: false };
    this.ents.push(e); return e;
  }
  private throwEquip(p: SimPlayer, s: PlayerState, kind: EquipId, cook: number) {
    const q = EQUIPMENT[kind], d = dirFromAngles(s.yaw, s.pitch, this.dir), oy = s.y + eyeHeight(s) - 0.08;
    p.protectUntil = 0;
    const e = this.ent(kind, p, s.x + d.x * 0.35, oy, s.z + d.z * 0.35, kind === 'dart' ? 12 : kind === 'mine' ? 90 : kind === 'sticky' ? 6 : Math.max(0.02, q.fuse - cook), kind === 'mine' ? 1 : 0);
    e.vx = d.x * q.speed + s.vx * 0.5; e.vy = d.y * q.speed + q.lob; e.vz = d.z * q.speed + s.vz * 0.5;
    if (kind === 'mine') for (const m of this.ents) if (m !== e && m.kind === 'mine' && m.owner === p.id && this.ents.filter((k) => k.kind === 'mine' && k.owner === p.id).length > 2) { m.dieAt = 0; break; }
    this.emit({ e: 'throw', id: p.id, kind }, { except: p.bot ? -1 : p.id });
  }

  private stepEntities() {
    const now = this.time, dead: Entity[] = [];
    for (const e of [...this.ents]) {
      const q = e.kind in EQUIPMENT ? EQUIPMENT[e.kind as EquipId] : null;
      const owner = this.player(e.owner);
      if (!owner) { dead.push(e); continue; }
      if (q && !e.stuck) this.fly(e, q.gravity, q.bounce);
      if (q && e.stuck && e.stuckTo >= 0) { const v = this.player(e.stuckTo); if (v?.alive) { e.x = v.s.x + e.sx; e.y = v.s.y + e.sy; e.z = v.s.z + e.sz; } else e.stuckTo = -1; }
      switch (e.kind) {
        case 'frag': if (now >= e.dieAt) { this.explode(e, owner, 'frag', 6.5, EQUIPMENT.frag.dmg); dead.push(e); } break;
        case 'sticky': if (e.stuck && !e.armed) { e.armed = true; e.dieAt = now + EQUIPMENT.sticky.fuse; } if (now >= e.dieAt) { this.explode(e, owner, 'sticky', 4.2, EQUIPMENT.sticky.dmg); dead.push(e); } break;
        case 'flash': if (now >= e.dieAt) { this.flash(e, owner); dead.push(e); } break;
        case 'smoke': if (now >= e.dieAt) { dead.push(e); const c = this.ent('cloud', owner, e.x, e.y + 1.1, e.z, 9.5); c.yaw = 0; this.emit({ e: 'boom', kind: 'smoke', x: e.x, y: e.y, z: e.z }); } break;
        case 'dart': this.stepDart(e, owner); if (now >= e.dieAt || (e.stuck && e.n > 15)) dead.push(e); break;
        case 'mine': if (this.stepMine(e, owner) || now >= e.dieAt) dead.push(e); break;
        case 'pod': this.stepPod(e); if (now >= e.dieAt) dead.push(e); break;
        case 'drone': this.stepDrone(e, owner); if (now >= e.dieAt) dead.push(e); break;
        case 'cloud': if (now >= e.dieAt) dead.push(e); break;
        case 'mortarmark': if (now >= e.nextAt && e.n < 2) { e.n++; e.nextAt = now + 1.3; const a = this.rng.range(0, 6.28), r = e.n === 1 ? 0 : 2.2; this.explode({ ...e, x: e.x + Math.cos(a) * r, z: e.z + Math.sin(a) * r }, owner, 'mortar', 6.2, 165); } if (e.n >= 2) dead.push(e); break;
        case 'flightmark': this.stepFlight(e, owner); if (now >= e.dieAt) dead.push(e); break;
      }
      if (e.hp <= -1000) dead.push(e);
    }
    if (dead.length) this.ents = this.ents.filter((e) => !dead.includes(e));
  }

  private fly(e: Entity, g: number, bounce: number) {
    e.vy -= g * DT;
    let left = DT;
    for (let n = 0; n < 3 && left > 1e-5; n++) {
      const sp = Math.hypot(e.vx, e.vy, e.vz); if (sp < 0.05) return;
      const dx = e.vx / sp, dy = e.vy / sp, dz = e.vz / sp, len = sp * left;
      if ((e.kind === 'sticky' || e.kind === 'dart') && e.stuckTo < 0) {
        this.dir.x = dx; this.dir.y = dy; this.dir.z = dz;
        for (const q of this.players) if (q.alive && q.team !== e.team && rayBody(this.poseAt(q, this.tick, this.pose), e.x, e.y, e.z, this.dir, len + 0.1, this.body)) {
          e.stuck = true; e.stuckTo = q.id; e.x += dx * this.body.t; e.y += dy * this.body.t; e.z += dz * this.body.t; e.sx = e.x - q.s.x; e.sy = e.y - q.s.y; e.sz = e.z - q.s.z; return;
        }
      }
      if (!this.world.raycast(e.x, e.y, e.z, dx, dy, dz, len + 0.06, this.hit)) { e.x += dx * len; e.y += dy * len; e.z += dz * len; return; }
      const h = this.hit, pr = this.world.prims[h.prim]!;
      if (pr.pane >= 0) { this.breakPane(pr.pane); e.vx *= 0.7; e.vy *= 0.7; e.vz *= 0.7; continue; }
      const t = Math.max(0, h.t - 0.06); e.x += dx * t; e.y += dy * t; e.z += dz * t; left -= t / sp;
      if (bounce === 0) { if (e.kind === 'mine' && h.ny < 0.6) { e.vx *= 0.1; e.vz *= 0.1; e.x += h.nx * 0.05; e.z += h.nz * 0.05; continue; } e.stuck = true; e.vx = e.vy = e.vz = 0; this.emit({ e: 'bounce', kind: e.kind as EquipId, x: e.x, y: e.y, z: e.z }); return; }
      const vn = e.vx * h.nx + e.vy * h.ny + e.vz * h.nz;
      e.vx -= (1 + bounce) * vn * h.nx; e.vy -= (1 + bounce) * vn * h.ny; e.vz -= (1 + bounce) * vn * h.nz;
      const f = h.ny > 0.6 ? 0.72 : 0.9; e.vx *= f; e.vz *= f;
      if (-vn > 1.5) this.emit({ e: 'bounce', kind: e.kind as EquipId, x: e.x, y: e.y, z: e.z });
      if (h.ny > 0.6 && Math.abs(e.vy) < 0.8) { e.vy = 0; if (Math.hypot(e.vx, e.vz) < 0.6) { e.stuck = true; return; } }
    }
  }

  explode(e: { x: number; y: number; z: number }, owner: SimPlayer, src: EquipId | 'mortar' | 'flight', r: number, dmg: number, cone?: { yaw: number }) {
    this.emit({ e: 'boom', kind: src, x: e.x, y: e.y, z: e.z }); this.noise(e.x, e.y, e.z, 60, owner);
    const y = e.y + 0.35;
    for (const q of this.players) {
      if (!q.alive || (q.team === owner.team && (q !== owner || src === 'mortar' || src === 'flight'))) continue;
      const s = q.s, dx = s.x - e.x, dz = s.z - e.z, cy = s.y + chestY(s.crouch), d = Math.hypot(dx, (cy - y) * 0.7, dz);
      if (d > r) continue;
      if (cone && d > 1 && Math.abs(wrapAngle(yawTo(dx, dz) - cone.yaw)) > 0.9) continue;
      const vis = Number(this.world.los(e.x, y, e.z, s.x, cy, s.z)) + Number(this.world.los(e.x, y, e.z, s.x, s.y + headY(s.crouch), s.z)) + Number(this.world.los(e.x, y, e.z, s.x, s.y + 0.4, s.z));
      if (!vis) continue;
      const k = Math.pow(1 - d / r, 0.75) * (vis === 3 ? 1 : vis === 2 ? 0.85 : 0.6) * (q === owner ? 0.6 : 1);
      this.damage(q, owner, dmg * k, src, 1, yawTo(-dx, -dz), { x: s.x, y: cy, z: s.z });
    }
    for (const o of this.ents) if (o.hp > 0 && o.team !== owner.team && dist3(o, e.x, e.y, e.z) < r * 0.7) this.hurtEntity(o, owner, 100);
    for (let i = 0; i < this.world.prims.length; i++) { const p = this.world.prims[i]!; if (p.pane >= 0 && Math.hypot(p.x - e.x, p.z - e.z) < r * 0.8 && Math.abs((p.y0 + p.y1) / 2 - e.y) < 3) this.breakPane(p.pane); }
  }

  private flash(e: Entity, owner: SimPlayer) {
    this.emit({ e: 'boom', kind: 'flash', x: e.x, y: e.y, z: e.z }); this.noise(e.x, e.y, e.z, 35, owner);
    for (const q of this.players) {
      if (!q.alive || (q.team === owner.team && q !== owner)) continue;
      const s = q.s, ey = s.y + eyeHeight(s), d = Math.hypot(e.x - s.x, e.y - ey, e.z - s.z);
      if (d > EQUIPMENT.flash.radius || !this.world.los(e.x, e.y + 0.1, e.z, s.x, ey, s.z) || this.smoked(e.x, e.y, e.z, s.x, ey, s.z)) continue;
      const v = dirFromAngles(s.yaw, s.pitch, this.dir), dot = d < 0.1 ? 1 : ((e.x - s.x) * v.x + (e.y - ey) * v.y + (e.z - s.z) * v.z) / d;
      const amt = clamp((dot + 0.35) / 1.0, 0.12, 1) * clamp(1.25 - d / EQUIPMENT.flash.radius, 0.2, 1);
      const dur = amt * 3.1 * (q.kit.perks.has('signal') ? 0.6 : 1);
      q.blindUntil = this.time + dur; q.blindAmt = amt;
      this.emit({ e: 'flash', amt, dur }, { to: q.id });
      if (q !== owner && amt > 0.4) { q.markBy = owner.id; q.markUntil = Math.max(q.markUntil, this.time + 0.05); }
    }
  }
  private reveal(q: SimPlayer, by: SimPlayer, sec: number) { q.markUntil = Math.max(q.markUntil, this.time + sec); q.markBy = by.id; }

  private stepDart(e: Entity, owner: SimPlayer) {
    if (!e.stuck || this.time < e.nextAt) return;
    e.nextAt = this.time + 0.5; e.n++;
    for (const q of this.players) if (q.alive && q.team !== e.team && dist3(e, q.s.x, q.s.y + 1, q.s.z) < EQUIPMENT.dart.radius && Math.hypot(q.s.vx, q.s.vz) > 1.5 && !(q.kit.perks.has('signal') && e.n > 1)) this.reveal(q, owner, 0.8);
  }
  private stepMine(e: Entity, owner: SimPlayer): boolean {
    if (!e.stuck) { e.born = this.time; return false; }
    if (this.time - e.born < EQUIPMENT.mine.fuse) return false;
    e.armed = true;
    if (e.nextAt > 0) { if (this.time >= e.nextAt) { this.explode(e, owner, 'mine', EQUIPMENT.mine.radius, EQUIPMENT.mine.dmg, { yaw: e.yaw }); return true; } return false; }
    const sx = Math.sin(e.yaw), cx = Math.cos(e.yaw);
    for (const q of this.players) {
      if (!q.alive || q.team === e.team) continue;
      const dx = q.s.x - e.x, dz = q.s.z - e.z, f = dx * sx + dz * cx, l = Math.abs(dx * cx - dz * sx);
      if (f > -0.2 && f < 4 && l < 0.55 && Math.abs(q.s.y - e.y) < 1.2 && this.world.los(e.x, e.y + 0.3, e.z, q.s.x, q.s.y + 0.6, q.s.z)) { e.nextAt = this.time + 0.22; this.emit({ e: 'bounce', kind: 'mine', x: e.x, y: e.y, z: e.z }); break; }
    }
    return false;
  }
  private stepPod(e: Entity) {
    for (const q of this.players) if (q.alive && q.team === e.team && this.time > q.podAt && dist3(e, q.s.x, q.s.y + 0.4, q.s.z) < 2) { q.podAt = this.time + 12; this.resupply(q, 1, true); const o = this.player(e.owner); if (o && o !== q) this.award(o, 'assist', 10); }
  }
  private stepDrone(e: Entity, owner: SimPlayer) {
    // Hunts the closest enemy it could plausibly know about: its own line of sight, else the front line.
    let tx = 0, tz = 0, bd = 1e9;
    for (const q of this.players) if (q.alive && q.team !== e.team) {
      const d = dist3(e, q.s.x, q.s.y, q.s.z), seen = d < 38 && this.world.los(e.x, e.y, e.z, q.s.x, q.s.y + 1.4, q.s.z) && !this.smoked(e.x, e.y, e.z, q.s.x, q.s.y + 1.4, q.s.z);
      if (seen && this.tick % 12 === 0) this.reveal(q, owner, 0.9);
      if (seen && d < bd) { bd = d; tx = q.s.x; tz = q.s.z; }
    }
    if (bd > 1e8) { const a = this.time * 0.25 + e.id, s = e.team === 0 ? 1 : -1; tx = s * 14 + Math.cos(a) * 26; tz = Math.sin(a) * 26; }
    const dx = tx - e.x, dz = tz - e.z, d = Math.hypot(dx, dz), want = d > 9 ? 7 : 0;
    e.vx += ((dx / (d || 1)) * want - e.vx) * 0.03; e.vz += ((dz / (d || 1)) * want - e.vz) * 0.03;
    e.x = clamp(e.x + e.vx * DT, -54, 54); e.z = clamp(e.z + e.vz * DT, -44, 44); e.yaw = yawTo(dx, dz);
    const floor = this.world.groundHeight(e.x, e.z, 40, 0.5); e.y += (Math.max(8.5, floor + 2.4) + Math.sin(this.time * 2 + e.id) * 0.25 - e.y) * 0.05;
  }
  private stepFlight(e: Entity, owner: SimPlayer) {
    const t = this.time - e.born - 2.6; // Warning first.
    while (t > 0 && e.n < 22 && t > e.n * 0.075) {
      const f = -23 + e.n * 2.1, side = this.rng.range(-1.7, 1.7), sx = Math.sin(e.yaw), cx = Math.cos(e.yaw);
      const x = e.x + sx * f + cx * side, z = e.z + cx * f - sx * side; e.n++;
      if (Math.abs(x) > 57 || z < -46.5 || z > 47) continue;
      const g = this.world.groundHeight(x, z, 40, 0.1); if (g < -10) continue;
      this.explode({ x, y: g, z }, owner, 'flight', 3.4, 95);
    }
  }

  smoked(ax: number, ay: number, az: number, bx: number, by: number, bz: number): boolean {
    for (const e of this.ents) {
      if (e.kind !== 'cloud') continue;
      const age = this.time - e.born, r = EQUIPMENT.smoke.radius * 0.88 * clamp(age / 0.7, 0, 1) * (e.dieAt - this.time < 1 ? e.dieAt - this.time : 1); if (r < 0.5) continue;
      const dx = bx - ax, dy = by - ay, dz = bz - az, l2 = dx * dx + dy * dy + dz * dz, t = clamp(((e.x - ax) * dx + (e.y - ay) * dy + (e.z - az) * dz) / (l2 || 1), 0, 1);
      if (Math.hypot(ax + dx * t - e.x, (ay + dy * t - e.y) * 1.25, az + dz * t - e.z) < r) return true;
    }
    return false;
  }

  private rayEntity(team: number, ox: number, oy: number, oz: number, d: V3, max: number): Entity | null {
    let best: Entity | null = null, bt = max;
    for (const e of this.ents) {
      if (e.team === team || e.hp <= 0) continue;
      const r = e.kind === 'drone' ? 0.55 : e.kind === 'pod' ? 0.45 : 0.17, y = e.y + (e.kind === 'pod' ? 0.35 : e.kind === 'mine' ? 0.1 : 0);
      const mx = e.x - ox, my = y - oy, mz = e.z - oz, t = mx * d.x + my * d.y + mz * d.z; if (t < 0 || t > bt) continue;
      if (mx * mx + my * my + mz * mz - t * t < r * r) { best = e; bt = t; }
    }
    return best;
  }
  hurtEntity(e: Entity, by: SimPlayer, dmg: number) {
    if (e.hp <= 0) return;
    e.hp -= dmg;
    this.emit({ e: 'hit', victim: 255, dmg: Math.round(dmg), zone: 3, kill: e.hp <= 0, x: e.x, y: e.y, z: e.z }, { to: by.id });
    if (e.hp > 0) return;
    e.hp = -9999;
    const sup = e.kind === 'drone' || e.kind === 'pod';
    this.emit({ e: 'destroyed', by: by.id, kind: e.kind === 'drone' ? 'drone' : e.kind === 'pod' ? 'ammopod' : (e.kind as EquipId), x: e.x, y: e.y, z: e.z });
    if (sup) { by.supportsDown++; this.award(by, 'supportDown', SCORE.supportDestroyed); this.addMomentum(by, 1); } else this.award(by, 'equipDown', SCORE.equipDestroyed);
  }

  // ── Support actions ──
  /** Shared by the HUD preview and the server: where would a targeted action land, and is it legal? */
  aimSupport(s: PlayerState): { ok: boolean; reason: string; x: number; y: number; z: number } { return aimSupport(this.world, s); }

  deploySupport(p: SimPlayer, tier: 0 | 1 | 2): boolean {
    const id = p.kit.loadout.supports[tier], def = SUPPORTS[id], now = this.time;
    const deny = (reason: string) => { this.emit({ e: 'supportDenied', reason }, { to: p.id }); return false; };
    if (!p.ready[tier]) return deny(`${def.name} needs ${def.cost} Momentum`);
    if (tier === 2 && this.tier8Until[p.team] > now) return deny('Team already has a tier 8 action active');
    let x = p.s.x, y = p.s.y, z = p.s.z;
    if (def.targeted) { const a = aimSupport(this.world, p.s); if (!a.ok) return deny(a.reason); x = a.x; y = a.y; z = a.z; }
    if (id === 'drone' && this.ents.some((e) => e.kind === 'drone' && e.team === p.team)) return deny('Drone already airborne');
    p.ready[tier] = false; p.supportUses++; if (tier === 2) this.tier8Until[p.team] = now + def.duration;
    switch (id) {
      case 'recon': for (let i = 0; i < 3; i++) this.pulses.push({ at: now + 0.3 + i * 3, team: p.team, n: i }); break;
      case 'ammopod': this.ent('pod', p, p.s.x + Math.sin(p.s.yaw) * 0.9, p.s.y, p.s.z + Math.cos(p.s.yaw) * 0.9, def.duration, 80); break;
      case 'drone': this.ent('drone', p, p.s.x, p.s.y + 3, p.s.z, def.duration, 90); break;
      case 'mortar': { const e = this.ent('mortarmark', p, x, y, z, 6); e.nextAt = now + 2.3; break; }
      case 'flight': this.ent('flightmark', p, x, y, z, 5.4); break;
      case 'uplink': this.uplinkUntil[p.team] = now + def.duration; break;
    }
    this.emit({ e: 'support', id: p.id, team: p.team, kind: id, x, y, z, yaw: p.s.yaw });
    return true;
  }
  pulses: { at: number; team: number; n: number }[] = [];
  stepPulses() {
    const now = this.time;
    for (const q of this.pulses) if (now >= q.at) {
      const pts: number[] = [];
      for (const v of this.players) if (v.alive && v.team !== q.team && !(q.n > 0 && v.kit.perks.has('signal'))) { pts.push(Math.round(v.s.x), Math.round(v.s.z)); if (q.n >= 0) for (const m of this.players) if (m.team === q.team) m.brain?.onIntel(this, v); }
      this.emit({ e: 'pulse', pts }, { team: q.team }); q.at = 1e9;
    }
    if (this.pulses.length) this.pulses = this.pulses.filter((q) => q.at < 1e8);
  }

  zoneName(p: SimPlayer) { return zoneAt(p.s.x, p.s.y + 0.5, p.s.z)?.name ?? 'K-17'; }
  bodyTop(p: SimPlayer) { return bodyHeight(p.s); }
}

const aimHit = newHit(), aimDir = v3();
export function aimSupport(world: World, s: PlayerState): { ok: boolean; reason: string; x: number; y: number; z: number } {
  const d = dirFromAngles(s.yaw, s.pitch, aimDir), oy = s.y + eyeHeight(s);
  if (!world.raycast(s.x, oy, s.z, d.x, d.y, d.z, 90, aimHit)) return { ok: false, reason: 'Aim at the ground', x: s.x, y: s.y, z: s.z };
  const x = s.x + d.x * aimHit.t + aimHit.nx * 0.3, z = s.z + d.z * aimHit.t + aimHit.nz * 0.3, g = world.groundHeight(x, z, oy + d.y * aimHit.t + 0.4, 0.1), y = g < -10 ? oy + d.y * aimHit.t : g;
  if (!world.skyAbove(x, y, z)) return { ok: false, reason: 'No open sky above target', x, y, z };
  return { ok: true, reason: '', x, y, z };
}
const dist3 = (e: { x: number; y: number; z: number }, x: number, y: number, z: number) => Math.hypot(e.x - x, e.y - y, e.z - z);
