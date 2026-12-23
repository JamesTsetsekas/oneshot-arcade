import { AMMO_PICKUP, WEAPONS } from './weapons';
import { ITEMS, type Stack } from './items';
import type { Rng } from '../math';
import { weaponStats } from './weapons';

/** Location tier 0 (rural) .. 2 (hot). Weights per rarity; Prototype never rolls from floor or chests. */
export const RARITY_WEIGHTS: Record<'floor' | 'chest' | 'vault' | 'capsule' | 'caravan', readonly (readonly number[])[]> = {
  floor: [[62, 28, 9, 1, 0], [54, 31, 13, 2, 0], [46, 34, 17, 3, 0]],
  chest: [[22, 42, 28, 8, 0], [18, 40, 32, 10, 0], [12, 38, 36, 14, 0]],
  vault: [[0, 20, 50, 30, 0], [0, 20, 50, 30, 0], [0, 12, 50, 38, 0]],
  capsule: [[0, 0, 35, 45, 20], [0, 0, 35, 45, 20], [0, 0, 35, 45, 20]],
  caravan: [[0, 0, 20, 45, 35], [0, 0, 20, 45, 35], [0, 0, 20, 45, 35]],
};
export type LootSource = keyof typeof RARITY_WEIGHTS;

/** Match-wide cap on Prototype weapons. */
export const PROTOTYPE_CAP = 4;

const WEAPON_WEIGHTS: readonly (readonly [number, number])[] = [
  [0, 20], [1, 17], [2, 14], [3, 12], [4, 17], [5, 9], [6, 4], [7, 15], [8, 4],
];
const ITEM_WEIGHTS: readonly (readonly [number, number])[] = [
  [0, 24], [1, 7], [2, 24], [3, 10], [4, 9], [5, 7], [6, 6], [7, 9],
];
const ITEM_ROLL: readonly number[] = [2, 1, 2, 1, 1, 3, 1, 2];

export interface LootState { prototypes: number }

export function rollRarity(rng: Rng, source: LootSource, tier: number, st: LootState): number {
  const w = RARITY_WEIGHTS[source][tier]!;
  let r = rng.weighted(w.map((v, i) => [i, v] as const));
  if (r === 4) {
    if (st.prototypes >= PROTOTYPE_CAP) r = 3;
    else st.prototypes++;
  }
  return r;
}

export function rollWeapon(rng: Rng, source: LootSource, tier: number, st: LootState, exclude: readonly number[] = []): Stack {
  const id = rng.weighted(WEAPON_WEIGHTS.filter((e) => !exclude.includes(e[0])));
  const r = rollRarity(rng, source, tier, st);
  return { k: 0, id, r, n: weaponStats(id, r).mag };
}

export function rollItem(rng: Rng, exclude: readonly number[] = []): Stack {
  const id = rng.weighted(ITEM_WEIGHTS.filter((e) => !exclude.includes(e[0])));
  return { k: 1, id, r: ITEMS[id]!.rarity, n: ITEM_ROLL[id]! };
}

export const ammoStack = (type: number, mul = 1): Stack => ({ k: 2, id: type, r: 0, n: Math.round(AMMO_PICKUP[type as 0]! * mul) });

/** Floor socket: returns one or two stacks (weapon + matching ammo). */
export function rollFloor(rng: Rng, tier: number, st: LootState, forceWeapon: boolean): Stack[] {
  const x = rng.next();
  if (forceWeapon || x < 0.5) {
    const w = rollWeapon(rng, 'floor', tier, st);
    return [w, ammoStack(WEAPONS[w.id]!.ammo)];
  }
  if (x < 0.82) return [rollItem(rng)];
  return [ammoStack(rng.weighted([[0, 5], [1, 3], [2, 2.4], [3, 0.8]]))];
}

/** Chest: one weapon, one item, plus ammo for that weapon and a heal. No duplicate item types. */
export function rollChest(rng: Rng, source: LootSource, tier: number, st: LootState): Stack[] {
  const w = rollWeapon(rng, source, tier, st);
  const item = rollItem(rng);
  const heal: Stack = { k: 1, id: rng.weighted([[0, 4], [2, 5], [3, 2], [1, 1]].filter((e) => e[0] !== item.id) as [number, number][]), r: 0, n: 1 };
  heal.r = ITEMS[heal.id]!.rarity;
  const out = [w, item, heal, ammoStack(WEAPONS[w.id]!.ammo, 1.4)];
  if (source === 'capsule' || source === 'caravan') {
    const w2 = rollWeapon(rng, source, tier, st, [w.id]);
    out.push(w2, ammoStack(WEAPONS[w2.id]!.ammo, 1.4));
  }
  return out;
}

export function rollLocker(rng: Rng): Stack[] {
  const a = rng.weighted([[0, 5], [1, 3], [2, 3]]);
  const heal = rng.weighted([[0, 5], [2, 5], [3, 2]]);
  return [ammoStack(a, 1.5), ammoStack(rng.weighted([[0, 4], [1, 3], [2, 3], [3, 1.2]]), 1), { k: 1, id: heal, r: ITEMS[heal]!.rarity, n: 1 }];
}
