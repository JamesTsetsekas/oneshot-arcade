import type { StatMods } from './stats';
export type ItemTier = 'starter' | 'component' | 'completed' | 'boots' | 'consumable';
export type ItemCategory = 'attack' | 'ability' | 'defense' | 'movement' | 'support';
export interface ItemDef {
  id: string; name: string; tier: ItemTier; cat: ItemCategory[]; cost: number; from?: string[]; stats: StatMods;
  effect?: { name: string; text: string }; active?: { cd: number; self?: boolean; range?: number }; stack?: number; icon: string;
}
const I = (d: ItemDef) => d;
const LIST: ItemDef[] = [
  // Starters (6)
  I({ id: 'road_knife', name: 'Road Knife', tier: 'starter', cat: ['attack'], cost: 450, icon: 'knife', stats: { ad: 10, hp: 50 }, effect: { name: 'Trim', text: 'Attacks deal 6 extra damage to minions.' } }),
  I({ id: 'cracked_prism', name: 'Cracked Prism', tier: 'starter', cat: ['ability'], cost: 450, icon: 'prismshard', stats: { ap: 18, hp: 50, resRegen: 0.35 } }),
  I({ id: 'masons_loop', name: "Mason's Loop", tier: 'starter', cat: ['defense'], cost: 450, icon: 'loop', stats: { hp: 110, hpRegen: 1.2 }, effect: { name: 'Bedrock', text: 'Hero attacks deal 7 less damage to you.' } }),
  I({ id: 'reed_totem', name: 'Reed Totem', tier: 'starter', cat: ['attack', 'defense'], cost: 450, icon: 'totem', stats: { ad: 7, hp: 40 }, effect: { name: 'Fieldcraft', text: 'Deal 25% more damage to monsters and heal 10 when you attack them.' } }),
  I({ id: 'moth_lantern', name: 'Moth Lantern', tier: 'starter', cat: ['support'], cost: 450, icon: 'lantern', stats: { ap: 10, hp: 60, resRegen: 0.25 }, effect: { name: 'Shared Light', text: 'Gain 1.3 gold per second while an allied hero is within 13 m.' } }),
  I({ id: 'glass_sliver', name: 'Glass Sliver', tier: 'starter', cat: ['attack'], cost: 450, icon: 'sliver', stats: { ad: 8, as: 0.1, haste: 4 } }),
  // Components (10)
  I({ id: 'tempered_edge', name: 'Tempered Edge', tier: 'component', cat: ['attack'], cost: 450, icon: 'edge', stats: { ad: 15 } }),
  I({ id: 'focus_lens', name: 'Focus Lens', tier: 'component', cat: ['ability'], cost: 450, icon: 'lens', stats: { ap: 24 } }),
  I({ id: 'plate_scale', name: 'Plate Scale', tier: 'component', cat: ['defense'], cost: 400, icon: 'scale', stats: { armor: 20 } }),
  I({ id: 'hush_weave', name: 'Hush Weave', tier: 'component', cat: ['defense'], cost: 400, icon: 'weave', stats: { ward: 20 } }),
  I({ id: 'heartwood_knot', name: 'Heartwood Knot', tier: 'component', cat: ['defense'], cost: 450, icon: 'knot', stats: { hp: 180 } }),
  I({ id: 'quick_spring', name: 'Quick Spring', tier: 'component', cat: ['attack'], cost: 400, icon: 'spring', stats: { as: 0.15 } }),
  I({ id: 'lucky_facet', name: 'Lucky Facet', tier: 'component', cat: ['attack'], cost: 500, icon: 'facet', stats: { crit: 0.12 } }),
  I({ id: 'aether_ampoule', name: 'Aether Ampoule', tier: 'component', cat: ['ability', 'support'], cost: 350, icon: 'ampoule', stats: { res: 200, resRegen: 0.3 } }),
  I({ id: 'clockwork_cog', name: 'Clockwork Cog', tier: 'component', cat: ['ability', 'attack'], cost: 450, icon: 'cog', stats: { haste: 10 } }),
  I({ id: 'mending_thread', name: 'Mending Thread', tier: 'component', cat: ['support'], cost: 400, icon: 'thread', stats: { healPow: 0.08, hpRegen: 1 } }),
  // Boots (2)
  I({ id: 'riverglass_boots', name: 'Riverglass Boots', tier: 'boots', cat: ['movement'], cost: 800, icon: 'boots', stats: { ms: 0.45 }, effect: { name: 'Current', text: 'The river current carries you 20% faster still.' } }),
  I({ id: 'ironstep_greaves', name: 'Ironstep Greaves', tier: 'boots', cat: ['movement', 'defense'], cost: 900, icon: 'greaves', stats: { ms: 0.35, armor: 14, ward: 14 }, effect: { name: 'Sure Footing', text: 'Slows on you are 25% weaker.' } }),
  // Completed (12)
  I({ id: 'sunspoke_bow', name: 'Sunspoke Bow', tier: 'completed', cat: ['attack'], cost: 1950, from: ['quick_spring', 'quick_spring', 'tempered_edge'], icon: 'sunbow', stats: { as: 0.4, ad: 20 }, effect: { name: 'Third Ray', text: 'Every third attack also fires a bolt at another nearby enemy for 60% damage.' } }),
  I({ id: 'cinderfang', name: 'Cinderfang', tier: 'completed', cat: ['attack'], cost: 2150, from: ['tempered_edge', 'lucky_facet', 'quick_spring'], icon: 'fang', stats: { ad: 35, crit: 0.22, as: 0.12 }, effect: { name: 'Afterburn', text: 'Critical hits burn for 30% of their damage over 2s.' } }),
  I({ id: 'keelbreaker', name: 'Keelbreaker', tier: 'completed', cat: ['attack'], cost: 2100, from: ['tempered_edge', 'tempered_edge', 'clockwork_cog'], icon: 'keel', stats: { ad: 42, haste: 10, arPen: 0.24 } }),
  I({ id: 'glassheart_spike', name: 'Glassheart Spike', tier: 'completed', cat: ['attack', 'ability'], cost: 2000, from: ['tempered_edge', 'clockwork_cog'], icon: 'spike', stats: { ad: 36, haste: 15 }, effect: { name: 'Follow Through', text: 'After casting, your next attack within 4s deals 50 (+40% AD) more. 2s cooldown.' } }),
  I({ id: 'quiet_index', name: 'Quiet Index', tier: 'completed', cat: ['ability'], cost: 2000, from: ['focus_lens', 'clockwork_cog', 'aether_ampoule'], icon: 'index', stats: { ap: 58, haste: 16, res: 200, resRegen: 0.3 }, effect: { name: 'Marginalia', text: 'Hitting a hero with an ability from beyond 6 m refunds 0.8s of its cooldown, once per cast.' } }),
  I({ id: 'unbound_codex', name: 'Unbound Codex', tier: 'completed', cat: ['ability'], cost: 2250, from: ['focus_lens', 'focus_lens'], icon: 'codex', stats: { ap: 88, wardPen: 0.24 } }),
  I({ id: 'kilnheart_plate', name: 'Kilnheart Plate', tier: 'completed', cat: ['defense'], cost: 1950, from: ['heartwood_knot', 'plate_scale'], icon: 'kiln', stats: { hp: 320, armor: 38 }, effect: { name: 'Fired Clay', text: 'Physical hits grant 5 Armor for 4s, up to 30.' } }),
  I({ id: 'null_bell', name: 'Null Bell', tier: 'completed', cat: ['defense', 'support'], cost: 1900, from: ['hush_weave', 'heartwood_knot'], icon: 'bell', stats: { hp: 230, ward: 40 }, effect: { name: 'Active: Clear Tone', text: 'Remove stuns, roots, slows and silences from yourself or the ally under your cursor. Cannot remove knock-ups. 80s cooldown.' }, active: { cd: 80, self: true, range: 7 } }),
  I({ id: 'mirewood_mantle', name: 'Mirewood Mantle', tier: 'completed', cat: ['defense', 'attack'], cost: 2050, from: ['heartwood_knot', 'tempered_edge'], icon: 'mantle', stats: { hp: 340, ad: 22 }, effect: { name: 'Creeping Rot', text: 'Enemies within 3.5 m take 10 + 1.2% of your max health as arcane damage each second.' } }),
  I({ id: 'choir_veil', name: 'Choir Veil', tier: 'completed', cat: ['defense', 'ability'], cost: 2000, from: ['hush_weave', 'focus_lens'], icon: 'veil', stats: { ward: 36, ap: 36, hp: 120 }, effect: { name: 'Held Breath', text: 'After 12s without hero damage, gain a shield worth 14% of your max health until it breaks.' } }),
  I({ id: 'beacon_loom', name: 'Beacon Loom', tier: 'completed', cat: ['support'], cost: 1850, from: ['mending_thread', 'aether_ampoule', 'focus_lens'], icon: 'loom', stats: { healPow: 0.2, ap: 34, hp: 150, resRegen: 0.5 }, effect: { name: 'Signal Fire', text: 'Shielding or healing an ally reveals the area around them for 2.5s.' } }),
  I({ id: 'skyhook_harness', name: 'Skyhook Harness', tier: 'completed', cat: ['support', 'movement'], cost: 1950, from: ['plate_scale', 'clockwork_cog', 'heartwood_knot'], icon: 'hook', stats: { hp: 260, armor: 24, haste: 12 }, effect: { name: 'Active: All Aboard', text: 'You and allied heroes within 7 m gain 35% Move Speed for 3s. 55s cooldown.' }, active: { cd: 55, self: true } }),
  // Consumables (2)
  I({ id: 'ember_draught', name: 'Ember Draught', tier: 'consumable', cat: ['defense'], cost: 50, icon: 'draught', stats: {}, stack: 5, effect: { name: 'Use', text: 'Restore 140 health over 10s.' }, active: { cd: 1, self: true } }),
  I({ id: 'aether_tonic', name: 'Aether Tonic', tier: 'consumable', cat: ['ability', 'attack'], cost: 250, icon: 'tonic', stats: {}, stack: 2, effect: { name: 'Use', text: 'Restore 40% mana or energy and gain 18 Attack Damage and 28 Ability Power for 90s.' }, active: { cd: 1, self: true } }),
];
export const ITEMS: Record<string, ItemDef> = Object.fromEntries(LIST.map((i) => [i.id, i]));
export const ITEM_LIST = LIST;
export const INVENTORY_SLOTS = 6;
/** Price after subtracting owned recipe parts; also returns which slots would be consumed. */
export function priceFor(id: string, owned: (string | null)[]): { cost: number; consumed: number[] } {
  const d = ITEMS[id]; let cost = d.cost; const consumed: number[] = [];
  for (const c of d.from ?? []) {
    const s = owned.findIndex((o, i) => o === c && !consumed.includes(i));
    if (s >= 0) { consumed.push(s); cost -= ITEMS[c].cost; }
  }
  return { cost, consumed };
}
