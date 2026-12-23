import { describe, expect, it } from "vitest";
import type { GameEvent } from "../src/core/events";
import { CHAIN_HOLD, fade, gradeFor, parTime, rankFor, TIER_AT, TIERS } from "../src/score/rules";
import { Score, ScoreFrame } from "../src/score/score";

const F = (o: Partial<ScoreFrame> = {}): ScoreFrame => ({ x: 0, z: 0, kmh: 80, carrying: true, boosting: false, oncoming: false, dt: 1 / 60, ...o });
const mk = (): { s: Score; ev: GameEvent[] } => { const ev: GameEvent[] = []; return { s: new Score((e) => ev.push(e)), ev }; };
const wait = (s: Score, sec: number, o: Partial<ScoreFrame> = {}): void => { for (let k = 0; k < sec * 60; k++) s.tick(F({ kmh: 40, ...o })); };
const near = (id = 1): GameEvent => ({ t: "nearMiss", id, gap: 0.8, speed: 20 });

describe("grades, ranks and tables", () => {
  it("grades by share of patience left, with a two second grace", () => {
    expect([10, 9.99, 4, 3.99, 0.1, 0, -1.9, -2.1].map((l) => gradeFor(l, 40))).toEqual(["Blazing", "Fast", "Fast", "Close", "Close", "Late", "Late", "Failed"]);
  });
  it("ranks run D to S in order", () => { expect([0, 6000, 14000, 26000, 45000].map((v) => rankFor(v))).toEqual(["D", "C", "B", "A", "S"]); });
  it("par grows with distance and turns; shift time per fare shrinks to a floor", () => { expect(parTime(800, 3)).toBeGreaterThan(parTime(500, 3)); expect(parTime(500, 5)).toBeGreaterThan(parTime(500, 1)); expect(fade(0)).toBe(1); expect(fade(5)).toBeLessThan(fade(1)); expect(fade(500)).toBe(0.45); });
});
describe("Pulse", () => {
  it("climbs 1, 2, 3, 5 through varied skill", () => {
    const { s } = mk(), seen = new Set<number>([s.mult]); const seq: [Parameters<Score["award"]>[0], number][] = [["near", 80], ["drift", 200], ["air", 200], ["oncoming", 90], ["shortcut", 300], ["needle", 220]];
    seq.forEach(([c, p], k) => { s.award(c, p, F({ x: k * 100 })); seen.add(s.mult); }); expect([...seen]).toEqual([...TIERS]);
  });
  it("holds for 3.5 s, then drains to nothing", () => { const { s } = mk(); s.award("drift", 300, F()); s.award("air", 300, F({ x: 90 })); const c = s.charge; wait(s, CHAIN_HOLD - 0.1); expect(s.charge).toBe(c); wait(s, 5); expect(s.charge).toBe(0); expect(s.tier).toBe(0); });
  it("a bump costs one tier; a hard crash resets it; props cost nothing", () => {
    const up = (): Score => { const { s } = mk(); s.charge = TIER_AT[3]; s.award("near", 80, F()); return s; }, hit = (hard: boolean, w: "traffic" | "prop"): GameEvent => ({ t: "collision", impact: 9, hard, with: w, x: 0, y: 0, z: 0 });
    const a = up(); a.on(hit(false, "traffic"), F()); expect(a.tier).toBe(2); const b = up(); b.on(hit(true, "traffic"), F()); expect(b.tier).toBe(0); expect(b.charge).toBe(0); const c = up(); c.on(hit(false, "prop"), F()); expect(c.tier).toBe(3);
  });
});
describe("anti-farming", () => {
  it("the same trick in the same place soon pays nothing", () => { const { s } = mk(); for (let k = 0; k < 4; k++) s.award("drift", 200, F()); const t = s.tips; for (let k = 0; k < 20; k++) s.award("drift", 200, F()); expect(s.tips).toBe(t); });
  it("repeating one category charges Pulse less than mixing", () => { const a = mk().s, b = mk().s; for (let k = 0; k < 4; k++) { a.award("near", 80, F({ x: k * 100 })); b.award((["near", "drift", "air", "oncoming"] as const)[k], 80, F({ x: k * 100 })); } expect(a.charge).toBeLessThan(b.charge * 0.7); });
  it("boosting earns no Tailwind, so a boost never pays for itself", () => { const { s } = mk(); expect(s.award("near", 80, F({ boosting: true }))).toBe(0); expect(s.award("drift", 80, F({ x: 99 }))).toBeGreaterThan(0); });
  it("short, shallow or dirty drifts and tiny hops score nothing", () => {
    const { s } = mk(); for (const e of [{ t: "driftEnd", clean: true, seconds: 1, metres: 5, angle: 0.5 }, { t: "driftEnd", clean: true, seconds: 1, metres: 30, angle: 0.1 }, { t: "driftEnd", clean: false, seconds: 1, metres: 30, angle: 0.5 }, { t: "land", air: 0.3, align: 0, impact: 1, metres: 12 }] as GameEvent[]) s.on(e, F()); expect(s.tips + s.total).toBe(0);
  });
});
describe("detectors", () => {
  it("Thread the Needle needs two passes inside 0.7 s", () => { const a = mk().s; a.on(near(1), F()); wait(a, 0.5); a.on(near(2), F({ x: 40 })); expect(a.counts.needle).toBe(1); const b = mk().s; b.on(near(1), F()); wait(b, 0.9); b.on(near(2), F({ x: 40 })); expect(b.counts.needle).toBeUndefined(); });
  it("Clean Sector needs ten fast seconds with a passenger", () => { const a = mk().s; wait(a, 10.1, { kmh: 90 }); expect(a.counts.clean).toBe(1); const b = mk().s; wait(b, 12, { kmh: 90, carrying: false }); expect(b.counts.clean).toBeUndefined(); const c = mk().s; wait(c, 12, { kmh: 50 }); expect(c.counts.clean).toBeUndefined(); });
  it("Oncoming pays only at speed", () => { const a = mk().s; wait(a, 1.3, { kmh: 80, oncoming: true }); expect(a.counts.oncoming).toBe(1); const b = mk().s; wait(b, 3, { kmh: 40, oncoming: true }); expect(b.counts.oncoming).toBeUndefined(); });
  it("passenger tastes change tips", () => { const a = mk().s, b = mk().s; a.award("drift", 200, F()); b.award("drift", 200, F({ likes: { drift: 1.8 } })); expect(b.tips).toBeGreaterThan(a.tips); });
});
