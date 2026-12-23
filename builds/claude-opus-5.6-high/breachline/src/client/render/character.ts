/** Operators: rigid-skinned armour kits, procedural locomotion, aim IK and collapse. Proportions follow shared/sim/hitbox.ts. */
import { BoundingInfo } from '@babylonjs/core/Culling/boundingInfo';
import { Skeleton } from '@babylonjs/core/Bones/skeleton';
import { Bone } from '@babylonjs/core/Bones/bone';
import { Matrix, Vector3 } from '@babylonjs/core/Maths/math.vector';
import { Mesh } from '@babylonjs/core/Meshes/mesh';
import { VertexBuffer } from '@babylonjs/core/Buffers/buffer';
import type { PBRMaterial } from '@babylonjs/core/Materials/PBR/pbrMaterial';
import { WEAPON_IDS, WEAPONS, type WeaponId } from '../../shared/content/weapons';
import { clamp, damp, lerp } from '../../shared/math';
import { PF } from '../../shared/net/protocol';
import type { RemoteView } from '../runtime/net';
import { Geo, KIT, type Rgb } from './geo';
import { buildGun, type GunModel } from './guns';
import { toMesh, type Stage } from './stage';

const B = { PELVIS: 0, CHEST: 1, HEAD: 2, UAL: 3, UAR: 4, FAL: 5, FAR: 6, THL: 7, THR: 8, SHL: 9, SHR: 10, FTL: 11, FTR: 12 } as const, NB = 13;
const UA = 0.27, FA = 0.25, TH = 0.43, SH = 0.42;

function buildBody(team: 0 | 1, accent: Rgb): Geo {
  const g = new Geo(), t0 = team === 0, CL: Rgb = t0 ? [0.40, 0.47, 0.52] : [0.56, 0.45, 0.34], PL: Rgb = t0 ? [0.40, 0.52, 0.59] : [0.36, 0.33, 0.31], DK: Rgb = [0.27, 0.285, 0.3], DD: Rgb = [0.17, 0.18, 0.19], WB: Rgb = t0 ? [0.3, 0.34, 0.36] : [0.4, 0.34, 0.27];
  const bone = (b: number, f: () => void) => { g.bone = b; f(); };
  bone(B.PELVIS, () => {
    g.s('camo', CL); g.at(0, 0, 0, () => g.lathe([[0, -0.13], [0.1, -0.12], [0.155, -0.04], [0.16, 0.04], [0.145, 0.13], [0.14, 0.2]], 16, -0.2), 0, 0, 0, 1.06, 1, 0.8); g.s('webbing', DK); g.at(0, 0.075, 0, () => g.lathe([[0.15, -0.028], [0.172, -0.026], [0.172, 0.026], [0.15, 0.028]], 18, 0.4), 0, 0, 0, 1.03, 1, 0.82); g.s('gunmetal', DK); g.box(0.06, 0.045, 0.02, 0.006, 0, 0.075, 0.143);
    g.s('fabric', WB); for (const [x, z, r] of [[-0.165, 0.02, 0.2], [0.17, -0.03, -0.2], [-0.09, -0.135, 0]] as const) g.at(x, 0.045, z, () => { g.box(0.07, 0.12, 0.075, 0.014); g.s('webbing', DK); g.box(0.074, 0.025, 0.079, 0.006, 0, 0.035); g.s('fabric', WB); }, 0, r); g.s('paint', PL); g.box(0.12, 0.09, 0.03, 0.012, 0, -0.045, 0.125);
  });
  bone(B.CHEST, () => { // Origin at the base of the ribs, y up.
    g.s('camo', CL); g.at(0, 0, 0, () => g.lathe([[0, -0.1], [0.13, -0.09], [0.148, 0], [0.175, 0.14], [0.18, 0.24], [0.13, 0.335], [0.065, 0.365], [0, 0.37]], 18, -0.2), 0, 0, 0, 1.05, 1, 0.74);
    g.s('paint', PL); g.extrudeX([[0.1, 0.03], [0.142, 0.06], [0.158, 0.2], [0.13, 0.31], [0.1, 0.32]], t0 ? 0.27 : 0.29, 0.016); g.extrudeX([[-0.1, 0.32], [-0.14, 0.3], [-0.156, 0.18], [-0.14, 0.02], [-0.1, 0.0]], 0.28, 0.016); g.s('webbing', DK); for (const x of [-1, 1]) { g.box(0.045, 0.02, 0.25, 0.006, x * 0.095, 0.335, 0); g.at(x * 0.16, 0.12, 0, () => g.box(0.03, 0.14, 0.2, 0.01), 0, 0, x * -0.08); }
    g.s('fabric', WB); for (let i = -1; i <= 1; i++) { g.box(0.07, 0.115, 0.045, 0.01, i * 0.078, 0.06, 0.168); g.s('webbing', DK); g.box(0.074, 0.03, 0.05, 0.006, i * 0.078, 0.1, 0.169); g.s('fabric', WB); }
    g.s('paint', accent); if (t0) { g.box(0.075, 0.032, 0.012, 0.003, 0.075, 0.26, 0.148); g.box(0.2, 0.026, 0.012, 0.003, 0, 0.25, -0.156); } else { g.at(-0.07, 0.24, 0.15, () => g.box(0.03, 0.12, 0.012, 0.003), 0, 0, 0.5); for (const x of [-0.06, 0.06]) g.at(x, 0.2, -0.158, () => g.box(0.028, 0.15, 0.012, 0.003), 0, 0, x * 8); } g.s('glow', accent); g.box(0.03, 0.03, 0.01, 0.003, t0 ? -0.095 : 0.1, 0.27, 0.146);
    // Back pack: slim rebreather for Tidewatch, tall radio frame for Ironquay.
    if (t0) { g.s('polymer', DK); for (const x of [-0.055, 0.055]) g.at(x, 0.15, -0.195, () => g.capsule(0, -0.09, 0, 0, 0.09, 0, 0.045, 0.045, 12, 4)); g.s('paint', PL); g.box(0.17, 0.05, 0.075, 0.014, 0, 0.17, -0.195); g.s('glow', accent); g.box(0.1, 0.012, 0.006, 0.001, 0, 0.17, -0.235); }
    else { g.s('polymer', DK); g.box(0.2, 0.27, 0.1, 0.018, 0, 0.17, -0.2); g.s('paint', PL); g.box(0.14, 0.13, 0.03, 0.01, 0, 0.13, -0.25); g.s('gunmetal', DD); g.pipe([[0.085, 0.28, -0.2], [0.085, 0.52, -0.22]], 0.0045, 6); g.s('glow', accent); for (const x of [-0.05, 0.05]) g.box(0.03, 0.012, 0.006, 0.001, x, 0.245, -0.252); }
    g.s('fabric', DK); g.at(0, 0.36, 0, () => g.lathe([[0.075, -0.03], [0.078, 0.01], [0.062, 0.05], [0, 0.055]], 14, -0.2));
  });
  bone(B.HEAD, () => { // Origin at the neck; head centre 0.16 above.
    g.s('fabric', DD); g.at(0, 0.015, -0.005, () => g.cyl(0.07, 0.11, 12)); const y = 0.155; g.s('fabric', DK); g.at(0, y - 0.01, 0.01, () => g.sphere(0.102, 16, 10, 1.12)); g.s('paint', PL);
    if (t0) { g.at(0, y + 0.02, -0.006, () => g.lathe([[0.128, -0.05], [0.134, -0.03], [0.13, 0.03], [0.1, 0.09], [0.05, 0.117], [0, 0.122]], 20, -0.2), 0, 0, 0, 0.98, 1, 1.08); g.at(0, y - 0.075, 0.02, () => g.lathe([[0.075, -0.03], [0.1, 0.0], [0.108, 0.035], [0.09, 0.04]], 18, -0.2)); g.s('glass', [0.1, 0.3, 0.36]); g.at(0, y - 0.005, 0.012, () => g.lathe([[0.085, -0.052], [0.121, -0.04], [0.127, 0.012], [0.112, 0.045]], 20, -0.2, Math.PI), 0, 0, 0); g.s('polymer', DK); for (const x of [-1, 1]) g.at(x * 0.125, y - 0.005, 0, () => g.cyl(0.036, 0.03, 14, 0.008), 0, 0, Math.PI / 2); g.s('glow', accent); for (const x of [-1, 1]) g.at(x * 0.1415, y - 0.005, 0, () => g.cyl(0.014, 0.004, 10, 0.001), 0, 0, Math.PI / 2); g.s('paint', accent); g.box(0.022, 0.016, 0.2, 0.004, 0, y + 0.133, -0.01); }
    else { g.at(0, y, 0, () => { g.extrudeX([[0.105, 0.03], [0.1, 0.085], [0.03, 0.128], [-0.075, 0.12], [-0.135, 0.06], [-0.135, -0.05], [-0.06, -0.06], [-0.02, 0.02]], 0.19, 0.03); for (const x of [-1, 1]) g.box(0.026, 0.1, 0.15, 0.012, x * 0.105, 0.03, -0.035); g.box(0.2, 0.018, 0.06, 0.007, 0, 0.048, 0.115); }); g.s('polymer', DK); g.at(0, y - 0.06, 0.085, () => g.box(0.09, 0.075, 0.06, 0.02), 0.1); for (const x of [-1, 1]) g.at(x * 0.057, y - 0.075, 0.09, () => g.cyl(0.03, 0.045, 14, 0.007), 0, 0.5 * x, Math.PI / 2); g.s('glass', [0.5, 0.25, 0.08]); for (const x of [-1, 1]) g.at(x * 0.04, y + 0.008, 0.092, () => g.box(0.064, 0.044, 0.035, 0.012), 0, x * 0.32); g.s('glow', accent); g.box(0.014, 0.01, 0.01, 0.002, 0.075, y + 0.085, 0.085); g.s('paint', accent); g.at(0, y + 0.128, -0.03, () => g.box(0.2, 0.012, 0.028, 0.004)); }
  });
  for (const s of [-1, 1] as const) {
    bone(s < 0 ? B.UAL : B.UAR, () => { g.s('camo', CL); g.capsule(0, 0.01, 0, 0, -UA, 0, 0.068, 0.052, 12, 4); g.s('paint', PL); g.at(s * 0.018, -0.03, 0, () => g.lathe([[0.086, -0.075], [0.084, -0.02], [0.074, 0.035], [0.045, 0.07], [0, 0.082]], 14, -0.2), 0, 0, s * 0.16); if (s > 0 === t0) { g.s('paint', accent); g.at(s * 0.019, -0.09, 0, () => g.lathe([[0.0865, -0.012], [0.0885, -0.01], [0.0885, 0.01], [0.0865, 0.012]], 14, 0.3), 0, 0, s * 0.16); } });
    bone(s < 0 ? B.FAL : B.FAR, () => { g.s('camo', CL); g.capsule(0, 0, 0, 0, -FA + 0.05, 0, 0.055, 0.04, 12, 4); g.s('polymer', DK); g.at(0, 0, -0.03, () => g.sphere(0.047, 10, 7)); g.box(0.075, 0.13, 0.04, 0.014, 0, -0.12, -0.03); g.s('fabric', DD); g.capsule(0, -FA + 0.055, 0, 0, -FA - 0.02, 0, 0.041, 0.043, 11, 3); g.capsule(0.0, -FA - 0.02, 0.0, 0, -FA - 0.075, 0.03, 0.04, 0.03, 10, 3); g.capsule(s * -0.028, -FA - 0.02, 0.015, s * -0.036, -FA - 0.065, 0.045, 0.015, 0.012, 7, 2); });
    bone(s < 0 ? B.THL : B.THR, () => { g.s('camo', CL); g.capsule(0, 0.02, 0, 0, -TH + 0.03, 0, 0.098, 0.068, 14, 4); g.s('paint', PL); g.at(s * 0.02, -0.18, 0.045, () => g.box(0.12, 0.2, 0.085, 0.03), 0.06); g.s('webbing', DK); g.at(0, -0.12, 0, () => g.lathe([[0.09, -0.015], [0.1, -0.013], [0.1, 0.013], [0.09, 0.015]], 14, 0.3)); if (s > 0) { g.s('polymer', DK); g.at(0.105, -0.13, 0, () => g.box(0.04, 0.17, 0.08, 0.012)); g.s('grip', DD); g.at(0.11, -0.02, -0.02, () => g.box(0.028, 0.08, 0.045, 0.008), -0.25); } else { g.s('fabric', WB); g.box(0.055, 0.13, 0.12, 0.016, -0.1, -0.2, 0); } });
    bone(s < 0 ? B.SHL : B.SHR, () => { g.s('camo', CL); g.capsule(0, 0, 0, 0, -SH + 0.07, 0, 0.073, 0.055, 13, 4); g.s('polymer', DK); g.at(0, 0.005, 0.05, () => g.box(0.105, 0.13, 0.055, 0.026)); g.s('paint', PL); g.at(0, -0.19, 0.045, () => g.box(0.095, 0.21, 0.05, 0.02), 0.03); g.s('fabric', DD); g.at(0, -SH + 0.09, 0, () => g.lathe([[0.058, -0.06], [0.066, -0.04], [0.07, 0.045], [0.06, 0.055]], 14, -0.2)); if (s < 0) { g.s('paint', accent); g.box(0.05, 0.014, 0.012, 0.003, 0, -0.27, 0.066); } });
    bone(s < 0 ? B.FTL : B.FTR, () => { g.s('leather', DD); g.capsule(0, 0.0, -0.01, 0, -0.03, 0.0, 0.056, 0.055, 11, 3); g.extrudeX([[-0.085, -0.075], [0.185, -0.075], [0.195, -0.045], [0.12, -0.008], [0.03, 0.02], [-0.07, 0.015], [-0.09, -0.03]], 0.092, 0.018); g.s('grip', [0.12, 0.12, 0.125]); g.extrudeX([[-0.092, -0.098], [0.17, -0.098], [0.2, -0.082], [0.2, -0.066], [-0.095, -0.066]], 0.1, 0.007); });
  }
  return g;
}

interface GunMesh { mesh: Mesh; model: GunModel }
type P3 = [number, number, number];
const sub = (a: P3, b: P3): P3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], dot = (a: P3, b: P3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], len = (a: P3) => Math.hypot(a[0], a[1], a[2]) || 1e-6, nrm = (a: P3): P3 => { const l = len(a); return [a[0] / l, a[1] / l, a[2] / l]; }, crs = (a: P3, b: P3): P3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], mad = (a: P3, b: P3, k: number): P3 => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k], mx = (a: P3, b: P3, t: number): P3 => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];
/** Middle joint of a two-bone chain bending toward `pole`. */
function ik(a: P3, t: P3, l1: number, l2: number, pole: P3): { j: P3; e: P3 } {
  let d = sub(t, a), l = len(d); const max = (l1 + l2) * 0.998; let e = t; if (l > max) { e = mad(a, d, max / l); d = sub(e, a); l = max; } const u: P3 = [d[0] / l, d[1] / l, d[2] / l], c = clamp((l1 * l1 + l * l - l2 * l2) / (2 * l1 * l), -1, 1), s = Math.sqrt(1 - c * c); const p = nrm(mad(pole, u, -dot(pole, u))); return { j: mad(mad(a, u, l1 * c), p, l1 * s), e };
}

export class Rig {
  readonly mesh: Mesh; private readonly skel: Skeleton; private readonly bones: Bone[] = []; readonly mat: PBRMaterial; private readonly amb = new Float32Array(18); private readonly ambT = new Float32Array(18); private readonly guns = new Map<WeaponId, GunMesh>(); private gun: GunMesh | null = null; readonly muzzle = new Vector3();
  used = -1; dead = false; private deadT = 0; private fallX = 0; private fallZ = 1; private seedA = 0; private phase = 0; private moveX = 0; private moveZ = 0; private crouch = 0; private ads = 0; private sprint = 0; private air = 0; private reload = 0; private relT = 0; private kick = 0; private throwT = -1; private meleeT = -1; private flinch = 0; private probeT = 0; private first = true; deathAge = 0; yaw = 0; readonly pos = new Vector3(); readonly head = new Vector3(); feet = 0; onStep: (() => void) | null = null;
  constructor(private readonly stage: Stage, private readonly lib: CharacterLib, readonly team: 0 | 1, n: number) {
    const s = stage.scene; this.mat = stage.mats.kit(`char${team}_${n}`, 'cube'); this.mesh = lib.body(team).clone(`op${team}_${n}`, null, true)!; this.mesh.material = this.mat; this.mesh.setEnabled(false); this.mesh.receiveShadows = true; this.mesh.isPickable = false; this.mesh.alwaysSelectAsActiveMesh = false;
    this.skel = new Skeleton(`sk${team}_${n}`, `sk${team}_${n}`, s); for (let i = 0; i < NB; i++) this.bones.push(new Bone(`b${i}`, this.skel, null, Matrix.Identity())); this.mesh.skeleton = this.skel; this.mesh.numBoneInfluencers = 1; this.mesh.setBoundingInfo(new BoundingInfo(new Vector3(-1.1, -0.2, -1.1), new Vector3(1.1, 2.1, 1.1))); this.mesh.doNotSyncBoundingInfo = true; stage.addCaster(this.mesh);
  }
  setGlow(r: number, g: number, b: number) { this.stage.mats.plugin(this.mat).glow.set(r, g, b); }
  setVisible(v: boolean) { this.mesh.setEnabled(v); this.gun?.mesh.setEnabled(v); }
  release() { this.used = -1; this.dead = false; this.first = true; this.setVisible(false); }
  dispose() { for (const m of [this.mesh, ...[...this.guns.values()].map((g) => g.mesh)]) { this.stage.removeCaster(m); m.dispose(); } this.skel.dispose(); this.stage.mats.plugins.delete(this.mat); this.mat.dispose(); }
  shot() { this.kick = 1; } hit() { this.flinch = 1; } threw() { this.throwT = 0; } melee() { this.meleeT = 0; }
  die(dx: number, dz: number, vx: number, vz: number) { this.dead = true; this.deathAge = 0; this.deadT = 0; const l = Math.hypot(dx, dz) || 1; this.fallX = (dx / l) * 1.4 + vx * 0.18; this.fallZ = (dz / l) * 1.4 + vz * 0.18; this.seedA = Math.random(); this.setGlow(0, 0, 0); }

  private setGun(id: WeaponId) { let g = this.guns.get(id); if (!g) { const src = this.lib.gun(id), m = src.mesh.clone(`g_${id}`, null, true)!; m.material = this.mat; m.isPickable = false; this.stage.addCaster(m); m.receiveShadows = true; g = { mesh: m, model: src.model }; this.guns.set(id, g); } if (this.gun !== g) { this.gun?.mesh.setEnabled(false); this.gun = g; } g.mesh.setEnabled(this.mesh.isEnabled()); }

  update(dt: number, v: RemoteView | null) {
    if (this.dead) { this.deathAge += dt; this.deadT += dt; this.pose(dt, null); return; } if (!v) return;
    if (this.first) { this.first = false; this.moveX = this.moveZ = 0; this.crouch = v.crouch; }
    this.pos.set(v.x, v.y, v.z); this.yaw = v.yaw; const f = v.flags, sy = Math.sin(v.yaw), cy = Math.cos(v.yaw), k = 1 - Math.exp(-11 * dt); this.moveX += (v.vx * cy - v.vz * sy - this.moveX) * k; this.moveZ += (v.vx * sy + v.vz * cy - this.moveZ) * k; this.crouch = damp(this.crouch, v.crouch, 16, dt); this.ads = damp(this.ads, f & PF.ADS ? 1 : 0, 14, dt); this.sprint = damp(this.sprint, f & PF.SPRINT ? 1 : 0, 10, dt); this.air = damp(this.air, f & PF.GROUND ? 0 : 1, 12, dt); this.reload = damp(this.reload, f & PF.RELOAD ? 1 : 0, 10, dt); if (f & PF.RELOAD) this.relT += dt; else this.relT = 0;
    this.kick = Math.max(0, this.kick - dt * 9); this.flinch = Math.max(0, this.flinch - dt * 4); if (this.throwT >= 0) { this.throwT += dt; if (this.throwT > 0.45) this.throwT = -1; } if (this.meleeT >= 0) { this.meleeT += dt; if (this.meleeT > 0.5) this.meleeT = -1; }
    this.setGun(WEAPON_IDS[v.weapon] ?? 'jackal'); this.pose(dt, v);
  }

  private set(i: number, o: P3, x: P3, y: P3, z: P3) { const m = this.bones[i]!.getLocalMatrix(); Matrix.FromValuesToRef(x[0], x[1], x[2], 0, y[0], y[1], y[2], 0, z[0], z[1], z[2], 0, o[0], o[1], o[2], 1, m); this.bones[i]!.markAsDirty(); }
  /** Limb along `from`→`to`, with local +Z toward `fwd`. */
  private limb(i: number, from: P3, to: P3, fwd: P3) { const y = nrm(sub(from, to)), x = nrm(crs(y, fwd)), z = crs(x, y); this.set(i, from, x, y, z); }

  private pose(dt: number, v: RemoteView | null) {
    const c = this.crouch, spd = Math.hypot(this.moveX, this.moveZ), A = clamp(0.13 + spd * 0.052, 0.13, 0.47) * (1 - c * 0.3), old = this.phase; if (v) this.phase += (dt * Math.PI * spd) / (2 * A); if (v && this.air < 0.4 && spd > 0.8 && Math.floor(old / Math.PI) !== Math.floor(this.phase / Math.PI)) this.onStep?.();
    const run = clamp(spd / 5.2, 0, 1.35), mvx = spd > 0.1 ? this.moveX / spd : 0, mvz = spd > 0.1 ? this.moveZ / spd : 0, w = clamp(spd / 1.2, 0, 1), pitch = v ? v.pitch : 0; const dT = this.dead ? this.deadT : 0, D = this.dead ? 1 - Math.pow(1 - clamp(dT / 0.55, 0, 1), 2) : 0;
    // Pelvis
    const bob = Math.abs(Math.cos(this.phase)) * 0.045 * run * w, py = lerp(0.955, 0.56, c) - 0.03 * w - bob + this.air * 0.02 - D * 0.02, sway = Math.sin(this.phase) * 0.02 * w, lean = (0.05 + 0.13 * this.sprint) * clamp(this.moveZ / 5, -1, 1.3) + c * 0.16, roll = clamp(this.moveX / 5, -1, 1) * -0.05; const pel: P3 = [sway, py, -0.05 * c - lean * 0.12];
    const hipYaw = clamp(Math.atan2(mvx, Math.abs(mvz) + 0.35) * w * (mvz < -0.2 ? -0.5 : 0.6), -0.6, 0.6), hy = hipYaw + 0.22 * (1 - w) * (1 - this.sprint); const hs = Math.sin(hy), hc = Math.cos(hy), hx: P3 = [hc, 0, -hs], hz: P3 = [hs, 0, hc]; { const y = nrm([roll, 1, lean * 0.6]), x = nrm(crs(y, hz)), z = crs(x, y); this.set(B.PELVIS, pel, x, y, z); }
    // Spine and chest
    const cl = lean + (v ? pitch * 0.32 : 0) - this.flinch * 0.12, twist = lerp(0.3, 0.1, this.sprint) + Math.sin(this.phase) * 0.1 * this.sprint, cy: P3 = nrm([roll * 0.7, Math.cos(cl), Math.sin(cl)]), cF: P3 = [Math.sin(twist), 0, Math.cos(twist)], cxv = nrm(crs(cy, cF)), czv = crs(cxv, cy); const chest = mad(mad(pel, [0, 1, 0], 0.15), [0, 0, 1], 0.015 + lean * 0.08); this.set(B.CHEST, chest, cxv, cy, czv); const cp = (x: number, y: number, z: number): P3 => mad(mad(mad(chest, cxv, x), cy, y), czv, z);
    // Head tracks the aim
    const neck = cp(0, 0.375, 0.0), ha = pitch * 0.82 + (this.dead ? 0.35 * D : 0.02), hyv: P3 = nrm([0, Math.cos(ha), Math.sin(ha) + 0.05]), hf: P3 = [this.dead ? 0.4 * D : 0, 0, 1], hxv = nrm(crs(hyv, hf)); this.set(B.HEAD, neck, hxv, hyv, crs(hxv, hyv));
    // Legs
    for (const s of [-1, 1] as const) {
      const ph = this.phase + (s < 0 ? 0 : Math.PI), st = Math.cos(ph) * A * w, lift = Math.max(0, -Math.sin(ph)) * (0.1 + 0.16 * run) * w; const hip: P3 = mad(mad(pel, hx, s * 0.098), [0, 1, 0], -0.03);
      const idleF: P3 = [s * (0.12 + 0.03 * c), 0.095, s < 0 ? 0.13 + c * 0.16 : -0.1 - c * 0.2], moveF: P3 = [s * 0.085 + mvx * st, 0.095 + lift, mvz * st - 0.03]; let ft = mx(idleF, moveF, w); ft = mx(ft, [s * 0.12, py - 0.62 + (s < 0 ? 0.14 : 0), s < 0 ? 0.16 : -0.22], this.air * 0.85);
      if (this.dead) ft = mx(ft, [s * (0.17 + this.seedA * 0.13), 0.09 + (s < 0 ? 0.14 * Math.sin(Math.min(1, dT / 0.6) * 3.1) : 0), s < 0 ? 0.2 * this.seedA : -0.12], D);
      const r = ik(hip, ft, TH, SH, [hs * 0.8 + s * (0.1 + c * 0.25), 0.05, hc]); this.limb(s < 0 ? B.THL : B.THR, hip, r.j, hz); this.limb(s < 0 ? B.SHL : B.SHR, r.j, r.e, hz); const tilt = lift * 2.3 * (mvz >= 0 ? 1 : -0.5) + this.air * 0.5 + (s > 0 ? c * 0.7 * (1 - w) : 0); const fy: P3 = nrm([0, Math.cos(tilt), Math.sin(tilt)]), fx = nrm(crs(fy, hz)); this.set(s < 0 ? B.FTL : B.FTR, r.e, fx, fy, crs(fx, fy));
    }
    // Weapon, in body space
    const G = this.gun?.model, pistol = G?.style === 'wrap', sp = this.sprint * (1 - this.ads), rel = this.reload, ap = pitch, cpv = Math.cos(ap), spv = Math.sin(ap); let aim: P3 = [0, -spv, cpv], up: P3 = [0, cpv, spv]; const eye: P3 = [neck[0], neck[1] + 0.16, neck[2] + 0.03];
    let gp: P3; if (pistol) gp = mad(mad([eye[0] + 0.03, eye[1] - 0.13 + this.ads * 0.05, eye[2]], aim, 0.44), up, 0); else gp = mad(mad([eye[0] + 0.085 - this.ads * 0.03, eye[1] - 0.225 + this.ads * 0.07, eye[2]], aim, 0.235), up, 0);
    if (!pistol) { gp = mx(gp, [0.1, chest[1] + 0.12, chest[2] + 0.24], sp); aim = nrm(mx(aim, [-0.75, -0.42, 0.62], sp)); } else { gp = mx(gp, [0.14, chest[1] + 0.02, chest[2] + 0.28], sp); aim = nrm(mx(aim, [-0.15, -0.8, 0.6], sp)); }
    if (rel > 0.01) { aim = nrm(mx(aim, [-0.2, 0.18, 1], rel * 0.6)); gp = mad(gp, [0, -0.06, -0.03], rel); up = nrm(mx(up, [-0.45, 1, 0], rel * 0.7)); } gp = mad(gp, aim, -0.045 * this.kick); aim = nrm([aim[0], aim[1] + this.kick * 0.035, aim[2]]);
    if (this.meleeT >= 0) { const q = Math.sin(clamp(this.meleeT / 0.42, 0, 1) * Math.PI); gp = mad(gp, [-0.12, 0.02, 0.2], q); aim = nrm(mx(aim, [-1, 0.3, 0.3], q)); }
    if (this.dead) { gp = mx(gp, cp(0.36, -0.12, 0.2), D); aim = nrm(mx(aim, [0.5, -0.2, 0.7], D)); }
    const gx = nrm(crs(up, aim)), gy = crs(aim, gx), at = (p: readonly [number, number, number]): P3 => mad(mad(mad(gp, gx, p[0]), gy, p[1]), aim, p[2]);
    // Arms
    const shR = cp(0.198, 0.27, 0), shL = cp(-0.198, 0.27, 0); let hr = at([0.012, -0.045, -0.055]), hl = G ? at(pistol ? [-0.02, -0.06, -0.05] : [G.lh[0] - 0.02, G.lh[1] - 0.05, G.lh[2] - 0.06]) : hr; if (rel > 0.01 && G) { const t = (this.relT * 1.15) % 1, q = Math.sin(t * Math.PI); hl = mx(hl, mx(at([G.magAt[0], G.magAt[1] - 0.12, G.magAt[2] - 0.03]), cp(-0.1, -0.02, 0.22), q), rel); }
    if (this.throwT >= 0) { const q = this.throwT / 0.45; hl = q < 0.35 ? mx(hl, cp(-0.34, 0.5, -0.08), q / 0.35) : mx(cp(-0.34, 0.5, -0.08), cp(-0.12, 0.32, 0.5), Math.min(1, (q - 0.35) / 0.3)); }
    if (this.dead) { hr = mx(hr, cp(0.42 + this.seedA * 0.08, 0.1 + this.seedA * 0.2, 0.1), D); hl = mx(hl, cp(-0.45, 0.25 - this.seedA * 0.35, 0.05), D); }
    const eR = ik(shR, hr, UA, FA, [0.75, -1, -0.35]), eL = ik(shL, hl, UA, FA, [-0.55, -1, -0.15]); this.limb(B.UAR, shR, eR.j, czv); this.limb(B.FAR, eR.j, eR.e, aim); this.limb(B.UAL, shL, eL.j, czv); this.limb(B.FAL, eL.j, eL.e, aim);

    // Root
    const root = this.world; const yawD = this.yaw; Matrix.RotationYToRef(yawD, root);
    if (this.dead) { // Topple about the feet with a soft landing, then slide to rest.
      const t = clamp(dT / 0.62, 0, 1), th = (t < 1 ? t * t * (1.75 - 0.75 * t) : 1) * (Math.PI / 2 - 0.05) + (dT > 0.62 ? Math.sin(Math.min(1, (dT - 0.62) / 0.22) * Math.PI) * -0.05 : 0), l = Math.hypot(this.fallX, this.fallZ) || 1, ax = this.fallZ / l, az = -this.fallX / l; Matrix.RotationAxisToRef(this.ax.set(ax, 0, az), th, this.tmp); root.multiplyToRef(this.tmp, this.tmp2); root.copyFrom(this.tmp2); const sl = 0.35 * (1 - Math.pow(1 - clamp(dT / 0.8, 0, 1), 2)); root.setTranslationFromFloats(this.pos.x + this.fallX * sl - (this.fallX / l) * Math.sin(th) * 0.6, this.pos.y + Math.sin(th) * 0.13 - Math.max(0, this.deathAge - 7) * 0.12, this.pos.z + this.fallZ * sl - (this.fallZ / l) * Math.sin(th) * 0.6);
    } else root.setTranslationFromFloats(this.pos.x, this.pos.y, this.pos.z);
    this.mesh.freezeWorldMatrix(root); this.mesh.getBoundingInfo().update(root); if (this.gun && G) { Matrix.FromValuesToRef(gx[0], gx[1], gx[2], 0, gy[0], gy[1], gy[2], 0, aim[0], aim[1], aim[2], 0, gp[0], gp[1], gp[2], 1, this.tmp); this.tmp.multiplyToRef(root, this.tmp2); this.gun.mesh.freezeWorldMatrix(this.tmp2); Vector3.TransformCoordinatesFromFloatsToRef(G.muzzle[0], G.muzzle[1], G.muzzle[2], this.tmp2, this.muzzle); }
    Vector3.TransformCoordinatesFromFloatsToRef(eye[0], eye[1], eye[2], root, this.head);
    this.probeT -= dt; const yb = this.dead ? 0.3 : 1; if (this.probeT <= 0) { this.probeT = 0.06 + Math.random() * 0.04; this.stage.probes.sample(this.pos.x, this.pos.y + yb, this.pos.z, this.ambT); } const pl = this.stage.mats.plugin(this.mat); for (let i = 0; i < 18; i++) this.amb[i] = damp(this.amb[i]!, this.ambT[i]! * 1.08 + 0.03, 10, dt); pl.cube = this.amb;
  }
  private readonly world = Matrix.Identity(); private readonly tmp = Matrix.Identity(); private readonly tmp2 = Matrix.Identity(); private readonly ax = new Vector3();
}

/** Shared geometry and a pool of rigs. */
export class CharacterLib {
  private bodies: (Mesh | null)[] = [null, null]; private guns = new Map<WeaponId, GunMesh>(); readonly rigs: Rig[] = [];
  constructor(private readonly stage: Stage, private accents: [Rgb, Rgb], perTeam: number) {
    for (const t of [0, 1] as const) for (let i = 0; i < perTeam; i++) this.rigs.push(new Rig(stage, this, t, i)); for (const w of WEAPON_IDS) this.gun(w);
  }
  body(t: 0 | 1): Mesh { let m = this.bodies[t]; if (!m) { const g = buildBody(t, this.accents[t]), d = g.parts.get(KIT)!; m = toMesh(`body${t}`, d, this.stage.scene, null); const n = d.bone.length, mi = new Float32Array(n * 4), mw = new Float32Array(n * 4); for (let i = 0; i < n; i++) { mi[i * 4] = d.bone[i]!; mw[i * 4] = 1; } m.setVerticesData(VertexBuffer.MatricesIndicesKind, mi, false, 4); m.setVerticesData(VertexBuffer.MatricesWeightsKind, mw, false, 4); m.setEnabled(false); this.bodies[t] = m; } return m; }
  gun(id: WeaponId): GunMesh { let g = this.guns.get(id); if (!g) { const model = buildGun(id, []), all = new Geo(); const d = all.cur; for (const [part, off] of [[model.body, [0, 0, 0]], [model.bolt, [0, 0, 0]], ...(WEAPONS[id].shellReload ? [] : [[model.mag, model.magAt]])] as [Geo, readonly [number, number, number]][]) { const s = part.parts.get(KIT)!, base = d.pos.length / 3; for (let i = 0; i < s.pos.length; i++) d.pos.push(s.pos[i]! + off[i % 3]!); for (const k of ['nrm', 'uv', 'col'] as const) for (const x of s[k]) d[k].push(x); for (const x of s.idx) d.idx.push(x + base); } const mesh = toMesh(`w_${id}`, d, this.stage.scene, null); mesh.setEnabled(false); g = { mesh, model }; this.guns.set(id, g); } return g; }
  acquire(team: 0 | 1, id: number): Rig | null { let best: Rig | null = null; for (const r of this.rigs) { if (r.team !== team) continue; if (r.used < 0) { best = r; break; } if (r.dead && (!best || r.deathAge > best.deathAge)) best = r; } if (!best) return null; best.release(); best.used = id; best.setVisible(true); return best; }
  dispose() { for (const r of this.rigs) r.dispose(); for (const b of this.bodies) b?.dispose(); for (const g of this.guns.values()) g.mesh.dispose(); }
  get tris() { return [0, 1].map((t) => this.body(t as 0 | 1).getTotalIndices() / 3); }
}
