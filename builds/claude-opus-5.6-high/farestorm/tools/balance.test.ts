import { test } from "vitest";
import { buildCity } from "../src/world/city";
import { Nav } from "../src/world/nav";
import { initPhysics } from "../src/sim/physics";
import { Sim } from "../src/sim/sim";
import { Bot, BOTS } from "../src/sim/bot";
import { MODES } from "../src/session/modes";

test("balance", async () => {
  await initPhysics(); const city = buildCity(), nav = new Nav(city);
  for (const skill of (process.env.SKILL ?? "casual,steady,fast").split(",") as (keyof typeof BOTS)[]) for (const seed of [1, 2, 3]) {
    const sim = new Sim({ city, nav, mode: MODES.arcade, taxi: "breaker", seed }), bot = new Bot(BOTS[skill]); sim.record = false;
    const n: Record<string, number> = {}; const w0 = performance.now(); let ticks = 0;
    while (!sim.over && sim.time < 720) { sim.step(bot.drive(sim)); ticks++; for (const e of sim.drain()) { const k = e.t === "collision" ? `hit-${e.with}` : e.t === "respawn" ? `respawn-${e.why}` : e.t; n[k] = (n[k] ?? 0) + 1; } }
    const r = sim.results(); console.log(skill, seed, `T${sim.time.toFixed(0)}s del ${r.deliveries} fail ${r.failed} score ${r.score} ${r.rank} tips ${r.tips} eff ${r.efficiency.toFixed(2)} col ${r.collisions} grades ${JSON.stringify(r.grades)} ${process.env.VERBOSE ? JSON.stringify(n) : ""} ${((performance.now() - w0) / ticks).toFixed(3)}ms/tick`);
    sim.dispose();
  }
});
