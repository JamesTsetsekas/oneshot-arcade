import type { StatMods } from './stats';

export type HeroId = 'brannoch' | 'suri' | 'oru' | 'kesh' | 'ilyra' | 'vey';
export type Slot = 'Q' | 'W' | 'E' | 'R';
export const SLOTS: Slot[] = ['Q', 'W', 'E', 'R'];
export type DamageType = 'physical' | 'arcane' | 'pure';

export type Targeting = 'self' | 'direction' | 'point' | 'enemy' | 'ally';
/** What the client draws while aiming and what telegraphs use. Metres. */
export type Indicator =
  | { shape: 'line'; width: number; ricochet?: boolean }
  | { shape: 'cone'; half: number }
  | { shape: 'circle'; radius: number }
  | { shape: 'rect'; length: number; width: number }
  | { shape: 'wall' }
  | { shape: 'unit' }
  | { shape: 'self'; radius: number };

export interface AbilityDef {
  name: string;
  icon: string;
  targeting: Targeting;
  range: number;
  cast: number; // windup seconds
  cost: number[];
  cd: number[];
  indicator: Indicator;
  /** Per-rank tuning. Tooltips and simulation read the same table. */
  v: Record<string, number[]>;
  /** Scaling: adds ratio * stat to the `dmg` value. */
  ratio?: { ad?: number; ap?: number };
  dtype?: DamageType;
  /** Template: {dmg} is scaled damage, {key} is a per-rank value, {key%} a percentage. */
  text: string;
  response?: string; // the enemy's counterplay
  tags?: ('dash' | 'channel' | 'ultimate' | 'heal')[];
  recast?: string;
}
export interface HeroDef {
  id: HeroId;
  name: string;
  title: string;
  role: string;
  roles: string[];
  difficulty: 1 | 2 | 3;
  blurb: string;
  tips: string[];
  resource: 'mana' | 'energy';
  color: string;
  accent: string;
  base: { hp: number; hpRegen: number; res: number; resRegen: number; ad: number; as: number; armor: number; ward: number; ms: number };
  growth: { hp: number; hpRegen: number; res: number; ad: number; as: number; armor: number; ward: number };
  range: number;
  radius: number;
  windup: number; // fraction of the attack period before release
  missile?: { speed: number };
  passive: { name: string; icon: string; text: string };
  abilities: Record<Slot, AbilityDef>;
  skillOrder: Slot[]; // recommended, 12 entries
  builds: { name: string; why: string; starter: string; items: string[] }[];
  defaultRoute: 'upper' | 'lower' | 'jungle';
}

export const HEROES: Record<HeroId, HeroDef> = {
  brannoch: {
    id: 'brannoch', name: 'Brannoch', title: 'Bastion Mason', role: 'Vanguard', roles: ['Tank', 'Initiator'], difficulty: 1,
    blurb: 'He laid the causeways of the Diadem. Now he stands on them, and nobody moves him.',
    tips: ['Stay close to enemy heroes to harden with Set in Stone.', 'Raise Rampart Fold behind a target to cut off the way out.', 'Citybreaker lands late. Aim where they will be.'],
    resource: 'mana', color: '#c9b48a', accent: '#5fd0e6',
    base: { hp: 735, hpRegen: 3.2, res: 300, resRegen: 1.7, ad: 60, as: 0.66, armor: 36, ward: 32, ms: 3.5 },
    growth: { hp: 114, hpRegen: 0.2, res: 42, ad: 4.1, as: 0.022, armor: 4.6, ward: 2 },
    range: 2.0, radius: 0.65, windup: 0.3,
    passive: { name: 'Set in Stone', icon: 'stone', text: 'After standing within 7 m of an enemy hero for 3 seconds, gain Armor and Ward every second, up to 5 stacks. Leaving the fight resets the build-up.' },
    abilities: {
      Q: { name: 'Fault Hammer', icon: 'hammer', targeting: 'direction', range: 4.8, cast: 0.28, cost: [40, 45, 50, 55], cd: [8, 7.4, 6.8, 6.2], indicator: { shape: 'cone', half: 0.82 }, dtype: 'physical', ratio: { ad: 0.7 },
        v: { dmg: [80, 126, 172, 218], bonus: [25, 40, 55, 70], stun: [0.5, 0.55, 0.6, 0.65], slow: [0.3, 0.35, 0.4, 0.45] },
        text: 'Slam the ground in front for {dmg} physical damage. The inner half deals {bonus} more and staggers for {stun}s. The outer edge slows by {slow%} for 1.5s.' },
      W: { name: 'Rampart Fold', icon: 'rampart', targeting: 'point', range: 6.5, cast: 0.2, cost: [60, 60, 60, 60], cd: [19, 17.5, 16, 14.5], indicator: { shape: 'wall' },
        v: { hp: [220, 340, 460, 580], dur: [3, 3, 3, 3] },
        text: 'Raise a curved wall for {dur}s. It has {hp} health, stops movement, and stops enemy projectiles.' },
      E: { name: 'Anchor Line', icon: 'anchor', targeting: 'direction', range: 9.5, cast: 0.12, cost: [45, 45, 45, 45], cd: [15, 13.8, 12.6, 11.4], indicator: { shape: 'line', width: 0.7 }, tags: ['dash'],
        v: { shield: [70, 110, 150, 190] }, ratio: { ap: 0.4 },
        recast: 'Pull yourself along the line and gain the shield.',
        text: 'Tether to the first ally or terrain in the line. Recast within 3s to pull yourself there and gain a {shield} shield for 2.5s.' },
      R: { name: 'Citybreaker', icon: 'citybreaker', targeting: 'point', range: 12, cast: 0.75, cost: [100, 100], cd: [95, 75], indicator: { shape: 'circle', radius: 3.8 }, dtype: 'physical', ratio: { ad: 0.8 }, tags: ['ultimate', 'dash'],
        v: { dmg: [190, 320], air: [0.9, 1.15] },
        text: 'Crouch, then leap to the target area. The landing deals {dmg} physical damage and knocks enemies up for {air}s.', response: 'Leave the marked circle during the crouch and leap.' },
    },
    skillOrder: ['Q', 'E', 'W', 'Q', 'Q', 'R', 'Q', 'E', 'E', 'W', 'R', 'E'],
    builds: [
      { name: 'Standing Wall', why: 'Armor into a physical lane, then a cleanse.', starter: 'masons_loop', items: ['kilnheart_plate', 'ironstep_greaves', 'null_bell', 'mirewood_mantle', 'skyhook_harness'] },
      { name: 'Wrecking Crew', why: 'Trade some safety for hammer damage.', starter: 'road_knife', items: ['mirewood_mantle', 'ironstep_greaves', 'keelbreaker', 'kilnheart_plate', 'glassheart_spike'] },
    ],
    defaultRoute: 'upper',
  },
  suri: {
    id: 'suri', name: 'Suri Vale', title: 'Ember Courier', role: 'Marksman', roles: ['Marksman', 'Skirmisher'], difficulty: 2,
    blurb: 'Every parcel arrives. Some of them arrive on fire.',
    tips: ['Step between shots. Hot Route rewards movement.', 'Bank Ricochet Bolt off a cliff to hit someone hiding behind their wave.', 'Redline Delivery hits harder the farther it flies.'],
    resource: 'mana', color: '#ff8a3d', accent: '#ffd166',
    base: { hp: 600, hpRegen: 2.3, res: 290, resRegen: 1.7, ad: 60, as: 0.7, armor: 24, ward: 28, ms: 3.55 },
    growth: { hp: 88, hpRegen: 0.1, res: 38, ad: 3.3, as: 0.032, armor: 3.6, ward: 1.3 },
    range: 6.2, radius: 0.5, windup: 0.22, missile: { speed: 17 },
    passive: { name: 'Hot Route', icon: 'route', text: 'Moving charges your next basic attack with up to 14 (+5 per level) (+25% AD) bonus arcane damage. Attacking without moving leaves the charge empty.' },
    abilities: {
      Q: { name: 'Ricochet Bolt', icon: 'ricochet', targeting: 'direction', range: 11, cast: 0.2, cost: [40, 45, 50, 55], cd: [7.5, 7, 6.5, 6], indicator: { shape: 'line', width: 0.8, ricochet: true }, dtype: 'physical', ratio: { ad: 0.9 },
        v: { dmg: [65, 105, 145, 185] },
        text: 'Fire a bolt that hits the first enemy for {dmg} physical damage. It bounces once off terrain and deals 25% more after the bounce.' },
      W: { name: 'Slipstream', icon: 'slipstream', targeting: 'direction', range: 4.5, cast: 0, cost: [50, 50, 50, 50], cd: [17, 15.5, 14, 12.5], indicator: { shape: 'line', width: 1 }, tags: ['dash'],
        v: { speed: [0.28, 0.34, 0.4, 0.46] },
        text: 'Dash a short distance and leave a wind lane for 4s. Each ally can use it once for {speed%} Move Speed over 2s.' },
      E: { name: 'Parcel Charge', icon: 'parcel', targeting: 'enemy', range: 6.8, cast: 0.15, cost: [55, 60, 65, 70], cd: [14, 13, 12, 11], indicator: { shape: 'unit' }, dtype: 'physical', ratio: { ad: 0.8, ap: 0.5 },
        v: { dmg: [80, 130, 180, 230], fuse: [3.2, 3.2, 3.2, 3.2] },
        text: 'Attach a charge that explodes after {fuse}s for {dmg} physical damage around the target. Each of your attacks shortens the fuse by 0.8s.' },
      R: { name: 'Redline Delivery', icon: 'redline', targeting: 'direction', range: 42, cast: 1.0, cost: [100, 100], cd: [85, 68], indicator: { shape: 'line', width: 1.7 }, dtype: 'physical', ratio: { ad: 1.1 }, tags: ['ultimate', 'channel'],
        v: { dmg: [170, 290] },
        text: 'Channel for 1s, then fire a long corridor shot through everything for {dmg} physical damage, up to 80% more with distance. Suri is revealed while she channels.', response: 'The red corridor shows the shot 1s early. Step out of it or stun her.' },
    },
    skillOrder: ['Q', 'E', 'W', 'Q', 'Q', 'R', 'Q', 'E', 'E', 'E', 'R', 'W'],
    builds: [
      { name: 'Express Volley', why: 'Attack speed and crits for sustained fire.', starter: 'road_knife', items: ['sunspoke_bow', 'riverglass_boots', 'cinderfang', 'keelbreaker', 'glassheart_spike'] },
      { name: 'Long Haul', why: 'Haste and burst for Bolt, Charge and Redline.', starter: 'glass_sliver', items: ['glassheart_spike', 'riverglass_boots', 'keelbreaker', 'cinderfang', 'sunspoke_bow'] },
    ],
    defaultRoute: 'lower',
  },
  oru: {
    id: 'oru', name: 'Oru', title: 'Choir of Moths', role: 'Support', roles: ['Support', 'Controller'], difficulty: 2,
    blurb: 'Not one voice but ten thousand small ones, and they have chosen you.',
    tips: ['Luminous Swarm shields the first ally it touches.', 'Drop Hush Field on enemies, not allies. It blinds.', 'Shields that never break heal instead.'],
    resource: 'mana', color: '#b9a2ff', accent: '#ffe9a8',
    base: { hp: 595, hpRegen: 2.4, res: 370, resRegen: 2.4, ad: 51, as: 0.65, armor: 25, ward: 31, ms: 3.5 },
    growth: { hp: 84, hpRegen: 0.1, res: 52, ad: 2.8, as: 0.02, armor: 3.6, ward: 1.4 },
    range: 5.8, radius: 0.55, windup: 0.25, missile: { speed: 13 },
    passive: { name: 'Shared Wing', icon: 'wing', text: 'When a shield from Oru expires unbroken, 35% of what remains becomes healing.' },
    abilities: {
      Q: { name: 'Luminous Swarm', icon: 'swarm', targeting: 'direction', range: 9.5, cast: 0.2, cost: [50, 55, 60, 65], cd: [7, 6.5, 6, 5.5], indicator: { shape: 'line', width: 1.3 }, dtype: 'arcane', ratio: { ap: 0.65 },
        v: { dmg: [70, 115, 160, 205], shield: [70, 105, 140, 175] },
        text: 'Send a slow swarm. The first enemy hit takes {dmg} arcane damage. If it reaches an allied hero first, it shields them for {shield} instead.' },
      W: { name: 'Hush Field', icon: 'hush', targeting: 'point', range: 8, cast: 0.25, cost: [70, 75, 80, 85], cd: [16, 15, 14, 13], indicator: { shape: 'circle', radius: 3.8 }, dtype: 'arcane', ratio: { ap: 0.15 },
        v: { dmg: [18, 28, 38, 48], slow: [0.15, 0.2, 0.25, 0.3], dur: [4, 4, 4, 4] },
        text: 'Create a field for {dur}s. Enemies inside see only 3.5 m, are slowed by {slow%}, and take {dmg} arcane damage each second.' },
      E: { name: 'Guiding Draft', icon: 'draft', targeting: 'ally', range: 8, cast: 0.1, cost: [45, 45, 45, 45], cd: [13, 12, 11, 10], indicator: { shape: 'unit' }, dtype: 'arcane', ratio: { ap: 0.3 },
        v: { speed: [0.25, 0.31, 0.37, 0.43], dmg: [30, 50, 70, 90] },
        text: 'Give an ally (or yourself) {speed%} Move Speed for 2.5s. Their next ability hit deals {dmg} bonus arcane damage and reveals the target for 4s.' },
      R: { name: 'Night Migration', icon: 'migration', targeting: 'direction', range: 15, cast: 0.5, cost: [100, 100], cd: [100, 80], indicator: { shape: 'rect', length: 15, width: 8 }, dtype: 'arcane', ratio: { ap: 0.6 }, tags: ['ultimate'],
        v: { dmg: [140, 240], shield: [150, 260], root: [1.1, 1.5] },
        text: 'Release a wide wave of moths. Allies gain a {shield} shield. Enemies touched by the leading edge take {dmg} arcane damage and are rooted for {root}s.', response: 'The wave is slow and only its front roots. Dash through it or walk around the side.' },
    },
    skillOrder: ['Q', 'E', 'W', 'Q', 'Q', 'R', 'Q', 'W', 'W', 'E', 'R', 'W'],
    builds: [
      { name: 'Lantern Bearer', why: 'Stronger shields that also reveal.', starter: 'moth_lantern', items: ['beacon_loom', 'riverglass_boots', 'quiet_index', 'choir_veil', 'skyhook_harness'] },
      { name: 'Moth Storm', why: 'Ability power for swarm and field damage.', starter: 'cracked_prism', items: ['quiet_index', 'riverglass_boots', 'unbound_codex', 'beacon_loom', 'choir_veil'] },
    ],
    defaultRoute: 'lower',
  },
  kesh: {
    id: 'kesh', name: 'Kesh', title: 'Mirebound', role: 'Fighter', roles: ['Fighter', 'Jungler'], difficulty: 1,
    blurb: 'The marsh took a hunter and gave back something more patient.',
    tips: ['Hit the same mark again to heal.', 'Absorb a full combo with Bogskin to make the slow enormous.', 'Fen Claim turns any corridor into your corridor.'],
    resource: 'energy', color: '#6fae5c', accent: '#d9ff7a',
    base: { hp: 680, hpRegen: 2.9, res: 100, resRegen: 9, ad: 63, as: 0.7, armor: 32, ward: 30, ms: 3.6 },
    growth: { hp: 100, hpRegen: 0.15, res: 0, ad: 3.7, as: 0.028, armor: 4, ward: 1.8 },
    range: 2.1, radius: 0.6, windup: 0.27,
    passive: { name: "Predator's Patience", icon: 'mark', text: 'Damaging a new monster or hero marks it. Attacking a marked target heals 14 (+4 per level), once every 2.5s. Doubled against monsters.' },
    abilities: {
      Q: { name: 'Reed Cleaver', icon: 'cleaver', targeting: 'direction', range: 3.8, cast: 0.18, cost: [35, 35, 35, 35], cd: [6.5, 6, 5.5, 5], indicator: { shape: 'cone', half: 1.0 }, dtype: 'physical', ratio: { ad: 0.6 },
        v: { dmg: [40, 65, 90, 115], miss: [0.06, 0.08, 0.1, 0.12] },
        text: 'Swing twice in a cone for {dmg} physical damage each. The second swing adds {miss%} of missing health.' },
      W: { name: 'Bogskin', icon: 'bogskin', targeting: 'self', range: 0, cast: 0, cost: [40, 40, 40, 40], cd: [15, 14, 13, 12], indicator: { shape: 'self', radius: 4 }, dtype: 'arcane',
        v: { dr: [0.22, 0.27, 0.32, 0.37], slow: [0.2, 0.25, 0.3, 0.35] },
        text: 'Take {dr%} less damage for 2.5s. Then burst, slowing nearby enemies by {slow%} or more and dealing half of what you absorbed (capped).' },
      E: { name: 'Sinkstep', icon: 'sinkstep', targeting: 'point', range: 5, cast: 0.05, cost: [30, 30, 30, 30], cd: [14, 12.8, 11.6, 10.4], indicator: { shape: 'circle', radius: 0.9 }, tags: ['dash'],
        v: { as: [0.3, 0.4, 0.5, 0.6] },
        text: 'Burrow to a nearby point, even under thin cliffs. Emerge with {as%} Attack Speed for 4s. Untargetable while underground.' },
      R: { name: 'Fen Claim', icon: 'fen', targeting: 'point', range: 6, cast: 0.35, cost: [40, 40], cd: [90, 72], indicator: { shape: 'circle', radius: 5.5 }, dtype: 'arcane', ratio: { ad: 0.2 }, tags: ['ultimate'],
        v: { dmg: [40, 65], slow: [0.3, 0.42], dur: [6, 7.5] },
        text: 'Flood an area for {dur}s. Enemies are slowed by {slow%}, revealed, and take {dmg} arcane damage each second. Kesh moves 30% faster inside.', response: 'Walk out the near edge. The marsh does not move.' },
    },
    skillOrder: ['Q', 'E', 'W', 'Q', 'Q', 'R', 'Q', 'W', 'W', 'E', 'R', 'W'],
    builds: [
      { name: 'Marsh Butcher', why: 'Haste and penetration for constant cleaving.', starter: 'reed_totem', items: ['keelbreaker', 'ironstep_greaves', 'mirewood_mantle', 'kilnheart_plate', 'glassheart_spike'] },
      { name: 'Slow Water', why: 'Outlast them. Aura damage does the rest.', starter: 'reed_totem', items: ['mirewood_mantle', 'ironstep_greaves', 'kilnheart_plate', 'choir_veil', 'keelbreaker'] },
    ],
    defaultRoute: 'jungle',
  },
  ilyra: {
    id: 'ilyra', name: 'Ilyra Quill', title: 'Archive Exile', role: 'Mage', roles: ['Mage', 'Artillery'], difficulty: 3,
    blurb: 'They burned her library. She had already memorised the dangerous parts.',
    tips: ['Cast Linebreak through your Footnote to fire it twice.', 'Three different spells on one target sets off Margin Notes.', 'Stun them inside Final Draft with help from your team.'],
    resource: 'mana', color: '#4c7dff', accent: '#ff6ad5',
    base: { hp: 565, hpRegen: 2.2, res: 400, resRegen: 2.7, ad: 50, as: 0.64, armor: 22, ward: 30, ms: 3.45 },
    growth: { hp: 80, hpRegen: 0.1, res: 58, ad: 2.7, as: 0.018, armor: 3.4, ward: 1.3 },
    range: 6, radius: 0.5, windup: 0.25, missile: { speed: 14 },
    passive: { name: 'Margin Notes', icon: 'notes', text: 'Each different ability that hits a target adds an annotation. Three different annotations burst for 40 (+14 per level) (+30% AP) arcane damage.' },
    abilities: {
      Q: { name: 'Linebreak', icon: 'linebreak', targeting: 'direction', range: 10.5, cast: 0.22, cost: [50, 55, 60, 65], cd: [6, 5.5, 5, 4.5], indicator: { shape: 'line', width: 0.9 }, dtype: 'arcane', ratio: { ap: 0.7 },
        v: { dmg: [75, 120, 165, 210] },
        text: 'Fire a piercing line for {dmg} arcane damage. After the first hero it deals 40% less.' },
      W: { name: 'Footnote', icon: 'footnote', targeting: 'point', range: 8.5, cast: 0.15, cost: [45, 50, 55, 60], cd: [12, 11, 10, 9], indicator: { shape: 'circle', radius: 1.9 }, dtype: 'arcane', ratio: { ap: 0.3 },
        v: { dmg: [40, 65, 90, 115], echo: [0.4, 0.4, 0.4, 0.4] },
        text: 'Place a sigil that flares after 0.6s for {dmg} arcane damage and lingers for 6s. Your next Linebreak or Redaction through it repeats at {echo%} power toward the nearest enemy.' },
      E: { name: 'Redaction', icon: 'redaction', targeting: 'point', range: 7, cast: 0.3, cost: [65, 70, 75, 80], cd: [14, 13, 12, 11], indicator: { shape: 'rect', length: 2.8, width: 5.6 }, dtype: 'arcane', ratio: { ap: 0.45 },
        v: { dmg: [60, 100, 140, 180], silence: [0.8, 1, 1.2, 1.4] },
        text: 'Strike out a rectangle for {dmg} arcane damage. Silences for {silence}s and erases enemy projectiles and zones that are not ultimates.' },
      R: { name: 'Final Draft', icon: 'finaldraft', targeting: 'point', range: 9.5, cast: 0.4, cost: [100, 100], cd: [90, 72], indicator: { shape: 'circle', radius: 5.2 }, dtype: 'arcane', ratio: { ap: 0.4 }, tags: ['ultimate'],
        v: { dmg: [90, 150], stun: [1.2, 1.5] },
        text: 'Three rings expand over 2.1s, each dealing {dmg} arcane damage. The last ring stuns for {stun}s anyone hit by the first two.', response: 'The first ring is small. Leave the centre before the third.' },
    },
    skillOrder: ['Q', 'W', 'E', 'Q', 'Q', 'R', 'Q', 'E', 'E', 'W', 'R', 'E'],
    builds: [
      { name: 'Annotated Edition', why: 'Haste for more notes, more often.', starter: 'cracked_prism', items: ['quiet_index', 'riverglass_boots', 'unbound_codex', 'choir_veil', 'beacon_loom'] },
      { name: 'Banned Book', why: 'Raw power and penetration.', starter: 'cracked_prism', items: ['unbound_codex', 'riverglass_boots', 'quiet_index', 'null_bell', 'choir_veil'] },
    ],
    defaultRoute: 'upper',
  },
  vey: {
    id: 'vey', name: 'Vey', title: 'Glassknife', role: 'Assassin', roles: ['Assassin', 'Roamer'], difficulty: 3,
    blurb: 'You will see a glint first. Consider that a courtesy.',
    tips: ['Enter brush or fog before you strike to refract your next attack.', 'Shardstep passes through its target. Use minions as stepping stones.', 'Break line of sight to escape Prism Sentence.'],
    resource: 'energy', color: '#7fe8e0', accent: '#ff4f8b',
    base: { hp: 610, hpRegen: 2.5, res: 100, resRegen: 10, ad: 62, as: 0.7, armor: 28, ward: 29, ms: 3.75 },
    growth: { hp: 83, hpRegen: 0.12, res: 0, ad: 3.3, as: 0.026, armor: 3.7, ward: 1.4 },
    range: 2.0, radius: 0.5, windup: 0.22,
    passive: { name: 'Refraction', icon: 'refraction', text: 'After entering brush or fog, your next attack within 4s gains 35% Armor Penetration and 20 (+7 per level) damage. Nearby enemies see a warning glint.' },
    abilities: {
      Q: { name: 'Shardstep', icon: 'shardstep', targeting: 'enemy', range: 4.8, cast: 0, cost: [30, 30, 30, 30], cd: [3.4, 3, 2.6, 2.2], indicator: { shape: 'unit' }, dtype: 'physical', ratio: { ad: 0.6 }, tags: ['dash'],
        v: { dmg: [46, 73, 100, 127], lock: [7.5, 7, 6.5, 6] },
        text: 'Dash through a target for {dmg} physical damage. The same target cannot be used again for {lock}s.' },
      W: { name: 'Mirror Decoy', icon: 'decoy', targeting: 'direction', range: 9, cast: 0, cost: [40, 40, 40, 40], cd: [18, 16.5, 15, 13.5], indicator: { shape: 'line', width: 1 },
        v: { dur: [2.6, 2.8, 3, 3.2] },
        recast: 'Swap places with the decoy if it is within 9 m.',
        text: 'Send a decoy running for {dur}s. Recast to swap places with it while it is within 9 m.' },
      E: { name: 'Cut the Light', icon: 'cutlight', targeting: 'direction', range: 5, cast: 0.18, cost: [35, 35, 35, 35], cd: [8.5, 8, 7.5, 7], indicator: { shape: 'cone', half: 0.62 }, dtype: 'physical', ratio: { ad: 0.75 },
        v: { dmg: [60, 100, 140, 180] },
        text: 'Slash a cone for {dmg} physical damage. Enemy wards caught in it are disabled for 5s.' },
      R: { name: 'Prism Sentence', icon: 'prism', targeting: 'enemy', range: 7.5, cast: 0.1, cost: [30, 30], cd: [80, 62], indicator: { shape: 'unit' }, dtype: 'physical', ratio: { ad: 1.2 }, tags: ['ultimate', 'dash'],
        v: { dmg: [180, 300] },
        text: 'Mark an enemy hero. After 1.2s, blink to them and strike for {dmg} physical damage. If they break line of sight you stay put and deal half.', response: 'Put a cliff between you and Vey before the mark closes.' },
    },
    skillOrder: ['Q', 'E', 'W', 'Q', 'Q', 'R', 'Q', 'E', 'E', 'E', 'R', 'W'],
    builds: [
      { name: 'Clean Cut', why: 'Penetration and a hard first hit.', starter: 'glass_sliver', items: ['glassheart_spike', 'riverglass_boots', 'keelbreaker', 'cinderfang', 'null_bell'] },
      { name: 'Many Facets', why: 'Attack speed and crits for longer fights.', starter: 'reed_totem', items: ['cinderfang', 'riverglass_boots', 'sunspoke_bow', 'keelbreaker', 'glassheart_spike'] },
    ],
    defaultRoute: 'jungle',
  },
};
export const HERO_IDS = Object.keys(HEROES) as HeroId[];
export const maxRank = (slot: Slot): number => (slot === 'R' ? 2 : 4);
/** Highest rank a slot may hold at a given hero level. */
export function rankCap(slot: Slot, level: number): number {
  if (slot === 'R') return level >= 11 ? 2 : level >= 6 ? 1 : 0;
  return Math.min(4, Math.ceil(level / 2));
}
export function abilityDamage(a: AbilityDef, rank: number, ad: number, ap: number, key = 'dmg'): number {
  const b = a.v[key]?.[Math.max(0, rank - 1)] ?? 0;
  return b + (a.ratio?.ad ?? 0) * ad + (a.ratio?.ap ?? 0) * ap;
}
/** Tooltip text generated from the same tables the simulation reads. */
export function abilityText(a: AbilityDef, rank: number, ad = 0, ap = 0): string {
  const r = Math.max(1, rank);
  return a.text.replace(/\{(\w+)(%?)\}/g, (_, k: string, pct: string) => {
    if (k === 'dmg' || (k === 'shield' && a.ratio)) return String(Math.round(k === 'dmg' ? abilityDamage(a, r, ad, ap) : (a.v[k][r - 1] ?? 0) + (a.ratio?.ap ?? 0) * ap));
    const v = a.v[k]?.[r - 1] ?? 0;
    return pct ? `${Math.round(v * 100)}%` : String(v);
  });
}

export type TalentId = 'fold' | 'mend' | 'brace' | 'tailwind' | 'cull' | 'dampen';
export interface TalentDef { id: TalentId; name: string; icon: string; cd: number; range: number; targeting: Targeting; text: string }
export const TALENTS: Record<TalentId, TalentDef> = {
  fold: { id: 'fold', name: 'Fold Space', icon: 'fold', cd: 170, range: 4.5, targeting: 'point', text: 'Blink up to 4.5 m, even through thin cliffs.' },
  mend: { id: 'mend', name: 'Mend', icon: 'mend', cd: 130, range: 0, targeting: 'self', text: 'Heal yourself and allied heroes within 7 m for 80 (+18 per level).' },
  brace: { id: 'brace', name: 'Brace', icon: 'brace', cd: 110, range: 0, targeting: 'self', text: 'Shield yourself for 100 (+24 per level) for 2.5s.' },
  tailwind: { id: 'tailwind', name: 'Tailwind', icon: 'tailwind', cd: 110, range: 0, targeting: 'self', text: 'Gain 35% Move Speed for 6s.' },
  cull: { id: 'cull', name: 'Cull', icon: 'cull', cd: 55, range: 5, targeting: 'enemy', text: 'Deal 390 (+55 per level) pure damage to a minion, monster or objective.' },
  dampen: { id: 'dampen', name: 'Dampen', icon: 'dampen', cd: 120, range: 6.5, targeting: 'enemy', text: 'An enemy hero deals 35% less damage and moves 30% slower for 3s.' },
};
export const TALENT_IDS = Object.keys(TALENTS) as TalentId[];
