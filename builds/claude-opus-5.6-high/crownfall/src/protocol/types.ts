import type { HeroId, Slot, TalentId } from '../content/heroes';
import type { LaneId, ObjectiveType } from '../content/map';
import type { StatKey, Stats } from '../content/stats';
import type { Team } from '../content/constants';

/** Client -> server. Commands describe intent only; never transforms, damage or gold. */
export type Command =
  | { c: 'move'; x: number; z: number }
  | { c: 'amove'; x: number; z: number }
  | { c: 'attack'; id: number }
  | { c: 'stop' }
  | { c: 'hold' }
  | { c: 'cast'; slot: Slot; x: number; z: number; id?: number }
  | { c: 'talent'; i: 0 | 1; x: number; z: number; id?: number }
  | { c: 'item'; i: number; x: number; z: number; id?: number }
  | { c: 'rank'; slot: Slot }
  | { c: 'ward'; x: number; z: number }
  | { c: 'recall' }
  | { c: 'buy'; id: string }
  | { c: 'sell'; i: number }
  | { c: 'undo' }
  | { c: 'ping'; k: PingKind; x: number; z: number }
  | { c: 'opt'; autoAttack: boolean }
  | { c: 'practice'; op: 'gold' | 'level' | 'cooldowns' | 'heal' | 'dummy' | 'objective' | 'clearDummies' }
  | { c: 'tutorialSkip' };
export interface Envelope { seq: number; cmd: Command }
export type PingKind = 'danger' | 'omw' | 'assist' | 'missing' | 'defend' | 'objective';

export type BotLevel = 'calm' | 'steady' | 'sharp';
export type Route = 'upper' | 'lower' | 'jungle';
export interface SeatConfig { name: string; hero: HeroId; talents: [TalentId, TalentId]; team: 0 | 1; bot: BotLevel | null; route: Route }
export type MatchMode = 'unranked' | 'practice' | 'tutorial';
export interface MatchConfig { mode: MatchMode; seed: number; seats: SeatConfig[]; ruleset: string }

// Server -> client -----------------------------------------------------------
/** Unit state flags packed into `fl`. */
export const FL = { stun: 1, root: 2, silence: 4, slow: 8, air: 16, invuln: 32, recall: 64, dash: 128, hidden: 256, burrow: 512, haste: 1024, marked: 2048, glint: 4096, empowered: 8192, disabled: 16384, channel: 32768, brush: 65536 } as const;

export interface UnitSnap {
  i: number; k: string; t: string; tm: Team; x: number; z: number; f: number; r: number;
  h: number; m: number; s: number; l?: number; fl: number;
  /** attack: [progress 0..1 of windup, sequence number] */
  a?: [number, number];
  /** cast: [slot index, progress 0..1] */
  c?: [number, number];
  /** movement speed currently applied (0 = standing) */
  v: number;
  tg?: number; rs?: number; rm?: number; nm?: string; ow?: number;
  segs?: [number, number][];
}
export interface ProjSnap { i: number; k: string; tm: Team; x: number; z: number; a: number; w?: number }
export interface ZoneSnap { i: number; k: string; sh: 'circle' | 'cone' | 'rect' | 'ring'; tm: Team; x: number; z: number; a: number; r: number; w: number; t: number; d: number; tele: boolean }

export interface HeroSummary { id: number; team: 0 | 1; hero: HeroId; name: string; bot: boolean; level: number; k: number; d: number; a: number; cs: number; items: (string | null)[]; dead: number; vis: boolean; op: number; ws: number; x?: number; z?: number; hp?: number; streak: number }
export interface BuffSnap { id: string; left: number; dur: number; n: number; bad: boolean }
export interface MeSnap {
  id: number; gold: number; xp: number; xpNext: number; xpPrev: number; level: number; points: number;
  ranks: Record<Slot, number>; cds: Record<Slot, [number, number]>; tcd: [number, number][]; icd: number[];
  items: ({ id: string; n: number } | null)[]; wards: number; wardCd: number; stats: Stats; bonus: Partial<Record<StatKey, number>>; buffs: BuffSnap[];
  recast: Slot | null; shop: boolean; undo: boolean; respawn: number; recall: number; recallDur: number; inCombat: boolean; passive: number;
}
export interface ObjectiveSnap { t: ObjectiveType; up: boolean; next: number; hp: number; mhp: number }
export interface TeamSnap { kills: number; towers: number; gold: number; buffs: { id: string; left: number }[] }
export interface TutorialSnap { step: number; total: number; id: string; title: string; text: string; progress?: string; marker?: { x: number; z: number; r: number }; focus?: string }
export interface Snapshot {
  tick: number; time: number; ack: number; units: UnitSnap[]; projs: ProjSnap[]; zones: ZoneSnap[]; events: GameEvent[];
  heroes: HeroSummary[]; teams: [TeamSnap, TeamSnap]; objs: ObjectiveSnap[]; me: MeSnap | null; tutorial?: TutorialSnap; over?: MatchResult;
  wards: number;
}

export type GameEvent =
  | { e: 'dmg'; id: number; n: number; ty: 'physical' | 'arcane' | 'pure'; crit?: boolean; mine: boolean; at: [number, number] }
  | { e: 'heal'; id: number; n: number }
  | { e: 'gold'; n: number; x: number; z: number; cs?: boolean }
  | { e: 'atk'; id: number; tg: number; ranged: boolean }
  | { e: 'hit'; id: number; by: string; x: number; z: number; heavy?: boolean }
  | { e: 'cast'; id: number; hero: HeroId; slot: Slot; x: number; z: number; tx: number; tz: number; phase: 'start' | 'fire' }
  | { e: 'fx'; n: string; x: number; z: number; r?: number; a?: number; tm?: Team; x2?: number; z2?: number; id?: number }
  | { e: 'die'; id: number; k: string; t: string; tm: Team; x: number; z: number }
  | { e: 'kill'; killer: number; victim: number; assists: number[]; shutdown: number; streak: number; first: boolean; by?: string }
  | { e: 'struct'; id: number; name: string; key: string; tm: Team; lane?: LaneId; by: number; respawn?: boolean }
  | { e: 'obj'; t: ObjectiveType; what: 'spawn' | 'slain' | 'soon'; tm?: Team }
  | { e: 'camp'; t: string; hero: number }
  | { e: 'level'; id: number; level: number }
  | { e: 'err'; msg: string }
  | { e: 'ping'; k: PingKind; x: number; z: number; from: number }
  | { e: 'recap'; recap: DeathRecap }
  | { e: 'say'; key: string; text: string }
  | { e: 'shop'; op: 'buy' | 'sell' | 'undo'; id: string }
  | { e: 'end'; winner: 0 | 1 };

export interface DeathRecap { killer: string; assists: string[]; time: number; total: number; lines: { src: string; label: string; n: number; ty: string }[]; cc: { src: string; label: string; dur: number }[] }
export interface HeroResult { id: number; team: 0 | 1; hero: HeroId; name: string; bot: boolean; level: number; k: number; d: number; a: number; cs: number; gold: number; items: (string | null)[]; dmgHero: number; dmgStruct: number; taken: number; healed: number; wards: number; vision: number; objectives: number; participation: number; skillOrder: Slot[]; commendation?: string }
export interface MatchResult { winner: 0 | 1; duration: number; heroes: HeroResult[]; goldLine: number[]; timeline: { t: number; text: string; tm: Team; icon: string }[]; mode: MatchMode }

/** Messages crossing the worker (or, later, socket) boundary. */
export type ToServer =
  | { m: 'start'; config: MatchConfig; seat: number; snapshotEvery?: number }
  | { m: 'cmd'; env: Envelope }
  | { m: 'pause'; on: boolean }
  | { m: 'speed'; x: number }
  | { m: 'stop' };
export type ToClient =
  | { m: 'ready'; version: number; ruleset: string }
  | { m: 'snap'; s: Snapshot }
  | { m: 'error'; code: 'version' | 'crash'; text: string };
