import { describe, expect, it } from 'vitest';
import { fieldCandidates, Storm } from '../src/server/storm';
import { dist2 } from '../src/shared/math';
import { buildWorld } from '../src/shared/world/layout';
import { coastDist, PLACES } from '../src/shared/world/terrain';
import { getNav, world } from './harness';

describe('the Highwake', () => {
  it('builds identically every time', () => expect(buildWorld(true).mapHash).toBe(world.mapHash));
  it('has every named place standing on dry, reachable land', () => { const nav = getNav(); for (const p of PLACES) { const c = nav.nearestFree(p.x, p.z, 24); expect(c, p.name).toBeGreaterThanOrEqual(0); } });
  it('offers enough loot, with ground chests a bot can walk to', () => {
    expect(world.layout.sockets.length).toBeGreaterThan(200); expect(world.layout.containers.length).toBeGreaterThan(80); const nav = getNav();
    for (const c of world.layout.containers) if (c.ground) expect(nav.nearestFree(c.x, c.z, 3), `${c.x},${c.z}`).toBeGreaterThanOrEqual(0);
  });
  it('never buries a socket, chest or spawn inside solid matter', () => { for (const s of [...world.layout.sockets, ...world.layout.containers]) { const f = world.col.floor(s.x, s.z, s.y + 0.5).y; expect(Math.abs(f - s.y), `${s.x},${s.z}`).toBeLessThan(0.3); } for (const p of world.layout.pier.spawns) expect(world.col.fits(p.x, p.y + 0.1, p.z, 0.35, 1.8)).toBe(true); });
  it('has no holes: the collision floor exists under the whole island', () => { for (let x = -590; x <= 590; x += 11) for (let z = -590; z <= 590; z += 11) { const f = world.col.floor(x, z, 400).y; expect(Number.isFinite(f) && f > -30).toBe(true); } });
});

describe('Riftstorm', () => {
  const nav = getNav(), cands = fieldCandidates(world, nav);
  it('has plenty of authored centres', () => expect(cands.length).toBeGreaterThan(25));
  it('stays contained, on land and reachable for 300 seeds', () => {
    for (let seed = 0; seed < 300; seed++) {
      const st = new Storm(seed, cands, 0, 1);
      st.legs.forEach((l, i) => {
        if (i < 5) expect(dist2(l.ax, l.az, l.bx, l.bz) + l.br).toBeLessThanOrEqual(l.ar + 0.01);
        expect(coastDist(l.bx, l.bz)).toBeGreaterThan(40); expect(nav.nearestFree(l.bx, l.bz, 12)).toBeGreaterThanOrEqual(0); if (i) expect(l.t0).toBe(st.legs[i - 1]!.t2);
        // A moving edge must never outrun a runner.
        expect((dist2(l.ax, l.az, l.bx, l.bz) + l.ar - l.br) / Math.max(1, l.t2 - l.t1)).toBeLessThan(5.8);
      });
      expect(st.circle(1e5).r).toBe(0);
    }
  });
  it('hurts nobody before the first contraction', () => { const st = new Storm(1, cands, 10, 1); expect(st.circle(50).active).toBe(false); expect(st.circle(105).active).toBe(true); });
});
