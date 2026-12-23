import { existsSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { analyze } from '../src/map/analysis';
import { getAnnex } from '../src/map/annex';
import { buildMapMesh } from '../src/map/mapmesh';
import { mapRuntime } from '../src/sim/room';

const { world, nav, hash } = mapRuntime(), map = getAnnex();
describe('Aperture Annex', () => {
  const rep = analyze(map, world, nav);
  it('has no spawn-to-spawn sight line, unreachable zone, one-way trap or narrow choke', () => { expect(rep.spawnSightlines).toBe(0); expect(rep.unreachableZones).toEqual([]); expect(rep.oneWayTraps).toBe(0); expect(rep.narrowChokes).toEqual([]); });
  it('gives defenders the vaults first', () => { expect(rep.seconds.defendToA).toBeLessThan(rep.seconds.attackToAMain); expect(rep.seconds.defendToB).toBeLessThan(rep.seconds.attackToBGlass); });
  it('every spawn point has standing room', () => { for (const s of [...map.spawns.attack, ...map.spawns.defend]) expect(world.fits(s.x, s.z, 0.33, s.y, 1.78, 0.42)).toBe(true); });
  it('ships lighting baked from exactly this geometry', () => { expect(existsSync('public/bake/meta.json')).toBe(true); const m = JSON.parse(readFileSync('public/bake/meta.json', 'utf8')); expect(m.hash).toBe(hash); expect(m.h).toBe(buildMapMesh(map.solids, world).lmH); });
});
