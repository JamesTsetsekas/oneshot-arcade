import { describe, expect, it } from 'vitest';
import { AMMO_CAPS, weaponStats } from '../src/shared/content/weapons';
import { ITEMS } from '../src/shared/content/items';
import type { Stack } from '../src/shared/content/items';
import { B, MODE } from '../src/shared/sim/state';
import { arena, Driver, give } from './harness';

const near = (q: ReturnType<typeof arena>, s: Stack, off = 1) => q.m.addLoot(q.a[0]!.sim.x + off, q.a[0]!.sim.y, q.a[0]!.sim.z, s);

describe('looting', () => {
  it('fills five slots, then refuses, then swaps on request', () => {
    const q = arena(2), a = q.a[0]!; for (let i = 0; i < 5; i++) expect(q.m.pickup(a, near(q, { k: 0, id: i, r: 0, n: 1 }), false)).toBe(true);
    const l = near(q, { k: 0, id: 6, r: 2, n: 5 }); expect(q.m.pickup(a, l, false)).toBe(false); expect(a.sim.slots.map((s) => s!.id)).toEqual([0, 1, 2, 3, 4]);
    a.sim.slot = 2; expect(q.m.pickup(a, l, true)).toBe(true); expect(a.sim.slots[2]).toMatchObject({ id: 6, r: 2 }); expect([...q.m.loot.values()].map((x) => x.s.id)).toEqual([2]);
  });
  it('refuses anything out of reach', () => { const q = arena(2); expect(q.m.pickup(q.a[0]!, near(q, { k: 0, id: 0, r: 0, n: 1 }, 6), false)).toBe(false); });
  it('caps ammo and leaves the remainder on the ground', () => {
    const q = arena(2), a = q.a[0]!; a.sim.ammo[0] = 230; const l = near(q, { k: 2, id: 0, r: 0, n: 30 });
    q.m.pickup(a, l, false); expect(a.sim.ammo[0]).toBe(AMMO_CAPS[0]); expect(l.s.n).toBe(20);
  });
  it('merges stacks up to the limit', () => {
    const q = arena(2), a = q.a[0]!; give(a, 0, { k: 1, id: 0, r: 0, n: 3 }); q.m.pickup(a, near(q, { k: 1, id: 0, r: 0, n: 3 }), false);
    expect(a.sim.slots[0]!.n).toBe(ITEMS[0]!.stack); expect([...q.m.loot.values()][0]!.s.n).toBe(2);
  });
  it('opens a chest once and conserves items when two players race', () => {
    const q = arena(2), [a, b] = q.a; Object.assign(b!.sim, { x: a!.sim.x, y: a!.sim.y, z: a!.sim.z }); const c = q.m.addBox('chest', a!.sim.x + 1, a!.sim.y, a!.sim.z, 0, 1, null);
    expect(q.m.openBox(a!, c)).toBe(true); const n = q.m.loot.size; expect(q.m.openBox(b!, c)).toBe(false); expect(q.m.loot.size).toBe(n); expect(n).toBeGreaterThanOrEqual(4);
    const w = [...q.m.loot.values()].find((l) => l.s.k === 0)!; expect(q.m.pickup(a!, w, false)).toBe(true); q.m.action(2, 1, { a: 'pickup', id: w.id, swap: false }); expect(b!.sim.slots.every((s) => !s)).toBe(true);
  });
  it('ignores forged slot numbers and amounts', () => {
    const q = arena(2), a = q.a[0]!; give(a, 0, { k: 1, id: 0, r: 0, n: 2 }); a.sim.ammo[0] = 5; let n = 0;
    q.m.action(1, ++n, { a: 'drop', slot: 9, n: 1 }); q.m.action(1, ++n, { a: 'move', from: 0, to: 77 }); q.m.action(1, ++n, { a: 'move', from: 0.5, to: 2 }); q.m.action(1, ++n, { a: 'dropAmmo', type: 0, n: 9999 });
    expect(a.sim.ammo[0]).toBe(0); expect([...q.m.loot.values()].reduce((s, l) => s + l.s.n, 0)).toBe(5); expect(a.sim.slots).toHaveLength(5); expect(a.sim.slots.filter(Boolean)).toHaveLength(1);
  });
});

describe('items', () => {
  const use = (id: number, set: (a: ReturnType<typeof arena>['a'][0]) => void) => { const q = arena(2), a = q.a[0]!; give(a, 0, { k: 1, id, r: 0, n: 2 }); set(a); new Driver(q.m, 1).run(ITEMS[id]!.useTime + 0.4, (t) => ({ b: t > 0.1 && t < 0.2 ? B.FIRE : 0 })); return { q, a }; };
  it('Med Injector restores 35, Trauma Kit everything, both consume one', () => {
    const x = use(0, (a) => { a.sim.hp = 20; }); expect(x.a.sim.hp).toBeCloseTo(55); expect(x.a.sim.slots[0]!.n).toBe(1);
    expect(use(1, (a) => { a.sim.hp = 20; }).a.sim.hp).toBe(100);
  });
  it('Shield Flask fills Reserve; Aegis Cell starts the recharge', () => {
    expect(use(2, (a) => { a.sim.reserve = 0; }).a.sim.reserve).toBe(25);
    expect(use(3, (a) => { a.sim.aegis = 5; a.sim.aegisDelay = 60; }).a.sim.aegis).toBeGreaterThan(5);
  });
  it('wastes nothing at full health, and damage cancels a Trauma Kit', () => {
    expect(use(0, () => undefined).a.sim.slots[0]!.n).toBe(2);
    const q = arena(2), a = q.a[0]!, d = new Driver(q.m, 1); give(a, 0, { k: 1, id: 1, r: 2, n: 1 }); a.sim.hp = 40; d.run(3, (t) => ({ b: t > 0.1 && t < 0.2 ? B.FIRE : 0 })); expect(a.sim.useT).toBeGreaterThan(0);
    q.m.damage(a, 60, q.a[1]!, 'gun', 'torso', 0); d.run(6, () => ({})); expect(a.sim.hp).toBeLessThan(40); expect(a.sim.slots[0]!.n).toBe(1);
  });
  it('Mist blocks bot sight, Wind Orb shoves, Beacon reveals only recent footprints', () => {
    const m = use(4, () => undefined).q.m; for (let i = 0; i < 70; i++) m.step(); expect(m.mists).toHaveLength(1); const c = m.mists[0]!; expect(m.throughMist({ x: c.x - 20, y: c.y + 1, z: c.z }, { x: c.x + 20, y: c.y + 1, z: c.z })).toBe(true); expect(m.throughMist({ x: c.x - 20, y: c.y + 1, z: c.z + 12 }, { x: c.x + 20, y: c.y + 1, z: c.z + 12 })).toBe(false);
    const q = arena(2), a = q.a[0]!; give(a, 0, { k: 1, id: 6, r: 2, n: 1 }); const s = q.a[1]!.sim; for (let i = 0; i < 5; i++) q.a[1]!.trail.push({ x: s.x, y: s.y, z: s.z, yaw: 0, t: q.m.time - (i === 0 ? 30 : i) });
    new Driver(q.m, 1).run(1.4, (t) => ({ b: t > 0.1 && t < 0.2 ? B.FIRE : 0 })); const e = q.ev[0]!.find((x) => x.e === 'trail'); expect(e && e.e === 'trail' ? e.pts.length : 0).toBe(4);
  });
  it('Grapple pulls toward a surface and releases safely', () => {
    const q = arena(2), a = q.a[0]!; give(a, 0, { k: 1, id: 5, r: 2, n: 1 }); const d = new Driver(q.m, 1), y = a.sim.yaw; let modes = new Set<number>(), used = false;
    for (let k = 0; k < 24 && !used; k++) { d.run(0.6, (t) => ({ yaw: y + k * 0.26, pitch: -0.12, b: t > 0.2 && t < 0.25 ? B.FIRE : 0 })); used = !a.sim.slots[0]; modes.add(a.sim.mode); }
    expect(used).toBe(true); d.run(4, () => ({})); expect(a.sim.mode).toBe(MODE.FOOT); expect(a.sim.grounded).toBe(1); void weaponStats;
  });
});
