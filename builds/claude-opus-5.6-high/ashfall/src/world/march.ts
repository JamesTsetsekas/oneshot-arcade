import { Rng } from '../core/rng';
import { angleTo, dist, fbm, segDist, smoothstep, valueNoise } from '../core/math';
import { FLOOR, LIGHT, PlanBuilder, PROP_SOLID, SOLID, buildLattice, type ZonePlan } from './plan';
import { PACKS, TILES, TILE_BY_ID, parseProps, type TileDef } from './tiles';
import { ENEMIES } from '../content/enemies';

const TILE = 29, MARGIN = 10;

export function buildMarch(seed: number, veteran = false): ZonePlan {
  const rng = new Rng(seed ^ 0x51a7);
  const lat = buildLattice(rng, 4, 4, [6, 7], [10, 12], { sealLast: 1 });
  const size = TILE * 4 + MARGIN * 2;
  const b = new PlanBuilder(size, size);
  const nSeed = rng.int(1, 9999);
  const at = (i: number) => { const [cx, cy] = lat.cells[i]!; return { x: MARGIN + TILE * (cx + 0.5), z: MARGIN + TILE * (cy + 0.5) }; };
  const last = lat.main.length - 1;

  // --- assign tiles: anchors first, then unique field tiles
  const degree = lat.cells.map((_, i) => lat.edges.filter((e) => e.a === i || e.b === i).length);
  const role: (TileDef | null)[] = lat.cells.map(() => null);
  role[0] = TILE_BY_ID.refugeGate!; role[2] = TILE_BY_ID.shrine!; role[last - 2] = role[last - 2] ?? TILE_BY_ID.vista!; role[last - 1] = TILE_BY_ID.tollhouse!; role[last] = TILE_BY_ID.cryptMouth!;
  const branches = lat.cells.map((_, i) => i).filter((i) => i > last).sort((x, y) => degree[x]! - degree[y]!);
  role[branches[0]!] = TILE_BY_ID.hunterCamp!;
  role[branches[1]!] = TILE_BY_ID.crater!;
  const fields = rng.shuffle(TILES.filter((t) => t.role === 'field'));
  role.forEach((r, i) => { if (!r) role[i] = fields.pop()!; });

  lat.cells.forEach((_, i) => { const p = at(i), t = role[i]!; b.nodes.push({ id: i, x: p.x, z: p.z, r: t.r, template: t.id, role: t.role, name: t.name }); });
  b.edges = lat.edges.map((e) => ({ ...e }));

  // --- signed distance to walkable land
  const sd = (x: number, z: number) => {
    let d = 99;
    for (const n of b.nodes) {
      const dd = dist(x, z, n.x, n.z); if (dd > 24) continue;
      const a = Math.atan2(z - n.z, x - n.x);
      d = Math.min(d, dd - n.r - (valueNoise(Math.cos(a) * 2.2 + n.id * 7, Math.sin(a) * 2.2 + 40, nSeed) - 0.5) * 3.4);
    }
    for (const e of b.edges) {
      const p = b.nodes[e.a]!, q = b.nodes[e.b]!;
      const wob = (valueNoise(x * 0.16, z * 0.16, nSeed + 5) - 0.5) * 3.2;
      const [sdist] = segDist(x + wob, z - wob, p.x, p.z, q.x, q.z);
      d = Math.min(d, sdist - (e.kind === 'gated' ? 3 : e.kind === 'shortcut' ? 2.8 : 3.8));
    }
    return d + (fbm(x * 0.3, z * 0.3, nSeed + 9, 2) - 0.5) * 1.6;
  };
  const height = new Float32Array((size + 1) * (size + 1));
  for (let z = 0; z <= size; z++) for (let x = 0; x <= size; x++) {
    const d = sd(x, z);
    height[z * (size + 1) + x] = d <= 0 ? 0 : Math.min(5.5, d * 0.5 * (0.75 + 0.6 * fbm(x * 0.2, z * 0.2, nSeed + 3, 3)) + smoothstep(0, 1.6, d) * 0.35);
  }
  for (let gz = 0; gz < b.gh; gz++) for (let gx = 0; gx < b.gw; gx++) if (sd((gx + 0.5) / 2, (gz + 0.5) / 2) < -0.15) b.solid[gz * b.gw + gx] = 0;
  for (let z = 0; z < size; z++) for (let x = 0; x < size; x++) {
    const px = x + 0.5, pz = z + 0.5;
    if (sd(px, pz) > 0.4) continue;
    let f: number = FLOOR.ash, near = 1e9, ni = 0;
    for (const n of b.nodes) { const d = dist(px, pz, n.x, n.z); if (d < near) { near = d; ni = n.id; } }
    const t = role[ni]!;
    if (t.floor && near < t.r * (0.45 + 0.35 * fbm(px * 0.25, pz * 0.25, nSeed + 21, 2)) + 2) f = t.floor;
    for (const e of b.edges) {
      const p = b.nodes[e.a]!, q = b.nodes[e.b]!;
      const wob = (valueNoise(px * 0.16, pz * 0.16, nSeed + 5) - 0.5) * 3.2;
      if (segDist(px + wob, pz - wob, p.x, p.z, q.x, q.z)[0] < 1.5) f = f === FLOOR.stone ? f : FLOOR.path;
    }
    b.setFloor(px, pz, f);
    b.node[z * size + x] = ni + 1;
  }

  // --- place authored props, skipping any that would clog a connecting path
  const edgeSegs = (i: number) => b.edges.filter((e) => e.a === i || e.b === i).map((e) => { const o = b.nodes[e.a === i ? e.b : e.a]!; return o; });
  b.nodes.forEach((n, i) => {
    const t = role[i]!;
    let rot = t.fixed || t.role === 'vista' ? 0 : rng.int(0, 3) * (Math.PI / 2);
    if (t.id === 'cryptMouth') { const o = edgeSegs(i)[0]!; const a = angleTo(o.x, o.z, n.x, n.z); rot = Math.round(a / (Math.PI / 2)) * (Math.PI / 2); }
    if (t.id === 'refugeGate') { const o = b.nodes[1]!; rot = Math.round(angleTo(n.x, n.z, o.x, o.z) / (Math.PI / 2)) * (Math.PI / 2); }
    const c = Math.cos(rot), s = Math.sin(rot);
    const world = (lx: number, lz: number) => ({ x: n.x + lx * c + lz * s, z: n.z - lx * s + lz * c });
    for (const p of parseProps(t.props)) {
      const w = world(p.x, p.z), foot = PROP_SOLID[p.kind];
      const pr = foot ? (foot.r ?? Math.max(...(foot.box ?? [0, 0]))) * p.s : 0;
      if (pr > 0 && !t.fixed && edgeSegs(i).some((o) => segDist(w.x, w.z, n.x + (o.x - n.x) * 0.22, n.z + (o.z - n.z) * 0.22, o.x, o.z)[0] < pr + 1.7)) continue;
      if (pr > 0 && t.id === 'tollhouse' && edgeSegs(i).some((o) => segDist(w.x, w.z, n.x, n.z, o.x, o.z)[0] < pr + 2.2)) continue;
      b.prop(p.kind, w.x, w.z, p.rot + rot, p.s);
      if (p.kind === 'lantern') b.light(w.x, 2.3, w.z, LIGHT.fire, 7, 1.15, 0.25);
      if (p.kind === 'bowl') b.light(w.x, 1.5, w.z, LIGHT.fire, 8.5, 1.5, 0.35);
      if (p.kind === 'campfire') b.light(w.x, 0.8, w.z, LIGHT.fire, 9.5, 1.9, 0.4);
      if (p.kind === 'candlesMany') b.light(w.x, 0.6, w.z, LIGHT.fire, 4.5, 0.8, 0.2);
      if (p.kind === 'shard') b.light(w.x, 1.2, w.z, LIGHT.cyan, 6.5 * p.s, 1.1, 0.06);
      if (p.kind === 'obelisk') b.light(w.x, 2.4, w.z, LIGHT.cyan, 7, 0.9, 0.05);
      if (p.kind === 'kiln') b.light(w.x - Math.sin(p.rot + rot) * -1.7, 0.8, w.z + Math.cos(p.rot + rot) * 1.7, LIGHT.fire, 6, 1.2, 0.4);
    }
    // --- anchors
    if (t.id === 'refugeGate') {
      const e = world(0, -7.4);
      b.obj({ type: 'exit', x: e.x, z: e.z, rot, label: 'Ember Refuge', to: 'refuge', toPoint: 'gate' });
      const st = world(0, -4); b.points.start = { x: st.x, z: st.z, a: rot };
    }
    if (t.id === 'shrine') { b.obj({ type: 'waypoint', x: n.x, z: n.z, label: 'The Ashway', wp: 'ashway' }); b.points['wp:ashway'] = { x: n.x, z: n.z - 2, a: 0 }; }
    if (t.id === 'hunterCamp') { const p = world(0, 4.4); b.obj({ type: 'camp', x: p.x, z: p.z, label: 'Hunter’s Cache' }); }
    if (t.id === 'crater') { const p = world(0, 4); b.obj({ type: 'chest', x: p.x, z: p.z, rot: rot + Math.PI, label: 'Star-scorched Coffer', tier: 2 }); }
    if (t.id === 'cryptMouth') {
      const p = world(0, 4.9); b.obj({ type: 'exit', x: p.x, z: p.z, rot: rot + Math.PI, label: 'The Hollow Archive', to: 'archive1', toPoint: 'start' });
      const q = world(0, 1.5); b.points['from:archive1'] = { x: q.x, z: q.z, a: rot + Math.PI };
    }
  });

  // --- gate between the tollhouse and the crypt; barricade across the shortcut
  for (const e of b.edges) {
    const p = b.nodes[e.a]!, q = b.nodes[e.b]!;
    if (e.kind !== 'gated' && e.kind !== 'shortcut') continue;
    const f = e.kind === 'gated' ? 0.52 : 0.5;
    const x = p.x + (q.x - p.x) * f, z = p.z + (q.z - p.z) * f, a = angleTo(p.x, p.z, q.x, q.z);
    if (e.kind === 'gated') {
      b.obj({ id: 'tollGate', type: 'gate', x, z, rot: a, label: 'The Toll Gate', gate: 'toll', hx: 6.5, hz: 0.6 });
      const side = 4.2; for (const s of [-1, 1]) b.prop('pillar', x + Math.cos(a) * side * s, z - Math.sin(a) * side * s, a, 1.1);
    } else b.obj({ id: 'barricade', type: 'barricade', x, z, rot: a, label: 'Rotten Barricade', hx: 6.5, hz: 0.6 });
  }

  // --- encounters
  const deadEnd = (i: number) => b.edges.filter((e) => (e.a === i || e.b === i) && e.kind !== 'shortcut').length <= 1;
  const place = (i: number, comp: string[], ox: number, oz: number, extra: Partial<ZonePlan['packs'][number]> = {}) => {
    const n = b.nodes[i]!;
    let x = n.x + ox, z = n.z + oz;
    for (let k = 0; k < 40 && !b.isFree(x, z, 0.8); k++) { x = n.x + rng.range(-7, 7); z = n.z + rng.range(-7, 7); }
    b.packs.push({ id: b.id('pack'), x, z, members: comp.map((enemy, k) => { const a = k * 2.4 + rng.range(-0.3, 0.3), r = k === 0 ? 0 : 1.2 + 0.45 * k; return { enemy, dx: Math.cos(a) * r, dz: Math.sin(a) * r }; }), ...extra });
  };
  const deck = rng.shuffle(PACKS.march.slice());
  let di = 0; const draw = () => deck[di++ % deck.length]!;
  b.nodes.forEach((_, i) => {
    const t = role[i]!;
    if (t.role === 'gate' || t.role === 'crypt') return;
    if (t.role === 'waypoint') { place(i, ['crawler', 'crawler', 'crawler'], 5, 5); return; }
    if (t.role === 'toll') { b.packs.push({ id: 'boss:tollkeeper', x: b.nodes[i]!.x, z: b.nodes[i]!.z, members: [{ enemy: 'tollkeeper', dx: 0, dz: 0 }], tag: 'boss' }); return; }
    if (t.role === 'camp') { place(i, ['hound', 'hound', 'hound', 'hound'], 0, -2, { elite: 'champion', mods: 1, tag: 'camp' }); return; }
    if (t.role === 'event') { place(i, ['husk', 'crawler', 'crawler', 'crawler', 'archer'], 0, -5, { elite: 'champion', mods: 1, tag: 'event' }); return; }
    if (i === 1) { place(i, ['crawler', 'crawler', 'crawler', 'crawler'], 0, 0); place(i, ['crawler', 'crawler', 'crawler', 'archer'], rng.range(-6, 6), rng.range(3, 7)); return; }
    const a = rng.range(0, 6.28);
    place(i, draw(), Math.cos(a) * 4.5, Math.sin(a) * 4.5, veteran && rng.chance(0.4) ? { elite: 'champion', mods: 2 } : {});
    place(i, draw(), -Math.cos(a) * 6, -Math.sin(a) * 6);
    if (i % 2 === 0) place(i, rng.pick([['mite', 'mite', 'crawler'], ['crawler', 'crawler', 'crawler'], ['archer', 'crawler', 'crawler']]), Math.sin(a) * 7, -Math.cos(a) * 7);
  });
  // small roaming packs on longer links keep traversal from going quiet
  b.edges.filter((e) => e.kind === 'main' || e.kind === 'branch').forEach((e, k) => {
    if (e.a === 0 || k % 2) return;
    const p = b.nodes[e.a]!, q = b.nodes[e.b]!;
    if (role[e.b]!.role === 'toll') return;
    b.packs.push({ id: b.id('pack'), x: (p.x + q.x) / 2, z: (p.z + q.z) / 2, members: [{ enemy: 'crawler', dx: 0, dz: 0 }, { enemy: rng.pick(['crawler', 'mite', 'hound']), dx: 1.4, dz: 0.4 }, { enemy: 'crawler', dx: -1, dz: 1 }] });
  });

  // --- containers, braziers and dressing
  const freeNear = (i: number, r0: number, r1: number, rad: number): { x: number; z: number } | null => {
    const n = b.nodes[i]!;
    for (let k = 0; k < 30; k++) { const a = rng.range(0, 6.28), r = rng.range(r0, r1); const x = n.x + Math.cos(a) * r, z = n.z + Math.sin(a) * r; if (b.isFree(x, z, rad)) return { x, z }; }
    return null;
  };
  b.nodes.forEach((_, i) => {
    const t = role[i]!; if (t.role === 'gate') return;
    if (deadEnd(i) && t.role === 'field' || (t.role === 'field' && rng.chance(0.4))) { const p = freeNear(i, 5, 9, 0.9); if (p) b.obj({ type: 'chest', ...p, rot: rng.range(0, 6.28), label: 'Weathered Chest', tier: 1, hx: 0.5, hz: 0.35 }); }
    for (let k = rng.int(2, 4); k > 0; k--) { const p = freeNear(i, 5, t.r - 1, 0.5); if (p) b.obj({ type: 'urn', ...p, rot: rng.range(0, 6.28), label: 'Urn' }); }
    if (t.role === 'field' && rng.chance(0.55)) { const p = freeNear(i, 3, 7, 0.8); if (p) b.obj({ type: 'brazier', ...p, label: 'Pitch Cask' }); }
    if (t.role === 'vista' || (t.role === 'field' && rng.chance(0.18))) { const p = freeNear(i, 4, 8, 1); if (p) b.obj({ type: 'shrine', ...p, label: t.role === 'vista' ? 'Shrine of Stone' : 'Shrine of Embers', buff: t.role === 'vista' ? 'shrineStone' : 'shrineEmber', hx: 0.5, hz: 0.5 }); }
  });
  // borders: rocks and dead trees just past the walkable edge (walk-through dressing, already solid ground)
  for (let k = 0; k < 520; k++) {
    const x = rng.range(3, size - 3), z = rng.range(3, size - 3), d = sd(x, z);
    if (d > 0.6 && d < 7) b.props.push({ kind: rng.weighted(['tree', 'rock', 'boulder', 'treeBig', 'grass', 'stump', 'grave'], (q) => ({ tree: 5, rock: 4, boulder: 2, treeBig: 1.4, grass: 4, stump: 0.8, grave: 0.4 } as Record<string, number>)[q]!), x, z, rot: rng.range(0, 6.28), s: rng.range(0.7, 1.25) });
    else if (d < -1 && d > -9 && k % 3 === 0) b.props.push({ kind: rng.pick(['grass', 'grass', 'pebbles', 'pebbles', 'bones']), x, z, rot: rng.range(0, 6.28), s: rng.range(0.6, 1.2) });
  }
  // enemies never spawn on top of arrivals
  const st = b.points.start!;
  b.packs = b.packs.filter((p) => p.tag || dist(p.x, p.z, st.x, st.z) > 14);
  for (const p of b.packs) for (const m of p.members) if (!ENEMIES[m.enemy]) throw new Error(`unknown enemy ${m.enemy}`);
  const toll = b.nodes[last - 1]!;
  return b.done({ id: 'march', seed, name: 'The Soot March', subtitle: 'What the star left standing', theme: 'march', level: veteran ? [15, 18] : [1, 7], safe: false, height, arena: { x: toll.x, z: toll.z, r: toll.r, boss: 'tollkeeper' } });
}
export { SOLID };
