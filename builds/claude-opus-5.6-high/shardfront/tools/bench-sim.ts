import { Match } from '../src/host/match';
import { buildSnapshot } from '../src/host/snapshot';
import { K_UNIT } from '../src/simulation-core/state';

/**
 * Headless simulation benchmark: two armies cross the ravine and fight.
 *   npm run bench:sim
 * A 20 Hz tick has a 50 ms budget. The browser runs this in a worker, away from rendering.
 */
const pct = (v: number[], q: number) => [...v].sort((a, b) => a - b)[Math.min(v.length - 1, Math.floor(v.length * q))];
const rows: Record<string, string | number>[] = [];
for (const units of [220, 400]) {
  const warm = new Match({ seed: 1, factions: ['helix', 'chorus'], scenario: 'bench', human: 0, ai: [null, null], units: 60 });
  for (let i = 0; i < 300; i++) warm.step();
  const m = new Match({ seed: 11, factions: ['helix', 'chorus'], scenario: 'bench', human: 0, ai: [null, null], units });
  const step: number[] = [];
  const snap: number[] = [];
  for (let i = 0; i < 1200; i++) {
    const a = performance.now();
    m.step();
    const b = performance.now();
    buildSnapshot(m.sim, 0, true, m.sim.events, [], m.sim.tick % 4 === 0);
    step.push(b - a);
    snap.push(performance.now() - b);
  }
  let alive = 0;
  for (let e = 0; e < m.sim.e.high; e++) if (m.sim.e.kind[e] === K_UNIT) alive++;
  rows.push({ units, 'tick median ms': pct(step, 0.5).toFixed(2), 'tick p99 ms': pct(step, 0.99).toFixed(2), 'tick max ms': Math.max(...step).toFixed(2), 'snapshot median ms': pct(snap, 0.5).toFixed(2), 'alive after 60 s': alive });
}
console.table(rows);
