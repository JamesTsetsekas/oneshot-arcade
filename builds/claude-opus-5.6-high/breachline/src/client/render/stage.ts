/** Owns the Babylon engine, the static K-17 scene, lights, shadows and post-processing. */
import { Engine } from '@babylonjs/core/Engines/engine';
import '@babylonjs/core/Engines/Extensions/engine.rawTexture';
import '@babylonjs/core/Engines/Extensions/engine.uniformBuffer';
import '@babylonjs/core/Engines/Extensions/engine.cubeTexture';
import '@babylonjs/core/Engines/Extensions/engine.multiRender';
import '@babylonjs/core/Engines/Extensions/engine.renderTargetTexture';
import '@babylonjs/core/Engines/Extensions/engine.renderTargetCube';
import { Scene } from '@babylonjs/core/scene';
import { FreeCamera } from '@babylonjs/core/Cameras/freeCamera';
import { Camera } from '@babylonjs/core/Cameras/camera';
import { DirectionalLight } from '@babylonjs/core/Lights/directionalLight';
import { CascadedShadowGenerator } from '@babylonjs/core/Lights/Shadows/cascadedShadowGenerator';
import '@babylonjs/core/Lights/Shadows/shadowGeneratorSceneComponent';
import { DefaultRenderingPipeline } from '@babylonjs/core/PostProcesses/RenderPipeline/Pipelines/defaultRenderingPipeline';
import '@babylonjs/core/PostProcesses/RenderPipeline/postProcessRenderPipelineManagerSceneComponent';
import '@babylonjs/core/Rendering/depthRendererSceneComponent';
import { ImageProcessingConfiguration } from '@babylonjs/core/Materials/imageProcessingConfiguration';
import { Mesh } from '@babylonjs/core/Meshes/mesh';
import { VertexData } from '@babylonjs/core/Meshes/mesh.vertexData';
import { Vector3 } from '@babylonjs/core/Maths/math.vector';
import { Color3, Color4 } from '@babylonjs/core/Maths/math.color';
import { PBRMaterial } from '@babylonjs/core/Materials/PBR/pbrMaterial';
import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial';
import { DynamicTexture } from '@babylonjs/core/Materials/Textures/dynamicTexture';
import { Constants } from '@babylonjs/core/Engines/constants';
import type { Material } from '@babylonjs/core/Materials/material';
import { prims, props } from '../../shared/content/map';
import type { World } from '../../shared/sim/world';
import { Geo, KIT, type MeshData } from './geo';
import { PROBE, PROBE_RANGE, SUN, SUN_DIR } from './lighting';
import { Materials, type AmbientCube } from './materials';
import { buildProp } from './props3d';
import { FOG_COLOR, makeEnvironment, makeSky } from './sky';
import { buildFaces, layoutHash, meshWorld } from './worldmesh';
import { PRESETS, type Quality } from './quality';

export const BASE = import.meta.env.BASE_URL;

/** Baked irradiance volume sampled as an ambient cube. */
export class Probes {
  constructor(private readonly d: Uint8Array) { for (let i = 0; i < 256; i++) this.lut[i] = Math.pow(i / 255, 2.2) * PROBE_RANGE; }
  private readonly lut = new Float32Array(256);
  sample(x: number, y: number, z: number, out: AmbientCube): AmbientCube {
    const L = PROBE.levels; let l0 = y < -0.4 ? 0 : 1, l1 = l0, fy = 0; if (l0 === 1) { while (l0 < L.length - 1 && y > L[l0 + 1]!) l0++; l1 = Math.min(L.length - 1, l0 + 1); fy = l1 > l0 ? Math.min(1, Math.max(0, (y - L[l0]!) / (L[l1]! - L[l0]!))) : 0; }
    const gx = Math.min(PROBE.nx - 1.001, Math.max(0, (x - PROBE.x0) / PROBE.dx)), gz = Math.min(PROBE.nz - 1.001, Math.max(0, (z - PROBE.z0) / PROBE.dx)), ix = Math.floor(gx), iz = Math.floor(gz), fx = gx - ix, fz = gz - iz; out.fill(0);
    for (let c = 0; c < 8; c++) { const w = (c & 1 ? fx : 1 - fx) * (c & 2 ? fz : 1 - fz) * (c & 4 ? fy : 1 - fy); if (w < 1e-4) continue; const i = (((c & 4 ? l1 : l0) * PROBE.nz + iz + ((c >> 1) & 1)) * PROBE.nx + ix + (c & 1)) * 18; for (let k = 0; k < 18; k++) out[k]! += this.lut[this.d[i + k]!]! * w; }
    return out;
  }
}
export function toMesh(name: string, d: MeshData & { uv2?: number[] }, scene: Scene, mat: Material | null, colors = true): Mesh {
  const m = new Mesh(name, scene), v = new VertexData(); v.positions = Float32Array.from(d.pos); v.normals = Float32Array.from(d.nrm); v.uvs = Float32Array.from(d.uv); v.indices = d.idx.length && d.pos.length / 3 > 65535 ? Uint32Array.from(d.idx) : Uint16Array.from(d.idx); if (colors && d.col.length) v.colors = Float32Array.from(d.col); v.applyToMesh(m);
  m.hasVertexAlpha = false; if (d.uv2) m.setVerticesData('lmuv', Float32Array.from(d.uv2), false, 2); m.material = mat; m.isPickable = false; return m;
}

export class Stage {
  readonly engine: Engine; readonly scene: Scene; readonly camera: FreeCamera; readonly sun: DirectionalLight; shadows: CascadedShadowGenerator | null = null; readonly pipeline: DefaultRenderingPipeline;
  mats!: Materials; probes!: Probes; sky!: ReturnType<typeof makeSky>; quality: Quality = PRESETS.medium; readonly casters: Mesh[] = []; panes: Mesh[] = []; readonly lampGlow: Mesh[] = []; bakeOk = true;
  private dyn = 1; private slow = 0;

  constructor(readonly canvas: HTMLCanvasElement) {
    this.engine = new Engine(canvas, false, { powerPreference: 'high-performance', stencil: false, alpha: false, preserveDrawingBuffer: false, useHighPrecisionMatrix: true, audioEngine: false, disableWebGL2Support: false }, false);
    if (this.engine.webGLVersion < 2) throw new Error('WebGL 2 is required.');
    const s = (this.scene = new Scene(this.engine)); s.clearColor = new Color4(0.7, 0.8, 0.87, 1); s.skipPointerMovePicking = true; s.skipFrustumClipping = false; s.autoClear = true; s.detachControl(); s.setRenderingAutoClearDepthStencil(1, true, true, false);
    s.fogMode = Scene.FOGMODE_EXP2; s.fogDensity = 0.0032; s.fogColor = FOG_COLOR;
    this.camera = new FreeCamera('cam', new Vector3(0, 3, -20), s); this.camera.minZ = 0.06; this.camera.maxZ = 1200; this.camera.fovMode = Camera.FOVMODE_HORIZONTAL_FIXED; this.camera.fov = Math.PI / 2; this.camera.inputs.clear(); this.camera.rotationQuaternion = null as never;
    this.sun = new DirectionalLight('sun', new Vector3(-SUN_DIR[0], -SUN_DIR[1], -SUN_DIR[2]), s); this.sun.intensity = Math.PI; this.sun.diffuse = new Color3(...SUN); this.sun.specular = this.sun.diffuse; this.sun.position = new Vector3(SUN_DIR[0] * 80, SUN_DIR[1] * 80, SUN_DIR[2] * 80); this.sun.autoCalcShadowZBounds = false; this.sun.shadowMinZ = -60; this.sun.shadowMaxZ = 190;
    const p = (this.pipeline = new DefaultRenderingPipeline('post', true, s, [this.camera], true)); const ip = p.imageProcessing; ip.toneMappingEnabled = true; ip.toneMappingType = ImageProcessingConfiguration.TONEMAPPING_ACES; ip.exposure = 1.12; ip.contrast = 1.12; ip.vignetteEnabled = true; ip.vignetteWeight = 1.1; ip.vignetteStretch = 0.4; ip.vignetteColor = new Color4(0, 0, 0, 0);
    p.bloomThreshold = 1.15; p.bloomWeight = 0.22; p.bloomKernel = 56; p.bloomScale = 0.5; p.sharpenEnabled = false; p.sharpen.edgeAmount = 0.16; p.sharpen.colorAmount = 1;
  }

  async load(progress: (f: number, what: string) => void, q: Quality) {
    const s = this.scene; this.quality = q; progress(0.04, 'Reading light data');
    const [pb, meta] = await Promise.all([fetch(`${BASE}bake/probes.bin`).then((r) => { if (!r.ok) throw new Error('Light data is missing.'); return r.arrayBuffer(); }), fetch(`${BASE}bake/bake.json`).then((r) => r.json() as Promise<{ layout: string }>)]);
    this.probes = new Probes(new Uint8Array(pb)); await tick(); progress(0.12, 'Painting the sky');
    const env = makeEnvironment(s); this.mats = new Materials(s, BASE, env); this.mats.aniso = q.aniso; this.sky = makeSky(s, q.skyOctaves); await tick(); progress(0.2, 'Assembling K-17');
    const { faces } = buildFaces(prims); this.bakeOk = layoutHash(faces) === meta.layout; if (!this.bakeOk) console.warn('Lightmap is stale; run npm run bake');
    const lm = this.mats.texture('bake/lightmap.webp', false, false); lm.wrapU = lm.wrapV = Constants.TEXTURE_CLAMP_ADDRESSMODE; const WET = new Set(['asphalt', 'plating', 'concrete', 'gravel']);
    const parts = meshWorld(prims, faces);
    for (const [mat, d] of parts) { const m = this.mats.make(`w_${mat}`, mat, 'lightmap', lm); this.mats.plugin(m).wet = WET.has(mat); this.mats.plugin(m).markAllDefinesAsDirty(); const mesh = toMesh(`world_${mat}`, d, s, m, false); mesh.freezeWorldMatrix(); mesh.receiveShadows = true; mesh.doNotSyncBoundingInfo = true; this.casters.push(mesh); m.freeze(); }
    await tick(); progress(0.4, 'Placing equipment'); this.buildProps(); await tick(); progress(0.6, 'Fitting glass'); this.buildGlass(); this.buildSigns(); this.buildIsland(); this.reorder(); await tick();
    this.applyQuality(q); progress(0.7, 'Loading surfaces');
    const t0 = performance.now(); while (this.mats.pending() > 0 && performance.now() - t0 < 30000) { progress(0.7 + 0.2 * (1 - this.mats.pending() / 60), 'Loading surfaces'); await new Promise((r) => setTimeout(r, 40)); }
  }

  /** Near and cheap first, sky last, so early depth rejection does most of the culling. */
  private reorder() { const rank = (n: string) => (n.startsWith('world_') ? 1 : n === 'sea' ? 8 : n === 'sky' ? 9 : 4); this.scene.meshes.sort((a, b) => rank(a.name) - rank(b.name)); }

  /** Per-vertex irradiance for static props. */
  bakeVertices(m: Mesh, d: MeshData) { const n = d.pos.length / 3, o = new Float32Array(n * 3), c = new Float32Array(18); for (let i = 0; i < n; i++) { const nx = d.nrm[i * 3]!, ny = d.nrm[i * 3 + 1]!, nz = d.nrm[i * 3 + 2]!; this.probes.sample(d.pos[i * 3]! + nx * 0.5, d.pos[i * 3 + 1]! + Math.max(0, ny) * 0.4 + 0.1, d.pos[i * 3 + 2]! + nz * 0.5, c); for (let k = 0; k < 3; k++) o[i * 3 + k] = nx * nx * c[(nx > 0 ? 0 : 3) + k]! + ny * ny * c[(ny > 0 ? 6 : 9) + k]! + nz * nz * c[(nz > 0 ? 12 : 15) + k]!; } m.setVerticesData('probe', o, false, 3); }

  private buildProps() {
    // Two halves of the map so frustum culling has something to reject, without exploding draw calls.
    const groups = [new Geo(), new Geo(), new Geo()]; for (const p of props) { const g = groups[p.x < -19 ? 0 : p.x > 19 ? 2 : 1]!; g.at(p.x, p.y, p.z, () => buildProp(g, p), 0, p.yaw); }
    const lib = new Map<string, PBRMaterial>();
    groups.forEach((g, i) => { for (const [mat, d] of g.parts) { let m = lib.get(mat); if (!m) { m = this.mats.make(`p_${mat}`, mat, 'vertex'); if (mat === KIT) { m.emissiveTexture = this.mats.texture('tex/kit_e.webp', true); m.emissiveColor = new Color3(2.6, 2.6, 2.6); } lib.set(mat, m); } const mesh = toMesh(`prop_${mat}_${i}`, d, this.scene, m); this.bakeVertices(mesh, d); mesh.freezeWorldMatrix(); mesh.receiveShadows = true; mesh.doNotSyncBoundingInfo = true; this.casters.push(mesh); } }); for (const m of lib.values()) m.freeze();
  }

  private buildGlass() {
    const m = new PBRMaterial('glass', this.scene); m.albedoColor = new Color3(0.05, 0.1, 0.11); m.metallic = 0; m.roughness = 0.05; m.alpha = 0.16; m.reflectionTexture = this.mats.env; m.environmentIntensity = 0.7; m.backFaceCulling = false; m.maxSimultaneousLights = 1; m.useRadianceOverAlpha = true;
    prims.forEach((p) => { if (p.pane < 0) return; const g = new Geo(); g.w('x').box(p.hx * 2, p.y1 - p.y0, p.hz * 2, 0); const mesh = toMesh(`pane${p.pane}`, g.parts.get('x')!, this.scene, m, false); mesh.position.set(p.x, (p.y0 + p.y1) / 2, p.z); mesh.rotation.y = p.yaw; mesh.freezeWorldMatrix(); this.panes[p.pane] = mesh; });
  }
  setBroken(w: World) { for (let i = 0; i < this.panes.length; i++) { const p = this.panes[i]; if (p) p.isVisible = !w.broken[i]; } }

  private buildSigns() {
    const list = props.filter((p) => p.t === 'sign'), W = 2048, row = 128, t = new DynamicTexture('signs', { width: W, height: 1024 }, this.scene, true), c = t.getContext() as CanvasRenderingContext2D; const cells = new Map<string, number>(), widths = new Map<string, number>(); const g = new Geo(); g.w('sign');
    const colors = [['#f3f4f0', '#1c2226'], ['#dd5b14', '#fff6ec'], ['#15313a', '#aef3ff']] as const;
    for (const p of list) { const key = `${p.text}|${p.v}`; if (!cells.has(key)) { const i = cells.size; cells.set(key, i); const x = (i % 2) * (W / 2), y = Math.floor(i / 2) * row, [bg, fg] = colors[p.v]!; c.fillStyle = bg; c.fillRect(x, y, W / 2, row); c.fillStyle = fg; c.fillRect(x + 14, y + 14, 12, row - 28); c.font = '700 84px "Barlow Condensed", "Arial Narrow", sans-serif'; c.textBaseline = 'middle'; c.textAlign = 'left'; c.fillText(p.text ?? '', x + 50, y + row / 2 + 6); widths.set(key, Math.min(W / 2, 50 + c.measureText(p.text ?? '').width + 36) / row); } }
    t.update(true); t.anisotropicFilteringLevel = 8; const d: MeshData = { pos: [], nrm: [], uv: [], col: [], idx: [], bone: [] };
    for (const p of list) { const i = cells.get(`${p.text}|${p.v}`)!, aspect = widths.get(`${p.text}|${p.v}`)!, h = Math.min(0.95, p.s / aspect), sw = h * aspect, cx = Math.cos(p.yaw), sx = Math.sin(p.yaw), u0 = (i % 2) * 0.5, u1 = u0 + 0.5 * (aspect / 8), v1 = 1 - (Math.floor(i / 2) * row) / 1024, v0 = v1 - row / 1024, b = d.pos.length / 3;
      for (const [a, e, u, v] of [[-1, -1, u1, v0], [1, -1, u0, v0], [1, 1, u0, v1], [-1, 1, u1, v1]] as const) { d.pos.push(p.x + cx * a * sw * 0.5 + sx * 0.03, p.y + e * h * 0.5, p.z - sx * a * sw * 0.5 + cx * 0.03); d.nrm.push(sx, 0, cx); d.uv.push(u, v); } d.idx.push(b, b + 1, b + 2, b, b + 2, b + 3); }
    const m = new PBRMaterial('signs', this.scene); m.albedoTexture = t; m.metallic = 0; m.roughness = 0.55; m.reflectionTexture = this.mats.env; m.backFaceCulling = false; m.environmentIntensity = 0.9; m.maxSimultaneousLights = 1; const mesh = toMesh('signs', d, this.scene, m, false); mesh.freezeWorldMatrix(); mesh.receiveShadows = true;
  }

  private buildIsland() {
    // Rock shelf below the station, sea stacks and far islands. Cheap low-poly silhouettes.
    const g = new Geo(); g.w('rock', [0.9, 0.92, 0.95], 7); const hx = 57.6, z0 = -47.1, z1 = 47.6, per: [number, number][] = []; const N = 22; for (let i = 0; i < N; i++) per.push([-hx + (2 * hx * i) / N, z0]); for (let i = 0; i < N; i++) per.push([hx, z0 + ((z1 - z0) * i) / N]); for (let i = 0; i < N; i++) per.push([hx - (2 * hx * i) / N, z1]); for (let i = 0; i < N; i++) per.push([-hx, z1 - ((z1 - z0) * i) / N]);
    const j = (i: number, k: number) => { const s = Math.sin(i * 12.9898 + k * 78.233) * 43758.5453; return s - Math.floor(s); }, rows = 5, P = (i: number, k: number): [number, number, number] => { const n = per.length, [x, z] = per[i % n]!, q = k / (rows - 1), l = Math.hypot(x, z), out = k === 0 ? 0 : q * 7 + (j(i % n, k) - 0.5) * 5; return [x + (x / l) * out, (z > 25.9 ? 2.2 : -0.2) * (1 - q) - q * 11 + (k ? (j(i % n, k + 9) - 0.5) * 2 : 0), z + (z / l) * out]; };
    const tri = (gg: Geo, a: [number, number, number], b: [number, number, number], c: [number, number, number], cx: number, cy: number, cz: number) => { const e = b.map((v, q) => v - a[q]!), h = c.map((v, q) => v - a[q]!), n: [number, number, number] = [e[1]! * h[2]! - e[2]! * h[1]!, e[2]! * h[0]! - e[0]! * h[2]!, e[0]! * h[1]! - e[1]! * h[0]!], o = n[0] * (a[0] - cx) + n[1] * (a[1] - cy) + n[2] * (a[2] - cz), l = Math.hypot(...n) || 1; if (o < 0) gg.face([a, c, b], [[-n[0] / l, -n[1] / l, -n[2] / l]]); else gg.face([a, b, c], [[n[0] / l, n[1] / l, n[2] / l]]); };
    for (let i = 0; i < per.length; i++) for (let k = 0; k < rows - 1; k++) { const a = P(i, k), b = P(i + 1, k), c = P(i + 1, k + 1), d = P(i, k + 1); tri(g, a, b, c, 0, -30, 0); tri(g, a, c, d, 0, -30, 0); }
    const cone = (x: number, z: number, r: number, h: number, seed: number, seg = 11) => { const R = 6; const Q = (i: number, k: number): [number, number, number] => { const a = ((i % seg) / seg) * 6.283, q = k / R, rr = r * Math.pow(1 - q, 0.75) * (0.75 + 0.5 * j((i % seg) + seed, k)); return [x + Math.cos(a) * rr, -9 + h * q * (0.8 + 0.3 * j((i % seg) + seed, k + 3)), z + Math.sin(a) * rr * 0.8]; }; for (let i = 0; i < seg; i++) for (let k = 0; k < R; k++) { tri(g, Q(i, k), Q(i + 1, k), Q(i + 1, k + 1), x, -40, z); if (k < R - 1) tri(g, Q(i, k), Q(i + 1, k + 1), Q(i, k + 1), x, -40, z); } };
    cone(-86, 62, 9, 19, 3); cone(-96, 74, 6, 12, 9); cone(92, 70, 11, 24, 14); cone(78, -78, 8, 15, 21); cone(-90, -66, 7, 11, 27); cone(20, 92, 7, 13, 33); g.tile = 26; cone(-260, 330, 120, 62, 41, 17); cone(-120, 420, 90, 40, 55, 15); cone(330, 300, 150, 80, 63, 19); cone(420, -120, 100, 46, 71, 15); cone(-400, -90, 130, 58, 83, 17); cone(60, -430, 140, 50, 97, 17);
    const m = this.mats.make('island', 'rock', 'vertex'); const mesh = toMesh('island', g.parts.get('rock')!, this.scene, m, false); this.bakeVertices(mesh, g.parts.get('rock')!); const pr = mesh.getVerticesData('probe')!; const po = g.parts.get('rock')!.pos; for (let i = 0; i < pr.length / 3; i++) if (Math.abs(po[i * 3]!) > 60 || Math.abs(po[i * 3 + 2]!) > 50) { pr[i * 3] = 0.42; pr[i * 3 + 1] = 0.55; pr[i * 3 + 2] = 0.7; } mesh.setVerticesData('probe', pr, false, 3); mesh.freezeWorldMatrix(); m.freeze();
  }

  applyQuality(q: Quality) {
    this.quality = q; const p = this.pipeline; p.samples = q.msaa; p.fxaaEnabled = q.fxaa && q.msaa === 1; p.bloomEnabled = q.bloom; p.bloomScale = q.msaa > 1 ? 0.5 : 0.25; p.bloomKernel = q.msaa > 1 ? 56 : 30; p.sharpenEnabled = q.sharpen; this.setScale(q.scale); this.mats?.setAniso(q.aniso);
    this.shadows?.dispose(); const g = (this.shadows = new CascadedShadowGenerator(q.shadowSize, this.sun, true, this.camera)); g.numCascades = q.cascades; g.shadowMaxZ = q.shadowDist; g.lambda = 0.82; g.stabilizeCascades = true; g.cascadeBlendPercentage = q.cascades > 2 ? 0.06 : 0; g.usePercentageCloserFiltering = true; g.filteringQuality = q.msaa > 1 ? 0 : 1; g.bias = 0.004; g.normalBias = 0.012; g.depthClamp = true; g.autoCalcDepthBounds = false; g.freezeShadowCastersBoundingInfo = true; g.frustumEdgeFalloff = 1;
    const map = g.getShadowMap()!; map.renderList = [...this.casters]; map.refreshRate = q.shadowEvery; for (const m of this.dynamicCasters) map.renderList.push(m);
  }
  readonly dynamicCasters = new Set<Mesh>();
  addCaster(m: Mesh) { this.dynamicCasters.add(m); this.shadows?.getShadowMap()?.renderList?.push(m); }
  removeCaster(m: Mesh) { this.dynamicCasters.delete(m); const l = this.shadows?.getShadowMap()?.renderList; const i = l?.indexOf(m) ?? -1; if (i >= 0) l!.splice(i, 1); }
  setScale(s: number) { this.dyn = 1; this.engine.setHardwareScalingLevel(1 / Math.max(0.35, s * Math.min(1.5, window.devicePixelRatio || 1) / (s > 1 ? 1 : Math.max(1, Math.min(1.5, window.devicePixelRatio || 1))))); this.engine.resize(); this.baseScale = this.engine.getHardwareScalingLevel(); }
  private baseScale = 1;
  /** Dynamic resolution: trade pixels, never input latency, when the frame budget is blown. */
  dynamicResolution(dt: number, on: boolean) {
    const f = this.engine.getFps(); if (!on) { if (this.dyn !== 1) { this.dyn = 1; this.engine.setHardwareScalingLevel(this.baseScale); } return; }
    this.slow += dt; if (this.slow < 1.5) return; this.slow = 0; const old = this.dyn; if (f < 52) this.dyn = Math.max(0.6, this.dyn - 0.1); else if (f > 59 && this.dyn < 1) this.dyn = Math.min(1, this.dyn + 0.05); if (this.dyn !== old) this.engine.setHardwareScalingLevel(this.baseScale / this.dyn);
  }
  /** Horizontal FOV is defined at 16:9 and converted so wider or narrower windows keep the vertical framing. */
  setFov(hDeg: number) { const v = 2 * Math.atan(Math.tan((hDeg * Math.PI) / 360) / (16 / 9)), a = this.engine.getAspectRatio(this.camera); this.camera.fov = 2 * Math.atan(Math.tan(v / 2) * a); }
  render() { this.scene.render(); }
}
const tick = () => new Promise<void>((r) => setTimeout(r, 0));
export { StandardMaterial };
