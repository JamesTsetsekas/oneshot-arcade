import { Bot, BOTS } from "../src/sim/bot";
import { DT, G_WORLD, initPhysics, RAPIER } from "../src/sim/physics";
import { Sim, SimOptions } from "../src/sim/sim";
import { ModeConfig, MODES } from "../src/session/modes";
import type { GameEvent } from "../src/core/events";
import { DriveInput, NO_INPUT } from "../src/vehicle/input";
import { TAXIS, TaxiId } from "../src/vehicle/taxis";
import { Vehicle } from "../src/vehicle/vehicle";
import { buildCity } from "../src/world/city";
import { Nav } from "../src/world/nav";

await initPhysics();
export const city = buildCity(), nav = new Nav(city);
export { Bot, BOTS, DT, MODES, NO_INPUT };
export const mk = (mode: ModeConfig, o: Partial<SimOptions> = {}): Sim => new Sim({ city, nav, mode, taxi: "breaker", seed: 1, ...o });
/** Step with a driver until `until` returns true or the time limit passes. Returns every event seen. */
export function run(sim: Sim, seconds: number, drive: (s: Sim, k: number) => Partial<DriveInput>, until?: (s: Sim) => boolean): GameEvent[] {
  const ev: GameEvent[] = []; for (let k = 0; k < seconds * 60 && !sim.over; k++) { sim.step({ ...NO_INPUT, ...drive(sim, k) }); ev.push(...sim.drain()); if (until?.(sim)) break; } return ev;
}
export const kinds = (ev: GameEvent[], t: GameEvent["t"]): number => ev.filter((e) => e.t === t).length;
/** One taxi on an endless flat plane. */
export function rig(id: TaxiId, easyDrift = false) {
  const world = new RAPIER.World({ x: 0, y: -21, z: 0 }); world.timestep = DT; const c = world.createCollider(RAPIER.ColliderDesc.cuboid(3000, 1, 3000).setTranslation(0, -1, 0).setCollisionGroups(G_WORLD)), pw = { world, surfaceOf: new Map([[c.handle, "asphalt" as const]]) };
  const v = new Vehicle(pw as never, TAXIS[id], { x: 0, y: 0, z: 0 }, 0, { stability: true, steer: true, easyDrift }), ev: GameEvent[] = [];
  const go = (i: Partial<DriveInput>, s: number, stop?: () => boolean): number => { for (let k = 0; k < s * 60; k++) { v.pre({ ...NO_INPUT, ...i }, (e) => ev.push(e)); world.step(); v.post(() => null, (e) => ev.push(e)); if (stop?.()) return k / 60; } return s; };
  go({}, 0.8); return { v, go, ev };
}
