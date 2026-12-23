import { describe, expect, it } from "vitest";
import { TRIALS } from "../src/session/modes";
import { Bot, BOTS, mk, MODES, run } from "./helpers";
describe("Time Trials", () => {
  TRIALS.forEach((T, trial) => trial >= 3 && it(`${T.name} can be finished for a medal`, () => { const s = mk({ ...MODES.trial, trial }, { seed: T.seed }), b = new Bot(BOTS.fast); s.record = false; run(s, 420, (q) => b.drive(q)); const r = s.results(); expect(s.over).toBe(true); expect(r.deliveries).toBe(T.legs.length); expect(r.failed).toBe(0); expect(r.medal, `${r.seconds.toFixed(1)} of par ${r.par}`).not.toBe("none"); s.dispose(); }));
});
