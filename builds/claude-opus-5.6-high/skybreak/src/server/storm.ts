import { dist2, lerp, Rng, saturate } from '../shared/math';
import { STORM_PHASES } from '../shared/content/storm';
import type { StormView } from '../shared/protocol';
import type { World } from '../shared/world/layout';
import { M } from '../shared/world/layout';
import type { NavGrid } from '../shared/world/nav';
import { coastDist } from '../shared/world/terrain';

export interface FieldCandidate { x: number; z: number; cover: number }

/** Points that may host a small field: dry, walkable, not steep, and rich in hard cover. */
export function fieldCandidates(w: World, nav: NavGrid): FieldCandidate[] {
  const out: FieldCandidate[] = [];
  for (let x = -416; x <= 416; x += 16) for (let z = -416; z <= 416; z += 16) {
    if (coastDist(x, z) < 55) continue;
    let walk = 0, total = 0, slope = 0;
    for (let a = 0; a < 16; a++) for (const r of [7, 16, 26]) {
      const px = x + Math.sin((a * Math.PI) / 8) * r, pz = z + Math.cos((a * Math.PI) / 8) * r;
      total++; slope += w.terrain.slope(px, pz);
      if (nav.reachable(px, pz) && w.terrain.height(px, pz) > 0.4) walk++;
    }
    if (walk / total < 0.74 || slope / total > 0.45) continue;
    let cover = 0;
    for (const c of w.col.colliders) {
      if (dist2(c.x, c.z, x, z) > 28) continue;
      const g = w.terrain.height(c.x, c.z);
      if (c.y1 > g + 1 && c.y0 < g + 0.6 && (c.mat !== M.WOOD || !c.cyl) && Math.max(c.hx, c.hz) > 0.45) cover++; else if (c.cyl) cover += 0.35;
    }
    if (cover < 5) continue;
    out.push({ x, z, cover });
  }
  return out;
}

interface Leg { ax: number; az: number; ar: number; bx: number; bz: number; br: number; t0: number; t1: number; t2: number; dps: number }

export class Storm {
  readonly legs: Leg[] = [];
  constructor(seed: number, cands: readonly FieldCandidate[], start: number, pace: number) {
    const rng = new Rng(seed ^ 0x57043);
    let x = 0, z = 0, t = start;
    // Each match drifts toward its own hidden corner of the island, so endings do not pile up in the middle.
    const far = cands.filter((c) => dist2(c.x, c.z, 0, 0) < 330 && c.cover >= 6), dest = far.length ? far[Math.floor(rng.next() * far.length)]! : { x: 0, z: 0 };
    STORM_PHASES.forEach((p, i) => {
      let bx = x, bz = z;
      const small = p.to <= 35;
      // Containment until the moving endgame, whose legs may wander.
      const maxD = i < 5 ? (p.from - p.to) * 0.94 : i === 5 ? 24 : i === 6 ? 30 : 8;
      const pool = cands.filter((c) => { const d = dist2(c.x, c.z, x, z); return d <= maxD && (!small || c.cover >= 6 || i > 5); });
      if (pool.length) {
        const dd = dist2(dest.x, dest.z, x, z) || 1, go = i < 5 ? Math.min(dd, maxD * rng.range(0.5, 1)) : maxD * rng.range(0.4, 0.9), a = i < 5 ? Math.atan2(dest.x - x, dest.z - z) + rng.range(-0.5, 0.5) : rng.range(0, Math.PI * 2);
        const wx = x + Math.sin(a) * go, wz = z + Math.cos(a) * go, soft = 12 + maxD * 0.12;
        const pick = rng.weighted(pool.map((c) => [c, 1 / (1 + (dist2(c.x, c.z, wx, wz) / soft) ** 4)] as const));
        bx = pick.x; bz = pick.z;
      }
      const t1 = t + p.wait * pace, t2 = t1 + p.shrink * pace;
      this.legs.push({ ax: x, az: z, ar: p.from, bx, bz, br: p.to, t0: t, t1, t2, dps: p.dps });
      x = bx; z = bz; t = t2;
    });
  }
  index(t: number): number { for (let i = 0; i < this.legs.length; i++) if (t < this.legs[i]!.t2) return i; return this.legs.length - 1; }
  circle(t: number): { x: number; z: number; r: number; dps: number; i: number; active: boolean } {
    const i = this.index(t), l = this.legs[i]!, k = saturate((t - l.t1) / (l.t2 - l.t1));
    // While waiting, the previous phase's rate applies; nothing hurts before the first contraction.
    const dps = t >= l.t1 ? l.dps : i > 0 ? this.legs[i - 1]!.dps : 0;
    return { x: lerp(l.ax, l.bx, k), z: lerp(l.az, l.bz, k), r: lerp(l.ar, l.br, k), dps, i, active: dps > 0 };
  }
  view(t: number): StormView {
    const i = this.index(t), l = this.legs[i]!, c = this.circle(t);
    return { phase: i, count: this.legs.length, ax: l.ax, az: l.az, ar: l.ar, bx: l.bx, bz: l.bz, br: l.br, t0: l.t0, t1: l.t1, t2: l.t2, dps: c.dps, active: c.active };
  }
}
