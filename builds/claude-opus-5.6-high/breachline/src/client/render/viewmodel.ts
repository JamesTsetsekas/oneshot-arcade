/** First-person weapon, hands and their procedural animation. Reads predicted state; never influences it. */
import { TransformNode } from '@babylonjs/core/Meshes/transformNode';
import type { Mesh } from '@babylonjs/core/Meshes/mesh';
import { CreatePlane } from '@babylonjs/core/Meshes/Builders/planeBuilder';
import { DirectionalLight } from '@babylonjs/core/Lights/directionalLight';
import { Matrix, Vector3 } from '@babylonjs/core/Maths/math.vector';
import { Color3 } from '@babylonjs/core/Maths/math.color';
import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial';
import { DynamicTexture } from '@babylonjs/core/Materials/Textures/dynamicTexture';
import { Constants } from '@babylonjs/core/Engines/constants';
import type { PBRMaterial } from '@babylonjs/core/Materials/PBR/pbrMaterial';
import type { EquipId } from '../../shared/content/loadout';
import { MELEE } from '../../shared/content/rules';
import type { WeaponDef } from '../../shared/content/weapons';
import { clamp, DEG, lerp } from '../../shared/math';
import { WS, type Kit, type PlayerState } from '../../shared/sim/player';
import type { World } from '../../shared/sim/world';
import { Geo, KIT, type Rgb } from './geo';
import { buildEquip, buildGun, type GunModel, type V } from './guns';
import { cupHand, forearm, wrapHand } from './hands';
import { SUN, SUN_DIR } from './lighting';
import { toMesh, type Stage } from './stage';

const ss = (t: number) => { const c = clamp(t, 0, 1); return c * c * (3 - 2 * c); };
/** Smooth keyframe track: [time, value] pairs. */
const key = (t: number, ...k: readonly (readonly [number, number])[]) => { if (t <= k[0]![0]) return k[0]![1]; for (let i = 1; i < k.length; i++) if (t < k[i]![0]) return lerp(k[i - 1]![1], k[i]![1], ss((t - k[i - 1]![0]) / (k[i]![0] - k[i - 1]![0]))); return k[k.length - 1]![1]; };
class Spring { x = 0; v = 0; constructor(private readonly k: number, private readonly d: number) {} step(dt: number, target = 0) { const n = Math.max(1, Math.ceil(dt / 0.006)), h = dt / n; for (let i = 0; i < n; i++) { this.v += ((target - this.x) * this.k - this.v * this.d) * h; this.x += this.v * h; } return this.x; } }

interface Gun { model: GunModel; node: TransformNode; mag: TransformNode; bolt: TransformNode; lh: Mesh; lw: V; rh: Mesh; rw: V; reticle: Mesh | null }
export interface VmFrame {
  dt: number; state: PlayerState; prev: PlayerState; alpha: number; kit: Kit; lookX: number; lookY: number; world: World; hFov: number; visible: boolean; vmFov: number; bob: number; inspect: boolean;
}

export class ViewModel {
  readonly root: TransformNode; private readonly rig: TransformNode; private readonly mat: PBRMaterial; private readonly gunMat: PBRMaterial; private readonly light: DirectionalLight; private readonly guns = new Map<string, Gun>(); private cur: Gun | null = null;
  private readonly holdL: Mesh; private readonly holdLw: V; private readonly holdR: Mesh; private readonly holdRw: V; private readonly armL: Mesh; private readonly armR: Mesh; private readonly equips = new Map<EquipId, Mesh>();
  private readonly kz = new Spring(210, 19); private readonly kp = new Spring(190, 15); private readonly kr = new Spring(170, 13); private readonly ky = new Spring(170, 14); private readonly swX = new Spring(120, 15); private readonly swY = new Spring(120, 15); private readonly land = new Spring(110, 13); private readonly tilt = new Spring(60, 12);
  private time = 0; private phase = 0; private sprint = 0; private mantle = 0; private inspectT = -1; private sunVis = 1; private readonly amb = new Float32Array(18); private readonly ambT = new Float32Array(18); private flash = 0; private shotAt = 9; private dryLock = false; readonly muzzle = new Vector3(); readonly eject = new Vector3();
  /** 0..1, how settled the sights are; drives scope overlay. */ ads = 0; reticleColor = '#ff5a2a'; private retKey = ''; private retTex: { dot: DynamicTexture; chevron: DynamicTexture }; private retMats: { dot: StandardMaterial; chevron: StandardMaterial };

  constructor(private readonly stage: Stage, private accent: Rgb) {
    const s = stage.scene; this.root = new TransformNode('vm', s); this.root.parent = stage.camera; this.rig = new TransformNode('vmrig', s); this.rig.parent = this.root; this.mat = stage.mats.kit('vm', 'cube'); this.gunMat = stage.mats.kit('vm', 'cube');
    this.light = new DirectionalLight('vmsun', new Vector3(-SUN_DIR[0], -SUN_DIR[1], -SUN_DIR[2]), s); this.light.diffuse = new Color3(...SUN); this.light.specular = this.light.diffuse; this.light.includedOnlyMeshes = [];
    const mk = (n: string, f: (g: Geo) => V | void): [Mesh, V] => { const g = new Geo(); const w = f(g) ?? [0, 0, 0]; return [this.mesh(n, g, this.rig)!, w as V]; };
    [this.holdL, this.holdLw] = mk('holdL', (g) => wrapHand(g, -1, { rx: 0.02, rz: 0.026, tilt: 0, accent, top: -0.03 })); [this.holdR, this.holdRw] = mk('holdR', (g) => wrapHand(g, 1, { rx: 0.013, rz: 0.013, tilt: 0, accent, top: -0.03 }));
    [this.armL] = mk('armL', (g) => forearm(g, [0.52, 0.55, 0.55], accent)); [this.armR] = mk('armR', (g) => forearm(g, [0.52, 0.55, 0.55], accent)); this.armL.rotationQuaternion = null; this.armR.rotationQuaternion = null;
    const tex = (name: string) => new DynamicTexture(name, { width: 256, height: 256 }, s, true); this.retTex = { dot: tex('rdot'), chevron: tex('rchev') };
    const rm = (t: DynamicTexture) => { const m = new StandardMaterial('ret', s); m.emissiveTexture = t; m.disableLighting = true; m.alphaMode = Constants.ALPHA_ADD; m.alpha = 0.99; m.backFaceCulling = false; m.disableDepthWrite = true; m.diffuseColor = Color3.Black(); m.specularColor = Color3.Black(); m.fogEnabled = false; return m; }; this.retMats = { dot: rm(this.retTex.dot), chevron: rm(this.retTex.chevron) };
  }
  private mesh(name: string, g: Geo, parent: TransformNode, mat = this.mat): Mesh | null {
    const d = g.parts.get(KIT); if (!d) return null; const m = toMesh(name, d, this.stage.scene, mat); m.parent = parent; m.renderingGroupId = 1; m.alwaysSelectAsActiveMesh = true; this.light.includedOnlyMeshes.push(m); this.stage.sun.excludedMeshes.push(m); return m;
  }
  private drawReticle() {
    if (this.retKey === this.reticleColor) return; this.retKey = this.reticleColor; const c = this.reticleColor;
    let x = this.retTex.dot.getContext() as CanvasRenderingContext2D; x.fillStyle = '#000'; x.fillRect(0, 0, 256, 256); const gr = x.createRadialGradient(128, 128, 0, 128, 128, 22); gr.addColorStop(0, '#fff'); gr.addColorStop(0.35, c); gr.addColorStop(1, '#000'); x.fillStyle = gr; x.fillRect(90, 90, 76, 76); x.strokeStyle = c; x.globalAlpha = 0.75; x.lineWidth = 5; x.beginPath(); x.arc(128, 128, 92, 0, 7); x.stroke(); x.globalAlpha = 1; for (let i = 0; i < 4; i++) { x.save(); x.translate(128, 128); x.rotate((i * Math.PI) / 2); x.fillStyle = c; x.fillRect(-3, -104, 6, 18); x.restore(); } this.retTex.dot.update(true);
    x = this.retTex.chevron.getContext() as CanvasRenderingContext2D; x.fillStyle = '#000'; x.fillRect(0, 0, 256, 256); x.strokeStyle = c; x.lineWidth = 7; x.lineJoin = 'miter'; x.beginPath(); x.moveTo(104, 158); x.lineTo(128, 128); x.lineTo(152, 158); x.stroke(); x.lineWidth = 3; for (const [y, w] of [[178, 14], [200, 10], [220, 6]] as const) { x.beginPath(); x.moveTo(128 - w, y); x.lineTo(128 + w, y); x.stroke(); } x.beginPath(); x.moveTo(20, 128); x.lineTo(80, 128); x.moveTo(176, 128); x.lineTo(236, 128); x.stroke(); this.retTex.chevron.update(true);
  }

  private build(w: WeaponDef, atts: readonly string[]): Gun {
    const k = w.id + atts.join(); const had = this.guns.get(k); if (had) return had;
    const model = buildGun(w.id, atts as never), node = new TransformNode('gun', this.stage.scene); node.parent = this.rig; this.mesh('body', model.body, node, this.gunMat); const mag = new TransformNode('mag', this.stage.scene), bolt = new TransformNode('bolt', this.stage.scene); mag.parent = bolt.parent = node; this.mesh('mag', model.mag, mag, this.gunMat); this.mesh('bolt', model.bolt, bolt, this.gunMat);
    const pistol = model.style === 'wrap', gz = pistol ? -0.006 : -0.004;
    const rg = new Geo(), tz = pistol ? 0.044 : 0.047; const rw = wrapHand(rg, 1, { rx: 0.0155, rz: 0.0245, tilt: model.gripTilt, top: 0.038, accent: this.accent, index: [[0.024, -0.012, -0.006], [0.0225, -0.008, 0.022], [0.0145, -0.011, tz + 0.004], [0.001, -0.0125, tz + 0.006]] }); const rh = this.mesh('rh', rg, node)!; rh.position.z = gz;
    const lg = new Geo(); let lw: V; const lh0 = model.lh; if (pistol) { lw = wrapHand(lg, -1, { rx: 0.0325, rz: 0.036, tilt: model.gripTilt, top: -0.008, accent: this.accent }); } else lw = cupHand(lg, model.lhR, this.accent);
    const lh = this.mesh('lh', lg, node)!; lh.position.set(lh0[0], lh0[1], lh0[2]); let reticle: Mesh | null = null;
    if (model.reticle === 'dot' || model.reticle === 'chevron') { this.drawReticle(); reticle = CreatePlane('ret', { size: 3 * Math.tan((model.reticle === 'dot' ? 3.4 : 5) * DEG) * 2 }, this.stage.scene); reticle.parent = node; reticle.position.set(0, model.sight[1], model.sight[2] + 3); reticle.material = this.retMats[model.reticle]; reticle.renderingGroupId = 1; reticle.isPickable = false; reticle.applyFog = false; reticle.alwaysSelectAsActiveMesh = true; this.stage.sun.excludedMeshes.push(reticle); }
    const g: Gun = { model, node, mag, bolt, lh, lw, rh, rw: [rw[0], rw[1], rw[2] + gz], reticle }; node.setEnabled(false); this.guns.set(k, g); return g;
  }
  /** Builds every mesh a kit can show so nothing compiles mid-fight. */
  prepare(kit: Kit) { this.build(kit.weapons[0], kit.loadout.attachments); this.build(kit.weapons[1], kit.loadout.sideAttachments); for (const e of [kit.lethal, kit.tactical]) this.equip(e); }
  private equip(id: EquipId) { let m = this.equips.get(id); if (!m) { m = this.mesh('eq', buildEquip(id), this.rig)!; m.setEnabled(false); this.equips.set(id, m); } return m; }

  setFinish(t: readonly [number, number, number]) { this.gunMat.albedoColor.set(t[0], t[1], t[2]); }
  /** Menu turntable: shows one weapon, lit neutrally, to the right of the camera. */
  showcase(w: WeaponDef, atts: readonly string[], t: number, dt: number) {
    const g = this.build(w, atts); this.drawReticle(); if (this.cur !== g) { this.cur?.node.setEnabled(false); this.cur = g; g.node.setEnabled(true); this.spin = 0; } this.spin += dt; this.root.setEnabled(true); this.root.scaling.set(1, 1, 1); for (const m of [this.holdL, this.holdR, this.armL, this.armR, g.lh, g.rh]) m.setEnabled(false); for (const m of this.equips.values()) m.setEnabled(false); g.reticle?.setEnabled(false); const M = g.model, k = 0.62 / Math.max(0.42, M.length), mid = (M.muzzle[2] + M.rear) / 2, z = 0.86, a = -1.45 + Math.sin(t * 0.35) * 0.42 + (1 - ss(this.spin / 0.5)) * -0.7; g.node.scaling.setAll(k); g.node.rotation.set(0.04 * Math.sin(t * 0.5), a, 0.06); g.node.position.set(0.26 - Math.sin(a) * mid * k, 0.03, z - Math.cos(a) * mid * k); g.bolt.position.setAll(0); g.bolt.rotation.setAll(0); g.mag.position.set(M.magAt[0], M.magAt[1], M.magAt[2]); g.mag.rotation.setAll(0); g.mag.setEnabled(!w.shellReload);
    const p = this.stage.mats.plugin(this.gunMat); p.glow.set(0, 0, 0); for (let i = 0; i < 6; i++) { const v = [0.62, 0.45, 0.85, 0.3, 0.35, 0.72][i]!; this.show[i * 3] = v; this.show[i * 3 + 1] = v * 1.05; this.show[i * 3 + 2] = v * 1.12; } p.cube = this.show; this.light.intensity = 1.9;
  }
  private spin = 0; private readonly show = new Float32Array(18);
  hide() { this.root.setEnabled(false); }
  /** Shows every part at once, behind the loading screen, to compile all materials. */
  /** Enables every part once so its shaders compile. Returns a function that puts everything back. */
  warm() {
    const was = this.root.getDescendants(false).map((n) => [n, n.isEnabled(false)] as const), rets = [...this.guns.values()].flatMap((g) => (g.reticle ? [g.reticle] : [])); this.root.setEnabled(true); for (const [n] of was) n.setEnabled(true);
    // Same shader variants as in play: stretched arms, a reticle fading in.
    for (const a of [this.armL, this.armR]) a.scaling.set(1, 1, 1.1); for (const r of rets) r.visibility = 0.5;
    return () => { for (const [n, on] of was) n.setEnabled(on); for (const r of rets) r.visibility = 1; };
  }
  shot(w: WeaponDef) { const p = w.recoilUp, heavy = w.cls === 'Shotgun' || w.cls === 'Marksman', a = 1 - this.ads * 0.45, r = Math.random() - 0.5; this.kz.v -= (heavy ? 3.4 : 1.15 + p * 0.55) * a; this.kp.v -= (heavy ? 9 : 1.7 + p * 2.1) * a; this.kr.v += r * (heavy ? 9 : 4.5) * a; this.ky.v += (Math.random() - 0.5) * (1 + p) * a; this.flash = 1; this.shotAt = 0; this.inspectT = -1; }
  landed(speed: number) { this.land.v -= Math.min(2.2, speed * 0.22); }
  kick(p: number, r: number) { this.kp.v += p; this.kr.v += r; }

  update(f: VmFrame) {
    const { dt, state: st } = f, w = f.kit.weapons[st.slot]!, atts = st.slot === 0 ? f.kit.loadout.attachments : f.kit.loadout.sideAttachments; this.time += dt; this.shotAt += dt; this.drawReticle(); const g = this.build(w, atts);
    if (this.cur !== g) { this.cur?.node.setEnabled(false); this.cur = g; g.node.setEnabled(true); this.inspectT = -1; } g.node.scaling.setAll(1); const a = f.alpha, ads = ss(lerp(f.prev.ads, st.ads, a)); this.ads = ads; const scoped = g.model.reticle === 'scope' && ads > 0.93;
    this.root.setEnabled(f.visible && !scoped); if (!f.visible) return;
    // Field of view independent of the world camera.
    const cam = this.stage.camera, vfov = 2 * Math.atan(Math.tan((lerp(f.vmFov, 50, ads) * DEG) / 2) / (16 / 9)), hc = cam.fov / 2, asp = this.stage.engine.getAspectRatio(cam), sc = Math.tan(hc) / asp / Math.tan(vfov / 2); this.root.scaling.set(sc, sc, 1);

    const M = g.model, spd = Math.hypot(st.vx, st.vz), sy = Math.sin(st.yaw), cy = Math.cos(st.yaw), side = st.vx * cy - st.vz * sy, still = 1 - ads;
    this.sprint += (clamp(lerp(f.prev.sprint, st.sprint, a), 0, 1) - this.sprint) * Math.min(1, dt * 12); const sp = ss(this.sprint) * (st.ws === WS.RELOAD ? 0.25 : 1), bobAmt = st.grounded && st.mantle < 0 ? Math.min(1, spd / 5) : 0; this.phase += dt * (spd * 1.72 + (st.crouch > 0.5 ? 0.4 : 0)) ;
    const bob = f.bob * bobAmt * (ads > 0.5 ? 0.14 : 1), bx = Math.sin(this.phase) * (0.0062 + sp * 0.019) * bob, bY = -Math.abs(Math.cos(this.phase)) * (0.0062 + sp * 0.014) * bob + 0.003 * bob, br = Math.sin(this.phase) * (0.6 + sp * 3.6) * bob;
    const idle = (1 - bobAmt) * (1 - ads * 0.86), ix = Math.sin(this.time * 0.83) * 0.0017 * idle, iy = Math.sin(this.time * 1.31) * 0.0021 * idle;
    this.swX.step(dt, clamp(-f.lookX * 0.55, -4.5, 4.5)); this.swY.step(dt, clamp(-f.lookY * 0.55, -4, 4)); const sway = lerp(1, 0.22, ads); this.kz.step(dt); this.kp.step(dt); this.kr.step(dt); this.ky.step(dt); this.land.step(dt); this.tilt.step(dt, clamp(side * -0.62, -3.6, 3.6)); this.mantle += ((st.mantle >= 0 ? 1 : 0) - this.mantle) * Math.min(1, dt * 14);

    const pistol = M.style === 'wrap', short = M.length < 0.5; let x = pistol ? 0.1 : 0.122, y = pistol ? -0.1 : -0.15, z = pistol ? 0.4 : short ? 0.32 : 0.325, rx = pistol ? -1 : -1.2, ry = pistol ? -2.4 : -3.6, rz = pistol ? 0 : -1.5;
    // Aim: put the sight line exactly on the camera axis.
    const arc = Math.sin(ads * Math.PI); x = lerp(x, 0, ads) ; y = lerp(y, -M.sight[1], ads) - arc * 0.006; z = lerp(z, M.eye - M.sight[2], ads); rx *= still; ry *= still; rz = arc * 4;
    // Crouch cant, sprint carry.
    rz -= st.crouch * still * 5; x -= st.crouch * still * 0.012; x += sp * (pistol ? -0.02 : -0.045); y += sp * (pistol ? -0.02 : -0.012); z += sp * (pistol ? -0.06 : 0.0); rx += sp * (pistol ? -20 : 9); ry += sp * (pistol ? -8 : -34); rz += sp * (pistol ? 6 : 14);
    if (!st.grounded && st.mantle < 0) { y += clamp(st.vy * -0.003, -0.012, 0.016) * still; rx += clamp(st.vy * 0.5, -2, 2) * still; }

    // Actions
    let lp: V = M.lh, lHold = false, lShow = 1, magP: V = M.magAt, magShow = 1, magRot = 0, boltT = 0, boltTurn = 0, rHold = false, rp: V = [0, 0, 0], eq: EquipId | null = null, eqP: V = [0, 0, 0], lRoll = 0, lPitch = 0, freeL: V | null = null; const near = (p: V, d: V): V => [p[0] + d[0], p[1] + d[1], p[2] + d[2]], mix = (p: V, q: V, t: number): V => [lerp(p[0], q[0], t), lerp(p[1], q[1], t), lerp(p[2], q[2], t)];
    const auto = w.mode === 'auto' || w.mode === 'semi', ammo = st.slot === 0 ? st.ammo0 : st.ammo1; this.dryLock = ammo === 0 && pistol;
    if (auto && this.shotAt < 0.09) boltT = Math.max(0, 1 - Math.abs(this.shotAt / 0.032 - 1)); if (this.dryLock) boltT = 0.92;
    if (st.ws === WS.RAISE || st.ws === WS.LOWER) { const t = clamp(st.wt / Math.max(0.01, st.wDur), 0, 1), q = st.ws === WS.RAISE ? ss(t) : ss(1 - t); y -= q * 0.24; rx += q * 34; rz += q * -14; ry += q * 10; }
    if (st.ws === WS.RELOAD) {
      const t = clamp(1 - st.wt / Math.max(0.01, st.wDur), 0, 1), out: V = [-0.09, -0.3, 0.02];
      if (w.shellReload) { const c = Math.min(1, st.stage === 0 && t < 0.3 ? t / 0.3 : 1); rz += -24 * c; rx += -9 * c; ry += 7 * c; x -= 0.03 * c; y += 0.026 * c; const h = key(t, [0, 0], [0.22, 0], [0.6, 1], [0.72, 1], [1, 0]); lHold = true; lp = mix(near(M.magAt, [-0.05, -0.26, -0.06]), near(M.magAt, [-0.004, -0.03, -0.004]), h); magP = near(lp, [0.004, 0.028, 0.012]); magShow = t > 0.68 ? 0 : 1; y -= key(t, [0.55, 0], [0.62, 0.007], [0.75, 0]); lPitch = 20; }
      else {
        const empty = ammo === 0 || st.stage >= 2 && this.wasEmpty; if (st.stage < 2) this.wasEmpty = ammo === 0; const big = M.magR > 0.04, end = empty ? 0.74 : 0.7, c = key(t, [0, 0], [0.13, 1], [end + 0.12, 1], [1, 0]);
        rz += c * (pistol ? -13 : big ? -26 : -21); rx += c * (pistol ? -15 : -11) + key(t, [0.58, 0], [0.63, -4.5], [0.72, 0]); ry += c * (pistol ? 9 : 8); x += c * -0.03; y += c * (pistol ? 0.06 : 0.062) + key(t, [0.57, 0], [0.62, 0.012], [0.72, 0]); z += c * (pistol ? -0.03 : -0.01);
        const at = near(M.magAt, pistol ? [0, -0.105, -0.03] : big ? [-0.03, -0.08, 0] : [0, -0.085, 0.006]), dn = pistol ? near(at, [-0.03, -0.24, -0.1]) : near(at, out); const grab = 0.17, off = 0.33, inn = 0.5;
        if (t < grab) { const q = ss(t / grab); lHold = q > 0.55; lp = mix(M.lh, at, q); } else if (t < off) { const q = ss((t - grab) / (off - grab)); lHold = true; lp = mix(at, dn, q); magP = mix(M.magAt, near(dn, [-at[0] + M.magAt[0], -at[1] + M.magAt[1], -at[2] + M.magAt[2]]), q); magRot = q * 22; } else if (t < w.magInAt) { const q = ss((t - inn + 0.1) / (w.magInAt - inn + 0.1)); lHold = true; lp = mix(dn, at, q); magP = mix(near(dn, [-at[0] + M.magAt[0], -at[1] + M.magAt[1], -at[2] + M.magAt[2]]), M.magAt, q); magRot = (1 - q) * 18; }
        else if (empty) { const b = near(M.boltAt, M.boltAt[0] > 0.02 ? [0, 0.04, 0] : [M.boltAt[0] - 0.012, -0.004, -0.004]), q0 = ss((t - 0.63) / 0.08), pull = key(t, [0.72, 0], [0.79, 1], [0.815, 1], [0.835, 0]); lHold = t < 0.94; const bp = near(b, [0, 0, -pull * M.boltPull]); lp = t < 0.835 ? mix(at, bp, q0) : mix(bp, M.lh, ss((t - 0.835) / 0.14)); boltT = pistol ? (t < 0.82 ? 1 : 0) : pull; lRoll = q0 * (1 - ss((t - 0.835) / 0.12)) * -50; rx += key(t, [0.72, 0], [0.79, 3], [0.835, -3], [0.9, 0]); }
        else { const q = ss((t - w.magInAt - 0.04) / 0.2); lHold = q < 0.5; lp = mix(at, M.lh, q); }
        if (pistol && !empty) boltT = 0;
      }
    }
    if (w.mode === 'pump' && st.ws === WS.IDLE && this.shotAt < 0.7) { const p = key(this.shotAt, [0.16, 0], [0.32, 1], [0.36, 1], [0.52, 0]); boltT = p; lp = near(M.lh, [0, 0, -p * M.boltPull]); rx += key(this.shotAt, [0.14, 0], [0.3, 5], [0.42, -2], [0.58, 0]); rz += key(this.shotAt, [0.14, 0], [0.3, -7], [0.58, 0]) * still; }
    if (w.mode === 'bolt' && this.shotAt < 1.1 && st.ws === WS.IDLE) { const t = this.shotAt; boltTurn = key(t, [0.34, 0], [0.46, 1], [0.82, 1], [0.92, 0]); boltT = key(t, [0.46, 0], [0.6, 1], [0.64, 1], [0.8, 0]); const h = key(t, [0.18, 0], [0.34, 1], [0.93, 1], [1.08, 0]); rHold = h > 0.35; rp = mix([0, -0.02, 0], near(M.boltAt, [0.012, 0.025 + boltTurn * 0.03, -boltT * M.boltPull]), h); rz += h * -9; rx += h * 3 + boltT * 3; }
    if (st.ws === WS.MELEE) { const t = 1 - st.wt / MELEE.time, q = key(t, [0, 0], [0.1, -0.35], [0.24, 1], [0.42, 0.75], [1, 0]); x += q * -0.12; y += q * 0.035; z += q * 0.13; ry += q * -62; rz += q * 34; rx += q * -12; }
    if (st.ws === WS.THROW_L || st.ws === WS.THROW_T) { const id = st.ws === WS.THROW_L ? f.kit.lethal : f.kit.tactical, wind = st.stage === 0 ? ss(st.cook / 0.24) : 1, t = st.stage ? 1 - st.wt / 0.34 : 0; y -= 0.035 * (st.stage ? 1 - ss((t - 0.5) * 2) : wind); rx += 7 * wind * (1 - t); ry += 10 * wind * (1 - t); lHold = true; const shake = st.cook > 1.6 ? Math.sin(this.time * 60) * 0.0015 : 0; freeL = st.stage === 0 ? mix([-0.2, -0.36, 0.2], [-0.13 + shake, -0.045, 0.3], wind) : mix([-0.13, -0.045, 0.3], [0.02, -0.02, 0.56], ss(t * 2.6)); if (st.stage && t > 0.4) freeL = mix(freeL, [-0.1, -0.42, 0.3], ss((t - 0.4) / 0.45)); lPitch = st.stage ? ss(t * 2.6) * 60 : -25 * wind; if (st.stage === 0) { eq = id; eqP = freeL; this.equip(id); } }
    if (this.mantle > 0.01) { const m = this.mantle; y -= m * 0.09; rx += m * 22; ry += m * -18; rz += m * 16; if (m > 0.2 && st.ws === WS.IDLE) { lHold = false; freeL = mix([-0.2, -0.4, 0.25], [-0.13, -0.1 - clamp(st.mantle, 0, 1) * 0.2, 0.42], m); lPitch = -30; } }
    if (f.inspect && this.inspectT < 0 && st.ws === WS.IDLE && ads < 0.1) this.inspectT = 0; if (this.inspectT >= 0) { this.inspectT += dt; const t = this.inspectT / 3.4; if (t > 1 || ads > 0.1 || st.ws !== WS.IDLE || sp > 0.3) this.inspectT = -1; else { ry += key(t, [0, 0], [0.16, 34], [0.42, 38], [0.56, -30], [0.84, -34], [1, 0]); rz += key(t, [0, 0], [0.16, -26], [0.42, -32], [0.56, 42], [0.84, 46], [1, 0]); rx += key(t, [0, 0], [0.2, -12], [0.8, -9], [1, 0]); x += key(t, [0, 0], [0.2, -0.05], [0.8, -0.02], [1, 0]); y += key(t, [0, 0], [0.2, 0.035], [0.8, 0.03], [1, 0]); } }

    // Compose
    const kz = clamp(this.kz.x, -0.09, 0.03), n = g.node; n.position.set(x + bx + ix + this.swX.x * -0.0011 * sway, y + bY + iy + this.land.x * 0.06 * lerp(1, 0.3, ads) + this.swY.x * 0.0011 * sway, z + kz * lerp(1, 0.5, ads));
    // Rotate about the shoulder rather than the grip so recoil lifts the muzzle.
    const RX = (rx + this.kp.x * lerp(5.2, 1.6, ads) + this.swY.x * -0.7 * sway) * DEG, RY = (ry + this.ky.x * 4 * lerp(1, 0.25, ads) + this.swX.x * -0.75 * sway) * DEG, RZ = (rz + br + this.kr.x * 5 * lerp(1, 0.35, ads) + (this.swX.x * 0.5 + this.tilt.x) * sway) * DEG; n.rotation.set(RX, RY, RZ);
    g.bolt.position.set(0, 0, -boltT * M.boltPull); if (w.mode === 'bolt') { const by = M.muzzle[1]; g.bolt.rotation.z = boltTurn * 0.95; g.bolt.position.set(Math.sin(boltTurn * 0.95) * by, by - Math.cos(boltTurn * 0.95) * by, -boltT * M.boltPull); }
    g.mag.position.set(magP[0], magP[1], magP[2]); g.mag.rotation.set(magRot * DEG, 0, w.shellReload ? 0 : magRot * 0.4 * DEG); g.mag.setEnabled(magShow > 0 && (!w.shellReload || st.ws === WS.RELOAD));
    if (g.reticle) { g.reticle.setEnabled(ads > 0.35); g.reticle.visibility = clamp((ads - 0.35) * 1.8, 0, 1); }

    // Hands follow the gun unless an action owns them.
    n.computeWorldMatrix(true); const L = lHold ? this.holdL : g.lh; g.lh.setEnabled(!lHold && !freeL && lShow > 0); g.rh.setEnabled(!rHold); this.holdL.setEnabled(lHold || !!freeL); this.holdR.setEnabled(rHold); const lw = lHold || freeL ? this.holdLw : g.lw, rw = rHold ? this.holdRw : g.rw;
    if (!lHold && !freeL) g.lh.position.set(lp[0], lp[1], lp[2]); const H = freeL ? this.holdL : L; if (freeL) { H.parent = this.rig; H.position.set(freeL[0], freeL[1], freeL[2]); H.rotation.set(lPitch * DEG, 0.25, 0.2); } else if (lHold) { H.parent = n; H.position.set(lp[0], lp[1], lp[2]); H.rotation.set(lPitch * DEG + (pistol ? 0.27 : 0), 0, lRoll * DEG); }
    if (rHold) { this.holdR.parent = n; this.holdR.position.set(rp[0], rp[1], rp[2]); this.holdR.rotation.set(0.2, -0.3, -0.7); }
    this.arm(this.armL, H, lw, -0.27, -0.36, freeL ? 0.02 : -0.02); this.arm(this.armR, rHold ? this.holdR : g.rh, rHold ? rw : [rw[0], rw[1], rw[2] - g.rh.position.z], 0.27, -0.3, -0.16);
    for (const [id, m] of this.equips) { const on = id === eq; m.setEnabled(on); if (on) { m.position.set(eqP[0] + 0.012, eqP[1] + 0.012, eqP[2] + 0.02); m.rotation.set(0.2, 0.6, id === 'mine' ? 0.4 : -0.15); m.scaling.setAll(id === 'mine' ? 0.8 : 1); } }

    // Lighting: ambient from the probe volume, sun by a short visibility ray.
    const cp = cam.position; this.stage.probes.sample(cp.x, cp.y - 0.2, cp.z, this.ambT); const k = 1 - Math.exp(-7 * dt); for (let i = 0; i < 18; i++) this.amb[i] = this.amb[i]! + (this.ambT[i]! * 1.12 + 0.035 - this.amb[i]!) * k; const pl = this.stage.mats.plugin(this.mat), pg = this.stage.mats.plugin(this.gunMat); pl.cube = pg.cube = this.amb;
    const lit = f.world.los(cp.x, cp.y - 0.1, cp.z, cp.x + SUN_DIR[0] * 60, cp.y + SUN_DIR[1] * 60, cp.z + SUN_DIR[2] * 60) ? 1 : 0; this.sunVis += (lit - this.sunVis) * k; this.light.intensity = Math.PI * this.sunVis * 0.92; this.flash = Math.max(0, this.flash - dt * 16); const fl = w.suppressed ? 0.04 : 0.3; pl.glow.set(this.flash * fl, this.flash * fl * 0.62, this.flash * fl * 0.28); pg.glow.copyFrom(pl.glow);
    Vector3.TransformCoordinatesFromFloatsToRef(M.muzzle[0], M.muzzle[1], M.muzzle[2], n.getWorldMatrix(), this.muzzle); Vector3.TransformCoordinatesFromFloatsToRef(M.eject[0], M.eject[1], M.eject[2], n.getWorldMatrix(), this.eject);
  }
  private wasEmpty = false;
  private readonly t0 = new Vector3(); private readonly t1 = new Vector3();
  /** Point the forearm from the wrist toward a fixed elbow in view space. */
  private arm(m: Mesh, hand: Mesh, wrist: V, ex: number, ey: number, ez: number) {
    m.setEnabled(true); hand.computeWorldMatrix(true); Vector3.TransformCoordinatesFromFloatsToRef(wrist[0], wrist[1], wrist[2], hand.getWorldMatrix(), this.t0); this.rig.computeWorldMatrix(true); this.rig.getWorldMatrix().invertToRef(this.inv); Vector3.TransformCoordinatesToRef(this.t0, this.inv, this.t1); const p = this.t1; m.position.copyFrom(p); const dx = p.x - ex, dy = p.y - ey, dz = p.z - ez; m.rotation.set(-Math.atan2(dy, Math.hypot(dx, dz)), Math.atan2(dx, dz), 0);
  }
  private readonly inv = Matrix.Identity();
  dispose() { this.root.dispose(false, false); }
}
