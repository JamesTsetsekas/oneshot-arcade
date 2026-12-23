import { Nav, pathLength } from '../src/sim/nav';
import { STRUCTURES, CAMPS, BRUSHES, FOUNTAINS } from '../src/content/map';
const n = new Nav(); let s = '';
for (let z = -50; z < 48; z += 2) { for (let x = -75; x < 2; x += 1) {
  const st = STRUCTURES.find((q) => Math.abs(q.x - x) < 0.6 && Math.abs(q.z - z) < 1.01), c = CAMPS.find((q) => Math.abs(q.x - x) < 0.6 && Math.abs(q.z - z) < 1.01);
  s += st ? st.type[0].toUpperCase() : c ? '@' : n.clearance(x, z) > 0.5 ? (BRUSHES.some((b) => Math.hypot(b.x - x, b.z - z) < b.r) ? '"' : '.') : '#'; } s += '\n'; }
console.log(s);
const t = (a: number[], b: number[]) => { const t0 = performance.now(); const p = n.findPath(a[0], a[1], b[0], b[1]); return [pathLength(a[0], a[1], p).toFixed(1), p.length, (performance.now() - t0).toFixed(2) + 'ms']; };
const f = FOUNTAINS[0];
console.log('fountain->upper outer', t([f.x, f.z], [-14, -37]), 'lower', t([f.x, f.z], [-15, 36.4]));
console.log('safe rot', t([-28, -32], [-28, 33]), 'center', t([0, -36], [0, 31]), 'cross', t([-60, 0], [60, 0]));
