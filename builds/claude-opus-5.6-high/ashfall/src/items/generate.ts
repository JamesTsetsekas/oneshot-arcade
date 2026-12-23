import { Rng } from '../core/rng';
import { lerp } from '../core/math';
import { AFFIXES, AFFIX_EXCLUSIONS, AFFIX_LIST, BASES, BASE_LIST, GLYPHS, KINDS, RELICS, parseGlyph, type AffixDef, type BaseItem, type Rarity } from '../content/items';
import { addBag, type ClassId, type StatBag } from '../content/stats';

export interface RolledAffix { id: string; v: number; q: number }
export interface Item {
  uid: string; base: string; rarity: Rarity; ilvl: number; name: string; affixes: RolledAffix[];
  relic?: string; sockets: number; glyphs: string[]; dur: number; maxDur: number;
  identified: boolean; favorite?: boolean; rerolls: number; rerollIdx?: number;
}
export interface LootContext { rng: Rng; ilvl: number; cls: ClassId; magicFind: number; minRarity?: Rarity; pity?: { relic: number }; nextUid: () => string; forceRelic?: boolean; veteran?: boolean; needWeapon?: boolean }

export function affixAllowed(a: AffixDef, base: BaseItem, ilvl: number): boolean {
  const kind = KINDS[base.kind];
  if (a.minLvl > ilvl) return false;
  if (a.cls && kind.cls && a.cls !== kind.cls) return false;
  return a.kinds.includes(kind.group) || a.kinds.includes(base.kind);
}
function excluded(a: AffixDef, chosen: AffixDef[]): boolean {
  return chosen.some((c) => c.group === a.group || AFFIX_EXCLUSIONS.some(([x, y]) => (a.tags.includes(x) && c.tags.includes(y)) || (a.tags.includes(y) && c.tags.includes(x))));
}
export function affixRange(a: AffixDef, ilvl: number, rarity: Rarity): [number, number] {
  const t = Math.min(1, (ilvl - 1) / 19);
  const boost = rarity === 'inscribed' || rarity === 'relic' ? 0.15 : 0;
  const lo = lerp(a.lo[0], a.hi[0], t), hi = lerp(a.lo[1], a.hi[1], t);
  return [lo + (hi - lo) * boost, hi];
}
export function rollAffix(a: AffixDef, ilvl: number, rarity: Rarity, rng: Rng): RolledAffix {
  const [lo, hi] = affixRange(a, ilvl, rarity);
  const q = rng.next();
  const raw = lerp(lo, hi, q);
  return { id: a.id, v: hi < 4 && !Number.isInteger(a.lo[0]) ? Math.round(raw * 10) / 10 : Math.max(1, Math.round(raw)), q: Math.round(q * 100) / 100 };
}
/** Pick `n` affixes balancing prefixes and suffixes, honouring exclusions and class usability. */
export function rollAffixes(base: BaseItem, ilvl: number, rarity: Rarity, n: number, cls: ClassId, rng: Rng, already: AffixDef[] = []): RolledAffix[] {
  const chosen = [...already], out: RolledAffix[] = [];
  for (let i = 0; i < n; i++) {
    const pre = chosen.filter((c) => c.type === 'prefix').length, suf = chosen.length - pre;
    const want = pre > suf ? 'suffix' : suf > pre ? 'prefix' : rng.chance(0.5) ? 'prefix' : 'suffix';
    const ok = (a: AffixDef) => affixAllowed(a, base, ilvl) && !excluded(a, chosen) && !(a.cls && a.cls !== (KINDS[base.kind].cls ?? cls));
    let pool = AFFIX_LIST.filter((a) => a.type === want && ok(a));
    if (!pool.length) pool = AFFIX_LIST.filter(ok);
    if (!pool.length) break;
    const a = rng.weighted(pool, (x) => x.weight);
    chosen.push(a);
    out.push(rollAffix(a, ilvl, rarity, rng));
  }
  return out;
}

export function rollRarity(rng: Rng, mf: number, min: Rarity = 'worn', pity?: { relic: number }, veteran = false): Rarity {
  const m = 1 + mf / 100;
  const relic = (veteran ? 0.016 : 0.009) * m + (pity ? Math.min(0.12, pity.relic * 0.0012) : 0);
  const inscribed = (veteran ? 0.15 : 0.1) * m, tempered = 0.42 * m;
  const r = rng.next();
  const got: Rarity = r < relic ? 'relic' : r < relic + inscribed ? 'inscribed' : r < relic + inscribed + tempered ? 'tempered' : 'worn';
  const order: Rarity[] = ['worn', 'tempered', 'inscribed', 'relic'];
  return order.indexOf(got) < order.indexOf(min) ? min : got;
}

export function pickBase(rng: Rng, ilvl: number, cls: ClassId, needWeapon = false): BaseItem {
  // Class bias: mostly usable gear, with a sliver of off-class finds for an alternate character.
  const own = !rng.chance(0.08);
  const pool = BASE_LIST.filter((b) => b.lvl <= ilvl && b.lvl >= ilvl - 9 && (!KINDS[b.kind].cls || (KINDS[b.kind].cls === cls) === own));
  return rng.weighted(pool, (b) => {
    const g = KINDS[b.kind].group;
    return (g === 'weapon' ? (needWeapon ? 5.5 : 2.2) : g === 'offhand' ? 1.7 : g === 'jewel' ? 1.05 : 1.1) * (b.lvl >= ilvl - 4 ? 2 : 1);
  });
}

export function makeItem(base: BaseItem, rarity: Rarity, ilvl: number, cls: ClassId, rng: Rng, uid: string): Item {
  const n = rarity === 'worn' ? 0 : rarity === 'tempered' ? rng.int(1, 2) : rarity === 'inscribed' ? rng.int(3, 4) : rng.int(2, 3);
  const affixes = rollAffixes(base, ilvl, rarity, n, cls, rng);
  const maxDur = 40 + ilvl * 2;
  const kind = KINDS[base.kind];
  const sockets = kind.sockets && rng.chance(0.22) ? 1 : 0;
  return { uid, base: base.id, rarity, ilvl, name: nameItem(base, rarity, affixes, rng), affixes, sockets, glyphs: [], dur: maxDur, maxDur, identified: rarity === 'worn' || rarity === 'tempered', rerolls: 0 };
}
const EPITAPHS = ['Ash', 'Vesper', 'Cinder', 'Hollow', 'Grief', 'Toll', 'Pale', 'Slag', 'Orison', 'Bitter', 'Lantern', 'Marrow'];
const NOUNS: Record<string, string[]> = { weapon: ['Verdict', 'Psalm', 'Hunger', 'Edict', 'Song', 'Debt'], offhand: ['Refusal', 'Watch', 'Eaves', 'Keep'], armor: ['Shell', 'Vestment', 'Shroud', 'Hide', 'Vigil'], jewel: ['Omen', 'Whisper', 'Eye', 'Knot', 'Tear'] };
function nameItem(base: BaseItem, rarity: Rarity, affixes: RolledAffix[], rng: Rng): string {
  if (rarity === 'worn') return base.name;
  if (rarity === 'inscribed') return `${rng.pick(EPITAPHS)} ${rng.pick(NOUNS[KINDS[base.kind].group]!)}`;
  const p = affixes.map((a) => AFFIXES[a.id]!).find((a) => a.type === 'prefix'), s = affixes.map((a) => AFFIXES[a.id]!).find((a) => a.type === 'suffix');
  return `${p ? p.name + ' ' : ''}${base.name}${s ? ' ' + s.name : ''}`;
}
export function makeRelic(id: string, ilvl: number, cls: ClassId, rng: Rng, uid: string): Item {
  const r = RELICS[id]!, base = BASES[r.base]!;
  const it = makeItem(base, 'relic', Math.max(ilvl, base.lvl), cls, rng, uid);
  it.relic = id; it.name = r.name;
  return it;
}
export function generateItem(ctx: LootContext): Item {
  const { rng, cls } = ctx;
  const ilvl = Math.max(1, Math.min(22, ctx.ilvl));
  let rarity = ctx.forceRelic ? 'relic' : rollRarity(rng, ctx.magicFind, ctx.minRarity, ctx.pity, ctx.veteran);
  if (rarity === 'relic') {
    const pool = Object.values(RELICS).filter((r) => r.minLvl <= ilvl && (!r.cls || r.cls === cls));
    if (pool.length) { if (ctx.pity) ctx.pity.relic = 0; return makeRelic(rng.pick(pool).id, ilvl, cls, rng, ctx.nextUid()); }
    rarity = 'inscribed';
  }
  if (ctx.pity) ctx.pity.relic++;
  return makeItem(pickBase(rng, ilvl, cls, ctx.needWeapon), rarity, ilvl, cls, rng, ctx.nextUid());
}

/** Base numbers scale gently with item level so an old favourite base stays legible. */
const scale = (it: Item, b: BaseItem) => 1 + Math.max(0, it.ilvl - b.lvl) * 0.045;
export function weaponDamage(it: Item): [number, number] {
  const b = BASES[it.base]!; if (!b.dmg) return [2, 4];
  const s = scale(it, b) * (it.dur <= 0 ? 0.5 : 1);
  return [Math.round(b.dmg[0] * s), Math.round(b.dmg[1] * s)];
}
export function itemArmor(it: Item) { const b = BASES[it.base]!; return Math.round((b.armor ?? 0) * scale(it, b) * (it.dur <= 0 ? 0.5 : 1)); }
export function glyphStat(kind: BaseItem['kind'], key: string): [keyof StatBag, number] {
  const [t, tier] = parseGlyph(key), g = GLYPHS[t], grp = KINDS[kind].group;
  return grp === 'weapon' ? [g.weapon, g.w[tier]!] : grp === 'jewel' ? [g.jewel, g.j[tier]!] : [g.armor, g.a[tier]!];
}
/** Full stat contribution of one item. Unidentified items only grant their base. */
export function itemStats(it: Item): StatBag {
  const b = BASES[it.base]!, bag: StatBag = {};
  addBag(bag, b.implicit);
  const arm = itemArmor(it); if (arm) bag.armor = (bag.armor ?? 0) + arm;
  if (b.block) bag.block = (bag.block ?? 0) + b.block;
  if (it.identified) {
    if (it.relic) addBag(bag, RELICS[it.relic]!.fixed);
    for (const a of it.affixes) { const d = AFFIXES[a.id]!; bag[d.stat] = (bag[d.stat] ?? 0) + a.v; }
  }
  for (const g of it.glyphs) { const [s, v] = glyphStat(b.kind, g); bag[s] = (bag[s] ?? 0) + v; }
  return bag;
}
export function itemValue(it: Item): number {
  const r = { worn: 1, tempered: 2.2, inscribed: 4.5, relic: 12 }[it.rarity];
  return Math.round((4 + it.ilvl * 2.2) * r);
}
