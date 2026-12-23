/** Map metrics: reachability, travel times, spawn exposure. Also dumps an ASCII plan. */
import { prims, spawns, tacPoints } from '../src/shared/content/map';
import { World } from '../src/shared/sim/world';
import { NavGrid } from '../src/shared/sim/nav';
const w = new World(prims); let t = performance.now(); const nav = new NavGrid(w);
console.log('prims', prims.length, 'panes', w.paneCount, 'nodes', nav.count, 'main', nav.comp.reduce((a, b) => a + b, 0), 'ms', (performance.now() - t).toFixed(0));
for (const tp of tacPoints) { const n = nav.nearest(tp.x, tp.y, tp.z); const d = Math.hypot(nav.x[n]! - tp.x, nav.z[n]! - tp.z); if (n < 0 || !nav.comp[n] || d > 1 || Math.abs(nav.y[n]! - tp.y) > 0.4) console.log('BAD TAC', tp.name, n, d.toFixed(2), n >= 0 ? nav.comp[n] : '', n >= 0 ? nav.y[n] : ''); }
for (const s of spawns) { const n = nav.nearest(s.x, s.y, s.z); if (n < 0 || !nav.comp[n] || w.blocked(s.x, s.z, s.y + 0.45, s.y + 1.8, 0.4) || Math.abs(w.groundHeight(s.x, s.z, s.y + 0.5) - s.y) > 0.05) console.log('BAD SPAWN', s); }
const home = [nav.nearest(-52, 0, 0), nav.nearest(52, 0, 0)];
const rows = tacPoints.map((tp) => { const n = nav.nearest(tp.x, tp.y, tp.z); const a = nav.path(home[0]!, n), b = nav.path(home[1]!, n); return [tp.name, a ? (nav.length(a) / 7).toFixed(1) : '-', b ? (nav.length(b) / 7).toFixed(1) : '-'].join(' '); });
console.log('travel W/E s:', rows.join(' | '));
let worst = 0;
for (const s of spawns) { let m = 0, at = -1; for (let a = 0; a < nav.count; a += 3) { if (nav.x[a]! * s.x > -36 * 0) continue; const d = Math.hypot(nav.x[a]! - s.x, nav.z[a]! - s.z); if (d > m && w.los(s.x, s.y + 1.6, s.z, nav.x[a]!, nav.y[a]! + 1.6, nav.z[a]!)) { m = d; at = a; } } if (m > 0) console.log('cross-map sight', s.group, s.x, s.z, m.toFixed(0), nav.x[at]!.toFixed(0), nav.y[at]!.toFixed(0), nav.z[at]!.toFixed(0)); worst = Math.max(worst, m); }
let longest = 0, la = 0, lb = 0; for (let k = 0; k < 60000; k++) { const a = (k * 7919) % nav.count, b = (k * 104729 + 13) % nav.count; const d = Math.hypot(nav.x[a]! - nav.x[b]!, nav.z[a]! - nav.z[b]!); if (d > longest && w.los(nav.x[a]!, nav.y[a]! + 1.6, nav.z[a]!, nav.x[b]!, nav.y[b]! + 1.6, nav.z[b]!)) { longest = d; la = a; lb = b; } }
console.log('longest sight', longest.toFixed(0), [nav.x[la], nav.z[la], nav.x[lb], nav.z[lb]].map((v) => v!.toFixed(0)).join(','));
if (process.argv[2]) { const lv = Number(process.argv[2]); for (let j = nav.nz - 1; j >= 0; j--) { let s = ''; for (let i = 0; i < nav.nx; i++) { const x = -57.5 + (i + 0.5) * 0.8, z = -47 + (j + 0.5) * 0.8; const list = (nav as unknown as { col: Int32Array[] }).col[j * nav.nx + i]!; let c = '#'; for (const a of list) if (Math.abs(nav.y[a]! - lv) < 1.7) c = nav.comp[a] ? '.' : '?'; if (spawns.some((q) => Math.abs(q.x - x) < 0.4 && Math.abs(q.z - z) < 0.4)) c = 'S'; if (tacPoints.some((q) => Math.abs(q.x - x) < 0.4 && Math.abs(q.z - z) < 0.4 && Math.abs(q.y - lv) < 1.7)) c = 'T'; s += c; } console.log(s); } }
