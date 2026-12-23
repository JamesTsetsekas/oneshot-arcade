import { expect } from 'vitest';
import type { FactionId } from '../src/faction-data';
import { Match } from '../src/host/match';
import { K_STRUCT } from '../src/simulation-core/state';
import { config } from './helpers';

/** One full Normal-against-Normal match; checks that both AIs perform the whole loop on their own. */
export function fullMatch(factions: [FactionId, FactionId], seed: number): void {
    const m = new Match(config({ seed, factions: [...factions], human: -1, ai: ['normal', 'normal'] }));
    const states = new Set<string>();
    let paths = 0;
    let bases = 0;
    while (!m.sim.over && m.sim.tick < 1200 * 32) {
      m.step();
      for (const b of m.brains) states.add(b.strategy);
      paths += m.sim.events.filter((e) => e.k === 'alert.path').length;
      if (m.sim.tick % 400 === 0) { const E = m.sim.e; let n = 0; for (let e = 0; e < E.high; e++) if (E.kind[e] === K_STRUCT && E.def(e).dropoff) n++; bases = Math.max(bases, n); }
    }
    expect(m.sim.over).toBe(true);
    expect(m.sim.tick).toBeGreaterThan(1200 * 6);
    expect(bases).toBeGreaterThanOrEqual(3);
    for (const p of m.sim.players) {
      expect(p.stats.unitsMade).toBeGreaterThan(40);
      expect(p.stats.structuresMade).toBeGreaterThan(8);
      expect(p.stats.fluxMined).toBeGreaterThan(200);
      expect(p.techs.length).toBeGreaterThan(0);
      expect(p.stats.peakSupply).toBeGreaterThan(40);
    }
    expect([...states]).toEqual(expect.arrayContaining(['Attack', 'Expand', 'Assemble', 'Recover']));
    expect(states.size).toBeGreaterThanOrEqual(6);
    // Nobody spams impossible orders.
    expect(paths).toBeLessThan(40);
    const made = new Set(m.log.filter(([, c]) => c.k === 'train').map(([, c]) => c.a));
    expect(made.size).toBeGreaterThanOrEqual(8);
  }
