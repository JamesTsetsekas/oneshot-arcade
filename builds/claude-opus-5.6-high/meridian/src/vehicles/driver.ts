import { type P2, clamp, dist2, wrapAngle, yawOf } from '../core/math';
import { G, type Physics } from '../sim/physics';
import type { World } from '../world/world';
import type { Vehicle } from './vehicle';

/** Pure-pursuit driver on top of the road graph; used by wardens, rivals, displaced traffic and the test bot. */
export class AiDriver {
  line: P2[] = []; idx = 0; private repath = 0; private stuckT = 0; private reverseT = 0; private revDir = 1; goal: P2 = { x: 0, z: 0 }; blocked = false;
  constructor(readonly v: Vehicle, private w: World, private phys: Physics) {}

  routeTo(g: P2, offset = 2.6): void {
    this.goal = { x: g.x, z: g.z };
    const r = this.w.roads.route({ x: this.v.pos.x, z: this.v.pos.z }, g);
    this.line = this.w.roads.driveLine(r.pts, offset); this.line.push({ x: g.x, z: g.z });
    this.idx = 0;
    // Skip way points that are already behind us.
    const f = { x: Math.sin(this.v.yaw), z: Math.cos(this.v.yaw) };
    while (this.idx < this.line.length - 1) { const p = this.line[this.idx]!, d = dist2(p.x, p.z, this.v.pos.x, this.v.pos.z); if (d < 6 || (d < 30 && (p.x - this.v.pos.x) * f.x + (p.z - this.v.pos.z) * f.z < 0)) this.idx++; else break; }
  }
  /** Follow the current route; re-plans occasionally so moving goals stay current. Returns remaining straight-line distance. */
  follow(dt: number, g: P2, topSpeed: number, replan = 1.6, avoid = true): number {
    this.repath -= dt;
    if (this.repath <= 0 || !this.line.length) { if (dist2(g.x, g.z, this.goal.x, this.goal.z) > 5 || !this.line.length || this.blocked) this.routeTo(g); this.repath = replan; }
    const v = this.v, look = clamp(3.5 + v.speed * 0.55, 4, 17);
    while (this.idx < this.line.length - 1 && dist2(this.line[this.idx]!.x, this.line[this.idx]!.z, v.pos.x, v.pos.z) < look) this.idx++;
    const p = this.line[this.idx] ?? g;
    let lim = topSpeed;
    // Slow for the sharpest bend coming up.
    let px = v.pos.x, pz = v.pos.z, h = v.yaw, trav = 0;
    for (let k = this.idx; k < Math.min(this.line.length, this.idx + 9); k++) {
      const q = this.line[k]!, d = dist2(px, pz, q.x, q.z);
      if (d < 0.6) continue;
      const nh = yawOf(q.x - px, q.z - pz), bend = Math.abs(wrapAngle(nh - h)); trav += d;
      if (k > this.idx && bend > 0.12) lim = Math.min(lim, Math.sqrt((7 + 26 * Math.max(0, 0.3 - bend)) * Math.max(6, d / bend) * 0.8 + trav * 9));
      px = q.x; pz = q.z; h = nh;
    }
    this.toward(dt, p, lim, avoid);
    return dist2(v.pos.x, v.pos.z, g.x, g.z);
  }
  /** Drive straight at a point with obstacle feelers and automatic un-sticking. */
  toward(dt: number, p: P2, speed: number, avoid = true): void {
    const v = this.v, c = v.ctl;
    if (this.reverseT > 0) {
      this.reverseT -= dt; c.throttle = 0; c.brake = 0.8; c.hand = false; c.steer = this.revDir; this.stuckT = 0; return;
    }
    let err = wrapAngle(yawOf(p.x - v.pos.x, p.z - v.pos.z) - v.yaw), lim = speed;
    if (avoid && v.speed > 1.5) {
      const r = clamp(4 + v.speed * 0.75, 5, 20), y = v.pos.y + 0.25, f = (off: number): number => { const a = v.yaw + off, h = this.phys.cast({ x: v.pos.x, y, z: v.pos.z }, { x: Math.sin(a), y: 0, z: Math.cos(a) }, r, G.STATIC | G.VEHICLE | G.RAIL, v.body); return h ? h.dist : r; };
      const mid = f(0), l = f(-0.24), rt = f(0.24);
      if (mid < r * 0.9 || l < r * 0.55 || rt < r * 0.55) { err += (rt > l ? 1 : -1) * clamp(1 - Math.min(mid, l, rt) / r, 0, 1) * 0.75; if (mid < r * 0.6) lim = Math.min(lim, Math.max(5, v.speed * 0.6)); }
      this.blocked = mid < r * 0.4;
    }
    lim = Math.min(lim, Math.abs(err) > 0.9 ? 6 : Math.abs(err) > 0.45 ? 12 : 99);
    c.steer = clamp(err * 2.6, -1, 1);
    const dv = lim - v.fwdSpeed;
    c.throttle = dv > 0 ? clamp(dv * 0.4, 0.15, 1) : 0; c.brake = dv < -1.2 && v.fwdSpeed > 1 ? clamp(-dv * 0.16, 0, 1) : 0; c.hand = Math.abs(err) > 1.4 && v.speed > 9;
    if (v.speed < 1 && lim > 2) { this.stuckT += dt; if (this.stuckT > 1.1) { this.reverseT = 1.1; this.revDir = err > 0 ? -1 : 1; } } else this.stuckT = Math.max(0, this.stuckT - dt * 2);
  }
  stop(): void { const c = this.v.ctl; c.throttle = 0; c.steer = 0; c.brake = this.v.fwdSpeed > 0.5 ? 1 : 0; c.hand = this.v.speed < 2; }
}
