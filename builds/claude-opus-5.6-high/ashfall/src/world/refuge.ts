import { Rng } from '../core/rng';
import { dist, fbm, smoothstep } from '../core/math';
import { FLOOR, LIGHT, PlanBuilder, type ZonePlan } from './plan';
import { ENEMIES } from '../content/enemies';

/** The refuge is handcrafted. One hearth, one ring of people, one gate. */
export function buildRefuge(seed: number): ZonePlan {
  const S = 52, b = new PlanBuilder(S, S), c = 26, rng = new Rng(77);
  const height = new Float32Array((S + 1) * (S + 1));
  const sd = (x: number, z: number) => Math.min(dist(x, z, c, c) - 15 - (fbm(x * 0.14, z * 0.14, 3, 2) - 0.5) * 4, Math.max(Math.abs(x - c) - 3.2, Math.abs(z - 42) - 6));
  for (let z = 0; z <= S; z++) for (let x = 0; x <= S; x++) { const d = sd(x, z); height[z * (S + 1) + x] = d <= 0 ? 0 : Math.min(5, d * 0.5 + smoothstep(0, 1.4, d) * 0.5); }
  for (let gz = 0; gz < b.gh; gz++) for (let gx = 0; gx < b.gw; gx++) if (sd((gx + 0.5) / 2, (gz + 0.5) / 2) < -0.2) b.solid[gz * b.gw + gx] = 0;
  for (let z = 0; z < S; z++) for (let x = 0; x < S; x++) { const px = x + 0.5, pz = z + 0.5; if (sd(px, pz) > 0.4) continue; const d = dist(px, pz, c, c); b.setFloor(px, pz, d < 5.6 ? FLOOR.stone : Math.abs(px - c) < 1.8 && pz > c || (d > 8.6 && d < 10.4) || Math.abs(pz - c + (px - c) * 0.2) < 1.3 ? FLOOR.path : FLOOR.ash); b.node[z * S + x] = 1; }
  b.nodes.push({ id: 0, x: c, z: c, r: 15, template: 'refuge', role: 'town', name: 'Ember Refuge' });
  const L = (x: number, z: number, y = 2.3, r = 8, p = 1.3) => b.light(x, y, z, LIGHT.fire, r, p, 0.25);
  // central hearth
  b.prop('hearth', c, c); b.stampCircle(c, c, 1.6, 2); L(c, c, 2.6, 15, 1.7);
  // artificer's yard (NE), vendor stall (E), healer tent (W), stash (S), prioress (N of the hearth)
  b.prop('stall', 38, 27.4, -Math.PI / 2); b.prop('crate', 38.6, 30.4); b.prop('crate', 39, 24.6); b.prop('lantern', 36.6, 30.2); L(36.6, 30.2);
  b.prop('tent', 13.6, 30, 1.9, 1.1); b.prop('candlesMany', 15.8, 28); b.prop('lantern', 14.6, 25.4); L(14.6, 25.4);
  b.prop('kiln', 36, 36.4, 3.9, 0.85); b.prop('anvil', 33.8, 34.2, 0.7); b.prop('machine', 38, 33, 1, 0.8); L(34.6, 35, 1, 8, 1.4);
  b.prop('house', 15.4, 36.4, 2.5); b.prop('house', 14, 18.5, 1.1, 0.9); b.prop('chapel', 34.6, 16.4, -0.9, 0.95); b.prop('cart', 19.6, 38.2, 0.4); b.prop('well', 19, 14.6);
  b.prop('wallLow', 21.4, 40.6, Math.PI / 2); b.prop('wallLow', 30.6, 40.6, Math.PI / 2); b.prop('banner', 23.4, 41.4); b.prop('banner', 28.6, 41.4); b.prop('lantern', 23, 38.6); b.prop('lantern', 29, 38.6); L(23, 38.6); L(29, 38.6);
  b.prop('statue', 26, 13.6, 0, 1.1); b.prop('candlesMany', 24.4, 14.6); b.prop('candlesMany', 27.6, 14.6); b.light(26, 0.8, 15, LIGHT.fire, 5, 0.9, 0.2);
  b.prop('tree', 40, 21); b.prop('tree', 12.4, 23); b.prop('grass', 20, 20); b.prop('grass', 31, 21); b.prop('grass', 22, 33); b.prop('pebbles', 30, 30); b.prop('scrap', 36.4, 38.6); b.prop('stump', 21.6, 23.4); b.prop('stump', 29.4, 22.6); b.prop('crate', 17.4, 34);
  // training yard
  b.prop('fence', 31.6, 11.4, 0.3); b.prop('trainingDummy', 29.6, 12.4, 3); b.prop('trainingDummy', 31.4, 13.4, 3.4);
  const npc = (id: string, x: number, z: number, rot: number, label: string) => { b.obj({ id: `npc:${id}`, type: 'npc', npc: id, x, z, rot, label }); b.stampCircle(x, z, 0.35, 2); };
  npc('prioress', 26, 30.6, 0, 'Prioress Hale');
  npc('quartermaster', 36.4, 27.4, -Math.PI / 2, 'Quartermaster Dunmore');
  npc('healer', 16.4, 30, Math.PI / 2, 'Sister Wren');
  npc('artificer', 34.6, 32.6, -2.2, 'Artificer Ioan');
  b.obj({ id: 'stash', type: 'stash', x: 20.6, z: 27.4, rot: Math.PI / 2, label: 'Stash', hx: 0.5, hz: 0.8 });
  b.obj({ type: 'waypoint', x: 31.4, z: 20.6, label: 'Refuge Waypoint', wp: 'refuge' }); b.light(31.4, 1.5, 20.6, LIGHT.cyan, 7, 1, 0.05);
  b.obj({ type: 'dummyConsole', x: 27.2, z: 11.6, label: 'Training Cell', hx: 0.3, hz: 0.3 });
  b.obj({ type: 'exit', x: 26, z: 45, rot: Math.PI, label: 'The Soot March', to: 'march', toPoint: 'start' });
  b.points.start = { x: 26, z: 33.4, a: Math.PI }; b.points.gate = { x: 26, z: 41, a: Math.PI }; b.points.portal = { x: 23, z: 21, a: 0.8 }; b.points['wp:refuge'] = { x: 30.4, z: 22.2, a: -2.4 };
  for (let k = 0; k < 240; k++) { const x = rng.range(2, S - 2), z = rng.range(2, S - 2), d = sd(x, z); if (d > 0.8 && d < 9) b.props.push({ kind: rng.pick(['tree', 'rock', 'boulder', 'grass', 'tree', 'rock']), x, z, rot: rng.range(0, 6.28), s: rng.range(0.7, 1.2) }); else if (d < -1 && k % 4 === 0 && dist(x, z, c, c) > 6) b.props.push({ kind: rng.pick(['grass', 'pebbles']), x, z, rot: rng.range(0, 6), s: rng.range(0.6, 1) }); }
  return b.done({ id: 'refuge', seed, name: 'Ember Refuge', subtitle: 'The last lit hearth in Varrow', theme: 'refuge', level: [1, 1], safe: true, height });
}

/** Training Cell: no rewards, three effigies, call for practice enemies through the console. */
export function buildCell(seed: number): ZonePlan {
  const S = 34, b = new PlanBuilder(S, S);
  for (let z = 6; z < 28; z++) for (let x = 6; x < 28; x++) { const d = Math.max(Math.abs(x + 0.5 - 17), Math.abs(z + 0.5 - 17)); if (d > 10.6) continue; b.setFloor(x + 0.5, z + 0.5, d > 9 ? FLOOR.grate : FLOOR.tile); b.node[z * S + x] = 1; for (let i = 0; i < 4; i++) b.solid[(z * 2 + (i >> 1)) * b.gw + x * 2 + (i & 1)] = 0; }
  b.nodes.push({ id: 0, x: 17, z: 17, r: 10, template: 'cell', role: 'cell', name: 'Training Cell' });
  for (const [x, z] of [[8, 8], [26, 8], [8, 26], [26, 26]] as const) { b.prop('bowl', x, z); b.light(x, 1.5, z, LIGHT.fire, 11, 1.6, 0.3); }
  b.light(17, 3, 17, LIGHT.moon, 14, 0.8);
  b.points.start = { x: 17, z: 10.5, a: 0 };
  b.obj({ type: 'exit', x: 17, z: 7.4, rot: 0, label: 'Ember Refuge', to: 'refuge', toPoint: 'portal' });
  b.obj({ type: 'dummyConsole', x: 22.4, z: 9.6, label: 'Practice Bell', hx: 0.3, hz: 0.3 });
  b.packs.push({ id: 'dummies', x: 17, z: 20, members: [{ enemy: 'dummy', dx: 0, dz: 0 }, { enemy: 'dummy', dx: -4, dz: 1 }, { enemy: 'dummy', dx: 4, dz: 1 }] });
  if (!ENEMIES.dummy) throw new Error('missing dummy');
  return b.done({ id: 'cell', seed, name: 'Training Cell', subtitle: 'Nothing here is alive enough to mind', theme: 'cell', level: [1, 20], safe: false });
}

/** Target Hunt route for the Toll-Keeper: a short causeway and the tollhouse court. */
export function buildTollHunt(seed: number, veteran: boolean): ZonePlan {
  const rng = new Rng((seed ^ 0x7011) >>> 0), W = 48, H = 84, b = new PlanBuilder(W, H), cx = 24;
  const height = new Float32Array((W + 1) * (H + 1));
  const sd = (x: number, z: number) => { const w = (fbm(x * 0.2, z * 0.2, seed & 255, 3) - 0.5) * 3.6; return Math.min(dist(x, z, cx, 63) - 14 + w * 0.5, dist(x, z, cx, 34) - 8.5 + w, dist(x, z, cx, 12) - 7 + w, Math.max(Math.abs(x - cx + Math.sin(z * 0.12) * 1.6) - 3.6 + w * 0.5, z - 60, 10 - z)); };
  for (let z = 0; z <= H; z++) for (let x = 0; x <= W; x++) { const d = sd(x, z); height[z * (W + 1) + x] = d <= 0 ? 0 : Math.min(5.5, d * 0.5 + smoothstep(0, 1.6, d) * 0.4); }
  for (let gz = 0; gz < b.gh; gz++) for (let gx = 0; gx < b.gw; gx++) if (sd((gx + 0.5) / 2, (gz + 0.5) / 2) < -0.2) b.solid[gz * b.gw + gx] = 0;
  for (let z = 0; z < H; z++) for (let x = 0; x < W; x++) { const px = x + 0.5, pz = z + 0.5; if (sd(px, pz) > 0.4) continue; b.setFloor(px, pz, dist(px, pz, cx, 63) < 10 ? FLOOR.stone : Math.abs(px - cx) < 1.8 ? FLOOR.path : FLOOR.ash); b.node[z * W + x] = pz < 22 ? 1 : pz < 46 ? 2 : 3; }
  b.nodes.push({ id: 0, x: cx, z: 12, r: 7, template: 'refugeGate', role: 'gate', name: 'Toll Causeway' }, { id: 1, x: cx, z: 34, r: 8, template: 'vista', role: 'vista', name: 'Causeway Rise' }, { id: 2, x: cx, z: 63, r: 14, template: 'tollhouse', role: 'toll', name: 'The Tollhouse' });
  b.edges.push({ a: 0, b: 1, kind: 'main' }, { a: 1, b: 2, kind: 'main' });
  for (const [x, z] of [[15, 56], [33, 56], [15, 70], [33, 70]] as const) { b.prop('bowl', x, z); b.light(x, 1.5, z, LIGHT.fire, 9, 1.5, 0.35); }
  b.prop('tollhouse', 24, 74.6, Math.PI, 0.9);
  b.prop('statue', 18, 35, 2); b.prop('statue', 30, 35, 4.2); b.prop('lantern', 21, 14); b.prop('lantern', 27, 14); b.light(21, 2.3, 14, LIGHT.fire, 7, 1.2, 0.3); b.light(27, 2.3, 14, LIGHT.fire, 7, 1.2, 0.3);
  b.points.start = { x: cx, z: 10.5, a: 0 };
  b.obj({ type: 'exit', x: cx, z: 7.6, rot: 0, label: 'Ember Refuge', to: 'refuge', toPoint: 'portal' });
  const mk = (list: string[]) => list.map((enemy, k) => ({ enemy, dx: Math.cos(k * 2.4) * (k ? 1.2 + k * 0.4 : 0), dz: Math.sin(k * 2.4) * (k ? 1.2 + k * 0.4 : 0) }));
  b.packs.push({ id: 'p1', x: cx, z: 32, members: mk(rng.pick([['husk', 'archer', 'crawler', 'crawler', 'crawler'], ['hound', 'hound', 'hound', 'mite'], ['pilgrim', 'archer', 'archer']])), elite: 'champion', mods: veteran ? 2 : 1 }, { id: 'boss:tollkeeper', x: cx, z: 64, members: [{ enemy: 'tollkeeper', dx: 0, dz: 0 }], tag: 'boss' });
  for (let k = 0; k < 220; k++) { const x = rng.range(1, W - 1), z = rng.range(1, H - 1), d = sd(x, z); if (d > 0.6 && d < 8) b.props.push({ kind: rng.pick(['tree', 'rock', 'boulder', 'grass', 'tree']), x, z, rot: rng.range(0, 6.28), s: rng.range(0.7, 1.2) }); }
  return b.done({ id: 'huntToll', seed, name: 'Target Hunt: The Toll-Keeper', subtitle: 'Everyone pays. Pay him back.', theme: 'march', level: veteran ? [16, 20] : [8, 13], safe: false, height, arena: { x: cx, z: 63, r: 13, boss: 'tollkeeper' } });
}
