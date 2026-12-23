/** Versioned ruleset. Bump RULESET_VERSION whenever any gameplay number changes. */
export const RULESET_VERSION = 'annex-1.0.0';

export const TICK_RATE = 64;
export const DT = 1 / TICK_RATE;
export const SNAPSHOT_EVERY = 2; // ticks -> 32 Hz
export const MAX_REWIND_TICKS = 13; // ~203 ms
export const HISTORY_TICKS = 16; // 250 ms

export const RULES = {
  buyTime: 20,
  roundTime: 105,
  armedTime: 35,
  armTime: 3.2,
  disarmTime: 8,
  disarmTimeKit: 5,
  roundEndTime: 5,
  halftimeTime: 8,
  warmupTime: 6,
  winBy: 2,
  maxRounds: 20,
  interactRange: 1.7,
  teamSize: 5,
} as const;

export interface MatchFormat {
  id: 'full' | 'short';
  name: string;
  roundsToWin: number;
  halfAfter: number;
  maxRounds: number;
}

export const FORMATS: Record<MatchFormat['id'], MatchFormat> = {
  full: { id: 'full', name: 'Full match', roundsToWin: 9, halfAfter: 8, maxRounds: 20 },
  short: { id: 'short', name: 'Short match', roundsToWin: 5, halfAfter: 4, maxRounds: 12 },
};

export const ECONOMY = {
  start: 800,
  cap: 12000,
  win: 3000,
  lossBase: 1900,
  lossStep: 400,
  lossMax: 3100,
  /** Attackers who time out without arming have their loss reward multiplied by this. */
  passiveLossFactor: 0.5,
  armPersonal: 300,
  armTeam: 600,
  disarmPersonal: 300,
  overtime: 9000,
} as const;

export const MOVE = {
  accel: 24,
  decel: 30,
  airAccel: 5,
  walkMult: 0.52,
  crouchMult: 0.4,
  gravity: 15,
  jumpVel: Math.sqrt(2 * 15 * 0.78),
  radius: 0.34,
  height: 1.78,
  crouchHeight: 1.24,
  eye: 1.62,
  crouchEye: 1.08,
  stepUp: 0.42,
  crouchTime: 0.16,
} as const;
