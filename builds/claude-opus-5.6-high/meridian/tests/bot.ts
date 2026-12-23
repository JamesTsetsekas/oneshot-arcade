import { type P2, dist2, yawOf } from '../src/core/math';
import { Sim } from '../src/session/sim';
import { FIXED_DT, Physics } from '../src/sim/physics';
import { type PlayerInput, emptyInput } from '../src/sim/types';
import { AiDriver } from '../src/vehicles/driver';
import { World } from '../src/world/world';

let world: World | null = null;
export async function makeSim(seed = 3, populated = true): Promise<Sim> {
  await Physics.init(); world ??= new World();
  const s = new Sim(world, seed);
  if (!populated) clearCity(s);
  return s;
}
export function clearCity(s: Sim): void { s.traffic.target = 0; s.traffic.parkedTarget = -99; s.peds.target = 0; for (const c of [...s.traffic.cars]) s.removeVehicle(c.v); for (const v of [...s.vehicles]) if (!v.playerOwned) s.removeVehicle(v); s.peds.list = []; }

/** Plays through the same PlayerInput a human produces: no teleports, no direct state changes. */
export class Bot {
  private ai: AiDriver | null = null; private path: P2[] = []; private goal: P2 | null = null; private repath = 0; log: string[] = [];
  constructor(readonly s: Sim) {}
  tick(f: (i: PlayerInput) => void): void { const i = emptyInput(); f(i); this.s.step(i); }
  wait(sec: number): void { for (let t = 0; t < sec; t += FIXED_DT) this.tick(() => {}); }
  until(cond: () => boolean, max: number, f: (i: PlayerInput) => void = () => {}): boolean { for (let t = 0; t < max; t += FIXED_DT) { if (cond()) return true; this.tick(f); } return cond(); }
  steer(i: PlayerInput, to: P2, sprint = false): void {
    const p = this.s.player.pos; this.repath -= FIXED_DT;
    if (!this.goal || dist2(this.goal.x, this.goal.z, to.x, to.z) > 1 || this.repath <= 0) { this.goal = { ...to }; this.path = this.s.world.nav.path(p.x, p.z, to.x, to.z, 60000) ?? [to]; this.repath = 1.5; }
    while (this.path.length > 1 && dist2(this.path[0]!.x, this.path[0]!.z, p.x, p.z) < 0.6) this.path.shift();
    const q = this.path[0] ?? to; i.camYaw = yawOf(q.x - p.x, q.z - p.z); i.mz = dist2(p.x, p.z, to.x, to.z) > 0.4 ? 1 : 0; i.sprint = sprint;
  }
  walk(to: P2, r = 0.9, max = 60, sprint = false): boolean { return this.until(() => dist2(this.s.player.pos.x, this.s.player.pos.z, to.x, to.z) < r, max, (i) => this.steer(i, to, sprint)); }
  drive(to: P2, r: number, speed = 13, max = 200, done?: () => boolean): boolean {
    const v = this.s.player.vehicle; if (!v) return false; this.ai = new AiDriver(v, this.s.world, this.s.phys);
    return this.until(() => (done ? done() : dist2(v.pos.x, v.pos.z, to.x, to.z) < r && v.speed < 1) || this.s.player.vehicle !== v, max, (i) => { const d = dist2(v.pos.x, v.pos.z, to.x, to.z); if (d < r * 0.7) this.ai!.stop(); else this.ai!.follow(FIXED_DT, to, d < 26 ? 5 : speed, 2.5); i.throttle = v.ctl.throttle; i.brake = v.ctl.brake; i.steer = v.ctl.steer; i.hand = v.ctl.hand; });
  }
  hold(sec: number): void { let first = true; for (let t = 0; t < sec; t += FIXED_DT) { this.tick((i) => { i.interact = first; i.interactHeld = true; }); first = false; } }
  mount(): boolean { this.hold(0.1); return this.until(() => !!this.s.player.vehicle, 3); }
  exit(): void { this.tick((i) => { i.vehicle = true; }); this.wait(0.4); }
}
