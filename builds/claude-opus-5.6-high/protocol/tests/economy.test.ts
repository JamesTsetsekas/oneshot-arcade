import { describe, expect, it } from 'vitest';
import { ECONOMY } from '../src/content/rules';
import { WEAPONS } from '../src/content/weapons';
import { addMoney, applyBuy, applyRefund, buyError, equipValue, lossReward, nextStreak, priceFor, roundIncome } from '../src/sim/economy';
import { newPlayer } from '../src/sim/player';
import { duel, events, toPhase } from './util';

const rich = (money = 12000) => { const p = newPlayer(0, 'x', 0, false, 16); p.money = money; return p; };
describe('economy fixtures', () => {
  it('loss rewards climb 1900, 2300, 2700, 3100 and stop', () => expect([1, 2, 3, 4, 9].map(lossReward)).toEqual([1900, 2300, 2700, 3100, 3100]));
  it('a win steps the streak down one tier instead of clearing it', () => { let s = 0; for (const w of [false, false, false, true]) s = nextStreak(s, w); expect(s).toBe(2); expect(nextStreak(0, true)).toBe(0); expect(nextStreak(4, false)).toBe(4); });
  it('pays wins, armed losses and passive timeouts differently', () => {
    const b = { team: 'attack' as const, streak: 1, reason: 'elimination' as const, armed: false };
    expect(roundIncome({ ...b, won: true })).toBe(3000); expect(roundIncome({ ...b, won: false })).toBe(1900); expect(roundIncome({ ...b, won: false, armed: true })).toBe(2500); expect(roundIncome({ ...b, won: false, reason: 'time' })).toBe(950); expect(roundIncome({ ...b, won: false, team: 'defend', reason: 'detonation' })).toBe(1900);
  });
  it('clamps money to the cap and to zero', () => { const p = rich(11900); addMoney(p, 3000); expect(p.money).toBe(ECONOMY.cap); addMoney(p, -99999); expect(p.money).toBe(0); });
  it('refuses unaffordable, duplicate, over-limit and wrong-side purchases', () => {
    const p = rich(100); expect(buyError(p, 'aster', 'attack')).toBe('Not enough credits'); p.money = 12000; expect(buyError(p, 'vela', 'attack')).toBe('Already carried'); expect(buyError(p, 'tool', 'attack')).toBe('Not for sale'); expect(buyError(p, 'kit', 'attack')).toBe('Custodians only');
    applyBuy(p, 'veil'); expect(buyError(p, 'veil', 'attack')).toBe('Limit reached'); applyBuy(p, 'flash'); applyBuy(p, 'flash'); applyBuy(p, 'frag'); expect(buyError(p, 'thermite', 'attack')).toBe('Utility full');
  });
  it('charges only the difference to add a helmet to an intact vest, and refunds unwind it', () => { const p = rich(2000); applyBuy(p, 'vest'); expect(priceFor(p, 'helmet')).toBe(350); applyBuy(p, 'helmet'); expect(p.money).toBe(1000); expect(applyRefund(p, 'vest')).toBe(false); expect(applyRefund(p, 'helmet')).toBe(true); expect([p.armor, p.helmet, p.money]).toEqual([100, false, 1350]); expect(applyRefund(p, 'vest')).toBe(true); expect(p.money).toBe(2000); });
  it('will not refund a weapon that has been fired', () => { const p = rich(); applyBuy(p, 'aster'); p.arms.primary!.mag--; expect(applyRefund(p, 'aster')).toBe(false); p.arms.primary!.mag++; expect(applyRefund(p, 'aster')).toBe(true); expect(p.money).toBe(12000); });
  it('values equipment from the public price table', () => { const p = rich(); p.arms.sidearm = null; applyBuy(p, 'krait'); applyBuy(p, 'helmet'); applyBuy(p, 'veil'); expect(equipValue(p)).toBe(WEAPONS.krait.price + 1000 + 300); });
});
describe('buying through the room', () => {
  it('is idempotent per transaction, server-priced and closed outside the buy phase', () => {
    const { r, id, me } = duel(); toPhase(r, 'buy'); me.money = 3000; r.request(id, { t: 'buy', item: 'kite', tx: 1 }); r.request(id, { t: 'buy', item: 'kite', tx: 1 }); expect(me.money).toBe(1750); r.request(id, { t: 'buy', item: 'atlas', tx: 2 }); expect(me.money).toBe(1750); expect(events(r, id).some((e) => e.t === 'deny')).toBe(true);
    toPhase(r, 'live'); r.request(id, { t: 'buy', item: 'veil', tx: 3 }); expect(me.money).toBe(1750); expect(me.arms.util.length).toBe(0);
  });
  it('rejects unknown items', () => { const { r, id, me } = duel(); toPhase(r, 'buy'); r.request(id, { t: 'buy', item: 'railgun' as never, tx: 1 }); expect(me.money).toBe(800); });
});
