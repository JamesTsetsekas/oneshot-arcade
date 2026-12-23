import { angleDiff, angleTo, clamp, dist, hypot } from '../core/math';
import type { DamageType } from '../content/stats';
import { ELITE_MODS } from '../content/enemies';
import { SKILLS } from '../content/skills';
import { armorReduction } from '../progression/character';
import type { Actor, HitOpts, StatusId } from './types';
import type { World } from './world';
import { onEnemyKilled } from './loot';

export const hasStatus = (a: Actor, id: StatusId) => a.statuses.some((s) => s.id === id);
export const incapacitated = (a: Actor) => a.statuses.some((s) => s.id === 'stun' || s.id === 'stagger' || s.id === 'frozen');
export const isBoss = (a: Actor) => a.def?.mass === 'boss';

export function applyStatus(w: World, a: Actor, id: StatusId, dur: number, power: number, x?: number, z?: number) {
  if (a.dead) return;
  if (a.kind === 'player') {
    if (w.hasBuff('cleansed')) return;
    dur *= 1 - w.d.ailmentRes / 100;
    if (dur < 0.15) return;
  }
  // Bosses convert hard control into stagger-meter damage.
  if (isBoss(a) && (id === 'stun' || id === 'root' || id === 'stagger' || id === 'frozen')) { bossStagger(w, a, dur * 12); if (id === 'root') id = 'slow'; else return; dur = 1.5; power = 25; }
  const ex = a.statuses.find((s) => s.id === id);
  if (ex) {
    if (id === 'poison') { ex.power = Math.min(ex.power + power * 0.6, power * 4); ex.t = Math.max(ex.t, dur); ex.dur = ex.t; }
    else { ex.t = Math.max(ex.t, dur); ex.dur = Math.max(ex.dur, dur); ex.power = Math.max(ex.power, power); if (x !== undefined) { ex.x = x; ex.z = z; } }
    if (id === 'chill' && a.kind === 'enemy' && ex.power < 60) ex.power = Math.min(60, ex.power + 10);
    return;
  }
  a.statuses.push({ id, t: dur, dur, power, tick: 0.5, ...(x !== undefined ? { x, z: z! } : {}) });
}

export function slowFactor(a: Actor) {
  let f = 1;
  for (const s of a.statuses) { if (s.id === 'slow' || s.id === 'chill') f = Math.min(f, 1 - s.power / 100); if (s.id === 'root' || s.id === 'stun' || s.id === 'stagger' || s.id === 'frozen') return 0; }
  return f;
}

export function bossStagger(w: World, a: Actor, amount: number) {
  const b = a.boss; if (!b || b.broken > 0 || b.meter <= 0 || a.untargetable) return;
  b.meter -= amount;
  if (b.meter <= 0) {
    b.meter = 0; b.broken = 5;
    if (a.action?.tele) w.removeTelegraph(a.action.tele);
    w.telegraphs = w.telegraphs.filter((t) => t.owner !== a.id);
    w.blasts = w.blasts.filter((q) => q.src !== a.id);
    a.action = null; b.beam = 0; b.race = 0; a.state = 'recover';
    w.emit({ e: 'armorBreak', id: a.id, x: a.x, z: a.z });
  }
}

function stagger(w: World, t: Actor, amount: number, interrupt?: boolean) {
  if (t.boss) { bossStagger(w, t, amount); return; }
  if (t.def!.mass === 'boss' || t.def!.ai === 'inert') return;
  const light = t.def!.mass === 'light' && !t.elite;
  t.poise -= amount * (interrupt ? 4 : 1);
  if (t.poise > 0) return;
  t.poise = light ? 14 : t.elite ? 70 : 38;
  const dur = (light ? 0.42 : 0.6) * t.staggerDr; t.staggerDr = Math.max(0.35, t.staggerDr * 0.75);
  if (t.action && !t.action.fired) { if (t.action.tele) w.removeTelegraph(t.action.tele); w.emit({ e: 'interrupt', id: t.id, x: t.x, z: t.z }); if (t.action.attack) t.cds[t.action.attack.id] = t.action.attack.cooldown * 0.6; t.action = null; }
  applyStatus(w, t, 'stagger', dur, 0);
}

/** Every point of player damage flows through here. `coef` multiplies weapon damage. */
export function hitEnemy(w: World, t: Actor, coef: number, type: DamageType, skill: string, o: HitOpts = {}, fromX = w.player.x, fromZ = w.player.z): number {
  if (t.dead || t.untargetable || t.spawnT > 0) return 0;
  const d = w.d, b = d.bag, r = w.rng, tags = o.tags ?? SKILLS[skill]?.tags ?? [];
  const has = (s: string) => tags.includes(s);
  const burning = hasStatus(t, 'burn'), slowed = t.statuses.some((s) => s.id === 'slow' || s.id === 'chill' || s.id === 'root');
  let inc = b.dmgPct ?? 0;
  if (has('melee')) inc += b.meleePct ?? 0;
  if (has('projectile')) inc += b.projPct ?? 0;
  if (has('trap')) inc += b.trapPct ?? 0;
  if (has('area')) inc += b.areaPct ?? 0;
  if (has('core')) inc += b.corePct ?? 0;
  if (has('basic')) inc += b.basicPct ?? 0;
  if (t.elite || t.boss) inc += b.elitePct ?? 0;
  if (burning) inc += b.burningPct ?? 0;
  if (slowed) inc += b.slowedPct ?? 0;
  if (t.hp / t.maxHp < 0.35) inc += b.executePct ?? 0;
  if (w.player.hp / w.player.maxHp > 0.8) inc += b.healthyPct ?? 0;
  const will = b.will ?? 0;
  const parts: Record<DamageType, number> = { physical: b.addPhysical ?? 0, ember: b.addEmber ?? 0, frost: b.addFrost ?? 0, blight: b.addBlight ?? 0 };
  const roll = r.range(d.weapon[0], d.weapon[1]);
  parts[type] += roll;
  const furnace = w.buff('furnace');
  if (furnace) parts.ember += roll * 0.35 * w.skillMul('furnaceHeart');
  const pct: Record<DamageType, number> = { physical: b.physPct ?? 0, ember: (b.emberPct ?? 0) + will * 0.5, frost: (b.frostPct ?? 0) + will * 0.5, blight: (b.blightPct ?? 0) + will * 0.5 };
  let mul = coef * d.mainMul * (o.mul ?? 1) * w.outgoingMul(tags);
  if (burning && o.vsBurning) mul *= 1 + o.vsBurning;
  const crit = o.crit ?? r.chance(d.critChance / 100);
  if (crit) mul *= d.critMul;
  const def = t.def!;
  const arm = def.armor * (1 + t.level * 0.35), armRed = Math.min(0.6, arm / (arm + 120 + t.level * 22));
  let total = 0, domT: DamageType = type, dom = 0;
  for (const k of ['physical', 'ember', 'frost', 'blight'] as const) {
    if (!parts[k]) continue;
    const res = (def.res[k] ?? 0) + (w.veteran && k !== 'physical' ? 10 : 0);
    const v = parts[k] * (1 + (inc + pct[k]) / 100) * (1 - clamp(res, -50, 75) / 100) * (k === 'physical' ? 1 - armRed : 1);
    total += v; if (v > dom) { dom = v; domT = k; }
  }
  total *= mul * mitigation(w, t, fromX, fromZ, has('projectile'));
  const dir = angleTo(fromX, fromZ, t.x, t.z);
  if (total <= 0) { w.emit({ e: 'block', x: t.x, z: t.z, id: t.id }); return 0; }
  dealToEnemy(w, t, total, crit, domT, skill, false, dir, (o.knock ?? 0) > 0.7 || crit);
  // procs
  if (!t.dead) {
    const burn = (o.burn ?? 0) + (b.burnChance ?? 0) * (type === 'ember' || (b.addEmber ?? 0) > 0 || (b.burnChance ?? 0) > 0 ? 1 : 0);
    const dot = 1 + (b.dotPct ?? 0) / 100;
    if (burn && r.chance(burn / 100)) applyStatus(w, t, 'burn', 4, total * 0.11 * dot);
    const pois = (o.poison ?? 0) + (b.poisonChance ?? 0);
    if (pois && r.chance(pois / 100)) applyStatus(w, t, 'poison', 5, total * 0.09 * dot);
    const chill = (o.chill ?? 0) + (b.chillChance ?? 0);
    if (chill && r.chance(chill / 100)) applyStatus(w, t, 'chill', 2.5, 30);
    if (o.root) { if (def.mass === 'light' && !t.elite) applyStatus(w, t, 'root', o.root, 0); else applyStatus(w, t, isBoss(t) ? 'root' : 'slow', o.root * 1.3, 50); }
    if (o.knock && def.mass !== 'boss') knock(t, dir, o.knock * (def.mass === 'heavy' || t.elite ? 0.35 : 1));
    stagger(w, t, (o.stagger ?? 5) * (crit ? 1.5 : 1), o.interrupt);
  }
  if (o.detonate && t.marks > 0) detonate(w, t, o.detonate * (o.mul ?? 1), true);
  return total;
}

export function detonate(w: World, t: Actor, coef: number, chain: boolean) {
  const n = t.marks; if (!n) return;
  t.marks = 0;
  w.emit({ e: 'detonate', x: t.x, z: t.z, marks: n });
  hitEnemy(w, t, coef * n * (1 + (w.d.bag.traceDmg ?? 0) / 100), 'physical', 'trace', { tags: ['mark', 'projectile'], stagger: 6 * n });
  if (chain && w.d.powers.has('thousandTrails')) {
    const near = w.enemiesNear(t.x, t.z, 6).filter((e) => e !== t).slice(0, 3);
    for (const e of near) { w.emit({ e: 'chain', x0: t.x, z0: t.z, x1: e.x, z1: e.z, friendly: true }); hitEnemy(w, e, coef * n * (1 + (w.d.bag.traceDmg ?? 0) / 100), 'physical', 'trace', { tags: ['mark', 'projectile'] }); if (!e.dead) addMark(w, e, 1); }
  }
}
export function addMark(w: World, t: Actor, n: number) {
  if (t.def!.ai === 'inert' && t.def!.id !== 'dummy' && t.def!.id !== 'conduit') return;
  t.marks = Math.min(5 + (w.d.bag.traceMax ?? 0), t.marks + n); t.markT = 8;
  w.emit({ e: 'mark', id: t.id, marks: t.marks });
}

function mitigation(w: World, t: Actor, fx: number, fz: number, projectile: boolean) {
  let m = 1;
  if (t.ward > 0) m *= 0.5;
  if (t.boss) { if (t.boss.broken > 0) m *= 1.35; else if (t.def!.id === 'tollkeeper' && t.boss.meter > 0) m *= 0.65; }
  if (t.mirror > 0 && projectile) return 0;
  if (t.def!.ai === 'shield' && !incapacitated(t) && t.state !== 'recover' && t.alert) {
    if (Math.abs(angleDiff(t.a, angleTo(t.x, t.z, fx, fz))) < 1.05) { m *= 0.3; if (w.rng.chance(0.5)) w.emit({ e: 'block', x: t.x + Math.sin(t.a) * 0.6, z: t.z + Math.cos(t.a) * 0.6, id: t.id }); }
  }
  return m;
}

export function knock(t: Actor, dir: number, m: number) { const v = m * 7; t.kx += Math.sin(dir) * v; t.kz += Math.cos(dir) * v; }

/** Health fractions at which each boss changes phase. Damage never carries a boss past the next one. */
export const BOSS_PHASES: Record<string, number[]> = { tollkeeper: [0.5], engine: [0.66, 0.33] };
export const phaseFor = (id: string, f: number) => 1 + (BOSS_PHASES[id] ?? []).filter((x) => f < x).length;

export function dealToEnemy(w: World, t: Actor, amount: number, crit: boolean, type: DamageType, skill: string, dot: boolean, dir: number, heavy: boolean) {
  if (t.boss && !t.alert) { if (!dot) w.emit({ e: 'block', x: t.x, z: t.z, id: t.id }); return; } // a boss cannot be hurt until the Warden steps into its arena
  amount = Math.max(1, Math.round(amount));
  // Vampiric Bond: the pack shoulders part of the blow.
  if (t.elite?.mods.includes('vampiricBond') && !dot) {
    const pals = w.actors.filter((e) => e !== t && !e.dead && e.pack === t.pack && dist(e.x, e.z, t.x, t.z) < 9);
    if (pals.length) { const share = amount * 0.35; amount -= share; for (const p of pals) dealToEnemy(w, p, share / pals.length, false, 'blight', skill, true, dir, false); amount = Math.max(1, Math.round(amount)); }
  }
  const real = Math.min(t.hp, amount);
  t.hp -= amount; t.hitT = 0.12;
  if (t.boss) { const next = BOSS_PHASES[t.def!.id]?.[t.boss.phase - 1]; if (next !== undefined) t.hp = Math.max(t.hp, Math.ceil(t.maxHp * next) - 1); }
  wake(w, t);
  const st = w.char.stats; st.damageDealt += real; st.bySkill[skill] = (st.bySkill[skill] ?? 0) + real; if (amount > st.bestHit && !w.practice) st.bestHit = amount;
  w.meter.push({ t: w.time, v: amount });
  w.emit({ e: 'hit', id: t.id, x: t.x, z: t.z, h: t.height * t.scale, amount, crit, type, dot, toPlayer: false, dir, heavy });
  if (t.hp <= 0) killEnemy(w, t, dir);
}
export function wake(w: World, t: Actor) {
  if (t.alert || t.boss || t.def!.ai === 'inert') return;
  for (const e of w.actors) if (e.pack === t.pack && !e.alert && !e.boss) { e.alert = true; e.state = 'approach'; e.lastX = w.player.x; e.lastZ = w.player.z; }
}

export function killEnemy(w: World, t: Actor, dir: number) {
  if (t.dead) return;
  if (t.def!.id === 'dummy') { t.hp = t.maxHp; return; }
  t.dead = true; t.hp = 0; t.state = 'dead'; t.deadT = 0; t.action = null;
  w.telegraphs = w.telegraphs.filter((q) => q.owner !== t.id);
  w.blasts = w.blasts.filter((q) => q.src !== t.id || q.friendly);
  w.emit({ e: 'kill', id: t.id, x: t.x, z: t.z, def: t.def!.id, family: t.def!.family, elite: !!t.elite || !!t.boss, dir });
  onEnemyKilled(w, t);
}

/** Damage to the Warden. Returns whether the hit connected. */
export function hitPlayer(w: World, raw: number, type: DamageType, src: Actor | null, name: string, o: { burn?: number; chill?: number; poison?: number; stun?: number; knock?: number; dot?: boolean; dir?: number } = {}): boolean {
  const p = w.player, d = w.d;
  if (p.dead || w.invulnerable) return false;
  if (!o.dot) {
    const moth = w.buff('mothcloak');
    if (moth || w.guaranteedEvade > 0) { w.guaranteedEvade = 0; if (moth) w.removeBuff('mothcloak'); w.emit({ e: 'dodge', x: p.x, z: p.z }); return false; }
  }
  let dmg = raw;
  const guard = !!w.buff('guard');
  const dir = o.dir ?? (src ? angleTo(src.x, src.z, p.x, p.z) : p.a + Math.PI);
  let blocked = false;
  if (!o.dot && d.block > 0 && w.rng.chance(d.block / 100)) { blocked = true; dmg *= 0.3; w.emit({ e: 'block', x: p.x, z: p.z, id: p.id }); }
  if (guard) dmg *= 1 - 0.5 * Math.min(1.5, 1 + (d.bag.guardPct ?? 0) / 200);
  if (type === 'physical') dmg *= 1 - armorReduction(d.armor, raw); else dmg *= 1 - d.res[type] / 100;
  if (w.standards.some((s) => dist(s.x, s.z, p.x, p.z) <= s.r)) dmg *= 0.7;
  if (w.buff('shrineStone')) dmg *= 0.75;
  dmg = Math.max(o.dot ? 0.2 : 1, dmg);
  if (w.practice) dmg = Math.min(dmg, p.hp - 1);
  p.hp -= dmg; w.char.stats.damageTaken += dmg;
  if (!o.dot) { p.hitT = 0.15; w.combatT = 4; if (w.gateT > 0) { w.gateT = 0; w.emit({ e: 'toast', text: 'Town gate interrupted', tone: 'bad' }); } }
  // Heat: endured and prevented damage both feed the Vow.
  if (w.char.cls === 'cinder' && !o.dot) w.addHeat(((blocked ? 9 : 4) + (raw / p.maxHp) * 70) * (guard ? 2 : 1));
  if (!o.dot || w.rng.chance(0.35)) w.emit({ e: 'hit', id: p.id, x: p.x, z: p.z, h: 1.8, amount: Math.max(1, Math.round(dmg)), crit: false, type, dot: !!o.dot, toPlayer: true, dir, heavy: dmg > p.maxHp * 0.15 });
  if (!o.dot && !blocked) {
    if (o.burn && w.rng.chance(o.burn / 100)) applyStatus(w, p, 'burn', 3, raw * 0.1);
    if (o.poison && w.rng.chance(o.poison / 100)) applyStatus(w, p, 'poison', 4, raw * 0.08);
    if (o.chill && w.rng.chance(o.chill / 100)) applyStatus(w, p, 'chill', 2, 35);
    if (o.stun) applyStatus(w, p, 'stun', o.stun * (w.stunDr = Math.max(0.3, w.stunDr * 0.6)), 0);
    if (o.knock && !guard) knock(p, dir, o.knock * 0.7);
  }
  if (blocked && d.powers.has('lidlessWard') && w.lidlessCd <= 0) { w.lidlessCd = 1.5; w.emit({ e: 'blast', x: p.x, z: p.z, r: 3.4, type: 'frost', look: 'nova' }); for (const e of w.enemiesNear(p.x, p.z, 3.4)) hitEnemy(w, e, 1.2, 'frost', 'lidlessWard', { tags: ['area'], chill: 100 }); }
  if (!o.dot && src && d.thorns > 0 && src.def) {
    const oath = guard && d.powers.has('unbrokenOath'), foes = oath ? w.enemiesNear(p.x, p.z, 3) : hypot(src.x - p.x, src.z - p.z) < 4 ? [src] : [];
    for (const e of foes) dealToEnemy(w, e, d.thorns * (oath ? 3 : 1) * (1 + (w.char.level - 1) * 0.06) * (blocked ? 1.5 : 1), false, 'physical', 'retaliation', false, angleTo(p.x, p.z, e.x, e.z), false);
  }
  if (p.hp <= 0) { p.hp = 0; w.onPlayerDeath(name, type); }
  return true;
}

export function tickStatuses(w: World, a: Actor, dt: number) {
  for (const s of a.statuses) {
    s.t -= dt;
    if (s.id !== 'burn' && s.id !== 'poison') continue;
    s.tick -= dt;
    if (s.tick <= 0) {
      s.tick += 0.5;
      if (a.kind === 'player') { hitPlayer(w, s.power, s.id === 'burn' ? 'ember' : 'blight', null, s.id === 'burn' ? 'Burning' : 'Blight in the blood', { dot: true }); if (a.dead) return; }
      else { dealToEnemy(w, a, s.power, false, s.id === 'burn' ? 'ember' : 'blight', s.id, true, a.a, false); if (a.dead) return; }
    }
  }
  if (a.statuses.some((s) => s.t <= 0)) a.statuses = a.statuses.filter((s) => s.t > 0);
  if (a.markT > 0) { a.markT -= dt; if (a.markT <= 0) a.marks = 0; }
}
export const eliteName = (a: Actor) => (a.elite ? `${a.elite.title}` : a.def!.name);
export const modNames = (a: Actor) => a.elite?.mods.map((m) => ELITE_MODS[m].name) ?? [];
