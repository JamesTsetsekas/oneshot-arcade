import { BASES, KINDS, RARITIES, type Slot } from '../content/items';
import type { ClassId } from '../content/stats';
import type { Item } from './generate';

export interface Placed { item: Item; x: number; y: number }
export interface Grid { w: number; h: number; items: Placed[] }
export const newGrid = (w: number, h: number): Grid => ({ w, h, items: [] });
export const sizeOf = (it: Item): [number, number] => { const k = KINDS[BASES[it.base]!.kind]; return [k.w, k.h]; };

export function canPlace(g: Grid, it: Item, x: number, y: number, ignore?: string): boolean {
  const [w, h] = sizeOf(it);
  if (x < 0 || y < 0 || x + w > g.w || y + h > g.h) return false;
  for (const p of g.items) {
    if (p.item.uid === ignore) continue;
    const [pw, ph] = sizeOf(p.item);
    if (x < p.x + pw && p.x < x + w && y < p.y + ph && p.y < y + h) return false;
  }
  return true;
}
export function findSpot(g: Grid, it: Item): [number, number] | null {
  for (let x = 0; x < g.w; x++) for (let y = 0; y < g.h; y++) if (canPlace(g, it, x, y)) return [x, y];
  return null;
}
export function addItem(g: Grid, it: Item): boolean {
  const s = findSpot(g, it);
  if (!s) return false;
  g.items.push({ item: it, x: s[0], y: s[1] });
  return true;
}
export function removeItem(g: Grid, uid: string): Placed | null {
  const i = g.items.findIndex((p) => p.item.uid === uid);
  return i < 0 ? null : g.items.splice(i, 1)[0]!;
}
export const findItem = (g: Grid, uid: string) => g.items.find((p) => p.item.uid === uid)?.item ?? null;
/** Largest first, then rarity: deterministic and never loses an item. */
export function sortGrid(g: Grid): boolean {
  const old = g.items.map((p) => ({ ...p }));
  const list = g.items.map((p) => p.item).sort((a, b) => {
    const [aw, ah] = sizeOf(a), [bw, bh] = sizeOf(b);
    return bw * bh - aw * ah || RARITIES.indexOf(b.rarity) - RARITIES.indexOf(a.rarity) || a.base.localeCompare(b.base) || a.uid.localeCompare(b.uid);
  });
  g.items = [];
  for (const it of list) if (!addItem(g, it)) { g.items = old; return false; }
  return true;
}

export type Equipment = Partial<Record<Slot, Item>>;
export const isTwoHand = (it?: Item | null) => !!it && !!KINDS[BASES[it.base]!.kind].twoHand;
export function equipError(it: Item, cls: ClassId, level: number): string | null {
  const b = BASES[it.base]!, k = KINDS[b.kind];
  if (k.cls && k.cls !== cls) return 'Your vow does not know this weapon';
  if (b.lvl > level + 1) return `Requires level ${b.lvl - 1}`;
  return null;
}
export function slotFor(it: Item, eq: Equipment): Slot {
  const slots = KINDS[BASES[it.base]!.kind].slots;
  return slots.find((s) => !eq[s]) ?? slots[0]!;
}
/** Move an item from the grid onto the body; displaced gear returns to the grid or the action fails whole. */
export function equipFromGrid(g: Grid, eq: Equipment, uid: string, cls: ClassId, level: number, want?: Slot): string | null {
  const p = g.items.find((q) => q.item.uid === uid);
  if (!p) return 'Item not found';
  const err = equipError(p.item, cls, level);
  if (err) return err;
  const kind = KINDS[BASES[p.item.base]!.kind];
  const slot = want && kind.slots.includes(want) ? want : slotFor(p.item, eq);
  const displaced: Item[] = [];
  if (eq[slot]) displaced.push(eq[slot]!);
  let clearOff = false, clearMain = false;
  if (slot === 'main' && kind.twoHand && eq.off) { displaced.push(eq.off); clearOff = true; }
  if (slot === 'off' && isTwoHand(eq.main)) { displaced.push(eq.main!); clearMain = true; }
  const backup = g.items.map((q) => ({ ...q }));
  removeItem(g, uid);
  for (const [i, d] of displaced.entries()) {
    const ok = i === 0 && canPlace(g, d, p.x, p.y) ? (g.items.push({ item: d, x: p.x, y: p.y }), true) : addItem(g, d);
    if (!ok) { g.items = backup; return 'Not enough room to swap'; }
  }
  if (clearOff) delete eq.off;
  if (clearMain) delete eq.main;
  eq[slot] = p.item;
  return null;
}
