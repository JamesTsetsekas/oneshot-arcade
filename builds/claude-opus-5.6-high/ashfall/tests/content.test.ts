import { describe, expect, it } from 'vitest';
import { z } from 'zod';
import { AFFIX_LIST, BASE_LIST, GLYPHS, KINDS, RELICS, BASES } from '../src/content/items';
import { ELITE_MODS, ENEMIES, NORMAL_ENEMIES } from '../src/content/enemies';
import { PASSIVES, SKILLS, describeSkill, passivesOf, skillsOf } from '../src/content/skills';
import { CLASSES, STATS } from '../src/content/stats';
import { DEFAULT_BINDS, LEFT_BINDS, cleanSettings, defaultSettings } from '../src/app/settings';

const stat = z.string().refine((s) => s in STATS, 'unknown stat'), bag = z.record(stat, z.number().finite());
describe('content schema', () => {
  it('item bases, affixes, relics and glyphs refer to real things', () => {
    const base = z.object({ id: z.string().min(1), kind: z.string().refine((k) => k in KINDS), name: z.string().min(2), lvl: z.number().int().min(1).max(20), implicit: bag });
    for (const b of BASE_LIST) base.parse(b);
    expect(new Set(BASE_LIST.map((b) => b.id)).size).toBe(BASE_LIST.length);
    const affix = z.object({ id: z.string(), stat, minLvl: z.number().min(1), kinds: z.array(z.string()).min(1) }); for (const a of AFFIX_LIST) affix.parse(a);
    for (const r of Object.values(RELICS)) { expect(BASES[r.base], r.id).toBeDefined(); bag.parse(r.fixed); expect(r.text.length).toBeGreaterThan(10); }
    for (const g of Object.values(GLYPHS)) { for (const s of [g.weapon, g.armor, g.jewel]) stat.parse(s); expect([g.w, g.a, g.j].every((q) => q.length === 3 && q[2]! > q[0]!)).toBe(true); }
  });
  it('ships at least the breadth the slice promises', () => {
    expect(BASE_LIST.length).toBeGreaterThanOrEqual(80); expect(AFFIX_LIST.length).toBeGreaterThanOrEqual(45); expect(Object.keys(RELICS)).toHaveLength(8); expect(Object.keys(CLASSES)).toHaveLength(2); expect(NORMAL_ENEMIES).toHaveLength(10); expect(Object.keys(ELITE_MODS)).toHaveLength(6); expect(Object.values(ENEMIES).filter((e) => e.role === 'boss')).toHaveLength(2);
    for (const c of ['cinder', 'veil'] as const) { expect(skillsOf(c).length).toBeGreaterThanOrEqual(7); expect(passivesOf(c).length).toBeGreaterThanOrEqual(8); expect(passivesOf(c).filter((p) => p.capstone)).toHaveLength(2); }
  });
  it('every skill and passive describes itself at every rank', () => {
    for (const s of Object.values(SKILLS)) for (let r = 1; r <= s.maxRank; r++) { const d = describeSkill(s, r); expect(d.length, s.id).toBeGreaterThan(0); expect(d.join(' ')).not.toMatch(/undefined|NaN/); }
    for (const p of Object.values(PASSIVES)) if (p.mods) bag.parse(p.mods);
  });
  it('enemy attacks telegraph for long enough to react to', () => {
    for (const id of NORMAL_ENEMIES) for (const a of ENEMIES[id]!.attacks) expect(a.windup, `${id} ${a.name}`).toBeGreaterThanOrEqual(250);
  });
});
describe('settings', () => {
  it('replaces damaged values with defaults and keeps good ones', () => {
    const d = defaultSettings(); expect(cleanSettings(null)).toEqual(d); expect(cleanSettings({ quality: 'potato', shake: 'x', master: 99 }).quality).toBe(d.quality);
    const c = cleanSettings({ quality: 'low', gore: false, binds: { skill0: 'KeyZ' } }); expect(c.quality).toBe('low'); expect(c.gore).toBe(false); expect(c.binds.skill0).toBe('KeyZ'); expect(c.binds.skill1).toBe(DEFAULT_BINDS.skill1);
  });
  it('has no key bound twice in either preset', () => { for (const b of [DEFAULT_BINDS, LEFT_BINDS]) expect(new Set(Object.values(b)).size).toBe(Object.values(b).length); });
});
