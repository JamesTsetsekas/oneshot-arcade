/**
 * Arcade taxi on a Rapier rigid body. Four suspension rays carry the chassis; tyre behaviour is
 * an axle-level grip/drift model solved in the ground plane so handling stays predictable.
 */
import { approach, clamp, damp, dot3, len3, lerp, Quat, quatYaw, rot, V3, wrapAngle, yawOf } from "../core/math";
import type { GameEvent } from "../core/events";
import { crossV, normV } from "../world/geo";
import type { Surface } from "../world/city";
import { DT, G_RAY, G_TAXI, GRAVITY, PhysicsWorld, RAPIER } from "../sim/physics";
import { DriveInput } from "./input";
import { TaxiSpec } from "./taxis";

export interface SurfaceProps { grip: number; drag: number; top: number }
export const SURFACES: Record<Surface, SurfaceProps> = {
  asphalt: { grip: 1, drag: 0, top: 1 }, cobble: { grip: 0.92, drag: 0.2, top: 0.97 }, grass: { grip: 0.72, drag: 1.2, top: 0.84 },
  sand: { grip: 0.66, drag: 1.5, top: 0.84 }, metal: { grip: 0.86, drag: 0, top: 1 }, wood: { grip: 0.94, drag: 0.1, top: 1 }, shallow: { grip: 0.82, drag: 0.6, top: 0.95 },
};
export interface Assists { stability: boolean; steer: boolean; easyDrift: boolean }
export interface Wheel { x: number; z: number; comp: number; ground: boolean; spin: number; steer: number }

const TRAVEL = 0.42, REST = 0.17;

export class Vehicle {
  readonly body: RAPIER.RigidBody; readonly col: RAPIER.Collider;
  wheels: Wheel[] = [];
  pos: V3; rot: Quat; vel: V3 = { x: 0, y: 0, z: 0 }; ang: V3 = { x: 0, y: 0, z: 0 };
  fwd: V3 = { x: 0, y: 0, z: 1 }; up: V3 = { x: 0, y: 1, z: 0 }; yaw = 0;
  speed = 0; /** signed forward speed, m/s */
  steer = 0; grounded = 4; surface: Surface = "asphalt"; normal: V3 = { x: 0, y: 1, z: 0 };
  drift = { on: false, dir: 0, t: 0, metres: 0, peak: 0, hit: false, counter: 0 };
  slip = 0; /** signed angle between nose and travel */
  tailwind = 35; boosting = false; surge = 0; grip = 0; damage = 0; wallTime = 0;
  air = 0; private airFrom: V3 | null = null; private launchYaw = 0;
  private brakeRelease = 99; private lastBrake = 0; private lastThrottle = 0; private lastHand = false; private handBuf = 0; private brakeTap = 99; private brakeHeld = 0; private hitCd = 0;
  private expected: V3 = { x: 0, y: 0, z: 0 };
  stopAssist = 0; // extra braking inside pickup and arrival rings
  frozen = false;

  constructor(private pw: PhysicsWorld, readonly spec: TaxiSpec, at: V3, yaw: number, readonly assists: Assists) {
    const [hx, hy, hz] = spec.half, r = 0.14;
    this.body = pw.world.createRigidBody(RAPIER.RigidBodyDesc.dynamic().setTranslation(at.x, at.y + 0.75, at.z).setRotation(quatYaw(yaw)).setCcdEnabled(true).setLinearDamping(0).setAngularDamping(0.2).setCanSleep(false));
    const I = spec.mass * 0.9;
    this.col = pw.world.createCollider(RAPIER.ColliderDesc.roundCuboid(hx - r, hy - r, hz - r, r).setTranslation(0, 0.12, 0)
      .setMassProperties(spec.mass, { x: 0, y: -0.25, z: 0 }, { x: I * 1.5, y: I * 1.7, z: I * 0.7 }, { x: 0, y: 0, z: 0, w: 1 })
      .setCollisionGroups(G_TAXI).setFriction(0.04).setFrictionCombineRule(RAPIER.CoefficientCombineRule.Min).setRestitution(0.18), this.body);
    const wx = spec.track / 2, wz = spec.wheelbase / 2;
    for (const [x, z] of [[-wx, wz], [wx, wz], [-wx, -wz], [wx, -wz]]) this.wheels.push({ x, z, comp: REST, ground: true, spin: 0, steer: 0 });
    this.pos = { ...at }; this.rot = quatYaw(yaw); this.yaw = yaw;
    this.sync();
  }
  get kmh(): number { return Math.abs(this.speed) * 3.6; }
  get planar(): number { return Math.hypot(this.vel.x, this.vel.z); }

  place(at: V3, yaw: number, speed = 0): void {
    this.body.setTranslation({ x: at.x, y: at.y + 0.75, z: at.z }, true); this.body.setRotation(quatYaw(yaw), true);
    this.body.setLinvel({ x: Math.sin(yaw) * speed, y: 0, z: Math.cos(yaw) * speed }, true); this.body.setAngvel({ x: 0, y: 0, z: 0 }, true);
    this.drift.on = false; this.air = 0; this.airFrom = null; this.surge = 0; this.boosting = false; this.hitCd = 0.5; this.sync(); this.expected = { ...this.vel };
  }
  private sync(): void {
    const p = this.body.translation(), q = this.body.rotation(), v = this.body.linvel(), w = this.body.angvel();
    this.pos = { x: p.x, y: p.y, z: p.z }; this.rot = { x: q.x, y: q.y, z: q.z, w: q.w }; this.vel = { x: v.x, y: v.y, z: v.z }; this.ang = { x: w.x, y: w.y, z: w.z };
    this.fwd = rot(this.rot, { x: 0, y: 0, z: 1 }); this.up = rot(this.rot, { x: 0, y: 1, z: 0 }); this.yaw = yawOf(this.rot);
  }

  /** Forces for this tick. Call before world.step(). */
  pre(inp: DriveInput, emit: (e: GameEvent) => void): void {
    const S = this.spec, M = S.mass, { pos, up } = this;
    if (this.frozen) inp = { ...inp, throttle: 0, brake: 0, hand: true, boost: false };
    // -------- suspension
    const k = (M * GRAVITY) / 4 / REST, c = 2 * Math.sqrt((k * M) / 4) * 0.5, votes = new Map<Surface, number>();
    let n = { x: 0, y: 0, z: 0 }, g = 0, fx = 0, fy = 0, fz = 0;
    const down = { x: -up.x, y: -up.y, z: -up.z };
    for (const w of this.wheels) {
      const o = rot(this.rot, { x: w.x, y: 0.12, z: w.z }), P = { x: pos.x + o.x, y: pos.y + o.y, z: pos.z + o.z }, L = 0.12 + S.half[1] + TRAVEL - 0.02;
      const hit = this.pw.world.castRayAndGetNormal(new RAPIER.Ray(P, down), L, false, undefined, G_RAY);
      if (!hit || hit.normal.y < 0.25) { w.ground = false; w.comp = Math.max(0, w.comp - 4 * DT); continue; }
      const comp = L - hit.timeOfImpact, vP = { x: this.vel.x + this.ang.y * o.z - this.ang.z * o.y, y: this.vel.y + this.ang.z * o.x - this.ang.x * o.z, z: this.vel.z + this.ang.x * o.y - this.ang.y * o.x };
      const rel = dot3(vP, up), F = clamp(k * comp - c * rel * (rel > 0 ? 2.1 : 1), 0, k * TRAVEL * 2.2) * DT;
      w.comp = comp; w.ground = true; g++;
      n.x += hit.normal.x; n.y += hit.normal.y; n.z += hit.normal.z;
      const s = this.pw.surfaceOf.get(hit.collider.handle) ?? "asphalt"; votes.set(s, (votes.get(s) ?? 0) + 1);
      this.body.applyImpulseAtPoint({ x: up.x * F, y: up.y * F, z: up.z * F }, P, true);
      fx += up.x * F; fy += up.y * F; fz += up.z * F;
    }
    this.grounded = g;
    if (g) { n = normV(n); this.normal = n; let best = 0; for (const [s, q] of votes) if (q > best) { best = q; if (s !== this.surface) emit({ t: "surface", surface: s }); this.surface = s; } }
    const surf = SURFACES[this.surface];

    // -------- input edges: Surge Start, Snap Drift, Grip Turn
    const braking = inp.brake > 0.3, throttle = inp.throttle > 0.3;
    if (this.lastBrake > 0.3 && !braking) { this.brakeRelease = 0; if (this.brakeHeld < 0.4) this.brakeTap = 0; }
    if (braking) this.brakeHeld += DT; else this.brakeHeld = 0;
    if (throttle && this.lastThrottle <= 0.3) {
      if (this.brakeRelease <= 0.22 && this.kmh < 22 && g >= 3 && !this.frozen) { this.surge = 0.85; emit({ t: "surge" }); }
    }
    if (throttle && this.drift.on && this.brakeTap <= 0.45) { this.grip = 0.75; this.brakeTap = 99; emit({ t: "gripTurn" }); }
    this.brakeRelease += DT; this.brakeTap += DT; this.surge = Math.max(0, this.surge - DT); this.grip = Math.max(0, this.grip - DT); this.hitCd -= DT;
    this.steer = approach(this.steer, inp.steer, S.steerRate * DT * (Math.abs(inp.steer) < Math.abs(this.steer) ? 1.5 : 1));

    // -------- Tailwind
    const wantBoost = inp.boost && this.tailwind > 0 && !this.frozen;
    if (wantBoost && !this.boosting && this.tailwind >= 12) { this.boosting = true; emit({ t: "boostStart" }); }
    if (this.boosting) { this.tailwind = Math.max(0, this.tailwind - (100 / 2.2) * DT); if (!inp.boost || this.tailwind <= 0) { this.boosting = false; emit({ t: "boostEnd" }); } }

    const V = { ...this.vel }, yawRate = dot3(this.ang, up);
    let dv = { x: 0, y: 0, z: 0 }, yawTarget: number, yawK: number;
    if (g >= 2) {
      const F = normV({ x: this.fwd.x - n.x * dot3(this.fwd, n), y: this.fwd.y - n.y * dot3(this.fwd, n), z: this.fwd.z - n.z * dot3(this.fwd, n) }), R = crossV(n, F);
      let vF = dot3(V, F), vR = dot3(V, R);
      const vF0 = vF, vR0 = vR, sp = Math.hypot(vF, vR), traction = g / 4;
      this.slip = sp > 2.5 && vF > 0 ? Math.atan2(-vR, vF) : 0;
      // engine, brakes, drag
      const vmax = (S.topKmh / 3.6) * surf.top * (this.boosting ? 1.2 : 1), soft = 1 - this.damage * 0.08;
      let a = 0;
      if (inp.throttle > 0.02 && vF > -1) { const r = clamp(vF / vmax, 0, 1.4); a += inp.throttle * S.accel * soft * (1 - Math.pow(r, 1.7)); }
      else if (inp.throttle > 0.02) a += S.brake;
      if (inp.brake > 0.02) a -= vF > 0.8 ? inp.brake * S.brake * (this.drift.on ? 0.35 : 1) : inp.brake * S.accel * 0.75 * clamp(1 + vF / 11, 0, 1);
      if (this.boosting) a += S.boost * clamp(1.15 - vF / vmax, 0, 1);
      if (this.surge > 0) a += 15 * (this.surge / 0.85);
      if (inp.throttle < 0.05 && inp.brake < 0.05) a -= Math.sign(vF) * Math.min(Math.abs(vF) / DT, 1.7 + this.stopAssist * 5);
      if (inp.hand && !this.drift.on) a -= Math.sign(vF) * Math.min(Math.abs(vF) / DT, this.frozen ? 30 : 8);
      a -= vF * 0.012 * (1 + surf.drag * 2) + Math.sign(vF) * Math.min(Math.abs(vF) / DT, surf.drag);
      if (vF > vmax) a -= (vF - vmax) * 1.4;
      vF += a * DT * traction;
      if (inp.throttle < 0.05 && inp.brake < 0.05 && Math.abs(vF) < 0.35) vF = 0;

      // steering and drift
      const st = this.steer, D = this.drift, v = Math.abs(vF);
      // Snap Drift: the handbrake tap is buffered for 0.25 s so steer and tap can arrive in either order.
      this.handBuf = inp.hand && !this.lastHand ? 0.25 : Math.max(0, this.handBuf - DT);
      const wants = this.assists.easyDrift ? inp.hand : this.handBuf > 0;
      if (!D.on && wants && Math.abs(inp.steer) > 0.35 && Math.abs(st) > 0.25 && vF * 3.6 > 35) {
        this.handBuf = 0;
        this.drift = { on: true, dir: Math.sign(st), t: 0, metres: 0, peak: 0, hit: false, counter: 0 }; emit({ t: "driftStart" });
        this.body.setAngvel({ x: this.ang.x, y: this.ang.y + Math.sign(st), z: this.ang.z }, true); this.ang = { ...this.ang, y: this.ang.y + Math.sign(st) };
      }
      const E = this.drift;
      if (E.on) {
        const into = st * E.dir, gt = this.grip > 0 ? 1.4 : 1, ang = this.slip * E.dir;
        E.t += DT; E.metres += sp * DT; if (ang > E.peak) E.peak = ang;
        yawTarget = E.dir * S.driftYaw * clamp(0.42 + 0.62 * into, -0.35, 1.04) * gt * (0.75 + 0.25 * clamp(v / 18, 0, 1));
        const lim = 0.88; if (ang > lim) yawTarget *= clamp(1 - (ang - lim) * 5, 0, 1);
        yawK = 7;
        // travel direction chases the nose; most speed is carried through
        const beta = Math.atan2(vR, vF), turn = -Math.sin(beta) * S.driftBite * gt * lerp(1, surf.grip, 0.7) * DT * traction, nb = beta + turn, keep = Math.max(0, sp - (S.driftDrag + (inp.throttle > 0.3 ? 0 : 4)) * Math.abs(Math.sin(beta)) * DT);
        const push = vF - vF0; vF = Math.cos(nb) * keep + push; vR = Math.sin(nb) * keep;
        if (into < -0.45) E.counter += DT; else E.counter = 0;
        const settled = E.t > 0.35 && ang < 0.12 && !inp.hand;
        if (E.counter > 0.12 || settled || v * 3.6 < 20 || (E.t > 0.35 && ang < -0.1)) this.endDrift(emit);
      } else {
        const wmax = Math.min(v / S.radius, (S.grip * surf.grip) / Math.max(v, 1));
        yawTarget = st * wmax * Math.sign(vF || 1) * (inp.hand && v > 4 ? 1.25 : 1); yawK = 11;
        const kill = 1 - Math.exp(-(9.5 * surf.grip) * DT * traction), lim = 34 * surf.grip * DT;
        const d = clamp(-vR * kill, -lim, lim); vR += d;
        // carry some sideways energy forward so exits feel quick
        if (vF > 6) vF += Math.abs(d) * 0.3 * clamp(1 - vF / vmax, 0, 1);
      }
      // hills: cancel most of gravity's along-slope pull so climbs stay fun
      const gt2 = { x: n.x * n.y * GRAVITY, y: (n.y * n.y - 1) * GRAVITY, z: n.z * n.y * GRAVITY }, hold = Math.abs(vF) < 1 && inp.throttle < 0.05 ? 1 : 0.62;
      dv = { x: F.x * (vF - vF0) + R.x * (vR - vR0) - gt2.x * hold * DT, y: F.y * (vF - vF0) + R.y * (vR - vR0) - gt2.y * hold * DT, z: F.z * (vF - vF0) + R.z * (vR - vR0) - gt2.z * hold * DT };
      this.speed = vF;
      if (g >= 3 && this.air > 0) {
        const metres = this.airFrom ? Math.hypot(pos.x - this.airFrom.x, pos.z - this.airFrom.z) : 0;
        if (this.air > 0.28) emit({ t: "land", air: this.air, align: Math.abs(wrapAngle(Math.atan2(V.x, V.z) - this.yaw)), impact: Math.abs(V.y), metres });
        this.air = 0; this.airFrom = null;
      }
    } else {
      this.speed = dot3(V, this.fwd); this.slip = 0;
      if (g === 0) {
        if (this.air === 0) { this.airFrom = { ...pos }; this.launchYaw = this.yaw; emit({ t: "takeoff" }); }
        this.air += DT;
      }
      if (this.drift.on && this.air > 0.25) this.endDrift(emit);
      const turned = wrapAngle(this.yaw - this.launchYaw);
      yawTarget = this.steer * 1.5 * (Math.abs(turned) > 0.9 && Math.sign(turned) === Math.sign(this.steer) ? 0 : 1); yawK = 4;
      if (this.boosting) dv = { x: this.fwd.x * 6 * DT, y: 0, z: this.fwd.z * 6 * DT };
    }

    // -------- attitude: yaw control plus anti-roll and self-righting torque
    const dy = (yawTarget - yawRate) * (1 - Math.exp(-yawK * DT));
    const want = g >= 2 ? n : normV({ x: 0, y: 1, z: 0 });
    let ax = crossV(up, want);
    if (g < 2 && Math.hypot(V.x, V.z) > 6) { // in the air the nose follows the arc, with a little pilot bias
      const pitch = clamp(V.y / 30, -0.35, 0.3) + (inp.brake - inp.throttle) * 0.05 + 0.03, r = rot(quatYaw(this.yaw), { x: 1, y: 0, z: 0 }), cur = Math.asin(clamp(this.fwd.y, -1, 1)), q = (cur - pitch) * 1.0;
      ax = { x: ax.x * 0.4 + r.x * q, y: ax.y * 0.4, z: ax.z * 0.4 + r.z * q };
    }
    const right = g >= 2 ? 0.9 : up.y < 0.3 ? 9 : 3.2, dampRP = Math.exp(-(g >= 2 ? 4 : 3.5) * DT);
    const rp = { x: this.ang.x - up.x * yawRate, y: this.ang.y - up.y * yawRate, z: this.ang.z - up.z * yawRate };
    this.body.setAngvel({
      x: clamp(rp.x * dampRP + ax.x * right * DT * 10 + up.x * (yawRate + dy), -5, 5), y: clamp(rp.y * dampRP + ax.y * right * DT * 10 + up.y * (yawRate + dy), -4.5, 4.5), z: clamp(rp.z * dampRP + ax.z * right * DT * 10 + up.z * (yawRate + dy), -5, 5),
    }, true);
    this.body.applyImpulse({ x: dv.x * M, y: dv.y * M, z: dv.z * M }, true);
    this.expected = { x: V.x + dv.x + fx / M, y: V.y + dv.y + fy / M - GRAVITY * DT, z: V.z + dv.z + fz / M };
    this.lastBrake = inp.brake; this.lastThrottle = inp.throttle; this.lastHand = inp.hand;
    const steerVis = this.steer * clamp(0.62 - Math.abs(this.speed) * 0.009, 0.22, 0.62) - (this.drift.on ? this.slip * 0.9 : 0);
    for (const w of this.wheels) { w.spin += (this.speed / S.wheelR) * DT * (this.surge > 0 ? 2 : 1); w.steer = w.z > 0 ? damp(w.steer, clamp(steerVis, -0.7, 0.7), 18, DT) : 0; }
  }
  private endDrift(emit: (e: GameEvent) => void): void {
    const D = this.drift; if (!D.on) return;
    D.on = false; emit({ t: "driftEnd", clean: !D.hit, seconds: D.t, metres: D.metres, angle: D.peak });
  }

  /** Read back the solved state and classify impacts. Call after world.step(). */
  post(trafficHit: (h: number) => { mass: number } | null, emit: (e: GameEvent) => void): void {
    this.sync();
    const E = this.expected, d = { x: this.vel.x - E.x, y: this.vel.y - E.y, z: this.vel.z - E.z };
    const impact = Math.hypot(d.x, d.z);
    let what: "solid" | "traffic" | null = null, wn: V3 | null = null;
    if (impact > 0.25) this.pw.world.contactPairsWith(this.col, (o) => {
      const tr = trafficHit(o.handle);
      this.pw.world.contactPair(this.col, o, (m) => { if (m.numContacts() > 0) { const q = m.normal(); if (Math.abs(q.y) < 0.6) { wn = { x: q.x, y: 0, z: q.z }; if (tr) what = "traffic"; else if (!what) what = "solid"; } } });
    });
    if (what) {
      this.wallTime = 0.2;
      // Glancing walls: turn the nose along the travel direction rather than grinding to a halt.
      if (what === "solid" && this.planar > 4 && wn) { const off = wrapAngle(Math.atan2(this.vel.x, this.vel.z) - this.yaw); if (Math.abs(off) < 1.2) { const w = this.body.angvel(); this.body.setAngvel({ x: w.x * 0.5, y: clamp(off * 7, -2.6, 2.6), z: w.z * 0.5 }, true); } }
      if (impact > 2.2 && this.hitCd <= 0) {
        this.hitCd = 0.3; const hard = impact > 11;
        this.damage = clamp(this.damage + impact * 0.012, 0, 1); this.drift.hit = true;
        if (hard) this.endDrift(emit);
        emit({ t: "collision", impact, hard, with: what, x: this.pos.x, y: this.pos.y, z: this.pos.z });
      }
    }
    this.wallTime = Math.max(0, this.wallTime - DT);
    if (len3(this.vel) > 85) this.body.setLinvel({ x: this.vel.x * 0.9, y: this.vel.y * 0.9, z: this.vel.z * 0.9 }, true);
  }
}
