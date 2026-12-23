import { buildGlassRavine, F_BLOCK, F_BRIDGE, F_CHASM, F_RAMP, LEVEL_H, MAP, type MapDef } from '../world/glassRavine';
import { fbm, vnoise } from './noise';

export const map: MapDef = buildGlassRavine();
export const CHASM_Y = -11;

/** Elevation used for drawing: bridges are open underneath, so their cells count as chasm. */
const visual = new Float32Array(MAP * MAP);
for (let k = 0; k < MAP * MAP; k++) visual[k] = map.flags[k] & (F_BRIDGE | F_CHASM) ? CHASM_Y / LEVEL_H : map.level[k];
// Bridge abutments keep solid ground at both ends.
for (let j = 0; j < MAP; j++) for (let i = 0; i < MAP; i++) {
  const k = j * MAP + i;
  if (map.flags[k] & F_BRIDGE && Math.abs(j - i) * Math.SQRT1_2 > 8.6) visual[k] = map.level[k];
}

const cell = (a: Float32Array, i: number, j: number) => a[Math.max(0, Math.min(MAP - 1, j)) * MAP + Math.max(0, Math.min(MAP - 1, i))];
export const flagAt = (x: number, z: number): number => map.flags[Math.max(0, Math.min(MAP - 1, Math.floor(z))) * MAP + Math.max(0, Math.min(MAP - 1, Math.floor(x)))];

function bilinear(a: Float32Array, x: number, z: number): number {
  const fx = x - 0.5;
  const fz = z - 0.5;
  const i = Math.floor(fx);
  const j = Math.floor(fz);
  const u = fx - i;
  const v = fz - j;
  const p = cell(a, i, j);
  const q = cell(a, i + 1, j);
  const r = cell(a, i, j + 1);
  const s = cell(a, i + 1, j + 1);
  return p + (q - p) * u + (r - p) * v + (p - q - r + s) * u * v;
}

/** Height of the rendered terrain surface. */
export function terrainHeight(x: number, z: number): number {
  if (x < 0 || z < 0 || x > MAP || z > MAP) {
    // Beyond the rim the massif falls away into the mist.
    const cx = Math.max(0, Math.min(MAP, x));
    const cz = Math.max(0, Math.min(MAP, z));
    const out = Math.hypot(x - cx, z - cz);
    const top = terrainHeight(Math.max(0.01, Math.min(MAP - 0.01, cx)), Math.max(0.01, Math.min(MAP - 0.01, cz)));
    return top - out * (0.35 + 1.1 * vnoise(x * 0.13, z * 0.13, 4096, 3)) - Math.max(0, out - 6) * 0.9 + 2.5 * vnoise(x * 0.3, z * 0.3, 4096, 9) - 1.2;
  }
  const f = flagAt(x, z);
  let wx = x;
  let wz = z;
  if (!(f & F_RAMP)) {
    // Domain warp roughens cliff lines without moving any walkable edge by more than a cell.
    wx += (vnoise(x * 0.55, z * 0.55, 4096, 21) - 0.5) * 1.5 + (vnoise(x * 1.7, z * 1.7, 4096, 23) - 0.5) * 0.6;
    wz += (vnoise(x * 0.55, z * 0.55, 4096, 22) - 0.5) * 1.5 + (vnoise(x * 1.7, z * 1.7, 4096, 24) - 0.5) * 0.6;
  }
  let h = bilinear(visual, wx, wz) * LEVEL_H;
  h += (fbm(x * 0.18, z * 0.18, 4096, 3, 31) - 0.5) * 0.35;
  if (f & F_BLOCK) h += (vnoise(x * 0.8, z * 0.8, 4096, 41) - 0.5) * 0.9;
  return h;
}

/** Height units stand on, including bridge decks. Cached because it is sampled per entity per frame. */
const GS = MAP * 2;
const ground = new Float32Array((GS + 1) * (GS + 1));
for (let j = 0; j <= GS; j++) for (let i = 0; i <= GS; i++) {
  const x = Math.min(MAP - 0.01, i / 2);
  const z = Math.min(MAP - 0.01, j / 2);
  ground[j * (GS + 1) + i] = flagAt(x, z) & F_BRIDGE ? LEVEL_H + 0.12 : terrainHeight(x, z);
}
export function groundAt(x: number, z: number): number {
  const fx = Math.max(0, Math.min(GS - 0.001, x * 2));
  const fz = Math.max(0, Math.min(GS - 0.001, z * 2));
  const i = Math.floor(fx);
  const j = Math.floor(fz);
  const u = fx - i;
  const v = fz - j;
  const k = j * (GS + 1) + i;
  const p = ground[k];
  const q = ground[k + 1];
  const r = ground[k + GS + 1];
  const s = ground[k + GS + 2];
  return p + (q - p) * u + (r - p) * v + (p - q - r + s) * u * v;
}
/** Smooth reference height for hovering units and the camera, ignoring chasms. */
export function softGround(x: number, z: number): number {
  let t = 0;
  let n = 0;
  for (let j = -2; j <= 2; j++) for (let i = -2; i <= 2; i++) { t += Math.max(0, groundAt(x + i * 2.5, z + j * 2.5)); n++; }
  return t / n;
}
