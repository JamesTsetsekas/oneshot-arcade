import RAPIER from "@dimforge/rapier3d-compat";
import { quatYawPitch } from "../core/math";
import type { City, Surface } from "../world/city";

export const DT = 1 / 60;
export const GRAVITY = 21; // arcade gravity: jumps read big but resolve fast
const W = 1, TAXI = 2, TRAFFIC = 4;
const groups = (member: number, filter: number): number => ((member << 16) | filter) >>> 0;
export const G_WORLD = groups(W, 0xffff), G_TAXI = groups(TAXI, W | TRAFFIC), G_RAY = groups(TAXI, W);
export const G_LANE = groups(TRAFFIC, TAXI), G_KNOCKED = groups(TRAFFIC, W | TAXI | TRAFFIC);

let ready: Promise<void> | null = null;
export const initPhysics = (): Promise<void> => (ready ??= RAPIER.init());

export interface PhysicsWorld { world: RAPIER.World; surfaceOf: Map<number, Surface> }
export function buildPhysics(city: City): PhysicsWorld {
  const world = new RAPIER.World({ x: 0, y: -GRAVITY, z: 0 });
  world.timestep = DT;
  const surfaceOf = new Map<number, Surface>();
  const fixed = (d: RAPIER.ColliderDesc): RAPIER.Collider => world.createCollider(d.setCollisionGroups(G_WORLD).setFriction(0.3).setFrictionCombineRule(RAPIER.CoefficientCombineRule.Min).setRestitution(0.1));
  for (const [s, t] of city.phys) { const c = fixed(RAPIER.ColliderDesc.trimesh(new Float32Array(t.v), new Uint32Array(t.i))); surfaceOf.set(c.handle, s); }
  fixed(RAPIER.ColliderDesc.trimesh(new Float32Array(city.walls.v), new Uint32Array(city.walls.i)));
  for (const b of city.boxes) fixed(RAPIER.ColliderDesc.cuboid(b.hx, b.hy, b.hz).setTranslation(b.x, b.y, b.z).setRotation(quatYawPitch(b.yaw, b.pitch)));
  for (const h of city.hulls) { const d = RAPIER.ColliderDesc.convexHull(new Float32Array(h)); if (d) fixed(d); }
  return { world, surfaceOf };
}
export { RAPIER };
