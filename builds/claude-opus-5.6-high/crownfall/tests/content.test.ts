import { describe, expect, it } from 'vitest';
import { HERO_IDS, HEROES, SLOTS, TALENT_IDS, abilityText, maxRank, rankCap } from '../src/content/heroes';
import { ITEM_LIST, ITEMS, priceFor } from '../src/content/items';
import { BRUSHES, CAMPS, FOUNTAINS, OBJECTIVES, STRUCTURES, lanePath } from '../src/content/map';
import { BOT_TALENTS, draftTeam, makeConfig } from '../src/sim/setup';
import { Rng } from '../src/sim/rng';
import { Nav, pathLength } from '../src/sim/nav';
import { merge, DEFAULTS, levelOf } from '../src/client/store';
import { abilityIcon, itemIcon, talentIcon, uiIcon } from '../src/client/ui/icons';

describe('content', () => {
  it('ships 32 items in the promised tiers', () => { const n = (t: string) => ITEM_LIST.filter((i) => i.tier === t).length; expect(ITEM_LIST.length).toBe(32); expect([n('starter'), n('component'), n('completed'), n('boots'), n('consumable')]).toEqual([6, 10, 12, 2, 2]); expect(new Set(ITEM_LIST.map((i) => i.name)).size).toBe(32); });
  it('recipes are shallow, valid and never cost less than their parts', () => { for (const i of ITEM_LIST) for (const c of i.from ?? []) { expect(ITEMS[c].tier).toBe('component'); expect(i.cost).toBeGreaterThan(i.from!.reduce((a, q) => a + ITEMS[q].cost, 0)); } expect(priceFor('kilnheart_plate', ['heartwood_knot', null]).cost).toBe(ITEMS.kilnheart_plate.cost - ITEMS.heartwood_knot.cost); });
  it('every completed item appears in at least two builds', () => { const all = HERO_IDS.flatMap((h) => HEROES[h].builds.flatMap((b) => b.items)); for (const i of ITEM_LIST.filter((q) => q.tier === 'completed')) expect(all.filter((q) => q === i.id).length, i.name).toBeGreaterThanOrEqual(2); });
  it('six heroes, two builds, legal skill orders, filled tooltips', () => { expect(HERO_IDS.length).toBe(6); for (const h of HERO_IDS) { const H = HEROES[h]; expect(H.builds.length).toBeGreaterThanOrEqual(2); expect(new Set(H.builds.map((b) => b.items.join())).size).toBe(H.builds.length); const r = { Q: 0, W: 0, E: 0, R: 0 }; H.skillOrder.forEach((s, i) => { r[s]++; expect(r[s]).toBeLessThanOrEqual(rankCap(s, i + 1)); expect(r[s]).toBeLessThanOrEqual(maxRank(s)); }); expect(H.skillOrder.length).toBe(12); for (const s of SLOTS) for (let k = 1; k <= maxRank(s); k++) expect(abilityText(H.abilities[s], k, 100, 100)).not.toMatch(/[{}]|NaN|undefined/); expect(H.abilities.R.response).toBeTruthy(); } expect(TALENT_IDS.length).toBe(6); });
  it('every icon key has its own drawing', () => { const g = uiIcon('generic'); const body = (s: string) => decodeURIComponent(s).split('<g ')[1]; for (const i of ITEM_LIST) expect(body(itemIcon(i.id)), i.id).not.toBe(body(g)); for (const h of HERO_IDS) for (const s of ['P', ...SLOTS] as const) expect(body(abilityIcon(h, s)).replace(/#\w{6}/g, ''), h + s).not.toBe(body(g).replace(/#\w{6}/g, '')); for (const t of TALENT_IDS) expect(body(talentIcon(t)).length).toBeGreaterThan(40); });
  it('drafts have no duplicate heroes per team and cover every route', () => { for (let s = 1; s < 60; s++) { const c = makeConfig({ seed: s, hero: HERO_IDS[s % 6] }); for (const t of [0, 1]) { const q = c.seats.filter((x) => x.team === t); expect(new Set(q.map((x) => x.hero)).size).toBe(3); expect(new Set(q.map((x) => x.route)).size).toBe(3); } } expect(draftTeam(new Rng(3)).length).toBe(3); for (const h of HERO_IDS) expect(new Set(BOT_TALENTS[h]).size).toBe(2); });
});
describe('map', () => {
  const nav = new Nav(); const len = (a: { x: number; z: number }, b: { x: number; z: number }) => pathLength(a.x, a.z, nav.findPath(a.x, a.z, b.x, b.z));
  it('has the full structure set and mirrored value for both teams', () => { for (const t of [0, 1]) { const s = STRUCTURES.filter((q) => q.team === t); expect(s.filter((q) => q.type === 'tower').length).toBe(6); expect(s.filter((q) => q.type === 'seal').length).toBe(2); expect(s.filter((q) => q.type === 'core').length).toBe(2); expect(s.filter((q) => q.type === 'engine').length).toBe(1); expect(CAMPS.filter((c) => c.side === t && c.buff).length).toBe(2); expect(CAMPS.filter((c) => c.side === t && !c.buff).length).toBe(4); } });
  it('route lengths agree between teams within 3%', () => { for (const o of Object.values(OBJECTIVES)) { const a = len(FOUNTAINS[0], o), b = len(FOUNTAINS[1], o); expect(Math.abs(a - b) / a).toBeLessThan(0.03); } for (const l of ['upper', 'lower'] as const) { const T = [0, 1].map((t) => STRUCTURES.find((s) => s.team === t && s.tier === 'outer' && s.lane === l)!); const a = len(FOUNTAINS[0], { x: T[0].x - 2, z: T[0].z }), b = len(FOUNTAINS[1], { x: T[1].x + 2, z: T[1].z }); expect(Math.abs(a - b) / a).toBeLessThan(0.03); expect(a / 3.6).toBeGreaterThan(15); expect(a / 3.6).toBeLessThan(23); } });
  it('lanes, camps, brush and objectives all stand on walkable ground', () => { for (const l of ['upper', 'lower'] as const) for (const p of lanePath(l, 0)) expect(nav.clearance(p.x, p.z)).toBeGreaterThan(0.5); for (const c of [...CAMPS, ...Object.values(OBJECTIVES), ...BRUSHES]) expect(nav.clearance(c.x, c.z), JSON.stringify(c)).toBeGreaterThan(0.3); });
});
describe('saved data', () => {
  it('ignores wrong types and unknown keys', () => { const s = merge(DEFAULTS, { quality: 'ultra', shake: 0.2, keys: { Q: 'KeyZ', W: 7 }, junk: 1, audio: null }); expect(s.quality).toBe(1); expect(s.shake).toBe(0.2); expect(s.keys.Q).toBe('KeyZ'); expect(s.keys.W).toBe('KeyW'); expect(s.audio.master).toBe(0.8); expect('junk' in s).toBe(false); expect(merge(DEFAULTS, 'x')).toEqual(DEFAULTS); });
  it('levels never go backwards', () => { let p = 0; for (let x = 0; x < 9000; x += 50) { const l = levelOf(x).level; expect(l).toBeGreaterThanOrEqual(p); p = l; } });
  it('default keys do not collide', () => { const v = Object.values(DEFAULTS.keys); expect(new Set(v).size).toBe(v.length); });
});
