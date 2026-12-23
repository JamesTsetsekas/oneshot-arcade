import type { CampType, ObjectiveType } from './map';
export type MinionType = 'guard' | 'bolt' | 'siege' | 'vanguard';
export interface NpcDef { name: string; hp: number; hpMin: number; ad: number; adMin: number; as: number; armor: number; ward: number; range: number; ms: number; radius: number; gold: number; xp: number; missile?: number; sight?: number }
/** `hpMin` / `adMin` are growth per match minute. */
export const MINIONS: Record<MinionType, NpcDef> = {
  guard: { name: 'Guard Minion', hp: 440, hpMin: 22, ad: 13, adMin: 0.9, as: 0.8, armor: 8, ward: 0, range: 1.5, ms: 3.25, radius: 0.42, gold: 22, xp: 34 },
  bolt: { name: 'Bolt Minion', hp: 290, hpMin: 15, ad: 23, adMin: 1.6, as: 0.65, armor: 0, ward: 0, range: 5.2, ms: 3.25, radius: 0.38, gold: 17, xp: 24, missile: 11 },
  siege: { name: 'Siege Minion', hp: 760, hpMin: 48, ad: 42, adMin: 3, as: 0.5, armor: 20, ward: 0, range: 6.4, ms: 3.25, radius: 0.6, gold: 52, xp: 62, missile: 10 },
  vanguard: { name: 'Vanguard', hp: 1700, hpMin: 90, ad: 95, adMin: 5, as: 0.7, armor: 45, ward: 30, range: 1.9, ms: 3.25, radius: 0.75, gold: 60, xp: 80 },
};
export interface MonsterDef extends NpcDef { count: number; big?: boolean; trait: string }
export const MONSTERS: Record<CampType, MonsterDef> = {
  thornling: { name: 'Thornling', hp: 250, hpMin: 18, ad: 10, adMin: 1.1, as: 0.8, armor: 5, ward: 5, range: 1.5, ms: 3.8, radius: 0.45, gold: 24, xp: 32, count: 3, trait: 'Fast, weak, attacks in a pack.' },
  lanternback: { name: 'Lanternback', hp: 800, hpMin: 55, ad: 34, adMin: 2.8, as: 0.45, armor: 30, ward: 10, range: 4.8, ms: 2.6, radius: 0.85, gold: 74, xp: 98, count: 1, missile: 9, big: true, trait: 'Slow heavy shots. Armored against blades.' },
  brasswing: { name: 'Brasswing', hp: 370, hpMin: 26, ad: 17, adMin: 1.6, as: 0.7, armor: 5, ward: 15, range: 4.4, ms: 3.8, radius: 0.5, gold: 36, xp: 48, count: 2, missile: 12, trait: 'A ranged pair.' },
  cairnhound: { name: 'Cairn Hound', hp: 780, hpMin: 54, ad: 34, adMin: 2.8, as: 0.75, armor: 15, ward: 25, range: 1.8, ms: 4.1, radius: 0.75, gold: 74, xp: 98, count: 1, big: true, trait: 'Hits fast and hard.' },
  cinderhorn: { name: 'Cinderhorn', hp: 1150, hpMin: 80, ad: 42, adMin: 3.4, as: 0.6, armor: 20, ward: 20, range: 2, ms: 3.8, radius: 0.95, gold: 90, xp: 130, count: 1, big: true, trait: 'Grants Cinder Boon: +12% damage dealt for 100s.' },
  deepnewt: { name: 'Deepwell Newt', hp: 1150, hpMin: 80, ad: 40, adMin: 3.4, as: 0.65, armor: 20, ward: 20, range: 2, ms: 3.8, radius: 0.95, gold: 90, xp: 130, count: 1, big: true, trait: 'Grants Wellspring: +15 Haste and fast resource regeneration for 100s.' },
};
export const OBJECTIVE_UNITS: Record<ObjectiveType, NpcDef & { teamGold: number; text: string }> = {
  gale: { name: 'Gale Catalyst', hp: 2900, hpMin: 190, ad: 88, adMin: 6, as: 0.6, armor: 35, ward: 35, range: 4.6, ms: 3.6, radius: 1.2, gold: 40, xp: 150, missile: 11, teamGold: 110, text: 'Team buff: 18% Move Speed out of combat for 4 minutes.' },
  stone: { name: 'Stone Catalyst', hp: 3300, hpMin: 200, ad: 100, adMin: 6, as: 0.5, armor: 50, ward: 25, range: 2.4, ms: 3.2, radius: 1.3, gold: 40, xp: 150, teamGold: 110, text: 'Team buff: 25% more damage to structures for 4 minutes.' },
  colossus: { name: 'Aether Colossus', hp: 7200, hpMin: 260, ad: 170, adMin: 7, as: 0.55, armor: 60, ward: 60, range: 3.6, ms: 2.6, radius: 1.9, gold: 80, xp: 320, teamGold: 220, text: 'Team buff: nearby minions are empowered and Recall takes 4s, for 150 seconds.' },
};
export type StructKey = 'outer' | 'inner' | 'guard' | 'seal' | 'core' | 'engine';
export const STRUCT_STATS: Record<StructKey, { name: string; hp: number; ad: number; armor: number; ward: number; radius: number; gold: number; teamGold: number }> = {
  outer: { name: 'Outer Tower', hp: 1650, ad: 120, armor: 35, ward: 35, radius: 1.25, gold: 120, teamGold: 130 },
  inner: { name: 'Inner Tower', hp: 1900, ad: 140, armor: 40, ward: 45, radius: 1.25, gold: 120, teamGold: 130 },
  guard: { name: 'Seal Guard Tower', hp: 2150, ad: 155, armor: 50, ward: 50, radius: 1.3, gold: 120, teamGold: 130 },
  seal: { name: 'Seal', hp: 1600, ad: 0, armor: 25, ward: 25, radius: 1.35, gold: 50, teamGold: 50 },
  core: { name: 'Core Tower', hp: 1900, ad: 155, armor: 50, ward: 50, radius: 1.25, gold: 40, teamGold: 40 },
  engine: { name: 'Crown Engine', hp: 3200, ad: 0, armor: 30, ward: 30, radius: 2.4, gold: 0, teamGold: 0 },
};
