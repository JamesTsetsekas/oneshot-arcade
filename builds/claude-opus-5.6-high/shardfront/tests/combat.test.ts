import { describe, expect, it } from 'vitest';
import { def, UPGRADE_ATTACK } from '../src/faction-data';
import { damageAgainst } from '../src/simulation-core/combat';
import { Rig } from './helpers';

// Open, level ground away from both bases.
const X = 60;
const Z = 100;

describe('combat', () => {
  it('applies tag bonuses, armor and attack upgrades', () => {
    const w = def('arclancer').weapon!;
    expect(damageAgainst(w, ['light'], 0)).toBe(24);
    expect(damageAgainst(w, ['armored'], 0)).toBe(48);
    expect(damageAgainst(w, ['armored', 'massive'], 0)).toBe(60);
    expect(damageAgainst(w, ['light'], 3)).toBeCloseTo(24 * (1 + 3 * UPGRADE_ATTACK));
  });
  it('fires only after the wind-up and only in range', () => {
    const r = new Rig();
    const a = r.unit('bulwark', 0, X, Z);
    const b = r.unit('carapace', 1, X + 7, Z);
    r.cmd({ k: 'attack', ids: [a], t: b });
    r.cmd({ k: 'hold', ids: [b] }, 1);
    r.run(2);
    expect(r.hp(b)).toBe(260);
    r.run(40);
    expect(r.hp(b)).toBeLessThan(260);
  });
  it('extends range while braced and slows the walker', () => {
    const go = (brace: boolean) => { const r = new Rig(); const a = r.unit('bulwark', 0, X, Z); if (brace) r.cmd({ k: 'cast', ids: [a], a: 'brace' }); r.run(2); r.cmd({ k: 'fmove', ids: [a], x: X + 20, z: Z }); r.run(60); return r.x(a) - X; };
    expect(go(true)).toBeLessThan(go(false) * 0.45);
  });
  it('blocks frontal shots with the Aegis shield but not flanking ones', () => {
    const shoot = (side: number) => {
      const r = new Rig();
      const t = r.unit('aegisframe', 1, X, Z);
      r.sim.e.facing[r.slot(t)] = Math.PI / 2;
      r.sim.e.orders[r.slot(t)] = [];
      const a = r.unit('bulwark', 0, X + 7 * side, Z);
      r.sim.e.target[r.slot(t)] = 0;
      r.cmd({ k: 'attack', ids: [a], t });
      let first = 0;
      // Pinned in place: an unpinned frame would turn to face its attacker.
      r.until(() => { r.sim.e.facing[r.slot(t)] = Math.PI / 2; if (!first && (r.hp(t) < 420 || r.sim.e.shield[r.slot(t)] < 220)) first = r.hp(t) < 420 ? 2 : 1; return !!first; }, 60);
      return first;
    };
    expect(shoot(1)).toBe(1);
    expect(shoot(-1)).toBe(2);
  });
  it('lets lances pass through one light unit and keeps shells off hovering scouts', () => {
    const r = new Rig();
    const a = r.unit('arclancer', 0, X, Z);
    const front = r.unit('thornling', 1, X + 5, Z);
    const back = r.unit('carapace', 1, X + 7.5, Z);
    for (const id of [front, back]) r.cmd({ k: 'hold', ids: [id] }, 1);
    r.cmd({ k: 'attack', ids: [a], t: front });
    r.run(26);
    expect(r.hp(front)).toBeLessThan(72);
    expect(r.hp(back)).toBeLessThan(260);
    expect(def('mortarcrawler').weapon!.groundOnly).toBe(true);
  });
  it('slows with spores without stacking', () => {
    const r = new Rig();
    const t = r.unit('bulwark', 0, X, Z);
    const ids = [r.unit('sporecaster', 1, X + 6, Z), r.unit('sporecaster', 1, X + 6, Z + 2)];
    r.cmd({ k: 'attack', ids, t }, 1);
    r.until(() => r.sim.e.slowUntil[r.slot(t)] > r.sim.tick, 60);
    const left = r.sim.e.slowUntil[r.slot(t)] - r.sim.tick;
    expect(left).toBeGreaterThan(0);
    expect(left).toBeLessThanOrEqual(30);
  });
  it('reduces frontal damage while curled', () => {
    const take = (curl: boolean) => {
      const r = new Rig();
      const t = r.unit('carapace', 1, X, Z);
      const a = r.unit('bulwark', 0, X + 6, Z);
      r.sim.e.facing[r.slot(t)] = Math.PI / 2;
      if (curl) r.cmd({ k: 'cast', ids: [t], a: 'curl' }, 1); else r.cmd({ k: 'hold', ids: [t] }, 1);
      r.cmd({ k: 'attack', ids: [a], t });
      r.run(80);
      return 260 - r.hp(t);
    };
    expect(take(true)).toBeLessThan(take(false) * 0.6);
  });
  it('mends allies, hushes casters after a warning, and cuts shields', () => {
    const r = new Rig();
    const sage = r.unit('bloomsage', 1, X, Z);
    const hurt = r.unit('thornling', 1, X + 3, Z);
    r.sim.e.hp[r.slot(hurt)] = 20;
    r.cmd({ k: 'cast', ids: [sage], a: 'mend', x: X + 3, z: Z }, 1);
    r.run(130);
    expect(r.hp(hurt)).toBeGreaterThan(55);
    const rig = r.unit('kestrel', 0, X + 8, Z);
    r.cmd({ k: 'hold', ids: [rig] });
    r.sim.e.energy[r.slot(sage)] = 100;
    r.cmd({ k: 'cast', ids: [sage], a: 'silence', x: X + 8, z: Z }, 1);
    r.run(6);
    expect(r.sim.e.silencedUntil[r.slot(rig)]).toBeLessThanOrEqual(r.sim.tick);
    r.until(() => r.slot(rig) < 0 || r.sim.e.silencedUntil[r.slot(rig)] > r.sim.tick, 60);
    expect(r.sim.e.silencedUntil[r.slot(rig)]).toBeGreaterThan(r.sim.tick);
  });
  it('moves Tenders between groves and repairs structures with Emergency Weld', () => {
    const r = new Rig('sandbox', ['chorus', 'helix']);
    r.struct('rootnode', 0, 40.5, 134.5);
    const w = r.ids('tender')[0];
    r.cmd({ k: 'cast', ids: [w], a: 'rootstep', t: r.ids('rootnode')[0] });
    r.run(60);
    expect(Math.hypot(r.x(w) - 40.5, r.z(w) - 134.5)).toBeLessThan(6);
    const h = new Rig();
    const hq = h.ids('corerelay')[0];
    h.sim.e.hp[h.slot(hq)] = 1000;
    h.cmd({ k: 'cast', ids: [h.ids('fabricator')[0]], a: 'weld', t: hq });
    h.run(200);
    expect(h.hp(hq)).toBeCloseTo(1060, 0);
  });
  it('sets up mortars before firing, respects minimum range, and hurts friends at half strength', () => {
    const r = new Rig();
    const m = r.unit('mortarcrawler', 0, X, Z);
    const t = r.unit('carapace', 1, X + 12, Z);
    const friend = r.unit('bulwark', 0, X + 12, Z + 1.8);
    r.cmd({ k: 'hold', ids: [t] }, 1);
    r.cmd({ k: 'hold', ids: [friend] });
    r.cmd({ k: 'attack', ids: [m], t });
    r.run(28);
    expect(r.sim.projectiles.filter((p) => p.kind === 'shell')).toHaveLength(0);
    r.run(60);
    expect(r.hp(t)).toBeLessThan(260);
    expect(r.hp(friend)).toBeLessThan(115);
  });
  it('ends the match when the last headquarters falls', () => {
    const r = new Rig('skirmish');
    r.sim.e.hp[r.slot(r.ids('heartgrove', 1)[0])] = 0;
    r.run(2);
    expect(r.sim.over).toBe(true);
    expect(r.sim.winner).toBe(0);
  });
});
