export type WeaponClass = 'tool' | 'sidearm' | 'smg' | 'rifle' | 'precision' | 'heavy';
export type WeaponId =
  | 'tool' | 'vela' | 'rook' | 'needle' | 'kite' | 'vectora' | 'aster' | 'krait' | 'lumen'
  | 'longglass' | 'sable' | 'rampart' | 'atlas';

export interface WeaponDef {
  id: WeaponId;
  name: string;
  cls: WeaponClass;
  slot: 0 | 1 | 2;
  price: number;
  blurb: string;
  mag: number;
  reserve: number;
  rpm: number;
  auto: boolean;
  /** rounds per trigger pull (burst weapons) */
  burst: number;
  burstRpm: number;
  pellets: number;
  damage: number;
  /** fraction of ballistic damage that passes through armor */
  armorPen: number;
  headMult: number;
  /** damage multiplier per 10 m travelled */
  falloff: number;
  /** penetration energy: metres of reference material */
  penetration: number;
  /** base cone half-angle in degrees when stationary */
  spread: number;
  crouchSpread: number;
  moveSpread: number;
  airSpread: number;
  /** extra spread per sustained shot, capped */
  sustain: number;
  sustainMax: number;
  /** cumulative recoil control points [pitchUp, yawRight] in degrees, spread evenly over the magazine portion `recoilShots` */
  recoil: [number, number][];
  recoilShots: number;
  recovery: number;
  reload: number;
  /** shells loaded one at a time */
  shellReload?: boolean;
  draw: number;
  speed: number;
  reward: number;
  scope?: { fovs: number[]; speedMult: number; hipSpread: number; overlay: boolean };
  /** sound audible radius in metres */
  loud: number;
}

const HIP = { crouchSpread: 0.8, headMult: 3.8 };

export const WEAPONS: Record<WeaponId, WeaponDef> = {
  tool: {
    ...HIP, id: 'tool', name: 'Breach Tool', cls: 'tool', slot: 2, price: 0, blurb: 'Short directional strike. Fastest carry speed.',
    mag: 0, reserve: 0, rpm: 95, auto: true, burst: 1, burstRpm: 0, pellets: 1, damage: 42, armorPen: 0.8, falloff: 1, penetration: 0,
    spread: 0, moveSpread: 0, airSpread: 0, sustain: 0, sustainMax: 0, recoil: [[0, 0]], recoilShots: 1, recovery: 0.2, reload: 0, draw: 0.45, speed: 5.5, reward: 700, loud: 10,
  },
  vela: {
    ...HIP, id: 'vela', name: 'P-5 Vela', cls: 'sidearm', slot: 1, price: 300, blurb: 'Balanced 15-round starter sidearm.',
    mag: 15, reserve: 45, rpm: 380, auto: false, burst: 1, burstRpm: 0, pellets: 1, damage: 29, armorPen: 0.56, falloff: 0.9, penetration: 0.18,
    spread: 0.32, moveSpread: 1.5, airSpread: 6, sustain: 0.22, sustainMax: 1.3, recoil: [[0, 0], [2.6, 0.3], [4.2, -0.3]], recoilShots: 8, recovery: 0.32, reload: 2.0, draw: 0.5, speed: 5.2, reward: 250, loud: 45,
  },
  rook: {
    ...HIP, id: 'rook', name: 'Rook .44', cls: 'sidearm', slot: 1, price: 700, blurb: 'Six precise, armor-pressing shots. Heavy kick.',
    mag: 6, reserve: 24, rpm: 165, auto: false, burst: 1, burstRpm: 0, pellets: 1, damage: 56, armorPen: 0.86, falloff: 0.87, penetration: 0.42,
    spread: 0.24, moveSpread: 3.8, airSpread: 9, sustain: 1.0, sustainMax: 3, recoil: [[0, 0], [5, 0.7], [9, -0.6]], recoilShots: 4, recovery: 0.62, reload: 2.6, draw: 0.65, speed: 5.1, reward: 250, loud: 60,
  },
  needle: {
    ...HIP, id: 'needle', name: 'Needle-9', cls: 'sidearm', slot: 1, price: 900, blurb: 'Compact automatic. A close-range emergency exit.',
    mag: 20, reserve: 60, rpm: 860, auto: true, burst: 1, burstRpm: 0, pellets: 1, damage: 22, armorPen: 0.58, falloff: 0.82, penetration: 0.12,
    spread: 0.75, moveSpread: 1.4, airSpread: 5, sustain: 0.16, sustainMax: 2, recoil: [[0, 0], [2.6, -0.5], [5, 0.8], [6.4, 2.2]], recoilShots: 18, recovery: 0.4, reload: 2.1, draw: 0.5, speed: 5.2, reward: 350, loud: 42,
  },
  kite: {
    ...HIP, id: 'kite', name: 'Kite-9', cls: 'smg', slot: 0, price: 1250, blurb: 'Mobile and forgiving. Weak against armor.',
    mag: 32, reserve: 96, rpm: 750, auto: true, burst: 1, burstRpm: 0, pellets: 1, damage: 27, armorPen: 0.57, falloff: 0.86, penetration: 0.16,
    spread: 0.5, moveSpread: 1.15, airSpread: 4.5, sustain: 0.06, sustainMax: 1, recoil: [[0, 0], [2, 0.3], [3.6, 0.9], [4.4, -0.6], [4.8, -1.4], [5, 0.6]], recoilShots: 28, recovery: 0.36, reload: 2.2, draw: 0.6, speed: 5.0, reward: 500, loud: 48,
  },
  vectora: {
    ...HIP, id: 'vectora', name: 'Vectora-7', cls: 'smg', slot: 0, price: 1700, blurb: 'Very high rate, sharp early climb. Built for entries.',
    mag: 28, reserve: 112, rpm: 980, auto: true, burst: 1, burstRpm: 0, pellets: 1, damage: 26, armorPen: 0.63, falloff: 0.82, penetration: 0.16,
    spread: 0.6, moveSpread: 1.0, airSpread: 4.5, sustain: 0.07, sustainMax: 1.2, recoil: [[0, 0], [3.8, -0.4], [6, -1], [6.8, 0.6], [7, 2], [7, 0.8]], recoilShots: 26, recovery: 0.4, reload: 2.4, draw: 0.6, speed: 5.0, reward: 500, loud: 50,
  },
  aster: {
    ...HIP, id: 'aster', name: 'Aster 4', cls: 'rifle', slot: 0, price: 2650, blurb: 'Controllable all-purpose rifle. Helmet-lethal inside 25 m.',
    mag: 30, reserve: 90, rpm: 690, auto: true, burst: 1, burstRpm: 0, pellets: 1, damage: 35, armorPen: 0.79, falloff: 0.978, penetration: 0.45,
    spread: 0.17, moveSpread: 4.2, airSpread: 9, sustain: 0.035, sustainMax: 0.7, recoil: [[0, 0], [3.1, -0.2], [5.6, 0.5], [6.9, 1.5], [7.3, 0.2], [7.5, -1.7], [7.6, -0.6], [7.7, 1.2]], recoilShots: 30, recovery: 0.42, reload: 2.8, draw: 0.8, speed: 4.7, reward: 300, loud: 65,
  },
  krait: {
    ...HIP, id: 'krait', name: 'Krait 7', cls: 'rifle', slot: 0, price: 2900, blurb: 'Slower heavy rifle. Helmets do not save anyone.',
    mag: 26, reserve: 78, rpm: 560, auto: true, burst: 1, burstRpm: 0, pellets: 1, damage: 40, armorPen: 0.82, falloff: 0.982, penetration: 0.55,
    spread: 0.22, moveSpread: 4.6, airSpread: 9, sustain: 0.05, sustainMax: 0.9, recoil: [[0, 0], [4.2, 0.4], [7.4, -0.4], [9, -2.2], [9.4, -1], [9.6, 1.6], [9.8, 2.8], [9.9, 0.4]], recoilShots: 26, recovery: 0.5, reload: 2.7, draw: 0.85, speed: 4.7, reward: 300, loud: 68,
  },
  lumen: {
    ...HIP, id: 'lumen', name: 'Lumen Burst', cls: 'rifle', slot: 0, price: 2350, blurb: 'Three-round bursts, superb first shot. Missing is costly.',
    mag: 27, reserve: 81, rpm: 150, auto: false, burst: 3, burstRpm: 900, pellets: 1, damage: 34, armorPen: 0.74, falloff: 0.97, penetration: 0.4,
    spread: 0.1, moveSpread: 4.0, airSpread: 9, sustain: 0.13, sustainMax: 0.8, recoil: [[0, 0], [1.6, 0.25], [3.2, -0.3], [4.4, 0.2]], recoilShots: 10, recovery: 0.3, reload: 2.5, draw: 0.75, speed: 4.75, reward: 300, loud: 62,
  },
  longglass: {
    ...HIP, id: 'longglass', name: 'Longglass M2', cls: 'precision', slot: 0, price: 4650, blurb: 'Bolt-action scope rifle. One round to the torso.',
    mag: 5, reserve: 20, rpm: 42, auto: false, burst: 1, burstRpm: 0, pellets: 1, damage: 122, armorPen: 0.96, falloff: 0.995, penetration: 0.8,
    spread: 0.03, moveSpread: 6, airSpread: 12, sustain: 0, sustainMax: 0, recoil: [[0, 0], [3.4, 0.4]], recoilShots: 2, recovery: 0.7, reload: 3.4, draw: 1.1, speed: 4.3, reward: 100, loud: 85,
    scope: { fovs: [34, 14], speedMult: 0.55, hipSpread: 4.5, overlay: true },
  },
  sable: {
    ...HIP, id: 'sable', name: 'Sable DMR', cls: 'precision', slot: 0, price: 3100, blurb: 'Semi-automatic scoped rifle. Two hits to the body.',
    mag: 12, reserve: 48, rpm: 210, auto: false, burst: 1, burstRpm: 0, pellets: 1, damage: 62, armorPen: 0.86, falloff: 0.985, penetration: 0.6,
    spread: 0.08, moveSpread: 5, airSpread: 10, sustain: 0.18, sustainMax: 1.1, recoil: [[0, 0], [2.6, -0.3], [4.4, 0.6]], recoilShots: 6, recovery: 0.45, reload: 2.9, draw: 0.95, speed: 4.4, reward: 200, loud: 75,
    scope: { fovs: [44], speedMult: 0.65, hipSpread: 2.6, overlay: true },
  },
  rampart: {
    ...HIP, id: 'rampart', name: 'Rampart 12', cls: 'heavy', slot: 0, price: 1900, blurb: 'Pump shotgun. Owns a doorway, nothing else.',
    mag: 7, reserve: 28, rpm: 72, auto: false, burst: 1, burstRpm: 0, pellets: 9, damage: 23, armorPen: 0.6, headMult: 2, falloff: 0.55, penetration: 0.05,
    spread: 2.3, moveSpread: 0.9, airSpread: 3, sustain: 0, sustainMax: 0, recoil: [[0, 0], [4.2, 0.5]], recoilShots: 2, recovery: 0.5, reload: 0.55, shellReload: true, draw: 0.8, speed: 4.7, reward: 600, loud: 62,
  },
  atlas: {
    ...HIP, id: 'atlas', name: 'Atlas LMG', cls: 'heavy', slot: 0, price: 3800, blurb: 'Seventy-five rounds of suppression through soft cover.',
    mag: 75, reserve: 150, rpm: 720, auto: true, burst: 1, burstRpm: 0, pellets: 1, damage: 35, armorPen: 0.76, falloff: 0.97, penetration: 0.7,
    spread: 0.42, moveSpread: 5.2, airSpread: 10, sustain: 0.02, sustainMax: 0.5, recoil: [[0, 0], [4, 0.6], [6.8, -0.8], [8, 1.8], [8.4, -1.6], [8.6, 1.4], [8.6, -1.2]], recoilShots: 50, recovery: 0.6, reload: 4.6, draw: 1.15, speed: 4.3, reward: 300, loud: 68,
  },
};

export const WEAPON_IDS = Object.keys(WEAPONS) as WeaponId[];

/** Cumulative recoil offset in degrees after `i` shots (fractional allowed). */
export function recoilAt(def: WeaponDef, i: number, out: { p: number; y: number }) {
  const pts = def.recoil;
  const f = Math.min(1, i / def.recoilShots) * (pts.length - 1);
  const k = Math.min(pts.length - 2, Math.floor(f));
  if (pts.length === 1) { out.p = pts[0][0]; out.y = pts[0][1]; return out; }
  const t = f - k;
  out.p = pts[k][0] + (pts[k + 1][0] - pts[k][0]) * t;
  out.y = pts[k][1] + (pts[k + 1][1] - pts[k][1]) * t;
  // magazines longer than the authored path keep weaving
  if (i > def.recoilShots) out.y += Math.sin((i - def.recoilShots) * 0.55) * 1.2;
  return out;
}

export type UtilityId = 'veil' | 'flash' | 'thermite' | 'pulse' | 'frag';

export interface UtilityDef {
  id: UtilityId;
  name: string;
  price: number;
  cap: number;
  blurb: string;
  restitution: number;
  friction: number;
  fuse: number; // seconds after throw; thermite detonates on ground impact
  radius: number;
  duration: number;
}

export const UTILITY: Record<UtilityId, UtilityDef> = {
  veil: { id: 'veil', name: 'Veil Canister', price: 300, cap: 1, blurb: 'Opaque cloud for 17 seconds.', restitution: 0.38, friction: 0.72, fuse: 1.7, radius: 3.5, duration: 17 },
  flash: { id: 'flash', name: 'Arc Flash', price: 200, cap: 2, blurb: 'Blinds anyone facing it with line of sight.', restitution: 0.5, friction: 0.8, fuse: 1.5, radius: 28, duration: 0 },
  thermite: { id: 'thermite', name: 'Thermite Vial', price: 450, cap: 1, blurb: 'Burns the ground for 7 seconds.', restitution: 0.25, friction: 0.5, fuse: 2.4, radius: 2.7, duration: 7 },
  pulse: { id: 'pulse', name: 'Pulse Shard', price: 350, cap: 1, blurb: 'Two pings show the direction of nearby motion. Can be shot.', restitution: 0.2, friction: 0.4, fuse: 1.2, radius: 13, duration: 3.6 },
  frag: { id: 'frag', name: 'Fragment Charge', price: 300, cap: 1, blurb: 'Blast with falloff. Cover protects.', restitution: 0.42, friction: 0.72, fuse: 1.75, radius: 7, duration: 0 },
};
export const UTILITY_IDS = Object.keys(UTILITY) as UtilityId[];
export const MAX_UTILITY = 4;

export const GEAR = {
  vest: { name: 'Vest', price: 650, blurb: 'Absorbs torso and arm damage.' },
  helmet: { name: 'Vest + Helmet', price: 1000, blurb: 'Adds head protection.' },
  kit: { name: 'Disarm Kit', price: 400, blurb: 'Disarm in 5 seconds instead of 8.' },
} as const;
export type GearId = keyof typeof GEAR;

export type ItemId = WeaponId | UtilityId | GearId;

export function itemPrice(id: ItemId): number {
  if (id in WEAPONS) return WEAPONS[id as WeaponId].price;
  if (id in UTILITY) return UTILITY[id as UtilityId].price;
  return GEAR[id as GearId].price;
}
export function itemName(id: ItemId): string {
  if (id in WEAPONS) return WEAPONS[id as WeaponId].name;
  if (id in UTILITY) return UTILITY[id as UtilityId].name;
  return GEAR[id as GearId].name;
}
export const isWeapon = (id: string): id is WeaponId => id in WEAPONS;
export const isUtility = (id: string): id is UtilityId => id in UTILITY;

export type HitZone = 'head' | 'chest' | 'abdomen' | 'arm' | 'leg';
export const ZONE_MULT: Record<HitZone, number> = { head: 1, chest: 1, abdomen: 1.15, arm: 0.85, leg: 0.7 };
