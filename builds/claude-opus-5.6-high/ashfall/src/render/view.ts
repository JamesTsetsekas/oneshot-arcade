import { Engine } from '@babylonjs/core/Engines/engine';
import { Scene } from '@babylonjs/core/scene';
import { TargetCamera } from '@babylonjs/core/Cameras/targetCamera';
import { DirectionalLight } from '@babylonjs/core/Lights/directionalLight';
import { ShadowGenerator } from '@babylonjs/core/Lights/Shadows/shadowGenerator';
import '@babylonjs/core/Lights/Shadows/shadowGeneratorSceneComponent';
import '@babylonjs/core/Rendering/depthRendererSceneComponent';
import { Color3, Color4 } from '@babylonjs/core/Maths/math.color';
import { Matrix, Vector3, Vector4 } from '@babylonjs/core/Maths/math.vector';
import { Viewport } from '@babylonjs/core/Maths/math.viewport';
import { RenderTargetTexture } from '@babylonjs/core/Materials/Textures/renderTargetTexture';
import { RawTexture } from '@babylonjs/core/Materials/Textures/rawTexture';
import { DefaultRenderingPipeline } from '@babylonjs/core/PostProcesses/RenderPipeline/Pipelines/defaultRenderingPipeline';
import '@babylonjs/core/PostProcesses/RenderPipeline/postProcessRenderPipelineManagerSceneComponent';
import { ImageProcessingConfiguration } from '@babylonjs/core/Materials/imageProcessingConfiguration';
import type { Mesh } from '@babylonjs/core/Meshes/mesh';
import type { ShaderMaterial } from '@babylonjs/core/Materials/shaderMaterial';
import { clamp, lerp } from '../core/math';
import type { SimEvent } from '../core/events';
import type { World } from '../sim/world';
import type { Settings } from '../app/settings';
import { MAX_LIGHTS, makeAsh, makeNoise } from './shader';
import { ActorView, NpcView, enemyModel, heroModel } from './actors';
import { Effects, HUE, setColorblind } from './effects';
import { ZoneView } from './zone';

const PITCH = (38 * Math.PI) / 180, FOV = (42 * Math.PI) / 180;
export interface Quality { scale: number; shadow: number; particles: number; lights: number; bloom: boolean; fxaa: boolean }
export const QUALITY: Record<Settings['quality'], Quality> = { low: { scale: 0.7, shadow: 0, particles: 0.35, lights: 6, bloom: false, fxaa: false }, medium: { scale: 0.85, shadow: 1024, particles: 0.65, lights: 9, bloom: true, fxaa: true }, high: { scale: 1, shadow: 2048, particles: 1, lights: 12, bloom: true, fxaa: true }, ultra: { scale: 1.5, shadow: 4096, particles: 1, lights: 12, bloom: true, fxaa: true } };

/** The only owner of Babylon objects. Reads the simulation once per frame and draws it. */
export class View {
  engine: Engine; scene: Scene; cam: TargetCamera; fx: Effects; zone: ZoneView | null = null; world: World | null = null; hero: ActorView | null = null; actors = new Map<number, ActorView>(); npcs: NpcView[] = [];
  sun: DirectionalLight; shadow: ShadowGenerator | null = null; private mats: Record<'skin' | 'solid' | 'prop' | 'sway' | 'ground', ShaderMaterial>; private pipe: DefaultRenderingPipeline; private white: RawTexture; private casterSet = new Set<Mesh>();
  focus = new Vector3(0, 0, 0); zoom = 18; zoomWant = 18; orbit = 0; orbitWant = 0; private shakeT = 0; private shakeA = 0; private ant = { x: 0, z: 0 }; time = 0; hover = 0; hoverObj: string | null = null; private gear = ''; res = 1; private resT = 0; private frameAvg = 16; dt = 0; private snap = true; menu = false; private lp = new Float32Array(MAX_LIGHTS * 4); private lc = new Float32Array(MAX_LIGHTS * 4); private hurt = 0; settings: Settings; lost = false; private vpM = Matrix.Identity(); private inv = Matrix.Identity(); private portrait = 0;
  constructor(public canvas: HTMLCanvasElement, settings: Settings) {
    this.settings = settings; this.engine = new Engine(canvas, false, { preserveDrawingBuffer: false, stencil: false, powerPreference: 'high-performance', audioEngine: false, doNotHandleContextLost: false, adaptToDeviceRatio: false } as never);
    if (this.engine.webGLVersion < 2) throw new Error('webgl2'); this.engine.enableOfflineSupport = false;
    const s = (this.scene = new Scene(this.engine, { useGeometryUniqueIdsMap: true, useMaterialMeshMap: true, useClonedMeshMap: true })); s.clearColor = new Color4(0.01, 0.01, 0.015, 1); s.autoClear = true; s.skipPointerMovePicking = true; s.detachControl(); s.setRenderingAutoClearDepthStencil(1, false); s.fogEnabled = false; s.lightsEnabled = true; s.skipFrustumClipping = false;
    this.cam = new TargetCamera('cam', new Vector3(0, 10, -10), s); this.cam.fov = FOV; this.cam.minZ = 1; this.cam.maxZ = 120;
    this.sun = new DirectionalLight('moon', new Vector3(0.5, -0.7, -0.4), s); this.sun.autoUpdateExtends = false; this.sun.autoCalcShadowZBounds = false; this.sun.shadowMinZ = 1; this.sun.shadowMaxZ = 90; this.sun.orthoLeft = -24; this.sun.orthoRight = 24; this.sun.orthoTop = 24; this.sun.orthoBottom = -24;
    const noise = makeNoise(s); this.white = RawTexture.CreateRGBATexture(new Uint8Array([255, 255, 255, 255]), 1, 1, s, false);
    this.mats = { skin: makeAsh(s, 'skin'), solid: makeAsh(s, 'static'), prop: makeAsh(s, 'static', { cutout: true }), sway: makeAsh(s, 'static', { cutout: true, sway: true }), ground: makeAsh(s, 'ground') };
    for (const m of Object.values(this.mats)) { m.setTexture('noiseTex', noise); m.setTexture('aoTex', this.white); m.setTexture('seenTex', this.white); m.setTexture('shadowTex', this.white); }
    this.fx = new Effects(s, noise, this.mats.prop);
    const p = (this.pipe = new DefaultRenderingPipeline('post', true, s, [this.cam])); p.samples = 1; p.bloomEnabled = true; p.bloomThreshold = 0.72; p.bloomWeight = 0.42; p.bloomKernel = 56; p.bloomScale = 0.5; p.fxaaEnabled = true; p.imageProcessingEnabled = true;
    const ip = p.imageProcessing; ip.toneMappingEnabled = true; ip.toneMappingType = ImageProcessingConfiguration.TONEMAPPING_ACES; ip.exposure = 1.5; ip.contrast = 1.18; ip.vignetteEnabled = true; ip.vignetteWeight = 2.2; ip.vignetteColor = new Color4(0, 0, 0.01, 0); ip.vignetteBlendMode = ImageProcessingConfiguration.VIGNETTEMODE_MULTIPLY; ip.vignetteStretch = 0.4;
    this.apply(settings); canvas.addEventListener('webglcontextlost', () => { this.lost = true; }); canvas.addEventListener('webglcontextrestored', () => { this.lost = false; });
  }
  get q() { return QUALITY[this.settings.quality]; }
  apply(st: Settings) {
    this.settings = st; const q = this.q; setColorblind(st.colorblind); this.fx.gore = st.gore; this.fx.flashes = st.flashes; this.fx.m.pattern = st.colorblind; this.fx.p.budget = q.particles * st.particles; this.pipe.bloomEnabled = q.bloom; this.pipe.fxaaEnabled = q.fxaa; this.res = 1; this.setScale();
    const want = st.shadows ? q.shadow : 0; if ((this.shadow?.mapSize ?? 0) !== want) { this.shadow?.dispose(); this.shadow = null; for (const m of Object.values(this.mats)) m.setTexture('shadowTex', this.white); if (want) { const g = (this.shadow = new ShadowGenerator(want, this.sun, true)); g.filter = ShadowGenerator.FILTER_NONE; g.bias = 0; g.normalBias = 0; const map = g.getShadowMap()!; map.renderList = [...this.casterSet]; map.refreshRate = RenderTargetTexture.REFRESHRATE_RENDER_ONEVERYFRAME; } }
  }
  private setScale() { const dpr = Math.min(window.devicePixelRatio || 1, this.settings.quality === 'ultra' ? 2 : 1.25); this.engine.setHardwareScalingLevel(1 / (dpr * Math.min(this.q.scale, 1.5) * this.res)); }
  resize() { this.setScale(); this.engine.resize(); }
  private casters = { add: (m: Mesh) => { this.casterSet.add(m); this.shadow?.getShadowMap()?.renderList?.push(m); }, remove: (m: Mesh) => { if (!this.casterSet.delete(m)) return; const l = this.shadow?.getShadowMap()?.renderList; if (l) { const i = l.indexOf(m); if (i >= 0) l.splice(i, 1); } } };

  /* ---------- zones ---------- */
  setWorld(w: World) {
    for (const v of this.actors.values()) v.dispose(); this.actors.clear(); for (const n of this.npcs) n.dispose(); this.npcs = []; this.hero?.dispose(); this.hero = null; this.gear = ''; this.zone?.dispose(); this.fx.clear();
    this.world = w; this.zone = new ZoneView(this.scene, w, this.mats, this.casters); for (const o of w.objects) if (o.plan.type === 'npc') this.npcs.push(new NpcView(o, this.scene, this.mats.skin, this.casters));
    for (const m of Object.values(this.mats)) { m.setTexture('aoTex', this.zone.ao); m.setTexture('seenTex', this.zone.seen); m.setVector4('zone', new Vector4(1 / w.plan.w, 1 / w.plan.h, w.plan.theme === 'archive' ? 1 : 0, 0)); }
    const f = this.zone.mood.fog, dk = this.zone.dungeon ? 0.35 : 1; this.scene.clearColor = new Color4(f[0] * dk, f[1] * dk, f[2] * dk, 1); this.snap = true; this.shakeA = 0;
  }
  private rebuildHero(w: World) { const e = w.char.equipment, k = `${w.char.cls}|${w.char.body}|` + Object.entries(e).map(([s, i]) => (i ? `${s}:${i.base}:${i.rarity}:${i.relic ?? ''}` : '')).join(','); if (k === this.gear) return; this.gear = k; const o = this.hero, p = w.player; const h = new ActorView(heroModel(w.char), this.scene, this.mats.skin, p.x, p.z, p.a, this.casters, true); if (o) { h.phase = o.phase; h.move = o.move; h.t = o.t; o.dispose(); } this.hero = h; }
  shake(a: number) { if (this.settings.reducedMotion) return; this.shakeA = Math.min(1, Math.max(this.shakeA, a * this.settings.shake)); this.shakeT = 0; }

  /* ---------- frame ---------- */
  frame(dt: number, alpha: number, events: SimEvent[], cursor: { x: number; z: number } | null) {
    const w = this.world, z = this.zone; if (!w || !z || this.lost) return; this.dt = dt; this.time += dt; this.rebuildHero(w); const p = w.player, hero = this.hero!;
    for (const e of events) this.react(e, w);
    hero.update(dt, alpha, w, p, { hover: false, visible: 1, veil: !w.visible }); this.trail(hero, p.id, w.hasBuff('furnace') ? [1, 0.4, 0.1] : [0.85, 0.8, 0.7]);
    // enemies
    const live = new Set<number>(); for (const a of w.actors) {
      const d = Math.max(Math.abs(a.x - p.x), Math.abs(a.z - p.z)); let v = this.actors.get(a.id); if (d > 27 && !a.boss) { if (v) { v.dispose(); this.actors.delete(a.id); } continue; } if (a.dead && !v && a.deadT > 2) continue;
      live.add(a.id); if (!v) { v = new ActorView(enemyModel(a.def!.model), this.scene, this.mats.skin, a.x, a.z, a.a, this.casters); this.actors.set(a.id, v); }
      const seen = w.plan.theme !== 'archive' || a.alert || a.boss || w.explored[Math.floor(a.z) * w.plan.w + Math.floor(a.x)] ? 1 : 0; v.seen = lerp(v.seen, seen, 1 - Math.exp(-dt * 6)); v.update(dt, alpha, w, a, { hover: this.hover === a.id, visible: v.seen, veil: false });
      if (a.action?.attack && a.action.attack.shape !== 'projectile') this.trail(v, a.id, [1, 0.35, 0.12]);
    }
    for (const [id, v] of this.actors) if (!live.has(id)) { v.dispose(); this.actors.delete(id); }
    for (const n of this.npcs) n.update(dt, p.x, p.z, this.hoverObj === n.obj.id);
    z.update(dt, this.time, p.x, p.z); for (const v of z.objs.values()) if (!['spikes', 'brazier'].includes(v.key)) { const h = v.obj.id === this.hoverObj; v.fx.r = 0.5; v.fx.g = 0.8; v.fx.b = 0.7; v.fx.a = h ? 0.1 : 0; }
    const self = this; function* shadows() { yield { x: hero.x, z: hero.z, r: p.radius, dead: p.dead, hero: true, hide: false }; for (const a of w!.actors) { const v = self.actors.get(a.id); if (v) yield { x: v.x, z: v.z, r: a.radius * a.scale, dead: a.dead, hero: false, hide: (a.dead && v.fx.dissolve > 0.3) || a.state === 'burrow' || v.seen < 0.5 }; } for (const n of self.npcs) if (n.obj.state !== 'broken') yield { x: n.obj.x, z: n.obj.z, r: 0.4, dead: false, hero: false, hide: false }; }
    this.camera(dt, w, hero, cursor); this.fx.drawArcs(0); this.fx.frame(w, dt, alpha, shadows(), this.settings.quality === 'low'); this.fx.drawArcs(dt); this.fx.p.flush();
    if (this.hover) { const a = w.byId.get(this.hover); void a; }
    this.uniforms(w, z, hero); this.scene.render(); this.adapt(dt);
  }
  private trail(v: ActorView, id: number, c: [number, number, number]) { if (v.swingLive && v.tipA && v.tipB) this.fx.trails.push(id, v.tipA, v.tipB, c); }
  private camera(dt: number, w: World, hero: ActorView, cur: { x: number; z: number } | null) {
    const boss = w.bossActive && !w.bossActive.dead ? w.bossActive : null; const min = boss ? 16 : 13; this.zoomWant = clamp(this.zoomWant, 13, 24); let want = Math.max(this.zoomWant, min); let tx = hero.x, tz = hero.z;
    if (boss) { const dx = boss.x - hero.x, dz = boss.z - hero.z, l = Math.hypot(dx, dz); const k = Math.min(0.28, 2.6 / Math.max(1, l)); tx += dx * k; tz += dz * k; want = Math.max(want, clamp(14 + l * 0.62, 16, 22)); if (boss.boss!.intro > 0) { tx = lerp(tx, boss.x, 0.55); tz = lerp(tz, boss.z, 0.55); } }
    else if (cur && !this.settings.reducedMotion && !w.player.dead) { const dx = cur.x - hero.x, dz = cur.z - hero.z, l = Math.hypot(dx, dz) || 1, k = Math.min(1.2, l * 0.14); this.ant.x = lerp(this.ant.x, (dx / l) * k, 1 - Math.exp(-dt * 3)); this.ant.z = lerp(this.ant.z, (dz / l) * k, 1 - Math.exp(-dt * 3)); tx += this.ant.x; tz += this.ant.z; }
    const f = this.snap ? 1 : 1 - Math.exp(-dt / 0.07); this.focus.x = lerp(this.focus.x, tx, f); this.focus.z = lerp(this.focus.z, tz, f); this.zoom = this.snap ? want : lerp(this.zoom, want, 1 - Math.exp(-dt / 0.12)); this.orbit = lerp(this.orbit, this.orbitWant, 1 - Math.exp(-dt / 0.1)); this.snap = false;
    this.shakeT += dt; this.shakeA = Math.max(0, this.shakeA - dt * 2.8); const s = this.shakeA * this.shakeA * 0.42, sx = Math.sin(this.time * 71) * s, sy = Math.sin(this.time * 93 + 1) * s; this.aim(sx, sy);
  }
  /** Picking uses the steady camera: shake must never move what the cursor points at. */
  private aim(sx: number, sy: number) { this.place(0, 0); this.vpM.invertToRef(this.inv); if (sx || sy) this.place(sx, sy); }
  private place(sx: number, sy: number) {
    const yaw = Math.PI / 4 + this.orbit, d = this.zoom, h = Math.sin(PITCH) * d, g = Math.cos(PITCH) * d; const ty = this.portrait ? 1.0 : 0.6; this.cam.position.set(this.focus.x - Math.sin(yaw) * g + Math.cos(yaw) * sx, h + ty + sy, this.focus.z - Math.cos(yaw) * g - Math.sin(yaw) * sx); this.cam.setTarget(new Vector3(this.focus.x + Math.cos(yaw) * sx, ty + sy, this.focus.z - Math.sin(yaw) * sx));
    this.cam.getViewMatrix(true).multiplyToRef(this.cam.getProjectionMatrix(true), this.vpM);
  }
  private uniforms(w: World, z: ZoneView, hero: ActorView) {
    const m = z.mood, dir = new Vector3(...m.moonDir).normalize(); this.sun.direction = dir.scale(-1); const texel = 48 / Math.max(512, this.q.shadow || 512); const fx = Math.round(this.focus.x / texel) * texel, fz = Math.round(this.focus.z / texel) * texel; this.sun.position = new Vector3(fx, 0, fz).add(dir.scale(45)); 
    let lm = Matrix.Identity(); if (this.shadow) { lm = this.shadow.getTransformMatrix(); }
    // choose the lights that matter: nearest zone lights, then transient ones by power
    const cand: { s: number; x: number; y: number; z: number; r: number; c: readonly number[]; p: number }[] = []; const F = this.focus;
    for (const l of w.plan.lights) { const d = Math.hypot(l.x - F.x, l.z - F.z); if (d > 22 + l.radius) continue; if (w.plan.theme === 'archive' && !w.explored[clamp(Math.floor(l.z), 0, w.plan.h - 1) * w.plan.w + clamp(Math.floor(l.x), 0, w.plan.w - 1)] && d > 9) continue; const fl = l.flicker ? 1 - l.flicker * (0.35 + 0.35 * Math.sin(this.time * 9 + l.x * 3) * Math.sin(this.time * 13.7 + l.z)) : 1; cand.push({ s: d - l.radius * 0.5, x: l.x, y: l.y + 0.35, z: l.z, r: l.radius * 1.15, c: [l.r, l.g, l.b], p: l.power * 1.5 * fl }); }
    for (const l of this.fx.lights) { const k = 1 - l.t / l.life; cand.push({ s: -4 - l.power, x: l.x, y: l.y, z: l.z, r: l.radius, c: l.c, p: l.power * k * k }); }
    for (const q of w.projectiles) if (cand.length < 40 && !(q.friendly && q.look !== 'ghost')) cand.push({ s: 4, x: q.x, y: 1, z: q.z, r: 4, c: q.friendly ? HUE.soul : q.type === 'blight' ? HUE.blight : q.type === 'frost' ? HUE.frost : HUE.ember, p: 0.9 }); for (const q of w.pools) if (q.t > 0 && !q.look.startsWith('quad')) cand.push({ s: 3, x: q.x, y: 0.6, z: q.z, r: q.r + 2.5, c: q.type === 'ember' ? HUE.ember : q.friendly ? [0.3, 0.8, 0.2] : HUE.blight, p: 0.7 }); for (const q of w.standards) cand.push({ s: -6, x: q.x, y: 2, z: q.z, r: 8, c: HUE.gold, p: 1.5 });
    if (w.bossActive && !w.bossActive.dead) cand.push({ s: -8, x: w.bossActive.x, y: w.bossActive.def!.id === 'engine' ? 3.1 : 1.6, z: w.bossActive.z, r: 13, c: w.bossActive.untargetable ? HUE.frost : HUE.ember, p: 1.7 });
    cand.sort((a, b) => a.s - b.s); const n = Math.min(this.q.lights, cand.length + 1); const furn = w.hasBuff('furnace'); this.lp.set([hero.x, 1.9, hero.z, furn ? 11 : 9.5], 0); const hc = furn ? [1, 0.45, 0.15] : [1, 0.76, 0.52], hp = m.lamp * (furn ? 1.5 : 0.62); this.lc.set([hc[0]! * hp, hc[1]! * hp, hc[2]! * hp, 0], 0);
    for (let i = 1; i < n; i++) { const c = cand[i - 1]!; this.lp.set([c.x, c.y, c.z, c.r], i * 4); this.lc.set([c.c[0]! * c.p, c.c[1]! * c.p, c.c[2]! * c.p, 0], i * 4); }
    const zf = (this.zoom - 18) * 0.8, eye = this.cam.position, focus = new Vector4(hero.x, 0, hero.z, 0), fogP = new Vector4(m.near + zf, m.far + zf, m.mistAmt, 0), low = clamp(1 - (w.player.hp / Math.max(1, w.d.maxHp)) * 2.4, 0, 1);
    for (const [k, q] of Object.entries(this.mats)) {
      q.setMatrix('viewProjection', this.vpM); q.setMatrix('lightMatrix', lm); q.setFloat('time', this.time % 1000); q.setVector3('eye', eye); q.setVector3('moonDir', dir); q.setVector3('moonCol', new Vector3(...m.moon)); q.setVector3('skyCol', new Vector3(...m.sky)); q.setVector3('gndCol', new Vector3(...m.gnd)); q.setVector3('fogCol', new Vector3(...m.fog)); q.setVector3('mistCol', new Vector3(...m.mist)); q.setArray4('lightPos', this.lp as unknown as number[]); q.setArray4('lightCol', this.lc as unknown as number[]); q.setFloat('lightN', n); q.setVector4('focus', focus); q.setVector4('fogP', k === 'solid' ? new Vector4(fogP.x, fogP.y, fogP.z, 1) : fogP); q.setFloat('shadowOn', this.shadow ? 1 : 0); if (this.shadow) q.setTexture('shadowTex', this.shadow.getShadowMap()!);
    }
    const yaw = Math.PI / 4 + this.orbit, R = new Vector3(Math.cos(yaw), 0, -Math.sin(yaw)), f = this.cam.getTarget().subtract(eye).normalize(), U = Vector3.Cross(f, R); const pm = this.fx.p.mat, mm = this.fx.m.mat; pm.setVector3('eye', eye); pm.setVector3('camR', R); pm.setVector3('camU', U); for (const q of [pm, mm]) { q.setFloat('time', this.time % 1000); q.setVector4('focus', focus); q.setVector4('fogP', fogP); }
    this.hurt = Math.max(0, this.hurt - this.dt * 2.2); const ip = this.pipe.imageProcessing; ip.vignetteWeight = 2.1 + low * 2.6 + this.hurt * 3; ip.vignetteColor.r = low * (0.3 + 0.1 * Math.sin(this.time * 5)) + this.hurt * 0.5;
  }
  private adapt(dt: number) { // dynamic resolution between 70% and 100%
    this.frameAvg = lerp(this.frameAvg, dt * 1000, 0.05); if (!this.settings.dynamicRes) { if (this.res !== 1) { this.res = 1; this.setScale(); } return; } this.resT += dt; if (this.resT < 1.5) return; this.resT = 0;
    if (this.frameAvg > 19.5 && this.res > 0.7) { this.res = Math.max(0.7, this.res - 0.1); this.setScale(); } else if (this.frameAvg < 14 && this.res < 1) { this.res = Math.min(1, this.res + 0.05); this.setScale(); }
  }
  /** Hit stop, recoil, flash and shake: purely visual, the simulation has already moved on. */
  private react(e: SimEvent, w: World) {
    this.fx.event(e, w); const p = w.player, near = (x: number, z: number) => clamp(1 - Math.hypot(x - p.x, z - p.z) / 14, 0, 1), S = (a: number) => this.shake(a);
    switch (e.e) {
      case 'hit': { if (e.toPlayer) { this.hero?.hit([1, 0.25, 0.15], e.dot ? 0.3 : 0.9, e.dir); if (!e.dot) { this.hurt = Math.min(1, this.hurt + clamp(e.amount / w.d.maxHp, 0.08, 0.6) * 1.6); S(0.3 + clamp(e.amount / w.d.maxHp, 0, 0.5)); } } else { const v = this.actors.get(e.id); if (v && !e.dot) { v.hit([1, 0.95, 0.85], e.crit ? 1 : 0.65, e.dir); const stop = e.crit || e.heavy ? 0.055 : 0.028; v.freeze = stop; if (this.hero && w.char.cls === 'cinder') this.hero.freeze = Math.max(this.hero.freeze, stop * 0.8); if (e.crit) S(0.26); } } break; }
      case 'kill': if (e.elite) S(0.5); break;
      case 'blast': S(near(e.x, e.z) * (e.look === 'orison' ? 1 : e.look === 'rain' ? 0.24 : clamp(e.r / 9, 0.15, 0.55))); break;
      case 'enemyStrike': if (e.shape === 'circle' || e.shape === 'line') S(near(e.x, e.z) * clamp(e.radius / 8, 0.12, 0.6)); break;
      case 'swing': if (e.combo === 2) S(0.22); break; case 'block': S(0.2); break; case 'bossPhase': S(0.8); break; case 'armorBreak': S(0.7); break; case 'detonate': S(0.15 + e.marks * 0.08); break;
      default:
    }
  }
  /* ---------- projection ---------- */
  private tv = new Vector3();
  /** World to CSS pixels. */
  project(x: number, y: number, z: number): { x: number; y: number; ok: boolean } { Vector3.TransformCoordinatesFromFloatsToRef(x, y, z, this.vpM, this.tv); const W = this.canvas.clientWidth, H = this.canvas.clientHeight; return { x: (this.tv.x * 0.5 + 0.5) * W, y: (0.5 - this.tv.y * 0.5) * H, ok: this.tv.z > 0 && this.tv.z < 1 }; }
  ground(sx: number, sy: number, h = 0): { x: number; z: number } { const nx = (sx / this.canvas.clientWidth) * 2 - 1, ny = 1 - (sy / this.canvas.clientHeight) * 2, a = Vector3.TransformCoordinates(new Vector3(nx, ny, 0), this.inv), b = Vector3.TransformCoordinates(new Vector3(nx, ny, 1), this.inv), t = (h - a.y) / (b.y - a.y || -1e-6); return { x: a.x + (b.x - a.x) * t, z: a.z + (b.z - a.z) * t }; }
  dispose() { this.engine.dispose(); }
}
void Color3; void Viewport;
