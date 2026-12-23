export const TAU = Math.PI * 2;
export const clamp = (v: number, lo: number, hi: number) => (v < lo ? lo : v > hi ? hi : v);
export const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
export const smooth = (t: number) => { t = clamp(t, 0, 1); return t * t * (3 - 2 * t); };
export const smoothstep = (a: number, b: number, v: number) => smooth((v - a) / (b - a));
export const hypot = (x: number, z: number) => Math.sqrt(x * x + z * z);
export const dist = (ax: number, az: number, bx: number, bz: number) => hypot(ax - bx, az - bz);
/** Facing convention: angle a points along (sin a, cos a). */
export const angleTo = (ax: number, az: number, bx: number, bz: number) => Math.atan2(bx - ax, bz - az);
export function wrapAngle(a: number) {
  while (a > Math.PI) a -= TAU;
  while (a < -Math.PI) a += TAU;
  return a;
}
export const angleDiff = (a: number, b: number) => wrapAngle(b - a);
export const lerpAngle = (a: number, b: number, t: number) => a + angleDiff(a, b) * t;
export function turnToward(a: number, b: number, maxStep: number) {
  const d = angleDiff(a, b);
  return Math.abs(d) <= maxStep ? wrapAngle(b) : wrapAngle(a + Math.sign(d) * maxStep);
}
/** Distance from point to segment, and the parametric position. */
export function segDist(px: number, pz: number, ax: number, az: number, bx: number, bz: number): [number, number] {
  const dx = bx - ax, dz = bz - az;
  const l2 = dx * dx + dz * dz;
  const t = l2 < 1e-9 ? 0 : clamp(((px - ax) * dx + (pz - az) * dz) / l2, 0, 1);
  return [hypot(px - ax - dx * t, pz - az - dz * t), t];
}
/** Cheap deterministic value noise for terrain and texture variation. */
function h2(x: number, y: number, s: number) {
  let h = Math.imul(x, 374761393) ^ Math.imul(y, 668265263) ^ Math.imul(s, 1274126177);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}
export function valueNoise(x: number, y: number, seed = 0) {
  const xi = Math.floor(x), yi = Math.floor(y);
  const u = smooth(x - xi), v = smooth(y - yi);
  return lerp(lerp(h2(xi, yi, seed), h2(xi + 1, yi, seed), u), lerp(h2(xi, yi + 1, seed), h2(xi + 1, yi + 1, seed), u), v);
}
export function fbm(x: number, y: number, seed = 0, oct = 4) {
  let a = 0.5, s = 0, n = 0;
  for (let i = 0; i < oct; i++) { s += a * valueNoise(x, y, seed + i * 17); n += a; a *= 0.5; x *= 2.03; y *= 2.03; }
  return s / n;
}
