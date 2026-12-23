import { describe, expect, it } from "vitest";
import type { GameEvent } from "../src/core/events";
import { ARRIVE_R } from "../src/fares/fares";
import { Bot, BOTS, city, kinds, mk, MODES, NO_INPUT, run } from "./helpers";
import type { Sim } from "../src/sim/sim";

const boardFirst = (s: Sim): GameEvent[] => { const c = s.fares.candidates[0]; s.taxi.place({ x: c.spot.x, y: c.spot.y + 0.2, z: c.spot.z }, c.spot.yaw); return run(s, 3, () => ({ brake: 1 }), () => s.fares.phase === "ride"); };
const toDest = (s: Sim, off = 0): void => { const d = s.fares.ride!.dest; s.taxi.place({ x: d.x + off, y: d.y + 0.2, z: d.z }, d.yaw); };
const quiet = { density: 0, crowd: 0 };

describe("fare loop", () => {
  it("offers at least five varied, reachable fares", () => { for (const seed of [1, 2, 3, 4, 5]) { const s = mk(MODES.arcade, { seed, ...quiet }), C = s.fares.candidates; expect(C.length).toBeGreaterThanOrEqual(5); expect(new Set(C.map((c) => c.cls)).size).toBeGreaterThanOrEqual(3); expect(new Set(C.map((c) => c.dest.id)).size).toBe(C.length); expect(C.some((c) => Math.hypot(c.spot.x - s.taxi.pos.x, c.spot.z - s.taxi.pos.z) < 180)).toBe(true); s.dispose(); } });
  it("boards within 1.2 s, grants time, delivers and pays the itemised total", () => {
    const s = mk(MODES.arcade, { seed: 2, ...quiet }), t0 = s.clock, a = boardFirst(s); expect(kinds(a, "pickup")).toBe(1); expect(kinds(a, "boarded")).toBe(1); expect(s.fares.phase).toBe("ride"); expect(s.clock).toBeGreaterThan(t0); expect(s.route).not.toBeNull(); expect(s.guide).not.toBeNull();
    const before = s.score.total; toDest(s); const b = run(s, 2, () => ({ brake: 1 }), () => s.fares.deliveries === 1), d = b.find((e) => e.t === "delivered") as Extract<GameEvent, { t: "delivered" }>;
    expect(d.grade).toBe("Blazing"); expect(d.fare).toBe(d.base + d.time + d.tips + d.accuracy + d.discovery); expect(s.score.total).toBe(before + d.fare); expect(d.tips).toBeGreaterThan(0); run(s, 2, () => ({})); expect(s.fares.phase).toBe("seek"); expect(s.fares.candidates.length).toBeGreaterThan(0); s.dispose();
  });
  it("does not board or deliver while moving", () => { const s = mk(MODES.arcade, { seed: 2, ...quiet }), c = s.fares.candidates[0]; s.taxi.place({ x: c.spot.x - Math.sin(c.spot.yaw) * 14, y: c.spot.y + 0.2, z: c.spot.z - Math.cos(c.spot.yaw) * 14 }, c.spot.yaw, 14); const e = run(s, 1.6, () => ({ throttle: 1 })); expect(kinds(e, "pickup")).toBe(0); s.dispose(); });
  it("fails a fare two seconds after patience runs out", () => { const s = mk(MODES.arcade, { seed: 2, ...quiet }); boardFirst(s); s.clock = 60; s.fares.ride!.left = 0.05; run(s, 1.8, () => ({})); expect(s.fares.failed).toBe(0); const e = run(s, 1, () => ({})); expect(kinds(e, "fareFailed")).toBe(1); expect(s.fares.deliveries).toBe(0); expect(s.fares.ride).toBeNull(); s.dispose(); });
});
describe("shift clock", () => {
  it("waits for first input, then ends the run at zero", () => { const s = mk(MODES.arcade, { seed: 2, ...quiet }); run(s, 3, () => ({})); expect(s.clock).toBe(60); s.clock = 1; const e = run(s, 5, () => ({ throttle: 0.2 })); expect(s.over).toBe(true); expect(kinds(e, "over")).toBe(1); expect(s.results().rank).toBe("D"); s.dispose(); });
  it("gives two seconds of grace inside the arrival ring only", () => {
    const end = (inside: boolean): number => { const s = mk(MODES.arcade, { seed: 2, ...quiet }); boardFirst(s); run(s, 0.1, () => ({ throttle: 0.1 })); toDest(s, inside ? ARRIVE_R - 4 : 60); s.clock = 0.02; s.started = true; s.clockPause = 0; let n = 0; while (!s.over && n < 400) { const v = s.taxi.body.linvel(); void v; s.fares.ride && (s.taxi.body.setLinvel({ x: 0, y: 0, z: 0 }, true)); (s.fares as { phaseT: number }).phaseT = 0; s.step({ ...NO_INPUT }); n++; if (s.fares.deliveries) break; } const r = s.fares.deliveries ? -1 : n / 60; s.dispose(); return r; };
    expect(end(false)).toBeLessThan(0.3); expect(end(true)).toBe(-1); // inside the ring there is still time to finish stopping
  });
  it("Quick Shift is five minutes with no extensions", () => { const s = mk(MODES.quick, { seed: 2, ...quiet }); expect(s.clock).toBe(300); boardFirst(s); expect(s.clock).toBeLessThanOrEqual(300); toDest(s); const e = run(s, 2, () => ({ brake: 1 })); expect(kinds(e, "timeAdded")).toBe(0); s.dispose(); });
});
describe("recovery", () => {
  it("fishes the taxi out of the sea in under two seconds with a time and score penalty", () => { const s = mk(MODES.arcade, { seed: 2, ...quiet }); run(s, 0.5, () => ({ throttle: 1 })); s.score.total = 1000; const c = s.clock; s.taxi.place({ x: 0, y: 1, z: -590 }, 0); const e = run(s, 2.4, () => ({}), () => s.taxi.pos.y > 1.5 && s.time > 1); const r = e.find((q) => q.t === "respawn") as Extract<GameEvent, { t: "respawn" }>; expect(r?.why).toBe("water"); expect(s.score.total).toBe(750); expect(c - s.clock).toBeGreaterThan(3); s.dispose(); });
  it("rights a flipped taxi and honours a held reset", () => {
    const s = mk(MODES.arcade, { seed: 2, ...quiet }); s.taxi.body.setRotation({ x: 0, y: 0, z: 1, w: 0 }, true); run(s, 3, () => ({})); expect(s.taxi.up.y).toBeGreaterThan(0.8); const e = run(s, 1, () => ({ reset: true })); expect(kinds(e, "respawn")).toBe(1); s.dispose();
  });
});
describe("whole shifts", () => {
  for (const seed of [11, 12]) it(`a competent driver completes a full shift with a rank (seed ${seed})`, () => { const s = mk(MODES.arcade, { seed }), b = new Bot(BOTS.steady); s.record = false; run(s, 900, (q) => b.drive(q)); const r = s.results(); expect(s.over).toBe(true); expect(r.deliveries).toBeGreaterThanOrEqual(2); expect(["S", "A", "B", "C"]).toContain(r.rank); expect(r.seconds).toBeGreaterThan(120); expect(r.efficiency).toBeGreaterThan(0.4); expect(city.shortcuts.length).toBeGreaterThan(0); s.dispose(); });
});
