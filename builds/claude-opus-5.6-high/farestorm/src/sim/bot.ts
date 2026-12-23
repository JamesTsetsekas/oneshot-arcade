/** Autopilot used by tests, balance runs and the menu's attract mode. Drives through the same input as a player. */
import { clamp, dist2, V3, wrapAngle } from "../core/math";
import { DriveInput, NO_INPUT } from "../vehicle/input";
import type { Sim } from "./sim";

export interface BotSkill { top: number; corner: number; drift: boolean; boost: boolean }
export const BOTS: Record<"casual" | "steady" | "fast", BotSkill> = { casual: { top: 15, corner: 7, drift: false, boost: false }, steady: { top: 21, corner: 9.5, drift: false, boost: false }, fast: { top: 34, corner: 13, drift: true, boost: true } };

export class Bot {
  path: V3[] | null = null; goal: V3 | null = null; private back = 0; private jam = 0; private k = 0; private reset = 0;
  constructor(public skill: BotSkill = BOTS.steady) {}
  /** Follow a fixed line, e.g. a shortcut, instead of the fare loop. */
  follow(p: V3[], goal?: V3): void { this.path = p; this.goal = goal ?? p[p.length - 1]; this.k = 0; }
  private plan(sim: Sim): void {
    const F = sim.fares, t = sim.taxi;
    if (F.phase === "ride" && F.ride) { const r = sim.nav.route(sim.nav.locate(t.pos.x, t.pos.y, t.pos.z), sim.nav.locOf(F.ride.dest.edge, F.ride.dest.t), t.yaw); this.goal = F.ride.dest; this.path = this.laned(r.pts); this.k = 0; }
    else if (F.phase === "seek" && F.candidates.length) {
      const c = [...F.candidates].sort((a, b) => dist2(a.spot.x, a.spot.z, t.pos.x, t.pos.z) - dist2(b.spot.x, b.spot.z, t.pos.x, t.pos.z))[0];
      const r = sim.nav.route(sim.nav.locate(t.pos.x, t.pos.y, t.pos.z), sim.nav.locOf(c.spot.edge, c.spot.t), t.yaw); this.goal = c.spot; this.path = this.laned(r.pts); this.k = 0;
    } else { this.goal = null; this.path = null; }
  }
  private laned(p: V3[]): V3[] {
    return p.map((q, k) => { const a = p[Math.max(0, k - 1)], b = p[Math.min(p.length - 1, k + 1)], l = Math.hypot(b.x - a.x, b.z - a.z) || 1, lat = k > p.length - 3 ? 0 : 2.9; return { x: q.x + ((b.z - a.z) / l) * lat, y: q.y, z: q.z - ((b.x - a.x) / l) * lat }; });
  }
  drive(sim: Sim, fixed = false): DriveInput {
    const t = sim.taxi, out = { ...NO_INPUT };
    if (!fixed && sim.tick % 20 === 0) this.plan(sim);
    const P = this.path, G = this.goal; if (!P || !G || P.length < 2) return { ...out, brake: t.speed > 1 ? 1 : 0 };
    if (this.reset > 0) { this.reset--; return { ...out, reset: true }; }
    let bd = 1e9, bi = this.k; for (let k = fixed ? this.k : 0; k < P.length; k++) { const d = dist2(P[k].x, P[k].z, t.pos.x, t.pos.z); if (d < bd && (!fixed || k < this.k + 12)) { bd = d; bi = k; } } this.k = bi;
    const v = Math.max(0, t.speed), look = 6 + v * 0.42; let s = 0, k = bi; while (k < P.length - 1 && s < look) { s += dist2(P[k].x, P[k].z, P[k + 1].x, P[k + 1].z); k++; }
    const goalD = dist2(G.x, G.z, t.pos.x, t.pos.z), aim = k >= P.length - 1 ? G : P[k];
    // Corner speed from upcoming curvature.
    let lim = this.skill.top, acc = 0;
    for (let q = Math.max(1, bi); q < P.length - 1 && acc < 75; q++) {
      const a = P[Math.max(0, q - 1)], b = P[q], c = P[q + 1]; acc += dist2(b.x, b.z, c.x, c.z);
      const bend = Math.abs(wrapAngle(Math.atan2(c.x - b.x, c.z - b.z) - Math.atan2(b.x - a.x, b.z - a.z))); if (bend > 0.35) { const vc = this.skill.corner * (bend > 1 ? 1 : 1.25); lim = Math.min(lim, Math.sqrt(vc * vc + 2 * 11 * Math.max(0, acc - 12))); }
    }
    if (!fixed) lim = Math.min(lim, Math.sqrt(2 * 9 * Math.max(0, goalD - 1.2)) + 0.4);
    let err = wrapAngle(Math.atan2(aim.x - t.pos.x, aim.z - t.pos.z) - t.yaw);
    // Lift or edge round vehicles ahead.
    const fx = Math.sin(t.yaw), fz = Math.cos(t.yaw);
    for (const a of sim.traffic.agents) {
      const rx = a.x - t.pos.x, rz = a.z - t.pos.z, f = rx * fx + rz * fz, l = rx * fz - rz * fx; if (f < 0 || f > 8 + v * 1.1 || Math.abs(l) > 2.6 || Math.abs(a.y - t.pos.y) > 3) continue;
      const along = a.v * Math.cos(a.yaw - t.yaw); if (goalD > 18) err += clamp((l > 0 ? -1 : 1) * 0.32 * (1 - f / (10 + v * 1.1)), -0.3, 0.3); if (along < v) lim = Math.min(lim, Math.max(3.5, along + Math.max(0, f - 6) * 0.9));
    }
    const jammed = Math.abs(t.speed) < 0.8 && !t.frozen && goalD > 5; this.jam = jammed ? this.jam + 1 : Math.max(0, this.jam - 2);
    if (this.jam > 70) { this.back = 55; this.jam = -150; } if (this.back > 0) { this.back--; return { ...out, brake: 1, steer: clamp(-err * 2, -1, 1) }; }
    if (sim.stuck && this.jam > 40) { this.reset = 30; }
    out.steer = clamp(err * 2.1, -1, 1);
    if (v > lim + 1.2) out.brake = clamp((v - lim) / 4, 0.3, 1); else if (v < lim) out.throttle = v < lim - 1.5 ? 1 : 0.5;
    if (Math.abs(err) > 1.9 && goalD > 10) { out.throttle = 0.6; out.brake = 0; if (v > 7) out.brake = 1; }
    if (this.skill.drift && Math.abs(err) > 0.62 && v > 11.5 && !t.drift.on) out.hand = true;
    if (this.skill.boost && Math.abs(err) < 0.08 && lim > 28 && t.tailwind > 40) out.boost = true;
    return out;
  }
}
