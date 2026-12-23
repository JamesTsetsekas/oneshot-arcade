/** Headless bot-vs-bot matches: `npm run headless-match -- [count] [level] [firstSeed]`. Seeds are independent, so ranges can run in parallel. */
import { Room } from '../src/sim/room';
import { makeConfig } from '../src/sim/setup';
import type { BotLevel } from '../src/protocol/types';
const n = Number(process.argv[2] ?? 1), level = (process.argv[3] ?? 'steady') as BotLevel, first = Number(process.argv[4] ?? 1), verbose = n === 1 && !process.argv[4];
const durs: number[] = []; let wins = 0;
for (let s = first; s < first + n; s++) {
  const room = new Room(makeConfig({ seed: s * 7919, bot: level })), w = room.world; const t0 = performance.now(); let worst = 0; const states: Record<string, number> = {};
  while (!w.over && w.time < 2700) { const a = performance.now(); room.step(); worst = Math.max(worst, performance.now() - a); if (w.tick % 30 === 0) for (const q of room.seats) if (q.bot) states[q.bot.state] = (states[q.bot.state] ?? 0) + 1;
    if (verbose && w.tick % (30 * 60) === 0) console.log(`${(w.time / 60) | 0}m`, w.heroes.map((u) => `${u.type.slice(0, 3)}L${u.hero!.level} ${u.hero!.k}/${u.hero!.d}/${u.hero!.a} cs${u.hero!.cs} g${Math.round(u.hero!.goldEarned)} ${u.alive ? room.seats[u.hero!.seat].bot!.state : 'dead'}`).join(' | '), 'T', w.teams[0].towers, w.teams[1].towers, 'units', w.units.length); }
  const ms = performance.now() - t0; durs.push(w.time); if (w.over?.winner === 0) wins++;
  console.log(`seed ${s} ${w.over ? 'winner ' + w.over.winner : 'TIMEOUT'} ${(w.time / 60).toFixed(1)}min kills ${w.teams[0].kills}-${w.teams[1].kills} towers ${w.teams[0].towers}-${w.teams[1].towers} [${w.heroes.map((u) => u.type.slice(0, 3)).join(',')}] ${(ms / w.tick).toFixed(3)}ms/tick worst ${worst.toFixed(1)}ms`);
  if (verbose) { console.log(states); console.log(w.timeline.map((t) => `${(t.t / 60).toFixed(1)} T${t.tm} ${t.text}`).filter((t) => !t.includes('defeated')).join('\n')); console.log(w.over?.heroes.map((h) => `${h.hero} ${h.items.join(',')} wards ${h.wards} dmg ${h.dmgHero} obj ${h.objectives}`).join('\n')); }
}
console.log('durations', durs.map((d) => (d / 60).toFixed(1)).join(' '), 'team0 wins', wins, '/', n);
