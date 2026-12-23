import { describe, expect, it } from 'vitest';
import { Rng } from '../src/core/rng';
import { AFFIXES, AFFIX_EXCLUSIONS, BASES, KINDS, RARITIES, RELICS } from '../src/content/items';
import { affixAllowed, affixRange, generateItem, itemStats, itemValue, makeItem, makeRelic, rollRarity, weaponDamage, type Item } from '../src/items/generate';
import { addItem, canPlace, equipFromGrid, newGrid, sizeOf, sortGrid, type Equipment } from '../src/items/inventory';
import { addSocket, combineGlyph, maxSockets, rerollAffix, rerollCost, salvageBlock, socketGlyph, type Wallet } from '../src/items/crafting';

let n = 0; const uid = () => `t${n++}`; const gen = (rng: Rng, ilvl = 10, cls: 'cinder' | 'veil' = 'cinder') => generateItem({ rng, ilvl, cls, magicFind: 50, nextUid: uid });
const base = (kind: string) => Object.values(BASES).find((b) => b.kind === kind)!;
const legal = (it: Item) => { const b = BASES[it.base]!; for (const a of it.affixes) { const d = AFFIXES[a.id]!, [lo, hi] = affixRange(d, it.ilvl, it.rarity); expect(affixAllowed(d, b, it.ilvl), `${a.id} on ${it.base}`).toBe(true); expect(a.v).toBeGreaterThanOrEqual(Math.floor(lo * 10) / 10 - 0.5); expect(a.v).toBeLessThanOrEqual(hi + 0.5); } expect(new Set(it.affixes.map((a) => a.id)).size).toBe(it.affixes.length); };
describe('loot', () => {
  it('only rolls legal affixes, in range, never twice, across 3000 items', () => { const r = new Rng(1); for (let i = 0; i < 3000; i++) { const it = gen(r, 1 + (i % 20), i % 2 ? 'veil' : 'cinder'); legal(it); expect(itemValue(it)).toBeGreaterThan(0); } });
  it('never pairs excluded affix families', () => { const r = new Rng(9); for (let i = 0; i < 1500; i++) { const it = gen(r, 18), tags = it.affixes.flatMap((a) => (AFFIXES[a.id] as { tags?: string[] }).tags ?? []); for (const [a, b] of AFFIX_EXCLUSIONS) expect(tags.includes(a) && tags.includes(b)).toBe(false); } });
  it('is reproducible from the seed', () => { const a = new Rng(77), b = new Rng(77), k = (i: Item) => JSON.stringify({ ...i, uid: 0 }); for (let i = 0; i < 50; i++) expect(k(gen(a))).toBe(k(gen(b))); });
  it('drops rarer items less often and magic find shifts the odds', () => { const count = (mf: number) => { const r = new Rng(4), c = { worn: 0, tempered: 0, inscribed: 0, relic: 0 }; for (let i = 0; i < 20000; i++) c[rollRarity(r, mf)]++; return c; }; const a = count(0), b = count(200); expect(a.worn + a.tempered).toBeGreaterThan(a.inscribed); expect(a.inscribed).toBeGreaterThan(a.relic); expect(b.inscribed + b.relic).toBeGreaterThan(a.inscribed + a.relic); expect(RARITIES.every((q) => a[q] > 0)).toBe(true); });
  it('relics carry their fixed power', () => { for (const r of Object.values(RELICS)) { const it = makeRelic(r.id, 14, r.cls ?? 'cinder', new Rng(3), uid()); expect(it.relic).toBe(r.id); it.identified = true; const s = itemStats(it); for (const [k, v] of Object.entries(r.fixed)) expect((s as Record<string, number>)[k], r.id).toBeGreaterThanOrEqual(v as number > 0 ? (v as number) - 0.01 : -999); } });
  it('higher item level means harder hits', () => { const m = base('mace'), a = makeItem(m, 'worn', 2, 'cinder', new Rng(1), uid()), b = makeItem(m, 'worn', 14, 'cinder', new Rng(1), uid()); expect(weaponDamage(b)[1]).toBeGreaterThan(weaponDamage(a)[1]); });
});
describe('inventory', () => {
  it('never overlaps or overflows, and sorting loses nothing', () => {
    const g = newGrid(10, 6), r = new Rng(8); for (let i = 0; i < 40; i++) addItem(g, gen(r)); const ids = g.items.map((p) => p.item.uid).sort();
    const check = () => { const seen = new Set<string>(); for (const p of g.items) { const [w, h] = sizeOf(p.item); for (let x = p.x; x < p.x + w; x++) for (let y = p.y; y < p.y + h; y++) { const k = `${x},${y}`; expect(x < 10 && y < 6 && !seen.has(k)).toBe(true); seen.add(k); } } }; check(); sortGrid(g); check(); expect(g.items.map((p) => p.item.uid).sort()).toEqual(ids);
  });
  it('rejects placement outside the grid', () => { const g = newGrid(4, 4), it = makeItem(base('maul'), 'worn', 1, 'cinder', new Rng(1), uid()); expect(canPlace(g, it, -1, 0)).toBe(false); expect(canPlace(g, it, 3, 3)).toBe(false); expect(canPlace(g, it, 0, 0)).toBe(true); });
  it('a two-handed weapon frees the off hand into the pack, and refuses when there is no room', () => {
    const maul = makeItem(base('maul'), 'worn', 1, 'cinder', new Rng(1), uid()), shield = makeItem(base('shield'), 'worn', 1, 'cinder', new Rng(1), uid()), mace = makeItem(base('mace'), 'worn', 1, 'cinder', new Rng(1), uid());
    const g = newGrid(10, 6), eq: Equipment = { main: mace, off: shield }; addItem(g, maul); expect(equipFromGrid(g, eq, maul.uid, 'cinder', 5)).toBeNull(); expect(eq.main?.uid).toBe(maul.uid); expect(eq.off).toBeUndefined(); expect(g.items.map((p) => p.item.uid).sort()).toEqual([mace.uid, shield.uid].sort());
    const [w, h] = sizeOf(maul), tiny = newGrid(w, h), eq2: Equipment = { main: mace, off: shield }; addItem(tiny, maul); const err = equipFromGrid(tiny, eq2, maul.uid, 'cinder', 5); expect(err).not.toBeNull(); expect(eq2.main?.uid).toBe(mace.uid); expect(eq2.off?.uid).toBe(shield.uid); expect(tiny.items).toHaveLength(1);
  });
  it('refuses gear for the other class', () => { const bow = makeItem(base('bow'), 'worn', 1, 'veil', new Rng(1), uid()), g = newGrid(10, 6), eq: Equipment = {}; addItem(g, bow); expect(equipFromGrid(g, eq, bow.uid, 'cinder', 20)).not.toBeNull(); expect(eq.main).toBeUndefined(); });
});
describe('crafting', () => {
  const rich = (): Wallet => ({ gold: 1e6, dust: 1e5, glyphs: { 'ember:0': 6 } });
  const three = () => { const r = new Rng(21); for (;;) { const it = makeItem(base('chest'), 'inscribed', 10, 'cinder', r, uid()); it.identified = true; if (it.affixes.length >= 3) return it; } };
  it('reworking locks to one line, costs more each time and stays legal', () => { const it = three(), w = rich(), r = new Rng(2); let last = rerollCost(it).gold; for (let i = 0; i < 6; i++) { expect(rerollAffix(it, 1, w, 'cinder', r)).toBeNull(); legal(it); expect(rerollCost(it).gold).toBeGreaterThan(last); last = rerollCost(it).gold; } const before = JSON.stringify(it.affixes); expect(rerollAffix(it, 0, w, 'cinder', r)).not.toBeNull(); expect(JSON.stringify(it.affixes)).toBe(before); });
  it('charges nothing when it refuses', () => { const it = three(), w: Wallet = { gold: 0, dust: 0, glyphs: {} }; expect(rerollAffix(it, 0, w, 'cinder', new Rng(1))).not.toBeNull(); expect(addSocket(it, w)).not.toBeNull(); expect(w).toEqual({ gold: 0, dust: 0, glyphs: {} }); });
  it('sockets up to the limit, then takes glyphs that change stats', () => { const it = three(), w = rich(); it.sockets = 0; const max = maxSockets(it); for (let i = 0; i < max; i++) expect(addSocket(it, w)).toBeNull(); expect(addSocket(it, w)).not.toBeNull(); const a = JSON.stringify(itemStats(it)); expect(socketGlyph(it, 'ember:0', w)).toBeNull(); expect(JSON.stringify(itemStats(it))).not.toBe(a); expect(w.glyphs['ember:0']).toBe(5); });
  it('fuses three glyphs into one better', () => { const w = rich(); expect(combineGlyph('ember:0', w)).toBeNull(); expect(w.glyphs['ember:0']).toBe(3); expect(w.glyphs['ember:1']).toBe(1); });
  it('protects favorites and asks before destroying good items', () => { const it = three(); expect(salvageBlock(it)).toBe('confirm'); it.favorite = true; expect(salvageBlock(it)).toBe('favorite'); });
  it('every item kind has a legal size', () => { for (const k of Object.values(KINDS)) expect(k.w * k.h).toBeGreaterThan(0); });
});
