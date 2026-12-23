import type { DamageType } from './stats';

export type Role = 'fodder' | 'skirmisher' | 'controller' | 'bruiser' | 'elite' | 'boss' | 'object';
export type AiKind = 'melee' | 'ranged' | 'support' | 'bomber' | 'flock' | 'flanker' | 'shield' | 'caster' | 'boss' | 'inert';
export type AttackShape = 'strike' | 'arc' | 'circle' | 'line' | 'projectile' | 'lob' | 'ward' | 'hook' | 'lunge' | 'explode' | 'script';

export interface AttackDef {
  id: string; name: string; shape: AttackShape;
  range: number; minRange?: number; radius?: number; angle?: number; width?: number; length?: number;
  windup: number; execute: number; recover: number; cooldown: number;
  coef: number; type: DamageType; burn?: number; chill?: number; poison?: number; stun?: number; knock?: number;
  heavy?: boolean; weight?: number; phase?: number[]; count?: number; spread?: number; speed?: number; pool?: { radius: number; dur: number; coef: number };
  clip: string; cue: string;
}
export interface EnemyDef {
  id: string; name: string; role: Role; threat: number; ai: AiKind; family: 'beast' | 'dead' | 'machine' | 'cult';
  radius: number; height: number; scale: number; speed: number; hp: number; dmg: number; xp: number; armor: number;
  res: Partial<Record<DamageType, number>>; mass: 'light' | 'heavy' | 'boss'; perception: number; keep?: [number, number];
  attacks: AttackDef[]; lore: string; model: string;
}
const E = (d: EnemyDef) => d;

export const ENEMIES: Record<string, EnemyDef> = Object.fromEntries([
  E({
    id: 'crawler', name: 'Ash Crawler', role: 'fodder', threat: 1, ai: 'melee', family: 'beast', model: 'crawler',
    radius: 0.42, height: 0.7, scale: 1, speed: 4.3, hp: 0.62, dmg: 0.65, xp: 0.7, armor: 4, res: {}, mass: 'light', perception: 11,
    attacks: [{ id: 'bite', name: 'Bite', shape: 'strike', range: 1.25, windup: 300, execute: 90, recover: 420, cooldown: 0.7, coef: 0.9, type: 'physical', clip: 'bite', cue: 'chitter' }],
    lore: 'The ash gave the ground lice ambition.',
  }),
  E({
    id: 'husk', name: 'Bell Husk', role: 'bruiser', threat: 4, ai: 'melee', family: 'dead', model: 'husk',
    radius: 0.62, height: 2.3, scale: 1.2, speed: 2.1, hp: 2.7, dmg: 1.5, xp: 2.4, armor: 14, res: { physical: 0, frost: 15 }, mass: 'heavy', perception: 10,
    attacks: [
      { id: 'slam', name: 'Bell Slam', shape: 'circle', range: 3, radius: 2.1, windup: 950, execute: 120, recover: 900, cooldown: 2.6, coef: 1.7, type: 'physical', knock: 1.6, heavy: true, clip: 'overhead', cue: 'bellLow' },
      { id: 'shove', name: 'Shove', shape: 'arc', range: 1.8, radius: 2.1, angle: 90, windup: 480, execute: 100, recover: 600, cooldown: 1.6, coef: 0.8, type: 'physical', knock: 1, clip: 'swing', cue: 'grunt' },
    ], lore: 'It was the ringer. Now it is the bell.',
  }),
  E({
    id: 'archer', name: 'Soot Archer', role: 'skirmisher', threat: 2, ai: 'ranged', family: 'dead', model: 'archer',
    radius: 0.42, height: 1.8, scale: 1, speed: 3.3, hp: 0.95, dmg: 0.9, xp: 1.2, armor: 6, res: {}, mass: 'light', perception: 13, keep: [6.5, 10],
    attacks: [{ id: 'shot', name: 'Sootshaft', shape: 'projectile', range: 11, minRange: 2.5, width: 0.28, speed: 13, windup: 620, execute: 80, recover: 520, cooldown: 1.8, coef: 1, type: 'physical', clip: 'shoot', cue: 'bowDraw' }],
    lore: 'They buried him with his bow. That was the mistake.',
  }),
  E({
    id: 'scribe', name: 'Grave Scribe', role: 'controller', threat: 3, ai: 'support', family: 'cult', model: 'scribe',
    radius: 0.42, height: 1.9, scale: 1, speed: 2.8, hp: 1.05, dmg: 0.8, xp: 1.8, armor: 4, res: { blight: 25 }, mass: 'light', perception: 13, keep: [7, 11],
    attacks: [
      { id: 'ward', name: 'Raise Ward', shape: 'ward', range: 14, windup: 850, execute: 100, recover: 600, cooldown: 9, coef: 0, type: 'blight', clip: 'cast', cue: 'chant' },
      { id: 'bolt', name: 'Ink Bolt', shape: 'projectile', range: 11, width: 0.3, speed: 8.5, windup: 700, execute: 80, recover: 600, cooldown: 2.6, coef: 1, type: 'blight', poison: 30, clip: 'cast', cue: 'whisper' },
    ], lore: 'Still taking minutes of a meeting that ended in fire.',
  }),
  E({
    id: 'mite', name: 'Lantern Mite', role: 'fodder', threat: 1, ai: 'bomber', family: 'beast', model: 'mite',
    radius: 0.4, height: 0.9, scale: 1, speed: 3.9, hp: 0.5, dmg: 1, xp: 0.8, armor: 0, res: { ember: 40 }, mass: 'light', perception: 12,
    attacks: [{ id: 'burst', name: 'Burst', shape: 'explode', range: 1.7, radius: 2.6, windup: 950, execute: 60, recover: 0, cooldown: 0, coef: 2.1, type: 'ember', burn: 60, heavy: true, clip: 'swell', cue: 'fuse' }],
    lore: 'Follow the light, said no one twice.',
  }),
  E({
    id: 'pilgrim', name: 'Chain Pilgrim', role: 'bruiser', threat: 4, ai: 'melee', family: 'cult', model: 'pilgrim',
    radius: 0.55, height: 2.1, scale: 1.12, speed: 2, hp: 2.2, dmg: 1.2, xp: 2.2, armor: 10, res: { ember: 15 }, mass: 'heavy', perception: 13,
    attacks: [
      { id: 'hook', name: 'Hook', shape: 'hook', range: 9, minRange: 3.2, width: 0.55, length: 9, windup: 850, execute: 140, recover: 700, cooldown: 6, coef: 0.7, type: 'physical', heavy: true, clip: 'throw', cue: 'chainRattle' },
      { id: 'flail', name: 'Flail', shape: 'arc', range: 2.2, radius: 2.6, angle: 130, windup: 620, execute: 120, recover: 650, cooldown: 1.8, coef: 1.15, type: 'physical', clip: 'swing', cue: 'grunt' },
    ], lore: 'Every step a link. Every link a name.',
  }),
  E({
    id: 'warden', name: 'Archive Warden', role: 'bruiser', threat: 4, ai: 'shield', family: 'machine', model: 'warden',
    radius: 0.62, height: 2.2, scale: 1.15, speed: 2.3, hp: 2.5, dmg: 1.3, xp: 2.5, armor: 26, res: { frost: 25, blight: 40, ember: -10 }, mass: 'heavy', perception: 10,
    attacks: [
      { id: 'thrust', name: 'Halberd Line', shape: 'line', range: 3.6, length: 4.4, width: 1.1, windup: 780, execute: 110, recover: 950, cooldown: 2.2, coef: 1.4, type: 'physical', heavy: true, clip: 'thrust', cue: 'gearWind' },
      { id: 'bash', name: 'Bash', shape: 'arc', range: 1.8, radius: 2, angle: 100, windup: 420, execute: 90, recover: 600, cooldown: 3, coef: 0.8, type: 'physical', stun: 0.5, knock: 1.2, clip: 'bash', cue: 'gearWind' },
    ], lore: 'It guards the door. It has forgotten there was a room.',
  }),
  E({
    id: 'swarm', name: 'Quill Swarm', role: 'skirmisher', threat: 2, ai: 'flock', family: 'beast', model: 'swarm',
    radius: 0.6, height: 1.3, scale: 1, speed: 3.7, hp: 1.15, dmg: 0.7, xp: 1.3, armor: 0, res: { physical: 20, ember: -25 }, mass: 'light', perception: 12,
    attacks: [{ id: 'shred', name: 'Shred', shape: 'circle', range: 1.4, radius: 1.6, windup: 420, execute: 80, recover: 500, cooldown: 1.2, coef: 0.85, type: 'physical', clip: 'swell', cue: 'rustle' }],
    lore: 'Nine hundred letters, none delivered.',
  }),
  E({
    id: 'hound', name: 'Mire Hound', role: 'skirmisher', threat: 2, ai: 'flanker', family: 'beast', model: 'hound',
    radius: 0.5, height: 1.1, scale: 1.05, speed: 5, hp: 1.05, dmg: 1, xp: 1.3, armor: 4, res: { blight: 20 }, mass: 'light', perception: 14,
    attacks: [{ id: 'lunge', name: 'Lunge', shape: 'lunge', range: 5, minRange: 1.5, length: 5.2, width: 1, windup: 560, execute: 240, recover: 560, cooldown: 3, coef: 1.25, type: 'physical', poison: 20, clip: 'lunge', cue: 'growl' }],
    lore: 'Loyal to whatever the marsh is now.',
  }),
  E({
    id: 'adept', name: 'Censer Adept', role: 'controller', threat: 3, ai: 'caster', family: 'cult', model: 'adept',
    radius: 0.42, height: 1.95, scale: 1.02, speed: 2.9, hp: 1.1, dmg: 0.9, xp: 1.8, armor: 4, res: { ember: 35 }, mass: 'light', perception: 13, keep: [6, 9],
    attacks: [{ id: 'censer', name: 'Censer Smoke', shape: 'lob', range: 10, radius: 2.1, windup: 750, execute: 100, recover: 650, cooldown: 3.6, coef: 0.9, type: 'ember', burn: 25, pool: { radius: 2.1, dur: 5, coef: 0.32 }, clip: 'cast', cue: 'censer' }],
    lore: 'The smoke is the sermon.',
  }),
  /* ---- summons, objects and dummies ---- */
  E({
    id: 'ward', name: 'Grave Ward', role: 'object', threat: 0, ai: 'inert', family: 'cult', model: 'ward',
    radius: 0.4, height: 1.2, scale: 1, speed: 0, hp: 0.35, dmg: 0, xp: 0, armor: 0, res: {}, mass: 'heavy', perception: 0, attacks: [], lore: '',
  }),
  E({
    id: 'conduit', name: 'Exposed Conduit', role: 'object', threat: 0, ai: 'inert', family: 'machine', model: 'conduit',
    radius: 0.8, height: 2, scale: 1, speed: 0, hp: 4, dmg: 0, xp: 0, armor: 10, res: {}, mass: 'boss', perception: 0, attacks: [], lore: '',
  }),
  E({
    id: 'dummy', name: 'Training Effigy', role: 'object', threat: 0, ai: 'inert', family: 'dead', model: 'dummy',
    radius: 0.5, height: 1.9, scale: 1, speed: 0, hp: 400, dmg: 0, xp: 0, armor: 10, res: {}, mass: 'heavy', perception: 0, attacks: [], lore: '',
  }),
  /* ---- bosses ---- */
  E({
    id: 'tollkeeper', name: 'The Toll-Keeper', role: 'boss', threat: 30, ai: 'boss', family: 'dead', model: 'tollkeeper',
    radius: 1.1, height: 3.9, scale: 1.75, speed: 2.7, hp: 36, dmg: 1.7, xp: 26, armor: 30, res: { frost: 20 }, mass: 'boss', perception: 40,
    attacks: [
      { id: 'sweep', name: 'Chain Sweep', shape: 'arc', range: 4.4, radius: 5.2, angle: 190, windup: 950, execute: 160, recover: 800, cooldown: 2.2, coef: 1.35, type: 'physical', knock: 2, heavy: true, weight: 3, clip: 'swing', cue: 'chainRattle' },
      { id: 'reckon', name: 'Reckoning', shape: 'line', range: 9, minRange: 2, length: 11, width: 2, windup: 1000, execute: 160, recover: 900, cooldown: 3.4, coef: 1.6, type: 'physical', knock: 1, heavy: true, weight: 3, clip: 'overhead', cue: 'bellLow' },
      { id: 'collect', name: 'Collect', shape: 'lunge', range: 11, minRange: 5, length: 9, width: 2.2, windup: 900, execute: 420, recover: 850, cooldown: 6, coef: 1.3, type: 'physical', knock: 2.4, heavy: true, weight: 2.4, clip: 'charge', cue: 'roar' },
      { id: 'lanterns', name: 'Light the Way', shape: 'script', range: 30, windup: 900, execute: 200, recover: 700, cooldown: 15, coef: 0, type: 'ember', weight: 5, clip: 'cast', cue: 'bellHigh' },
      { id: 'toll', name: 'The Toll', shape: 'circle', range: 6, radius: 6.2, windup: 1500, execute: 160, recover: 1300, cooldown: 11, coef: 2.1, type: 'ember', burn: 100, heavy: true, weight: 2, phase: [2], clip: 'overhead', cue: 'bellLow' },
    ], lore: 'Everyone pays.',
  }),
  E({
    id: 'engine', name: 'Orison Engine', role: 'boss', threat: 50, ai: 'boss', family: 'machine', model: 'engine',
    radius: 2.1, height: 6, scale: 1, speed: 0, hp: 56, dmg: 1.35, xp: 60, armor: 34, res: { blight: 30, frost: 10 }, mass: 'boss', perception: 60,
    attacks: [
      { id: 'beams', name: 'Rotating Orison', shape: 'script', range: 40, windup: 1400, execute: 6500, recover: 1000, cooldown: 4, coef: 0.6, type: 'ember', heavy: true, weight: 3, phase: [1, 3], clip: 'beam', cue: 'beamCharge' },
      { id: 'pulse', name: 'Pulse', shape: 'circle', range: 6.5, radius: 5.6, windup: 1150, execute: 150, recover: 700, cooldown: 5, coef: 1.4, type: 'ember', knock: 3, heavy: true, weight: 3, clip: 'pulse', cue: 'bellLow' },
      { id: 'volley', name: 'Star Volley', shape: 'script', range: 40, windup: 800, execute: 900, recover: 600, cooldown: 4.5, coef: 0.75, type: 'frost', chill: 60, weight: 3, clip: 'pulse', cue: 'beamCharge' },
      { id: 'repair', name: 'Call Scribes', shape: 'script', range: 40, windup: 900, execute: 200, recover: 600, cooldown: 22, coef: 0, type: 'blight', weight: 4, phase: [1], clip: 'pulse', cue: 'chant' },
      { id: 'quadrant', name: 'Blighted Quarter', shape: 'script', range: 40, windup: 1700, execute: 200, recover: 500, cooldown: 3.5, coef: 1.2, type: 'blight', poison: 60, heavy: true, weight: 5, phase: [2], clip: 'pulse', cue: 'whisper' },
      { id: 'orison', name: 'Final Orison', shape: 'script', range: 40, windup: 9000, execute: 300, recover: 1500, cooldown: 20, coef: 3.2, type: 'ember', heavy: true, weight: 0, phase: [3], clip: 'beam', cue: 'roar' },
    ], lore: 'It prays. Something answers.',
  }),
].map((e) => [e.id, e]));

export const NORMAL_ENEMIES = ['crawler', 'husk', 'archer', 'scribe', 'mite', 'pilgrim', 'warden', 'swarm', 'hound', 'adept'] as const;

export type EliteModId = 'emberWake' | 'mirrorShell' | 'rallying' | 'frostPulse' | 'burrowing' | 'vampiricBond';
export interface EliteMod { id: EliteModId; name: string; text: string; tags: string[]; excludes: string[]; budget: number; cooldown: number; color: [number, number, number] }
export const ELITE_MODS: Record<EliteModId, EliteMod> = {
  emberWake: { id: 'emberWake', name: 'Ember Wake', text: 'Leaves burning ground where it walks.', tags: ['ground'], excludes: ['ground', 'mobility'], budget: 2, cooldown: 0.9, color: [1, 0.35, 0.1] },
  mirrorShell: { id: 'mirrorShell', name: 'Mirror Shell', text: 'Periodically reflects projectiles behind a bright shell.', tags: ['defense'], excludes: ['defense'], budget: 2, cooldown: 7, color: [0.85, 0.9, 1] },
  rallying: { id: 'rallying', name: 'Rallying', text: 'Nearby allies move and attack faster.', tags: ['aura'], excludes: ['aura'], budget: 2, cooldown: 0, color: [1, 0.75, 0.2] },
  frostPulse: { id: 'frostPulse', name: 'Frost Pulse', text: 'Bursts with chilling cold after a clear warning.', tags: ['burst'], excludes: ['burst'], budget: 2, cooldown: 6, color: [0.5, 0.8, 1] },
  burrowing: { id: 'burrowing', name: 'Burrowing', text: 'Sinks into the ash and erupts beneath you.', tags: ['mobility'], excludes: ['mobility', 'ground'], budget: 2, cooldown: 9, color: [0.7, 0.55, 0.4] },
  vampiricBond: { id: 'vampiricBond', name: 'Vampiric Bond', text: 'Shares damage with its pack and drinks from them.', tags: ['aura', 'defense'], excludes: ['aura', 'defense'], budget: 3, cooldown: 0, color: [0.75, 0.2, 0.9] },
};
/** Elite overlays: templates pair a silhouette treatment with stat changes. */
export const ELITE_TEMPLATES = {
  champion: { name: 'Champion', hp: 3, dmg: 1.2, scale: 1.18, title: ['Ash-Crowned', 'Cinder-Fed', 'Twice-Buried', 'Unshriven'] },
  warlord: { name: 'Warlord', hp: 4.2, dmg: 1.3, scale: 1.28, title: ['Reeve', 'Provost', 'Magistrate', 'Castellan'] },
  revenant: { name: 'Revenant', hp: 3.4, dmg: 1.35, scale: 1.2, title: ['the Late', 'the Recalled', 'the Unpaid', 'the Insistent'] },
} as const;
export type EliteTemplateId = keyof typeof ELITE_TEMPLATES;

/** Level curves for enemy base values; per-type coefficients multiply these. */
export const enemyHp = (lvl: number) => 32 * Math.pow(1.215, lvl - 1);
export const enemyDmg = (lvl: number) => 11 * Math.pow(1.15, lvl - 1);
export const enemyXp = (lvl: number) => 17 * Math.pow(1.18, lvl - 1);
