/** Movement, health and match tuning. Data only. */
export const TICK_RATE = 60;
export const DT = 1 / TICK_RATE;

export const MOVE = {
  stand: 5.2, crouch: 2.8, sprint: 7.1, accel: 32, decel: 38, airControl: 0.2,
  gravity: 15, jumpVel: Math.sqrt(2 * 15 * 0.85), step: 0.45, airStep: 0.25, radius: 0.34,
  standHeight: 1.8, crouchHeight: 1.25, eyeStand: 1.68, eyeCrouch: 1.15, crouchTime: 0.18,
  sprintIn: 0.12, mantleMin: 0.6, mantleMax: 1.35, mantleTime: 0.42,
} as const;

export const HEALTH = { max: 100, regenDelay: 5, regenRate: 22 } as const;
export const MELEE = { range: 1.9, damage: 55, hitAt: 0.13, time: 0.62, arc: 0.6 } as const;

export interface MatchRules {
  scoreLimit: number; timeLimit: number; warmup: number; respawn: number; postMatch: number;
  suddenTime: number; suddenScore: number; teamSize: number; bots: boolean; botSkill: BotSkill; unlockAll: boolean;
}
export type BotSkill = 'easy' | 'normal' | 'hard';
export const TEAM_CLASH: MatchRules = {
  scoreLimit: 75, timeLimit: 480, warmup: 6, respawn: 3, postMatch: 20, suddenTime: 60, suddenScore: 5, teamSize: 6,
  bots: true, botSkill: 'normal', unlockAll: false,
};
export const SPAWN = { protectTime: 2, protectDist: 5, unsafeDist: 24 } as const;
export const SCORE = { kill: 100, assist: 50, headshot: 25, supportDestroyed: 50, equipDestroyed: 25 } as const;
export const TEAM_NAMES = ['Tidewatch', 'Ironquay'] as const;
export const REWIND_MAX = 0.2;
