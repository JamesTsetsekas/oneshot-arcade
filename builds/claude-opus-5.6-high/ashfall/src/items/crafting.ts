import { AFFIXES, BASES, GLYPH_TIERS, KINDS, parseGlyph, glyphKey } from '../content/items';
import type { ClassId } from '../content/stats';
import type { Rng } from '../core/rng';
import { rollAffixes, type Item } from './generate';

export interface Wallet { gold: number; dust: number; glyphs: Record<string, number> }
export interface Cost { gold: number; dust: number }
export const canPay = (w: Wallet, c: Cost) => w.gold >= c.gold && w.dust >= c.dust;
export const pay = (w: Wallet, c: Cost) => { w.gold -= c.gold; w.dust -= c.dust; };

export const salvageYield = (it: Item) => Math.round({ worn: 1, tempered: 3, inscribed: 9, relic: 30 }[it.rarity] * (1 + it.ilvl * 0.12));
export const identifyCost = (it: Item, rescued: boolean): Cost => ({ gold: Math.round((10 + it.ilvl * 3) * (rescued ? 1 : 2.5)), dust: 0 });
export const rerollCost = (it: Item): Cost => ({ gold: Math.round((20 + it.ilvl * 6) * Math.pow(1.6, it.rerolls)), dust: Math.round((3 + it.ilvl * 0.6) * Math.pow(1.45, it.rerolls)) });
export const socketCost = (it: Item): Cost => ({ gold: 60 + it.ilvl * 12, dust: 10 + it.ilvl * 2 });
export const repairCost = (it: Item): Cost => ({ gold: Math.ceil((1 - it.dur / it.maxDur) * (12 + it.ilvl * 4)), dust: 0 });

export function maxSockets(it: Item) { return KINDS[BASES[it.base]!.kind].sockets; }
/** Destruction rules live here, not in the UI. */
export function salvageBlock(it: Item): 'favorite' | 'confirm' | null {
  if (it.favorite) return 'favorite';
  return it.rarity === 'relic' || it.rarity === 'inscribed' ? 'confirm' : null;
}
/** Once an affix is chosen for rerolling, only that line may be rerolled again. */
export function rerollAffix(it: Item, idx: number, w: Wallet, cls: ClassId, rng: Rng): string | null {
  if (!it.identified) return 'Identify it first';
  if (!it.affixes[idx]) return 'No such affix';
  if (it.rerollIdx !== undefined && it.rerollIdx !== idx) return 'Another affix on this item is already being reworked';
  const cost = rerollCost(it);
  if (!canPay(w, cost)) return 'Not enough gold or dust';
  const others = it.affixes.filter((_, i) => i !== idx).map((a) => AFFIXES[a.id]!);
  const [next] = rollAffixes(BASES[it.base]!, it.ilvl, it.rarity, 1, cls, rng, others);
  if (!next) return 'Nothing else can be written here';
  pay(w, cost);
  it.affixes[idx] = next; it.rerolls++; it.rerollIdx = idx;
  return null;
}
export function addSocket(it: Item, w: Wallet): string | null {
  if (it.sockets >= maxSockets(it)) return 'This item can hold no more sockets';
  const c = socketCost(it);
  if (!canPay(w, c)) return 'Not enough gold or dust';
  pay(w, c); it.sockets++;
  return null;
}
export function socketGlyph(it: Item, key: string, w: Wallet): string | null {
  if (it.glyphs.length >= it.sockets) return 'No empty socket';
  if (!w.glyphs[key]) return 'You do not have that glyph';
  w.glyphs[key]!--; it.glyphs.push(key);
  return null;
}
export function combineGlyph(key: string, w: Wallet): string | null {
  const [t, tier] = parseGlyph(key);
  if (tier >= GLYPH_TIERS.length - 1) return 'Already at its greatest';
  if ((w.glyphs[key] ?? 0) < 3) return 'Three are needed';
  w.glyphs[key]! -= 3;
  const up = glyphKey(t, tier + 1);
  w.glyphs[up] = (w.glyphs[up] ?? 0) + 1;
  return null;
}
