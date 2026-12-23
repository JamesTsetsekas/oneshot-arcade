import { describe, expect, it } from 'vitest';
import { DEFS } from '../src/faction-data';
import { K_UNIT } from '../src/simulation-core/state';
import { Rig } from './helpers';

function overlaps(r: Rig, only: number[]): number {
  const set = new Set(only.map((i) => r.slot(i)));
  const E = r.sim.e;
  let worst = 0;
  for (let a = 0; a < E.high; a++) for (let b = a + 1; b < E.high; b++) {
    if (!set.has(a) || !set.has(b) || E.kind[a] !== K_UNIT || E.kind[b] !== K_UNIT || DEFS[E.type[a]].hover !== DEFS[E.type[b]].hover) continue;
    const d = Math.hypot(E.x[a] - E.x[b], E.z[a] - E.z[b]);
    worst = Math.max(worst, 1 - d / (E.radius[a] + E.radius[b]));
  }
  return worst;
}

describe('navigation', () => {
  it('brings a mixed group of forty through the main ramp without anyone stuck for three seconds', () => {
    const r = new Rig('sandbox');
    const ids: number[] = [];
    const mix = ['bulwark', 'bulwark', 'kestrel', 'arclancer', 'aegisframe'];
    for (let i = 0; i < 40; i++) ids.push(r.unit(mix[i % 5], 0, 30 + (i % 8) * 2.2, 124 + Math.floor(i / 8) * 2.4));
    r.cmd({ k: 'move', ids, x: 35, z: 92 });
    r.run(1);
    const still = new Map<number, number>();
    let worst = 0;
    const last = new Map(ids.map((i) => [i, [r.x(i), r.z(i)]]));
    const arrived = r.until(() => {
      let all = true;
      for (const id of ids) {
        const e = r.slot(id);
        const [lx, lz] = last.get(id)!;
        const goal = r.sim.e.orders[e].length === 0;
        if (!goal) all = false;
        if (r.sim.tick % 20 === 0) { const moved = Math.hypot(r.x(id) - lx, r.z(id) - lz); still.set(id, goal || moved > 0.4 ? 0 : (still.get(id) ?? 0) + 1); worst = Math.max(worst, still.get(id)!); last.set(id, [r.x(id), r.z(id)]); }
      }
      return all;
    }, 20 * 60);
    expect(arrived).toBeGreaterThan(0);
    expect(worst).toBeLessThanOrEqual(3);
    for (const id of ids) expect(r.z(id)).toBeLessThan(106);
  });
  it('does not leave units overlapping after they settle', () => {
    const r = new Rig('sandbox');
    const ids = Array.from({ length: 30 }, (_, i) => r.unit(i % 3 ? 'thornling' : 'carapace', 1, 60 + (i % 6) * 0.3, 100 + Math.floor(i / 6) * 0.3));
    r.cmd({ k: 'move', ids, x: 62, z: 102 }, 1);
    r.run(20 * 8);
    expect(overlaps(r, ids)).toBeLessThan(0.16);
  });
  it('resolves two groups that meet head-on in the narrowest choke', () => {
    const r = new Rig('sandbox', ['helix', 'helix']);
    const a = Array.from({ length: 10 }, (_, i) => r.unit('bulwark', 0, 11.5 + (i % 3) * 1.8, 54 + Math.floor(i / 3) * 1.8));
    const b = Array.from({ length: 10 }, (_, i) => r.unit('bulwark', 0, 11.5 + (i % 3) * 1.8, 76 + Math.floor(i / 3) * 1.8));
    r.cmd({ k: 'move', ids: a, x: 13, z: 82 });
    r.cmd({ k: 'move', ids: b, x: 13, z: 50 });
    r.run(1);
    const t = r.until(() => [...a, ...b].every((i) => r.sim.e.orders[r.slot(i)].length === 0), 20 * 40);
    expect(t).toBeGreaterThan(0);
    expect(a.filter((i) => r.z(i) > 74).length).toBeGreaterThanOrEqual(9);
    expect(b.filter((i) => r.z(i) < 58).length).toBeGreaterThanOrEqual(9);
  });
  it('sends blocked orders to the nearest reachable point and lets scouts fly over chasms', () => {
    const r = new Rig('sandbox');
    const w = r.unit('bulwark', 0, 60, 100);
    r.cmd({ k: 'move', ids: [w], x: 48, z: 112 });
    r.run(20 * 25);
    expect(r.sim.e.orders[r.slot(w)]).toHaveLength(0);
    expect(r.sim.nav.blockedCell(Math.floor(r.x(w)), Math.floor(r.z(w)))).toBe(false);
    const g = r.unit('glimmerwing', 1, 44, 100);
    r.cmd({ k: 'move', ids: [g], x: 50, z: 128 }, 1);
    r.run(20 * 8);
    expect(Math.hypot(r.x(g) - 50, r.z(g) - 128)).toBeLessThan(2);
  });
  it('opens a new route when a crystal barrier breaks', () => {
    const r = new Rig('sandbox');
    const wall = r.sim.map.entities.filter((e) => e.kind === 'barrier' && e.x > 80);
    const before = r.sim.nav.pathLength(108, 144, 124, 144);
    const E = r.sim.e;
    for (let e = 0; e < E.high; e++) if (wall.some((w) => w.x === E.x[e] && w.z === E.z[e])) E.hp[e] = 0;
    r.run(2);
    expect(r.sim.nav.pathLength(108, 144, 124, 144)).toBeLessThan(before * 0.5);
  });
  it('honors queued waypoints and patrols', () => {
    const r = new Rig('sandbox');
    const u = r.unit('kestrel', 0, 60, 100);
    r.cmd({ k: 'move', ids: [u], x: 66, z: 100 });
    r.cmd({ k: 'move', ids: [u], x: 66, z: 108, q: true });
    r.run(1);
    expect(r.sim.e.orders[r.slot(u)]).toHaveLength(2);
    r.run(20 * 5);
    expect(Math.hypot(r.x(u) - 66, r.z(u) - 108)).toBeLessThan(1.5);
    r.cmd({ k: 'patrol', ids: [u], x: 60, z: 100 });
    r.run(20 * 12);
    expect(r.sim.e.orders[r.slot(u)][0]?.k).toBe('patrol');
  });
});
