import type { FactionId } from '../src/faction-data';
import { DEFS, def } from '../src/faction-data';
import { Match, type MatchConfig } from '../src/host/match';
import type { CommandInput } from '../src/network-protocol/commands';
import { K_STRUCT, K_UNIT } from '../src/simulation-core/state';
import type { Sim, SimOptions } from '../src/simulation-core/sim';

export const config = (o: Partial<MatchConfig> = {}): MatchConfig => ({ seed: 1, factions: ['helix', 'chorus'], scenario: 'skirmish', human: 0, ai: [null, null], ...o });

/** A match without AI, driven through the same command entry point clients use. */
export class Rig {
  readonly m: Match;
  constructor(scenario: SimOptions['scenario'] = 'sandbox', factions: [FactionId, FactionId] = ['helix', 'chorus'], seed = 1) { this.m = new Match(config({ scenario, factions, seed })); }
  get sim(): Sim { return this.m.sim; }
  cmd(c: CommandInput, p = 0): boolean { return this.m.submit(p, c); }
  run(ticks: number): this { for (let i = 0; i < ticks; i++) this.m.step(); return this; }
  until(f: () => boolean, max: number): number { for (let i = 0; i < max; i++) { if (f()) return i; this.m.step(); } return f() ? max : -1; }
  ids(id: string, p = 0): number[] { const E = this.sim.e; const out: number[] = []; for (let e = 0; e < E.high; e++) if ((E.kind[e] === K_UNIT || E.kind[e] === K_STRUCT) && E.owner[e] === p && DEFS[E.type[e]].id === id) out.push(E.id(e)); return out; }
  unit(id: string, p: number, x: number, z: number): number { const e = this.sim.spawnUnit(def(id), p, x, z); return this.sim.e.id(e); }
  struct(id: string, p: number, x: number, z: number, done = true): number { const e = this.sim.spawnStructure(def(id), p, x, z, done); return this.sim.e.id(e); }
  slot(id: number): number { return this.sim.e.slot(id); }
  x(id: number): number { return this.sim.e.x[this.slot(id)]; }
  z(id: number): number { return this.sim.e.z[this.slot(id)]; }
  hp(id: number): number { const s = this.slot(id); return s < 0 ? 0 : this.sim.e.hp[s]; }
  events(k: string, ticks: number): number { let n = 0; for (let i = 0; i < ticks; i++) { this.m.step(); n += this.sim.events.filter((e) => e.k === k).length; } return n; }
}
