import { describe, expect, it } from 'vitest';
import { LabTransport } from '../src/client/transport';
import { B, MODE } from '../src/shared/sim/state';
import { onPier, online, pier } from './harness';

const join = { name: 'Tester', outfit: 0, dye: 0, sail: 0, mode: 'practice' as const, pace: 'standard' as const, difficulty: 'standard' as const, seed: 5 };
const idle = () => ({ mx: 0, mz: 0, yaw: pier.yaw, pitch: 0, b: 0, slot: 0 });

describe('prediction on a clean link', () => {
  it('matches the server without visible corrections', () => {
    const o = online(); o.net.start(join);
    for (let i = 0; i < 60; i++) o.tick(1 / 60, idle);
    for (let i = 0; i < 600; i++) o.tick(1 / 60, () => ({ ...idle(), mz: 1, mx: Math.sin(i / 40), yaw: pier.yaw + Math.sin(i / 90), b: (i % 200 > 100 ? B.SPRINT : 0) | (i % 77 < 3 ? B.JUMP : 0) }));
    expect(o.net.maxCorrection).toBeLessThan(0.02); expect(o.net.hardSnaps).toBe(0);
  });
});

describe('network lab: 120 ms RTT, 25 ms jitter, 1% loss', () => {
  it('keeps corrections bounded, inputs unstuck and ammo authoritative', () => {
    let lab!: LabTransport; const o = online((t) => (lab = new LabTransport(t, 0.12, 0.025, 0.01)));
    let predictedShots = 0; o.net.predicted.onShot = () => { predictedShots++; };
    o.net.start(join);
    for (let i = 0; i < 120; i++) o.tick(1 / 60, idle);
    const a = o.room.match!.actors.find((q) => !q.dummy)!; a.sim.slots[0] = { k: 0, id: 0, r: 0, n: 30 };
    for (let i = 0; i < 30; i++) o.tick(1 / 60, idle);
    for (let i = 0; i < 1800; i++) o.tick(1 / 60, () => ({ ...idle(), mz: Math.sin(i / 60) > 0 ? 1 : -1, mx: Math.sin(i / 33) > 0 ? 1 : 0, yaw: pier.yaw + Math.sin(i / 70), b: (i % 300 < 120 ? B.SPRINT : 0) | (i % 140 < 4 ? B.JUMP : 0) | (i % 400 > 200 && i % 400 < 260 ? B.FIRE : 0) | (i % 260 < 30 ? B.CROUCH : 0) }));
    for (let i = 0; i < 90; i++) o.tick(1 / 60, idle);
    expect(lab.dropped).toBeGreaterThan(5);
    expect(o.net.hardSnaps).toBe(0); expect(o.net.maxCorrection).toBeLessThan(0.6);
    // Settled: both sides agree on where the player stands and that nothing is still held.
    expect(Math.hypot(a.sim.vx, a.sim.vz)).toBeLessThan(0.05);
    expect(Math.hypot(o.net.sim!.x - a.sim.x, o.net.sim!.z - a.sim.z)).toBeLessThan(0.02);
    expect(o.net.sim!.slots[0]!.n).toBe(a.sim.slots[0]!.n);
    expect(a.fired).toBeGreaterThan(10); expect(Math.abs(predictedShots - a.fired)).toBeLessThanOrEqual(2);
  });

  it('never duplicates an inventory action, even when it is retransmitted', () => {
    const o = online((t) => new LabTransport(t, 0.12, 0.025, 0.25)); // far worse loss forces retries
    o.net.start(join); for (let i = 0; i < 120; i++) o.tick(1 / 60, idle);
    const m = o.room.match!, a = m.actors.find((q) => !q.dummy)!;
    Object.assign(a.sim, onPier(0, -30)); a.sim.slots[0] = { k: 1, id: 0, r: 0, n: 4 }; const before = m.loot.size;
    for (let k = 0; k < 3; k++) { o.net.act({ a: 'drop', slot: 0, n: 1 }); for (let i = 0; i < 6; i++) o.tick(1 / 60, idle); }
    for (let i = 0; i < 240; i++) o.tick(1 / 60, idle);
    expect(a.sim.slots[0]!.n).toBe(1); expect([...m.loot.values()].filter((l) => l.s.k === 1 && l.s.id === 0 && l.s.n === 1)).toHaveLength(3); expect(m.loot.size).toBe(before + 3);
  });
});

describe('rooms', () => {
  it('rejects mismatched versions and maps', () => {
    const o = online(); let why = ''; o.net.onRejected = (w) => { why = w; };
    o.net.transport.send({ t: 'join', v: 999, mapHash: 0, ...join }); expect(why).toMatch(/version/);
    o.net.transport.send({ t: 'join', v: 1, mapHash: 1, ...join }); expect(why).toMatch(/Island data/);
  });
  it('gives a returning player their living seat back within the window', () => {
    const o = online(undefined, true); o.net.start({ ...join, mode: 'solo', token: 'abc' }); for (let i = 0; i < 30; i++) o.tick(1 / 60, idle);
    const m = o.room.match!, id = o.net.id; expect(m.actors).toHaveLength(24);
    o.net.transport.close(); expect(m.actor(id)!.bot).not.toBeNull();
    let back = 0; const c = o.room.connect((q) => { if (q.t === 'welcome') back = q.id; });
    o.room.handle(c, { t: 'join', v: 1, mapHash: m.world.mapHash, ...join, mode: 'solo', token: 'abc' });
    expect(o.room.match).toBe(m); expect(back).toBe(id); expect(m.actor(id)!.bot).toBeNull();
  });
  it('seats a second human in place of a bot during staging and refuses after launch', () => {
    const o = online(undefined, true); o.net.start({ ...join, mode: 'solo' }); o.tick(0.1, idle);
    const m = o.room.match!; let why = ''; const mk = () => o.room.connect((q) => { if (q.t === 'reject') why = q.why; });
    o.room.handle(mk(), { t: 'join', v: 1, mapHash: m.world.mapHash, ...join, mode: 'solo' });
    expect(m.actors).toHaveLength(24); expect(m.actors.filter((a) => !a.bot)).toHaveLength(2);
    m.launch(); o.room.handle(mk(), { t: 'join', v: 1, mapHash: m.world.mapHash, ...join, mode: 'solo' }); expect(why).toMatch(/already launched/);
  });
  it('drops malformed and flooding input', () => {
    const o = online(); o.net.start(join); o.tick(0.1, idle); const m = o.room.match!, a = m.actors.find((q) => !q.dummy)!, x = a.sim.x;
    o.net.transport.send({ t: 'in', cmds: [{ seq: 1e6, dt: NaN, mx: 1, mz: 1, yaw: 0, pitch: 0, b: 0, slot: 0, vt: 0 }] });
    o.net.transport.send({ t: 'in', cmds: Array.from({ length: 400 }, (_, i) => ({ seq: 1e6 + i, dt: 0.05, mx: 0, mz: 1, yaw: 0, pitch: 0, b: 0, slot: 0, vt: 0 })) });
    m.step(); expect(Math.hypot(a.sim.x - x)).toBeLessThan(2.2); // the time budget caps a speed hack
    expect(a.sim.mode).toBe(MODE.FOOT);
  });
});
