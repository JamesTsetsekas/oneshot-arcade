import { XP_TABLE, MAX_LEVEL, type Team } from '../content/constants';
import { SLOTS } from '../content/heroes';
import { emptyStats, STAT_KEYS, type StatKey } from '../content/stats';
import { FL, type BuffSnap, type GameEvent, type HeroSummary, type MeSnap, type Snapshot, type UnitSnap } from '../protocol/types';
import { canShop, canUndo } from './shop';
import type { Unit } from './unit';
import { teamSees } from './vision';
import type { World, Scope } from './world';

const r2 = (v: number) => Math.round(v * 100) / 100;
const BAD = new Set(['stagger', 'faultslow', 'cityair', 'parcel', 'hushed', 'lit', 'nightroot', 'keshmark', 'bogslow', 'fenslow', 'notes', 'redacted', 'finaldraft', 'prism', 'dampen', 'afterburn', 'gust', 'quake', 'aetherfall']);

function unitSnap(w: World, u: Unit, team: Team): UnitSnap {
  const h = u.hero; let fl = 0;
  if (u.airborne) fl |= FL.air; else if (u.stunned) fl |= FL.stun;
  if (u.rooted) fl |= FL.root; if (u.silenced) fl |= FL.silence; if (u.slowAmt > 0.05) fl |= FL.slow;
  if (u.kind === 'structure' && !w.structVulnerable(u)) fl |= FL.invuln;
  if (h && h.recall >= 0) fl |= FL.recall;
  if (u.dash) fl |= u.dash.hop < 0 ? FL.burrow : FL.dash;
  if (u.brush >= 0) fl |= FL.brush;
  if (u.team === team && team < 2 && !u.seen[team === 0 ? 1 : 0]) fl |= FL.hidden;
  if (u.has('refraction')) fl |= FL.glint;
  if (u.npc?.empowered) fl |= FL.empowered;
  if (w.time < u.disabledUntil) fl |= FL.disabled;
  if (u.stats.msPct > 0.2) fl |= FL.haste;
  if (u.has('keshmark') || u.has('lit') || u.has('prism')) fl |= FL.marked;
  if (u.cast && h!.def.abilities[u.cast.slot].tags?.includes('channel')) fl |= FL.channel;
  // Mirror Decoy is serialized to opponents as Vey herself.
  const own = u.kind === 'decoy' ? w.byId.get(u.owner) : undefined, faked = own && u.team !== team;
  const s: UnitSnap = { i: u.id, k: faked ? 'hero' : u.kind, t: u.type, tm: u.team, x: r2(u.x), z: r2(u.z), f: r2(u.face), r: u.radius, h: Math.ceil(faked ? own.hp : u.hp), m: Math.round(faked ? own.maxHp : u.maxHp), s: Math.round(u.shield), fl, v: u.vel > 0.05 ? r2(u.vel) : 0 };
  if (h) { s.l = h.level; s.nm = h.name; s.rs = Math.round(u.res); s.rm = Math.round(u.stats.res); }
  if (faked) { s.l = own.hero!.level; s.nm = own.hero!.name; s.rs = Math.round(own.res); s.rm = Math.round(own.stats.res); }
  if (u.wind) s.a = [r2(u.wind.t / u.wind.dur), u.atkSeq]; else if (u.atkSeq) s.a = [w.time - u.atkReady < 0 ? 1 : 0, u.atkSeq];
  if (u.cast) s.c = [SLOTS.indexOf(u.cast.slot), r2(u.cast.t / u.cast.dur)];
  if (u.dash && u.dash.hop > 0) s.c = [4, r2(u.dash.t / u.dash.dur)];
  if (u.st?.target) s.tg = u.st.target;
  if (u.st) s.rm = u.st.ramp;
  if (u.segs) s.segs = u.segs.map((p) => [r2(p.x), r2(p.z)]);
  if (u.owner && u.kind === 'ward') s.ow = u.owner;
  return s;
}
function me(w: World, u: Unit): MeSnap {
  const h = u.hero!, rem = (t: number) => Math.max(0, r2(t - w.time)); const L = h.level - 1, b = h.def.base, g = h.def.growth;
  const native = { ...emptyStats(), ad: b.ad + g.ad * L, armor: b.armor + g.armor * L, ward: b.ward + g.ward * L, ms: b.ms, hp: b.hp + g.hp * L, as: g.as * L };
  const bonus: Partial<Record<StatKey, number>> = {}; for (const k of STAT_KEYS) { const d = u.stats[k] - native[k]; if (Math.abs(d) > 0.001) bonus[k] = d; }
  return {
    id: u.id, gold: Math.floor(h.gold), xp: Math.round(h.xp), xpPrev: XP_TABLE[h.level - 1], xpNext: h.level < MAX_LEVEL ? XP_TABLE[h.level] : h.xp, level: h.level, points: h.points, ranks: { ...h.ranks },
    cds: Object.fromEntries(SLOTS.map((s) => [s, [rem(h.cd[s]), h.cdDur[s]]])) as MeSnap['cds'], tcd: [[rem(h.tcd[0]), h.tcdDur[0]], [rem(h.tcd[1]), h.tcdDur[1]]], icd: h.icd.map(rem),
    items: h.items.map((i) => (i ? { ...i } : null)), wards: h.wards, wardCd: h.wards < 2 ? rem(h.wardNext) : 0, stats: { ...u.stats }, bonus,
    buffs: u.buffs.filter((q) => !q.hide).map((q): BuffSnap => ({ id: q.id, left: rem(q.until), dur: r2(q.until - q.start), n: q.stacks, bad: BAD.has(q.id) })),
    recast: h.recast?.slot ?? null, shop: canShop(w, u), undo: canUndo(w, u), respawn: u.alive ? 0 : rem(h.respawnAt), recall: h.recall, recallDur: h.recallDur, inCombat: w.inCombat(u),
    passive: h.hid === 'suri' ? h.passive.a : h.hid === 'brannoch' ? (u.has('setinstone')?.stacks ?? 0) / 5 : h.hid === 'vey' ? (u.has('refraction') ? 1 : 0) : h.hid === 'kesh' ? Math.min(1, 1 - Math.max(0, h.passive.a - w.time) / 2.5) : 0,
  };
}
function eventVisible(w: World, to: Scope, team: 0 | 1, hero: number): boolean {
  if ('all' in to) return true; if ('team' in to) return to.team === team; if ('hero' in to) return to.hero === hero;
  if (to.u) return to.u.team === team || to.u.seen[team]; return teamSees(w, team, to.x, to.z);
}
/**
 * Build one player's view. Everything hostile and unseen is dropped *before* serialization,
 * so a client can never learn a hidden transform.
 */
export function buildSnapshot(w: World, seat: number, ack: number, events: { ev: GameEvent; to: Scope }[]): Snapshot {
  const hero = w.heroes[seat], team = hero.team as 0 | 1;
  const heroes: HeroSummary[] = w.heroes.map((u) => {
    const h = u.hero!, mine = u.team === team, vis = u.alive && w.canSee(team, u);
    const s: HeroSummary = { id: u.id, team: u.team as 0 | 1, hero: h.hid, name: h.name, bot: !!h.bot, level: mine ? h.level : h.seenLevel, k: h.k, d: h.d, a: h.a, cs: h.cs, items: mine ? h.items.map((i) => i?.id ?? null) : h.seenItems, dead: u.alive ? 0 : Math.max(0.1, r2(h.respawnAt - w.time)), vis, op: h.stat.objectives, ws: Math.round(h.stat.vision), streak: h.streak };
    if (vis) { s.x = r2(u.x); s.z = r2(u.z); s.hp = u.hp / u.maxHp; } return s;
  });
  const units: UnitSnap[] = []; for (const u of w.units) if (u.alive && u.type !== 'beacon' && w.canSee(team, u)) units.push(unitSnap(w, u, team));
  const projs = w.projs.filter((p) => p.team === team || teamSees(w, team, p.x, p.z)).map((p) => ({ i: p.id, k: p.kind, tm: p.team, x: r2(p.x), z: r2(p.z), a: r2(Math.atan2(p.uz, p.ux)), w: p.w }));
  const zones = w.zones.filter((z) => z.team === team || z.global || z.kind === 'migration' || (z.follow ? w.canSee(team, w.byId.get(z.follow) ?? hero) : teamSees(w, team, z.x, z.z) || Math.hypot(z.x - hero.x, z.z - hero.z) < z.r + 3))
    .map((z) => ({ i: z.id, k: z.kind, sh: z.shape, tm: z.team, x: r2(z.x), z: r2(z.z), a: r2(z.a), r: z.r, w: z.w, t: r2(w.time - z.born), d: r2(z.dur), tele: z.tele }));
  const gold = [0, 0]; for (const h of w.heroes) gold[h.team] += h.hero!.goldEarned;
  const tb = (t: 0 | 1) => (['gale', 'stone', 'colossus'] as const).filter((k) => w.teams[t][k] > w.time).map((k) => ({ id: k, left: r2(w.teams[t][k] - w.time) }));
  return {
    tick: w.tick, time: r2(w.time), ack, units, projs, zones, events: events.filter((e) => eventVisible(w, e.to, team, hero.id)).map((e) => e.ev), heroes,
    teams: [0, 1].map((t) => ({ kills: w.teams[t as 0 | 1].kills, towers: w.teams[t as 0 | 1].towers, gold: Math.round(gold[t]), buffs: tb(t as 0 | 1) })) as Snapshot['teams'],
    objs: w.objs.map((o) => { const u = o.unit ? w.byId.get(o.unit) : undefined; return { t: o.t, up: !!u, next: r2(Math.max(0, o.next - w.time)), hp: u ? Math.ceil(u.hp) : 0, mhp: u ? Math.round(u.maxHp) : 0 }; }),
    me: me(w, hero), over: w.over ?? undefined, wards: w.units.filter((q) => q.kind === 'ward' && q.type === 'ward' && q.alive && q.team === team).length,
  };
}
