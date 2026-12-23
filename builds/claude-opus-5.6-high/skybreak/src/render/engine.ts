import { Engine } from '@babylonjs/core/Engines/engine';
import '@babylonjs/core/Engines/Extensions/engine.renderTarget';
import '@babylonjs/core/Engines/Extensions/engine.rawTexture';
import '@babylonjs/core/Engines/Extensions/engine.alpha';
import '@babylonjs/core/Engines/Extensions/engine.uniformBuffer';
import { Scene } from '@babylonjs/core/scene';
import { FreeCamera } from '@babylonjs/core/Cameras/freeCamera';
import { HemisphericLight } from '@babylonjs/core/Lights/hemisphericLight';
import { DirectionalLight } from '@babylonjs/core/Lights/directionalLight';
import { CascadedShadowGenerator } from '@babylonjs/core/Lights/Shadows/cascadedShadowGenerator';
import '@babylonjs/core/Lights/Shadows/shadowGeneratorSceneComponent';
import { DefaultRenderingPipeline } from '@babylonjs/core/PostProcesses/RenderPipeline/Pipelines/defaultRenderingPipeline';
import '@babylonjs/core/PostProcesses/RenderPipeline/postProcessRenderPipelineManagerSceneComponent';
import '@babylonjs/core/Rendering/depthRendererSceneComponent';
import '@babylonjs/core/Meshes/thinInstanceMesh';
import { ImageProcessingConfiguration } from '@babylonjs/core/Materials/imageProcessingConfiguration';
import { Color3, Color4 } from '@babylonjs/core/Maths/math.color';
import { Vector3 } from '@babylonjs/core/Maths/math.vector';
import type { AbstractMesh } from '@babylonjs/core/Meshes/abstractMesh';
import { SUN } from './glsl';

export type Quality = 'low' | 'medium' | 'high';
export type Tier = 'preset' | Quality;
export interface Overrides { shadows: Tier; foliage: Tier; effects: Tier; aa: Tier; viewDistance: Tier }
export interface QualityDef { shadow: number; cascades: number; shadowDist: number; grass: number; grassRange: number; treeNear: number; bloom: boolean; msaa: number; terrainLod: number; maxPixels: number; particles: number }
export const QUALITY: Record<Quality, QualityDef> = {
  low: { shadow: 1024, cascades: 2, shadowDist: 55, grass: 0.35, grassRange: 34, treeNear: 38, bloom: false, msaa: 1, terrainLod: 0.7, maxPixels: 1280 * 720, particles: 900 },
  medium: { shadow: 1536, cascades: 2, shadowDist: 72, grass: 0.7, grassRange: 58, treeNear: 75, bloom: true, msaa: 2, terrainLod: 1, maxPixels: 1920 * 1080, particles: 2200 },
  high: { shadow: 2048, cascades: 3, shadowDist: 130, grass: 1, grassRange: 78, treeNear: 120, bloom: true, msaa: 4, terrainLod: 1.5, maxPixels: 2560 * 1440, particles: 4000 },
};

export class Stage {
  readonly engine: Engine; readonly scene: Scene; readonly camera: FreeCamera; readonly sun: DirectionalLight; readonly hemi: HemisphericLight;
  csm: CascadedShadowGenerator | null = null;
  pipeline: DefaultRenderingPipeline | null = null;
  quality: Quality = 'medium'; q: QualityDef = QUALITY.medium;
  readonly casters: AbstractMesh[] = [];
  scale = 1; dynamic = true; userScale = 1; private slow = 0; private fast = 0;
  onLost: (() => void) | null = null;

  constructor(readonly canvas: HTMLCanvasElement) {
    this.engine = new Engine(canvas, false, { preserveDrawingBuffer: false, stencil: false, powerPreference: 'high-performance', audioEngine: false, doNotHandleContextLost: false, adaptToDeviceRatio: false }, false);
    if (this.engine.webGLVersion < 2) throw new Error('webgl2');
    this.engine.onContextLostObservable.add(() => this.onLost?.());
    const s = this.scene = new Scene(this.engine, { useGeometryUniqueIdsMap: true, useMaterialMeshMap: true, useClonedMeshMap: true });
    s.clearColor = new Color4(0.3, 0.6, 0.7, 1); s.autoClear = true; s.skipPointerMovePicking = true; s.ambientColor = Color3.Black();
    s.detachControl(); s.blockMaterialDirtyMechanism = false;
    this.camera = new FreeCamera('cam', new Vector3(0, 60, -40), s); this.camera.inputs.clear(); this.camera.updateUpVectorFromRotation = true; this.camera.minZ = 0.12; this.camera.maxZ = 4200;
    this.camera.fovMode = FreeCamera.FOVMODE_VERTICAL_FIXED;
    this.hemi = new HemisphericLight('hemi', new Vector3(0.1, 1, -0.1), s);
    this.hemi.diffuse = new Color3(0.60, 0.80, 0.98); this.hemi.groundColor = new Color3(0.36, 0.30, 0.24); this.hemi.specular = Color3.Black(); this.hemi.intensity = 0.62;
    this.sun = new DirectionalLight('sun', new Vector3(-SUN[0], -SUN[1], -SUN[2]), s);
    this.sun.diffuse = new Color3(1, 0.86, 0.66); this.sun.specular = Color3.Black(); this.sun.intensity = 2.35; this.sun.position = new Vector3(SUN[0] * 300, SUN[1] * 300, SUN[2] * 300);
  }

  setQuality(q: Quality, o?: Overrides): void {
    this.quality = q; const pick = (t: Tier | undefined): QualityDef => QUALITY[!t || t === 'preset' ? q : t], sh = pick(o?.shadows), fo = pick(o?.foliage), fx = pick(o?.effects);
    this.q = { ...QUALITY[q], shadow: sh.shadow, cascades: sh.cascades, shadowDist: sh.shadowDist, grass: fo.grass, grassRange: fo.grassRange, bloom: fx.bloom, particles: fx.particles, msaa: pick(o?.aa).msaa, treeNear: pick(o?.viewDistance).treeNear, terrainLod: pick(o?.viewDistance).terrainLod };
    this.csm?.dispose(); this.csm = null;
    const d = this.q, g = new CascadedShadowGenerator(d.shadow, this.sun);
    g.numCascades = d.cascades; g.lambda = 0.82; g.cascadeBlendPercentage = q === 'low' ? 0 : 0.06; g.stabilizeCascades = true; g.shadowMaxZ = d.shadowDist; g.depthClamp = true; g.autoCalcDepthBounds = false;
    g.usePercentageCloserFiltering = true; g.filteringQuality = q === 'high' ? CascadedShadowGenerator.QUALITY_MEDIUM : CascadedShadowGenerator.QUALITY_LOW;
    g.bias = 0.006; g.normalBias = 0.022; g.setDarkness(0);
    const rl = g.getShadowMap()!.renderList!; for (const m of this.casters) rl.push(m);
    this.csm = g;
    this.pipeline?.dispose();
    const p = new DefaultRenderingPipeline('post', true, this.scene, [this.camera]);
    p.samples = d.msaa; p.fxaaEnabled = d.msaa === 1;
    p.bloomEnabled = d.bloom; p.bloomThreshold = 0.92; p.bloomWeight = 0.34; p.bloomKernel = 56; p.bloomScale = 0.5;
    p.imageProcessingEnabled = true;
    const ip = p.imageProcessing; ip.toneMappingEnabled = true; ip.toneMappingType = ImageProcessingConfiguration.TONEMAPPING_ACES; ip.exposure = 1.12; ip.contrast = 1.18;
    ip.vignetteEnabled = q !== 'low'; ip.vignetteWeight = 1.3; ip.vignetteColor = new Color4(0.02, 0.05, 0.1, 0); ip.vignetteStretch = 0.4;
    this.pipeline = p;
    this.resize();
  }

  cast(...m: AbstractMesh[]): void { for (const x of m) { this.casters.push(x); this.csm?.getShadowMap()?.renderList?.push(x); } }

  resize(): void {
    const w = this.canvas.clientWidth || innerWidth, h = this.canvas.clientHeight || innerHeight, dpr = Math.min(devicePixelRatio || 1, 2);
    const native = w * h * dpr * dpr, k = Math.min(1, Math.sqrt(this.q.maxPixels / native));
    this.engine.setSize(Math.max(320, Math.round(w * dpr * k * this.scale * this.userScale)), Math.max(180, Math.round(h * dpr * k * this.scale * this.userScale)));
  }

  /** Dynamic resolution: step down after sustained misses, back up when there is clear headroom. */
  adapt(ms: number): void {
    if (!this.dynamic || document.hidden) return;
    if (ms > 19.5) { this.slow++; this.fast = 0; } else if (ms < 17.2) { this.fast++; this.slow = Math.max(0, this.slow - 1); }
    if (this.slow > 50 && this.scale > 0.62) { this.scale = Math.max(0.6, this.scale - 0.08); this.slow = 0; this.resize(); }
    else if (this.fast > 900 && this.scale < 1) { this.scale = Math.min(1, this.scale + 0.05); this.fast = 0; this.resize(); }
  }
}
