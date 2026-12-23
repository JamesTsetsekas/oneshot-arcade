/** Automated map analysis: route timings, spawn sightlines, callout coverage, stuck points, plus an SVG plan for docs. */
import { writeFileSync, mkdirSync } from 'node:fs';
import { getAnnex, zoneAt, WORLD } from '../src/map/annex';
import { CollisionWorld, collisionHash, seeThrough } from '../src/sim/collision';
import { NavGrid } from '../src/map/nav';
import { analyze } from '../src/map/analysis';

const map = getAnnex();
const world = new CollisionWorld(map.solids);
const t = performance.now();
const nav = new NavGrid(world, map);
console.log('solids', map.solids.length, 'collidable', world.solids.length, 'nav nodes', nav.size, 'nav ms', (performance.now() - t).toFixed(0), 'hash', collisionHash(map.solids));
console.log(analyze(map, world, nav));
void seeThrough; void zoneAt;

mkdirSync('oneshot', { recursive: true });
const S = 12; const X = (x: number) => (x - WORLD.x0 + 1) * S, Z = (z: number) => (WORLD.z1 - z + 1) * S;
let svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${74 * S}" height="${74 * S}" style="background:#14181d">`;
for (let i = 0; i < nav.size; i++) svg += `<rect x="${X(nav.x[i]) - 2.4}" y="${Z(nav.z[i]) - 2.4}" width="4.8" height="4.8" fill="${nav.crouch[i] ? '#d80' : nav.y[i] > 2 ? '#69c' : nav.y[i] > 0.9 ? '#486' : '#2d3a44'}"/>`;
for (const s of map.solids) {
  if (s.deco || s.y + s.hy < 0.3 || s.y - s.hy > 2.2) continue;
  const c = s.surface === 'glass' ? '#7df' : s.surface === 'thin' ? '#fa3' : s.surface === 'foliage' ? '#3a5' : s.surface === 'crate' ? '#b95' : '#ccd';
  if (s.kind === 'cyl') svg += `<circle cx="${X(s.x)}" cy="${Z(s.z)}" r="${s.hx * S}" fill="${c}" fill-opacity=".55"/>`;
  else svg += `<rect x="${-s.hx * S}" y="${-s.hz * S}" width="${s.hx * 2 * S}" height="${s.hz * 2 * S}" transform="translate(${X(s.x)} ${Z(s.z)}) rotate(${(s.yaw * 180) / Math.PI})" fill="${c}" fill-opacity=".55"/>`;
}
for (const v of map.vaults) svg += `<rect x="${X(v.x0)}" y="${Z(v.z1)}" width="${(v.x1 - v.x0) * S}" height="${(v.z1 - v.z0) * S}" fill="none" stroke="#fa3" stroke-width="2"/>`;
for (const z of map.zones) svg += `<text x="${X((z.x0 + z.x1) / 2)}" y="${Z((z.z0 + z.z1) / 2)}" fill="#fff" font-size="11" text-anchor="middle">${z.name}</text>`;
writeFileSync(process.argv[2] ?? '.w/plan.svg', svg + '</svg>');
