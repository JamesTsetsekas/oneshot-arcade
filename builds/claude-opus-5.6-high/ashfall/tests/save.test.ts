import 'fake-indexeddb/auto';
import { describe, expect, it } from 'vitest';
import { SAVE_VERSION, SaveRepo, checksum, idbStore, memoryStore, open, seal, type Envelope } from '../src/persistence/save';
import { createCharacter } from '../src/progression/character';

const mk = (name = 'Isolde') => { const c = createCharacter(name, 'veil', 1, 0, 99, 123); c.level = 7; c.gold = 321; c.quests.main = 3; return c; };
const old = (v: number, strip: string[]): Envelope => { const r = JSON.parse(JSON.stringify(mk())) as Record<string, unknown>; for (const k of strip) delete r[k]; const body = JSON.stringify(r); return { v, at: 1, sum: checksum(body), body }; };
describe('saves', () => {
  it('round-trips a character exactly', () => { const c = mk(); expect(open(structuredClone(seal(c, 5)))).toEqual(c); });
  it('rejects edited, torn, foreign and future data', () => { const e = seal(mk(), 5); expect(() => open({ ...e, body: e.body.replace('321', '999') })).toThrow(/checksum/); expect(() => open({ ...e, body: e.body.slice(0, 50) })).toThrow(); expect(() => open({ hello: 1 })).toThrow(); expect(() => open({ ...e, v: SAVE_VERSION + 1 })).toThrow(/newer/); });
  it('migrates versions 1 and 2', () => { const a = open(old(1, ['dust', 'glyphs', 'loadouts', 'huntUnlocked', 'bossTimes', 'echo', 'vendorSeed'])); expect(a.gold).toBe(321); expect(a.dust).toBe(0); expect(a.glyphs).toEqual({}); expect(a.echo).toBeNull(); const b = open(old(2, ['huntUnlocked', 'bossTimes', 'vendorSeed'])); expect(b.bossTimes).toEqual({}); expect(b.level).toBe(7); });
  it('fills fields a save is missing', () => { const c = open(old(3, ['stash', 'belt', 'stats'])); expect(c.stash.items).toEqual([]); expect(c.belt).toHaveLength(4); expect(c.stats.kills).toBe(0); });
  it('falls back to the backup when the newest copy is damaged', async () => {
    const st = memoryStore(); let t = 1; const r = new SaveRepo(st, () => t++), c = mk(); await r.save(c); c.gold = 500; await r.save(c); const e = (await st.get(`c:${c.id}`)) as Envelope; await st.commit({ [`c:${c.id}`]: { ...e, sum: 'bad' } });
    const l = await r.list(); expect(l.slots).toHaveLength(1); expect(l.slots[0]!.recovered).toBe(true); expect(l.slots[0]!.char.gold).toBe(321); c.gold = 600; await r.save(c); expect((await r.list()).slots[0]!.recovered).toBe(false);
  });
  it('reports a save when both copies are damaged, without hiding the others', async () => { const st = memoryStore(), r = new SaveRepo(st), a = mk('Good'); await r.save(a); await st.commit({ 'c:zz': { v: 3, at: 1, sum: 'x', body: '{}' }, 'b:zz': 7 }); const l = await r.list(); expect(l.slots.map((s) => s.char.name)).toEqual(['Good']); expect(l.broken.map((b) => b.id)).toEqual(['zz']); });
  it('works against IndexedDB, survives reopening, and deletes', async () => { const a = new SaveRepo(await idbStore('t1')), c = mk(); await a.save(c); await a.putSettings({ quality: 'low' }); const b = new SaveRepo(await idbStore('t1')); expect((await b.list()).slots[0]!.char.gold).toBe(321); expect(await b.getSettings()).toEqual({ quality: 'low' }); await b.remove(c.id); expect((await b.list()).slots).toHaveLength(0); });
  it('writes in order and snapshots at call time', async () => { const r = new SaveRepo(memoryStore()), c = mk(); c.gold = 1; const p = r.save(c); c.gold = 2; void r.save(c); c.gold = 3; await p; expect((await r.list()).slots[0]!.char.gold).toBe(2); });
  it('surfaces a failed write', async () => { const st = memoryStore(); st.commit = async () => { throw new Error('quota'); }; const r = new SaveRepo(st); await r.save(mk()); expect(r.lastError).toBe('quota'); });
});
