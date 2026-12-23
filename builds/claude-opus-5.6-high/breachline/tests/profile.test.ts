import { describe, expect, it } from 'vitest';
import { applyResult, CHALLENGES, levelFor, loadProfile, MAX_LEVEL, newProfile, ownedAt, STARTER_LOADOUTS, UNLOCKS, unlockLevel, xpToNext } from '../src/shared/profile';
import { DEFAULT_LOADOUTS, PERK_GROUPS, PERKS, validateLoadout } from '../src/shared/content/loadout';
import type { MatchResult } from '../src/shared/net/protocol';

const result = (id: string, kills = 12): MatchResult => ({ matchId: id, winner: 0, score: [75, 60], seconds: 420, players: [{ id: 3, name: 'You', team: 0, bot: false, score: 1500, kills, deaths: 8, assists: 5, bestStreak: 6, supportsDown: 1, supportUses: 2, weapons: { jackal: { shots: 200, hits: 60, kills, heads: 4, dmg: 1300.4 } } }] });
const extras = { adsKills: 5, equipmentHits: 1, zones: ['a', 'b'] };

describe('progression', () => {
  it('has a legal starter loadout in every slot and one choice in every category', () => { const own = ownedAt(1); for (const l of STARTER_LOADOUTS) expect(validateLoadout(l, own)).toEqual([]); for (const g of PERK_GROUPS) expect(Object.values(PERKS).some((p) => p.group === g && own.has(p.id))).toBe(true); });
  it('rejects locked gear until its level', () => { expect(validateLoadout(DEFAULT_LOADOUTS[4], ownedAt(1)).length).toBeGreaterThan(0); expect(validateLoadout(DEFAULT_LOADOUTS[4], ownedAt(MAX_LEVEL))).toEqual([]); for (const [l, id] of Object.entries(UNLOCKS)) { expect(ownedAt(Number(l) - 1).has(id)).toBe(false); expect(ownedAt(Number(l)).has(id)).toBe(true); expect(unlockLevel(id)).toBe(Number(l)); } });
  it('levels from 1 to 30 and stops', () => { expect(levelFor(0).level).toBe(1); expect(levelFor(xpToNext(1)).level).toBe(2); expect(levelFor(xpToNext(1) - 1).level).toBe(1); expect(levelFor(1e9).level).toBe(MAX_LEVEL); });
  it('applies a result once', () => { const p = newProfile(), a = applyResult(p, result('m1'), 3, extras), xp = p.xp; expect(a.xp).toBe(xp); expect(a.challenges).toEqual(['ads', 'assists', 'counter']); expect(a.after).toBeGreaterThan(1); expect(a.unlocked[0]).toBe(UNLOCKS[2]); const b = applyResult(p, result('m1'), 3, extras); expect(b.duplicate).toBe(true); expect(p.xp).toBe(xp); expect(p.stats.matches).toBe(1); });
  it('pays each challenge once and tracks districts as a set', () => { const p = newProfile(); applyResult(p, result('a'), 3, extras); const c = applyResult(p, result('b'), 3, { ...extras, zones: ['a', 'c', 'd', 'e'] }); expect(c.challenges).toEqual(['routes']); expect(p.challenges.ads).toBe(CHALLENGES.ads.goal); });
  it('survives a save and load', () => { const p = newProfile('Mira'); applyResult(p, result('m1'), 3, extras); p.selected = 2; p.finishes.jackal = 'tideglass'; expect(loadProfile(JSON.parse(JSON.stringify(p)))).toEqual(p); });
  it('repairs tampered or foreign data', () => {
    const p = newProfile(); const bad = JSON.parse(JSON.stringify(p)); bad.loadouts[0].primary = 'warden'; bad.loadouts[1].attachments = ['reflex', 'reflex', 'hax']; bad.loadouts[2].health = 500; bad.xp = -5; bad.selected = 99; bad.name = '<img src=x>'; bad.finishes = { jackal: 'blackout' }; bad.reticle = 'gold';
    const q = loadProfile(bad); for (const l of q.loadouts) expect(validateLoadout(l, ownedAt(1))).toEqual([]); expect(q.loadouts[2]).not.toHaveProperty('health'); expect(q.xp).toBe(0); expect(q.selected).toBe(4); expect(q.name).toBe('img srcx'); expect(q.finishes.jackal).toBeUndefined(); expect(q.reticle).toBe('ember'); for (const junk of [null, 5, 'x', [], { v: 99 }, { v: 2, stats: null }]) expect(loadProfile(junk).loadouts).toHaveLength(5);
  });
  it('migrates version 1 profiles', () => { const o = JSON.parse(JSON.stringify(newProfile('Old'))); o.v = 1; delete o.practice; o.xp = 5000; const q = loadProfile(o); expect(q.v).toBe(2); expect(q.xp).toBe(5000); expect(q.practice).toHaveLength(5); });
});
