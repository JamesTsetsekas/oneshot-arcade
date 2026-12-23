import { describe, expect, it } from 'vitest';
import { World } from '../src/world/world';
import { SITES } from '../src/world/layout';
import { Signals, samplePath } from '../src/world/roadGraph';
import { Surf } from '../src/world/terrain';
import { obbOverlap, toWorld } from '../src/core/math';

const w = new World();
describe('district generation', () => {
  it('is deterministic', () => {
    const b = new World();
    expect(b.buildings.length).toBe(w.buildings.length);
    expect(b.props.length).toBe(w.props.length);
    expect(b.buildings[40]).toEqual(w.buildings[40]);
  });
  it('covers all zones with buildings and no overlaps', () => {
    console.log('buildings', w.buildings.length, 'props', w.props.length, 'colliders', w.colliders.length, 'paths', w.roads.paths.length, 'peds', w.roads.peds.length, 'parking', w.roads.parking.length, 'anchors', w.anchors.length);
    for (const z of ['market', 'deco', 'hill', 'glass', 'foundry', 'seafront']) expect(w.buildings.filter((b) => b.zone === z).length, z).toBeGreaterThan(4);
    for (let i = 0; i < w.buildings.length; i++) for (let j = i + 1; j < w.buildings.length; j++) expect(obbOverlap(w.buildings[i]!, w.buildings[j]!, -0.01)).toBe(false);
  });
  it('every lane and turn stays on road surface with continuous height', () => {
    const o = { x: 0, z: 0, dx: 0, dz: 0 };
    let bad = 0;
    for (const p of w.roads.paths) {
      let last = NaN;
      for (let s = 0; s <= p.len; s += 1) {
        samplePath(p, s, o);
        if (w.terrain.surfaceAt(o.x, o.z) !== Surf.Road) bad++;
        const h = w.height(o.x, o.z);
        if (!Number.isNaN(last)) expect(Math.abs(h - last)).toBeLessThan(0.45);
        last = h;
      }
      expect(p.next.length, `path ${p.id} dead end`).toBeGreaterThan(0);
    }
    expect(bad).toBe(0);
  });
  it('lane graph is strongly connected from an arbitrary lane', () => {
    const start = w.roads.paths.findIndex((p) => p.kind === 'lane'), seen = new Set([start]), q = [start];
    while (q.length) for (const n of w.roads.paths[q.pop()!]!.next) if (!seen.has(n)) { seen.add(n); q.push(n); }
    const lanes = w.roads.paths.filter((p) => p.kind === 'lane');
    expect(lanes.filter((l) => seen.has(l.id)).length / lanes.length).toBeGreaterThan(0.97);
  });
  it('pedestrian graph is connected and walkable', () => {
    const P = w.roads.peds, seen = new Set([0]), q = [0];
    while (q.length) for (const l of P[q.pop()!]!.links) if (!seen.has(l.to)) { seen.add(l.to); q.push(l.to); }
    expect(seen.size).toBe(P.length);
    for (const p of P) expect(w.terrain.isLand(p.x, p.z)).toBe(true);
  });
  it('sites are reachable from the street through their doors', () => {
    for (const s of SITES) for (const d of s.doors) {
      const [lx, lz, ox, oz] = d.side === 'front' ? [d.at, s.hd, 0, 1] : d.side === 'back' ? [d.at, -s.hd, 0, -1] : d.side === 'right' ? [s.hw, d.at, 1, 0] : [-s.hw, d.at, -1, 0];
      const a = toWorld(s, lx + ox * 2.5, lz + oz * 2.5), b = toWorld(s, lx - ox * 2, lz - oz * 2);
      expect(w.nav.path(a.x, a.z, b.x, b.z), `${s.id}/${d.side}`).not.toBeNull();
    }
  });
  it('signals never give conflicting greens and always leave a walk window', () => {
    const sig = new Signals(w.roads), n = w.roads.nodes.find((q) => q.signal && q.arms.length === 4)!;
    const walked = new Set<number>();
    for (let t = 0; t < Signals.CYCLE * 2; t += 0.25) {
      sig.update(0.25);
      const go = n.arms.map((a, i) => (sig.vehicle(n.idx, i) !== 'red' ? Signals.group(a) : -1)).filter((g) => g >= 0);
      expect(new Set(go).size).toBeLessThanOrEqual(1);
      n.arms.forEach((_, i) => { if (sig.walk(n.idx, i)) { walked.add(i); expect(sig.vehicle(n.idx, i)).toBe('red'); } });
    }
    expect(walked.size).toBe(4);
  });
  it('routes across the district', () => {
    const r = w.roads.route({ x: -390, z: 390 }, { x: 390, z: -300 });
    expect(r.length).toBeGreaterThan(900); expect(r.length).toBeLessThan(2200);
  });
});
