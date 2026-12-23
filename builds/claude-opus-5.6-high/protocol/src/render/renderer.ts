import '@babylonjs/core/Engines/Extensions/engine.rawTexture';
import '@babylonjs/core/Engines/Extensions/engine.renderTarget';
import '@babylonjs/core/Engines/Extensions/engine.alpha';
import '@babylonjs/core/Engines/Extensions/engine.multiRender';
import '@babylonjs/core/Engines/Extensions/engine.dynamicTexture';
import '@babylonjs/core/PostProcesses/RenderPipeline/postProcessRenderPipelineManagerSceneComponent';
import '@babylonjs/core/Rendering/depthRendererSceneComponent';
import { VertexBuffer } from '@babylonjs/core/Buffers/buffer';
import { FreeCamera } from '@babylonjs/core/Cameras/freeCamera';
import { Constants } from '@babylonjs/core/Engines/constants';
import { Engine } from '@babylonjs/core/Engines/engine';
import { ImageProcessingConfiguration } from '@babylonjs/core/Materials/imageProcessingConfiguration';
import { ShaderMaterial } from '@babylonjs/core/Materials/shaderMaterial';
import { RawTexture } from '@babylonjs/core/Materials/Textures/rawTexture';
import { RawTexture2DArray } from '@babylonjs/core/Materials/Textures/rawTexture2DArray';
import { RenderTargetTexture } from '@babylonjs/core/Materials/Textures/renderTargetTexture';
import { Texture } from '@babylonjs/core/Materials/Textures/texture';
import { Color3, Color4 } from '@babylonjs/core/Maths/math.color';
import { Matrix, Vector3 } from '@babylonjs/core/Maths/math.vector';
import { Mesh } from '@babylonjs/core/Meshes/mesh';
import { DefaultRenderingPipeline } from '@babylonjs/core/PostProcesses/RenderPipeline/Pipelines/defaultRenderingPipeline';
import { Scene } from '@babylonjs/core/scene';
import type { UtilityId, WeaponId } from '../content/weapons';
import { isUtility, WEAPON_IDS, UTILITY_IDS } from '../content/weapons';
import { getAnnex, MAT, WORLD, type Sign } from '../map/annex';
import { buildMapMesh } from '../map/mapmesh';
import { LM_RANGE, PROBE, SUN, TEX_LAYERS, TEX_SIZE } from '../map/materials';
import type { FireSnap, Team, VeilSnap } from '../protocol/types';
import { collisionHash, CollisionWorld } from '../sim/collision';
import { Rng } from '../sim/math';
import { veilRadius } from '../sim/nades';
import { BONE, Pose, solvePose, type PoseIn } from '../sim/pose';
import { Particles, Quads, type Decal } from './fx';
import type { Geo } from './geo';
import { mat, mul, trs, type M4 } from './mat';
import { armsGeo, characterGeo, GUN_META, spikeGeo, utilGeo, weaponGeo } from './models';
import { GLOBAL_SAMPLERS, GLOBAL_UNIFORMS, MAX_VEILS } from './shaders';

export type Quality = 'low' | 'medium' | 'high';
export interface Finish { id: string; name: string; tint: [number, number, number] }
export const FINISHES: Finish[] = [
  { id: 'issue', name: 'Issue', tint: [1, 1, 1] }, { id: 'slate', name: 'Slate', tint: [0.42, 0.47, 0.55] }, { id: 'clay', name: 'Clay', tint: [1.05, 0.58, 0.4] }, { id: 'moss', name: 'Moss', tint: [0.55, 0.7, 0.42] }, { id: 'chalk', name: 'Chalk', tint: [1.45, 1.42, 1.34] },
];
export interface ActorDraw { key: number; team: Team; pose: PoseIn; weapon: WeaponId | UtilityId; spike: boolean; fade: number; flash?: number }
export interface ItemDraw { key: string; model: WeaponId | UtilityId | 'spike'; m: M4 }
export interface Eye { x: number; y: number; z: number; yaw: number; pitch: number; roll: number; fov: number }

const TEAM_COLOR: Record<string, Record<Team, [number, number, number]>> = {
  standard: { attack: [1, 0.5, 0.06], defend: [0.08, 0.78, 1] },
  highcontrast: { attack: [1, 0.85, 0.05], defend: [0.2, 0.35, 1] },
};

class Unit { // one mesh driven by up to 14 rigid bones
  bones = new Float32Array(16 * 14); amb = new Float32Array(18); mod = [1, 0, 1, 0]; tint = [1, 1, 1];
  constructor(public mesh: Mesh, public mat: ShaderMaterial, public depth: ShaderMaterial | null) {}
}

export class Renderer {
  engine: Engine; scene: Scene; cam: FreeCamera; pipe!: DefaultRenderingPipeline;
  quality: Quality = 'medium'; scale = 1;
  teamColors = TEAM_COLOR.standard;
  fx!: Particles; private qAlpha!: Quads; private qAdd!: Quads; private qDecal!: Quads; decals: Decal[] = []; private decalDirty = true;
  tracers: { ax: number; ay: number; az: number; bx: number; by: number; bz: number; age: number; life: number; w: number }[] = [];
  private mats: ShaderMaterial[] = [];
  private vp = new Matrix(); private sunVP = new Matrix(); private dynVP = new Matrix(); private vmVP = new Matrix(); private eyeV = new Vector3();
  private veil = new Array<number>(MAX_VEILS * 4).fill(0); private veilA = new Array<number>(MAX_VEILS * 4).fill(0.8); private veilN = 0;
  private tSun!: RenderTargetTexture; private tDyn!: RenderTargetTexture;
  private probes!: Uint8Array;
  private geos = new Map<string, Mesh>();
  private actors = new Map<number, { body: Unit; gun: Unit | null; gunId: string; pose: Pose; spike: Unit; team: Team }>();
  private items = new Map<string, { u: Unit; model: string }>();
  private vmGun: Unit | null = null; private vmGunId = ''; private vmArms: Record<Team, Unit> | null = null;
  finish: [number, number, number] = [1, 1, 1];
  time = 0; exposure = 1; drawCalls = 0;
  private worldMat!: ShaderMaterial;
  mapHash = '';
  private phys!: CollisionWorld;

  constructor(public canvas: HTMLCanvasElement) {
    this.engine = new Engine(canvas, false, { preserveDrawingBuffer: false, stencil: false, antialias: false, powerPreference: 'high-performance', audioEngine: false }, false);
    if (this.engine.webGLVersion < 2) throw new Error('WebGL 2 is required');
    this.scene = new Scene(this.engine); const s = this.scene;
    s.autoClear = true; s.clearColor = new Color4(0.5, 0.6, 0.7, 1); s.skipPointerMovePicking = true; s.detachControl(); s.collisionsEnabled = false; s.lightsEnabled = false; s.shadowsEnabled = false; s.particlesEnabled = false; s.skeletonsEnabled = false; s.fogEnabled = false;
    this.cam = new FreeCamera('eye', new Vector3(0, 2, 0), s); this.cam.minZ = 0.05; this.cam.maxZ = 220; this.cam.inputs.clear();
  }

  private mk(name: string, attrs: string[], uniforms: string[] = [], samplers: string[] = [], alpha = false, global = true): ShaderMaterial {
    const m = new ShaderMaterial(name + this.mats.length, this.scene, { vertex: name, fragment: name }, { attributes: attrs, uniforms: [...GLOBAL_UNIFORMS, ...uniforms], samplers: [...GLOBAL_SAMPLERS, ...samplers], needAlphaBlending: alpha }); m.sideOrientation = Constants.MATERIAL_ClockWiseSideOrientation;
    if (global) { m.setMatrix('uVP', this.vp); m.setVector3('uEye', this.eyeV); m.setMatrix('uSunVP', this.sunVP); m.setMatrix('uDynVP', this.dynVP); m.setArray4('uVeil', this.veil); m.setArray4('uVeilA', this.veilA); m.setFloat('uTime', 0); m.setFloat('uVeilN', 0); if (this.tSun) { m.setTexture('tSun', this.tSun); m.setTexture('tDyn', this.tDyn); } this.mats.push(m); }
    return m;
  }

  async load(step: (p: number, label: string) => void) {
    const base = './'; step(0.05, 'Fetching surfaces');
    const bitmap = async (u: string) => { const r = await fetch(base + u); if (!r.ok) throw new Error(`Missing asset ${u}`); const b = await createImageBitmap(await r.blob(), { colorSpaceConversion: 'none', premultiplyAlpha: 'none' }); const c = new OffscreenCanvas(b.width, b.height), x = c.getContext('2d', { willReadFrequently: true })!; x.drawImage(b, 0, 0); return { d: new Uint8Array(x.getImageData(0, 0, b.width, b.height).data.buffer), w: b.width, h: b.height }; };
    const [alb, nrm, lm, pb, meta] = await Promise.all([bitmap('tex/albedo.webp'), bitmap('tex/normal.webp'), bitmap('bake/light.webp'), fetch(base + 'bake/probes.bin').then((r) => r.arrayBuffer()), fetch(base + 'bake/meta.json').then((r) => r.json())]);
    step(0.45, 'Building Aperture Annex');
    this.probes = new Uint8Array(pb);
    const map = getAnnex(); this.mapHash = collisionHash(map.solids);
    if (meta.hash !== this.mapHash) throw new Error('Asset checksum mismatch: lighting does not match the map');
    const E = this.engine, S = this.scene;

    // sun maps
    const mkShadow = (n: string, size: number) => { const t = new RenderTargetTexture(n, size, S, { generateMipMaps: false, type: Constants.TEXTURETYPE_FLOAT, format: Constants.TEXTUREFORMAT_RGBA, samplingMode: Texture.NEAREST_NEAREST, generateDepthBuffer: true }); t.clearColor = new Color4(1, 1, 1, 1); t.wrapU = t.wrapV = Texture.CLAMP_ADDRESSMODE; t.ignoreCameraViewport = true; t.renderParticles = false; t.renderList = []; S.customRenderTargets.push(t); return t; };
    this.tSun = mkShadow('sun', 4096); this.tDyn = mkShadow('dyn', 1024);
    this.lightMatrix(this.sunVP, 0, 0, 0, 52);

    // world
    this.phys = new CollisionWorld(map.solids);
    const mm = buildMapMesh(map.solids, this.phys);
    if (mm.lmH !== meta.h) throw new Error('Asset checksum mismatch: lightmap layout');
    const arr = (d: Uint8Array) => { const t = new RawTexture2DArray(d, TEX_SIZE, TEX_SIZE, TEX_LAYERS, Constants.TEXTUREFORMAT_RGBA, S, true, false, Texture.TRILINEAR_SAMPLINGMODE); t.wrapU = t.wrapV = Texture.WRAP_ADDRESSMODE; t.anisotropicFilteringLevel = 8; return t; };
    const tLM = RawTexture.CreateRGBATexture(lm.d, lm.w, lm.h, S, false, false, Texture.BILINEAR_SAMPLINGMODE); tLM.wrapU = tLM.wrapV = Texture.CLAMP_ADDRESSMODE;
    const wm = (this.worldMat = this.mk('world', ['position', 'normal', 'uv', 'uv2', 'aFace', 'color'], ['uDetail'], ['tAlb', 'tNrm', 'tLM'])); wm.setTexture('tAlb', arr(alb.d)); wm.setTexture('tNrm', arr(nrm.d)); wm.setTexture('tLM', tLM); wm.setFloat('uDetail', 1);
    const pre = this.mk('pre', ['position']); pre.disableColorWrite = true; this.mesh('prepass', { position: [mm.pos, 3] }, mm.idx, pre); wm.depthFunction = Constants.LEQUAL;
    const w = this.mesh('world', { position: [mm.pos, 3], normal: [mm.nrm, 3], uv: [mm.uv, 2], uv2: [mm.lm, 2], aFace: [mm.face, 4], color: [mm.col, 4] }, mm.idx, wm);
    const dm = this.mk('depth', ['position'], ['uLVP'], [], false, false); dm.setMatrix('uLVP', this.sunVP); dm.backFaceCulling = false; this.tSun.renderList!.push(w); this.tSun.setMaterialForRendering(w, dm);
    step(0.62, 'Growing hydroponics'); await tick();
    const leaf = this.leaves(); this.tSun.renderList!.push(leaf); this.tSun.setMaterialForRendering(leaf, dm);
    this.glass(); this.sky(); this.signs(map.signs); this.tSun.refreshRate = RenderTargetTexture.REFRESHRATE_RENDER_ONCE;

    step(0.74, 'Assembling equipment'); await tick();
    const fxA = this.mk('fx', ['position', 'uv', 'color', 'aKind'], [], [], true), fxB = this.mk('fx', ['position', 'uv', 'color', 'aKind'], [], [], true), dc = this.mk('decal', ['position', 'uv', 'color', 'aKind'], [], [], true);
    fxB.alphaMode = Constants.ALPHA_ADD; for (const m of [fxA, fxB, dc]) { m.backFaceCulling = false; m.disableDepthWrite = true; } dc.zOffset = -1.5;
    this.qDecal = new Quads('decals', S, E, dc, 700, 1); this.qAlpha = new Quads('fxa', S, E, fxA, 1500, 5); this.qAdd = new Quads('fxb', S, E, fxB, 1500, 6); this.fx = new Particles(this.qAlpha, this.qAdd);
    for (const t of ['attack', 'defend'] as const) this.geoMesh('char:' + t, () => characterGeo(t));
    for (const id of WEAPON_IDS) this.geoMesh(id, () => weaponGeo(id)); for (const id of UTILITY_IDS) this.geoMesh(id, () => utilGeo(id)); this.geoMesh('spike', spikeGeo);
    this.vmArms = { attack: this.unit('arms:attack', () => armsGeo('attack'), false), defend: this.unit('arms:defend', () => armsGeo('defend'), false) };
    for (const u of Object.values(this.vmArms)) { u.mat.setMatrix('uVP', this.vmVP); u.mat.setFloat('uView', 1); u.mesh.isVisible = false; }

    // post
    const p = (this.pipe = new DefaultRenderingPipeline('post', true, S, [this.cam])); p.samples = 4; p.fxaaEnabled = false; p.bloomEnabled = true; p.bloomThreshold = 1.5; p.bloomWeight = 0.22; p.bloomKernel = 48; p.bloomScale = 0.5; p.imageProcessingEnabled = true; p.imageProcessing.toneMappingEnabled = true; p.imageProcessing.toneMappingType = ImageProcessingConfiguration.TONEMAPPING_ACES; p.imageProcessing.exposure = 1; p.imageProcessing.contrast = 1.1; p.imageProcessing.vignetteEnabled = true; p.imageProcessing.vignetteWeight = 1.1; p.imageProcessing.vignetteColor = new Color4(0, 0, 0, 0); p.imageProcessing.vignetteBlendMode = ImageProcessingConfiguration.VIGNETTEMODE_MULTIPLY;
    step(0.86, 'Compiling shaders'); await tick();
    this.setQuality(this.quality, this.scale); step(1, 'Ready');
  }

  /** Resolution factor lowered automatically when the GPU cannot hold the frame rate. */
  auto = 1;
  setQuality(q: Quality, scale = 1) {
    this.quality = q; this.scale = scale; const dpr = Math.min(window.devicePixelRatio || 1, q === 'high' ? 1.5 : 1);
    this.engine.setHardwareScalingLevel(1 / (dpr * scale * this.auto * (q === 'low' ? 0.8 : 1)));
    if (this.pipe) { this.pipe.samples = q === 'low' ? 1 : q === 'medium' ? 2 : 4; this.pipe.fxaaEnabled = q !== 'high'; this.pipe.bloomEnabled = q !== 'low'; }
    this.worldMat?.setFloat('uDetail', q === 'low' ? 0.6 : 1); if (this.fx) this.fx.cap = q === 'low' ? 500 : 1400; this.engine.resize();
  }
  setPalette(id: string) { this.teamColors = TEAM_COLOR[id] ?? TEAM_COLOR.standard; }

  private mesh(name: string, bufs: Record<string, [Float32Array | number[], number]>, idx: Uint32Array | number[], m: ShaderMaterial): Mesh {
    const o = new Mesh(name, this.scene); for (const [k, [d, n]] of Object.entries(bufs)) o.setVerticesBuffer(new VertexBuffer(this.engine, d, k, false, false, n)); o.setIndices(idx as Uint32Array, bufs.position[0].length / 3); o.material = m; o.alwaysSelectAsActiveMesh = true; o.isPickable = false; o.doNotSyncBoundingInfo = true; o.freezeWorldMatrix(); return o;
  }
  private geoMesh(key: string, make: () => Geo): Mesh {
    let b = this.geos.get(key); if (b) return b; const g = make();
    b = this.mesh(key, { position: [new Float32Array(g.pos), 3], normal: [new Float32Array(g.nrm), 3], color: [new Float32Array(g.col), 4], aMat: [new Float32Array(g.mat), 4] }, new Uint32Array(g.idx), null as unknown as ShaderMaterial); b.setEnabled(false); this.geos.set(key, b); return b;
  }
  private unit(key: string, make: () => Geo, cast = true): Unit {
    const m = this.geoMesh(key, make).clone(key + '#', null)!; m.setEnabled(true); m.alwaysSelectAsActiveMesh = true; m.isPickable = false; m.freezeWorldMatrix();
    const mt = this.mk('actor', ['position', 'normal', 'color', 'aMat'], ['uBones', 'uAmb', 'uTeam', 'uView', 'uMod', 'uTint']); m.material = mt; mt.setFloat('uView', 0); mt.setColor3('uTeam', new Color3(1, 1, 1));
    let d: ShaderMaterial | null = null; const u = new Unit(m, mt, null);
    const bind = (x: ShaderMaterial, full: boolean) => x.onBindObservable.add(() => { const e = x.getEffect(); if (!e) return; e.setMatrices('uBones', u.bones); if (full) { e.setFloatArray3('uAmb', u.amb); e.setFloat4('uMod', u.mod[0], u.mod[1], u.mod[2], u.mod[3]); e.setFloat3('uTint', u.tint[0], u.tint[1], u.tint[2]); } });
    bind(mt, true); if (cast) { d = this.mk('actorDepth', ['position', 'aMat'], ['uLVP', 'uBones'], [], false, false); d.setMatrix('uLVP', this.dynVP); d.backFaceCulling = false; bind(d, false); this.tDyn.renderList!.push(m); this.tDyn.setMaterialForRendering(m, d); u.depth = d; }
    return u;
  }
  private drop(u: Unit) { const l = this.tDyn.renderList!, i = l.indexOf(u.mesh); if (i >= 0) l.splice(i, 1); this.mats = this.mats.filter((m) => m !== u.mat); u.mesh.dispose(false, false); u.mat.dispose(); u.depth?.dispose(); }

  // ---------------------------------------------------------------- static dressing
  private lightMatrix(out: Matrix, x: number, y: number, z: number, r: number) {
    const d = SUN.dir, v = Matrix.LookAtLH(new Vector3(x + d[0] * 70, y + d[1] * 70, z + d[2] * 70), new Vector3(x, y, z), new Vector3(0, 1, 0)); v.multiplyToRef(Matrix.OrthoLH(r * 2, r * 2, 1, 140), out);
  }
  /** Interpolated baked ambient cube at a point (irradiance). */
  ambient(x: number, y: number, z: number, out: Float32Array) {
    const gx = Math.max(0, Math.min(PROBE.nx - 1.001, (x - WORLD.x0) / PROBE.step - 0.5)), gz = Math.max(0, Math.min(PROBE.nz - 1.001, (z - WORLD.z0) / PROBE.step - 0.5)), ys = PROBE.ys; const l = y < ys[1] ? 0 : 1, fy = Math.max(0, Math.min(1, (y - ys[l]) / (ys[l + 1] - ys[l]))), ix = Math.floor(gx), iz = Math.floor(gz), fx = gx - ix, fz = gz - iz; out.fill(0);
    for (let c = 0; c < 8; c++) { const a = c & 1, b = (c >> 1) & 1, h = c >> 2, w = (a ? fx : 1 - fx) * (b ? fz : 1 - fz) * (h ? fy : 1 - fy); if (w < 1e-4) continue; const o = ((l + h) * PROBE.nz * PROBE.nx + (iz + b) * PROBE.nx + ix + a) * 18; for (let k = 0; k < 18; k++) { const v = this.probes[o + k] / 255; out[k] += w * v * v * LM_RANGE; } }
  }
  private leaves(): Mesh {
    const pos: number[] = [], nrm: number[] = [], col: number[] = [], idx: number[] = [], amb = new Float32Array(18), rng = new Rng(7);
    const V = (x: number, y: number, z: number, n: number[], c: number[], a: number) => { pos.push(x, y, z); nrm.push(...n); col.push(...c, a); return pos.length / 3 - 1; };
    for (const s of getAnnex().solids) {
      if (s.surface !== 'foliage') continue; const x0 = s.x - s.hx, x1 = s.x + s.hx, y0 = s.y - s.hy, y1 = s.y + s.hy, z0 = s.z - s.hz, z1 = s.z + s.hz;
      this.ambient(s.x, y1 + 0.3, s.z, amb); const lum = Math.sqrt(Math.min(1, ((amb[6] + amb[7] + amb[8]) / 3) / LM_RANGE)), E = lum * lum;
      // dense dark core fills the authoritative volume so what looks opaque is opaque
      const m = 0.1, c = [0.03, 0.075, 0.022]; for (const [n, q] of [[[1, 0, 0], [[x1 - m, y0, z0 + m], [x1 - m, y0, z1 - m], [x1 - m, y1 - m, z1 - m], [x1 - m, y1 - m, z0 + m]]], [[-1, 0, 0], [[x0 + m, y0, z1 - m], [x0 + m, y0, z0 + m], [x0 + m, y1 - m, z0 + m], [x0 + m, y1 - m, z1 - m]]], [[0, 0, 1], [[x1 - m, y0, z1 - m], [x0 + m, y0, z1 - m], [x0 + m, y1 - m, z1 - m], [x1 - m, y1 - m, z1 - m]]], [[0, 0, -1], [[x0 + m, y0, z0 + m], [x1 - m, y0, z0 + m], [x1 - m, y1 - m, z0 + m], [x0 + m, y1 - m, z0 + m]]], [[0, 1, 0], [[x0 + m, y1 - m, z0 + m], [x1 - m, y1 - m, z0 + m], [x1 - m, y1 - m, z1 - m], [x0 + m, y1 - m, z1 - m]]]] as [number[], number[][]][]) { const i = q.map((p) => V(p[0], p[1], p[2], n, c, E * 0.6))[0]; idx.push(i, i + 1, i + 2, i, i + 2, i + 3); }
      const area = 2 * (s.hx * 2 + s.hz * 2) * s.hy * 2 + s.hx * s.hz * 4, N = Math.round(area * 62); const hue = rng.next();
      for (let i = 0; i < N; i++) {
        const f = rng.next() * area, top = f < s.hx * s.hz * 4; let x = rng.range(x0, x1), y = rng.range(y0, y1), z = rng.range(z0, z1), nx = 0, nz = 0; if (top) y = y1 - rng.next() * 0.1; else if (rng.next() < (s.hz * 2) / (s.hx * 2 + s.hz * 2)) { nx = rng.next() < 0.5 ? -1 : 1; x = nx > 0 ? x1 - rng.next() * 0.09 : x0 + rng.next() * 0.09; } else { nz = rng.next() < 0.5 ? -1 : 1; z = nz > 0 ? z1 - rng.next() * 0.09 : z0 + rng.next() * 0.09; }
        const a = rng.next() * 6.283, L = rng.range(0.12, 0.22), W = L * rng.range(0.3, 0.46); const side = nx || nz; let dx = (nx ? 0.12 : Math.cos(a)) * 0.8 + nx * 0.22, dy = side ? rng.range(-1, 0.55) : rng.range(0.1, 1.1), dz = (nz ? 0.12 : Math.sin(a)) * 0.8 + nz * 0.22; if (side) { if (nx) dz = Math.sin(a) * 0.9; else dx = Math.cos(a) * 0.9; } const dl = Math.hypot(dx, dy, dz); dx /= dl; dy /= dl; dz /= dl; let sx = -dz, sz = dx; const sl = Math.hypot(sx, sz) || 1; sx /= sl; sz /= sl; const ux = dy * sz, uy = dz * sx - dx * sz, uz = -dy * sx, ug = uy < 0 ? -1 : 1; const n = [ux * ug * 0.6 + nx * 0.9, uy * ug * 0.6 + 0.35, uz * ug * 0.6 + nz * 0.9], nl = Math.hypot(...n), nn = n.map((v) => v / nl);
        const g = rng.range(0.55, 1.15), yellow = rng.next() * 0.5 + hue * 0.3, cc = [(0.1 + yellow * 0.16) * g, (0.28 + yellow * 0.1) * g, 0.055 * g], e = E * (0.55 + 0.45 * ((y - y0) / (y1 - y0))); const cl = (v: number, p: number, q: number) => Math.min(q, Math.max(p, v));
        const b = V(x, y, z, nn, cc.map((v) => v * 0.7), e), tx = cl(x + dx * L, x0 - 0.03, x1 + 0.03), ty = cl(y + dy * L, y0, y1 + 0.03), tz = cl(z + dz * L, z0 - 0.03, z1 + 0.03); V(x + dx * L * 0.45 + sx * W * 0.5 + ux * ug * 0.012, y + dy * L * 0.45 + uy * ug * 0.012, z + dz * L * 0.45 + sz * W * 0.5 + uz * ug * 0.012, nn, cc, e); V(tx, ty, tz, nn, cc.map((v) => v * 1.15), e); V(x + dx * L * 0.45 - sx * W * 0.5 + ux * ug * 0.012, y + dy * L * 0.45 + uy * ug * 0.012, z + dz * L * 0.45 - sz * W * 0.5 + uz * ug * 0.012, nn, cc, e); idx.push(b, b + 1, b + 2, b, b + 2, b + 3);
      }
    }
    const m = this.mk('leaf', ['position', 'normal', 'color']); m.backFaceCulling = false;
    return this.mesh('leaves', { position: [new Float32Array(pos), 3], normal: [new Float32Array(nrm), 3], color: [new Float32Array(col), 4] }, new Uint32Array(idx), m);
  }
  private glass() {
    const pos: number[] = [], nrm: number[] = [], idx: number[] = [];
    for (const s of getAnnex().solids) {
      if (s.mat !== MAT.glass) continue; const ax = s.hx < s.hy && s.hx < s.hz ? 0 : s.hy < s.hz ? 1 : 2, n = [0, 0, 0]; n[ax] = 1; const h = [s.hx, s.hy, s.hz], u = [(ax + 1) % 3, (ax + 2) % 3], b = pos.length / 3; const c = [s.x, s.y - (ax === 1 ? s.hy : 0), s.z];
      for (const [i, j] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { const p = [...c]; p[u[0]] += i * h[u[0]]; p[u[1]] += j * h[u[1]]; pos.push(...p); nrm.push(...n); } idx.push(b, b + 1, b + 2, b, b + 2, b + 3);
    }
    const m = this.mk('glass', ['position', 'normal'], [], [], true); m.backFaceCulling = false; m.disableDepthWrite = true; const o = this.mesh('glass', { position: [new Float32Array(pos), 3], normal: [new Float32Array(nrm), 3] }, new Uint32Array(idx), m); o.alphaIndex = 2;
  }
  private sky() {
    const p: number[] = [], i: number[] = [], N = 24, H = 14; for (let y = 0; y <= H; y++) for (let x = 0; x <= N; x++) { const a = (x / N) * Math.PI * 2, b = (y / H - 0.5) * Math.PI; p.push(Math.cos(b) * Math.cos(a), Math.sin(b), Math.cos(b) * Math.sin(a)); } for (let y = 0; y < H; y++) for (let x = 0; x < N; x++) { const a = y * (N + 1) + x, b = a + N + 1; i.push(a, b, a + 1, a + 1, b, b + 1); }
    const m = this.mk('sky', ['position']); m.backFaceCulling = false; m.disableDepthWrite = true; m.depthFunction = Constants.LEQUAL; this.mesh('sky', { position: [new Float32Array(p), 3] }, new Uint32Array(i), m);
  }
  private signs(list: Sign[]) {
    const W = 2048, c = document.createElement('canvas'); c.width = c.height = W; const x = c.getContext('2d', { willReadFrequently: true })!; let px = 4, py = 4, sh = 0; const pos: number[] = [], uv: number[] = [], col: number[] = [], idx: number[] = [], amb = new Float32Array(18);
    for (const s of list) {
      const ppm = Math.min(150, 620 / s.w), w = Math.round(s.w * ppm), h = Math.round(s.h * ppm); if (px + w + 4 > W) { px = 4; py += sh + 6; sh = 0; } sh = Math.max(sh, h);
      x.save(); x.translate(px, py); x.beginPath(); x.rect(0, 0, w, h); x.clip();
      const plate = s.style === 'plate'; if (s.bg) { x.fillStyle = s.bg; if (s.w === s.h) { x.beginPath(); const k = h * 0.16; x.moveTo(k, 0); x.lineTo(w, 0); x.lineTo(w, h - k); x.lineTo(w - k, h); x.lineTo(0, h); x.lineTo(0, k); x.fill(); } else x.fillRect(0, 0, w, h); if (plate) { x.fillStyle = s.color; x.fillRect(0, h - Math.max(3, h * 0.07), w, h * 0.07); } }
      x.fillStyle = s.color; x.textAlign = 'center'; x.textBaseline = 'middle'; let fs = h * (plate ? 0.66 : 0.84); x.font = `700 ${fs}px "Saira Condensed", "Arial Narrow", sans-serif`; const tw = x.measureText(s.text).width, lim = w * 0.9; if (tw > lim) { fs *= lim / tw; x.font = `700 ${fs}px "Saira Condensed", "Arial Narrow", sans-serif`; } x.fillText(s.text, w / 2, h * 0.54); x.restore();
      const n = [-Math.sin(s.yaw), 0, -Math.cos(s.yaw)], r = [Math.cos(s.yaw), 0, -Math.sin(s.yaw)], fl = s.style === 'floor'; this.ambient(s.x + n[0] * 0.6, s.y, s.z + n[2] * 0.6, amb); const ax = fl ? 6 : Math.abs(n[0]) > 0.5 ? (n[0] > 0 ? 0 : 3) : n[2] > 0 ? 12 : 15; const b = pos.length / 3;
      for (const [i, j] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { if (fl) pos.push(s.x + (i * s.w) / 2, s.y, s.z + (j * s.h) / 2); else pos.push(s.x + (r[0] * i * s.w) / 2 + n[0] * 0.03, s.y + (j * s.h) / 2, s.z + (r[2] * i * s.w) / 2 + n[2] * 0.03); uv.push((px + ((i + 1) / 2) * w) / W, (py + ((1 - j) / 2) * h) / W); for (let k = 0; k < 3; k++) col.push((amb[ax + k] + 0.35) / LM_RANGE); col.push(fl ? 1 : 0); }
      idx.push(b, b + 1, b + 2, b, b + 2, b + 3); px += w + 6;
    }
    const t = RawTexture.CreateRGBATexture(new Uint8Array(x.getImageData(0, 0, W, W).data.buffer), W, W, this.scene, true, false, Texture.TRILINEAR_SAMPLINGMODE); t.anisotropicFilteringLevel = 8;
    const m = this.mk('sign', ['position', 'uv', 'color'], [], ['tSign'], true); m.setTexture('tSign', t); m.backFaceCulling = false; m.disableDepthWrite = true; m.zOffset = -1; const o = this.mesh('signs', { position: [new Float32Array(pos), 3], uv: [new Float32Array(uv), 2], color: [new Float32Array(col), 4] }, new Uint32Array(idx), m); o.alphaIndex = 0;
  }

  // ---------------------------------------------------------------- dynamic objects
  setActors(list: ActorDraw[]) {
    const keep = new Set<number>();
    for (const a of list) {
      keep.add(a.key); let v = this.actors.get(a.key);
      if (v && v.team !== a.team) { this.drop(v.body); this.drop(v.spike); if (v.gun) this.drop(v.gun); this.actors.delete(a.key); v = undefined; }
      if (!v) { v = { body: this.unit('char:' + a.team, () => characterGeo(a.team)), gun: null, gunId: '', pose: new Pose(), spike: this.unit('spike', spikeGeo), team: a.team }; this.actors.set(a.key, v); }
      if (v.gunId !== a.weapon) { if (v.gun) this.drop(v.gun); v.gunId = a.weapon; v.gun = this.unit(a.weapon, () => (isUtility(a.weapon) ? utilGeo(a.weapon) : weaponGeo(a.weapon as WeaponId))); }
      solvePose(v.pose, a.pose); v.body.bones.set(v.pose.m); const c = this.teamColors[a.team]; const col = new Color3(...c);
      this.ambient(a.pose.x, a.pose.y + 1.1, a.pose.z, v.body.amb); v.body.mat.setColor3('uTeam', col); v.body.mod[1] = a.fade; v.body.mod[0] = a.pose.death ? Math.max(0, 1 - a.pose.death * 0.85) : 1;
      const g = v.gun!; for (let i = 0; i < 4; i++) g.bones.set(v.pose.m.subarray(BONE.weapon * 16, BONE.weapon * 16 + 16), i * 16); g.amb.set(v.body.amb); g.mat.setColor3('uTeam', col); g.mesh.isVisible = !a.pose.act && !(a.pose.death && a.pose.death > 0); g.mod[1] = a.fade;
      v.spike.mesh.isVisible = a.spike && !a.pose.death; if (a.spike) { trs(T0, 0, 0.3, -0.27, 0, -Math.PI / 2, 0, 0.72); mul(T0, v.pose.m.subarray(BONE.torso * 16, BONE.torso * 16 + 16) as M4, T0); v.spike.bones.set(T0); v.spike.amb.set(v.body.amb); }
    }
    for (const [k, v] of this.actors) if (!keep.has(k)) { this.drop(v.body); this.drop(v.spike); if (v.gun) this.drop(v.gun); this.actors.delete(k); }
  }
  /** World position of a bone-attached muzzle for remote shot effects. */
  muzzleOf(key: number): { x: number; y: number; z: number } | null { const v = this.actors.get(key); if (!v || isUtility(v.gunId)) return null; const m = v.pose.m, o = BONE.weapon * 16, g = GUN_META[v.gunId as WeaponId]; return { x: m[o + 12] + m[o + 4] * g.bore + m[o + 8] * g.muzzle, y: m[o + 13] + m[o + 5] * g.bore + m[o + 9] * g.muzzle, z: m[o + 14] + m[o + 6] * g.bore + m[o + 10] * g.muzzle }; }
  setItems(list: ItemDraw[]) {
    const keep = new Set<string>();
    for (const i of list) { keep.add(i.key); let v = this.items.get(i.key); if (!v) { v = { model: i.model, u: this.unit(i.model, () => (i.model === 'spike' ? spikeGeo() : isUtility(i.model) ? utilGeo(i.model) : weaponGeo(i.model as WeaponId))) }; this.items.set(i.key, v); } for (let k = 0; k < 4; k++) v.u.bones.set(i.m, k * 16); this.ambient(i.m[12], i.m[13] + 0.4, i.m[14], v.u.amb); }
    for (const [k, v] of this.items) if (!keep.has(k)) { this.drop(v.u); this.items.delete(k); }
  }
  setViewmodel(team: Team | null, weapon: WeaponId | UtilityId, parts: Float32Array, arms: Float32Array, eye: Eye, sunlit: number, lefty: boolean) {
    if (!this.vmArms) return; for (const t of ['attack', 'defend'] as const) this.vmArms[t].mesh.isVisible = t === team;
    if (this.vmGun) this.vmGun.mesh.isVisible = !!team; if (!team) return;
    if (this.vmGunId !== weapon) { if (this.vmGun) this.drop(this.vmGun); this.vmGunId = weapon; this.vmGun = this.unit(weapon, () => (isUtility(weapon) ? utilGeo(weapon) : weaponGeo(weapon as WeaponId)), false); this.vmGun.mat.setMatrix('uVP', this.vmVP); this.vmGun.mat.setFloat('uView', 1); }
    const a = this.vmArms[team], g = this.vmGun!; g.bones.set(parts); a.bones.set(arms); this.ambient(eye.x, eye.y - 0.2, eye.z, a.amb); g.amb.set(a.amb); const col = new Color3(...this.teamColors[team]); a.mat.setColor3('uTeam', col); g.mat.setColor3('uTeam', col); a.mod[2] = g.mod[2] = sunlit; g.tint = this.finish; g.mesh.isVisible = true; void lefty;
  }
  setVeils(v: VeilSnap[]) { this.veilN = Math.min(MAX_VEILS, v.length); const amb = TMP; for (let i = 0; i < this.veilN; i++) { const s = v[i]; this.veil[i * 4] = s.x; this.veil[i * 4 + 1] = s.y; this.veil[i * 4 + 2] = s.z; this.veil[i * 4 + 3] = Math.max(0.01, veilRadius(s.age, s.life, s.r)); this.ambient(s.x, s.y, s.z, amb); const lum = 0.34 + Math.min(1.25, (amb[6] + amb[7] + amb[8]) / 6) * 0.55; this.veilA[i * 4] = lum * 0.96; this.veilA[i * 4 + 1] = lum; this.veilA[i * 4 + 2] = lum * 1.04; } }
  addDecal(d: Decal) { this.decals.push(d); if (this.decals.length > 120) this.decals.shift(); this.decalDirty = true; }
  sunAt(x: number, y: number, z: number) { return this.phys?.raycast(x, y, z, SUN.dir[0], SUN.dir[1], SUN.dir[2], 80, (s) => s.surface === 'glass') ? 0 : 1; }

  // ---------------------------------------------------------------- frame
  frame(dt: number, e: Eye, fires: FireSnap[], vmFov: number, pulses: { x: number; y: number; z: number; r: number; a: number; c: number[] }[] = []) {
    this.time += dt; const w = this.engine.getRenderWidth(), h = this.engine.getRenderHeight(), asp = w / Math.max(1, h);
    const c = this.cam; c.position.set(e.x, e.y, e.z); c.rotation.set(-e.pitch, e.yaw, -e.roll); c.fov = e.fov;
    const m = trs(CAM, e.x, e.y, e.z, e.yaw, e.pitch, e.roll); const V = VIEW, t = [e.x, e.y, e.z];
    // inverse of a rigid camera transform
    const a: number[] = []; for (let col = 0; col < 3; col++) { a[col] = m[col * 4]; a[4 + col] = m[col * 4 + 1]; a[8 + col] = m[col * 4 + 2]; a[12 + col] = -(m[col * 4] * t[0] + m[col * 4 + 1] * t[1] + m[col * 4 + 2] * t[2]); } a[3] = a[7] = a[11] = 0; a[15] = 1; Matrix.FromArrayToRef(a, 0, V);
    V.multiplyToRef(Matrix.PerspectiveFovLH(e.fov, asp, 0.05, 220), this.vp); V.multiplyToRef(Matrix.PerspectiveFovLH(vmFov, asp, 0.02, 220), this.vmVP); this.eyeV.set(e.x, e.y, e.z);
    // dynamic shadow map follows the eye, snapped to texels to avoid shimmer
    const f = [m[8], m[10]], R = 22, sx = Math.round((e.x + f[0] * 13) * 4) / 4, sz = Math.round((e.z + f[1] * 13) * 4) / 4; this.lightMatrix(this.dynVP, sx, 0, sz, R);
    for (const q of this.mats) { q.setFloat('uTime', this.time); q.setFloat('uVeilN', this.veilN); }
    // bounded eye adaptation
    this.ambient(e.x, e.y, e.z, TMP); let lum = 0; for (let i = 0; i < 18; i++) lum += TMP[i]; lum /= 18; const want = Math.max(0.92, Math.min(1.75, 1.95 / Math.pow(0.4 + lum, 0.55))); this.exposure += (want - this.exposure) * (1 - Math.exp(-dt * 1.6)); if (this.pipe) this.pipe.imageProcessing.exposure = this.exposure;

    // tracers + particles
    this.qAlpha.begin(); this.qAdd.begin(); const r = [m[0], m[1], m[2]], u = [m[4], m[5], m[6]];
    this.fx.update(dt, r, u, e);
    for (const q of this.tracers) { q.age += dt; const L = Math.hypot(q.bx - q.ax, q.by - q.ay, q.bz - q.az) || 1, d = [(q.bx - q.ax) / L, (q.by - q.ay) / L, (q.bz - q.az) / L], head = Math.min(L, (q.age / q.life) * (L + 6)), tail = Math.max(0, head - 7); if (head - tail < 0.2) continue; const mid = (head + tail) / 2, hl = (head - tail) / 2, p = [q.ax + d[0] * mid, q.ay + d[1] * mid, q.az + d[2] * mid]; let s = [d[1] * (p[2] - e.z) - d[2] * (p[1] - e.y), d[2] * (p[0] - e.x) - d[0] * (p[2] - e.z), d[0] * (p[1] - e.y) - d[1] * (p[0] - e.x)]; const sl = Math.hypot(...s) || 1; s = s.map((v) => (v / sl) * q.w); this.qAdd.add(p[0], p[1], p[2], s[0], s[1], s[2], d[0] * hl, d[1] * hl, d[2] * hl, 3.2, 2.5, 1.5, 0.55, 2, 0); }
    this.tracers = this.tracers.filter((q) => q.age < q.life);
    this.qAlpha.end(); this.qAdd.end();
    const now = this.time; if (this.decals.some((d) => d.until < now)) { this.decals = this.decals.filter((d) => d.until >= now); this.decalDirty = true; }
    if (this.decalDirty || fires.length || pulses.length || this.hadGround) {
      const D = this.qDecal; D.begin(); for (const d of this.decals) { const hx = Math.abs(d.ny) > 0.9 ? 1 : 0; let ax = hx ? 1 : d.nz, az = hx ? 0 : -d.nx; const al = Math.hypot(ax, az) || 1; ax /= al; az /= al; const bx = d.ny * az, by = d.nz * ax - d.nx * az, bz = -d.ny * ax; const c2 = Math.cos(d.seed * 6.28) * d.s, s2 = Math.sin(d.seed * 6.28) * d.s; D.add(d.x + d.nx * 0.006, d.y + d.ny * 0.006, d.z + d.nz * 0.006, ax * c2 + bx * s2, by * s2, az * c2 + bz * s2, bx * c2 - ax * s2, by * c2, bz * c2 - az * s2, d.r, d.g, d.b, d.a, d.kind, d.seed); }
      for (const q of fires) this.fireCells(q); for (const q of pulses) D.add(q.x, q.y + 0.03, q.z, q.r, 0, 0, 0, 0, q.r, q.c[0], q.c[1], q.c[2], q.a, 3, 0); D.end(); this.hadGround = fires.length + pulses.length > 0; this.decalDirty = false;
    }
    this.scene.render(); this.drawCalls = this.scene.getActiveMeshes().length;
  }
  private hadGround = false;
  /** Thermite: lit cells plus a crisp border drawn at every quality level. */
  private fireCells(q: FireSnap) {
    const D = this.qDecal, k = Math.min(1, q.age * 3) * Math.min(1, (q.life - q.age) * 1.6), set = new Set(q.cells.map((c) => `${Math.round(c[0] * 5)},${Math.round(c[2] * 5)}`)), c = this.teamColors[q.team];
    for (const [x, y, z] of q.cells) { D.add(x, y + 0.012, z, 0.2, 0, 0, 0, 0, 0.2, 2, 0.6, 0.1, 0.85 * k, 2, 0); for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) if (!set.has(`${Math.round((x + dx * 0.4) * 5)},${Math.round((z + dz * 0.4) * 5)}`)) D.add(x + dx * 0.19, y + 0.018, z + dz * 0.19, dz ? 0.2 : 0.018, 0, 0, 0, 0, dx ? 0.2 : 0.018, c[0] * 3, c[1] * 3, c[2] * 3, k, 4, 0); }
  }
  /** True once every material in use has a compiled effect. */
  ready() { return this.drawCalls > 0 && this.scene.materials.every((m) => { const e = m.getEffect(); return !e || e.isReady(); }); }
  resize() { this.engine.resize(); }
}
const T0 = mat(), CAM = mat(), VIEW = new Matrix(), TMP = new Float32Array(18);
const tick = () => new Promise<void>((r) => setTimeout(r));
export { CAM as cameraMatrix };
