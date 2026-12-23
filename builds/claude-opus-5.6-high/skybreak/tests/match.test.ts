import { describe, expect, it } from 'vitest';
import { Match } from '../src/server/match';
import { INTEREST_RADIUS, type ServerMsg, type Snapshot } from '../src/shared/protocol';
import { MODE } from '../src/shared/sim/state';
import { arena, getNav, online, pier, world } from './harness';

describe('a complete 24-seat match', () => {
  it('stages, flies, drops, closes in and ends with exactly one winner', () => {
    const m = new Match(world, getNav(), { seed: 4242, mode: 'solo', pace: 'swift', difficulty: 'standard', stagingTime: 2 }); m.fillBots(); expect(m.actors).toHaveLength(24);
    const phases: string[] = []; let armedAt100 = 0, maxPhase = 0;
    while (m.phase !== 'ended' && m.time < 900) {
      m.step(); if (phases.at(-1) !== m.phase) phases.push(m.phase); if (m.storm) maxPhase = Math.max(maxPhase, m.storm.index(m.time));
      if (Math.abs(m.time - 100) < 0.02) armedAt100 = m.aliveActors.filter((a) => a.sim.slots.some((s) => s?.k === 0)).length / m.aliveActors.length;
      for (const a of m.aliveActors) if (!Number.isFinite(a.sim.x + a.sim.y + a.sim.z)) throw new Error(`${a.name} left reality`);
    }
    expect(phases).toEqual(['staging', 'flight', 'battle', 'ended']); expect(maxPhase).toBeGreaterThanOrEqual(3); expect(armedAt100).toBeGreaterThan(0.7);
    expect(m.actors.filter((a) => a.place === 1)).toHaveLength(1); expect(m.aliveActors.length).toBeLessThanOrEqual(1); expect(m.deaths.length).toBeGreaterThanOrEqual(23);
    expect(m.deaths.filter((d) => d.cause === 'gun').length).toBeGreaterThan(8); expect(m.actors.reduce((s, a) => s + a.kills, 0)).toBeLessThanOrEqual(23);
    const t = m.tickMs.slice().sort((a, b) => a - b); expect(t[Math.floor(t.length * 0.95)]!).toBeLessThan(20);
  });
  it('replays exactly from the same seed', () => {
    const play = () => { const m = new Match(world, getNav(), { seed: 77, mode: 'solo', pace: 'swift', difficulty: 'fierce', stagingTime: 1 }); m.fillBots(); for (let i = 0; i < 30 * 150; i++) m.step(); return m.actors.map((a) => [a.name, a.alive, a.sim.x, a.sim.z, a.sim.hp, a.kills]); };
    expect(play()).toEqual(play());
  });
});

describe('interest management', () => {
  const lastSnap = (g: ServerMsg[]) => g.filter((q): q is Snapshot => q.t === 'snap').at(-1)!;
  it('never sends a distant player, their shots, or their loot', () => {
    const { m, a, msgs } = arena(2); Object.assign(a[1]!.sim, { x: 300, z: 300, y: 40 }); m.addLoot(300, 40, 300, { k: 0, id: 0, r: 0, n: 1 }); msgs[0]!.length = 0;
    for (let i = 0; i < 40; i++) m.step(); const s = lastSnap(msgs[0]!); expect(s.actors).toHaveLength(0); expect(JSON.stringify(msgs[0])).not.toContain('"loot+"');
    Object.assign(a[1]!.sim, { x: a[0]!.sim.x + 40, y: a[0]!.sim.y, z: a[0]!.sim.z }); for (let i = 0; i < 4; i++) m.step(); expect(lastSnap(msgs[0]!).actors.map((q) => q.id)).toEqual([a[1]!.id]);
  });
  it('gives a spectator only what the watched player could receive', () => {
    const { m, a, msgs } = arena(4); Object.assign(a[1]!.sim, { x: 0, z: 0 }); Object.assign(a[2]!.sim, { x: 40, z: 0 }); m.damage(a[0]!, 999, a[1]!, 'gun', 'torso', 0); for (let i = 0; i < 120; i++) m.step();
    const s = lastSnap(msgs[0]!), v = m.actors.find((q) => q.id === s.view)!; expect(s.view).toBe(a[1]!.id); expect(s.self).toBeNull();
    for (const q of s.actors) expect(Math.hypot(q.x - v.sim.x, q.z - v.sim.z)).toBeLessThan(INTEREST_RADIUS + 5); expect(s.actors.some((q) => q.id === a[3]!.id)).toBe(false);
  });
});

it('stays inside the network budget through a landing and first fights', () => {
  const o = online(); o.net.start({ name: 'Meter', outfit: 0, dye: 0, sail: 0, mode: 'solo', pace: 'standard', difficulty: 'standard', seed: 11 });
  const idle = () => ({ mx: 0, mz: 1, yaw: pier.yaw, pitch: -0.5, b: 0, slot: 0 });
  for (let i = 0; i < 60; i++) o.tick(1 / 60, idle); const m = o.room.match!; m.launch(); const me = [...m.sessions.values()][0]!.actor;
  for (let i = 0; i < 60 * 24; i++) o.tick(1 / 60, idle); Object.assign(me.sim, { x: 10, z: 20, y: world.terrain.height(10, 20) + 2, mode: MODE.FOOT }); // Aerie Market, the busiest place
  o.bytes.down = o.bytes.up = 0; let peak = 0, last = 0; const T = 40;
  for (let s = 0; s < T; s++) { for (let i = 0; i < 60; i++) { me.sim.hp = 100; o.tick(1 / 60, () => ({ ...idle(), mz: 0 })); } peak = Math.max(peak, o.bytes.down - last); last = o.bytes.down; }
  const down = o.bytes.down / T / 1000, up = o.bytes.up / T / 1000; console.info(`network: ${down.toFixed(1)} KB/s down (peak second ${(peak / 1000).toFixed(1)}), ${up.toFixed(1)} KB/s up, uncompressed`);
  expect(down).toBeLessThan(45); expect(up).toBeLessThan(12);
});
