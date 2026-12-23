/** Wire-level types shared by the client and the authoritative room. */
import type { GearId, HitZone, ItemId, UtilityId, WeaponId } from '../content/weapons';
import type { MatchFormat } from '../content/rules';

export const PROTOCOL_VERSION = 1;
export type Team = 'attack' | 'defend';
export type Phase = 'warmup' | 'buy' | 'live' | 'armed' | 'roundEnd' | 'halftime' | 'matchEnd' | 'practice';
export type WinReason = 'elimination' | 'time' | 'disarm' | 'detonation';
export type Difficulty = 'recruit' | 'regular' | 'veteran';

export const BTN = {
  fwd: 1, back: 2, left: 4, right: 8, jump: 16, crouch: 32, walk: 64, fire: 128, alt: 256, reload: 512, use: 1024, inspect: 2048,
} as const;

/** One simulation step of input intent. Never contains results. */
export interface Cmd {
  seq: number;
  btn: number;
  yaw: number;
  pitch: number;
  /** requested slot: 0 primary, 1 sidearm, 2 tool, 3..6 utility index, -1 keep */
  slot: number;
  /** server tick (fractional) the client was viewing remote players at */
  view: number;
}

/** Fully predicted, per-player movement and weapon state. */
export interface Body {
  x: number; y: number; z: number;
  vx: number; vy: number; vz: number;
  yaw: number; pitch: number;
  ground: boolean;
  crouch: number;
  land: number; // landing accuracy/speed penalty 0..1
  hop: number; // repeated jump fatigue 0..1
  phase: number; // gait distance
  jumpHeld: boolean;
}

export interface GunState { id: WeaponId; mag: number; reserve: number; owner?: number }

export interface Arms {
  primary: GunState | null;
  sidearm: GunState | null;
  util: UtilityId[];
  slot: number;
  last: number;
  draw: number;
  cool: number;
  reload: number; // seconds remaining, 0 = idle
  shots: number; // recoil index
  rp: number; ry: number; // recoil offset, degrees
  sustain: number;
  sinceShot: number;
  burst: number; // rounds left in the current burst
  scope: number;
  trigger: boolean; alt: boolean;
  throwing: number; // 0 idle, >0 winding up, armed when >= WINDUP
  underhand: boolean;
  shotSeq: number;
}

export interface SelfState {
  ack: number;
  body: Body;
  arms: Arms;
  hp: number; armor: number; helmet: boolean; kit: boolean; spike: boolean;
  money: number;
  act: '' | 'arm' | 'disarm';
  actT: number; actMax: number;
  blind: number; blindMax: number;
  canBuy: boolean;
  infinite: boolean;
  /** items bought this phase that can still be refunded */
  refunds: ItemId[];
}

/** Remote player pose, quantised. Only sent when the rules allow this client to know it. */
export interface ActorSnap {
  id: number;
  x: number; y: number; z: number;
  yaw: number; pitch: number;
  crouch: number; phase: number; speed: number; move: number;
  ground: boolean;
  weapon: WeaponId | UtilityId;
  spike: boolean; act: '' | 'arm' | 'disarm';
  reload: number; blind: boolean; scope: number;
  /** spectated player only */
  first?: { rp: number; ry: number; mag: number; reserve: number; hp: number; armor: number; helmet: boolean; draw: number; util: UtilityId[]; blind: number };
}

export interface NadeSnap { id: number; kind: UtilityId; x: number; y: number; z: number; team: Team }
export interface VeilSnap { id: number; x: number; y: number; z: number; r: number; age: number; life: number }
export interface FireSnap { id: number; cells: [number, number, number][]; age: number; life: number; team: Team }
export interface DropSnap { id: number; x: number; y: number; z: number; yaw: number; item: WeaponId | 'spike' }
export interface PulseSnap { id: number; x: number; y: number; z: number; team: Team; age: number }

export interface RosterRow {
  id: number; name: string; team: Team; bot: boolean; alive: boolean;
  k: number; d: number; a: number; dmg: number; hs: number; plants: number; defuses: number; first: number; trades: number; udmg: number; blinds: number;
  /** teammates only */
  money: number; hp: number; loadout: string; prim: WeaponId | ''; side: WeaponId | ''; armor: number; util: UtilityId[]; kit: boolean; spike: boolean;
  connected: boolean;
}

export interface SpikeInfo { state: 'carried' | 'dropped' | 'armed' | 'disarmed' | 'detonated' | 'none'; x: number; y: number; z: number; vault: 'A' | 'B' | ''; time: number; known: boolean }

export interface RoundInfo {
  phase: Phase;
  round: number;
  time: number;
  score: Record<Team, number>;
  half: number;
  format: MatchFormat['id'];
  paused: boolean;
}

export interface Snapshot {
  tick: number;
  time: number;
  self: SelfState | null;
  team: Team;
  spectating: number; // actor id or -1
  actors: ActorSnap[];
  nades: NadeSnap[];
  veils: VeilSnap[];
  fires: FireSnap[];
  drops: DropSnap[];
  pulses: PulseSnap[];
  spike: SpikeInfo;
  round: RoundInfo;
  roster?: RosterRow[];
  /** quantised contact marks reported by living teammates */
  contacts: { x: number; z: number; age: number }[];
  events: GameEvent[];
  mates: { id: number; x: number; y: number; z: number; yaw: number }[];
}

export type SoundKind =
  | 'step' | 'land' | 'jump' | 'reload' | 'draw' | 'drop' | 'pickup' | 'bounce' | 'throw' | 'dry' | 'scope' | 'melee' | 'meleeHit'
  | 'arming' | 'disarming' | 'beep' | 'burn';

export type GameEvent =
  | { t: 'shot'; id: number; weapon: WeaponId; x: number; y: number; z: number; lines: { x: number; y: number; z: number; n?: [number, number, number]; s?: string }[]; seen: boolean }
  | { t: 'hurt'; dmg: number; from: { x: number; z: number } | null; zone: HitZone | 'blast' | 'burn'; armor: boolean }
  | { t: 'hit'; dmg: number; zone: HitZone; kill: boolean; helmet: boolean; victim: number }
  | { t: 'blood'; x: number; y: number; z: number; dx: number; dy: number; dz: number; armor: boolean }
  | { t: 'kill'; killer: number; victim: number; assist: number; weapon: WeaponId | UtilityId | 'spike' | 'fall'; head: boolean; wall: boolean; x: number; y: number; z: number; dx: number; dz: number; yaw: number; crouch: number }
  | { t: 'sound'; k: SoundKind; id: number; x: number; y: number; z: number; v: number; w?: string }
  | { t: 'boom'; kind: UtilityId | 'spike'; x: number; y: number; z: number }
  | { t: 'blind'; dur: number }
  | { t: 'pulse'; x: number; y: number; z: number; wedges: number[]; range: number }
  | { t: 'phase'; phase: Phase; round: number }
  | { t: 'spike'; what: 'armed' | 'disarmed' | 'detonated' | 'dropped' | 'picked' | 'arming' | 'disarming'; vault: string; who: number }
  | { t: 'roundEnd'; winner: Team; reason: WinReason; mvp: number; mvpWhy: string; income: number; note: string }
  | { t: 'swap' }
  | { t: 'matchEnd'; result: MatchResult }
  | { t: 'say'; id: number; text: string; team: true }
  | { t: 'ping'; id: number; x: number; y: number; z: number; label: string }
  | { t: 'deny'; why: string }
  | { t: 'bought'; item: ItemId; refund: boolean }
  | { t: 'dmglog'; text: string };

export interface RoundLog {
  round: number; winner: Team; /** team index 0/1 that won, stable across the side swap */ squad: 0 | 1;
  reason: WinReason; vault: string; money: [number, number]; equip: [number, number]; alive: [number, number]; mvp: number;
  first: { killer: number; victim: number } | null;
}
export interface MatchResult {
  id: string; ruleset: string; mapHash: string; format: string; difficulty: Difficulty;
  winnerSquad: 0 | 1 | -1; you: 0 | 1; score: [number, number]; rounds: RoundLog[]; roster: (RosterRow & { squad: 0 | 1 })[]; endedAt: number; seconds: number;
}

export type RadioOrder = 'goA' | 'goB' | 'hold' | 'follow' | 'spread' | 'needhelp' | 'save' | 'drop' | 'fallback' | 'nice';

/** Reliable client requests. The room validates every one of them. */
export type Request =
  | { t: 'buy'; item: ItemId; tx: number }
  | { t: 'refund'; item: ItemId; tx: number }
  | { t: 'dropGun' }
  | { t: 'radio'; order: RadioOrder }
  | { t: 'ping'; x: number; y: number; z: number }
  | { t: 'spectate'; dir: 1 | -1 }
  | { t: 'skipBuy' }
  | { t: 'fast'; on: boolean }
  | { t: 'pause'; on: boolean }
  | { t: 'practice'; what: 'bots' | 'infinite' | 'reset' | 'kill' | 'moving'; on?: boolean };

export interface JoinOptions {
  mode: 'match' | 'practice';
  format: MatchFormat['id'];
  difficulty: Difficulty;
  side: Team | 'random';
  name: string;
  seed: number;
}
export type { GearId };
