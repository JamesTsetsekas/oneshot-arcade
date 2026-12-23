import { describe, expect, it } from 'vitest';
import { LOOKS, Actor } from '../src/character/actor';
import { rayActor } from '../src/combat/combat';
import { WEAPONS } from '../src/combat/weapons';
import { yawOf } from '../src/core/math';
import { Bot, makeSim } from './bot';

describe('player', () => {
  it('walks, sprints, tires, crouches and jumps to the tuned numbers', async () => {
    const s = await makeSim(1, false), b = new Bot(s), a = s.player.actor; s.placePlayer({ x: -165, z: -300 }, Math.PI / 2); const go = (sec: number, f: object): number => { let v = 0; b.until(() => { v = Math.max(v, a.speed); return false; }, sec, (i) => { i.mz = 1; i.camYaw = Math.PI / 2; Object.assign(i, f); }); return v; };
    expect(go(1, {})).toBeCloseTo(4.4, 1); expect(go(1, { sprint: true })).toBeCloseTo(6.2, 1); go(8, { sprint: true }); expect(s.player.stamina).toBeLessThan(2.2); b.tick((i) => { i.crouch = true; }); b.wait(0.5); expect(go(1, {})).toBeCloseTo(1.8, 1); b.tick((i) => { i.crouch = true; });
    b.wait(0.5); const y = a.pos.y; let top = 0; b.tick((i) => { i.jump = true; }); b.until(() => { top = Math.max(top, a.pos.y - y); return false; }, 1); expect(top).toBeGreaterThan(0.72); expect(top).toBeLessThan(0.98); expect(a.grounded).toBe(true);
  });
  it('vaults rails, swims, and climbs back out', async () => {
    const s = await makeSim(1, false), b = new Bot(s), a = s.player.actor; s.placePlayer({ x: 98.5, z: -120 }, Math.PI / 2); b.until(() => a.pos.x > 99.8, 3, (i) => { i.mz = 1; i.camYaw = Math.PI / 2; }); expect(a.pos.x).toBeLessThan(101.2);
    b.tick((i) => { i.jump = true; i.mz = 1; i.camYaw = Math.PI / 2; }); expect(a.pose).toBe('vault'); b.until(() => a.swimming, 6, (i) => { i.mz = 1; i.camYaw = Math.PI / 2; }); expect(a.swimming).toBe(true); b.wait(1); expect(a.pos.y).toBeLessThan(-2);
    b.until(() => !a.swimming && a.pos.y > 0, 30, (i) => { i.mz = 1; i.camYaw = -Math.PI / 2; }); expect(a.pos.y).toBeGreaterThan(0);
  });
  it('is stopped by walls at sprint speed', async () => {
    const s = await makeSim(1, false), b = new Bot(s), q = s.world.buildings.find((o) => o.style === 'market')!; s.placePlayer({ x: q.x + Math.sin(q.yaw) * (q.hd + 3), z: q.z + Math.cos(q.yaw) * (q.hd + 3) }, 0); const yaw = yawOf(q.x - s.player.pos.x, q.z - s.player.pos.z); b.until(() => false, 3, (i) => { i.mz = 1; i.sprint = true; i.camYaw = yaw; });
    expect(Math.hypot(s.player.pos.x - q.x, s.player.pos.z - q.z)).toBeGreaterThan(q.hd * 0.99);
  });
  it('hit zones, stun, reload and nonlethal takedown', async () => {
    const s = await makeSim(1, false), b = new Bot(s); s.placePlayer({ x: -165, z: -300 }, 0); const t = new Actor('rival', LOOKS.rival!, 0, 0, 10); const o = { x: 0, y: 1.6, z: 0 };
    expect(rayActor(o, { x: 0, y: 0, z: 1 }, t, 50)?.zone).toBe('head'); expect(rayActor({ ...o, y: 1.2 }, { x: 0, y: 0, z: 1 }, t, 50)?.zone).toBe('torso'); expect(rayActor({ ...o, y: 0.4 }, { x: 0, y: 0, z: 1 }, t, 50)?.zone).toBe('limb'); expect(rayActor(o, { x: 0, y: 0, z: -1 }, t, 50)).toBeNull();
    const p = s.player.pos, g = s.fighters.spawn({ faction: 'security', look: 'guard', x: p.x, z: p.z + 8 }); s.player.select('sidearm'); b.wait(0.1); b.tick((i) => { i.firePressed = i.fire = i.aim = true; i.aimPoint = { x: g.pos.x, y: g.pos.y + 1.2, z: g.pos.z }; }); expect(g.stun).toBeGreaterThan(5); expect(g.dead).toBe(false); expect(s.player.inv.mag.stun).toBe(WEAPONS.stun.mag - 1);
    b.tick((i) => { i.reload = true; }); b.wait(WEAPONS.stun.reload + 0.2); expect(s.player.inv.mag.stun).toBe(WEAPONS.stun.mag);
    const h = s.fighters.spawn({ faction: 'security', look: 'guard', x: p.x, z: p.z + 1.4, yaw: 0 }); s.player.actor.yaw = 0; b.tick((i) => { i.melee = true; }); expect(h.stun).toBeGreaterThan(30); expect(h.dead).toBe(false);
  });
  it('dies, pays a fee, and comes back at the depot', async () => {
    const s = await makeSim(1, false), b = new Bot(s); s.placePlayer({ x: 300, z: 60 }, 0); b.wait(2.2); const m = s.money; s.player.hurt(500, null); expect(s.player.actor.dead).toBe(true); b.wait(5); expect(s.player.actor.dead).toBe(false); expect(s.money).toBeLessThan(m); expect(s.player.pos.x).toBeLessThan(-150);
  });
  it('save data round-trips through JSON', async () => {
    const s = await makeSim(1, false), b = new Bot(s); s.money = 777; s.trust = 2.4; s.player.inv.medkits = 2; s.player.inv.outfits.push('rowanDock'); s.wear('rowanDock'); s.placePlayer({ x: -60, z: -128 }, 1); b.wait(0.1); const d = JSON.parse(JSON.stringify(s.serialize('t'))) as ReturnType<typeof s.serialize>; const t = await makeSim(2, false); t.restore(d); expect(t.money).toBe(777); expect(t.player.inv.medkits).toBe(2); expect(t.player.outfit).toBe('rowanDock'); expect(Math.abs(t.player.pos.x - s.player.pos.x)).toBeLessThan(1); expect(t.trustLevel).toBe(2);
  });
});

it('never stays wedged between a parked bike and a lamp post', async () => {
  const s = await makeSim(3, false), b = new Bot(s), k = s.courierBike!; k.teleport(96.6, -90.07, 0); s.player.actor.teleport(97, s.world.height(97, -90), -90, 0); b.wait(0.3);
  expect(b.walk({ x: 96.4, z: -112 }, 1, 20)).toBe(true);
});

it('a car beached on street furniture can be put back on open ground', async () => {
  const s = await makeSim(17, false), b = new Bot(s), crate = s.world.props.find((p) => p.type === 'spool' && s.world.nav.nearestFree(p.x, p.z, 4))!; expect(crate).toBeTruthy();
  const v = s.spawnVehicle('marlowe', 0, crate.x, crate.z, 0); v.teleport(crate.x, crate.z, 0, s.world.height(crate.x, crate.z) + 1.4); s.player.sit(v); b.wait(2); const before = v.pos.y;
  expect(s.freeVehicle()).toBe(true); b.wait(1); expect(v.pos.y).toBeLessThan(before - 0.2); expect(Math.abs(v.pos.y - s.world.height(v.pos.x, v.pos.z) - v.spec.com)).toBeLessThan(0.12);
});
