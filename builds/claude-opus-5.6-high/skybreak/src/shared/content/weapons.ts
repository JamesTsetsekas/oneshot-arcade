import { R_MASTER, R_PROTO } from './rarity';

export type AmmoType = 0 | 1 | 2 | 3;
export const AMMO_NAMES = ['Light', 'Shell', 'Heavy', 'Charge'] as const;
export const AMMO_CAPS = [240, 48, 80, 18] as const;
export const AMMO_PICKUP = [30, 8, 10, 3] as const;

export type FireMode = 'auto' | 'semi' | 'charge' | 'orb';

export interface WeaponDef {
  id: number;
  name: string;
  short: string;
  cls: 'Rifle' | 'SMG' | 'Shotgun' | 'Precision' | 'Pistol' | 'Launcher';
  mode: FireMode;
  ammo: AmmoType;
  mag: number;
  damage: number;        // per pellet / projectile
  pellets: number;
  interval: number;      // seconds between shots
  reload: number;        // full reload, or per-shell when shellReload
  shellReload?: boolean;
  equip: number;
  head: number;
  limb: number;
  falloff: [start: number, end: number, minMul: number];
  range: number;
  spreadHip: number;     // radians, cone half angle
  spreadAds: number;
  bloom: number;         // added per shot
  bloomMax: number;
  recoil: [pitch: number, yaw: number]; // radians per shot
  pattern: readonly number[];           // deterministic horizontal pattern
  adsFov: number;        // FOV multiplier
  adsBoom: number;       // metres
  adsSlow: number;
  audible: number;       // metres; semantic audible radius
  projectile?: { speed: number; gravity: number; radius: number; push: number };
  chargeTime?: number;
  aggregateCap?: number; // max body damage per shotgun shot
  best: [number, number];// preferred engagement range (bots + UI)
  masterwork: { name: string; text: string };
  prototype: { name: string; text: string };
}

const AUTO_A = [0, 0.3, -0.2, 0.5, 0.8, 0.6, -0.1, -0.6, -0.9, -0.5, 0.1, 0.5];
const AUTO_B = [0.2, -0.4, 0.7, -0.8, 0.9, 0.4, -0.7, -0.9, 0.6, 0.8, -0.5, -0.2];

export const WEAPONS: readonly WeaponDef[] = [
  { id: 0, name: 'Wayfarer Rifle', short: 'Wayfarer', cls: 'Rifle', mode: 'auto', ammo: 0, mag: 30, damage: 21, pellets: 1, interval: 1 / 8.6, reload: 2.1, equip: 0.55,
    head: 1.6, limb: 0.85, falloff: [65, 150, 0.62], range: 320, spreadHip: 0.026, spreadAds: 0.0035, bloom: 0.0028, bloomMax: 0.02, recoil: [0.0088, 0.0038], pattern: AUTO_A,
    adsFov: 0.72, adsBoom: 1.95, adsSlow: 0.62, audible: 190, best: [15, 90],
    masterwork: { name: 'Steady Vane', text: 'Bloom recovers twice as fast' }, prototype: { name: 'Zephyr Core', text: '+22% fire rate, −8 magazine' } },
  { id: 1, name: 'Tempest Carbine', short: 'Tempest', cls: 'Rifle', mode: 'auto', ammo: 0, mag: 28, damage: 17, pellets: 1, interval: 1 / 11.6, reload: 1.95, equip: 0.5,
    head: 1.5, limb: 0.85, falloff: [38, 95, 0.55], range: 260, spreadHip: 0.024, spreadAds: 0.0055, bloom: 0.0032, bloomMax: 0.028, recoil: [0.0098, 0.0072], pattern: AUTO_B,
    adsFov: 0.78, adsBoom: 2.0, adsSlow: 0.68, audible: 180, best: [8, 50],
    masterwork: { name: 'Twin Reed', text: '+6 magazine' }, prototype: { name: 'Gale Throat', text: '+18% damage, much wilder recoil' } },
  { id: 2, name: 'Breakwater Scattergun', short: 'Breakwater', cls: 'Shotgun', mode: 'semi', ammo: 1, mag: 5, damage: 12, pellets: 10, interval: 0.92, reload: 0.58, shellReload: true, equip: 0.6,
    head: 1.5, limb: 0.9, falloff: [8, 26, 0.15], range: 45, spreadHip: 0.062, spreadAds: 0.048, bloom: 0, bloomMax: 0, recoil: [0.05, 0.012], pattern: [0.3, -0.3],
    adsFov: 0.85, adsBoom: 2.1, adsSlow: 0.75, audible: 200, aggregateCap: 132, best: [0, 10],
    masterwork: { name: 'Choke Ring', text: '18% tighter pattern' }, prototype: { name: 'Undertow', text: 'Pellets stagger harder; +25% pump time' } },
  { id: 3, name: 'Coil Shotgun', short: 'Coil', cls: 'Shotgun', mode: 'semi', ammo: 1, mag: 6, damage: 8.2, pellets: 9, interval: 0.42, reload: 0.46, shellReload: true, equip: 0.5,
    head: 1.4, limb: 0.9, falloff: [7, 24, 0.15], range: 42, spreadHip: 0.07, spreadAds: 0.056, bloom: 0, bloomMax: 0, recoil: [0.034, 0.016], pattern: [0.5, -0.4, 0.3],
    adsFov: 0.86, adsBoom: 2.1, adsSlow: 0.78, audible: 190, aggregateCap: 84, best: [0, 10],
    masterwork: { name: 'Spring Feed', text: '+2 shells' }, prototype: { name: 'Overwound', text: '+30% fire rate, wider pattern' } },
  { id: 4, name: 'Needler SMG', short: 'Needler', cls: 'SMG', mode: 'auto', ammo: 0, mag: 36, damage: 13.5, pellets: 1, interval: 1 / 14.5, reload: 1.7, equip: 0.32,
    head: 1.5, limb: 0.9, falloff: [16, 48, 0.42], range: 170, spreadHip: 0.021, spreadAds: 0.0095, bloom: 0.002, bloomMax: 0.024, recoil: [0.0062, 0.0052], pattern: AUTO_B,
    adsFov: 0.85, adsBoom: 2.15, adsSlow: 0.85, audible: 140, best: [0, 24],
    masterwork: { name: 'Hush Bell', text: '45% smaller audible radius' }, prototype: { name: 'Hornet Drum', text: '+16 magazine, slower reload' } },
  { id: 5, name: 'Sundial DMR', short: 'Sundial', cls: 'Precision', mode: 'semi', ammo: 2, mag: 12, damage: 46, pellets: 1, interval: 0.34, reload: 2.3, equip: 0.65,
    head: 1.9, limb: 0.85, falloff: [130, 260, 0.75], range: 420, spreadHip: 0.036, spreadAds: 0.001, bloom: 0.011, bloomMax: 0.024, recoil: [0.021, 0.006], pattern: [0.4, -0.5, 0.2, -0.3],
    adsFov: 0.42, adsBoom: 1.85, adsSlow: 0.5, audible: 240, best: [40, 200],
    masterwork: { name: 'Meridian Lens', text: '30% less recoil' }, prototype: { name: 'High Noon', text: 'Head multiplier 2.0, −4 magazine' } },
  { id: 6, name: 'Longwake Rail', short: 'Longwake', cls: 'Precision', mode: 'charge', ammo: 2, mag: 5, damage: 94, pellets: 1, interval: 1.05, reload: 2.9, equip: 0.8,
    head: 1.8, limb: 0.9, falloff: [400, 500, 1], range: 600, spreadHip: 0.05, spreadAds: 0.0004, bloom: 0, bloomMax: 0, recoil: [0.045, 0.01], pattern: [0.5, -0.5],
    adsFov: 0.3, adsBoom: 1.8, adsSlow: 0.42, audible: 300, projectile: { speed: 330, gravity: 6, radius: 0, push: 0 }, chargeTime: 0.55, best: [70, 260],
    masterwork: { name: 'Quick Coil', text: '35% faster charge' }, prototype: { name: 'Long Echo', text: '+30% slug speed and +12 damage, slower reload' } },
  { id: 7, name: 'Harbor Pistol', short: 'Harbor', cls: 'Pistol', mode: 'semi', ammo: 0, mag: 15, damage: 24, pellets: 1, interval: 0.165, reload: 1.35, equip: 0.25,
    head: 1.6, limb: 0.85, falloff: [28, 70, 0.55], range: 200, spreadHip: 0.02, spreadAds: 0.005, bloom: 0.006, bloomMax: 0.03, recoil: [0.013, 0.005], pattern: [0.3, -0.4, 0.5],
    adsFov: 0.82, adsBoom: 2.2, adsSlow: 0.9, audible: 130, best: [3, 40],
    masterwork: { name: 'Quick Latch', text: '35% faster reload' }, prototype: { name: 'Breakbell', text: 'Fires automatically, more recoil' } },
  { id: 8, name: 'Gale Launcher', short: 'Gale', cls: 'Launcher', mode: 'orb', ammo: 3, mag: 3, damage: 20, pellets: 1, interval: 0.85, reload: 2.5, equip: 0.7,
    head: 1, limb: 1, falloff: [400, 500, 1], range: 200, spreadHip: 0.012, spreadAds: 0.002, bloom: 0, bloomMax: 0, recoil: [0.035, 0.01], pattern: [0.2, -0.2],
    adsFov: 0.85, adsBoom: 2.2, adsSlow: 0.75, audible: 150, projectile: { speed: 46, gravity: 11, radius: 5.5, push: 15 }, best: [10, 45],
    masterwork: { name: 'Fourth Chamber', text: '+1 magazine' }, prototype: { name: 'Cyclone Bore', text: '+40% push, −1 magazine' } },
];

export const W_RIFLE = 0, W_CARBINE = 1, W_PUMP = 2, W_COIL = 3, W_SMG = 4, W_DMR = 5, W_RAIL = 6, W_PISTOL = 7, W_GALE = 8;

/** Resolved, rarity-adjusted stats. Small, bounded deltas: never more than ~22% on one stat. */
export interface WeaponStats {
  def: WeaponDef; rarity: number; damage: number; interval: number; mag: number; reload: number; spreadHip: number; spreadAds: number;
  recoil: number; bloomRecover: number; head: number; audible: number; auto: boolean; charge: number; projSpeed: number; push: number; pelletSpread: number; bestDps: number;
}

const cache = new Map<number, WeaponStats>();

export function weaponStats(id: number, rarity: number): WeaponStats {
  const key = id * 8 + rarity;
  const hit = cache.get(key);
  if (hit) return hit;
  const d = WEAPONS[id]!;
  const s: WeaponStats = {
    def: d, rarity,
    damage: d.damage * [1, 1.03, 1.06, 1.09, 1.11][rarity]!,
    interval: d.interval,
    mag: d.mag,
    reload: d.reload * [1, 0.9, 0.87, 0.84, 0.84][rarity]!,
    spreadHip: d.spreadHip * [1, 1, 0.9, 0.86, 0.86][rarity]!,
    spreadAds: d.spreadAds * [1, 1, 0.85, 0.8, 0.8][rarity]!,
    recoil: [1, 0.97, 0.84, 0.8, 0.8][rarity]!,
    bloomRecover: 1, head: d.head, audible: d.audible, auto: d.mode === 'auto', charge: d.chargeTime ?? 0,
    projSpeed: d.projectile?.speed ?? 0, push: d.projectile?.push ?? 0, pelletSpread: 1, bestDps: 0,
  };
  if (rarity === R_MASTER) {
    if (id === W_RIFLE) s.bloomRecover = 2;
    if (id === W_CARBINE) s.mag += 6;
    if (id === W_PUMP) s.pelletSpread = 0.82;
    if (id === W_COIL) s.mag += 2;
    if (id === W_SMG) s.audible *= 0.55;
    if (id === W_DMR) s.recoil *= 0.7;
    if (id === W_RAIL) s.charge *= 0.65;
    if (id === W_PISTOL) s.reload *= 0.65;
    if (id === W_GALE) s.mag += 1;
  }
  if (rarity === R_PROTO) {
    if (id === W_RIFLE) { s.interval /= 1.22; s.mag -= 8; }
    if (id === W_CARBINE) { s.damage *= 1.12; s.recoil *= 1.9; }
    if (id === W_PUMP) { s.push = 5; s.interval *= 1.25; }
    if (id === W_COIL) { s.interval /= 1.3; s.pelletSpread = 1.25; }
    if (id === W_SMG) { s.mag += 16; s.reload *= 1.5; }
    if (id === W_DMR) { s.head = 2.0; s.mag -= 4; }
    if (id === W_RAIL) { s.projSpeed *= 1.3; s.damage += 8; s.reload *= 1.35; }
    if (id === W_PISTOL) { s.auto = true; s.recoil *= 1.8; }
    if (id === W_GALE) { s.push *= 1.4; s.mag -= 1; }
  }
  s.bestDps = (s.damage * d.pellets) / (s.interval + s.charge);
  cache.set(key, s);
  return s;
}

export function falloffAt(d: WeaponDef, dist: number): number {
  const [a, b, m] = d.falloff;
  if (dist <= a) return 1;
  if (dist >= b) return m;
  return 1 + (m - 1) * ((dist - a) / (b - a));
}
