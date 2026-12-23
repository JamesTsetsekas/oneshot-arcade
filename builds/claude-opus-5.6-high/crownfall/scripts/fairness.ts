/**
 * Side and hero balance over bot matches: `npm run fairness -- [pairs] [level] [firstSeed] [processes]`.
 * Every seed is played twice with the drafts swapped between sides, so line-ups cancel out and what is left is map or code bias.
 */
import { execFile } from 'node:child_process';
import { availableParallelism } from 'node:os';
import type { BotLevel, MatchConfig } from '../src/protocol/types';
import { Room } from '../src/sim/room';
import { makeConfig } from '../src/sim/setup';

interface Row { seed: number; swap: boolean; winner: number; min: number; kills: number; heroes: { hero: string; team: number }[]; stomp: boolean }
const args = process.argv.slice(2), shard = args[0] === '--shard';
function swapped(c: MatchConfig): MatchConfig { const s = c.seats.map((q) => ({ ...q, team: (1 - q.team) as 0 | 1 })); return { ...c, seats: [...s.filter((q) => q.team === 0), ...s.filter((q) => q.team === 1)] }; }
function play(seed: number, level: BotLevel, swap: boolean): Row {
  const base = makeConfig({ seed: seed * 7919, bot: level }), room = new Room(swap ? swapped(base) : base), w = room.world; while (!w.over && w.time < 2700) room.step();
  const [a, b] = [w.teams[0].towers, w.teams[1].towers]; return { seed, swap, winner: w.over?.winner ?? -1, min: w.time / 60, kills: w.teams[0].kills + w.teams[1].kills, heroes: w.heroes.map((h) => ({ hero: h.hero!.hid, team: h.team })), stomp: Math.min(a, b) <= 1 };
}
/** 95% Wilson interval, in percent. */
function wilson(k: number, n: number): string { if (!n) return '-'; const z = 1.96, p = k / n, d = 1 + (z * z) / n, c = p + (z * z) / (2 * n), r = z * Math.sqrt((p * (1 - p)) / n + (z * z) / (4 * n * n)); return `${Math.round(p * 100)}% (${Math.round(((c - r) / d) * 100)}-${Math.round(((c + r) / d) * 100)})`; }

if (shard) { const [, n, level, first] = args; for (let i = 0; i < +n; i++) for (const s of [false, true]) console.log('ROW ' + JSON.stringify(play(+first + i, level as BotLevel, s))); }
else {
  const pairs = +(args[0] ?? 24), level = (args[1] ?? 'steady') as BotLevel, first = +(args[2] ?? 1), procs = +(args[3] ?? Math.max(1, Math.min(4, availableParallelism() >> 1))), per = Math.ceil(pairs / procs);
  const run = (k: number) => new Promise<Row[]>((ok, no) => execFile(process.execPath, ['node_modules/vite-node/dist/cli.mjs', 'scripts/fairness.ts', '--shard', String(per), level, String(first + k * per)], { maxBuffer: 1 << 26 }, (e, out) => (e ? no(e) : ok(out.split('\n').filter((l) => l.startsWith('ROW ')).map((l) => JSON.parse(l.slice(4)) as Row)))));
  const rows = (await Promise.all(Array.from({ length: procs }, (_, k) => run(k)))).flat(), n = rows.length, mins = rows.map((r) => r.min).sort((a, b) => a - b), q = (p: number) => mins[Math.min(n - 1, Math.floor(p * n))].toFixed(1);
  console.log(`${n} ${level} matches (${n / 2} drafts, each played from both sides)`); console.log(`Azure wins       ${wilson(rows.filter((r) => r.winner === 0).length, n)}`); console.log(`Unfinished       ${rows.filter((r) => r.winner < 0).length}`);
  console.log(`Length (min)     p10 ${q(0.1)}  p50 ${q(0.5)}  p90 ${q(0.9)}  max ${q(1)}   inside 14-22: ${Math.round((rows.filter((r) => r.min >= 14 && r.min <= 22).length / n) * 100)}%`); console.log(`Kills per match  ${(rows.reduce((a, r) => a + r.kills, 0) / n).toFixed(1)}`);
  const pairsDecided = rows.filter((r) => !r.swap).map((r) => [r, rows.find((o) => o.swap && o.seed === r.seed)!]); console.log(`Same draft wins from both sides in ${Math.round((pairsDecided.filter(([a, b]) => a.winner !== b.winner).length / pairsDecided.length) * 100)}% of drafts (higher means the line-up matters more than the side)`);
  console.log('\nHero        games  win rate (95%)'); for (const h of [...new Set(rows.flatMap((r) => r.heroes.map((x) => x.hero)))].sort()) { let g = 0, k = 0; for (const r of rows) for (const x of r.heroes) if (x.hero === h && r.heroes.filter((y) => y.hero === h).length === 1) { g++; if (x.team === r.winner) k++; } console.log(`${h.padEnd(11)} ${String(g).padStart(5)}  ${wilson(k, g)}`); }
  console.log('Mirror match-ups are left out of hero win rates.');
}
