import type { ClassId, StatBag, StatId } from './stats';
import type { PowerId } from './skills';

export type Slot = 'main' | 'off' | 'head' | 'chest' | 'gloves' | 'boots' | 'belt' | 'amulet' | 'ring1' | 'ring2';
export type ItemKind = 'mace' | 'maul' | 'shield' | 'bow' | 'crossbow' | 'quiver' | 'head' | 'chest' | 'gloves' | 'boots' | 'belt' | 'amulet' | 'ring';
export type Rarity = 'worn' | 'tempered' | 'inscribed' | 'relic';
export const RARITIES: Rarity[] = ['worn', 'tempered', 'inscribed', 'relic'];
export const RARITY_INFO: Record<Rarity, { name: string; color: string; mark: string }> = {
  worn: { name: 'Worn', color: '#b9b2a6', mark: '·' },
  tempered: { name: 'Tempered', color: '#79b8e8', mark: '◆' },
  inscribed: { name: 'Inscribed', color: '#f0c75a', mark: '✦' },
  relic: { name: 'Relic', color: '#ff8a4c', mark: '✹' },
};

export interface KindDef { slots: Slot[]; w: number; h: number; cls?: ClassId; twoHand?: boolean; sockets: number; label: string; group: 'weapon' | 'offhand' | 'armor' | 'jewel' }
export const KINDS: Record<ItemKind, KindDef> = {
  mace: { slots: ['main'], w: 1, h: 2, cls: 'cinder', sockets: 1, label: 'One-handed mace', group: 'weapon' },
  maul: { slots: ['main'], w: 2, h: 3, cls: 'cinder', twoHand: true, sockets: 2, label: 'Two-handed maul', group: 'weapon' },
  shield: { slots: ['off'], w: 2, h: 3, cls: 'cinder', sockets: 1, label: 'Shield', group: 'offhand' },
  bow: { slots: ['main'], w: 2, h: 3, cls: 'veil', sockets: 1, label: 'Bow', group: 'weapon' },
  crossbow: { slots: ['main'], w: 2, h: 3, cls: 'veil', twoHand: true, sockets: 2, label: 'Crossbow (two-handed)', group: 'weapon' },
  quiver: { slots: ['off'], w: 1, h: 2, cls: 'veil', sockets: 1, label: 'Quiver', group: 'offhand' },
  head: { slots: ['head'], w: 1, h: 2, sockets: 1, label: 'Helm', group: 'armor' },
  chest: { slots: ['chest'], w: 2, h: 3, sockets: 2, label: 'Body armor', group: 'armor' },
  gloves: { slots: ['gloves'], w: 1, h: 2, sockets: 0, label: 'Gloves', group: 'armor' },
  boots: { slots: ['boots'], w: 1, h: 2, sockets: 0, label: 'Boots', group: 'armor' },
  belt: { slots: ['belt'], w: 1, h: 1, sockets: 0, label: 'Belt', group: 'armor' },
  amulet: { slots: ['amulet'], w: 1, h: 1, sockets: 1, label: 'Amulet', group: 'jewel' },
  ring: { slots: ['ring1', 'ring2'], w: 1, h: 1, sockets: 0, label: 'Ring', group: 'jewel' },
};

export interface BaseItem { id: string; kind: ItemKind; name: string; lvl: number; dmg?: [number, number]; speed?: number; armor?: number; block?: number; implicit: StatBag; look: number }

/** Rows: name | level | main numbers | implicit. Compact so balance can be read as a table. */
const bases: BaseItem[] = [];
function rows(kind: ItemKind, list: [name: string, lvl: number, a: number, b: number, implicit: StatBag][]) {
  list.forEach(([name, lvl, a, b, implicit], i) => {
    const base: BaseItem = { id: `${kind}${i + 1}`, kind, name, lvl, implicit, look: i };
    if (kind === 'mace') { base.dmg = [a, b]; base.speed = 1.05; }
    else if (kind === 'maul') { base.dmg = [a, b]; base.speed = 0.82; }
    else if (kind === 'bow') { base.dmg = [a, b]; base.speed = 1.08; }
    else if (kind === 'crossbow') { base.dmg = [a, b]; base.speed = 0.84; }
    else if (kind === 'shield') { base.armor = a; base.block = b; }
    else base.armor = a;
    bases.push(base);
  });
}
rows('mace', [
  ['Grave-Digger’s Cudgel', 1, 7, 11, {}], ['Clinker Mace', 3, 10, 15, { burnChance: 5 }], ['Oathknot Flail', 5, 13, 21, { heatGain: 10 }], ['Censer Mace', 7, 18, 26, { emberPct: 8 }],
  ['Reliquary Hammer', 10, 26, 37, { focusOnHit: 1 }], ['Starfall Morning', 13, 37, 53, { critChance: 4 }], ['Magistrate’s Gavel', 16, 53, 76, { elitePct: 12 }],
]);
rows('maul', [
  ['Fence-Post Maul', 1, 12, 18, {}], ['Kiln Breaker', 3, 17, 26, { areaPct: 6 }], ['Bell-Tongue', 6, 26, 41, { physPct: 8 }], ['Anvil on a Stick', 9, 40, 59, { critDamage: 20 }],
  ['Foundry Verdict', 12, 57, 84, { emberPct: 12 }], ['Meteor Sledge', 16, 88, 128, { areaPct: 12 }],
]);
rows('shield', [
  ['Coffin Lid', 1, 14, 14, {}], ['Toll-House Door', 3, 22, 15, { maxHp: 8 }], ['Brass Heater', 6, 36, 16, { resEmber: 8 }], ['Pilgrim’s Pavise', 9, 56, 18, { guardPct: 10 }],
  ['Orrery Bulwark', 12, 82, 19, { resAll: 5 }], ['Wall of Varrow', 16, 122, 21, { thorns: 14 }],
]);
rows('bow', [
  ['Poacher’s Bow', 1, 7, 12, {}], ['Ashwood Shortbow', 3, 10, 16, { attackSpeed: 4 }], ['Widow’s Recurve', 5, 14, 22, { critChance: 3 }], ['Rib-Bone Bow', 7, 18, 29, { poisonChance: 6 }],
  ['Veilstring', 10, 27, 41, { traceDmg: 12 }], ['Moonlit Longbow', 13, 38, 58, { projPct: 10 }], ['Comet Bow', 16, 55, 82, { critDamage: 25 }],
]);
rows('crossbow', [
  ['Gate Crossbow', 2, 15, 22, {}], ['Winch-Bow', 5, 24, 35, { trapPct: 8 }], ['Tax Collector', 8, 36, 53, { elitePct: 8 }], ['Arbalest of Rust', 12, 57, 82, { critDamage: 25 }], ['Star-Metal Arbalest', 16, 88, 126, { frostPct: 12 }],
]);
rows('quiver', [
  ['Rag Quiver', 1, 4, 0, { focusOnHit: 1 }], ['Barbed Quiver', 4, 8, 0, { addPhysical: 2 }], ['Mothwing Quiver', 7, 13, 0, { moveSpeed: 3 }], ['Plague Quiver', 10, 20, 0, { blightPct: 10 }],
  ['Glass-Tip Quiver', 13, 30, 0, { critChance: 4 }], ['Horizon Quiver', 16, 44, 0, { cdr: 6 }],
]);
rows('head', [
  ['Mourner’s Cowl', 1, 5, 0, {}], ['Dented Sallet', 3, 10, 0, {}], ['Ash Mask', 4, 9, 0, { resEmber: 8 }], ['Bellfounder’s Helm', 7, 22, 0, { maxHp: 12 }], ['Hood of Small Hours', 9, 20, 0, { critChance: 2 }],
  ['Censer Crown', 12, 36, 0, { maxFocus: 10 }], ['Oxidized Visor', 14, 50, 0, { resAll: 5 }], ['Halo of Slag', 17, 66, 0, { emberPct: 8 }],
]);
rows('chest', [
  ['Settler’s Coat', 1, 10, 0, {}], ['Quilted Jack', 2, 14, 0, { maxHp: 6 }], ['Tarred Leathers', 4, 20, 0, { moveSpeed: 2 }], ['Riveted Hauberk', 6, 36, 0, {}], ['Pilgrim’s Scale', 8, 46, 0, { resBlight: 8 }],
  ['Kilnplate', 11, 74, 0, { resEmber: 12 }], ['Ranger’s Shroud', 13, 68, 0, { evadeRecharge: 12 }], ['Cathedral Plate', 15, 112, 0, { maxHpPct: 5 }], ['Star-Threaded Mail', 18, 136, 0, { resAll: 8 }],
]);
rows('gloves', [
  ['Linen Wraps', 1, 3, 0, {}], ['Ash-Cured Gloves', 3, 6, 0, { attackSpeed: 2 }], ['Archer’s Bracers', 6, 11, 0, { critChance: 2 }], ['Smelter’s Mitts', 9, 20, 0, { burnChance: 6 }], ['Clockwork Gauntlets', 13, 33, 0, { attackSpeed: 6 }], ['Hands of the Provost', 17, 50, 0, { critDamage: 18 }],
]);
rows('boots', [
  ['Mud Shoes', 1, 3, 0, {}], ['Tollroad Boots', 3, 6, 0, { moveSpeed: 3 }], ['Marsh Waders', 6, 12, 0, { resBlight: 8 }], ['Iron Sabatons', 9, 24, 0, { thorns: 5 }], ['Soft Soles', 12, 22, 0, { evadeRecharge: 12 }], ['Cometfall Greaves', 16, 48, 0, { moveSpeed: 6 }],
]);
rows('belt', [
  ['Rope Belt', 1, 2, 0, {}], ['Flask Harness', 4, 5, 0, { potionPower: 10 }], ['Chain Girdle', 7, 12, 0, { maxHp: 14 }], ['Reliquary Sash', 11, 16, 0, { focusRegen: 0.6 }], ['Magistrate’s Cinch', 15, 30, 0, { potionPower: 20 }],
]);
rows('amulet', [
  ['Bent Nail', 1, 0, 0, { maxHp: 6 }], ['Saint’s Tooth', 4, 0, 0, { maxFocus: 6 }], ['Brass Astrolabe', 7, 0, 0, { cdr: 4 }], ['Cyan Shard', 11, 0, 0, { frostPct: 10 }], ['Locket of Varrow', 15, 0, 0, { allAttr: 4 }],
]);
rows('ring', [
  ['Iron Band', 1, 0, 0, { armor: 4 }], ['Soot Signet', 2, 0, 0, { resEmber: 6 }], ['Cold Loop', 4, 0, 0, { resFrost: 8 }], ['Moss Ring', 6, 0, 0, { resBlight: 8 }], ['Debt Ring', 8, 0, 0, { goldFind: 15 }], ['Toll Coin Ring', 10, 0, 0, { critChance: 2 }], ['Twin Serpent of Wire', 13, 0, 0, { attackSpeed: 4 }], ['Fallen Star Band', 17, 0, 0, { dmgPct: 8 }],
]);
export const BASES: Record<string, BaseItem> = Object.fromEntries(bases.map((b) => [b.id, b]));
export const BASE_LIST = bases;

/* ------------------------------------------------------------------ */
export interface AffixDef {
  id: string; name: string; type: 'prefix' | 'suffix'; stat: StatId; group: string; tags: string[]; kinds: ('weapon' | 'offhand' | 'armor' | 'jewel' | ItemKind)[];
  cls?: ClassId; weight: number; /** value range at item level 1 and 20 */ lo: [number, number]; hi: [number, number]; minLvl: number;
}
const affixes: AffixDef[] = [];
function A(type: 'prefix' | 'suffix', id: string, name: string, stat: StatId, kinds: AffixDef['kinds'], lo: [number, number], hi: [number, number], o: Partial<AffixDef> = {}) {
  affixes.push({ id, name, type, stat, kinds, lo, hi, group: o.group ?? stat, tags: o.tags ?? [], weight: o.weight ?? 100, minLvl: o.minLvl ?? 1, ...(o.cls ? { cls: o.cls } : {}) });
}
const W = ['weapon'] as const, J = ['jewel'] as const, AR = ['armor'] as const;
A('prefix', 'addPhys', 'Jagged', 'addPhysical', [...W, 'ring', 'gloves'], [1, 3], [10, 20], { tags: ['physical'] });
A('prefix', 'addEmber', 'Smouldering', 'addEmber', [...W, 'ring', 'amulet'], [1, 3], [11, 22], { tags: ['ember'] });
A('prefix', 'addFrost', 'Rimed', 'addFrost', [...W, 'ring', 'amulet'], [1, 3], [10, 20], { tags: ['frost'] });
A('prefix', 'addBlight', 'Weeping', 'addBlight', [...W, 'ring', 'quiver'], [1, 3], [10, 21], { tags: ['blight'] });
A('prefix', 'dmgPct', 'Cruel', 'dmgPct', [...W, 'amulet'], [6, 12], [22, 40], { tags: ['damage'] });
A('prefix', 'physPct', 'Heavy', 'physPct', [...W, 'gloves', 'amulet'], [7, 13], [20, 36], { tags: ['physical'] });
A('prefix', 'emberPct', 'Kilnborn', 'emberPct', [...W, 'amulet', 'ring', 'head'], [7, 13], [20, 36], { tags: ['ember'] });
A('prefix', 'frostPct', 'Moonlit', 'frostPct', [...W, 'amulet', 'ring'], [7, 13], [20, 36], { tags: ['frost'], weight: 60 });
A('prefix', 'blightPct', 'Festering', 'blightPct', [...W, 'amulet', 'ring', 'quiver'], [7, 13], [20, 36], { tags: ['blight'], weight: 70 });
A('prefix', 'meleePct', 'Oathbound', 'meleePct', ['mace', 'maul', 'gloves', 'amulet'], [7, 12], [18, 34], { cls: 'cinder', tags: ['melee'] });
A('prefix', 'projPct', 'Fletched', 'projPct', ['bow', 'crossbow', 'quiver', 'gloves'], [7, 12], [18, 34], { cls: 'veil', tags: ['projectile'] });
A('prefix', 'trapPct', 'Snaring', 'trapPct', ['crossbow', 'quiver', 'gloves', 'belt'], [10, 18], [28, 50], { cls: 'veil', tags: ['trap'], weight: 70 });
A('prefix', 'areaPct', 'Sweeping', 'areaPct', [...W, 'amulet', 'shield'], [6, 11], [16, 30], { tags: ['area'] });
A('prefix', 'corePct', 'Fervent', 'corePct', [...W, 'gloves', 'amulet', 'quiver'], [8, 14], [22, 38], { tags: ['core'] });
A('prefix', 'basicPct', 'Plainspoken', 'basicPct', [...W, 'gloves', 'ring'], [8, 15], [24, 42], { tags: ['basic'] });
A('prefix', 'elitePct', 'Regicide’s', 'elitePct', [...W, 'amulet', 'head'], [6, 11], [16, 28], { tags: ['conditional'], minLvl: 3 });
A('prefix', 'burningPct', 'Pyre-Keeper’s', 'burningPct', ['mace', 'maul', 'ring', 'gloves'], [8, 14], [22, 36], { tags: ['ember', 'conditional'], cls: 'cinder' });
A('prefix', 'slowedPct', 'Stalker’s', 'slowedPct', ['bow', 'crossbow', 'ring', 'boots'], [8, 14], [20, 34], { tags: ['conditional'], cls: 'veil' });
A('prefix', 'executePct', 'Final', 'executePct', [...W, 'ring'], [10, 18], [26, 42], { tags: ['conditional'], minLvl: 4 });
A('prefix', 'healthyPct', 'Unscarred', 'healthyPct', [...J, 'chest'], [7, 12], [18, 30], { tags: ['conditional'] });
A('prefix', 'armor', 'Plated', 'armor', [...AR, 'offhand'], [4, 9], [40, 74], { tags: ['defense'], group: 'armorFlat' });
A('prefix', 'armorPct', 'Fortress', 'armorPct', ['chest', 'shield', 'head'], [8, 14], [22, 38], { tags: ['defense'] });
A('prefix', 'maxHp', 'Hale', 'maxHp', [...AR, ...J, 'shield'], [6, 13], [52, 88], { tags: ['life'], weight: 140 });
A('prefix', 'maxHpPct', 'Undying', 'maxHpPct', ['chest', 'belt', 'amulet'], [3, 5], [7, 12], { tags: ['life'], minLvl: 6, weight: 60 });
A('prefix', 'maxFocus', 'Clear-Eyed', 'maxFocus', ['head', ...J, 'offhand'], [5, 10], [18, 32], { tags: ['focus'] });
A('prefix', 'thorns', 'Bramble', 'thorns', ['shield', 'chest', 'gloves', 'boots'], [3, 7], [24, 46], { tags: ['retaliation'], cls: 'cinder' });
A('prefix', 'guardPct', 'Bastioned', 'guardPct', ['shield', 'chest', 'belt'], [8, 14], [20, 34], { cls: 'cinder', tags: ['defense'], weight: 60 });
A('prefix', 'traceDmg', 'Remembering', 'traceDmg', ['bow', 'crossbow', 'quiver', 'head'], [10, 18], [28, 48], { cls: 'veil', tags: ['mark'] });
A('suffix', 'might', 'of the Ox', 'might', ['mace', 'maul', 'shield', ...AR, ...J], [2, 4], [11, 20], { cls: 'cinder', tags: ['attribute'] });
A('suffix', 'finesse', 'of the Heron', 'finesse', ['bow', 'crossbow', 'quiver', ...AR, ...J], [2, 4], [11, 20], { cls: 'veil', tags: ['attribute'] });
A('suffix', 'will', 'of Vigil', 'will', [...J, 'head', 'offhand'], [2, 4], [11, 20], { tags: ['attribute'] });
A('suffix', 'vigor', 'of the Bear', 'vigor', [...AR, ...J, 'shield'], [2, 4], [11, 20], { tags: ['attribute'] });
A('suffix', 'allAttr', 'of the Fallen Star', 'allAttr', [...J, 'chest'], [1, 2], [6, 10], { tags: ['attribute'], minLvl: 6, weight: 40 });
A('suffix', 'attackSpeed', 'of Haste', 'attackSpeed', [...W, 'gloves', 'ring', 'quiver'], [4, 7], [11, 18], { tags: ['speed'] });
A('suffix', 'cdr', 'of Return', 'cdr', ['head', 'amulet', 'belt', 'offhand'], [3, 6], [9, 15], { tags: ['cooldown'] });
A('suffix', 'critChance', 'of the Needle', 'critChance', [...W, 'gloves', ...J], [2, 4], [6, 11], { tags: ['crit'] });
A('suffix', 'critDamage', 'of Ruin', 'critDamage', [...W, 'gloves', ...J], [10, 18], [32, 55], { tags: ['crit'] });
A('suffix', 'resEmber', 'of the Kiln', 'resEmber', [...AR, ...J, 'shield'], [6, 11], [20, 32], { tags: ['resist'] });
A('suffix', 'resFrost', 'of Hoarfrost', 'resFrost', [...AR, ...J, 'shield'], [6, 11], [20, 32], { tags: ['resist'] });
A('suffix', 'resBlight', 'of the Apothecary', 'resBlight', [...AR, ...J, 'shield'], [6, 11], [20, 32], { tags: ['resist'] });
A('suffix', 'resAll', 'of Shelter', 'resAll', ['shield', 'amulet', 'chest'], [3, 5], [10, 16], { tags: ['resist'], minLvl: 5, weight: 50 });
A('suffix', 'ailmentRes', 'of Clean Blood', 'ailmentRes', ['belt', 'boots', 'ring'], [8, 14], [20, 34], { tags: ['ailment'], weight: 60 });
A('suffix', 'moveSpeed', 'of Strides', 'moveSpeed', ['boots'], [4, 6], [10, 15], { tags: ['speed'], weight: 160 });
A('suffix', 'evadeRecharge', 'of the Moth', 'evadeRecharge', ['boots', 'belt'], [8, 14], [20, 32], { tags: ['evade'] });
A('suffix', 'block', 'of the Wall', 'block', ['shield'], [3, 5], [8, 12], { tags: ['defense'], cls: 'cinder', weight: 160 });
A('suffix', 'heatGain', 'of Embers', 'heatGain', ['mace', 'maul', 'shield', 'head', 'belt'], [8, 14], [22, 38], { tags: ['heat'], cls: 'cinder' });
A('suffix', 'focusOnHit', 'of Attention', 'focusOnHit', [...W, 'ring', 'gloves'], [1, 1], [3, 5], { tags: ['focus'] });
A('suffix', 'focusRegen', 'of Prayer', 'focusRegen', ['head', 'amulet', 'offhand'], [0.4, 0.7], [1.6, 2.6], { tags: ['focus'] });
A('suffix', 'lifeOnHit', 'of Leeches', 'lifeOnHit', [...W, 'ring'], [1, 1], [5, 9], { tags: ['life'], weight: 60 });
A('suffix', 'lifeOnKill', 'of the Vulture', 'lifeOnKill', [...W, ...J, 'gloves'], [2, 4], [14, 26], { tags: ['life'] });
A('suffix', 'burnChance', 'of Tinder', 'burnChance', [...W, 'gloves'], [6, 10], [16, 26], { tags: ['ailment', 'ember'] });
A('suffix', 'chillChance', 'of Winter', 'chillChance', [...W, 'gloves', 'quiver'], [6, 10], [16, 26], { tags: ['ailment', 'frost'] });
A('suffix', 'poisonChance', 'of Rot', 'poisonChance', [...W, 'gloves', 'quiver'], [6, 10], [16, 26], { tags: ['ailment', 'blight'] });
A('suffix', 'dotPct', 'of Lingering', 'dotPct', [...W, ...J], [8, 14], [22, 40], { tags: ['ailment'] });
A('suffix', 'potionPower', 'of the Brewer', 'potionPower', ['belt'], [10, 16], [26, 42], { tags: ['potion'], weight: 160 });
A('suffix', 'goldFind', 'of the Toll', 'goldFind', ['ring', 'belt', 'boots'], [10, 18], [32, 55], { tags: ['wealth'], weight: 60 });
A('suffix', 'magicFind', 'of Omens', 'magicFind', [...J, 'boots'], [6, 10], [16, 28], { tags: ['wealth'], weight: 50 });
A('suffix', 'rankCore', 'of Mastery', 'rankCore', ['gloves', 'amulet', 'offhand'], [1, 1], [1, 2], { tags: ['skill'], minLvl: 7, weight: 35 });
A('suffix', 'rankActive', 'of the Covenant', 'rankActive', ['amulet', 'head'], [1, 1], [1, 1], { tags: ['skill'], minLvl: 10, weight: 18 });
export const AFFIXES: Record<string, AffixDef> = Object.fromEntries(affixes.map((a) => [a.id, a]));
export const AFFIX_LIST = affixes;
/** Affix pairs that may not coexist on one item, by tag. */
export const AFFIX_EXCLUSIONS: [string, string][] = [['trap', 'basic'], ['ember', 'frost']];

export interface RelicDef { id: string; name: string; base: string; power: PowerId; fixed: StatBag; text: string; flavor: string; minLvl: number; cls?: ClassId }
const R = (d: RelicDef) => d;
export const RELICS: Record<string, RelicDef> = Object.fromEntries([
  R({ id: 'mournersTithe', name: 'Mourner’s Tithe', base: 'maul3', power: 'mournersTithe', cls: 'cinder', minLvl: 4, fixed: { areaPct: 15, emberPct: 15 }, text: 'Cinder Ring erupts a second time 0.6 s later for 60% damage.', flavor: 'It rang once for the dead. The second was for you.' }),
  R({ id: 'unspentBell', name: 'The Unspent Bell', base: 'mace4', power: 'unspentBell', cls: 'cinder', minLvl: 4, fixed: { attackSpeed: 10, basicPct: 25 }, text: 'The third verse of Iron Litany sends shockwaves in three directions.', flavor: 'Never struck. Never silent.' }),
  R({ id: 'lidlessWard', name: 'Lidless Ward', base: 'shield4', power: 'lidlessWard', cls: 'cinder', minLvl: 5, fixed: { block: 8, resFrost: 20 }, text: 'Blocking releases a chilling Frost nova for 120% weapon damage. 1.5 s cooldown.', flavor: 'It saw the blow before the hand did.' }),
  R({ id: 'palefinger', name: 'Palefinger', base: 'bow4', power: 'palefinger', cls: 'veil', minLvl: 4, fixed: { attackSpeed: 8, traceDmg: 20 }, text: 'Quickshot always leaves a Trace and looses a second arrow at 50% damage.', flavor: 'The string is hair. Nobody has asked whose.' }),
  R({ id: 'widowOfKilns', name: 'Widow of Kilns', base: 'crossbow3', power: 'widowOfKilns', cls: 'veil', minLvl: 5, fixed: { trapPct: 30, emberPct: 15 }, text: 'Snare Bloom also detonates for 180% weapon damage as Ember and burns.', flavor: 'She set the table for six and lit it.' }),
  R({ id: 'cartographersEyes', name: 'Cartographer’s Eyes', base: 'head4', power: 'cartographersEyes', minLvl: 4, fixed: { evadeCharges: 1, moveSpeed: 5 }, text: 'Evading leaves a burning trail and grants 20% more damage for 2 s.', flavor: 'The map was accurate. The land was not.' }),
  R({ id: 'starEatenHeart', name: 'Star-Eaten Heart', base: 'amulet4', power: 'starEatenHeart', minLvl: 6, fixed: { corePct: 30, maxHp: 20 }, text: 'Core skills cost no Focus while Focus is insufficient; they take 6% of maximum Health instead.', flavor: 'Still beating. Wrong rhythm.' }),
  R({ id: 'ninthToll', name: 'Ninth Ring of the Toll', base: 'ring6', power: 'ninthToll', minLvl: 5, fixed: { goldFind: 40, critChance: 4 }, text: 'Enemies you kill have a 35% chance to burst for 150% weapon damage as Ember.', flavor: 'Paid eight times. Kept the ninth.' }),
].map((r) => [r.id, r]));

/* ---- Glyphs ---- */
export type GlyphType = 'ember' | 'rime' | 'rot' | 'bone';
export const GLYPHS: Record<GlyphType, { name: string; weapon: StatId; armor: StatId; jewel: StatId; w: number[]; a: number[]; j: number[]; color: string }> = {
  ember: { name: 'Ember Glyph', weapon: 'emberPct', armor: 'resEmber', jewel: 'burnChance', w: [8, 14, 22], a: [7, 12, 18], j: [5, 8, 12], color: '#ff8147' },
  rime: { name: 'Rime Glyph', weapon: 'chillChance', armor: 'resFrost', jewel: 'cdr', w: [8, 13, 20], a: [7, 12, 18], j: [3, 5, 8], color: '#9fd8ff' },
  rot: { name: 'Rot Glyph', weapon: 'poisonChance', armor: 'resBlight', jewel: 'dotPct', w: [8, 13, 20], a: [7, 12, 18], j: [8, 14, 22], color: '#b98aff' },
  bone: { name: 'Bone Glyph', weapon: 'physPct', armor: 'maxHp', jewel: 'critDamage', w: [8, 14, 22], a: [12, 26, 48], j: [8, 14, 22], color: '#e8e0cf' },
};
export const GLYPH_TIERS = ['Lesser', 'Whole', 'Greater'];
export const glyphKey = (t: GlyphType, tier: number) => `${t}:${tier}`;
export const parseGlyph = (k: string): [GlyphType, number] => { const [t, n] = k.split(':'); return [t as GlyphType, Number(n)]; };

/* ---- Potions ---- */
export type PotionId = 'health' | 'focus' | 'cleanse' | 'tonic';
export const POTIONS: Record<PotionId, { name: string; text: string; color: string; price: number; cooldown: number }> = {
  health: { name: 'Red Draught', text: 'Restore 45% of maximum Health over 1.5 s.', color: '#e0453a', price: 18, cooldown: 4 },
  focus: { name: 'Blue Draught', text: 'Restore 60 Focus at once.', color: '#4f8fe6', price: 16, cooldown: 4 },
  cleanse: { name: 'White Draught', text: 'Remove all ailments and resist new ones for 4 s.', color: '#ece8dd', price: 20, cooldown: 8 },
  tonic: { name: 'Gold Tonic', text: '+25% to all resistances for 20 s.', color: '#e8b63c', price: 26, cooldown: 8 },
};
export const POTION_ORDER: PotionId[] = ['health', 'focus', 'cleanse', 'tonic'];
