/** Spawn director: scores every candidate, never picks a visible one while a hidden one exists. */
import { spawns, type SpawnPoint } from '../content/map';
import { SPAWN } from '../content/rules';
import { newHit, type World } from './world';

export interface SpawnThreat { x: number; y: number; z: number }
export interface SpawnContext {
  world: World; team: 0 | 1;
  enemies: readonly SpawnThreat[]; mates: readonly SpawnThreat[];
  /** Recent deaths of this team and live explosive/support dangers. */
  deaths: readonly (SpawnThreat & { age: number })[]; dangers: readonly (SpawnThreat & { r: number })[];
  recent: Float64Array; now: number; rand: () => number;
}
export interface SpawnChoice { point: SpawnPoint; index: number; score: number; reason: string; safe: boolean; seen: boolean; anySafe: boolean }

export function chooseSpawn(c: SpawnContext): SpawnChoice {
  let best: SpawnChoice | null = null, anySafe = false;
  for (let i = 0; i < spawns.length; i++) {
    const s = spawns[i]!;
    let score = c.rand() * 14, near = 999, seen = false, longSight = 0;
    for (const e of c.enemies) {
      const d = Math.hypot(e.x - s.x, e.z - s.z) + Math.abs(e.y - s.y) * 0.5;
      near = Math.min(near, d);
      if (d < 70 && c.world.los(e.x, e.y + 1.6, e.z, s.x, s.y + 1.5, s.z)) { if (d < SPAWN.unsafeDist) seen = true; else longSight++; }
    }
    const safe = !seen && near > 9;
    if (safe) anySafe = true;
    const why: string[] = [];
    if (s.side === c.team) { score += 55; why.push('home'); }
    if (seen) { score -= 1000; why.push('in sight'); }
    if (near < 9) score -= 500;
    if (longSight) { score -= 60 * longSight; why.push(`far sight x${longSight}`); }
    score -= Math.max(0, 34 - near) * 5; if (near < 34) why.push(`enemy ${near.toFixed(0)} m`);
    let ally = 0; for (const m of c.mates) { const d = Math.hypot(m.x - s.x, m.z - s.z); if (d < 30) ally += (30 - d) * 0.25; }
    score += Math.min(18, ally); if (ally > 4) why.push('allies');
    for (const d of c.deaths) { const q = Math.hypot(d.x - s.x, d.z - s.z); if (q < 14 && d.age < 9) score -= (14 - q) * (9 - d.age) * 0.5; }
    for (const d of c.dangers) if (Math.hypot(d.x - s.x, d.z - s.z) < d.r + 4) { score -= 400; why.push('explosive danger'); }
    if (c.now - c.recent[i]! < 2.5) score -= 70;
    if (!best || score > best.score) best = { point: s, index: i, score, reason: `${s.group}: ${why.join(', ') || 'neutral'}`, safe, seen, anySafe: false };
  }
  best!.anySafe = anySafe; c.recent[best!.index] = c.now;
  return best!;
}

const probe = newHit();
/** The authored facing, turned by up to 60 degrees toward the most open view so nobody spawns staring at a wall. */
export function openYaw(world: World, s: SpawnPoint): number {
  let best = s.yaw, top = -1;
  for (let i = -4; i <= 4; i++) {
    const a = s.yaw + i * 0.26; let d = 0;
    for (const q of [-0.18, 0, 0.18]) d += world.raycast(s.x, s.y + 1.6, s.z, Math.sin(a + q), 0, Math.cos(a + q), 34, probe) ? probe.t : 34;
    const v = d / 3 - Math.abs(i) * 1.1; if (v > top) { top = v; best = a; }
  }
  return best;
}
