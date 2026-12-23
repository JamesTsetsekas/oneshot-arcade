import { GameAudio } from '../audio/audio';
import type { Difficulty } from '../ai/brain';
import { DEFS, faction, type FactionId } from '../faction-data';
import type { MatchConfig, Replay } from '../host/match';
import { createTransport, type Transport } from '../host/transport';
import { GameInput, type AckKind } from '../input-camera/input';
import type { MatchSummary } from '../network-protocol/snapshot';
import type { FromHost } from '../network-protocol/messages';
import type { Repository } from '../persistence/repo';
import { PALETTES, type MatchRecord, type Profile, type Settings, type StoredReplay } from '../persistence/types';
import { map } from '../renderer/heightfield';
import { GameRenderer, type GraphicsOptions } from '../renderer/renderer';
import { World, type View } from '../renderer/views';
import { SUPPLY_MAX, type SimEvent } from '../simulation-core/state';
import type { MapPing } from '../ui/minimap';
import { alertText, buildCard, buildHud, clock, emptyHud, type AlertText, type CardButton, type HudModel } from './hud-model';
import { Store } from './store';
import { Tutorial, type TutorialView } from './tutorial';

export type Screen = 'menu' | 'setup' | 'archive' | 'replays' | 'settings' | 'credits' | 'game' | 'post';
export interface AlertRow extends AlertText { id: number; x: number; z: number; at: number; count: number }
export interface UiState {
  screen: Screen;
  /** in-game overlay */
  pause: '' | 'menu' | 'settings' | 'hidden';
  mode: 'skirmish' | 'tutorial' | 'sandbox' | 'bench' | 'replay';
  difficulty: Difficulty;
  /** match-end banner before the summary opens */
  banner: '' | 'victory' | 'defeat';
  gpu: 'ok' | 'lost' | 'stuck';
  fatal: string;
  loading: string;
  notice: string;
  tutorialEnd: boolean;
}
export interface PostGame { summary: MatchSummary; record: MatchRecord | null; replayId: string; levelUps: string[]; xp: number; mode: UiState['mode'] }
export interface ReplayView { tick: number; ticks: number; speed: number; paused: boolean; reveal: boolean; seeking: boolean; verdict: '' | 'match' | 'desync'; checks: number; title: string }
export interface SkirmishSetup { faction: FactionId; foe: FactionId | 'random'; difficulty: Difficulty; seed?: number }

const graphics = (s: Settings): GraphicsOptions => ({ preset: s.preset, scale: s.renderScale, shadows: s.shadows, bloom: s.bloom, aa: s.aa, effects: s.effects, reducedMotion: s.reducedMotion });
const randomSeed = () => 1 + Math.floor(Math.random() * 2 ** 30);

/** Owns one canvas for the life of the page: menu diorama, matches and replays all run through here. */
export class Game {
  readonly world = new World();
  readonly renderer: GameRenderer;
  readonly input: GameInput;
  readonly audio: GameAudio;
  readonly ui: Store<UiState>;
  readonly hud = new Store<HudModel>(emptyHud());
  readonly alerts = new Store<AlertRow[]>([]);
  readonly settings: Store<Settings>;
  readonly profile: Store<Profile>;
  readonly history = new Store<MatchRecord[]>([]);
  readonly post = new Store<PostGame | null>(null);
  readonly replay = new Store<ReplayView | null>(null);
  readonly tutorial = new Store<TutorialView | null>(null);
  readonly caption = new Store<string>('');
  icons = new Map<number, string>();
  pings: MapPing[] = [];
  onFrame: ((now: number) => void)[] = [];
  private transport: Transport | null = null;
  private lesson: Tutorial | null = null;
  private config: MatchConfig | null = null;
  private setup: SkirmishSetup | null = null;
  private last = 0;
  private hudAt = 0;
  private hudDirty = true;
  private raf = 0;
  private alertId = 0;
  private recentAlerts: { x: number; z: number; t: number }[] = [];
  private alertCursor = 0;
  private alertJumpAt = 0;
  private watchKey = '';
  private started = false;
  private lostTimer: ReturnType<typeof setTimeout> | null = null;
  private lastMood = '';
  private playingReplay: StoredReplay | null = null;
  private saving: Promise<void> = Promise.resolve();

  constructor(canvas: HTMLCanvasElement, readonly repo: Repository, settings: Settings, profile: Profile, readonly dev: boolean) {
    this.settings = new Store(settings);
    this.profile = new Store(profile);
    this.ui = new Store<UiState>({ screen: 'menu', pause: '', mode: 'skirmish', difficulty: 'normal', banner: '', gpu: 'ok', fatal: '', loading: '', notice: '', tutorialEnd: false });
    this.renderer = new GameRenderer(canvas, this.world, graphics(settings));
    this.audio = new GameAudio(this.settings.get);
    this.input = new GameInput(this.renderer, this.world, {
      send: (c) => this.transport?.send({ t: 'cmd', cmd: c }),
      settings: this.settings.get,
      changed: () => { this.hudDirty = true; this.hudAt = 0; },
      ack: (k, v) => this.ack(k, v),
      invalid: (r) => this.refuse(r),
      menu: () => this.openPause(),
      cardKey: (code) => this.cardKey(code),
      jumpAlert: () => this.jumpAlert(),
      blocked: () => !this.playing || this.ui.get().pause !== '' || this.ui.get().gpu !== 'ok',
      readOnly: () => this.ui.get().mode === 'replay',
      did: (w, d) => { if (w !== 'cast') this.lesson?.did(w, d); },
    });
    this.renderer.onLost = () => {
      this.ui.patch({ gpu: 'lost' });
      if (this.playing) this.setHostPaused(true);
      this.lostTimer = setTimeout(() => { if (this.renderer.lost) this.ui.patch({ gpu: 'stuck' }); }, 5000);
    };
    this.renderer.onRestored = () => {
      if (this.lostTimer) clearTimeout(this.lostTimer);
      this.ui.patch({ gpu: 'ok', ...(this.playing ? { pause: 'menu' as const, notice: 'Graphics were restored. Your match is intact.' } : {}) });
    };
    document.addEventListener('visibilitychange', this.visibility);
    const unlock = () => this.audio.unlock();
    window.addEventListener('pointerdown', unlock);
    window.addEventListener('keydown', unlock);
    new ResizeObserver(() => this.renderer.resize()).observe(canvas);
    this.applySettings();
    this.last = performance.now();
    this.raf = requestAnimationFrame(this.frame);
  }

  get playing(): boolean { return this.ui.get().screen === 'game'; }

  private visibility = (): void => {
    this.audio.suspend(document.hidden);
    if (!this.playing) { this.transport?.send({ t: 'pause', on: document.hidden }); return; }
    if (document.hidden && !this.ui.get().pause && !this.ui.get().banner && this.ui.get().mode !== 'bench') { this.setHostPaused(true); this.ui.patch({ pause: 'hidden' }); }
  };

  // ── settings and profile ───────────────────────────────────────────────

  applySettings(): void {
    const s = this.settings.get();
    const p = PALETTES[s.palette];
    this.renderer.setTeam({ me: p.me, foe: p.foe }, this.world.me);
    document.documentElement.style.setProperty('--me', p.me);
    document.documentElement.style.setProperty('--foe', p.foe);
    document.documentElement.style.setProperty('--ui', String(s.uiScale));
    document.documentElement.classList.toggle('calm', s.reducedMotion);
    this.audio.applySettings();
  }
  changeSettings(p: Partial<Settings>): void {
    const old = this.settings.get();
    const s = { ...old, ...p };
    this.settings.set(s);
    this.applySettings();
    if ((['preset', 'renderScale', 'shadows', 'bloom', 'aa', 'effects', 'reducedMotion'] as const).some((k) => s[k] !== old[k])) this.renderer.setOptions(graphics(s));
    this.persist(() => this.repo.saveSettings(s));
    this.hudAt = 0;
  }
  changeProfile(p: Partial<Profile>): void {
    this.profile.patch(p);
    const v = this.profile.get();
    this.persist(() => this.repo.saveProfile(v));
  }
  private persist(f: () => Promise<void>): void {
    this.saving = this.saving.then(f).catch((e) => this.ui.patch({ notice: `Could not save: ${e instanceof Error ? e.message : String(e)}` }));
  }
  async loadHistory(): Promise<void> { try { this.history.set(await this.repo.history()); } catch (e) { this.ui.patch({ notice: `Match history could not be read: ${String(e)}` }); } }

  // ── session control ────────────────────────────────────────────────────

  private open(): Transport {
    this.transport?.close();
    this.world.clear();
    this.input.reset();
    this.alerts.set([]);
    this.recentAlerts = [];
    this.pings = [];
    this.lesson = null;
    this.tutorial.set(null);
    this.replay.set(null);
    this.post.set(null);
    this.hud.set(emptyHud());
    this.watchKey = '';
    this.started = false;
    this.playingReplay = null;
    this.config = null;
    this.renderer.fx.reset();
    const t = createTransport();
    this.transport = t;
    t.onMessage = (m) => { if (this.transport === t) this.receive(m); };
    return t;
  }

  /** Live scene behind the menus: two AIs playing on the real map. */
  showDiorama(): void {
    const t = this.open();
    this.world.me = 0;
    this.applySettings();
    this.renderer.diorama = true;
    this.renderer.rig.cinematic = { t: this.renderer.rig.cinematic?.t ?? 0, x: 27, z: 131 };
    this.config = { seed: 77, factions: ['helix', 'chorus'], scenario: 'skirmish', human: -1, ai: ['normal', 'normal'] };
    t.send({ t: 'start', config: this.config });
    t.send({ t: 'seek', tick: 5600 });
  }

  startSkirmish(o: SkirmishSetup): void {
    this.setup = o;
    const seed = o.seed ?? randomSeed();
    const foe: FactionId = o.foe === 'random' ? (seed % 2 ? 'helix' : 'chorus') : o.foe;
    const me = seed % 3 === 0 ? 1 : 0;
    this.begin({ seed, factions: me === 0 ? [o.faction, foe] : [foe, o.faction], scenario: 'skirmish', human: me, ai: me === 0 ? [null, o.difficulty] : [o.difficulty, null] }, 'skirmish', o.difficulty);
  }
  startTutorial(f: FactionId): void {
    this.begin({ seed: 5, factions: [f, f === 'helix' ? 'chorus' : 'helix'], scenario: 'tutorial', human: 0, ai: [null, null] }, 'tutorial', 'easy');
    this.lesson = new Tutorial(f);
    this.setup = { faction: f, foe: 'random', difficulty: 'easy' };
  }
  startSandbox(): void { this.begin({ seed: 3, factions: ['helix', 'chorus'], scenario: 'sandbox', human: 0, ai: [null, null] }, 'sandbox', 'easy'); }
  startBench(units: number): void { this.begin({ seed: 11, factions: ['helix', 'chorus'], scenario: 'bench', human: 0, ai: [null, null], units }, 'bench', 'easy'); }

  private begin(config: MatchConfig, mode: UiState['mode'], difficulty: Difficulty): void {
    const t = this.open();
    this.config = config;
    this.world.me = Math.max(0, config.human);
    this.applySettings();
    this.renderer.diorama = false;
    this.renderer.rig.cinematic = null;
    this.renderer.rig.yaw = 0;
    this.renderer.rig.height = 34;
    this.ui.patch({ screen: 'game', pause: '', mode, difficulty, banner: '', notice: '', tutorialEnd: false });
    t.send({ t: 'start', config });
  }
  rematch(): void {
    const c = this.config;
    if (c?.scenario === 'tutorial') this.startTutorial(c.factions[0]);
    else if (this.setup) this.startSkirmish({ ...this.setup, seed: undefined });
  }
  restart(): void {
    const c = this.config;
    if (!c) return;
    if (c.scenario === 'tutorial') this.startTutorial(c.factions[0]);
    else this.begin(c, this.ui.get().mode, this.ui.get().difficulty);
  }
  leave(to: Screen = 'menu'): void {
    this.ui.patch({ screen: to, pause: '', banner: '', notice: '', tutorialEnd: false });
    this.showDiorama();
  }
  go(screen: Screen): void {
    if (screen === 'replays') void this.loadHistory();
    this.ui.patch({ screen, notice: '' });
  }

  async watchReplay(id: string): Promise<void> {
    try {
      const r = await this.repo.loadReplay(id);
      if (!r) { this.ui.patch({ notice: 'That replay is no longer stored.' }); return; }
      this.playReplay(r);
    } catch (e) { this.ui.patch({ notice: e instanceof Error ? e.message : String(e) }); }
  }
  playReplay(r: StoredReplay): void {
    this.begin(r.replay.config, 'replay', r.record.difficulty);
    const t = this.transport!;
    this.playingReplay = r;
    this.replay.set({ tick: 0, ticks: r.replay.ticks, speed: 1, paused: false, reveal: false, seeking: false, verdict: '', checks: r.replay.hashes.length, title: `${faction(r.record.me).short} vs ${faction(r.record.foe).short}` });
    t.send({ t: 'replay', replay: r.replay });
  }
  replayControl(p: { speed?: number; paused?: boolean; reveal?: boolean; seek?: number }): void {
    const v = this.replay.get();
    if (!v || !this.transport) return;
    if (p.speed !== undefined) { this.transport.send({ t: 'speed', v: p.speed }); this.replay.patch({ speed: p.speed }); }
    if (p.paused !== undefined) { this.transport.send({ t: 'pause', on: p.paused }); this.replay.patch({ paused: p.paused }); }
    if (p.reveal !== undefined) { this.transport.send({ t: 'reveal', on: p.reveal }); this.replay.patch({ reveal: p.reveal }); }
    if (p.seek !== undefined) { this.replay.patch({ seeking: true, verdict: '' }); this.transport.send({ t: 'seek', tick: Math.max(1, Math.round(p.seek)) }); this.started = false; }
  }

  private setHostPaused(on: boolean): void { this.transport?.send({ t: 'pause', on }); }
  openPause(): void {
    if (!this.playing || this.ui.get().banner) return;
    this.setHostPaused(true);
    this.ui.patch({ pause: 'menu' });
  }
  resume(): void {
    if (this.ui.get().gpu !== 'ok') return;
    if (!this.replay.get()?.paused) this.setHostPaused(false);
    this.ui.patch({ pause: '', notice: '' });
    this.renderer.canvas.focus({ preventScroll: true });
  }
  concede(): void {
    this.resume();
    this.transport?.send({ t: 'cmd', cmd: { k: 'concede', ids: [] } });
  }
  send(m: Parameters<Transport['send']>[0]): void { this.transport?.send(m); }

  // ── host messages ──────────────────────────────────────────────────────

  private receive(m: FromHost): void {
    const now = performance.now() / 1000;
    switch (m.t) {
      case 'snap': {
        this.world.apply(m, now, (e) => this.event(e, now));
        this.input.prune();
        if (!this.started && (this.playing || m.tick > 1000 || m.tick === 0)) {
          this.started = true;
          this.renderer.snapFog();
          if (this.playing && this.ui.get().mode !== 'bench' && !this.replay.get()?.seeking) this.openingShot();
          else if (this.ui.get().mode === 'bench') { this.renderer.rig.height = 46; this.renderer.rig.jump(80, 82, true); }
        }
        const r = this.replay.get();
        if (r) this.replay.patch({ tick: m.tick, seeking: false });
        if (this.lesson && !m.paused) {
          const sel = () => [...this.input.selection];
          if (this.lesson.update(this.world, sel)) { this.audio.ui('research'); this.changeProfile({ tutorialStep: Math.max(this.profile.get().tutorialStep, this.lesson.index) }); }
          if (m.tick % 4 === 0 || !this.tutorial.get()) this.tutorial.set(this.lesson.view(this.world, sel));
          const p = this.lesson.point(this.world, sel);
          if (p && m.tick % 24 === 0) { this.input.ping(p.x, p.z, '#ffd27a'); if (m.tick % 72 === 0) this.pings.push({ ...p, t: now, color: '#ffd27a' }); }
        }
        break;
      }
      case 'over': this.finish(m.summary, m.replay, m.desyncAt); break;
      case 'error': this.ui.patch({ fatal: m.message }); break;
    }
  }
  private openingShot(): void {
    for (const v of this.world.views.values()) if (v.def?.dropoff && v.owner === this.world.me) { this.renderer.rig.jump(v.x, v.z + 2, true); return; }
  }

  private event(e: SimEvent, now: number): void {
    if (this.playing || this.ui.get().screen === 'post') this.renderer.fx.event(e);
    else if (e.k !== 'alert.built' && e.k !== 'alert.research') this.renderer.fx.event(e);
    if (!this.playing) return;
    this.audio.event(e, this.world);
    if ((e.k === 'cast' || e.k === 'rootstep') && e.id && this.world.views.get(e.id)?.owner === this.world.me) this.lesson?.did('cast', e.s);
    if (e.k === 'spawn' && e.s && e.p === this.world.me && this.ui.get().mode !== 'replay') this.audio.ui('queue', 0.6);
    const a = alertText(e.k, e.s, this.world.hud?.faction ?? 'helix', (this.world.hud?.cap ?? 0) >= SUPPLY_MAX);
    if (a) this.alert(a, e.x, e.z, now, e.k);
  }

  private alert(a: AlertText, x: number, z: number, now: number, kind: string): void {
    const s = this.settings.get();
    if (a.cat === 'attack' && !s.alerts.attack) return;
    if (a.cat === 'economy' && !s.alerts.economy) return;
    if (a.cat === 'production' && !s.alerts.production) return;
    if (a.jump) { this.recentAlerts.unshift({ x, z, t: now }); this.recentAlerts.length = Math.min(8, this.recentAlerts.length); this.alertCursor = 0; }
    const rig = this.renderer.rig;
    const seen = Math.abs(x - rig.x) < rig.height * 0.75 && Math.abs(z - rig.z) < rig.height * 0.5;
    if (a.cat === 'attack' && a.jump) this.pings.push({ x, z, t: now, color: '#ff5a44' });
    // A fight the player is already watching needs no banner.
    if (kind === 'alert.attack' && seen) return;
    const rows = this.alerts.get().filter((r) => now - r.at < 7);
    const same = rows.find((r) => r.text === a.text);
    if (same) this.alerts.set(rows.map((r) => (r === same ? { ...r, count: r.count + 1, at: now, x, z } : r)));
    else this.alerts.set([...rows, { ...a, id: ++this.alertId, x, z, at: now, count: 1 }].sort((p, q) => q.prio - p.prio || q.at - p.at).slice(0, 5));
    const snd = kind === 'alert.captured' ? 'capture' : kind === 'alert.research' ? 'research' : a.cat === 'order' ? 'invalid' : a.tone === 'danger' ? 'danger' : a.tone === 'good' ? (kind === 'pod' ? '' : 'built') : kind === 'pulse' ? '' : 'warn';
    if (snd) this.audio.ui(snd, a.tone === 'danger' ? 6 : 0.5);
  }
  refuse(reason: string): void {
    this.audio.ui('invalid', 0.15);
    const now = performance.now() / 1000;
    const rows = this.alerts.get().filter((r) => now - r.at < 7 && r.text !== reason);
    this.alerts.set([...rows, { id: ++this.alertId, text: reason, tone: 'warn' as const, cat: 'order' as const, prio: 1, jump: false, x: 0, z: 0, at: now, count: 1 }].slice(-5));
  }
  jumpAlert(): void {
    const l = this.recentAlerts;
    if (!l.length) return;
    const now = performance.now();
    this.alertCursor = now - this.alertJumpAt < 2500 ? (this.alertCursor + 1) % l.length : 0;
    this.alertJumpAt = now;
    this.renderer.rig.jump(l[this.alertCursor].x, l[this.alertCursor].z);
  }

  // ── commands from the card ─────────────────────────────────────────────

  press(b: CardButton, shift: boolean): void {
    if (b.why && !(b.act.do === 'cmd' && b.act.id === 'back')) { this.refuse(b.why); return; }
    this.audio.ui('click');
    const ids = this.input.active()?.ids ?? [];
    switch (b.act.do) {
      case 'cmd': this.input.command(b.act.id); break;
      case 'ability': this.input.useAbility(b.act.id); break;
      case 'place': this.input.setMode({ k: 'place', def: DEFS.find((d) => d.id === b.act.id)! }); break;
      case 'cancelBuild': this.send({ t: 'cmd', cmd: { k: 'cancelBuild', ids } }); break;
      case 'train':
        // Shift queues five of the same.
        for (let i = 0; i < (shift && b.supply ? 5 : 1); i++) this.send({ t: 'cmd', cmd: { k: 'train', ids, a: b.act.id } });
        this.audio.ui('queue');
        this.lesson?.did('train', b.act.id);
        break;
    }
    this.hudAt = 0;
  }
  private cardKey(code: string): boolean {
    // A key can follow a click within the same frame, so never trust the last published card.
    const b = buildCard(this.world, this.input, this.settings.get().bindings).card.find((q) => q.codes.includes(code));
    if (!b) return false;
    this.press(b, false);
    return true;
  }
  cancelQueue(structure: number, index: number): void { this.send({ t: 'cmd', cmd: { k: 'cancelTrain', ids: [structure], n: index } }); this.audio.ui('click'); }

  private ack(k: AckKind, v: View | null): void {
    const kind = k === 'select' ? 'select' : k === 'attack' ? 'attack' : k === 'ability' ? 'ability' : 'move';
    if (k !== 'select') this.audio.ui('order', 0.08);
    else if (v?.def?.kind === 'structure' || !v) this.audio.ui('click', 0.08);
    this.audio.speak(v, kind);
    if (this.settings.get().captions && v?.def?.kind === 'unit') this.caption.set(`${v.def.name}: ${{ select: 'standing by', move: 'moving', attack: 'engaging', ability: 'ability used' }[kind]}`);
  }

  // ── end of match ───────────────────────────────────────────────────────

  private finish(summary: MatchSummary, replay: Replay | null, desyncAt: number): void {
    const st = this.ui.get();
    if (!this.playing) { this.showDiorama(); return; }
    if (st.mode === 'replay') { this.replay.patch({ verdict: desyncAt >= 0 ? 'desync' : 'match', paused: true }); return; }
    if (st.mode === 'sandbox' || st.mode === 'bench' || !this.config) return;
    const won = summary.winner === summary.human;
    this.audio.ui(won ? 'victory' : 'defeat');
    this.input.setMode({ k: 'none' });
    this.ui.patch({ banner: won ? 'victory' : 'defeat', pause: '' });
    const me = summary.players[summary.human].faction;
    const tutorial = st.mode === 'tutorial';
    const record: MatchRecord = { id: `m${Date.now().toString(36)}`, at: Date.now(), mode: tutorial ? 'tutorial' : 'skirmish', me, foe: summary.players[1 - summary.human].faction, difficulty: st.difficulty, won, ticks: summary.ticks, replay: !!replay };
    const p = this.profile.get();
    const badges = [...p.badges];
    const fresh: string[] = [];
    const award = (b: string) => { if (!badges.includes(b)) { badges.push(b); fresh.push(b); } };
    let xp = 0;
    if (tutorial && won) { award('tutorial'); xp = p.tutorialDone ? 0 : 60; } else if (!tutorial) {
      xp = Math.round(Math.min(120, summary.ticks / 200) + (won ? { easy: 60, normal: 110, hard: 180 }[st.difficulty] : 25));
      if (won) { award(`win-${st.difficulty}`); if (summary.ticks < 12 * 60 * 20) award('swift'); if (summary.players[summary.human].stats.peakSupply >= 100) award('legion'); }
    }
    if (replay) this.persist(async () => { await this.repo.addMatch({ id: record.id, record, replay, summary }); });
    this.changeProfile({ badges, tutorialDone: p.tutorialDone || (tutorial && won), xp: { ...p.xp, [me]: p.xp[me] + xp } });
    const t = this.transport;
    setTimeout(() => {
      if (this.transport !== t || !this.playing) return;
      this.post.set({ summary, record, replayId: replay ? record.id : '', levelUps: fresh, xp, mode: st.mode });
      this.ui.patch({ screen: 'post', banner: '', tutorialEnd: tutorial && won });
      void this.loadHistory();
    }, this.settings.get().reducedMotion ? 1500 : 3200);
  }

  private slowFor = 0;
  /** Steps the preset down once when a match has run below 45 FPS for six seconds. */
  private watchSpeed(dt: number): void {
    const s = this.settings.get();
    const u = this.ui.get();
    if (!s.autoQuality || s.preset === 'low' || !this.playing || u.pause || u.mode === 'bench' || document.hidden) { this.slowFor = 0; return; }
    const fps = this.renderer.stats.fps;
    this.slowFor = fps > 0 && fps < 45 ? this.slowFor + dt : 0;
    if (this.slowFor < 6) return;
    this.slowFor = -6;
    const preset = s.preset === 'high' ? 'medium' : 'low';
    this.changeSettings({ preset });
    this.ui.patch({ notice: `Quality is now ${preset === 'low' ? 'Low' : 'Medium'} to keep the match smooth. You can change it in Settings.` });
  }

  // ── frame ──────────────────────────────────────────────────────────────

  private frame = (t: number): void => {
    this.raf = requestAnimationFrame(this.frame);
    const dt = Math.min(0.1, Math.max(0.0005, (t - this.last) / 1000));
    this.last = t;
    const now = performance.now() / 1000;
    if (this.playing) this.input.update(dt);
    const rig = this.renderer.rig.smooth;
    this.audio.ear = { x: rig.x, z: rig.z, h: rig.h, yaw: rig.yaw };
    this.audio.frame(dt, this.world, this.playing);
    this.renderer.render(now, dt, this.input.overlay);
    for (const f of this.onFrame) f(now);
    this.watchSpeed(dt);
    if (this.pings.length) this.pings = this.pings.filter((p) => now - p.t < 2.4);
    if (!this.playing) return;
    if (now - this.hudAt > 0.1 || this.hudDirty) {
      this.hudAt = now;
      this.hudDirty = false;
      this.hud.set(buildHud(this.world, this.input, this.settings.get().bindings, this.ui.get().mode === 'replay'));
      const key = [...this.input.selection].slice(0, 60).join();
      if (key !== this.watchKey) { this.watchKey = key; this.transport?.send({ t: 'watch', ids: key ? key.split(',').map(Number) : [] }); }
      const rows = this.alerts.get();
      if (rows.some((r) => now - r.at > (r.cat === 'order' ? 2.6 : 6.5))) this.alerts.set(rows.filter((r) => now - r.at <= (r.cat === 'order' ? 2.6 : 6.5)));
      if (this.settings.get().captions && this.audio.mood !== this.lastMood) { this.lastMood = this.audio.mood; const c = { threat: '[tense percussion joins the music]', battle: '[battle music]', endgame: '[urgent battle music]', economy: '[calm music]' }[this.lastMood]; if (c) this.caption.set(c); }
    }
  };

  dispose(): void { cancelAnimationFrame(this.raf); this.transport?.close(); this.input.dispose(); document.removeEventListener('visibilitychange', this.visibility); }

  /** One-line description used by the match bar. */
  get title(): string { const c = this.config; return c ? `${faction(c.factions[this.world.me]).name} · ${clock(this.world.tick)}` : ''; }
  get activeReplay(): StoredReplay | null { return this.playingReplay; }
  readonly mapNodes = map.entities;
}
