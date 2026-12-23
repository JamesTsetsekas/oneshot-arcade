import { GADGETS, WEAPONS, type GadgetId, type WeaponId } from '../combat/weapons';
import { freshInventory } from '../character/player';
import { AudioEngine } from '../audio/audio';
import { type P2, clamp, dist2, yawOf } from '../core/math';
import type { MissionDef } from '../missions/types';
import { CONTACTS, STORY } from '../missions/story';
import { IdbStore, MemoryStore, SaveRepo, type SlotId, type Store } from '../persistence/repo';
import { Stage, PRESETS } from '../render/stage';
import { GameView } from '../render/view';
import { type SaveData, Sim } from '../session/sim';
import { Physics } from '../sim/physics';
import type { PlayerInput } from '../sim/types';
import { drawChart } from '../ui/mapart';
import { Hud, type WheelItem } from '../ui/hud';
import { siteById } from '../world/layout';
import { AiDriver } from '../vehicles/driver';
import type { Vehicle } from '../vehicles/vehicle';
import { World } from '../world/world';
import { Input } from './input';
import { type Settings, sanitize } from './settings';

export type Screen = 'boot' | 'menu' | 'new' | 'saves' | 'settings' | 'credits' | 'play' | 'pause' | 'map' | 'phone' | 'shop' | 'choice' | 'result' | 'fail' | 'replays' | 'lost';
export interface Result { id: string; name: string; grade: string; reward: number; stats: [string, string][]; next?: string; replay: boolean }
export interface UiState { screen: Screen; back: Screen; shop: string; result: Result | null; fail: { name: string; reason: string; cp: string } | null; boot: { p: number; what: string }; error: string; slots: { slot: SlotId; data: SaveData }[]; storage: 'ok' | 'memory'; v: number }
const STEP = 1 / 60;

/** Owns the loop and the screens. Everything the player does outside the simulation goes through here. */
export class Game {
  ui: UiState = { screen: 'boot', back: 'menu', shop: '', result: null, fail: null, boot: { p: 0, what: 'Opening the chart drawer' }, error: '', slots: [], storage: 'ok', v: 0 };
  settings: Settings; world!: World; sim!: Sim; stage!: Stage; view!: GameView; hud!: Hud; input!: Input; audio!: AudioEngine; repo!: SaveRepo; chart!: HTMLCanvasElement;
  stats = { fps: 60, cpu: 0, sim: 0, tris: 0, worst: 0 }; debug = false; inGame = false; /** Only the test tools change this. */ timeScale = 1; /** Follows a list of points; used by the benchmark route. */ private pilot: { ai: AiDriver; route: P2[]; k: number; speed: number } | null = null;
  private subs = new Set<() => void>(); private acc = 0; private slow = 1; private replaySnap: SaveData | null = null; private pending: { t: number; f: () => void }[] = []; private hints = new Set<string>(); private resetT = 0; private beachT = 0; private seed = 1; private dyn = 1; private dynT = 0; private dynHold = 0; private menuShot = 0; private fresh = true; private savedAt = 0; private playT = 0; private freeT = 0;
  constructor(private canvas: HTMLCanvasElement, private hudRoot: HTMLElement) { let raw: unknown = null; try { raw = JSON.parse(localStorage.getItem('meridian.settings') ?? 'null'); } catch { /* corrupted or blocked storage falls back to defaults */ } this.settings = sanitize(raw); }

  // ---- Store for React ----
  subscribe = (f: () => void): (() => void) => { this.subs.add(f); return () => { this.subs.delete(f); }; };
  snapshot = (): UiState => this.ui;
  set(p: Partial<UiState>): void { this.ui = { ...this.ui, ...p, v: this.ui.v + 1 }; for (const f of [...this.subs]) f(); }
  touch(): void { this.set({}); }

  async boot(): Promise<void> {
    const tick = async (p: number, what: string): Promise<void> => { this.set({ boot: { p, what } }); await new Promise<void>((r) => { const c = new MessageChannel(); c.port1.onmessage = () => r(); requestAnimationFrame(() => c.port2.postMessage(0)); setTimeout(r, 60); }); };
    await tick(0.02, 'Opening the chart drawer'); this.stage = new Stage(this.canvas); await Promise.all([Physics.init(), document.fonts.load('600 40px "Josefin Sans"'), document.fonts.load('600 20px "Barlow"'), document.fonts.load('500 20px "Barlow Condensed"')].map((p) => Promise.resolve(p).catch(() => undefined))); await tick(0.04, 'Laying the streets'); this.world = new World(); this.sim = new Sim(this.world, 1);
    this.view = new GameView(this.stage, this.world, () => this.settings); await this.view.load(this.sim, tick); this.chart = drawChart(this.world); await tick(0.96, 'Inking the map');
    let store: Store; try { store = await IdbStore.open(); } catch { store = new MemoryStore(); this.set({ storage: 'memory' }); } this.repo = new SaveRepo(store);
    this.input = new Input(this.canvas, () => this.settings); this.hud = new Hud(this.hudRoot, this.chart, () => this.settings); this.audio = new AudioEngine(() => this.settings); this.hud.visible(false); await tick(0.98, 'Tuning the instruments'); this.audio.prepare(); this.bind(); this.applySettings(false); await this.refreshSlots();
    this.input.onLost = () => { if (this.ui.screen === 'play') this.pause(); }; document.addEventListener('visibilitychange', () => { if (document.hidden) { if (this.ui.screen === 'play') this.pause(); this.audio.suspend(true); } else this.audio.suspend(false); });
    window.addEventListener('resize', () => this.stage.engine.resize()); window.addEventListener('keydown', (e) => this.key(e)); for (const ev of ['pointerdown', 'keydown']) window.addEventListener(ev, () => this.audio.unlock(), { capture: true });
    this.stage.engine.onContextLostObservable.add(() => { if (this.inGame) this.autosave('Graphics reset'); this.input.unlock(); this.set({ screen: 'lost' }); }); window.addEventListener('pagehide', () => { if (this.inGame && this.ui.screen !== 'lost') this.autosave('Left the game'); });
    this.stage.scene.executeWhenReady(() => undefined); this.menuShot = 0; this.frame(STEP); await tick(1, 'Tide is in'); this.set({ screen: 'menu' }); this.stage.engine.runRenderLoop(() => this.frame(Math.min(0.1, this.stage.engine.getDeltaTime() / 1000)));
  }
  private async refreshSlots(): Promise<void> { try { this.set({ slots: await this.repo.list() }); } catch { this.set({ storage: 'memory' }); } }

  // ---- Sessions ----
  private replaceSim(seed: number): void { const old = this.sim; this.sim = new Sim(this.world, seed); this.view.bind(this.sim); this.bind(); old.events.clear(); old.phys.world.free(); this.acc = 0; }
  private bind(): void {
    const E = this.sim.events; this.hud.bind(this.sim); this.audio.bind(this.sim); this.applySettings(false);
    E.on('save', (s) => this.autosave(s.reason)); E.on('shop', (s) => this.open('shop', s.id)); E.on('ui', (u) => { if (u.kind === 'choice') { this.input.unlock(); this.input.release(); this.set({ screen: 'choice' }); } });
    E.on('mission', (m) => {
      if (m.phase === 'checkpoint') this.autosave(`Checkpoint: ${m.reason ?? ''}`);
      if (m.phase === 'complete') { const r: Result = { id: m.id, name: m.name, grade: m.grade!, reward: m.reward!, stats: m.stats!, next: m.next, replay: !!this.replaySnap }; this.later(1.3, () => { this.input.unlock(); this.set({ screen: 'result', result: r }); }); }
      if (m.phase === 'fail') { const M = this.sim.missions, f = { name: m.name, reason: m.reason ?? '', cp: M.hasCheckpoint ? M.checkpointLabel : '' }; this.later(this.sim.down ? 2.6 : 1.1, () => { this.input.unlock(); this.set({ screen: 'fail', fail: f }); }); }
    });
  }
  private later(sec: number, f: () => void): void { this.pending.push({ t: sec, f }); }
  start(difficulty: number): void {
    this.settings.difficulty = difficulty; this.persistSettings(); if (!this.fresh) this.replaceSim(++this.seed); this.fresh = false; this.hints.clear(); this.replaySnap = null; this.pending = []; this.inGame = true; this.enterPlay();
    this.view.rig.snap(); const p = this.sim.player.pos; this.view.rig.cine = { from: { x: -120, y: 34, z: -372 }, to: { x: p.x + 5.5, y: p.y + 2.4, z: p.z - 4.5 }, look: { x: p.x, y: p.y + 1.6, z: p.z }, t: 0, dur: this.settings.reducedMotion ? 0.05 : 5.5 };
    this.hud.banner('South Quay', 'Kittiwake Couriers, late shift. You are Rowan Vey and you are nearly on time.', 'story', 5.2); this.autosave('New game');
  }
  async load(slot: SlotId): Promise<void> {
    const l = await this.repo.load(slot).catch(() => null); if (!l) { this.set({ error: 'That save could not be read, and neither could its backups.' }); return; }
    this.resumeFrom(l.data); if (l.source !== 'primary') this.hud.toast('Save recovered', l.source === 'backup' ? 'The newest file was damaged, so the previous one was used.' : 'An interrupted save was completed.', 'warn');
  }
  private resumeFrom(d: SaveData): void { this.replaceSim(++this.seed); this.fresh = false; this.replaySnap = null; this.pending = []; this.sim.restore(d); this.inGame = true; this.hud.bind(this.sim); this.view.rig.snap(); this.enterPlay(); this.hud.banner('South Quay', d.reason, 'story', 3); }
  importSave(text: string): string { try { const d = this.repo.import(text); this.resumeFrom(d); return ''; } catch (e) { return e instanceof Error ? e.message : 'That file could not be read.'; } }
  exportSave(d: SaveData): void { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([this.repo.export(d)], { type: 'application/json' })); a.download = `meridian-run-day-${d.day}.json`; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000); }
  async saveTo(slot: SlotId): Promise<void> { try { await this.repo.save(slot, this.sim.serialize('Manual save')); await this.refreshSlots(); this.set({ error: '' }); } catch { this.set({ error: 'The browser refused to store the save. Export it to a file instead.' }); } }
  async removeSlot(slot: SlotId): Promise<void> { await this.repo.remove(slot).catch(() => undefined); await this.refreshSlots(); }
  private autosave(reason: string): void { if (!this.inGame || this.replaySnap) return; const d = this.sim.serialize(reason); this.savedAt = performance.now(); void this.repo.save('auto', d).then(() => this.refreshSlots(), () => this.hud.toast('Autosave failed', 'The browser refused to store it. Export a save from the pause menu.', 'warn')); }
  get canSave(): boolean { return this.inGame && !this.replaySnap; }
  toMenu(): void { if (this.replaySnap) this.endReplay(); this.autosave('Left the game'); this.inGame = false; this.fresh = false; this.pending = []; this.view.rig.cine = null; this.hud.visible(false); this.set({ screen: 'menu', error: '' }); }

  // ---- Screens ----
  private enterPlay(): void { this.input.release(); this.input.enabled = true; this.hud.visible(true); this.set({ screen: 'play', error: '' }); void this.input.lock(); this.canvas.focus(); }
  resume(): void { if (this.inGame) this.enterPlay(); }
  pause(): void { this.input.release(); this.input.unlock(); this.hud.wheel = null; this.set({ screen: 'pause' }); }
  open(s: Screen, shop = ''): void { this.input.release(); this.input.unlock(); this.hud.wheel = null; this.audio.ui('open'); this.set({ screen: s, back: this.ui.screen, shop, error: '' }); }
  close(): void { const s = this.ui.screen; this.audio.ui('close'); if (s === 'settings' || s === 'saves' || s === 'credits' || s === 'new' || s === 'replays') this.set({ screen: this.inGame ? 'pause' : 'menu', error: '' }); else if (s === 'result') this.closeResult(); else if (s !== 'choice' && s !== 'fail' && s !== 'menu') this.resume(); }
  private key(e: KeyboardEvent): void {
    const s = this.ui.screen; if (e.code === 'Backquote') { this.debug = !this.debug; return; } if (e.repeat) return;
    if (e.code === 'Escape') { if (s === 'play') this.pause(); else if (s !== 'boot' && s !== 'lost' && !document.querySelector('.bind.wait')) this.close(); return; }
    if (s === 'map' && e.code === (this.settings.keys.map ?? 'KeyM') || s === 'phone' && e.code === (this.settings.keys.phone ?? 'KeyP')) this.close(); if (s === 'choice' && /^Digit[1-3]$/.test(e.code)) this.choose(+e.code.slice(5) - 1);
  }
  choose(i: number): void { const c = this.sim.missions.choice, o = c?.options[i]; if (!o || (o.cost && !this.sim.spend(o.cost, o.label))) return; this.sim.missions.choose(i); if (!this.sim.missions.choice) this.resume(); }
  closeResult(): void { if (this.replaySnap) this.endReplay(); this.set({ result: null }); this.resume(); }
  failAction(a: 'retry' | 'restart' | 'abandon' | 'free'): void {
    const M = this.sim.missions, c = CONTACTS.find((q) => q.id === M.failed?.def.contact); this.set({ fail: null }); if (a === 'retry') M.retry(); else if (a === 'restart') M.restart(); else { const replay = !!this.replaySnap; M.abandon(); if (replay) this.endReplay(); else { if (this.sim.down) this.sim.revive(); if (a === 'abandon' && c) this.sim.placePlayer({ x: c.x + Math.sin(c.yaw) * 2.5, z: c.z + Math.cos(c.yaw) * 2.5 }, c.yaw + Math.PI); } }
    this.view.rig.snap(); this.resume();
  }
  abandonMission(): void { const r = !!this.replaySnap; this.sim.missions.abandon(); if (r) this.endReplay(); this.resume(); }
  startActivity(k: 'courier' | 'circuit' | 'recovery'): void { const M = this.sim.missions; if (M.active || this.sim.police.tier) return; M.start(k === 'courier' ? M.courierRun() : k === 'circuit' ? M.circuit() : M.recovery()); this.resume(); }
  /** Replays run from a clean loadout; the real save waits untouched and only grades come back. */
  replay(def: MissionDef): void { if (this.sim.missions.active || this.sim.police.tier) return; this.replaySnap = this.sim.serialize('Before replay'); const inv = freshInventory(); inv.medkits = 2; this.sim.player.inv = inv; this.sim.player.drawn = false; this.sim.player.actor.health = 100; if (def.id === 'first-shift') this.sim.spawnBike(); this.sim.missions.start(def, true); this.view.rig.snap(); this.resume(); }
  private endReplay(): void { const s = this.replaySnap; if (!s) return; this.replaySnap = null; const done = this.sim.missions.completed; this.replaceSim(++this.seed); this.sim.restore({ ...s, completed: { ...done } }); this.hud.bind(this.sim); this.view.rig.snap(); this.autosave('Replay finished'); }
  get replaying(): boolean { return !!this.replaySnap; }
  setWaypoint(p: { x: number; z: number } | null): void { this.hud.waypoint = p; this.touch(); }

  // ---- Settings ----
  change(p: Partial<Settings>): void { this.settings = { ...this.settings, ...p }; this.persistSettings(); this.applySettings('quality' in p || 'scale' in p || 'dynamicRes' in p); this.touch(); }
  private persistSettings(): void { try { localStorage.setItem('meridian.settings', JSON.stringify(this.settings)); } catch { /* private windows may refuse */ } }
  private applySettings(video: boolean): void {
    const s = this.settings, S = this.sim; if (video || !this.stage.shadows) { this.dyn = 1; this.view.applySettings(); } else this.view.fx.reduced = s.reducedFlash;
    S.traffic.target = Math.round(24 * s.traffic); S.peds.target = Math.round(60 * s.peds); S.difficulty = s.difficulty; S.missions.easyLocks = s.easyLocks; const R = document.documentElement; R.style.setProperty('--ui', String(s.uiScale)); document.body.classList.toggle('rm', s.reducedMotion);
    R.style.setProperty('--coral', s.colorblind === 'deutan' ? '#f08a24' : s.colorblind === 'tritan' ? '#ef4f6b' : '#ef6549'); R.style.setProperty('--copper', s.colorblind === 'deutan' ? '#5aa9e6' : s.colorblind === 'tritan' ? '#4fb8c9' : '#58b7a4'); this.audio.mix();
  }
  /** Lowers internal resolution when frames run long, and recovers slowly so it never flickers between levels. */
  private dynamic(dt: number): void {
    const s = this.settings; if (!s.dynamicRes || this.ui.screen === 'boot') return; this.dynT += dt; this.dynHold -= dt; if (this.dynT < 1.5) return; this.dynT = 0; const f = this.stats.fps; let d = this.dyn; if (f < 48 && d > 0.6) { d -= 0.1; this.dynHold = 20; } else if (f > 57 && d < 1 && this.dynHold <= 0) { d += 0.1; this.dynHold = 8; } d = clamp(d, 0.6, 1);
    if (Math.abs(d - this.dyn) > 0.01) { this.dyn = d; this.stage.engine.setHardwareScalingLevel(1 / (PRESETS[s.quality].scale * s.scale * d)); }
  }

  // ---- Loop ----
  frame(dt: number): void {
    const t0 = performance.now(), scr = this.ui.screen, play = scr === 'play', sim = this.sim, inp = this.input, menu = !this.inGame, cine = !!this.view.rig.cine; if (scr === 'lost') return;
    if (play) { for (const p of [...this.pending]) { p.t -= dt; if (p.t <= 0) { this.pending.splice(this.pending.indexOf(p), 1); p.f(); } } this.playT += dt; this.keys(dt); }
    const run = this.ui.screen === 'play' || menu; this.slow += ((this.hud.wheel ? 0.18 : 1) - this.slow) * Math.min(1, dt * 14); if (run) { this.acc += dt * this.slow * this.timeScale; let n = 0; while (this.acc >= STEP && n++ < 5) { const v = sim.player.vehicle, r = this.view.rig, i = inp.sample(!!v, STEP, sim.player.actor.crouch); if (menu || cine) { i.mx = i.mz = 0; i.throttle = i.brake = i.steer = 0; i.interact = i.jump = i.vehicle = i.fire = i.firePressed = i.melee = i.throwPressed = i.crouch = i.reload = i.holster = i.aim = false; }
      if (this.hud.wheel) i.fire = i.firePressed = i.aim = false; if (this.pilot && v) this.steerPilot(i, v); i.camYaw = r.yaw; i.camPitch = r.pitch; i.aimPoint = r.aimPoint; if (sim.missions.lock) { if (i.interact) { const h = sim.missions.tapLock(); if (h) { this.hud.lockFlash(h === 'hit'); this.audio.ui(h === 'hit' ? 'pin' : 'miss'); } } i.interact = i.interactHeld = false; } if (v) v.assist = this.settings.assist; sim.step(i); inp.consume(); this.reset(i.resetHeld); this.acc -= STEP; if (sim !== this.sim) return; } if (this.acc > STEP * 5) this.acc = 0; }
    const t1 = performance.now(); if (menu) this.attract(); const look = { dx: play && !this.hud.wheel ? inp.dx : 0, dy: play && !this.hud.wheel ? inp.dy : 0, aim: play && !this.hud.wheel && inp.aiming && sim.player.drawn, back: play && !!sim.player.vehicle && inp.held('shoulder') }; inp.dx = inp.dy = 0;
    this.view.frame(sim, run ? this.acc / STEP : 1, run ? dt * this.slow : 0, look, run); this.audio.frame(sim, this.view, dt, run && !menu, scr);
    if (this.inGame) { const S = this.stats; this.hud.root.dataset['on'] = cine || scr === 'map' || scr === 'result' || scr === 'fail' ? '0' : '1'; this.hud.frame(sim, this.view, run ? dt : 0, { fps: S.fps, radio: this.audio.station, debug: this.debug ? `${S.fps.toFixed(0)} fps  cpu ${S.cpu.toFixed(1)} ms  sim ${S.sim.toFixed(2)} ms  tris ${(S.tris / 1e6).toFixed(2)}M  res ${(this.dyn * 100).toFixed(0)}%  cars ${sim.vehicles.length}  people ${sim.actors.length}  seed ${this.world.seed}` : '' }); }
    const S = this.stats, t2 = performance.now(); S.cpu += (t2 - t0 - S.cpu) * 0.05; S.sim += (t1 - t0 - S.sim) * 0.05; S.fps += ((dt > 0 ? 1 / dt : 60) - S.fps) * 0.05; S.tris = this.stage.scene.getActiveIndices() / 3; if (run) this.dynamic(dt);
  }
  autopilot(route: P2[] | null, speed = 14): void { const v = this.sim.player.vehicle; this.pilot = route && v ? { ai: new AiDriver(v, this.world, this.sim.phys), route, k: 0, speed } : null; }
  private steerPilot(i: PlayerInput, v: Vehicle): void {
    const p = this.pilot!, g = p.route[p.k % p.route.length]!; if (p.ai.follow(STEP, g, p.speed, 2.5) < 14) p.k++;
    i.throttle = v.ctl.throttle; i.brake = v.ctl.brake; i.steer = v.ctl.steer; i.hand = v.ctl.hand;
  }
  private attract(): void {
    const r = this.view.rig; if (r.cine && r.cine.t < r.cine.dur - 0.05) return; const S: [number, number, number, number, number, number, number, number, number][] = [[-168, 7, -262, -164, 5, -228, -194, 2.5, -240], [-150, 9, -300, -100, 11, -285, -116, 14, -192], [-250, 60, 60, -300, 74, 120, 40, 6, -160], [300, 14, -290, 330, 10, -350, 250, 18, -400], [-52, 5, 20, -40, 24, -20, 10, 40, 220]]; const q = S[this.menuShot++ % S.length]!, h = (x: number, z: number): number => Math.max(0, this.world.height(x, z)); r.cine = { from: { x: q[0], y: q[1] + h(q[0], q[2]), z: q[2] }, to: { x: q[3], y: q[4] + h(q[3], q[5]), z: q[5] }, look: { x: q[6], y: q[7] + h(q[6], q[8]), z: q[8] }, t: 0, dur: 17 };
  }
  private reset(held: boolean): void {
    const n = this.sim.missions.node, v = this.sim.player.vehicle; this.beachT = v && !v.stalled && v.speed < 0.7 && v.ctl.throttle + v.ctl.brake > 0.5 ? this.beachT + STEP : Math.max(0, this.beachT - STEP * 0.3);
    if (!held || !v) { this.resetT = 0; return; } this.resetT += STEP; if (this.resetT < 0.9) return; this.resetT = -2; if (n?.t !== 'gates') { if (this.sim.freeVehicle()) { this.beachT = 0; this.hud.toast('Back on its wheels', 'Moved to open ground', 'info'); } return; }
    const R = this.sim.world.roads, e = R.nearestEdge(v.pos.x, v.pos.z), g = this.sim.missions.markers[0], A = R.nodes[e.edge.a]!, x = A.x + e.edge.dx * e.t, z = A.z + e.edge.dz * e.t, s = g && e.edge.dx * (g.x - x) + e.edge.dz * (g.z - z) < 0 ? -1 : 1, off = 2 * s;
    v.teleport(x + e.edge.dz * off, z - e.edge.dx * off, yawOf(e.edge.dx * s, e.edge.dz * s)); this.sim.missions.racePenalty(); this.hud.toast('Reset to the road', 'Five seconds added', 'warn');
  }
  private keys(dt: number): void {
    const i = this.input, p = this.sim.player, r = this.view.rig, h = this.hud, v = p.vehicle; if (r.cine) { if (i.take('skip') || i.take('jump') || i.take('interact')) r.cine = null; return; }
    if (i.take('map')) return this.open('map'); if (i.take('phone')) return this.open('phone'); if (i.take('camera') && v) { r.mode = (r.mode + 1) % 3; h.toast(['Near camera', 'Far camera', 'Hood camera'][r.mode]!, '', 'info'); } if (i.pressed('shoulder') && !v) { i.take('shoulder'); r.side *= -1; }
    if (i.take('gadget')) { p.gadget = p.gadget === 'smoke' ? 'chirper' : 'smoke'; this.audio.ui('tick'); } if (i.take('medkit') && !p.heal()) h.toast(p.inv.medkits ? 'Already healthy' : 'No medkits', p.inv.medkits ? '' : 'Buy more at Brightwater Provisions.', 'info'); if (i.take('waypoint')) h.waypoint = null; if (i.take('skip')) this.sim.missions.skip(); if (v && i.take('radio')) this.change({ station: (this.settings.station + 1) % 3 });
    if (i.take('slot1')) p.select('melee'); if (i.take('slot2')) p.select('sidearm'); if (i.take('slot3')) { if (p.inv.long) p.select('long'); else h.toast('No long weapon', 'The equipment locker at the garage sells them.', 'info'); }
    if (i.aimPressed && !p.drawn && !p.actor.swimming) { p.drawn = true; if (p.slot === 'melee' || v) p.slot = 'sidearm'; }
    const on = i.held('wheel'); if (on && !h.wheel && !this.sim.down) { const it = this.wheelItems(); h.wheel = { items: it, x: 0, y: 0, pick: Math.max(0, it.findIndex((q) => q.on)) }; this.audio.ui('open'); } else if (on && h.wheel) { h.wheelMove(i.dx, i.dy); if (i.wheel) h.wheelStep(Math.sign(i.wheel)); } else if (!on && h.wheel) { h.wheel.items[h.wheel.pick]?.use(); h.wheel = null; this.audio.ui('close'); } else if (i.wheel && !v) { const o = this.wheelItems().filter((q) => q.tag === 'lethal' || q.tag === 'nonlethal'), k = o.findIndex((q) => q.on); o[(k + Math.sign(i.wheel) + o.length) % o.length]?.use(); } i.wheel = 0;
    this.freeT = i.locked || i.freeLook ? 0 : this.freeT + dt; if (this.freeT > 0.8) h.hint('Click the view to steer the camera with the mouse.', 0.4);
    this.teach(dt);
  }
  private wheelItems(): WheelItem[] {
    const p = this.sim.player, I = p.inv, w = (id: WeaponId): WheelItem => { const s = WEAPONS[id]; return { id, name: s.name, sub: s.blurb, tag: s.lethal ? 'lethal' : 'nonlethal', n: s.mag ? `${I.mag[id]} / ${I.ammo[id]}` : '', on: p.drawn && p.weapon === id, use: () => { if (id === 'baton') p.select('melee'); else this.sim.equip(id); } }; }, g = (id: GadgetId): WheelItem => ({ id, name: GADGETS[id].name, sub: GADGETS[id].blurb, tag: 'gadget', n: `×${I.gadgets[id]}`, on: false, use: () => { p.gadget = id; } });
    return [{ id: 'none', name: 'Empty hands', sub: 'Put everything away. People relax.', tag: 'item', n: '', on: !p.drawn, use: () => { p.drawn = false; } }, w('baton'), ...I.owned.filter((q) => WEAPONS[q].slot === 'sidearm').map(w), ...I.owned.filter((q) => WEAPONS[q].slot === 'long').map(w), g('chirper'), g('smoke'), { id: 'med', name: 'Medkit', sub: 'Restores 60 health.', tag: 'item', n: `×${I.medkits}`, on: false, use: () => { p.heal(); } }];
  }
  /** Contextual teaching: each tip appears once, when it is first useful. */
  private teach(_dt: number): void {
    const S = this.sim, p = S.player, v = p.vehicle, h = this.hud, k = h.key.bind(h), M = S.missions; if (h.hinting || S.down || S.time < 1) return; const T: [string, boolean, string][] = [
      ['move', this.playT > 0.6 && !v && S.playTime < 60, `${k('forward')}${k('left')}${k('back')}${k('right')} walk, mouse looks around. Hold ${k('sprint')} to run.`], ['talk', S.playTime > 9 && !M.active && !M.completed['first-shift'], `Imre is waiting by the depot door. Follow the coral marker and press ${k('interact')} to talk.`],
      ['ride', M.nodeId === 'bike', `Walk up to the Kite and press ${k('interact')} to get on. ${k('vehicle')} gets you off again.`], ['drive', !!v, `${k('forward')} throttle, ${k('back')} brake and reverse, ${k('handbrake')} handbrake. The coral line on the map is your route.`], ['cam', !!v && v.speed > 12 && this.hints.has('drive'), `${k('camera')} changes the camera, ${k('shoulder')} looks back, ${k('radio')} switches the radio.`],
      ['theft', !v && !!S.prompt?.warn && S.prompt.text.startsWith('Take'), 'You can take most vehicles, but owners and bystanders report theft. Quiet streets have fewer witnesses.'], ['alert', S.police.tier > 0, 'The wardens know something happened. Break line of sight, leave the dashed search area, and stay hidden until the lamps go out.'], ['sneak', !!M.active?.area && !v && dist2(p.pos.x, p.pos.z, M.active.area.x, M.active.area.z) < 45, `${k('crouch')} sneaks. ${k('vehicle')} from behind drops a guard quietly. ${k('throw')} throws a chirper to lead them away.`],
      ['wheel', S.playTime > 90 && !v && M.completed['first-shift'] !== undefined, `Hold ${k('wheel')} for weapons and gadgets. Right mouse aims; the stun projector is nonlethal.`], ['hurt', p.actor.health < 50 && p.inv.medkits > 0, `${k('medkit')} uses a medkit. Health only restores itself up to a point.`], ['phone', !!M.completed['first-shift'] && !M.active, `${k('phone')} opens your phone for courier runs, races and recovery calls. ${k('map')} opens the chart; click it to set a waypoint.`],
      ['swim', p.actor.swimming, `Swim to a wall and press ${k('jump')} to climb out. The pilot boat fetches you if you stay in too long.`], ['beach', this.beachT > 2.2, `Stuck? Hold ${k('reload')} to put the vehicle back on open ground.`], ['garage', dist2(p.pos.x, p.pos.z, siteById('garage').x, siteById('garage').z) < 30 && !!v, 'Drive into a bay to repair, respray or store a vehicle. A respray clears its description.'],
    ]; for (const [id, on, html] of T) if (on && !this.hints.has(id)) { this.hints.add(id); h.hint(html, id === 'alert' || id === 'sneak' ? 9 : 7.5); break; }
  }
  get story(): { def: MissionDef; state: 'done' | 'next' | 'locked'; grade: string }[] { const M = this.sim.missions, n = M.storyNext(); return STORY.map((def) => ({ def, state: M.completed[def.id] ? 'done' : def === n ? 'next' : 'locked', grade: M.completed[def.id]?.grade ?? '' })); }
  get lastSave(): number { return this.savedAt; }
}
