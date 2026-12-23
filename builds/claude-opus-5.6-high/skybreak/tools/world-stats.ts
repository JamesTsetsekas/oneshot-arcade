import { buildWorld } from '../src/shared/world/layout';
import { PLACES } from '../src/shared/world/terrain';
const t0 = performance.now();
const w = buildWorld();
console.log('build ms', (performance.now() - t0).toFixed(0));
const l = w.layout;
console.log({ colliders: w.col.colliders.length, boxes: l.boxes.length, cyls: l.cyls.length, sheets: l.sheets.length, trees: l.trees.length, rocks: l.rocks.length, bushes: l.bushes.length, sockets: l.sockets.length, containers: l.containers.length, clusters: l.clusters, zips: l.zips.length, asc: l.ascenders.length, vents: l.vents.length, hash: w.mapHash });
for (const p of PLACES) console.log(p.name.padEnd(16), 'h', w.terrain.height(p.x, p.z).toFixed(1), 'sockets', l.sockets.filter((s) => s.place === p.id).length, 'chests', l.containers.filter((c) => Math.hypot(c.x - p.x, c.z - p.z) < 110).length);
for (const z of l.zips) console.log('zip', z.len.toFixed(0), z.a.y.toFixed(1), z.b.y.toFixed(1), 'clear', w.col.clear(z.a.x, z.a.y - 0.3, z.a.z, z.b.x, z.b.y - 0.3, z.b.z));
import { NavGrid } from '../src/shared/world/nav';
const t1 = performance.now();
const nav = new NavGrid(w);
console.log('nav ms', (performance.now() - t1).toFixed(0));
let un = 0;
for (const s of l.sockets) if (s.ground && s.place !== 'pier' && !nav.reachable(s.x, s.z)) { un++; }
console.log('unreachable ground sockets', un, '/', l.sockets.filter((s) => s.ground).length);
console.log(l.sockets.filter((s) => s.ground && s.place !== 'pier' && !nav.reachable(s.x, s.z)).map((s) => s.place + ':' + s.x.toFixed(0) + ',' + s.y.toFixed(1) + ',' + s.z.toFixed(0)).join(' '));
const c = l.containers.filter((s) => s.ground); console.log('unreachable ground chests', c.filter((s) => nav.nearestFree(s.x, s.z, 2) < 0).map((s) => s.type + ':' + s.x.toFixed(0) + ',' + s.z.toFixed(0)).join(' '), c.length);
for (const p of PLACES) { const t2 = performance.now(); const r = nav.route(20, 38, p.x, p.z + 1); const t3 = performance.now(); console.log(p.name.padEnd(16), r ? r.length : 'NO ROUTE', (t3 - t2).toFixed(1) + 'ms'); }
