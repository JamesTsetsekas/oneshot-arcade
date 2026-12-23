import { Vector3 } from '@babylonjs/core/Maths/math.vector';
import { Matrix } from '@babylonjs/core/Maths/math.vector';
import { AudioEngine, type Surface } from '../audio/audio';
import { ActorRenderer, newView, type ActorView } from '../render/actors';
import { Stage } from '../render/engine';
import { PropRenderer } from '../render/props';
import { Vfx } from '../render/vfx';
import { WorldView } from '../render/worldview';
import { ITEMS } from '../shared/content/items';
import { angleDelta, clamp, damp, lerp, lookDir, type Vec3 } from '../shared/math';
import { AF, type GameEvent, type MatchMode, type NetActor } from '../shared/protocol';
import { cameraAt, heldWeapon, pivotHeight } from '../shared/sim/aim';
import { altitude, findAscender, findZip, onAscender } from '../shared/sim/movement';
import { useBlocked } from '../shared/sim/player';
import { B, MODE, type PlayerSim } from '../shared/sim/state';
import { MAT_TERRAIN } from '../shared/world/collision';
import { buildWorld, M, type World } from '../shared/world/layout';
import { HALF } from '../shared/world/terrain';
import { Hud } from '../ui/hud';
import { Chart, type MapState } from '../ui/mapview';
import { bump, setUi, ui, type Overlay } from '../ui/store';
import { circleAt } from './field';
import { Input } from './input';
import { NetClient, type InputSample } from './netclient';
import { bindName, levelOf, profile, saveProfile, settings, type ActionName } from './settings';
import { LabTransport, SocketTransport, WorkerTransport, type Transport } from './transport';

const PREDICTED = new Set(['jump', 'land', 'touchdown', 'slide', 'mantle', 'vent', 'zip', 'ascend', 'sail', 'freefall', 'splash', 'grapple', 'use-start', 'use-done', 'reload-start', 'reload-done', 'shell', 'charge', 'melee', 'pickup', 'shield-break']);
const v = (): Vec3 => ({ x: 0, y: 0, z: 0 });
export interface Focus { kind: 'loot' | 'box' | 'zip' | 'ascender'; id: number }
export const STEPS = [['move', 'Walk with W A S D'], ['slide', 'Sprint, then crouch to slide'], ['mantle', 'Mantle a crate by the blue canopy'], ['weapon', 'Take a weapon from the left racks'], ['hit', 'Hit a target 5 times'], ['reload', 'Reload'], ['heal', 'Use a Med Injector or Shield Flask'], ['lift', 'Ride the ascender, then the zipline'], ['sail', 'Jump on the air vent and open your wing-sail']] as const;

export class Game {
  readonly stage: Stage; world!: World; view!: WorldView; actors!: ActorRenderer; props!: PropRenderer; fx!: Vfx; chart!: Chart;
  readonly input: Input; readonly audio = new AudioEngine(); hud!: Hud; net: NetClient | null = null; private worker!: WorkerTransport;
  yaw = 0; pitch = 0; slot = 0; private flYaw = 0; private flPitch = 0; private shoulder = 1; private pivot = 1.58; private boom = 3.1; private air = 0; private camY = 0; private fov = 1; adsK = 0;
  private views = new Map<number, ActorView>(); private corpses: ActorView[] = []; private net2 = new Map<number, NetActor>(); private self!: ActorView; private steps = new Map<number, number>();
  marker: { x: number; z: number } | null = null; focus: Focus | null = null; private holdT = 0; private holding = false; private useHeld = false; private useTap = 0; private asked = 0; private wantWeapon = -1; private wantAt = 0;
  private trails: { pts: [number, number, number, number, number][]; until: number } | null = null; private shake = 0; private last = 0; private aboard = new Set<number>(); private menuT = 0; paused = false;
  readonly pos = v(); private cam = v(); private dead = false; private resultsAt = 0; private counted = false; inStorm = 0; stormEdge = 0; private thunder = 6;
  practice = { hits: 0, shots: 0, dmg: 0, t0: 0, last: 0, done: new Set<string>(profile.practice) }; frameMs = 16; private frameLog: number[] = []; private specYaw = 0; private specPitch = 0; private specId = 0;
  private everLocked = false; lab: [number, number, number] | null = null; server: string | null = null; private leaving = false;

  constructor(readonly canvas: HTMLCanvasElement) {
    this.stage = new Stage(canvas); this.input = new Input(canvas);
    this.stage.onLost = () => setUi({ error: { title: 'Graphics were reset', body: 'The browser lost its graphics context, usually because the GPU driver restarted or memory ran out. Reload to continue. Lower quality settings use less memory.', reload: true }, screen: 'error' });
  }

  async boot(): Promise<void> {
    const step = (f: number, label: string): void => setUi({ load: { f, label } });
    step(0.02, 'Waking the wind'); this.worker = new WorkerTransport(); await new Promise((r) => setTimeout(r, 30));
    this.world = buildWorld(); this.view = new WorldView(this.stage, this.world); this.applySettings(true);
    await this.view.build((f, l) => step(0.05 + f * 0.8, l));
    step(0.88, 'Stitching sails'); await new Promise((r) => setTimeout(r, 0));
    this.fx = new Vfx(this.stage, this.world.layout); this.actors = new ActorRenderer(this.stage); this.props = new PropRenderer(this.stage, this.actors, this.fx); this.self = newView(0, profile.outfit, profile.dye, profile.sail); this.chart = new Chart(this.world, this.view.groundPixels);
    this.hud = new Hud(document.getElementById('hud')!, this); this.applySettings();
    step(0.94, 'Opening the match server'); const h = await this.worker.ready; if (h !== this.world.mapHash) throw new Error('The island built differently in the match server. Reload to try again.');
    this.wireInput(); this.audio.occlude = (x, y, z) => !this.world.col.clear(this.cam.x, this.cam.y, this.cam.z, x, y + 1, z);
    this.audio.onCaption = (c) => this.hud.caption(c, this.camYaw(), this.cam);
    addEventListener('resize', () => this.stage.resize()); document.addEventListener('visibilitychange', () => { if (document.hidden && ui().screen === 'match' && !ui().overlay) this.open('pause'); this.audio.suspend(document.hidden); });
    addEventListener('beforeunload', (e) => { if (ui().screen === 'match' && !this.dead && this.net?.mode === 'solo' && !this.leaving) e.preventDefault(); });
    step(1, 'Ready'); this.stage.engine.runRenderLoop(() => this.frame());
    await new Promise((r) => setTimeout(r, 250)); setUi({ screen: 'menu' });
  }

  applySettings(first = false): void {
    const s = settings; this.stage.dynamic = s.dynamicRes; this.stage.userScale = s.renderScale; if (!s.dynamicRes) this.stage.scale = 1;
    this.stage.setQuality(s.quality, s); if (first) return; if (this.fx) this.fx.reduced = s.reducedFlash; if (this.props) this.props.colorblind = s.colorblind; this.audio.volumes(); this.hud?.restyle();
  }

  // ------------------------------------------------------------ session

  play(mode: MatchMode): void {
    this.audio.start(); this.leaveNet(); const lan = this.server && mode === 'solo';
    let t: Transport = lan ? new SocketTransport(this.server!) : this.worker; if (this.lab) t = new LabTransport(t, ...this.lab);
    const n = this.net = new NetClient(this.world, t); n.onEvent = (e) => this.event(e);
    n.onRejected = (why) => { this.toMenu(); setUi({ notice: why }); }; if (lan) { const f = t.onState; t.onState = (s, why) => { f(s, why); this.hud.connection(s === 'closed' ? why ?? '' : ''); }; }
    Object.assign(n.predicted, {
      onShot: (s: PlayerSim, st: NonNullable<ReturnType<typeof heldWeapon>>, cam: Vec3, len: number, dirs: Vec3[]) => {
        const m = this.self.muzzle, col = this.world.col, f = lookDir(s.yaw, s.pitch); this.self.kick = 1; this.shake = Math.min(1, this.shake + st.def.recoil[0] * 9); this.practice.shots++; this.practice.last = n.now;
        this.fx.muzzle(m, f, st.def.cls === 'Shotgun' || st.def.id === 6 ? 1.6 : 1, st.def.id === 8 ? [0.4, 1, 0.9] : st.def.id === 6 ? [0.7, 0.6, 1] : [1, 0.8, 0.45]); this.audio.gun(st.def.id, null, st.audible < st.def.audible * 0.8);
        if (st.def.projectile) return; dirs.forEach((d, i) => { const o = { x: cam.x + d.x * len, y: cam.y + d.y * len, z: cam.z + d.z * len }, h = col.raycast(o.x, o.y, o.z, d.x, d.y, d.z, st.def.range), k = h ? h.t : st.def.range, e = { x: o.x + d.x * k, y: o.y + d.y * k, z: o.z + d.z * k }; if (i < 5) this.fx.tracer(m, e, [2.4, 1.7, 0.8]); if (h && h.t < 140) this.fx.impact(e, false); });
      },
      onMove: (s: PlayerSim, ev: string, val: number) => { this.moveFx(ev, val, this.pos, true); if (ev === 'land' && val > 9) this.shake = Math.min(1, this.shake + val * 0.02); if (ev === 'slide') this.step('slide'); if (ev === 'mantle') this.step('mantle'); if (ev === 'zip') this.step('lift'); if (ev === 'sail') this.step('sail'); void s; },
      onReload: (_: PlayerSim, __: unknown, stage: string) => { this.audio.world(stage === 'shell' ? 'shell' : `reload-${stage}`, null); if (stage === 'done') this.step('reload'); },
      onUse: (_: PlayerSim, item: number, stage: string) => { if (stage !== 'cancel') this.audio.world(stage === 'done' ? 'use-done' : 'use-start', null); if (stage === 'done' && ITEMS[item]!.kind === 'heal') this.step('heal'); },
      onMelee: () => { this.self.swing = 1; this.audio.world('melee', null); }, onCharge: () => this.audio.world('charge', null), onEquip: () => this.audio.ui('slot'),
      onDry: (s: PlayerSim) => { const k = s.slots[s.slot]; this.audio.ui('error'); if (k?.k === 1) this.hud.toast(useBlocked(s, k.id) ?? (k.id === 5 ? 'No anchor point in reach' : '')); else if (k?.k === 0 && !s.ammo[heldWeapon(s)!.def.ammo] && this.net?.mode !== 'practice') this.hud.toast('Out of ammo'); },
    });
    this.views.clear(); this.corpses = []; this.marker = null; this.focus = null; this.trails = null; this.dead = false; this.counted = false; this.resultsAt = 0; this.slot = 0; this.yaw = this.world.layout.pier.yaw; this.pitch = 0; this.adsK = 0; this.paused = false; this.inStorm = 0; this.air = 0; this.aboard.clear(); this.camY = 0; this.leaving = false;
    this.practice = { hits: 0, shots: 0, dmg: 0, t0: 0, last: 0, done: new Set(profile.practice) };
    this.self = newView(0, profile.outfit, profile.dye, profile.sail); this.hud.reset(mode); setUi({ screen: 'match', overlay: null, mode, result: null, finished: false, spectate: null, needClick: false, notice: null });
    n.start({ name: profile.name, outfit: profile.outfit, dye: profile.dye, sail: profile.sail, mode, pace: profile.pace, difficulty: profile.difficulty, seed: Number(new URLSearchParams(location.search).get('seed') ?? 0) || Math.floor(Math.random() * 2 ** 31), token: sessionToken() });
    this.audio.setMood(mode === 'solo' ? 'drop' : 'off'); this.input.enabled = true; this.input.capture();
  }
  private leaveNet(): void { if (this.net) { this.net.pause(false); this.net.leave(); this.net = null; } }
  toMenu(): void { this.leaving = true; this.leaveNet(); this.input.enabled = false; this.input.releasePointer(); this.audio.silence(); this.audio.setMood('menu'); this.hud.show(false); this.props.updateSkiff(null, 0); this.props.updateDrone(null, 0); setUi({ screen: 'menu', overlay: null, tab: 'play', needClick: false, spectate: null }); }

  open(o: Overlay): void {
    const was = ui().overlay; if (o === was) return; setUi({ overlay: o, needClick: false });
    if (o) { this.audio.ui('open'); const freeze = o === 'pause' || o === 'settings'; this.setPaused(freeze); this.input.enabled = !freeze && o !== 'results'; if (freeze || o === 'results') this.input.clear(); if (document.pointerLockElement) document.exitPointerLock(); } else { this.setPaused(false); this.input.enabled = true; this.input.capture(); }
    this.hud.show(!o || o === 'inventory');
  }
  private setPaused(on: boolean): void { if (this.paused === on) return; this.paused = on; if (this.net?.transport.kind !== 'socket') this.net?.pause(on); }
  get canPause(): boolean { return !this.server || this.net?.mode === 'practice'; }

  private wireInput(): void {
    const i = this.input; let tries = 0;
    i.onEscape = () => { const s = ui(); if (s.screen !== 'match') return; if (s.overlay === 'settings') this.open('pause'); else if (s.overlay === 'results') return; else if (s.overlay) this.open(null); else this.open('pause'); };
    i.onLock = (on) => { if (on) { this.everLocked = true; tries = 0; setUi({ needClick: false }); return; } const s = ui(); if (s.screen !== 'match' || s.overlay) return; if (i.lockFailed && this.everLocked) { i.lockFailed = false; if (tries++ < 4) setTimeout(() => { if (!ui().overlay && ui().screen === 'match' && !i.locked) i.capture(); }, 450); else { tries = 0; setUi({ needClick: true }); } } else if (!i.lockFailed) this.open('pause'); };
    i.onPress = (a) => this.press(a); i.onRelease = (a) => { if (a === 'interact') { this.holding = false; this.useHeld = false; this.holdT = 0; } };
  }

  private press(a: ActionName): void {
    const s = ui(), n = this.net; if (s.screen !== 'match' || !n) return;
    if (a === 'inventory' || a === 'map') { if (s.overlay === a) this.open(null); else if ((!s.overlay || s.overlay === 'map' || s.overlay === 'inventory') && (a === 'map' || !this.dead)) this.open(a); return; }
    if (s.overlay) return;
    if (this.dead) { if (a === 'fire') n.act({ a: 'spectate', dir: 1 }); if (a === 'ads') n.act({ a: 'spectate', dir: -1 }); return; }
    const sim = n.sim; if (!sim) return;
    if (a.startsWith('slot')) this.slot = Number(a.slice(4)) - 1;
    else if (a === 'throwable') { const k = sim.slots[this.slot]; if (k?.k === 1 && ITEMS[k.id]!.kind !== 'heal') this.pulse = 1; else { const j = sim.slots.findIndex((q) => q?.k === 1 && ITEMS[q.id]!.kind !== 'heal'); if (j >= 0) this.slot = j; else this.hud.toast('No utility carried'); } } else if (a === 'marker') this.placeMarker(); else if (a === 'ready') { if (n.phase === 'staging' && n.mode === 'solo') { n.act({ a: 'ready' }); this.audio.ui('ready'); } } else if (a === 'interact') {
      this.holding = true; this.holdT = 0; const f = this.focus; if (!f || f.kind === 'zip' || f.kind === 'ascender') { this.useHeld = true; this.useTap = 2; return; }
      if (f.kind === 'box') { if (n.now - this.asked > 0.25) { this.asked = n.now; n.act({ a: 'open', id: f.id }); } return; }
      const l = n.loot.get(f.id); if (l && this.fits(sim, l.s)) this.take(f.id, false);
    }
  }
  private pulse = 0;
  fits(s: PlayerSim, k: { k: number; id: number; n: number }): boolean { return k.k === 2 || s.slots.includes(null) || (k.k === 1 && s.slots.some((q) => q?.k === 1 && q.id === k.id && q.n < ITEMS[k.id]!.stack)); }
  private take(id: number, swap: boolean): void { const n = this.net!; if (n.now - this.asked < 0.12) return; this.asked = n.now; n.act({ a: 'pickup', id, swap }); }
  private placeMarker(): void {
    if (this.marker && this.net?.sim?.mode !== MODE.SKIFF) { const d = lookDir(this.yaw, this.pitch), dx = this.marker.x - this.pos.x, dz = this.marker.z - this.pos.z, l = Math.hypot(dx, dz) || 1; if ((dx * Math.sin(this.yaw) + dz * Math.cos(this.yaw)) / l > 0.995 && Math.abs(d.y) < 0.6) { this.marker = null; this.audio.ui('back'); return; } }
    const d = lookDir(this.yaw, this.pitch), h = this.world.col.raycast(this.cam.x + d.x * 4, this.cam.y + d.y * 4, this.cam.z + d.z * 4, d.x, d.y, d.z, 900); if (!h) return; this.marker = { x: this.cam.x + d.x * (h.t + 4), z: this.cam.z + d.z * (h.t + 4) }; this.audio.ui('click');
  }
  step(id: string): void { if (this.net?.mode !== 'practice' || this.practice.done.has(id)) return; this.practice.done.add(id); profile.practice = [...this.practice.done]; saveProfile(); this.audio.ui('ready'); if (this.practice.done.size === STEPS.length) this.hud.banner('Course complete', 'You are ready for a Quick Drop', 'gold'); }

  // ------------------------------------------------------------ events

  private event(e: GameEvent): void {
    const n = this.net!; const hud = this.hud, au = this.audio;
    switch (e.e) {
      case 'shot': {
        const vw = this.views.get(e.id), mine = e.id === n.id; if (mine) { e.to.forEach((p, i) => { if (e.hit[i] === 2) this.fx.impact({ x: p[0], y: p[1], z: p[2] }, true, true); }); return; }
        const from = vw && vw.seen && Math.hypot(vw.muzzle.x - e.x, vw.muzzle.z - e.z) < 3 ? vw.muzzle : { x: e.x, y: e.y, z: e.z }, t = e.to[0]; if (vw) vw.kick = 1; au.gun(e.w, from);
        if (t) { const dx = t[0] - from.x, dy = t[1] - from.y, dz = t[2] - from.z, l = Math.hypot(dx, dy, dz) || 1; this.fx.muzzle(from, { x: dx / l, y: dy / l, z: dz / l }, e.w === 2 || e.w === 3 || e.w === 6 ? 1.6 : 1, e.w === 8 ? [0.4, 1, 0.9] : e.w === 6 ? [0.7, 0.6, 1] : [1, 0.8, 0.45]); }
        if (e.w !== 6 && e.w !== 8) e.to.forEach((p, i) => { const q = { x: p[0], y: p[1], z: p[2] }; if (i < 4) this.fx.tracer(from, q, [2.6, 1.3, 0.7]); if (e.hit[i]) { this.fx.impact(q, e.hit[i] === 2, true); if (e.hit[i] === 1 && i === 0) au.impact(q); } }); return;
      }
      case 'sound': { const mine = e.id === n.id && !this.dead; if (e.k === 'jump-out') this.aboard.delete(e.id); if (mine && PREDICTED.has(e.k)) return; const p = { x: e.x, y: e.y, z: e.z }; if (e.k === 'melee') { const q = this.views.get(e.id); if (q) q.swing = 1; } if (e.k === 'aegis-up' || (mine && e.k !== 'chest-open' && e.k !== 'capsule-land')) au.world(e.k, null, e.v); else { au.world(e.k, p, e.v); this.moveFx(e.k, e.v ?? 0, p, false); } return; }
      case 'hit': au.hit(e.kind, e.kill, e.broke); hud.hit(e); { const q = this.views.get(e.target); if (q) q.hurt = 1; } this.practice.hits++; if (n.now - this.practice.last > 2.5 || !this.practice.t0) { this.practice.t0 = n.now; this.practice.dmg = 0; } this.practice.dmg += e.dmg; if (this.practice.hits >= 5) this.step('hit'); return;
      case 'hurt': au.hurt(!e.broke && !!n.sim && n.sim.aegis + n.sim.reserve > 0, e.broke, e.cause); this.self.hurt = 1; this.shake = Math.min(1, this.shake + e.dmg * 0.014); hud.hurt(e, this.camYaw()); return;
      case 'kill': this.onKill(e); return;
      case 'boom': au.boom(e.k, e); this.fx.boom(e, e.r, e.k); { const d = Math.hypot(e.x - this.pos.x, e.z - this.pos.z); if (e.k !== 'mist') this.shake = Math.min(1, this.shake + clamp(1 - d / 26, 0, 1) * 0.8); } return;
      case 'boxopen': { const b = n.boxes.get(e.id); if (b) this.fx.burst({ x: b.x, y: b.y + 0.6, z: b.z }, b.vault ? [0.7, 0.5, 1] : [0.45, 1, 0.9], 20, 2.5, 4); return; }
      case 'got': au.pickup(e.s.k, e.s.r); hud.got(e.s, e.n); if (e.s.k === 0) { this.step('weapon'); const cur = n.sim?.slots[this.slot]; if (!cur || cur.k !== 0) { this.wantWeapon = e.s.id; this.wantAt = n.now; } } bump(); return;
      case 'full': au.ui('error'); hud.toast(e.why); return;
      case 'trail': this.trails = e; hud.toast(e.pts.length ? 'Fresh footprints revealed' : 'No footprints nearby'); return;
      case 'announce': hud.announce(e.k); au.alarm(e.k === 'field-warn' ? 'warn' : e.k === 'field-move' ? 'move' : e.k === 'final' ? 'final' : e.k === 'drop' ? 'launch' : 'supply'); return;
      case 'phase': if (e.phase === 'flight' && e.skiff) { this.yaw = Math.atan2(e.skiff.x1 - e.skiff.x0, e.skiff.z1 - e.skiff.z0); this.pitch = -0.3; this.slot = 0; this.aboard = new Set(n.roster.keys()); this.views.clear(); if (ui().overlay === 'inventory') this.open(null); } if (e.phase === 'ended') { au.setMood('off'); this.resultsAt = n.now + 2.6; } return;
      case 'dead': this.dead = true; this.resultsAt = n.now + 3.2; if (ui().overlay === 'inventory') this.open(null); au.alarm('lose'); hud.dead(e.place, e.by); return;
      case 'result': this.onResult(e.r); return;
      default: return;
    }
  }
  private onKill(e: Extract<GameEvent, { e: 'kill' }>): void {
    const n = this.net!; this.hud.kill(e); const mine = e.victim === n.id, vw = mine ? this.self : this.views.get(e.victim); if (!vw || !vw.seen) return;
    vw.dead = 0; const k = e.killer === n.id ? this.self : this.views.get(e.killer); vw.fallDir = k ? Math.atan2(k.x - vw.x, k.z - vw.z) : vw.yaw; this.corpses.push({ ...vw, muzzle: { ...vw.muzzle } }); this.views.delete(e.victim); this.fx.burst({ x: vw.x, y: vw.y + 1, z: vw.z }, [0.8, 0.6, 1], 26, 4, 4); if (this.corpses.length > 8) this.corpses.shift();
  }
  private onResult(r: Extract<GameEvent, { e: 'result' }>['r']): void {
    const first = !this.counted; this.counted = true; setUi({ result: r, finished: r.winner !== 0 }); if (!first) return;
    if (r.place === 1) { this.audio.alarm('win'); this.hud.banner('Last one standing', 'The Highwake is yours', 'gold'); this.resultsAt = this.net!.now + 5; }
    const xp = Math.round(60 + (r.total - r.place) * 9 + r.kills * 45 + r.assists * 15 + r.damage * 0.12 + r.survival * 0.12 + (r.place === 1 ? 250 : r.place <= 5 ? 80 : 0)), t = profile.totals, before = levelOf(profile.xp).level;
    profile.xp += xp; t.matches++; if (r.place === 1) t.wins++; if (r.place <= 5) t.top5++; t.kills += r.kills; t.damage += r.damage; t.distance += r.distance; t.shots += r.shots; t.hits += r.hits; t.time += r.survival; profile.played = true;
    profile.history.unshift({ at: Date.now(), mode: profile.pace, place: r.place, total: r.total, kills: r.kills, damage: r.damage, survival: r.survival, xp }); profile.history.length = Math.min(profile.history.length, 20); saveProfile(); setUi({ xpGain: xp }); if (levelOf(profile.xp).level > before) this.hud.toast(`Career level ${levelOf(profile.xp).level}`);
  }
  private moveFx(k: string, val: number, p: Vec3, mine: boolean): void {
    if (mine) this.audio.world(k, null, val); const f = this.fx;
    if (k === 'land' || k === 'touchdown') f.dust(p.x, p.y, p.z, clamp(Math.round(val), 3, 12), 1); else if (k === 'slide') f.dust(p.x, p.y, p.z, 8, 1.2); else if (k === 'splash') f.splash(p.x, p.z); else if (k === 'vent') f.burst({ x: p.x, y: p.y + 0.3, z: p.z }, [0.4, 1, 0.95], 16, 3, 9); else if (k === 'capsule-land') { f.dust(p.x, p.y, p.z, 26, 2.6); f.burst(p, [1, 0.75, 0.3], 20, 5, 4); }
  }

  // ------------------------------------------------------------ frame

  private camYaw(): number { return this.yaw + this.flYaw; }
  private frame(): void {
    const now = performance.now(), raw = this.last ? now - this.last : 16.7; this.last = now; const dt = Math.min(raw / 1000, 0.1); this.frameMs = lerp(this.frameMs, raw, 0.05); if (raw < 250) { this.frameLog.push(raw); if (this.frameLog.length > 3600) this.frameLog.shift(); }
    this.stage.adapt(raw); const scr = ui().screen; if (scr === 'error') return;
    this.fx.begin(); this.actors.begin(); if (scr === 'match' && this.net) this.matchFrame(this.paused && this.net.transport.kind !== 'socket' ? 0 : dt); else if (scr === 'menu') this.menuFrame(dt); this.actors.end(); this.stage.scene.render();
  }
  frameStats(): { n: number; median: number; p99: number } { const s = this.frameLog.slice().sort((a, b) => a - b); return { n: s.length, median: s[s.length >> 1] ?? 0, p99: s[Math.floor(s.length * 0.99)] ?? 0 }; }
  resetFrameStats(): void { this.frameLog.length = 0; }

  private setCam(x: number, y: number, z: number, yaw: number, pitch: number, roll = 0): void { const c = this.stage.camera; c.position.set(x, y, z); c.rotation.set(-pitch, yaw, roll); this.cam.x = x; this.cam.y = y; this.cam.z = z; c.getViewMatrix(true); }
  private fovV(h: number): number { return 2 * Math.atan(Math.tan((h * Math.PI) / 360) / (16 / 9)); }

  private menuFrame(dt: number): void {
    this.menuT += dt; const t = this.menuT, close = ui().tab === 'appearance', w = this.world, a = this.self; // the southern edge of Aerie Market
    const bx = 47, bz = -62, by = w.col.floor(bx, bz, 90).y, yaw = -0.16; a.outfit = profile.outfit; a.dye = profile.dye; a.sail = profile.sail; a.id = 3; Object.assign(a, { x: bx, y: by, z: bz, vx: 0, vz: 0, vy: 0, mode: MODE.FOOT, f: AF.GROUND, w: close ? -1 : 0 + 3 * 16, pitch: 0.02 }); a.yaw = close ? yaw + Math.PI - 0.35 + Math.sin(t * 0.4) * 0.5 : yaw + 0.5; a.lowT = close ? 0 : 1; a.modeT = 1; if (!close) a.f |= AF.SPRINT;
    const k = this.menuK += ((close ? 1 : 0) - this.menuK) * damp(5, dt), sway = settings.reducedMotion ? 0 : 1, cy = yaw + Math.sin(t * 0.09) * 0.02 * sway, r = lerp(3.5, 3.3, k), off = lerp(-1.75, -1.15, k), f = lookDir(cy, 0), rx = Math.cos(cy), rz = -Math.sin(cy);
    this.actors.draw(a, dt, t); if (close) { a.glide = 0; }
    this.setCam(bx - f.x * r + rx * off, by + lerp(1.75, 1.35, k) + Math.sin(t * 0.5) * 0.02 * sway, bz - f.z * r + rz * off, cy, lerp(-0.06, -0.05, k)); this.stage.camera.fov = this.fovV(lerp(82, 66, k)); if (this.stage.pipeline) this.stage.pipeline.imageProcessing.vignetteWeight = 1.3;
    this.view.update(dt, null, null); this.fx.update(dt, null); this.audio.listener(this.cam, f, this.cam, dt); this.audio.loop('wind', 0.12); this.audio.setMood('menu');
  }
  private menuK = 0;

  private matchFrame(dt: number): void {
    const n = this.net!, w = this.world, st = settings, look = this.input.look(); let sim = n.sim;
    // Look. ADS sensitivity scales with zoom and has separate factors for optics.
    const hw = sim ? heldWeapon(sim) : null, zoom = lerp(1, hw ? hw.def.adsFov * (hw.def.adsFov < 0.5 ? st.scopeSens : st.adsSens) * 1.15 : 1, this.adsK), k = 0.0022 * st.sens * zoom;
    if (this.input.held('freelook') && sim && this.adsK < 0.1) { this.flYaw = clamp(this.flYaw + look.x * k, -2.6, 2.6); this.flPitch = clamp(this.flPitch - look.y * k * (st.invertY ? -1 : 1), -0.8, 0.8); } else { this.yaw += look.x * k; this.pitch = clamp(this.pitch - look.y * k * (st.invertY ? -1 : 1), -1.45, 1.45); const q = damp(12, dt); this.flYaw -= this.flYaw * q; this.flPitch -= this.flPitch * q; }
    if (this.input.wheel && sim) { const dir = Math.sign(this.input.wheel); for (let i = 1; i <= 5; i++) { const j = (this.slot + dir * i + 50) % 5; if (sim.slots[j]) { this.slot = j; break; } } } this.input.wheel = 0;
    if (dt > 0) n.update(dt, () => this.sample()); sim = n.sim; if (!n.joined) return; const t = n.serverNow;
    if (this.wantWeapon >= 0 && sim) { const j = sim.slots.findIndex((q) => q?.k === 0 && q.id === this.wantWeapon); if (j >= 0) { if (sim.useT <= 0) this.slot = j; this.wantWeapon = -1; } else if (n.now - this.wantAt > 1.5) this.wantWeapon = -1; }

    // Own character.
    const skiffOn = this.props.updateSkiff(n.phase === 'flight' || (n.skiff && t < n.skiff.t1 + 6) ? n.skiff : null, t), me = this.self;
    if (sim) {
      if (sim.mode === MODE.SKIFF && n.skiff) this.seat(n.id, t, this.pos); else n.selfPos(this.pos);
      const s = sim, k2 = s.slots[s.slot], f = (s.grounded ? AF.GROUND : 0) | (s.crouch ? AF.CROUCH : 0) | (s.slideT > 0 ? AF.SLIDE : 0) | (s.sprint ? AF.SPRINT : 0) | (s.ads > 0.5 || s.sinceShot < 0.6 ? AF.ADS : 0) | (s.reloadT > 0 ? AF.RELOAD : 0) | (s.useT > 0 ? AF.USE : 0);
      me.id = n.id; me.modeT = me.mode === s.mode ? me.modeT + dt : 0; Object.assign(me, { x: this.pos.x, y: this.pos.y, z: this.pos.z, vx: s.mode === MODE.SKIFF ? 0 : s.vx, vy: s.vy, vz: s.mode === MODE.SKIFF ? 0 : s.vz, yaw: s.mode === MODE.SKIFF ? Math.atan2(n.skiff!.x1 - n.skiff!.x0, n.skiff!.z1 - n.skiff!.z0) : this.yaw, pitch: this.pitch, mode: s.mode === MODE.SKIFF ? MODE.FOOT : s.mode, f: s.mode === MODE.SKIFF ? AF.GROUND : f, w: !k2 ? -1 : k2.k === 0 ? k2.id + k2.r * 16 : 256 + k2.id, seen: true });
      if (Math.hypot(s.vx, s.vz) > 3 && n.mode === 'practice') this.step('move'); this.footfall(me, true);
    }
    // Everyone else.
    n.actorsAt(this.net2); for (const vw of this.views.values()) vw.seen = false;
    for (const a of this.net2.values()) { let vw = this.views.get(a.id); if (!vw) { const r = n.roster.get(a.id); vw = newView(a.id, r?.outfit, r?.dye, r?.sail); this.views.set(a.id, vw); } vw.modeT = vw.mode === a.mode ? vw.modeT + dt : 0; vw.x = a.x; vw.y = a.y; vw.z = a.z; vw.vx = a.vx; vw.vy = a.vy; vw.vz = a.vz; vw.yaw = a.yaw; vw.pitch = a.pitch; vw.mode = a.mode; vw.f = a.f; vw.w = a.w; vw.seen = true; this.footfall(vw, false); }
    for (const [id, vw] of this.views) if (!vw.seen) this.views.delete(id);
    if (skiffOn && n.skiff && this.pos.y > 120) for (const id of this.aboard) if (id !== n.id) { const r = n.roster.get(id), q = v(); this.seat(id, t, q); const a = newView(id, r?.outfit, r?.dye, r?.sail); Object.assign(a, q, { yaw: me.yaw + ((id * 1.7) % 1.2) - 0.6 }); this.actors.draw(a, dt, t); }

    this.camera(dt, t, sim);
    const cam = this.stage.camera.position; for (const vw of this.views.values()) if (Math.hypot(vw.x - cam.x, vw.z - cam.z) < 330) this.actors.draw(vw, dt, t);
    for (let i = this.corpses.length - 1; i >= 0; i--) { const c = this.corpses[i]!; c.vx = c.vz = 0; if (c.dead! > 4.5) { c.y -= dt * 0.5; if (c.dead! > 6.5) { this.corpses.splice(i, 1); continue; } } this.actors.draw(c, dt, t); }
    if (sim && (this.boom > 0.75 || this.air > 0.3)) this.actors.draw(me, dt, t); else if (sim) { me.muzzle.x = this.pos.x + Math.sin(this.yaw) * 0.6 + Math.cos(this.yaw) * 0.25 * sim.shoulder; me.muzzle.y = this.pos.y + 1.4; me.muzzle.z = this.pos.z + Math.cos(this.yaw) * 0.6 - Math.sin(this.yaw) * 0.25 * sim.shoulder; }

    this.findFocus(sim, dt); this.props.update(t, cam, n.loot.values(), n.boxes.values(), this.focus?.kind === 'loot' || this.focus?.kind === 'box' ? this.focus.id : -1, dt); this.props.updateDrone(n.droneAt(), t);
    this.projectiles(t); if (this.trails) { if (t > this.trails.until) this.trails = null; else for (const p of this.trails.pts) this.fx.chevron(p[0], p[1] + 0.08, p[2], 0.42, [0.4, 1.6, 1.5], (1 - p[4] / 24) * 0.9, p[3]); }
    if (this.marker) { const m = this.marker, g = Math.max(0, w.terrain.height(m.x, m.z)), d = Math.hypot(m.x - cam.x, m.z - cam.z); this.fx.beam(m.x, g, m.z, 60, 0.18 + d * 0.0022, [0.3, 1.2, 1.1], 0.55); }

    // Field.
    const fld = n.storm && n.phase !== 'staging' ? circleAt(n.storm, t) : null, sv = fld ? { x: fld.x, z: fld.z, r: fld.r, on: true, hurts: fld.active } : null;
    const focusPos = sim ? this.pos : { x: cam.x, z: cam.z }; this.stormEdge = fld ? fld.r - Math.hypot(focusPos.x - fld.x, focusPos.z - fld.z) : 999; const out = !!fld && fld.active && this.stormEdge < 0 && sim?.mode !== MODE.SKIFF; this.inStorm += ((out ? 1 : 0) - this.inStorm) * damp(4, dt);
    this.view.update(dt, sv, n.storm); this.fx.update(dt, sv); this.sound(dt, sim, t, out);
    if (this.resultsAt && n.now > this.resultsAt) { this.resultsAt = 0; if (ui().result) this.open('results'); }
    const vn = this.dead && n.view !== n.id ? n.roster.get(n.view)?.name ?? null : null; setUi({ spectate: vn }); this.hud.update(dt, t, sim, fld);
  }

  private sample(): InputSample {
    const i = this.input, a = i.axis(); let b = i.buttons(); if ((this.useHeld || this.useTap > 0) && i.enabled) b |= B.USE; if (this.useTap > 0) this.useTap--; // even a one-frame tap counts
    if (this.pulse > 0) { b |= B.FIRE; this.pulse--; } i.consume(); if (a.mz <= 0) i.stopToggles();
    return { mx: a.mx, mz: a.mz, yaw: this.yaw, pitch: this.pitch, b, slot: this.slot };
  }
  private seat(id: number, t: number, out: Vec3): void { const k = this.net!.skiff!, q = clamp((t - k.t0) / (k.t1 - k.t0), 0, 1), yaw = Math.atan2(k.x1 - k.x0, k.z1 - k.z0), s = id - 1, lx = ((s % 4) - 1.5) * 1.3, lz = (Math.floor(s / 4) - 2.5) * 1.6; out.x = lerp(k.x0, k.x1, q) + lx * Math.cos(yaw) + lz * Math.sin(yaw); out.z = lerp(k.z0, k.z1, q) - lx * Math.sin(yaw) + lz * Math.cos(yaw); out.y = k.y + Math.sin(t * 0.9) * 0.25; }

  private camera(dt: number, t: number, sim: PlayerSim | null): void {
    const n = this.net!, w = this.world, st = settings, base = this.fovV(st.fov); let fov = base; this.shake = Math.max(0, this.shake - dt * 3.2); const sh = this.shake * this.shake * st.shake, now = n.now;
    const jx = Math.sin(now * 61) * 0.03 * sh, jy = Math.cos(now * 53) * 0.03 * sh, roll = Math.sin(now * 47) * 0.012 * sh;
    if (sim && sim.mode === MODE.SKIFF) { const d = lookDir(this.camYaw(), clamp(this.pitch, -1.1, 0.5)); const c = this.props.skiff.position; this.setCam(c.x - d.x * 20, c.y + 4.5 - d.y * 20, c.z - d.z * 20, this.camYaw(), clamp(this.pitch, -1.1, 0.5)); this.stage.camera.fov = this.fovV(st.fov + 4); this.air = 1; this.fov = fov; return; }
    let x = 0, y = 0, z = 0, yaw = 0, pitch = 0, ads = 0, boom = 2, shd = 1, piv = 1.58, airT = 0;
    if (sim) {
      const wp = heldWeapon(sim); ads = sim.ads; boom = wp?.def.adsBoom ?? 2; shd = sim.shoulder; piv = pivotHeight(sim); yaw = this.camYaw() + sim.recY; pitch = clamp(this.pitch + this.flPitch + sim.recP, -1.5, 1.5); x = this.pos.x; y = this.pos.y; z = this.pos.z; airT = sim.mode === MODE.FREEFALL || sim.mode === MODE.GLIDE ? 1 : 0;
      if (wp) { const e = ads * ads * (3 - 2 * ads); fov = 2 * Math.atan(Math.tan(base / 2) * lerp(1, wp.def.adsFov, e)); } if (sim.sprint && !st.reducedMotion) fov *= 1.035;
      const dy = y - this.camY; if (sim.grounded && Math.abs(dy) < 0.7) { this.camY += dy * damp(22, dt); y = this.camY; } else this.camY = y;
    } else {
      const c = this.corpses.find((q) => q.id === n.id), a = this.views.get(n.view); if (a && n.view !== n.id) { if (this.specId !== n.view) { this.specId = n.view; this.specYaw = a.yaw; this.specPitch = a.pitch; } this.specYaw += angleDelta(this.specYaw, a.yaw) * damp(9, dt); this.specPitch += (a.pitch - this.specPitch) * damp(9, dt); x = a.x; y = a.y; z = a.z; yaw = this.specYaw; pitch = this.specPitch; ads = a.f & AF.ADS ? 0.5 : 0; airT = a.mode === MODE.FREEFALL || a.mode === MODE.GLIDE ? 1 : 0; piv = a.f & (AF.CROUCH | AF.SLIDE) ? 1.12 : 1.58; } else { const p = c ?? this.self; x = p.x; y = p.y; z = p.z; yaw = this.yaw + now * 0.12; pitch = -0.35; airT = 0.35; }
    }
    this.adsK = sim ? ads : 0; this.shoulder += (shd - this.shoulder) * damp(13, dt); this.pivot += (piv - this.pivot) * damp(14, dt); this.air += (airT - this.air) * damp(3.5, dt);
    const o = v(), l = cameraAt(w, x, y, z, yaw, pitch, this.shoulder, ads, boom, this.pivot, o), d = lookDir(yaw, pitch); this.boom = l < this.boom ? l : lerp(this.boom, l, damp(9, dt));
    let bx = o.x + d.x * (l - this.boom), by = o.y + d.y * (l - this.boom), bz = o.z + d.z * (l - this.boom);
    if (this.air > 0.01) { const ex = this.air * 4.6, h = w.col.raycast(bx, by, bz, -d.x, -d.y, -d.z, ex + 0.3, 0.2, true), q = h ? Math.max(0, h.t - 0.3) : ex; bx -= d.x * q; by -= d.y * q - this.air * 0.5; bz -= d.z * q; fov *= 1 + this.air * 0.1; }
    const gl = Math.max(0, w.terrain.height(bx, bz)); if (by < gl + 0.22) by = gl + 0.22;
    this.fov += (fov - this.fov) * (ads > 0 ? 1 : damp(9, dt)); this.setCam(bx + jx, by + jy, bz, yaw, pitch, roll); this.stage.camera.fov = this.fov;
  }

  private findFocus(sim: PlayerSim | null, dt: number): void {
    const n = this.net!, p = this.pos; let best: Focus | null = null, bs = 1e9; if (!sim || sim.mode !== MODE.FOOT) { this.focus = null; return; } const d = lookDir(this.camYaw(), this.pitch), c = this.cam;
    const score = (x: number, y: number, z: number, kind: Focus['kind'], id: number, reach: number, bias = 0): void => { const dd = Math.hypot(x - p.x, z - p.z); if (dd > reach || Math.abs(y - p.y) > 2.3) return; const vx = x - c.x, vy = y - c.y, vz = z - c.z, l = Math.hypot(vx, vy, vz) || 1, dot = (vx * d.x + vy * d.y + vz * d.z) / l; if (dot < 0.3) return; const s = (1 - dot) * 7 + dd * 0.35 + bias; if (s < bs) { bs = s; best = { kind, id }; } };
    for (const l of n.loot.values()) { if (l.s.k === 2 && sim.ammo[l.s.id]! >= [240, 48, 80, 18][l.s.id]!) continue; score(l.x, l.y + 0.3, l.z, 'loot', l.id, 2.8, l.s.k === 2 ? 1.5 : 0); } for (const b of n.boxes.values()) if (!b.open) score(b.x, b.y + 0.6, b.z, 'box', b.id, 2.8);
    if (!best) { const a = findAscender(sim, this.world), z = a >= 0 && onAscender(sim, this.world, a) ? null : findZip(sim, this.world); if (z) best = { kind: 'zip', id: z.id }; else if (a >= 0) best = { kind: 'ascender', id: a }; }
    const f = best as Focus | null; if (f?.id !== this.focus?.id || f?.kind !== this.focus?.kind) this.holdT = 0; this.focus = f;
    if (this.holding && f?.kind === 'loot') { const l = n.loot.get(f.id); if (l && !this.fits(sim, l.s)) { this.holdT += dt; if (this.holdT > 0.38) { this.holdT = 0; this.holding = false; this.take(f.id, true); } } } else this.holdT = 0;
  }
  get holdProgress(): number { return clamp(this.holdT / 0.38, 0, 1); }

  private projectiles(t: number): void {
    const n = this.net!, f = this.fx;
    for (const p of n.projsAt()) { const l = Math.hypot(p.vx, p.vy, p.vz) || 1; if (p.kind === 'rail') { f.line({ x: p.x - (p.vx / l) * 9, y: p.y - (p.vy / l) * 9, z: p.z - (p.vz / l) * 9 }, p, 0.07, [1.6, 1.1, 3], 1); f.dot(p.x, p.y, p.z, 0.3, [1.4, 1, 3], 1); } else if (p.kind === 'gale' || p.kind === 'orb') { f.dot(p.x, p.y, p.z, 0.55, [0.6, 2.2, 2], 1); f.glow(p.x, p.y, p.z, 0.9, [0.3, 1.2, 1.1], 0.6); f.line({ x: p.x - (p.vx / l) * 2.4, y: p.y - (p.vy / l) * 2.4, z: p.z - (p.vz / l) * 2.4 }, p, 0.16, [0.4, 1.5, 1.4], 0.7); } else { this.actors.items[4]!.addMatrix(Matrix.RotationYawPitchRoll(t * 7, t * 9, 0).setTranslation(new Vector3(p.x, p.y, p.z))); } }
    for (const m of n.mists) f.mist(m[0], m[1], m[2], m[3], 12 - (m[4] - t), m[4] - t);
    // Rail users give themselves away with a lens glint.
    for (const a of this.views.values()) if (a.f & AF.ADS && a.w >= 0 && a.w < 256 && (a.w & 15) === 6) { const dx = this.cam.x - a.x, dz = this.cam.z - a.z, d = Math.hypot(dx, dz) || 1; if (d > 25 && (Math.sin(a.yaw) * dx + Math.cos(a.yaw) * dz) / d > 0.96) f.dot(a.x, a.y + 1.55, a.z, 0.35 + d * 0.004, [2, 2.2, 2.6], 0.9); }
  }

  private surface(x: number, y: number, z: number): Surface {
    const w = this.world; if (y < -0.1 && w.terrain.height(x, z) < 0) return 'water'; const f = w.col.floor(x, z, y + 0.35); if (f.id !== MAT_TERRAIN) { const m = w.col.colliders[f.id]?.mat; return m === M.WOOD || m === M.CRATE ? 'wood' : m === M.STEEL || m === M.COPPER || m === M.CONTAINER || m === M.DISH ? 'metal' : 'stone'; }
    const i = clamp(Math.floor(x + HALF), 0, 1199), j = clamp(Math.floor(z + HALF), 0, 1199); return this.view.groundPixels[(j * 1200 + i) * 4 + 3]! > 90 ? 'grass' : y < 2.4 ? 'sand' : 'stone';
  }
  private footfall(a: ActorView, mine: boolean): void {
    const k = Math.floor(a.phase / Math.PI), o = this.steps.get(a.id); if (o === k) return; this.steps.set(a.id, k); if (o === undefined || a.mode !== MODE.FOOT || !(a.f & AF.GROUND) || a.f & AF.SLIDE) return; const sp = Math.hypot(a.vx, a.vz); if (sp < 1) return; const loud = a.f & AF.CROUCH ? 0.12 : sp > 6.4 ? 0.95 : sp > 3 ? 0.62 : 0.3;
    if (!mine && Math.hypot(a.x - this.cam.x, a.z - this.cam.z) > 30) return; const s = this.surface(a.x, a.y, a.z); this.audio.footstep(s, mine ? null : a, loud); if (sp > 6.4 && s !== 'wood' && s !== 'metal') { if (s === 'water') this.fx.splash(a.x, a.z); else this.fx.dust(a.x, a.y, a.z, 1, 0.7); }
  }

  private sound(dt: number, sim: PlayerSim | null, t: number, out: boolean): void {
    const au = this.audio, n = this.net!, p = sim ? this.pos : this.cam, f = lookDir(this.stage.camera.rotation.y, 0), l = this.world.layout; if (!au.ctx) return;
    const inside = this.world.col.ceiling(p.x, p.z, p.y + 1.9) < p.y + 6 ? 1 : 0; this.insideK += (inside - this.insideK) * damp(3, dt); au.setInside(this.insideK); au.listener(this.cam, f, p, dt); if (this.paused) { au.silence(); return; }
    const sp = sim ? Math.hypot(sim.vx, sim.vy, sim.vz) : 0, alt = clamp(p.y / 90, 0, 1); au.loop('wind', (0.1 + alt * 0.16 + (this.air > 0.3 ? clamp(sp / 40, 0, 1) * 0.7 : 0)) * (1 - this.insideK * 0.6)); au.loop('sea', clamp(1 - Math.max(0, p.y) / 26, 0, 1) * 0.22);
    au.loop('storm', out ? 0.75 : clamp(1 - this.stormEdge / 70, 0, 1) * 0.5); au.loop('zipline', sim?.mode === MODE.ZIP ? 0.4 : sim?.mode === MODE.ASCEND ? 0.15 : 0); if (out) { this.thunder -= dt; if (this.thunder < 0) { this.thunder = 5 + Math.random() * 8; au.world('thunder', null); } }
    let hb: Vec3 | null = null, hd = 15; for (const b of n.boxes.values()) if (!b.open && b.type === 'chest') { const d = Math.hypot(b.x - p.x, b.y - p.y, b.z - p.z); if (d < hd) { hd = d; hb = b; } } au.loop('hum', hb ? (1 - hd / 15) * 0.5 : 0, hb ?? p); if (hb && hd < 13) this.hud.hum(hb, this.camYaw(), p);
    const g = n.droneAt(); au.loop('drone', g ? 1.4 : 0, g ? { x: g[0], y: g[1], z: g[2] } : p); let mb: Vec3 | null = null, md = 30; for (const q of l.spinners) { const d = Math.hypot(q.x - p.x, q.y - p.y, q.z - p.z); if (d < md) { md = d; mb = q; } } au.loop('machine', mb ? (1 - md / 30) * 0.5 : 0, mb ?? p);
    if (n.phase === 'battle') { const i = n.storm?.phase ?? 0; au.setMood(n.alive <= 4 || i >= 5 ? 'final' : n.alive <= 12 || (n.storm && t >= n.storm.t1 && i > 0) ? 'tense' : 'off'); } else if (n.phase === 'flight') au.setMood('drop');
  }
  private insideK = 0;

  // ------------------------------------------------------------ read models for the UI

  project(x: number, y: number, z: number): { x: number; y: number; on: boolean } { const c = this.stage.camera, m = c.getViewMatrix().multiply(c.getProjectionMatrix()), q = Vector3.TransformCoordinates(new Vector3(x, y, z), m), f = c.getDirection(Vector3.Forward()), dx = x - this.cam.x, dy = y - this.cam.y, dz = z - this.cam.z; return { x: (q.x * 0.5 + 0.5) * innerWidth, y: (0.5 - q.y * 0.5) * innerHeight, on: dx * f.x + dy * f.y + dz * f.z > 0.1 }; }
  mapState(): MapState { const n = this.net!, s = n.sim, a = !s ? this.views.get(n.view) : null; return { time: n.serverNow, storm: n.phase === 'staging' ? null : n.storm, skiff: n.skiff, showSkiff: n.phase === 'flight', pings: n.pings, marker: this.marker, me: s ? { x: this.pos.x, z: this.pos.z, yaw: this.camYaw() } : a ? { x: a.x, z: a.z, yaw: a.yaw } : null }; }
  altitude(): number { const s = this.net?.sim; return s ? altitude(s, this.world) : 0; }
  heading(): number { return this.stage.camera.rotation.y; }
  promptKey = (a: ActionName): string => bindName(a);
}

function sessionToken(): string { try { let t = sessionStorage.getItem('skybreak.token'); if (!t) { t = Array.from(crypto.getRandomValues(new Uint8Array(12)), (b) => b.toString(16).padStart(2, '0')).join(''); sessionStorage.setItem('skybreak.token', t); } return t; } catch { return ''; } }
