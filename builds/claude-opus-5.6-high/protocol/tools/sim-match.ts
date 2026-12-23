/** Headless bot-vs-bot match: balance numbers, server tick cost and event sanity. Usage: npm run sim-match -- [matches] [format] [first seed] */
import { Room } from '../src/sim/room';
const N = +(process.argv[2] ?? 1), fmt = (process.argv[3] ?? 'full') as 'full' | 'short', base = +(process.argv[4] ?? 1000);
let rounds = 0, atkWins = 0, plants = 0; const reasons: Record<string, number> = {}; const cost: number[] = [];
for (let i = 0; i < N; i++) {
  const r = new Room({ mode: 'match', format: fmt, difficulty: 'regular', seed: base + i * 77 });
  r.start([]);
  let guard = 64 * 60 * 60;
  while (!r.result && guard--) { const t = performance.now(); r.step(); cost.push(performance.now() - t); }
  for (const l of r.log) { rounds++; reasons[l.reason] = (reasons[l.reason] ?? 0) + 1; if (l.winner === 'attack') atkWins++; if (l.vault) plants++; }
  console.log(`match ${i}: ${r.score.join('-')} winner squad ${r.result?.winnerSquad} in ${(r.tick / 64 / 60).toFixed(1)} min`, r.log.map((l) => `${l.winner[0]}:${l.reason.slice(0, 3)}${l.vault}`).join(' '));
  if (i === 0) for (const p of [...r.players].sort((a, b) => b.k - a.k)) console.log(`  ${p.squad} ${p.name.padEnd(8)} ${p.k}/${p.d}/${p.a} dmg ${p.dmg} hs ${p.hs} plants ${p.plants} def ${p.defuses} util ${p.udmg} blinds ${p.blinds} $${p.money}`);
}
cost.sort((a, b) => a - b);
console.log({ rounds, atkWin: (atkWins / rounds).toFixed(2), plantRate: (plants / rounds).toFixed(2), reasons, tickMs: { p50: cost[cost.length >> 1].toFixed(3), p95: cost[Math.floor(cost.length * 0.95)].toFixed(3), p99: cost[Math.floor(cost.length * 0.99)].toFixed(3), max: cost[cost.length - 1].toFixed(1) } });
