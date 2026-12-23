import type { SimEvent, ProdItem, Sample, TimelineEntry } from '../simulation-core/state';
import type { FactionId } from '../faction-data';

/** Entity rows are packed into one transferable Float32Array. Field order is the wire format. */
export const F = {
  id: 0, type: 1, owner: 2, x: 3, z: 4, facing: 5, aim: 6, hp: 7, maxHp: 8, flags: 9, progress: 10, cargo: 11,
  energy: 12, target: 13, wind: 14, speed: 15, cdA: 16, cdB: 17, amount: 18, size: 19, seen: 20, shield: 21, order: 22, deploy: 23,
} as const;
export const STRIDE = 24;

export const FL = {
  moving: 1, windup: 2, deployed: 4, mode: 8, silenced: 16, slowed: 32, gathering: 64, working: 128, ghost: 256, complete: 512,
  frenzy: 1024, healing: 2048, hurt: 4096, rooted: 8192, cloaked: 16384, weld: 32768, unit: 65536, struct: 131072,
} as const;

export const ORDER_CODES = ['', 'move', 'fmove', 'amove', 'attack', 'patrol', 'guard', 'gather', 'return', 'build', 'assist', 'repair', 'cast', 'capture', 'hold'] as const;

export const P = { id: 0, type: 1, kind: 2, x: 3, z: 4, sx: 5, sz: 6, tx: 7, tz: 8, progress: 9, owner: 10 } as const;
export const P_STRIDE = 11;
export const P_KINDS = ['bullet', 'lance', 'shell'] as const;

export const Z = { id: 0, kind: 1, owner: 2, x: 3, z: 4, r: 5, born: 6, active: 7, end: 8 } as const;
export const Z_STRIDE = 9;
export const Z_KINDS = ['mend', 'silence', 'eruption'] as const;

export interface BaseInfo { id: number; workers: number; ideal: number; travel: number; name: string }
export interface OwnStructureInfo { id: number; prod: ProdItem[]; rally: { x: number; z: number } | null }
export interface OrderInfo { k: string; x: number; z: number; t: number }

export interface HudState {
  tick: number;
  faction: FactionId;
  ore: number;
  flux: number;
  used: number;
  cap: number;
  workers: number;
  army: number;
  idle: number[];
  attack: number;
  armor: number;
  techs: string[];
  /** ids of completed structure types, for prerequisites */
  built: string[];
  structures: OwnStructureInfo[];
  bases: BaseInfo[];
  incomeOre: number;
  endgame: boolean;
}

export interface Snapshot {
  t: 'snap';
  tick: number;
  speed: number;
  paused: boolean;
  count: number;
  rows: Float32Array;
  pcount: number;
  projectiles: Float32Array;
  zcount: number;
  zones: Float32Array;
  /** 0 hidden, 1 explored, 2 visible; present only when it changed */
  fog?: Uint8Array;
  events: SimEvent[];
  hud: HudState;
  /** queued orders of the entities the client asked to watch */
  orders: Record<number, OrderInfo[]>;
  stepMs: number;
}

export interface PlayerSummary {
  faction: FactionId;
  stats: { oreMined: number; fluxMined: number; unitsMade: number; unitsLost: number; kills: number; structuresMade: number; structuresLost: number; damage: number; firstExpansion: number; peakSupply: number; commands: number };
  series: Sample[];
  timeline: TimelineEntry[];
}
export interface MatchSummary { winner: number; human: number; ticks: number; players: [PlayerSummary, PlayerSummary]; hash: number }
