import { describe, expect, it } from "vitest";
import { hasSignal, LaneGraph, signal, SIGNAL_CYCLE } from "../src/traffic/lanes";
import { TRAFFIC_TYPES } from "../src/traffic/traffic";
import { city, kinds, mk, MODES, run } from "./helpers";
describe("lane graph", () => {
  const g = new LaneGraph(city);
  it("gives every lane an exit, so nobody drives off the map", () => { for (const l of g.lanes) expect(l.exits.length, `lane ${l.id} ${l.kind}`).toBeGreaterThan(0); });
  it("never shows green both ways, and always clears between phases", () => { for (const n of city.layout.nodes.filter(hasSignal)) { let red = 0; for (let t = 0; t < SIGNAL_CYCLE; t += 0.1) { const s = signal(n, t); expect(s.ns !== "r" && s.ew !== "r").toBe(false); if (s.ns === "r" && s.ew === "r") red++; } expect(red).toBeGreaterThan(8); } });
});
describe("traffic flow", () => {
  it("keeps 35 or more vehicles moving for two minutes without gridlock, overlaps or pop-in", () => {
    const sim = mk(MODES.arcade, { seed: 8 }), T = sim.traffic; let moving = 0, total = 0, overlaps = 0, close = 0, ran = 0; const seen = new Set(T.agents.map((a) => a.id)), prev = new Map<number, number>();
    for (let k = 0; k < 120 * 60; k++) {
      sim.step({ throttle: 0, brake: 0, steer: 0, hand: false, boost: false, reset: false, horn: false } as never); sim.drain();
      for (const a of T.agents) { if (!seen.has(a.id)) { seen.add(a.id); if (Math.hypot(a.x - sim.taxi.pos.x, a.z - sim.taxi.pos.z) < 60) close++; } if (a.lane.kind === "conn" && prev.get(a.id) !== a.lane.id && a.lane.node && hasSignal(a.lane.node) && a.lane.axis && signal(a.lane.node, sim.time)[a.lane.axis] === "r" && a.s < 2 && a.v > 4) ran++; prev.set(a.id, a.lane.id); }
      if (k % 30 === 0) { total += T.agents.length; moving += T.agents.filter((a) => a.v > 1 || a.state === "signal").length; for (const a of T.agents) for (const b of T.agents) if (a.id < b.id && a.lane === b.lane && Math.abs(a.s - b.s) < TRAFFIC_TYPES[a.type].half[2] + TRAFFIC_TYPES[b.type].half[2] - 0.6) overlaps++; }
    }
    expect(T.agents.length).toBeGreaterThanOrEqual(35); expect(moving / total).toBeGreaterThan(0.55); expect(close).toBe(0); expect(overlaps / total).toBeLessThan(0.02); expect(ran).toBeLessThan(6); sim.dispose();
  });
  it("is knocked by a crash, then recovers or leaves", () => {
    const sim = mk(MODES.arcade, { seed: 3 }), a = [...sim.traffic.agents].filter((q) => q.lane.kind === "road" && q.v > 3)[0]; const back = { x: a.x - Math.sin(a.yaw) * 24, y: a.y, z: a.z - Math.cos(a.yaw) * 24 }; sim.taxi.place(back, a.yaw, 20); let knocked = false, back2 = false;
    const ev = run(sim, 25, (_s, k) => (k < 240 ? { throttle: 1, boost: true } : { brake: 0.6 }), () => { if (a.state === "knocked") knocked = true; else if (knocked) back2 = true; return back2; }); expect(kinds(ev, "collision")).toBeGreaterThan(0); expect(knocked).toBe(true); expect(back2 || !sim.traffic.agents.includes(a)).toBe(true); sim.dispose();
  });
});
describe("people on foot", () => {
  it("always get clear of the taxi, cost score, and never become solid", () => {
    const sim = mk(MODES.arcade, { seed: 4, density: 0, crowd: 80 }); sim.score.total = 5000; let scares = 0, contact = 0;
    for (let n = 0; n < 12; n++) { const w = sim.crowd.walkers.reduce((a, b) => (Math.hypot(a.x - sim.taxi.pos.x, a.z - sim.taxi.pos.z) < Math.hypot(b.x - sim.taxi.pos.x, b.z - sim.taxi.pos.z) ? a : b)); sim.taxi.place({ x: w.x - 12, y: w.y + 0.2, z: w.z }, Math.PI / 2, 18); for (let k = 0; k < 50; k++) { sim.step({ throttle: 1, brake: 0, steer: 0, hand: false, boost: false, reset: false, horn: false } as never); scares += kinds(sim.drain(), "scare"); const t = sim.taxi; if (Math.abs(w.y - (t.pos.y - 0.6)) < 0.5 && Math.hypot(w.x - t.pos.x, w.z - t.pos.z) < 0.6) contact++; } }
    expect(scares).toBeGreaterThan(0); expect(contact).toBe(0); expect(sim.score.total).toBeLessThan(5000); sim.dispose();
  });
});
