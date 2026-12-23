import { HEROES, SLOTS, TALENTS, rankCap, maxRank, type HeroId, type Slot } from '../content/heroes';
import { ITEMS } from '../content/items';
import { OBJECTIVES } from '../content/map';
import { WARD_RANGE } from '../content/constants';
import { FL, type Command, type GameEvent, type MatchConfig, type MatchResult, type PingKind, type Snapshot } from '../protocol/types';
import { Nav } from '../sim/nav';
import { audio } from './audio/audio';
import { Connection } from './runtime/connection';
import { WorldView } from './runtime/view';
import { GameScene, type AimState } from './render/scene';
import { Overlay } from './render/overlay';
import { Hud } from './ui/hud';
import { ACTIONS, type Action, type CastKey, type Settings } from './store';

export type Panel = 'shop' | 'menu' | 'settings' | null;
export interface GameUi { snap: Snapshot; panel: Panel; score: boolean; paused: boolean; error: { code: string; text: string } | null; lost: boolean; over: MatchResult | null }
export interface GameHooks { onUi(u: GameUi): void; onEnd(r: MatchResult): void }
type AimSlot = AimState['slot'] | `I${number}`;
const PINGS: PingKind[] = ['danger', 'omw', 'assist', 'missing', 'defend', 'objective'];

/** Owns one match on the client: link, view, renderer, input, HUD and sound. React only sees `GameUi`. */
export class Game {
  readonly nav = new Nav(); readonly view = new WorldView(); readonly conn = new Connection(); readonly scene: GameScene; readonly overlay: Overlay; readonly hud: Hud; snap: Snapshot | null = null; ui: GameUi | null = null;
  private raf = 0; private last = 0; private off: (() => void)[] = []; private mouse = { x: innerWidth / 2, y: innerHeight / 2, in: false, onUi: false }; private keys = new Set<string>(); aim: { slot: AimSlot; key: string } | null = null; private drag: { x: number; y: number; cx: number; cz: number } | null = null; private rmb = false; private rmbT = 0; private wheel: { x: number; y: number; wx: number; wz: number; key: boolean } | null = null; private lockCam: boolean; private bigMap = false; private cursor = { x: 0, z: 0 }; private uiT = 0; private hudT = 0; private pingT: number[] = []; private chatT: number[] = []; private disposed = false; panel: Panel = null; private userPause = false; private hiddenPause = false; lost = false; private error: GameUi['error'] = null; private endT = -1; private combatT = 0; private fpsN = 0; private fpsT = 0; fps = 60; frames: number[] = []; private miniDrag = false; private centred = false; private errT = 0; private deadZoom = false; reveal = false; timeScale = 1;
  constructor(readonly root: HTMLElement, readonly config: MatchConfig, public settings: Settings, readonly hooks: GameHooks, readonly portraits: Record<string, string>) {
    const cv = document.createElement('canvas'), ov = document.createElement('canvas'); cv.className = 'g-canvas'; ov.className = 'g-overlay'; root.append(cv, ov);
    this.scene = new GameScene(cv, this.nav, settings.quality); this.overlay = new Overlay(ov); this.hud = new Hud(root, this, portraits); this.lockCam = settings.cameraLock; this.apply(settings);
    const on = <T extends EventTarget>(t: T, n: string, f: (e: never) => void, o?: AddEventListenerOptions) => { t.addEventListener(n, f as EventListener, o); this.off.push(() => t.removeEventListener(n, f as EventListener, o)); };
    on(window, 'resize', () => this.resize()); on(window, 'keydown', (e: KeyboardEvent) => this.keyDown(e)); on(window, 'keyup', (e: KeyboardEvent) => this.keyUp(e)); on(window, 'blur', () => { this.keys.clear(); this.drag = null; this.rmb = false; this.closeWheel(false); }); on(window, 'pointermove', (e: PointerEvent) => this.move(e)); on(window, 'pointerup', (e: PointerEvent) => this.up(e)); on(root, 'pointerdown', (e: PointerEvent) => this.down(e)); on(root, 'contextmenu', (e: Event) => e.preventDefault()); on(root, 'wheel', (e: WheelEvent) => { if (this.overUi(e.target)) return; e.preventDefault(); const r = this.scene.rig; r.wantH = Math.max(19, Math.min(42, r.wantH * Math.exp(e.deltaY * 0.0011))); }, { passive: false }); on(document, 'pointerleave', () => { this.mouse.in = false; }); on(document, 'visibilitychange', () => { this.hiddenPause = document.hidden; this.syncPause(); });
    on(cv, 'webglcontextlost', (e: Event) => { e.preventDefault(); this.lost = true; this.syncPause(); this.push(); }); on(cv, 'webglcontextrestored', () => { this.lost = false; this.scene.restore(); this.syncPause(); this.push(); });
    this.conn.onSnap = (s) => this.onSnap(s); this.conn.onError = (code, text) => { this.error = { code, text }; this.push(); }; this.resize(); this.conn.start(config); this.conn.send({ c: 'opt', autoAttack: settings.autoAttack }); audio.setMode('match');
    const lp = (t: number) => { if (this.disposed) return; this.raf = requestAnimationFrame(lp); this.frame(t); }; this.raf = requestAnimationFrame(lp);
  }
  get me() { return this.snap?.heroes.find((h) => h.id === this.snap!.me!.id); }
  get hero(): HeroId { return this.config.seats[0].hero; }
  send(c: Command) { if (!this.error && !this.ui?.over) this.conn.send(c); }
  apply(s: Settings) {
    const q = this.settings.quality; this.settings = s; const sc = this.scene; if (s.quality !== q) sc.setQuality(s.quality); sc.rig.shakeScale = s.shake; sc.colorblind = s.colorblind; this.overlay.prefs = { damageNumbers: s.damageNumbers, colorblind: s.colorblind, scale: this.hudScale() }; audio.apply(s.audio); this.hud.apply(); this.conn.send({ c: 'opt', autoAttack: s.autoAttack }); this.resize();
  }
  hudScale() { return Math.max(0.7, Math.min(1.35, Math.min(innerWidth / 1920, innerHeight / 1080) * 1.12)) * (this.settings.uiScale / 100); }
  resize() { const w = innerWidth, h = innerHeight; document.documentElement.style.setProperty('--ui', String(this.hudScale())); document.documentElement.classList.toggle('bigui', this.settings.uiScale > 100); this.scene.resize(w, h); this.overlay.resize(w, h); this.overlay.prefs.scale = Math.max(0.8, this.hudScale()); this.hud?.resize(this.bigMap); }
  dispose() { this.disposed = true; cancelAnimationFrame(this.raf); for (const f of this.off) f(); this.conn.close(); this.hud.dispose(); this.scene.dispose(); this.root.replaceChildren(); audio.setHush(false); }

  // --- server -> client ---------------------------------------------------------------------------------
  private onSnap(s: Snapshot) {
    const first = !this.snap; this.snap = s; this.view.push(s); if (first && s.me) { const u = s.units.find((q) => q.i === s.me!.id); if (u) { this.scene.rig.x = u.x; this.scene.rig.z = u.z; } this.push(); }
    for (const e of s.events) this.event(e, s); if (s.over && this.endT < 0) { this.endT = 5.2; this.setPanel(null); audio.announce(s.over.winner === 0 ? 'victory' : 'defeat'); audio.setMode('off'); this.hud.finale(s.over.winner === 0); this.push(); }
  }
  private event(e: GameEvent, s: Snapshot) {
    const meId = s.me!.id, U = this.view.units; this.scene.event(e, this.view, meId); if (e.e !== 'ping' || this.settings.pings) this.overlay.event(e, this.view); this.hud.event(e, s);
    switch (e.e) {
      case 'atk': { const u = U.get(e.id); if (u) audio.attack(u.s.t, u.x, u.z, e.id === meId); break; }
      case 'hit': audio.hit(e.by, e.x, e.z, !!e.heavy, e.id === meId); if (e.id === meId && e.heavy) this.scene.rig.shake(0.12); break;
      case 'cast': { const enemy = s.heroes.find((h) => h.id === e.id)?.team !== 0; audio.cast(e.hero, e.slot, e.phase, e.x, e.z, enemy && e.slot === 'R'); if (enemy && e.slot === 'R' && e.phase === 'start') this.hud.caption(`${HEROES[e.hero].name.split(' ')[0]}: ${HEROES[e.hero].abilities.R.name}`, 'bad'); break; }
      case 'fx': audio.fx(e.n, e.x, e.z); break;
      case 'gold': audio.ui(e.cs ? 'lasthit' : 'gold'); break;
      case 'level': if (e.id === meId) audio.announce('level'); break;
      case 'ping': if (this.settings.pings) audio.ui('ping'); break;
      case 'shop': audio.ui(e.op === 'buy' ? 'buy' : 'sell'); break;
      case 'err': if (this.errT <= 0) { audio.ui('error'); this.errT = 0.25; } break;
      case 'say': audio.ui('step'); break;
      default: }
  }
  // --- panels, pause --------------------------------------------------------------------------------------
  setPanel(p: Panel) { if (this.panel === p) return; this.panel = p; this.aim = null; audio.ui('open'); this.userPause = p === 'menu' || p === 'settings'; this.syncPause(); this.push(); }
  toggleShop() { this.setPanel(this.panel === 'shop' ? null : 'shop'); }
  private syncPause() { this.conn.pause(this.userPause || this.hiddenPause || this.lost); }
  private push() { if (!this.snap) { if (this.error) this.hooks.onUi({ snap: null as unknown as Snapshot, panel: null, score: false, paused: false, error: this.error, lost: this.lost, over: null }); return; } this.ui = { snap: this.snap, panel: this.panel, score: this.keys.has('score'), paused: this.conn.paused, error: this.error, lost: this.lost, over: this.snap.over ?? null }; this.hooks.onUi(this.ui); }
  setSpeed(x: number) { this.timeScale = x; this.conn.setSpeed(x); }

  // --- picking ------------------------------------------------------------------------------------------------
  private overUi(t: EventTarget | null) { return t instanceof Element && !!t.closest('.hit'); }
  private pick(): number {
    if (!this.snap?.me || this.mouse.onUi) return 0; const meId = this.snap.me.id, W = innerWidth, H = innerHeight, p = { x: 0, y: 0 }; let best = 0, bs = 1; const px = (H / this.scene.rig.height) * 1.12;
    for (const v of this.view.units.values()) { const s = v.s; if (s.i === meId || s.k === 'ward' && s.tm === 0) continue; const hero = s.k === 'hero' || s.k === 'decoy', ht = hero ? 1.3 : s.k === 'structure' ? 2.1 : s.k === 'objective' ? 1.8 : s.k === 'minion' ? 0.6 : 0.9; if (!this.scene.rig.project(v.x, ht, v.z, W, H, p)) continue; const rx = Math.max(17, (s.r + (hero ? 0.45 : 0.28)) * px * 0.95), ry = Math.max(17, (ht + (hero ? 0.75 : 0.4)) * px * 0.72), d = Math.hypot((p.x - this.mouse.x) / rx, (p.y - this.mouse.y) / ry) - (s.tm !== 0 ? 0.12 : 0) - (hero ? 0.1 : 0); if (d < bs) { bs = d; best = s.i; } }
    return best;
  }
  private updateCursor() { this.cursor = this.scene.rig.ground(this.mouse.x, this.mouse.y, innerWidth, innerHeight); this.scene.hover = this.pick(); const u = this.view.units.get(this.scene.hover), foe = u && u.s.tm !== 0; const a = this.aim?.slot; const c = a === 'A' ? 'amove' : a ? 'aim' : foe ? 'attack' : 'default'; if (this.root.dataset.cur !== c) this.root.dataset.cur = c; }

  // --- commands ----------------------------------------------------------------------------------------------
  private order(x: number, z: number, id: number, fresh: boolean) { const u = this.view.units.get(id); if (u && u.s.tm !== 0) { this.send({ c: 'attack', id }); if (fresh) this.scene.markers.push({ x: u.x, z: u.z, t: 0, hostile: true }); } else { const p = this.nav.clearance(x, z) < 0.5 ? this.nav.nearestOpen(x, z, 0.5) : { x, z }; this.send({ c: 'move', x: p.x, z: p.z }); if (fresh) this.scene.markers.push({ x: p.x, z: p.z, t: 0, hostile: false }); } }
  fire(slot: AimSlot) {
    const { x, z } = this.cursor, id = this.scene.hover || undefined; this.hud.flash(slot);
    if (slot === 'A') { const u = this.view.units.get(id ?? 0); if (u && u.s.tm !== 0) this.send({ c: 'attack', id: id! }); else this.send({ c: 'amove', x, z }); this.scene.markers.push({ x, z, t: 0, hostile: true }); }
    else if (slot === 'W4') this.send({ c: 'ward', x, z }); else if (slot === 'T0' || slot === 'T1') this.send({ c: 'talent', i: slot === 'T0' ? 0 : 1, x, z, id });
    else if (slot[0] === 'I') this.send({ c: 'item', i: Number(slot[1]), x, z, id }); else this.send({ c: 'cast', slot: slot as Slot, x, z, id });
  }
  /** Route a cast key through its configured mode. */
  private begin(slot: AimSlot, ck: CastKey, key: string) {
    const me = this.snap?.me; if (!me || me.respawn > 0) return; let mode = this.settings.cast[ck];
    if (SLOTS.includes(slot as Slot)) { const s = slot as Slot, a = HEROES[this.hero].abilities[s]; if (me.recast === s || a.targeting === 'self' || me.ranks[s] < 1 || me.cds[s][0] > 0.25) mode = 'quick'; } else if (slot === 'T0' || slot === 'T1') { if (TALENTS[this.config.seats[0].talents[slot === 'T0' ? 0 : 1]].targeting === 'self') mode = 'quick'; } else if (slot === 'W4' && me.wards < 1) mode = 'quick';
    if (mode === 'quick') { this.aim = null; this.updateCursor(); this.fire(slot); } else this.aim = { slot, key: mode === 'indicator' ? key : '' };
  }
  rank(s: Slot) { this.send({ c: 'rank', slot: s }); audio.ui('rank'); }
  canRank(s: Slot): boolean { const m = this.snap?.me; return !!m && m.points > 0 && m.ranks[s] < maxRank(s) && m.ranks[s] < rankCap(s, m.level); }
  ping(k: PingKind, x: number, z: number) { const t = performance.now(); this.pingT = this.pingT.filter((q) => t - q < 6000); if (this.pingT.length >= 5) { this.hud.toast('Too many pings. Wait a moment.'); return; } this.pingT.push(t); this.send({ c: 'ping', k, x, z }); }
  /** Allied bots understand a few plain words; everything else is just a line in the log. */
  chat(text: string) {
    const t = performance.now(), msg = text.replace(/[^\p{L}\p{N}\p{P}\p{Zs}]/gu, '').trim().slice(0, 100); if (!msg) return; this.chatT = this.chatT.filter((q) => t - q < 8000); if (this.chatT.length >= 4) { this.hud.toast('You are typing too fast.'); return; } this.chatT.push(t); this.hud.chatLine(this.settings.name, msg, 0); const v = this.view.units.get(this.snap!.me!.id), x = v?.x ?? 0, z = v?.z ?? 0, m = msg.toLowerCase(); const ally = this.config.seats.find((s, i) => i > 0 && s.team === 0); const say = (s: string) => { if (ally) setTimeout(() => !this.disposed && this.hud.chatLine(ally.name, s, 0), 700); };
    if (/\b(help|assist|gank)\b/.test(m)) { this.ping('assist', x, z); say('Coming to you.'); } else if (/\b(back|retreat|careful|danger)\b/.test(m)) { this.ping('danger', x, z); say('Backing off.'); } else if (/\b(colossus|catalyst|gale|stone|objective)\b/.test(m)) { const up = this.snap!.objs.filter((o) => o.up), o = up.find((q) => m.includes(q.t)) ?? up[0]; if (o) { const p = OBJECTIVES[o.t]; this.ping('objective', p.x, p.z); say('On it.'); } else say('Nothing is up yet.'); } else if (/\b(defend|base)\b/.test(m)) { this.ping('defend', -52, 0); say('Going to defend.'); }
  }
  private wheelKind(): PingKind | null { if (!this.wheel) return null; const dx = this.mouse.x - this.wheel.x, dy = this.mouse.y - this.wheel.y; if (Math.hypot(dx, dy) < 26) return null; const a = Math.atan2(dy, dx) + Math.PI / 2 + Math.PI / 6; return PINGS[Math.floor(((a + Math.PI * 2) % (Math.PI * 2)) / (Math.PI / 3)) % 6]; }
  private openWheel(key: boolean) { let { x, z } = this.cursor; const mm = this.hud.miniAt(this.mouse.x, this.mouse.y); if (mm) { x = mm.x; z = mm.z; } this.wheel = { x: this.mouse.x, y: this.mouse.y, wx: x, wz: z, key }; this.hud.wheel(this.mouse.x, this.mouse.y, null, true); }
  private closeWheel(send: boolean) { const w = this.wheel; if (!w) return; const k = this.wheelKind(); this.wheel = null; this.hud.wheel(0, 0, null, false); if (send) this.ping(k ?? this.contextPing(w.wx, w.wz), w.wx, w.wz); }
  private contextPing(x: number, z: number): PingKind { for (const o of Object.values(OBJECTIVES)) if (Math.hypot(o.x - x, o.z - z) < 5) return 'objective'; const u = this.view.units.get(this.scene.hover); return u ? (u.s.tm === 0 ? 'assist' : 'danger') : 'omw'; }

  // --- input ----------------------------------------------------------------------------------------------------
  private action(code: string): Action | null { for (const k in this.settings.keys) if (this.settings.keys[k as Action] === code) return k as Action; return null; }
  private keyDown(e: KeyboardEvent) {
    audio.unlock(); const t = e.target as HTMLElement; if (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA') { if (e.code === 'Escape') t.blur(); return; } if (!this.snap || this.error) return;
    if (e.code === 'Escape') { e.preventDefault(); if (this.wheel) this.closeWheel(false); else if (this.aim) this.aim = null; else if (this.bigMap) this.toggleMap(); else this.setPanel(this.panel ? null : 'menu'); return; }
    let a = this.action(e.code); if (e.code === 'F1' || a) e.preventDefault(); if (!a) return; if (this.panel === 'menu' || this.panel === 'settings') return; const rep = e.repeat; if (this.ui?.over) return;
    if (e.shiftKey && ['KeyW', 'KeyA', 'KeyS', 'KeyD'].includes(e.code)) { this.keys.add({ KeyW: 'camUp', KeyA: 'camLeft', KeyS: 'camDown', KeyD: 'camRight' }[e.code]!); return; } this.keys.add(a);
    if (SLOTS.includes(a as Slot)) { if (rep) return; if (e.ctrlKey || e.metaKey) this.rank(a as Slot); else this.begin(a as Slot, a as CastKey, a); return; } if (rep) return; if ((e.ctrlKey || e.metaKey) && a !== 'center') return;
    if (a === 'item4') { const it = this.snap.me!.items[3]; if (!it || !ITEMS[it.id].active) a = 'ward'; }
    switch (a) {
      case 'D': this.begin('T0', 'D', 'D'); break; case 'F': this.begin('T1', 'F', 'F'); break; case 'ward': this.begin('W4', 'ward', this.keys.has('item4') ? 'item4' : 'ward'); break;
      case 'item1': case 'item2': case 'item3': case 'item4': case 'item5': case 'item6': this.fire(`I${Number(a[4]) - 1}`); break;
      case 'recall': this.send({ c: 'recall' }); break; case 'shop': this.toggleShop(); break; case 'amove': this.aim = { slot: 'A', key: '' }; break; case 'stop': this.send({ c: 'stop' }); break; case 'hold': this.send({ c: 'hold' }); break;
      case 'center2': this.center(); break; case 'lock': this.lockCam = !this.lockCam; this.hud.toast(this.lockCam ? 'Camera locked to hero' : 'Camera free'); break; case 'score': this.push(); break; case 'stats': this.hud.toggleStats(); break; case 'map': this.toggleMap(); break; case 'ping': this.openWheel(true); break; case 'chat': if (this.settings.chat) this.hud.openChat(); break; default: }
  }
  private keyUp(e: KeyboardEvent) { const a = this.action(e.code); if (['ShiftLeft', 'ShiftRight', 'KeyW', 'KeyA', 'KeyS', 'KeyD'].includes(e.code)) for (const k of ['camUp', 'camDown', 'camLeft', 'camRight']) if (this.settings.keys[k as Action] !== e.code) this.keys.delete(k); if (!a) return; this.keys.delete(a); if (this.aim && this.aim.key === a) { const s = this.aim.slot; this.aim = null; this.updateCursor(); this.fire(s); } if (a === 'ping') this.closeWheel(true); if (a === 'score') this.push(); }
  center() { const v = this.view.units.get(this.snap?.me?.id ?? 0); if (v) { this.scene.rig.x = v.x; this.scene.rig.z = v.z; } }
  toggleMap() { this.bigMap = !this.bigMap; this.hud.resize(this.bigMap); }
  private move(e: PointerEvent) {
    this.mouse.x = e.clientX; this.mouse.y = e.clientY; this.mouse.in = true; this.mouse.onUi = this.overUi(e.target); if (this.drag) { const r = this.scene.rig, k = (r.height * 1.05) / innerHeight, dx = (this.drag.x - e.clientX) * k, dy = ((this.drag.y - e.clientY) * k) / 0.79; r.x = this.drag.cx + (dx - dy) * Math.SQRT1_2; r.z = this.drag.cz + (dx + dy) * Math.SQRT1_2; }
    if (this.miniDrag) { const m = this.hud.miniAt(e.clientX, e.clientY); if (m) { this.lockCam = false; this.scene.rig.x = m.x; this.scene.rig.z = m.z; } } if (this.wheel) this.hud.wheel(this.wheel.x, this.wheel.y, this.wheelKind(), true);
  }
  private down(e: PointerEvent) {
    audio.unlock(); this.move(e); if (!this.snap || this.ui?.over) return; const mm = this.hud.miniAt(e.clientX, e.clientY, e.target);
    if (mm) { e.preventDefault(); if (e.button === 0 && (e.altKey || this.wheel)) { if (e.altKey) this.openWheel(false); return; } if (e.button === 2) this.send({ c: this.aim?.slot === 'A' ? 'amove' : 'move', x: mm.x, z: mm.z }); else if (e.button === 0) { if (this.aim?.slot === 'A') { this.send({ c: 'amove', x: mm.x, z: mm.z }); this.aim = null; return; } this.miniDrag = true; this.lockCam = false; this.scene.rig.x = mm.x; this.scene.rig.z = mm.z; } return; }
    if (this.overUi(e.target)) return; (document.activeElement as HTMLElement | null)?.blur?.(); this.updateCursor();
    if (e.button === 1) { e.preventDefault(); this.lockCam = false; this.drag = { x: e.clientX, y: e.clientY, cx: this.scene.rig.x, cz: this.scene.rig.z }; } else if (e.button === 2) { if (this.aim) { this.aim = null; if (this.settings.keys) { /* right click cancels aiming, then orders */ } } if (this.panel === 'shop') this.setPanel(null); this.rmb = true; this.rmbT = 0.18; this.order(this.cursor.x, this.cursor.z, this.scene.hover, true); }
    else if (e.button === 0) { if (e.altKey) { this.openWheel(false); return; } if (this.aim) { const s = this.aim.slot; this.aim = null; this.fire(s); } else this.hud.inspect(this.scene.hover); }
  }
  private up(e: PointerEvent) { if (e.button === 1) this.drag = null; if (e.button === 2) this.rmb = false; if (e.button === 0) { this.miniDrag = false; if (this.wheel && !this.wheel.key) this.closeWheel(true); } }

  // --- frame ------------------------------------------------------------------------------------------------------
  private frame(t: number) {
    const raw = this.last ? (t - this.last) / 1000 : 1 / 60; this.last = t; const dt = Math.min(0.1, raw); if (raw < 1) { this.frames.push(raw * 1000); if (this.frames.length > 3600) this.frames.shift(); } this.fpsN++; this.fpsT += raw; if (this.fpsT > 0.5) { this.fps = this.fpsN / this.fpsT; this.fpsN = this.fpsT = 0; } const s = this.snap; if (!s?.me || this.lost) return; this.errT -= dt;
    const gdt = this.conn.paused ? 0 : dt * this.timeScale; if (!this.conn.paused) this.view.update(dt, this.timeScale); const rig = this.scene.rig, meV = this.view.units.get(s.me.id); audio.lx = rig.x; audio.lz = rig.z; this.updateCursor();
    // Camera
    if (s.over) { const e = OBJ_END[s.over.winner === 0 ? 1 : 0]; rig.x += (e.x - rig.x) * Math.min(1, dt * 2.2); rig.z += (e.z - rig.z) * Math.min(1, dt * 2.2); rig.wantH = 30; } else {
      let px = 0, py = 0; const k = this.keys; if (k.has('camUp')) py--; if (k.has('camDown')) py++; if (k.has('camLeft')) px--; if (k.has('camRight')) px++; const M = 14; if (this.settings.edgeScroll && this.mouse.in && !this.drag && !this.panel && document.hasFocus() && !this.lockCam) { if (this.mouse.x < M) px--; if (this.mouse.x > innerWidth - M) px++; if (this.mouse.y < M) py--; if (this.mouse.y > innerHeight - M) py++; }
      if (px || py) { this.lockCam = false; const v = (34 * this.settings.panSpeed * dt) / Math.hypot(px, py), qy = py * 1.2; rig.x += (px - qy) * Math.SQRT1_2 * v; rig.z += (px + qy) * Math.SQRT1_2 * v; } else if ((this.lockCam || k.has('center')) && meV && !this.drag && !this.miniDrag) rig.follow(meV.x, meV.z, dt, (this.cursor.x - meV.x) * 0.16, (this.cursor.z - meV.z) * 0.16, !this.centred); this.centred = true;
    }
    if (this.rmb && !this.panel) { this.rmbT -= dt; if (this.rmbT <= 0 && !this.scene.hover) { this.rmbT = 0.12; this.order(this.cursor.x, this.cursor.z, 0, false); } }
    // Render
    const aim: AimState | null = this.aim && this.aim.slot[0] !== 'I' ? { slot: this.aim.slot as AimState['slot'], x: this.cursor.x, z: this.cursor.z, id: this.scene.hover } : null; this.scene.showRanges = this.keys.has('ranges'); this.scene.tutorialMarker = s.tutorial?.marker ?? null; this.scene.render(gdt, this.view, s, aim, this.cursor, this.reveal);
    this.overlay.draw(gdt, this.view, s, rig, this.scene.hover, false); this.hud.frame(dt, s); this.hudT -= dt; if (this.hudT <= 0) { this.hudT = 0.1; this.hud.slow(s); } this.uiT -= dt; if (this.uiT <= 0) { this.uiT = 0.25; if (this.panel || this.keys.has('score')) this.push(); }
    // Music follows danger, not volume of particles.
    let foes = 0; if (meV) for (const h of s.heroes) if (h.team !== 0 && h.vis && h.x !== undefined && Math.hypot(h.x - meV.x, h.z! - meV.z) < 15) foes++; this.combatT = s.me.inCombat && foes ? 4 : this.combatT - dt; const siege = s.objs.some((o) => o.up && o.hp < o.mhp * 0.95); audio.setIntensity(this.combatT > 0 ? (foes > 1 ? 2 : 1.3) : foes || siege ? 0.8 : s.time > 420 ? 0.35 : 0.1); audio.setHush(!!meV && s.zones.some((z) => z.k === 'hush' && z.tm !== 0 && Math.hypot(z.x - meV.x, z.z - meV.z) < z.r));
    if (this.endT > 0) { this.endT -= dt; if (this.endT <= 0) this.hooks.onEnd(s.over!); }
  }
}
const OBJ_END = [{ x: -56, z: 0 }, { x: 56, z: 0 }]; void FL; void ACTIONS; void WARD_RANGE;
