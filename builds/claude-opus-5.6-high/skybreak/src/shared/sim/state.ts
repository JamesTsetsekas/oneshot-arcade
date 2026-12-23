import type { Stack } from '../content/items';

export const MODE = { FOOT: 0, SWIM: 1, MANTLE: 2, ZIP: 3, ASCEND: 4, SKIFF: 5, FREEFALL: 6, GLIDE: 7, GRAPPLE: 8, DEAD: 9 } as const;
export type Mode = (typeof MODE)[keyof typeof MODE];

export const B = { JUMP: 1, SPRINT: 2, CROUCH: 4, FIRE: 8, ADS: 16, RELOAD: 32, MELEE: 64, SAIL: 128, USE: 256, SHOULDER: 512 } as const;

/** One sequenced input frame. */
export interface Cmd {
  seq: number; dt: number;
  mx: number; mz: number;      // strafe / forward, -1..1
  yaw: number; pitch: number;
  b: number; slot: number;
  vt: number;                  // server time the shooter was seeing (lag compensation)
}

/** Everything the server owns and the client predicts for one player. Plain numbers, cheap to clone. */
export interface PlayerSim {
  id: number;
  x: number; y: number; z: number; vx: number; vy: number; vz: number;
  yaw: number; pitch: number;
  mode: Mode; grounded: number; crouch: number; sprint: number;
  energy: number; energyDelay: number;
  slideT: number; slideGate: number; coyote: number;
  prevB: number; shoulder: number;
  ax: number; ay: number; az: number; bx: number; by: number; bz: number; mt: number; md: number; // mantle from/to
  link: number; linkT: number; linkDir: number; // zip / ascender
  sailOk: number; safeFall: number; modeT: number;
  // weapon handling
  slots: (Stack | null)[]; ammo: number[]; slot: number;
  equipT: number; cool: number; reloadT: number; bloom: number; shotIdx: number; recP: number; recY: number; charge: number;
  useT: number; useItem: number; shots: number; ads: number; sinceShot: number;
  // vitals (server authoritative, never predicted)
  hp: number; aegis: number; reserve: number; aegisDelay: number;
}

export function newPlayer(id: number, x: number, y: number, z: number, yaw: number): PlayerSim {
  return {
    id, x, y, z, vx: 0, vy: 0, vz: 0, yaw, pitch: 0, mode: MODE.FOOT, grounded: 0, crouch: 0, sprint: 0, energy: 5, energyDelay: 0,
    slideT: 0, slideGate: 0, coyote: 0, prevB: 0, shoulder: 1, ax: 0, ay: 0, az: 0, bx: 0, by: 0, bz: 0, mt: 0, md: 0, link: -1, linkT: 0, linkDir: 1,
    sailOk: 0, safeFall: 0, modeT: 0, slots: [null, null, null, null, null], ammo: [0, 0, 0, 0], slot: 0, equipT: 0, cool: 0, reloadT: 0, bloom: 0, shotIdx: 0,
    recP: 0, recY: 0, charge: 0, useT: 0, useItem: -1, shots: 0, ads: 0, sinceShot: 9, hp: 100, aegis: 50, reserve: 0, aegisDelay: 0,
  };
}

export function clonePlayer(s: PlayerSim): PlayerSim {
  return { ...s, slots: s.slots.map((k) => (k ? { ...k } : null)), ammo: s.ammo.slice() };
}

export const STAND_H = 1.8, CROUCH_H = 1.25, RADIUS = 0.35;
export const bodyHeight = (s: { crouch: number; slideT: number; mode: number }): number => (s.mode === MODE.SWIM ? 1.5 : s.crouch || s.slideT > 0 ? CROUCH_H : STAND_H);
