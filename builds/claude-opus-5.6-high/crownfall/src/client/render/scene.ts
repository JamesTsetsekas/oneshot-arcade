import * as THREE from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { BRUSHES, MAP_HALF_X, MAP_HALF_Z, brushAt } from '../../content/map';
import { HEROES, type Slot } from '../../content/heroes';
import { TOWER_RANGE } from '../../content/constants';
import { FL, type GameEvent, type Snapshot } from '../../protocol/types';
import type { Nav } from '../../sim/nav';
import type { WorldView, ViewUnit } from '../runtime/view';
import { Fx, STYLE } from './fx';
import { makeHero, poseHero, type Rig, type PoseIn } from './heroes';
import { MinionLayer, makeBeast, makeStructure, poseBeast, type Beast, type StructView } from './npcs';
import { FOG_H, FOG_W, TEAM_COLOR, U, fogData, fogTex, patch } from './shared';
import { GB } from './geo';
import { buildDecor, buildTerrain, buildVoid, terrainDebug, type TerrainBake } from './terrain';

export type Quality = 0 | 1 | 2;
export interface AimState { slot: Slot | 'A' | 'W4' | 'T0' | 'T1'; x: number; z: number; id: number }
const PITCH = (52 * Math.PI) / 180;
export class CameraRig {
  readonly cam = new THREE.PerspectiveCamera(45, 1, 1, 400); x = -60; z = 0; height = 28; wantH = 28; private sh = 0; shakeScale = 1; private t = 0; private lx = 0; private lz = 0; constructor() { this.update(0); }
  /** Yaw 45 degrees: +x runs up-right on screen, -z up-left. */
  update(dt: number) {
    this.t += dt; this.height += (this.wantH - this.height) * Math.min(1, dt * 10); this.x = Math.max(-72, Math.min(72, this.x)); this.z = Math.max(-46, Math.min(46, this.z)); const back = this.height / Math.tan(PITCH), s = this.sh * this.shakeScale; this.sh = Math.max(0, this.sh - dt * 1.9);
    const ox = Math.sin(this.t * 61) * s * 0.35, oy = Math.cos(this.t * 53) * s * 0.35; this.cam.position.set(this.x - back * Math.SQRT1_2 + ox, this.height + oy, this.z + back * Math.SQRT1_2 + ox); this.cam.up.set(0, 1, 0); this.cam.lookAt(this.x + ox, 0, this.z + ox); this.cam.updateMatrixWorld(); U.uCam.value.copy(this.cam.position);
  }
  shake(n: number) { this.sh = Math.min(0.9, Math.max(this.sh, n)); }
  follow(x: number, z: number, dt: number, lookX = 0, lookZ = 0, hard = false) { const l = Math.hypot(lookX, lookZ), k = l > 2 ? 2 / l : 1; this.lx += (lookX * k - this.lx) * Math.min(1, dt * 3); this.lz += (lookZ * k - this.lz) * Math.min(1, dt * 3); const q = hard ? 1 : Math.min(1, dt * 14); this.x += (x + this.lx - this.x) * q; this.z += (z + this.lz - this.z) * q; }
  ground(px: number, py: number, w: number, h: number): { x: number; z: number } { const v = new THREE.Vector3((px / w) * 2 - 1, -(py / h) * 2 + 1, 0.5).unproject(this.cam), o = this.cam.position, d = v.sub(o), t = -o.y / d.y; return Number.isFinite(t) ? { x: o.x + d.x * t, z: o.z + d.z * t } : { x: this.x, z: this.z }; }
  project(x: number, y: number, z: number, w: number, h: number, out: { x: number; y: number }): boolean { const v = this.pv.set(x, y, z).project(this.cam); out.x = (v.x * 0.5 + 0.5) * w; out.y = (-v.y * 0.5 + 0.5) * h; return v.z < 1 && Math.abs(v.x) < 1.15 && Math.abs(v.y) < 1.2; }
  private pv = new THREE.Vector3();
}

interface Corpse { t: number; life: number; rig?: Rig; beast?: Beast; x: number; z: number }
export class GameScene {
  readonly renderer: THREE.WebGLRenderer; readonly scene = new THREE.Scene(); readonly rig = new CameraRig(); readonly fx = new Fx(); private composer: EffectComposer | null = null; private bloom: UnrealBloomPass | null = null;
  private sun: THREE.DirectionalLight; private heroes = new Map<number, Rig>(); private beasts = new Map<number, Beast>(); private structs = new Map<number, StructView>(); private minions = new MinionLayer(); private corpses: Corpse[] = []; private walls = new Map<number, THREE.Object3D>(); private wards = new Map<number, THREE.Object3D>(); private walk = new Map<number, number>(); private bubbles: THREE.Mesh[] = []; private bubbleN = 0; private lasers: THREE.Mesh[] = []; private laserN = 0;
  private decor!: THREE.Group; quality: Quality = 1; hover = 0; private fogT = 0; private fogWant = new Float32Array(FOG_W * FOG_H); private fogCur = new Float32Array(FOG_W * FOG_H).fill(0); private stCache = new Map<number, number[]>(); private wallGeo: THREE.BufferGeometry; private wardGeo: THREE.BufferGeometry; private bodyMat: THREE.MeshStandardMaterial; w = 1; h = 1; frame = 0; ms = 0; fps = 60; showRanges = false; showDebug = false; showTowerRange = false; markers: { x: number; z: number; t: number; hostile: boolean }[] = []; tutorialMarker: { x: number; z: number; r: number } | null = null; colorblind = false;

  constructor(readonly canvas: HTMLCanvasElement, readonly nav: Nav, quality: Quality) {
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' }); this.renderer.toneMapping = THREE.ACESFilmicToneMapping; this.renderer.toneMappingExposure = 1.08; this.renderer.shadowMap.enabled = true; this.renderer.shadowMap.type = THREE.PCFShadowMap; this.renderer.info.autoReset = false;
    this.scene.background = new THREE.Color('#060b1c'); this.scene.add(new THREE.HemisphereLight('#bcd9ff', '#5a4a52', 0.95)); const pm = new THREE.PMREMGenerator(this.renderer); this.scene.environment = pm.fromScene(new RoomEnvironment(), 0.04).texture; this.scene.environmentIntensity = 0.32; pm.dispose();
    this.sun = new THREE.DirectionalLight('#ffe2b6', 2.75); this.sun.castShadow = true; const c = this.sun.shadow.camera; c.left = -34; c.right = 34; c.top = 30; c.bottom = -30; c.near = 5; c.far = 95; this.sun.shadow.bias = -0.0006; this.sun.shadow.normalBias = 0.035; this.scene.add(this.sun, this.sun.target); const fill = new THREE.DirectionalLight('#7fa8ff', 0.55); fill.position.set(30, 20, -30); this.scene.add(fill);
    const ter = buildTerrain(nav, quality === 0 ? 2048 : 4096); this.bake = ter.bake; ter.bake.paint(this.renderer); this.scene.add(ter.mesh, buildVoid(), this.minions.group, this.fx.group);
    this.bodyMat = patch(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.75 }), { extra: true, rim: 0.4, fow: false });
    const wg = new GB().taper(0.75, 1.75, 1.25, 0.82, '#d9cba9', { p: [0, 0.85, 0] }).box(0.8, 0.16, 1.3, '#b98a3e', { p: [0, 0.55, 0], m: 0.8 }).box(0.14, 0.9, 0.16, '#63dcf2', { p: [0.4, 1.0, 0], e: 1.2 }).box(0.14, 0.9, 0.16, '#63dcf2', { p: [-0.4, 1.0, 0], e: 1.2 }); for (const z of [-0.4, 0, 0.4]) wg.box(0.6, 0.3, 0.26, '#c6b795', { p: [0, 1.85, z] }); this.wallGeo = wg.build();
    this.wardGeo = new GB().cyl(0.05, 0.1, 0.9, 5, '#7d5c2c', { p: [0, 0.45, 0] }).torus(0.24, 0.05, '#d6a94e', { p: [0, 1.1, 0], r: [0, 0.8, 0], m: 0.9 }).build();
    this.fx.onShake = (n) => this.rig.shake(n); this.setQuality(quality);
  }
  private bake: TerrainBake;
  /** GPU-only textures vanish with the context, so paint them again. */
  restore() { this.bake.paint(this.renderer); this.setQuality(this.quality); }
  setQuality(q: Quality) {
    this.quality = q; this.fx.setQuality(q); if (this.decor) { this.scene.remove(this.decor); this.decor.traverse((o) => { if ((o as THREE.InstancedMesh).isInstancedMesh) { (o as THREE.InstancedMesh).geometry.dispose(); (o as THREE.InstancedMesh).dispose(); } }); }
    this.decor = buildDecor(this.nav, q === 0 ? 0.4 : q === 1 ? 0.8 : 1); this.scene.add(this.decor);
    this.renderer.shadowMap.enabled = q > 0; this.sun.castShadow = q > 0; const s = q === 2 ? 4096 : 2048; if (this.sun.shadow.mapSize.x !== s) { this.sun.shadow.mapSize.set(s, s); this.sun.shadow.map?.dispose(); this.sun.shadow.map = null; }
    this.composer?.dispose(); this.composer = null; this.renderer.setPixelRatio(q === 0 ? Math.min(1, devicePixelRatio) * 0.8 : q === 1 ? Math.min(1.25, devicePixelRatio) : Math.min(1.5, devicePixelRatio));
    if (q === 2) { const rt = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: 2 }); this.composer = new EffectComposer(this.renderer, rt); this.composer.addPass(new RenderPass(this.scene, this.rig.cam)); this.bloom = new UnrealBloomPass(new THREE.Vector2(256, 256), 0.5, 0.5, 1.15); this.composer.addPass(this.bloom); this.composer.addPass(new OutputPass()); }
    this.scene.traverse((o) => { const m = (o as THREE.Mesh).material as THREE.Material | undefined; if (m && !Array.isArray(m)) m.needsUpdate = true; }); this.resize(this.w, this.h);
  }
  resize(w: number, h: number) { this.w = w; this.h = h; this.renderer.setSize(w, h, false); this.composer?.setPixelRatio(this.renderer.getPixelRatio()); this.composer?.setSize(w, h); this.bloom?.setSize(w / 2, h / 2); this.rig.cam.aspect = w / h; this.rig.cam.updateProjectionMatrix(); }

  event(e: GameEvent, view: WorldView, me: number) {
    if (e.e === 'fx') { if (e.n !== 'towerwarn') this.fx.event(e, (id) => (id ? (view.units.get(id) ?? null) : null)); }
    else if (e.e === 'hit') this.fx.hit(e.by, e.x, e.z, !!e.heavy, e.id === me || view.units.get(e.id)?.s.k === 'hero' ? 1.3 : 1);
    else if (e.e === 'level') { const u = view.units.get(e.id); if (u) this.fx.event({ e: 'fx', n: 'respawn', x: u.x, z: u.z }, () => null); }
    else if (e.e === 'die') { this.fx.die(e.k, e.t, e.tm, e.x, e.z); const r = this.heroes.get(e.id), b = this.beasts.get(e.id); if (r) { this.heroes.delete(e.id); this.corpses.push({ t: 0, life: 2, rig: r, x: e.x, z: e.z }); } if (b) { this.beasts.delete(e.id); this.corpses.push({ t: 0, life: 0.9, beast: b, x: e.x, z: e.z }); } }
  }

  // --- fog of war: derived only from what the server already sent -------------------------------------------
  private castView(x: number, z: number, r: number, out: (i: number, v: number) => void) {
    const rays = r > 9 ? 110 : 76; for (let k = 0; k < rays; k++) { const a = (k / rays) * 6.28319, ux = Math.cos(a), uz = Math.sin(a); for (let t = 0; t < r; t += 0.8) { const px = x + ux * t, pz = z + uz * t; const gx = Math.floor(px + MAP_HALF_X), gz = Math.floor(pz + MAP_HALF_Z); if (gx < 1 || gz < 1 || gx >= FOG_W - 1 || gz >= FOG_H - 1) break; const v = Math.min(1, (r - t) / 1.6); const i = gz * FOG_W + gx; out(i, v); out(i + 1, v * 0.8); out(i + FOG_W, v * 0.8); if (this.nav.clearance(px, pz) < -0.55) break; } }
  }
  private updateFog(view: WorldView, team: number, reveal: boolean) {
    const W = this.fogWant; W.fill(reveal ? 1 : 0); const mark = (i: number, v: number) => { if (v > W[i]) W[i] = v; };
    if (!reveal) for (const u of view.units.values()) { if (u.s.tm !== team) continue; const k = u.s.k; if (k === 'structure') { let c = this.stCache.get(u.s.i); if (!c) { c = []; this.castView(u.x, u.z, 11, (i, v) => c!.push(i, v)); this.stCache.set(u.s.i, c); } for (let i = 0; i < c.length; i += 2) mark(c[i], c[i + 1]); } else if (k === 'hero' || k === 'minion' || k === 'ward') { if (u.s.fl & FL.disabled) continue; this.castView(u.x, u.z, k === 'hero' ? 11 : 8, mark); } }
  }
  private stepFog(dt: number) { const C = this.fogCur, W = this.fogWant, k = Math.min(1, dt * 7); for (let i = 0; i < C.length; i++) { C[i] += (W[i] - C[i]) * k; const v = (C[i] * 255) | 0; fogData[i * 4] = v; } fogTex.needsUpdate = true; }

  private bubble(x: number, y: number, z: number, r: number, a: number) { let b = this.bubbles[this.bubbleN]; if (!b) { b = new THREE.Mesh(new THREE.IcosahedronGeometry(1, 3), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { uA: { value: 1 }, uTime: U.uTime }, vertexShader: 'varying vec3 vN, vV, vP; void main(){ vP = position; vN = normalize(normalMatrix*normal); vec4 m = modelViewMatrix*vec4(position,1.0); vV = normalize(-m.xyz); gl_Position = projectionMatrix*m; }', fragmentShader: 'varying vec3 vN, vV, vP; uniform float uA, uTime; void main(){ float f = pow(1.0-abs(dot(vN,vV)),2.2); vec3 q = abs(fract(vP*3.0+0.5)-0.5); float h = smoothstep(0.06,0.0,min(q.x,min(q.y,q.z)))*0.35; float s = smoothstep(0.12,0.0,abs(fract(vP.y*0.5-uTime*0.5)-0.5))*0.3; gl_FragColor = vec4(vec3(0.35,0.88,1.0)*(f*1.3+h*(0.3+f)+s*f), uA*(f+0.12)); }' })); b.renderOrder = 15; this.bubbles.push(b); this.scene.add(b); } this.bubbleN++; b.visible = true; b.position.set(x, y, z); b.scale.setScalar(r); (b.material as THREE.ShaderMaterial).uniforms.uA.value = a; }
  private laser(a: THREE.Vector3, b: THREE.Vector3, c: THREE.Color, w: number) { let m = this.lasers[this.laserN]; if (!m) { m = new THREE.Mesh(new THREE.CylinderGeometry(1, 1, 1, 6, 1, true), new THREE.MeshBasicMaterial({ transparent: true, blending: THREE.AdditiveBlending, depthWrite: false })); m.frustumCulled = false; this.lasers.push(m); this.scene.add(m); } this.laserN++; m.visible = true; const d = b.clone().sub(a), L = d.length(); m.position.copy(a).addScaledVector(d, 0.5); m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.divideScalar(L || 1)); m.scale.set(w, L, w); const mt = m.material as THREE.MeshBasicMaterial; mt.color.copy(c); mt.opacity = 0.55 + 0.25 * Math.sin(U.uTime.value * 14); }

  render(dt: number, view: WorldView, snap: Snapshot, aim: AimState | null, cursor: { x: number; z: number }, reveal = false) {
    const t0 = performance.now(); this.frame++; U.uTime.value += dt; const T = U.uTime.value, me = snap.me!, meV = view.units.get(me.id), team = snap.heroes.find((h) => h.id === me.id)!.team; const D = () => this.fx.decals.next();
    this.fogT -= dt; if (this.fogT <= 0) { this.fogT = 0.1; this.updateFog(view, team, reveal || !!snap.over); } this.stepFog(dt); terrainDebug.value = this.showDebug ? 1 : 0;
    this.fx.begin(); this.minions.begin(); this.bubbleN = 0; this.laserN = 0; const seen = new Set<number>(); U.uBrushOn.value = meV ? brushAt(meV.x, meV.z) : -1; const shadows = this.quality > 0;
    for (const v of view.units.values()) {
      const s = v.s; seen.add(s.i); const flash = Math.max(0, 1 - (view.time - v.hitT) / 0.12) * 0.55, hov = s.i === this.hover;
      if (s.k === 'hero' || s.k === 'decoy') this.hero(v, dt, flash, hov, me.id, team, D);
      else if (s.k === 'minion') { const w = (this.walk.get(s.i) ?? s.i) + dt * v.speed * 3.1; this.walk.set(s.i, w); const born = Math.min(1, v.age * 3); this.minions.add(s.t, s.tm, v.x, s.fl & FL.air ? 0.9 : 0, v.z, v.f, w, Math.min(1, v.speed / 2), s.a && s.a[0] < 1 ? s.a[0] : 0, Math.min(1, flash + (hov ? 0.22 : 0)), s.fl & FL.empowered ? 1 : 0, born); if (!shadows) D().set(STYLE.shadow, 'circle', v.x, v.z, 0, 0.75, 0, TEAM_COLOR[0]); }
      else if (s.k === 'monster' || s.k === 'objective' || s.k === 'dummy') { let b = this.beasts.get(s.i); if (!b) { b = makeBeast(s.k === 'dummy' ? 'dummy' : s.t); this.beasts.set(s.i, b); this.scene.add(b.root); if (s.k !== 'objective') b.root.scale.setScalar(1.12); } b.root.position.set(v.x, s.fl & FL.air ? 0.8 : 0, v.z); b.root.rotation.y = -v.f; b.flash.value = flash + (hov ? 0.15 : 0); poseBeast(b, dt, v.speed, s.a?.[0] ?? 0, !!s.a && s.a[0] > 0 && s.a[0] < 1, T, -1); if (!shadows) D().set(STYLE.shadow, 'circle', v.x, v.z, 0, s.r * 1.8, 0, TEAM_COLOR[0]); if (s.k === 'objective') { D().set(STYLE.range, 'circle', v.x, v.z, 0, 9.5, 0, new THREE.Color('#ff9ae8'), 0.3); if (Math.random() < dt * 14) this.fx.motes(v.x, v.z, new THREE.Color(s.t === 'stone' ? '#ffb14a' : s.t === 'gale' ? '#9ff2ff' : '#ff7be0'), 1, { size: 0.35 }); } }
      else if (s.k === 'structure') this.structure(v, flash, hov, T, me.id, team, view, D);
      else if (s.k === 'wall') { let g = this.walls.get(s.i); if (!g) { g = new THREE.Group(); for (const [i, p] of (s.segs ?? []).entries()) { const m = new THREE.Mesh(this.wallGeo, this.bodyMat); m.position.set(p[0], 0, p[1]); m.rotation.y = -s.f + (i - 2) * -0.15; m.castShadow = true; g.add(m); } this.walls.set(s.i, g); this.scene.add(g); } const k = Math.min(1, v.age * 6); g.position.y = (1 - k) * -2; if (hov) D().set(STYLE.select, 'circle', v.x, v.z, 0, 2.8, 0, new THREE.Color('#ff5340'), 0.8, 0, true); }
      else if (s.k === 'ward') { let g = this.wards.get(s.i); if (!g) { g = new THREE.Group(); g.add(new THREE.Mesh(this.wardGeo, this.bodyMat)); const o = new THREE.Mesh(new THREE.OctahedronGeometry(0.17), new THREE.MeshBasicMaterial()); o.position.y = 1.1; o.name = 'eye'; g.add(o); this.wards.set(s.i, g); this.scene.add(g); } g.position.set(v.x, 0, v.z); const eye = g.getObjectByName('eye') as THREE.Mesh; eye.rotation.y = T * 2; (eye.material as THREE.MeshBasicMaterial).color.copy(s.tm === team ? TEAM_COLOR[0] : TEAM_COLOR[1]).multiplyScalar(s.fl & FL.disabled ? 0.2 : 1.8); D().set(STYLE.select, 'circle', v.x, v.z, 0, 0.7, 0, s.tm === team ? TEAM_COLOR[0] : TEAM_COLOR[1], 0.6); }
    }
    // Retire anything no longer visible.
    const drop = <T,>(m: Map<number, T>, f: (o: T) => THREE.Object3D) => { for (const [id, o] of m) if (!seen.has(id)) { this.scene.remove(f(o)); m.delete(id); } }; drop(this.heroes, (o) => o.root); drop(this.beasts, (o) => o.root); drop(this.walls, (o) => o); drop(this.wards, (o) => o); for (const id of this.walk.keys()) if (!seen.has(id)) this.walk.delete(id);
    for (const [id, o] of this.structs) if (!seen.has(id) && o.live.visible) { o.live.visible = false; o.ruin.visible = true; }
    for (let i = this.corpses.length - 1; i >= 0; i--) { const c = this.corpses[i]; c.t += dt; if (c.rig) { poseHero(c.rig, { ...IDLE, dead: c.t }, dt); if (!c.rig.root.parent) this.scene.add(c.rig.root); } if (c.beast) { poseBeast(c.beast, dt, 0, 0, false, T, c.t); if (!c.beast.root.parent) this.scene.add(c.beast.root); } if (c.t > c.life) { this.scene.remove((c.rig?.root ?? c.beast?.root)!); this.corpses.splice(i, 1); } }
    this.minions.end(); for (let i = this.bubbleN; i < this.bubbles.length; i++) this.bubbles[i].visible = false; for (let i = this.laserN; i < this.lasers.length; i++) this.lasers[i].visible = false;
    if (meV && aim) this.indicator(aim, meV, cursor, view, D); if (meV && (this.showRanges || aim?.slot === 'A')) D().set(STYLE.range, 'circle', meV.x, meV.z, 0, HEROES[snap.heroes.find((h) => h.id === me.id)!.hero].range + 0.4, 0, new THREE.Color('#9fe8ff'), 0.8);
    if (this.tutorialMarker) { const m = this.tutorialMarker; D().set(STYLE.rune, 'circle', m.x, m.z, 0, m.r + 0.15 * Math.sin(T * 3), 0, new THREE.Color('#ffd76b').multiplyScalar(1.4), 1); if (Math.random() < dt * 10) this.fx.motes(m.x, m.z, new THREE.Color('#ffd76b'), 1); }
    for (let i = this.markers.length - 1; i >= 0; i--) { const m = this.markers[i]; m.t += dt; if (m.t > 0.45) { this.markers.splice(i, 1); continue; } const k = m.t / 0.45; D().set(STYLE.select, 'circle', m.x, m.z, T * 2, 0.9 * (1 - k * 0.65), 0, new THREE.Color(m.hostile ? '#ff5340' : '#8dffb0'), 1 - k, 0, true); }
    this.fx.update(dt, view.projs, view.zones, team); this.fx.end(dt); this.rig.update(dt);
    // Shadow frustum follows the view, snapped to texels to stop shimmer.
    const sx = Math.round((this.rig.x + 3) * 2) / 2, sz = Math.round((this.rig.z - 3) * 2) / 2; this.sun.target.position.set(sx, 0, sz); this.sun.position.set(sx - 22, 42, sz - 14); this.renderer.info.reset();
    if (this.composer) this.composer.render(dt); else this.renderer.render(this.scene, this.rig.cam);
    this.ms += (performance.now() - t0 - this.ms) * 0.05;
  }
  private hero(v: ViewUnit, dt: number, flash: number, hov: boolean, meId: number, team: number, D: () => ReturnType<Fx['decals']['next']>) {
    const s = v.s; let r = this.heroes.get(s.i); if (!r) { r = makeHero(s.t as never, s.tm); r.root.scale.setScalar(1.24); this.heroes.set(s.i, r); this.scene.add(r.root); } const fl = s.fl, mine = s.i === meId, enemy = s.tm !== team; r.root.position.set(v.x, 0, v.z); r.yaw.rotation.y = -v.f; r.flash.value = flash; r.tint.value.setRGB(hov ? 0.16 : 0, hov ? (enemy ? 0.02 : 0.12) : 0, hov ? 0.02 : 0); const attacking = !!s.a && s.a[0] > 0 && s.a[0] < 1;
    const p: PoseIn = { speed: v.speed, attack: s.a?.[0] ?? 0, attacking, cast: s.c && s.c[0] < 4 ? s.c[1] : -1, castSlot: s.c?.[0] ?? 0, stun: !!(fl & FL.stun), air: !!(fl & FL.air), recall: !!(fl & FL.recall), hop: s.c && s.c[0] === 4 ? s.c[1] : -1, dash: !!(fl & FL.dash) && !(s.c && s.c[0] === 4), dead: -1, burrow: !!(fl & FL.burrow) }; poseHero(r, p, dt);
    r.ghost.value = s.k === 'decoy' ? 0.35 : fl & FL.hidden && fl & FL.brush ? 0.32 : 0; const rc = mine ? new THREE.Color('#f7e27a') : enemy ? TEAM_COLOR[1] : TEAM_COLOR[0]; if (this.quality === 0) D().set(STYLE.shadow, 'circle', v.x, v.z, 0, 1.2, 0, rc); D().set(STYLE.select, 'circle', v.x, v.z, 0, s.r + 0.62, 0, rc, mine ? 0.95 : 0.8, 0, false);
    const T = U.uTime.value; if (s.s > 0) this.bubble(v.x, 1.45, v.z, 1.85, Math.min(1, 0.55 + s.s / s.m)); const fx = this.fx; const P = (n: number) => Math.random() < n * dt;
    if (fl & FL.stun) for (let i = 0; i < 3; i++) { const a = T * 5 + i * 2.1; fx.p({ x: v.x + Math.cos(a) * 0.6, y: 3.1, z: v.z + Math.sin(a) * 0.6, size: 0.34, life: 0.05, c: new THREE.Color('#ffe07a').multiplyScalar(1.6), type: 2 }); }
    if (fl & FL.root) { D().set(STYLE.rune, 'circle', v.x, v.z, 0, 1.3, 0, new THREE.Color('#cbbcff').multiplyScalar(1.5), 1); if (P(20)) fx.motes(v.x, v.z, new THREE.Color('#cbbcff'), 1, { type: 5, size: 0.4 }); }
    if (fl & FL.slow && P(14)) fx.p({ x: v.x + (Math.random() - 0.5), y: 0.2, z: v.z + (Math.random() - 0.5), vy: 0.3, size: 0.5, end: 0.2, life: 0.5, c: new THREE.Color('#7fa8ff'), type: 0, a: 0.6 });
    if (fl & FL.haste && v.speed > 2 && P(26)) fx.p({ x: v.x - Math.cos(v.f) * 0.5, y: 0.4 + Math.random() * 1.4, z: v.z - Math.sin(v.f) * 0.5, vx: -Math.cos(v.f) * 3, vz: -Math.sin(v.f) * 3, size: 0.35, life: 0.3, type: 1, stretch: 3.4, rot: 0.785 - v.f, c: new THREE.Color('#d8ffe9'), a: 0.6 });
    if (fl & FL.recall) { D().set(STYLE.rune, 'circle', v.x, v.z, 0, 1.7, 0, new THREE.Color('#8fd0ff').multiplyScalar(1.4), 1); if (P(40)) { const a = Math.random() * 6.28; fx.p({ x: v.x + Math.cos(a) * 1.4, y: 0.1, z: v.z + Math.sin(a) * 1.4, vy: 3.2, size: 0.28, life: 0.9, c: new THREE.Color('#9fd8ff').multiplyScalar(1.4), drag: 0.2 }); } }
    if (fl & FL.marked && P(8)) fx.p({ x: v.x, y: 3.0, z: v.z, size: 0.9, end: 0.5, life: 0.35, type: 4, c: new THREE.Color('#ffe9a8') }); if (fl & FL.glint && P(3.5)) fx.p({ x: v.x + 0.4, y: 1.8, z: v.z, size: 1.5, end: 0.1, life: 0.25, type: 1, stretch: 1, c: new THREE.Color('#d9fffb').multiplyScalar(2) });
    if (v.speed > 1 && P(7) && this.quality > 0) fx.p({ x: v.x - Math.cos(v.f) * 0.3, y: 0.12, z: v.z - Math.sin(v.f) * 0.3, vy: 0.4, size: 0.3, end: 0.7, life: 0.5, type: 3, a: 0.28, c: new THREE.Color('#c9bda6'), add: false });
  }
  private structure(v: ViewUnit, flash: number, hov: boolean, T: number, meId: number, team: number, view: WorldView, D: () => ReturnType<Fx['decals']['next']>) {
    const s = v.s; let o = this.structs.get(s.i); if (!o) { o = makeStructure(s.t, s.tm as 0 | 1); o.root.position.set(v.x, 0, v.z); o.root.rotation.y = s.tm ? Math.PI : 0; this.structs.set(s.i, o); this.scene.add(o.root); } o.live.visible = true; o.ruin.visible = false; o.flash.value = flash * 0.5 + (hov ? 0.1 : 0); const lock = !!(s.fl & FL.invuln), c = TEAM_COLOR[s.tm]; o.glow.color.copy(c).multiplyScalar(lock ? 0.55 : 1.7 + 0.25 * Math.sin(T * 3));
    for (const k of o.crystal) { if (k.userData.ring !== undefined) { const i = k.userData.ring as number; k.rotation.set(T * (0.35 + i * 0.12) * (i % 2 ? -1 : 1) * (lock ? 0.35 : 1), T * 0.5 * (lock ? 0.35 : 1) + i, 0); } else { k.rotation.y = T * (lock ? 0.4 : 1.4); k.position.y = (k.userData.y as number) + Math.sin(T * 1.8) * 0.1; } }
    const tower = s.t !== 'seal' && s.t !== 'engine'; if (tower && s.tg) { const g = view.units.get(s.tg); if (g) { const hot = g.s.k === 'hero'; this.laser(new THREE.Vector3(v.x, 4.4, v.z), new THREE.Vector3(g.x, 1.1, g.z), c.clone().multiplyScalar(hot ? 1.6 : 0.6), hot ? 0.055 + 0.02 * (s.rm ?? 0) : 0.02); } }
    if (hov) D().set(STYLE.select, 'circle', v.x, v.z, 0, s.r + 0.9, 0, s.tm === team ? TEAM_COLOR[0] : TEAM_COLOR[1], 0.9, 0, true); if (lock) D().set(STYLE.rune, 'circle', v.x, v.z, 0, s.r + 0.8, 0, new THREE.Color('#8f9bb5'), 0.4);
    const me = view.units.get(meId), d = me ? Math.hypot(me.x - v.x, me.z - v.z) : 99; if (tower && s.tm !== team && (d < 12 || this.showTowerRange)) D().set(STYLE.range, 'circle', v.x, v.z, 0, TOWER_RANGE + 0.5, 0, s.tg === meId ? new THREE.Color('#ff2a1a').multiplyScalar(1.6) : new THREE.Color('#ff7a5a'), s.tg === meId ? 1 : Math.min(0.75, (13 - d) * 0.35)); else if (tower && this.showTowerRange) D().set(STYLE.range, 'circle', v.x, v.z, 0, TOWER_RANGE + 0.5, 0, TEAM_COLOR[0], 0.5);
    if (s.h / s.m < 0.4 && Math.random() < 0.05 && this.quality > 0) this.fx.smoke(v.x, v.z, 1, new THREE.Color('#3c3640'), 0.9);
  }
  private indicator(a: AimState, me: ViewUnit, cur: { x: number; z: number }, view: WorldView, D: () => ReturnType<Fx['decals']['next']>) {
    const c = new THREE.Color('#5fd2ff'), hero = HEROES[me.s.t as keyof typeof HEROES]; if (a.slot === 'A') return; let dx = cur.x - me.x, dz = cur.z - me.z; const d = Math.hypot(dx, dz) || 1; dx /= d; dz /= d; const an = Math.atan2(dz, dx); if (a.slot === 'W4') { D().set(STYLE.range, 'circle', me.x, me.z, 0, 5, 0, c); const k = Math.min(1, 5 / d); D().set(STYLE.rune, 'circle', me.x + dx * d * k, me.z + dz * d * k, 0, 0.8, 0, new THREE.Color('#ffd76b'), 1); return; } if (a.slot === 'T0' || a.slot === 'T1') return;
    const ab = hero.abilities[a.slot], I = ab.indicator, R = ab.range; if (R > 0 && R < 20) D().set(STYLE.range, 'circle', me.x, me.z, 0, R + 0.3, 0, c, 0.6); const k = Math.min(1, R / d), px = me.x + dx * d * k, pz = me.z + dz * d * k; void view;
    if (I.shape === 'line') { let L = R; if (I.ricochet) { const h = this.nav.raycast(me.x, me.z, dx, dz, R, 0.05, false); if (h) { L = h.dist; const rest = R - L, q = dx * h.nx + dz * h.nz, bx = dx - 2 * q * h.nx, bz = dz - 2 * q * h.nz; const h2 = this.nav.raycast(h.x + h.nx * 0.15, h.z + h.nz * 0.15, bx, bz, rest, 0.05, false), l2 = h2 ? h2.dist : rest; D().set(STYLE.tele, 'rect', h.x + (bx * l2) / 2, h.z + (bz * l2) / 2, Math.atan2(bz, bx), l2, I.width, new THREE.Color('#ffd166'), 0.8, 1); D().set(STYLE.select, 'circle', h.x, h.z, 0, 0.6, 0, new THREE.Color('#ffd166'), 1); } } D().set(STYLE.tele, 'rect', me.x + (dx * L) / 2, me.z + (dz * L) / 2, an, L, I.width, c, 0.8, 1); }
    else if (I.shape === 'cone') D().set(STYLE.tele, 'cone', me.x, me.z, an, R, I.half, c, 0.8, 1); else if (I.shape === 'circle') D().set(STYLE.tele, 'circle', px, pz, 0, I.radius, 0, c, 0.8, 1); else if (I.shape === 'self') D().set(STYLE.tele, 'circle', me.x, me.z, 0, I.radius, 0, c, 0.7, 1);
    else if (I.shape === 'rect') { if (ab.targeting === 'direction') D().set(STYLE.tele, 'rect', me.x + (dx * I.length) / 2, me.z + (dz * I.length) / 2, an, I.length, I.width, c, 0.8, 1); else D().set(STYLE.tele, 'rect', px, pz, an, I.length, I.width, c, 0.8, 1); } else if (I.shape === 'wall') { for (let i = -2; i <= 2; i++) { const o = i * 1.15, b = -i * i * 0.18; D().set(STYLE.tele, 'circle', px - dz * o + dx * b, pz + dx * o + dz * b, 0, 0.7, 0, c, 0.8, 1); } }
    else { const h = view.units.get(a.id); if (h) D().set(STYLE.select, 'circle', h.x, h.z, 0, h.s.r + 0.9, 0, c, 1, 0, true); }
  }
  get info() { const i = this.renderer.info.render; return { calls: i.calls, tris: i.triangles, ...this.fx.stats }; }
  dispose() { this.composer?.dispose(); this.renderer.dispose(); }
}
const IDLE: PoseIn = { speed: 0, attack: 0, attacking: false, cast: -1, castSlot: 0, stun: false, air: false, recall: false, hop: -1, dash: false, dead: -1, burrow: false };
void BRUSHES;
