import { Matrix, Quaternion, Vector3 } from '@babylonjs/core/Maths/math';
import '@babylonjs/core/Meshes/thinInstanceMesh';
import type { Mesh } from '@babylonjs/core/Meshes/mesh';
import type { Scene } from '@babylonjs/core/scene';
import { PROP_SHAPE, type Prop, type PropType } from '../world/props';
import type { World } from '../world/world';
import type { LooseProp } from '../sim/physics';
import { type Signals } from '../world/roadGraph';
import { WATER_Y } from '../world/layout';
import { type Env, LightMapBaker } from './env';
import { buildBuildings } from './buildings';
import { type Batch, buildGround } from './ground';
import { buildLandmarks } from './landmarks';
import type { MatId, Mats } from './materials';
import { Mesher, type RGB, freeze } from './mesher';
import { type PropModel, propModels } from './propmodels';

const CELL = 160;
interface Field { type: PropType; model: PropModel; meshes: Mesh[]; list: { x: number; z: number; m: Matrix; tint: RGB | null; loose: LooseProp | null }[]; cap: number; loose: boolean }
const NO_CAST = new Set<MatId>(['mark', 'glow', 'lamp', 'pane', 'water', 'asphalt', 'walk', 'paving', 'plaza', 'grass']);

/** Static city: batched into cells for frustum culling, plus distance-culled instanced props. */
export class CityView {
  readonly casters: Mesh[] = []; readonly statics: Mesh[] = []; private fields: Field[] = []; private lx = 1e9; private lz = 1e9; density = 1;
  marks!: ReturnType<typeof buildLandmarks>; private sig!: Mesh; private sigList: { x: number; y: number; z: number; yaw: number; node: number; arm: number }[] = [];
  private tram: Mesh[] = []; private hands: Mesh[] = [];
  constructor(private scene: Scene, private w: World, private mats: Mats, private env: Env) {}

  async build(tick: (p: number, what: string) => Promise<void>): Promise<void> {
    const { scene, w, mats, env } = this, cells = new Map<string, Mesher>(), far = new Map<MatId, Mesher>(), lm = new LightMapBaker(), light = lm.add.bind(lm);
    const b: Batch = (mat, x, z) => { const k = `${mat}|${Math.floor(x / CELL)}|${Math.floor(z / CELL)}`; let m = cells.get(k); if (!m) cells.set(k, (m = new Mesher())); return m; }, fb: Batch = (mat) => { let m = far.get(mat); if (!m) far.set(mat, (m = new Mesher())); return m; };
    buildGround(w, b); await tick(0.2, 'Laying the streets');
    buildBuildings(w, b, light); await tick(0.45, 'Raising the skyline');
    this.marks = buildLandmarks(w, b, fb, light); await tick(0.55, 'Winding the Tide Clock');
    for (const p of w.props) { const s = Math.sin(p.yaw), c = Math.cos(p.yaw); if (p.type === 'lamp') light(p.x + s * 1.5, p.z + c * 1.5, 12.5, [1, 0.62, 0.34], 1.0); else if (p.type === 'stall') light(p.x, p.z, 6.5, [1, 0.62, 0.3], 1); else if (p.type === 'shelter') light(p.x, p.z, 6, [0.6, 0.85, 1], 0.6); else if (p.type === 'crane') { light(p.x, p.z, 26, [1, 0.72, 0.42], 1); light(p.x, p.z + 26, 26, [1, 0.72, 0.42], 0.9); } else if (p.type === 'boat') light(p.x, p.z, 8, [1, 0.7, 0.4], 0.6); }
    for (let x = 200; x < 400; x += 38) for (const z of [-362, -342, -322, -302]) light(x, z, 24, [1, 0.74, 0.44], 0.55); // yard floodlights
    env.lightmap = lm.bake(w, scene); await tick(0.68, 'Lighting the lamps');
    for (const [k, m] of cells) { if (m.empty) continue; const id = k.split('|')[0] as MatId, mesh = freeze(m.build(k, scene, mats[id]), !NO_CAST.has(id)); mesh.doNotSyncBoundingInfo = true; mesh.refreshBoundingInfo(); this.statics.push(mesh); if (!NO_CAST.has(id)) this.casters.push(mesh); if (NO_CAST.has(id) && (id === 'glow' || id === 'mark')) mesh.receiveShadows = id === 'mark'; }
    for (const [id, m] of far) { const mesh = freeze(m.build(`far-${id}`, scene, mats[id])); mesh.receiveShadows = false; mesh.alwaysSelectAsActiveMesh = true; }
    await tick(0.82, 'Unloading the ferries');
    { const m = new Mesher(), S = 3000, n = 24; for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) { const f = (q: number): number => { const t = (q / n) * 2 - 1; return Math.sign(t) * Math.pow(Math.abs(t), 2.2) * S; }; m.quad([f(i), WATER_Y, f(j)], [f(i + 1), WATER_Y, f(j)], [f(i + 1), WATER_Y, f(j + 1)], [f(i), WATER_Y, f(j + 1)]); } const mesh = freeze(m.build('water', scene, mats.water)); mesh.alwaysSelectAsActiveMesh = true; }
    this.buildProps(); this.buildMoving(); await tick(0.92, 'Opening the market');
  }

  private buildProps(): void {
    const models = propModels(), by = new Map<PropType, Prop[]>();
    for (const p of this.w.props) { let l = by.get(p.type); if (!l) by.set(p.type, (l = [])); l.push(p); }
    for (const [type, list] of by) {
      const model = models[type]; if (!model) continue; const meshes: Mesh[] = [];
      for (const id of Object.keys(model.parts) as MatId[]) { const part = model.parts[id]!; if (part.empty) continue; const m = part.build(`prop-${type}-${id}`, this.scene, this.mats[id]); m.receiveShadows = !NO_CAST.has(id); m.alwaysSelectAsActiveMesh = true; m.isVisible = false; meshes.push(m); if (!NO_CAST.has(id) || id === 'mark') this.casters.push(m); }
      this.fields.push({ type, model, meshes, cap: 0, loose: !!PROP_SHAPE[type]?.loose, list: list.map((p) => ({ x: p.x, z: p.z, m: Matrix.Compose(new Vector3(p.s, p.s, p.s), Quaternion.RotationAxis(Vector3.UpReadOnly, p.yaw), new Vector3(p.x, p.y, p.z)), tint: model.tints ? model.tints[p.v % model.tints.length]! : null, loose: null })) });
      if (type === 'signal') for (const p of list) this.sigList.push({ x: p.x, y: p.y, z: p.z, yaw: p.yaw, node: p.v >> 3, arm: p.v & 7 });
    }
    const m = new Mesher(); m.lathe(0, 0, 0, [[0.1, 0], [0, 0.01]], 10); const rot = new Mesher(); for (let i = 0; i < m.pos.length; i += 3) { rot.pos.push(m.pos[i]!, m.pos[i + 2]!, m.pos[i + 1]!); rot.nor.push(0, 0, 1); rot.uv.push(0, 0); rot.col.push(1, 1, 1, 1); } for (let i = 0; i < m.idx.length; i += 3) rot.idx.push(m.idx[i]!, m.idx[i + 2]!, m.idx[i + 1]!);
    this.sig = rot.build('signal-lamps', this.scene, this.mats.lamp); this.sig.alwaysSelectAsActiveMesh = true; this.sig.thinInstanceSetBuffer('matrix', new Float32Array(16 * 240), 16, false); this.sig.thinInstanceSetBuffer('color', new Float32Array(4 * 240), 4, false);
  }
  bindLoose(loose: readonly LooseProp[]): void { const at = new Map<string, LooseProp>(); for (const l of loose) at.set(`${l.prop.type}|${l.prop.x}|${l.prop.z}`, l); for (const f of this.fields) if (f.loose) for (const e of f.list) e.loose = at.get(`${f.type}|${e.x}|${e.z}`) ?? null; }

  private fill(f: Field, x: number, z: number): void {
    const R = f.model.radius * this.density, near = f.list.filter((p) => { const px = p.loose ? p.loose.x : p.x, pz = p.loose ? p.loose.z : p.z; return Math.abs(px - x) < R && Math.abs(pz - z) < R && (px - x) ** 2 + (pz - z) ** 2 < R * R; });
    const n = near.length; if (n > f.cap) f.cap = Math.min(f.list.length, Math.ceil(n * 1.4));
    const buf = new Float32Array(f.cap * 16), col = f.model.tints ? new Float32Array(f.cap * 4) : null;
    near.forEach((p, i) => { const l = p.loose; if (l && l.moved) Matrix.Compose(Vector3.OneReadOnly, new Quaternion(l.q.x, l.q.y, l.q.z, l.q.w), new Vector3(l.x, l.y, l.z)).copyToArray(buf, i * 16); else p.m.copyToArray(buf, i * 16); if (col && p.tint) col.set([p.tint[0], p.tint[1], p.tint[2], 1], i * 4); });
    for (const m of f.meshes) { m.isVisible = n > 0; if (!n) continue; m.thinInstanceSetBuffer('matrix', buf, 16, false); if (col) m.thinInstanceSetBuffer('color', col, 4, false); m.thinInstanceCount = n; }
  }
  private buildMoving(): void {
    const car = (mats: Record<string, Mesher>): void => { const s = mats['solid']!, g = mats['glass']!, l = mats['glow']!; s.color = [0.62, 0.16, 0.09]; s.box(0, 1.05, 0, 2.5, 1.1, 13, 1, false); s.color = [0.92, 0.85, 0.7]; s.box(0, 2.75, 0, 2.46, 0.5, 13, 1, false); s.box(0, 3.1, 0, 2, 0.2, 11.6); s.color = [0.08, 0.08, 0.09]; s.box(0, 0.35, 0, 2, 0.5, 11, 1, false); for (let i = -6; i <= 6; i++) { s.color = [0.92, 0.85, 0.7]; s.box(0, 2.05, i * 1.04, 2.52, 1, 0.12, 1, false); } g.color = [0.5, 0.5, 0.5]; g.box(0, 2.05, 0, 2.44, 1, 12.9, 0.12, false); l.color = [1, 0.72, 0.4]; l.box(0, 2.02, 0, 2.46, 0.7, 12.4, 1, false); l.color = [1, 0.9, 0.7]; for (const e of [-1, 1]) for (const x of [-0.8, 0.8]) l.box(x, 1.1, e * 6.52, 0.3, 0.2, 0.05, 1, false); };
    const M: Record<string, Mesher> = { solid: new Mesher(), glass: new Mesher(), glow: new Mesher() }; car(M);
    for (const id of ['solid', 'glow'] as const) { const m = M[id]!.build(`tram-${id}`, this.scene, this.mats[id]); m.thinInstanceSetBuffer('matrix', new Float32Array(16 * 4), 16, false); m.alwaysSelectAsActiveMesh = true; m.receiveShadows = true; if (id === 'solid') this.casters.push(m); this.tram.push(m); }
    for (const [L, wd] of [[1.1, 0.13], [1.55, 0.09]] as const) { const m = new Mesher(); m.color = [0.03, 0.06, 0.06]; for (let k = 0; k < 4; k++) { m.at(0, 0, 0, (k * Math.PI) / 2); m.box(0, L / 2 - 0.12, 3.46, wd, L, 0.04); } const h = m.build('hand', this.scene, this.mats.solid); h.thinInstanceSetBuffer('matrix', new Float32Array(64), 16, false); h.alwaysSelectAsActiveMesh = true; h.metadata = { L, wd }; this.hands.push(h); }
  }
  update(x: number, z: number, clock: number, signals: Signals, time: number): void {
    const moved = Math.hypot(x - this.lx, z - this.lz) > 14; if (moved) { this.lx = x; this.lz = z; }
    for (const f of this.fields) if (moved || (f.loose && f.list.some((l) => l.loose?.body && !l.loose.body.isSleeping()))) this.fill(f, x, z);
    // Traffic lights.
    const mb = new Float32Array(16 * 240), cb = new Float32Array(4 * 240); let n = 0;
    for (const s of this.sigList) { if (n > 234 || Math.abs(s.x - x) > 150 || Math.abs(s.z - z) > 150) continue; const p = signals.vehicle(s.node, s.arm), row = p === 'red' ? 0 : p === 'yellow' ? 1 : 2, c = [[1, 0.06, 0.03], [1, 0.5, 0.04], [0.05, 1, 0.4]][row]!, sn = Math.sin(s.yaw), cs = Math.cos(s.yaw); for (const [lx, ly] of [[0.02, 3.1], [-2.9, 4.85]] as const) { const lz = 0.28, o = n * 16; mb.set([cs, 0, -sn, 0, 0, 1, 0, 0, sn, 0, cs, 0, s.x + cs * lx + sn * lz, s.y + ly + 0.31 - row * 0.31, s.z - sn * lx + cs * lz, 1], o); cb.set([c[0]!, c[1]!, c[2]!, 1], n * 4); n++; } }
    this.sig.isVisible = n > 0; if (n) { this.sig.thinInstanceSetBuffer('matrix', mb, 16, false); this.sig.thinInstanceSetBuffer('color', cb, 4, false); this.sig.thinInstanceCount = n; }
    // Two trams shuttle along the viaduct, pausing at each street.
    const T = new Float32Array(64); let k = 0; for (const [o, dir, lx] of [[0, 1, -0.0], [0.5, -1, 0.0]] as const) { const u = (time / 74 + o) % 1, a = u * 6, seg = Math.floor(a), f = Math.min(1, (a - seg) / 0.8), e = f * f * (3 - 2 * f), t = (seg + e) / 6, zz = dir > 0 ? -330 + t * 760 : 430 - t * 760; if ((o === 0) !== (Math.floor(time / 74) % 2 === 0)) continue; for (const d of [-6.7, 6.7]) { T.set([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, -70 + lx, 7.95, zz + d, 1], k * 16); k++; } }
    for (const m of this.tram) { m.isVisible = k > 0; if (k) { m.thinInstanceSetBuffer('matrix', T, 16, false); m.thinInstanceCount = k; } }
    const C = this.marks.clock; this.hands.forEach((h, i) => { const a = i ? (clock % 1) * Math.PI * 2 : ((clock % 12) / 12) * Math.PI * 2, H = new Float32Array(64); for (let q = 0; q < 4; q++) { const yaw = (q * Math.PI) / 2; Matrix.RotationZ(a).multiply(Matrix.Identity()).copyToArray(H, q * 16); const R = Matrix.RotationZ(-(-a)).multiply(Matrix.RotationY(yaw)).multiply(Matrix.Translation(C.x, C.y + this.w.height(C.x, C.z), C.z)); R.copyToArray(H, q * 16); } h.thinInstanceSetBuffer('matrix', H, 16, false); });
  }
  refresh(): void { this.lx = 1e9; }
}
