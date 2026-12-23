import { describe, expect, it } from "vitest";
import { addScore, defaultSave, migrate, SAVE_VERSION, ScoreRow } from "../src/persistence/store";
import { decodeInputs, encodeInputs, ghostAt, GhostRecorder } from "../src/session/replay";
import { NO_INPUT, packInput, quantise, unpackInput } from "../src/vehicle/input";
const row = (score: number): ScoreRow => ({ score, rank: "C", deliveries: 2, taxi: "gull", date: "2026-12-22", assisted: false });
describe("saves", () => {
  it("starts fresh with no data and keeps a round trip intact", () => { expect(migrate(undefined).recovered).toBe(false); const s = defaultSave(); s.paint = "plum"; addScore(s, "arcade", row(900)); expect(migrate(JSON.parse(JSON.stringify(s))).save).toEqual(s); });
  it("migrates version 1 and fills in new settings", () => { const m = migrate({ version: 1, bestScores: { arcade: [row(700)] }, settings: { music: 0.1 } }); expect(m.recovered).toBe(false); expect(m.save.version).toBe(SAVE_VERSION); expect(m.save.best.arcade[0].score).toBe(700); expect(m.save.settings.music).toBe(0.1); expect(m.save.settings.subtitles).toBe(true); });
  it("recovers from damage and refuses saves from the future", () => { for (const bad of ["junk", 7, [], { version: "x" }, { version: 99 }]) { const m = migrate(bad); expect(m.recovered).toBe(true); expect(m.save.taxi).toBe("breaker"); } const g = migrate({ ...defaultSave(), taxi: "hacked", shortcuts: [1, "alley"], ghosts: { a: { v: 1, data: [1, 2] }, b: null } }).save; expect(g.taxi).toBe("breaker"); expect(g.shortcuts).toEqual(["alley"]); expect(g.ghosts).toEqual({}); });
  it("keeps the ten best scores in order", () => { const s = defaultSave(); for (let k = 0; k < 14; k++) addScore(s, "arcade", row(k * 100)); expect(s.best.arcade).toHaveLength(10); expect(s.best.arcade[0].score).toBe(1300); expect(addScore(s, "arcade", row(50))).toBe(0); expect(addScore(s, "arcade", row(9999))).toBe(1); });
});
describe("replays and ghosts", () => {
  it("packs input without loss after quantising", () => { for (const steer of [-1, -0.33, 0, 0.5, 1]) { const q = quantise({ ...NO_INPUT, steer, throttle: 0.7, boost: true, horn: true }); expect(unpackInput(packInput(q))).toEqual(q); } });
  it("run-length codes input logs", () => { const f = [1, 1, 1, 5, 5, 9]; expect(encodeInputs(f)).toEqual([1, 3, 5, 2, 9, 1]); expect(decodeInputs(encodeInputs(f))).toEqual(f); });
  it("plays a ghost back within 5 cm, and stops at the end", () => { const r = new GhostRecorder(), P = (t: number): number => t * 20 + Math.sin(t) * 3; for (let k = 0; k < 600; k++) r.add(P(k / 60), 2, -P(k / 60), k * 0.02, 0); const g = { v: 1, taxi: "gull" as const, time: 10, data: r.data }; for (const t of [0.05, 1.23, 7.77]) expect(Math.abs(ghostAt(g, t)!.x - P(t))).toBeLessThan(0.05); expect(ghostAt(g, 60)).toBeNull(); });
});
