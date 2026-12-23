import { test } from "vitest";
import { buildCity } from "../src/world/city";
import { Nav } from "../src/world/nav";
import { initPhysics } from "../src/sim/physics";
import { Sim } from "../src/sim/sim";
import { Bot, BOTS } from "../src/sim/bot";
import { MODES } from "../src/session/modes";
test("trace", async () => {
  await initPhysics(); const city = buildCity(), nav = new Nav(city);
  for (const id of (process.env.IDS ?? "girder,ferryhold,seawall").split(",")) {
    const S = city.shortcuts.find((s) => s.def.id === id)!, sim = new Sim({ city, nav, mode: MODES.attract, taxi: "breaker", seed: 5, density: 0, crowd: 0 }), bot = new Bot(BOTS.fast), P = S.pts;
    sim.taxi.place({ ...P[0], y: P[0].y + 0.2 }, Math.atan2(P[2].x - P[0].x, P[2].z - P[0].z), 9); sim.taxi.tailwind = 100; bot.follow(P); console.log("==", id);
    while (sim.time < 10) { sim.step(bot.drive(sim, true)); const ev = sim.drain().filter((e) => ["collision", "land", "takeoff", "splash", "shortcut"].includes(e.t)).map((e) => e.t + ("impact" in e ? e.impact.toFixed(1) : "")); const t = sim.taxi; if (ev.length || sim.tick % 15 === 0) console.log(sim.time.toFixed(2), [t.pos.x, t.pos.y, t.pos.z].map((v) => v.toFixed(1)).join(","), "v", t.speed.toFixed(1), "g", t.grounded, "up", t.up.y.toFixed(2), "fy", t.fwd.y.toFixed(2), ev.join(" ")); if (ev.includes("shortcut")) break; }
    sim.dispose();
  }
});
