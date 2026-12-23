import { describe, expect, it } from 'vitest';
import { RULES } from '../src/content/rules';
import { BTN } from '../src/protocol/types';
import { Room } from '../src/sim/room';
import { alone, Driver, duel, freezeBots, put, secs, toPhase } from './util';

function armedRound(kit: boolean) {
  const { r, id, me, foe } = duel('attack'); toPhase(r, 'live'); freezeBots(r); alone(r, [me, foe]); for (const p of r.players) p.spike = false; me.spike = true; r.spike.carrier = me.id; r.spike.state = 'carried';
  put(foe, 0, 0, 33); put(me, -26, 0, 11.2, 0); const d = new Driver(r, id); return { r, id, me, foe, d, kit };
}
describe('Cipher objective', () => {
  it('arms after 3.2 seconds inside a vault and restarts when released', () => {
    const { r, d } = armedRound(false); d.step({ btn: BTN.use }, secs(3)); expect(r.phase).toBe('live'); d.step({}, 4); d.step({ btn: BTN.use }, secs(3)); expect(r.phase).toBe('live'); d.step({ btn: BTN.use }, secs(0.3)); expect(r.phase).toBe('armed'); expect(r.spike.vault).toBe('A'); expect(r.timer).toBeGreaterThan(RULES.armedTime - 1);
  });
  it('cannot be armed outside a vault', () => { const { r, me, d } = armedRound(false); put(me, 0, 0, -30); d.step({ btn: BTN.use }, secs(4)); expect(r.phase).toBe('live'); });
  it('detonates for the attackers when nobody disarms', () => { const { r, d } = armedRound(false); d.step({ btn: BTN.use }, secs(3.4)); expect(r.phase).toBe('armed'); d.step({}, secs(RULES.armedTime + 0.1)); expect(r.phase).toBe('roundEnd'); expect(r.log[0]).toMatchObject({ winner: 'attack', reason: 'detonation', vault: 'A' }); });
  for (const [kit, need] of [[false, 8], [true, 5]] as const) it(`disarms in ${need} seconds ${kit ? 'with' : 'without'} a kit`, () => {
    const { r, me, foe, d } = armedRound(kit); d.step({ btn: BTN.use }, secs(3.4)); expect(r.phase).toBe('armed'); put(me, 0, 0, -33); foe.kit = kit; put(foe, r.spike.x + 0.9, r.spike.y, r.spike.z); const cmdFor = r.brains.command; r.brains.command = (p) => (p.id === foe.id ? { ...cmdFor(p), btn: BTN.use, yaw: -Math.PI / 2 } : cmdFor(p));
    d.step({}, secs(need - 0.2)); expect(r.phase).toBe('armed'); d.step({}, secs(0.4)); expect(r.log[0]).toMatchObject({ winner: 'defend', reason: 'disarm' });
  });
  it('eliminating every attacker after the arm does not end the round', () => { const { r, me, d } = armedRound(false); d.step({ btn: BTN.use }, secs(3.4)); r.hurt(me, null, 'frag', 500, 0, 'chest', 0, false); d.step({}, 8); expect(me.alive).toBe(false); expect(r.phase).toBe('armed'); });
  it('the clock wins for defenders when nothing was armed', () => { const { r, d } = armedRound(false); r.timer = 0.05; d.step({}, 8); expect(r.log[0]).toMatchObject({ winner: 'defend', reason: 'time' }); });
  it('drops the Cipher when the carrier dies and lets a teammate pick it up', () => { const { r, me, mate } = duel('attack'); toPhase(r, 'live'); freezeBots(r); for (const p of r.players) p.spike = false; me.spike = true; r.spike.carrier = me.id; r.spike.state = 'carried'; put(me, 0, 0, -24); r.hurt(me, null, 'frag', 500, 0, 'chest', 0, false); expect(r.spike.state).toBe('dropped'); put(mate, r.spike.x, 0, r.spike.z); for (let i = 0; i < 90; i++) r.step(); expect(r.spike.state).toBe('carried'); expect(r.players.some((p) => p.spike && p.squad === me.squad && p.alive)).toBe(true); });
});
describe('match structure', () => {
  const run = (wins: (0 | 1)[], format: 'full' | 'short' = 'full') => { const r = new Room({ mode: 'match', format, difficulty: 'regular', seed: 3 }); r.start([]); const first = r.attackSquad; const sides: number[] = []; const money: number[] = []; for (const w of wins) { toPhase(r, 'live'); sides.push(r.attackSquad); money.push(Math.max(...r.players.map((p) => p.money + p.spent))); r.endRound(w === r.attackSquad ? 'attack' : 'defend', 'elimination'); r.timer = 0.01; r.step(); if (r.result) break; } return { r, sides, first, money }; };
  it('ends at nine and swaps sides after round eight', () => { const { r, sides, first } = run([0, 0, 0, 0, 0, 0, 0, 0, 0]); expect(r.result?.winnerSquad).toBe(0); expect(r.score).toEqual([9, 0]); expect(sides.slice(0, 8).every((s) => s === first)).toBe(true); expect(sides[8]).toBe(1 - first); });
  it('needs a two-round lead and stops at twenty rounds with a winner', () => { const alt = Array.from({ length: 20 }, (_, i) => (i % 2) as 0 | 1); const { r } = run(alt); expect(r.score[0] + r.score[1]).toBe(20); expect(r.result).not.toBeNull(); expect(r.result!.winnerSquad).not.toBe(-1); });
  it('continues past 9-8 and ends at 10-8', () => { const seq: (0 | 1)[] = [...Array.from({ length: 16 }, (_, i) => (i % 2) as 0 | 1), 0, 0]; const { r } = run(seq); expect(r.score).toEqual([10, 8]); expect(r.result!.winnerSquad).toBe(0); });
  it('short format is first to five', () => { const { r } = run([1, 1, 1, 1, 1], 'short'); expect(r.result!.winnerSquad).toBe(1); expect(r.score).toEqual([0, 5]); });
});
