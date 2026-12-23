import type { Scene } from '@babylonjs/core/scene';
import type { PBRMaterial } from '@babylonjs/core/Materials/PBR/pbrMaterial';
import { Color3 } from '@babylonjs/core/Maths/math';
import { type CityMatOptions, type CityPlugin, type Env, pbr } from './env';
import * as T from './textures';

export type MatId = 'asphalt' | 'walk' | 'paving' | 'plaza' | 'grass' | 'dirt' | 'wood' | 'mark' | 'market' | 'deco' | 'house' | 'glass' | 'shed' | 'shop' | 'roof' | 'solid' | 'metal' | 'leaf' | 'palmleaf' | 'sign' | 'glow' | 'lamp' | 'water' | 'pane';
export type Mats = Record<MatId, PBRMaterial>;

export async function makeMaterials(scene: Scene, env: Env, tick: () => Promise<void>): Promise<Mats> {
  const tex = (name: string, s: T.TexSet, o: { rough?: number; bump?: number } & CityMatOptions = {}): PBRMaterial => {
    const m = pbr(name, scene, env, o); m.albedoTexture = s.albedo; if (s.normal) { m.bumpTexture = s.normal; m.bumpTexture.level = o.bump ?? 1; m.invertNormalMapX = false; }
    if (s.orm) { m.metallicTexture = s.orm; m.useRoughnessFromMetallicTextureGreen = true; m.useMetallnessFromMetallicTextureBlue = true; m.useRoughnessFromMetallicTextureAlpha = false; m.metallic = 1; m.roughness = 1; }
    if (s.emissive) { m.emissiveTexture = s.emissive; m.emissiveColor = Color3.Black(); }
    return m;
  };
  const out = {} as Mats, G = 1;
  out.asphalt = tex('asphalt', T.asphalt(scene), { ground: G, rough: 0.92 }); await tick();
  out.walk = tex('walk', T.slabs(scene, [166, 160, 150], 6, 3, 0.07), { ground: 0.9, rough: 0.88 }); out.paving = tex('paving', T.slabs(scene, [150, 148, 142], 8, 4, 0.09), { ground: 0.9, rough: 0.85 }); await tick();
  out.plaza = tex('plaza', T.slabs(scene, [198, 178, 148], 16, 5, 0.12, true), { ground: 0.9, rough: 0.82 }); out.grass = tex('grass', T.noiseGround(scene, ['#6b7c3e', '#5c6f36', '#7d8a48', '#8a8d52', '#4f6330'], 6, 26000), { ground: 0.35, rough: 0.95 }); await tick();
  out.dirt = tex('dirt', T.noiseGround(scene, ['#b9b1a2', '#aca596', '#c4bcab', '#b2ab99', '#a09989'], 7), { ground: 1, rough: 0.92 }); out.wood = tex('wood', T.planks(scene), { ground: 0.8, rough: 0.8 }); await tick();
  out.mark = pbr('mark', scene, env, { ground: G, rough: 0.7 }); out.mark.zOffset = -2;
  out.market = tex('market', T.facadeMarket(scene), {}); await tick(); out.deco = tex('deco', T.facadeDeco(scene), {}); await tick(); out.house = tex('house', T.facadeHouse(scene), {}); await tick();
  out.glass = tex('glass', T.facadeGlass(scene), {}); await tick(); out.shed = tex('shed', T.facadeShed(scene), {}); await tick(); out.shop = tex('shop', T.shopfronts(scene), {}); await tick();
  out.roof = tex('roof', T.roofTiles(scene), { rough: 0.85 });
  out.solid = pbr('solid', scene, env, { rough: 0.72 }); out.metal = pbr('metal', scene, env, { rough: 0.42, metal: 0.55 });
  const leaf = (n: string, k: 'leaf' | 'palm'): PBRMaterial => { const m = pbr(n, scene, env, { rough: 0.8 }); m.albedoTexture = T.foliage(scene, k); m.transparencyMode = 1; m.alphaCutOff = 0.42; m.backFaceCulling = false; m.twoSidedLighting = true; m.useAlphaFromAlbedoTexture = true; return m; };
  out.leaf = leaf('leaf', 'leaf'); out.palmleaf = leaf('palmleaf', 'palm');
  const sign = T.signAtlas(scene); out.sign = pbr('sign', scene, env, { rough: 0.5 }); out.sign.albedoTexture = sign; out.sign.emissiveTexture = sign; out.sign.backFaceCulling = false;
  out.glow = pbr('glow', scene, env, { rough: 0.6 }); out.lamp = pbr('lamp', scene, env, { rough: 0.5 });
  out.pane = pbr('pane', scene, env, { color: [0.02, 0.035, 0.04], rough: 0.08 }); out.pane.alpha = 0.32; out.pane.backFaceCulling = false;
  out.water = pbr('water', scene, env, { color: [0.012, 0.045, 0.055], rough: 0.1, ground: 1, water: true });
  await tick();
  return out;
}
export const plug = (m: PBRMaterial): CityPlugin => (m.metadata as { plugin: CityPlugin }).plugin;
/** Everything that glows is driven from one place so dusk rolls across the whole city together. */
export function updateMaterials(m: Mats, env: Env): void {
  const n = env.night, w = (x: PBRMaterial, k: number): void => { x.emissiveColor.set(k, k, k); };
  for (const id of ['market', 'deco', 'house'] as const) w(m[id], n * 1.15); w(m.glass, n * 0.8 + env.rain * 0.1); w(m.shed, n * 1.1); w(m.shop, 0.1 + n * 1.7); w(m.sign, 0.12 + n * 2.6); plug(m.glow).glow = 0.25 + n * 5; plug(m.lamp).glow = 1.2 + n * 3.4;
}
