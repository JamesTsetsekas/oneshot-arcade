import type { ClassId, DamageType, StatBag } from './stats';

export type SkillTag = 'melee' | 'projectile' | 'area' | 'fire' | 'frost' | 'blight' | 'physical' | 'movement' | 'trap' | 'defense' | 'stance' | 'mark' | 'control' | 'ultimate' | 'basic' | 'core' | 'summon';
export type Targeting = 'direction' | 'self' | 'ground' | 'dash';
export type BuffId = 'guard' | 'furnace' | 'mothcloak' | 'standard' | 'tonic' | 'echo' | 'shrineEmber' | 'shrineStone' | 'steady' | 'exposedHunter';

/** Execution graph nodes. The simulation runs these in order at the skill's impact time. */
export type Effect =
  | { t: 'arc'; radius: number; angle: number; coef: number; type: DamageType; burn?: number; knock?: number; stagger?: number; interrupt?: boolean; vsBurning?: number }
  | { t: 'shot'; count: number; spread: number; speed: number; range: number; width: number; coef: number; type: DamageType; pierce?: number; look: string; detonate?: number; poison?: number; knock?: number; perTargetCap?: number; stagger?: number }
  | { t: 'blast'; delay: number; radius: number; coef: number; type: DamageType; where: 'self' | 'cursor'; burn?: number; knock?: number; stagger?: number; heatSpend?: number }
  | { t: 'dash'; dist: number; dur: number; dir: 'cursor' | 'away'; coef?: number; radius?: number; interrupt?: boolean }
  | { t: 'pool'; radius: number; dur: number; coef: number; type: DamageType; where: 'self' | 'cursor'; poison?: number }
  | { t: 'buff'; id: BuffId; dur: number }
  | { t: 'trap'; arm: number; trigger: number; radius: number; coef: number; root: number; life: number }
  | { t: 'chain'; range: number; width: number; coef: number }
  | { t: 'standard'; dur: number; radius: number; tauntEvery: number }
  | { t: 'rain'; length: number; width: number; dur: number; coef: number; hits: number };

export interface SkillDef {
  id: string; cls: ClassId; name: string; kind: 'basic' | 'core' | 'active' | 'ultimate';
  tags: SkillTag[]; reqLevel: number; maxRank: number;
  cost: number; gain?: number; cooldown: number; minHeat?: number;
  targeting: Targeting; range: number;
  /** Timings in ms at 100% speed. Sim truth: animation only follows. */
  windup: number; recover: number; cancel: number; clip: string;
  effects: Effect[]; effects3?: Effect[];
  perRank: number;
  modifiers: string[]; vfx: string; sfx: string; threat: 'normal' | 'loud' | 'silent' | 'taunt';
  text: string; flavor: string;
}

const S = (d: SkillDef) => d;
export const SKILLS: Record<string, SkillDef> = Object.fromEntries([
  S({
    id: 'ironLitany', cls: 'cinder', name: 'Iron Litany', kind: 'basic', tags: ['melee', 'physical', 'basic'], reqLevel: 1, maxRank: 1,
    cost: 0, gain: 8, cooldown: 0, targeting: 'direction', range: 2.3, windup: 190, recover: 240, cancel: 0.62, clip: 'swing',
    effects: [{ t: 'arc', radius: 2.4, angle: 110, coef: 1, type: 'physical', stagger: 6 }],
    effects3: [{ t: 'arc', radius: 2.6, angle: 130, coef: 1.3, type: 'physical', knock: 0.8, stagger: 14 }, { t: 'shot', count: 1, spread: 0, speed: 15, range: 5, width: 1.1, coef: 0.7, type: 'physical', pierce: 99, look: 'wave' }],
    perRank: 0, modifiers: ['attackSpeed', 'meleePct', 'physPct', 'basicPct'], vfx: 'litany', sfx: 'swingHeavy', threat: 'normal',
    text: 'A three-verse mace sequence. The third verse sends out a shockwave.', flavor: 'Strike. Strike. Amen.',
  }),
  S({
    id: 'brandArc', cls: 'cinder', name: 'Brand Arc', kind: 'core', tags: ['melee', 'fire', 'area', 'core'], reqLevel: 1, maxRank: 5,
    cost: 22, cooldown: 0, targeting: 'direction', range: 3.1, windup: 230, recover: 270, cancel: 0.65, clip: 'sweep',
    effects: [{ t: 'arc', radius: 3.3, angle: 175, coef: 1.85, type: 'ember', burn: 40, stagger: 10, vsBurning: 0.35 }],
    perRank: 0.16, modifiers: ['attackSpeed', 'meleePct', 'emberPct', 'areaPct', 'burnChance', 'corePct'], vfx: 'brand', sfx: 'flameSweep', threat: 'loud',
    text: 'Sweep a wide arc of flame. Deals 35% more damage to enemies already burning.', flavor: 'The brand remembers every hand that held it.',
  }),
  S({
    id: 'bastionStep', cls: 'cinder', name: 'Bastion Step', kind: 'active', tags: ['movement', 'physical', 'defense', 'melee'], reqLevel: 2, maxRank: 5,
    cost: 0, cooldown: 6, targeting: 'dash', range: 5.5, windup: 60, recover: 140, cancel: 0.4, clip: 'charge',
    effects: [{ t: 'dash', dist: 5.5, dur: 260, dir: 'cursor', coef: 1.1, radius: 1.1, interrupt: true }, { t: 'buff', id: 'guard', dur: 2 }],
    perRank: 0.15, modifiers: ['guardPct', 'meleePct', 'cdr'], vfx: 'bastion', sfx: 'shieldRush', threat: 'loud',
    text: 'Rush forward behind your shield, interrupting lesser enemies, and gain Guard. Guard halves damage taken and doubles the Heat you gain from it.', flavor: 'Walls can walk.',
  }),
  S({
    id: 'cinderRing', cls: 'cinder', name: 'Cinder Ring', kind: 'active', tags: ['area', 'fire'], reqLevel: 3, maxRank: 5,
    cost: 20, cooldown: 7, targeting: 'self', range: 4.6, windup: 200, recover: 260, cancel: 0.5, clip: 'slam',
    effects: [{ t: 'blast', delay: 650, radius: 4.6, coef: 3.0, type: 'ember', where: 'self', burn: 100, knock: 1.6, stagger: 26, heatSpend: 50 }],
    perRank: 0.17, modifiers: ['emberPct', 'areaPct', 'cdr', 'burnChance'], vfx: 'ring', sfx: 'ringCharge', threat: 'loud',
    text: 'After 0.65 s the ground around you erupts. Spends up to 50 Heat; each point adds 1.5% damage.', flavor: 'Count to one. Do not finish.',
  }),
  S({
    id: 'vowChain', cls: 'cinder', name: 'Vow Chain', kind: 'active', tags: ['control', 'physical', 'projectile'], reqLevel: 5, maxRank: 5,
    cost: 8, cooldown: 6, targeting: 'direction', range: 10, windup: 180, recover: 260, cancel: 0.6, clip: 'throw',
    effects: [{ t: 'chain', range: 10, width: 0.7, coef: 1.4 }],
    perRank: 0.15, modifiers: ['physPct', 'cdr'], vfx: 'chain', sfx: 'chainThrow', threat: 'normal',
    text: 'Hurl a barbed chain. Lesser enemies are dragged to you; against heavy targets, you are dragged to them.', flavor: 'A promise has two ends.',
  }),
  S({
    id: 'furnaceHeart', cls: 'cinder', name: 'Furnace Heart', kind: 'active', tags: ['stance', 'fire'], reqLevel: 7, maxRank: 5,
    cost: 0, cooldown: 12, minHeat: 30, targeting: 'self', range: 0, windup: 80, recover: 120, cancel: 0.3, clip: 'roar',
    effects: [{ t: 'buff', id: 'furnace', dur: 30 }],
    perRank: 0.2, modifiers: ['heatGain', 'emberPct', 'attackSpeed'], vfx: 'furnace', sfx: 'furnace', threat: 'loud',
    text: 'Burn Heat over time. While lit: +25% attack speed and 35% of your damage is added as Ember. Requires 30 Heat; ends when Heat runs out.', flavor: 'There is a door in the chest. Open it.',
  }),
  S({
    id: 'ashenStandard', cls: 'cinder', name: 'Ashen Standard', kind: 'ultimate', tags: ['summon', 'defense', 'ultimate'], reqLevel: 9, maxRank: 5,
    cost: 0, cooldown: 28, targeting: 'self', range: 5.5, windup: 260, recover: 260, cancel: 0.5, clip: 'slam',
    effects: [{ t: 'standard', dur: 9, radius: 5.5, tauntEvery: 2.5 }],
    perRank: 0.15, modifiers: ['cdr', 'armorPct', 'areaPct'], vfx: 'standard', sfx: 'standard', threat: 'taunt',
    text: 'Plant a standard for 9 s. Within its light you take 30% less damage; every 2.5 s it scorches and taunts lesser enemies.', flavor: 'Here. No further.',
  }),
  S({
    id: 'quickshot', cls: 'veil', name: 'Quickshot', kind: 'basic', tags: ['projectile', 'physical', 'basic', 'mark'], reqLevel: 1, maxRank: 1,
    cost: 0, gain: 7, cooldown: 0, targeting: 'direction', range: 12, windup: 150, recover: 230, cancel: 0.6, clip: 'shoot',
    effects: [{ t: 'shot', count: 1, spread: 0, speed: 26, range: 13, width: 0.3, coef: 1, type: 'physical', look: 'arrow', stagger: 4 }],
    perRank: 0, modifiers: ['attackSpeed', 'projPct', 'physPct', 'basicPct'], vfx: 'shot', sfx: 'bow', threat: 'normal',
    text: 'Loose an arrow. After moving at least 2 m, the next arrow leaves a Trace mark.', flavor: 'Loose, step, loose.',
  }),
  S({
    id: 'splinterVolley', cls: 'veil', name: 'Splinter Volley', kind: 'core', tags: ['projectile', 'physical', 'area', 'core'], reqLevel: 1, maxRank: 5,
    cost: 20, cooldown: 0, targeting: 'direction', range: 8, windup: 190, recover: 260, cancel: 0.62, clip: 'shoot',
    effects: [{ t: 'shot', count: 6, spread: 46, speed: 22, range: 8.5, width: 0.32, coef: 0.82, type: 'physical', look: 'splinter', pierce: 1, perTargetCap: 3, knock: 0.3, stagger: 5 }],
    perRank: 0.16, modifiers: ['attackSpeed', 'projPct', 'areaPct', 'corePct'], vfx: 'volley', sfx: 'bowMulti', threat: 'normal',
    text: 'Fire a short cone of six splitting arrows. Up to three can strike the same enemy.', flavor: 'For when aiming is a courtesy.',
  }),
  S({
    id: 'ghostline', cls: 'veil', name: 'Ghostline', kind: 'active', tags: ['projectile', 'physical', 'mark'], reqLevel: 2, maxRank: 5,
    cost: 24, cooldown: 1.5, targeting: 'direction', range: 15, windup: 300, recover: 260, cancel: 0.6, clip: 'shootHeavy',
    effects: [{ t: 'shot', count: 1, spread: 0, speed: 34, range: 16, width: 0.6, coef: 2.1, type: 'physical', pierce: 99, look: 'ghost', detonate: 1.0, stagger: 12 }],
    perRank: 0.17, modifiers: ['projPct', 'physPct', 'traceDmg', 'critChance'], vfx: 'ghost', sfx: 'bowHeavy', threat: 'normal',
    text: 'A piercing arrow that detonates every Trace it touches for 100% weapon damage per mark.', flavor: 'It has already passed through you.',
  }),
  S({
    id: 'snareBloom', cls: 'veil', name: 'Snare Bloom', kind: 'active', tags: ['trap', 'control', 'blight', 'area'], reqLevel: 3, maxRank: 5,
    cost: 0, cooldown: 5, targeting: 'ground', range: 9, windup: 120, recover: 160, cancel: 0.4, clip: 'throw',
    effects: [{ t: 'trap', arm: 500, trigger: 1.5, radius: 3, coef: 2.2, root: 2, life: 20 }],
    perRank: 0.17, modifiers: ['trapPct', 'blightPct', 'areaPct', 'trapCount', 'cdr'], vfx: 'snare', sfx: 'trapSet', threat: 'silent',
    text: 'Throw a trap that arms after 0.5 s. When sprung it wounds and poisons all nearby, roots lesser enemies for 2 s and slows elites and bosses.', flavor: 'It opens toward warmth.',
  }),
  S({
    id: 'mothcloak', cls: 'veil', name: 'Mothcloak', kind: 'active', tags: ['movement', 'defense'], reqLevel: 5, maxRank: 5,
    cost: 0, cooldown: 11, targeting: 'self', range: 0, windup: 40, recover: 60, cancel: 0.1, clip: 'evadeCast',
    effects: [{ t: 'buff', id: 'mothcloak', dur: 1.5 }],
    perRank: 0.15, modifiers: ['cdr', 'moveSpeed'], vfx: 'moth', sfx: 'cloak', threat: 'silent',
    text: 'Vanish for 1.5 s: enemies lose sight of you, +45% movement speed, and the next hit against you misses. Attacking ends it, but that attack deals 60% more.', flavor: 'Dust on dust.',
  }),
  S({
    id: 'backstepFlask', cls: 'veil', name: 'Backstep Flask', kind: 'active', tags: ['movement', 'blight', 'area'], reqLevel: 7, maxRank: 5,
    cost: 0, cooldown: 7, targeting: 'dash', range: 5, windup: 40, recover: 100, cancel: 0.3, clip: 'evadeCast',
    effects: [{ t: 'pool', radius: 2.7, dur: 4, coef: 0.55, type: 'blight', where: 'self', poison: 40 }, { t: 'dash', dist: 5.5, dur: 300, dir: 'away' }],
    perRank: 0.17, modifiers: ['blightPct', 'areaPct', 'cdr', 'dotPct'], vfx: 'flask', sfx: 'flask', threat: 'normal',
    text: 'Leap away from the cursor and leave a pool of Blight that burns everything standing in it.', flavor: 'Parting gift.',
  }),
  S({
    id: 'horizonCall', cls: 'veil', name: 'Horizon Call', kind: 'ultimate', tags: ['ultimate', 'projectile', 'area', 'physical'], reqLevel: 9, maxRank: 5,
    cost: 20, cooldown: 28, targeting: 'direction', range: 13, windup: 380, recover: 260, cancel: 0.5, clip: 'shootSky',
    effects: [{ t: 'rain', length: 13, width: 4.4, dur: 2.2, coef: 1.7, hits: 11 }],
    perRank: 0.17, modifiers: ['projPct', 'areaPct', 'cdr', 'physPct'], vfx: 'horizon', sfx: 'horizon', threat: 'loud',
    text: 'Call a wall of arrows that marches down a long corridor, striking as it passes.', flavor: 'Look up. No, further.',
  }),
].map((s) => [s.id, s]));

export type PowerId =
  | 'livingCrucible' | 'unbrokenOath' | 'thousandTrails' | 'patientHunter'
  | 'mournersTithe' | 'unspentBell' | 'lidlessWard' | 'palefinger' | 'widowOfKilns' | 'cartographersEyes' | 'starEatenHeart' | 'ninthToll';

export interface PassiveDef {
  id: string; cls: ClassId; name: string; maxRank: number; reqLevel: number; capstone?: boolean;
  mods?: StatBag; cond?: 'twoHand' | 'shield'; power?: PowerId; text: string;
}
const P = (d: PassiveDef) => d;
export const PASSIVES: Record<string, PassiveDef> = Object.fromEntries([
  P({ id: 'temperedFaith', cls: 'cinder', name: 'Tempered Faith', maxRank: 3, reqLevel: 2, mods: { block: 4, heatGain: 20 }, text: 'Raise block chance and the Heat you draw from punishment.' }),
  P({ id: 'kindling', cls: 'cinder', name: 'Kindling', maxRank: 3, reqLevel: 3, mods: { burnChance: 8, burningPct: 8 }, text: 'Burn more often, and hit burning enemies harder.' }),
  P({ id: 'twoHandCreed', cls: 'cinder', name: 'Two-Handed Creed', maxRank: 3, reqLevel: 4, cond: 'twoHand', mods: { dmgPct: 10, areaPct: 6 }, text: 'With a two-handed weapon: more damage, wider ruin.' }),
  P({ id: 'oneHandDiscipline', cls: 'cinder', name: 'One-Hand Discipline', maxRank: 3, reqLevel: 4, cond: 'shield', mods: { armorPct: 14, block: 4, attackSpeed: 4 }, text: 'With a shield: more armor, more blocks, quicker strikes.' }),
  P({ id: 'deepDraught', cls: 'cinder', name: 'Deep Draught', maxRank: 3, reqLevel: 6, mods: { potionPower: 14, maxHpPct: 3 }, text: 'Drink deeper. Live longer.' }),
  P({ id: 'answeringIron', cls: 'cinder', name: 'Answering Iron', maxRank: 3, reqLevel: 8, mods: { thorns: 7, thornsPct: 20 }, text: 'Attackers are struck back.' }),
  P({ id: 'livingCrucible', cls: 'cinder', name: 'Living Crucible', maxRank: 1, reqLevel: 12, capstone: true, power: 'livingCrucible', mods: { emberPct: 10 }, text: 'While above 50 Heat: +25% Ember damage, +15% attack speed. Spending Heat with Cinder Ring returns 40% of it.' }),
  P({ id: 'unbrokenOath', cls: 'cinder', name: 'Unbroken Oath', maxRank: 1, reqLevel: 12, capstone: true, power: 'unbrokenOath', mods: { guardPct: 20 }, text: 'Guard lasts twice as long. While guarded, retaliation deals triple damage to everything within 3 m.' }),
  P({ id: 'longerShadow', cls: 'veil', name: 'Longer Shadow', maxRank: 3, reqLevel: 2, mods: { traceMax: 1, traceDmg: 12 }, text: 'Hold more marks on a target; each one bites deeper.' }),
  P({ id: 'thornwright', cls: 'veil', name: 'Thornwright', maxRank: 3, reqLevel: 3, mods: { trapPct: 18, cdr: 3 }, text: 'Traps hit harder and come back faster.' }),
  P({ id: 'stillBreath', cls: 'veil', name: 'Still Breath', maxRank: 3, reqLevel: 4, mods: { critChance: 4, critDamage: 10 }, text: 'Pick the seam in the armor.' }),
  P({ id: 'rotTipped', cls: 'veil', name: 'Rot-Tipped', maxRank: 3, reqLevel: 4, mods: { poisonChance: 9, dotPct: 12 }, text: 'Arrows carry Blight.' }),
  P({ id: 'lightfoot', cls: 'veil', name: 'Lightfoot', maxRank: 3, reqLevel: 6, mods: { evadeRecharge: 14, moveSpeed: 3 }, text: 'Evade returns sooner. The ground notices you less.' }),
  P({ id: 'gleaner', cls: 'veil', name: 'Gleaner', maxRank: 3, reqLevel: 8, mods: { focusOnKill: 4, focusRegen: 0.6 }, text: 'The fallen give back what you spent on them.' }),
  P({ id: 'thousandTrails', cls: 'veil', name: 'Thousand Trails', maxRank: 1, reqLevel: 12, capstone: true, power: 'thousandTrails', mods: { traceDmg: 15 }, text: 'Detonating Traces leaps to 3 nearby enemies, dealing the same damage and leaving a fresh mark.' }),
  P({ id: 'patientHunter', cls: 'veil', name: 'Patient Hunter', maxRank: 1, reqLevel: 12, capstone: true, power: 'patientHunter', mods: { trapCount: 2, trapPct: 15 }, text: 'After standing still for 0.7 s your next shot deals 70% more. Two additional traps.' }),
].map((s) => [s.id, s]));

export const skillsOf = (c: ClassId) => Object.values(SKILLS).filter((s) => s.cls === c);
export const passivesOf = (c: ClassId) => Object.values(PASSIVES).filter((s) => s.cls === c);
export const rankMul = (def: SkillDef, rank: number) => 1 + def.perRank * Math.max(0, rank - 1);

const pc = (n: number) => `${Math.round(n * 100)}%`;
/** Tooltip numbers derive from the same data the simulation executes. */
export function describeSkill(def: SkillDef, rank: number): string[] {
  const m = rankMul(def, Math.max(1, rank));
  const out: string[] = [];
  const list = def.effects3 ? [...def.effects] : def.effects;
  for (const e of list) {
    switch (e.t) {
      case 'arc': out.push(`${pc(e.coef * m)} weapon damage as ${e.type}, ${e.radius} m, ${e.angle}° arc`); if (e.burn) out.push(`${e.burn}% chance to Burn`); break;
      case 'shot': out.push(`${e.count > 1 ? `${e.count} × ` : ''}${pc(e.coef * m)} weapon damage as ${e.type}, ${e.range} m`); if (e.detonate) out.push(`Trace: ${pc(e.detonate * m)} per mark`); break;
      case 'blast': out.push(`${pc(e.coef * m)} weapon damage as ${e.type}, ${e.radius} m radius`); if (e.burn) out.push(`${e.burn}% chance to Burn`); break;
      case 'dash': if (e.coef) out.push(`${pc(e.coef * m)} weapon damage on contact`); out.push(`Travels ${e.dist} m`); break;
      case 'pool': out.push(`${pc(e.coef * m)} weapon damage as ${e.type} every 0.5 s for ${e.dur} s`); break;
      case 'trap': out.push(`${pc(e.coef * m)} weapon damage as blight, ${e.radius} m radius, root ${e.root} s`); break;
      case 'chain': out.push(`${pc(e.coef * m)} weapon damage as physical, ${e.range} m`); break;
      case 'rain': out.push(`${pc(e.coef * m)} weapon damage per wave, ${e.length} m corridor over ${e.dur} s`); break;
      case 'standard': out.push(`${e.dur} s, ${e.radius} m radius, ${pc(0.8 * m)} weapon damage per pulse`); break;
      case 'buff': if (e.id === 'guard') out.push(`Guard for ${e.dur} s`); if (e.id === 'furnace') out.push(`+${Math.round(25 * m)}% attack speed, ${Math.round(35 * m)}% added Ember`); if (e.id === 'mothcloak') out.push(`Unseen for ${(e.dur + 0.75 * (m - 1)).toFixed(1)} s, 45% faster`, 'The next hit against you misses'); break;
    }
  }
  if (def.effects3) out.push('Third strike: 130% plus a 70% shockwave');
  return out;
}
