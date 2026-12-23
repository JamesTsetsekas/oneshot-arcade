import { describe, expect, it } from 'vitest';
import { Rng } from '../src/shared/math';
import { ITEMS } from '../src/shared/content/items';
import { PROTOTYPE_CAP, rollChest, rollFloor, rollLocker, rollWeapon, type LootState } from '../src/shared/content/loot';
import { RARITIES } from '../src/shared/content/rarity';
import { STORM_PHASES } from '../src/shared/content/storm';
import { AMMO_CAPS, falloffAt, WEAPONS, weaponStats } from '../src/shared/content/weapons';

describe('content', () => {
  it('ships nine weapons, five rarities, four ammo types and eight items', () => {
    expect(WEAPONS).toHaveLength(9); expect(RARITIES).toHaveLength(5); expect(AMMO_CAPS).toHaveLength(4); expect(ITEMS).toHaveLength(8);
    expect(new Set(WEAPONS.map((w) => w.ammo)).size).toBe(4); expect(new Set(RARITIES.map((r) => r.shape)).size).toBe(5);
  });
  it('keeps rarity a small edge: base damage never grows by more than 30%', () => {
    for (const w of WEAPONS) for (let r = 0; r < 5; r++) {
      const s = weaponStats(w.id, r); expect(s.damage / w.damage).toBeGreaterThanOrEqual(1); expect(s.damage / w.damage).toBeLessThan(1.3); expect(s.mag).toBeGreaterThan(0); expect(s.reload).toBeGreaterThan(0.2);
    }
  });
  it('never kills a fully shielded player with one body shot', () => {
    for (const w of WEAPONS) for (let r = 0; r < 5; r++) { const s = weaponStats(w.id, r); expect(Math.min(w.aggregateCap ? w.aggregateCap * (s.damage / w.damage) : 1e9, s.damage * w.pellets)).toBeLessThan(150); }
  });
  it('falls off monotonically between its bounds', () => {
    for (const w of WEAPONS) { let last = 1.0001; for (let d = 0; d < w.range; d += 3) { const f = falloffAt(w, d); expect(f).toBeLessThanOrEqual(last); expect(f).toBeGreaterThanOrEqual(w.falloff[2] - 1e-9); last = f; } }
  });
});

describe('loot tables', () => {
  it('never rolls a Prototype from the floor, chests, lockers or vaults', () => {
    const rng = new Rng(4), st: LootState = { prototypes: 0 };
    for (let i = 0; i < 4000; i++) for (const s of [...rollFloor(rng, i % 3, st, false), ...rollChest(rng, i % 2 ? 'chest' : 'vault', i % 3, st), ...rollLocker(rng)]) if (s.k === 0) expect(s.r).toBeLessThan(4);
    expect(st.prototypes).toBe(0);
  });
  it('caps Prototypes per match', () => {
    const rng = new Rng(9), st: LootState = { prototypes: 0 }; let n = 0;
    for (let i = 0; i < 500; i++) if (rollWeapon(rng, 'caravan', 2, st).r === 4) n++;
    expect(n).toBe(PROTOTYPE_CAP);
  });
  it('gives every chest a loaded weapon, its ammo and a heal, with no duplicate item type', () => {
    const rng = new Rng(2), st: LootState = { prototypes: 0 };
    for (let i = 0; i < 1000; i++) {
      const c = rollChest(rng, 'chest', i % 3, st), w = c.find((s) => s.k === 0)!;
      expect(w.n).toBe(weaponStats(w.id, w.r).mag); expect(c.some((s) => s.k === 2 && s.id === WEAPONS[w.id]!.ammo)).toBe(true);
      const items = c.filter((s) => s.k === 1); expect(items.some((s) => s.id <= 3)).toBe(true); expect(new Set(items.map((s) => s.id)).size).toBe(items.length);
    }
  });
});

it('storm table shrinks every phase and never eases its damage', () => {
  STORM_PHASES.forEach((p, i) => { expect(p.to).toBeLessThanOrEqual(p.from); if (i) { expect(p.from).toBe(STORM_PHASES[i - 1]!.to); expect(p.dps).toBeGreaterThan(STORM_PHASES[i - 1]!.dps); } });
  expect(STORM_PHASES.at(-1)!.to).toBe(0);
});
