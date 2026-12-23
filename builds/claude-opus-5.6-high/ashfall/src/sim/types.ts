import type { AttackDef, EliteModId, EnemyDef } from '../content/enemies';
import type { SkillDef } from '../content/skills';
import type { DamageType } from '../content/stats';
import type { Item } from '../items/generate';
import type { ObjPlan } from '../world/plan';

export const DT = 1 / 30;
export type StatusId = 'burn' | 'chill' | 'poison' | 'root' | 'stun' | 'slow' | 'stagger' | 'taunt' | 'frozen';
export interface Status { id: StatusId; t: number; dur: number; power: number; tick: number; x?: number; z?: number }
export type AiState = 'dormant' | 'investigate' | 'approach' | 'reposition' | 'telegraph' | 'execute' | 'recover' | 'flee' | 'burrow' | 'dead';

export interface Action {
  id: string; t: number; windup: number; execute: number; recover: number; cancel: number; speed: number;
  a: number; tx: number; tz: number; fired: boolean; combo: number; clip: string;
  skill?: SkillDef; attack?: AttackDef; tele?: number; hot?: boolean;
}
export interface Actor {
  id: number; kind: 'player' | 'enemy'; def: EnemyDef | null; x: number; z: number; px: number; pz: number; a: number; pa: number;
  radius: number; height: number; scale: number; hp: number; maxHp: number; dmg: number; level: number; armor: number;
  speed: number; kx: number; kz: number; vx: number; vz: number; statuses: Status[]; action: Action | null;
  dead: boolean; deadT: number; poise: number; staggerDr: number; hitT: number;
  // enemy brain
  state: AiState; pack: string; tag?: string; homeX: number; homeZ: number; alert: boolean; lostT: number; lastX: number; lastZ: number; cds: Record<string, number>; think: number; strafe: number; engaged: boolean; summoned: boolean;
  elite: { template: string; mods: EliteModId[]; title: string } | null; modT: Record<string, number>; mirror: number; burrow: number;
  marks: number; markT: number; ward: number; spawnT: number;
  boss: BossState | null; last: string; untargetable: boolean; loot: boolean; noReward: boolean;
}
export interface BossState { phase: number; t: number; meter: number; meterMax: number; broken: number; recent: string[]; beam: number; beamA: number; beamDir: number; beams: number; enrage: boolean; reformed: boolean; conduits: number[]; race: number; intro: number }
export interface Projectile {
  id: number; x: number; z: number; px: number; pz: number; vx: number; vz: number; w: number; left: number; friendly: boolean; look: string; type: DamageType;
  pierce: number; hits: number[]; coef: number; src: number; skill: string; opts: HitOpts; volley: number; attack?: AttackDef; dmg: number; trace: boolean;
}
export interface Pool { id: number; x: number; z: number; r: number; t: number; dur: number; type: DamageType; friendly: boolean; coef: number; dmg: number; tick: number; look: string; skill: string; arm: number; src: number }
export interface Telegraph { id: number; shape: 'circle' | 'arc' | 'line' | 'quad'; x: number; z: number; a: number; r: number; angle: number; len: number; width: number; t: number; dur: number; type: DamageType; owner: number; friendly: boolean }
export interface Trap { id: number; x: number; z: number; t: number; arm: number; r: number; trigger: number; coef: number; root: number; life: number; trapped: boolean }
export interface Standard { id: number; x: number; z: number; t: number; dur: number; r: number; tick: number; coef: number }
export interface Rain { id: number; x: number; z: number; a: number; len: number; width: number; t: number; dur: number; hits: number; done: number; coef: number }
export interface Blast { id: number; x: number; z: number; r: number; t: number; dur: number; type: DamageType; coef: number; friendly: boolean; dmg: number; opts: HitOpts; skill: string; look: string; follow: boolean; src: number; hurtsAll?: boolean; tele: number }
export interface Pickup { id: number; kind: 'gold' | 'potion' | 'glyph' | 'globe' | 'item' | 'dust'; x: number; z: number; ox: number; oz: number; amount: number; key?: string; item?: Item; t: number }
export interface WorldObj { plan: ObjPlan; id: string; x: number; z: number; state: 'idle' | 'open' | 'done' | 'broken' | 'fuse'; t: number; cells?: Map<number, number> }
export interface HitOpts { tags?: string[]; burn?: number; chill?: number; poison?: number; knock?: number; stagger?: number; interrupt?: boolean; vsBurning?: number; detonate?: number; mul?: number; perTargetCap?: number; crit?: boolean; root?: number }
export interface Intent { cx: number; cz: number; hover: number; primary: 'none' | 'press' | 'hold'; stand: boolean; skill: number; evade: boolean; potion: number; interact: string | null; gate: boolean }
export const emptyIntent = (): Intent => ({ cx: 0, cz: 0, hover: 0, primary: 'none', stand: false, skill: -1, evade: false, potion: -1, interact: null, gate: false });
