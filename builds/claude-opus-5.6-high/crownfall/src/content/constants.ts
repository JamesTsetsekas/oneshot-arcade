/** Global rules numbers. Everything the simulation, bots and tooltips share lives in `content/`. */
export const TICK_RATE = 30;
export const DT = 1 / TICK_RATE;
export const RULESET_VERSION = 'diadem-0.1.0';
export const PROTOCOL_VERSION = 1;

export type Team = 0 | 1 | 2; // 0 = Azure Concord, 1 = Coral Dominion, 2 = neutral
export const TEAM_NAMES = ['Azure Concord', 'Coral Dominion', 'Neutral'] as const;

export const MAX_LEVEL = 12;
/** Total XP needed to *reach* level index+1. */
export const XP_TABLE = [0, 230, 540, 930, 1400, 1960, 2620, 3380, 4240, 5210, 6290, 7480];
export const XP_RANGE = 13;
export const START_GOLD = 500;
export const PASSIVE_GOLD_PER_SEC = 2.1;
export const PASSIVE_GOLD_START = 30;

export const WAVE_FIRST = 15;
export const WAVE_INTERVAL = 30;
export const CAMP_FIRST = 40;
export const CAMP_RESPAWN = 75;
export const BUFF_CAMP_RESPAWN = 120;
export const CATALYST_FIRST = 210;
export const CATALYST_RESPAWN = 240;
export const COLOSSUS_FIRST = 540;
export const COLOSSUS_RESPAWN = 360;
export const SEAL_RESPAWN = 240;
export const CATALYST_BUFF_TIME = 240;
export const COLOSSUS_BUFF_TIME = 150;

export const RECALL_TIME = 7;
export const RECALL_TIME_EMPOWERED = 4;
export const RESPAWN_MIN = 7;
export const RESPAWN_MAX = 34;
export const FOUNTAIN_RADIUS = 8;

export const HERO_SIGHT = 11;
export const MINION_SIGHT = 8;
export const TOWER_SIGHT = 11;
export const WARD_SIGHT = 8;
export const WARD_DURATION = 90;
export const WARD_CHARGES = 2;
export const WARD_RECHARGE = 75;
export const WARD_RANGE = 5;
export const TEAM_WARD_CAP = 6;
export const VISION_GRACE = 0.1;

export const TOWER_RANGE = 7.5;
export const SELL_RATE = 0.65;
export const RIVER_SPEED = 0.3; // out-of-combat Aether current bonus
export const COMBAT_LOCKOUT = 4;

/** respawn = lerp(min,max) by level and match time */
export function respawnTime(level: number, time: number): number {
  const l = (level - 1) / (MAX_LEVEL - 1);
  const t = Math.min(1, time / 1100);
  return Math.round(RESPAWN_MIN + (RESPAWN_MAX - RESPAWN_MIN) * (0.6 * l + 0.4 * t));
}

/** Damage multiplier for a defense value (brief formula; mirrored and bounded below zero). */
export function defenseMultiplier(def: number): number {
  return 1 - def / (100 + Math.abs(def));
}

export function hasteToCdr(haste: number): number {
  return 100 / (100 + Math.max(0, haste));
}
/** From this time structures take steadily more damage (+12.5% per minute). */
export const SIEGE_FATIGUE_AT = 900;
