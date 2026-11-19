import { X_ROADS, Z_ROADS, random, type Point } from './world.ts';

type LanePoint = Point & { heading: number };
type Loop = { corners: Point[]; lengths: number[]; total: number };
export type Traffic = LanePoint & {
  id: number; loop: Loop; offset: number; speed: number; pace: number; shade: number;
  cooldown: number; shoveX: number; shoveZ: number; relativeZ: number; gap: number;
};

const rings: Loop[] = [];
for (const [i, j, k, l] of [[0, 4, 0, 5], [1, 3, 1, 4], [0, 2, 1, 3], [2, 4, 2, 5], [1, 4, 0, 2], [0, 3, 3, 5]]) {
  for (const clockwise of [true, false]) {
    const s = clockwise ? 3.8 : -3.8;
    const a = X_ROADS[i] + s, b = X_ROADS[j] - s;
    const c = Z_ROADS[k] + s, d = Z_ROADS[l] - s;
    const corners = [{ x: a, z: c }, { x: a, z: d }, { x: b, z: d }, { x: b, z: c }];
    if (!clockwise) corners.reverse();
    const lengths = corners.map((p, n) => Math.hypot(p.x - corners[(n + 1) % 4].x, p.z - corners[(n + 1) % 4].z));
    rings.push({ corners, lengths, total: lengths.reduce((a, b) => a + b, 0) });
  }
}
function sample(loop: Loop, offset: number): LanePoint {
  let i = 0;
  while (offset >= loop.lengths[i] && i < 3) offset -= loop.lengths[i++];
  const p = loop.corners[i], q = loop.corners[(i + 1) % 4];
  const t = offset / loop.lengths[i];
  return { x: p.x + (q.x - p.x) * t, z: p.z + (q.z - p.z) * t, heading: Math.atan2(q.x - p.x, q.z - p.z) };
}
export function createTraffic(seed: number, density: number): Traffic[] {
  const rand = random(seed);
  return Array.from({ length: density }, (_, id) => {
    const loop = rings[id % rings.length];
    let offset = loop.total * ((0.13 + (Math.floor(id / rings.length) + rand() * 0.65) / 4) % 1);
    let pose = sample(loop, offset);
    if (pose.x < -117 && pose.z > -55 && pose.z < 45 && pose.heading === 0) {
      offset = (offset + 100) % loop.total;
      pose = sample(loop, offset);
    }
    const pace = 9 + rand() * 7;
    return { id, loop, offset, pace, speed: pace, shade: id % 8, ...pose,
      cooldown: 0, shoveX: 0, shoveZ: 0, relativeZ: 0, gap: Infinity };
  });
}
export function advanceTraffic(cars: Traffic[], taxi: Point, dt: number) {
  for (const car of cars) {
    const pose = sample(car.loop, car.offset);
    const sx = Math.sin(pose.heading), sz = Math.cos(pose.heading);
    let target = car.pace;
    const consider = (other: Point) => {
      const x = other.x - pose.x, z = other.z - pose.z;
      const ahead = x * sx + z * sz;
      if (ahead > 0 && ahead < 12 && Math.abs(x * sz - z * sx) < 2.8) {
        target = Math.min(target, Math.max(0, (ahead - 4.2) * 2.1));
      }
    };
    consider(taxi);
    for (const other of cars) if (other !== car) consider(other);
    car.speed += Math.max(-24 * dt, Math.min(11 * dt, target - car.speed));
    car.offset = (car.offset + car.speed * dt) % car.loop.total;
    const next = sample(car.loop, car.offset);
    const turn = Math.atan2(Math.sin(next.heading - car.heading), Math.cos(next.heading - car.heading));
    car.heading += turn * Math.min(1, dt * 8);
    car.shoveX *= Math.exp(-2.6 * dt);
    car.shoveZ *= Math.exp(-2.6 * dt);
    car.x = next.x + car.shoveX;
    car.z = next.z + car.shoveZ;
    car.cooldown = Math.max(0, car.cooldown - dt);
  }
}
