// Every graphics preset and toggle, switched live in both directions, must still draw the world. usage: node quality.mjs [url]
import { open } from './lib.mjs';
const o = await open(1280, 720, process.argv[2] ?? 'http://localhost:5910/?dev'), { p } = o, ev = (f, a) => p.evaluate(f, a); let bad = 0;
await o.menu(); await ev(() => window.__ashfall.start('cinder')); await o.game(); await p.waitForTimeout(600);
const drawn = () => ev(async () => { const P = WebGL2RenderingContext.prototype, keep = P.drawElementsInstanced, k2 = P.drawElements; let tris = 0; P.drawElementsInstanced = function (...a) { tris += (a[1] / 3) * a[4]; return keep.apply(this, a); }; P.drawElements = function (...a) { tris += a[1] / 3; return k2.apply(this, a); }; const r = window.__ashfall.rt, f = r.frames; await new Promise((q) => setTimeout(q, 300)); const n = r.frames - f; P.drawElementsInstanced = keep; P.drawElements = k2; return Math.round(tris / Math.max(1, n)); });
const steps = [{ quality: 'high' }, { quality: 'low' }, { quality: 'medium' }, { quality: 'ultra' }, { quality: 'low' }, { quality: 'high', shadows: false }, { shadows: true }, { quality: 'medium', particles: 0.1 }, { quality: 'high', particles: 1 }];
for (const [i, s] of steps.entries()) { await ev((s) => window.__ashfall.rt.setSettings(s), s); await p.waitForTimeout(500); const n = await drawn(), ok = n > 20000; if (!ok) bad++; console.log(ok ? 'ok  ' : 'FAIL', JSON.stringify(s), n, 'triangles per frame'); if (i === 1 || i === 5) await o.shot(`q_${i}`); }
await o.done(); process.exitCode = bad ? 1 : 0;
