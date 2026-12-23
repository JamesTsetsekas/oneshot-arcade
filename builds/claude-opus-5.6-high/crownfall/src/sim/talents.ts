import { TALENTS, type TalentId } from '../content/heroes';
import { dist, type Unit } from './unit';
import type { World } from './world';

export function useTalent(w: World, u: Unit, id: TalentId, x: number, z: number, target: number): string | null {
  const d = TALENTS[id], L = u.hero!.level - 1;
  switch (id) {
    case 'fold': {
      if (u.rooted) return 'Rooted';
      const l = Math.hypot(x - u.x, z - u.z) || 1, k = Math.min(1, d.range / l), p = w.nav.nearestOpen(u.x + (x - u.x) * k, u.z + (z - u.z) * k, u.radius);
      if (dist(p, u) > d.range + 2) return 'No room to land';
      w.interrupt(u); w.fx('fold', u.x, u.z, { x2: p.x, z2: p.z }); u.face = Math.atan2(p.z - u.z, p.x - u.x); w.teleport(u, p.x, p.z); if (u.order.t === 'move') u.order = { t: 'none' }; w.breakRecall(u); return null;
    }
    case 'mend': for (const h of w.alliesIn(u.team, u.x, u.z, 7)) { w.heal(u, h, 80 + 18 * L); w.fx('heal', h.x, h.z, { id: h.id }); } return null;
    case 'brace': w.shield(u, u, 100 + 24 * L, 2.5, 'brace'); return null;
    case 'tailwind': w.addBuff(u, { id: 'tailwind', dur: 6, src: u, mods: { msPct: 0.35 } }); w.fx('speed', u.x, u.z, { id: u.id }); return null;
    case 'cull': {
      const ok = (t: Unit) => t.kind === 'minion' || t.kind === 'monster' || t.kind === 'objective' || t.kind === 'dummy', c = w.byId.get(target);
      const t = c && ok(c) && w.hostile(u.team, c) && w.canSee(u.team, c) ? c : w.nearestFoe(u.team, x, z, 2, ok);
      if (!t) return 'Needs a minion or monster'; if (dist(t, u) > d.range + t.radius) return 'Out of range';
      w.fx('cull', t.x, t.z, { id: t.id }); w.damage(u, t, 390 + 55 * L, 'pure', { label: 'Cull' }); return null;
    }
    case 'dampen': {
      const c = w.byId.get(target), t = c?.hero && w.hostile(u.team, c) && w.canSee(u.team, c) ? c : w.nearestFoe(u.team, x, z, 2, (q) => q.kind === 'hero');
      if (!t) return 'Needs an enemy hero'; if (dist(t, u) > d.range + t.radius) return 'Out of range';
      w.addBuff(t, { id: 'dampen', cc: 'slow', slow: 0.3, out: -0.35, dur: 3, src: u }); w.fx('dampen', t.x, t.z, { id: t.id }); return null;
    }
  }
}
