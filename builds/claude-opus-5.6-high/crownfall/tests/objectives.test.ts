import { describe, expect, it } from 'vitest';
import { BUFF_CAMP_RESPAWN, CAMP_FIRST, CAMP_RESPAWN, CATALYST_BUFF_TIME, CATALYST_FIRST, CATALYST_RESPAWN, COLOSSUS_FIRST, COLOSSUS_RESPAWN } from '../src/content/constants';
import { CAMPS, OBJECTIVES, type ObjectiveType } from '../src/content/map';
import { spawnMinion } from '../src/sim/npc';
import { World } from '../src/sim/world';
import { config, lab, put, run } from './helpers';

const TYPES: ObjectiveType[] = ['gale', 'stone', 'colossus'];
const arena = () => { const w = lab(['suri', 'oru'], ['kesh'], 8); w.flags.objectives = true; put(w, w.heroes[0], -67, 0); put(w, w.heroes[1], -67, 0); put(w, w.heroes[2], 67, 0); return w; };
const obj = (w: World, t: ObjectiveType) => w.objs.find((o) => o.t === t)!;
const summon = (w: World, t: ObjectiveType) => { obj(w, t).next = w.time; run(w, 0.1); return w.byId.get(obj(w, t).unit)!; };

describe('neutral camps', () => {
  it('appear on schedule and respawn only after a full clear', () => {
    const w = new World(config(['suri'], ['kesh'])); w.flags.waves = false; w.flags.objectives = false; run(w, CAMP_FIRST - 1); expect(w.units.some((u) => u.kind === 'monster')).toBe(false); run(w, 2);
    for (const c of CAMPS) expect(w.units.some((u) => u.npc?.camp?.id === c.id), c.type).toBe(true);
    const c = CAMPS.find((q) => !q.buff)!, all = () => w.units.filter((u) => u.alive && u.npc?.camp?.id === c.id), u = w.heroes[0]; for (const m of all()) w.damage(u, m, 1e5, 'pure');
    run(w, CAMP_RESPAWN - 2); expect(all().length).toBe(0); run(w, 4); expect(all().length).toBeGreaterThan(0); expect(BUFF_CAMP_RESPAWN).toBeGreaterThan(CAMP_RESPAWN);
  });
  it('leash home, reset and heal when dragged off', () => {
    const w = lab(['suri'], ['kesh'], 8), u = w.heroes[0]; w.flags.camps = true; w.campNext = CAMPS.map(() => 0); run(w, 0.1); const c = CAMPS.find((q) => q.buff && q.side === 0) ?? CAMPS[0], m = w.units.find((q) => q.npc?.camp?.id === c.id)!;
    put(w, u, m.x + 3, m.z); w.damage(u, m, 200, 'pure'); expect(m.npc!.aggro).toBe(u.id); run(w, 0.5); put(w, u, -67, 0); const low = m.hp; run(w, 6); expect(m.npc!.aggro).toBe(0); expect(Math.hypot(m.x - m.npc!.home!.x, m.z - m.npc!.home!.z)).toBeLessThan(1); expect(m.hp).toBeGreaterThan(low);
  });
  it('buff camps reward the hero that lands the kill', () => { const w = lab(['suri'], ['kesh'], 8), u = w.heroes[0]; w.flags.camps = true; w.campNext = CAMPS.map(() => 0); run(w, 0.1); const c = CAMPS.find((q) => q.buff)!; const n = u.buffs.length; for (const m of w.units.filter((q) => q.npc?.camp?.id === c.id)) w.damage(u, m, 1e5, 'pure', { attack: true }); expect(u.buffs.length).toBeGreaterThan(n); });
});
describe('Twin Catalysts and Aether Colossus', () => {
  it('announce 30 s ahead, spawn on time and respawn on time', () => {
    const w = new World(config(['suri'], ['kesh'])); w.flags = { ...w.flags, waves: false, camps: false, passiveGold: false }; const seen: string[] = []; const pump = (s: number) => run(w, s, () => { for (const o of w.out) if (o.ev.e === 'obj') seen.push(`${o.ev.t}:${o.ev.what}`); w.out = []; });
    pump(CATALYST_FIRST - 1); expect(seen).toContain('gale:soon'); expect(seen).not.toContain('gale:spawn'); pump(2); expect(seen).toContain('gale:spawn'); expect(seen).toContain('stone:spawn');
    const g = w.byId.get(obj(w, 'gale').unit)!; w.damage(w.heroes[0], g, 1e6, 'pure'); expect(obj(w, 'gale').next - w.time).toBeCloseTo(CATALYST_RESPAWN, 0); expect(COLOSSUS_FIRST).toBe(540); expect(COLOSSUS_RESPAWN).toBe(360);
  });
  it.each(TYPES)('%s awards the whole team once', (t) => { const w = arena(), g = summon(w, t), [a, b, e] = w.heroes; const gold = [a, b, e].map((h) => h.hero!.gold); w.damage(a, g, 1e6, 'pure'); w.damage(a, g, 1e6, 'pure'); run(w, 0.1); expect(w.teams[0][t]).toBeGreaterThan(w.time + 60); expect(w.teams[1][t]).toBeLessThanOrEqual(w.time); expect(a.hero!.gold).toBeGreaterThan(gold[0]); expect(b.hero!.gold).toBeGreaterThan(gold[1]); expect(e.hero!.gold).toBe(gold[2]); expect(w.out.filter((o) => o.ev.e === 'obj' && o.ev.what === 'slain').length).toBe(1); });
  it.each(TYPES)('%s leashes, resets and heals', (t) => { const w = arena(), g = summon(w, t), u = w.heroes[0], p = OBJECTIVES[t]; const s = w.nav.nearestOpen(p.x - 3, p.z - 3, 0.6); put(w, u, s.x, s.z); u.stats.hp = u.hp = 1e6; w.damage(u, g, g.maxHp * 0.4, 'pure'); run(w, 0.5); expect(g.npc!.aggro).toBe(u.id); put(w, u, -67, 0); const low = g.hp; run(w, 8); expect(g.npc!.aggro).toBe(0); expect(g.hp).toBeGreaterThan(low); expect(Math.hypot(g.x - p.x, g.z - p.z)).toBeLessThan(1); });
  it.each(TYPES)('%s telegraphs its big hit so it can be dodged', (t) => {
    const go = (dodge: boolean) => { const w = arena(), g = summon(w, t), u = w.heroes[0]; const s = w.nav.nearestOpen(g.x - 2.5, g.z + 1, 0.6); put(w, u, s.x, s.z); u.disarmed = true; g.npc!.special = w.time; w.damage(u, g, 10, 'pure'); let warned = -1, hurt = false; g.stats.ad = 1; run(w, 2, () => { if (warned < 0 && w.zones.some((z) => z.tele)) { warned = w.time; if (dodge) put(w, u, -67, 0); } if (u.hero!.recent.some((r) => /Lance|Quake|Aetherfall/.test(r.label))) hurt = true; }); return { warned, hurt }; };
    expect(go(false)).toMatchObject({ hurt: true }); const d = go(true); expect(d.warned).toBeGreaterThan(0); expect(d.hurt).toBe(false);
  });
  it('Gale speeds the team, Stone hurts structures, Colossus empowers nearby minions', () => {
    const w = arena(), u = w.heroes[0]; run(w, 6); const v = w.speed(u), tw = w.structures.find((s) => s.team === 1 && s.st!.key === 'outer')!, base = w.damage(u, tw, 100, 'physical');
    w.damage(u, summon(w, 'gale'), 1e6, 'pure'); run(w, 6); expect(w.speed(u)).toBeCloseTo(v + u.stats.ms * 0.18, 1); w.damage(u, summon(w, 'stone'), 1e6, 'pure'); run(w, 0.1); expect(w.damage(u, tw, 100, 'physical')).toBeCloseTo(base * 1.25, 1);
    w.damage(u, summon(w, 'colossus'), 1e6, 'pure'); put(w, u, -20, -37); const m = spawnMinion(w, 'guard', 0, 'upper'); w.teleport(m, -18, -37); run(w, 0.6); expect(m.npc!.empowered).toBe(true); put(w, u, -67, 0); run(w, 0.6); expect(m.npc!.empowered).toBe(false); run(w, CATALYST_BUFF_TIME); expect(w.speed(u)).toBeCloseTo(v, 1);
  });
});
