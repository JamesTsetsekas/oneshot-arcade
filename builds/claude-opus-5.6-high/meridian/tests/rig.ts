import { FIXED_DT, Physics } from '../src/sim/physics';
import { VEHICLES, type VehicleId } from '../src/vehicles/specs';
import { Vehicle } from '../src/vehicles/vehicle';
import { World } from '../src/world/world';
import { expect, it } from 'vitest';

export interface Rig { w: World; p: Physics; run(v: Vehicle, sec: number, f?: () => void): void }
export async function makeRig(): Promise<Rig> {
  await Physics.init();
  const w = new World(), p = new Physics(w);
  p.step();
  return { w, p, run(v, sec, f) { for (let t = 0; t < sec; t += FIXED_DT) { f?.(); v.drive(FIXED_DT); p.step(); v.post(FIXED_DT); } } };
}
/** Shared checklist for one vehicle; suites split the fleet so files run in parallel. */
export function drivesProperly(rig: () => Rig, id: VehicleId): void {
  it(`${VEHICLES[id].name} settles, accelerates, brakes and stays intact`, () => {
    const { w, p, run } = rig();
    const v = new Vehicle(p, w, id, 0xffffff, 47, -76, 0); v.driver = 'player';
    run(v, 1);
    expect(Math.abs(v.pos.y - w.height(v.pos.x, v.pos.z) - v.spec.com)).toBeLessThan(0.06);
    expect(v.speed).toBeLessThan(0.3);
    v.ctl.throttle = 1; run(v, 4.5);
    const vmax = v.speed; expect(vmax).toBeGreaterThan(12); expect(vmax).toBeLessThan(v.spec.top + 3);
    v.ctl.throttle = 0; v.ctl.brake = 1; let stop = 0;
    run(v, 4, () => { if (v.speed > 0.6 && v.fwdSpeed > 0) stop += FIXED_DT; if (v.fwdSpeed < 0.5) v.ctl.brake = 0; });
    expect(stop).toBeLessThan(vmax / 5);
    expect(v.pos.y).toBeLessThan(4);
    v.dispose();
  });
}
