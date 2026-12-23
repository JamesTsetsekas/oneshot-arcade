import { GameSession } from '../session/game';
import type { Character } from '../progression/character';
import { createCharacter } from '../progression/character';
import type { ClassId } from '../content/stats';
import type { ZoneId, ZonePlan } from '../world/plan';
import type { WorldObj } from '../sim/types';
import type { SimEvent } from '../core/events';
import { SaveRepo, type Broken, type Slot } from '../persistence/save';
import { GameAudio } from '../audio/audio';
import { View } from '../render/view';
import { Overlay } from '../render/overlay';
import { Input } from './input';
import { cleanSettings, defaultSettings, type Settings } from './settings';
import type { Bot } from '../session/bot';
import PlanWorker from '../world/worker?worker&inline';

export type Screen = 'boot' | 'menu' | 'create' | 'characters' | 'settings' | 'credits' | 'game';
export interface Toast { id: number; text: string; tone: 'info' | 'good' | 'bad'; t: number }

/** Generates zones on a worker so loading never freezes the frame; falls back to the main thread if workers are unavailable. */
export class PlanSource {
  private w: Worker | null = null; private wait = new Map<number, { ok: (p: ZonePlan) => void; no: (e: Error) => void }>(); private n = 0; private cache = new Map<string, Promise<ZonePlan>>();
  constructor() { try { this.w = new PlanWorker(); this.w.onmessage = (e: MessageEvent<{ key: number; plan?: ZonePlan; error?: string }>) => { const q = this.wait.get(e.data.key); this.wait.delete(e.data.key); if (e.data.plan) q?.ok(e.data.plan); else q?.no(new Error(e.data.error ?? 'worker')); }; this.w.onerror = () => { this.w = null; for (const q of this.wait.values()) q.no(new Error('worker')); this.wait.clear(); }; } catch { this.w = null; } }
  private make(id: ZoneId, seed: number, veteran: boolean): Promise<ZonePlan> { const sync = async () => (await import('../world/index')).buildZone(id, seed, veteran); if (!this.w) return sync(); return new Promise<ZonePlan>((ok, no) => { const key = ++this.n; this.wait.set(key, { ok, no }); this.w!.postMessage({ key, id, seed, veteran }); }).catch(sync); }
  get = (id: ZoneId, seed: number, veteran: boolean) => { const k = `${id}:${seed}:${veteran}`, c = this.cache.get(k); if (c) { this.cache.delete(k); return c; } return this.make(id, seed, veteran); };
  /** Build the likely next zone early. */
  warm(id: ZoneId, seed: number, veteran: boolean) { const k = `${id}:${seed}:${veteran}`; if (!this.cache.has(k)) this.cache.set(k, this.make(id, seed, veteran)); }
}

/** Composition root: owns the session, renderer, audio, input and storage, and runs the frame loop. */
export class Runtime {
  screen: Screen = 'boot'; prev: Screen = 'menu'; settings: Settings = defaultSettings(); repo!: SaveRepo; audio: GameAudio; view: View | null = null; overlay: Overlay | null = null; input: Input | null = null; session: GameSession | null = null; plans = new PlanSource(); slots: Slot[] = []; broken: Broken[] = [];
  toasts: Toast[] = []; caption: { text: string; who?: string; t: number } | null = null; banner: { title: string; sub: string; t: number } | null = null; automap = false; settingsOpen = false; version = 0; fatal: string | null = null; fps = 60; frameMs = 0; lastMs = 0; advanceDialogue: (() => void) | null = null; bot: Bot | null = null; frames = 0;
  private ls = new Set<() => void>(); private fr = new Set<(dt: number) => void>(); private last = 0; private tid = 0; private stepAcc = 0; private unsub: (() => void) | null = null; private demo: GameSession | null = null; saved = 0;
  constructor() { this.audio = new GameAudio(this.settings); this.audio.captions = (t) => { if (this.settings.subtitles) { this.caption = { text: t, t: 2.4 }; this.bump(); } }; }
  subscribe = (f: () => void) => { this.ls.add(f); return () => { this.ls.delete(f); }; }; snapshot = () => this.version; bump = () => { this.version++; for (const f of this.ls) f(); };
  onFrame(f: (dt: number) => void) { this.fr.add(f); return () => { this.fr.delete(f); }; }

  async boot(cv: HTMLCanvasElement, ov: HTMLCanvasElement) {

    try { this.repo = await SaveRepo.create(); this.settings = cleanSettings(await this.repo.getSettings()); this.audio.apply(this.settings); await this.refresh(); this.view = new View(cv, this.settings); this.overlay = new Overlay(ov); this.input = new Input(this, cv); this.resize(); }
    catch (e) { const m = e instanceof Error ? e.message : String(e); this.fatal = /webgl2|webgl/i.test(m) ? 'webgl' : m; this.bump(); return; }
    window.addEventListener('resize', () => this.resize()); document.addEventListener('visibilitychange', () => { this.audio.suspend(document.hidden); if (document.hidden) { this.input?.release(); this.session?.save(); } }); window.addEventListener('pagehide', () => this.session?.save()); window.addEventListener('beforeunload', () => this.session?.save());
    try { await Promise.race([document.fonts.ready, new Promise((r) => setTimeout(r, 1500))]); } catch { /* text falls back to system fonts */ }
    await this.backdrop(); this.screen = 'menu'; this.bump(); this.last = performance.now(); requestAnimationFrame(this.loop);
  }
  /** The menu plays over a live refuge. */
  private async backdrop() { const c = createCharacter('Warden', this.slots[0]?.char.cls ?? 'cinder', 0, 0, 7); c.quests.main = 6; c.flags.artificer = true; this.demo = new GameSession(c, this.plans.get); this.demo.onZone = (w) => this.view!.setWorld(w); await this.demo.enter('refuge'); this.demo.world.player.x = this.demo.world.player.px = 22.6; this.demo.world.player.z = this.demo.world.player.pz = 27.6; this.demo.world.player.a = this.demo.world.player.pa = 1.4; }
  resize() { this.view?.resize(); this.overlay?.resize(); document.documentElement.style.setProperty('--ui', String(Math.min(1.35, Math.max(0.5, Math.min(innerWidth / 1600, innerHeight / 900))) * this.settings.uiScale)); }
  async refresh() { const l = await this.repo.list(); this.slots = l.slots; this.broken = l.broken; this.bump(); }

  go(s: Screen) { this.prev = this.screen; this.screen = s; this.audio.unlock(); this.audio.ui('panel'); this.bump(); }
  back() { if (this.screen === 'menu' || this.screen === 'boot') return; this.go('menu'); }
  async create(name: string, cls: ClassId, body: number, voice: number) { const c = createCharacter(name, cls, body, voice, (Math.random() * 0xffffffff) >>> 0, Date.now()); await this.repo.save(c); await this.play(c); }
  async play(c: Character) {
    this.audio.unlock(); const s = new GameSession(c, this.plans.get); this.unsub?.(); this.session = s; this.toasts = []; this.caption = null; this.overlay!.clear(); this.automap = false;
    s.onSave = (ch) => { this.saved = performance.now(); void this.repo.save(ch).then(() => { if (this.repo.lastError) this.toast('Could not save: ' + this.repo.lastError, 'bad'); }); };
    s.onZone = (w) => { this.view!.setWorld(w); this.overlay!.clear(); this.banner = { title: w.plan.name, sub: w.plan.subtitle, t: 4 }; const next: Partial<Record<ZoneId, ZoneId>> = { refuge: 'march', march: 'archive1', archive1: 'archive2', archive2: 'archive3' }, n = next[w.plan.id]; if (n && !s.worlds.has(n)) this.plans.warm(n, c.seed, c.difficulty === 'veteran'); };
    this.unsub = s.subscribe(this.bump); this.screen = 'game'; this.demo = null; this.bump(); await s.enter('refuge'); s.save();
  }
  async quit() { const s = this.session; if (!s) return; s.closeAll(); s.save(); await this.repo.list(); this.unsub?.(); this.session = null; this.settingsOpen = false; this.bot = null; this.audio.setMood('menu'); await this.refresh(); await this.backdrop(); this.screen = 'menu'; this.bump(); }
  setSettings(p: Partial<Settings>) { this.settings = { ...this.settings, ...p }; this.view?.apply(this.settings); this.audio.apply(this.settings); this.resize(); void this.repo.putSettings(this.settings); this.bump(); }
  toast(text: string, tone: Toast['tone'] = 'info') { if (this.toasts.some((t) => t.text === text && t.t < 1.2)) return; this.toasts = [...this.toasts.slice(-3), { id: ++this.tid, text, tone, t: 0 }]; this.bump(); }
  /** Which world objects can be clicked right now. */
  usable(o: WorldObj): boolean { const t = o.plan.type; if (t === 'npc') return o.state !== 'broken'; if (t === 'spikes' || t === 'seal' || o.id === 'echo') return false; if (['exit', 'waypoint', 'stash', 'dummyConsole'].includes(t)) return true; if (t === 'gate') return o.state === 'idle'; return o.state === 'idle'; }

  private loop = (now: number) => {
    requestAnimationFrame(this.loop); const raw = Math.min(0.25, (now - this.last) / 1000); this.last = now; if (raw <= 0) return; const dt = Math.min(0.05, raw), t0 = performance.now(); this.fps += (1 / raw - this.fps) * 0.05; this.frames++;
    try { this.tick(dt); } catch (e) { console.error(e); this.fatal = e instanceof Error ? `${e.message}` : String(e); this.session?.save(); this.bump(); throw e; }
    this.lastMs = performance.now() - t0; this.frameMs += (this.lastMs - this.frameMs) * 0.05;
  };
  private tick(dt: number) {
    if (this.fatal) return; const s = this.session ?? this.demo, v = this.view!; let cur: { x: number; z: number } | null = null; if (!s?.world) return;
    if (this.session) { cur = this.input!.sample(); if (this.bot && !s.frozen) this.bot.think(); }
    const alpha = s.update(dt); const ev = s.takeEvents(); if (this.session !== s && this.demo !== s) return;
    if (this.session) { for (const e of ev) this.handle(e); this.audio.update(dt, s.world); this.steps(dt); if (this.session.speed !== this.slow()) this.session.speed = this.slow(); } else { v.orbitWant = Math.sin(performance.now() / 9000) * 0.12; v.zoomWant = 15; this.audio.setMood('menu'); this.audio.update(dt, null); }
    v.frame(dt, alpha, ev, this.session && !s.frozen ? cur : null); if (this.session) this.overlay!.draw(dt, s.world, v, this.settings); for (const f of this.fr) f(dt);
    let ch = false; for (const t of this.toasts) t.t += dt; if (this.toasts.some((t) => t.t > 3.6)) { this.toasts = this.toasts.filter((t) => t.t <= 3.6); ch = true; } if (this.caption && (this.caption.t -= dt) <= 0) { this.caption = null; ch = true; } if (this.banner && (this.banner.t -= dt) <= 0) { this.banner = null; ch = true; } if (ch) this.bump();
  }
  private slowT = 0; private slow() { this.slowT = Math.max(0, this.slowT - 1 / 60); return this.slowT > 0 && !this.settings.reducedMotion ? 0.35 : 1; }
  private steps(dt: number) { const h = this.view!.hero; const w = this.session!.world; if (!h || w.player.dead || h.move < 0.2 || w.dash) return; this.stepAcc += dt * (1.2 + h.move * 2.1); if (this.stepAcc > 1) { this.stepAcc = 0; const f = w.plan.floor[Math.floor(h.z) * w.plan.w + Math.floor(h.x)] ?? 0; this.audio.step(f === 3 || f === 6 || f === 7, h.x, h.z); } }
  private handle(e: SimEvent) {
    const s = this.session!; this.audio.event(e, s.world); this.overlay!.event(e, this.settings);
    switch (e.e) {
      case 'toast': this.toast(e.text, e.tone); break; case 'quest': this.toast(e.text, 'good'); break; case 'say': this.caption = { text: e.text, who: e.who, t: 3 + e.text.length * 0.045 }; this.bump(); break;
      case 'levelUp': this.banner = { title: `Level ${e.level}`, sub: e.level % 2 === 0 ? 'A skill point and three attribute points' : 'A skill point', t: 3.2 }; this.bump(); break;
      case 'bossStart': this.banner = { title: e.def === 'engine' ? 'The Orison Engine' : 'The Toll-Keeper', sub: e.def === 'engine' ? 'It has been praying for you' : 'Everyone pays', t: 3.2 }; this.bump(); break;
      case 'bossPhase': this.bump(); break; case 'victory': this.slowT = 1.1; this.banner = { title: 'Silence', sub: 'The ground is yours. Gather what it left.', t: 5 }; this.bump(); break;
      case 'invalid': if (e.why !== 'unreachable') this.toast(e.why, 'bad'); break; case 'pickup': if (e.kind === 'item' && e.label) this.toast(e.label, 'info'); break;
      default:
    }
  }
}
