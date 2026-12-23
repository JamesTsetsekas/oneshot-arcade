import { MOVE } from '../content/rules';
import { WEAPONS } from '../content/weapons';
import type { CollisionWorld } from '../sim/collision';
import type { V3 } from '../sim/math';
import { zoneAt, type MapData } from './annex';
import type { NavGrid } from './nav';

export interface MapReport {
  seconds: Record<string, number>;
  spawnSightlines: number;
  uncalled: number;
  unreachableZones: string[];
  narrowChokes: string[];
  oneWayTraps: number;
  floatingRender: number;
}

const inRect = (x: number, z: number, r: { x0: number; x1: number; z0: number; z1: number }) => x >= r.x0 && x <= r.x1 && z >= r.z0 && z <= r.z1;

/** Pure map checks shared by the CLI report and the automated tests. */
export function analyze(map: MapData, world: CollisionWorld, nav: NavGrid): MapReport {
  const rifle = WEAPONS.aster.speed;
  const A: V3 = { x: -26.4, y: 0, z: 12 }, B: V3 = { x: 24.2, y: 0, z: 11.6 };
  const atk = map.spawns.attack[0], atkB = map.spawns.attack[3], def = map.spawns.defend[0], defB = map.spawns.defend[3];
  const avoid = (names: string[]) => (n: number) => { const z = zoneAt(map, nav.x[n], nav.y[n], nav.z[n]); return z && names.includes(z.name) ? 40 : 0; };
  const s = (a: V3, b: V3, no: string[] = []) => +(nav.length(a, b, no.length ? avoid(no) : undefined) / rifle).toFixed(1);
  const noMid = ['Core', 'Deck', 'Relay', 'Lab', 'Ramp', 'Spine'];
  const seconds = {
    attackToAMain: s(atk, { x: -28.2, y: 0, z: 2.6 }, noMid),
    attackToBGlass: s(atkB, { x: 30.6, y: 0, z: 0.6 }, noMid),
    attackToGantry: s(atk, { x: -18, y: 3.2, z: 3.4 }, noMid),
    attackToMid: s(atk, { x: -5.6, y: 0, z: -5 }),
    defendToA: s(def, A), defendToB: s(defB, B), defendToDeck: s(def, { x: 5, y: 1.6, z: 11 }),
    rotateSafe: s(A, B, ['Core', 'Deck', 'Relay', 'Lab', 'Spine']),
    rotateMid: s(A, B, ['Atrium', 'Archive', 'Greenway']),
  };
  // spawn sightlines: any spawn eye that sees any opposing spawn eye
  let spawnSightlines = 0;
  for (const a of map.spawns.attack) for (const d of map.spawns.defend) if (!world.blocked(a.x, MOVE.eye, a.z, d.x, MOVE.eye, d.z)) spawnSightlines++;
  // staging: can any Vault-A/B/deck position look into the attacker buy zone?
  const spawnEyes = map.spawns.attack;
  for (let i = 0; i < nav.size; i += 7) {
    if (nav.z[i] < 0) continue;
    for (const a of spawnEyes) if (!world.blocked(nav.x[i], nav.y[i] + MOVE.eye, nav.z[i], a.x, MOVE.eye, a.z)) spawnSightlines++;
  }
  let uncalled = 0; const reached = new Set<string>();
  for (let i = 0; i < nav.size; i++) { const z = zoneAt(map, nav.x[i], nav.y[i], nav.z[i]); if (z) reached.add(z.name); else uncalled++; }
  const unreachableZones = map.zones.filter((z) => !reached.has(z.name)).map((z) => z.name);
  // one-way traps: nodes that cannot get back to a spawn
  const rev: number[][] = Array.from({ length: nav.size }, () => []);
  for (let i = 0; i < nav.size; i++) for (let d = 0; d < 8; d++) { const l = nav.links[i * 8 + d]; if (l >= 0) rev[l].push(i); }
  const home = nav.nearest(map.spawns.defend[0]); const ok = new Uint8Array(nav.size); const q = [home]; ok[home] = 1;
  while (q.length) for (const p of rev[q.pop()!]) if (!ok[p]) { ok[p] = 1; q.push(p); }
  let oneWayTraps = 0; for (let i = 0; i < nav.size; i++) if (!ok[i]) oneWayTraps++;
  // choke width at each doorway
  const doors: [string, number, number, 'x' | 'z'][] = [['A Main', -28.2, 2, 'x'], ['B Glass', 30.2, 0, 'x'], ['Relay', -14, 6.5, 'z'], ['Lab', 14, 2.5, 'z'], ['Ramp', -5.75, -6, 'x'], ['Spine', 5, 13, 'x'], ['A North', -18.4, 24, 'x'], ['B North', 18, 22, 'x']];
  const narrowChokes: string[] = [];
  for (const [n, x, z, ax] of doors) {
    let w = 0; const y = n === 'Spine' ? 1.6 : 0;
    for (let o = -3; o <= 3; o += 0.1) if (world.fits(x + (ax === 'x' ? o : 0), z + (ax === 'z' ? o : 0), 0.05, y, MOVE.height, 0.05)) w += 0.1;
    if (w < 2.2) narrowChokes.push(`${n} ${w.toFixed(1)}m`);
  }
  // decorative trim must stay within 4 cm of a collidable surface unless it is overhead or a light
  let floatingRender = 0;
  for (const d of map.solids) {
    if (!d.deco || d.y - d.hy > 2.2 || d.hy < 0.03) continue;
    for (const sy of [-0.8, 0, 0.8]) for (const [sx, sz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      if (d.kind === 'cyl') continue;
      const lx = sx * Math.max(0, d.hx - 0.045), lz = sz * Math.max(0, d.hz - 0.045);
      const x = d.x + lx * d.cos + lz * d.sin, z = d.z - lx * d.sin + lz * d.cos, y = d.y + sy * d.hy;
      const near = [0, 0.05, -0.05].some((e) => world.inside(x + e, y, z) || world.inside(x, y, z + e) || world.inside(x, y + e, z));
      if (!near) floatingRender++;
    }
  }
  void inRect;
  return { seconds, spawnSightlines, uncalled, unreachableZones, narrowChokes, oneWayTraps, floatingRender };
}
