/** Per-layer constants shared by the texture generator, the light baker and the world shader. */
export interface Mat { name: string; metres: number; albedo: [number, number, number]; rough: number; metal: number }
export const MATS: Mat[] = [
  { name: 'concrete', metres: 3, albedo: [0.56, 0.555, 0.54], rough: 0.86, metal: 0 },
  { name: 'floor', metres: 3, albedo: [0.44, 0.445, 0.45], rough: 0.42, metal: 0 },
  { name: 'panel', metres: 1.6, albedo: [0.13, 0.14, 0.165], rough: 0.8, metal: 0 },
  { name: 'container', metres: 2.4, albedo: [0.62, 0.62, 0.62], rough: 0.55, metal: 0 },
  { name: 'metal', metres: 2, albedo: [0.5, 0.52, 0.55], rough: 0.38, metal: 0.7 },
  { name: 'asphalt', metres: 3, albedo: [0.2, 0.2, 0.205], rough: 0.92, metal: 0 },
  { name: 'composite', metres: 1.35, albedo: [0.62, 0.4, 0.14], rough: 0.6, metal: 0 },
  { name: 'tile', metres: 2, albedo: [0.27, 0.285, 0.3], rough: 0.6, metal: 0 },
  { name: 'crate', metres: 1.2, albedo: [0.46, 0.37, 0.25], rough: 0.7, metal: 0 },
  { name: 'ceramic', metres: 1.6, albedo: [0.66, 0.7, 0.7], rough: 0.24, metal: 0 },
  { name: 'soil', metres: 1.5, albedo: [0.14, 0.1, 0.07], rough: 1, metal: 0 },
  { name: 'light', metres: 1, albedo: [0.8, 0.8, 0.8], rough: 0.5, metal: 0 },
  { name: 'paint', metres: 2, albedo: [0.8, 0.8, 0.8], rough: 0.5, metal: 0 },
  { name: 'grate', metres: 0.8, albedo: [0.3, 0.31, 0.33], rough: 0.5, metal: 0.5 },
];
export const TEX_LAYERS = MATS.length;
export const TEX_SIZE = 512;

/** Direction from the ground toward the sun, and its irradiance; the runtime uses the same values. */
const sl = Math.hypot(-0.5, 0.86, -0.42);
export const SUN = { dir: [-0.5 / sl, 0.86 / sl, -0.42 / sl] as [number, number, number], color: [5.4, 4.75, 3.9] as [number, number, number] };
export const SKY = { zenith: [0.42, 0.72, 1.25] as [number, number, number], horizon: [1.0, 1.12, 1.25] as [number, number, number], ground: [0.3, 0.29, 0.27] as [number, number, number] };
/** Irradiance stored in the lightmap is sqrt-encoded against this range. */
export const LM_RANGE = 6;
export const PROBE = { step: 1.5, nx: 48, nz: 48, ys: [0.9, 2.7, 4.8] };
