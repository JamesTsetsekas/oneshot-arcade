import { describe, expect, it } from "vitest";
import { CLASS } from "../src/score/rules";
import { PASSENGERS } from "../src/fares/passengers";
import { DEST_DEFS, SHORTCUT_DEFS } from "../src/world/content";
import { city, nav } from "./helpers";

describe("Galeport", () => {
  it("has 32 distinct destinations, 24 passengers and at least 18 shortcuts", () => { expect(new Set(DEST_DEFS.map((d) => d.name)).size).toBe(32); expect(city.destinations).toHaveLength(32); expect(new Set(PASSENGERS.map((p) => p.id)).size).toBe(24); expect(SHORTCUT_DEFS.length).toBeGreaterThanOrEqual(18); expect(city.shortcuts).toHaveLength(SHORTCUT_DEFS.length); });
  it("is about 1.4 by 1.0 km with real hills", () => { const N = city.layout.nodes, xs = N.map((n) => n.x), zs = N.map((n) => n.z), ys = N.map((n) => n.y); expect(Math.max(...xs) - Math.min(...xs)).toBeGreaterThan(1150); expect(Math.max(...zs) - Math.min(...zs)).toBeGreaterThan(800); expect(Math.max(...ys) - Math.min(...ys)).toBeGreaterThan(20); });
  it("reaches every destination by legal road from every hub", () => { for (const h of city.hubs) for (const d of city.destinations) { const r = nav.route(nav.locate(h.x, h.y, h.z), nav.locOf(d.edge, d.t)); expect(Number.isFinite(r.dist), d.def.name).toBe(true); expect(r.pts.length).toBeGreaterThan(1); const e = r.pts[r.pts.length - 1]; expect(Math.hypot(e.x - d.x, e.z - d.z), d.def.name).toBeLessThan(16); } });
  it("gives every destination pickup spots that can produce a fare to it", () => { for (const d of city.destinations) { const n = city.spots.filter((s) => { const e = Math.hypot(s.x - d.x, s.z - d.z); if (e < CLASS.short.min * 0.6 || e > 520) return false; const r = nav.route(nav.locOf(s.edge, s.t), nav.locOf(d.edge, d.t)); return r.dist >= CLASS.short.min && r.dist <= CLASS.long.max; }).length; expect(n, d.def.name).toBeGreaterThan(5); } });
  it("has no dead ends: every junction joins at least two roads", () => { for (const n of city.layout.nodes) expect(n.inc.length).toBeGreaterThanOrEqual(2); });
  it("orders each shortcut as entry, middle, exit with room between them", () => { for (const s of city.shortcuts) { const D = (a: { x: number; z: number }, b: { x: number; z: number }): number => Math.hypot(a.x - b.x, a.z - b.z); expect(D(s.a, s.b), s.def.name).toBeGreaterThan(s.r * 2); expect(D(s.a, s.m), s.def.name).toBeGreaterThan(5); expect(D(s.b, s.m), s.def.name).toBeGreaterThan(5); } });
});
