import { Rng } from '../core/rng';
import { enemyXp } from '../content/enemies';
import { GLYPHS, POTION_ORDER, RARITIES, glyphKey, type GlyphType, type PotionId, type Rarity } from '../content/items';
import { generateItem } from '../items/generate';
import { grantXp, nextUid } from '../progression/character';
import { hitEnemy } from './combat';
import type { Actor, Pickup } from './types';
import type { World } from './world';

/** Loot is seeded from character seed + a monotonic counter, so identical kill orders give identical drops. */
export const lootRng = (w: World) => new Rng((w.char.seed ^ Math.imul(++w.char.lootCounter, 2654435761)) >>> 0);

export function dropPickup(w: World, p: Omit<Pickup, 'id' | 't' | 'ox' | 'oz'>, spread = 1.3) {
  const a = w.rng.range(0, 6.28), r = w.rng.range(0.3, spread);
  let x = p.x + Math.cos(a) * r, z = p.z + Math.sin(a) * r;
  if (!w.nav.walkable(x, z)) { const c = w.nav.compNear(w.player.x, w.player.z), q = w.nav.nearest(x, z, c, 4); if (q) { x = q.x; z = q.z; } else { x = p.x; z = p.z; } }
  w.pickups.push({ ...p, id: w.newId(), ox: p.x, oz: p.z, x, z, t: 0 });
}
export function dropItem(w: World, x: number, z: number, o: { min?: Rarity; ilvl: number; forceRelic?: boolean }, rng = lootRng(w)) {
  const item = generateItem({ rng, ilvl: o.ilvl, cls: w.char.cls, magicFind: w.d.bag.magicFind ?? 0, ...(o.min ? { minRarity: o.min } : {}), pity: w.char.pity, needWeapon: (w.char.equipment.main?.ilvl ?? 0) < o.ilvl - 2, nextUid: () => nextUid(w.char), veteran: w.veteran, ...(o.forceRelic ? { forceRelic: true } : {}) });
  dropPickup(w, { kind: 'item', x, z, amount: 1, item }, 1.8);
  w.emit({ e: 'loot', x, z, rarity: item.rarity });
  return item;
}
const goldFor = (w: World, lvl: number, rng: Rng) => Math.round((3 + lvl * 1.7) * rng.range(0.7, 1.5) * (1 + (w.d.bag.goldFind ?? 0) / 100));
export function dropGlyph(w: World, x: number, z: number, rng: Rng, lvl: number) {
  const t = rng.pick(Object.keys(GLYPHS) as GlyphType[]);
  dropPickup(w, { kind: 'glyph', x, z, amount: 1, key: glyphKey(t, lvl > 14 && rng.chance(0.3) ? 1 : 0) });
}
export function dropPotion(w: World, x: number, z: number, rng: Rng) {
  const k: PotionId = rng.weighted(POTION_ORDER, (p) => ({ health: 6, focus: 3, cleanse: 1, tonic: 1 })[p]);
  dropPickup(w, { kind: 'potion', x, z, amount: 1, key: k });
}

export function onEnemyKilled(w: World, t: Actor) {
  const c = w.char, d = w.d, rng = lootRng(w), lvl = t.level, def = t.def!;
  if (d.bag.lifeOnKill) w.heal(d.bag.lifeOnKill);
  if (d.bag.focusOnKill) w.addFocus(d.bag.focusOnKill);
  if (d.powers.has('ninthToll') && !w.bursting && w.rng.chance(0.35)) {
    w.bursting = true; w.emit({ e: 'blast', x: t.x, z: t.z, r: 2.8, type: 'ember', look: 'burst' });
    for (const e of w.enemiesNear(t.x, t.z, 2.8)) hitEnemy(w, e, 1.5, 'ember', 'ninthToll', { tags: ['area'], burn: 50 }, t.x, t.z);
    w.bursting = false;
  }
  if (w.practice || t.noReward) return;
  if (t.def!.role === 'object') return;
  c.stats.kills++; if (t.elite || t.boss) c.stats.elites++;
  // Over-levelled kills are worth less, so farming moves the player forward.
  const gap = c.level - lvl, falloff = gap > 2 ? Math.max(0.15, 1 - (gap - 2) * 0.18) : 1;
  w.gainXp(enemyXp(lvl) * def.xp * (t.elite ? 3.2 : 1) * falloff * (t.summoned ? 0.3 : 1));
  if (t.summoned) { if (rng.chance(0.15)) dropPickup(w, { kind: 'globe', x: t.x, z: t.z, amount: 12 }); return; }
  if (t.boss) {
    const first = !c.flags[`first:${def.id}:${c.difficulty}`]; c.flags[`first:${def.id}:${c.difficulty}`] = true;
    dropItem(w, t.x, t.z, { ilvl: lvl + 2, min: 'inscribed' }, rng);
    for (let i = 0; i < 2; i++) dropItem(w, t.x, t.z, { ilvl: lvl + 1, min: 'tempered' }, rng);
    if (first && def.id === 'engine') dropItem(w, t.x, t.z, { ilvl: lvl + 1, forceRelic: true }, rng);
    else if (rng.chance(0.14 + c.pity.relic * 0.004)) dropItem(w, t.x, t.z, { ilvl: lvl + 1, forceRelic: true }, rng);
    else dropItem(w, t.x, t.z, { ilvl: lvl + 1 }, rng);
    for (let i = 0; i < 6; i++) dropPickup(w, { kind: 'gold', x: t.x, z: t.z, amount: goldFor(w, lvl, rng) * 2 }, 3);
    for (let i = 0; i < 2; i++) dropGlyph(w, t.x, t.z, rng, lvl);
    for (let i = 0; i < 3; i++) dropPotion(w, t.x, t.z, rng);
    dropPickup(w, { kind: 'globe', x: t.x, z: t.z, amount: 35 });
    return;
  }
  if (t.elite) {
    const n = 2 + (t.elite.mods.length > 1 ? 1 : 0);
    for (let i = 0; i < n; i++) dropItem(w, t.x, t.z, { ilvl: lvl + 1, min: i === 0 ? (rng.chance(0.4) ? 'inscribed' : 'tempered') : 'worn' }, rng);
    dropGlyph(w, t.x, t.z, rng, lvl); dropPotion(w, t.x, t.z, rng);
    for (let i = 0; i < 3; i++) dropPickup(w, { kind: 'gold', x: t.x, z: t.z, amount: goldFor(w, lvl, rng) }, 2);
    dropPickup(w, { kind: 'globe', x: t.x, z: t.z, amount: 25 });
    return;
  }
  const weight = 0.6 + def.threat * 0.25;
  if (rng.chance(0.095 * weight)) dropItem(w, t.x, t.z, { ilvl: lvl }, rng);
  if (rng.chance(0.24)) dropPickup(w, { kind: 'gold', x: t.x, z: t.z, amount: goldFor(w, lvl, rng) });
  if (rng.chance(0.06)) dropPotion(w, t.x, t.z, rng);
  if (rng.chance(0.03)) dropGlyph(w, t.x, t.z, rng, lvl);
  if (rng.chance(0.13)) dropPickup(w, { kind: 'globe', x: t.x, z: t.z, amount: 12 });
}
export function openChest(w: World, x: number, z: number, tier: number, lvl: number) {
  const rng = lootRng(w);
  for (let i = 0; i < 1 + tier; i++) dropItem(w, x, z, { ilvl: lvl + (tier > 1 ? 1 : 0), ...(i === 0 ? { min: (tier > 1 && rng.chance(0.45) ? 'inscribed' : 'tempered') as Rarity } : {}) }, rng);
  for (let i = 0; i < 1 + tier; i++) dropPickup(w, { kind: 'gold', x, z, amount: goldFor(w, lvl, rng) * 2 }, 2);
  if (rng.chance(0.5)) dropPotion(w, x, z, rng);
  if (rng.chance(tier > 1 ? 0.8 : 0.35)) dropGlyph(w, x, z, rng, lvl);
}
export function smashUrn(w: World, x: number, z: number, lvl: number) {
  const rng = lootRng(w);
  if (rng.chance(0.4)) dropPickup(w, { kind: 'gold', x, z, amount: goldFor(w, lvl, rng) });
  if (rng.chance(0.14)) dropPotion(w, x, z, rng);
  if (rng.chance(0.05)) dropItem(w, x, z, { ilvl: lvl }, rng);
  if (rng.chance(0.08)) dropPickup(w, { kind: 'globe', x, z, amount: 10 });
}
export { grantXp, RARITIES };
