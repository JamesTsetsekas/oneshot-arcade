import { test } from "vitest";
import { buildCity } from "../src/world/city";
import { Nav } from "../src/world/nav";
import { initPhysics } from "../src/sim/physics";
import { Sim } from "../src/sim/sim";
import { Bot, BOTS } from "../src/sim/bot";
import { MODES } from "../src/session/modes";
test("shortcuts", async () => {
  await initPhysics(); const city = buildCity(), nav = new Nav(city);
  for (const S of city.shortcuts) for (const rev of [false, true]) {
    const sim = new Sim({ city, nav, mode: MODES.attract, taxi: "breaker", seed: 5, density: 0, crowd: 0 }), bot = new Bot(BOTS.fast);
    const P = rev ? [...S.pts].reverse() : S.pts, a = P[0], b = P[1], c = P[2]; sim.taxi.place({ ...a, y: a.y + 0.2 }, Math.atan2(c.x - a.x, c.z - a.z), 9); sim.taxi.tailwind = 100; void b;
    bot.follow(P); let ok = false, minY = 99, air = 0, hits = 0, why = "";
    while (sim.time < 40 && !ok) { sim.step(bot.drive(sim, true)); for (const e of sim.drain()) { if (e.t === "shortcut" && e.index === S.index) ok = true; if (e.t === "respawn") why += e.why + " "; if (e.t === "land") air = Math.max(air, e.air); if (e.t === "collision" && e.with === "solid") hits++; } minY = Math.min(minY, sim.taxi.pos.y); if (sim.stuckT > 4) { why += "stuck@" + [sim.taxi.pos.x, sim.taxi.pos.y, sim.taxi.pos.z].map((v) => v.toFixed(0)); break; } }
    let len = 0; for (let k = 1; k < P.length; k++) len += Math.hypot(P[k].x - P[k - 1].x, P[k].z - P[k - 1].z);
    const e = P[P.length - 1], legal = nav.route(nav.locate(a.x, a.y, a.z), nav.locate(e.x, e.y, e.z)).dist;
    console.log(S.def.id.padEnd(10), rev ? "rev" : "fwd", ok ? "OK  " : "FAIL", `t=${sim.time.toFixed(1)}s len ${len.toFixed(0)} legal ${legal.toFixed(0)} air ${air.toFixed(2)} hits ${hits} ${why}`);
    sim.dispose();
  }
});
