import '@babylonjs/core/Meshes/thinInstanceMesh';
import type { PBRMaterial } from '@babylonjs/core/Materials/PBR/pbrMaterial';
import type { Mesh } from '@babylonjs/core/Meshes/mesh';
import type { Scene } from '@babylonjs/core/scene';
import type { Quat, V3 } from '../core/math';
import { VEHICLES, type VehicleId } from '../vehicles/specs';
import type { Vehicle } from '../vehicles/vehicle';
import { type CarPart, carModel, paintOf, wheelMesh } from './carmodels';
import { type Env, pbr } from './env';
import { type Mats, plug } from './materials';
import type { RGB } from './mesher';

const MAX = 28, FAR = 230;
interface Batch { id: VehicleId; parts: { part: CarPart; mesh: Mesh; col: Float32Array | null }[]; m: Float32Array; n: number }
const setM = (o: Float32Array, i: number, q: Quat, p: V3, s = 1): void => { const { x, y, z, w } = q; o[i] = (1 - 2 * (y * y + z * z)) * s; o[i + 1] = 2 * (x * y + w * z) * s; o[i + 2] = 2 * (x * z - w * y) * s; o[i + 3] = 0; o[i + 4] = 2 * (x * y - w * z) * s; o[i + 5] = (1 - 2 * (x * x + z * z)) * s; o[i + 6] = 2 * (y * z + w * x) * s; o[i + 7] = 0; o[i + 8] = 2 * (x * z + w * y) * s; o[i + 9] = 2 * (y * z - w * x) * s; o[i + 10] = (1 - 2 * (x * x + y * y)) * s; o[i + 11] = 0; o[i + 12] = p.x; o[i + 13] = p.y; o[i + 14] = p.z; o[i + 15] = 1; };
const mulQ = (a: Quat, b: Quat): Quat => ({ w: a.w * b.w - a.x * b.x - a.y * b.y - a.z * b.z, x: a.w * b.x + a.x * b.w + a.y * b.z - a.z * b.y, y: a.w * b.y - a.x * b.z + a.y * b.w + a.z * b.x, z: a.w * b.z + a.x * b.y - a.y * b.x + a.z * b.w });
const rot = (q: Quat, x: number, y: number, z: number): V3 => { const tx = 2 * (q.y * z - q.z * y), ty = 2 * (q.z * x - q.x * z), tz = 2 * (q.x * y - q.y * x); return { x: x + q.w * tx + q.y * tz - q.z * ty, y: y + q.w * ty + q.z * tx - q.x * tz, z: z + q.w * tz + q.x * ty - q.y * tx }; };

/** All vehicles share eight instanced models; per-instance colour carries paint, damage grime and lamp state. */
export class VehicleView {
  readonly casters: Mesh[] = []; private batches = new Map<VehicleId, Batch>(); private wheels: { mesh: Mesh; m: Float32Array; n: number }[] = []; readonly poses = new Map<number, { p: V3; q: Quat }>();
  constructor(scene: Scene, env: Env, mats: Mats) {
    const paint = pbr('carpaint', scene, env, { rough: 0.3, metal: 0.18 }), glass = pbr('carglass', scene, env, { color: [0.012, 0.018, 0.022], rough: 0.06, metal: 0.1 }), lamp = pbr('carlamp', scene, env, { rough: 0.3 }); paint.clearCoat.isEnabled = true; paint.clearCoat.intensity = 0.7; paint.clearCoat.roughness = 0.06; glass.alpha = 0.62; plug(lamp).glow = 3.2;
    const M: Record<CarPart, PBRMaterial> = { paint, trim: mats.solid, glass, head: lamp, tail: lamp, red: lamp, blue: lamp };
    for (const id of Object.keys(VEHICLES) as VehicleId[]) { const model = carModel(id), parts: Batch['parts'] = []; for (const part of Object.keys(model) as CarPart[]) { const src = model[part]!; if (src.empty) continue; const mesh = src.build(`car-${id}-${part}`, scene, M[part]); mesh.alwaysSelectAsActiveMesh = true; mesh.isVisible = false; mesh.receiveShadows = part === 'paint' || part === 'trim'; if (part === 'paint' || part === 'trim' || part === 'glass') this.casters.push(mesh); parts.push({ part, mesh, col: part === 'glass' || part === 'trim' ? null : new Float32Array(MAX * 4) }); } this.batches.set(id, { id, parts, m: new Float32Array(MAX * 16), n: 0 }); }
    for (const k of ['car', 'bike'] as const) { const mesh = wheelMesh(k).build(`wheel-${k}`, scene, mats.solid); mesh.alwaysSelectAsActiveMesh = true; mesh.receiveShadows = true; this.casters.push(mesh); this.wheels.push({ mesh, m: new Float32Array(MAX * 8 * 4 * 16), n: 0 }); }
  }
  update(list: readonly Vehicle[], a: number, cx: number, cz: number, night: number, time: number, reduceFlash: boolean): void {
    for (const b of this.batches.values()) b.n = 0; for (const w of this.wheels) w.n = 0; this.poses.clear();
    const set = (c: Float32Array, i: number, r: number, g: number, b: number): void => { c[i * 4] = r; c[i * 4 + 1] = g; c[i * 4 + 2] = b; c[i * 4 + 3] = 1; };
    for (const v of list) {
      if (Math.abs(v.pos.x - cx) > FAR || Math.abs(v.pos.z - cz) > FAR) continue; const b = this.batches.get(v.spec.id)!; if (b.n >= MAX) continue;
      const p = { x: 0, y: 0, z: 0 }; let q: Quat = { x: 0, y: 0, z: 0, w: 1 }; v.pose(a, p, q); const s = v.spec;
const o = rot(q, 0, -s.com, 0), base = { x: p.x + o.x, y: p.y + o.y, z: p.z + o.z }; if (v.isBike) { const l = v.prevLean + (v.lean - v.prevLean) * a; q = mulQ(q, { x: 0, y: 0, z: -Math.sin(l / 2), w: Math.cos(l / 2) }); } this.poses.set(v.id, { p: base, q });
      const i = b.n++; setM(b.m, i * 16, q, base); const dmg = 0.45 + 0.55 * Math.min(1, v.health / 80), c: RGB = v.spec.id === 'sentinel' ? [0.86, 0.87, 0.86] : paintOf(v.paint), on = v.lights && v.driver !== 'none', fl = reduceFlash ? 0.8 : Math.floor(time * 5) % 2 ? 1 : 0.06;
      for (const { part, col } of b.parts) if (col) { if (part === 'paint') set(col, i, c[0] * dmg + 0.02 * (1 - dmg), c[1] * dmg + 0.02 * (1 - dmg), c[2] * dmg + 0.02 * (1 - dmg)); else if (part === 'head') { const k = on ? 1.6 : 0.14; set(col, i, k, k * 0.92, k * 0.76); } else if (part === 'tail') { const k = v.brakeLight ? 1.5 : on ? 0.42 : 0.1; set(col, i, k, k * 0.05, k * 0.03); } else if (part === 'red') set(col, i, v.siren ? 2.6 * fl : 0.1, 0.02, 0.02); else set(col, i, 0.02, v.siren ? 0.35 * (1.06 - fl) : 0.02, v.siren ? 2.8 * (reduceFlash ? 0.8 : 1.06 - fl) : 0.12); }
      const W = this.wheels[v.isBike ? 1 : 0]!; const used = v.isBike ? [0, 2] : [0, 1, 2, 3];
      for (const k of used) { const w = v.wheels[k]!; if (W.n >= MAX * 32) break; const st = w.front ? v.steerAngle : 0, wx = v.isBike ? 0 : w.lx, h = s.radius + (v.isBike ? 0 : Math.max(-0.12, Math.min(0.12, w.comp))), o2 = rot(q, wx, h, w.lz), sq: Quat = mulQ(mulQ(q, { x: 0, y: Math.sin(st / 2), z: 0, w: Math.cos(st / 2) }), { x: Math.sin(w.spin / 2), y: 0, z: 0, w: Math.cos(w.spin / 2) }); setM(W.m, W.n++ * 16, sq, { x: base.x + o2.x, y: base.y + o2.y, z: base.z + o2.z }, s.radius); }
    }
    for (const b of this.batches.values()) for (const { mesh, col } of b.parts) { mesh.isVisible = b.n > 0; if (!b.n) continue; mesh.thinInstanceSetBuffer('matrix', b.m, 16, false); if (col) mesh.thinInstanceSetBuffer('color', col, 4, false); mesh.thinInstanceCount = b.n; }
    for (const w of this.wheels) { w.mesh.isVisible = w.n > 0; if (w.n) { w.mesh.thinInstanceSetBuffer('matrix', w.m, 16, false); w.mesh.thinInstanceCount = w.n; } } void night;
  }
}
export { mulQ, rot };
