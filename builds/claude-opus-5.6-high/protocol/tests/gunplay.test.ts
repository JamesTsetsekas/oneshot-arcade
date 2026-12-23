import { describe, expect, it } from 'vitest';
import { DT, MOVE, TICK_RATE } from '../src/content/rules';
import { recoilAt, WEAPONS, WEAPON_IDS } from '../src/content/weapons';
import { BTN } from '../src/protocol/types';
import { carrySpeed, currentSpread, newArms, newGun, stepArms } from '../src/sim/arms';
import { damage, trace } from '../src/sim/ballistics';
import { newBody, speedOf, stepBody } from '../src/sim/body';
import { CollisionWorld } from '../src/sim/collision';
import { mapRuntime } from '../src/sim/room';
import { alone, cmd, Driver, duel, events, freezeBots, put, secs, toPhase } from './util';

const { world } = mapRuntime();
describe('movement', () => {
  const run = (b = newBody(0, 0, -30.8, 0), btn: number = BTN.fwd, n = 64, max = 4.7) => { for (let i = 0; i < n; i++) stepBody(b, cmd({ btn }), world, max, false); return b; };
  it('reaches carry speed and no more', () => { const b = run(newBody(-8, 0, -33, 0), BTN.fwd, 40); expect(speedOf(b)).toBeCloseTo(4.7, 1); });
  it('diagonal input is not faster', () => { const b = run(newBody(-8, 0, -33, 0), BTN.fwd | BTN.right, 30); expect(speedOf(b)).toBeLessThanOrEqual(4.72); });
  it('walking and crouching use their multipliers', () => { expect(speedOf(run(newBody(-8, 0, -33, 0), BTN.fwd | BTN.walk))).toBeCloseTo(4.7 * MOVE.walkMult, 1); expect(speedOf(run(newBody(-8, 0, -33, 0), BTN.fwd | BTN.crouch))).toBeCloseTo(4.7 * MOVE.crouchMult, 1); });
  it('stops a full-speed strafe in under 0.2 seconds', () => { const stop = (btn: number) => { const b = run(newBody(-8, 0, -33, 0), BTN.right, 40); let n = 0; while (speedOf(b) > 1.2 && n < 99) { stepBody(b, cmd({ btn }), world, 4.7, false); n++; } return n * DT; }; expect(stop(BTN.left)).toBeLessThan(0.2); expect(stop(0)).toBeLessThan(0.2); });
  it('jumps the authored height and lands', () => { const b = newBody(-8, 0, -33, 0); let top = 0, landed = 0; for (let i = 0; i < 80; i++) { const o = stepBody(b, cmd({ btn: i < 3 ? BTN.jump : 0 }), world, 4.7, false); top = Math.max(top, b.y); landed = Math.max(landed, o.landed); } expect(top).toBeGreaterThan(0.7); expect(top).toBeLessThan(0.85); expect(landed).toBeGreaterThan(2); expect(b.y).toBeCloseTo(0, 2); });
  it('never leaves the map or enters a solid under random input', () => { let s = 9; const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647; for (let k = 0; k < 8; k++) { const b = newBody(-8 + k, 0, -32.5, 0); let yaw = 0, btn = 1; for (let i = 0; i < 1200; i++) { if (i % 24 === 0) { yaw = rnd() * 6.28; btn = Math.floor(rnd() * 64); } stepBody(b, cmd({ yaw, btn }), world, 5.5, false); expect(Math.abs(b.x) < 36 && Math.abs(b.z) < 36 && b.y > -0.05).toBe(true); expect(world.inside(b.x, b.y + 0.6, b.z)).toBe(false); } } });
});
describe('weapons', () => {
  const setup = (id: 'aster' | 'vela' | 'longglass' | 'lumen' | 'atlas') => { const a = newArms(), b = newBody(0, 0, 0, 0); if (id === 'vela') a.slot = 1; else { a.primary = newGun(id); a.slot = 0; } a.draw = 0; return { a, b }; };
  it('fires at its authored rate regardless of input spam', () => { for (const id of ['aster', 'atlas'] as const) { const { a, b } = setup(id); const at: number[] = []; for (let i = 0; i < TICK_RATE * 2; i++) stepArms(a, b, cmd({ btn: BTN.fire }), false, false, (e) => { if (e.k === 'fire') at.push(i); }); const rpm = (60 * TICK_RATE * (at.length - 1)) / (at[at.length - 1] - at[0]); expect(Math.abs(rpm / WEAPONS[id].rpm - 1)).toBeLessThan(0.03); } });
  it('semi-automatic weapons need a new press per shot', () => { const { a, b } = setup('vela'); let n = 0; for (let i = 0; i < 128; i++) stepArms(a, b, cmd({ btn: BTN.fire }), false, false, (e) => { if (e.k === 'fire') n++; }); expect(n).toBe(1); });
  it('burst fires three', () => { const { a, b } = setup('lumen'); let n = 0; for (let i = 0; i < 40; i++) stepArms(a, b, cmd({ btn: i < 2 ? BTN.fire : 0 }), false, false, (e) => { if (e.k === 'fire') n++; }); expect(n).toBe(3); });
  it('reload moves rounds from reserve and takes the authored time', () => { const { a, b } = setup('aster'); a.primary!.mag = 4; let done = 0; for (let i = 1; i < 400 && !done; i++) stepArms(a, b, cmd({ btn: i < 3 ? BTN.reload : 0 }), false, false, (e) => { if (e.k === 'reloaded') done = i * DT; }); expect(done).toBeGreaterThan(2.7); expect(done).toBeLessThan(2.95); expect(a.primary).toMatchObject({ mag: 30, reserve: 64 }); });
  it('spread grows with movement and air, shrinks when crouched', () => { const { a, b } = setup('aster'), d = WEAPONS.aster; const still = currentSpread(a, b, d); b.crouch = 1; expect(currentSpread(a, b, d)).toBeLessThan(still); b.crouch = 0; b.vx = 4.7; const run = currentSpread(a, b, d); expect(run).toBeGreaterThan(still * 6); b.ground = false; expect(currentSpread(a, b, d)).toBeGreaterThan(run); });
  it('recoil is the same learnable path every time', () => { for (const id of WEAPON_IDS) { const w = WEAPONS[id]; const p = (i: number) => ({ ...recoilAt(w, i, { p: 0, y: 0 }) }); expect(p(0)).toEqual({ p: w.recoil[0][0], y: w.recoil[0][1] }); if (w.auto && w.id !== 'tool') expect(p(8).p).toBeGreaterThan(p(2).p); expect(p(7)).toEqual(p(7)); } });
  it('heavier guns carry slower and scoping slows further', () => { const { a } = setup('longglass'); const s = carrySpeed(a); a.scope = 1; expect(carrySpeed(a)).toBeLessThan(s); expect(s).toBeLessThan(WEAPONS.tool.speed); });
});
describe('damage', () => {
  const E = (_w: string) => 1; // full energy: nothing penetrated
  it('rifle headshots: Krait kills through a helmet at 30 m, Aster only up close', () => { expect(damage(WEAPONS.krait, 'head', 30, E('krait'), 100, true).hp).toBeGreaterThanOrEqual(100); expect(damage(WEAPONS.aster, 'head', 15, E('aster'), 100, true).hp).toBeGreaterThanOrEqual(100); expect(damage(WEAPONS.aster, 'head', 60, E('aster'), 100, true).hp).toBeLessThan(100); });
  it('Longglass kills an armored torso, not a leg', () => { expect(damage(WEAPONS.longglass, 'chest', 40, E('longglass'), 100, true).hp).toBeGreaterThanOrEqual(100); expect(damage(WEAPONS.longglass, 'leg', 40, E('longglass'), 100, true).hp).toBeLessThan(100); });
  it('armor absorbs torso damage but not leg damage, and falloff applies', () => { const d = WEAPONS.vela; expect(damage(d, 'chest', 5, E('vela'), 100, false).hp).toBeLessThan(damage(d, 'chest', 5, E('vela'), 0, false).hp); expect(damage(d, 'leg', 5, E('vela'), 100, true).hp).toBe(damage(d, 'leg', 5, E('vela'), 0, false).hp); expect(damage(d, 'chest', 30, E('vela'), 0, false).hp).toBeLessThan(damage(d, 'chest', 3, E('vela'), 0, false).hp); });
  it('a vest alone does not protect the head', () => expect(damage(WEAPONS.kite, 'head', 5, E('kite'), 100, false).armored).toBe(false));
  it('rifles pass a thin panel with reduced energy and never pass concrete', () => {
    const solid = (surface: 'thin' | 'hard', t: number) => new CollisionWorld([{ kind: 'box', x: 0, y: 1, z: 5, hx: 2, hy: 2, hz: t / 2, yaw: 0, sin: 0, cos: 1, surface, mat: 0, tint: [1, 1, 1], bevel: false, deco: false, hidden: false, uvRot: false } as never]); const target = { id: 7, ray: () => ({ t: 10, zone: 'chest' as const }) };
    const thin = trace(solid('thin', 0.12), [target], WEAPONS.aster, 0, 1, 0, 0, 0, 1), hard = trace(solid('hard', 0.4), [target], WEAPONS.aster, 0, 1, 0, 0, 0, 1); expect(thin.hits.length).toBe(1); expect(thin.hits[0].energy).toBeLessThan(1); expect(thin.hits[0].walls).toBe(1); expect(hard.hits.length).toBe(0);
  });
  it('a standing rifleman hits what the crosshair is on', () => { const { r, id, me, foe } = duel(); toPhase(r, 'live'); freezeBots(r); alone(r, [me, foe]); put(me, -6.4, 0, -32, 0); put(foe, -6.4, 0, -16, Math.PI); me.arms.primary = newGun('aster'); me.arms.slot = 0; me.arms.draw = 0; const d = new Driver(r, id); d.step({}, 30); events(r, id); d.step({ btn: BTN.fire, pitch: -0.012 }, 2); const hit = events(r, id).find((e) => e.t === 'hit'); expect(hit).toBeTruthy(); expect(foe.hp).toBeLessThan(100); });
  it('does not shoot through world geometry into a hidden player', () => { const { r, id, me, foe } = duel(); toPhase(r, 'live'); freezeBots(r); alone(r, [me, foe]); put(me, 0, 0, -30, 0); put(foe, 0, 0, 30, Math.PI); me.arms.primary = newGun('longglass'); me.arms.slot = 0; me.arms.draw = 0; new Driver(r, id).step({ btn: BTN.fire }, secs(0.2)); expect(foe.hp).toBe(100); });
});
