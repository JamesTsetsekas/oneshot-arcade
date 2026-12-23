import { describe, expect, it } from "vitest";
import { TAXI_IDS } from "../src/vehicle/taxis";
import { kinds, rig } from "./helpers";
const measure = (id: (typeof TAXI_IDS)[number]) => {
  const a = rig(id), t100 = a.go({ throttle: 1 }, 20, () => a.v.kmh >= 100); a.go({ throttle: 1 }, 14); const top = a.v.kmh;
  const b = rig(id); b.go({ throttle: 1 }, 20, () => b.v.kmh >= 100); const z = b.v.pos.z; b.go({ brake: 1 }, 5, () => b.v.speed < 0.3); const stop = b.v.pos.z - z;
  const turn = (hand: boolean): number => { const q = rig(id); q.go({ throttle: 1 }, 20, () => q.v.kmh >= 75); if (hand) q.go({ throttle: 1, steer: 1, hand: true }, 0.15); return q.go({ throttle: 1, steer: 1 }, 6, () => Math.abs(Math.atan2(q.v.vel.x, q.v.vel.z)) >= Math.PI / 2); };
  return { t100, top, stop, drift: turn(true), grip: turn(false), mass: a.v.spec.mass };
};
const M = Object.fromEntries(TAXI_IDS.map((t) => [t, measure(t)])) as Record<(typeof TAXI_IDS)[number], ReturnType<typeof measure>>;
describe("three taxis", () => {
  it("differ in launch, top speed, braking, turning and mass", () => { const { gull: g, breaker: b, tempest: t } = M; expect(g.t100).toBeLessThan(b.t100); expect(b.t100).toBeLessThan(t.t100); expect(g.top).toBeLessThan(b.top - 5); expect(b.top).toBeLessThan(t.top - 5); expect(g.stop).toBeLessThan(t.stop); expect(g.drift).toBeLessThan(b.drift); expect(b.drift).toBeLessThan(t.drift); expect(g.mass).toBeLessThan(t.mass); });
  it("reach 100 km/h in 4 to 6 s and top out between 140 and 180 km/h", () => { for (const id of TAXI_IDS) { expect(M[id].t100).toBeGreaterThan(4); expect(M[id].t100).toBeLessThan(6); expect(M[id].top).toBeGreaterThan(140); expect(M[id].top).toBeLessThan(180); } });
  it("a Snap Drift turns a corner faster than gripping", () => { for (const id of TAXI_IDS) expect(M[id].drift).toBeLessThan(M[id].grip * 0.8); });
});
describe("manoeuvres trigger only under their conditions", () => {
  it("Surge Start: brake, release, throttle inside the window", () => {
    const a = rig("breaker"); a.go({ brake: 1 }, 0.2); a.go({}, 0.08); a.go({ throttle: 1 }, 1); expect(kinds(a.ev, "surge")).toBe(1);
    const b = rig("breaker"); b.go({ brake: 1 }, 0.2); b.go({}, 0.6); b.go({ throttle: 1 }, 1); expect(kinds(b.ev, "surge")).toBe(0); const c = rig("breaker"); c.go({ throttle: 1 }, 1); expect(kinds(c.ev, "surge")).toBe(0); expect(a.v.kmh).toBeGreaterThan(c.v.kmh + 8);
  });
  it("Snap Drift: needs steering, handbrake and more than 35 km/h", () => {
    const at = (kmh: number, steer: number): number => { const q = rig("breaker"); q.go({ throttle: 1 }, 20, () => q.v.kmh >= kmh); q.go({ throttle: 1, steer, hand: true }, 0.2); q.go({ throttle: 1, steer }, 0.4); return kinds(q.ev, "driftStart"); }; expect(at(70, 1)).toBe(1); expect(at(22, 1)).toBe(0); expect(at(70, 0)).toBe(0);
  });
  it("Grip Turn: brake then throttle, only mid-drift", () => {
    const q = rig("breaker"); q.go({ throttle: 1 }, 20, () => q.v.kmh >= 80); q.go({ throttle: 1, steer: 1, hand: true }, 0.2); q.go({ throttle: 1, steer: 1 }, 0.15); q.go({ brake: 1, steer: 1 }, 0.08); q.go({ throttle: 1, steer: 1 }, 0.4); expect(kinds(q.ev, "gripTurn")).toBe(1);
    const n = rig("breaker"); n.go({ throttle: 1 }, 20, () => n.v.kmh >= 80); n.go({ brake: 1 }, 0.08); n.go({ throttle: 1 }, 0.4); expect(kinds(n.ev, "gripTurn")).toBe(0);
  });
  it("Tailwind needs charge, spends it, and stops within about 2.2 s", () => {
    const e = rig("breaker"); e.v.tailwind = 5; e.go({ throttle: 1, boost: true }, 0.5); expect(kinds(e.ev, "boostStart")).toBe(0);
    const q = rig("breaker"); q.v.tailwind = 100; q.go({ throttle: 1, boost: true }, 0.2); expect(q.v.boosting).toBe(true); const t = q.go({ throttle: 1, boost: true }, 4, () => !q.v.boosting) + 0.2; expect(t).toBeGreaterThan(1.5); expect(t).toBeLessThan(2.6); expect(q.v.tailwind).toBeLessThan(30); const r = rig("breaker"); r.go({ throttle: 1 }, 2); const s = rig("breaker"); s.v.tailwind = 100; s.go({ throttle: 1, boost: true }, 2); expect(s.v.kmh).toBeGreaterThan(r.v.kmh + 15);
  });
  it("does not drift or score while stationary", () => { const q = rig("gull"); q.go({ steer: 1, hand: true, throttle: 0 }, 3); expect(kinds(q.ev, "driftStart")).toBe(0); });
  it("easy drift works from the handbrake alone while turning", () => { const q = rig("gull", true); q.go({ throttle: 1 }, 20, () => q.v.kmh >= 70); q.go({ throttle: 1, steer: 0.6, hand: true }, 0.8); expect(kinds(q.ev, "driftStart")).toBe(1); });
});
