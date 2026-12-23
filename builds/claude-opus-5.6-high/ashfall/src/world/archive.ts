import { Rng } from '../core/rng';
import { angleTo, dist } from '../core/math';
import { FLOOR, LIGHT, PlanBuilder, buildLattice, type PackPlan, type WaypointId, type ZonePlan } from './plan';
import { PACKS } from './tiles';
import { ROOMS, type RoomDef } from './rooms';

const SLOT = 23, ROOM = 17, MARGIN = 5;
const FLOOR_NAMES = ['', 'Hollow Archive: The Index', 'Hollow Archive: The Redaction', 'Hollow Archive: The Orison'];
const FLOOR_SUBS = ['', 'Every name, filed under loss', 'Something has been correcting the records', 'It prays. Something answers.'];

function stampRoom(b: PlanBuilder, room: RoomDef, cx: number, cz: number, rot: number, node: number, rng: Rng, doors: [number, number][]) {
  const chests: { x: number; z: number }[] = [];
  const get = (x: number, z: number) => { // rotate the authored map in quarter turns
    let a = x, c = z;
    for (let i = 0; i < rot; i++) [a, c] = [c, ROOM - 1 - a];
    return room.map[ROOM - 1 - c]![a]!;
  };
  const put: (() => void)[] = [];
  for (let z = 0; z < ROOM; z++) for (let x = 0; x < ROOM; x++) {
    const ch = get(x, z);
    if (ch === '#') continue;
    const wx = cx - 8 + x, wz = cz - 8 + z, mx = wx + 0.5, mz = wz + 0.5, ra = rot * (Math.PI / 2);
    b.setFloor(mx, mz, ch === 'g' ? FLOOR.grate : ch === 'c' ? FLOOR.carpet : FLOOR.tile);
    b.node[wz * b.w + wx] = node + 1;
    for (let i = 0; i < 4; i++) b.solid[(wz * 2 + (i >> 1)) * b.gw + wx * 2 + (i & 1)] = 0;
    // authored props that would sit in a doorway actually in use are dropped
    const ox = x - 8, oz = z - 8;
    const inDoor = doors.some(([dx, dz]) => (dx ? Math.abs(oz) <= 2 && ox * dx > 3 : Math.abs(ox) <= 2 && oz * dz > 3));
    if (inDoor && 'PSTCBsMLArXu'.includes(ch)) continue;
    put.push(() => {
      switch (ch) {
        case 'P': b.prop('pillar', mx, mz); break;
        case 'S': b.prop('shelf', mx, mz, ra, 0.9); break;
        case 'T': b.prop('table', mx, mz, ra); break;
        case 'C': b.prop('candles', mx, mz, rng.range(0, 6)); b.light(mx, 1.5, mz, LIGHT.fire, 6.5, 1.05, 0.2); break;
        case 'B': b.prop('bowl', mx, mz); b.light(mx, 1.5, mz, LIGHT.fire, 9, 1.5, 0.3); break;
        case 's': b.prop('sarcophagus', mx, mz, ra, 0.85); break;
        case 'M': b.prop('machine', mx, mz, rng.range(0, 6)); b.light(mx, 1.8, mz, LIGHT.cyan, 6, 0.8, 0.05); break;
        case 'L': b.prop('lectern', mx, mz, ra); break;
        case 'A': b.prop('altar', mx, mz, ra); b.light(mx, 1.6, mz, LIGHT.cyan, 7, 1.1, 0.05); break;
        case 'r': b.prop('rock', mx, mz, rng.range(0, 6), 0.7); break;
        case 'X': b.obj({ type: 'brazier', x: mx, z: mz, label: 'Pitch Cask' }); break;
        case 'u': b.obj({ type: 'urn', x: mx, z: mz, rot: rng.range(0, 6), label: 'Funeral Urn' }); break;
        case '^': b.obj({ type: 'spikes', x: mx, z: mz, label: 'Penance Spikes' }); break;
        case '*': chests.push({ x: mx, z: mz }); break;
      }
    });
  }
  return { finish: () => put.forEach((f) => f()), chests };
}
function carveCorridor(b: PlanBuilder, ax: number, az: number, bx: number, bz: number, half = 1.5) {
  const x0 = Math.min(ax, bx), x1 = Math.max(ax, bx), z0 = Math.min(az, bz), z1 = Math.max(az, bz), horiz = x1 - x0 > z1 - z0;
  for (let z = Math.floor(z0 - (horiz ? half - 0.5 : 0)); z <= z1 + (horiz ? half - 0.5 : 0); z++) for (let x = Math.floor(x0 - (horiz ? 0 : half - 0.5)); x <= x1 + (horiz ? 0 : half - 0.5); x++) {
    if (!b.floor[z * b.w + x]) b.setFloor(x + 0.5, z + 0.5, FLOOR.tile);
    for (let i = 0; i < 4; i++) b.solid[(z * 2 + (i >> 1)) * b.gw + x * 2 + (i & 1)] = 0;
  }
}
const ring = (rng: Rng, comp: string[], spread = 1): PackPlan['members'] => comp.map((enemy, k) => { const a = k * 2.4 + rng.range(-0.3, 0.3), r = k === 0 ? 0 : (1.1 + 0.4 * k) * spread; return { enemy, dx: Math.cos(a) * r, dz: Math.sin(a) * r }; });

export function buildArchiveFloor(floor: 1 | 2, seed: number, veteran = false): ZonePlan {
  const rng = new Rng((seed ^ (0xa2c0 + floor * 977)) >>> 0);
  const lat = buildLattice(rng, 3, 3, [5, 6], [7, 8], { sealLast: 1 });
  const size = SLOT * 3 + MARGIN * 2;
  const b = new PlanBuilder(size, size);
  const last = lat.main.length - 1;
  const deg = lat.cells.map((_, i) => lat.edges.filter((e) => e.a === i || e.b === i).length);
  const pool = (use: string) => ROOMS.filter((r) => r.floors.includes(floor) && (r.use as string[]).includes(use));
  const count: Record<string, number> = {};
  const chosen: RoomDef[] = [];
  lat.cells.forEach((_, i) => {
    const use = i === 0 ? 'entry' : i === last ? 'stairs' : i === last - 1 && floor === 2 ? 'guard' : i === last - 1 && floor === 1 ? 'jail' : i > last && deg[i]! <= 1 ? 'leaf' : 'hall';
    const near = lat.edges.filter((e) => e.a === i || e.b === i).map((e) => chosen[e.a === i ? e.b : e.a]?.id);
    // Never the same template twice in a row, at most two of any template per floor.
    const opts = pool(use).filter((r) => !near.includes(r.id) && (count[r.id] ?? 0) < 2);
    const fresh = opts.filter((r) => !count[r.id]);
    const pick = i === 1 && floor === 1 ? ROOMS.find((r) => r.id === 'spikeHall')! : i === 2 && use === 'hall' && !count.gearworks ? ROOMS.find((r) => r.id === 'gearworks')! : rng.pick(fresh.length ? fresh : opts);
    count[pick.id] = (count[pick.id] ?? 0) + 1;
    chosen.push(pick);
  });
  const stamped = lat.cells.map(([cx, cy], i) => {
    const x = MARGIN + SLOT * cx + 11, z = MARGIN + SLOT * cy + 11, room = chosen[i]!;
    b.nodes.push({ id: i, x: x + 0.5, z: z + 0.5, r: 8, template: room.id, role: room.use[0]!, name: room.name });
    return stampRoom(b, room, x, z, room.landmark ? 0 : rng.int(0, 3), i, rng, lat.edges.filter((e) => e.a === i || e.b === i).map((e) => { const o = lat.cells[e.a === i ? e.b : e.a]!; return [o[0] - cx, o[1] - cy] as [number, number]; }));
  });
  b.edges = lat.edges.map((e) => ({ ...e }));
  for (const e of b.edges) { const p = b.nodes[e.a]!, q = b.nodes[e.b]!; carveCorridor(b, Math.floor(p.x), Math.floor(p.z), Math.floor(q.x), Math.floor(q.z)); }
  stamped.forEach((s) => s.finish());

  const mid = (e: { a: number; b: number }, f = 0.5) => { const p = b.nodes[e.a]!, q = b.nodes[e.b]!; return { x: p.x + (q.x - p.x) * f, z: p.z + (q.z - p.z) * f, rot: angleTo(p.x, p.z, q.x, q.z) }; };
  const gated = b.edges.find((e) => e.kind === 'gated')!;
  b.obj({ id: 'lowerGate', type: 'gate', ...mid(gated), label: floor === 1 ? 'Sealed Archive Door' : 'Castellan’s Portcullis', gate: floor === 1 ? 'artificer' : 'guardian', hx: 1.6, hz: 0.5 });
  const sc = b.edges.find((e) => e.kind === 'shortcut')!;
  b.obj({ id: 'shortcutGate', type: 'gate', ...mid(sc), label: 'Counterweight Gate', gate: 'lever', hx: 1.6, hz: 0.5 });

  const start = b.nodes[0]!, end = b.nodes[last]!;
  const freeNear = (i: number, r0: number, r1: number, rad: number) => {
    const n = b.nodes[i]!;
    for (let k = 0; k < 60; k++) { const a = rng.range(0, 6.28), r = rng.range(r0, r1), x = n.x + Math.cos(a) * r, z = n.z + Math.sin(a) * r; if (b.isFree(x, z, rad) && b.objects.every((o) => dist(o.x, o.z, x, z) > 1.6)) return { x, z }; }
    return { x: n.x, z: n.z };
  };
  // lever sits in the deeper of the two rooms the shortcut joins
  const deep = Math.max(sc.a, sc.b) > last ? (sc.a > last ? sc.b : sc.a) : Math.max(sc.a, sc.b);
  const lv = freeNear(deep, 3, 6, 0.8);
  b.obj({ id: 'lever', type: 'lever', ...lv, label: 'Counterweight Lever', gate: 'lever', hx: 0.3, hz: 0.3 });

  const inn = lat.edges.find((e) => e.a === 0 || e.b === 0)!; const o0 = b.nodes[inn.a === 0 ? inn.b : inn.a]!;
  const a0 = angleTo(start.x, start.z, o0.x, o0.z);
  // stairs up sit opposite the first corridor
  const back = { x: start.x - Math.sin(a0) * 5, z: start.z - Math.cos(a0) * 5 };
  b.obj({ type: 'exit', ...back, rot: a0, label: floor === 1 ? 'The Soot March' : 'The Index', to: floor === 1 ? 'march' : 'archive1', toPoint: floor === 1 ? 'from:archive1' : 'from:archive2' });
  b.points.start = { x: start.x - Math.sin(a0) * 2.4, z: start.z - Math.cos(a0) * 2.4, a: a0 };
  b.light(start.x, 3, start.z, LIGHT.brass, 9, 0.8, 0.05);
  if (floor === 2) { const p = { x: start.x + Math.cos(a0) * 4, z: start.z - Math.sin(a0) * 4 }; b.obj({ type: 'waypoint', ...p, label: 'The Vault Stair', wp: 'vault' as WaypointId }); b.points['wp:vault'] = { x: p.x, z: p.z - 1.8, a: 0 }; }
  const ae = mid(gated, 1).rot;
  b.obj({ type: 'exit', x: end.x + Math.sin(ae) * 4.4, z: end.z + Math.cos(ae) * 4.4, rot: ae + Math.PI, label: floor === 1 ? 'The Redaction' : 'The Orison', to: floor === 1 ? 'archive2' : 'archive3', toPoint: 'start' });
  b.points[floor === 1 ? 'from:archive2' : 'from:archive3'] = { x: end.x + Math.sin(ae) * 1.6, z: end.z + Math.cos(ae) * 1.6, a: ae + Math.PI };
  b.light(end.x, 2.6, end.z, LIGHT.cyan, 9, 0.9, 0.05);

  // --- encounters
  const deck = rng.shuffle(PACKS[floor === 1 ? 'archive1' : 'archive2'].slice()); let di = 0;
  const eliteRoom = rng.pick(b.nodes.filter((n) => n.id > 1 && n.id !== last && n.id !== last - 1).map((n) => n.id));
  b.nodes.forEach((n, i) => {
    if (i === 0 || i === last) return;
    if (floor === 1 && i === last - 1) {
      const c = { x: n.x, z: n.z + 3 };
      b.obj({ id: 'cage', type: 'cage', ...c, label: 'Caged Artificer', hx: 0.9, hz: 0.9 });
      b.light(c.x, 2.4, c.z, LIGHT.cyan, 7, 1, 0.1);
      b.packs.push({ id: 'jailers', x: n.x, z: n.z - 1.5, members: ring(rng, veteran ? ['pilgrim', 'scribe', 'archer', 'archer', 'crawler', 'crawler'] : ['pilgrim', 'archer', 'crawler', 'crawler', 'crawler'], 1.2), tag: 'jailer', ...(veteran ? { elite: 'revenant' as const, mods: 2 } : {}) });
      return;
    }
    if (floor === 2 && i === last - 1) {
      b.packs.push({ id: 'guardian', x: n.x, z: n.z + 1, members: ring(rng, veteran ? ['warden', 'warden', 'scribe', 'adept'] : ['warden', 'archer', 'archer', 'mite', 'mite'], 1.5), tag: 'guardian', elite: 'warlord', mods: veteran ? 3 : 2 });
      return;
    }
    const p = freeNear(i, 1, 5, 0.7);
    const elite = i === eliteRoom || (veteran && rng.chance(0.35));
    b.packs.push({ id: b.id('pack'), ...p, members: ring(rng, deck[di++ % deck.length]!), ...(elite ? { elite: rng.pick(['champion', 'revenant'] as const), mods: veteran ? 2 : 1 } : {}) });
    if (rng.chance(floor === 2 ? 0.85 : 0.75)) { const q = freeNear(i, 4, 7, 0.7); if (dist(p.x, p.z, q.x, q.z) > 5) b.packs.push({ id: b.id('pack'), ...q, members: ring(rng, rng.pick([['crawler', 'crawler', 'crawler', 'mite'], ['crawler', 'crawler', 'crawler', 'crawler'], ['archer', 'archer', 'crawler'], ['mite', 'mite', 'mite'], ['swarm', 'crawler', 'crawler']])) }); }
  });
  // --- rewards: every leaf holds something
  b.nodes.forEach((_, i) => {
    if (i === 0 || i === last) return;
    const leaf = i > last && deg[i]! <= 1, spot = stamped[i]!.chests[0];
    if (leaf || spot || rng.chance(0.3)) { const p = spot ?? freeNear(i, 4, 7, 0.9); b.obj({ type: 'chest', ...p, rot: rng.int(0, 3) * (Math.PI / 2) + Math.PI, label: leaf ? 'Reliquary Chest' : 'Archive Chest', tier: leaf ? 2 : 1, hx: 0.5, hz: 0.35 }); }
    for (let k = rng.int(1, 3); k > 0; k--) { const p = freeNear(i, 4, 7.5, 0.5); b.obj({ type: 'urn', ...p, rot: rng.range(0, 6), label: 'Funeral Urn' }); }
  });
  const sh = freeNear(Math.max(1, last - 2), 3, 6, 0.9);
  b.obj({ type: 'shrine', ...sh, label: floor === 1 ? 'Shrine of Embers' : 'Shrine of Stone', buff: floor === 1 ? 'shrineEmber' : 'shrineStone', hx: 0.5, hz: 0.5 });
  return b.done({ id: `archive${floor}` as ZonePlan['id'], seed, name: FLOOR_NAMES[floor]!, subtitle: FLOOR_SUBS[floor]!, theme: 'archive', level: veteran ? (floor === 1 ? [16, 19] : [17, 20]) : floor === 1 ? [5, 10] : [7, 12], safe: false });
}

/** Floor 3: handcrafted approach and arena. Also reused for the Engine target hunt. */
export function buildOrison(seed: number, veteran = false, hunt = false): ZonePlan {
  const rng = new Rng((seed ^ 0x0715) >>> 0);
  const W = 42, H = 86, b = new PlanBuilder(W, H), cx = 21;
  const carve = (x0: number, z0: number, x1: number, z1: number, f: number, node: number) => { for (let z = z0; z < z1; z++) for (let x = x0; x < x1; x++) { b.setFloor(x + 0.5, z + 0.5, f); b.node[z * W + x] = node; for (let i = 0; i < 4; i++) b.solid[(z * 2 + (i >> 1)) * b.gw + x * 2 + (i & 1)] = 0; } };
  carve(14, 5, 28, 17, FLOOR.tile, 1); carve(19, 5, 23, 17, FLOOR.carpet, 1);
  carve(19, 17, 23, 26, FLOOR.carpet, 2);
  carve(12, 26, 30, 42, FLOOR.tile, 2); carve(19, 26, 23, 42, FLOOR.carpet, 2);
  carve(19, 42, 23, 50, FLOOR.carpet, 3);
  const ax = cx, az = 65, R = 15.5;
  for (let z = 48; z < H; z++) for (let x = 0; x < W; x++) { const d = dist(x + 0.5, z + 0.5, ax, az); if (d < R) carve(x, z, x + 1, z + 1, d > 13 ? FLOOR.tile : Math.abs(d - 7) < 0.6 || d < 3.4 ? FLOOR.grate : FLOOR.tile, 3); }
  b.nodes.push({ id: 0, x: 21, z: 11, r: 7, template: 'antechamber', role: 'entry', name: 'The Last Lectern' }, { id: 1, x: 21, z: 34, r: 9, template: 'choir', role: 'hall', name: 'The Broken Choir' }, { id: 2, x: ax, z: az, r: R, template: 'arena', role: 'arena', name: 'The Orison' });
  b.edges.push({ a: 0, b: 1, kind: 'main' }, { a: 1, b: 2, kind: 'main' });
  for (const s of [-1, 1]) {
    for (const z of [7, 15]) { b.prop('bowl', cx + s * 5.4, z); b.light(cx + s * 5.4, 1.5, z, LIGHT.fire, 9, 1.5, 0.3); }
    for (const z of [28, 34, 40]) b.prop('pillar', cx + s * 5, z);
    b.prop('organ', cx + s * 4.6, 41, Math.PI, 0.9);
    b.prop('statue', cx + s * 7.4, 31, s > 0 ? -Math.PI / 2 : Math.PI / 2); b.prop('statue', cx + s * 7.4, 37, s > 0 ? -Math.PI / 2 : Math.PI / 2);
    b.light(cx + s * 6, 2, 34, LIGHT.fire, 8, 1, 0.3);
  }
  for (let i = 0; i < 8; i++) { const a = (i / 8) * Math.PI * 2 + Math.PI / 8; const x = ax + Math.sin(a) * 14, z = az + Math.cos(a) * 14; b.prop('pillar', x, z, a, 1.15); if (i % 2) b.light(ax + Math.sin(a) * 12, 2.4, az + Math.cos(a) * 12, LIGHT.cyan, 9, 1, 0.08); }
  b.points.start = { x: 21, z: 9, a: 0 };
  if (hunt) b.obj({ type: 'exit', x: 21, z: 6.2, rot: 0, label: 'Ember Refuge', to: 'refuge', toPoint: 'portal' });
  else {
    b.obj({ type: 'exit', x: 21, z: 6.2, rot: 0, label: 'The Redaction', to: 'archive2', toPoint: 'from:archive3' });
    b.obj({ type: 'waypoint', x: 16.6, z: 11.5, label: 'The Sanctum', wp: 'sanctum' }); b.points['wp:sanctum'] = { x: 17.6, z: 10, a: 0 };
  }
  b.obj({ type: 'shrine', x: 25.4, z: 11.5, label: 'Shrine of Mending', buff: 'mending', hx: 0.5, hz: 0.5 });
  b.packs.push({ id: b.id('pack'), x: 18, z: 31, members: ring(rng, ['scribe', 'warden', 'crawler', 'crawler', 'crawler']) }, { id: b.id('pack'), x: 24, z: 37, members: ring(rng, veteran ? ['adept', 'adept', 'pilgrim', 'archer'] : ['adept', 'archer', 'archer', 'mite', 'mite']), ...(veteran || hunt ? { elite: 'revenant' as const, mods: veteran ? 2 : 1 } : {}) });
  b.obj({ id: 'arenaSeal', type: 'seal', x: 21, z: 48.6, rot: 0, label: 'The Seal', hx: 2.2, hz: 0.5 });
  for (const s of [-1, 1]) b.obj({ type: 'urn', x: cx + s * 8, z: 27.5, label: 'Funeral Urn' });
  b.packs.push({ id: 'boss:engine', x: ax, z: az, members: [{ enemy: 'engine', dx: 0, dz: 0 }], tag: 'boss' });
  return b.done({ id: hunt ? 'huntEngine' : 'archive3', seed, name: hunt ? 'Target Hunt: Orison Engine' : FLOOR_NAMES[3]!, subtitle: FLOOR_SUBS[3]!, theme: 'archive', level: veteran ? [18, 21] : hunt ? [10, 14] : [9, 13], safe: false, arena: { x: ax, z: az, r: 13.2, boss: 'engine' } });
}
