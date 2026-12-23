/** Versioned scoring and economy tables. Bump RULES_VERSION when any number here changes. */
import type { FareClass, Grade, StyleCategory } from "../core/events";
export const RULES_VERSION = 1;

export const TIERS = [1, 2, 3, 5] as const;
export const TIER_AT = [0, 120, 330, 640];
export const CHAIN_HOLD = 3.5, CHAIN_DRAIN = 260;
export const STYLE: Record<StyleCategory, { label: string; pts: number; tail: number }> = {
  near: { label: "Near Miss", pts: 80, tail: 6 }, needle: { label: "Thread the Needle", pts: 220, tail: 12 }, drift: { label: "Drift", pts: 0, tail: 7 },
  air: { label: "Airtime", pts: 0, tail: 9 }, oncoming: { label: "Oncoming", pts: 90, tail: 6 }, shortcut: { label: "Shortcut", pts: 300, tail: 16 },
  clean: { label: "Clean Sector", pts: 200, tail: 12 }, stop: { label: "Precision Stop", pts: 250, tail: 10 }, surge: { label: "Surge Start", pts: 40, tail: 3 }, grip: { label: "Grip Turn", pts: 60, tail: 4 },
};
/** Repeating one category earns less chain charge until something else happens. */
export const REPEAT = [1, 0.7, 0.45, 0.25, 0.12];
/** Repeating the same category in the same 35 m patch soon pays nothing at all. */
export const FARM_CELL = 35, FARM_TIME = 40, FARM = [1, 0.5, 0.2, 0];

export const CLASS: Record<FareClass, { label: string; min: number; max: number; base: number; perM: number; pickup: number; tier: number }> = {
  short: { label: "Short", min: 230, max: 520, base: 300, perM: 0.9, pickup: 9, tier: 1 },
  medium: { label: "Medium", min: 520, max: 900, base: 550, perM: 1.1, pickup: 10, tier: 2 },
  long: { label: "Long", min: 900, max: 1700, base: 900, perM: 1.35, pickup: 12, tier: 3 },
  special: { label: "Express", min: 700, max: 1500, base: 1600, perM: 1.8, pickup: 8, tier: 3 },
};
export const GRADE_TIME: Record<Grade, number> = { Blazing: 5, Fast: 3, Close: 1, Late: 0, Failed: 0 };
export const GRADE_PAY: Record<Grade, number> = { Blazing: 0.6, Fast: 0.3, Close: 0.1, Late: 0, Failed: 0 };
/** Boarding grants `pickup + PICKUP_PAR * par` seconds. */
/** Shift time per pickup shrinks as the run goes on, so no loop is infinite. */
export const PICKUP_PAR = 0.7;
export const fade = (deliveries: number): number => Math.max(0.45, 1 - 0.025 * deliveries);
export const gradeFor = (left: number, patience: number): Grade => { const f = left / patience; return f >= 0.25 ? "Blazing" : f >= 0.1 ? "Fast" : f > 0 ? "Close" : left > -2 ? "Late" : "Failed"; };
export const parTime = (dist: number, turns: number): number => 4 + dist / 17.5 + turns * 1.1;
export const PATIENCE = 1.32;
export const RANKS: [string, number][] = [["S", 45000], ["A", 26000], ["B", 14000], ["C", 6000], ["D", 0]];
export const rankFor = (score: number, k = 1): string => RANKS.find(([, s]) => score >= s * k)![0];
export const PENALTY = { respawnTime: 3, respawnScore: 250, scare: 100 };
