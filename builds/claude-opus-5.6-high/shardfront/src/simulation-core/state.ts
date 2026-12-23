import { DEFS, type EntityDef, type FactionId } from '../faction-data';

export const TICK_RATE = 20;
export const DT = 1 / TICK_RATE;
export const MAX_ENT = 1024;
export const SUPPLY_MAX = 120;
export const MAX_QUEUE = 6;
export const ticks = (seconds: number): number => Math.round(seconds * TICK_RATE);

export const K_NONE = 0;
export const K_UNIT = 1;
export const K_STRUCT = 2;
export const K_NODE = 3;
export const K_SPIKE = 4;

/** Type numbers for things that are not in the faction tables. */
export const T_ORE = 200;
export const T_VENT = 201;
export const T_PYLON = 202;
export const T_POD = 203;
export const T_BARRIER = 204;
export const T_SPIKE = 205;

export type OrderKind =
  | 'move' | 'fmove' | 'amove' | 'attack' | 'patrol' | 'guard' | 'gather' | 'return'
  | 'build' | 'assist' | 'repair' | 'cast' | 'capture' | 'hold';

export interface Order {
  k: OrderKind;
  x: number;
  z: number;
  /** target entity id, 0 for none */
  t: number;
  /** shared group goal used for the flow field */
  gx: number;
  gz: number;
  /** speed cap for mixed groups, 0 for none */
  cap: number;
  /** build type index, ability index, or patrol origin */
  a: number;
  ox: number;
  oz: number;
  /** structure facing for cone turrets */
  f: number;
}

export interface ProdItem {
  /** entity or technology id */
  id: string;
  tech: boolean;
  progress: number;
  total: number;
  ore: number;
  flux: number;
  /** '' running, 'supply' waiting for supply */
  paused: '' | 'supply';
}

export interface Projectile {
  id: number;
  kind: 'bullet' | 'lance' | 'shell';
  type: number;
  owner: number;
  src: number;
  target: number;
  x: number;
  z: number;
  sx: number;
  sz: number;
  tx: number;
  tz: number;
  speed: number;
  dmg: number;
  /** lance only: light units may be pierced once */
  pierced: number;
  hits: number[];
  age: number;
  life: number;
}

export interface Zone {
  id: number;
  kind: 'mend' | 'silence' | 'eruption';
  owner: number;
  x: number;
  z: number;
  r: number;
  born: number;
  active: number;
  end: number;
  type: number;
  src: number;
  dmg: number;
}

export interface Rally { x: number; z: number; t: number }

export interface Sample { t: number; army: number; ore: number; supply: number; workers: number }
export interface TimelineEntry { t: number; k: string; id: string }

export interface PlayerState {
  faction: FactionId;
  ore: number;
  flux: number;
  supplyUsed: number;
  supplyCap: number;
  techs: string[];
  attack: number;
  armor: number;
  lost: boolean;
  stats: {
    oreMined: number; fluxMined: number; unitsMade: number; unitsLost: number; kills: number;
    structuresMade: number; structuresLost: number; damage: number; firstExpansion: number; peakSupply: number;
    commands: number;
  };
  series: Sample[];
  timeline: TimelineEntry[];
  lastAlert: Record<string, number>;
}

/** Cosmetic or informational; never fed back into the simulation. */
export interface SimEvent {
  k: string;
  x: number;
  z: number;
  /** recipient, or -1 for everyone who can see (x,z) */
  p: number;
  id?: number;
  type?: number;
  owner?: number;
  tx?: number;
  tz?: number;
  n?: number;
  s?: string;
}

/** Structure-of-arrays for hot components. Indexed by slot; ids carry a generation. */
export class Entities {
  readonly kind = new Uint8Array(MAX_ENT);
  readonly gen = new Int32Array(MAX_ENT);
  readonly type = new Int16Array(MAX_ENT);
  readonly owner = new Int8Array(MAX_ENT);
  readonly x = new Float64Array(MAX_ENT);
  readonly z = new Float64Array(MAX_ENT);
  readonly radius = new Float64Array(MAX_ENT);
  readonly size = new Uint8Array(MAX_ENT);
  readonly facing = new Float64Array(MAX_ENT);
  readonly aim = new Float64Array(MAX_ENT);
  readonly speed = new Float64Array(MAX_ENT);
  readonly hp = new Float64Array(MAX_ENT);
  readonly maxHp = new Float64Array(MAX_ENT);
  readonly shield = new Float64Array(MAX_ENT);
  readonly energy = new Float64Array(MAX_ENT);

  // steering
  readonly want = new Uint8Array(MAX_ENT);
  readonly dirX = new Float64Array(MAX_ENT);
  readonly dirZ = new Float64Array(MAX_ENT);
  readonly slowTo = new Float64Array(MAX_ENT);
  readonly capSpd = new Float64Array(MAX_ENT);
  readonly wpX = new Float64Array(MAX_ENT);
  readonly wpZ = new Float64Array(MAX_ENT);
  readonly wpOk = new Uint8Array(MAX_ENT);
  readonly wpKey = new Float64Array(MAX_ENT);
  readonly stall = new Int32Array(MAX_ENT);
  readonly ghost = new Int32Array(MAX_ENT);

  // combat
  readonly target = new Int32Array(MAX_ENT);
  readonly wind = new Int16Array(MAX_ENT);
  readonly cd = new Int16Array(MAX_ENT);
  readonly deploy = new Int16Array(MAX_ENT);
  readonly mode = new Uint8Array(MAX_ENT); // brace / curl / emplace toggle
  readonly abilityCd = new Int32Array(MAX_ENT * 2);
  readonly slowUntil = new Int32Array(MAX_ENT);
  readonly silencedUntil = new Int32Array(MAX_ENT);
  readonly revealedUntil = new Int32Array(MAX_ENT);
  readonly hurtAt = new Int32Array(MAX_ENT);
  readonly hurtBy = new Int32Array(MAX_ENT);
  readonly foughtAt = new Int32Array(MAX_ENT);
  readonly anchorX = new Float64Array(MAX_ENT);
  readonly anchorZ = new Float64Array(MAX_ENT);
  readonly weld = new Int32Array(MAX_ENT);
  readonly frenzy = new Uint8Array(MAX_ENT);
  readonly helping = new Int32Array(MAX_ENT);

  // economy
  readonly cargo = new Uint8Array(MAX_ENT);
  readonly cargoKind = new Uint8Array(MAX_ENT);
  readonly work = new Int16Array(MAX_ENT);
  readonly amount = new Float64Array(MAX_ENT);
  readonly busy = new Int32Array(MAX_ENT);
  readonly link = new Int32Array(MAX_ENT);
  readonly progress = new Float64Array(MAX_ENT);
  readonly builders = new Uint8Array(MAX_ENT);
  readonly born = new Int32Array(MAX_ENT);
  readonly expires = new Int32Array(MAX_ENT);
  readonly capture = new Int16Array(MAX_ENT);
  readonly captureBy = new Int8Array(MAX_ENT);

  readonly orders: Order[][] = Array.from({ length: MAX_ENT }, () => []);
  readonly prod: ProdItem[][] = Array.from({ length: MAX_ENT }, () => []);
  readonly rally: (Rally | null)[] = Array.from({ length: MAX_ENT }, () => null);
  /** highest slot in use + 1 */
  high = 0;

  def(e: number): EntityDef {
    return DEFS[this.type[e]];
  }
  id(e: number): number {
    return this.gen[e] * MAX_ENT + e;
  }
  /** Slot for an id, or -1 when that entity no longer exists. */
  slot(id: number): number {
    if (id <= 0) return -1;
    const e = id % MAX_ENT;
    return this.kind[e] !== K_NONE && this.gen[e] === (id - e) / MAX_ENT ? e : -1;
  }
}

export function newPlayer(faction: FactionId): PlayerState {
  return {
    faction, ore: 100, flux: 0, supplyUsed: 0, supplyCap: 0, techs: [], attack: 0, armor: 0, lost: false,
    stats: { oreMined: 0, fluxMined: 0, unitsMade: 0, unitsLost: 0, kills: 0, structuresMade: 0, structuresLost: 0, damage: 0, firstExpansion: 0, peakSupply: 0, commands: 0 },
    series: [], timeline: [], lastAlert: {},
  };
}
