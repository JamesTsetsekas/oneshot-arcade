/** Pavement walkers. They are never solid: the taxi's approach always makes them leap clear. */
import { clamp, damp, V3 } from "../core/math";
import type { GameEvent } from "../core/events";
import { Rng } from "../core/rng";
import type { City } from "../world/city";
import { CURB, edgePoint, REdge } from "../world/layout";
import { DT } from "../sim/physics";

export interface Walker { edge: REdge; side: 1 | -1; t: number; dir: 1 | -1; speed: number; off: number; look: number; x: number; y: number; z: number; yaw: number; leap: number; lx: number; lz: number; phase: number; cd: number }
export class Crowd {
  readonly walkers: Walker[] = [];
  private scareCd = 0;
  constructor(private city: City, private rng: Rng, count: number) { for (let k = 0; k < count; k++) this.walkers.push(this.make({ x: 0, y: 0, z: 0 }, 0, 130)); }
  private make(at: V3, min: number, max: number, w?: Walker): Walker {
    const r = this.rng, E = this.city.layout.edges; let e = r.pick(E), t = 0;
    for (let k = 0; k < 40; k++) { e = r.pick(E); t = r.range(e.padA + 3, e.len - e.padB - 3); const p = edgePoint(e, t, 0), d = Math.hypot(p.x - at.x, p.z - at.z); if (d >= min && d <= max) break; }
    const o: Walker = w ?? ({} as Walker);
    Object.assign(o, { edge: e, side: r.chance(0.5) ? 1 : -1, t, dir: r.chance(0.5) ? 1 : -1, speed: r.range(1, 1.9), off: r.range(1.7, 3.3), look: r.int(1000), leap: 0, lx: 0, lz: 0, phase: r.range(0, 6), cd: 0 });
    this.place(o); return o;
  }
  private place(w: Walker): void { const p = edgePoint(w.edge, w.t, w.side * (w.edge.w / 2 + w.off)); w.x = p.x + w.lx; w.y = p.y + CURB; w.z = p.z + w.lz; w.yaw = Math.atan2(w.edge.dx * w.dir, w.edge.dz * w.dir); }
  scatter(at: V3): void { for (const w of this.walkers) this.make(at, 5, 130, w); }
  /** Returns true when the safety assist should shave a little speed. */
  step(pos: V3, vel: V3, half: number, emit: (e: GameEvent) => void): boolean {
    let scared = false; const sp = Math.hypot(vel.x, vel.z); this.scareCd -= DT;
    for (const w of this.walkers) {
      const e = w.edge; w.t += w.dir * w.speed * DT * (w.leap > 0 ? 0 : 1); w.phase += w.speed * DT * 5.5;
      if (w.t < e.padA + 1 || w.t > e.len - e.padB - 1) { w.dir = w.dir > 0 ? -1 : 1; w.t = clamp(w.t, e.padA + 1, e.len - e.padB - 1); }
      this.place(w);
      const dx = w.x - pos.x, dz = w.z - pos.z, d = Math.hypot(dx, dz);
      if (d > 150) { this.make(pos, 70, 135, w); continue; }
      if (Math.abs(w.y - pos.y) < 3 && sp > 2.5) {
        const ux = vel.x / sp, uz = vel.z / sp, f = dx * ux + dz * uz, l = dx * uz - dz * ux; // l > 0: to the taxi's right
        if (f > -half - 0.5 && f < 3 + sp * 0.34 && Math.abs(l) < 2.6) {
          if (w.leap <= 0) { w.leap = 0.85; if (Math.abs(l) < 1.9 && this.scareCd <= 0) { this.scareCd = 2.5; scared = true; emit({ t: "scare", x: w.x, z: w.z }); } }
          const need = 2.9 - Math.abs(l), s = l >= 0 ? 1 : -1, step = Math.min(need, (9 + sp * 0.5) * DT); w.lx += uz * s * step; w.lz -= ux * s * step;
        }
      }
      if (w.leap > 0) w.leap -= DT; else { w.lx = damp(w.lx, 0, 1.2, DT); w.lz = damp(w.lz, 0, 1.2, DT); }
    }
    return scared;
  }
}
