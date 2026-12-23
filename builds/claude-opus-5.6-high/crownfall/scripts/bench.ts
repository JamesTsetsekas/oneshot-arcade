/** Server-side cost of one six-bot match: tick time and filtered snapshot size. `npm run bench` */
import { Room } from '../src/sim/room';
import { makeConfig } from '../src/sim/setup';
const room = new Room(makeConfig({ seed: 4242, bot: 'steady' })), w = room.world, t: number[] = [], z: number[] = []; let snapMs = 0;
while (!w.over && w.time < 1500) { const a = performance.now(); room.step(); t.push(performance.now() - a); if (w.tick % 30 === 0) { const b = performance.now(); const s = JSON.stringify(room.snapshot(0)); snapMs += performance.now() - b; z.push(s.length); } }
const q = (a: number[], p: number) => [...a].sort((x, y) => x - y)[Math.floor(a.length * p)];
console.log(`match ${(w.time / 60).toFixed(1)} min, ${t.length} ticks`); console.log(`tick ms   p50 ${q(t, 0.5).toFixed(3)}  p95 ${q(t, 0.95).toFixed(3)}  p99 ${q(t, 0.99).toFixed(3)}  max ${q(t, 0.99999).toFixed(1)}`); console.log(`snapshot  p50 ${(q(z, 0.5) / 1024).toFixed(1)} KB  p95 ${(q(z, 0.95) / 1024).toFixed(1)} KB as plain JSON, ${(snapMs / z.length).toFixed(2)} ms to build and serialise (one viewer, once a second)`);
