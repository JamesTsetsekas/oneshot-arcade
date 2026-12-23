import type { MatchConfig, Replay } from '../host/match';
import type { CommandInput } from './commands';
import type { MatchSummary, Snapshot } from './snapshot';

export type ToHost =
  | { t: 'start'; config: MatchConfig }
  | { t: 'replay'; replay: Replay }
  | { t: 'cmd'; cmd: CommandInput }
  | { t: 'watch'; ids: number[] }
  | { t: 'pause'; on: boolean }
  | { t: 'speed'; v: number }
  /** run as fast as possible to a tick: replay seeking and automated tests */
  | { t: 'seek'; tick: number }
  | { t: 'reveal'; on: boolean }
  | { t: 'spawn'; type: string; owner: number; x: number; z: number }
  | { t: 'stop' };

export type FromHost =
  | Snapshot
  | { t: 'over'; summary: MatchSummary; replay: Replay | null; desyncAt: number }
  | { t: 'seeking'; tick: number; to: number }
  | { t: 'error'; message: string };
