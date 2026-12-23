import type { DamageType } from '../content/stats';
/** Typed simulation events. Presentation consumes these; nothing here feeds back into the sim. */
export type SimEvent =
  | { e: 'hit'; id: number; x: number; z: number; h: number; amount: number; crit: boolean; type: DamageType; dot: boolean; toPlayer: boolean; dir: number; heavy: boolean }
  | { e: 'block'; x: number; z: number; id: number }
  | { e: 'dodge'; x: number; z: number }
  | { e: 'heal'; id: number; x: number; z: number; amount: number }
  | { e: 'kill'; id: number; x: number; z: number; def: string; family: string; elite: boolean; dir: number }
  | { e: 'swing'; id: number; skill: string; x: number; z: number; a: number; combo: number; radius: number; angle: number }
  | { e: 'cast'; id: number; skill: string; x: number; z: number; a: number }
  | { e: 'enemyCue'; id: number; x: number; z: number; cue: string; heavy: boolean }
  | { e: 'enemyStrike'; id: number; x: number; z: number; a: number; attack: string; shape: string; type: DamageType; radius: number; angle: number }
  | { e: 'blast'; x: number; z: number; r: number; type: DamageType; look: string }
  | { e: 'impact'; x: number; z: number; type: DamageType; look: string }
  | { e: 'chain'; x0: number; z0: number; x1: number; z1: number; friendly: boolean }
  | { e: 'detonate'; x: number; z: number; marks: number }
  | { e: 'mark'; id: number; marks: number }
  | { e: 'loot'; x: number; z: number; rarity: string }
  | { e: 'pickup'; kind: string; label: string; rarity?: string }
  | { e: 'levelUp'; level: number }
  | { e: 'evade'; x: number; z: number; a: number }
  | { e: 'buff'; id: string; on: boolean }
  | { e: 'potion'; potion: string }
  | { e: 'object'; type: string; id: string; x: number; z: number; state: string }
  | { e: 'invalid'; x: number; z: number; why: string }
  | { e: 'bossPhase'; def: string; phase: number }
  | { e: 'bossStart'; def: string }
  | { e: 'armorBreak'; id: number; x: number; z: number }
  | { e: 'interrupt'; id: number; x: number; z: number }
  | { e: 'playerDeath'; cause: string; type: DamageType }
  | { e: 'zone'; id: string }
  | { e: 'quest'; text: string }
  | { e: 'toast'; text: string; tone: 'info' | 'good' | 'bad' }
  | { e: 'say'; who: string; text: string }
  | { e: 'ui'; sound: string }
  | { e: 'victory' };
