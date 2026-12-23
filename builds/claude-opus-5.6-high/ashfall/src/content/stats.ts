export type DamageType = 'physical' | 'ember' | 'frost' | 'blight';
export type ClassId = 'cinder' | 'veil';
export type AttrId = 'might' | 'finesse' | 'will' | 'vigor';

/** Every modifiable stat. `pct` stats are stored as whole percentages (12 = 12%). */
export const STATS = {
  might: ['Might', 'flat'], finesse: ['Finesse', 'flat'], will: ['Will', 'flat'], vigor: ['Vigor', 'flat'], allAttr: ['all attributes', 'flat'],
  maxHp: ['maximum Health', 'flat'], maxHpPct: ['maximum Health', 'pct'], maxFocus: ['maximum Focus', 'flat'],
  hpRegen: ['Health per second', 'flat'], focusRegen: ['Focus per second', 'flat'], focusOnHit: ['Focus on basic hit', 'flat'],
  lifeOnHit: ['Health on basic hit', 'flat'], lifeOnKill: ['Health on kill', 'flat'], focusOnKill: ['Focus on kill', 'flat'],
  armor: ['Armor', 'flat'], armorPct: ['Armor', 'pct'],
  resEmber: ['Ember resistance', 'pct'], resFrost: ['Frost resistance', 'pct'], resBlight: ['Blight resistance', 'pct'], resAll: ['all resistances', 'pct'],
  ailmentRes: ['ailment resistance', 'pct'],
  addPhysical: ['Physical damage to attacks', 'flat'], addEmber: ['Ember damage to attacks', 'flat'], addFrost: ['Frost damage to attacks', 'flat'], addBlight: ['Blight damage to attacks', 'flat'],
  dmgPct: ['damage', 'pct'], physPct: ['Physical damage', 'pct'], emberPct: ['Ember damage', 'pct'], frostPct: ['Frost damage', 'pct'], blightPct: ['Blight damage', 'pct'],
  meleePct: ['melee damage', 'pct'], projPct: ['projectile damage', 'pct'], trapPct: ['trap damage', 'pct'], areaPct: ['area damage', 'pct'], corePct: ['core skill damage', 'pct'], basicPct: ['basic attack damage', 'pct'],
  elitePct: ['damage to elites and bosses', 'pct'], burningPct: ['damage to burning enemies', 'pct'], slowedPct: ['damage to slowed enemies', 'pct'], executePct: ['damage to enemies below 35% Health', 'pct'], healthyPct: ['damage while above 80% Health', 'pct'],
  attackSpeed: ['attack and cast speed', 'pct'], cdr: ['cooldown recovery', 'pct'], critChance: ['critical chance', 'pct'], critDamage: ['critical damage', 'pct'],
  moveSpeed: ['movement speed', 'pct'], evadeRecharge: ['evade recovery', 'pct'], evadeCharges: ['evade charges', 'flat'],
  block: ['block chance', 'pct'], thorns: ['retaliation damage', 'flat'], thornsPct: ['retaliation damage', 'pct'], heatGain: ['Heat gained', 'pct'], guardPct: ['Guard strength', 'pct'],
  traceDmg: ['Trace detonation damage', 'pct'], traceMax: ['maximum Trace marks', 'flat'], trapCount: ['maximum traps', 'flat'],
  burnChance: ['chance to Burn', 'pct'], chillChance: ['chance to Chill', 'pct'], poisonChance: ['chance to Poison', 'pct'], dotPct: ['damage over time', 'pct'],
  potionPower: ['potion effect', 'pct'], goldFind: ['gold found', 'pct'], magicFind: ['better loot chance', 'pct'], xpGain: ['experience gained', 'pct'],
  rankCore: ['to core skill rank', 'flat'], rankActive: ['to all active skill ranks', 'flat'],
} as const satisfies Record<string, readonly [string, 'flat' | 'pct']>;

export type StatId = keyof typeof STATS;
export type StatBag = Partial<Record<StatId, number>>;

export function formatStat(id: StatId, v: number): string {
  const [label, kind] = STATS[id];
  const n = Math.abs(v) >= 10 || Number.isInteger(v) ? Math.round(v) : Math.round(v * 10) / 10;
  return `${v >= 0 ? '+' : ''}${n}${kind === 'pct' ? '%' : ''} ${label}`;
}
export function addBag(into: StatBag, bag: StatBag, mul = 1) {
  for (const k in bag) into[k as StatId] = (into[k as StatId] ?? 0) + bag[k as StatId]! * mul;
}

export const CAPS = { res: 75, armorDr: 0.75, block: 60, critChance: 75, moveSpeed: 40, cdr: 45, attackSpeed: 100, ailmentRes: 80 } as const;
export const DAMAGE_LABEL: Record<DamageType, string> = { physical: 'Physical', ember: 'Ember', frost: 'Frost', blight: 'Blight' };
export const LEVEL_CAP = 20;
/** XP required to go from `level` to `level + 1`. */
export const xpToNext = (level: number) => Math.round(55 * Math.pow(level, 1.55) + 35);

export interface ClassDef {
  id: ClassId; name: string; title: string; blurb: string; resource: string; resourceBlurb: string;
  attrs: Record<AttrId, number>; hp: number; hpPerLevel: number; mainAttr: AttrId;
  basic: string; core: string; startItems: string[]; difficulty: string;
}
export const CLASSES: Record<ClassId, ClassDef> = {
  cinder: {
    id: 'cinder', name: 'Cinder Vow', title: 'Armored close-range battlemage',
    blurb: 'Stand where the blows land. Blocked and endured damage becomes Heat; Heat becomes fire.',
    resource: 'Heat', resourceBlurb: 'Blocking and taking damage builds Heat. Cinder Ring and Furnace Heart burn it.',
    attrs: { might: 14, finesse: 7, will: 10, vigor: 13 }, hp: 112, hpPerLevel: 15, mainAttr: 'might',
    basic: 'ironLitany', core: 'brandArc', startItems: ['mace1', 'shield1', 'chest1'], difficulty: 'Forgiving, up close',
  },
  veil: {
    id: 'veil', name: 'Veil Ranger', title: 'Mobile bow and trap specialist',
    blurb: 'Keep moving. Every shot loosed on the run leaves a Trace, and every Trace is a debt you can call in.',
    resource: 'Trace', resourceBlurb: 'Basic shots after moving 2 m mark the target. Ghostline detonates every mark.',
    attrs: { might: 7, finesse: 15, will: 11, vigor: 9 }, hp: 90, hpPerLevel: 12, mainAttr: 'finesse',
    basic: 'quickshot', core: 'splinterVolley', startItems: ['bow1', 'quiver1', 'chest1'], difficulty: 'Fragile, all about position',
  },
};

export const ATTR_INFO: Record<AttrId, { name: string; lines: string[] }> = {
  might: { name: 'Might', lines: ['+1% damage for Cinder Vow', '+2 Armor', '+0.5 retaliation'] },
  finesse: { name: 'Finesse', lines: ['+1% damage for Veil Ranger', '+0.25% critical chance'] },
  will: { name: 'Will', lines: ['+1 maximum Focus', '+0.5% Ember, Frost and Blight damage', '+0.25% to all resistances'] },
  vigor: { name: 'Vigor', lines: ['+5 maximum Health', '+0.5% ailment resistance'] },
};
