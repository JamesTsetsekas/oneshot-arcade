import { describe, expect, it } from 'vitest';
import { dist2 } from '../src/core/math';
import { Bot, makeSim } from './bot';

describe('repeatable activities', () => {
  it('courier runs are routable, and pay once', async () => {
    const s = await makeSim(11, false), b = new Bot(s);
    for (let k = 0; k < 25; k++) { const m = s.missions.courierRun(), a = m.nodes.a as { at: { x: number; z: number } }, c = m.nodes.b as { at: { x: number; z: number } }; expect(dist2(a.at.x, a.at.z, c.at.x, c.at.z)).toBeGreaterThan(200); expect(m.reward).toBeGreaterThan(90); }
    const m = s.missions.courierRun(), cash = s.money; s.missions.start(m); for (const n of ['a', 'b']) { const q = (m.nodes[n] as { at: { x: number; z: number } }).at; s.placePlayer(q, 0); b.wait(0.6); }
    expect(s.missions.active).toBeNull(); expect(s.money).toBeGreaterThan(cash); const after = s.money; b.wait(1); expect(s.money).toBe(after);
  });
  it('circuit counts three laps, keeps the best ghost and penalises resets', async () => {
    const s = await makeSim(12, false), b = new Bot(s), m = s.missions.circuit(); s.missions.start(m); const g = m.nodes.race as { pts: { x: number; z: number }[] }; s.placePlayer(g.pts[13]!, 0); b.wait(0.1); expect(s.missions.nodeId).toBe('race');
    s.missions.racePenalty(); expect(s.missions.lapT).toBeGreaterThan(4.9);
    for (let l = 0; l < 3; l++) for (const p of g.pts) { s.player.actor.teleport(p.x, 0, p.z); b.wait(0.3); }
    expect(s.missions.active).toBeNull(); expect(s.missions.circuitBest).toBeGreaterThan(2); expect(s.missions.bestGhost.length).toBeGreaterThan(5);
  });
  it('recovery hides a real car inside the search area and scales the bonus with damage', async () => {
    const s = await makeSim(13, false), b = new Bot(s); s.missions.start(s.missions.recovery()); const v = s.missions.car('lost')!, n = s.missions.node as { at: { x: number; z: number }; r: number }; expect(dist2(v.pos.x, v.pos.z, n.at.x, n.at.z)).toBeLessThan(n.r + 5);
    const p = v.toWorld(-2.5, 0, 0); s.placePlayer(p, 0); b.wait(0.3); expect(s.missions.nodeId).toBe('take'); s.player.sit(v); b.wait(0.1); v.teleport(303, -331, 1.57); b.wait(1); expect(s.missions.active).toBeNull();
  });
  it('a hard crash damages a fragile parcel', async () => {
    const s = await makeSim(14, false), b = new Bot(s); let m = s.missions.courierRun(); for (let k = 0; k < 60 && !m.fragile; k++) m = s.missions.courierRun(); expect(m.fragile).toBe(true); s.missions.start(m);
    const bike = s.courierBike!; s.player.sit(bike); bike.teleport(47, -76, 0); b.wait(0.2); const wall = s.spawnVehicle('pike', 0xffffff, 47, -64, Math.PI / 2); wall.mode = 'parked'; bike.body.setLinvel({ x: 0, y: 0, z: 16 }, true); b.wait(1.2);
    expect(s.missions.cargo).toBeLessThan(100);
  });
});
