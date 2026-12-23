import { describe, expect, it } from 'vitest';
import { BRUSHES } from '../src/content/map';
import { Rng } from '../src/sim/rng';
import { buildSnapshot } from '../src/sim/snapshot';
import { cast, lab, put, run } from './helpers';
const Z = -38; const snap = (w: ReturnType<typeof lab>, s: number) => buildSnapshot(w, s, 0, w.out);

describe('fog of war', () => {
  it('drops hidden enemies, their projectiles and events before serialization', () => {
    const w = lab(['suri'], ['kesh']), [u, e] = w.heroes; put(w, e, 40, 20); run(w, 0.4); w.out = []; cast(w, e, 'W', 0, 0); run(w, 0.3); const s = snap(w, 0), raw = JSON.stringify(s); expect(s.units.some((q) => q.i === e.id)).toBe(false); const h = s.heroes.find((q) => q.id === e.id)!; expect(h.vis).toBe(false); expect(h.x).toBeUndefined(); expect(h.z).toBeUndefined(); expect(h.hp).toBeUndefined(); expect(raw).not.toContain(`"x":${Math.round(e.x * 100) / 100},"z":${Math.round(e.z * 100) / 100}`); expect(s.events.some((q) => q.e === 'cast')).toBe(false);
    put(w, e, u.x + 4, Z); run(w, 0.3); expect(snap(w, 0).units.some((q) => q.i === e.id)).toBe(true);
  });
  it('never sends the enemy team gold purse, cooldowns or fresh inventory', () => { const w = lab(['suri'], ['kesh']), e = w.heroes[1]; run(w, 0.2); put(w, e, 60, 0); run(w, 0.4); e.hero!.items[0] = { id: 'keelbreaker', n: 1 }; run(w, 0.3); const h = snap(w, 0).heroes.find((q) => q.id === e.id)!; expect(h.items.every((i) => !i)).toBe(true); expect('gold' in h).toBe(false); expect(snap(w, 0).me!.id).toBe(w.heroes[0].id); });
  it('brush hides from outside, not from inside or from a ward within', () => {
    const w = lab(['suri'], ['kesh']), [u, e] = w.heroes; const b = BRUSHES.find((q) => w.nav.clearance(q.x, q.z) > 1 && Math.abs(q.x) < 25)!; let sp = { x: 0, z: 0 }; for (let k = 0; k < 40; k++) { const a = k / 6, x = b.x + Math.cos(a) * (b.r + 2.6), z = b.z + Math.sin(a) * (b.r + 2.6); if (w.nav.clearance(x, z) > 0.7 && w.nav.los(x, z, b.x, b.z)) { sp = { x, z }; break; } }
    put(w, e, b.x, b.z); put(w, u, sp.x, sp.z); run(w, 0.5); expect(e.brush).toBe(b.id); expect(e.seen[0]).toBe(false); expect(u.seen[1]).toBe(true); w.command(u, { c: 'ward', x: b.x, z: b.z }); run(w, 0.3); expect(e.seen[0]).toBe(true);
    const wd = w.units.find((q) => q.kind === 'ward')!; w.remove(wd); run(w, 0.4); expect(e.seen[0]).toBe(false); put(w, u, b.x + 0.8, b.z); run(w, 0.3); expect(e.seen[0]).toBe(true);
  });
  it('sight lost has a 100 ms grace', () => { const w = lab(['suri'], ['kesh']), e = w.heroes[1]; run(w, 0.3); expect(e.seen[0]).toBe(true); put(w, e, 50, 30); let t = 0; while (e.seen[0] && t < 1) { w.step(); t += 1 / 30; } expect(t).toBeGreaterThan(0.06); expect(t).toBeLessThan(0.4); });
  it('cliffs block sight', () => {
    const w = lab(['suri'], ['kesh']), [u, e] = w.heroes, r = new Rng(3); let hidden = 0;
    for (let k = 0; k < 6000 && hidden < 40; k++) {
      const x = (r.next() - 0.5) * 100, z = (r.next() - 0.5) * 70, a = r.next() * 6.283, X = x + Math.cos(a) * 8, V = z + Math.sin(a) * 8;
      if (w.nav.clearance(x, z) < 0.7 || w.nav.clearance(X, V) < 0.7 || w.nav.los(x, z, X, V)) continue;
      if (w.structures.some((s) => s.team === 0 && Math.hypot(s.x - X, s.z - V) < 14)) continue;
      put(w, u, x, z); put(w, e, X, V); u.hp = u.maxHp; e.hp = e.maxHp; run(w, 0.4); hidden++; expect(e.seen[0]).toBe(false);
    }
    expect(hidden).toBe(40);
  });
  it('wards need true sight, last 90 seconds, hold two charges, and cap at six a team', () => { const w = lab(['suri', 'oru', 'vey'], ['kesh']), [u, , , e] = w.heroes; put(w, e, 0, Z); expect(w.command(u, { c: 'ward', x: -6, z: Z })).toBeNull(); run(w, 0.4); const wd = w.units.find((q) => q.kind === 'ward')!; expect(snap(w, 3).units.some((q) => q.i === wd.id)).toBe(false); put(w, e, wd.x + 1.5, wd.z); run(w, 0.3); expect(snap(w, 3).units.some((q) => q.i === wd.id)).toBe(true); put(w, e, 50, 0); w.command(u, { c: 'ward', x: -7, z: Z }); expect(w.command(u, { c: 'ward', x: -8, z: Z })).toMatch(/No ward/); for (const h of w.heroes.slice(0, 3)) { h.hero!.wards = 2; w.command(h, { c: 'ward', x: h.x + 1, z: Z }); w.command(h, { c: 'ward', x: h.x + 2, z: Z }); } expect(w.units.filter((q) => q.kind === 'ward' && q.alive).length).toBe(6); run(w, 91); expect(w.units.filter((q) => q.kind === 'ward' && q.alive).length).toBe(0); expect(u.hero!.wards).toBeGreaterThan(0); });
  it('three basic attacks destroy a ward', () => { const w = lab(['suri'], ['kesh']), [u, e] = w.heroes; w.command(u, { c: 'ward', x: -4, z: Z }); put(w, u, -40, 0); put(w, e, -3, Z); run(w, 0.3); const wd = w.units.find((q) => q.kind === 'ward')!; let n = 0; w.command(e, { c: 'attack', id: wd.id }); const h = wd.hp; run(w, 8, () => { n = h - wd.hp; }); expect(wd.alive).toBe(false); expect(n).toBe(3); });
  it('a Mirror Decoy looks like Vey to the enemy and not to allies', () => { const w = lab(['vey'], ['suri']), [u, e] = w.heroes; put(w, e, -2, Z); cast(w, u, 'W', 0, Z); run(w, 0.8); const a = snap(w, 1).units.filter((q) => q.t === 'vey'); expect(a.length).toBe(2); expect(a.every((q) => q.k === 'hero')).toBe(true); expect(snap(w, 0).units.some((q) => q.k === 'decoy')).toBe(true); });
});
