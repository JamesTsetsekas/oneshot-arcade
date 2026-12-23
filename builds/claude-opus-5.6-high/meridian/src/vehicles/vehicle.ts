import RAPIER from '@dimforge/rapier3d-compat';
import { type Quat, type V3, approach, clamp, clamp01, damp, lerp, nlerpQuat, quatFromYPR, rotate, v3, wrapAngle, yawOfQuat } from '../core/math';
import type { Actor, Look } from '../character/actor';
import { G, type Physics, groups } from '../sim/physics';
import { WATER_Y } from '../world/layout';
import { Surf } from '../world/terrain';
import type { World } from '../world/world';
import { VEHICLES, type VehicleId, type VehicleSpec } from './specs';

export type VehicleMode = 'parked' | 'lane' | 'free';
export type DriverKind = 'none' | 'player' | 'civ' | 'police' | 'rival';
export interface Controls { throttle: number; brake: number; steer: number; hand: boolean }
export interface Wheel { lx: number; lz: number; front: boolean; comp: number; spin: number; ground: boolean; slip: number; y: number; surf: Surf }

const GRIP: Record<number, number> = { [Surf.Road]: 1, [Surf.Walk]: 0.96, [Surf.Paving]: 0.95, [Surf.Plaza]: 0.92, [Surf.Grass]: 0.62, [Surf.Dirt]: 0.76, [Surf.Wood]: 0.85, [Surf.Water]: 0.3 };
let NEXT_ID = 1;

/**
 * Arcade-leaning raycast vehicle. The chassis is a Rapier dynamic body; suspension, tyres, assists and
 * drivetrain are applied as impulses each fixed step. Traffic in `lane` mode is velocity-servoed by the traffic
 * system and falls back to this full model the moment something knocks it off its rail.
 */
export class Vehicle {
  readonly id = NEXT_ID++;
  readonly spec: VehicleSpec;
  readonly body: RAPIER.RigidBody;
  readonly pos = v3(); readonly prev = v3(); readonly vel = v3();
  readonly quat: Quat = { x: 0, y: 0, z: 0, w: 1 }; readonly prevQ: Quat = { x: 0, y: 0, z: 0, w: 1 };
  readonly wheels: Wheel[] = [];
  readonly ctl: Controls = { throttle: 0, brake: 0, steer: 0, hand: false };
  mode: VehicleMode = 'free';
  driver: DriverKind = 'none';
  health = 100; stalled = false; flooded = 0; steerAngle = 0; steerIn = 0; speed = 0; fwdSpeed = 0; yaw = 0; lean = 0; prevLean = 0;
  rpm = 0; gear = 1; private shiftT = 0; slip = 0; grounded = 4; airTime = 0; impact = 0; impactX = 0; impactZ = 0; readonly preVel = { x: 0, z: 0 };
  lights = false; siren = false; horn = 0; brakeLight = false; locked = false; playerOwned = false; stolen = false; mission = false; damagePull = 0;
  plate: string; idle = 0; flipT = 0; spawnT = 0; stuck = 0; blownTyres = false; assist = true; wet = 0; removed = false;
  /** Appearance of a non-player occupant, for the renderer. */
  rider: Look | null = null;
  gunner: Actor | null = null;
  private lastV = v3(); private colliders: number[] = [];

  constructor(private phys: Physics, private world: World, id: VehicleId, readonly paint: number, x: number, z: number, yaw: number, y?: number) {
    const s = (this.spec = VEHICLES[id]);
    const gy = y ?? world.height(x, z);
    this.body = phys.world.createRigidBody(RAPIER.RigidBodyDesc.dynamic().setTranslation(x, gy + s.com, z).setRotation(quatFromYPR(yaw, 0, 0)).setCanSleep(true).setCcdEnabled(true).setLinearDamping(0).setAngularDamping(0.25));
    const bike = s.cls === 'bike', I = s.mass / 12, h = s.height * 0.75;
    this.body.setAdditionalMassProperties(s.mass, { x: 0, y: 0, z: 0 }, { x: I * (s.len ** 2 + h * h) * (bike ? 2 : 1), y: I * (s.len ** 2 + s.width ** 2) * 1.08, z: I * (s.width ** 2 + h * h) * (bike ? 4 : 1.7) }, { x: 0, y: 0, z: 0, w: 1 }, true);
    const add = (hw: number, hh: number, hd: number, y0: number, z0: number): void => {
      const c = phys.world.createCollider(RAPIER.ColliderDesc.roundCuboid(hw - 0.08, hh - 0.08, hd - 0.08, 0.08).setTranslation(0, y0 - s.com, z0).setDensity(0).setFriction(0.25).setRestitution(0.12)
        .setCollisionGroups(groups(G.VEHICLE, G.STATIC | G.GROUND | G.VEHICLE | G.PROP | G.RAIL)), this.body);
      this.colliders.push(c.handle); phys.tag(c.handle, this.id);
    };
    if (bike) add(0.24, 0.42, s.len / 2 - 0.12, 0.78, 0);
    else {
      const belt = s.cls === 'van' ? s.height : s.height * 0.62, low = 0.26;
      add(s.width / 2, (belt - low) / 2, s.len / 2, (belt + low) / 2, 0);
      if (s.cls !== 'van') add(s.width / 2 - 0.18, (s.height - belt) / 2 + 0.05, s.len * 0.24, (s.height + belt) / 2 - 0.05, -s.len * 0.06);
    }
    for (const f of [1, -1]) for (const r of [-1, 1]) this.wheels.push({ lx: (r * s.track) / 2, lz: (f * s.wheelbase) / 2, front: f > 0, comp: 0, spin: 0, ground: true, slip: 0, y: 0, surf: Surf.Road });
    const A = 'BCDFGHJKLMNPRSTVWXYZ', rnd = (Math.imul(this.id, 2654435761) ^ paint) >>> 0;
    this.plate = `${A[rnd % 20]}${A[(rnd >> 5) % 20]} ${100 + (rnd >> 10) % 900}`;
    this.sync(); this.prev.x = this.pos.x; this.prev.y = this.pos.y; this.prev.z = this.pos.z; Object.assign(this.prevQ, this.quat); this.yaw = yaw;
  }

  dispose(): void { for (const h of this.colliders) this.phys.untag(h); this.phys.world.removeRigidBody(this.body); this.removed = true; }
  get isBike(): boolean { return this.spec.cls === 'bike'; }
  get label(): string { return `${this.spec.make} ${this.spec.name}`; }
  fwd(): V3 { return rotate(this.quat, { x: 0, y: 0, z: 1 }); }
  toWorld(x: number, y: number, z: number): V3 { const p = rotate(this.quat, { x, y: y - this.spec.com, z }); p.x += this.pos.x; p.y += this.pos.y; p.z += this.pos.z; return p; }
  /** Interpolated pose for presentation. */
  pose(a: number, outP: V3, outQ: Quat): void {
    outP.x = lerp(this.prev.x, this.pos.x, a); outP.y = lerp(this.prev.y, this.pos.y, a); outP.z = lerp(this.prev.z, this.pos.z, a);
    nlerpQuat(this.prevQ, this.quat, a, outQ);
  }
  teleport(x: number, z: number, yaw: number, y?: number): void {
    this.body.setTranslation({ x, y: (y ?? this.world.height(x, z)) + this.spec.com, z }, true); this.body.setRotation(quatFromYPR(yaw, 0, 0), true);
    this.body.setLinvel(v3(), true); this.body.setAngvel(v3(), true); this.sync(); Object.assign(this.prev, this.pos); Object.assign(this.prevQ, this.quat); Object.assign(this.lastV, v3());
  }
  repair(): void { this.health = 100; this.stalled = false; this.damagePull = 0; this.blownTyres = false; }

  private sync(): void {
    const p = this.body.translation(), q = this.body.rotation(), v = this.body.linvel();
    this.pos.x = p.x; this.pos.y = p.y; this.pos.z = p.z; this.quat.x = q.x; this.quat.y = q.y; this.quat.z = q.z; this.quat.w = q.w;
    this.vel.x = v.x; this.vel.y = v.y; this.vel.z = v.z;
    this.yaw = yawOfQuat(q); this.speed = Math.hypot(v.x, v.z);
    this.fwdSpeed = v.x * Math.sin(this.yaw) + v.z * Math.cos(this.yaw);
  }

  /** Runs after the physics step: reads the body back and derives impacts. */
  post(dt: number): void {
    Object.assign(this.prev, this.pos); Object.assign(this.prevQ, this.quat); this.prevLean = this.lean;
    this.sync();
    const dvx = this.vel.x - this.lastV.x, dvy = Math.min(0, this.vel.y - this.lastV.y) * 0.4, dvz = this.vel.z - this.lastV.z, dv = Math.hypot(dvx, dvy, dvz);
    this.impact = 0; this.spawnT += dt; this.preVel.x = this.lastV.x; this.preVel.z = this.lastV.z;
    if (dv > 2.2 && this.spawnT > 0.4) { this.impact = dv; const l = dv || 1; this.impactX = -dvx / l; this.impactZ = -dvz / l; }
    this.lastV.x = this.vel.x; this.lastV.y = this.vel.y; this.lastV.z = this.vel.z;
    this.horn = Math.max(0, this.horn - dt);
    const bikeYaw = this.isBike ? this.body.angvel().y : 0;
    const want = this.isBike ? clamp(Math.atan2(bikeYaw * this.fwdSpeed, 9.81) * 1.05, -0.85, 0.85) : 0;
    this.lean = damp(this.lean, this.isBike && this.driver === 'none' && this.speed < 1 ? -0.2 : want, 9, dt);
    for (const w of this.wheels) w.spin += ((this.ctl.hand && !w.front && this.grounded ? this.fwdSpeed * 0.1 : this.fwdSpeed) / this.spec.radius) * dt;
  }
  /** Tell impact detection about a deliberate velocity change (lane servo, scripted launch). */
  expect(vx: number, vy: number, vz: number): void { this.lastV.x = vx; this.lastV.y = vy; this.lastV.z = vz; }

  applyDamage(amount: number): void {
    if (amount <= 0) return;
    this.health = Math.max(0, this.health - amount / this.spec.tough);
    if (this.health < 55 && this.damagePull === 0) this.damagePull = (this.id % 2 ? 1 : -1) * 0.035;
    if (this.health <= 0) this.stalled = true;
  }

  /** Full dynamics; call before the physics step for every vehicle in `free` mode that is awake or driven. */
  drive(dt: number): void {
    const s = this.spec, b = this.body, c = this.ctl;
    const driven = this.driver !== 'none' && !this.stalled && this.flooded < 1.2;
    if (!driven && this.speed < 0.15 && b.isSleeping()) return;
    const up = rotate(this.quat, { x: 0, y: 1, z: 0 }), fw = rotate(this.quat, { x: 0, y: 0, z: 1 }), av = b.angvel(), v = this.vel;
    const bike = s.cls === 'bike', sp = Math.abs(this.fwdSpeed);

    // Input smoothing and speed-sensitive lock keep digital keyboard steering controllable.
    const rate = c.steer === 0 || Math.sign(c.steer) !== Math.sign(this.steerIn) ? 6.5 : lerp(4.2, 2.6, clamp01(sp / 30));
    this.steerIn = approach(this.steerIn, clamp(c.steer, -1, 1), rate * dt);
    // Full lock always asks for slightly more than the tyres can give at this speed, never wildly more.
    const latG = s.grip * 9.81 * (GRIP[this.wheels[0]!.surf] ?? 0.9);
    const lock = Math.min(s.steer, Math.atan((s.wheelbase * latG * 1.02) / Math.max(1, sp * sp)) + (c.hand ? 0.24 : bike ? 0.035 : 0.065));
    const slipYaw = this.speed > 4 && this.fwdSpeed > 0 ? wrapAngle(Math.atan2(v.x, v.z) - this.yaw) : 0;
    // Counter-steer help only starts once the car is genuinely sliding, and mostly gets out of the way of the handbrake.
    const slide = Math.sign(slipYaw) * Math.max(0, Math.abs(slipYaw) - 0.12);
    const counter = this.assist ? clamp(slide * (c.hand ? 0.25 : 0.95), -0.5, 0.5) : 0;
    this.steerAngle = clamp(this.steerIn * lock + counter + this.damagePull * clamp01(sp / 8), -0.75, 0.75);

    let throttle = driven ? c.throttle : 0, brake = driven ? c.brake : this.driver === 'none' ? 0.35 : 0, reverse = false;
    if (driven && c.brake > 0 && this.fwdSpeed < 1.2 && c.throttle === 0) { reverse = true; brake = 0; throttle = c.brake; }
    if (driven && c.throttle > 0 && this.fwdSpeed < -1) { brake = c.throttle; throttle = 0; }
    this.brakeLight = driven && (brake > 0 || c.hand) && !reverse;
    const engine = this.health > 45 ? 1 : lerp(0.35, 1, this.health / 45);
    if (this.shiftT > 0) this.shiftT -= dt;

    let total = 0; this.grounded = 0; this.slip = 0;
    const k = (s.mass / 4) * (2 * Math.PI * s.freq) ** 2, stat = 9.81 / (2 * Math.PI * s.freq) ** 2, cd = 2 * s.damp * Math.sqrt(k * (s.mass / 4));
    const drivenWheels = s.drive === 'awd' ? 4 : 2, n = v3();
    const compL: number[] = [];
    for (const w of this.wheels) {
      const q = this.toWorld(w.lx, 0, w.lz);
      let gy = this.world.height(q.x, q.z);
      w.surf = this.world.terrain.surfaceAt(q.x, q.z);
      if (gy < -4) gy = -99;
      n.x = 0; n.y = 1; n.z = 0;
      if (gy > -50) this.world.terrain.normal(q.x, q.z, n);
      const ramp = this.phys.cast({ x: q.x, y: q.y + 0.9, z: q.z }, { x: 0, y: -1, z: 0 }, 1.6, G.RAMP | (bike ? 0 : G.STATIC), b);
      if (ramp && ramp.dist > 0.05 && ramp.normal.y > 0.7 && ramp.point.y > gy) { gy = ramp.point.y; n.x = ramp.normal.x; n.y = ramp.normal.y; n.z = ramp.normal.z; w.surf = Surf.Wood; }
      const comp = (gy - q.y) * Math.max(0.3, up.y) + stat;
      w.ground = comp > 0 && up.y > 0.25;
      if (!w.ground) { w.comp = damp(w.comp, -0.12, 14, dt); w.slip = 0; compL.push(0); continue; }
      this.grounded++;
      const rx = q.x - this.pos.x, ry = q.y - this.pos.y, rz = q.z - this.pos.z;
      const px = v.x + av.y * rz - av.z * ry, py = v.y + av.z * rx - av.x * rz, pz = v.z + av.x * ry - av.y * rx;
      const vn = px * n.x + py * n.y + pz * n.z;
      let N = k * Math.min(comp, 0.32) - cd * vn;
      if (comp > 0.2) N += k * 4 * (comp - 0.2);
      N = clamp(N, 0, s.mass * 9.81 * 2.4);
      w.comp = clamp(comp - stat, -0.12, 0.14); compL.push(comp);

      const st = w.front ? this.steerAngle : 0, cs = Math.cos(st), sn = Math.sin(st);
      // Wheel heading: chassis forward rotated toward chassis right by the steer angle, flattened to the contact plane.
      const rg = { x: up.y * fw.z - up.z * fw.y, y: up.z * fw.x - up.x * fw.z, z: up.x * fw.y - up.y * fw.x };
      let hx = fw.x * cs + rg.x * sn, hy = fw.y * cs + rg.y * sn, hz = fw.z * cs + rg.z * sn;
      const d = hx * n.x + hy * n.y + hz * n.z; hx -= n.x * d; hy -= n.y * d; hz -= n.z * d;
      const hl = Math.hypot(hx, hy, hz) || 1; hx /= hl; hy /= hl; hz /= hl;
      const lx = n.y * hz - n.z * hy, ly = n.z * hx - n.x * hz, lz = n.x * hy - n.y * hx;
      const vl = px * lx + py * ly + pz * lz, vf = px * hx + py * hy + pz * hz;
      let mu = (w.front ? s.grip : s.rearGrip) * (GRIP[w.surf] ?? 0.9) * lerp(1, 0.84, this.wet) * (this.blownTyres ? 0.62 : 1);
      if (this.health < 30) mu *= 0.88;

      let fx = 0;
      const isDriven = s.drive === 'awd' || (s.drive === 'rwd') === !w.front;
      if (isDriven && throttle > 0 && this.shiftT <= 0) {
        const lim = reverse ? 9 : s.top, over = Math.abs(this.fwdSpeed) > lim ? 0 : 1;
        fx += ((reverse ? -1 : 1) * throttle * engine * over * Math.min(s.force * 1.15, s.power / Math.max(4, sp))) / drivenWheels;
      }
      const brk = brake * s.brake * s.mass * (w.front ? 0.31 : 0.19) + (c.hand && driven && !w.front ? s.mass * 2.6 : 0);
      if (brk > 0) fx -= Math.sign(vf) * Math.min(brk, (Math.abs(vf) * s.mass) / 4 / dt);
      const cap = mu * N, capL = cap * 1.4; // extra longitudinal bite keeps launches and stops punchy
      fx = clamp(fx, -capL, capL);
      const a = Math.atan2(vl, Math.max(1.2, Math.abs(vf)));
      const hb = c.hand && driven && !w.front ? 0.42 : 1;
      const lat = Math.sin(1.38 * Math.atan(9.5 * Math.abs(a))) * cap * hb;
      const room = Math.sqrt(Math.max(0.16, 1 - (fx / (capL || 1)) ** 2 * (w.front ? 0.5 : 0.85)));
      const fl = -Math.sign(vl) * Math.min(lat * room, (Math.abs(vl) * s.mass) / 4 / dt * 0.72);
      w.slip = this.speed > 3 ? clamp01((Math.abs(a) - 0.17) * 3.2) + (c.hand && !w.front && this.speed > 5 ? 0.5 : 0) : throttle > 0.9 && isDriven && s.power > 2e5 && sp < 7 ? 0.7 : 0;
      this.slip = Math.max(this.slip, w.slip);
      const I = dt, up2 = Math.min(0.62, 0.5) * s.com; // tyre forces act part-way up to the centre of mass: less body roll, no trips
      b.applyImpulseAtPoint({ x: n.x * N * I, y: n.y * N * I, z: n.z * N * I }, q, true);
      b.applyImpulseAtPoint({ x: (hx * fx + lx * fl) * I, y: (hy * fx + ly * fl) * I, z: (hz * fx + lz * fl) * I }, { x: q.x, y: q.y + up2 + s.com * 0.25, z: q.z }, true);
      total += N;
    }
    // Anti-roll bars.
    if (!bike) for (const [l, r] of [[0, 1], [2, 3]] as const) {
      const diff = clamp((compL[l]! - compL[r]!) * k * 0.55, -s.mass * 3, s.mass * 3);
      if (this.wheels[l]!.ground && this.wheels[r]!.ground && Math.abs(diff) > 1) {
        const L = this.toWorld(this.wheels[l]!.lx, 0.3, this.wheels[l]!.lz), R = this.toWorld(this.wheels[r]!.lx, 0.3, this.wheels[r]!.lz);
        b.applyImpulseAtPoint({ x: up.x * diff * dt, y: up.y * diff * dt, z: up.z * diff * dt }, L, true); b.applyImpulseAtPoint({ x: -up.x * diff * dt, y: -up.y * diff * dt, z: -up.z * diff * dt }, R, true);
      }
    }
    void total;
    // Aerodynamic drag tuned so the drive force balances exactly at top speed.
    const dragK = Math.min(s.power / s.top ** 3, (s.force * 0.35) / s.top ** 2) * 0.72;
    b.applyImpulse({ x: -v.x * this.speed * dragK * dt - (this.grounded ? v.x * s.mass * 0.012 * dt : 0), y: 0, z: -v.z * this.speed * dragK * dt - (this.grounded ? v.z * s.mass * 0.012 * dt : 0) }, true);

    if (this.grounded >= 2) {
      this.airTime = 0;
      // Yaw stability: damp rotation the driver did not ask for.
      const w1 = b.angvel(), want = (this.fwdSpeed * Math.tan(this.steerIn * lock)) / s.wheelbase, yMax = Math.min(2.4, (latG * 1.1) / Math.max(3, sp)), err = w1.y - clamp(want, -yMax, yMax);
      const kY = (c.hand ? 0.3 : this.assist ? 5 : 1.5) * clamp01(this.speed / 6);
      b.setAngvel({ x: w1.x * (1 - 0.6 * dt), y: w1.y - err * Math.min(0.5, kY * dt), z: w1.z * (1 - 0.6 * dt) }, true);
    } else {
      this.airTime += dt;
      if (up.y > 0.2) { const w2 = b.angvel(); b.setAngvel({ x: w2.x * (1 - 1.6 * dt) - up.z * -0 + (up.z > 0 ? -1 : 1) * Math.min(1, Math.abs(up.z)) * 1.5 * dt, y: w2.y * (1 - 0.8 * dt), z: w2.z * (1 - 1.6 * dt) + (up.x > 0 ? 1 : -1) * Math.min(1, Math.abs(up.x)) * 1.5 * dt }, true); }
    }
    if (bike) this.balance(dt, up, n);
    else if (up.y < 0.35 && this.speed < 2.5) {
      this.flipT += dt;
      if (this.flipT > 1.6 && this.driver !== 'none') { const p = this.pos; this.flipT = 0; this.teleport(p.x, p.z, this.yaw, Math.max(p.y - s.com, this.world.height(p.x, p.z)) + 0.4); }
    } else this.flipT = 0;

    this.water(dt);
    this.drivetrain(dt, throttle, driven);
  }

  /** Motorcycles are kept upright by a servo; lean is derived from cornering and shown by the renderer. */
  private balance(dt: number, up: V3, n: V3): void {
    const tx = this.grounded ? n.x : 0, ty = this.grounded ? Math.max(0.5, n.y) : 1, tz = this.grounded ? n.z : 0;
    const l = Math.hypot(tx, ty, tz), cx = (up.y * tz - up.z * ty) / l, cz = (up.x * ty - up.y * tx) / l;
    const w = this.body.angvel(), g = this.grounded ? 14 : 4, r = Math.min(1, 12 * dt);
    this.body.setAngvel({ x: lerp(w.x, cx * g, r), y: w.y, z: lerp(w.z, cz * g, r) }, true);
  }

  private water(dt: number): void {
    const deep = WATER_Y - (this.pos.y - this.spec.com);
    if (deep > 0.35 && !this.world.terrain.isLand(this.pos.x, this.pos.z)) {
      this.flooded += dt;
      const m = this.spec.mass, lift = clamp01(deep / 1.4) * (this.flooded < 4 ? 1.02 : 0.8) * 9.81 * m;
      this.body.applyImpulse({ x: -this.vel.x * m * 1.4 * dt, y: (lift - this.vel.y * m * 2.5) * dt, z: -this.vel.z * m * 1.4 * dt }, true);
      const w = this.body.angvel(); this.body.setAngvel({ x: w.x * (1 - 2 * dt), y: w.y * (1 - 2 * dt), z: w.z * (1 - 2 * dt) }, true);
    } else this.flooded = Math.max(0, this.flooded - dt * 2);
  }

  private drivetrain(dt: number, throttle: number, on: boolean): void {
    const s = this.spec, sp = Math.abs(this.fwdSpeed), span = s.top / s.gears;
    const lo = (g: number): number => span * (g - 1) * (0.62 + 0.38 * (g / s.gears)), hi = (g: number): number => span * g * (0.72 + 0.28 * (g / s.gears));
    if (this.fwdSpeed < -0.5) this.gear = -1;
    else {
      if (this.gear < 1) this.gear = 1;
      if (this.gear < s.gears && sp > hi(this.gear) && this.grounded) { this.gear++; this.shiftT = 0.11; }
      else if (this.gear > 1 && sp < lo(this.gear) * 0.86) this.gear--;
    }
    const g = Math.max(1, this.gear), r = clamp01(sp / (hi(g) || 1));
    const target = on ? clamp(0.16 + 0.74 * r + throttle * (sp < 4 ? 0.32 : 0.1) + this.slip * 0.12 * throttle, 0.14, 1.05) : 0;
    this.rpm = damp(this.rpm, target, this.shiftT > 0 ? 14 : 9, dt);
  }
}
