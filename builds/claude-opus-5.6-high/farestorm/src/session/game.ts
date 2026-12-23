/** Session runner: fixed-step loop, mode routing, pause, results, persistence hooks. */
import { Engine } from "@babylonjs/core/Engines/engine";
import { yawOf } from "../core/math";
import type { GameEvent } from "../core/events";
import { GameAudio } from "../audio/audio";
import { addScore, defaultSettings, Settings, Store } from "../persistence/store";
import { Quality, View } from "../render/view";
import { Bot, BOTS } from "../sim/bot";
import { DT, initPhysics } from "../sim/physics";
import { Results, Sim } from "../sim/sim";
import { Controls } from "../ui/controls";
import { Hud } from "../ui/hud";
import { NO_INPUT } from "../vehicle/input";
import type { TaxiId } from "../vehicle/taxis";
import { buildCity, City } from "../world/city";
import { Nav } from "../world/nav";
import { LESSONS, ModeId, MODES, TRIALS } from "./modes";
import { GhostRecorder, ghostAt } from "./replay";

export type Screen = "loading" | "menu" | "garage" | "trials" | "school" | "records" | "settings" | "credits" | "play" | "pause" | "results" | "map" | "error";
export interface AppState { screen: Screen; progress: number; step: string; results: Results | null; place: number; newBest: boolean; error: string; back: Screen; toast: string; rev: number; unlocked: string[] }
export interface StartOpts { mode: ModeId; trial?: number; lesson?: number }
const tick = (): Promise<void> => new Promise((r) => setTimeout(r, 0));

export class Game {
  state: AppState = { screen: "loading", progress: 0, step: "Waking the harbour", results: null, place: 0, newBest: false, error: "", back: "menu", toast: "", rev: 0, unlocked: [] };
  readonly store = new Store(); readonly audio = new GameAudio(); controls!: Controls; view!: View; city!: City; nav!: Nav; hud!: Hud; sim: Sim | null = null; engine!: Engine;
  private subs = new Set<() => void>(); private last = 0; private acc = 0; private orbit = 0.9; private opts: StartOpts = { mode: "attract" }; private rec: GhostRecorder | null = null; private endT = 0; /** Real driving seconds since first input. The trial clock pauses at pickups, so ghosts cannot use it. */ private driven = 0; private bot: Bot | null = null; private slow = 0; private frames = 0; private params = new URLSearchParams(location.search); private hitStop = 0; private toastT = 0; fps = 60; private settled = 0;
  constructor(private canvas: HTMLCanvasElement, private hudRoot: HTMLElement) {}

  subscribe = (f: () => void): (() => void) => { this.subs.add(f); return () => this.subs.delete(f); };
  get = (): AppState => this.state;
  set(p: Partial<AppState>): void { this.state = { ...this.state, ...p, rev: this.state.rev + 1 }; for (const f of this.subs) f(); }
  get settings(): Settings { return this.store.data.settings; }

  async boot(): Promise<void> {
    try {
      const probe = document.createElement("canvas").getContext("webgl2"); if (!probe) { this.fail("Farestorm needs WebGL 2. Try a current version of Chrome, Edge or Firefox with hardware acceleration switched on."); return; } probe.getExtension("WEBGL_lose_context")?.loseContext(); if (typeof WebAssembly === "undefined") { this.fail("Farestorm needs WebAssembly, which this browser has turned off."); return; }
      this.set({ progress: 0.08, step: "Reading the logbook" }); await this.store.load(); await Promise.race([Promise.all([document.fonts.load("72px Bungee"), document.fonts.load("italic 700 30px 'Barlow Condensed'")]), new Promise((r) => setTimeout(r, 4000))]);
      this.set({ progress: 0.2, step: "Starting engines" }); await initPhysics(); await tick(); this.set({ progress: 0.35, step: "Paving Galeport" }); await tick(); this.city = buildCity(); this.nav = new Nav(this.city);
      this.set({ progress: 0.5, step: "Painting shopfronts" }); await tick(); this.engine = new Engine(this.canvas, false, { preserveDrawingBuffer: this.params.has("debug"), stencil: false, powerPreference: "high-performance", audioEngine: false } as ConstructorParameters<typeof Engine>[2]); this.engine.onContextLostObservable.add(() => this.fail("The graphics device was reset. Reload to carry on: your records are safe."));
      this.view = new View(this.engine, this.city); this.set({ progress: 0.78, step: "Waxing the taxi" }); await tick();
      this.controls = new Controls(this.canvas, this.settings); this.controls.onAnyInput = () => this.audio.unlock(); this.controls.onPadChange = (on) => { this.toast(on ? "Gamepad connected" : "Gamepad disconnected"); if (!on && this.state.screen === "play") this.pause(); };
      this.hud = new Hud(this.hudRoot, this); this.applySettings(); this.spawn({ mode: "attract" }); this.view.scene.executeWhenReady(() => undefined); addEventListener("resize", () => this.engine.resize()); document.addEventListener("visibilitychange", () => { if (document.hidden && this.state.screen === "play") this.pause(); this.audio.suspend(document.hidden); });
      this.view.render(this.sim!, 1, 0.016, { orbit: this.orbit, dist: 8, h: 2, aim: 0.6, shift: 1.6 }, { show: false, direct: false }); await Promise.race([this.view.scene.whenReadyAsync(), new Promise((r) => setTimeout(r, 15000))]);
      this.set({ progress: 1, step: "Ready", screen: "menu" }); if (this.store.recovered) this.toast("Your save was damaged, so a fresh one was started."); if (this.store.volatile) this.toast("Storage is blocked: records last until you close this tab."); this.last = performance.now(); this.engine.runRenderLoop(() => this.frame());
      const m = this.params.get("mode") as ModeId | null; if (m && MODES[m]) this.start({ mode: m, trial: Number(this.params.get("trial") ?? 0), lesson: Number(this.params.get("lesson") ?? 0) });
    } catch (e) { console.error(e); this.fail(`Something went wrong while starting: ${(e as Error).message}`); }
  }
  fail(error: string): void { this.engine?.stopRenderLoop(); this.set({ screen: "error", error }); }
  toast(t: string): void { this.toastT = 3.2; this.set({ toast: t }); }
  go(screen: Screen): void { this.audio.ui(screen === "menu" ? "back" : "ok"); this.set({ screen, back: screen === "settings" ? this.state.screen : this.state.back }); if (["menu", "garage"].includes(screen) && this.sim?.mode.id !== "attract") this.spawn({ mode: "attract" }); }

  applySettings(): void {
    const s = this.settings, q = (this.params.get("quality") as Quality | null) ?? (s.quality === "auto" ? this.autoQ : s.quality); if (this.view.quality !== q) this.view.setQuality(q); this.controls.s = s; const c = this.view.camera; c.fovScale = s.fov; c.shakeScale = s.shake; c.reduced = s.reducedMotion; this.view.reduced = s.reducedMotion || s.photosafe; this.audio.setMix(s); this.hud?.apply(s); document.documentElement.dataset.motion = s.reducedMotion ? "reduced" : "full"; document.documentElement.dataset.cb = s.colorblind ? "1" : "0"; this.store.touch(); this.set({});
  }
  private autoQ: Quality = "high";
  resetSettings(): void { this.store.data.settings = defaultSettings(); this.applySettings(); }
  setTaxi(taxi: TaxiId, paint: string): void { this.store.data.taxi = taxi; this.store.data.paint = paint; this.store.touch(); this.view.setTaxi(taxi, paint); if (this.sim?.mode.id === "attract" && this.sim.opt.taxi !== taxi) this.spawn({ mode: "attract" }); this.audio.ui("ok"); this.set({}); }
  /** Handling types unlock through early play, never grind. */
  unlocked(t: TaxiId): boolean { const d = this.store.data; return t === "breaker" || (t === "gull" ? d.lessons.length >= 3 || d.totalFares >= 3 : Object.values(d.trials).some((q) => q.medal !== "none") || (d.best.arcade ?? []).concat(d.best.quick ?? []).some((r) => r.rank !== "D")); }

  private spawn(o: StartOpts): void {
    const d = this.store.data, s = this.settings, M = { ...MODES[o.mode], trial: o.trial, lesson: o.lesson }, comp = o.mode === "trial", old = this.sim, seed = this.params.has("seed") ? Number(this.params.get("seed")) : comp ? TRIALS[o.trial ?? 0].seed : (Math.random() * 1e9) | 0;
    // Trials always run at the authored density so every attempt is comparable.
    this.opts = o; this.sim = new Sim({ city: this.city, nav: this.nav, mode: M, taxi: d.taxi, seed, density: comp || o.mode === "school" ? undefined : Math.round(M.density * s.traffic), crowd: Math.round(M.crowd * s.crowd), assists: { easyDrift: s.easyDrift }, discovered: d.shortcuts, hub: o.mode === "attract" ? 2 : undefined }); this.sim.record = o.mode !== "attract" && o.mode !== "school";
    this.view.setTaxi(d.taxi, d.paint); this.view.attach(this.sim); old?.dispose(); this.acc = 0; this.driven = 0; this.endT = 0; this.rec = comp ? new GhostRecorder() : null; const g = comp ? d.ghosts[TRIALS[o.trial ?? 0].id] : undefined; this.view.setGhost(g ? g.taxi : null); this.bot = this.params.has("bot") && o.mode !== "attract" ? new Bot(BOTS[(this.params.get("bot") as keyof typeof BOTS) || "fast"] ?? BOTS.fast) : null; this.hud.attach(this.sim);
  }
  start(o: StartOpts): void { this.audio.unlock(); this.audio.ui("go"); this.spawn(o); this.controls.flush(); this.set({ screen: "play", results: null, unlocked: [] }); (document.activeElement as HTMLElement | null)?.blur(); this.canvas.focus(); }
  restart(): void { this.start(this.opts); }
  pause(): void { if (this.state.screen === "play") { this.audio.ui("back"); this.set({ screen: "pause" }); } }
  resume(): void { this.controls.flush(); this.last = performance.now(); this.set({ screen: "play" }); }
  quit(): void { this.spawn({ mode: "attract" }); this.set({ screen: "menu" }); this.audio.ui("back"); }

  private frame(): void {
    const now = performance.now(), dt = Math.min(0.1, (now - this.last) / 1000); this.last = now; const sim = this.sim; if (!sim) return; const sc = this.state.screen, playing = sc === "play"; this.fps += (1 / Math.max(dt, 0.001) - this.fps) * 0.05;
    if (this.toastT > 0) { this.toastT -= dt; if (this.toastT <= 0) this.set({ toast: "" }); }
    const c = this.controls, inp = c.read(dt); c.enabled = playing;
    if (playing || sc === "pause" || sc === "map") { if (c.take("pause")) { if (sc === "map" || sc === "pause") this.resume(); else this.pause(); } if (c.take("map") && sc !== "pause") { if (sc === "map") this.resume(); else this.set({ screen: "map" }); } if (playing && c.take("camera")) { const m = this.view.camera; m.mode = m.mode === "near" ? "far" : m.mode === "far" ? "bumper" : "near"; } } else c.flush();
    const run = playing || sim.mode.id === "attract"; let drive = playing ? inp.drive : NO_INPUT;
    if (run && !sim.over) {
      this.acc += this.hitStop > 0 ? 0 : dt; this.hitStop -= dt; let n = 0;
      while (this.acc >= DT && n < 6) { if (this.bot && playing) drive = this.bot.drive(sim); sim.step(drive); this.view.capture(sim); if (sim.started) this.driven += DT; if (this.rec && sim.started) { const t = sim.taxi; this.rec.add(t.pos.x, t.pos.y, t.pos.z, yawOf(t.rot), Math.asin(Math.max(-1, Math.min(1, t.fwd.y)))); } this.acc -= DT; n++; } if (n === 6) this.acc = 0;
      for (const e of sim.drain()) this.event(e, sim);
    } else if (sim.over && playing) { this.endT += dt; if (this.endT > (sim.mode.id === "school" ? 0.2 : 1.7)) this.end(); }
    if (this.rec && sim.mode.id === "trial") { const g = this.store.data.ghosts[TRIALS[sim.mode.trial ?? 0].id]; this.view.ghostPose(g && sim.started ? ghostAt(g, this.driven) : null); }
    this.orbit += dt * 0.12; const still = sim.mode.id === "attract" || sc === "results"; const garage = sc === "garage";
    this.view.render(sim, run && !sim.over ? Math.min(1, this.acc / DT) : 1, dt, still ? { orbit: this.orbit + (garage ? 0.6 : 0), dist: garage ? 6.2 : 7.6, h: garage ? 1.6 : 1.9, aim: garage ? 0.35 : 1.1, shift: innerWidth > 1000 ? (garage ? 1.5 : 2.1) : 0 } : { ...inp.cam }, { show: playing || sc === "pause" || sc === "map", direct: this.settings.directArrow });
    this.hud.update(dt, sc, inp.drive); this.audio.intensity = sim.mode.id === "attract" ? 0 : 1 + Math.min(2, sim.score.tier); this.audio.drive(playing && !sim.over ? sim : null, drive.throttle, playing && drive.horn); this.watch(dt, playing);
  }
  /** One-way automatic quality step when the frame budget is missed for a sustained spell. */
  private watch(dt: number, playing: boolean): void { if (this.settings.quality !== "auto" || this.params.has("quality") || document.hidden) return; this.settled += dt; if (this.settled < 3 || !playing) return; this.frames++; if (dt > 1 / 50) this.slow++; if (this.frames >= 150) { if (this.slow > 52 && this.autoQ !== "low") { this.autoQ = this.autoQ === "high" ? "medium" : "low"; this.view.setQuality(this.autoQ); this.toast(`Graphics eased to ${this.autoQ} to keep things smooth`); this.settled = 0; } this.frames = this.slow = 0; } }
  private event(e: GameEvent, sim: Sim): void {
    if (sim.mode.id === "attract") return; this.view.onEvent(e, sim); this.audio.event(e); this.hud.event(e, sim); const d = this.store.data;
    if (e.t === "collision") { this.controls.rumble(Math.min(1, e.impact / 16), 160); if (e.hard && !this.settings.reducedMotion) this.hitStop = 0.05; } if (e.t === "land") this.controls.rumble(0.5, 120);
    if (e.t === "shortcut" && e.first) { const id = sim.city.shortcuts[e.index].def.id; if (!d.shortcuts.includes(id)) { d.shortcuts.push(id); this.store.touch(); } }
    if (e.t === "delivered") { d.totalFares++; this.store.touch(); } if (e.t === "lesson" && !d.lessons.includes(LESSONS[e.index].id)) { d.lessons.push(LESSONS[e.index].id); this.store.touch(); }
  }
  private end(): void {
    const sim = this.sim!, d = this.store.data, r = sim.results(), before = (["gull", "tempest"] as TaxiId[]).filter((t) => !this.unlocked(t)); if (sim.mode.id === "school") { this.quit(); this.set({ screen: "school" }); return; } let place = 0, newBest = false; d.shifts++;
    if (r.mode === "trial") { const id = TRIALS[r.trial!].id, b = d.trials[id]; if (r.failed === 0 && (!b || r.seconds < b.time)) { d.trials[id] = { time: r.seconds, medal: r.medal! }; newBest = true; if (this.rec) d.ghosts[id] = { v: 1, taxi: r.taxi, time: r.seconds, data: this.rec.data }; } }
    else if (!this.bot) { place = addScore(d, r.mode, { score: r.score, rank: r.rank, deliveries: r.deliveries, taxi: r.taxi, date: new Date().toISOString().slice(0, 10), assisted: this.settings.easyDrift || this.settings.traffic < 1 }); newBest = place === 1 && r.score > 0; }
    const unlocked = before.filter((t) => this.unlocked(t)); this.store.flush(); this.set({ screen: "results", results: r, place, newBest, unlocked });
  }
}
