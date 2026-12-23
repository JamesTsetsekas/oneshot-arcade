import { expect, it } from 'vitest';
import type { BotLevel } from '../src/protocol/types';
import { Room } from '../src/sim/room';
import { makeConfig } from '../src/sim/setup';

const hash = (r: Room) => { let h = 2166136261; const mix = (n: number) => { h = Math.imul(h ^ Math.round(n * 1000), 16777619) >>> 0; }; for (const u of r.world.units) { mix(u.id); mix(u.x); mix(u.z); mix(u.hp); } for (const u of r.world.heroes) { mix(u.hero!.gold); mix(u.hero!.xp); } return h; };
/** One file per bot level so the slow full matches run in parallel. */
export function matchSuite(level: BotLevel) {
  it(`${level} bots finish a whole match with sane economy and no stuck heroes`, () => {
    const room = new Room(makeConfig({ seed: 4242, bot: level })), w = room.world, idle = w.heroes.map(() => 0), at = w.heroes.map((u) => ({ x: u.x, z: u.z })); let worst = 0;
    while (!w.over && w.time < 2700) { room.step(); if (w.tick % 30 === 0) w.heroes.forEach((u, i) => { const moved = Math.hypot(u.x - at[i].x, u.z - at[i].z) > 0.05 || u.wind || !u.alive || w.atFountain(u) || u.hero!.recall >= 0; idle[i] = moved ? 0 : idle[i] + 1; worst = Math.max(worst, idle[i]); at[i] = { x: u.x, z: u.z }; expect(Number.isFinite(u.x) && w.nav.clearance(u.x, u.z) > -0.8).toBe(true); }); }
    expect(w.over, 'match must end').toBeTruthy(); expect(w.time).toBeGreaterThan(480); expect(worst, 'seconds standing still').toBeLessThan(45); expect(w.teams[0].kills + w.teams[1].kills).toBeGreaterThan(5);
    for (const r of w.over!.heroes) { expect(r.level).toBeGreaterThan(6); expect(r.items.filter(Boolean).length).toBeGreaterThan(1); expect(r.gold).toBeGreaterThan(2500); } expect(w.over!.goldLine.length).toBeGreaterThan(5);
  }, 120000);
  it(`${level}: the same seed replays bit for bit`, () => { const a = new Room(makeConfig({ seed: 99, bot: level })), b = new Room(makeConfig({ seed: 99, bot: level })), c = new Room(makeConfig({ seed: 100, bot: level })); for (let i = 0; i < 30 * 240; i++) { a.step(); b.step(); c.step(); if (i % 300 === 0) expect(hash(a)).toBe(hash(b)); } expect(hash(a)).toBe(hash(b)); expect(hash(a)).not.toBe(hash(c)); }, 120000);
}
