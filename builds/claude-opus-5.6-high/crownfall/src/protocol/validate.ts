import type { Command } from './types';

const num = (v: unknown) => typeof v === 'number' && Number.isFinite(v) && Math.abs(v) < 500;
const int = (v: unknown, hi: number) => Number.isInteger(v) && (v as number) >= 0 && (v as number) < hi;
const one = (v: unknown, set: readonly string[]) => typeof v === 'string' && set.includes(v);
const SLOTS = ['Q', 'W', 'E', 'R'], PINGS = ['danger', 'omw', 'assist', 'missing', 'defend', 'objective'], OPS = ['gold', 'level', 'cooldowns', 'heal', 'dummy', 'objective', 'clearDummies'];
/** Structural check for untrusted commands. Game rules (range, cost, cooldown) are checked by the world itself. */
export function validCommand(v: unknown): v is Command {
  if (!v || typeof v !== 'object') return false; const c = v as Record<string, unknown>, at = num(c.x) && num(c.z), id = c.id === undefined || int(c.id, 2 ** 31);
  switch (c.c) {
    case 'move': case 'amove': case 'ward': return at;
    case 'attack': return int(c.id, 2 ** 31);
    case 'cast': return at && id && one(c.slot, SLOTS);
    case 'talent': return at && id && int(c.i, 2);
    case 'item': return at && id && int(c.i, 6);
    case 'sell': return int(c.i, 6);
    case 'rank': return one(c.slot, SLOTS);
    case 'buy': return typeof c.id === 'string' && c.id.length < 40;
    case 'ping': return at && one(c.k, PINGS);
    case 'opt': return typeof c.autoAttack === 'boolean';
    case 'practice': return one(c.op, OPS);
    case 'stop': case 'hold': case 'recall': case 'undo': case 'tutorialSkip': return true;
    default: return false;
  }
}
