import type { WeaponId, HitZone } from '../content/weapons';
import type { EquipId, SupportId } from '../content/loadout';
import type { Surface } from './world';

export type DamageSource = WeaponId | EquipId | SupportId | 'melee' | 'world';
export interface ShotEnd { x: number; y: number; z: number; nx: number; ny: number; nz: number; surf: Surface | null }
export interface RecapHit { att: number; dmg: number; zone: HitZone; src: DamageSource; ago: number }
export type ScoreKind = 'kill' | 'headshot' | 'assist' | 'melee' | 'double' | 'triple' | 'multi' | 'streak5' | 'longshot' | 'revenge' | 'savior' | 'supportDown' | 'equipDown' | 'supportKill' | 'firstBlood';

/** Everything the simulation tells clients beyond the periodic snapshot. */
export type GameEvent =
  | { e: 'shot'; id: number; w: WeaponId; sup: boolean; ends: ShotEnd[] }
  | { e: 'hit'; victim: number; dmg: number; zone: HitZone; kill: boolean; x: number; y: number; z: number }
  | { e: 'hurt'; att: number; dmg: number; yaw: number; src: DamageSource; flinch: number }
  | { e: 'kill'; killer: number; victim: number; src: DamageSource; head: boolean; assists: number[]; dx: number; dz: number }
  | { e: 'score'; kind: ScoreKind; pts: number }
  | { e: 'boom'; kind: EquipId | 'mortar' | 'flight'; x: number; y: number; z: number }
  | { e: 'bounce'; kind: EquipId; x: number; y: number; z: number }
  | { e: 'throw'; id: number; kind: EquipId }
  | { e: 'flash'; amt: number; dur: number }
  | { e: 'glass'; pane: number }
  | { e: 'spawn'; id: number }
  | { e: 'support'; id: number; team: number; kind: SupportId; x: number; y: number; z: number; yaw: number }
  | { e: 'supportEarned'; kind: SupportId }
  | { e: 'supportDenied'; reason: string }
  | { e: 'pulse'; pts: number[] }
  | { e: 'melee'; id: number }
  | { e: 'reload'; id: number; stage: number }
  | { e: 'recap'; att: number; src: DamageSource; dist: number; yaw: number; attHealth: number; hits: RecapHit[] }
  | { e: 'ping'; id: number; x: number; y: number; z: number; foe: boolean }
  | { e: 'destroyed'; by: number; kind: SupportId | EquipId; x: number; y: number; z: number }
  | { e: 'resupply' }
  | { e: 'phase'; phase: number }
  | { e: 'end'; winner: number };

export type Addressed = { to: number; team: number; except: number; ev: GameEvent }; // to/team/except = -1 when unused
