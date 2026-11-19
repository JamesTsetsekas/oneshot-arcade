export const TAU = Math.PI * 2;
export function random(seed) {
  return () => {
    seed = (Math.imul(1664525, seed) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
}
export const sites = [
  { x: 0, z: -22, name: "WIND ABBEY" },
  { x: -58, z: 23, name: "OCHRE STEPS" },
  { x: 57, z: 30, name: "KITE PORT" },
  { x: 38, z: -69, name: "RELAY RISE" },
];
export const height = (x, z) =>
  1.8 * Math.sin(x * 0.036 + z * 0.015) +
  1.4 * Math.cos(z * 0.063) +
  0.65 * Math.sin(x * 0.097 - z * 0.062) +
  0.7 * Math.cos(x * 0.04 + z * 0.08);
export const caches = [
  [0, 48],
  [-8, 58],
  [12, 34],
  [-21, 19],
  [17, 0],
  [-46, 28],
  [-64, 9],
  [52, 31],
  [40, -55],
  [18, -34],
  [-11, -49],
  [62, -6],
  [-46, -30],
  [5, 75],
];
export const obstacles = [];
export const houses = [
  [-24, -21, 8, 11, 6],
  [-15, -36, 8, 8, 7],
  [18, -24, 9, 10, 7],
  [30, -34, 10, 8, 5],
  [-49, 22, 7, 8, 5],
  [-58, 11, 8, 7, 6],
  [-66, 29, 6, 8, 4],
  [53, 18, 8, 10, 6],
  [64, 28, 7, 9, 5],
  [42, -68, 9, 8, 5],
  [30, -73, 7, 6, 4],
  [12, -48, 6, 9, 7],
];
for (const [x, z, w, d] of houses)
  obstacles.push({ x, z, w: w / 2, d: d / 2, h: 6 });
export const towers = [
  [-8, -24, 16],
  [8, -24, 21],
  [0, -42, 31],
  [-34, 28, 10],
  [72, 14, 13],
  [-50, -53, 12],
  [34, -61, 15],
];
for (const [x, z, h] of towers) obstacles.push({ x, z, w: 2.7, d: 2.7, h });
export const trees = [],
  rocks = [];
const rng = random(91);
for (let i = 0; i < 290; i++) {
  let x = rng() * 230 - 115,
    z = rng() * 230 - 115;
  if (
    Math.hypot(x, z) > 113 ||
    obstacles.some(
      (o) => Math.abs(o.x - x) < o.w + 4 && Math.abs(o.z - z) < o.d + 4,
    ) ||
    (Math.abs(x) < 18 && z > 9 && z < 72) ||
    Math.hypot(x, z + 25) < 28
  )
    continue;
  trees.push([x, z, 2 + rng() * 4, rng()]);
}
for (let i = 0; i < 88; i++) {
  let x = rng() * 210 - 105,
    z = rng() * 210 - 105,
    s = 0.8 + rng() * 2;
  if (
    Math.hypot(x, z) > 104 ||
    (Math.abs(x) < 13 && z > 30) ||
    obstacles.some(
      (o) => Math.abs(o.x - x) < o.w + 2 && Math.abs(o.z - z) < o.d + 2,
    )
  )
    continue;
  rocks.push([x, z, s]);
  obstacles.push({ x, z, w: s * 0.65, d: s * 0.65, h: s * 0.9 });
}
export function clear(x, z, pad = 0.45) {
  return !obstacles.some(
    (o) => Math.abs(o.x - x) < o.w + pad && Math.abs(o.z - z) < o.d + pad,
  );
}
export function blocked(a, b) {
  let dx = b.x - a.x,
    dz = b.z - a.z;
  for (const o of obstacles) {
    let t1 = (o.x - o.w - a.x) / (dx || 0.000001),
      t2 = (o.x + o.w - a.x) / (dx || 0.000001),
      t3 = (o.z - o.d - a.z) / (dz || 0.000001),
      t4 = (o.z + o.d - a.z) / (dz || 0.000001);
    if (
      Math.max(0.01, Math.min(t1, t2), Math.min(t3, t4)) <
        Math.min(0.99, Math.max(t1, t2), Math.max(t3, t4)) &&
      o.h > 1.1
    )
      return true;
  }
  return false;
}
