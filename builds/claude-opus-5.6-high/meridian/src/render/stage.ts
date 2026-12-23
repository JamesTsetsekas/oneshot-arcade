import { Engine } from '@babylonjs/core/Engines/engine';
import { Scene } from '@babylonjs/core/scene';
import { FreeCamera } from '@babylonjs/core/Cameras/freeCamera';
import { DirectionalLight } from '@babylonjs/core/Lights/directionalLight';
import { CascadedShadowGenerator } from '@babylonjs/core/Lights/Shadows/cascadedShadowGenerator';
import '@babylonjs/core/Lights/Shadows/shadowGeneratorSceneComponent';
import { DefaultRenderingPipeline } from '@babylonjs/core/PostProcesses/RenderPipeline/Pipelines/defaultRenderingPipeline';
import { SSAO2RenderingPipeline } from '@babylonjs/core/PostProcesses/RenderPipeline/Pipelines/ssao2RenderingPipeline';
import '@babylonjs/core/PostProcesses/RenderPipeline/postProcessRenderPipelineManagerSceneComponent';
import '@babylonjs/core/Rendering/prePassRendererSceneComponent';
import '@babylonjs/core/Rendering/geometryBufferRendererSceneComponent';
import { ImageProcessingConfiguration } from '@babylonjs/core/Materials/imageProcessingConfiguration';
import { ColorCurves } from '@babylonjs/core/Materials/colorCurves';
import { Color3, Color4, Vector3 } from '@babylonjs/core/Maths/math';
import type { Mesh } from '@babylonjs/core/Meshes/mesh';
import { Env } from './env';

export type Quality = 'low' | 'medium' | 'high' | 'ultra';
export const PRESETS: Record<Quality, { scale: number; shadow: number; cascades: number; dist: number; ssao: boolean; msaa: number; density: number }> = {
  low: { scale: 0.75, shadow: 1024, cascades: 2, dist: 60, ssao: false, msaa: 1, density: 0.6 }, medium: { scale: 1, shadow: 1024, cascades: 3, dist: 95, ssao: false, msaa: 1, density: 0.8 },
  high: { scale: 1, shadow: 2048, cascades: 3, dist: 130, ssao: false, msaa: 4, density: 1 }, ultra: { scale: 1, shadow: 2048, cascades: 4, dist: 190, ssao: true, msaa: 4, density: 1.25 },
};
/** Engine, camera, key light, shadows and post. Knows nothing about the game. */
export class Stage {
  readonly engine: Engine; readonly scene: Scene; readonly camera: FreeCamera; readonly sun: DirectionalLight; readonly env = new Env(); shadows: CascadedShadowGenerator | null = null; pipe: DefaultRenderingPipeline; private ssao: SSAO2RenderingPipeline | null = null; private casters: Mesh[] = []; quality: Quality = 'high';
  constructor(readonly canvas: HTMLCanvasElement) {
    this.engine = new Engine(canvas, false, { preserveDrawingBuffer: false, stencil: false, powerPreference: 'high-performance', audioEngine: false, useHighPrecisionMatrix: true }, false);
    if (this.engine.version < 2 && !this.engine.isWebGPU) throw new Error('webgl2');
    const s = (this.scene = new Scene(this.engine, { useGeometryUniqueIdsMap: true, useMaterialMeshMap: true, useClonedMeshMap: true })); s.clearColor = new Color4(0, 0, 0, 1); s.ambientColor = Color3.Black(); s.skipPointerMovePicking = true; s.autoClear = false; s.autoClearDepthAndStencil = true; s.fogEnabled = false;
    this.camera = new FreeCamera('cam', new Vector3(0, 10, 0), s); this.camera.minZ = 0.12; this.camera.maxZ = 2600; this.camera.fov = 1; this.camera.inputs.clear(); this.camera.rotationQuaternion = null as never;
    this.sun = new DirectionalLight('sun', new Vector3(-0.5, -1, 0.3), s); this.sun.position = new Vector3(0, 80, 0); this.sun.autoCalcShadowZBounds = false;
    const p = (this.pipe = new DefaultRenderingPipeline('post', true, s, [this.camera])); p.fxaaEnabled = true; p.bloomEnabled = true; p.bloomThreshold = 0.92; p.bloomWeight = 0.34; p.bloomKernel = 72; p.bloomScale = 0.5; p.imageProcessingEnabled = true;
    const ip = p.imageProcessing; ip.toneMappingEnabled = true; ip.toneMappingType = ImageProcessingConfiguration.TONEMAPPING_ACES; ip.contrast = 1.08; ip.exposure = 1; ip.vignetteEnabled = true; ip.vignetteWeight = 1.6; ip.vignetteStretch = 0.4; ip.vignetteColor = new Color4(0.02, 0.03, 0.06, 0); ip.vignetteBlendMode = ImageProcessingConfiguration.VIGNETTEMODE_MULTIPLY;
    const cc = new ColorCurves(); cc.globalSaturation = 4; cc.shadowsHue = 210; cc.shadowsDensity = 22; cc.highlightsHue = 32; cc.highlightsDensity = 18; ip.colorCurvesEnabled = true; ip.colorCurves = cc;
  }
  setCasters(m: Mesh[]): void { this.casters = m; if (this.shadows) { const l = this.shadows.getShadowMap()!; l.renderList = [...m]; } }
  addCaster(m: Mesh): void { if (!this.casters.includes(m)) { this.casters.push(m); this.shadows?.getShadowMap()?.renderList?.push(m); } }
  setQuality(q: Quality, scale = 1): void {
    const p = PRESETS[q]; this.quality = q; this.engine.setHardwareScalingLevel(1 / (p.scale * scale)); this.shadows?.dispose();
    const g = (this.shadows = new CascadedShadowGenerator(p.shadow, this.sun, true, this.camera)); g.numCascades = p.cascades; g.shadowMaxZ = p.dist; g.lambda = 0.78; g.cascadeBlendPercentage = 0.06; g.stabilizeCascades = true; g.depthClamp = true; g.bias = 0.006; g.normalBias = 0.022; g.usePercentageCloserFiltering = true; g.filteringQuality = q === 'low' ? 2 : 1; g.autoCalcDepthBounds = false; g.transparencyShadow = false; g.setDarkness(0); g.getShadowMap()!.renderList = [...this.casters];
    this.pipe.samples = p.msaa; this.ssao?.dispose(); this.ssao = null;
    if (p.ssao && SSAO2RenderingPipeline.IsSupported) { const a = (this.ssao = new SSAO2RenderingPipeline('ao', this.scene, { ssaoRatio: 0.5, blurRatio: 1 }, [this.camera])); a.radius = 1.6; a.totalStrength = 0.9; a.samples = 12; a.maxZ = 120; a.minZAspect = 0.3; }
  }
  light(): void {
    const e = this.env; this.sun.direction.set(-e.sunDir.x, -e.sunDir.y, -e.sunDir.z); this.sun.diffuse.set(e.sun[0], e.sun[1], e.sun[2]); this.sun.specular.copyFrom(this.sun.diffuse); this.sun.intensity = e.sunI; /* every write re-validates all materials, so only visible steps go through */ if (Math.abs(this.pipe.imageProcessing.exposure - e.exposure) > 0.008) this.pipe.imageProcessing.exposure = e.exposure; this.pipe.bloomThreshold = e.night > 0.5 ? 0.75 : 0.95;
  }
}
