import { describe, expect, it } from "vitest";
import { TRIALS } from "../src/session/modes";
import { decodeInputs, encodeInputs } from "../src/session/replay";
import { unpackInput } from "../src/vehicle/input";
import { Bot, BOTS, mk, MODES } from "./helpers";
const play = (seconds: number, seed: number) => { const s = mk({ ...MODES.trial, trial: 0 }, { seed }), b = new Bot(BOTS.fast), h: number[] = []; for (let k = 0; k < seconds * 60; k++) { s.step(b.drive(s)); s.drain(); if (k % 60 === 0) h.push(s.hash()); } return { s, h }; };
describe("fixed seeds", () => {
  it("two runs of a trial match tick for tick, traffic included", () => { const a = play(40, TRIALS[0].seed), b = play(40, TRIALS[0].seed); expect(b.h).toEqual(a.h); expect(b.s.traffic.agents.map((q) => [q.id, q.x, q.z])).toEqual(a.s.traffic.agents.map((q) => [q.id, q.x, q.z])); a.s.dispose(); b.s.dispose(); });
  it("another seed gives different traffic", () => { const a = play(2, 1), b = play(2, 2); expect(a.s.traffic.agents.map((q) => q.x)).not.toEqual(b.s.traffic.agents.map((q) => q.x)); a.s.dispose(); b.s.dispose(); });
  it("a compressed input log replays to the same state, and a tampered one does not", () => {
    const a = play(40, 101), log = encodeInputs(a.s.inputs); const replay = (f: number[]): number[] => { const s = mk({ ...MODES.trial, trial: 0 }, { seed: 101 }), h: number[] = []; f.forEach((v, k) => { s.step(unpackInput(v)); s.drain(); if (k % 60 === 0) h.push(s.hash()); }); s.dispose(); return h; };
    expect(replay(decodeInputs(log))).toEqual(a.h); const bad = decodeInputs(log); for (let k = 200; k < 260; k++) bad[k] = 0; expect(replay(bad)).not.toEqual(a.h); expect(JSON.stringify(log).length * 18).toBeLessThan(2e6); a.s.dispose();
  });
});
