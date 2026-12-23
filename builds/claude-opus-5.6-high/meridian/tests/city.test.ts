import { expect, it } from 'vitest';
import { dist2 } from '../src/core/math';
import { Ped } from '../src/peds/peds';
import { Bot, makeSim } from './bot';

it('forty seconds of city life: no gridlock, no pop-in, nobody through a wall', async () => {
  const s = await makeSim(5), b = new Bot(s); let crashes = 0, pops = 0, inside = 0; s.events.on('crash', () => crashes++);
  const known = new Set(s.traffic.cars.map((c) => c.v.id)), wait = new Map<number, number>(); let longest = 0;
  for (let k = 0; k < 60 * 40; k++) {
    b.tick(() => {});
    for (const c of s.traffic.cars) { if (!known.has(c.v.id)) { known.add(c.v.id); if (s.inView(c.v.pos.x, c.v.pos.z)) pops++; } const w = c.v.speed < 0.3 ? (wait.get(c.v.id) ?? 0) + 1 / 60 : 0; wait.set(c.v.id, w); longest = Math.max(longest, w); }
    if (k % 60 === 0) for (const p of s.peds.list) if (s.world.buildings.some((q) => dist2(q.x, q.z, p.pos.x, p.pos.z) < Math.min(q.hw, q.hd) * 0.8)) inside++;
  }
  expect(crashes).toBe(0); expect(pops).toBe(0); expect(inside).toBe(0); expect(longest).toBeLessThan(32); expect(s.traffic.cars.length).toBeGreaterThan(18); expect(s.peds.list.length).toBeGreaterThan(24);
});
it('traffic stops for people and recovers after being hit', async () => {
  const s = await makeSim(6), b = new Bot(s), c = s.traffic.cars.find((q) => q.path.kind === 'lane' && q.path.len - q.s > 45 && q.speed > 4)!; const f = c.v.fwd();
  s.player.godMode = true; s.player.actor.teleport(c.v.pos.x + f.x * 22, s.world.height(c.v.pos.x + f.x * 22, c.v.pos.z + f.z * 22), c.v.pos.z + f.z * 22); b.wait(5); expect(s.player.actor.pose).toBe('move'); expect(c.v.speed).toBeLessThan(1);
  s.player.actor.teleport(-184, 0, -241); const r = s.spawnVehicle('pike', 0, c.v.pos.x + f.x * 9, c.v.pos.z + f.z * 9, c.v.yaw + Math.PI); r.driver = 'rival'; r.body.setLinvel({ x: -f.x * 13, y: 0, z: -f.z * 13 }, true); r.spawnT = 1; b.wait(0.8); expect(c.v.mode).toBe('free'); s.removeVehicle(r); b.until(() => c.v.mode === 'lane' || c.v.removed, 40); expect(c.v.mode === 'lane' || c.v.removed).toBe(true);
});
it('crowds react differently to gunfire', async () => {
  const s = await makeSim(7), b = new Bot(s); b.wait(1); const p = s.peds.list[0]!.pos; s.disturb('gunfire', p.x, p.z, 80); const st = new Set(s.peds.list.filter((q: Ped) => dist2(q.pos.x, q.pos.z, p.x, p.z) < 80).map((q) => q.state)); expect(st.has('Flee')).toBe(true); expect(st.size).toBeGreaterThan(1); b.wait(20); expect(s.peds.list.filter((q) => q.state === 'Flee').length).toBeLessThan(6);
});
