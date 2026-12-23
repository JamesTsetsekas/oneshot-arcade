import { describe, expect, it } from "vitest";
import { Bot, BOTS, city, mk, MODES } from "./helpers";
/** Drive every shortcut's authored line with real physics. */
const drive = (k: number): { ok: boolean; respawns: number; t: number } => {
  const S = city.shortcuts[k], P = S.pts, sim = mk(MODES.attract, { seed: 5, density: 0, crowd: 0 }), bot = new Bot(BOTS.fast); sim.taxi.place({ ...P[0], y: P[0].y + 0.2 }, Math.atan2(P[2].x - P[0].x, P[2].z - P[0].z), 9); sim.taxi.tailwind = 100; bot.follow(P); let ok = false, respawns = 0;
  while (sim.time < 40 && !ok) { sim.step(bot.drive(sim, true)); for (const e of sim.drain()) { if (e.t === "shortcut" && e.index === k) ok = true; if (e.t === "respawn") respawns++; } } const t = sim.time; sim.dispose(); return { ok, respawns, t };
};
describe("shortcuts are driveable end to end", () => { for (const s of city.shortcuts) it(s.def.name, () => { const r = drive(s.index); expect(r.ok).toBe(true); expect(r.respawns).toBe(0); expect(r.t).toBeLessThan(32); }); });
