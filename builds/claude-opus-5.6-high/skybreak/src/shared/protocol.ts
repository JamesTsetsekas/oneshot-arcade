import type { Stack } from './content/items';
import type { Pace } from './content/storm';
import type { Cmd, PlayerSim } from './sim/state';

export const PROTOCOL_VERSION = 1;
export const RULES_VERSION = 'highwake-1';
export const TICK = 1 / 30;
export const SNAP_EVERY = 2;        // 15 Hz deltas
export const CMD_DT = 1 / 60;
export const MAX_REWIND = 0.18;
export const INTEREST_RADIUS = 300;
export const LOOT_RADIUS = 85;

export type MatchMode = 'solo' | 'practice';
export type Difficulty = 'relaxed' | 'standard' | 'fierce';
export type Phase = 'staging' | 'flight' | 'battle' | 'ended';

export interface JoinMsg { t: 'join'; v: number; name: string; outfit: number; dye: number; sail: number; mode: MatchMode; pace: Pace; difficulty: Difficulty; seed: number; mapHash: number; token?: string }
export type Action =
  | { a: 'pickup'; id: number; swap: boolean }
  | { a: 'open'; id: number }
  | { a: 'drop'; slot: number; n: number }
  | { a: 'dropAmmo'; type: number; n: number }
  | { a: 'move'; from: number; to: number }
  | { a: 'ready' }
  | { a: 'spectate'; dir: number }
  | { a: 'reset' };
export type ClientMsg = JoinMsg | { t: 'in'; cmds: Cmd[] } | { t: 'act'; n: number; act: Action } | { t: 'leave' } | { t: 'pause'; on: boolean };

export interface RosterEntry { id: number; name: string; bot: boolean; outfit: number; dye: number; sail: number }
export interface NetActor {
  id: number; x: number; y: number; z: number; vx: number; vy: number; vz: number; yaw: number; pitch: number;
  mode: number; f: number;              // flags, see AF
  w: number;                            // held: -1 none, weaponId + rarity*16, or 256 + itemId
  dummy?: boolean;
}
export const AF = { GROUND: 1, CROUCH: 2, SLIDE: 4, SPRINT: 8, ADS: 16, RELOAD: 32, USE: 64, SHIELD: 128, CHARGE: 256, SHOULDER: 512 } as const;

export type ContainerType = 'chest' | 'locker' | 'cache' | 'capsule' | 'caravan';
export interface NetLoot { id: number; x: number; y: number; z: number; s: Stack; from?: [number, number, number] }
export interface NetContainer { id: number; type: ContainerType; x: number; y: number; z: number; yaw: number; open: boolean; vault?: boolean; label?: string }
export interface NetProj { id: number; kind: 'rail' | 'gale' | 'mist' | 'orb'; x: number; y: number; z: number; vx: number; vy: number; vz: number }

export interface StormView { phase: number; count: number; ax: number; az: number; ar: number; bx: number; bz: number; br: number; t0: number; t1: number; t2: number; dps: number; active: boolean }
export interface FieldPing { id: number; kind: 'capsule' | 'caravan'; x: number; z: number; r: number }
export interface SkiffPath { x0: number; z0: number; x1: number; z1: number; y: number; t0: number; t1: number; open: number }

export interface Snapshot {
  t: 'snap'; tick: number; time: number; ack: number; phase: Phase; phaseEnds: number;
  self: PlayerSim | null; view: number; viewVitals: [number, number, number] | null;
  actors: NetActor[]; projs: NetProj[]; mists: [number, number, number, number, number][];
  drone: [number, number, number, number, number] | null; // x y z yaw hp01
  alive: number; kills: number; bytes?: number;
}

export type HitKind = 'health' | 'shield' | 'head' | 'headshield';
export type GameEvent =
  | { e: 'shot'; id: number; w: number; r: number; x: number; y: number; z: number; to: [number, number, number][]; hit: number[] }
  | { e: 'sound'; k: string; id: number; x: number; y: number; z: number; v?: number }
  | { e: 'hit'; dmg: number; kind: HitKind; broke: boolean; kill: boolean; x: number; y: number; z: number; target: number }
  | { e: 'hurt'; dmg: number; dx: number; dz: number; cause: DamageCause; broke: boolean }
  | { e: 'kill'; killer: number; victim: number; cause: DamageCause; w: number; head: boolean; assist: number[]; dist: number }
  | { e: 'boom'; k: 'gale' | 'orb' | 'mist'; x: number; y: number; z: number; r: number }
  | { e: 'loot+'; l: NetLoot[] } | { e: 'loot-'; ids: number[]; taken?: boolean } | { e: 'lootn'; id: number; n: number }
  | { e: 'box+'; c: NetContainer[] } | { e: 'box-'; ids: number[] } | { e: 'boxopen'; id: number }
  | { e: 'got'; s: Stack; n: number } | { e: 'full'; why: string }
  | { e: 'storm'; s: StormView } | { e: 'ping'; p: FieldPing[] }
  | { e: 'announce'; k: 'field-warn' | 'field-move' | 'capsule' | 'caravan' | 'final' | 'caravan-down' | 'drop' }
  | { e: 'trail'; pts: [number, number, number, number, number][] ; until: number } // x y z yaw age
  | { e: 'phase'; phase: Phase; ends: number; skiff?: SkiffPath }
  | { e: 'dead'; place: number; by: number }
  | { e: 'ack'; n: number }
  | { e: 'roster'; r: RosterEntry[] }
  | { e: 'result'; r: MatchResult };

export type DamageCause = 'gun' | 'melee' | 'blast' | 'storm' | 'fall' | 'heat';

export interface MatchResult {
  place: number; total: number; winner: number; winnerName: string; kills: number; assists: number; damage: number; taken: number; shots: number; hits: number; heads: number;
  survival: number; distance: number; stormDamage: number; chests: number;
  loot: { t: number; s: Stack }[]; timeline: { t: number; text: string }[]; route: [number, number][]; seed: number; rules: string; ticks: number;
}

export type ServerMsg =
  | { t: 'welcome'; id: number; mode: MatchMode; seed: number; mapHash: number; rules: string; roster: RosterEntry[]; time: number }
  | { t: 'reject'; why: string }
  | Snapshot
  | { t: 'ev'; time: number; ev: GameEvent[] };
