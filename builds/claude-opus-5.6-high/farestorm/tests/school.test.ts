import { expect, it } from "vitest";
import { LESSONS } from "../src/session/modes";
import type { DriveInput } from "../src/vehicle/input";
import type { Sim } from "../src/sim/sim";
import { Bot, BOTS, city, mk, MODES, NO_INPUT } from "./helpers";
/** Complete every lesson in order through ordinary driving input, as a student would. */
it("Skill School can be completed start to finish", () => {
  const s = mk({ ...MODES.school, lesson: 0 }, { seed: 7, crowd: 10 }), passed: string[] = [], bot = new Bot(BOTS.fast), slow = new Bot(BOTS.steady); let k = 0, last = -1, drift = 0; s.record = false;
  const ringStop = (q: Sim): Partial<DriveInput> => { const R = q.ring!, dx = R.x - q.taxi.pos.x, dz = R.z - q.taxi.pos.z, f = dx * Math.sin(q.taxi.yaw) + dz * Math.cos(q.taxi.yaw), l = dx * Math.cos(q.taxi.yaw) - dz * Math.sin(q.taxi.yaw), v = q.taxi.speed, lim = Math.sqrt(Math.max(0, 2 * 8 * (f - 0.6))); return { steer: Math.max(-0.5, Math.min(0.5, l * 0.12)), ...(v > lim ? { brake: 1 } : { throttle: v < lim - 2 ? 0.8 : 0.2 }) }; };
  const line = (id: string): void => bot.follow(city.shortcuts.find((q) => q.def.id === id)!.pts);
  const act: Record<string, (q: Sim) => Partial<DriveInput>> = {
    accel: () => ({ throttle: 1 }), brake: ringStop, stop: ringStop, surge: () => (k % 120 < 20 ? { brake: 1 } : k % 120 < 24 ? {} : k % 120 < 60 ? { throttle: 1 } : { brake: q0(s) ? 1 : 0 }),
    drift: (q) => { if (q.taxi.kmh > 72 && !drift) drift = 1; if (!drift) return { throttle: 1 }; drift++; return drift < 12 ? { throttle: 1, steer: 1, hand: true } : drift < 24 ? { throttle: 1, steer: 1 } : drift < 50 ? { throttle: 0.5, steer: -1 } : { brake: 1 }; },
    grip: (q) => { if (q.taxi.kmh > 80 && !drift) drift = 1; if (!drift) return { throttle: 1 }; drift++; return drift < 12 ? { throttle: 1, steer: 1, hand: true } : drift < 22 ? { throttle: 1, steer: 1 } : drift < 27 ? { brake: 1, steer: 1 } : { throttle: 1, steer: 1 }; },
    near: (q) => { const a = q.traffic.agents.filter((g) => Math.abs(g.y - q.taxi.pos.y) < 2).sort((x, y) => Math.hypot(x.x - q.taxi.pos.x, x.z - q.taxi.pos.z) - Math.hypot(y.x - q.taxi.pos.x, y.z - q.taxi.pos.z))[0]; if (k % 150 === 1 && a) q.taxi.place({ x: a.x - Math.sin(a.yaw) * 13 + Math.cos(a.yaw) * 2.7, y: a.y + 0.2, z: a.z - Math.cos(a.yaw) * 13 - Math.sin(a.yaw) * 2.7 }, a.yaw, 24); return { throttle: 1 }; },
    jump: (q) => bot.drive(q, true), shortcut: (q) => bot.drive(q, true), fare: (q) => slow.drive(q),
  }; const q0 = (q: Sim): boolean => q.taxi.speed > 0.5;
  while (!s.over && s.time < 420) { if (s.lesson !== last) { last = s.lesson; k = 0; drift = 0; const id = LESSONS[last].id; if (id === "jump") line("girder"); if (id === "shortcut") line("fishbone"); } const id = LESSONS[s.lesson].id; if (drift > 200) drift = 0; s.step({ ...NO_INPUT, ...act[id](s) }); k++; for (const e of s.drain()) if (e.t === "lesson") passed.push(LESSONS[e.index].id); }
  if (!s.over) console.log("stopped at", LESSONS[s.lesson].id, "after", k, "ticks", s.taxi.pos, s.taxi.kmh);
  expect(passed).toEqual(LESSONS.map((l) => l.id)); expect(s.schoolOver).toBe(true); s.dispose();
});
