/** Calmfield / Riftstorm schedule from the brief. Times in seconds, radii in metres. */
export interface StormPhase { wait: number; shrink: number; from: number; to: number; dps: number }

export const STORM_PHASES: readonly StormPhase[] = [
  { wait: 90, shrink: 120, from: 430, to: 320, dps: 1 },
  { wait: 70, shrink: 90, from: 320, to: 210, dps: 2 },
  { wait: 55, shrink: 75, from: 210, to: 125, dps: 4 },
  { wait: 40, shrink: 60, from: 125, to: 70, dps: 7 },
  { wait: 30, shrink: 45, from: 70, to: 35, dps: 10 },
  // Moving endgame: 30 m field, 45-second legs, then collapse.
  { wait: 8, shrink: 45, from: 35, to: 30, dps: 12 },
  { wait: 0, shrink: 45, from: 30, to: 30, dps: 14 },
  { wait: 0, shrink: 45, from: 30, to: 0, dps: 18 },
];
/** Damage before the first contraction completes uses phase 1's rate. */
export const PACE = { standard: 1, swift: 0.5 } as const;
export type Pace = keyof typeof PACE;
