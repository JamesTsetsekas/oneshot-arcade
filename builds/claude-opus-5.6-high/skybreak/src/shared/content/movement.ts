/** Movement constants from the brief; both predictor and server read this table. */
export const MOVE = {
  walk: 4.8, run: 5.8, sprint: 7.3, crouch: 2.8, swim: 4.2, swimSprint: 5.2,
  energy: 5, energyDelay: 1.25, energyRegen: 1.6,
  slideMin: 5.5, slideTime: 1, slideGate: 1.2, slideSpeed: 9,
  accel: 52, airAccel: 14, gravity: 22, jump: 6.3, step: 0.46,
  mantleMin: 0.55, mantleMax: 1.5,
  swimDepth: 1.1, maxSlope: 1.22,
  zipSpeed: 13.5, ascSpeed: 9,
  fallSafe: 13.5, fallDamage: 7.5, landingGrace: 8,
  freefallMin: 24, freefallMax: 44, freefallSide: 21,
  glideSink: 6.2, glideDive: 13, glideSpeed: 15.5, autoSail: 48, sailMinAlt: 5,
} as const;
