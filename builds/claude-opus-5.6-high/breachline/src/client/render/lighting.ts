/** Lighting constants shared by the offline baker and the renderer. Values are radiance of a white diffuse surface. */
import type { Rgb } from './geo';
const n = (x: number, y: number, z: number): Rgb => { const l = Math.hypot(x, y, z); return [x / l, y / l, z / l]; };
/** Direction toward the sun: late morning, south-east, after the storm has cleared. */
export const SUN_DIR = n(0.46, 0.8, -0.5);
export const SUN: Rgb = [3.35, 2.98, 2.45];
export const LIGHTMAP_RANGE = 3.2;
export const PROBE_RANGE = 4;
const mix = (a: number, b: number, t: number) => a + (b - a) * t;
const ZEN: Rgb = [0.13, 0.30, 0.62], MID: Rgb = [0.34, 0.54, 0.80], HOR: Rgb = [0.80, 0.88, 0.92], SEA: Rgb = [0.055, 0.115, 0.145];
/** Sky radiance without the sun disc. */
export function skyRadiance(x: number, y: number, z: number, out: [number, number, number]) {
  const d = x * SUN_DIR[0] + y * SUN_DIR[1] + z * SUN_DIR[2], glow = Math.pow(Math.max(0, d), 6) * 0.35 + Math.pow(Math.max(0, d), 60) * 0.8;
  for (let i = 0; i < 3; i++) {
    let c = y >= 0 ? (y < 0.18 ? mix(HOR[i]!, MID[i]!, Math.pow(y / 0.18, 0.7)) : mix(MID[i]!, ZEN[i]!, Math.min(1, (y - 0.18) / 0.62))) : mix(HOR[i]! * 0.55, SEA[i]!, Math.min(1, -y * 7));
    if (y > -0.02) c += glow * [1, 0.88, 0.7][i]!;
    out[i] = c * 1.12;
  }
  return out;
}
export const PROBE = { x0: -57.75, z0: -48, dx: 1.5, nx: 78, nz: 65, levels: [-2.2, 0.7, 2.0, 3.5, 5.6, 8.6] } as const;
/** Mean diffuse albedo per material, used for light bounce. */
export const ALBEDO: Record<string, Rgb> = {
  concrete: [0.27, 0.265, 0.25], asphalt: [0.05, 0.052, 0.056], panel: [0.52, 0.51, 0.48], interior: [0.44, 0.47, 0.47], floor: [0.13, 0.15, 0.16], ceiling: [0.45, 0.46, 0.45], steel: [0.16, 0.16, 0.16], corrugated: [0.38, 0.37, 0.35], orange: [0.32, 0.11, 0.06], grating: [0.08, 0.08, 0.08],
  rock: [0.13, 0.12, 0.11], gravel: [0.13, 0.12, 0.10], roof: [0.12, 0.125, 0.125], plating: [0.2, 0.2, 0.185], tunnel: [0.2, 0.21, 0.19], sheet: [0.17, 0.18, 0.19], crate: [0.25, 0.22, 0.18], glass: [0.02, 0.03, 0.03], clip: [0, 0, 0], foliage: [0.1, 0.16, 0.05],
};
