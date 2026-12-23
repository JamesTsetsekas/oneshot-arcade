import RAPIER from '@dimforge/rapier3d-compat';
import { type V3, quatFromYPR, quatFromYaw, toLocal } from '../core/math';
import { HALF_EXTENT } from '../world/layout';
import { PROP_SHAPE, type Prop } from '../world/props';
import type { ColliderBox, Material, World } from '../world/world';

export const G = { STATIC: 1, GROUND: 2, VEHICLE: 4, PROP: 8, RAMP: 16, RAIL: 32 } as const;
export const groups = (member: number, filter: number): number => ((member << 16) | filter) >>> 0;
const ALL = 0xffff;
export const FIXED_DT = 1 / 60;

export interface RayHit { dist: number; point: V3; normal: V3; kind: 'static' | 'ground' | 'vehicle' | 'prop'; mat: Material; vehicleId: number }
export interface LooseProp { prop: Prop; body: RAPIER.RigidBody | null; x: number; y: number; z: number; q: { x: number; y: number; z: number; w: number }; moved: boolean }

/** Static box lookup for character movement: cheap, allocation-free and independent of Rapier's query pipeline. */
export class BoxHash {
  private static readonly S = 8;
  private map = new Map<number, ColliderBox[]>();
  constructor(boxes: readonly ColliderBox[]) {
    for (const b of boxes) {
      const r = Math.hypot(b.hw, b.hd) + 0.6;
      for (let i = Math.floor((b.x - r) / 8); i <= Math.floor((b.x + r) / 8); i++) for (let j = Math.floor((b.z - r) / 8); j <= Math.floor((b.z + r) / 8); j++) {
        const k = (i + 500) * 1000 + j + 500;
        let l = this.map.get(k);
        if (!l) this.map.set(k, (l = []));
        l.push(b);
      }
    }
  }
  at(x: number, z: number): readonly ColliderBox[] { return this.map.get((Math.floor(x / BoxHash.S) + 500) * 1000 + Math.floor(z / BoxHash.S) + 500) ?? EMPTY; }
}
const EMPTY: ColliderBox[] = [];

export class Physics {
  readonly world: RAPIER.World;
  readonly boxes: BoxHash;
  readonly loose: LooseProp[] = [];
  private byHandle = new Map<number, { kind: RayHit['kind']; mat: Material; vehicleId: number }>();
  private ray = new RAPIER.Ray({ x: 0, y: 0, z: 0 }, { x: 0, y: 0, z: 1 });
  private ball = new RAPIER.Ball(0.22);

  static async init(): Promise<void> { await RAPIER.init(); }

  constructor(private w: World) {
    this.world = new RAPIER.World({ x: 0, y: -9.81, z: 0 });
    this.world.timestep = FIXED_DT;
    this.boxes = new BoxHash(w.colliders);
    for (const c of w.colliders) {
      const m = c.kind === 'ramp' ? G.RAMP : c.kind === 'rail' ? G.RAIL : G.STATIC;
      const col = this.world.createCollider(RAPIER.ColliderDesc.cuboid(c.hw, c.hh, c.hd).setTranslation(c.x, c.y, c.z)
        .setRotation(c.pitch ? quatFromYPR(c.yaw, c.pitch, 0) : quatFromYaw(c.yaw)).setFriction(0.35).setRestitution(0.15)
        .setCollisionGroups(groups(m, c.kind === 'ramp' ? G.PROP : G.VEHICLE | G.PROP)));
      this.byHandle.set(col.handle, { kind: 'static', mat: c.mat, vehicleId: -1 });
    }
    this.addGround();
    for (const p of w.props) if (PROP_SHAPE[p.type]?.loose) this.loose.push({ prop: p, body: null, x: p.x, y: p.y, z: p.z, q: quatFromYaw(p.yaw), moved: false });
  }

  /** Coarse safety ground for chassis, wrecks and loose props. Tyres and feet use the analytic terrain instead. */
  private addGround(): void {
    const n = 320, size = HALF_EXTENT * 2, step = size / n, t = this.w.terrain, h = new Float32Array((n + 1) * (n + 1));
    for (let c = 0; c <= n; c++) for (let r = 0; r <= n; r++) {
      const x = -HALF_EXTENT + c * step, z = -HALF_EXTENT + r * step;
      const wet = !t.isLand(x, z) || !t.isLand(x + step, z) || !t.isLand(x - step, z) || !t.isLand(x, z + step) || !t.isLand(x, z - step);
      h[c * (n + 1) + r] = wet ? -6 : t.height(x, z) - 0.02;
    }
    const col = this.world.createCollider(RAPIER.ColliderDesc.heightfield(n, n, h, { x: size, y: 1, z: size }).setFriction(0.7).setCollisionGroups(groups(G.GROUND, G.VEHICLE | G.PROP)));
    this.byHandle.set(col.handle, { kind: 'ground', mat: 'stone', vehicleId: -1 });
  }

  tag(handle: number, vehicleId: number): void { this.byHandle.set(handle, { kind: 'vehicle', mat: 'metal', vehicleId }); }
  untag(handle: number): void { this.byHandle.delete(handle); }

  cast(o: V3, d: V3, max: number, mask: number = G.STATIC | G.GROUND | G.VEHICLE | G.PROP, ignore?: RAPIER.RigidBody): RayHit | null {
    this.ray.origin = o; this.ray.dir = d;
    const h = this.world.castRayAndGetNormal(this.ray, max, true, undefined, groups(ALL, mask), undefined, ignore);
    if (!h) return null;
    const meta = this.byHandle.get(h.collider.handle) ?? { kind: 'prop' as const, mat: 'wood' as const, vehicleId: -1 };
    return { dist: h.timeOfImpact, point: { x: o.x + d.x * h.timeOfImpact, y: o.y + d.y * h.timeOfImpact, z: o.z + d.z * h.timeOfImpact }, normal: h.normal, ...meta };
  }
  /** Line of sight between two points; rails and small props do not block it. */
  los(a: V3, b: V3, ignore?: RAPIER.RigidBody, mask: number = G.STATIC | G.GROUND): boolean {
    const dx = b.x - a.x, dy = b.y - a.y, dz = b.z - a.z, l = Math.hypot(dx, dy, dz);
    if (l < 0.05) return true;
    this.ray.origin = a; this.ray.dir = { x: dx / l, y: dy / l, z: dz / l };
    return !this.world.castRay(this.ray, l, true, undefined, groups(ALL, mask), undefined, ignore);
  }
  /** Sphere cast used by the camera boom. */
  boom(o: V3, d: V3, max: number, ignore?: RAPIER.RigidBody): number {
    const h = this.world.castShape(o, { x: 0, y: 0, z: 0, w: 1 }, d, this.ball, 0, max, false, undefined, groups(ALL, G.STATIC | G.GROUND), undefined, ignore);
    return h ? h.time_of_impact : max;
  }

  /** Loose props only cost a rigid body while the player is close. */
  updateLoose(px: number, pz: number): void {
    for (const l of this.loose) {
      const d = Math.hypot(l.x - px, l.z - pz);
      if (!l.body && d < 45) {
        const s = PROP_SHAPE[l.prop.type]!;
        l.body = this.world.createRigidBody(RAPIER.RigidBodyDesc.dynamic().setTranslation(l.x, l.y + s.hh, l.z).setRotation(l.q).setCanSleep(true).setAngularDamping(0.8).setLinearDamping(0.15).setSleeping(true));
        this.world.createCollider(RAPIER.ColliderDesc.cuboid(s.hw, s.hh, s.hd).setMass(s.loose!).setFriction(0.6).setRestitution(0.2).setCollisionGroups(groups(G.PROP, ALL)), l.body);
      } else if (l.body && d > 70) {
        this.world.removeRigidBody(l.body); l.body = null;
        if (d > 160) { l.x = l.prop.x; l.y = l.prop.y; l.z = l.prop.z; l.q = quatFromYaw(l.prop.yaw); l.moved = false; }
      } else if (!l.body && l.moved && d > 160) { l.x = l.prop.x; l.y = l.prop.y; l.z = l.prop.z; l.q = quatFromYaw(l.prop.yaw); l.moved = false; }
      if (l.body && !l.body.isSleeping()) {
        const t = l.body.translation(), q = l.body.rotation(), hh = PROP_SHAPE[l.prop.type]!.hh;
        // Store the base centre so un-knocked props line up with their static pose.
        const uy = 1 - 2 * (q.x * q.x + q.z * q.z), ux = 2 * (q.x * q.y - q.w * q.z), uz = 2 * (q.y * q.z + q.w * q.x);
        l.x = t.x - ux * hh; l.y = t.y - uy * hh; l.z = t.z - uz * hh; l.q = { x: q.x, y: q.y, z: q.z, w: q.w }; l.moved = true;
        if (t.y < -8) { this.world.removeRigidBody(l.body); l.body = null; l.y = -20; }
      }
    }
  }
  nudge(x: number, z: number, vx: number, vz: number): void {
    for (const l of this.loose) {
      if (!l.body || Math.abs(l.x - x) > 0.9 || Math.abs(l.z - z) > 0.9) continue;
      const d = Math.hypot(l.x - x, l.z - z) || 1, m = l.body.mass();
      if (d < 0.75) l.body.applyImpulse({ x: ((l.x - x) / d) * m * 0.35 + vx * m * 0.06, y: 0, z: ((l.z - z) / d) * m * 0.35 + vz * m * 0.06 }, true);
    }
  }
  step(): void { this.world.step(); }
}

/** Highest walkable surface under (x,z) at or below y + step. */
export function floorAt(w: World, boxes: BoxHash, x: number, y: number, z: number, step = 0.38): number {
  let f = w.terrain.height(x, z);
  if (f < -5) { const e = w.terrain.isLand(x, z); if (e) f = 0; }
  for (const b of boxes.at(x, z)) {
    const l = toLocal(b, x, z);
    if (Math.abs(l.x) > b.hw + 0.12 || Math.abs(l.z) > b.hd + 0.12) continue;
    const top = b.kind === 'ramp' ? b.y + b.hh - Math.tan(b.pitch ?? 0) * l.z : b.y + b.hh;
    if (top <= y + step && top > f) f = top;
  }
  return f;
}
