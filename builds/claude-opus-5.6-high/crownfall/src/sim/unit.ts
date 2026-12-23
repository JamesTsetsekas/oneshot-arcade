import type { Team } from '../content/constants';
import type { HeroDef, HeroId, Slot, TalentId, DamageType } from '../content/heroes';
import type { CampDef, LaneId, ObjectiveType, P2, StructureDef } from '../content/map';
import { emptyStats, type StatMods, type Stats } from '../content/stats';
import type { MinionType, NpcDef, StructKey } from '../content/units';
import type { BotLevel, Route } from '../protocol/types';
import type { World } from './world';

export type Kind = 'hero' | 'minion' | 'monster' | 'objective' | 'structure' | 'ward' | 'decoy' | 'wall' | 'dummy';
export type CC = 'stun' | 'root' | 'slow' | 'silence' | 'airborne' | 'disarm';

export interface Buff {
  id: string; src: number; start: number; until: number; stacks: number; label?: string;
  mods?: StatMods; // multiplied by stacks
  cc?: CC; slow?: number; shield?: number; shieldFull?: number;
  dr?: number; // damage reduction taken
  out?: number; // outgoing damage multiplier delta
  sight?: number; reveal?: boolean;
  dot?: { dps: number; type: DamageType; next: number; every: number };
  hot?: { hps: number };
  data?: number;
  onEnd?: (w: World, u: Unit, b: Buff, why: 'expire' | 'broken' | 'cleanse' | 'death') => void;
  hide?: boolean;
}
export type Order =
  | { t: 'none' } | { t: 'hold' }
  | { t: 'move'; x: number; z: number }
  | { t: 'amove'; x: number; z: number; target: number }
  | { t: 'attack'; id: number }
  | { t: 'cast'; slot: Slot | 'T0' | 'T1' | 'W4'; id: number; x: number; z: number };

export interface CastTarget { x: number; z: number; ux: number; uz: number; unit: Unit | null }
export interface CastState { slot: Slot; t: number; dur: number; target: CastTarget; teleId: number; rank: number }
export interface Dash { x0: number; z0: number; x1: number; z1: number; t: number; dur: number; untargetable: boolean; hop: number; onEnd?: (w: World, u: Unit) => void }

export interface HeroData {
  def: HeroDef; hid: HeroId; name: string; seat: number; route: Route; bot: BotLevel | null;
  level: number; xp: number; gold: number; goldEarned: number; ranks: Record<Slot, number>; points: number; skillLog: Slot[];
  cd: Record<Slot, number>; cdDur: Record<Slot, number>; talents: [TalentId, TalentId]; tcd: [number, number]; tcdDur: [number, number];
  items: ({ id: string; n: number } | null)[]; icd: number[]; wards: number; wardNext: number;
  recast: { slot: Slot; until: number; x: number; z: number; id: number } | null;
  k: number; d: number; a: number; cs: number; streak: number; multi: number; multiT: number;
  respawnAt: number; recall: number; // seconds channelled, -1 = idle
  recallDur: number;
  recent: { t: number; src: number; name: string; label: string; n: number; ty: DamageType; hero: boolean }[];
  ccLog: { t: number; src: string; label: string; dur: number }[];
  contrib: Map<number, number>; // enemy hero id -> last time they affected me
  stat: { dmgHero: number; dmgStruct: number; taken: number; healed: number; wards: number; vision: number; objectives: number; kp: number };
  undo: { gold: number; items: ({ id: string; n: number } | null)[]; goldAfter: number }[];
  seenItems: (string | null)[]; seenLevel: number;
  passive: { a: number; b: number; c: number; id: number; last: Unit | null }; // kit-specific scratch
  noCd: boolean; autoAttack: boolean; idleT: number;
  shardLock: Map<number, number>; followT: number; followCd: number; beat: number; lastHeroDmg: number;
}
export interface NpcData { def: NpcDef; minion?: MinionType; lane?: LaneId; wp: number; path?: P2[]; aggro: number; aggroUntil: number; think: number; camp?: CampDef; home?: P2; reset?: boolean; obj?: ObjectiveType; special: number; empowered: boolean; hitBy: Map<number, number> }
export interface StructData { def: StructureDef; key: StructKey; target: number; ramp: number; rampId: number; warnT: number; downAt: number; respawned: boolean; shotT: number; lastHit: number }

export class Unit {
  x = 0; z = 0; px = 0; pz = 0; face = 0; radius = 0.5;
  hp = 1; res = 0; alive = true; removeAt = -1;
  stats: Stats = emptyStats();
  range = 1.5; baseAs = 0.7; windupFrac = 0.3; missile = 0; sight = 8;
  buffs: Buff[] = [];
  order: Order = { t: 'none' };
  path: P2[] = []; pathI = 0; pathGoalX = 1e9; pathGoalZ = 1e9; repath = 0; stuck = 0; vel = 0;
  atkReady = 0; wind: { id: number; t: number; dur: number } | null = null; atkSeq = 0; shots = 0;
  cast: CastState | null = null; dash: Dash | null = null;
  seen: [boolean, boolean, boolean] = [false, false, true]; seenT: [number, number] = [-9, -9]; reveal: [number, number] = [-9, -9];
  brush = -1; combatT = -99; hurtT = -99; bornAt = 0; expires = Infinity; owner = 0; disabledUntil = 0; segs?: P2[];
  hero?: HeroData; npc?: NpcData; st?: StructData;
  // cached per tick
  stunned = false; rooted = false; silenced = false; airborne = false; disarmed = false; slowAmt = 0; shield = 0; dr = 0; out = 1; untargetable = false; invuln = false;
  constructor(public id: number, public kind: Kind, public type: string, public team: Team) {}
  get maxHp() { return this.stats.hp; }
  has(id: string): Buff | undefined { for (const b of this.buffs) if (b.id === id) return b; return undefined; }
  get mobile() { return this.kind === 'hero' || this.kind === 'minion' || this.kind === 'monster' || this.kind === 'objective' || this.kind === 'decoy'; }
}
export const dist = (a: { x: number; z: number }, b: { x: number; z: number }): number => Math.hypot(a.x - b.x, a.z - b.z);
