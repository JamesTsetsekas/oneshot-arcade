import { describe, expect, it } from 'vitest';
import { hitPose } from '../src/server/hitbox';
import { MAX_REWIND, TICK } from '../src/shared/protocol';
import { WEAPONS, weaponStats, falloffAt } from '../src/shared/content/weapons';
import { B, MODE } from '../src/shared/sim/state';
import { cameraAt, heldWeapon, pivotHeight } from '../src/shared/sim/aim';
import type { Actor } from '../src/server/match';
import { arena, Driver, give, onPier, world } from './harness';

/** Two shooters-in-a-lane: P1 at the near end, P2 straight ahead at `dist`. */
const lane = (dist: number, w: number, r = 0) => {
  const q = arena(2); const [a, b] = q.a as [typeof q.a[0], typeof q.a[0]];
  Object.assign(a!.sim, onPier(0, -34)); Object.assign(b!.sim, onPier(0, -34 + dist));
  give(a!, 0, { k: 0, id: w, r, n: weaponStats(w, r).mag }); a!.sim.ammo = [240, 48, 80, 18]; a!.sim.ads = 1; b!.sim.aegis = 50; b!.sim.reserve = 50;
  for (let i = 0; i < 12; i++) q.m.step(); // fill the lag history at the new positions
  return { ...q, me: a!, foe: b!, d: new Driver(q.m, 1) };
};
/** Yaw and pitch that put the crosshair of the over-shoulder camera on a height of the target. */
const aimAt = (me: Actor, foe: { sim: { x: number; y: number; z: number } }, h: number) => {
  let yaw = 0, pitch = 0; const cam = { x: 0, y: 0, z: 0 }, w = heldWeapon(me.sim)!, t = foe.sim;
  yaw = Math.atan2(t.x - me.sim.x, t.z - me.sim.z);
  for (let i = 0; i < 12; i++) { cameraAt(world, me.sim.x, me.sim.y, me.sim.z, yaw, pitch, me.sim.shoulder, 1, w.def.adsBoom, pivotHeight(me.sim), cam); const dx = t.x - cam.x, dz = t.z - cam.z; yaw = Math.atan2(dx, dz); pitch = Math.atan2(t.y + h - cam.y, Math.hypot(dx, dz)); }
  return { yaw, pitch };
};

describe('weapon cadence and ammunition', () => {
  for (const w of WEAPONS) it(`${w.name} fires at its table rate, spends ammo and stops when empty`, () => {
    const s = lane(6, w.id); s.foe.sim.x += 400; // nobody in the way
    s.me.sim.ammo = [0, 0, 0, 0];
    let shots = 0, first = -1, last = 0; const T = (w.mag + 2) * (w.interval + (w.chargeTime ?? 0)) + 1;
    const n = Math.round(T / TICK);
    for (let i = 0; i < n; i++) { const t0 = s.me.fired; s.d.run(TICK, (t) => ({ b: B.ADS | (w.mode === 'auto' || w.mode === 'charge' || Math.floor((i * TICK + t) * 60) % 2 ? B.FIRE : 0), pitch: 0.3 })); if (s.me.fired > t0) { shots += s.me.fired - t0; if (first < 0) first = i; last = i; } }
    expect(shots).toBe(w.mag); expect(s.me.sim.slots[0]!.n).toBe(0);
    const period = ((last - first) * TICK) / (w.mag - 1), want = w.interval + (w.chargeTime ?? 0);
    expect(period).toBeGreaterThan(want - TICK); expect(period).toBeLessThan(want + 0.06);
  });
  it('cannot be fired faster by sending more commands', () => {
    const s = lane(6, 7); s.foe.sim.x += 400; let seq = 0;
    for (let i = 0; i < 30; i++) { // ten times the legal command rate, alternating the trigger
      s.m.input(1, Array.from({ length: 20 }, () => ({ seq: ++seq, dt: 1 / 60, mx: 0, mz: 0, yaw: 0, pitch: 0.2, b: seq % 2 ? B.FIRE : 0, slot: 0, vt: s.m.time }))); s.m.step();
    }
    expect(s.me.fired).toBeLessThanOrEqual(Math.ceil(1 / WEAPONS[7]!.interval) + 2);
  });
  it('reloads from the pouch only, and shells go in one at a time', () => {
    const s = lane(6, 0); s.me.sim.slots[0]!.n = 4; s.me.sim.ammo = [10, 0, 0, 0];
    s.d.run(3, (t) => ({ b: t < 0.1 ? B.RELOAD : 0 })); expect(s.me.sim.slots[0]!.n).toBe(14); expect(s.me.sim.ammo[0]).toBe(0);
    const p = lane(6, 2); p.me.sim.slots[0]!.n = 0; p.me.sim.ammo = [0, 48, 0, 0];
    p.d.run(1.1, (t) => ({ b: t < 0.1 ? B.RELOAD : 0 })); expect(p.me.sim.slots[0]!.n).toBeGreaterThan(0); expect(p.me.sim.slots[0]!.n).toBeLessThan(3);
  });
});

describe('damage', () => {
  it('drains Aegis, then Reserve, then Health', () => {
    const { m, a } = arena(2), v = a[1]!; v.sim.reserve = 50;
    m.damage(v, 40, a[0]!, 'gun', 'torso', 0); expect([v.sim.aegis, v.sim.reserve, v.sim.hp]).toEqual([10, 50, 100]);
    m.damage(v, 40, a[0]!, 'gun', 'torso', 0); expect([v.sim.aegis, v.sim.reserve, v.sim.hp]).toEqual([0, 20, 100]);
    m.damage(v, 40, a[0]!, 'gun', 'torso', 0); expect([v.sim.aegis, v.sim.reserve, v.sim.hp]).toEqual([0, 0, 80]);
    expect(a[0]!.damage).toBe(120); expect(v.taken).toBe(120);
  });
  it('recharges Aegis only after eight quiet seconds, and never Reserve', () => {
    const { m, a } = arena(2), v = a[1]!; v.sim.reserve = 10; m.damage(v, 55, a[0]!, 'gun', 'torso', 0);
    for (let i = 0; i < 7.8 / TICK; i++) m.step(); expect(v.sim.aegis).toBe(0);
    for (let i = 0; i < 6 / TICK; i++) m.step(); expect(v.sim.aegis).toBe(50); expect(v.sim.reserve).toBe(5);
  });
  it('separates head, torso and limb on the hitbox, standing and crouched', () => {
    const o = (y: number) => ({ x: 0, y, z: -10 }), f = { x: 0, y: 0, z: 1 }, p = { x: 0, y: 0, z: 0, low: false };
    expect(hitPose(o(1.62), f, p)?.zone).toBe('head'); expect(hitPose(o(1.1), f, p)?.zone).toBe('torso'); expect(hitPose(o(0.4), f, p)?.zone).toBe('limb'); expect(hitPose(o(2), f, p)).toBeNull();
    expect(hitPose(o(1.62), f, { ...p, low: true })).toBeNull(); expect(hitPose(o(1.12), f, { ...p, low: true })?.zone).toBe('head');
  });
  it('applies zone and range multipliers to a real shot', () => {
    for (const [dist, h, mul] of [[20, 1.62, WEAPONS[0]!.head], [20, 1.1, 1]] as const) {
      const s = lane(dist, 0); const aim = aimAt(s.me, s.foe, h); let got = 0;
      s.d.run(0.1, (t) => ({ b: B.ADS | (t < 0.01 ? B.FIRE : 0), ...aim })); got = s.me.damage; expect(s.me.fired).toBe(1);
      expect(got).toBeCloseTo(WEAPONS[0]!.damage * mul * falloffAt(WEAPONS[0]!, dist), 1);
    }
  });
  it('caps a point-blank shotgun blast below a one-shot kill through shields', () => {
    const s = lane(2.5, 2); s.foe.sim.hp = 100; const aim = aimAt(s.me, s.foe, 1.3); s.d.run(0.2, (t) => ({ b: B.ADS | (t < 0.02 ? B.FIRE : 0), ...aim }));
    expect(s.me.damage).toBeGreaterThan(20); expect(s.me.damage).toBeLessThanOrEqual(WEAPONS[2]!.aggregateCap! + 0.01); expect(s.foe.alive).toBe(true);
  });
  it('does not shoot through a wall', () => {
    const s = lane(20, 0), w = world.layout.pier; // aim at a foe hidden inside terrain far below the deck
    s.foe.sim.y = w.y - 30; s.foe.sim.mode = MODE.FOOT; const before = s.me.damage;
    for (let i = 0; i < 10; i++) { s.foe.sim.y = w.y - 30; s.foe.sim.vy = 0; s.d.run(TICK, () => ({ b: B.FIRE, pitch: -1.1 })); } expect(s.me.damage).toBe(before);
  });
  it('rail slugs and gale orbs are simulated projectiles', () => {
    const s = lane(30, 6); const aim = aimAt(s.me, s.foe, 1.1); let seen = 0;
    for (let i = 0; i < 40; i++) { s.d.run(TICK, () => ({ b: B.ADS | B.FIRE, ...aim })); seen = Math.max(seen, s.m.projs.length); }
    expect(seen).toBeGreaterThan(0); expect(s.me.fired).toBeGreaterThan(0);
    const g = lane(8, 8); g.d.run(1, (t) => ({ b: t < 0.05 ? B.FIRE : 0, ...aimAt(g.me, g.foe, 1) }));
    expect(Math.hypot(g.foe.sim.vx, g.foe.sim.vz)).toBeGreaterThan(5); expect(g.me.damage).toBeGreaterThan(5);
  });
});

describe('lag compensation', () => {
  it('rewinds to what the shooter saw, never further than the clamp', () => {
    const { m, a } = arena(2), v = a[1]!; const x0 = v.sim.x;
    for (let i = 0; i < 60; i++) { v.sim.x = x0 + i * 0.2; m.step(); }
    const now = m.time, p = m.poseAt(v, now - 0.1); expect(v.sim.x - p.x).toBeGreaterThan(0.45); expect(v.sim.x - p.x).toBeLessThan(0.8);
    expect(MAX_REWIND).toBeLessThanOrEqual(0.18);
  });
  it('treats an ancient view time as the clamp, not as history', () => {
    // Target stood in the lane one second ago, then moved well clear.
    const s = lane(15, 0), home = { x: s.foe.sim.x, z: s.foe.sim.z }; s.d.run(1, () => ({}));
    s.foe.sim.x = home.x + 60; s.d.run(0.6, () => ({})); const aim = aimAt(s.me, { sim: { ...s.foe.sim, ...home } }, 1.1), t = s.m.time - 0.9;
    s.d.run(0.5, () => ({ b: B.ADS | B.FIRE, ...aim, vt: t })); expect(s.me.fired).toBeGreaterThan(2); expect(s.me.damage).toBe(0);
  });
});

describe('elimination', () => {
  it('spills everything into two visible drops and one cache, and credits the kill once', () => {
    const { m, a, ev } = arena(3), v = a[1]!;
    give(v, 0, { k: 0, id: 0, r: 3, n: 12 }); give(v, 1, { k: 0, id: 4, r: 0, n: 9 }); give(v, 2, { k: 1, id: 2, r: 1, n: 3 }); v.sim.ammo = [60, 8, 0, 2];
    m.damage(v, 30, a[2]!, 'gun', 'torso', 0); m.damage(v, 500, a[0]!, 'gun', 'head', 0); m.step();
    const loose = [...m.loot.values()].map((l) => l.s), box = [...m.boxes.values()].find((b) => b.type === 'cache')!, all = [...loose, ...box.items!];
    expect(loose).toHaveLength(2); expect(loose[0]).toMatchObject({ k: 0, id: 0, r: 3 });
    expect(all.filter((q) => q.k === 0)).toHaveLength(2); expect(all.filter((q) => q.k === 2).reduce((n, q) => n + q.n, 0)).toBe(70); expect(v.sim.slots.every((q) => q === null)).toBe(true);
    expect(a[0]!.kills).toBe(1); expect(a[2]!.assists).toBe(1); expect(v.place).toBe(3); expect(ev[0]!.filter((e) => e.e === 'kill')).toHaveLength(1);
  });
  it('credits a storm death to whoever did the damage', () => {
    const { m, a } = arena(3); m.damage(a[1]!, 120, a[0]!, 'gun', 'torso', 0); m.damage(a[1]!, 999, null, 'storm', 'limb', -1); expect(a[0]!.kills).toBe(1);
  });
  it('breaks a same-tick double elimination deterministically', () => {
    const { m, a } = arena(2); a[1]!.damage = 50; m.damage(a[0]!, 999, null, 'storm', 'limb', -1); m.damage(a[1]!, 999, null, 'storm', 'limb', -1); m.step();
    expect(m.phase).toBe('ended'); expect(m.winner).toBe(a[1]); expect(m.actors.filter((q) => q.place === 1)).toHaveLength(1);
  });
});
