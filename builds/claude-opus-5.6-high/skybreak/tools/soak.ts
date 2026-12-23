/** Headless bot soak: plays complete matches and reports pacing, causes of death, tick cost and rule violations. */
import { buildWorld } from '../src/shared/world/layout';
import { NavGrid } from '../src/shared/world/nav';
import { Match } from '../src/server/match';
import { TICK } from '../src/shared/protocol';
import type { Pace } from '../src/shared/content/storm';

const n = Number(process.argv[2] ?? 4), pace = (process.argv[3] ?? 'standard') as Pace;
const world = buildWorld(), nav = new NavGrid(world);
let failures = 0;
for (let i = 0; i < n; i++) {
  const seed = 1000 + i * 77;
  const m = new Match(world, nav, { seed, mode: 'solo', pace, difficulty: 'standard', stagingTime: 1 });
  m.fillBots();
  const t0 = performance.now(); const curve: string[] = []; let next = 60; let states: Record<string, number> = {}; let unarmedAt120 = -1; let stuck = 0;
  while (m.phase !== 'ended' && m.time < 1500) {
    m.step();
    if (m.time > next) { curve.push(`${m.aliveActors.length}`); next += 60; for (const a of m.aliveActors) states[a.bot!.state] = (states[a.bot!.state] ?? 0) + 1; if (unarmedAt120 < 0 && m.time > 120) unarmedAt120 = m.aliveActors.filter((a) => !a.sim.slots.some((k) => k?.k === 0)).length; for (const a of m.aliveActors) if (a.sim.y > nav.heightAt(a.sim.x, a.sim.z) + 1.5) stuck++; }
  }
  const ms = performance.now() - t0, sorted = m.tickMs.slice().sort((a, b) => a - b);
  const causes: Record<string, number> = {}; for (const d of m.deaths) causes[d.cause] = (causes[d.cause] ?? 0) + 1;
  const winners = m.aliveActors.length;
  if (m.phase !== 'ended' || winners > 1) failures++;
  const tot = m.actors.reduce((s, a) => ({ f: s.f + a.fired, h: s.h + a.hits }), { f: 0, h: 0 });
  console.log(`seed ${seed} t=${(m.time - 1).toFixed(0)}s (${((m.time * 1000) / ms).toFixed(0)}x realtime) alive/min [${curve.join(' ')}] winner ${m.winner?.name} k${m.winner?.kills} causes ${JSON.stringify(causes)} acc ${(tot.h / tot.f * 100).toFixed(0)}% protos ${m.lootState.prototypes} tick p50 ${sorted[sorted.length >> 1]!.toFixed(2)} p95 ${sorted[Math.floor(sorted.length * 0.95)]!.toFixed(2)} max ${sorted[sorted.length - 1]!.toFixed(1)}ms unarmed@120 ${unarmedAt120} offnav ${stuck}`);
  console.log('   states', JSON.stringify(states));
}
void TICK;
if (failures) { console.error(`${failures} matches failed to resolve`); process.exit(1); }
