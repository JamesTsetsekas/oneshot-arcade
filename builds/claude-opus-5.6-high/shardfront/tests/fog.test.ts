import { describe, expect, it } from 'vitest';
import { AiView } from '../src/ai/view';
import { buildSnapshot } from '../src/host/snapshot';
import { DEFS } from '../src/faction-data';
import { F, FL, STRIDE } from '../src/network-protocol/snapshot';
import { Rig } from './helpers';

const rows = (r: Rig, p: number) => { const s = buildSnapshot(r.sim, p, false, r.sim.events, [], true); return Array.from({ length: s.count }, (_, i) => ({ id: s.rows[i * STRIDE + F.id], type: s.rows[i * STRIDE + F.type], owner: s.rows[i * STRIDE + F.owner], flags: s.rows[i * STRIDE + F.flags], hp: s.rows[i * STRIDE + F.hp], x: s.rows[i * STRIDE + F.x] })); };

describe('fog of war', () => {
  it('never puts a hidden enemy in the snapshot', () => {
    const r = new Rig('skirmish').run(200);
    expect(rows(r, 0).filter((q) => q.owner === 1)).toHaveLength(0);
    expect(rows(r, 1).filter((q) => q.owner === 0)).toHaveLength(0);
  });
  it('remembers seen structures as ghosts with stale health, and forgets units', () => {
    const r = new Rig();
    const pod = r.struct('needlepod', 1, 66, 102);
    const beast = r.unit('thornling', 1, 67, 99);
    r.cmd({ k: 'hold', ids: [beast] }, 1);
    const eye = r.unit('kestrel', 0, 57, 102);
    r.cmd({ k: 'fmove', ids: [eye], x: 50, z: 102 });
    r.run(8);
    expect(rows(r, 0).some((q) => q.id === pod && !(q.flags & FL.ghost))).toBe(true);
    r.sim.remove(r.slot(eye), false);
    r.run(8);
    r.sim.e.hp[r.slot(pod)] = 100;
    r.run(8);
    const g = rows(r, 0).find((q) => q.id === pod)!;
    expect(g.flags & FL.ghost).toBeTruthy();
    expect(g.hp).toBe(500);
    expect(rows(r, 0).some((q) => q.id === beast)).toBe(false);
    // Destroyed out of sight: the ghost stays until the spot is seen again.
    r.sim.remove(r.slot(pod), true);
    r.run(8);
    expect(rows(r, 0).some((q) => q.id === pod)).toBe(true);
    r.unit('kestrel', 0, 62, 102);
    r.run(8);
    expect(rows(r, 0).some((q) => q.id === pod)).toBe(false);
  });
  it('hides events outside vision and private notices of the other side', () => {
    const r = new Rig();
    r.sim.events = [{ k: 'shot', x: 130, z: 30, p: -1 }, { k: 'alert.base', x: 24, z: 135, p: 1 }, { k: 'shot', x: 24, z: 130, p: -1 }];
    const s = buildSnapshot(r.sim, 0, false, r.sim.events, [], false);
    expect(s.events).toHaveLength(1);
  });
  it('blocks sight up a cliff and from outside into brush', () => {
    const r = new Rig();
    // Below the main plateau, close to its edge.
    r.unit('bulwark', 0, 60, 118);
    r.struct('needlepod', 1, 49, 122);
    r.run(8);
    expect(r.sim.vision.visible(0, 49, 122)).toBe(false);
    const u = r.unit('thornling', 1, 80, 142);
    r.cmd({ k: 'hold', ids: [u] }, 1);
    r.unit('bulwark', 0, 71, 142);
    r.run(8);
    expect(r.sim.sees(0, r.slot(u))).toBe(false);
  });
  it('conceals Sensor Spikes until a Glimmerwing is near', () => {
    const r = new Rig();
    const k = r.unit('kestrel', 0, 60, 100);
    r.cmd({ k: 'cast', ids: [k], a: 'spike', x: 64, z: 100 });
    r.run(40);
    r.unit('thornling', 1, 66, 102);
    r.run(4);
    const spike = () => rows(r, 1).some((q) => q.type === 205);
    expect(spike()).toBe(false);
    r.unit('glimmerwing', 1, 67, 100);
    r.run(4);
    expect(spike()).toBe(true);
  });
});

describe('AI information', () => {
  it('has identical view and identical commands whatever happens out of its sight', () => {
    const play = (secret: boolean) => {
      const r = new Rig('skirmish');
      // A second match where the human hides twenty extra units and a base in the far corner.
      if (secret) { for (let i = 0; i < 20; i++) r.unit('bulwark', 0, 10 + (i % 5) * 2, 146 + Math.floor(i / 5) * 2); r.struct('assemblybay', 0, 36.5, 142.5); }
      const v = new AiView(r.sim, 1);
      r.run(400);
      return JSON.stringify({ s: v.sightings(), k: v.known().filter((g) => g.owner === 0) });
    };
    expect(play(true)).toBe(play(false));
  });
  it('sees an enemy only while it is in vision', () => {
    const r = new Rig();
    const v = new AiView(r.sim, 1);
    const u = r.unit('bulwark', 0, 128, 40);
    r.run(4);
    expect(v.sightings().map((s) => s.id)).toContain(u);
    expect(v.sightings().every((s) => s.structure || DEFS.includes(s.def))).toBe(true);
    r.sim.e.x[r.slot(u)] = 40;
    r.sim.e.z[r.slot(u)] = 120;
    r.run(4);
    expect(v.sightings().map((s) => s.id)).not.toContain(u);
  });
});
