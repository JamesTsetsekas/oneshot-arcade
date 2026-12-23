import { describe, expect, it } from 'vitest';
import { buildZone } from '../src/world/index';
import { validatePlan } from '../src/world/validate';
import { Nav } from '../src/sim/nav';
import type { ZoneId } from '../src/world/plan';

const ZONES: ZoneId[] = ['march', 'archive1', 'archive2', 'archive3'];
describe('zone generation', () => {
  it.each(ZONES)('%s passes validation for 20 seeds', (id) => { for (let s = 1; s <= 20; s++) expect(validatePlan(buildZone(id, s * 7919)), `${id} seed ${s * 7919}`).toEqual([]); });
  it('is deterministic for a seed and different across seeds', () => {
    for (const id of ZONES) { const a = JSON.stringify(buildZone(id, 42)), b = JSON.stringify(buildZone(id, 42)); expect(a === b, id).toBe(true); expect(a === JSON.stringify(buildZone(id, 43)), id).toBe(false); }
  });
  it('fixed zones validate too', () => { for (const id of ['refuge', 'cell', 'huntToll', 'huntEngine'] as ZoneId[]) expect(validatePlan(buildZone(id, 5)), id).toEqual([]); });
  it('veteran zones are higher level', () => { expect(buildZone('march', 3, true).level[0]).toBeGreaterThan(buildZone('march', 3, false).level[1]); });
});
describe('navigation', () => {
  const w = 12, h = 12, solid = new Uint8Array(w * 2 * h * 2); for (let z = 0; z < 20; z++) solid[z * w * 2 + 12] = solid[z * w * 2 + 13] = 1; // a wall with a gap at the far end
  const nav = new Nav({ w, h, solid });
  it('paths around a wall without crossing it', () => {
    expect(nav.clearLine(2, 2, 10, 2)).toBe(false); const p = nav.path(2, 2, 10, 2)!; expect(p.length).toBeGreaterThan(1); let q = { x: 2, z: 2 }; for (const n of p) { expect(nav.sight(q.x, q.z, n.x, n.z)).toBe(true); q = n; } expect(Math.hypot(q.x - 10, q.z - 2)).toBeLessThan(0.6);
  });
  it('flow field distance grows with the detour', () => { nav.computeFlow(10, 2, 40); expect(nav.flowDist(2, 2)).toBeGreaterThan(12); expect(nav.flowDist(9, 2)).toBeLessThan(2); });
  it('pushes a body out of a wall', () => { const p = { x: 5.9, z: 4 }; nav.resolve(p, 0.35); expect(p.x).toBeLessThanOrEqual(5.66); });
});
