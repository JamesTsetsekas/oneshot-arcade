// Stress scene at 1920x1080: 45 live enemies. usage: node bench.mjs [low|medium|high|ultra] [cinder|veil] [url]
import { open } from './lib.mjs';
const [q = 'medium', cls = 'cinder', url = 'http://localhost:5910/?dev'] = process.argv.slice(2);
const o = await open(1920, 1080, url); await o.menu();
// The timed run is left undisturbed; draw counts and the picture come from a second, untimed run.
const timed = await o.p.evaluate(([c, q]) => window.__ashfall.bench(18, c, q), [cls, q]);
const run = o.p.evaluate(([c, q]) => window.__ashfall.bench(5, c, q), [cls, q]); await o.p.waitForTimeout(5000);
const draws = await o.p.evaluate(async () => {
  const P = WebGL2RenderingContext.prototype, names = ['drawElements', 'drawArrays', 'drawElementsInstanced', 'drawArraysInstanced'], keep = names.map((n) => P[n]); let calls = 0, tris = 0;
  names.forEach((n, i) => { P[n] = function (...a) { calls++; const count = n.startsWith('drawElements') ? a[1] : a[2], inst = n === 'drawElementsInstanced' ? a[4] : n === 'drawArraysInstanced' ? a[3] : 1; tris += (count / 3) * inst; return keep[i].apply(this, a); }; });
  const f0 = window.__ashfall.rt.frames; await new Promise((r) => setTimeout(r, 1000)); const f = window.__ashfall.rt.frames - f0; names.forEach((n, i) => { P[n] = keep[i]; });
  return { drawCallsPerFrame: Math.round(calls / f), trianglesPerFrame: Math.round(tris / f) };
});
await o.shot(`bench_${q}`); console.log(JSON.stringify({ ...timed, ...draws })); await run; await o.done();
