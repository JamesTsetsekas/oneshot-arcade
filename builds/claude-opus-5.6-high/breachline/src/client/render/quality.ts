export type Preset = 'low' | 'medium' | 'high';
export interface Quality { scale: number; shadowSize: number; cascades: number; shadowEvery: number; shadowDist: number; msaa: number; fxaa: boolean; bloom: boolean; aniso: number; particles: number; decals: number; skyOctaves: number; sharpen: boolean }
export const PRESETS: Record<Preset, Quality> = {
  low: { scale: 0.75, shadowSize: 1024, cascades: 2, shadowEvery: 2, shadowDist: 45, msaa: 1, fxaa: true, bloom: false, aniso: 2, particles: 500, decals: 80, skyOctaves: 3, sharpen: false },
  medium: { scale: 1, shadowSize: 1536, cascades: 3, shadowEvery: 2, shadowDist: 70, msaa: 1, fxaa: true, bloom: true, aniso: 4, particles: 1000, decals: 160, skyOctaves: 4, sharpen: false },
  high: { scale: 1, shadowSize: 2048, cascades: 4, shadowEvery: 1, shadowDist: 90, msaa: 4, fxaa: true, bloom: true, aniso: 8, particles: 1800, decals: 250, skyOctaves: 5, sharpen: true },
};
