import { describe, expect, it } from 'vitest';
import { MOVE } from '../src/shared/content/movement';
import { TICK } from '../src/shared/protocol';
import { stepPlayer, type SimCtx } from '../src/shared/sim/player';
import { B, MODE, type Cmd, type PlayerSim } from '../src/shared/sim/state';
import { arena, cmd, Driver, pier, player, world } from './harness';

const ctx: SimCtx = { world, canFire: true };
const run = (s: PlayerSim, sec: number, f: (t: number) => Partial<Cmd>, each?: (s: PlayerSim) => void, c = ctx): void => { for (let i = 0; i < sec * 60; i++) { stepPlayer(s, cmd({ yaw: pier.yaw, ...f(i / 60) }), c); each?.(s); } };
const speed = (s: PlayerSim): number => Math.hypot(s.vx, s.vz);
const near = (s: PlayerSim, x: number, z: number): number => Math.hypot(s.x - x, s.z - z);

describe('on foot', () => {
  it('walks, runs, sprints and crouches at the table speeds', () => {
    for (const [b, mz, want] of [[0, -1, MOVE.walk], [0, 1, MOVE.run], [B.SPRINT, 1, MOVE.sprint], [B.CROUCH, 1, MOVE.crouch]] as const) { const s = player(0, mz > 0 ? -34 : -10); run(s, 1.5, () => ({ mz, b })); expect(speed(s)).toBeCloseTo(want, 1); }
  });
  it('drains sprint energy, falls back to a run, then recovers after a pause', () => {
    const s = player(0, -34); s.energy = 0.5; run(s, 1.2, () => ({ mz: 1, b: B.SPRINT })); expect(speed(s)).toBeCloseTo(MOVE.run, 1); run(s, 1, () => ({})); expect(s.energy).toBe(0); run(s, 3, () => ({})); expect(s.energy).toBeGreaterThan(1);
  });
  it('slides only from speed and gates the next slide', () => {
    const slides: number[] = [], c = { ...ctx, onMove: (_: PlayerSim, e: string) => { if (e === 'slide') slides.push(1); } };
    const slow = player(0, -34); run(slow, 1, (t) => ({ mz: -0.3, b: t > 0.5 ? B.CROUCH : 0 }), undefined, c); expect(slides).toHaveLength(0);
    const s = player(0, -34); let top = 0; run(s, 1.6, (t) => ({ mz: 1, b: B.SPRINT | (t > 0.6 && Math.floor(t * 10) % 2 ? B.CROUCH : 0) }), (q) => { top = Math.max(top, speed(q)); }, c); expect(slides).toHaveLength(1); expect(top).toBeGreaterThan(8);
  });
  it('jumps once per press and lands without damage', () => {
    let jumps = 0, hard = 0; const c = { ...ctx, onMove: (_: PlayerSim, e: string, v: number) => { if (e === 'jump') jumps++; if (e === 'land' && v > MOVE.fallSafe) hard++; } };
    const s = player(); run(s, 2, () => ({ b: B.JUMP }), undefined, c); expect(jumps).toBe(1); expect(hard).toBe(0); expect(s.grounded).toBe(1);
  });
  it('is identical for identical inputs', () => {
    const f = (t: number): Partial<Cmd> => ({ mz: 1, mx: Math.sin(t * 3), yaw: pier.yaw + Math.sin(t), b: (t % 1 > 0.8 ? B.JUMP : 0) | B.SPRINT }); const a = player(), b = player(); run(a, 6, f); run(b, 6, f); expect(a).toEqual(b);
  });
});

describe('traversal', () => {
  it('rides every zipline end to end and arrives unharmed', () => {
    for (const z of world.layout.zips) {
      const s = player(); Object.assign(s, { x: z.a.x, y: z.a.y - 1.6, z: z.a.z, grounded: 1, modeT: 1, vx: 0, vz: 0 }); let hard = 0, rode = false; const yaw = Math.atan2(z.b.x - z.a.x, z.b.z - z.a.z);
      run(s, z.len / MOVE.zipSpeed + 4, (t) => ({ yaw, b: t > 0.1 && t < 0.15 ? B.USE : 0 }), (q) => { rode ||= q.mode === MODE.ZIP; }, { ...ctx, onMove: (_s, e, v) => { if (e === 'land' && v > MOVE.fallSafe) hard++; } });
      expect(rode).toBe(true); expect(near(s, z.b.x, z.b.z)).toBeLessThan(14); expect(s.mode).toBe(MODE.FOOT); expect(hard).toBe(0);
    }
  });
  it('drops safely off a zipline mid-ride', () => {
    const z = world.layout.zips[0]!, s = player(); Object.assign(s, { x: z.a.x, y: z.a.y - 1.6, z: z.a.z, modeT: 1 }); let hard = 0;
    run(s, 9, (t) => ({ yaw: Math.atan2(z.b.x - z.a.x, z.b.z - z.a.z), b: (t > 0.1 && t < 0.15 ? B.USE : 0) | (t > 2 && t < 2.05 ? B.JUMP : 0) }), undefined, { ...ctx, onMove: (_s, e, v) => { if (e === 'land' && v > MOVE.fallSafe) hard++; } }); expect(s.mode === MODE.FOOT || s.mode === MODE.SWIM).toBe(true); expect(hard).toBe(0);
  });
  it('rides every ascender up onto its exit and back down', () => {
    for (const a of world.layout.ascenders) {
      const s = player(); Object.assign(s, { x: a.x, y: a.y0, z: a.z, modeT: 1 }); run(s, (a.y1 - a.y0) / MOVE.ascSpeed + 2, (t) => ({ b: t > 0.1 && t < 0.15 ? B.USE : 0 })); expect(Math.abs(s.y - a.y1)).toBeLessThan(1.5); expect(near(s, a.exitX, a.exitZ)).toBeLessThan(1); expect(s.grounded).toBe(1);
      Object.assign(s, { x: a.x, z: a.z, y: a.y1 - 0.2, modeT: 1 }); run(s, (a.y1 - a.y0) / MOVE.ascSpeed + 2, (t) => ({ b: t > 0.02 && t < 0.07 ? B.USE : 0 })); expect(s.y).toBeLessThan(a.y0 + 1.5);
    }
  });
  it('every air vent throws the player up and the wing-sail opens from it', () => {
    for (const v of world.layout.vents) { const s = player(); Object.assign(s, { x: v.x, y: v.y, z: v.z, modeT: 1 }); let top = 0, sail = false; run(s, 6, (t) => ({ mz: 1, b: t > 1 && Math.floor(t * 8) % 2 ? B.JUMP : 0 }), (q) => { top = Math.max(top, q.y - v.y); sail ||= q.mode === MODE.GLIDE; }); expect(top).toBeGreaterThan(6); expect(sail).toBe(true); }
  });
  it('mantles a chest-high ledge', () => {
    const c = world.col.colliders.filter((q) => !q.cyl && q.hx > 0.5 && q.hz > 0.5).find((q) => { const g = world.terrain.height(q.x, q.z), h = q.y1 - g; return h > 1 && h < 1.4 && Math.abs(q.y0 - g) < 0.3 && [0, 1].every((k) => world.col.fits(q.x, q.y1 + 0.05, q.z, 0.35, 1.8) && k < 2); });
    expect(c).toBeDefined(); let ok = false;
    for (let k = 0; k < 16 && !ok; k++) { const a = (k * Math.PI) / 8, d = Math.hypot(c!.hx, c!.hz) + 0.9, s = player(); Object.assign(s, { x: c!.x - Math.sin(a) * d, z: c!.z - Math.cos(a) * d }); s.y = world.col.floor(s.x, s.z, c!.y1).y; if (s.y > c!.y1 - 0.8) continue; run(s, 1.5, (t) => ({ yaw: a, mz: t < 0.9 ? 1 : 0, b: Math.floor(t * 6) % 2 ? B.JUMP : 0 }), (q) => { ok ||= q.mode === MODE.MANTLE; }); }
    expect(ok).toBe(true);
  });
  it('swims without sinking and can always wade out', () => {
    const s = player(); Object.assign(s, { x: 560, z: 560, y: -1.2, mode: MODE.SWIM }); const yaw = Math.atan2(-560, -560); run(s, 4, () => ({ yaw, mz: 1 })); expect(s.mode).toBe(MODE.SWIM); expect(speed(s)).toBeCloseTo(MOVE.swim, 0); expect(s.y).toBeGreaterThan(-1.6);
    run(s, 100, () => ({ yaw, mz: 1, b: B.JUMP }), (q) => { if (q.mode === MODE.FOOT && q.y > 0.3) q.energy = -1; }); expect(s.y).toBeGreaterThan(-0.5);
  });
  it('freefall to glide to touchdown never hurts, even off a rooftop edge moments later', () => {
    for (const [x, z] of [[0, 0], [20, 20], [62, 8], [290, 215], [-80, -375]] as const) {
      const s = player(); Object.assign(s, { x, z, y: 235, mode: MODE.FREEFALL, grounded: 0, modeT: 0 }); let hard = 0, touched = false, glided = false;
      run(s, 40, () => ({ mz: touched ? 1 : 0, pitch: touched ? 0 : -1.4 }), (q) => { glided ||= q.mode === MODE.GLIDE; }, { ...ctx, onMove: (_s, e, v) => { if (e === 'touchdown') touched = true; if (e === 'land' && v > MOVE.fallSafe && s.modeT < MOVE.landingGrace) hard++; } });
      expect(glided).toBe(true); expect(touched || s.mode === MODE.SWIM).toBe(true); expect(hard).toBe(0);
    }
  });
  it('a long unprotected fall does hurt', () => { const { m, a } = arena(2); Object.assign(a[0]!.sim, { x: 0, z: 30, y: world.terrain.height(0, 30) + 14, grounded: 0, safeFall: 0 }); new Driver(m, 1).run(3, () => ({})); expect(a[0]!.taken).toBeGreaterThan(20); });
});

describe('server validation', () => {
  it('ignores impossible commands and time theft', () => {
    const { m, a } = arena(2), s = a[0]!.sim, x = s.x, z = s.z; let seq = 0;
    m.input(1, [cmd({ seq: ++seq, mx: NaN, mz: 1 }), cmd({ seq: ++seq, mx: 1e9, mz: 1e9, yaw: Infinity })]); m.step(); expect(Math.hypot(s.x - x, s.z - z)).toBe(0);
    for (let i = 0; i < 60; i++) { m.input(1, Array.from({ length: 30 }, () => cmd({ seq: ++seq, dt: 0.05, mz: 50, mx: 50, yaw: pier.yaw, b: B.SPRINT }))); m.step(); }
    expect(Math.hypot(s.x - x, s.z - z)).toBeLessThan(MOVE.sprint * 60 * TICK * 1.25 + 2);
  });
  it('drops a rider safely when a shove interrupts the ride', () => {
    const { m, a } = arena(2), z = world.layout.zips[0]!, s = a[0]!.sim; Object.assign(s, { x: z.a.x, y: z.a.y - 1.6, z: z.a.z, grounded: 1, modeT: 1 }); const d = new Driver(m, 1), yaw = Math.atan2(z.b.x - z.a.x, z.b.z - z.a.z);
    d.run(1, (t) => ({ yaw, b: t > 0.1 && t < 0.15 ? B.USE : 0 })); expect(s.mode).toBe(MODE.ZIP); m.shove(a[0]!, s.x + 1, s.y, s.z, 14); expect(s.mode).toBe(MODE.FOOT); d.run(5, () => ({})); expect(Number.isFinite(s.y)).toBe(true); expect([MODE.FOOT, MODE.SWIM, MODE.DEAD]).toContain(s.mode);
  });
});
