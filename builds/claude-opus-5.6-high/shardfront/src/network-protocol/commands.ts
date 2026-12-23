/**
 * Command protocol. Clients only ever say what they want; the host validates and resolves it.
 * The same shape is used by the player, the AI and replays.
 */
export const PROTOCOL_VERSION = 3;

export type CommandKind =
  | 'move' | 'fmove' | 'amove' | 'attack' | 'stop' | 'hold' | 'patrol' | 'guard'
  | 'gather' | 'return' | 'repair' | 'build' | 'cancelBuild' | 'cast'
  | 'train' | 'cancelTrain' | 'rally' | 'concede';

export interface Command {
  k: CommandKind;
  /** player index, always stamped by the host */
  p: number;
  seq: number;
  ids: number[];
  x?: number;
  z?: number;
  /** target entity id */
  t?: number;
  /** append to the queue instead of replacing it */
  q?: boolean;
  /** entity, technology or ability id */
  a?: string;
  /** facing for placed structures */
  f?: number;
  /** queue index for cancelTrain */
  n?: number;
}

export type CommandInput = Omit<Command, 'p' | 'seq'>;

const KINDS: CommandKind[] = ['move', 'fmove', 'amove', 'attack', 'stop', 'hold', 'patrol', 'guard', 'gather', 'return', 'repair', 'build', 'cancelBuild', 'cast', 'train', 'cancelTrain', 'rally', 'concede'];
const NEEDS_POINT: CommandKind[] = ['move', 'fmove', 'amove', 'patrol', 'build'];
const NEEDS_TARGET: CommandKind[] = ['attack', 'guard', 'gather', 'repair'];
export const MAX_IDS = 240;

/** Shape validation for untrusted input. Returns null when the command is malformed. */
export function sanitizeCommand(raw: unknown, player: number, seq: number, worldSize: number): Command | null {
  if (typeof raw !== 'object' || raw === null) return null;
  const r = raw as Record<string, unknown>;
  const k = r.k as CommandKind;
  if (!KINDS.includes(k)) return null;
  const ids = Array.isArray(r.ids) ? r.ids : [];
  if (ids.length > MAX_IDS || ids.some((i) => !Number.isInteger(i) || (i as number) <= 0)) return null;
  const c: Command = { k, p: player, seq, ids: [...new Set(ids as number[])] };
  if (r.x !== undefined || r.z !== undefined) {
    if (typeof r.x !== 'number' || typeof r.z !== 'number' || !Number.isFinite(r.x) || !Number.isFinite(r.z)) return null;
    // Quantized so a replayed command is byte-identical after JSON.
    c.x = Math.round(Math.min(worldSize - 1, Math.max(1, r.x)) * 64) / 64;
    c.z = Math.round(Math.min(worldSize - 1, Math.max(1, r.z)) * 64) / 64;
  }
  if (r.t !== undefined) { if (!Number.isInteger(r.t) || (r.t as number) < 0) return null; c.t = r.t as number; }
  if (r.q) c.q = true;
  if (r.a !== undefined) { if (typeof r.a !== 'string' || r.a.length > 24) return null; c.a = r.a; }
  if (r.f !== undefined) { if (typeof r.f !== 'number' || !Number.isFinite(r.f)) return null; c.f = Math.round(r.f * 256) / 256; }
  if (r.n !== undefined) { if (!Number.isInteger(r.n) || (r.n as number) < 0 || (r.n as number) > 16) return null; c.n = r.n as number; }
  if (NEEDS_POINT.includes(k) && c.x === undefined) return null;
  if (NEEDS_TARGET.includes(k) && !c.t) return null;
  if (k !== 'concede' && c.ids.length === 0) return null;
  return c;
}
