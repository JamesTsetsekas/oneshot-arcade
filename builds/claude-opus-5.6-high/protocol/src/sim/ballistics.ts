import { WEAPONS, ZONE_MULT, type HitZone, type WeaponDef } from '../content/weapons';
import { PEN_COST, type CollisionWorld, type Solid } from './collision';

export interface TraceTarget { id: number; ray(ox: number, oy: number, oz: number, dx: number, dy: number, dz: number, max: number): { t: number; zone: HitZone } | null }
export interface TraceHit { id: number; zone: HitZone; dist: number; energy: number; walls: number; x: number; y: number; z: number }
export interface TraceImpact { x: number; y: number; z: number; nx: number; ny: number; nz: number; solid: Solid; exit: boolean }
export interface TraceResult { hits: TraceHit[]; impacts: TraceImpact[]; end: { x: number; y: number; z: number } }

/**
 * Hitscan with material penetration. Energy starts at 1 and drops by
 * thickness * PEN_COST[surface] / weapon.penetration for each tagged surface crossed.
 */
export function trace(world: CollisionWorld, targets: TraceTarget[], def: WeaponDef, ox: number, oy: number, oz: number, dx: number, dy: number, dz: number, max = 120): TraceResult {
  const walls = world.rayAll(ox, oy, oz, dx, dy, dz, max);
  const res: TraceResult = { hits: [], impacts: [], end: { x: 0, y: 0, z: 0 } };
  const marks: { t: number; id: number; zone: HitZone }[] = [];
  for (const t of targets) { const h = t.ray(ox, oy, oz, dx, dy, dz, max); if (h) marks.push({ t: h.t, id: t.id, zone: h.zone }); }
  marks.sort((a, b) => a.t - b.t);
  let energy = 1, crossed = 0, wi = 0, mi = 0, stop = max;
  while (wi < walls.length || mi < marks.length) {
    const w = walls[wi], m = marks[mi];
    if (m && (!w || m.t < w.tin)) {
      mi++;
      res.hits.push({ id: m.id, zone: m.zone, dist: m.t, energy, walls: crossed, x: ox + dx * m.t, y: oy + dy * m.t, z: oz + dz * m.t });
      energy *= 0.55; crossed++; // bodies absorb energy too
      if (energy < 0.2 || def.pellets > 1) { stop = m.t; break; }
      continue;
    }
    wi++;
    const cost = PEN_COST[w.solid.surface], thick = w.tout - w.tin;
    const loss = def.penetration > 0 ? (thick * cost) / def.penetration : Infinity;
    if (w.solid.surface !== 'foliage') res.impacts.push({ x: ox + dx * w.tin, y: oy + dy * w.tin, z: oz + dz * w.tin, nx: w.nx, ny: w.ny, nz: w.nz, solid: w.solid, exit: false });
    if (!(loss < energy - 0.15)) { stop = w.tin; break; }
    energy -= loss; crossed++;
    if (w.solid.surface !== 'foliage' && w.tout < max) res.impacts.push({ x: ox + dx * w.tout, y: oy + dy * w.tout, z: oz + dz * w.tout, nx: -w.nx, ny: -w.ny, nz: -w.nz, solid: w.solid, exit: true });
  }
  res.end = { x: ox + dx * stop, y: oy + dy * stop, z: oz + dz * stop };
  return res;
}

export interface DamageResult { hp: number; armor: number; armored: boolean }
/** Damage after range, zone, penetration energy and armor. `armor` is the durability removed. */
export function damage(def: WeaponDef, zone: HitZone, dist: number, energy: number, armor: number, helmet: boolean): DamageResult {
  const raw = def.damage * Math.pow(def.falloff, dist / 10) * energy * (zone === 'head' ? def.headMult : ZONE_MULT[zone]);
  const covered = armor > 0 && (zone === 'head' ? helmet : zone !== 'leg');
  if (!covered) return { hp: Math.floor(raw), armor: 0, armored: false };
  const through = raw * def.armorPen;
  const absorbed = Math.min(armor, (raw - through) * 0.55);
  return { hp: Math.floor(through), armor: Math.ceil(absorbed), armored: true };
}
export { WEAPONS };
