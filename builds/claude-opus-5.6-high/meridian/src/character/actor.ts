import { type V3, approach, clamp, damp, dampAngle, toLocal, toWorld, v3 } from '../core/math';
import type { WeaponId } from '../combat/weapons';
import { type Physics, floorAt } from '../sim/physics';
import type { Vehicle } from '../vehicles/vehicle';
import { WATER_Y } from '../world/layout';
import type { World } from '../world/world';

export type Faction = 'player' | 'civ' | 'police' | 'security' | 'rival' | 'contact';
export type Pose = 'move' | 'sit' | 'talk' | 'phone' | 'film' | 'work' | 'browse' | 'handsUp' | 'cower' | 'down' | 'stunned' | 'drive' | 'ride' | 'swim' | 'vault' | 'enter' | 'music' | 'lean' | 'type' | 'cuffed';
export interface Look { skin: number; hair: number; top: number; bottom: number; shoes: number; accent: number; build: number; tall: number; hat: 0 | 1 | 2 | 3; bag: boolean; hairStyle: 0 | 1 | 2; vest: boolean }
const SKINS = [0xf0c9a4, 0xd9a176, 0xb57a50, 0x8a5636, 0x5d3a26, 0xe6b48c], HAIRS = [0x1c1512, 0x3a2418, 0x6b4426, 0xa9793d, 0x8d8d8d, 0x2a1d2e, 0xb5492f];
const TOPS = [0x2f6f73, 0xc9583f, 0xe3b04b, 0x31405e, 0xe8dcc6, 0x7a8c5a, 0x8f3f4d, 0x5b86a3, 0xd8886a, 0x3d3a48, 0xf0eee6, 0x46705b], BOTTOMS = [0x27303f, 0x4a4238, 0x6e6558, 0x1f2226, 0x39506b, 0x7c5b44, 0xa89a80];
export function randomLook(r: { next(): number; pick<T>(a: readonly T[]): T; chance(p: number): boolean }): Look {
  return { skin: r.pick(SKINS), hair: r.pick(HAIRS), top: r.pick(TOPS), bottom: r.pick(BOTTOMS), shoes: r.pick([0x1b1b1d, 0x5a3d28, 0xe8e4da, 0x38424d]), accent: r.pick(TOPS), build: 0.9 + r.next() * 0.28, tall: 0.93 + r.next() * 0.13, hat: r.chance(0.16) ? 1 : 0, bag: r.chance(0.25), hairStyle: r.pick([0, 1, 1, 2] as const), vest: false };
}
export const LOOKS: Record<string, Look> = {
  rowan: { skin: 0xc98d62, hair: 0x231814, top: 0xd9643a, bottom: 0x2b3646, shoes: 0xe9e2d2, accent: 0x1f6f70, build: 1, tall: 1, hat: 0, bag: true, hairStyle: 1, vest: false },
  rowanDock: { skin: 0xc98d62, hair: 0x231814, top: 0x2c4d63, bottom: 0x4a4238, shoes: 0x5a3d28, accent: 0xe0b03c, build: 1, tall: 1, hat: 1, bag: true, hairStyle: 1, vest: true },
  rowanNight: { skin: 0xc98d62, hair: 0x231814, top: 0x23252d, bottom: 0x1a1c21, shoes: 0x2b2b2e, accent: 0x6fd3c7, build: 1, tall: 1, hat: 2, bag: true, hairStyle: 1, vest: false },
  rowanTide: { skin: 0xc98d62, hair: 0x231814, top: 0xe8dcc6, bottom: 0x7b4b3a, shoes: 0x1b1b1d, accent: 0xc9583f, build: 1, tall: 1, hat: 0, bag: true, hairStyle: 1, vest: false },
  warden: { skin: 0xd9a176, hair: 0x2a1d18, top: 0x24476b, bottom: 0x1d2736, shoes: 0x141518, accent: 0xf0c14b, build: 1.06, tall: 1.02, hat: 3, bag: false, hairStyle: 0, vest: true },
  tactical: { skin: 0xb57a50, hair: 0x1c1512, top: 0x1b2431, bottom: 0x151a22, shoes: 0x0e0f11, accent: 0x7fa8c9, build: 1.16, tall: 1.04, hat: 2, bag: false, hairStyle: 0, vest: true },
  guard: { skin: 0xd9a176, hair: 0x3a2418, top: 0x4b4f58, bottom: 0x24262b, shoes: 0x141518, accent: 0xd8d23a, build: 1.08, tall: 1.02, hat: 1, bag: false, hairStyle: 0, vest: true },
  rival: { skin: 0xb57a50, hair: 0x1c1512, top: 0x6a2437, bottom: 0x2a2a2e, shoes: 0x2b1d15, accent: 0xb9b0a0, build: 1.05, tall: 1.01, hat: 0, bag: false, hairStyle: 1, vest: false },
  imre: { skin: 0xe6b48c, hair: 0x8d8d8d, top: 0x7a8c5a, bottom: 0x4a4238, shoes: 0x5a3d28, accent: 0xd9643a, build: 1.12, tall: 0.97, hat: 1, bag: false, hairStyle: 0, vest: false },
  odile: { skin: 0x8a5636, hair: 0x1c1512, top: 0xe3b04b, bottom: 0x31405e, shoes: 0x1b1b1d, accent: 0xf0eee6, build: 0.94, tall: 1, hat: 0, bag: true, hairStyle: 2, vest: false },
  tamsin: { skin: 0x5d3a26, hair: 0x1c1512, top: 0x2f6f73, bottom: 0x2f6f73, shoes: 0x3a2a1e, accent: 0xe3b04b, build: 1, tall: 0.98, hat: 1, bag: false, hairStyle: 2, vest: false },
};

let NEXT = 1;
/** Shared body for every human: capsule movement against the static box hash, vehicles and each other. */
export class Actor {
  readonly id = NEXT++;
  pos = v3(); prev = v3(); vel = v3(); yaw = 0; prevYaw = 0; radius = 0.3; height = 1.78;
  grounded = true; crouch = false; health = 100; maxHealth = 100; pose: Pose = 'move'; poseT = 0; phase = 0; speed = 0;
  aiming = false; aimYaw = 0; aimPitch = 0; weapon: WeaponId | null = null; fireT = 9; reloadT = 0; meleeT = 9; hitT = 9; lookYaw = 0;
  stun = 0; downT = 0; dead = false; removed = false; vehicle: Vehicle | null = null; seat = 0; lean = 0; swimming = false; surf = 1; stepAcc = 0; visible = true;
  constructor(public faction: Faction, public look: Look, x: number, y: number, z: number, yaw = 0) { this.pos.x = this.prev.x = x; this.pos.y = this.prev.y = y; this.pos.z = this.prev.z = z; this.yaw = this.prevYaw = yaw; }
  get active(): boolean { return !this.dead && this.stun <= 0 && this.pose !== 'down' && this.pose !== 'cuffed'; }
  setPose(p: Pose): void { if (this.pose !== p) { this.pose = p; this.poseT = 0; } }
  face(yaw: number, dt: number, rate = 9): void { this.yaw = dampAngle(this.yaw, yaw, rate, dt); }
  eye(out: V3 = v3()): V3 { out.x = this.pos.x; out.y = this.pos.y + (this.pose === 'down' || this.pose === 'stunned' ? 0.3 : this.crouch || this.pose === 'cower' || this.pose === 'sit' ? 1.05 : 1.6 * this.look.tall); out.z = this.pos.z; return out; }
  beginTick(dt: number): void {
    this.prev.x = this.pos.x; this.prev.y = this.pos.y; this.prev.z = this.pos.z; this.prevYaw = this.yaw;
    this.poseT += dt; this.fireT += dt; this.meleeT += dt; this.hitT += dt; if (this.reloadT > 0) this.reloadT -= dt;
  }

  /** Accelerate toward a wish velocity, then collide and stick to the floor. Returns true when pushed back by something solid. */
  move(dt: number, wx: number, wz: number, w: World, p: Physics, vehicles: readonly Vehicle[], accel = 28): boolean {
    const a = this.grounded || this.swimming ? accel : accel * 0.18;
    const dx = wx - this.vel.x, dz = wz - this.vel.z, d = Math.hypot(dx, dz), s = Math.min(1, (a * dt) / (d || 1));
    this.vel.x += dx * s; this.vel.z += dz * s;
    this.vel.y -= 15.5 * dt;
    let nx = this.pos.x + this.vel.x * dt, nz = this.pos.z + this.vel.z * dt, ny = this.pos.y + this.vel.y * dt, blocked = false;
    for (let it = 0; it < 2; it++) for (const b of p.boxes.at(nx, nz)) {
      if (b.kind === 'ramp') continue;
      const top = b.y + b.hh, bot = b.y - b.hh;
      if (top <= ny + 0.38 || bot >= ny + (this.crouch ? 1.2 : this.height)) continue;
      const l = toLocal(b, nx, nz), cx = clamp(l.x, -b.hw, b.hw), cz = clamp(l.z, -b.hd, b.hd), ox = l.x - cx, oz = l.z - cz, dd = ox * ox + oz * oz;
      if (dd >= this.radius * this.radius) continue;
      let lx = l.x, lz = l.z;
      if (dd > 1e-8) { const k = this.radius / Math.sqrt(dd); lx = cx + ox * k; lz = cz + oz * k; }
      else if (b.hw - Math.abs(l.x) < b.hd - Math.abs(l.z)) lx = (l.x < 0 ? -1 : 1) * (b.hw + this.radius);
      else lz = (l.z < 0 ? -1 : 1) * (b.hd + this.radius);
      const q = toWorld(b, lx, lz); nx = q.x; nz = q.z; blocked = true;
    }
    for (const v of vehicles) {
      const s2 = v.spec, r = s2.len / 2 + 0.7, ddx = nx - v.pos.x, ddz = nz - v.pos.z;
      if (ddx * ddx + ddz * ddz > r * r || ny > v.pos.y - s2.com + s2.height * 0.6 || ny < v.pos.y - 2.5) continue;
      const o = { x: v.pos.x, z: v.pos.z, yaw: v.yaw, hw: s2.width / 2, hd: s2.len / 2 }, l = toLocal(o, nx, nz), cx = clamp(l.x, -o.hw, o.hw), cz = clamp(l.z, -o.hd, o.hd), ox = l.x - cx, oz = l.z - cz, dd = ox * ox + oz * oz;
      if (dd >= this.radius * this.radius) continue;
      let lx = l.x, lz = l.z;
      if (dd > 1e-8) { const k = this.radius / Math.sqrt(dd); lx = cx + ox * k; lz = cz + oz * k; }
      else if (o.hw - Math.abs(l.x) < o.hd - Math.abs(l.z)) lx = (l.x < 0 ? -1 : 1) * (o.hw + this.radius);
      else lz = (l.z < 0 ? -1 : 1) * (o.hd + this.radius);
      const q = toWorld(o, lx, lz); nx = q.x; nz = q.z; blocked = true;
    }
    const f = floorAt(w, p.boxes, nx, this.grounded ? Math.max(ny, this.pos.y) : ny, nz);
    this.swimming = f < WATER_Y - 1.1 && ny < WATER_Y - 0.9;
    if (this.swimming) {
      const target = WATER_Y - 1.32; this.vel.y = damp(this.vel.y, clamp((target - ny) * 4, -2, 3), 6, dt); ny = this.pos.y + this.vel.y * dt; this.grounded = false;
    } else if (ny <= f || (this.grounded && ny - f < 0.32 && this.vel.y <= 0)) {
      ny = this.grounded && f < this.pos.y ? Math.max(f, this.pos.y - 7 * dt) : f - this.pos.y > 0.02 && this.grounded ? approach(this.pos.y, f, 4.5 * dt) : f;
      this.vel.y = 0; this.grounded = true;
    } else this.grounded = false;
    const rvx = (nx - this.pos.x) / dt, rvz = (nz - this.pos.z) / dt;
    if (blocked) { this.vel.x = clamp(rvx, -9, 9); this.vel.z = clamp(rvz, -9, 9); }
    this.pos.x = nx; this.pos.y = ny; this.pos.z = nz;
    this.speed = Math.hypot(this.vel.x, this.vel.z); this.phase += this.speed * dt;
    this.surf = w.terrain.surfaceAt(nx, nz);
    return blocked;
  }
  teleport(x: number, y: number, z: number, yaw = this.yaw): void { this.pos.x = this.prev.x = x; this.pos.y = this.prev.y = y; this.pos.z = this.prev.z = z; this.yaw = this.prevYaw = yaw; this.vel.x = this.vel.y = this.vel.z = 0; }
}
