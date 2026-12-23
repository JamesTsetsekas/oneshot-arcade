import type { EntityDef } from '../faction-data';
import { FL } from '../network-protocol/snapshot';
import type { World } from '../renderer/views';
import { T_ORE, T_POD, T_VENT } from '../simulation-core/state';
import { F_BLOCK, F_CHASM, F_NOBUILD, MAP, type MapDef } from '../world/glassRavine';
import { VN } from '../world/visibility';

/** Structures sit on whole cells: odd sizes center on a cell, even sizes on a corner. */
export const snapCell = (v: number, size: number): number => (size % 2 ? Math.floor(v) + 0.5 : Math.round(v));

export type PlaceProblem = '' | 'blocked' | 'slope' | 'field' | 'vent' | 'close' | 'unexplored' | 'units' | 'ore' | 'flux';

/**
 * Client-side preview of the host's placement rule, using only what this player can see. The host
 * decides; a hidden enemy building can still make it refuse.
 */
export function previewPlacement(w: World, map: MapDef, d: EntityDef, px: number, pz: number): { x: number; z: number; why: PlaceProblem } {
  let x = snapCell(px, d.size);
  let z = snapCell(pz, d.size);
  const done = (why: PlaceProblem) => ({ x, z, why });
  if (d.tap) {
    for (const v of w.views.values()) if (v.type === T_VENT && Math.abs(v.x - px) < 3 && Math.abs(v.z - pz) < 3) { x = v.x; z = v.z; }
    let vent = false;
    for (const v of w.views.values()) {
      if (v.type === T_VENT && v.x === x && v.z === z) vent = true;
      if (v.def?.tap && Math.abs(v.x - x) < 1 && Math.abs(v.z - z) < 1) return done('vent');
    }
    return done(vent ? money(w, d) : 'vent');
  }
  const fog = w.fog;
  if (fog && !fog[Math.min(VN - 1, z >> 1) * VN + Math.min(VN - 1, x >> 1)]) return done('unexplored');
  const i0 = Math.round(x - d.size / 2);
  const j0 = Math.round(z - d.size / 2);
  if (i0 < 1 || j0 < 1 || i0 + d.size >= MAP || j0 + d.size >= MAP) return done('blocked');
  const base = map.level[j0 * MAP + i0];
  for (let j = j0; j < j0 + d.size; j++) for (let i = i0; i < i0 + d.size; i++) {
    const k = j * MAP + i;
    if (map.flags[k] & (F_BLOCK | F_CHASM)) return done('blocked');
    if (map.flags[k] & F_NOBUILD || Math.abs(map.level[k] - base) > 0.05) return done('slope');
  }
  const h = d.size / 2;
  let field = d.dropoff || d.id === 'gridpylon';
  for (const v of w.views.values()) {
    const dx = Math.abs(v.x - x);
    const dz = Math.abs(v.z - z);
    if (v.size && v.type !== T_POD && dx < h + v.size / 2 - 0.01 && dz < h + v.size / 2 - 0.01) return done('blocked');
    if (d.dropoff && (v.type === T_ORE || v.type === T_VENT) && Math.max(dx, dz) < 6.4) return done('close');
    if (v.def?.kind === 'unit' && v.owner !== w.me && !v.def.hover && dx < h + 0.3 && dz < h + 0.3) return done('units');
    if (!field && v.def?.field && w.mine(v) && v.flags & FL.complete && Math.hypot(v.x - x, v.z - z) <= v.def.field) field = true;
  }
  return done(field ? money(w, d) : 'field');
}

function money(w: World, d: EntityDef): PlaceProblem {
  if (!w.hud) return '';
  return w.hud.ore < d.ore ? 'ore' : w.hud.flux < d.flux ? 'flux' : '';
}
