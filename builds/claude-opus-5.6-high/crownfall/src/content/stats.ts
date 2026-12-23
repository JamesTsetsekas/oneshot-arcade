export const STAT_KEYS = ['hp', 'hpRegen', 'res', 'resRegen', 'ad', 'ap', 'as', 'armor', 'ward', 'ms', 'msPct', 'haste', 'crit', 'arPen', 'wardPen', 'healPow'] as const;
export type StatKey = (typeof STAT_KEYS)[number];
export type StatMods = Partial<Record<StatKey, number>>;
export type Stats = Record<StatKey, number>;
export const emptyStats = (): Stats => Object.fromEntries(STAT_KEYS.map((k) => [k, 0])) as Stats;

export const STAT_LABEL: Record<StatKey, string> = {
  hp: 'Health', hpRegen: 'Health / 5s', res: 'Mana', resRegen: 'Resource regen', ad: 'Attack Damage', ap: 'Ability Power', as: 'Attack Speed',
  armor: 'Armor', ward: 'Ward', ms: 'Move Speed', msPct: 'Move Speed', haste: 'Haste', crit: 'Critical Chance', arPen: 'Armor Penetration', wardPen: 'Ward Penetration', healPow: 'Heal & Shield Power',
};
const PCT = new Set<StatKey>(['as', 'msPct', 'crit', 'arPen', 'wardPen', 'healPow', 'resRegen']);
export function formatStat(k: StatKey, v: number): string {
  if (k === 'ms') return `+${v.toFixed(2)} m/s`;
  if (k === 'hpRegen') return `+${(v * 5).toFixed(0)}`;
  return PCT.has(k) ? `+${Math.round(v * 100)}%` : `+${Math.round(v)}`;
}
