/** Column-major 4x4 helpers (GL layout, +z forward, yaw clockwise). */
export type M4 = Float32Array;
export const mat = (): M4 => { const m = new Float32Array(16); m[0] = m[5] = m[10] = m[15] = 1; return m; };
/** rotation = yaw * pitch(up +) * roll(clockwise from behind +) then translation */
export function trs(o: M4, x: number, y: number, z: number, yaw = 0, pitch = 0, roll = 0, s = 1): M4 {
  const sy = Math.sin(yaw), cy = Math.cos(yaw), sp = Math.sin(pitch), cp = Math.cos(pitch), sr = Math.sin(roll), cr = Math.cos(roll);
  const Xx = cy, Xz = -sy, Yx = -sy * sp, Yy = cp, Yz = -cy * sp;
  o[0] = (Xx * cr - Yx * sr) * s; o[1] = -Yy * sr * s; o[2] = (Xz * cr - Yz * sr) * s; o[3] = 0;
  o[4] = (Xx * sr + Yx * cr) * s; o[5] = Yy * cr * s; o[6] = (Xz * sr + Yz * cr) * s; o[7] = 0;
  o[8] = sy * cp * s; o[9] = sp * s; o[10] = cy * cp * s; o[11] = 0; o[12] = x; o[13] = y; o[14] = z; o[15] = 1; return o;
}
export function mul(o: M4, a: M4, b: M4): M4 {
  for (let c = 0; c < 4; c++) { const x = b[c * 4], y = b[c * 4 + 1], z = b[c * 4 + 2], w = b[c * 4 + 3]; for (let r = 0; r < 4; r++) T[c * 4 + r] = a[r] * x + a[4 + r] * y + a[8 + r] * z + a[12 + r] * w; }
  o.set(T); return o;
}
const T = new Float32Array(16);
export const point = (m: M4, x: number, y: number, z: number) => ({ x: m[0] * x + m[4] * y + m[8] * z + m[12], y: m[1] * x + m[5] * y + m[9] * z + m[13], z: m[2] * x + m[6] * y + m[10] * z + m[14] });
