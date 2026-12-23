import * as THREE from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { FXAAPass } from 'three/examples/jsm/postprocessing/FXAAPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { DEFS, type EntityDef } from '../faction-data';
import { F as _F, FL, Z, Z_KINDS, Z_STRIDE } from '../network-protocol/snapshot';
import { T_BARRIER, T_ORE, T_POD, T_PYLON, T_SPIKE, T_VENT, ticks } from '../simulation-core/state';
import { F_BRIDGE, F_BRUSH, F_CHASM, F_RAMP, MAP } from '../world/glassRavine';
import { VN } from '../world/visibility';
import { BatchSet, detail, entityMaterial } from './batches';
import { CameraRig } from './camera';
import { Fx, shellPos } from './fx';
import { groundAt, map, softGround } from './heightfield';
import { Bars, Marks, MK } from './marks';
import { createFowTexture, fowData, shared } from './materials';
import { MODEL_SCALE, modelFor, X_LOAD_FLUX, X_LOAD_ORE, X_SHARDS, X_SHELL } from './models';
import { buildTerrain, terrainDebug, zoneData, zoneTexture } from './terrain';
import type { View, World } from './views';

void _F;
export type Preset = 'low' | 'medium' | 'high';
export interface GraphicsOptions { preset: Preset; scale: number; shadows: boolean; bloom: boolean; aa: boolean; effects: number; reducedMotion: boolean }
export interface TeamPalette { me: string; foe: string }

export interface Placement { def: EntityDef; x: number; z: number; ok: boolean; facing: number }
export interface Targeting { range: number; radius: number; x: number; z: number; casters: number[]; color: string; ok: boolean }
export interface Ping { x: number; z: number; t: number; color: string }

/** Everything the input layer wants drawn on top of the world this frame. */
export interface OverlayState {
  selection: ReadonlySet<number>;
  hover: number;
  placement: Placement | null;
  targeting: Targeting | null;
  pings: Ping[];
  showAllBars: boolean;
  showField: boolean;
}

export interface FrameStats { fps: number; ms: number; low: number; calls: number; tris: number; entities: number; particles: number }

const Q = new THREE.Quaternion();
const EU = new THREE.Euler();
const M = new THREE.Matrix4();
const V3 = new THREE.Vector3();
const S3 = new THREE.Vector3();
const UP = new THREE.Vector3(0, 1, 0);

export class GameRenderer {
  readonly gl: THREE.WebGLRenderer;
  readonly rig = new CameraRig();
  readonly scene = new THREE.Scene();
  private readonly overlay = new THREE.Scene();
  private readonly sun = new THREE.DirectionalLight('#ffe9cf', 3.3);
  private readonly batches: BatchSet;
  private readonly marks = new Marks(1, false);
  private readonly bars = new Bars();
  readonly fx: Fx;
  private composer: EffectComposer | null = null;
  private bloom: UnrealBloomPass | null = null;
  private readonly fow: THREE.DataTexture;
  private readonly fowNow = new Float32Array(VN * VN * 2);
  private rootNow = new Float32Array(VN * VN);
  private zoneKey = '';
  private rootTarget = new Float32Array(VN * VN);
  private fieldTarget = new Float32Array(VN * VN);
  private readonly colA = new THREE.Color();
  private readonly colB = new THREE.Color();
  private readonly colN = new THREE.Color('#d5dde0');
  private readonly white = new THREE.Color('#ffffff');
  private readonly good = new THREE.Color('#7dffb0');
  private readonly bad = new THREE.Color('#ff5a4a');
  opts: GraphicsOptions;
  private frameTimes: number[] = [];
  stats: FrameStats = { fps: 0, ms: 0, low: 0, calls: 0, tris: 0, entities: 0, particles: 0 };
  lost = false;
  onLost: (() => void) | null = null;
  onRestored: (() => void) | null = null;
  /** draw the menu diorama instead of match state */
  diorama = false;

  constructor(readonly canvas: HTMLCanvasElement, readonly world: World, opts: GraphicsOptions) {
    this.opts = opts;
    this.gl = new THREE.WebGLRenderer({ canvas, antialias: opts.preset === 'low' && opts.aa, powerPreference: 'high-performance', stencil: false });
    this.gl.outputColorSpace = THREE.SRGBColorSpace;
    this.gl.toneMapping = THREE.ACESFilmicToneMapping;
    this.gl.toneMappingExposure = 1.18;
    this.gl.shadowMap.enabled = true;
    this.gl.shadowMap.type = THREE.PCFShadowMap;
    this.gl.info.autoReset = false;
    canvas.addEventListener('webglcontextlost', (e) => { 
      e.preventDefault();
      this.lost = true;
      // Drop GPU objects while their context is still the current one; they are rebuilt on restore.
      this.composer?.dispose();
      this.composer = null;
      this.sun.shadow.map?.dispose();
      this.sun.shadow.map = null;
      this.scene.environment?.dispose();
      this.onLost?.();
    });
    canvas.addEventListener('webglcontextrestored', () => {
      // Three re-uploads geometry and textures itself; render-target contents must be rebuilt.
      this.lost = false;
      this.scene.environment = this.buildEnvironment();
      this.setOptions(this.opts);
      this.onRestored?.();
    });

    this.scene.background = new THREE.Color('#02060a');
    this.scene.environment = this.buildEnvironment();
    this.scene.add(new THREE.HemisphereLight('#a9c4dc', '#1d3a3c', 1.05));
    this.sun.position.set(-34, 62, 30);
    this.sun.castShadow = true;
    this.sun.shadow.bias = -0.0006;
    this.sun.shadow.normalBias = 0.06;
    this.sun.shadow.intensity = 0.86;
    this.scene.add(this.sun, this.sun.target);
    const fill = new THREE.DirectionalLight('#5fb8d8', 0.55);
    fill.position.set(40, 24, -50);
    this.scene.add(fill);

    this.fow = createFowTexture();
    buildTerrain(this.scene);
    this.batches = new BatchSet(this.scene);
    this.fx = new Fx(world, opts.preset === 'low' ? 5000 : 12000);
    this.scene.add(this.marks.mesh, this.fx.add.mesh, this.fx.soft.mesh, this.fx.beams.mesh);
    this.overlay.add(this.bars.mesh);
    this.setTeam({ me: '#2f9bff', foe: '#ff4a36' }, 0);
    this.setOptions(opts);
  }

  setTeam(p: TeamPalette, me: number): void {
    // Shader colours are per player index, the palette is per perspective.
    shared.uTeamA.value.set(me === 0 ? p.me : p.foe);
    shared.uTeamB.value.set(me === 0 ? p.foe : p.me);
    this.colA.copy(shared.uTeamA.value);
    this.colB.copy(shared.uTeamB.value);
  }
  teamColor(owner: number): THREE.Color { return owner === 0 ? this.colA : owner === 1 ? this.colB : this.colN; }

  private buildEnvironment(): THREE.Texture {
    const s = new THREE.Scene();
    const sky = new THREE.Mesh(new THREE.SphereGeometry(20, 24, 16), new THREE.ShaderMaterial({
      side: THREE.BackSide,
      vertexShader: 'varying vec3 vP; void main(){ vP = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
      fragmentShader: 'varying vec3 vP; void main(){ float h = vP.y; vec3 c = mix(vec3(0.05,0.14,0.16), vec3(0.16,0.24,0.34), smoothstep(-0.3,0.7,h)); c += vec3(2.6,2.1,1.5) * pow(max(0.0, dot(vP, normalize(vec3(-0.5,0.8,0.42)))), 24.0); c += vec3(0.25,0.55,0.7) * pow(max(0.0, dot(vP, normalize(vec3(0.6,0.3,-0.75)))), 8.0); gl_FragColor = vec4(c,1.0); }',
    }));
    s.add(sky);
    const pm = new THREE.PMREMGenerator(this.gl);
    const t = pm.fromScene(s, 0.03).texture;
    pm.dispose();
    return t;
  }

  setOptions(o: GraphicsOptions): void {
    this.opts = o;
    const size = !o.shadows ? 0 : o.preset === 'high' ? 3072 : o.preset === 'medium' ? 2048 : 1024;
    this.sun.castShadow = size > 0;
    if (size && this.sun.shadow.mapSize.x !== size) { this.sun.shadow.mapSize.set(size, size); this.sun.shadow.map?.dispose(); this.sun.shadow.map = null; }
    this.fx.density = o.effects;
    detail.simple = o.preset === 'low';
    // Columns stand against cliffs that already cast the same shadow.
    this.scene.traverse((m) => {
      if (m.name === 'column') m.castShadow = o.preset === 'high';
      if (m.name === 'reed') { m.castShadow = o.preset === 'high'; (m as THREE.InstancedMesh).count = Math.ceil(m.userData.all * { low: 0.3, medium: 0.6, high: 1 }[o.preset]); }
    });
    this.fx.reduced = o.reducedMotion;
    this.composer?.dispose();
    this.composer = null;
    this.resize();
  }

  resize(): void {
    const w = Math.max(1, this.canvas.clientWidth);
    const h = Math.max(1, this.canvas.clientHeight);
    const pr = Math.min(2, window.devicePixelRatio || 1) * this.opts.scale;
    this.gl.setPixelRatio(pr);
    this.gl.setSize(w, h, false);
    this.rig.cam.aspect = w / h;
    this.rig.cam.updateProjectionMatrix();
    this.bars.res.set(this.canvas.width, this.canvas.height);
    if (this.opts.preset === 'low') { this.composer?.dispose(); this.composer = null; return; }
    if (!this.composer) {
      // 32-bit HDR: half the bandwidth of RGBA16F, which is what multisampling at 1080p is limited by.
      const rt = new THREE.WebGLRenderTarget(this.canvas.width, this.canvas.height, { format: THREE.RGBFormat, type: THREE.UnsignedInt101111Type, samples: !this.opts.aa ? 0 : this.opts.preset === 'high' ? 2 : 0 });
      this.composer = new EffectComposer(this.gl, rt);
      this.composer.addPass(new RenderPass(this.scene, this.rig.cam));
      this.bloom = new UnrealBloomPass(new THREE.Vector2(w, h), 0.42, 0.55, 0.92);
      this.bloom.enabled = this.opts.bloom;
      this.composer.addPass(this.bloom);
      this.composer.addPass(new OutputPass());
      // Medium smooths edges in one screen pass; High adds two real samples below it.
      if (this.opts.aa) this.composer.addPass(new FXAAPass());
    }
    this.composer.setPixelRatio(pr);
    this.composer.setSize(w, h);
    // Glow is soft by nature; half resolution looks the same.
    this.bloom!.setSize((w * pr) / 2, (h * pr) / 2);
  }

  // ── per frame ──────────────────────────────────────────────────────────

  render(now: number, dt: number, o: OverlayState): void {
    if (this.lost) return;
    const t0 = performance.now();
    const w = this.world;
    shared.uTime.value = now;
    w.interpolate(now, dt);
    this.rig.update(dt, this.opts.reducedMotion ? 0 : this.fx.shake);
    this.updateFog(dt);
    this.updateZones(dt, o.showField);
    this.followSun();
    this.updateCutaway(dt, o);

    this.marks.begin();
    this.bars.begin();
    this.batches.begin();
    this.rig.cam.updateMatrixWorld();
    this.frustum.setFromProjectionMatrix(this.viewProj.multiplyMatrices(this.rig.cam.projectionMatrix, this.rig.cam.matrixWorldInverse));
    let n = 0;
    for (const v of w.views.values()) { this.drawView(v, o, now); n++; }
    for (const c of w.corpses) this.drawCorpse(c.v, c.t);
    for (const s of w.shots.values()) if (s.kind === 2) {
      const p = shellPos(s, w.zoneTime);
      M.compose(p, Q.setFromEuler(EU.set(s.progress * 5, Math.atan2(s.gx - s.sx, s.gz - s.sz), 0)), S3.setScalar(1.3));
      this.batches.get(X_SHELL).add(M, [0, 0, 0, 0], [0, 0, 1, 0], [-1, 0, 0, 0], [0, 0, 1, 0]);
    }
    for (const e of this.fx.eruptions) {
      const up = e.t < 0.14 ? e.t / 0.14 : 1 - Math.max(0, (e.t - 0.5) / 0.5) ** 2;
      M.compose(V3.set(e.x, groundAt(e.x, e.z) - (1 - up) * 2.2, e.z), Q.setFromAxisAngle(UP, e.x * 3), S3.setScalar(1.25));
      this.batches.get(X_SHARDS).add(M, [0, 0, 0, 0], [0, 0, 1, 0], [-1, 0, 0, 1], [0, 0, 1, 0]);
    }
    this.batches.end();
    this.drawZones();
    this.drawOverlay(o);
    this.fx.update(dt, now, this.marks);
    this.marks.end();
    this.bars.end();

    this.gl.info.reset();
    if (this.composer) this.composer.render(dt);
    else this.gl.render(this.scene, this.rig.cam);
    this.gl.autoClear = false;
    this.gl.render(this.overlay, this.rig.cam);
    this.gl.autoClear = true;

    const ms = performance.now() - t0;
    this.frameTimes.push(dt * 1000);
    if (this.frameTimes.length > 240) this.frameTimes.shift();
    if (this.frameTimes.length % 20 === 0) {
      const s = [...this.frameTimes].sort((a, b) => a - b);
      this.stats = { fps: 1000 / Math.max(0.1, s[s.length >> 1]), low: 1000 / Math.max(0.1, s[Math.floor(s.length * 0.99)]), ms, calls: this.gl.info.render.calls, tris: this.gl.info.render.triangles, entities: n, particles: Math.round(this.fx.add.live + this.fx.soft.live) };
    }
  }

  frameSamples(): number[] { return [...this.frameTimes]; }

  private followSun(): void {
    const c = this.rig.smooth;
    const half = 17 + c.h * 0.92;
    const cam = this.sun.shadow.camera;
    const cx = this.diorama && this.rig.cinematic ? this.rig.cinematic.x : c.x;
    const cz = this.diorama && this.rig.cinematic ? this.rig.cinematic.z : c.z - c.h * 0.12;
    const h = this.diorama ? 48 : half;
    if (cam.right !== h) { cam.left = -h; cam.right = h; cam.top = h; cam.bottom = -h; cam.near = 5; cam.far = 170; cam.updateProjectionMatrix(); }
    // Snap to shadow texels so edges do not crawl while panning.
    const texel = (h * 2) / Math.max(1, this.sun.shadow.mapSize.x);
    const sx = Math.round(cx / texel) * texel;
    const sz = Math.round(cz / texel) * texel;
    this.sun.target.position.set(sx, 3, sz);
    this.sun.position.set(sx - 40, 3 + 74, sz + 34);
  }

  private readonly hiddenFor = new Map<number, number>();
  /** Selected units hidden behind terrain for more than 250 ms get a see-through window. */
  private updateCutaway(dt: number, o: OverlayState): void {
    const want: View[] = [];
    let n = 0;
    const cam = this.rig.cam.position;
    for (const id of o.selection) {
      if (n++ > 40) break;
      const v = this.world.views.get(id);
      if (!v || v.def?.kind !== 'unit' || v.def.hover) continue;
      const y = v.y + 1;
      let hidden = false;
      for (let t = 0.03; t < 0.4 && !hidden; t += 0.02) {
        const x = v.x + (cam.x - v.x) * t;
        const z = v.z + (cam.z - v.z) * t;
        hidden = x > 0 && z > 0 && x < MAP && z < MAP && groundAt(x, z) + (map.flags[Math.floor(z) * MAP + Math.floor(x)] & 1 ? 2.2 : 0) > y + (cam.y - y) * t;
      }
      const time = hidden ? (this.hiddenFor.get(id) ?? 0) + dt : 0;
      if (time) this.hiddenFor.set(id, time); else this.hiddenFor.delete(id);
      if (time > 0.25 && want.length < 4 && want.every((q) => Math.hypot(q.x - v.x, q.z - v.z) > 3.5)) want.push(v);
    }
    if (!o.selection.size) this.hiddenFor.clear();
    shared.uFocus.value.forEach((f, i) => {
      const v = want[i];
      if (v) f.set(v.x, v.y + 0.8, v.z, f.w);
      f.w += ((v ? 1 : 0) - f.w) * Math.min(1, dt * 7);
    });
  }

  private updateFog(dt: number): void {
    const f = this.world.fog;
    const k = Math.min(1, dt * 7);
    for (let i = 0; i < VN * VN; i++) {
      const a = f ? (f[i] === 2 ? 1 : 0) : 1;
      const b = f ? (f[i] >= 1 ? 1 : 0) : 1;
      this.fowNow[i * 2] += (a - this.fowNow[i * 2]) * k;
      this.fowNow[i * 2 + 1] += (b - this.fowNow[i * 2 + 1]) * k;
      fowData[i * 4] = this.fowNow[i * 2] * 255;
      fowData[i * 4 + 1] = this.fowNow[i * 2 + 1] * 255;
    }
    this.fow.needsUpdate = true;
  }
  /** Skip the fade-in, used when a match starts or a replay seeks. */
  snapFog(): void {
    const f = this.world.fog;
    for (let i = 0; i < VN * VN; i++) { this.fowNow[i * 2] = f ? (f[i] === 2 ? 1 : 0) : 1; this.fowNow[i * 2 + 1] = f ? (f[i] ? 1 : 0) : 1; }
  }

  private updateZones(dt: number, showField: boolean): void {
    let key = showField ? 'f' : '';
    const list: View[] = [];
    for (const v of this.world.views.values()) if (v.def?.field && v.flags & FL.complete) { list.push(v); key += v.id + ','; }
    if (key !== this.zoneKey) {
      this.zoneKey = key;
      this.rootTarget.fill(0);
      this.fieldTarget.fill(0);
      for (const v of list) {
        const r = v.def!.field;
        const chorus = v.def!.faction === 'chorus';
        if (!chorus && !(showField && v.owner === this.world.me)) continue;
        for (let j = Math.max(0, Math.floor((v.z - r) / 2) - 1); j < Math.min(VN, (v.z + r) / 2 + 1); j++) for (let i = Math.max(0, Math.floor((v.x - r) / 2) - 1); i < Math.min(VN, (v.x + r) / 2 + 1); i++) {
          const d = Math.hypot(i * 2 + 1 - v.x, j * 2 + 1 - v.z);
          const c = Math.max(0, Math.min(1, (r - d) / 3 + 0.4));
          const k = j * VN + i;
          if (chorus) this.rootTarget[k] = Math.max(this.rootTarget[k], c);
          if (showField && v.owner === this.world.me) this.fieldTarget[k] = Math.max(this.fieldTarget[k], d < r ? 1 : 0);
        }
      }
    }
    const k = Math.min(1, dt * 1.2);
    for (let i = 0; i < VN * VN; i++) {
      this.rootNow[i] += (this.rootTarget[i] - this.rootNow[i]) * k;
      zoneData[i * 4] = this.rootNow[i] * 255;
      zoneData[i * 4 + 1] = this.fieldTarget[i] * 255;
    }
    zoneTexture.needsUpdate = true;
  }

  private readonly frustum = new THREE.Frustum();
  private readonly viewProj = new THREE.Matrix4();
  private readonly ball = new THREE.Sphere();

  private drawView(v: View, o: OverlayState, now: number): void {
    const fl = v.flags;
    const ghost = (fl & FL.ghost) !== 0;
    const d = v.def;
    const hover = d?.hover;
    const sel = o.selection.has(v.id);
    const hot = o.hover === v.id;
    let y = hover ? softGround(v.x, v.z) + 2.7 + Math.sin(now * 2 + v.id) * 0.18 : groundAt(v.x, v.z);
    if (!d && v.type === T_VENT && this.tapped(v)) return;
    v.y = y;
    // Generous radius: a shadow can enter the view before its owner does.
    this.ball.center.set(v.x, y + 1, v.z);
    this.ball.radius = 5 + (d ? d.radius : v.size);
    if (!this.frustum.intersectsSphere(this.ball)) return;
    const scale = (d ? MODEL_SCALE[d.id] ?? 1 : 1) * (v.type === T_ORE ? 0.62 + 0.38 * Math.min(1, v.amount / 900) : 1);
    let build = 1;
    let grow = 1;
    if (fl & FL.struct && !(fl & FL.complete)) {
      if (d?.faction === 'chorus') grow = 0.22 + 0.78 * Math.sqrt(v.progress);
      build = Math.max(0.02, v.progress);
    }
    const accelTilt = Math.max(-0.09, Math.min(0.12, v.recoil * -0.05 + v.move * 0.045));
    const bank = hover ? Math.max(-0.4, Math.min(0.4, (v.pf - v.tf) * 2)) : 0;
    const pop = d?.kind === 'unit' ? Math.min(1, 0.35 + (now - v.born) * 4) : 1;
    // Walkers bob with their stride.
    if (d?.kind === 'unit' && !hover) y += Math.abs(Math.sin(v.phase * 2.6)) * 0.05 * v.move * d.radius;
    Q.setFromEuler(EU.set(d?.kind === 'unit' ? accelTilt : 0, v.type === T_ORE ? v.id * 2.1 : d?.kind === 'structure' && d.id !== 'sentryarc' ? 0 : v.facing, bank, 'YXZ'));
    M.compose(V3.set(v.x, y, v.z), Q, S3.setScalar(scale * pop * grow));
    const b = this.batches.get(v.type);
    const aimRel = d?.kind === 'structure' && d.id !== 'sentryarc' ? v.aim : v.aim - v.facing;
    const windup = fl & FL.windup ? Math.min(1, v.wind + 0.2) : 0;
    b.add(M,
      [v.phase, v.move, aimRel, v.recoil],
      [windup, v.dep, build, 0],
      [ghost && v.owner < 0 ? -1 : v.owner, v.flash + (v.shieldHit * 0.2), (v.id % 97) / 97, d?.faction === 'chorus' ? 1 : 0],
      [v.mode, hot ? 0.8 : sel ? 0.25 : 0, b.height, ghost && d ? 1 : 0]);
    if (v.cargo > 0) {
      const flux = v.cargo >= 200;
      M.compose(V3.set(v.x - Math.sin(v.facing) * 0.42, y + (d?.faction === 'helix' ? 0.68 : 0.98), v.z - Math.cos(v.facing) * 0.42), Q, S3.setScalar(1.15));
      this.batches.get(flux ? X_LOAD_FLUX : X_LOAD_ORE).add(M, [0, 0, 0, 0], [0, 0, 1, 0], [-1, 0, 0, 0], [0, 0, 1, 0]);
    }
    if (ghost && !d) return;

    // ground marks
    const r = d ? (d.kind === 'structure' ? d.radius * 1.22 : d.radius * scale * 1.12 + 0.12) : v.size ? v.size * 0.62 : 0.8;
    const gy = (hover ? groundAt(v.x, v.z) : v.y) + 0.06;
    const c = this.teamColor(v.owner);
    const h = (d ? b.height * scale * grow : 2) + 0.35;
    if (d?.kind === 'unit') {
      if (hover || !this.opts.shadows) this.marks.add(MK.blob, v.x, gy, v.z, r * 1.2, r * 1.2, 0, 0, new THREE.Color(0, 0, 0), 0.8);
      this.marks.add(MK.ring, v.x, gy, v.z, r, r, 0, 0, c, sel ? 1 : 0.42);
    }
    if (sel) {
      this.marks.add(MK.ring, v.x, gy, v.z, r * 1.22, r * 1.22, 0, 0, v.owner === this.world.me ? this.good : v.owner < 0 ? this.white : this.bad, 0.95);
      const wr = d?.weapon ? d.weapon.range + (v.mode > 0.5 && d.id === 'bulwark' ? 3 : 0) + d.radius : 0;
      if (wr && o.selection.size <= 1) {
        if (d!.weapon!.cone) this.marks.add(MK.cone, v.x, gy, v.z, wr, wr, v.facing, d!.weapon!.cone, c, 0.35);
        else this.marks.add(MK.range, v.x, gy, v.z, wr, wr, 0, 0, this.white, 0.32);
        if (d!.weapon!.minRange) this.marks.add(MK.range, v.x, gy, v.z, d!.weapon!.minRange + d!.radius, d!.weapon!.minRange + d!.radius, 0, 0, this.bad, 0.4);
      }
    } else if (hot) this.marks.add(MK.dashed, v.x, gy, v.z, r * 1.22, r * 1.22, 0, 0, v.owner === this.world.me ? this.good : v.owner < 0 ? this.white : this.bad, 0.9);
    if (fl & FL.silenced) this.marks.add(MK.dashed, v.x, gy, v.z, r * 1.4, r * 1.4, 0, 0, new THREE.Color(0.8, 0.45, 1.4), 0.8);
    if (v.type === T_PYLON && v.progress > 0) this.marks.add(MK.arc, v.x, gy, v.z, 4.2, 4.2, 0, v.progress, this.white, 1);
    if (v.type === T_POD) this.marks.add(MK.range, v.x, gy, v.z, 1.5, 1.5, now * 0.5, 0, new THREE.Color(1, 0.85, 0.5), 0.8);
    if (v.type === T_SPIKE) this.marks.add(MK.range, v.x, gy, v.z, 10, 10, 0, 0, c, 0.35);

    // bars
    if (!d) { if (v.type === T_BARRIER && v.hp < v.maxHp && !ghost) this.bar(v, h + 1, v.hp / v.maxHp, 54, 0.5, 0.95, 0.9); return; }
    if (ghost) return;
    const f = v.hp / v.maxHp;
    const show = sel || hot || f < 0.995 || o.showAllBars || !(fl & FL.complete);
    if (!show) return;
    const dpr = this.gl.getPixelRatio();
    const wide = Math.round((d.kind === 'structure' ? 26 + d.radius * 14 : 20 + d.radius * 15) * dpr * (40 / this.rig.smooth.h) ** 0.5);
    const tall = Math.round((d.kind === 'structure' ? 6 : 5) * dpr);
    const own = v.owner === this.world.me;
    const col = own ? (f > 0.6 ? [0.32, 0.92, 0.5] : f > 0.3 ? [0.98, 0.78, 0.25] : [1, 0.36, 0.26]) : [c.r ** 0.4545, c.g ** 0.4545, c.b ** 0.4545];
    let up = Math.round(4 * dpr);
    const seg = Math.max(4, Math.round((wide - 2) / Math.max(1, Math.round(v.maxHp / (d.kind === 'structure' ? 250 : 40)))));
    this.bars.add(v.x, y + h, v.z, up, wide, tall, f, seg, col[0], col[1], col[2]);
    up += tall + 1;
    if (d.shield) { this.bars.add(v.x, y + h, v.z, up, wide, Math.round(4 * dpr), v.shield / d.shield, 0, 0.55, 0.85, 1); up += Math.round(5 * dpr); }
    if (d.energy && own) this.bars.add(v.x, y + h, v.z, -Math.round(1 * dpr), wide, Math.round(4 * dpr), v.energy / d.energy, 0, 0.85, 0.7, 1);
    if (!(fl & FL.complete)) this.bars.add(v.x, y + h, v.z, up, wide, Math.round(5 * dpr), v.progress, 0, 1, 0.82, 0.45);
  }

  private bar(v: View, h: number, f: number, w: number, r: number, g: number, b: number): void {
    const dpr = this.gl.getPixelRatio();
    this.bars.add(v.x, v.y + h, v.z, 4, Math.round(w * dpr), Math.round(5 * dpr), f, 0, r, g, b);
  }

  private tapped(vent: View): boolean {
    for (const v of this.world.views.values()) if (v.def?.tap && Math.abs(v.x - vent.x) < 1 && Math.abs(v.z - vent.z) < 1) return true;
    return false;
  }

  private drawCorpse(v: View, t: number): void {
    const d = v.def;
    const chorus = d?.faction === 'chorus';
    const fall = t * t;
    const scale = (d ? MODEL_SCALE[d.id] ?? 1 : 1) * (chorus ? 1 - fall * 0.35 : 1);
    const tip = d?.kind === 'unit' ? fall * (chorus ? 0.25 : 1.15) * (v.id % 2 ? 1 : -1) : 0;
    const y = v.y - (d?.kind === 'structure' ? fall * 1.8 : fall * (d?.hover ? 2.5 : 0.35));
    Q.setFromEuler(EU.set(d?.kind === 'unit' ? fall * 0.3 : 0, d?.kind === 'structure' && d.id !== 'sentryarc' ? 0 : v.facing, tip, 'YXZ'));
    M.compose(V3.set(v.x, y, v.z), Q, S3.setScalar(scale));
    const b = this.batches.get(v.type);
    b.add(M, [v.phase, 0, v.aim - v.facing, 0], [0, 0, 1, Math.max(0.01, t)], [v.owner, Math.max(0, 0.6 - t * 3), (v.id % 97) / 97, chorus ? 1 : 0], [v.mode, 0, b.height, 0]);
  }

  private drawZones(): void {
    const w = this.world;
    const z = w.zones;
    const now = w.now;
    for (let i = 0; i < w.zoneCount; i++) {
      const o = i * Z_STRIDE;
      const kind = Z_KINDS[z[o + Z.kind]];
      const x = z[o + Z.x];
      const y = z[o + Z.z];
      const r = z[o + Z.r];
      const gy = groundAt(x, y) + 0.05;
      const team = this.teamColor(z[o + Z.owner]);
      const left = z[o + Z.end] - now;
      if (kind === 'eruption') this.marks.add(MK.telegraph, x, gy, y, r, r, 0, Math.min(1, (now - z[o + Z.born]) / Math.max(1, z[o + Z.active] - z[o + Z.born])), team, 0.95);
      else if (kind === 'silence') this.marks.add(MK.hush, x, gy, y, r, r, 0, now >= z[o + Z.active] ? 1 : (now - z[o + Z.born]) / ticks(1), team.clone().lerp(new THREE.Color(0.7, 0.35, 1.3), 0.5), Math.min(1, left / 8));
      else this.marks.add(MK.mend, x, gy, y, r, r, 0, 0, new THREE.Color(0.35, 1.15, 0.55), Math.min(1, left / 10));
    }
    for (const s of w.shots.values()) if (s.kind === 2) this.marks.add(MK.telegraph, s.gx, groundAt(s.gx, s.gz) + 0.05, s.gz, 2.4, 2.4, 0, s.progress, this.teamColor(s.owner), 0.85);
  }

  private line(x0: number, z0: number, x1: number, z1: number, w: number, c: THREE.Color, a: number, dash: boolean): void {
    // Split long lines so each piece can sit on the ground it crosses.
    const l = Math.hypot(x1 - x0, z1 - z0);
    const n = Math.min(60, Math.max(1, Math.ceil(l / 1.8)));
    const rot = Math.atan2(x1 - x0, z1 - z0);
    for (let i = 0; i < n; i++) {
      const t = (i + 0.5) / n;
      const x = x0 + (x1 - x0) * t;
      const z = z0 + (z1 - z0) * t;
      this.marks.add(MK.line, x, groundAt(x, z) + 0.08, z, w, l / n / 2, rot, dash ? 1 : 0, c, a);
    }
  }

  private drawOverlay(o: OverlayState): void {
    const w = this.world;
    const amber = new THREE.Color('#ffd27a');
    // orders of the selected units
    let shown = 0;
    // A crowd gets one line per shared destination instead of a curtain of them.
    const crowd = new Map<string, { n: number; x: number; z: number; tx: number; tz: number; c: THREE.Color }>();
    if (o.selection.size > 8) for (const id of o.selection) {
      const v = w.views.get(id);
      const q = w.orders[id]?.[0];
      if (!v || !q || q.k === 'gather' || q.k === 'return' || q.k === 'hold') continue;
      const key = `${q.k}${Math.round(q.x / 14)},${Math.round(q.z / 14)}`;
      const t = crowd.get(key) ?? { n: 0, x: 0, z: 0, tx: 0, tz: 0, c: q.k === 'attack' || q.k === 'amove' ? this.bad : this.good };
      t.n++; t.x += v.x; t.z += v.z; t.tx += q.x; t.tz += q.z;
      crowd.set(key, t);
    }
    for (const t of crowd.values()) {
      this.line(t.x / t.n, t.z / t.n, t.tx / t.n, t.tz / t.n, 0.09, t.c, 0.55, false);
      this.marks.add(MK.ping, t.tx / t.n, groundAt(t.tx / t.n, t.tz / t.n) + 0.07, t.tz / t.n, 1.2, 1.2, 0, 0.2, t.c, 0.8);
    }
    for (const id of crowd.size ? [] : o.selection) {
      const v = w.views.get(id);
      const list = w.orders[id];
      if (!v || !list || shown++ > 24) continue;
      let x = v.x;
      let z = v.z;
      for (const q of list) {
        if (q.k === 'gather' || q.k === 'return' || q.k === 'hold') break;
        const c = q.k === 'attack' || q.k === 'amove' ? this.bad : q.k === 'build' || q.k === 'assist' || q.k === 'repair' || q.k === 'cast' ? amber : this.good;
        this.line(x, z, q.x, q.z, 0.07, c, 0.5, false);
        this.marks.add(MK.fill, q.x, groundAt(q.x, q.z) + 0.07, q.z, 0.34, 0.34, 0, 0, c, 0.85);
        x = q.x;
        z = q.z;
      }
    }
    // rally lines
    for (const s of w.hud?.structures ?? []) {
      if (!s.rally || !o.selection.has(s.id)) continue;
      const v = w.views.get(s.id);
      if (!v) continue;
      this.line(v.x, v.z, s.rally.x, s.rally.z, 0.1, amber, 0.8, true);
      this.marks.add(MK.ping, s.rally.x, groundAt(s.rally.x, s.rally.z) + 0.07, s.rally.z, 1.1, 1.1, 0.785, 0.15 + 0.08 * Math.sin(shared.uTime.value * 4), amber, 0.9);
    }
    for (const p of o.pings) this.marks.add(MK.ping, p.x, groundAt(p.x, p.z) + 0.08, p.z, 1.5, 1.5, 0, p.t, new THREE.Color(p.color), 1);

    if (o.placement) {
      const { def: d, x, z, ok, facing } = o.placement;
      const c = ok ? this.good : this.bad;
      const y = groundAt(x, z) + 0.08;
      this.marks.add(MK.square, x, y, z, d.size / 2, d.size / 2, 0, 0, c, 0.95);
      if (d.field) this.marks.add(MK.range, x, y, z, d.field, d.field, 0, 0, this.white, 0.6);
      if (d.weapon) { const r = d.weapon.range + d.radius; if (d.weapon.cone) this.marks.add(MK.cone, x, y, z, r, r, facing, d.weapon.cone, c, 0.8); else this.marks.add(MK.range, x, y, z, r, r, 0, 0, c, 0.8); }
      M.compose(V3.set(x, y, z), Q.setFromAxisAngle(UP, d.weapon?.cone ? facing : 0), S3.setScalar(1));
      const b = this.batches.get(d.idx);
      this.batches.get(d.idx).add(M, [0, 0, 0, 0], [0, 0, 1, 0], [w.me, ok ? 0.12 : 0, 0.3, d.faction === 'chorus' ? 1 : 0], [0, ok ? 1 : 0, b.height, ok ? 0 : 1]);
      b.end();
    }
    if (o.targeting) {
      const t = o.targeting;
      const c = t.ok ? new THREE.Color(t.color) : this.bad;
      for (const id of t.casters.slice(0, 12)) { const v = w.views.get(id); if (v && t.range) this.marks.add(MK.range, v.x, v.y + 0.07, v.z, t.range, t.range, 0, 0, this.white, 0.5); }
      this.marks.add(MK.fill, t.x, groundAt(t.x, t.z) + 0.08, t.z, Math.max(0.6, t.radius), Math.max(0.6, t.radius), 0, 0, c, 0.9);
    }
  }

  // ── picking ────────────────────────────────────────────────────────────

  private readonly ray = new THREE.Raycaster();
  private readonly ndc = new THREE.Vector2();
  /** World point under a CSS pixel, by marching the cached heightfield. */
  ground(cssX: number, cssY: number): { x: number; z: number } {
    const w = this.canvas.clientWidth;
    const h = this.canvas.clientHeight;
    this.ndc.set((cssX / w) * 2 - 1, -(cssY / h) * 2 + 1);
    this.ray.setFromCamera(this.ndc, this.rig.cam);
    const { origin: a, direction: d } = this.ray.ray;
    let t = (12 - a.y) / d.y;
    for (let i = 0; i < 400; i++) {
      const x = a.x + d.x * t;
      const z = a.z + d.z * t;
      const y = a.y + d.y * t;
      const g = Math.max(-1.5, groundAt(Math.max(0, Math.min(MAP - 0.1, x)), Math.max(0, Math.min(MAP - 0.1, z))));
      if (y <= g + 0.02) break;
      t += Math.max(0.05, (y - g) * 0.45);
    }
    return { x: Math.max(1, Math.min(MAP - 1, a.x + d.x * t)), z: Math.max(1, Math.min(MAP - 1, a.z + d.z * t)) };
  }

  /** Projects a view to CSS pixels: center and approximate radius. */
  project(v: View): { x: number; y: number; r: number; on: boolean } {
    const b = v.def ? v.def.radius : v.size / 2 || 0.7;
    const h = v.def?.kind === 'structure' ? b * 0.7 : v.def ? b : 0.5;
    V3.set(v.x, (v.y || groundAt(v.x, v.z)) + h, v.z).project(this.rig.cam);
    const w = this.canvas.clientWidth;
    const hh = this.canvas.clientHeight;
    const dist = this.rig.cam.position.distanceTo(S3.set(v.x, v.y, v.z));
    const px = hh / (2 * Math.tan((this.rig.cam.fov * Math.PI) / 360)) / dist;
    return { x: (V3.x * 0.5 + 0.5) * w, y: (-V3.y * 0.5 + 0.5) * hh, r: b * 1.15 * px, on: V3.z < 1 && Math.abs(V3.x) < 1.05 && Math.abs(V3.y) < 1.05 };
  }

  /** Four ground points of the current view, for the minimap frustum. */
  viewCorners(): { x: number; z: number }[] {
    const w = this.canvas.clientWidth;
    const h = this.canvas.clientHeight;
    return [[0, 0], [w, 0], [w, h], [0, h]].map(([x, y]) => {
      this.ndc.set((x / w) * 2 - 1, -(y / h) * 2 + 1);
      this.ray.setFromCamera(this.ndc, this.rig.cam);
      const { origin: a, direction: d } = this.ray.ray;
      const t = (this.rig.smooth.y - a.y) / d.y;
      return { x: a.x + d.x * t, z: a.z + d.z * t };
    });
  }

  // ── icons ──────────────────────────────────────────────────────────────

  /** Renders every model once with the game's own materials and returns PNG data URLs. */
  renderIcons(types: number[], size = 112): Map<number, string> {
    const out = new Map<number, string>();
    const scene = new THREE.Scene();
    scene.environment = this.scene.environment;
    scene.add(new THREE.HemisphereLight('#c4d8ea', '#33454a', 1.5));
    const key = new THREE.DirectionalLight('#fff0da', 3.6);
    key.position.set(-3, 5, 5);
    const rim = new THREE.DirectionalLight('#7fd0ff', 1.6);
    rim.position.set(4, 3, -5);
    scene.add(key, rim);
    const cam = new THREE.PerspectiveCamera(26, 1, 0.1, 100);
    const rt = new THREE.WebGLRenderTarget(size * 2, size * 2, { samples: 4 });
    rt.texture.colorSpace = THREE.SRGBColorSpace;
    const px = new Uint8Array(size * size * 16);
    const cv = document.createElement('canvas');
    cv.width = cv.height = size * 2;
    const ctx = cv.getContext('2d')!;
    const small = document.createElement('canvas');
    small.width = small.height = size;
    const sctx = small.getContext('2d')!;
    const fowOn = shared.uFowOn.value;
    shared.uFowOn.value = 0;
    const oldA = shared.uTeamA.value.clone();
    shared.uTeamA.value.copy(this.teamColor(this.world.me));
    const set = new BatchSet(scene);
    for (const t of types) {
      set.begin();
      const g = modelFor(t);
      const bs = g.boundingSphere!;
      const bb = g.boundingBox!;
      const chorus = DEFS[t]?.faction === 'chorus';
      set.get(t).add(M.makeRotationY(0.62), [0.4, 0, 0, 0], [0, 0, 1, 0], [DEFS[t] ? 0 : -1, 0, 0.3, chorus ? 1 : 0], [0, 0, 1, 0]);
      set.end();
      const r = Math.min(bs.radius, Math.max(bb.max.x - bb.min.x, bb.max.y - bb.min.y, (bb.max.z - bb.min.z) * 0.9) * 0.66);
      const cy = (bb.max.y + Math.max(0, bb.min.y)) / 2;
      const dist = (r / Math.tan((13 * Math.PI) / 180)) * 1.1;
      cam.position.set(0, cy + dist * 0.42, dist * 0.9);
      cam.lookAt(0, cy, 0);
      this.gl.setRenderTarget(rt);
      this.gl.setClearColor(0x000000, 0);
      this.gl.clear();
      this.gl.render(scene, cam);
      this.gl.readRenderTargetPixels(rt, 0, 0, size * 2, size * 2, px);
      const img = ctx.createImageData(size * 2, size * 2);
      for (let y = 0; y < size * 2; y++) for (let x = 0; x < size * 2; x++) {
        const a = ((size * 2 - 1 - y) * size * 2 + x) * 4;
        const b = (y * size * 2 + x) * 4;
        // The target holds linear light; apply a simple filmic curve and gamma for the UI.
        for (let c = 0; c < 3; c++) { const l = px[a + c] / 255; img.data[b + c] = Math.min(255, Math.pow(l, 0.86) * 275); }
        img.data[b + 3] = px[a + 3];
      }
      ctx.putImageData(img, 0, 0);
      sctx.clearRect(0, 0, size, size);
      sctx.imageSmoothingQuality = 'high';
      sctx.drawImage(cv, 0, 0, size, size);
      out.set(t, small.toDataURL('image/png'));
    }
    this.gl.setRenderTarget(null);
    shared.uFowOn.value = fowOn;
    shared.uTeamA.value.copy(oldA);
    rt.dispose();
    return out;
  }

  // ── debug overlay ──────────────────────────────────────────────────────

  /** 0 off, 1 surfaces and occupancy, 2 fog grid. Developer builds and ?debug only. */
  setDebug(mode: number): void {
    terrainDebug.uDebug.value = mode ? 1 : 0;
    if (!mode) return;
    const data = new Uint8Array(MAP * MAP * 4);
    const f = this.world.fog;
    for (let j = 0; j < MAP; j++) for (let i = 0; i < MAP; i++) {
      const k = j * MAP + i;
      const g = map.flags[k];
      let c = [40, 200, 90, 70];
      if (g & F_CHASM) c = [150, 60, 230, 120];
      else if (g & 1) c = [230, 50, 40, 130];
      else if (g & F_BRIDGE) c = [60, 200, 230, 120];
      else if (g & F_RAMP) c = [240, 200, 60, 120];
      else if (g & F_BRUSH) c = [20, 110, 90, 170];
      if (mode === 2) { const q = f ? f[(j >> 1) * VN + (i >> 1)] : 2; c = q === 2 ? [60, 220, 120, 60] : q === 1 ? [230, 190, 60, 90] : [220, 50, 50, 110]; }
      data.set(c, k * 4);
    }
    for (const v of this.world.views.values()) if (v.size && mode === 1) for (let j = 0; j < v.size; j++) for (let i = 0; i < v.size; i++) {
      const k = (Math.round(v.z - v.size / 2) + j) * MAP + Math.round(v.x - v.size / 2) + i;
      if (k >= 0 && k < MAP * MAP) data.set([255, 120, 30, 170], k * 4);
    }
    const t = new THREE.DataTexture(data, MAP, MAP, THREE.RGBAFormat);
    t.needsUpdate = true;
    terrainDebug.uDebugTex.value?.dispose();
    terrainDebug.uDebugTex.value = t;
  }
}

export { entityMaterial };
