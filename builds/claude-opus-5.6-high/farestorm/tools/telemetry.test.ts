// Prints a telemetry sheet per taxi: `npx vitest run --config tools/vitest.tools.ts`
import { test } from "vitest";
import { buildCity } from "../src/world/city";
import { buildPhysics, initPhysics, RAPIER, DT, G_WORLD } from "../src/sim/physics";
import { Vehicle } from "../src/vehicle/vehicle";
import { TAXIS, TAXI_IDS } from "../src/vehicle/taxis";
import { NO_INPUT, DriveInput } from "../src/vehicle/input";

test("telemetry", async () => {
  await initPhysics();
  const t0 = performance.now(); const city = buildCity(); console.log("city ms", (performance.now() - t0).toFixed(0), "buildings", city.buildings.length, "spots", city.spots.length, "props", city.props.length, "boxes", city.boxes.length);
  const t1 = performance.now(); const pwCity = buildPhysics(city); pwCity.world.step(); console.log("physics ms", (performance.now() - t1).toFixed(0));
  const flat = () => { const world = new RAPIER.World({ x: 0, y: -21, z: 0 }); world.timestep = DT; const c = world.createCollider(RAPIER.ColliderDesc.cuboid(3000, 1, 3000).setTranslation(0, -1, 0).setCollisionGroups(G_WORLD)); return { world, surfaceOf: new Map([[c.handle, "asphalt" as const]]) }; };
  for (const id of TAXI_IDS) {
    const mk = () => { const pw = flat(); const v = new Vehicle(pw, TAXIS[id], { x: 0, y: 0, z: 0 }, 0, { stability: true, steer: true, easyDrift: false }); const ev: string[] = []; const run = (i: Partial<DriveInput>, s: number, f?: (t: number) => boolean | void) => { for (let k = 0; k < s * 60; k++) { v.pre({ ...NO_INPUT, ...i }, (e) => ev.push(e.t)); pw.world.step(); v.post(() => null, (e) => ev.push(e.t)); if (f && f(k / 60)) return k / 60; } return s; }; return { v, run, ev }; };
    let s = mk(); s.run({}, 1); const h = s.v.pos.y;
    const t100 = s.run({ throttle: 1 }, 20, () => s.v.kmh >= 100); s.run({ throttle: 1 }, 15); const top = s.v.kmh;
    s = mk(); s.run({}, 1); s.run({ throttle: 1 }, 20, () => s.v.kmh >= 100); const z = s.v.pos.z; s.run({ brake: 1 }, 5, () => s.v.speed < 0.3); const bd = s.v.pos.z - z;
    s = mk(); s.run({}, 1); s.run({ brake: 1 }, 0.2); s.run({}, 0.05); s.run({ throttle: 1 }, 1); const surge = s.v.kmh; s = mk(); s.run({}, 1); s.run({ throttle: 1 }, 1); const nosurge = s.v.kmh;
    const row: string[] = [];
    for (const kmh of [50, 75, 100, 130]) {
      const turn = (hand: boolean) => { const q = mk(); q.run({}, 0.5); q.run({ throttle: 1 }, 20, () => q.v.kmh >= kmh); const a0 = Math.atan2(q.v.vel.x, q.v.vel.z), p = { ...q.v.pos }; if (hand) q.run({ throttle: 1, steer: 1, hand: true }, 0.15); let peak = 0; const tt = q.run({ throttle: 1, steer: 1 }, 6, () => { peak = Math.max(peak, Math.abs(q.v.slip)); const a = Math.atan2(q.v.vel.x, q.v.vel.z) - a0; return Math.abs(a) >= Math.PI / 2; }); const out = q.v.kmh; const kPeak = (peak * 57.3).toFixed(0); const fwd = q.v.pos.z - p.z; q.run({ throttle: 1, steer: -1 }, 0.3); q.run({ throttle: 1 }, 1); return `${tt.toFixed(2)}s ${fwd.toFixed(0)}m ${out.toFixed(0)}km/h ${kPeak}deg ${q.ev.filter((e) => e.startsWith("drift")).join("/")} slipAfter ${(q.v.slip * 57.3).toFixed(1)}`; };
      row.push(`  @${kmh}: grip ${turn(false)} | drift ${turn(true)}`);
    }
    console.log(`${id}: ride ${h.toFixed(2)} 0-100 ${t100.toFixed(2)}s top ${top.toFixed(0)} brake100 ${bd.toFixed(1)}m surge1s ${surge.toFixed(0)} vs ${nosurge.toFixed(0)}\n${row.join("\n")}`);
  }
});
