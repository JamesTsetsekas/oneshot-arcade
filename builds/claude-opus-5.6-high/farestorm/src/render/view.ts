/** Presents a Sim: owns the Babylon scene, reads simulation state, and never writes to it. */
import { Engine } from "@babylonjs/core/Engines/engine";
import { Scene } from "@babylonjs/core/scene";
import { Color3, Color4 } from "@babylonjs/core/Maths/math.color";
import { Matrix, Quaternion, Vector3 } from "@babylonjs/core/Maths/math.vector";
import { DirectionalLight } from "@babylonjs/core/Lights/directionalLight";
import { CascadedShadowGenerator } from "@babylonjs/core/Lights/Shadows/cascadedShadowGenerator";
import "@babylonjs/core/Lights/Shadows/shadowGeneratorSceneComponent";
import "@babylonjs/core/Meshes/thinInstanceMesh";
import { DefaultRenderingPipeline } from "@babylonjs/core/PostProcesses/RenderPipeline/Pipelines/defaultRenderingPipeline";
import { ImageProcessingConfiguration } from "@babylonjs/core/Materials/imageProcessingConfiguration";
import { ColorCurves } from "@babylonjs/core/Materials/colorCurves";
import { Mesh } from "@babylonjs/core/Meshes/mesh";
import { TransformNode } from "@babylonjs/core/Meshes/transformNode";
import type { AbstractMesh } from "@babylonjs/core/Meshes/abstractMesh";
import type { PBRMaterial } from "@babylonjs/core/Materials/PBR/pbrMaterial";
import type { ShaderMaterial } from "@babylonjs/core/Materials/shaderMaterial";
import { clamp, damp, lerp, Quat, rot, V3, wrapAngle } from "../core/math";
import type { FareClass, GameEvent } from "../core/events";
import type { Sim } from "../sim/sim";
import { G_RAY, RAPIER } from "../sim/physics";
import { TRAFFIC_TYPES } from "../traffic/traffic";
import { hasSignal, signal } from "../traffic/lanes";
import { TaxiId } from "../vehicle/taxis";
import type { City, PropKind } from "../world/city";
import { GeoSet, hex, RGB } from "../world/geo";
import { buildArchitecture } from "./architecture";
import { CamInput, ChaseCamera } from "./camera";
import { beamMaterial, beamMesh, Particles, Skids, SpeedLines } from "./fx";
import { FOG, makeEnvironment, makeMaterials, skyMaterial, SUN, waterMaterial } from "./materials";
import { modelMeshes, toMesh } from "./mesh";
import { PAINTS, personModel, propModel, taxiModel, TRAFFIC_COLORS, trafficModel, walkerParts } from "./models";

export type Quality = "low" | "medium" | "high";
export const CLASS_COLOR: Record<FareClass, string> = { short: "#3ee07a", medium: "#ffb42e", long: "#ff4fb4", special: "#33e0ff" };
interface Pose { x: number; y: number; z: number; q: Quat }
interface Flying { m: Mesh[]; p: V3; v: V3; q: Quaternion; w: Vector3; t: number; floor: number }
const nlerp = (a: Quat, b: Quat, t: number, o: Quaternion): Quaternion => { const s = a.x * b.x + a.y * b.y + a.z * b.z + a.w * b.w < 0 ? -1 : 1; o.set(lerp(a.x, b.x * s, t), lerp(a.y, b.y * s, t), lerp(a.z, b.z * s, t), lerp(a.w, b.w * s, t)); return o.normalize(); };
const BIG = new Set<PropKind>(["palm", "tree", "cypress", "pine"]);

export class View {
  readonly scene: Scene; readonly camera: ChaseCamera; readonly mats: Map<string, PBRMaterial>; readonly fx: Particles; readonly skids: Skids;
  private sky: Mesh; private sea: Mesh; private skyM: ShaderMaterial; private seaM: ShaderMaterial; private beamM: ShaderMaterial; private light: DirectionalLight; private csm: CascadedShadowGenerator | null = null; private pipe: DefaultRenderingPipeline;
  private chunks: { m: Mesh; c: Vector3; r: number; cast: boolean }[] = [];
  private propMeshes = new Map<PropKind, Mesh[]>(); private propAt = new Vector3(1e9, 0, 0); private flying: Flying[] = [];
  private taxi: { root: TransformNode; chassis: TransformNode; wheels: TransformNode[]; turbine: TransformNode; meshes: Mesh[]; id: string; hatch: number } | null = null; private prev: Pose | null = null; private cur: Pose | null = null; private sus = [0, 0, 0, 0];
  private agents = new Map<number, { a: Pose; b: Pose }>(); private traf: { paint: Mesh[]; rest: Mesh[]; mat: Float32Array; col: Float32Array }[] = []; private walkers: Mesh[] = []; private walkBuf: Float32Array; private walkCols: Float32Array[] = [];
  private people = new Map<string, { root: TransformNode; arm: TransformNode; meshes: Mesh[] }>(); private marks: { key: string; root: TransformNode; icon: TransformNode; meshes: AbstractMesh[] }[] = []; private markProto = new Map<string, { ring: Mesh; icon: Mesh; beam: Mesh }>();
  private arrow: TransformNode; private arrowMeshes: Mesh[]; private arrowYaw = 0; private lights: { m: Mesh; list: { x: number; y: number; z: number; ns: boolean; n: Sim["city"]["layout"]["nodes"][number] }[]; col: Float32Array; phase: string } | null = null;
  private tokenM: Mesh[]; private sparkM: Mesh[]; private ghost: { root: TransformNode; meshes: Mesh[] } | null = null; private hop: { id: string; from: V3; to: V3; t: number; out: boolean } | null = null;
  private speed!: SpeedLines; private time = 0; propRadius = 260; quality: Quality = "high"; lean = 0; pitch = 0; private smokeT = 0; private tmpQ = new Quaternion(); private tmpM = new Matrix(); private joy = 0; reduced = false; private lodT = 0;

  constructor(readonly engine: Engine, readonly city: City) {
    const sc = (this.scene = new Scene(engine)); sc.clearColor = new Color4(FOG.r, FOG.g, FOG.b, 1); sc.autoClear = true; sc.skipPointerMovePicking = true; sc.ambientColor = Color3.White();
    sc.fogMode = Scene.FOGMODE_EXP2; sc.fogDensity = 0.00095; sc.fogColor = FOG; sc.environmentTexture = makeEnvironment(sc); sc.environmentIntensity = 1.08;
    this.mats = makeMaterials(sc); this.camera = new ChaseCamera(sc); sc.activeCamera = this.camera.cam;
    this.light = new DirectionalLight("sun", SUN.scale(-1), sc); this.light.intensity = 4.4; this.light.diffuse = new Color3(1, 0.83, 0.6); this.light.specular = new Color3(1, 0.85, 0.65);
    this.skyM = skyMaterial(sc); this.seaM = waterMaterial(sc); this.beamM = beamMaterial(sc);
    { const g = new GeoSet(); g.ball("sky", 0, 0, 0, 1, 1, 1, 32, [1, 1, 1]); this.sky = toMesh("sky", [...g.bufs.values()][0], sc); this.sky.material = this.skyM; this.sky.alwaysSelectAsActiveMesh = true; this.sky.applyFog = false; }
    { const g = new GeoSet(); const R = 2600, n = 26; for (let a = 0; a < n; a++) for (let b = 0; b < n; b++) { const x = (k: number): number => -R + (2 * R * k) / n; g.quad("w", { x: x(a), y: 0, z: x(b) }, { x: x(a + 1), y: 0, z: x(b) }, { x: x(a + 1), y: 0, z: x(b + 1) }, { x: x(a), y: 0, z: x(b + 1) }, { x: 0, y: 1, z: 0 }, [1, 1, 1]); } this.sea = toMesh("sea", [...g.bufs.values()][0], sc); this.sea.material = this.seaM; this.sea.alwaysSelectAsActiveMesh = true; }
    this.buildCity(); this.horizon();
    // instanced props
    for (const kind of new Set(city.props.map((p) => p.kind))) { const ms = modelMeshes(`prop-${kind}`, propModel(kind), this.mats, sc); for (const m of ms) { m.alwaysSelectAsActiveMesh = true; m.thinInstanceSetBuffer("matrix", new Float32Array(16), 16, false); m.setEnabled(false); } this.propMeshes.set(kind, ms); }
    for (const T of TRAFFIC_TYPES) { const m = trafficModel(T.id, T.half), paint = modelMeshes(`tp-${T.id}`, m.paint, this.mats, sc), rest = modelMeshes(`tr-${T.id}`, m.rest, this.mats, sc); for (const q of [...paint, ...rest]) q.alwaysSelectAsActiveMesh = true; this.traf.push({ paint, rest, mat: new Float32Array(16 * 80), col: new Float32Array(4 * 80) }); }
    { const w = walkerParts(); this.walkers = [w.top, w.skin, w.legs].map((g, k) => { const m = modelMeshes(`walk${k}`, g, this.mats, sc)[0]; m.alwaysSelectAsActiveMesh = true; m.setEnabled(false); return m; }); this.walkBuf = new Float32Array(16 * 120); this.walkCols = [0, 1, 2].map(() => new Float32Array(4 * 120)); }
    this.fx = new Particles(sc); this.skids = new Skids(sc); this.speed = new SpeedLines(sc, this.camera.cam);
    for (const [k, c] of Object.entries(CLASS_COLOR)) this.markProto.set(k, this.markerProto(k, c, 5.6, 26)); 
    this.arrow = new TransformNode("arrow", sc); this.vane = new TransformNode("vane", sc); this.vane.parent = this.arrow; this.arrowMeshes = this.arrowModel(); for (const m of this.arrowMeshes) { m.parent = this.vane; m.renderingGroupId = 1; m.alwaysSelectAsActiveMesh = true; } this.arrow.setEnabled(false);
    const orb = (col: RGB, col2: RGB, at: V3[]): Mesh[] => at.map((p, i) => { const g = new GeoSet(); for (let k = 0; k < 16; k++) { const a = (k / 16) * 6.2832, b = ((k + 1) / 16) * 6.2832; g.bar("neon", { x: Math.cos(a) * 0.9, y: Math.sin(a) * 0.9, z: 0 }, { x: Math.cos(b) * 0.9, y: Math.sin(b) * 0.9, z: 0 }, 0.12, col); } for (let k = 0; k < 3; k++) { const a = k * 2.094; g.bar("neon", { x: 0, y: 0, z: 0 }, { x: Math.sin(a) * 0.65, y: Math.cos(a) * 0.65, z: 0 }, 0.13, col2); } const m = modelMeshes(`orb${i}`, g, this.mats, sc)[0]; m.position.set(p.x, p.y + 1.5, p.z); return m; });
    this.tokenM = orb(hex("#35e0ff", 1.6), hex("#ffffff", 1.4), city.tokens); this.sparkM = orb(hex("#ffb42e", 1.7), hex("#ff4fb4", 1.5), city.sparks);
    this.signals();
    const p = (this.pipe = new DefaultRenderingPipeline("pipe", true, sc, [this.camera.cam])); p.samples = 2; p.fxaaEnabled = true; p.bloomEnabled = true; p.bloomThreshold = 1.05; p.bloomWeight = 0.35; p.bloomKernel = 56; p.bloomScale = 0.5;
    const ip = p.imageProcessing; ip.toneMappingEnabled = true; ip.toneMappingType = ImageProcessingConfiguration.TONEMAPPING_KHR_PBR_NEUTRAL; ip.exposure = 0.92; ip.contrast = 1.16; ip.vignetteEnabled = true; ip.vignetteWeight = 1.1; ip.vignetteColor = new Color4(0.16, 0.05, 0.25, 0); ip.vignetteBlendMode = ImageProcessingConfiguration.VIGNETTEMODE_MULTIPLY; const cc = new ColorCurves(); cc.globalSaturation = 22; cc.shadowsHue = 250; cc.shadowsDensity = 22; ip.colorCurvesEnabled = true; ip.colorCurves = cc;
    this.setQuality("high");
  }
  setQuality(q: Quality): void {
    this.quality = q; this.csm?.dispose(); this.csm = null; const p = this.pipe; this.engine.setHardwareScalingLevel(q === "low" ? 1.5 : q === "medium" ? 1.15 : 1); p.samples = q === "high" ? 2 : 1; p.bloomEnabled = q !== "low"; this.propRadius = q === "low" ? 130 : q === "medium" ? 200 : 260; this.fx.limit = q === "low" ? 250 : 900;
    if (q !== "low") {
      const g = new CascadedShadowGenerator(q === "high" ? 2048 : 1024, this.light, true); g.numCascades = 2; g.shadowMaxZ = q === "high" ? 170 : 120; g.lambda = 0.82; g.stabilizeCascades = true; g.usePercentageCloserFiltering = true; g.filteringQuality = q === "high" ? 1 : 2; g.bias = 0.004; g.normalBias = 0.02; g.darkness = 0.1; g.cascadeBlendPercentage = 0.08; g.depthClamp = true; g.autoCalcDepthBounds = false; this.csm = g;
      g.getShadowMap()!.renderList = []; this.refreshCasters();
    }
    this.propAt.x = 1e9; for (const m of this.mats.values()) m.markDirty();
  }
  private refreshCasters(): void {
    const l = this.csm?.getShadowMap()?.renderList; if (!l) return; const c = this.camera.cam.position; l.length = 0;
    for (const k of this.chunks) if (k.cast && Math.hypot(k.c.x - c.x, k.c.z - c.z) < k.r + 210) l.push(k.m);
    for (const [k, ms] of this.propMeshes) if (k !== "lantern") for (const m of ms) if (m.isEnabled()) l.push(m);
    for (const t of this.traf) l.push(...t.paint, ...t.rest); l.push(...this.walkers); if (this.taxi) l.push(...this.taxi.meshes); for (const p of this.people.values()) l.push(...p.meshes);
  }
  private buildCity(): void {
    const g = this.city.geo; buildArchitecture(this.city, g); const noCast = new Set(["paint", "asphalt", "walk", "cobble", "grass", "sand", "plaza", "concrete", "kerb", "dirt", "canalbed", "sign", "f-shop"]);
    for (const [k, b] of g.bufs) { const mat = k.split("|")[0], m = toMesh(k, b, this.scene); m.material = this.mats.get(mat) ?? this.mats.get("solid")!; m.freezeWorldMatrix(); m.doNotSyncBoundingInfo = true; m.receiveShadows = mat !== "neon"; const s = m.getBoundingInfo().boundingSphere; this.chunks.push({ m, c: s.centerWorld.clone(), r: s.radiusWorld, cast: !noCast.has(mat) && mat !== "neon" }); b.p.length = b.n.length = b.uv.length = b.c.length = b.i.length = 0; }
  }
  /** Distant islands, sails and a headland give the sea a horizon. */
  private horizon(): void {
    const g = new GeoSet(), I = hex("#7fae8a"), R = hex("#c9b394"); for (const [x, z, r, h] of [[-900, -900, 170, 90], [-420, -1250, 220, 70], [300, -1150, 150, 110], [950, -850, 210, 80], [1150, 100, 190, 130], [-1250, -250, 230, 140], [-1150, 500, 260, 190], [1050, 700, 280, 200], [0, 980, 520, 170], [-650, 900, 380, 210], [650, 960, 420, 180]] as const) { g.cyl("solid", x, -4, z, r, r * 0.82, h * 0.3, 14, R); g.ball("solid", x, h * 0.26, z, r * 0.84, h * 0.7, r * 0.8, 16, I, true); g.ball("solid", x + r * 0.35, h * 0.2, z + r * 0.1, r * 0.5, h * 0.95, r * 0.5, 14, hex("#6fa07f"), true); }
    for (const [x, z, a, k] of [[-300, -620, 0.6, 0], [120, -700, 2.2, 1], [500, -640, 1.2, 0], [-560, -760, 0.2, 1], [820, -300, 2, 0], [760, 120, 0.4, 1], [-820, -120, 1, 0]] as const) { const s = Math.sin(a), c = Math.cos(a), P = (l: number, y: number, w: number): V3 => ({ x: x + l * s + w * c, y, z: z + l * c - w * s }); g.ball("solid", x, 0.6, z, 2.4, 1.8, 8, 12, k ? hex("#ff6f59") : hex("#fffaf0"), false, a); g.bar("solid", P(0, 1, 0), P(0, 19, 0), 0.16, hex("#fffaf0")); for (const f of [1, -1]) { const n = { x: c * f, y: 0.1, z: -s * f }; g.tri("foliage", P(0.4, 18, 0), P(0.4, 3, 0), P(-7, 3, 1.4), n, n, n, [0, 0], [0, 0], [0, 0], k ? hex("#fff4e2") : hex("#ff8f7a")); g.tri("foliage", P(-0.2 + 0.7, 16, 0), P(7, 2.6, 0), P(0.8, 3, 0.9), n, n, n, [0, 0], [0, 0], [0, 0], hex("#fff4e2")); } }
    for (const [k, b] of g.bufs) { const m = toMesh(`far-${k}`, b, this.scene); m.material = this.mats.get(k.split("|")[0])!; m.freezeWorldMatrix(); }
  }
  private signals(): void {
    const g = new GeoSet(), list: NonNullable<typeof this.lights>["list"] = [], sc = this.scene, pole = new GeoSet(); void g;
    for (const n of this.city.layout.nodes) if (hasSignal(n)) for (const k of n.inc) { const pad = k.out === 1 ? k.edge.padA : k.edge.padB, lat = -(k.edge.w / 2 + 0.8), at = { x: n.x + k.dx * (pad - 1) + k.dz * lat, y: n.y + 0.16, z: n.z + k.dz * (pad - 1) - k.dx * lat }, yaw = Math.atan2(k.dx, k.dz); pole.setChunkAt(at.x, at.z); pole.bar("solid", at, { ...at, y: at.y + 5.6 }, 0.1, hex("#2a6f86")); const reach = 3.4, e = { x: at.x - k.dz * -reach, y: at.y + 5.5, z: at.z + k.dx * -reach }; pole.bar("solid", { ...at, y: at.y + 5.5 }, e, 0.08, hex("#2a6f86")); pole.box("solid", e.x, e.y - 0.1, e.z, 1.15, 0.62, 0.34, yaw, hex("#2b2742")); list.push({ x: e.x + k.dx * 0.2, y: e.y - 0.1, z: e.z + k.dz * 0.2, ns: k.edge.axis === "v", n }); }
    for (const [k, b] of pole.bufs) { const m = toMesh(`pole-${k}`, b, sc); m.material = this.mats.get("solid")!; m.freezeWorldMatrix(); m.receiveShadows = true; }
    const bulb = new GeoSet(); bulb.ball("neon", 0, 0, 0, 0.27, 0.27, 0.12, 10, [1, 1, 1]); const m = modelMeshes("bulb", bulb, this.mats, sc)[0], mat = new Float32Array(list.length * 16); list.forEach((l, i) => Matrix.Translation(l.x, l.y, l.z).copyToArray(mat, i * 16)); const col = new Float32Array(list.length * 4).fill(1); m.thinInstanceSetBuffer("matrix", mat, 16, true); m.thinInstanceSetBuffer("color", col, 4, false); m.alwaysSelectAsActiveMesh = true; this.lights = { m, list, col, phase: "" };
  }
  private markerProto(name: string, color: string, r: number, h: number): { ring: Mesh; icon: Mesh; beam: Mesh } {
    const g = new GeoSet(), c = hex(color, 1.5), w = hex("#ffffff", 1.4), U = { x: 0, y: 1, z: 0 }; for (let k = 0; k < 40; k++) { const a = (k / 40) * 6.2832, b = ((k + 1) / 40) * 6.2832, P = (t: number, q: number): V3 => ({ x: Math.sin(t) * q, y: 0.07, z: Math.cos(t) * q }); g.quad("neon", P(a, r), P(b, r), P(b, r - 0.42), P(a, r - 0.42), U, c); if (k % 4 < 2) g.quad("neon", P(a, r - 0.75), P(b, r - 0.75), P(b, r - 1), P(a, r - 1), U, w); }
    const i = new GeoSet(), S = 1.15, ext = (pts: [number, number][]): void => { const n = pts.length; for (const f of [1, -1]) for (let k = 0; k < n; k++) { const A = pts[k], B = pts[(k + 1) % n], N = { x: 0, y: 0, z: f }; i.tri("neon", { x: 0, y: 0, z: f * 0.42 }, { x: A[0], y: A[1], z: f * 0.22 }, { x: B[0], y: B[1], z: f * 0.22 }, N, N, N, [0, 0], [0, 0], [0, 0], k % 2 ? c : [c[0] * 0.8, c[1] * 0.8, c[2] * 0.8]); } for (let k = 0; k < n; k++) { const A = pts[k], B = pts[(k + 1) % n]; i.quad("neon", { x: A[0], y: A[1], z: -0.22 }, { x: B[0], y: B[1], z: -0.22 }, { x: B[0], y: B[1], z: 0.22 }, { x: A[0], y: A[1], z: 0.22 }, { x: A[0] + B[0], y: A[1] + B[1], z: 0 }, w); } };
    const poly = (n: number, q: number, o = 0): [number, number][] => Array.from({ length: n }, (_, k) => [Math.sin((k / n) * 6.2832 + o) * q, Math.cos((k / n) * 6.2832 + o) * q]);
    if (name === "short") ext(poly(20, S)); else if (name === "medium") ext(poly(4, S * 1.25)); else if (name === "long") ext(Array.from({ length: 10 }, (_, k) => { const q = k % 2 ? S * 0.58 : S * 1.4, a = (k / 10) * 6.2832; return [Math.sin(a) * q, Math.cos(a) * q] as [number, number]; })); else if (name === "special") ext(poly(6, S * 1.2)); else { ext([[0, -1.7], [1.25, 0], [0.5, 0], [0.5, 1.5], [-0.5, 1.5], [-0.5, 0], [-1.25, 0]]); }
    const ring = modelMeshes(`ring-${name}`, g, this.mats, this.scene)[0], icon = modelMeshes(`icon-${name}`, i, this.mats, this.scene)[0], beam = beamMesh(this.scene, `beam-${name}`, r - 0.2, h, hex(color), this.beamM); for (const m of [ring, icon, beam]) m.setEnabled(false); return { ring, icon, beam };
  }
  /** Weather-vane arrow: an original fin-tailed vane rather than a plain pointer. */
  private vane!: TransformNode;
  private arrowModel(): Mesh[] {
    const g = new GeoSet(), A = hex("#ff8a2c", 1.3), B = hex("#ffb347", 1.3), D = hex("#23203f"), U = { x: 0, y: 1, z: 0 };
    // Half outline, mirrored: broad head, waisted shaft, swallow tail.
    const half: [number, number][] = [[0, 1.35], [1.02, 0.12], [0.4, 0.22], [0.3, -0.45], [0.62, -1.15], [0, -0.78]], plate = (k: number, y: number, a: RGB, b: RGB): void => { for (const s of [1, -1]) for (let q = 0; q < half.length - 1; q++) { const P = half[q], Q = half[q + 1], grow = (p: [number, number]): V3 => ({ x: s * (p[0] + (p[0] ? k : 0)), y, z: p[1] + Math.sign(p[1] - 0.05) * k * 1.3 }), O = { x: 0, y: y + (k ? 0 : 0.1), z: 0.1 }, c = s > 0 ? a : b; g.tri("neon", O, grow(P), grow(Q), U, U, U, [0, 0], [0, 0], [0, 0], c); } };
    plate(0.15, -0.06, D, D); plate(0, 0.02, A, B); return modelMeshes("arrow", g, this.mats, this.scene);
  }

  setTaxi(id: TaxiId, paint: string): void {
    const key = `${id}:${paint}`; if (this.taxi?.id === key) return; if (this.taxi) { this.taxi.root.dispose(false, false); }
    const M = taxiModel(id, PAINTS.find((p) => p.id === paint) ?? PAINTS[0]), sc = this.scene, root = new TransformNode("taxi", sc), chassis = new TransformNode("chassis", sc); root.rotationQuaternion = new Quaternion(); chassis.parent = root; const body = modelMeshes("taxi", M.body, this.mats, sc); body.forEach((m) => (m.parent = chassis));
    const turbine = new TransformNode("turbine", sc); turbine.parent = chassis; turbine.position.set(M.turbineAt.x, M.turbineAt.y, M.turbineAt.z); const tm = modelMeshes("turbine", M.turbine, this.mats, sc); tm.forEach((m) => (m.parent = turbine));
    const wheels: TransformNode[] = [], wm: Mesh[] = []; for (let k = 0; k < 4; k++) { const st = new TransformNode("steer", sc), sp = new TransformNode("spin", sc); st.parent = root; sp.parent = st; const ms = modelMeshes("wheel", M.wheel, this.mats, sc); ms.forEach((m) => (m.parent = sp)); wm.push(...ms); wheels.push(st); }
    this.taxi = { root, chassis, wheels, turbine, meshes: [...body, ...tm, ...wm], id: key, hatch: M.hatch }; this.refreshCasters();
  }
  setGhost(id: TaxiId | null): void {
    this.ghost?.root.dispose(false, false); this.ghost = null; if (!id) return; const M = taxiModel(id, { id: "g", name: "", body: "#9fe8ff", top: "#ffffff", trim: "#37d6ff" }), root = new TransformNode("ghost", this.scene); root.rotationQuaternion = new Quaternion(); const ms = modelMeshes("ghost", M.body, this.mats, this.scene); ms.forEach((m) => { m.parent = root; m.visibility = 0.32; }); this.ghost = { root, meshes: ms };
  }
  ghostPose(p: { x: number; y: number; z: number; yaw: number; pitch: number } | null): void { if (!this.ghost) return; this.ghost.root.setEnabled(!!p); if (p) { this.ghost.root.position.set(p.x, p.y, p.z); Quaternion.RotationYawPitchRollToRef(p.yaw, -p.pitch, 0, this.ghost.root.rotationQuaternion!); } }
  private person(id: string, sim: Sim): { root: TransformNode; arm: TransformNode; meshes: Mesh[] } {
    let p = this.people.get(id); if (p) return p; const who = sim.fares.ride?.who.id === id ? sim.fares.ride.who : sim.fares.candidates.find((c) => c.who.id === id)!.who, M = personModel(who), root = new TransformNode(id, this.scene), arm = new TransformNode("arm", this.scene), a = modelMeshes(id, M.body, this.mats, this.scene), b = modelMeshes(id, M.arm, this.mats, this.scene); a.forEach((m) => (m.parent = root)); arm.parent = root; arm.position.set(M.shoulder.x, M.shoulder.y, M.shoulder.z); b.forEach((m) => (m.parent = arm)); p = { root, arm, meshes: [...a, ...b] }; this.people.set(id, p); this.refreshCasters(); return p;
  }

  /** Bind to a fresh simulation. */
  attach(sim: Sim): void {
    this.prev = this.cur = null; this.agents.clear(); this.hop = null; this.propAt.x = 1e9; for (const m of this.marks) m.root.dispose(); this.marks = []; for (const p of this.people.values()) p.root.setEnabled(false); this.flying.forEach((f) => f.m.forEach((m) => m.dispose())); this.flying = [];
    this.camera.cast = (o, d, l) => { const h = sim.phys.world.castRay(new RAPIER.Ray(o, d), l, false, undefined, G_RAY); return h ? h.timeOfImpact : l; }; this.capture(sim); this.capture(sim); this.camera.snap(this.camTarget(sim));
  }
  /** Record poses after each fixed step so rendering can interpolate. */
  capture(sim: Sim): void {
    const t = sim.taxi; this.prev = this.cur; this.cur = { x: t.pos.x, y: t.pos.y, z: t.pos.z, q: t.rot }; this.prev ??= this.cur; if (Math.hypot(this.prev.x - this.cur.x, this.prev.z - this.cur.z) > 6) this.prev = this.cur;
    const seen = new Set<number>(); for (const a of sim.traffic.agents) { seen.add(a.id); const b = { x: a.x, y: a.y, z: a.z, q: a.rot }, o = this.agents.get(a.id); this.agents.set(a.id, { a: o && Math.hypot(o.b.x - b.x, o.b.z - b.z) < 4 ? o.b : b, b }); } for (const k of this.agents.keys()) if (!seen.has(k)) this.agents.delete(k);
  }
  private camTarget(sim: Sim): Parameters<ChaseCamera["update"]>[0] { const t = sim.taxi, p = this.cur!; return { pos: { x: p.x, y: p.y, z: p.z }, yaw: t.yaw, vel: t.vel, slip: t.slip, speed: t.speed, boost: t.boosting, air: t.air, reversing: t.speed < -2 }; }

  onEvent(e: GameEvent, sim: Sim): void {
    const t = sim.taxi, F = this.fx, R = (a: number): number => (Math.random() - 0.5) * a;
    switch (e.t) {
      case "collision": this.camera.hit(e.impact); for (let k = 0; k < Math.min(26, 6 + e.impact); k++) F.emit({ x: e.x + t.fwd.x * 1.4, y: e.y + 0.2, z: e.z + t.fwd.z * 1.4, vx: R(12), vy: 2 + Math.random() * 5, vz: R(12), life: 0.35 + Math.random() * 0.3, s0: 0.09, s1: 0.02, col: [3, 1.6, 0.5], grav: 16, hard: true }); for (let k = 0; k < 5; k++) F.emit({ x: e.x, y: e.y, z: e.z, vx: R(5), vy: 1 + Math.random() * 2, vz: R(5), life: 0.7, s0: 0.5, s1: 1.7, col: [0.9, 0.85, 0.8], a: 0.35, drag: 2 }); break;
      case "propHit": this.launch(e.index, e.speed, e.dx, e.dz); break;
      case "land": if (e.air > 0.45) { this.camera.hit(e.impact * 0.7); for (let k = 0; k < 16; k++) { const a = Math.random() * 6.28; F.emit({ x: t.pos.x, y: t.pos.y - 0.4, z: t.pos.z, vx: Math.sin(a) * 5 + t.vel.x * 0.4, vy: 0.8, vz: Math.cos(a) * 5 + t.vel.z * 0.4, life: 0.7, s0: 0.5, s1: 1.9, col: [0.95, 0.88, 0.78], a: 0.4, drag: 2.4 }); } } break;
      case "splash": for (let k = 0; k < 70; k++) F.emit({ x: e.x + R(3), y: 0.2, z: e.z + R(3), vx: R(9), vy: 4 + Math.random() * 10, vz: R(9), life: 1, s0: 0.25, s1: 0.6, col: [0.75, 0.93, 1], a: 0.85, grav: 15 }); break;
      case "delivered": { const cs: [number, number, number][] = [[1.4, 0.35, 0.3], [0.2, 1.1, 0.95], [1.5, 0.9, 0.2], [0.35, 0.5, 1.5], [1.4, 0.4, 1]], n = e.grade === "Blazing" ? 120 : e.grade === "Fast" ? 70 : 30; for (let k = 0; k < n; k++) F.emit({ x: t.pos.x + R(3), y: t.pos.y + 1.2, z: t.pos.z + R(3), vx: R(13), vy: 7 + Math.random() * 9, vz: R(13), life: 1.6 + Math.random(), s0: 0.13, s1: 0.13, col: cs[k % 5], grav: 13, drag: 1.3, hard: true, spin: R(20) }); break; }
      case "token": case "spark": for (let k = 0; k < 30; k++) F.emit({ x: t.pos.x + R(2), y: t.pos.y + 1, z: t.pos.z + R(2), vx: R(9), vy: R(9) + 3, vz: R(9), life: 0.6, s0: 0.16, s1: 0.02, col: e.t === "token" ? [0.3, 1.8, 2.2] : [2.2, 1.3, 0.3], hard: true }); break;
      case "pickup": { const r = sim.fares.ride!; this.hop = { id: r.who.id, from: { x: r.spot.walkX, y: r.spot.y + 0.16, z: r.spot.walkZ }, to: t.pos, t: 0, out: false }; break; }
      case "style": this.joy = 1; break;
      default: break;
    }
    if ((e.t === "delivered" || e.t === "fareFailed") && sim.lastRide) { const r = sim.lastRide; this.hop = { id: r.who.id, from: { ...t.pos }, to: e.t === "delivered" ? { x: r.dest.walkX, y: r.dest.y + 0.16, z: r.dest.walkZ } : { x: t.pos.x + Math.cos(t.yaw) * 4.5, y: t.pos.y - 0.6, z: t.pos.z - Math.sin(t.yaw) * 4.5 }, t: 0, out: true }; }
  }
  private launch(i: number, speed: number, dx: number, dz: number): void {
    const p = this.city.props[i], ms = this.propMeshes.get(p.kind)!; this.propAt.x = 1e9; if (this.flying.length > 14) this.flying.shift()!.m.forEach((m) => m.dispose());
    const m = ms.map((q) => { const c = new Mesh("fly", this.scene); q.geometry!.applyToMesh(c); c.material = q.material; c.rotationQuaternion = Quaternion.RotationYawPitchRoll(p.yaw, 0, 0); c.scaling.setAll(p.s); c.hasVertexAlpha = false; return c; }), big = BIG.has(p.kind) || p.kind === "lamp" || p.kind === "stall";
    const k = big ? 0.55 : 0.95; this.flying.push({ m, p: { x: p.x, y: p.y, z: p.z }, v: { x: dx * speed * k + (Math.random() - 0.5) * 4, y: 3 + speed * (big ? 0.12 : 0.22), z: dz * speed * k + (Math.random() - 0.5) * 4 }, q: Quaternion.RotationYawPitchRoll(p.yaw, 0, 0), w: big ? new Vector3(dz * 2.6, 0, -dx * 2.6) : new Vector3((Math.random() - 0.5) * 14, (Math.random() - 0.5) * 14, (Math.random() - 0.5) * 14), t: 0, floor: p.y + (big ? 0.1 : 0.3) });
    for (let q = 0; q < 8; q++) this.fx.emit({ x: p.x, y: p.y + 0.6, z: p.z, vx: dx * speed * 0.4 + (Math.random() - 0.5) * 6, vy: 2 + Math.random() * 4, vz: dz * speed * 0.4 + (Math.random() - 0.5) * 6, life: 0.7, s0: 0.12, s1: 0.1, col: BIG.has(p.kind) ? [0.4, 0.8, 0.3] : [1, 0.75, 0.5], grav: 12, hard: true, spin: 9 });
  }

  /** `a` is the interpolation factor between the last two fixed steps. */
  render(sim: Sim, a: number, dt: number, cam: CamInput | { orbit: number; dist: number; h: number; aim: number; shift: number }, guidance: { show: boolean; direct: boolean }): void {
    this.time += dt; const t = sim.taxi, p = this.prev!, c = this.cur!, X = this.taxi!, x = lerp(p.x, c.x, a), y = lerp(p.y, c.y, a), z = lerp(p.z, c.z, a);
    X.root.position.set(x, y, z); nlerp(p.q, c.q, a, X.root.rotationQuaternion!);
    // chassis lean sells weight transfer without touching physics
    const latA = clamp((t.ang.y * t.speed) / 26, -1, 1); this.lean = damp(this.lean, (t.grounded > 1 ? latA : 0) * 0.075 * (t.drift.on ? 1.5 : 1), 9, dt); this.pitch = damp(this.pitch, clamp((t.boosting || t.surge > 0 ? 0.05 : 0) + (sim.inputs.length ? 0 : 0), -0.05, 0.06), 7, dt); X.chassis.rotation.set(-this.pitch, 0, this.lean); X.chassis.position.y = 0;
    t.wheels.forEach((w, k) => { this.sus[k] = damp(this.sus[k], w.ground ? w.comp : 0, 30, dt); const L = 0.12 + t.spec.half[1] + 0.42 - 0.02, n = X.wheels[k]; n.position.set(w.x, 0.12 - (L - this.sus[k]) + t.spec.wheelR, w.z); n.rotation.y = w.steer; (n.getChildren()[0] as TransformNode).rotation.x = w.spin; });
    X.turbine.rotation.y += (2 + Math.abs(t.speed) * 0.6 + (t.boosting ? 30 : 0)) * dt;
    const ct = this.camTarget(sim); ct.pos = { x, y, z };
    if ("orbit" in cam) this.camera.orbit(ct.pos, cam.orbit, cam.dist, cam.h, cam.aim, cam.shift, dt); else this.camera.update(ct, cam, dt);
    this.wheelsFx(sim, dt); this.vehicles(sim, a); this.crowd(sim); this.fares(sim, dt, { x, y, z }); this.guide(sim, dt, { x, y, z }, guidance); this.tick(sim, dt);
    const m = this.camera.cam.getWorldMatrix().m; this.fx.update(dt, { x: m[0], y: m[1], z: m[2] }, { x: m[4], y: m[5], z: m[6] }); this.skids.flush();
    this.speed.update(guidance.show && !this.reduced ? clamp((t.kmh - 95) / 110, 0, 0.5) + (t.boosting ? 0.45 : 0) : 0, t.boosting, this.camera.cam.fov, this.engine.getAspectRatio(this.camera.cam), dt);
    this.scene.render();
  }
  private wheelsFx(sim: Sim, dt: number): void {
    const t = sim.taxi, slide = t.drift.on ? Math.abs(t.slip) : t.kmh > 20 && Math.abs(t.slip) > 0.16 ? Math.abs(t.slip) * 0.7 : t.surge > 0.35 ? 0.4 : 0; this.smokeT += dt; const emit = this.smokeT > 0.022; if (emit) this.smokeT = 0; const R = (q: number): number => (Math.random() - 0.5) * q, surf = t.surface, soft = surf === "sand" || surf === "grass", wet = surf === "shallow";
    for (const k of [2, 3]) {
      const w = t.wheels[k], o = rot(t.rot, { x: w.x, y: -t.spec.half[1] - 0.25, z: w.z }), P = { x: t.pos.x + o.x, y: t.pos.y + o.y, z: t.pos.z + o.z };
      if (w.ground && slide > 0.14 && !soft && !wet) this.skids.add(k - 2, P, Math.cos(t.yaw), -Math.sin(t.yaw), clamp(slide * 1.1, 0.15, 0.55)); else this.skids.lift(k - 2);
      if (!emit || !w.ground) continue;
      if (slide > 0.14 && !wet && !soft) this.fx.emit({ ...P, y: P.y + 0.15, vx: t.vel.x * 0.25 + R(1.6), vy: 0.7 + Math.random(), vz: t.vel.z * 0.25 + R(1.6), life: 0.75 + Math.random() * 0.4, s0: 0.35, s1: 1.9, col: [0.97, 0.94, 0.95], a: clamp(slide * 0.8, 0.12, 0.45), drag: 1.6 });
      if (soft && t.kmh > 14) this.fx.emit({ ...P, y: P.y + 0.15, vx: t.vel.x * 0.35 + R(3), vy: 1.4 + Math.random() * 2, vz: t.vel.z * 0.35 + R(3), life: 0.8, s0: 0.25, s1: 1.4, col: surf === "sand" ? [0.98, 0.85, 0.6] : [0.62, 0.74, 0.4], a: 0.42, grav: 2, drag: 1.4 });
      if (wet && t.kmh > 12) for (let q = 0; q < 2; q++) this.fx.emit({ ...P, y: P.y + 0.2, vx: t.vel.x * 0.4 + R(4), vy: 2 + Math.random() * 4, vz: t.vel.z * 0.4 + R(4), life: 0.6, s0: 0.16, s1: 0.5, col: [0.8, 0.95, 1], a: 0.65, grav: 13 });
      if (t.boosting) { const q = rot(t.rot, { x: w.x * 0.6, y: -0.15, z: -t.spec.half[2] - 0.1 }); this.fx.emit({ x: t.pos.x + q.x, y: t.pos.y + q.y, z: t.pos.z + q.z, vx: t.vel.x * 0.55 + R(1), vy: R(1), vz: t.vel.z * 0.55 + R(1), life: 0.34, s0: 0.42, s1: 0.06, col: Math.random() < 0.5 ? [0.25, 1.7, 2.2] : [1.7, 1.9, 2.2], a: 0.9 }); }
    }
  }
  private vehicles(sim: Sim, a: number): void {
    const n = this.traf.map(() => 0);
    for (const g of sim.traffic.agents) { const T = this.traf[g.type], q = this.agents.get(g.id), k = n[g.type]; if (!q || k >= 80) continue; n[g.type]++; nlerp(q.a.q, q.b.q, a, this.tmpQ); Matrix.ComposeToRef(Vector3.OneReadOnly as Vector3, this.tmpQ, new Vector3(lerp(q.a.x, q.b.x, a), lerp(q.a.y, q.b.y, a), lerp(q.a.z, q.b.z, a)), this.tmpM); this.tmpM.copyToArray(T.mat, k * 16); const c = TRAFFIC_COLORS[g.color]; T.col.set([c[0], c[1], c[2], 1], k * 4); }
    this.traf.forEach((T, k) => { for (const m of [...T.paint, ...T.rest]) { m.setEnabled(n[k] > 0); if (n[k]) { if (!m.thinInstanceCount) m.thinInstanceSetBuffer("matrix", T.mat, 16, false); m.thinInstanceCount = n[k]; m.thinInstanceBufferUpdated("matrix"); } } for (const m of T.paint) if (n[k]) { if (!m.metadata) { m.metadata = 1; m.thinInstanceSetBuffer("color", T.col, 4, false); } m.thinInstanceBufferUpdated("color"); } });
  }
  private crowd(sim: Sim): void {
    const W = sim.crowd.walkers, n = Math.min(W.length, 120), SK = ["#f2c9a0", "#c98b62", "#8d5a3a", "#5f3b28", "#ffd9b8"].map((h) => hex(h)), TP = ["#ff6f59", "#2fb7b0", "#ffb43d", "#5d8df0", "#fff4e2", "#c65bd0", "#7bc950"].map((h) => hex(h)), LG = ["#31415e", "#5d4a7d", "#7a4b31", "#264a5e"].map((h) => hex(h)); if (!n) { this.walkers.forEach((m) => m.setEnabled(false)); return; }
    for (let k = 0; k < n; k++) { const w = W[k], j = w.leap > 0 ? Math.sin((1 - w.leap / 0.85) * Math.PI) * 1.1 : Math.abs(Math.sin(w.phase)) * 0.07; Quaternion.RotationYawPitchRollToRef(w.yaw + (w.leap > 0 ? w.leap * 7 : 0), 0, Math.sin(w.phase) * 0.07, this.tmpQ); Matrix.ComposeToRef(new Vector3(1, 0.92 + (w.look % 9) * 0.02, 1), this.tmpQ, new Vector3(w.x, w.y + j, w.z), this.tmpM); this.tmpM.copyToArray(this.walkBuf, k * 16); [TP[w.look % 7], SK[w.look % 5], LG[w.look % 4]].forEach((c, q) => this.walkCols[q].set([c[0], c[1], c[2], 1], k * 4)); }
    this.walkers.forEach((m, q) => { if (!m.thinInstanceCount) { m.thinInstanceSetBuffer("matrix", this.walkBuf, 16, false); m.thinInstanceSetBuffer("color", this.walkCols[q], 4, false); } m.setEnabled(true); m.thinInstanceCount = n; m.thinInstanceBufferUpdated("matrix"); m.thinInstanceBufferUpdated("color"); });
  }
  private marker(key: string, proto: string, color: string | null, at: V3): { root: TransformNode; icon: TransformNode } {
    let m = this.marks.find((q) => q.key === key); if (!m) { if (color && !this.markProto.has(proto)) this.markProto.set(proto, this.markerProto(proto, color, 8.4, 60)); const P = this.markProto.get(proto)!, root = new TransformNode(key, this.scene), icon = new TransformNode("i", this.scene); icon.parent = root; const ms = [P.ring, P.icon, P.beam].map((q) => q.clone(key)); ms[0].parent = root; ms[1].parent = icon; ms[2].parent = root; ms.forEach((q) => { q.setEnabled(true); q.isPickable = false; }); root.position.set(at.x, at.y, at.z); m = { key, root, icon, meshes: ms }; this.marks.push(m); } return m;
  }
  private fares(sim: Sim, dt: number, taxi: V3): void {
    const F = sim.fares, live = new Set<string>(), T = this.time, people = new Set<string>();
    if (F.phase === "seek") for (const c of F.candidates) { const k = `c${c.id}`; live.add(k); const m = this.marker(k, c.cls, null, c.spot), d = Math.hypot(c.spot.x - taxi.x, c.spot.z - taxi.z), s = clamp(d / 60, clamp(d / 14, 0.01, 1), 3.6); m.icon.position.y = 4.6 + s * 1.2 + Math.sin(T * 3 + c.id) * 0.25; m.icon.scaling.setAll(s); m.icon.rotation.y = T * 1.6 + c.id; const e = this.person(c.who.id, sim); people.add(c.who.id); e.root.position.set(c.spot.walkX, c.spot.y + 0.16 + Math.abs(Math.sin(T * 6 + c.id)) * 0.14, c.spot.walkZ); e.root.rotation.set(0, Math.atan2(taxi.x - c.spot.walkX, taxi.z - c.spot.walkZ), 0); e.root.scaling.setAll(1.18); e.arm.rotation.set(0, 0, -0.35 + Math.sin(T * 9 + c.id) * 0.45); }
    if (F.ride && (F.phase === "ride" || F.phase === "board")) { const q = F.ride.dest, k = `d${F.ride.id}`; live.add(k); const m = this.marker(k, `dest-${q.def.id}`, q.def.color, q), d = Math.hypot(q.x - taxi.x, q.z - taxi.z), s = clamp(d / 70, 1.2, 4); m.icon.position.y = 6 + s * 1.5 + Math.sin(T * 4) * 0.5; m.icon.scaling.setAll(s); m.icon.rotation.y = T * 2; }
    if (sim.ring) { const k = `r${sim.lesson}`; live.add(k); const m = this.marker(k, "short", null, sim.ring); m.icon.position.y = 6 + Math.sin(T * 3) * 0.3; m.icon.rotation.y = T * 2; }
    this.marks = this.marks.filter((m) => { if (live.has(m.key)) return true; m.root.dispose(); return false; });
    this.joy = Math.max(0, this.joy - dt * 0.9);
    if (F.ride && F.phase === "ride" && !(this.hop && !this.hop.out)) { // the fare rides up through the roof hatch
      const e = this.person(F.ride.who.id, sim), t = sim.taxi; people.add(F.ride.who.id); const o = rot(this.taxi!.root.rotationQuaternion as unknown as Quat, { x: 0, y: -0.3, z: this.taxi!.hatch }); e.root.position.set(taxi.x + o.x, taxi.y + o.y + this.joy * 0.12, taxi.z + o.z); const s = Math.sin(T * 13) * 0.12 * this.joy; e.root.rotation.set(clamp(-t.speed * 0.004, -0.2, 0), t.yaw, -this.lean * 3 + s); e.root.scaling.setAll(1); const up = Math.max(this.joy, t.air > 0.2 ? 1 : 0, t.drift.on ? 0.8 : 0); e.arm.rotation.set(0, 0, lerp(-2.6, -0.25, up) + Math.sin(T * 14) * 0.25 * up);
    }
    if (this.hop) { const h = this.hop; h.t += dt; const e = this.people.get(h.id), dur = 0.6; if (!e || h.t > (h.out ? 3 : dur)) this.hop = null; else { people.add(h.id); const k = clamp(h.t / dur, 0, 1), to = h.out ? h.to : taxi; e.root.position.set(lerp(h.from.x, to.x, k), lerp(h.from.y, to.y, k) + Math.sin(k * Math.PI) * 2.4 + (k >= 1 ? Math.abs(Math.sin(T * 8)) * 0.3 : 0), lerp(h.from.z, to.z, k)); e.root.rotation.set(k < 1 ? k * 6.28 * (h.out ? 1 : -1) : 0, Math.atan2(taxi.x - to.x, taxi.z - to.z), 0); e.arm.rotation.set(0, 0, -0.3 + Math.sin(T * 12) * 0.4); } }
    for (const [id, p] of this.people) p.root.setEnabled(people.has(id));
  }
  private guide(sim: Sim, dt: number, taxi: V3, g: { show: boolean; direct: boolean }): void {
    const r = sim.fares.ride, on = g.show && !!r && sim.fares.phase === "ride"; this.arrow.setEnabled(on); if (!on) return; const G = g.direct || !sim.guide ? r!.dest : sim.guide, want = Math.atan2(G.x - taxi.x, G.z - taxi.z); this.arrowYaw += wrapAngle(want - this.arrowYaw) * (1 - Math.exp(-9 * dt));
    const bump = this.camera.mode === "bumper", f = this.camera.cam.getDirection(Vector3.Forward()); this.arrow.position.set(taxi.x + f.x * (bump ? 7 : 2), taxi.y + (bump ? 2.9 : 3.15) + Math.sin(this.time * 4) * 0.07, taxi.z + f.z * (bump ? 7 : 2)); const cy = Math.atan2(f.x, f.z); this.arrow.rotation.set(-0.8, cy, 0); this.vane.rotation.y = this.arrowYaw - cy; // tipped up so the face, not the edge, meets the camera
    this.arrow.scaling.setAll(this.camera.mode === "far" ? 1.05 : 0.8);
  }
  private tick(sim: Sim, dt: number): void {
    const T = this.time, c = this.camera.cam.position; this.skyM.setVector3("eye", c); this.skyM.setFloat("time", T); this.seaM.setVector3("eye", c); this.seaM.setFloat("time", T); this.beamM.setFloat("time", T);
    this.tokenM.forEach((m, k) => { m.setEnabled(sim.tokens[k] && sim.mode.id !== "school"); m.rotation.y = T * 2.4; m.position.y = this.city.tokens[k].y + 1.5 + Math.sin(T * 3 + k) * 0.18; }); this.sparkM.forEach((m, k) => { m.setEnabled(sim.sparks[k] && sim.mode.extend); m.rotation.y = -T * 2.4; m.position.y = this.city.sparks[k].y + 1.5 + Math.sin(T * 3 + k) * 0.18; });
    if (this.lights) { const L = this.lights; let key = ""; const st = L.list.map((l) => { const s = signal(l.n, sim.time)[l.ns ? "ns" : "ew"]; key += s; return s; }); if (key !== L.phase) { L.phase = key; st.forEach((s, i) => L.col.set(s === "g" ? [0.15, 1.8, 0.7, 1] : s === "y" ? [2, 1.3, 0.2, 1] : [2, 0.2, 0.2, 1], i * 4)); L.m.thinInstanceBufferUpdated("color"); } }
    for (const f of this.flying) { f.t += dt; f.v.y -= 20 * dt; f.p.x += f.v.x * dt; f.p.y += f.v.y * dt; f.p.z += f.v.z * dt; if (f.p.y < f.floor && f.t < 4) { f.p.y = f.floor; f.v.y = Math.abs(f.v.y) * 0.35; f.v.x *= 0.7; f.v.z *= 0.7; f.w.scaleInPlace(0.6); } const w = f.w, l = w.length(); if (l > 0.01) f.q = Quaternion.RotationAxis(w.scale(1 / l), l * dt).multiply(f.q); for (const m of f.m) { m.position.set(f.p.x, f.p.y, f.p.z); m.rotationQuaternion!.copyFrom(f.q); if (f.t > 3) m.scaling.scaleInPlace(Math.max(0.01, 1 - dt * 3)); } } this.flying = this.flying.filter((f) => { if (f.t < 4) return true; f.m.forEach((m) => m.dispose()); return false; });
    this.lodT -= dt; const veil = this.veiled(c); if (veil !== this.veil || Math.hypot(c.x - this.propAt.x, c.z - this.propAt.z) > 14) { this.veil = veil; this.propAt.copyFrom(c); this.fillProps(sim); this.refreshCasters(); }
  }
  private veil = ""; private bulky: number[] | null = null;
  /** Foliage and stalls the camera is inside of. They are hidden rather than filling the screen. */
  private veiled(c: Vector3): string {
    const R: Partial<Record<PropKind, number>> = { tree: 2.9, pine: 2.7, cypress: 1.9, umbrella: 1.9, stall: 2.3, planter: 1.2 }, P = this.city.props; this.bulky ??= P.map((_, k) => k).filter((k) => R[P[k].kind]); let id = "";
    for (const k of this.bulky) { const p = P[k], dx = p.x - c.x, dz = p.z - c.z; if (dx * dx + dz * dz < (R[p.kind]! * p.s) ** 2 && c.y > p.y && c.y < p.y + 9) id += `${k},`; } return id;
  }
  private fillProps(sim: Sim): void {
    const c = this.camera.cam.position, by = new Map<PropKind, number[]>(), R = this.propRadius, hide = new Set(this.veil.split(",").filter(Boolean).map(Number));
    this.city.props.forEach((p, k) => { if (sim.propHit[k] || hide.has(k)) return; const d = Math.hypot(p.x - c.x, p.z - c.z); if (d > (BIG.has(p.kind) ? R * 1.9 : p.kind === "lamp" ? R * 1.2 : R)) return; let l = by.get(p.kind); if (!l) by.set(p.kind, (l = [])); l.push(k); });
    for (const [kind, ms] of this.propMeshes) { const l = by.get(kind) ?? []; for (const m of ms) m.setEnabled(l.length > 0); if (!l.length) continue; const buf = new Float32Array(l.length * 16), col = new Float32Array(l.length * 4); l.forEach((k, i) => { const p = this.city.props[k], v = BIG.has(kind) ? 0.86 + p.tint * 0.28 : 1; Quaternion.RotationYawPitchRollToRef(p.yaw, 0, 0, this.tmpQ); Matrix.ComposeToRef(new Vector3(p.s, p.s * (0.94 + p.tint * 0.12), p.s), this.tmpQ, new Vector3(p.x, p.y, p.z), this.tmpM); this.tmpM.copyToArray(buf, i * 16); col.set([v, v, v * 0.96, 1], i * 4); }); for (const m of ms) { m.thinInstanceSetBuffer("matrix", buf, 16, true); m.thinInstanceSetBuffer("color", col, 4, true); } }
  }
  /** Project a world point; z > 0 when in front of the camera. */
  project(p: V3): { x: number; y: number; front: boolean } { const m = this.scene.getTransformMatrix().m, w = p.x * m[3] + p.y * m[7] + p.z * m[11] + m[15], X = p.x * m[0] + p.y * m[4] + p.z * m[8] + m[12], Y = p.x * m[1] + p.y * m[5] + p.z * m[9] + m[13]; return { x: (X / w) * 0.5 + 0.5, y: 0.5 - (Y / w) * 0.5, front: w > 0 }; }
}
