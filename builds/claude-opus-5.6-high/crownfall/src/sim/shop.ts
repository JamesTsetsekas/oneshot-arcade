import { SELL_RATE } from '../content/constants';
import { INVENTORY_SLOTS, ITEMS, priceFor } from '../content/items';
import type { Unit } from './unit';
import type { World } from './world';

export function canShop(w: World, u: Unit): boolean { return !u.alive || w.atFountain(u); }
const snap = (u: Unit) => u.hero!.items.map((i) => (i ? { ...i } : null));

export function buy(w: World, u: Unit, id: string): string | null {
  const d = Object.hasOwn(ITEMS, id) ? ITEMS[id] : undefined, h = u.hero!; if (!d) return 'Unknown item';
  if (!canShop(w, u)) return 'Return to the fountain to shop';
  const { cost, consumed } = priceFor(id, h.items.map((i) => i?.id ?? null));
  if (h.gold < cost) return `Need ${Math.ceil(cost - h.gold)} more gold`;
  if (d.tier === 'boots' && h.items.some((i) => i && ITEMS[i.id].tier === 'boots')) return 'One pair of boots only';
  if (d.tier === 'completed' && h.items.some((i) => i?.id === id)) return 'Already owned';
  if (d.tier === 'starter' && h.items.some((i) => i && ITEMS[i.id].tier === 'starter')) return 'One starter item only';
  let slot = d.stack ? h.items.findIndex((i) => i?.id === id && i.n < d.stack!) : -1; const stacking = slot >= 0;
  if (!stacking) { slot = consumed.length ? Math.min(...consumed) : h.items.findIndex((i) => !i); if (slot < 0 || slot >= INVENTORY_SLOTS) return 'Inventory is full'; }
  const before = snap(u), gold = h.gold; h.gold -= cost;
  for (const c of consumed) h.items[c] = null;
  if (stacking) h.items[slot]!.n++; else { h.items[slot] = { id, n: 1 }; h.icd[slot] = 0; }
  h.undo.push({ gold, items: before, goldAfter: h.goldEarned }); if (h.undo.length > 12) h.undo.shift();
  w.refresh(u); w.emit({ e: 'shop', op: 'buy', id }, { hero: u.id }); return null;
}
export function sell(w: World, u: Unit, i: number): string | null {
  const h = u.hero!, it = h.items[i]; if (!it) return null; if (!canShop(w, u)) return 'Return to the fountain to sell';
  const before = snap(u), gold = h.gold, d = ITEMS[it.id]; h.gold += Math.floor(d.cost * SELL_RATE); if (it.n > 1) it.n--; else h.items[i] = null;
  h.undo.push({ gold, items: before, goldAfter: h.goldEarned }); w.refresh(u); w.emit({ e: 'shop', op: 'sell', id: d.id }, { hero: u.id }); return null;
}
/** Undo works until the hero leaves the fountain, uses an item, fights, or earns non-passive gold. */
export function canUndo(w: World, u: Unit): boolean { const h = u.hero!; const last = h.undo[h.undo.length - 1]; return !!last && canShop(w, u) && !w.inCombat(u) && h.goldEarned - last.goldAfter < 60; }
export function undo(w: World, u: Unit): string | null {
  if (!canUndo(w, u)) return 'Nothing to undo'; const h = u.hero!, l = h.undo.pop()!;
  h.gold = l.gold + (h.goldEarned - l.goldAfter); h.items = l.items; w.refresh(u); w.emit({ e: 'shop', op: 'undo', id: '' }, { hero: u.id }); return null;
}
