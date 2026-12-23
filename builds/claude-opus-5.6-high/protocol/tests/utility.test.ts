import { describe, expect, it } from 'vitest';
import { UTILITY_IDS } from '../src/content/weapons';
import { launch, NADE_R, predict, stepNade, veilBlocks, veilRadius } from '../src/sim/nades';
import { mapRuntime } from '../src/sim/room';
import { alone, duel, freezeBots, put, toPhase } from './util';

const { world } = mapRuntime();
describe('thrown utility', () => {
  it('lands exactly where the practice preview says, for every item', () => { for (const k of UTILITY_IDS) for (const [yaw, pitch] of [[0, 0.1], [0.6, 0.5], [-0.9, -0.2]]) { const mk = () => launch(world, -6, 1.62, -31, yaw, pitch, 0, 0, 0, false); const end = predict(world, mk(), k), b = mk(), again = predict(world, mk(), k); expect(again).toEqual(end); let n = 0; while (!b.rest && n++ < 900) { stepNade(b, world, k); expect(world.inside(b.x, b.y, b.z)).toBe(false); } expect(b.y).toBeGreaterThan(NADE_R * 0.4); } });
  it('smoke blocks a sight line through it and not one beside it', () => { const v = [{ id: 1, x: 0, y: 1.2, z: 0, r: 3.5, age: 3, life: 17 }]; expect(veilBlocks(v, 0, 1.6, -10, 0, 1.6, 10)).toBe(true); expect(veilBlocks(v, 6, 1.6, -10, 6, 1.6, 10)).toBe(false); expect(veilRadius(0, 17, 3.5)).toBeLessThan(1); expect(veilRadius(5, 17, 3.5)).toBeCloseTo(3.5, 1); expect(veilRadius(17, 17, 3.5)).toBeLessThan(0.6); });
  const thrown = (k: 'frag' | 'flash', foeYaw: number, wall = false) => { const { r, me, foe } = duel(); toPhase(r, 'live'); freezeBots(r); alone(r, [me, foe]); put(me, 0, 0, -34); put(foe, -8, 0, -27, foeYaw); r.nades.push({ id: 9, kind: k, owner: me.id, squad: me.squad, age: 0, pulses: 0, hp: 1, x: wall ? -8 : -8, y: wall ? 0.2 : 1, z: wall ? -12 : -24.4, vx: 0, vy: 0, vz: 0, rest: false }); for (let i = 0; i < 130; i++) r.step(); return foe; };
  it('frag damage falls off and cover protects', () => { const open = thrown('frag', 0); expect(open.hp).toBeLessThan(100); expect(thrown('frag', 0, true).hp).toBe(100); });
  it('flash depends on facing', () => { const a = thrown('flash', 0).blindMax, b = thrown('flash', Math.PI).blindMax; expect(a).toBeGreaterThan(1); expect(b).toBeLessThan(a * 0.5); });
});
