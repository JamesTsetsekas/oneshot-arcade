import type { Actor } from '../character/actor';
import { type V3, clamp, clamp01, dist2, lerp, segClosest, v3 } from '../core/math';
import { G } from '../sim/physics';
import type { Sim } from '../session/sim';
import { type GadgetId, WEAPONS, type WeaponId, type WeaponSpec } from './weapons';

interface Thrown { kind: GadgetId; p: V3; v: V3; t: number; armed: boolean }
export interface SmokeCloud { x: number; y: number; z: number; r: number; t: number }
type Zone = 'head' | 'torso' | 'limb';

/** Ray against a standing/crouched/prone body: vertical capsule with a head sphere. */
export function rayActor(o: V3, d: V3, a: Actor, max: number): { t: number; zone: Zone } | null {
  const lying = a.pose === 'down' || a.pose === 'stunned', low = a.crouch || a.pose === 'cower' || a.pose === 'sit', h = (lying ? 0.45 : low ? 1.15 : 1.72) * a.look.tall;
  const ex = a.pos.x - o.x, ez = a.pos.z - o.z, hor = Math.hypot(d.x, d.z);
  if (hor < 1e-4) return null;
  const t2 = (ex * d.x + ez * d.z) / (hor * hor), px = d.x * t2 - ex, pz = d.z * t2 - ez, miss = Math.hypot(px, pz);
  const R = lying ? 0.6 : 0.27 * a.look.build;
  if (t2 < 0 || miss > R) return null;
  const t = Math.max(0, t2 - Math.sqrt(R * R - miss * miss) / hor), y = o.y + d.y * t - a.pos.y;
  if (t > max || y < -0.05 || y > h + 0.08) return null;
  if (y > h - 0.28 && !lying) return miss < 0.15 ? { t, zone: 'head' } : null;
  return { t, zone: y < h * 0.46 || miss > R * 0.82 ? 'limb' : 'torso' };
}
export const rangeFactor = (s: WeaponSpec, dist: number): number => (dist < s.falloff ? 1 : lerp(1, 0.45, clamp01((dist - s.falloff) / (s.range - s.falloff || 1))));

export class Combat {
  thrown: Thrown[] = [];
  smokes: SmokeCloud[] = [];
  constructor(private sim: Sim) {}

  /** Fires one trigger pull. Spread already includes movement penalties. */
  fire(by: Actor, from: V3, dir: V3, id: WeaponId, spread: number, dmgScale = 1): Actor | null {
    const sim = this.sim, s = WEAPONS[id];
    by.fireT = 0;
    let last: Actor | null = null;
    for (let k = 0; k < s.pellets; k++) {
      const a = sim.rng.next() * 6.283, r = Math.sqrt(sim.rng.next()) * spread;
      const rl = Math.hypot(dir.z, dir.x) || 1, rx = dir.z / rl, rz = -dir.x / rl; // aim basis: right, then up = dir x right
      const ca = Math.cos(a) * r, sa = Math.sin(a) * r;
      const d = { x: dir.x + rx * ca + dir.y * rz * sa, y: dir.y + (dir.z * rx - dir.x * rz) * sa, z: dir.z + rz * ca - dir.y * rx * sa };
      const l = Math.hypot(d.x, d.y, d.z); d.x /= l; d.y /= l; d.z /= l;
      const o = { ...from }; let left = s.range, scale = dmgScale, travelled = 0;
      for (let pass = 0; pass < 2; pass++) {
        const wall = sim.phys.cast(o, d, left, G.STATIC | G.GROUND | G.VEHICLE | G.PROP | G.RAIL, by.vehicle?.body);
        const max = wall ? wall.dist : left;
        let best: { t: number; zone: Zone } | null = null, who: Actor | null = null;
        for (const t of sim.actorsNear(by.pos.x, by.pos.z, s.range + 2)) {
          if (t === by || t.dead || t.vehicle && t.vehicle === by.vehicle || (t.vehicle && t.vehicle.spec.cls !== 'bike' && s.id === 'stun')) continue;
          const h = rayActor(o, d, t, best ? best.t : max + (t.vehicle ? 1.2 : 0));
          if (h) { best = h; who = t; }
        }
        if (who && best) {
          const p = { x: o.x + d.x * best.t, y: o.y + d.y * best.t, z: o.z + d.z * best.t }, dist = travelled + best.t;
          if (s.id === 'stun') { this.stun(who, by, 7); sim.events.emit('stun', p); }
          else this.damage(who, s.damage * scale * rangeFactor(s, dist) * (best.zone === 'head' ? 2.4 : best.zone === 'limb' ? 0.65 : 1), by, s.lethal);
          if (k < 3) { sim.events.emit('impact', { p, n: { x: -d.x, y: -d.y, z: -d.z }, mat: 'flesh' }); sim.events.emit('shot', { from: o, to: p, weapon: id, by: by.id, hit: true }); }
          last = who; break;
        }
        const end = wall ? wall.point : { x: o.x + d.x * left, y: o.y + d.y * left, z: o.z + d.z * left };
        if (pass === 0 || wall) sim.events.emit('shot', { from: { ...o }, to: end, weapon: k ? 'pellet' : pass ? 'pellet' : id, by: by.id, hit: false });
        if (!wall) break;
        sim.events.emit('impact', { p: wall.point, n: wall.normal, mat: wall.mat });
        if (wall.vehicleId >= 0) { const v = sim.vehicleById(wall.vehicleId); if (v) { v.applyDamage(s.damage * 0.22 * scale); if (by === sim.player.actor && v.driver === 'police') sim.police.crime('attackOfficer', wall.point.x, wall.point.z, 0.4); } }
        // Thin wooden cover is penetrated once at half damage.
        if (wall.mat !== 'wood' || pass === 1 || !s.lethal) break;
        o.x = wall.point.x + d.x * 1.5; o.y = wall.point.y + d.y * 1.5; o.z = wall.point.z + d.z * 1.5; left -= wall.dist + 1.5; travelled += wall.dist + 1.5; scale *= 0.5;
        if (left <= 0) break;
      }
    }
    sim.disturb(s.id === 'stun' ? 'fight' : 'gunfire', from.x, from.z, s.noise, by);
    return last;
  }

  melee(by: Actor, id: WeaponId): Actor | null {
    const sim = this.sim, s = WEAPONS[id];
    by.meleeT = 0;
    let best: Actor | null = null, bd = s.range + 0.35;
    for (const t of sim.actorsNear(by.pos.x, by.pos.z, 4)) {
      if (t === by || t.dead || t.vehicle || t.pose === 'down') continue;
      const dx = t.pos.x - by.pos.x, dz = t.pos.z - by.pos.z, d = Math.hypot(dx, dz), facing = (dx * Math.sin(by.yaw) + dz * Math.cos(by.yaw)) / (d || 1);
      if (d < bd && facing > 0.35 && Math.abs(t.pos.y - by.pos.y) < 1.3) { bd = d; best = t; }
    }
    sim.events.emit('melee', { x: by.pos.x + Math.sin(by.yaw), y: by.pos.y + 1.2, z: by.pos.z + Math.cos(by.yaw), hit: !!best });
    if (best) {
      const behind = Math.cos(best.yaw - Math.atan2(best.pos.x - by.pos.x, best.pos.z - by.pos.z)) > 0.4 && !sim.isAlertTo(best, by);
      best.vel.x += Math.sin(by.yaw) * 3.5; best.vel.z += Math.cos(by.yaw) * 3.5;
      if (behind) this.stun(best, by, 25); else this.damage(best, s.damage, by, false);
      sim.disturb('fight', by.pos.x, by.pos.z, 14, by);
    }
    return best;
  }

  stun(t: Actor, by: Actor | null, sec: number): void {
    if (t.dead) return;
    t.stun = Math.max(t.stun, sec); t.setPose('stunned'); t.hitT = 0;
    this.sim.onHarm(t, by, 20, false);
  }

  damage(t: Actor, amount: number, by: Actor | null, lethal: boolean): void {
    if (t.dead || amount <= 0) return;
    const sim = this.sim;
    if (t === sim.player.actor) { sim.player.hurt(amount, by); return; }
    t.health -= amount; t.hitT = 0;
    if (t.health <= 0) {
      if (lethal) { t.dead = true; t.setPose('down'); t.downT = 0; if (t.vehicle) { sim.ejectDead(t); } }
      else { t.health = 20; t.stun = 30; t.setPose('stunned'); }
    }
    sim.onHarm(t, by, amount, lethal);
  }

  throwGadget(kind: GadgetId, by: Actor, dir: V3): void {
    const p = by.eye(); p.x += Math.sin(by.yaw) * 0.4; p.z += Math.cos(by.yaw) * 0.4;
    this.thrown.push({ kind, p, v: { x: dir.x * 14, y: dir.y * 14 + 3.8, z: dir.z * 14 }, t: 0, armed: false });
  }

  update(dt: number): void {
    const sim = this.sim;
    for (const g of this.thrown) {
      g.t += dt;
      if (!g.armed) {
        g.v.y -= 13 * dt;
        const l = Math.hypot(g.v.x, g.v.y, g.v.z), hit = sim.phys.cast(g.p, { x: g.v.x / l, y: g.v.y / l, z: g.v.z / l }, l * dt + 0.08, G.STATIC | G.GROUND | G.VEHICLE);
        if (hit) { const vn = g.v.x * hit.normal.x + g.v.y * hit.normal.y + g.v.z * hit.normal.z; g.v.x = (g.v.x - 1.4 * vn * hit.normal.x) * 0.55; g.v.y = (g.v.y - 1.4 * vn * hit.normal.y) * 0.5; g.v.z = (g.v.z - 1.4 * vn * hit.normal.z) * 0.55; }
        else { g.p.x += g.v.x * dt; g.p.y += g.v.y * dt; g.p.z += g.v.z * dt; }
        const f = sim.world.height(g.p.x, g.p.z); if (g.p.y < f + 0.06) { g.p.y = f + 0.06; g.v.x *= 0.6; g.v.z *= 0.6; g.v.y = Math.abs(g.v.y) * 0.3; }
        if (g.t > 1.1) {
          g.armed = true; g.t = 0;
          if (g.kind === 'smoke') { this.smokes.push({ x: g.p.x, y: g.p.y, z: g.p.z, r: 0.5, t: 0 }); sim.events.emit('smoke', { ...g.p }); sim.disturb('smoke', g.p.x, g.p.z, 18, sim.player.actor); }
        }
      } else if (g.kind === 'chirper' && Math.floor(g.t / 1.4) !== Math.floor((g.t - dt) / 1.4)) { sim.events.emit('throwable', { kind: 'chirp', ...g.p }); sim.disturb('chirp', g.p.x, g.p.z, 24, null); }
    }
    this.thrown = this.thrown.filter((g) => !g.armed || (g.kind === 'chirper' ? g.t < 9 : false));
    for (const s of this.smokes) { s.t += dt; s.r = clamp(s.t * 3.2, 0.5, 5.2) * (s.t > 11 ? 1 - (s.t - 11) / 3 : 1); }
    this.smokes = this.smokes.filter((s) => s.t < 13.9);
  }
  smokeBlocks(a: V3, b: V3): boolean {
    for (const s of this.smokes) { const c = segClosest(a.x, a.z, b.x, b.z, s.x, s.z); if (c.d < s.r * 0.8 && Math.abs(lerp(a.y, b.y, c.t) - s.y) < s.r + 1 && dist2(a.x, a.z, s.x, s.z) > 1.2) return true; }
    return false;
  }
}
export const muzzleOf = (a: Actor): V3 => { const c = Math.cos(a.yaw), s = Math.sin(a.yaw), h = a.crouch ? 0.95 : 1.42; return v3(a.pos.x + c * 0.16 + s * 0.55, a.pos.y + h * a.look.tall, a.pos.z - s * 0.16 + c * 0.55); };
