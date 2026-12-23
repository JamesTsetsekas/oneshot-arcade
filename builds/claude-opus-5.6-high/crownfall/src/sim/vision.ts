import { VISION_GRACE, type Team } from '../content/constants';
import { brushAt } from '../content/map';
import type { Unit } from './unit';
import type { World } from './world';

/** Radius a unit currently sees; Hush Field shrinks it. */
export function sightOf(w: World, u: Unit): number {
  if (!u.alive && u.kind !== 'structure') return 0;
  if (w.time < u.disabledUntil) return 0;
  for (const b of u.buffs) if (b.sight !== undefined) return Math.min(u.sight, b.sight);
  return u.sight;
}
export function viewersOf(w: World, team: Team): Unit[] {
  return w.units.filter((v) => v.alive && v.team === team && v.sight > 0 && v.kind !== 'wall' && w.time >= v.disabledUntil);
}
function sees(w: World, v: Unit, x: number, z: number, brush: number): boolean {
  const dx = x - v.x, dz = z - v.z, d2 = dx * dx + dz * dz, r = sightOf(w, v);
  if (d2 > r * r) return false;
  if (brush >= 0 && v.brush !== brush && d2 > 2.2) return false;
  return w.nav.los(v.x, v.z, x, z);
}
export function teamSees(w: World, team: Team, x: number, z: number): boolean {
  if (team === 2) return true;
  for (const v of w.units) if (v.alive && v.team === team && v.sight > 0 && sees(w, v, x, z, -1)) return true;
  return false;
}
/** Team visibility for every unit. Runs at 10 Hz; hidden units never reach the opposing snapshot. */
export function updateVision(w: World) {
  const view = [viewersOf(w, 0), viewersOf(w, 1)];
  for (const u of w.units) if (u.kind === 'ward' && u.brush < 0) u.brush = brushAt(u.x, u.z);
  for (const u of w.units) {
    if (u.kind === 'structure') { u.seen[0] = u.seen[1] = true; continue; }
    for (const t of [0, 1] as const) {
      if (u.team === t) { u.seen[t] = true; continue; }
      let vis = u.reveal[t] > w.time;
      if (!vis) for (const v of view[t]) {
        if (u.kind === 'ward') { // wards need true sight: towers, or a hero almost on top of them
          const d = Math.hypot(v.x - u.x, v.z - u.z); if ((v.kind === 'structure' && v.stats.ad > 0 && d < v.sight) || (v.hero && d < 3.2)) { vis = true; break; } continue;
        }
        if (sees(w, v, u.x, u.z, u.brush)) { vis = true; break; }
      }
      if (vis) { u.seenT[t] = w.time; u.seen[t] = true; if (u.hero) { u.hero.seenItems = u.hero.items.map((i) => i?.id ?? null); u.hero.seenLevel = u.hero.level; } }
      else if (w.time - u.seenT[t] > VISION_GRACE) u.seen[t] = false;
    }
  }
}
