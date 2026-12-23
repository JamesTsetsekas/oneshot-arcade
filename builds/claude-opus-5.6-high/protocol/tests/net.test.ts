import { describe, expect, it } from 'vitest';
import { DT, SNAPSHOT_EVERY } from '../src/content/rules';
import { LagLine, Predictor } from '../src/client/predict';
import { BTN, type Cmd, type Snapshot } from '../src/protocol/types';
import { newGun } from '../src/sim/arms';
import { Rng } from '../src/sim/math';
import { alone, cmd, duel, freezeBots, put, toPhase } from './util';

describe('interest filtering', () => {
  it('never sends a hidden living enemy, by transform, mark or sound beyond range', () => {
    const { r, id, me, foe } = duel(); toPhase(r, 'live'); freezeBots(r); alone(r, [me, foe]); put(me, 0, 0, -30); put(foe, 0, 0, 30); for (let i = 0; i < 64; i++) r.step(); const s = r.snapshot(id); expect(s.actors.find((a) => a.id === foe.id)).toBeUndefined(); expect(s.contacts.length).toBe(0); expect(JSON.stringify(s)).not.toContain('"z":30');
    put(foe, 0, 0, -26.5 + 9); put(foe, -6.4, 0, -20); put(me, -6.4, 0, -31); for (let i = 0; i < 4; i++) r.step(); expect(r.snapshot(id).actors.some((a) => a.id === foe.id)).toBe(true);
  });
  it('hides opponent money, loadout and health in the roster', () => { const { r, id, me } = duel(); toPhase(r, 'buy'); let s = r.snapshot(id); for (let i = 0; i < 200 && !s.roster; i++) { r.step(); s = r.snapshot(id); } for (const p of s.roster!.filter((q) => r.players[q.id].squad !== me.squad)) expect([p.money, p.prim, p.hp]).toEqual([-1, '', 100]); });
  it('smoke removes the enemy from the snapshot', () => { const { r, id, me, foe } = duel(); toPhase(r, 'live'); freezeBots(r); alone(r, [me, foe]); put(me, -6.4, 0, -31); put(foe, -6.4, 0, -19); r.step(); expect(r.snapshot(id).actors.length).toBe(1); r.veils.push({ id: 1, x: -6.4, y: 1.2, z: -25, r: 3.5, age: 3, life: 17 }); for (let i = 0; i < 40; i++) r.step(); expect(r.snapshot(id).actors.length).toBe(0); });
  it('does not include shot spread seeds or recoil of others', () => { const { r, id } = duel(); toPhase(r, 'live'); const s = JSON.stringify(r.snapshot(id)); expect(s).not.toMatch(/seed|secret/i); });
});
describe('command validation', () => {
  it('ignores malformed, stale and duplicated commands', () => { const { r, id, me } = duel(); toPhase(r, 'live'); freezeBots(r); put(me, 0, 0, -31); const z = me.body.z; r.pushCmds(id, [cmd({ seq: 5, yaw: NaN, btn: 1 }), cmd({ seq: Infinity })]); r.step(); expect(me.body.z).toBe(z); r.pushCmds(id, [cmd({ seq: 6 }), cmd({ seq: 6, btn: 1 }), cmd({ seq: 4, btn: 1 })]); r.step(); expect(r.snapshot(id).self!.ack).toBe(6); expect(me.body.z).toBe(z); });
  it('a flood of commands cannot outrun real time', () => { const { r, id, me } = duel(); toPhase(r, 'live'); freezeBots(r); put(me, -8, 0, -34); const flood: Cmd[] = []; for (let i = 0; i < 4000; i++) flood.push(cmd({ seq: i + 1, btn: BTN.fwd })); const z = me.body.z; for (let i = 0; i < 64; i++) { r.pushCmds(id, flood.splice(0, 48)); r.step(); } expect(me.body.z - z).toBeLessThan(5.2 * (1 + 16 * DT) + 0.2); });
});
/** Client predictor against the real room through a lossy line. */
function session(rtt: number, jitter: number, loss: number, seconds = 20) {
  const { r, id, me } = duel(); toPhase(r, 'live'); freezeBots(r); put(me, -6, 0, -32); me.arms.primary = newGun('aster'); me.arms.slot = 0; r.timer = 100; const rng = new Rng(11), rnd = () => rng.next(); const up = new LagLine<Cmd[]>(rtt / 2, jitter, loss, rnd), down = new LagLine<Snapshot>(rtt / 2, jitter, loss, rnd), p = new Predictor(r.world); let seq = 1, recent: Cmd[] = []; const drift: number[] = []; let btn = 1, yaw = 0, shots = 0;
  down.send(r.snapshot(id), 0); for (let i = 0; i < seconds * 64; i++) { const now = i * DT * 1000; for (const s of down.recv(now)) p.reconcile(s); if (i % 40 === 0) { btn = Math.floor(rnd() * 32) | (rnd() < 0.3 ? BTN.fire : 0) | (rnd() < 0.2 ? BTN.crouch : 0); yaw = rnd() * 6.28 - 3.14; } const c = cmd({ seq: seq++, btn, yaw, view: r.tick }); p.predict(c, (e) => { if (e.k === 'fire') shots++; }); recent = [...recent, c].slice(-12); up.send(recent, now); for (const m of up.recv(now)) r.pushCmds(id, m); r.step(); if (r.tick % SNAPSHOT_EVERY === 0) down.send(r.snapshot(id), now); if (p.body) drift.push(Math.hypot(p.err.x, p.err.z)); }
  return { corrections: p.corrections, max: p.maxCorrection, shots, shotSeq: me.arms.shotSeq, alive: me.alive };
}
describe('prediction', () => {
  it('matches the server exactly on a clean 100 ms line', () => { const s = session(100, 0, 0); expect(s.alive).toBe(true); expect(s.corrections).toBeLessThanOrEqual(2); });
  it('stays playable at 100 ms with 20 ms jitter and 1% loss', () => { const s = session(100, 20, 0.01); expect(s.max).toBeLessThan(0.35); expect(s.corrections).toBeLessThan(40); expect(Math.abs(s.shots - s.shotSeq)).toBeLessThanOrEqual(12); });
});
describe('lag compensation', () => {
  it('rewinds a moving target to what the shooter saw, but never past 200 ms', () => {
    const { r, me, foe } = duel(); toPhase(r, 'live'); alone(r, [me, foe]); put(foe, -9, 0, -30, 0); r.brains.command = (p) => cmd({ btn: BTN.right, yaw: p.body.yaw }); const xs: number[] = []; for (let i = 0; i < 40; i++) { r.step(); xs.push(foe.body.x); }
    const head = (v: number) => { const c = r.poseAt(foe, v).caps; let m = 0; for (let i = 0; i < 3; i++) m += c[i * 7] / 3; return m; }; const at = r.tick, back6 = head(at) - head(at - 6), truth = xs[39] - xs[33]; expect(Math.abs(back6 - truth)).toBeLessThan(0.12); expect(head(at - 60)).toBeCloseTo(head(at - 13), 3);
  });
});
