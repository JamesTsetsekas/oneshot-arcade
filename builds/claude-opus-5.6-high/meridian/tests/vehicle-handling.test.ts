import { beforeAll, describe, expect, it } from 'vitest';
import { floorAt } from '../src/sim/physics';
import { Vehicle } from '../src/vehicles/vehicle';
import { type Rig, makeRig } from './rig';

let rig: Rig;
beforeAll(async () => { rig = await makeRig(); });
describe('vehicle handling and ground queries', () => {
  it('heightfield matches analytic terrain orientation', () => {
    for (const [x, z] of [[-400, 400], [-290, 280], [-180, 400], [-400, 160]] as const) {
      const h = rig.p.cast({ x, y: 120, z }, { x: 0, y: -1, z: 0 }, 200, 2);
      expect(Math.abs(120 - h!.dist - rig.w.height(x, z))).toBeLessThan(0.4);
    }
  });
  it('left key goes left, right key goes right, and the handbrake slides without spinning out', () => {
    const go = (steer: number, hand: boolean): { yaw: number; slip: number } => {
      const v = new Vehicle(rig.p, rig.w, 'brigand', 0, 330, -70, -Math.PI / 2 - 0.02); v.driver = 'player'; v.ctl.throttle = 1; rig.run(v, 2.4);
      const y0 = v.yaw; v.ctl.steer = steer; v.ctl.hand = hand; v.ctl.throttle = 0.3; rig.run(v, 0.9);
      const wrap = (a: number): number => Math.atan2(Math.sin(a), Math.cos(a));
      const o = { yaw: wrap(v.yaw - y0), slip: Math.abs(wrap(Math.atan2(v.vel.x, v.vel.z) - v.yaw)) }; v.dispose(); return o;
    };
    const r = go(1, false), l = go(-1, false), h = go(1, true);
    expect(r.yaw).toBeGreaterThan(0.25); expect(l.yaw).toBeLessThan(-0.25);
    expect(r.slip).toBeLessThan(0.25);
    expect(h.yaw).toBeGreaterThan(r.yaw * 1.05); expect(h.slip).toBeGreaterThan(0.3); expect(h.slip).toBeLessThan(1.2);
  });
  it('floor lookup sees kerbs and the hill', () => {
    expect(floorAt(rig.w, rig.p.boxes, 50, 0, 0)).toBeCloseTo(0, 1);
    expect(floorAt(rig.w, rig.p.boxes, -400, 40, 400)).toBeGreaterThan(35);
  });
});
