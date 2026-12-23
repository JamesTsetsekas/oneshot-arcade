/** Seeds complete matches and tabulates what the island actually hands out. Usage: npm run report:loot [matches] */
import { Match } from '../src/server/match';
import { ITEMS, type Stack } from '../src/shared/content/items';
import { rollChest } from '../src/shared/content/loot';
import { RARITIES } from '../src/shared/content/rarity';
import { AMMO_NAMES, WEAPONS } from '../src/shared/content/weapons';
import { Rng } from '../src/shared/math';
import { buildWorld } from '../src/shared/world/layout';
import { NavGrid } from '../src/shared/world/nav';

const n = Number(process.argv[2] ?? 40), world = buildWorld(), nav = new NavGrid(world);
const w = new Map<string, number>(), rar = [0, 0, 0, 0, 0], items = new Map<string, number>(), ammo = [0, 0, 0, 0]; let weapons = 0, chests = 0, lockers = 0;
const count = (s: Stack): void => {
  if (s.k === 0) { weapons++; rar[s.r]!++; w.set(WEAPONS[s.id]!.name, (w.get(WEAPONS[s.id]!.name) ?? 0) + 1); } else if (s.k === 1) items.set(ITEMS[s.id]!.name, (items.get(ITEMS[s.id]!.name) ?? 0) + s.n); else ammo[s.id]! += s.n;
};
for (let i = 0; i < n; i++) {
  const m = new Match(world, nav, { seed: 100 + i, mode: 'solo', pace: 'standard', difficulty: 'standard', stagingTime: 0 }); m.fillBots(); m.launch();
  const rng = new Rng(i + 1);
  for (const l of m.loot.values()) count(l.s);
  for (const b of m.boxes.values()) { if (b.type === 'locker') lockers++; else { chests++; rollChest(rng, b.vault ? 'vault' : 'chest', b.tier, m.lootState).forEach(count); } }
}
const row = (k: string, v: number, t: number): string => `| ${k} | ${(v / n).toFixed(1)} | ${((v / t) * 100).toFixed(1)}% |`;
console.log(`# Loot report\n\n${n} seeded matches, 24 seats each. Averages per match, floor loot plus every chest opened.\n\n${(weapons / n).toFixed(0)} weapons (${(weapons / n / 24).toFixed(1)} per seat), ${(chests / n).toFixed(0)} chests, ${(lockers / n).toFixed(0)} lockers.\n`);
console.log(`| Weapon | Per match | Share |\n| --- | --- | --- |\n${WEAPONS.map((d) => row(d.name, w.get(d.name) ?? 0, weapons)).join('\n')}\n`);
console.log(`| Rarity | Per match | Share |\n| --- | --- | --- |\n${RARITIES.map((r, i) => row(r.name, rar[i]!, weapons)).join('\n')}\n\nPrototypes come only from capsules and the caravan, at most four per match.\n`);
const it = [...items.values()].reduce((a, b) => a + b, 0);
console.log(`| Item | Per match | Share |\n| --- | --- | --- |\n${ITEMS.map((d) => row(d.name, items.get(d.name) ?? 0, it)).join('\n')}\n\nAmmo per match: ${ammo.map((a, i) => `${AMMO_NAMES[i]} ${(a / n).toFixed(0)}`).join(', ')}.`);
