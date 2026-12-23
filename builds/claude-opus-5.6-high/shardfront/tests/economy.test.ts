import { describe, expect, it } from 'vitest';
import { def } from '../src/faction-data';
import { K_NODE, MAX_QUEUE, T_ORE } from '../src/simulation-core/state';
import { Rig } from './helpers';

describe('economy', () => {
  it('starts with one headquarters, six workers and one scout per side', () => {
    const r = new Rig('skirmish');
    expect([r.ids('corerelay').length, r.ids('fabricator').length, r.ids('kestrel').length]).toEqual([1, 6, 1]);
    expect([r.ids('heartgrove', 1).length, r.ids('tender', 1).length, r.ids('glimmerwing', 1).length]).toEqual([1, 6, 1]);
  });
  it('mines ore, depletes seams by the same amount and keeps hauling', () => {
    const r = new Rig('skirmish');
    const left = () => { const E = r.sim.e; let n = 0; for (let e = 0; e < E.high; e++) if (E.kind[e] === K_NODE && E.type[e] === T_ORE) n += E.amount[e]; return n; };
    const before = left();
    r.run(20 * 60);
    const P = r.sim.players;
    expect(P[0].ore).toBeGreaterThan(300);
    const carried = r.sim.e.cargo.reduce((a, b) => a + b, 0);
    expect(before - left()).toBe(P[0].stats.oreMined + P[1].stats.oreMined + carried);
  });
  it('gathers Flux only after a tap is finished', () => {
    const r = new Rig('sandbox');
    r.sim.players[0].flux = 0;
    const [w, w2] = r.ids('fabricator');
    const vent = r.sim.map.entities.filter((e) => e.kind === 'vent').sort((a, b) => Math.hypot(a.x - 24, a.z - 135) - Math.hypot(b.x - 24, b.z - 135))[0];
    r.cmd({ k: 'build', ids: [w], a: 'fluxtap', x: vent.x, z: vent.z });
    expect(r.until(() => { const t = r.ids('fluxtap')[0]; return !!t && r.sim.e.progress[r.slot(t)] >= 1; }, 1200)).toBeGreaterThan(0);
    expect(r.sim.players[0].flux).toBe(0);
    r.cmd({ k: 'gather', ids: [w2], t: r.ids('fluxtap')[0] });
    r.run(400);
    expect(r.sim.players[0].flux).toBeGreaterThan(0);
  });
  it('charges, builds and refunds structures', () => {
    const r = new Rig('sandbox');
    const [w] = r.ids('fabricator');
    const ore = r.sim.players[0].ore;
    r.cmd({ k: 'build', ids: [w], a: 'gridpylon', x: 34.5, z: 137.5 });
    r.until(() => r.ids('gridpylon').length > 0, 400);
    expect(r.sim.players[0].ore).toBe(ore - def('gridpylon').ore);
    const id = r.ids('gridpylon')[0];
    expect(r.hp(id)).toBeLessThan(def('gridpylon').hp * 0.2);
    r.cmd({ k: 'cancelBuild', ids: [id] });
    r.run(2);
    expect(r.ids('gridpylon')).toHaveLength(0);
    expect(r.sim.players[0].ore).toBe(ore - def('gridpylon').ore + 60);
  });
  it('lets Chorus growth continue without its builder while Helix sites need one', () => {
    const grow = (f: 'helix' | 'chorus', s: string) => {
      const r = new Rig('sandbox', [f, 'helix']);
      const w = r.ids(f === 'helix' ? 'fabricator' : 'tender')[0];
      r.cmd({ k: 'build', ids: [w], a: s, x: 34.5, z: 137.5 });
      r.until(() => r.ids(s).length > 0, 400);
      r.run(30);
      r.cmd({ k: 'move', ids: [w], x: 20, z: 120 });
      r.run(20);
      const p = r.sim.e.progress[r.slot(r.ids(s)[0])];
      r.run(100);
      return r.sim.e.progress[r.slot(r.ids(s)[0])] - p;
    };
    expect(grow('helix', 'gridpylon')).toBe(0);
    expect(grow('chorus', 'rootnode')).toBeGreaterThan(0.2);
  });
  it('grants salvage pods once', () => {
    const r = new Rig('sandbox');
    const pod = r.sim.map.entities.find((e) => e.kind === 'pod')!;
    const ore = r.sim.players[0].ore;
    r.unit('bulwark', 0, pod.x + 1, pod.z);
    r.run(5);
    r.unit('bulwark', 0, pod.x, pod.z);
    r.run(5);
    expect(r.sim.players[0].ore).toBe(ore + 100);
  });
  it('captures a Watch Pylon in three seconds and shares its sight', () => {
    const r = new Rig('sandbox');
    const p = r.sim.map.entities.find((e) => e.kind === 'pylon')!;
    r.unit('bulwark', 0, p.x + 2.6, p.z);
    expect(r.events('alert.captured', 50)).toBe(0);
    expect(r.events('alert.captured', 30)).toBe(1);
    r.run(5);
    expect(r.sim.vision.visible(0, p.x, p.z - 6)).toBe(true);
  });
});

describe('production and supply', () => {
  it('pauses an item that would exceed supply and resumes it when supply arrives', () => {
    const r = new Rig('sandbox');
    const bay = r.struct('assemblybay', 0, 34.5, 138.5);
    for (let i = 0; i < 6; i++) r.cmd({ k: 'train', ids: [bay], a: 'bulwark' });
    r.run(20 * 90);
    expect(r.sim.players[0].supplyUsed).toBeLessThanOrEqual(16);
    const E = r.sim.e;
    expect(E.prod[r.slot(bay)][0]?.paused).toBe('supply');
    const made = r.ids('bulwark').length;
    r.struct('gridpylon', 0, 34.5, 131.5);
    r.run(20 * 20);
    expect(r.ids('bulwark').length).toBeGreaterThan(made);
  });
  it('refuses missing technology, missing money and overfull queues', () => {
    const r = new Rig('sandbox');
    const bay = r.struct('assemblybay', 0, 34.5, 138.5);
    r.cmd({ k: 'train', ids: [bay], a: 'arclancer' });
    r.run(1);
    expect(r.sim.e.prod[r.slot(bay)]).toHaveLength(0);
    for (let i = 0; i < 9; i++) r.cmd({ k: 'train', ids: [bay], a: 'kestrel' });
    r.run(1);
    expect(r.sim.e.prod[r.slot(bay)]).toHaveLength(MAX_QUEUE);
    r.sim.players[0].ore = 10;
    const hq = r.ids('corerelay');
    r.cmd({ k: 'train', ids: hq, a: 'fabricator' });
    r.run(1);
    expect(r.sim.e.prod[r.slot(hq[0])]).toHaveLength(0);
    expect(r.sim.players[0].ore).toBe(10);
  });
  it('cancels with a full refund, researches once, and honors rally points', () => {
    const r = new Rig('sandbox');
    const lab = r.struct('signalfoundry', 0, 34.5, 138.5);
    const ore = r.sim.players[0].ore;
    r.cmd({ k: 'train', ids: [lab], a: 'siege' });
    r.run(10);
    r.cmd({ k: 'cancelTrain', ids: [lab], n: 0 });
    r.run(1);
    expect(r.sim.players[0].ore).toBe(ore);
    r.cmd({ k: 'train', ids: [lab], a: 'siege' });
    r.run(1);
    r.cmd({ k: 'train', ids: [lab], a: 'siege' });
    r.run(def('signalfoundry').time * 20 + 200);
    expect(r.sim.players[0].techs).toEqual(['siege']);
    const bay = r.struct('assemblybay', 0, 40.5, 138.5);
    r.cmd({ k: 'rally', ids: [bay], x: 30, z: 122 });
    r.cmd({ k: 'train', ids: [bay], a: 'bulwark' });
    r.run(20 * 26);
    const b = r.ids('bulwark')[0];
    expect(Math.hypot(r.x(b) - 30, r.z(b) - 122)).toBeLessThan(5);
  });
});
