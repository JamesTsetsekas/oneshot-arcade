/** Headless balance runs: full bot matches, printed as a table. Usage: npm run balance -- [matches] [skill] */
import { MatchSim, PHASE } from '../src/shared/sim/match';
import { TEAM_CLASH, type BotSkill } from '../src/shared/content/rules';
const N = Number(process.argv[2] ?? 3), skill = (process.argv[3] ?? 'normal') as BotSkill;
const wk: Record<string, { s: number; h: number; k: number; hd: number }> = {}; let spawnUnsafe = 0, spawns = 0; const states: Record<string, number> = {}; let life = 0, lives = 0; const src: Record<string, number> = {}; let sup = 0; const zones: Record<string, number> = {}; const ttk: number[] = [];
for (let m = 0; m < N; m++) {
  const sim = new MatchSim({ ...TEAM_CLASH, botSkill: skill }, Number(process.argv[4] ?? 100) + m); sim.fillBots();
  const t0 = performance.now(); let worst = 0; const born = new Map<number, number>(); const ticks: number[] = [];
  while (sim.phase !== PHASE.POST && sim.tick < 60 * 700) {
    const a = performance.now(); sim.step(); const d = performance.now() - a; ticks.push(d); worst = Math.max(worst, d);
    for (const o of sim.out) {
      if (o.ev.e === 'spawn') { spawns++; if (sim.lastSpawn?.seen && sim.lastSpawn.anySafe) spawnUnsafe++; born.set(o.ev.id, sim.time); }
      if (o.ev.e === 'kill') { src[o.ev.src] = (src[o.ev.src] ?? 0) + 1; life += sim.time - (born.get(o.ev.victim) ?? 0); lives++; const z = sim.zoneName(sim.player(o.ev.victim)!); zones[z] = (zones[z] ?? 0) + 1; }
      if (o.ev.e === 'recap') { const h = o.ev.hits.filter((q) => q.att === (o.ev as { att: number }).att); if (h.length > 1) ttk.push(h[0]!.ago); }
      if (o.ev.e === 'support') sup++; if (o.ev.e === 'throw') src['throw ' + o.ev.kind] = (src['throw ' + o.ev.kind] ?? 0) + 1;
    }
    sim.out.length = 0;
    if (sim.tick % 30 === 0) for (const p of sim.players) if (p.alive) states[p.brain!.state] = (states[p.brain!.state] ?? 0) + 1;
  }
  ticks.sort((a, b) => a - b);
  console.log(`match ${m}: ${sim.score.join('-')} in ${sim.time.toFixed(0)}s; sim ${((performance.now() - t0) / sim.tick).toFixed(3)} ms/tick p95 ${ticks[Math.floor(ticks.length * 0.95)]!.toFixed(2)} max ${worst.toFixed(1)}; K/D ${sim.players.map((p) => `${p.kit.weapons[0].id[0]}${p.kills}/${p.deaths}`).join(' ')}`);
  for (const p of sim.players) for (const [k, v] of p.weapons) { const w = (wk[k] ??= { s: 0, h: 0, k: 0, hd: 0 }); w.s += v.shots; w.h += v.hits; w.k += v.kills; w.hd += v.heads; }
}
ttk.sort((a, b) => a - b);
console.log(Object.entries(wk).map(([k, v]) => `${k}: acc ${((v.h / Math.max(1, v.s)) * 100).toFixed(0)}% kills ${v.k} hs ${v.hd}`).join('\n'));
console.log('sources', src, '\nstates', states, '\nzones', zones, '\navg life', (life / lives).toFixed(1), 'supports', sup, 'spawns', spawns, 'unsafe', spawnUnsafe, 'ttk p10/50/90', [0.1, 0.5, 0.9].map((q) => ttk[Math.floor(ttk.length * q)]!.toFixed(2)).join('/'));
