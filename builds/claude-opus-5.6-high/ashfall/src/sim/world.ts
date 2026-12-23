import { Rng } from '../core/rng';
import { angleTo, clamp, dist, hypot, turnToward } from '../core/math';
import type { SimEvent } from '../core/events';
import { ELITE_MODS, ELITE_TEMPLATES, ENEMIES, enemyDmg, enemyHp, type EliteModId, type EliteTemplateId } from '../content/enemies';
import { SKILLS, rankMul, type SkillDef } from '../content/skills';
import { BASES, KINDS, POTIONS } from '../content/items';
import { derive, grantXp, rankOf, type Buff, type Character, type Derived } from '../progression/character';
import { addItem } from '../items/inventory';
import type { StatBag, DamageType } from '../content/stats';
import type { PackPlan, ZonePlan } from '../world/plan';
import { Nav } from './nav';
import { DT, emptyIntent, type Actor, type Action, type Blast, type Intent, type Pickup, type Pool, type Projectile, type Rain, type Standard, type Telegraph, type Trap, type WorldObj } from './types';
import { applyStatus, hasStatus, hitPlayer, incapacitated, slowFactor, tickStatuses } from './combat';
import { fireSkill, stepEffects } from './abilities';
import { stepEnemies } from './ai';
import { stepObjects, interactObject, smashObject } from './objects';

type Order = { t: 'none' } | { t: 'move'; x: number; z: number } | { t: 'attack'; id: number; once: boolean } | { t: 'interact'; key: string };

/** One live zone. Owns truth for combat; knows nothing about rendering, UI or storage. */
export class World {
  time = 0; tick = 0; nav: Nav; player: Actor; actors: Actor[] = []; byId = new Map<number, Actor>();
  projectiles: Projectile[] = []; pools: Pool[] = []; telegraphs: Telegraph[] = []; traps: Trap[] = []; standards: Standard[] = []; rains: Rain[] = []; blasts: Blast[] = []; pickups: Pickup[] = []; objects: WorldObj[] = [];
  events: SimEvent[] = []; intent: Intent = emptyIntent();
  d: Derived; rng: Rng; meter: { t: number; v: number }[] = [];
  focus = 0; heat = 0; evadeN: number; evadeT = 0; dash: { t: number; dur: number; vx: number; vz: number; hit: number[]; coef: number; radius: number; interrupt: boolean; evade: boolean; skill: string } | null = null;
  cds: Record<string, number> = {}; potionCd = 0; buffs: Buff[] = []; hot = { t: 0, rate: 0 }; combo = 0; comboT = 0; moved = 0; stillT = 0;
  order: Order = { t: 'none' }; path: { x: number; z: number }[] = []; pathT = 0; invalidT = 0; combatT = 0; guaranteedEvade = 0; stunDr = 1; lidlessCd = 0; bursting = false; mothStrike = false;
  gateT = 0; heavyWind = 0; visible = true; practice = false; invulnerable = false; veteran: boolean; explored: Uint8Array; bossActive: Actor | null = null; private nid = 1; private flowT = 0; private exploreT = 0; private heldSkill = -1;
  onInteract: (o: WorldObj) => void = () => {}; onDeath: () => void = () => {}; onBossDead: (id: string) => void = () => {}; onPackCleared: (p: string, tag?: string) => void = () => {}; onGate: () => void = () => {}; onLevel: () => void = () => {};

  constructor(public plan: ZonePlan, public char: Character, public seed: number) {
    this.nav = new Nav(plan); this.rng = new Rng(seed ^ 0xc0b7); this.veteran = char.difficulty === 'veteran'; this.practice = plan.id === 'cell';
    this.d = derive(char); this.explored = new Uint8Array(plan.w * plan.h);
    const s = plan.points.start!;
    this.player = this.makeActor('player', s.x, s.z); this.player.a = this.player.pa = s.a;
    this.player.maxHp = this.d.maxHp; this.player.hp = this.d.maxHp; this.focus = this.d.maxFocus * 0.6; this.evadeN = this.d.evadeCharges;
    for (const o of plan.objects) {
      const obj: WorldObj = { plan: o, id: o.id, x: o.x, z: o.z, state: 'idle', t: this.rng.range(0, 3) };
      if (o.hx && o.hz && o.type !== 'seal') { obj.cells = new Map(); this.nav.setBox(o.x, o.z, o.rot, o.hx, o.hz, o.type === 'gate' || o.type === 'barricade' ? 1 : 2, obj.cells); }
      this.objects.push(obj);
    }
    this.nav.rebuild();
    for (const p of plan.packs) this.spawnPack(p);
  }
  newId() { return ++this.nid; }
  emit(e: SimEvent) { this.events.push(e); }
  drain() { const e = this.events; this.events = []; return e; }

  makeActor(kind: 'player' | 'enemy', x: number, z: number): Actor {
    return { id: this.newId(), kind, def: null, x, z, px: x, pz: z, a: 0, pa: 0, radius: 0.4, height: 1.85, scale: 1, hp: 1, maxHp: 1, dmg: 0, level: 1, armor: 0, speed: 4.6, kx: 0, kz: 0, vx: 0, vz: 0, statuses: [], action: null, dead: false, deadT: 0, poise: 14, staggerDr: 1, hitT: 0, state: 'dormant', pack: '', homeX: x, homeZ: z, alert: false, lostT: 0, lastX: x, lastZ: z, cds: {}, think: 0, strafe: 1, engaged: false, summoned: false, elite: null, modT: {}, mirror: 0, burrow: 0, marks: 0, markT: 0, ward: 0, spawnT: 0, boss: null, last: '', untargetable: false, loot: true, noReward: false };
  }
  zoneLevel() { return clamp(this.char.level, this.plan.level[0], this.plan.level[1]); }
  spawnEnemy(id: string, x: number, z: number, pack: string, o: { elite?: EliteTemplateId; mods?: number; tag?: string; summoned?: boolean; spawnT?: number } = {}): Actor {
    const def = ENEMIES[id]!, a = this.makeActor('enemy', x, z), lvl = this.zoneLevel();
    a.def = def; a.pack = pack; a.level = lvl; a.radius = def.radius; a.height = def.height; a.scale = def.scale; a.speed = def.speed * (this.veteran ? 1.06 : 1); a.a = a.pa = this.rng.range(0, 6.28); a.strafe = this.rng.chance(0.5) ? 1 : -1; a.think = this.rng.range(0, 0.4); a.summoned = !!o.summoned; a.spawnT = o.spawnT ?? 0;
    if (o.tag) a.tag = o.tag;
    a.maxHp = enemyHp(lvl) * def.hp; a.dmg = enemyDmg(lvl) * def.dmg * (this.veteran ? 1.12 : 1); a.poise = def.mass === 'light' ? 12 : 38;
    if (o.elite) {
      const t = ELITE_TEMPLATES[o.elite]; const mods = this.rollMods(o.mods ?? 1, def.ai);
      a.elite = { template: o.elite, mods, title: o.elite === 'revenant' ? `${def.name} ${this.rng.pick(t.title)}` : `${this.rng.pick(t.title)} ${def.name}` };
      a.maxHp *= t.hp; a.dmg *= t.dmg; a.scale *= t.scale; a.radius *= 1.12; a.poise = 70;
    }
    if (def.role === 'boss') {
      a.maxHp *= this.veteran ? 1.15 : 1; a.a = a.pa = Math.PI;
      a.boss = { phase: 1, t: 0, meter: id === 'tollkeeper' ? 170 : 320, meterMax: id === 'tollkeeper' ? 170 : 320, broken: 0, recent: [], beam: 0, beamA: 0, beamDir: 1, beams: 2, enrage: false, reformed: false, conduits: [], race: 0, intro: 0 };
      if (id === 'engine') { this.nav.setBox(x, z, 0, 1.9, 1.9, 2); this.nav.rebuild(); }
    }
    if (def.ai === 'inert') a.state = 'dormant';
    a.hp = a.maxHp;
    this.actors.push(a); this.byId.set(a.id, a);
    return a;
  }
  private rollMods(n: number, ai: string): EliteModId[] {
    const out: EliteModId[] = [], pool = this.rng.shuffle(Object.values(ELITE_MODS).slice()); let budget = n === 1 ? 3 : n === 2 ? 5 : 7;
    for (const m of pool) { if (out.length >= n) break; if (m.budget > budget || (ai === 'ranged' && m.id === 'burrowing')) continue; if (out.some((o) => ELITE_MODS[o].tags.some((t) => m.excludes.includes(t)) || m.tags.some((t) => ELITE_MODS[o].excludes.includes(t)))) continue; out.push(m.id); budget -= m.budget; }
    return out;
  }
  spawnPack(p: PackPlan) {
    if (this.char.flags[`cleared:${this.plan.id}:${this.char.expedition}:${p.id}`]) return;
    p.members.forEach((m, i) => {
      let x = p.x + m.dx, z = p.z + m.dz; const c = this.nav.compNear(p.x, p.z) || this.nav.compNear(this.player.x, this.player.z), q = this.nav.nearest(x, z, c, 8); if (q && ENEMIES[m.enemy]!.role !== 'boss') { x = q.x; z = q.z; }
      const a = this.spawnEnemy(m.enemy, x, z, p.id, { ...(p.elite && i === 0 ? { elite: p.elite, mods: p.mods ?? 1 } : {}), ...(p.tag ? { tag: p.tag } : {}) });
      if (a.boss) this.bossActive = null;
    });
  }
  enemiesNear(x: number, z: number, r: number) { return this.actors.filter((a) => !a.dead && !a.untargetable && dist(a.x, a.z, x, z) <= r + a.radius); }
  addTelegraph(t: Omit<Telegraph, 'id' | 't'>) { const id = this.newId(); this.telegraphs.push({ ...t, id, t: 0 }); return id; }
  removeTelegraph(id: number) { this.telegraphs = this.telegraphs.filter((t) => t.id !== id); }

  /* ---------------- player resources & buffs ---------------- */
  buff(id: string) { return this.buffs.find((b) => b.id === id); }
  hasBuff(id: string) { return this.buffs.some((b) => b.id === id); }
  addBuff(b: Omit<Buff, 'dur'>) { this.buffs = this.buffs.filter((q) => q.id !== b.id); this.buffs.push({ ...b, dur: b.t }); this.refresh(); this.emit({ e: 'buff', id: b.id, on: true }); }
  removeBuff(id: string) { if (!this.hasBuff(id)) return; this.buffs = this.buffs.filter((q) => q.id !== id); this.refresh(); this.emit({ e: 'buff', id, on: false }); }
  /** Recompute derived stats after any change to gear, skills, attributes or buffs. */
  refresh() {
    const old = this.d.maxHp; const mods: Buff[] = [...this.buffs];
    if (this.char.cls === 'cinder' && this.char.skills.livingCrucible && this.heat >= 50) mods.push({ id: 'crucible', t: 1, dur: 1, label: '', good: true, icon: '', mods: { emberPct: 25, attackSpeed: 15 } });
    this.d = derive(this.char, mods); this.player.maxHp = this.d.maxHp;
    if (this.d.maxHp !== old && !this.player.dead) this.player.hp = clamp(this.player.hp + Math.max(0, this.d.maxHp - old) * (old > 1 ? this.player.hp / old : 1), 1, this.d.maxHp);
    this.focus = Math.min(this.focus, this.d.maxFocus); this.evadeN = Math.min(this.evadeN, this.d.evadeCharges);
  }
  skillMul(id: string) { return rankMul(SKILLS[id]!, Math.max(1, rankOf(this.char, this.d, id))); }
  outgoingMul(tags: string[]) {
    let m = 1;
    if (this.mothStrike) m *= 1.6;
    if (this.hasBuff('swift')) m *= 1.2;
    if (this.hasBuff('steady') && tags.includes('projectile')) m *= 1.7;
    if (this.hasBuff('shrineEmber')) m *= 1.3;
    return m;
  }
  heal(v: number) { const p = this.player; if (p.dead || v <= 0) return; if (hasStatus(p, 'poison')) v *= 0.6; const real = Math.min(v, p.maxHp - p.hp); p.hp += real; if (real >= 3) this.emit({ e: 'heal', id: p.id, x: p.x, z: p.z, amount: Math.round(real) }); }
  addFocus(v: number) { this.focus = clamp(this.focus + v, 0, this.d.maxFocus); }
  addHeat(v: number) { if (this.char.cls !== 'cinder') return; const was = this.heat >= 50; this.heat = clamp(this.heat + (v > 0 ? v * (1 + (this.d.bag.heatGain ?? 0) / 100) : v), 0, 100); if (was !== this.heat >= 50 && this.char.skills.livingCrucible) this.refresh(); }
  gainXp(v: number) {
    if (this.practice) return;
    const ups = grantXp(this.char, v * (1 + (this.d.bag.xpGain ?? 0) / 100));
    if (ups) { this.refresh(); this.player.hp = this.d.maxHp; this.focus = this.d.maxFocus; this.emit({ e: 'levelUp', level: this.char.level }); this.onLevel(); }
  }
  addPlayerBuff(id: string, dur: number, label: string, icon: string, mods?: StatBag) { this.addBuff({ id, t: dur, label, icon, good: true, ...(mods ? { mods } : {}) }); }
  onPlayerDeath(cause: string, type: DamageType) {
    const p = this.player; p.dead = true; p.deadT = 0; p.action = null; this.order = { t: 'none' }; this.dash = null; this.buffs = []; p.statuses = []; this.heat = 0; this.gateT = 0;
    this.char.stats.lastDeath = cause; this.emit({ e: 'playerDeath', cause, type }); this.onDeath();
  }

  /* ---------------- fixed step ---------------- */
  step() {
    this.time += DT; this.tick++;
    const p = this.player;
    for (const a of this.actors) { a.px = a.x; a.pz = a.z; a.pa = a.a; }
    p.px = p.x; p.pz = p.z; p.pa = p.a;
    for (const q of this.projectiles) { q.px = q.x; q.pz = q.z; }
    this.stepPlayer(DT);
    this.flowT -= DT;
    if (this.flowT <= 0) { this.flowT = 0.2; this.nav.computeFlow(p.x, p.z, 34); }
    stepEnemies(this, DT);
    stepEffects(this, DT);
    stepObjects(this, DT);
    this.stepPickups(DT);
    tickStatuses(this, p, DT); if (p.hitT > 0) p.hitT -= DT;
    for (const t of this.telegraphs) t.t += DT;
    this.telegraphs = this.telegraphs.filter((t) => t.t < t.dur + 0.12);
    if (this.tick % 30 === 0) { this.actors = this.actors.filter((a) => { if (a.dead && a.deadT > 7) { this.byId.delete(a.id); return false; } return true; }); while (this.meter.length && this.meter[0]!.t < this.time - 5) this.meter.shift(); }
    this.exploreT -= DT; if (this.exploreT <= 0) { this.exploreT = 0.25; this.explore(); }
    if (!p.dead) this.char.stats.timeMs += DT * 1000;
  }
  private explore() {
    const { w, h } = this.plan, p = this.player, R = this.plan.theme === 'archive' ? 11 : 14;
    for (let z = Math.max(0, Math.floor(p.z - R)); z < Math.min(h, p.z + R); z++) for (let x = Math.max(0, Math.floor(p.x - R)); x < Math.min(w, p.x + R); x++) if (!this.explored[z * w + x] && dist(x + 0.5, z + 0.5, p.x, p.z) < R && (this.plan.theme !== 'archive' || this.nav.sight(p.x, p.z, x + 0.5, z + 0.5))) this.explored[z * w + x] = 1;
  }

  private stepPlayer(dt: number) {
    const p = this.player, it = this.intent, d = this.d;
    if (p.dead) { p.deadT += dt; return; }
    // timers
    for (const k in this.cds) if (this.cds[k]! > 0) { this.cds[k]! -= dt; if (this.cds[k]! <= 0) { delete this.cds[k]; this.emit({ e: 'ui', sound: 'ready' }); } }
    this.potionCd = Math.max(0, this.potionCd - dt); this.invalidT -= dt; this.lidlessCd -= dt; this.comboT -= dt; if (this.comboT <= 0) this.combo = 0;
    this.combatT = Math.max(0, this.combatT - dt); this.stunDr = Math.min(1, this.stunDr + dt * 0.08); this.guaranteedEvade = Math.max(0, this.guaranteedEvade - dt);
    if (this.evadeN < d.evadeCharges) { this.evadeT += dt; if (this.evadeT >= d.evadeTime) { this.evadeT = 0; this.evadeN++; } }
    let changed = false; for (const b of this.buffs) { b.t -= dt; if (b.t <= 0) changed = true; }
    if (changed) { for (const b of this.buffs) if (b.t <= 0) this.emit({ e: 'buff', id: b.id, on: false }); this.buffs = this.buffs.filter((b) => b.t > 0); this.refresh(); }
    if (this.hot.t > 0) { this.hot.t -= dt; p.hp = Math.min(p.maxHp, p.hp + this.hot.rate * dt); }
    p.hp = Math.min(p.maxHp, p.hp + d.hpRegen * dt * (this.combatT > 0 ? 1 : 4)); this.addFocus(d.focusRegen * dt);
    if (this.char.cls === 'cinder') {
      if (this.hasBuff('furnace')) { this.addHeat(-13 * dt); if (this.heat <= 0.5) this.removeBuff('furnace'); }
      else if (this.combatT <= 0) this.addHeat(-5 * dt);
    }
    if (this.gateT > 0) { this.gateT -= dt; if (this.gateT <= 0) { this.gateT = 0; this.onGate(); return; } }

    p.x += p.kx * dt; p.z += p.kz * dt; const kd = Math.pow(0.0008, dt); p.kx *= kd; p.kz *= kd;
    const x0 = p.x, z0 = p.z;
    if (this.dash) this.stepDash(dt);
    else if (!incapacitated(p)) {
      if (it.potion >= 0) this.usePotion(it.potion);
      if (it.gate && !this.plan.safe && this.gateT <= 0) { this.gateT = 1.6; this.order = { t: 'none' }; this.path = []; p.action = null; this.emit({ e: 'ui', sound: 'gate' }); }
      if (it.evade) this.tryEvade();
      if (!this.dash) { this.takeOrders(it); this.stepAction(dt); this.followOrder(dt, it); }
    } else if (p.action && !p.action.fired) p.action = null;
    it.primary = it.primary === 'press' ? 'hold' : it.primary; it.evade = false; it.potion = -1; it.gate = false; it.interact = null;
    this.nav.resolve(p, 0.36);
    // light body block against enemies, released while evading
    if (!this.dash?.evade) for (const e of this.actors) { if (e.dead || e.untargetable || e.def!.radius > 2) continue; const r = e.radius * e.scale * 0.8 + 0.3, dx = p.x - e.x, dz = p.z - e.z, l = hypot(dx, dz); if (l < r && l > 1e-4) { const push = (r - l) * (e.def!.mass === 'light' ? 0.35 : 0.9); p.x += (dx / l) * push; p.z += (dz / l) * push; } }
    this.nav.resolve(p, 0.36);
    const m = hypot(p.x - x0, p.z - z0); p.vx = (p.x - p.px) / dt; p.vz = (p.z - p.pz) / dt;
    if (m > 0.02) { this.moved += m; this.stillT = 0; if (this.hasBuff('steady')) this.removeBuff('steady'); if (this.gateT > 0 && m > 0.05) this.gateT = 0; }
    else { this.stillT += dt; if (this.stillT > 0.7 && d.powers.has('patientHunter') && !this.hasBuff('steady')) this.addPlayerBuff('steady', 30, 'Steady aim', 'steady'); }
  }
  usePotion(i: number) {
    const s = this.char.belt[i]; if (!s) return;
    if (s.count < 1) { this.emit({ e: 'toast', text: `No ${POTIONS[s.potion].name} left`, tone: 'bad' }); this.emit({ e: 'ui', sound: 'invalid' }); return; }
    if (this.potionCd > 0) { this.emit({ e: 'ui', sound: 'invalid' }); return; }
    const pw = 1 + (this.d.bag.potionPower ?? 0) / 100;
    s.count--; this.potionCd = 1.2; this.emit({ e: 'potion', potion: s.potion });
    if (s.potion === 'health') { this.hot = { t: 1.5, rate: (this.d.maxHp * 0.45 * pw) / 1.5 }; this.emit({ e: 'heal', id: this.player.id, x: this.player.x, z: this.player.z, amount: Math.round(this.d.maxHp * 0.45 * pw) }); }
    if (s.potion === 'focus') this.addFocus(60 * pw);
    if (s.potion === 'cleanse') { this.player.statuses = []; this.addPlayerBuff('cleansed', 4 * pw, 'Cleansed', 'cleanse'); }
    if (s.potion === 'tonic') this.addPlayerBuff('tonic', 20 * pw, 'Gold Tonic', 'tonic', { resAll: 25 });
  }
  private tryEvade() {
    const p = this.player;
    if (this.evadeN < 1 || slowFactor(p) === 0) { this.emit({ e: 'ui', sound: 'invalid' }); return; }
    const a = dist(p.x, p.z, this.intent.cx, this.intent.cz) > 0.4 ? angleTo(p.x, p.z, this.intent.cx, this.intent.cz) : p.a;
    this.evadeN--; p.action = null; this.gateT = 0; p.a = a;
    this.startDash(a, 4.5, 320, { evade: true, skill: 'evade' });
    this.emit({ e: 'evade', x: p.x, z: p.z, a });
    if (this.d.powers.has('cartographersEyes')) this.addPlayerBuff('swift', 2, 'Cartographer’s haste', 'swift');
  }
  startDash(a: number, len: number, ms: number, o: { evade?: boolean; coef?: number; radius?: number; interrupt?: boolean; skill: string }) {
    const v = len / (ms / 1000);
    this.dash = { t: 0, dur: ms / 1000, vx: Math.sin(a) * v, vz: Math.cos(a) * v, hit: [], coef: o.coef ?? 0, radius: o.radius ?? 0.6, interrupt: !!o.interrupt, evade: !!o.evade, skill: o.skill };
    if (this.order.t === 'move' && this.intent.primary === 'none') this.order = { t: 'none' };
    this.path = []; this.pathT = 0;
  }
  private stepDash(dt: number) {
    const p = this.player, q = this.dash!;
    const steps = 3; for (let i = 0; i < steps; i++) { p.x += (q.vx * dt) / steps; p.z += (q.vz * dt) / steps; this.nav.resolve(p, 0.36); }
    q.t += dt;
    if (q.evade && this.d.powers.has('cartographersEyes') && this.tick % 2 === 0) this.pools.push({ id: this.newId(), x: p.x, z: p.z, r: 0.9, t: 0, dur: 2, type: 'ember', friendly: true, coef: 0.35, dmg: 0, tick: 0.1, look: 'emberTrail', skill: 'cartographersEyes', arm: 0, src: 0 });
    if (q.coef) fireSkill.dashHit(this, q);
    if (q.t >= q.dur) this.dash = null;
  }

  private takeOrders(it: Intent) {
    const p = this.player;
    if (it.interact) { this.order = { t: 'interact', key: it.interact }; this.path = []; this.pathT = 0; }
    else if (it.primary === 'press') {
      if (it.hover) this.order = { t: 'attack', id: it.hover, once: true };
      else if (!it.stand) this.order = this.moveOrder(it.cx, it.cz, true);
      this.pathT = 0;
    } else if (it.primary === 'hold') {
      if (this.order.t === 'move' || (this.order.t === 'none' && !it.stand)) {
        // sliding onto an enemy while holding does not steal the move order
        if (this.order.t === 'none' && it.hover) this.order = { t: 'attack', id: it.hover, once: false };
        else if (this.order.t === 'none' || this.tick % 3 === 0) this.order = this.moveOrder(it.cx, it.cz, false);
      } else if (this.order.t === 'attack') this.order.once = false;
    }
    if (it.primary === 'none' && this.order.t === 'attack') this.order.once = true;
    if (it.stand && (it.primary !== 'none') && this.order.t !== 'attack') { this.order = { t: 'none' }; this.path = []; if (!p.action) this.tryCast(this.basicSkill(), it.cx, it.cz); }
    this.heldSkill = it.skill;
    if (it.skill >= 0 && !p.action) {
      const id = this.char.hotbar[it.skill];
      if (id) { const def = SKILLS[id]!; const tgt = it.hover ? this.byId.get(it.hover) : undefined; this.tryCast(def, tgt ? tgt.x : it.cx, tgt ? tgt.z : it.cz, tgt); }
    }
  }
  private moveOrder(x: number, z: number, announce: boolean): Order {
    const p = this.player, c = this.nav.compNear(p.x, p.z);
    const q = this.nav.nearest(x, z, c, 30);
    if (!q) return { t: 'none' };
    if (q.d > 1.5 && announce) this.emit({ e: 'invalid', x, z, why: 'unreachable' });
    return { t: 'move', x: q.x, z: q.z };
  }
  basicSkill() { return SKILLS[this.char.cls === 'cinder' ? 'ironLitany' : 'quickshot']!; }
  castBlock(def: SkillDef): string | null {
    if ((this.char.skills[def.id] ?? 0) < 1) return 'Not learned';
    if (this.cds[def.id]) return 'Not ready';
    if (def.minHeat && this.heat < def.minHeat && !this.hasBuff('furnace')) return `Needs ${def.minHeat} Heat`;
    if (def.cost && this.focus < def.cost && !(def.kind === 'core' && this.d.powers.has('starEatenHeart'))) return 'Not enough Focus';
    return null;
  }
  tryCast(def: SkillDef, cx: number, cz: number, target?: Actor): boolean {
    const p = this.player;
    const why = this.castBlock(def);
    if (why) { if (this.invalidT <= 0 && this.heldSkill >= 0) { this.invalidT = 0.9; this.emit({ e: 'invalid', x: p.x, z: p.z, why }); } if (def.kind === 'core' && why === 'Not enough Focus' && this.heldSkill >= 0) return this.tryCast(this.basicSkill(), cx, cz, target); return false; }
    // Close the gap first when a melee skill is aimed at a distant target.
    if (target && !target.dead && def.tags.includes('melee') && def.targeting === 'direction') { const gap = dist(p.x, p.z, target.x, target.z) - target.radius * target.scale; if (gap > def.range * 0.92) { this.walkToward(target.x, target.z, DT); return false; } }
    if (def.kind === 'core' && this.focus < def.cost) { p.hp = Math.max(1, p.hp - p.maxHp * 0.06); this.emit({ e: 'hit', id: p.id, x: p.x, z: p.z, h: 1.8, amount: Math.round(p.maxHp * 0.06), crit: false, type: 'blight', dot: true, toPlayer: true, dir: 0, heavy: false }); }
    else this.addFocus(-def.cost);
    if (def.cooldown) this.cds[def.id] = def.cooldown * (1 - this.d.cdr / 100);
    this.gateT = 0;
    const a = dist(p.x, p.z, cx, cz) > 0.15 ? angleTo(p.x, p.z, cx, cz) : p.a;
    const speed = this.d.attackSpeed * (def.kind === 'basic' || def.kind === 'core' ? 1 : 0.5 + 0.5 / Math.max(0.6, this.d.attackSpeed));
    let combo = 0;
    if (def.effects3) { combo = this.combo; this.combo = (this.combo + 1) % 3; this.comboT = 1.6; }
    p.action = { id: def.id, t: 0, windup: def.windup / speed, execute: 40, recover: def.recover / speed, cancel: def.cancel, speed, a, tx: cx, tz: cz, fired: false, combo, clip: def.clip, skill: def };
    if (this.hasBuff('mothcloak') && def.kind !== 'ultimate' ? def.id !== 'mothcloak' : this.hasBuff('mothcloak')) { this.removeBuff('mothcloak'); this.mothStrike = true; }
    this.emit({ e: 'cast', id: p.id, skill: def.id, x: p.x, z: p.z, a });
    if (this.order.t === 'move' && this.intent.primary === 'none') { this.order = { t: 'none' }; }
    this.path = []; this.pathT = 0;
    return true;
  }
  private stepAction(dt: number) {
    const p = this.player, ac = p.action as Action | null; if (!ac) return;
    ac.t += dt * 1000;
    if (!ac.fired) p.a = turnToward(p.a, ac.a, 22 * dt);
    if (!ac.fired && ac.t >= ac.windup) { ac.fired = true; p.a = ac.a; fireSkill.player(this, ac); this.mothStrike = false; }
    const total = ac.windup + ac.execute + ac.recover;
    const wantsMove = this.order.t === 'move' || this.order.t === 'interact';
    if (ac.t >= total || (ac.fired && wantsMove && ac.t >= total * ac.cancel)) p.action = null;
  }
  private followOrder(dt: number, it: Intent) {
    const p = this.player, o = this.order;
    if (p.action || this.dash) return;
    if (o.t === 'move') { if (dist(p.x, p.z, o.x, o.z) < 0.15) { this.order = { t: 'none' }; return; } if (this.walkToward(o.x, o.z, dt) && it.primary === 'none') this.order = { t: 'none' }; return; }
    if (o.t === 'attack') {
      const t = this.byId.get(o.id);
      if (!t || t.dead || t.untargetable) {
        // Holding the button rolls on to the next foe near the cursor.
        const next = it.primary !== 'none' ? this.enemiesNear(it.cx, it.cz, 3.2).filter((e) => e.def!.role !== 'object' || e.def!.id !== 'dummy').sort((a, b) => dist(a.x, a.z, it.cx, it.cz) - dist(b.x, b.z, it.cx, it.cz))[0] : undefined;
        this.order = next ? { t: 'attack', id: next.id, once: false } : { t: 'none' }; return;
      }
      const s = this.basicSkill(), gap = dist(p.x, p.z, t.x, t.z) - t.radius * t.scale;
      const reach = s.range * (s.tags.includes('melee') ? 0.86 : 0.92);
      if (gap <= reach && (s.tags.includes('melee') || this.nav.sight(p.x, p.z, t.x, t.z))) { this.path = []; if (this.tryCast(s, t.x, t.z, undefined) && o.once) this.order = { t: 'none' }; }
      else this.walkToward(t.x, t.z, dt);
      return;
    }
    if (o.t === 'interact') {
      if (o.key.startsWith('p:')) {
        const pk = this.pickups.find((q) => `p:${q.id}` === o.key); if (!pk) { this.order = { t: 'none' }; return; }
        if (dist(p.x, p.z, pk.x, pk.z) < 1.3) { this.takePickup(pk); this.order = { t: 'none' }; } else if (this.walkToward(pk.x, pk.z, dt)) { this.takePickup(pk); this.order = { t: 'none' }; }
        return;
      }
      const ob = this.objects.find((q) => q.id === o.key); if (!ob) { this.order = { t: 'none' }; return; }
      const smash = ob.plan.type === 'urn' || ob.plan.type === 'brazier' || ob.plan.type === 'barricade', s = this.basicSkill();
      const reach = smash ? s.range * 0.85 : 1.7, far = dist(p.x, p.z, ob.x, ob.z) - Math.max(ob.plan.hz ?? 0, smash ? 0 : Math.min(ob.plan.hx ?? 0, 1));
      if (far <= reach) { p.a = angleTo(p.x, p.z, ob.x, ob.z); if (smash) this.tryCast(s, ob.x, ob.z); else interactObject(this, ob); this.order = { t: 'none' }; this.path = []; }
      else if (this.walkToward(ob.x, ob.z, dt)) { if (far < reach + 1.4 && !smash) interactObject(this, ob); this.order = { t: 'none' }; }
    }
  }
  /** Path-follow toward a point. Returns true when it cannot get closer. */
  private walkToward(x: number, z: number, dt: number): boolean {
    const p = this.player, sp = this.d.moveSpeed * slowFactor(p) * (this.hasBuff('mothcloak') ? 1.45 : 1);
    if (sp <= 0) return false;
    this.pathT -= dt;
    if (this.pathT <= 0 || !this.path.length) {
      const c = this.nav.compNear(p.x, p.z); let tx = x, tz = z;
      const q = this.nav.nearest(x, z, c, 30); if (q) { tx = q.x; tz = q.z; }
      if (dist(p.x, p.z, tx, tz) < 0.12) return true;
      this.path = this.nav.path(p.x, p.z, tx, tz) ?? []; this.pathT = 0.3;
      if (!this.path.length) return true;
    }
    let left = sp * dt;
    while (left > 1e-4 && this.path.length) {
      const n = this.path[0]!, l = dist(p.x, p.z, n.x, n.z);
      if (l <= left) { p.x = n.x; p.z = n.z; left -= l; this.path.shift(); }
      else { const a = angleTo(p.x, p.z, n.x, n.z); p.x += Math.sin(a) * left; p.z += Math.cos(a) * left; p.a = turnToward(p.a, a, 14 * dt); left = 0; }
    }
    return !this.path.length;
  }

  /* ---------------- pickups ---------------- */
  private stepPickups(dt: number) {
    const p = this.player; if (p.dead) return;
    for (const k of this.pickups) {
      k.t += dt; if (k.t < 0.45 || k.kind === 'item') continue;
      const l = dist(p.x, p.z, k.x, k.z);
      if (l > 2.2) continue;
      if (k.kind === 'potion' && !this.potionRoom(k.key!)) continue;
      if (k.kind === 'globe' && p.hp >= p.maxHp) continue;
      if (l < 0.7) this.takePickup(k); else { k.x += ((p.x - k.x) / l) * 9 * dt; k.z += ((p.z - k.z) / l) * 9 * dt; }
    }
    this.pickups = this.pickups.filter((k) => k.amount > 0);
  }
  potionRoom(key: string) { const s = this.char.belt.find((b) => b.potion === key); return !!s && s.count < this.char.potionCap; }
  takePickup(k: Pickup): boolean {
    const c = this.char;
    switch (k.kind) {
      case 'gold': c.gold += k.amount; c.stats.goldFound += k.amount; this.emit({ e: 'pickup', kind: 'gold', label: `${k.amount} gold` }); break;
      case 'dust': c.dust += k.amount; this.emit({ e: 'pickup', kind: 'dust', label: `${k.amount} dust` }); break;
      case 'globe': this.heal((this.d.maxHp * k.amount) / 100); this.emit({ e: 'pickup', kind: 'globe', label: '' }); break;
      case 'potion': { const s = c.belt.find((b) => b.potion === k.key); if (!s || s.count >= c.potionCap) { this.emit({ e: 'toast', text: 'Belt is full', tone: 'bad' }); return false; } s.count++; this.emit({ e: 'pickup', kind: 'potion', label: POTIONS[s.potion].name }); break; }
      case 'glyph': c.glyphs[k.key!] = (c.glyphs[k.key!] ?? 0) + 1; this.emit({ e: 'pickup', kind: 'glyph', label: k.key! }); break;
      case 'item': if (!addItem(c.inventory, k.item!)) { this.emit({ e: 'toast', text: 'Inventory is full', tone: 'bad' }); this.emit({ e: 'ui', sound: 'invalid' }); return false; } c.stats.itemsFound++; if (k.item!.rarity === 'relic') c.stats.relicsFound++; this.emit({ e: 'pickup', kind: 'item', label: k.item!.identified ? k.item!.name : `Unidentified ${KINDS[BASES[k.item!.base]!.kind].label.toLowerCase()}`, rarity: k.item!.rarity }); break;
    }
    k.amount = 0; this.pickups = this.pickups.filter((q) => q !== k);
    return true;
  }
  openGate(gate: string) {
    let any = false;
    for (const o of this.objects) if (o.plan.gate === gate && o.plan.type === 'gate' && o.state === 'idle') { this.openCells(o); o.state = 'open'; o.t = 0; any = true; this.emit({ e: 'object', type: 'gate', id: o.id, x: o.x, z: o.z, state: 'open' }); }
    return any;
  }
  openCells(o: WorldObj) { if (!o.cells) return; for (const i of o.cells.keys()) this.nav.solid[i] = 0; o.cells = undefined; this.nav.rebuild(); }
  hurtPlayer(raw: number, type: DamageType, src: Actor | null, name: string, o: Parameters<typeof hitPlayer>[5] = {}) { return hitPlayer(this, raw, type, src, name, o); }
  smash(o: WorldObj) { smashObject(this, o); }
  status = applyStatus;
}
