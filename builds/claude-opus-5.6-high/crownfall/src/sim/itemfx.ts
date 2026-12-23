import type { DamageType, Slot } from '../content/heroes';
import { ITEMS } from '../content/items';
import { DT } from '../content/constants';
import { dist, type Unit } from './unit';
import type { DmgOpts, World } from './world';

const refunded = new WeakMap<Unit, number>();
export function itemAttackHit(w: World, u: Unit, t: Unit, dmg: number, crit: boolean) {
  const h = u.hero!;
  if (t.kind === 'monster' && w.hasItem(u, 'reed_totem')) w.heal(u, u, 10, true);
  if (t.kind === 'structure') return;
  if (w.hasItem(u, 'sunspoke_bow') && ++u.shots % 3 === 0) {
    const o = w.foesIn(u.team, t.x, t.z, 5.5).filter((e) => e !== t && w.canSee(u.team, e)).sort((a, b) => (b.hero ? 9 : 0) - (a.hero ? 9 : 0) + dist(a, t) - dist(b, t))[0];
    if (o) w.shoot(u, { kind: 'sunray', x: t.x, z: t.z, ux: 1, uz: 0, speed: 20, r: 0.2, left: 20, homing: o.id, onHit: (_w, _p, e) => { w.damage(u, e, dmg * 0.6, 'physical', { label: 'Sunspoke Bow' }); return true; } });
  }
  if (crit && w.hasItem(u, 'cinderfang')) w.addBuff(t, { id: 'afterburn', dur: 2, src: u, label: 'Afterburn', dot: { dps: (dmg * 0.3) / 2, type: 'arcane', next: w.time + 0.5, every: 0.5 } });
  if (w.hasItem(u, 'glassheart_spike') && h.followT > h.followCd && w.time - h.followT < 4) { h.followCd = w.time + 2; h.followT = -9; w.damage(u, t, 50 + 0.4 * u.stats.ad, 'physical', { label: 'Glassheart Spike' }); w.fx('spike', t.x, t.z, { id: t.id }); }
}
export function itemAbilityHit(w: World, u: Unit, t: Unit, slot: Slot, castId: number) {
  if (t.hero && dist(u, t) > 6 && w.hasItem(u, 'quiet_index') && refunded.get(u) !== castId) { refunded.set(u, castId); u.hero!.cd[slot] -= 0.8; }
}
export function itemShielded(w: World, src: Unit, u: Unit) {
  if (src !== u && w.hasItem(src, 'beacon_loom')) { const b = w.spawn('ward', 'beacon', src.team, u.x, u.z, 0.1); b.stats.hp = b.hp = 99; b.sight = 7; b.untargetable = true; b.expires = w.time + 2.5; }
}
export function itemDamaged(w: World, u: Unit, src: Unit | null, _n: number, ty: DamageType, o: DmgOpts) {
  if (ty === 'physical' && !o.dot && w.hasItem(u, 'kilnheart_plate')) w.addBuff(u, { id: 'firedclay', dur: 4, src: u, max: 6, mods: { armor: 5 } });
  if (src?.hero) u.hero!.passive.last = src;
}
export function itemTick(w: World, u: Unit) {
  const h = u.hero!;
  if (w.hasItem(u, 'moth_lantern') && w.heroes.some((q) => q !== u && q.alive && q.team === u.team && dist(q, u) < 13)) { h.gold += 1.3 * DT; h.goldEarned += 1.3 * DT; }
  if ((w.tick + h.seat) % 15 === 0) {
    if (w.hasItem(u, 'mirewood_mantle')) for (const e of w.foesIn(u.team, u.x, u.z, 3.5)) if (e.kind !== 'monster' || e.npc?.aggro) w.damage(u, e, (10 + u.maxHp * 0.012) * 0.5, 'arcane', { label: 'Mirewood Mantle', dot: true, quiet: true });
    if (w.hasItem(u, 'choir_veil') && !u.has('heldbreath') && !h.recent.some((r) => r.hero && w.time - r.t < 10)) { const last = Math.max(0, ...h.recent.filter((r) => r.hero).map((r) => r.t)); if (w.time - last > 12 || !last) w.addBuff(u, { id: 'heldbreath', dur: 9999, src: u, shield: u.maxHp * 0.14 }); }
  }
}
export function useItem(w: World, u: Unit, i: number, target: number): string | null {
  const h = u.hero!, it = h.items[i]!, d = ITEMS[it.id]; if (!d.active) return null;
  if (w.time < h.icd[i]) return 'On cooldown';
  if (it.id === 'null_bell') {
    const t = w.byId.get(target), a = t?.hero && t.team === u.team && t.alive && dist(t, u) < 7 ? t : u; if (u.airborne) return 'Knocked up'; w.cleanse(a); w.fx('cleanse', a.x, a.z, { id: a.id });
  } else { if (u.stunned) return 'Stunned'; }
  if (it.id === 'skyhook_harness') for (const a of w.alliesIn(u.team, u.x, u.z, 7)) { w.addBuff(a, { id: 'aboard', dur: 3, src: u, mods: { msPct: 0.35 } }); w.fx('speed', a.x, a.z, { id: a.id }); }
  if (it.id === 'ember_draught') { if (u.has('draught')) return 'Already drinking'; w.addBuff(u, { id: 'draught', dur: 10, src: u, hot: { hps: 14 } }); w.fx('heal', u.x, u.z, { id: u.id }); }
  if (it.id === 'aether_tonic') { u.res = Math.min(u.stats.res, u.res + u.stats.res * 0.4); w.addBuff(u, { id: 'tonic', dur: 90, src: u, mods: { ad: 18, ap: 28 } }); w.fx('mana', u.x, u.z, { id: u.id }); }
  h.icd[i] = w.time + (d.active.cd); h.undo = [];
  if (d.stack) { it.n--; if (it.n <= 0) h.items[i] = null; }
  return null;
}
