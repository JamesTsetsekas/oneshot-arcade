/** Weapon and attachment balance tables. All combat tuning lives here, never in code paths. */
export type WeaponId = 'jackal' | 'kestrel' | 'mesa' | 'breacher' | 'anchor' | 'warden' | 'relay' | 'rook' | 'cinder';
export type FireMode = 'auto' | 'semi' | 'bolt' | 'pump';
export type WeaponClass = 'Rifle' | 'Compact' | 'Battle rifle' | 'Shotgun' | 'Support' | 'Marksman' | 'Sidearm';

export interface WeaponDef {
  id: WeaponId; name: string; short: string; cls: WeaponClass; slot: 0 | 1; mode: FireMode; blurb: string;
  rpm: number; pellets: number;
  dmgNear: number; dmgFar: number; rangeNear: number; rangeFar: number;
  headMul: number; torsoMul: number; lowerMul: number; limbMul: number;
  mag: number; reserveMags: number;
  /** Seconds. Tactical / empty reload, and fraction at which the new magazine counts. */
  reloadTac: number; reloadEmpty: number; magInAt: number; shellReload?: boolean;
  adsTime: number; adsMove: number; moveMul: number; sprintToFire: number; raise: number; lower: number;
  /** Degrees of half-angle spread. */
  hipSpread: number; adsSpread: number; bloomPerShot: number; bloomMax: number; bloomDecay: number; moveSpread: number;
  firstShotAccurate: boolean;
  /** Degrees per shot, with per-shot lateral pattern (cycled). */
  recoilUp: number; recoilSide: number; pattern: readonly number[]; recoilRecover: number;
  /** Penetration energy budget (see materials). */
  penetration: number;
  zoomFov: number; loudness: number; flinch: number; suppressed: boolean; glint: boolean;
}

const P_RIFLE = [0.1, 0.25, -0.2, -0.35, 0.15, 0.4, 0.3, -0.25, -0.5, -0.2, 0.35, 0.5, 0.1, -0.4];
const P_SMG = [0.4, -0.7, 0.8, 0.3, -0.9, 0.6, -0.4, 0.95, -0.8, 0.2, 0.7, -0.6];
const P_LMG = [0.2, 0.4, 0.5, 0.2, -0.3, -0.6, -0.5, -0.1, 0.4, 0.6, 0.3, -0.4];
const P_FLAT = [0.2, -0.2, 0.25, -0.3];

const base = {
  headMul: 1.45, torsoMul: 1, lowerMul: 0.95, limbMul: 0.85, pellets: 1, magInAt: 0.62, reserveMags: 4,
  lower: 0.22, firstShotAccurate: true, suppressed: false, glint: false, bloomDecay: 9, flinch: 1, zoomFov: 62,
};

export const WEAPONS: Record<WeaponId, WeaponDef> = {
  jackal: { ...base, id: 'jackal', name: 'AR-4 Jackal', short: 'JACKAL', cls: 'Rifle', slot: 0, mode: 'auto', blurb: 'Balanced rifle with a learnable vertical climb. Never the wrong answer.',
    rpm: 720, dmgNear: 28, dmgFar: 20, rangeNear: 26, rangeFar: 52, mag: 30, reloadTac: 1.95, reloadEmpty: 2.5,
    adsTime: 0.23, adsMove: 0.72, moveMul: 0.97, sprintToFire: 0.23, raise: 0.42,
    hipSpread: 2.7, adsSpread: 0.12, bloomPerShot: 0.32, bloomMax: 2.4, moveSpread: 1.5,
    recoilUp: 0.44, recoilSide: 0.24, pattern: P_RIFLE, recoilRecover: 7, penetration: 1, loudness: 48 },
  kestrel: { ...base, id: 'kestrel', name: 'M7 Kestrel', short: 'KESTREL', cls: 'Compact', slot: 0, mode: 'auto', blurb: 'High-rate compact. Dominates rooms, fades fast past the courtyard.',
    rpm: 900, dmgNear: 24, dmgFar: 14, rangeNear: 13, rangeFar: 30, mag: 32, reloadTac: 1.7, reloadEmpty: 2.2,
    adsTime: 0.17, adsMove: 0.82, moveMul: 1.03, sprintToFire: 0.18, raise: 0.34,
    hipSpread: 2.0, adsSpread: 0.25, bloomPerShot: 0.24, bloomMax: 2.2, moveSpread: 0.9,
    recoilUp: 0.33, recoilSide: 0.42, pattern: P_SMG, recoilRecover: 8, penetration: 0.55, loudness: 42 },
  mesa: { ...base, id: 'mesa', name: 'BR-12 Mesa', short: 'MESA', cls: 'Battle rifle', slot: 0, mode: 'semi', blurb: 'Semi-auto authority. Three to the chest, two if one finds the helmet.',
    rpm: 360, dmgNear: 45, dmgFar: 34, rangeNear: 38, rangeFar: 70, headMul: 1.6, mag: 18, reloadTac: 2.1, reloadEmpty: 2.75,
    adsTime: 0.27, adsMove: 0.66, moveMul: 0.95, sprintToFire: 0.26, raise: 0.48,
    hipSpread: 3.2, adsSpread: 0.05, bloomPerShot: 0.7, bloomMax: 2.8, moveSpread: 1.8,
    recoilUp: 1.1, recoilSide: 0.4, pattern: P_FLAT, recoilRecover: 6.5, penetration: 1.5, loudness: 54, flinch: 1.5 },
  breacher: { ...base, id: 'breacher', name: 'SG-8 Breacher', short: 'BREACHER', cls: 'Shotgun', slot: 0, mode: 'pump', blurb: 'Eight pellets, one conversation. Useless across a street.',
    rpm: 72, pellets: 8, dmgNear: 17, dmgFar: 4, rangeNear: 7, rangeFar: 18, headMul: 1.15, lowerMul: 1, limbMul: 0.9,
    mag: 7, reserveMags: 4, reloadTac: 0.52, reloadEmpty: 0.52, magInAt: 0.6, shellReload: true,
    adsTime: 0.21, adsMove: 0.78, moveMul: 1, sprintToFire: 0.22, raise: 0.42,
    hipSpread: 3.5, adsSpread: 2.5, bloomPerShot: 0.4, bloomMax: 1, moveSpread: 0.5, firstShotAccurate: false,
    recoilUp: 2.6, recoilSide: 0.6, pattern: P_FLAT, recoilRecover: 6, penetration: 0.2, loudness: 52 },
  anchor: { ...base, id: 'anchor', name: 'LMG-60 Anchor', short: 'ANCHOR', cls: 'Support', slot: 0, mode: 'auto', blurb: 'Sixty rounds of patience. Settles down when you crouch.',
    rpm: 600, dmgNear: 30, dmgFar: 24, rangeNear: 34, rangeFar: 64, mag: 60, reserveMags: 3, reloadTac: 3.7, reloadEmpty: 4.4,
    adsTime: 0.32, adsMove: 0.58, moveMul: 0.89, sprintToFire: 0.33, raise: 0.62, lower: 0.3,
    hipSpread: 3.8, adsSpread: 0.16, bloomPerShot: 0.2, bloomMax: 2.6, moveSpread: 2.2,
    recoilUp: 0.5, recoilSide: 0.3, pattern: P_LMG, recoilRecover: 6, penetration: 1.8, loudness: 56 },
  warden: { ...base, id: 'warden', name: 'MR-1 Warden', short: 'WARDEN', cls: 'Marksman', slot: 0, mode: 'bolt', blurb: 'Bolt action. Upper torso or better inside 60 m ends it. The scope glints.',
    rpm: 50, dmgNear: 100, dmgFar: 78, rangeNear: 60, rangeFar: 85, headMul: 1.6, lowerMul: 0.82, limbMul: 0.66, mag: 5, reserveMags: 4, reloadTac: 2.4, reloadEmpty: 3.1,
    adsTime: 0.31, adsMove: 0.6, moveMul: 0.95, sprintToFire: 0.3, raise: 0.55,
    hipSpread: 5.5, adsSpread: 0.0, bloomPerShot: 1, bloomMax: 3, moveSpread: 2.6,
    recoilUp: 3.0, recoilSide: 0.6, pattern: P_FLAT, recoilRecover: 5, penetration: 2.2, zoomFov: 24, loudness: 62, flinch: 1.8, glint: true },
  relay: { ...base, id: 'relay', name: 'P9 Relay', short: 'RELAY', cls: 'Sidearm', slot: 1, mode: 'semi', blurb: 'Quick, honest sidearm.',
    rpm: 450, dmgNear: 29, dmgFar: 18, rangeNear: 14, rangeFar: 32, mag: 15, reserveMags: 3, reloadTac: 1.35, reloadEmpty: 1.7,
    adsTime: 0.15, adsMove: 0.82, moveMul: 1.04, sprintToFire: 0.18, raise: 0.24, lower: 0.16,
    hipSpread: 2.0, adsSpread: 0.2, bloomPerShot: 0.6, bloomMax: 2.4, moveSpread: 0.8,
    recoilUp: 0.75, recoilSide: 0.3, pattern: P_FLAT, recoilRecover: 9, penetration: 0.4, zoomFov: 72, loudness: 40 },
  rook: { ...base, id: 'rook', name: 'H3 Rook', short: 'ROOK', cls: 'Sidearm', slot: 1, mode: 'semi', blurb: 'Heavy pistol. Slow follow-ups, long reach.',
    rpm: 240, dmgNear: 50, dmgFar: 34, rangeNear: 18, rangeFar: 42, headMul: 1.7, mag: 8, reserveMags: 3, reloadTac: 1.65, reloadEmpty: 2.05,
    adsTime: 0.2, adsMove: 0.78, moveMul: 1.02, sprintToFire: 0.22, raise: 0.32, lower: 0.18,
    hipSpread: 2.6, adsSpread: 0.1, bloomPerShot: 1.2, bloomMax: 3, moveSpread: 1.2,
    recoilUp: 2.0, recoilSide: 0.5, pattern: P_FLAT, recoilRecover: 7, penetration: 0.9, zoomFov: 70, loudness: 48 },
  cinder: { ...base, id: 'cinder', name: 'Cinder Auto', short: 'CINDER', cls: 'Sidearm', slot: 1, mode: 'auto', blurb: 'Machine pistol. Empties itself in under a second.',
    rpm: 960, dmgNear: 21, dmgFar: 12, rangeNear: 9, rangeFar: 22, mag: 18, reserveMags: 4, reloadTac: 1.45, reloadEmpty: 1.85,
    adsTime: 0.16, adsMove: 0.8, moveMul: 1.03, sprintToFire: 0.18, raise: 0.26, lower: 0.16,
    hipSpread: 2.3, adsSpread: 0.45, bloomPerShot: 0.4, bloomMax: 3.2, moveSpread: 0.9,
    recoilUp: 0.72, recoilSide: 0.75, pattern: P_SMG, recoilRecover: 8, penetration: 0.3, zoomFov: 72, loudness: 40 },
};
export const WEAPON_IDS = Object.keys(WEAPONS) as WeaponId[];
export const PRIMARIES = WEAPON_IDS.filter((w) => WEAPONS[w].slot === 0);
export const SIDEARMS = WEAPON_IDS.filter((w) => WEAPONS[w].slot === 1);

export type AttachSlot = 'optic' | 'barrel' | 'underbarrel' | 'magazine' | 'stock';
export type AttachmentId = 'reflex' | 'scope2x' | 'suppressor' | 'compensator' | 'lightbarrel' | 'anglegrip' | 'stablegrip' | 'extmag' | 'quickmag' | 'lightstock' | 'fixedstock';
type NumKey = { [K in keyof WeaponDef]-?: WeaponDef[K] extends number ? K : never }[keyof WeaponDef];
export interface AttachmentDef {
  id: AttachmentId; name: string; slot: AttachSlot; pro: string; con: string;
  mul: Partial<Record<NumKey, number>>; set?: Partial<WeaponDef>; not?: readonly WeaponId[];
}
const NO_SIDE = ['relay', 'rook', 'cinder'] as const;
export const ATTACHMENTS: Record<AttachmentId, AttachmentDef> = {
  reflex: { id: 'reflex', name: 'Halo Reflex', slot: 'optic', pro: 'Clean sight picture', con: 'Slightly slower aim', mul: { adsTime: 1.05, zoomFov: 0.96 }, not: ['warden'] },
  scope2x: { id: 'scope2x', name: '2x Prism', slot: 'optic', pro: '2x magnification', con: 'Slower aim, more felt recoil', mul: { adsTime: 1.18, recoilUp: 1.06 }, set: { zoomFov: 42 }, not: ['warden', 'breacher', ...NO_SIDE] },
  suppressor: { id: 'suppressor', name: 'Hush Suppressor', slot: 'barrel', pro: 'Hides you from minimaps, quieter', con: 'Shorter effective range', mul: { rangeNear: 0.78, rangeFar: 0.85, loudness: 0.35, adsTime: 1.05 }, set: { suppressed: true } },
  compensator: { id: 'compensator', name: 'Compensator', slot: 'barrel', pro: 'Less vertical climb', con: 'Louder, wider hip fire', mul: { recoilUp: 0.8, loudness: 1.25, hipSpread: 1.12 }, not: ['breacher'] },
  lightbarrel: { id: 'lightbarrel', name: 'Light Barrel', slot: 'barrel', pro: 'Faster aim and sprint-to-fire', con: 'More recoil', mul: { adsTime: 0.86, sprintToFire: 0.85, recoilUp: 1.15, recoilSide: 1.1 } },
  anglegrip: { id: 'anglegrip', name: 'Angled Grip', slot: 'underbarrel', pro: 'Faster aim', con: 'More lateral recoil', mul: { adsTime: 0.88, recoilSide: 1.15 }, not: NO_SIDE },
  stablegrip: { id: 'stablegrip', name: 'Stable Grip', slot: 'underbarrel', pro: 'Less lateral recoil, tighter hip', con: 'Slower while aiming', mul: { recoilSide: 0.72, hipSpread: 0.88, adsMove: 0.93 }, not: NO_SIDE },
  extmag: { id: 'extmag', name: 'Extended Magazine', slot: 'magazine', pro: '+40% magazine', con: 'Slower reload and handling', mul: { mag: 1.4, reloadTac: 1.12, reloadEmpty: 1.12, moveMul: 0.98, adsTime: 1.05 } },
  quickmag: { id: 'quickmag', name: 'Quick Magazine', slot: 'magazine', pro: 'Faster reload', con: 'Less reserve ammo', mul: { reloadTac: 0.76, reloadEmpty: 0.78, reserveMags: 0.7 } },
  lightstock: { id: 'lightstock', name: 'Light Stock', slot: 'stock', pro: 'Faster movement while aiming', con: 'More vertical recoil', mul: { adsMove: 1.12, sprintToFire: 0.9, recoilUp: 1.12 }, not: NO_SIDE },
  fixedstock: { id: 'fixedstock', name: 'Fixed Stock', slot: 'stock', pro: 'Steadier recoil recovery', con: 'Slower sprint-to-fire', mul: { recoilUp: 0.9, recoilSide: 0.9, sprintToFire: 1.15, moveMul: 0.98 }, not: NO_SIDE },
};
export const ATTACHMENT_IDS = Object.keys(ATTACHMENTS) as AttachmentId[];
export const ATTACH_SLOTS: readonly AttachSlot[] = ['optic', 'barrel', 'underbarrel', 'magazine', 'stock'];
export const attachmentsFor = (w: WeaponId) => ATTACHMENT_IDS.filter((a) => !ATTACHMENTS[a].not?.includes(w));

const cache = new Map<string, WeaponDef>();
/** Applies attachment multipliers. Result is cached and must be treated as immutable. */
export function resolveWeapon(id: WeaponId, atts: readonly AttachmentId[]): WeaponDef {
  const key = id + '|' + [...atts].sort().join(',');
  const hit = cache.get(key);
  if (hit) return hit;
  const w: WeaponDef = { ...WEAPONS[id] };
  for (const a of atts) {
    const def = ATTACHMENTS[a];
    for (const k in def.mul) (w as unknown as Record<string, number>)[k]! *= def.mul[k as NumKey]!;
    if (def.set) Object.assign(w, def.set);
  }
  w.mag = Math.round(w.mag);
  w.adsMove = Math.min(w.adsMove, 0.88);
  cache.set(key, w);
  return w;
}

export function damageAt(w: WeaponDef, dist: number): number {
  if (dist <= w.rangeNear) return w.dmgNear;
  if (dist >= w.rangeFar) return w.dmgFar;
  return w.dmgNear + (w.dmgFar - w.dmgNear) * ((dist - w.rangeNear) / (w.rangeFar - w.rangeNear));
}
export type HitZone = 0 | 1 | 2 | 3; // head, upper torso, lower torso, limb
export const ZONE_NAMES = ['Head', 'Chest', 'Abdomen', 'Limb'] as const;
export const zoneMul = (w: WeaponDef, z: HitZone) => (z === 0 ? w.headMul : z === 1 ? w.torsoMul : z === 2 ? w.lowerMul : w.limbMul);

/** Shots needed at a distance, all to one zone. */
export function shotsToKill(w: WeaponDef, dist: number, zone: HitZone = 1): number {
  return Math.ceil(100 / (damageAt(w, dist) * zoneMul(w, zone) * w.pellets) - 1e-6);
}
export const timeToKill = (w: WeaponDef, dist: number, zone: HitZone = 1) => (shotsToKill(w, dist, zone) - 1) * (60 / w.rpm);
