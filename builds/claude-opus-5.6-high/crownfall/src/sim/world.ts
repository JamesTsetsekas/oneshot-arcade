import {
  CATALYST_BUFF_TIME, CATALYST_FIRST, CATALYST_RESPAWN, COLOSSUS_BUFF_TIME, COLOSSUS_FIRST, COLOSSUS_RESPAWN, SIEGE_FATIGUE_AT, COMBAT_LOCKOUT, DT, FOUNTAIN_RADIUS, HERO_SIGHT, MAX_LEVEL, PASSIVE_GOLD_PER_SEC, PASSIVE_GOLD_START,
  RECALL_TIME, RECALL_TIME_EMPOWERED, RIVER_SPEED, SEAL_RESPAWN, START_GOLD, TEAM_WARD_CAP, TOWER_SIGHT, WARD_CHARGES, WARD_DURATION, WARD_RANGE, WARD_RECHARGE, WARD_SIGHT, XP_RANGE, XP_TABLE, defenseMultiplier, hasteToCdr, respawnTime, type Team,
} from '../content/constants';
import { HEROES, TALENTS, maxRank, rankCap, type DamageType, type Slot } from '../content/heroes';
import { ITEMS } from '../content/items';
import { FOUNTAINS, OBJECTIVES, STRUCTURES, brushAt, inRiver, type ObjectiveType, type P2 } from '../content/map';
import type { StatKey } from '../content/stats';
import { OBJECTIVE_UNITS, STRUCT_STATS, type StructKey } from '../content/units';
import type { Command, GameEvent, MatchConfig, MatchResult, PingKind } from '../protocol/types';
import { KITS } from './abilities';
import { itemAttackHit, itemAbilityHit, itemDamaged, itemShielded, itemTick, useItem } from './itemfx';
import { Nav } from './nav';
import { npcTick, spawnCamps, spawnWaves, objectiveTick } from './npc';
import { Rng } from './rng';
import { buy, sell, undo } from './shop';
import { useTalent } from './talents';
import { Unit, dist, type Buff, type CastTarget, type HeroData, type Kind } from './unit';
import { updateVision, teamSees } from './vision';

export interface DmgOpts { label?: string; attack?: boolean; ability?: Slot; crit?: boolean; dot?: boolean; quiet?: boolean; castId?: number }
export interface Proj {
  id: number; kind: string; team: Team; owner: number; x: number; z: number; ux: number; uz: number; speed: number; r: number; left: number; homing: number;
  hit: Set<number>; pierceTerrain: boolean; ultimate: boolean; bounces: number; w?: number; dead: boolean; born: number; traveled: number;
  onHit: (w: World, p: Proj, u: Unit) => boolean; // true = consume
  onEnd?: (w: World, p: Proj) => void; onTick?: (w: World, p: Proj) => void;
  filter?: (w: World, p: Proj, u: Unit) => boolean;
}
export interface Zone {
  id: number; kind: string; shape: 'circle' | 'cone' | 'rect' | 'ring'; team: Team; owner: number; x: number; z: number; a: number; r: number; w: number;
  born: number; dur: number; ultimate: boolean; tele: boolean; dead: boolean; every: number; next: number; follow?: number; global?: boolean;
  onTick?: (w: World, z: Zone) => void; onEnd?: (w: World, z: Zone) => void; data?: Set<number>;
}
export type Scope = { all: true } | { team: Team } | { hero: number } | { x: number; z: number; u?: Unit };
export interface TeamState { kills: number; towers: number; gale: number; stone: number; colossus: number; sealDown: { upper: number; lower: number } }
export interface ObjState { t: ObjectiveType; next: number; unit: number; warned: boolean }

const ZERO_SLOTS = (): Record<Slot, number> => ({ Q: 0, W: 0, E: 0, R: 0 });

export class World {
  time = 0; tick = 0; readonly rng: Rng; readonly nav = new Nav();
  units: Unit[] = []; byId = new Map<number, Unit>(); heroes: Unit[] = []; projs: Proj[] = []; zones: Zone[] = [];
  out: { ev: GameEvent; to: Scope }[] = [];
  teams: [TeamState, TeamState]; objs: ObjState[]; structures: Unit[] = [];
  waveN = 0; nextWave = 15; campNext: number[] = []; over: MatchResult | null = null; firstBlood = false;
  goldLine: number[] = []; timeline: MatchResult['timeline'] = []; nextId = 1; castSeq = 1;
  flags = { waves: true, camps: true, objectives: true, passiveGold: true };

  constructor(readonly config: MatchConfig) {
    this.rng = new Rng(config.seed);
    const t = (): TeamState => ({ kills: 0, towers: 0, gale: -1, stone: -1, colossus: -1, sealDown: { upper: 0, lower: 0 } });
    this.teams = [t(), t()];
    this.objs = [
      { t: 'gale', next: CATALYST_FIRST, unit: 0, warned: false },
      { t: 'stone', next: CATALYST_FIRST, unit: 0, warned: false },
      { t: 'colossus', next: COLOSSUS_FIRST, unit: 0, warned: false },
    ];
    for (const s of STRUCTURES) this.addStructure(s);
    config.seats.forEach((_, i) => this.addHero(i));
    updateVision(this);
  }

  // --- entity creation ---------------------------------------------------
  spawn(kind: Kind, type: string, team: Team, x: number, z: number, radius: number): Unit {
    const u = new Unit(this.nextId++, kind, type, team);
    u.x = u.px = x; u.z = u.pz = z; u.radius = radius; u.bornAt = this.time; u.face = team === 1 ? Math.PI : 0;
    this.units.push(u); this.byId.set(u.id, u); return u;
  }
  private addStructure(def: (typeof STRUCTURES)[number]) {
    const key: StructKey = def.type === 'tower' ? def.tier! : def.type;
    const s = STRUCT_STATS[key];
    const u = this.spawn('structure', key, def.team, def.x, def.z, s.radius);
    u.stats.hp = u.hp = s.hp; u.stats.ad = s.ad; u.stats.armor = s.armor; u.stats.ward = s.ward; u.sight = TOWER_SIGHT;
    u.st = { def, key, target: 0, ramp: 0, rampId: 0, warnT: -9, downAt: -1, respawned: false, shotT: -9, lastHit: -99 };
    this.structures.push(u); this.nav.addBlocker({ id: u.id, x: u.x, z: u.z, r: s.radius });
  }
  private addHero(seat: number) {
    const c = this.config.seats[seat], def = HEROES[c.hero], f = FOUNTAINS[c.team];
    const n = this.heroes.filter((h) => h.team === c.team).length;
    const u = this.spawn('hero', c.hero, c.team, f.x + (c.team ? -1 : 1) * 1.5, f.z + (n - 1) * 2.2, def.radius);
    u.range = def.range; u.baseAs = def.base.as; u.windupFrac = def.windup; u.missile = def.missile?.speed ?? 0; u.sight = HERO_SIGHT;
    u.hero = {
      def, hid: c.hero, name: c.name, seat, route: c.route, bot: c.bot, level: 1, xp: 0, gold: START_GOLD, goldEarned: START_GOLD, ranks: ZERO_SLOTS(), points: 1, skillLog: [],
      cd: ZERO_SLOTS(), cdDur: ZERO_SLOTS(), talents: c.talents, tcd: [0, 0], tcdDur: [0, 0], items: Array(6).fill(null), icd: Array(6).fill(0), wards: 1, wardNext: WARD_RECHARGE, recast: null,
      k: 0, d: 0, a: 0, cs: 0, streak: 0, multi: 0, multiT: -99, respawnAt: 0, recall: -1, recallDur: RECALL_TIME, recent: [], ccLog: [], contrib: new Map(),
      stat: { dmgHero: 0, dmgStruct: 0, taken: 0, healed: 0, wards: 0, vision: 0, objectives: 0, kp: 0 }, undo: [], seenItems: Array(6).fill(null), seenLevel: 1,
      passive: { a: 0, b: 0, c: 0, id: 0, last: null }, noCd: false, autoAttack: true, idleT: 0, shardLock: new Map(), followT: -9, followCd: 0, beat: this.rng.next(), lastHeroDmg: -99,
    };
    this.heroes.push(u); this.refresh(u); u.hp = u.stats.hp; u.res = u.stats.res;
  }
  remove(u: Unit) { this.byId.delete(u.id); u.alive = false; u.removeAt = 0; if (u.segs) this.nav.removeBlocker(u.id); }

  // --- events ---------------------------------------------------------------
  emit(ev: GameEvent, to: Scope) { this.out.push({ ev, to }); }
  at(u: Unit): Scope { return { x: u.x, z: u.z, u }; }
  fx(n: string, x: number, z: number, o: { r?: number; a?: number; tm?: Team; x2?: number; z2?: number; id?: number } = {}) { this.emit({ e: 'fx', n, x, z, ...o }, { x, z }); }
  log(text: string, tm: Team, icon: string) { this.timeline.push({ t: Math.round(this.time), text, tm, icon }); }
  err(u: Unit, msg: string) { this.emit({ e: 'err', msg }, { hero: u.id }); }

  // --- queries ----------------------------------------------------------------
  /** Can `t` be affected by hostile effects from `team`? */
  hostile(team: Team, t: Unit): boolean { return t.alive && t.team !== team && !t.untargetable; }
  canSee(team: Team, t: Unit): boolean { return t.team === team || t.seen[team]; }
  foesIn(team: Team, x: number, z: number, r: number, heroesOnly = false): Unit[] {
    const o: Unit[] = [];
    for (const u of this.units) if (u.alive && u.team !== team && !u.untargetable && u.kind !== 'structure' && u.kind !== 'ward' && u.kind !== 'wall' && (!heroesOnly || u.kind === 'hero') && Math.hypot(u.x - x, u.z - z) <= r + u.radius) o.push(u);
    return o;
  }
  foesInCone(team: Team, x: number, z: number, a: number, half: number, r: number): Unit[] {
    return this.foesIn(team, x, z, r).filter((u) => {
      const d = Math.hypot(u.x - x, u.z - z); if (d < u.radius + 0.5) return true;
      let da = Math.atan2(u.z - z, u.x - x) - a; da = Math.atan2(Math.sin(da), Math.cos(da));
      return Math.abs(da) <= half + Math.asin(Math.min(1, u.radius / d));
    });
  }
  inRect(u: Unit, x: number, z: number, a: number, len: number, width: number): boolean {
    const dx = u.x - x, dz = u.z - z, c = Math.cos(a), s = Math.sin(a);
    const l = dx * c + dz * s, w = -dx * s + dz * c;
    return Math.abs(l) <= len / 2 + u.radius && Math.abs(w) <= width / 2 + u.radius;
  }
  alliesIn(team: Team, x: number, z: number, r: number): Unit[] { return this.heroes.filter((h) => h.alive && h.team === team && Math.hypot(h.x - x, h.z - z) <= r + h.radius); }
  atFountain(u: Unit): boolean { return dist(u, FOUNTAINS[u.team as 0 | 1]) < FOUNTAIN_RADIUS; }
  inCombat(u: Unit): boolean { return this.time - Math.max(u.combatT, u.hurtT) < COMBAT_LOCKOUT; }
  structuresOf(team: Team): Unit[] { return this.structures.filter((s) => s.team === team); }

  /** Lane order rules: guard before Seal, a Seal before Core Towers, both Core Towers before the Engine. */
  structVulnerable(s: Unit): boolean {
    const d = s.st!.def, mine = this.structures.filter((q) => q.team === s.team && q.alive);
    const lane = (k: StructKey) => mine.some((q) => q.st!.key === k && q.st!.def.lane === d.lane);
    const sealDown = mine.filter((q) => q.st!.key === 'seal').length < 2;
    switch (s.st!.key) {
      case 'outer': return true;
      case 'inner': return !lane('outer');
      case 'guard': return !lane('inner');
      case 'seal': return !lane('guard');
      case 'core': return sealDown;
      case 'engine': return sealDown && !mine.some((q) => q.st!.key === 'core');
    }
  }

  // --- buffs & crowd control -------------------------------------------------
  addBuff(u: Unit, b: Omit<Partial<Buff>, "src" | "id"> & { id: string; dur: number; src?: Unit | null; max?: number; refresh?: boolean }): Buff | null {
    if (!u.alive) return null;
    const { dur, src, max, refresh: _r, ...rest } = b; void _r;
    if (b.cc && (u.kind === 'structure' || u.kind === 'ward' || u.kind === 'wall')) return null;
    if (b.cc && u.kind === 'objective' && b.cc !== 'slow') return null;
    let slow = b.slow; if (slow && u.hero?.items.some((i) => i?.id === 'ironstep_greaves')) slow *= 0.75;
    if (b.cc && b.cc !== 'slow') {
      if (u.hero) {
        u.hero.ccLog.push({ t: this.time, src: src ? this.nameOf(src) : 'Unknown', label: b.cc, dur });
        if (src?.hero && src.team !== u.team) u.hero.contrib.set(src.id, this.time);
      }
    }
    const ex = u.has(b.id);
    if (ex) {
      ex.until = Math.max(ex.until, this.time + dur); ex.start = this.time; ex.stacks = Math.min(max ?? 1, ex.stacks + 1);
      if (b.shield) { ex.shield = Math.max(ex.shield ?? 0, 0) + b.shield; ex.shieldFull = ex.shield; }
      if (slow) ex.slow = Math.max(ex.slow ?? 0, slow);
      if (b.data !== undefined) ex.data = b.data;
      this.flags2(u); return ex;
    }
    const nb: Buff = { ...rest, slow, src: src?.id ?? 0, start: this.time, until: this.time + dur, stacks: 1, shieldFull: b.shield };
    u.buffs.push(nb); this.flags2(u);
    if (u.stunned && (u.cast || u.wind)) this.interrupt(u);
    if (u.stunned && u.hero && u.hero.recall >= 0) this.stopRecall(u);
    if ((u.rooted || u.stunned) && u.dash && b.cc && b.cc !== 'slow' && !u.dash.untargetable) u.dash = null;
    return nb;
  }
  endBuff(u: Unit, b: Buff, why: 'expire' | 'broken' | 'cleanse' | 'death') {
    const i = u.buffs.indexOf(b); if (i < 0) return; u.buffs.splice(i, 1); b.onEnd?.(this, u, b, why); this.flags2(u);
  }
  shield(src: Unit, u: Unit, amount: number, dur: number, id: string, onEnd?: Buff['onEnd']) {
    const n = amount * (1 + src.stats.healPow);
    this.addBuff(u, { id, src, dur, shield: n, onEnd }); this.fx('shield', u.x, u.z, { id: u.id });
    itemShielded(this, src, u);
    if (src !== u) this.assist(src, u);
  }
  heal(src: Unit, u: Unit, amount: number, quiet = false) {
    if (!u.alive || u.hp >= u.maxHp) return;
    const n = Math.min(u.maxHp - u.hp, amount * (1 + (src.stats.healPow || 0)));
    u.hp += n; if (src.hero) src.hero.stat.healed += n;
    if (!quiet && n >= 1) this.emit({ e: 'heal', id: u.id, n: Math.round(n) }, this.at(u));
    if (src !== u && src.hero && !quiet) { itemShielded(this, src, u); this.assist(src, u); }
  }
  /** Helping a fighting ally counts toward their next takedown. */
  private assist(src: Unit, ally: Unit) {
    if (!src.hero || !ally.hero) return;
    for (const h of this.heroes) if (h.team !== src.team && h.hero!.contrib.has(ally.id) && this.time - h.hero!.contrib.get(ally.id)! < 6) h.hero!.contrib.set(src.id, this.time);
  }
  cleanse(u: Unit) { for (const b of [...u.buffs]) if (b.cc && b.cc !== 'airborne') this.endBuff(u, b, 'cleanse'); }

  /** Recompute cached crowd-control flags. */
  flags2(u: Unit) {
    u.stunned = u.rooted = u.silenced = u.airborne = u.disarmed = false; u.slowAmt = 0; u.shield = 0; u.dr = 0; u.out = 1;
    for (const b of u.buffs) {
      if (b.cc === 'stun') u.stunned = true; else if (b.cc === 'airborne') { u.stunned = true; u.airborne = true; } else if (b.cc === 'root') u.rooted = true; else if (b.cc === 'silence') u.silenced = true; else if (b.cc === 'disarm') u.disarmed = true;
      if (b.slow && b.slow > u.slowAmt) u.slowAmt = b.slow; // strongest slow only
      if (b.shield) u.shield += b.shield;
      if (b.dr) u.dr = 1 - (1 - u.dr) * (1 - b.dr);
      if (b.out) u.out *= 1 + b.out;
    }
  }
  /** Rebuild hero stats from level, items, buffs. */
  refresh(u: Unit) {
    const h = u.hero; if (!h) return;
    const { base, growth } = h.def, L = h.level - 1, s = u.stats, oldHp = s.hp, oldRes = s.res;
    s.hp = base.hp + growth.hp * L; s.hpRegen = base.hpRegen + growth.hpRegen * L; s.res = base.res + growth.res * L; s.resRegen = base.resRegen + (h.def.resource === 'mana' ? 0.12 * L : 0);
    s.ad = base.ad + growth.ad * L; s.ap = 0; s.as = growth.as * L; s.armor = base.armor + growth.armor * L; s.ward = base.ward + growth.ward * L; s.ms = base.ms;
    s.msPct = s.haste = s.crit = s.arPen = s.wardPen = s.healPow = 0;
    let regenPct = 0;
    const add = (m: Partial<Record<StatKey, number>>, n: number) => {
      for (const k in m) { const v = m[k as StatKey]! * n; if (k === 'resRegen') regenPct += v; else if (k === 'res' && h.def.resource === 'energy') continue; else s[k as StatKey] += v; }
    };
    for (const it of h.items) if (it) add(ITEMS[it.id].stats, 1);
    for (const b of u.buffs) if (b.mods) add(b.mods, b.stacks);
    s.resRegen *= 1 + regenPct; s.crit = Math.min(1, s.crit);
    if (oldHp > 0 && s.hp !== oldHp && u.alive) u.hp = Math.min(s.hp, u.hp + Math.max(0, s.hp - oldHp));
    if (s.res !== oldRes && u.alive) u.res = Math.min(s.res, u.res + Math.max(0, s.res - oldRes));
  }
  speed(u: Unit): number {
    const s = u.stats; let pct = s.msPct;
    if (u.hero && !this.inCombat(u)) {
      if (inRiver(u.x, u.z)) pct += RIVER_SPEED + (u.hero.items.some((i) => i?.id === 'riverglass_boots') ? 0.2 : 0);
      if (this.teams[u.team as 0 | 1].gale > this.time) pct += 0.18;
    }
    if (!u.hero) for (const b of u.buffs) if (b.mods?.msPct) pct += b.mods.msPct * b.stacks;
    return s.ms * (1 + pct) * (1 - u.slowAmt);
  }
  attackPeriod(u: Unit): number { let a = u.stats.as; if (!u.hero) for (const b of u.buffs) if (b.mods?.as) a += b.mods.as * b.stacks; return 1 / Math.min(2.4, u.baseAs * (1 + a)); }

  // --- damage ----------------------------------------------------------------
  nameOf(u: Unit): string { return u.hero ? u.hero.name : u.npc ? u.npc.def.name : u.st ? STRUCT_STATS[u.st.key].name : u.type; }

  damage(src: Unit | null, tgt: Unit, raw: number, ty: DamageType, o: DmgOpts = {}): number {
    if (!tgt.alive || this.over || tgt.untargetable || raw <= 0) return 0;
    if (tgt.kind === 'ward') { if (o.attack && src?.hero) { tgt.hp -= 1; this.fx('spark', tgt.x, tgt.z); if (tgt.hp <= 0) this.kill(tgt, src); } return 1; }
    if (tgt.kind === 'structure' && !this.structVulnerable(tgt)) { if (src?.hero && o.attack) this.err(src, 'Protected until the structure in front of it falls'); return 0; }
    let n = raw * (src ? src.out : 1), arPen = 0, waPen = 0;
    if (src) { arPen = src.stats.arPen; waPen = src.stats.wardPen; }
    if (src?.hero) {
      const h = src.hero;
      if (tgt.kind === 'monster' || tgt.kind === 'objective') { if (h.items.some((i) => i?.id === 'reed_totem')) n *= 1.25; }
      if (tgt.kind === 'minion' && o.attack && h.items.some((i) => i?.id === 'road_knife')) n += 6;
      if (o.attack && h.hid === 'vey' && src.has('refraction')) arPen = Math.min(0.75, arPen + 0.35);
    }
    if (tgt.kind === 'structure') {
      if (!src || src.team === 2) return 0;
      if (o.ability || o.dot) n *= 0.35;
      if (src.npc?.minion) n *= src.npc.minion === 'siege' ? 1.8 : 1;
      if (src.team < 2 && this.teams[src.team as 0 | 1].stone > this.time) n *= 1.25;
      n *= 1 + Math.max(0, this.time - SIEGE_FATIGUE_AT) / 480; // long matches: masonry weakens so nobody plays for forty minutes
      const escorted = this.units.some((m) => m.alive && m.kind === 'minion' && m.team === src.team && dist(m, tgt) < 11);
      if (!escorted) n *= 0.35; // backdoor mitigation
      tgt.st!.lastHit = this.time;
    }
    if (tgt.hero && src?.hero && o.attack && tgt.hero.items.some((i) => i?.id === 'masons_loop')) n = Math.max(1, n - 7);
    if (src && src.kind === 'minion' && tgt.hero) n *= 0.85;
    if (ty === 'physical') { const a = tgt.stats.armor; n *= defenseMultiplier(a > 0 ? a * (1 - arPen) : a); }
    else if (ty === 'arcane') { const a = tgt.stats.ward; n *= defenseMultiplier(a > 0 ? a * (1 - waPen) : a); }
    n *= 1 - tgt.dr;
    const bog = tgt.has('bogskin'); if (bog && tgt.dr > 0) bog.data = (bog.data ?? 0) + (n / (1 - tgt.dr)) * tgt.dr;
    // Shields absorb before health, oldest first.
    let left = n;
    if (tgt.shield > 0) {
      for (const b of [...tgt.buffs]) if (b.shield && left > 0) { const a = Math.min(b.shield, left); b.shield -= a; left -= a; if (b.shield <= 0.01) this.endBuff(tgt, b, 'broken'); }
      this.flags2(tgt);
    }
    tgt.hp -= left;
    if (tgt.kind === 'dummy') { if (tgt.hp < 1) tgt.hp = 1; }
    const now = this.time;
    if (src?.hero || tgt.hero) {
      const other = tgt.kind === 'hero' || tgt.kind === 'objective' || tgt.kind === 'monster';
      if (src && (other || src.hero === undefined || tgt.kind === 'minion')) src.combatT = Math.max(src.combatT, tgt.kind === 'minion' ? now - COMBAT_LOCKOUT + 1.5 : now);
      tgt.hurtT = now;
    }
    if (src?.hero) {
      if (tgt.hero) { src.hero.stat.dmgHero += n; src.hero.lastHeroDmg = now; tgt.hero.contrib.set(src.id, now); src.reveal[tgt.team as 0 | 1] = Math.max(src.reveal[tgt.team as 0 | 1], now + 1); }
      if (tgt.kind === 'structure') src.hero.stat.dmgStruct += n;
      if (!o.quiet) this.emit({ e: 'dmg', id: tgt.id, n: Math.round(n), ty, crit: o.crit, mine: true, at: [tgt.x, tgt.z] }, { hero: src.id });
      if (tgt.npc && (tgt.kind === 'monster' || tgt.kind === 'objective')) tgt.npc.hitBy.set(src.id, now);
    }
    if (tgt.hero) {
      const h = tgt.hero; h.stat.taken += n;
      h.recent.push({ t: now, src: src?.id ?? 0, name: src ? this.nameOf(src) : 'The Diadem', label: o.label ?? (o.attack ? 'Attack' : 'Damage'), n, ty, hero: !!src?.hero });
      while (h.recent.length && now - h.recent[0].t > 10) h.recent.shift();
      if (n >= 1 && !o.quiet) this.emit({ e: 'dmg', id: tgt.id, n: Math.round(n), ty, crit: o.crit, mine: false, at: [tgt.x, tgt.z] }, { hero: tgt.id });
      if (h.recall >= 0 && (src?.hero || src?.kind === 'structure' || src?.kind === 'objective' || src?.kind === 'monster')) this.stopRecall(tgt, 'Recall interrupted');
      itemDamaged(this, tgt, src, n, ty, o);
      // Attacking a hero in front of their minions and towers draws attention.
      if (src?.hero && !o.dot) this.callForHelp(src, tgt);
    }
    if (tgt.npc && src && tgt.kind !== 'minion') { if (src.team !== 2 && !tgt.npc.reset) { if (!tgt.npc.aggro) tgt.npc.aggro = src.id; tgt.npc.aggroUntil = now + 5; } }
    if (tgt.hp <= 0 && tgt.alive) this.kill(tgt, src);
    return n;
  }
  private callForHelp(src: Unit, tgt: Unit) {
    for (const m of this.units) {
      if (!m.alive || m.team !== tgt.team) continue;
      if (m.kind === 'minion' && dist(m, src) < 7.5 && this.canSee(m.team, src)) { m.npc!.aggro = src.id; m.npc!.aggroUntil = this.time + 2.2; m.npc!.think = 0; }
      else if (m.kind === 'structure' && m.stats.ad > 0 && dist(m, src) < 7.5 + src.radius && dist(m, tgt) < 8.5 && m.st!.target !== src.id) { m.st!.target = src.id; m.st!.ramp = 0; m.st!.warnT = this.time; this.emit({ e: 'fx', n: 'towerwarn', x: m.x, z: m.z, id: src.id }, { hero: src.id }); }
    }
  }
  /** Ability damage goes through here so passives and items see one consistent hook. */
  abilityHit(u: Unit, tgt: Unit, slot: Slot, amount: number, ty: DamageType, label: string, castId = 0): number {
    const n = this.damage(u, tgt, amount, ty, { label, ability: slot });
    if (n > 0 && u.hero && tgt.kind !== 'structure') {
      const g = u.has('guiding');
      if (g && tgt.hero) { this.endBuff(u, g, 'expire'); this.addBuff(tgt, { id: 'lit', src: this.byId.get(g.src), dur: 4, reveal: true }); tgt.reveal[u.team as 0 | 1] = this.time + 4; const o = this.byId.get(g.src); this.damage(o ?? u, tgt, g.data ?? 0, 'arcane', { label: 'Guiding Draft' }); this.fx('mark', tgt.x, tgt.z, { id: tgt.id }); }
      KITS[u.hero.hid].onAbilityHit?.(this, u, tgt, slot, castId);
      if (castId) itemAbilityHit(this, u, tgt, slot, castId);
    }
    return n;
  }

  // --- death & rewards ---------------------------------------------------------
  giveGold(u: Unit, n: number, x?: number, z?: number, cs = false) {
    const h = u.hero!; h.gold += n; h.goldEarned += n;
    if (x !== undefined) this.emit({ e: 'gold', n: Math.round(n), x, z: z!, cs }, { hero: u.id });
  }
  giveXp(u: Unit, n: number) {
    const h = u.hero!; if (h.level >= MAX_LEVEL) return; h.xp += n;
    while (h.level < MAX_LEVEL && h.xp >= XP_TABLE[h.level]) { h.level++; h.points++; this.refresh(u); this.emit({ e: 'level', id: u.id, level: h.level }, this.at(u)); }
  }
  private shareXp(team: Team, x: number, z: number, xp: number) {
    const near = this.heroes.filter((h) => h.alive && h.team === team && Math.hypot(h.x - x, h.z - z) < XP_RANGE);
    if (!near.length) return;
    const each = (xp * (1 + 0.25 * (near.length - 1))) / near.length;
    for (const h of near) this.giveXp(h, each);
  }
  bounty(h: HeroData): number { return Math.min(450, Math.max(0, h.streak - 1) * 70); }

  kill(u: Unit, src: Unit | null) {
    if (!u.alive) return;
    u.alive = false; u.hp = 0; u.cast = null; u.wind = null; u.dash = null; u.path = []; u.order = { t: 'none' };
    for (const b of [...u.buffs]) this.endBuff(u, b, 'death'); u.buffs = []; this.flags2(u);
    for (const z of this.zones) if (z.tele && z.owner === u.id && !z.ultimate) z.dead = true;
    this.emit({ e: 'die', id: u.id, k: u.kind, t: u.type, tm: u.team, x: u.x, z: u.z }, this.at(u));
    const kh = src?.hero ? src : null;
    if (u.kind === 'hero') { this.heroDeath(u, src); return; }
    if (u.kind === 'structure') { this.structureDeath(u, src); return; }
    u.removeAt = this.time + 0.05;
    if (u.segs) this.nav.removeBlocker(u.id);
    if (u.kind === 'ward' && kh) { this.giveGold(kh, 25, u.x, u.z); kh.hero!.stat.vision += 2; return; }
    if (!u.npc) return;
    const d = u.npc.def;
    if (u.kind === 'minion') {
      if (kh) { kh.hero!.cs++; this.giveGold(kh, d.gold + Math.floor(this.time / 180), u.x, u.z, true); }
      this.shareXp(u.team === 0 ? 1 : 0, u.x, u.z, d.xp);
    } else if (u.kind === 'monster') {
      let owner = kh;
      if (!owner && u.npc.hitBy.size) owner = this.byId.get([...u.npc.hitBy].sort((a, b) => b[1] - a[1])[0][0]) ?? null;
      if (owner) {
        owner.hero!.cs++; this.giveGold(owner, d.gold + Math.floor(this.time / 150), u.x, u.z, true); this.shareXp(owner.team, u.x, u.z, d.xp);
        if (u.type === 'cinderhorn') this.addBuff(owner, { id: 'cinder', dur: 100, out: 0.12, src: owner });
        if (u.type === 'deepnewt') this.addBuff(owner, { id: 'wellspring', dur: 100, src: owner, mods: { haste: 15, resRegen: 0.8 } });
        if (u.type === 'cinderhorn' || u.type === 'deepnewt') this.emit({ e: 'camp', t: u.type, hero: owner.id }, { team: owner.team });
      }
    } else if (u.kind === 'objective') this.objectiveDeath(u, kh);
  }
  private objectiveDeath(u: Unit, kh: Unit | null) {
    const t = u.type as ObjectiveType, d = OBJECTIVE_UNITS[t], st = this.objs.find((o) => o.t === t)!;
    let owner = kh; if (!owner && u.npc!.hitBy.size) owner = this.byId.get([...u.npc!.hitBy].sort((a, b) => b[1] - a[1])[0][0]) ?? null;
    st.unit = 0; st.warned = false; st.next = this.time + (t === 'colossus' ? COLOSSUS_RESPAWN : CATALYST_RESPAWN);
    if (!owner) return;
    const team = owner.team as 0 | 1;
    this.teams[team][t] = this.time + (t === 'colossus' ? COLOSSUS_BUFF_TIME : CATALYST_BUFF_TIME);
    for (const h of this.heroes) if (h.team === team) { this.giveGold(h, d.teamGold, h.x, h.z); if (h.alive && dist(h, u) < 18) h.hero!.stat.objectives++; }
    this.giveGold(owner, d.gold); this.shareXp(team, u.x, u.z, d.xp * 2);
    this.emit({ e: 'obj', t, what: 'slain', tm: team }, { all: true }); this.log(`${d.name} claimed`, team, t);
  }
  private heroDeath(u: Unit, src: Unit | null) {
    const h = u.hero!; h.d++; h.recall = -1; h.recast = null;
    h.respawnAt = this.time + respawnTime(h.level, this.time);
    const live = [...h.contrib].filter(([, t]) => this.time - t < 9).sort((a, b) => b[1] - a[1]);
    const killer = src?.hero ? src : live.length ? this.byId.get(live[0][0])! : null;
    const helpers = live.map(([id]) => this.byId.get(id)!).filter((q) => q && q !== killer && q.team !== u.team);
    const shutdown = this.bounty(h); let first = false;
    if (killer) {
      const kd = killer.hero!, team = killer.team as 0 | 1; this.teams[team].kills++; kd.k++; kd.streak++; kd.stat.kp++;
      kd.multi = this.time - kd.multiT < 9 ? kd.multi + 1 : 1; kd.multiT = this.time;
      first = !this.firstBlood; this.firstBlood = true;
      const base = Math.max(110, 260 - Math.max(0, h.d - 1 - h.k - h.a / 2) * 25);
      this.giveGold(killer, base + shutdown + (first ? 80 : 0), u.x, u.z);
      const xp = 90 + h.level * 45, gets = [killer, ...helpers];
      for (const a of helpers) { a.hero!.a++; a.hero!.stat.kp++; this.giveGold(a, (base * 0.55) / Math.max(1, helpers.length * 0.75), u.x, u.z); }
      for (const g of gets) this.giveXp(g, (xp * (g.hero!.level < h.level ? 1.2 : 1)) / (gets.length > 1 ? gets.length * 0.7 : 1));
      this.log(`${kd.name} defeated ${h.name}`, killer.team, 'kill');
    }
    h.streak = 0;
    const recent = h.recent.filter((r) => this.time - r.t <= 8), by = new Map<string, { src: string; label: string; n: number; ty: string }>();
    for (const r of recent) { const k = r.name + r.label; const e = by.get(k); if (e) e.n += r.n; else by.set(k, { src: r.name, label: r.label, n: r.n, ty: r.ty }); }
    this.emit({ e: 'recap', recap: { killer: killer ? killer.hero!.name : src ? this.nameOf(src) : 'The Diadem', assists: helpers.map((q) => q.hero!.name), time: this.time, total: Math.round(recent.reduce((s, r) => s + r.n, 0)), lines: [...by.values()].map((l) => ({ ...l, n: Math.round(l.n) })).sort((a, b) => b.n - a.n).slice(0, 7), cc: h.ccLog.filter((c) => this.time - c.t < 8).map(({ src: s, label, dur }) => ({ src: s, label, dur })) } }, { hero: u.id });
    this.emit({ e: 'kill', killer: killer?.id ?? 0, victim: u.id, assists: helpers.map((q) => q.id), shutdown, streak: killer?.hero!.streak ?? 0, first, by: killer ? undefined : src ? this.nameOf(src) : 'The Diadem' }, { all: true });
    h.recent = []; h.ccLog = []; h.contrib.clear();
  }
  private structureDeath(u: Unit, src: Unit | null) {
    const st = u.st!, s = STRUCT_STATS[st.key], team = (u.team === 0 ? 1 : 0) as 0 | 1;
    this.nav.removeBlocker(u.id); st.downAt = this.time;
    if (st.key === 'engine') { this.finish(team); return; }
    if (st.key !== 'seal') this.teams[team].towers++;
    for (const h of this.heroes) if (h.team === team) { this.giveGold(h, s.teamGold, h.x, h.z); if (h.alive && dist(h, u) < 14) { h.hero!.stat.objectives++; this.giveGold(h, s.gold / 2); } }
    if (src?.hero) this.giveGold(src, s.gold / 2, u.x, u.z);
    if (st.key === 'seal') this.teams[u.team as 0 | 1].sealDown[st.def.lane!] = this.time;
    this.emit({ e: 'struct', id: u.id, name: s.name, key: st.key, tm: u.team, lane: st.def.lane, by: src?.id ?? 0 }, { all: true });
    this.log(`${s.name}${st.def.lane ? ` (${st.def.lane})` : ''} destroyed`, team, st.key);
  }
  finish(winner: 0 | 1) {
    if (this.over) return;
    this.emit({ e: 'end', winner }, { all: true }); this.log('Crown Engine destroyed', winner, 'engine');
    const tk = [this.teams[0].kills, this.teams[1].kills];
    const heroes = this.heroes.map((u) => { const h = u.hero!; return { id: u.id, team: u.team as 0 | 1, hero: h.hid, name: h.name, bot: !!h.bot, level: h.level, k: h.k, d: h.d, a: h.a, cs: h.cs, gold: Math.round(h.goldEarned), items: h.items.map((i) => i?.id ?? null), dmgHero: Math.round(h.stat.dmgHero), dmgStruct: Math.round(h.stat.dmgStruct), taken: Math.round(h.stat.taken), healed: Math.round(h.stat.healed), wards: h.stat.wards, vision: Math.round(h.stat.vision), objectives: h.stat.objectives, participation: tk[u.team] ? h.stat.kp / tk[u.team] : 0, skillOrder: h.skillLog } as MatchResult['heroes'][number]; });
    const best = (f: (h: (typeof heroes)[number]) => number, label: string, min = 1) => { const c = heroes.filter((h) => !h.commendation).sort((a, b) => f(b) - f(a))[0]; if (c && f(c) >= min) c.commendation = label; };
    best((h) => (h.k * 3 + h.a * 2 - h.d) * (h.team === winner ? 1.3 : 1), 'Crownbreaker'); best((h) => h.dmgStruct, 'Siege Hand'); best((h) => h.vision, 'Watchkeeper'); best((h) => h.taken / (h.d + 1), 'Bulwark'); best((h) => h.healed, 'Lifeline', 300); best((h) => h.dmgHero, 'Sharpest Edge');
    this.over = { winner, duration: Math.round(this.time), heroes, goldLine: this.goldLine, timeline: this.timeline, mode: this.config.mode };
  }

  // --- projectiles & zones -------------------------------------------------------
  shoot(owner: Unit, p: Partial<Proj> & { kind: string; x: number; z: number; ux: number; uz: number; speed: number; r: number; left: number; onHit: Proj['onHit'] }): Proj {
    const q: Proj = { id: this.nextId++, team: owner.team, owner: owner.id, homing: 0, hit: new Set(), pierceTerrain: false, ultimate: false, bounces: 0, dead: false, born: this.time, traveled: 0, ...p };
    this.projs.push(q); return q;
  }
  zone(owner: Unit, z: Partial<Zone> & { kind: string; shape: Zone['shape']; x: number; z: number; dur: number }): Zone {
    const q: Zone = { id: this.nextId++, team: owner.team, owner: owner.id, a: 0, r: 1, w: 0, born: this.time, ultimate: false, tele: false, dead: false, every: 0, next: this.time, ...z };
    this.zones.push(q); return q;
  }
  private tickProjs() {
    for (const p of this.projs) {
      if (p.dead) continue;
      const step = p.speed * DT;
      if (p.homing) {
        const t = this.byId.get(p.homing);
        if (!t || !t.alive) { p.dead = true; continue; }
        const dx = t.x - p.x, dz = t.z - p.z, d = Math.hypot(dx, dz) || 1e-3; p.ux = dx / d; p.uz = dz / d;
        if (this.wallBlock(p, step)) continue;
        if (d <= step + t.radius * 0.6) { p.x = t.x; p.z = t.z; p.dead = true; if (!t.untargetable) p.onHit(this, p, t); continue; }
        p.x += p.ux * step; p.z += p.uz * step; p.left -= step; if (p.left < -40) p.dead = true;
        continue;
      }
      if (this.wallBlock(p, step)) continue;
      const nx = p.x + p.ux * step, nz = p.z + p.uz * step;
      // Swept circle against every candidate, nearest first.
      const c: [number, Unit][] = [];
      for (const u of this.units) {
        if (!u.alive || u.untargetable || p.hit.has(u.id) || u.kind === 'ward' || u.kind === 'wall' || u.kind === 'structure') continue;
        if (p.filter ? !p.filter(this, p, u) : u.team === p.team) continue;
        const rx = u.x - p.x, rz = u.z - p.z, t = Math.max(0, Math.min(step, rx * p.ux + rz * p.uz)), R = p.r + u.radius;
        if ((rx - p.ux * t) ** 2 + (rz - p.uz * t) ** 2 <= R * R) c.push([t, u]);
      }
      c.sort((a, b) => a[0] - b[0]);
      for (const [, u] of c) { p.hit.add(u.id); if (p.onHit(this, p, u)) { p.dead = true; p.x = u.x; p.z = u.z; break; } }
      if (p.dead) continue;
      if (!p.pierceTerrain && this.nav.clearance(nx, nz) < 0.05) {
        if (p.bounces > 0) {
          const h = this.nav.raycast(p.x, p.z, p.ux, p.uz, step + 0.4, 0.05, false);
          if (h) { const d = p.ux * h.nx + p.uz * h.nz; if (d < 0) { p.ux -= 2 * d * h.nx; p.uz -= 2 * d * h.nz; } p.bounces--; p.hit.clear(); this.fx('bounce', h.x, h.z); p.x = h.x + h.nx * 0.12; p.z = h.z + h.nz * 0.12; continue; }
        } else { this.fx('fizzle', nx, nz); p.dead = true; p.onEnd?.(this, p); continue; }
      }
      p.x = nx; p.z = nz; p.left -= step; p.traveled += step; p.onTick?.(this, p);
      if (p.left <= 0) { p.dead = true; p.onEnd?.(this, p); }
    }
    if (this.projs.some((p) => p.dead)) this.projs = this.projs.filter((p) => !p.dead);
  }
  /** Rampart Fold segments stop hostile projectiles; ultimates punch through but still hurt the wall. */
  private wallBlock(p: Proj, step: number): boolean {
    for (const w of this.units) {
      if (w.kind !== 'wall' || !w.alive || w.team === p.team || p.hit.has(w.id)) continue;
      for (const s of w.segs!) {
        const rx = s.x - p.x, rz = s.z - p.z, t = Math.max(0, Math.min(step, rx * p.ux + rz * p.uz));
        if (Math.hypot(rx - p.ux * t, rz - p.uz * t) < 0.75 + p.r * 0.5) {
          p.hit.add(w.id); this.fx('wallhit', s.x, s.z); const o = this.byId.get(p.owner) ?? null; this.damage(o, w, p.ultimate ? 400 : 70, 'pure');
          if (!p.ultimate) { p.dead = true; return true; }
          break;
        }
      }
    }
    return false;
  }
  private tickZones() {
    for (const z of this.zones) {
      if (z.dead) continue;
      if (z.follow) { const f = this.byId.get(z.follow); if (f) { z.x = f.x; z.z = f.z; } }
      if (z.onTick && this.time >= z.next) { z.next = this.time + z.every; z.onTick(this, z); }
      if (this.time - z.born >= z.dur) { z.dead = true; z.onEnd?.(this, z); }
    }
    if (this.zones.some((z) => z.dead)) this.zones = this.zones.filter((z) => !z.dead);
  }

  // --- movement --------------------------------------------------------------------
  goTo(u: Unit, x: number, z: number) {
    if (Math.hypot(u.pathGoalX - x, u.pathGoalZ - z) < 0.25 && u.path.length && this.time < u.repath) return;
    u.path = this.nav.findPath(u.x, u.z, x, z); u.pathI = 0; u.pathGoalX = x; u.pathGoalZ = z; u.repath = this.time + 1.2 + (u.id % 7) * 0.06;
  }
  halt(u: Unit) { u.path = []; u.pathI = 0; u.pathGoalX = 1e9; }
  stepPath(u: Unit): boolean {
    if (u.pathI >= u.path.length) { u.vel = 0; return false; }
    let left = this.speed(u) * DT; u.vel = left / DT;
    while (left > 0 && u.pathI < u.path.length) {
      const p = u.path[u.pathI], dx = p.x - u.x, dz = p.z - u.z, d = Math.hypot(dx, dz);
      if (d > 1e-3) u.face = Math.atan2(dz, dx);
      if (d <= left) { u.x = p.x; u.z = p.z; left -= d; u.pathI++; } else { u.x += (dx / d) * left; u.z += (dz / d) * left; left = 0; }
    }
    return true;
  }
  startDash(u: Unit, x: number, z: number, speed: number, o: { untargetable?: boolean; hop?: number; dur?: number; onEnd?: (w: World, u: Unit) => void } = {}) {
    const p = this.nav.nearestOpen(x, z, u.radius), d = Math.hypot(p.x - u.x, p.z - u.z);
    u.dash = { x0: u.x, z0: u.z, x1: p.x, z1: p.z, t: 0, dur: Math.max(0.05, o.dur ?? d / speed), untargetable: !!o.untargetable, hop: o.hop ?? 0, onEnd: o.onEnd };
    if (d > 0.1) u.face = Math.atan2(p.z - u.z, p.x - u.x); this.halt(u); u.wind = null;
  }
  /** Straight dash that stops at cliffs. */
  dashDir(u: Unit, ux: number, uz: number, max: number): P2 {
    const h = this.nav.raycast(u.x, u.z, ux, uz, max, u.radius * 0.8); const d = h ? Math.max(0, h.dist - 0.05) : max;
    return { x: u.x + ux * d, z: u.z + uz * d };
  }
  teleport(u: Unit, x: number, z: number) { const p = this.nav.nearestOpen(x, z, u.radius); u.x = u.px = p.x; u.z = u.pz = p.z; this.halt(u); u.dash = null; }

  private separate() {
    const m = this.units.filter((u) => u.alive && u.mobile && !u.dash).sort((a, b) => a.x - b.x);
    for (let i = 0; i < m.length; i++) {
      const a = m[i];
      for (let j = i + 1; j < m.length; j++) {
        const b = m[j]; const dx = b.x - a.x; if (dx > 3) break;
        const dz = b.z - a.z, soft = a.team === b.team ? 0.8 : 0.95, R = (a.radius + b.radius) * soft; if (dx > R) continue;
        const d = Math.hypot(dx, dz); if (d >= R) continue;
        const nx = d > 1e-3 ? dx / d : 1, nz = d > 1e-3 ? dz / d : 0; let push = (R - d) * 0.45;
        const wa = weight(a), wb = weight(b), ka = wb / (wa + wb), kb = wa / (wa + wb);
        if (a.hero && b.hero && a.team === b.team) push *= 0.35;
        // A little tangential slip stops units orbiting each other.
        const tx = -nz * push * 0.35, tz = nx * push * 0.35;
        a.x -= (nx * push + tx) * ka; a.z -= (nz * push + tz) * ka; b.x += (nx * push + tx) * kb; b.z += (nz * push + tz) * kb;
      }
    }
    for (const u of m) this.nav.resolve(u, Math.min(u.radius, 0.5));
  }

  // --- attacks -------------------------------------------------------------------
  attackRange(u: Unit, t: Unit): number { return u.range + t.radius * (t.kind === 'structure' ? 1 : 0.7); }
  distTo(u: Unit, t: Unit): number { if (t.segs) return Math.min(...t.segs.map((s) => dist(u, s))); return dist(u, t); }
  validTarget(u: Unit, t: Unit | undefined): t is Unit {
    return !!t && t.alive && t.team !== u.team && !t.untargetable && (u.team === 2 || this.canSee(u.team, t)) && (t.kind !== 'structure' || this.structVulnerable(t));
  }
  /** Begin an attack windup if ready. Returns true while in range. */
  tryAttack(u: Unit, t: Unit): boolean {
    if (this.distTo(u, t) > this.attackRange(u, t) + (u.wind ? 0.8 : 0)) return false;
    this.halt(u); u.vel = 0;
    if (u.wind || this.time < u.atkReady || u.stunned || u.disarmed || u.cast || u.dash) { if (!u.cast) u.face = Math.atan2(t.z - u.z, t.x - u.x); return true; }
    const per = this.attackPeriod(u);
    u.face = Math.atan2(t.z - u.z, t.x - u.x); u.wind = { id: t.id, t: 0, dur: per * u.windupFrac }; u.atkReady = this.time + per; u.atkSeq++;
    return true;
  }
  private releaseAttack(u: Unit, t: Unit) {
    this.emit({ e: 'atk', id: u.id, tg: t.id, ranged: u.missile > 0 }, this.at(u));
    if (u.hero) { u.reveal[u.team === 0 ? 1 : 0] = Math.max(u.reveal[u.team === 0 ? 1 : 0], u.brush >= 0 ? this.time + 1 : 0); if (u.team !== t.team && t.hero) this.callForHelp(u, t); KITS[u.hero.hid].onAttackStart?.(this, u, t); }
    const crit = u.stats.crit > 0 && t.kind !== 'structure' && this.rng.chance(u.stats.crit), dmg = u.stats.ad * (crit ? 1.75 : 1);
    const land = (w: World, tg: Unit) => { w.damage(u, tg, dmg, 'physical', { attack: true, crit, label: 'Attack' }); w.emit({ e: 'hit', id: tg.id, by: u.type, x: tg.x, z: tg.z, heavy: crit }, w.at(tg)); if (u.hero) { KITS[u.hero.hid].onAttackHit?.(w, u, tg, dmg); itemAttackHit(w, u, tg, dmg, crit); } };
    if (u.missile) this.shoot(u, { kind: `atk_${u.type}`, x: u.x + Math.cos(u.face) * 0.6, z: u.z + Math.sin(u.face) * 0.6, ux: 1, uz: 0, speed: u.missile, r: 0.2, left: 30, homing: t.id, onHit: (w, _p, tg) => { land(w, tg); return true; } });
    else land(this, t);
  }
  /** Any pending windup, cast or channel is lost. */
  interrupt(u: Unit) {
    if (u.wind) { u.wind = null; u.atkReady = this.time + 0.15; }
    if (u.cast) { const c = u.cast; u.cast = null; const h = u.hero!; h.cd[c.slot] = this.time + (h.cd[c.slot] - this.time) * 0.5; for (const z of this.zones) if (z.id === c.teleId) z.dead = true; this.fx('interrupt', u.x, u.z, { id: u.id }); }
  }

  // --- commands --------------------------------------------------------------------
  /** Validate and apply one command. Returns a player-facing reason when rejected. */
  command(u: Unit, c: Command): string | null {
    const h = u.hero!; if (this.over) return null;
    const fin = (v: number) => Number.isFinite(v) && Math.abs(v) < 500;
    if ('x' in c && (!fin(c.x) || !fin(c.z))) return 'Invalid target';
    switch (c.c) {
      case 'buy': return buy(this, u, c.id);
      case 'sell': return sell(this, u, c.i);
      case 'undo': return undo(this, u);
      case 'rank': return this.rankUp(u, c.slot);
      case 'ping': this.emit({ e: 'ping', k: c.k as PingKind, x: c.x, z: c.z, from: u.id }, { team: u.team }); return null;
      case 'opt': h.autoAttack = c.autoAttack; return null;
      case 'practice': return this.config.mode === 'practice' ? this.practice(u, c.op) : 'Practice only';
      case 'tutorialSkip': return null;
      default:
    }
    if (!u.alive) return 'You are down';
    h.idleT = 0;
    switch (c.c) {
      case 'move': this.breakRecall(u); u.order = { t: 'move', x: c.x, z: c.z }; if (u.wind) { u.wind = null; u.atkReady = Math.min(u.atkReady, this.time + 0.1); } this.halt(u); if (u.rooted) return 'Rooted'; return null;
      case 'amove': this.breakRecall(u); u.order = { t: 'amove', x: c.x, z: c.z, target: 0 }; return null;
      case 'attack': { const t = this.byId.get(c.id); if (!t || !t.alive || t.team === u.team || !this.canSee(u.team, t)) return 'No target'; if (t.kind === 'structure' && !this.structVulnerable(t)) return this.lockReason(t); this.breakRecall(u); if (u.wind && u.wind.id !== t.id) { u.wind = null; u.atkReady = Math.min(u.atkReady, this.time + 0.1); } u.order = { t: 'attack', id: t.id }; return null; }
      case 'stop': this.breakRecall(u); u.order = { t: 'none' }; u.wind = null; this.halt(u); return null;
      case 'hold': this.breakRecall(u); u.order = { t: 'hold' }; this.halt(u); return null;
      case 'cast': return this.tryCast(u, c.slot, c.x, c.z, c.id ?? 0);
      case 'talent': return this.tryTalent(u, c.i, c.x, c.z, c.id ?? 0);
      case 'item': { const it = h.items[c.i]; if (!it) return null; return useItem(this, u, c.i, c.id ?? 0); }
      case 'ward': return this.tryWard(u, c.x, c.z);
      case 'recall': if (u.stunned) return 'Stunned'; if (h.recall >= 0) return null; if (this.atFountain(u)) return 'Already home'; if (this.time - u.hurtT < 1 && this.inCombat(u) && h.recent.some((r) => r.hero && this.time - r.t < 1)) return 'Under attack'; u.order = { t: 'none' }; this.halt(u); u.wind = null; h.recall = 0; h.recallDur = this.teams[u.team as 0 | 1].colossus > this.time ? RECALL_TIME_EMPOWERED : RECALL_TIME; this.fx('recall', u.x, u.z, { id: u.id }); return null;
    }
    return null;
  }
  lockReason(t: Unit): string {
    switch (t.st!.key) { case 'inner': return 'Destroy the outer tower first'; case 'guard': return 'Destroy the inner tower first'; case 'seal': return 'Destroy the Seal Guard Tower first'; case 'core': return 'Break a lane Seal first'; default: return 'Break a Seal and both Core Towers first'; }
  }
  breakRecall(u: Unit) { if (u.hero!.recall >= 0) this.stopRecall(u); }
  stopRecall(u: Unit, why?: string) { if (u.hero!.recall < 0) return; u.hero!.recall = -1; if (why) this.err(u, why); }
  rankUp(u: Unit, slot: Slot): string | null {
    const h = u.hero!; if (h.points < 1) return 'No skill points'; const r = h.ranks[slot];
    if (r >= maxRank(slot)) return 'Already at max rank'; if (r >= rankCap(slot, h.level)) return slot === 'R' ? `Ultimate unlocks at level ${r ? 11 : 6}` : 'Level up to rank this further';
    h.ranks[slot]++; h.points--; h.skillLog.push(slot); this.emit({ e: 'fx', n: 'rankup', x: u.x, z: u.z, id: u.id }, { hero: u.id }); return null;
  }
  aim(u: Unit, x: number, z: number, unit: Unit | null): CastTarget { let dx = x - u.x, dz = z - u.z; const l = Math.hypot(dx, dz); if (l < 0.05) { dx = Math.cos(u.face); dz = Math.sin(u.face); } else { dx /= l; dz /= l; } return { x, z, ux: dx, uz: dz, unit }; }
  nearestFoe(team: Team, x: number, z: number, r: number, f: (t: Unit) => boolean): Unit | null { let b: Unit | null = null, bd = r; for (const t of this.units) { if (!this.hostile(team, t) || !this.canSee(team, t) || !f(t)) continue; const d = Math.hypot(t.x - x, t.z - z) - t.radius; if (d < bd) { bd = d; b = t; } } return b; }

  tryCast(u: Unit, slot: Slot, x: number, z: number, id: number, queued = false): string | null {
    const h = u.hero!, a = h.def.abilities[slot], r = h.ranks[slot], kit = KITS[h.hid].abilities[slot];
    if (h.recast && h.recast.slot === slot) { if (u.stunned) return 'Stunned'; if (u.rooted) return 'Rooted'; const e = kit.recast?.(this, u) ?? null; return e; }
    if (r < 1) return h.points > 0 && rankCap(slot, h.level) > 0 ? 'Not learned yet. Ctrl+key to learn' : 'Not learned yet';
    if (this.time < h.cd[slot]) return 'On cooldown';
    if (u.stunned) return 'Stunned'; if (u.silenced) return 'Silenced';
    if (a.tags?.includes('dash') && u.rooted) return 'Rooted';
    const cost = h.noCd ? 0 : a.cost[r - 1]; if (u.res < cost) return h.def.resource === 'mana' ? 'Not enough mana' : 'Not enough energy';
    if (u.cast || u.dash) return 'Busy';
    let unit: Unit | null = null, tx = x, tz = z;
    if (a.targeting === 'enemy') {
      const t = this.byId.get(id); const ok = (q: Unit) => (q.kind === 'hero' || q.kind === 'decoy' || q.kind === 'dummy' || (slot !== 'R' && (q.kind === 'minion' || q.kind === 'monster' || q.kind === 'objective')));
      unit = t && this.hostile(u.team, t) && this.canSee(u.team, t) && ok(t) ? t : this.nearestFoe(u.team, x, z, 2, ok);
      if (!unit) return 'Needs an enemy target';
      if (dist(u, unit) > a.range + unit.radius) { if (queued) return 'Out of range'; u.order = { t: 'cast', slot, id: unit.id, x, z }; return null; }
      tx = unit.x; tz = unit.z;
    } else if (a.targeting === 'ally') {
      const t = this.byId.get(id); unit = t && t.hero && t.team === u.team && t.alive ? t : (this.heroes.filter((q) => q.alive && q.team === u.team && Math.hypot(q.x - x, q.z - z) < 2.5).sort((p, q) => Math.hypot(p.x - x, p.z - z) - Math.hypot(q.x - x, q.z - z))[0] ?? u);
      if (dist(u, unit) > a.range + 1) { if (queued) return 'Out of range'; u.order = { t: 'cast', slot, id: unit.id, x, z }; return null; }
      tx = unit.x; tz = unit.z;
    } else if (a.targeting === 'point') { const d = Math.hypot(x - u.x, z - u.z); if (d > a.range) { tx = u.x + ((x - u.x) / d) * a.range; tz = u.z + ((z - u.z) / d) * a.range; } }
    const t = this.aim(u, tx, tz, unit), e = kit.check?.(this, u, t); if (e) return e;
    this.breakRecall(u); u.res -= cost;
    const cd = h.noCd ? 0.4 : a.cd[r - 1] * hasteToCdr(u.stats.haste); h.cd[slot] = this.time + cd; h.cdDur[slot] = cd;
    if (u.wind) { u.wind = null; u.atkReady = this.time + 0.05; }
    if (a.targeting !== 'self') u.face = Math.atan2(t.uz, t.ux);
    if (u.order.t === 'cast') u.order = { t: 'none' };
    const ev = (phase: 'start' | 'fire') => this.emit({ e: 'cast', id: u.id, hero: h.hid, slot, x: u.x, z: u.z, tx: t.x, tz: t.z, phase }, this.at(u));
    if (a.cast > 0) { u.cast = { slot, t: 0, dur: a.cast, target: t, teleId: 0, rank: r }; u.cast.teleId = kit.telegraph?.(this, u, t, a.cast) ?? 0; ev('start'); }
    else { ev('fire'); kit.fire(this, u, t, r, this.castSeq++); if (this.hasItem(u, 'glassheart_spike')) h.followT = this.time; }
    if (u.brush >= 0 && a.dtype) u.reveal[u.team === 0 ? 1 : 0] = this.time + 1;
    return null;
  }
  hasItem(u: Unit, id: string): boolean { return !!u.hero?.items.some((i) => i?.id === id); }
  tryTalent(u: Unit, i: 0 | 1, x: number, z: number, id: number): string | null {
    const h = u.hero!; if (this.time < h.tcd[i]) return 'On cooldown'; if (u.stunned) return 'Stunned';
    const e = useTalent(this, u, h.talents[i], x, z, id); if (e) return e;
    const cd = h.noCd ? 1 : TALENTS[h.talents[i]].cd; h.tcd[i] = this.time + cd; h.tcdDur[i] = cd; return null;
  }
  tryWard(u: Unit, x: number, z: number): string | null {
    const h = u.hero!; if (h.wards < 1) return 'No ward charges'; if (u.stunned) return 'Stunned';
    const d = Math.hypot(x - u.x, z - u.z); if (d > WARD_RANGE) { x = u.x + ((x - u.x) / d) * WARD_RANGE; z = u.z + ((z - u.z) / d) * WARD_RANGE; }
    const p = this.nav.nearestOpen(x, z, 0.2), mine = this.units.filter((q) => q.kind === 'ward' && q.alive && q.team === u.team);
    if (mine.length >= TEAM_WARD_CAP) this.remove(mine[0]);
    const w = this.spawn('ward', 'ward', u.team, p.x, p.z, 0.3); w.stats.hp = w.hp = 3; w.sight = WARD_SIGHT; w.expires = this.time + WARD_DURATION; w.owner = u.id;
    if (h.wards >= WARD_CHARGES) h.wardNext = this.time + WARD_RECHARGE; h.wards--; h.stat.wards++; h.stat.vision += 1; this.fx('ward', p.x, p.z); return null;
  }
  practice(u: Unit, op: string): string | null {
    const h = u.hero!;
    if (op === 'gold') this.giveGold(u, 1000, u.x, u.z);
    else if (op === 'level') { if (h.level < MAX_LEVEL) this.giveXp(u, XP_TABLE[h.level] - h.xp + 1); }
    else if (op === 'cooldowns') { h.noCd = !h.noCd; for (const s of ['Q', 'W', 'E', 'R'] as Slot[]) h.cd[s] = 0; h.tcd = [0, 0]; }
    else if (op === 'heal') { u.hp = u.maxHp; u.res = u.stats.res; }
    else if (op === 'dummy') { const p = this.nav.nearestOpen(u.x + Math.cos(u.face) * 4, u.z + Math.sin(u.face) * 4, 0.6), d = this.spawn('dummy', 'dummy', u.team === 0 ? 1 : 0, p.x, p.z, 0.6); d.stats.hp = d.hp = 5000; d.stats.armor = 40; d.stats.ward = 40; d.sight = 0; }
    else if (op === 'clearDummies') { for (const d of this.units) if (d.kind === 'dummy') this.remove(d); }
    else if (op === 'objective') { for (const o of this.objs) if (!o.unit) o.next = Math.min(o.next, this.time + 1); }
    return null;
  }

  // --- hero tick --------------------------------------------------------------------
  private tickHero(u: Unit) {
    const h = u.hero!;
    if (this.flags.passiveGold && this.time > PASSIVE_GOLD_START) { h.gold += PASSIVE_GOLD_PER_SEC * DT; h.goldEarned += PASSIVE_GOLD_PER_SEC * DT; }
    if (h.wards < WARD_CHARGES && this.time >= h.wardNext) { h.wards++; h.wardNext = this.time + WARD_RECHARGE; }
    if (!u.alive) {
      if (this.time >= h.respawnAt) { u.alive = true; this.refresh(u); u.hp = u.stats.hp; u.res = u.stats.res; const f = FOUNTAINS[u.team as 0 | 1]; this.teleport(u, f.x + (u.team ? -1.5 : 1.5), f.z + (h.seat % 3 - 1) * 2); u.order = { t: 'none' }; this.fx('respawn', u.x, u.z, { id: u.id }); }
      return;
    }
    this.refresh(u);
    const s = u.stats; u.hp = Math.min(s.hp, u.hp + s.hpRegen * DT); u.res = Math.min(s.res, u.res + s.resRegen * DT);
    if (this.atFountain(u)) { u.hp = Math.min(s.hp, u.hp + s.hp * 0.14 * DT); u.res = Math.min(s.res, u.res + s.res * 0.14 * DT); } else if (h.undo.length) h.undo = [];
    if (h.recast && this.time > h.recast.until) { KITS[h.hid].abilities[h.recast.slot].recastEnd?.(this, u); h.recast = null; }
    KITS[h.hid].tick?.(this, u); itemTick(this, u);
    if (h.recall >= 0) {
      h.recall += DT;
      if (h.recall >= h.recallDur) { h.recall = -1; const f = FOUNTAINS[u.team as 0 | 1]; this.fx('recallout', u.x, u.z); this.teleport(u, f.x + (u.team ? -1.5 : 1.5), f.z); this.fx('respawn', u.x, u.z, { id: u.id }); }
      u.vel = 0; return;
    }
    if (u.dash) { this.tickDash(u); return; }
    if (u.stunned) { u.vel = 0; this.halt(u); return; }
    if (u.cast) {
      const c = u.cast; u.vel = 0; c.t += DT;
      if (c.t >= c.dur) { u.cast = null; if (c.target.unit && !c.target.unit.alive) c.target.unit = null; this.emit({ e: 'cast', id: u.id, hero: h.hid, slot: c.slot, x: u.x, z: u.z, tx: c.target.x, tz: c.target.z, phase: 'fire' }, this.at(u)); KITS[h.hid].abilities[c.slot].fire(this, u, c.target, c.rank, this.castSeq++); if (this.hasItem(u, 'glassheart_spike')) h.followT = this.time; }
      return;
    }
    if (this.tickWind(u)) return;
    this.obey(u);
  }
  tickDash(u: Unit) {
    const d = u.dash!; d.t += DT; const k = Math.min(1, d.t / d.dur); u.x = d.x0 + (d.x1 - d.x0) * k; u.z = d.z0 + (d.z1 - d.z0) * k; u.vel = 6; u.untargetable = d.untargetable;
    if (k >= 1) { u.dash = null; u.untargetable = false; const p = this.nav.nearestOpen(u.x, u.z, Math.min(0.5, u.radius)); u.x = p.x; u.z = p.z; d.onEnd?.(this, u); }
  }
  /** Returns true while the windup still owns the unit. */
  tickWind(u: Unit): boolean {
    if (!u.wind) return false;
    const w = u.wind; w.t += DT; u.vel = 0; const t = this.byId.get(w.id);
    if (!t || !t.alive || t.untargetable) { u.wind = null; u.atkReady = this.time + 0.1; return false; }
    u.face = Math.atan2(t.z - u.z, t.x - u.x);
    if (w.t >= w.dur) { u.wind = null; this.releaseAttack(u, t); return false; }
    return true;
  }
  private obey(u: Unit) {
    const o = u.order, h = u.hero!;
    const go = (x: number, z: number) => { if (u.rooted) { u.vel = 0; return; } this.goTo(u, x, z); this.stepPath(u); };
    if (o.t === 'move') { go(o.x, o.z); if (!u.rooted && u.pathI >= u.path.length) { u.order = { t: 'none' }; u.vel = 0; } return; }
    if (o.t === 'attack') {
      const t = this.byId.get(o.id), ok: boolean = !!t && this.validTarget(u, t);
      if (!t || !ok) { u.order = { t: 'none' }; if (t && t.alive && t.team !== u.team && !t.seen[u.team]) u.order = { t: 'move', x: t.x, z: t.z }; h.idleT = 0.4; return; }
      if (!this.tryAttack(u, t)) go(t.x, t.z); return;
    }
    if (o.t === 'cast') {
      const t = this.byId.get(o.id); if (!t || !t.alive || (t.team !== u.team && !this.canSee(u.team, t))) { u.order = { t: 'none' }; return; }
      const e = this.tryCast(u, o.slot as Slot, t.x, t.z, o.id, true); if (e === 'Out of range') go(t.x, t.z); else if (e) u.order = { t: 'none' }; return;
    }
    if (o.t === 'amove') {
      let t = this.byId.get(o.target);
      if (!this.validTarget(u, t) || this.distTo(u, t) > u.range + 4) { t = this.acquire(u, u.range + 2.2) ?? undefined; o.target = t?.id ?? 0; }
      if (t) { if (!this.tryAttack(u, t)) go(t.x, t.z); return; }
      go(o.x, o.z); if (u.pathI >= u.path.length) u.order = { t: 'none' }; return;
    }
    u.vel = 0; h.idleT += DT;
    if (h.autoAttack && !h.bot && h.idleT > 0.9 && o.t === 'none' && h.recall < 0) { const t = this.acquire(u, u.range + 0.6, true); if (t) this.tryAttack(u, t); }
    if (o.t === 'hold') { const t = this.acquire(u, u.range); if (t) this.tryAttack(u, t); }
  }
  /** Sensible auto-target: heroes first when close, then weakest minion, then structures. Never wakes neutral camps when idle. */
  acquire(u: Unit, r: number, idle = false): Unit | null {
    let best: Unit | null = null, bs = 1e9;
    for (const t of this.units) {
      if (t.team === u.team || t.kind === 'wall' || !this.validTarget(u, t)) continue;
      const d = this.distTo(u, t); if (d > r + t.radius) continue;
      if (idle && (t.kind === 'monster' || t.kind === 'objective') && !(t.npc!.aggro === u.id)) continue;
      let s = d; if (t.kind === 'hero') s -= 3; else if (t.kind === 'structure') s += 6; else if (t.kind === 'ward') s += 2; else s += (t.hp / t.maxHp) * 3;
      if (s < bs) { bs = s; best = t; }
    }
    return best;
  }

  // --- main step -----------------------------------------------------------------------
  step() {
    if (this.over) { this.tick++; return; }
    this.tick++; this.time = this.tick * DT;
    for (const u of this.units) { u.px = u.x; u.pz = u.z; }
    if (this.flags.waves) spawnWaves(this);
    if (this.flags.camps) spawnCamps(this);
    if (this.flags.objectives) objectiveTick(this);
    // Buff expiry, damage and heal over time.
    for (const u of this.units) {
      if (!u.alive) continue;
      if (u.buffs.length) for (const b of [...u.buffs]) {
        if (b.dot && this.time >= b.dot.next) { b.dot.next += b.dot.every; this.damage(this.byId.get(b.src) ?? null, u, b.dot.dps * b.dot.every, b.dot.type, { dot: true, label: b.label ?? b.id }); }
        if (b.hot) u.hp = Math.min(u.maxHp, u.hp + b.hot.hps * DT);
        if (this.time >= b.until) this.endBuff(u, b, 'expire');
        if (!u.alive) break;
      }
      if (this.time >= u.expires && u.alive) { if (u.kind === 'wall') this.fx('wallend', u.x, u.z); if (u.kind === 'decoy') this.fx('decoyend', u.x, u.z); this.remove(u); }
    }
    for (const u of this.heroes) this.tickHero(u);
    npcTick(this);
    this.tickProjs(); this.tickZones(); this.separate();
    for (const u of this.units) if (u.alive && u.mobile) u.brush = brushAt(u.x, u.z);
    if (this.tick % 3 === 0) updateVision(this);
    for (const s of this.structures) if (!s.alive && s.st!.key === 'seal' && !s.st!.respawned && this.time - s.st!.downAt >= SEAL_RESPAWN) {
      s.st!.respawned = true; s.alive = true; s.hp = s.maxHp; this.nav.addBlocker({ id: s.id, x: s.x, z: s.z, r: s.radius }); this.teams[s.team as 0 | 1].sealDown[s.st!.def.lane!] = 0;
      this.emit({ e: 'struct', id: s.id, name: 'Seal', key: 'seal', tm: s.team, lane: s.st!.def.lane, by: 0, respawn: true }, { all: true });
    }
    if (this.units.some((u) => u.removeAt >= 0 && u.removeAt <= this.time)) { this.units = this.units.filter((u) => { const gone = u.removeAt >= 0 && u.removeAt <= this.time; if (gone) this.byId.delete(u.id); return !gone; }); }
    if (this.tick % (30 * 15) === 0) { const g = [0, 0]; for (const h of this.heroes) g[h.team] += h.hero!.goldEarned; this.goldLine.push(Math.round(g[0] - g[1])); }
  }
  pointVisible(team: Team, x: number, z: number): boolean { return teamSees(this, team, x, z); }
  objectivePos(t: ObjectiveType): P2 { return OBJECTIVES[t]; }
}
function weight(u: Unit): number { return u.kind === 'objective' ? 60 : u.hero ? (u.vel > 0 ? 5 : 8) : u.npc?.def.radius && u.npc.def.radius > 0.7 ? 6 : 2; }
