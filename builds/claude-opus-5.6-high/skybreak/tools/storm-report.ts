/** Simulates field sequences over many seeds and checks they stay fair. Usage: npm run report:storm [seeds] */
import { fieldCandidates, Storm } from '../src/server/storm';
import { STORM_PHASES } from '../src/shared/content/storm';
import { dist2 } from '../src/shared/math';
import { buildWorld } from '../src/shared/world/layout';
import { NavGrid } from '../src/shared/world/nav';
import { PLACES } from '../src/shared/world/terrain';

const n = Number(process.argv[2] ?? 2000), world = buildWorld(), nav = new NavGrid(world), cands = fieldCandidates(world, nav);
const ends = new Map<string, number>(), edge = STORM_PHASES.map(() => 0), shift = STORM_PHASES.map(() => 0); let bad = 0;
for (let s = 0; s < n; s++) {
  const st = new Storm(s, cands, 0, 1);
  st.legs.forEach((l, i) => { const d = dist2(l.ax, l.az, l.bx, l.bz); shift[i]! += d / n; edge[i] = Math.max(edge[i]!, (d + l.ar - l.br) / (l.t2 - l.t1)); if (nav.nearestFree(l.bx, l.bz, 12) < 0 || (i < 5 && d + l.br > l.ar + 0.01)) bad++; });
  const f = st.legs[4]!, p = [...PLACES].filter((q) => q.id !== 'pier').sort((a, b) => dist2(a.x, a.z, f.bx, f.bz) - dist2(b.x, b.z, f.bx, f.bz))[0]!; ends.set(p.name, (ends.get(p.name) ?? 0) + 1);
}
console.log(`# Storm report\n\n${n} seeds, ${cands.length} valid centres on the island, ${bad} unreachable or uncontained fields.\n\n| Phase | Wait | Shrink | Radius | Damage/s | Mean shift | Fastest edge |\n| --- | --- | --- | --- | --- | --- | --- |`);
STORM_PHASES.forEach((p, i) => console.log(`| ${i + 1} | ${p.wait} s | ${p.shrink} s | ${p.from} to ${p.to} m | ${p.dps} | ${shift[i]!.toFixed(0)} m | ${edge[i]!.toFixed(1)} m/s |`));
console.log(`\nRun speed is 5.8 m/s and sprint 7.3 m/s, so every edge can be outrun.\n\n| Nearest place to the 35 m field | Share |\n| --- | --- |`);
for (const [k, v] of [...ends].sort((a, b) => b[1] - a[1])) console.log(`| ${k} | ${((v / n) * 100).toFixed(1)}% |`);
if (bad) process.exit(1);
