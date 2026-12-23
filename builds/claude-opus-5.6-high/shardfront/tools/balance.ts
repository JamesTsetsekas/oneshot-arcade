import { spawn } from 'node:child_process';
import { Match } from '../src/host/match';
import type { Difficulty } from '../src/ai/brain';
import type { FactionId } from '../src/faction-data';

/**
 * Headless AI-vs-AI series, sharded over 4 processes.
 *   npm run balance -- [games] [difficultyA] [difficultyB] [-v per-minute log] [-m mixed factions only] [-q summary only]
 * Games are independent and seeded, so sharding does not change any result.
 */
const args = process.argv.slice(2).filter((a) => !a.startsWith('-'));
const verbose = process.argv.includes('-v');
const [games = '8', da = 'normal', db = da, shard] = args;
const JOBS = 4;
const mixed = process.argv.includes('-m');
const PAIRS: [FactionId, FactionId][] = [['helix', 'chorus'], ['chorus', 'helix'], ...(mixed ? [['helix', 'chorus'], ['chorus', 'helix']] : [['helix', 'helix'], ['chorus', 'chorus']]) as [FactionId, FactionId][]];

interface Row { g: number; line: string; seat: number; faction: string; min: number }

function play(g: number): Row {
  const factions = PAIRS[g % 4];
  const m = new Match({ seed: 1000 + g * 77, factions, scenario: 'skirmish', human: -1, ai: [da as Difficulty, db as Difficulty] });
  // TUNE='{"kite":false}' overrides seat 0's difficulty settings for ablation runs.
  if (process.env.TUNE) Object.assign(m.brains[0].tune, JSON.parse(process.env.TUNE));
  const t0 = performance.now();
  let worst = 0;
  while (!m.sim.over && m.sim.tick < 1200 * 35) {
    const a = performance.now();
    m.step();
    worst = Math.max(worst, performance.now() - a);
    if (verbose && m.sim.tick % 1200 === 0) {
      console.error(`  g${g} ${m.sim.tick / 1200}m`, m.sim.players.map((p, i) => `${p.faction[0]} s${p.supplyUsed}/${p.supplyCap} o${p.ore | 0} f${p.flux | 0} army${m.sim.armyValue(i)} w${p.series.at(-1)?.workers} b${m.brains[i].view.own().structures.filter((q) => q.def.dropoff).length} bay${m.brains[i].view.own().structures.filter((q) => q.def.produces.length > 1).length} t${p.techs.length} [${m.brains[i].strategy}] lost${p.stats.unitsLost}`).join(' | '));
    }
  }
  const s = m.sim;
  const min = s.tick / 1200;
  const st = s.players.map((p) => p.stats);
  return {
    g, seat: s.winner, faction: s.over ? factions[s.winner] : 'none', min,
    line: `#${g} ${factions.join(' v ')}: ${s.over ? `P${s.winner} ${factions[s.winner]}` : 'no winner'} at ${min.toFixed(1)} min | ${((performance.now() - t0) / s.tick).toFixed(2)} ms/tick, worst ${worst.toFixed(0)} | made ${st.map((q) => q.unitsMade)} lost ${st.map((q) => q.unitsLost)} peak ${st.map((q) => q.peakSupply)}`,
  };
}

if (shard !== undefined) {
  for (let g = Number(shard); g < Number(games); g += JOBS) console.log(JSON.stringify(play(g)));
} else {
  const outs = await Promise.all(Array.from({ length: Math.min(JOBS, Number(games)) }, (_, i) => new Promise<string>((ok, fail) => {
    const p = spawn('npx', ['vite-node', 'tools/balance.ts', games, da, db, String(i), '--', ...(verbose ? ['-v'] : []), ...(mixed ? ['-m'] : [])], { stdio: ['ignore', 'pipe', 'inherit'] });
    let s = '';
    p.stdout.on('data', (d) => (s += d));
    p.on('exit', (c) => (c === 0 ? ok(s) : fail(new Error(`shard ${i} exited ${c}`))));
  })));
  const rows = outs.flatMap((o) => o.trim().split('\n').map((l) => JSON.parse(l) as Row)).sort((a, b) => a.g - b.g);
  if (!process.argv.includes('-q')) rows.forEach((r) => console.log(r.line));
  const cross = rows.filter((r) => PAIRS[r.g % 4][0] !== PAIRS[r.g % 4][1]);
  const mins = rows.map((r) => r.min).sort((a, b) => a - b);
  console.log(`${da} (P0) v ${db} (P1): P0 won ${rows.filter((r) => r.seat === 0).length}/${rows.length}; mixed games: helix ${cross.filter((r) => r.faction === 'helix').length}, chorus ${cross.filter((r) => r.faction === 'chorus').length}; length min/median/max ${mins[0].toFixed(1)}/${mins[mins.length >> 1].toFixed(1)}/${mins.at(-1)!.toFixed(1)}`);
}
