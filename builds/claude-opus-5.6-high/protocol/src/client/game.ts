import { AudioBus } from '../audio/audio';
import { DT, RULES } from '../content/rules';
import { isUtility, itemName, UTILITY, WEAPONS, type ItemId, type UtilityId, type WeaponId } from '../content/weapons';
import { getAnnex, vaultAt, zoneAt } from '../map/annex';
import type { ActorSnap, Cmd, GameEvent, JoinOptions, RadioOrder, Request, RosterRow, SelfState, Snapshot, Team } from '../protocol/types';
import { mat, trs, type M4 } from '../render/mat';
import { FINISHES, Renderer, type ActorDraw, type Eye, type ItemDraw } from '../render/renderer';
import { ViewModel } from '../render/viewmodel';
import { activeDef, activeItem, currentSpread, slotValid, type ArmsEvent } from '../sim/arms';
import { speedOf } from '../sim/body';
import { CollisionWorld } from '../sim/collision';
import { clamp, DEG, lerp, smooth, wrapAngle, type V3 } from '../sim/math';
import { launch, predict as predictNade } from '../sim/nades';
import type { PoseIn } from '../sim/pose';
import { MOVE } from '../content/rules';
import { Hud } from '../ui/hud';
import { getUi, setUi, storeResult } from '../ui/store';
import { Input } from './input';
import { Interpolator, LagLine, Predictor } from './predict';
import { keyLabel, type Action, type Settings } from './settings';
import type { ToServer } from './local.worker';

const RADIO: [RadioOrder, string][] = [['goA', 'Go to A'], ['goB', 'Go to B'], ['follow', 'Follow me'], ['hold', 'Hold position'], ['spread', 'Spread out'], ['needhelp', 'Need backup'], ['save', 'Save weapons'], ['drop', 'Drop me a rifle'], ['nice', 'Good work']];
interface Corpse { key: number; id: number; team: Team; pose: PoseIn; t: number; weapon: WeaponId | UtilityId }
const REASON = { elimination: 'Team eliminated', time: 'Time expired', disarm: 'Cipher disarmed', detonation: 'Cipher detonated' } as const;

export class Game {
  world = new CollisionWorld(getAnnex().solids); map = getAnnex();
  r: Renderer; audio = new AudioBus(); hud: Hud; input: Input; pred = new Predictor(this.world); interp = new Interpolator(); vm = new ViewModel();
  private worker: Worker | null = null; private seq = 1; private acc = 0; private last = 0; private id = 0; snap: Snapshot | null = null; private roster: RosterRow[] = []; private corpses: Corpse[] = []; private corpseN = 1000;
  private slotWish = -1; private tx = 1; private outbox: Cmd[] = []; private up: LagLine<ToServer> | null = null; private down: LagLine<Snapshot> | null = null; private recent: Cmd[] = [];
  private smoothRp = 0; private smoothRy = 0; private camY = 0; private camInit = false; private fovK = 1; private deathT = 0; private deathEye: Eye | null = null; private fps = 60; private lastTeam: Team = 'attack'; private radioOpen = false; private menuT = 0; private paused = false; private shake = 0; private serverMs = 0; private bobPhase = 0; private pulseRings: { x: number; y: number; z: number; t: number }[] = []; private fireT = 0; private burnSound = 0; private lastPhase = ''; private flashLight = 0; private trail = new Map<number, V3>(); private wasBlind = 0; private hintShown = new Set<string>();
  debugEye: Partial<Eye> | null = null;
  frames = 0; frameMs: number[] = []; running = false;

  constructor(canvas: HTMLCanvasElement, hudRoot: HTMLElement) {
    this.r = new Renderer(canvas); const s = getUi().settings; this.input = new Input(canvas, s); this.hud = new Hud(hudRoot, s); this.hud.visible(false); this.audio.world = this.world; this.apply(s);
    this.input.onAction = (a, d) => this.action(a, d); this.input.onLock = (l) => this.onLock(l); this.hud.project = (x, y, z) => this.project(x, y, z);
    canvas.addEventListener('mousedown', (e) => this.click(e)); addEventListener('resize', () => this.r.resize()); window.addEventListener('keydown', (e: KeyboardEvent) => this.rawKey(e));
    addEventListener('beforeunload', () => this.worker?.terminate());
  }
  apply(s: Settings) { this.input.s = s; this.hud.settings = s; this.audio.setVolume({ master: s.master, sfx: s.sfx, ui: s.ui, music: s.music }); if (this.r.quality !== s.quality || this.r.scale !== s.scale) this.r.setQuality(s.quality, s.scale); this.r.setPalette(s.palette); this.r.finish = (FINISHES.find((f) => f.id === s.finish) ?? FINISHES[0]).tint; document.documentElement.dataset.palette = s.palette; }

  // ------------------------------------------------------------------ session
  join(o: JoinOptions) {
    this.leave(); if (this.r.auto !== 1) { this.r.auto = 1; this.r.setQuality(this.r.quality, this.r.scale); } this.seen = -1; this.slow = 0; this.audio.start(); this.audio.pads(false); const q = new URLSearchParams(location.search), lag = +(q.get('lag') ?? 0); if (lag > 0) { const j = +(q.get('jitter') ?? 0), l = +(q.get('loss') ?? 0) / 100; this.up = new LagLine(lag / 2, j, l); this.down = new LagLine(lag / 2, j, l); } else this.up = this.down = null;
    this.worker = new Worker(new URL('./local.worker.ts', import.meta.url), { type: 'module' }); this.interp = new Interpolator(); if (lag) this.interp.delay = 7; this.pred = new Predictor(this.world); this.snap = null; this.corpses = []; this.roster = []; this.recent = []; this.outbox = []; this.seq = 1; this.camInit = false; this.deathEye = null; this.r.decals = []; this.r.fx.list = []; this.hud.clear(); this.lastPhase = '';
    this.worker.onmessage = (e) => { const m = e.data; if (m.t === 'joined') { this.id = m.id; if (m.hash !== this.r.mapHash) setUi({ screen: 'error', error: 'Map version mismatch between client and server.' }); setUi({ myId: m.id }); } else if (m.t === 'snap') { this.serverMs = m.ms; if (this.down) this.down.send(m.s, performance.now()); else this.onSnap(m.s); } };
    this.worker.onerror = () => setUi({ screen: 'error', error: 'The match simulation stopped unexpectedly.' });
    this.post({ t: 'join', o }); this.input.enabled = true; this.paused = false; setUi({ screen: 'game', overlay: '', score: false, practice: o.mode === 'practice', result: null, round: null, self: null, pauseTab: '' }); this.hud.visible(true); this.input.lock();
  }
  leave() { this.worker?.terminate(); this.worker = null; this.input.enabled = false; this.input.unlock(); this.hud.visible(false); this.snap = null; this.r.setActors([]); this.r.setItems([]); this.r.setVeils([]); this.r.setViewmodel(null, 'vela', this.vm.parts, this.vm.arms, { x: 0, y: 0, z: 0, yaw: 0, pitch: 0, roll: 0, fov: 1 }, 0, false); }
  private post(m: ToServer) { this.worker?.postMessage(m); }
  request(r: Request) { this.post({ t: 'req', r }); }
  buy(item: ItemId, refund = false) { this.request({ t: refund ? 'refund' : 'buy', item, tx: this.tx++ }); }
  /** hide enemies' data source: the client only ever holds what the room chose to send */
  private onSnap(s: Snapshot) {
    const first = !this.snap; this.snap = s; this.interp.push(s); if (first) { this.interp.tick = s.tick - this.interp.delay; }
    const had = this.pred.self; this.pred.reconcile(s);
    if (!had && s.self) { this.input.yaw = s.self.body.yaw; this.input.pitch = 0; this.camInit = false; this.deathEye = null; }
    if (s.roster) { this.roster = s.roster; this.hud.roster(s.roster, s.team, this.id); }
    if (s.team !== this.lastTeam || first) { this.lastTeam = s.team; this.hud.setTeam(s.team); document.documentElement.dataset.team = s.team; }
    for (const e of s.events) this.event(e, s);
    if (s.round.phase !== this.lastPhase) this.phaseChange(s);
    const u = getUi(); setUi({ round: s.round, team: s.team, ...(s.roster ? { roster: s.roster } : {}), ...(u.overlay === 'buy' || u.practice ? { self: s.self } : s.tick % 16 < 2 ? { self: s.self } : {}) });
    if (u.overlay === 'buy' && !s.self?.canBuy) this.closeBuy();
  }
  private phaseChange(s: Snapshot) {
    const p = s.round.phase, was = this.lastPhase; this.lastPhase = p; const side = s.team === 'attack' ? 'Intrusion' : 'Custodian';
    if (p === 'buy') { this.corpses = []; this.r.decals = []; this.deathEye = null; const me = s.self; if (me) { this.input.yaw = me.body.yaw; this.input.pitch = 0; } this.hud.banner('info', `Round ${s.round.round}`, [s.team === 'attack' ? (me?.spike ? 'You carry the Cipher. Arm it at vault A or B.' : 'Get the Cipher to vault A or B and arm it.') : 'Hold both vaults. Disarm the Cipher if it goes live.'], 3400); if (this.input.locked || document.hasFocus()) this.openBuy(); } else if (p === 'live') { this.closeBuy(); this.audio.play('live', 0.8, 1, 'ui'); this.hud.banner('info', side, [s.team === 'attack' ? 'Breach a vault' : 'Hold the annex'], 1500); } else if (p === 'warmup') this.hud.banner('info', `${side} side`, ['Aperture Annex'], 4500); void was;
  }

  // ------------------------------------------------------------------ input
  private lockAt = 0;
  private onLock(l: boolean) { this.lockAt = performance.now(); const u = getUi(); if (u.screen !== 'game') return; if (!l && !u.overlay && !u.result && !this.hud.mapOpen) this.pause(true); if (l && u.overlay === 'pause') this.pause(false); }
  pause(on: boolean) { this.paused = on; this.request({ t: 'pause', on }); setUi({ overlay: on ? 'pause' : '', pauseTab: '' }); if (on) this.input.unlock(); else if (!this.input.locked) this.input.lock(); }
  openBuy() { if (!this.snap?.self?.canBuy || getUi().overlay) return; setUi({ overlay: 'buy', self: this.snap.self }); this.input.unlock(); this.input.clear(); }
  closeBuy() { if (getUi().overlay !== 'buy') return; setUi({ overlay: '' }); this.input.lock(); }
  private click(_e: MouseEvent) { const u = getUi(); if (u.screen !== 'game' || u.overlay || u.result) return; if (this.hud.mapOpen) { const p = this.hud.mapPoint(_e.clientX, _e.clientY); if (p) { this.request({ t: 'ping', x: p.x, y: 0.2, z: p.z }); return; } } if (!this.input.locked) { this.input.lock(); return; } if (!this.snap?.self) this.request({ t: 'spectate', dir: _e.button === 2 ? -1 : 1 }); }
  private rawKey(e: KeyboardEvent) {
    const u = getUi(); if (u.screen !== 'game' || (e.target as HTMLElement)?.tagName === 'INPUT') return;
    if (e.code === 'Enter' && !u.overlay && this.snap && ['buy', 'warmup', 'halftime'].includes(this.snap.round.phase)) this.request({ t: 'skipBuy' });
    if (e.code === 'Escape' && u.overlay === 'buy') this.closeBuy(); else if (e.code === 'Escape' && !u.result && performance.now() - this.lockAt > 250) { if (u.overlay === '') { if (this.hud.mapOpen) { this.hud.setMap(false); this.input.lock(); } else this.pause(true); } else if (u.overlay === 'pause' && !u.pauseTab) this.pause(false); }
    if (this.radioOpen && /^Digit[1-9]$/.test(e.code)) { const o = RADIO[+e.code[5] - 1]; if (o) { this.request({ t: 'radio', order: o[0] }); this.audio.play('radio', 0.7, 1, 'ui'); } this.radioOpen = false; this.hud.radioMenu(null); }
  }
  private action(a: Action, d: boolean) {
    const u = getUi(); if (u.screen !== 'game') return;
    if (a === 'score') { setUi({ score: d }); return; }
    if (a === 'jump' && this.snap && !this.snap.self) { this.request({ t: 'fast', on: d }); return; }
    if (!d) return;
    if (a === 'buy') { if (u.overlay === 'buy') this.closeBuy(); else if (this.snap?.self?.canBuy) this.openBuy(); else if (!u.overlay) this.hud.toast('Buying is closed', true); return; }
    if (u.overlay) return;
    if (a === 'map') { const on = !this.hud.mapOpen; this.hud.setMap(on); if (on) this.input.unlock(); else this.input.lock(); return; }
    if (a === 'radio') { this.radioOpen = !this.radioOpen; this.hud.radioMenu(this.radioOpen ? RADIO.map((r) => r[1]) : null); return; }
    const arms = this.pred.arms; if (!arms) return; if (this.radioOpen && /slot|util/.test(a)) return;
    const S: Partial<Record<Action, number>> = { slot1: 0, slot2: 1, slot3: 2, util1: 3, util2: 4, util3: 5, util4: 6 }; if (a in S) this.slotWish = S[a]!; else if (a === 'quick') this.slotWish = slotValid(arms, arms.last) ? arms.last : 2; else if (a === 'drop') this.request({ t: 'dropGun' }); else if (a === 'ping') { const e = this.eye; const dir = { x: Math.sin(e.yaw) * Math.cos(e.pitch), y: Math.sin(e.pitch), z: Math.cos(e.yaw) * Math.cos(e.pitch) }; const h = this.world.raycast(e.x, e.y, e.z, dir.x, dir.y, dir.z, 90); if (h) this.request({ t: 'ping', x: e.x + dir.x * h.t, y: e.y + dir.y * h.t, z: e.z + dir.z * h.t }); }
  }
  private eye: Eye = { x: 0, y: 2, z: 0, yaw: 0, pitch: 0, roll: 0, fov: 1 };
  private project(x: number, y: number, z: number) { const e = this.eye, dx = x - e.x, dy = y - e.y, dz = z - e.z, sy = Math.sin(e.yaw), cy = Math.cos(e.yaw), sp = Math.sin(e.pitch), cp = Math.cos(e.pitch); const rx = dx * cy - dz * sy, f0 = dx * sy + dz * cy, fz = f0 * cp + dy * sp, uy = -f0 * sp + dy * cp; if (fz < 0.3) return null; const k = innerHeight / 2 / Math.tan(e.fov / 2); return { x: clamp(innerWidth / 2 + (rx / fz) * k, 40, innerWidth - 40), y: clamp(innerHeight / 2 - (uy / fz) * k, 90, innerHeight - 150) }; }

  // ------------------------------------------------------------------ events -> feedback
  private name(id: number) { return this.roster.find((r) => r.id === id)?.name ?? 'Unknown'; }
  private event(e: GameEvent, s: Snapshot) {
    const A = this.audio, H = this.hud, fx = this.r.fx, myShot = e.t === 'shot' && e.id === this.id;
    switch (e.t) {
      case 'shot': {
        let from: V3 = { x: e.x, y: e.y - 0.08, z: e.z }; if (myShot || e.id === s.spectating) from = this.vmPoint(this.vm.muzzle); else if (e.seen) { const m = this.r.muzzleOf(e.id); if (m) { from = m; this.flash(m, WEAPONS[e.weapon].cls === 'precision' ? 1.5 : 1); } }
        if (!myShot) { A.shot(e.weapon, false, e.x, e.y, e.z); if (e.id === s.spectating) this.vm.fire(e.weapon); }
        e.lines.forEach((l, i) => { if (i < 9 && (e.seen || myShot) && Math.hypot(l.x - from.x, l.z - from.z) > 2.5 && (!l.n || i === 0 || e.weapon === 'rampart') && (e.weapon !== 'rampart' || i % 3 === 0) && Math.random() < 0.85) this.r.tracers.push({ ax: from.x, ay: from.y, az: from.z, bx: l.x, by: l.y, bz: l.z, age: 0, life: Math.max(0.045, Math.hypot(l.x - from.x, l.z - from.z) / 320), w: 0.011 }); if (l.n) this.impact(l.x, l.y, l.z, l.n, l.s ?? 'hard'); });
        break;
      }
      case 'blood': for (let i = 0; i < 6; i++) fx.emit({ x: e.x, y: e.y, z: e.z, vx: e.dx * 2.5 + (Math.random() - 0.5) * 2, vy: e.dy * 2 + Math.random() * 1.4, vz: e.dz * 2.5 + (Math.random() - 0.5) * 2, g: 7, drag: 2, life: 0.35, s0: 0.018, s1: 0.03, r: e.armor ? 0.5 : 0.24, gr: e.armor ? 0.52 : 0.02, b: e.armor ? 0.55 : 0.02, a: 0.85 }); fx.emit({ x: e.x, y: e.y, z: e.z, vx: e.dx, vy: 0.2, vz: e.dz, life: 0.32, s0: 0.06, s1: 0.22, kind: 1, r: 0.3, gr: e.armor ? 0.3 : 0.07, b: e.armor ? 0.32 : 0.06, a: 0.5 }); A.at('blood', e.x, e.y, e.z, 0.7, 5); break;
      case 'hit': H.hitmark(e.kill, e.zone === 'head'); A.play('hit', 0.6, 1, 'ui'); if (e.zone === 'head') A.play('head', 0.6, e.helmet ? 0.8 : 1, 'ui'); if (e.kill) A.play('kill', 0.8, 1, 'ui', 0.03); break;
      case 'hurt': { const b = this.pred.body ?? s.self?.body; if (e.from && b) H.hurtFrom(b.x, b.z, e.from.x, e.from.z); A.play('hurt', 0.8, 0.95 + Math.random() * 0.1); this.shake = Math.min(1, this.shake + 0.25 + e.dmg / 120); break; }
      case 'kill': {
        const f = (id: number) => this.roster.find((r) => r.id === id), k = f(e.killer), v = f(e.victim); if (v) H.kill(k, v, f(e.assist), e.weapon, e.head, e.wall, s.team, this.id); for (const list of [this.roster]) { const q = list.find((r) => r.id === e.victim); if (q) { q.alive = false; q.hp = 0; } } H.roster(this.roster, s.team, this.id);
        if (e.y > -40) { const act = this.interp.actors().find((a) => a.id === e.victim); const rel = Math.cos(wrapAngle(Math.atan2(e.dx, e.dz) - e.yaw)); this.corpses.push({ key: this.corpseN++, id: e.victim, team: v?.team ?? (s.team === 'attack' ? 'defend' : 'attack'), t: 0, weapon: act?.weapon ?? 'vela', pose: { x: e.x, y: e.y, z: e.z, yaw: e.yaw, pitch: 0, crouch: e.crouch, phase: act?.phase ?? 0.3, speed: 0, move: 0, ground: true, weapon: act?.weapon ?? 'vela', act: '', fall: rel > 0 ? 1 : -1 } }); if (this.corpses.length > 9) this.corpses.shift(); }
        if (e.victim === this.id) { this.deathT = 0; this.deathEye = { ...this.eye }; A.play('lose', 0.35, 0.8, 'ui'); if (k) H.toast(`${k.name} eliminated you with ${e.weapon === 'fall' || e.weapon === 'spike' ? 'the Cipher' : itemName(e.weapon)}`, true); } break;
      }
      case 'sound': this.sound(e); break;
      case 'boom': this.boom(e.kind, e.x, e.y, e.z); break;
      case 'blind': if (e.dur > 0.8) A.deafen(e.dur); break;
      case 'pulse': A.at('pulse', e.x, e.y, e.z, 1, 12); this.pulseRings.push({ x: e.x, y: e.y, z: e.z, t: 0 }); if (e.wedges.length) H.pulse(e.x, e.z, e.wedges, e.range); H.caption('[ pulse ping ]'); break;
      case 'spike': {
        const n = this.name(e.who), v = e.vault; if (e.what === 'armed') { A.play('armed', 0.9, 1, 'ui'); H.banner(s.team === 'attack' ? 'win' : 'lose', `Cipher armed at ${v}`, [s.team === 'attack' ? 'Protect it for 35 seconds' : 'Retake and disarm it'], 2600); } if (e.what === 'dropped') H.toast(`${n} dropped the Cipher`); if (e.what === 'picked') H.toast(e.who === this.id ? 'You carry the Cipher' : `${n} has the Cipher`); break;
      }
      case 'roundEnd': { const won = e.winner === s.team; A.play(won ? 'win' : 'lose', 0.9, 1, 'ui'); H.banner(won ? 'win' : 'lose', won ? 'Round won' : 'Round lost', [`<em>${REASON[e.reason]}</em>`, `<b>${this.name(e.mvp)}</b> ${e.mvpWhy}`, `<span>+$${e.income.toLocaleString('en-US')} · ${e.note}</span>`], 4600); break; }
      case 'swap': A.play('swap', 0.9, 1, 'ui'); H.banner('info', 'Sides swap', [s.team === 'attack' ? 'You are now Intrusion. Economy reset.' : 'You are now Custodian. Economy reset.'], 6500); break;
      case 'matchEnd': storeResult(e.result); this.input.unlock(); setUi({ result: e.result, overlay: '' }); A.pads(true); break;
      case 'say': H.say(this.name(e.id), e.text, e.id === this.id); if (e.id !== this.id) A.play('radio', 0.35, 1, 'ui'); break;
      case 'ping': H.ping(e.x, e.y, e.z, this.name(e.id)); A.play('ping', 0.6, 1, 'ui'); break;
      case 'deny': H.toast(e.why, true); A.play('deny', 0.7, 1, 'ui'); break;
      case 'bought': A.play('buy', 0.7, e.refund ? 0.8 : 1, 'ui'); break;
      case 'dmglog': H.dlog(e.text); break; case 'phase': break;
    }
  }
  private sound(e: Extract<GameEvent, { t: 'sound' }>) {
    const A = this.audio, own = e.id === this.id, R = () => 0.94 + Math.random() * 0.12, n = Math.floor(Math.random() * 4);
    switch (e.k) {
      case 'step': A.at((this.onMetal(e.x, e.y, e.z) ? 'metalstep.' : 'step.') + n, e.x, e.y + 0.1, e.z, 0.95, 6, R()); break; case 'land': A.at('land', e.x, e.y, e.z, 0.8, 5); break; case 'jump': A.at('jump', e.x, e.y, e.z, 0.4); break;
      case 'reload': A.reload(false, e.w ? WEAPONS[e.w as WeaponId].reload : 2, e.x, e.y, e.z); break; case 'draw': A.at('draw', e.x, e.y, e.z, 0.4, 2); break; case 'drop': A.at('drop', e.x, e.y, e.z, 0.8, 4); break; case 'pickup': if (own) A.play('pickup', 0.6); else A.at('pickup', e.x, e.y, e.z, 0.5, 3); break;
      case 'bounce': A.at('bounce.' + (e.w ?? 'frag'), e.x, e.y, e.z, 0.9, 6, R()); break; case 'throw': A.at('whoosh', e.x, e.y, e.z, 0.6, 4); break; case 'dry': A.at('dry', e.x, e.y, e.z, 0.4, 2); break; case 'scope': A.at('scope', e.x, e.y, e.z, 0.3, 2); break; case 'melee': A.at('whoosh', e.x, e.y, e.z, 0.6, 3); break; case 'meleeHit': A.at('thud', e.x, e.y, e.z, 1, 5); break;
      case 'arming': A.at('key', e.x, e.y, e.z, 1, 6, 1 + n * 0.09, true); if (!own) this.hud.caption('[ arming sounds ]'); break; case 'disarming': A.at('wire', e.x, e.y, e.z, 1, 6, R(), true); if (!own) this.hud.caption('[ disarming sounds ]'); break; case 'beep': A.at('beep', e.x, e.y + 0.3, e.z, 1, 14, 1, true); break; case 'burn': break;
    }
  }
  private onMetal(x: number, y: number, z: number) { const h = this.world.raycast(x, y + 0.5, z, 0, -1, 0, 1.6); return h?.solid.mat === 13; }
  private boom(k: UtilityId | 'spike', x: number, y: number, z: number) {
    const A = this.audio, fx = this.r.fx, H = this.hud; A.at('boom.' + k, x, y, z, k === 'spike' ? 1.4 : 1, k === 'spike' ? 60 : k === 'frag' ? 18 : 12, 1, true); const near = clamp(1 - Math.hypot(x - this.eye.x, z - this.eye.z) / (k === 'spike' ? 60 : 12), 0, 1);
    if (k === 'frag' || k === 'spike') { const q = k === 'spike' ? 4 : 1; this.shake = Math.min(1.6, this.shake + near * (k === 'spike' ? 2 : 1)); fx.emit({ x, y: y + 0.4 * q, z, life: 0.16, s0: 0.9 * q, s1: 2.4 * q, kind: 0, add: true, r: 9, gr: 5, b: 2, a: 0.9 }); for (let i = 0; i < 26 * (q > 1 ? 2 : 1); i++) { const a = Math.random() * 6.28, v = (3 + Math.random() * 11) * Math.sqrt(q), e = Math.random(); fx.emit({ x, y: y + 0.2, z, vx: Math.cos(a) * v, vy: e * 9, vz: Math.sin(a) * v, g: 10, drag: 1.6, life: 0.35 + Math.random() * 0.5, s0: 0.014 * q, s1: 0.005, len: 0.22, kind: 2, add: true, r: 7, gr: 3, b: 0.8 }); } for (let i = 0; i < 16 * q; i++) { const a = Math.random() * 6.28, v = Math.random() * 3 * q; fx.emit({ x: x + Math.cos(a) * 0.4 * q, y: y + 0.3 + Math.random() * q, z: z + Math.sin(a) * 0.4 * q, vx: Math.cos(a) * v, vy: 0.6 + Math.random() * 1.6 * q, vz: Math.sin(a) * v, drag: 2, life: 1 + Math.random() * 1.3 * q, s0: 0.35 * q, s1: 1.25 * q, kind: 1, r: 0.2, gr: 0.19, b: 0.18, a: 0.55 }); } this.r.addDecal({ x, y, z, nx: 0, ny: 1, nz: 0, s: 1.1 * q, r: 0.02, g: 0.02, b: 0.02, a: 0.8, kind: 1, seed: Math.random(), until: this.r.time + 40 }); if (k === 'spike') for (let i = 0; i < 60; i++) { const a = Math.random() * 6.28, v = 6 + Math.random() * 20; fx.emit({ x, y: y + 1, z, vx: Math.cos(a) * v, vy: Math.random() * 14, vz: Math.sin(a) * v, g: 6, drag: 0.8, life: 0.8 + Math.random(), s0: 0.05, s1: 0.01, len: 0.5, kind: 2, add: true, r: 8, gr: 1, b: 4.5 }); } }
    if (k === 'flash') { fx.emit({ x, y: y + 0.1, z, life: 0.14, s0: 1.2, s1: 3.2, add: true, r: 12, gr: 12, b: 11 }); for (let i = 0; i < 14; i++) { const a = Math.random() * 6.28; fx.emit({ x, y, z, vx: Math.cos(a) * 6, vy: Math.random() * 6, vz: Math.sin(a) * 6, g: 9, life: 0.4, s0: 0.012, s1: 0.004, len: 0.16, kind: 2, add: true, r: 6, gr: 6, b: 5 }); } H.caption('[ flash detonation ]'); }
    if (k === 'veil') H.caption('[ veil blooming ]'); if (k === 'thermite') { H.caption('[ thermite burning ]'); for (let i = 0; i < 18; i++) { const a = Math.random() * 6.28; fx.emit({ x, y: y + 0.1, z, vx: Math.cos(a) * 4, vy: 2 + Math.random() * 4, vz: Math.sin(a) * 4, g: 12, life: 0.6, s0: 0.03, s1: 0.01, add: true, r: 8, gr: 2.4, b: 0.5 }); } } if (k === 'pulse') for (let i = 0; i < 10; i++) { const a = Math.random() * 6.28; fx.emit({ x, y, z, vx: Math.cos(a) * 3, vy: Math.random() * 3, vz: Math.sin(a) * 3, g: 9, life: 0.4, s0: 0.015, s1: 0.01, kind: 6, r: 0.2, gr: 0.9, b: 0.8 }); }
  }
  private impact(x: number, y: number, z: number, n: [number, number, number], s: string) {
    const fx = this.r.fx, c = s === 'crate' ? [0.42, 0.34, 0.22] : s === 'thin' ? [0.6, 0.38, 0.14] : s === 'metal' || s === 'rail' ? [0.3, 0.3, 0.32] : s === 'glass' ? [0.75, 0.88, 0.92] : [0.5, 0.49, 0.47];
    this.r.addDecal({ x, y, z, nx: n[0], ny: n[1], nz: n[2], s: s === 'glass' ? 0.07 : 0.055, r: c[0] * 0.75, g: c[1] * 0.75, b: c[2] * 0.75, a: 0.95, kind: 0, seed: Math.random(), until: this.r.time + 45 });
    if (Math.hypot(x - this.eye.x, z - this.eye.z) > 45) return; fx.emit({ x: x + n[0] * 0.05, y: y + n[1] * 0.05, z: z + n[2] * 0.05, vx: n[0] * 0.9, vy: n[1] * 0.9 + 0.25, vz: n[2] * 0.9, drag: 3, life: 0.5, s0: 0.05, s1: 0.26, kind: 1, r: c[0], gr: c[1], b: c[2], a: 0.4 });
    const m = s === 'metal' || s === 'rail'; for (let i = 0; i < (m ? 7 : 4); i++) { const j = () => (Math.random() - 0.5) * 4; if (m) fx.emit({ x, y, z, vx: n[0] * 4 + j(), vy: n[1] * 4 + j() + 1, vz: n[2] * 4 + j(), g: 11, life: 0.22 + Math.random() * 0.2, s0: 0.006, s1: 0.002, len: 0.06, kind: 2, add: true, r: 6, gr: 4, b: 1.6 }); else fx.emit({ x, y, z, vx: n[0] * 2.4 + j() * 0.5, vy: n[1] * 2.4 + 1.2 + j() * 0.4, vz: n[2] * 2.4 + j() * 0.5, g: 11, life: 0.5, s0: 0.012, s1: 0.009, kind: 6, r: c[0] * 0.9, gr: c[1] * 0.9, b: c[2] * 0.9, spin: 12 }); }
    if (Math.random() < 0.6) this.audio.at('thud', x, y, z, 0.22, 3, m ? 2.1 : 1.4);
  }
  private flash(m: V3, k: number) { this.r.fx.emit({ x: m.x, y: m.y, z: m.z, life: 0.045, s0: 0.13 * k, s1: 0.18 * k, kind: 3, add: true, r: 6, gr: 3.6, b: 1.3 }); this.r.fx.emit({ x: m.x, y: m.y, z: m.z, life: 0.05, s0: 0.3 * k, s1: 0.4 * k, kind: 0, add: true, r: 0.8, gr: 0.42, b: 0.14 }); }
  /** Remap a point drawn with the viewmodel projection into the world projection. */
  private vmPoint(p: V3): V3 { const e = this.eye, k = Math.tan(e.fov / 2) / Math.tan(this.vmFovY() / 2), s = Math.sin(e.yaw), c = Math.cos(e.yaw), sp = Math.sin(e.pitch), cp = Math.cos(e.pitch), d = { x: p.x - e.x, y: p.y - e.y, z: p.z - e.z }; const r = (d.x * c - d.z * s) * k, f0 = d.x * s + d.z * c, f = f0 * cp + d.y * sp, u = (-f0 * sp + d.y * cp) * k; return { x: e.x + c * r + s * cp * f - s * sp * u, y: e.y + sp * f + cp * u, z: e.z - s * r + c * cp * f - c * sp * u }; }
  private vmFovY() { return getUi().settings.vmFov * DEG; }

  private localArms(e: ArmsEvent) {
    const A = this.audio; switch (e.k) {
      case 'fire': this.vm.fire(e.def.id); A.shot(e.def.id, true, 0, 0, 0); this.flash(this.vmPoint(this.vm.muzzle), e.def.cls === 'sidearm' ? 0.45 : e.def.cls === 'smg' ? 0.5 : e.def.cls === 'rifle' ? 0.6 : 0.85); this.flashLight = 1; { const q = this.vmPoint(this.vm.eject), y = this.eye.yaw; if (e.def.id !== 'rook') this.r.fx.emit({ x: q.x, y: q.y, z: q.z, vx: Math.cos(y) * 1.7 + Math.random() * 0.5, vy: 1.7 + Math.random() * 0.6, vz: -Math.sin(y) * 1.7 + Math.random() * 0.5, g: 11, life: 0.9, s0: 0.0045, s1: 0.0045, kind: 6, r: 0.75, gr: 0.5, b: 0.18, spin: 20, floor: this.pred.body?.y ?? 0 }); A.play('shell', 0.25, 1, 'sfx', 0.38 + Math.random() * 0.1); } break;
      case 'melee': this.vm.fire('tool'); A.play('whoosh', 0.6); break; case 'dry': A.play('dry', 0.6); this.hud.toast('Empty', true); break; case 'reload': A.reload(true, e.def.reload); break; case 'draw': A.play('draw', 0.35); break; case 'scope': A.play('scope', 0.5); break; case 'throw': this.vm.released(); A.play('whoosh', 0.7); break;
    }
  }

  // ------------------------------------------------------------------ main loop
  startLoop() { if (this.running) return; this.running = true; this.last = performance.now(); const loop = (t: number) => { if (!this.running) return; requestAnimationFrame(loop); this.tickFrame(t); }; requestAnimationFrame(loop); }
  private tickFrame(t: number) {
    const dt = Math.min(0.1, Math.max(0.0001, (t - this.last) / 1000)); this.last = t; this.fps += (1 / dt - this.fps) * 0.06; this.frames++; this.frameMs.push(dt * 1000); if (this.frameMs.length > 600) this.frameMs.shift();
    this.adapt(dt);
    try { if (getUi().screen === 'game' && this.worker) this.play(dt); else this.menu(dt); } catch (e) { this.running = false; console.error(e); setUi({ screen: 'error', error: 'Rendering stopped: ' + (e instanceof Error ? e.message : String(e)) }); }
  }
  private slow = 0; private seen = 0;
  /** Two seconds in which most frames run long drop the resolution one step; it returns to full at the next match. */
  private adapt(dt: number) {
    if (document.hidden || getUi().screen !== 'game') return; this.seen += dt; if (dt > 0.0195) this.slow += dt; if (this.seen < 2) return;
    const s = getUi().settings; if (s.autoRes && this.slow > this.seen * 0.6 && this.r.auto > 0.6) { this.r.auto = Math.round((this.r.auto - 0.12) * 100) / 100; this.r.setQuality(s.quality, s.scale); } this.seen = this.slow = 0;
  }
  private play(dt: number) {
    const now = performance.now(), ui = getUi(), S = ui.settings; if (this.down) for (const s of this.down.recv(now)) this.onSnap(s);
    const s = this.snap; if (!s) { this.menu(dt); return; }
    this.interp.advance(dt); const active = !ui.overlay && !this.paused && !ui.result;
    // ---- fixed-rate input sampling and prediction
    if (!this.paused && !s.round.paused) {
      this.acc = Math.min(0.2, this.acc + dt);
      while (this.acc >= DT) {
        this.acc -= DT; const arms = this.pred.arms; if (this.input.wheel && arms) { const order = [0, 1, 2, 3, 4, 5, 6].filter((k) => slotValid(arms, k)), i = order.indexOf(arms.slot); this.slotWish = order[(i + this.input.wheel + order.length) % order.length]; this.input.wheel = 0; }
        const c: Cmd = { seq: this.seq++, btn: this.input.buttons(active && !this.hud.mapOpen), yaw: this.input.yaw, pitch: this.input.pitch, slot: this.slotWish, view: this.interp.tick }; this.slotWish = -1; const o = this.pred.predict(c, (e) => this.localArms(e)); this.outbox.push(c);
        if (o && this.pred.body) { const b = this.pred.body, n = Math.floor(Math.random() * 4); if (o.step) { const loud = speedOf(b) > 2.6 && b.crouch < 0.5; this.audio.play((this.onMetal(b.x, b.y, b.z) ? 'metalstep.' : 'step.') + n, loud ? 0.4 : 0.07, 0.94 + Math.random() * 0.12); } if (o.landed > 2.5) this.audio.play('land', clamp(o.landed / 9, 0.2, 0.8)); if (o.jumped) this.audio.play('jump', 0.35); }
      }
      if (this.outbox.length) { this.recent = [...this.recent, ...this.outbox].slice(-Math.max(12, this.outbox.length + 6)); this.outbox = []; const m: ToServer = { t: 'cmds', c: this.recent }; if (this.up) this.up.send(m, now); else this.post(m); }
      if (this.up) for (const m of this.up.recv(now)) this.post(m);
    }
    // ---- camera
    const self = this.pred.self, vFov = (hf: number) => 2 * Math.atan(Math.tan((hf * DEG) / 2) * (9 / 16)); let first: ActorSnap | null = null; const e = this.eye; let zoom = 1, scope = 0, spread = 1; const actors = this.interp.actors(); let team = s.team as Team | null; let vmIn: Parameters<ViewModel['update']>[2] | null = null; let weapon: WeaponId | UtilityId = 'vela';
    this.shake = Math.max(0, this.shake - dt * 2.4); const sh = (S.reducedMotion ? 0.15 : 1) * this.shake * this.shake;
    if (self && this.pred.body && this.pred.arms) {
      const v = this.pred.view(clamp(this.acc / DT, 0, 1), dt), a = this.pred.arms, b = this.pred.body, d = activeDef(a); if (!this.camInit) { this.camY = v.y; this.camInit = true; } const dy = v.y - this.camY; this.camY = Math.abs(dy) > 1.2 || !b.ground ? v.y : this.camY + dy * (1 - Math.exp(-dt * 22));
      const k = 1 - Math.exp(-dt * 38); this.smoothRp += (v.rp - this.smoothRp) * k; this.smoothRy += (v.ry - this.smoothRy) * k;
      e.x = v.x; e.z = v.z; e.y = this.camY + lerp(MOVE.eye, MOVE.crouchEye, v.crouch); e.yaw = this.input.yaw + this.smoothRy * DEG; e.pitch = clamp(this.input.pitch + this.smoothRp * DEG, -1.55, 1.55); e.roll = 0; scope = a.scope; const fv = scope && d.scope ? d.scope.fovs[scope - 1] : S.fov; zoom = Math.tan((fv * DEG) / 2) / Math.tan((S.fov * DEG) / 2); spread = currentSpread(a, b, d); weapon = activeItem(a);
      this.input.sensMul = scope ? zoom * S.zoomSens : 1; if (d.id === 'tool' || a.slot >= 3) spread = 0.4;
      vmIn = { weapon, speed: speedOf(b), ground: b.ground, phase: v.phase, crouch: v.crouch, vy: b.vy, reload: a.reload > 0 && d.reload ? 1 - a.reload / d.reload : 0, draw: a.slot >= 3 ? a.draw / 0.42 : d.draw ? a.draw / d.draw : 0, throwing: a.throwing, scope: a.scope, yaw: this.input.yaw, pitch: this.input.pitch, inspect: this.input.is('inspect') && active, act: self.act !== '', lefty: S.lefty, reduced: S.reducedMotion };
    } else {
      this.deathT += dt; this.input.sensMul = 1; const sp = actors.find((a) => a.id === s.spectating);
      if (this.deathEye && (this.deathT < 1.7 || !sp)) { const D = this.deathEye, q = smooth(this.deathT / 0.5); e.x = D.x; e.z = D.z; e.y = D.y - 1.15 * q; e.yaw = D.yaw; e.pitch = D.pitch * (1 - q) + 0.12 * q; e.roll = 0.5 * q; team = null; } else if (sp) { first = sp; e.x = sp.x; e.z = sp.z; const ty = sp.y + lerp(MOVE.eye, MOVE.crouchEye, sp.crouch); e.y = Math.abs(ty - e.y) > 1.5 ? ty : e.y + (ty - e.y) * (1 - Math.exp(-dt * 20)); const f = sp.first; e.yaw = sp.yaw + (f?.ry ?? 0) * DEG; e.pitch = sp.pitch + (f?.rp ?? 0) * DEG; e.roll = 0; scope = sp.scope; weapon = sp.weapon; const w = !isUtility(weapon) ? WEAPONS[weapon as WeaponId] : null; if (scope && w?.scope) zoom = Math.tan((w.scope.fovs[scope - 1] * DEG) / 2) / Math.tan((S.fov * DEG) / 2); vmIn = { weapon, speed: sp.speed, ground: sp.ground, phase: sp.phase, crouch: sp.crouch, vy: 0, reload: sp.reload, draw: f?.draw ?? 0, throwing: 0, scope, yaw: sp.yaw, pitch: sp.pitch, inspect: false, act: sp.act !== '', lefty: S.lefty, reduced: S.reducedMotion }; } else team = null;
    }
    if (sh > 0.001) { e.pitch += Math.sin(now * 0.071) * 0.018 * sh; e.yaw += Math.sin(now * 0.053) * 0.018 * sh; e.roll += Math.sin(now * 0.043) * 0.02 * sh; }
    this.fovK += (zoom - this.fovK) * (1 - Math.exp(-dt * 30)); e.fov = 2 * Math.atan(Math.tan(vFov(S.fov) / 2) * this.fovK);
    // ---- actors
    const dead = new Set(this.corpses.map((c) => c.id)); const draw: ActorDraw[] = [];
    for (const a of actors) { if (a.id === first?.id || dead.has(a.id)) continue; const tm = this.teamOf(a.id, s); const near = tm === s.team ? clamp((1.25 - Math.hypot(a.x - e.x, a.z - e.z)) / 0.55, 0, 1) : 0; if (near >= 1) continue; draw.push({ key: a.id, team: tm, weapon: a.weapon, spike: a.spike, fade: near, pose: { x: a.x, y: a.y, z: a.z, yaw: a.yaw, pitch: a.pitch, crouch: a.crouch, phase: a.phase, speed: a.speed, move: a.move, ground: a.ground, weapon: a.weapon, act: a.act, reload: a.reload } }); }
    for (const c of this.corpses) { c.t += dt; if (c.id === this.id && this.deathEye && !first) continue; if (c.t > 14) continue; draw.push({ key: c.key, team: c.team, weapon: c.weapon, spike: false, fade: clamp((c.t - 11) / 3, 0, 1), pose: { ...c.pose, death: clamp(c.t / 0.55, 0.01, 1) } }); }
    this.r.setActors(draw);
    // ---- items
    const items: ItemDraw[] = []; for (const d of s.drops) items.push({ key: 'd' + d.id, model: d.item, m: trs(mat(), d.x, d.y + 0.02, d.z, d.yaw, 0, Math.PI / 2) }); const nades = this.interp.nades(); const keep = new Set<number>();
    for (const n of nades) { items.push({ key: 'n' + n.id, model: n.kind, m: trs(mat(), n.x, n.y, n.z, now * 0.011 + n.id, now * 0.008, 0, 1.25) }); keep.add(n.id); const p = this.trail.get(n.id); if (p && Math.hypot(p.x - n.x, p.y - n.y, p.z - n.z) > 0.12) { const c = this.r.teamColors[n.team]; this.r.fx.emit({ x: n.x, y: n.y, z: n.z, life: 0.32, s0: 0.035, s1: 0.01, add: true, r: c[0] * 1.4, gr: c[1] * 1.4, b: c[2] * 1.4, a: 0.7 }); this.trail.set(n.id, { x: n.x, y: n.y, z: n.z }); } else if (!p) this.trail.set(n.id, { x: n.x, y: n.y, z: n.z }); } for (const k of this.trail.keys()) if (!keep.has(k)) this.trail.delete(k);
    const sp = s.spike; if (sp.known && (sp.state === 'dropped' || sp.state === 'armed' || sp.state === 'disarmed')) { items.push({ key: 'spike', model: 'spike', m: trs(mat(), sp.x, sp.y, sp.z, 0.4) }); if (sp.state === 'armed') { const iv = sp.time > 20 ? 1 : sp.time > 10 ? 0.6 : sp.time > 5 ? 0.35 : 0.17; const q = (sp.time % iv) / iv; if (q > 0.7 && Math.random() < dt * 40) this.r.fx.emit({ x: sp.x, y: sp.y + 0.36, z: sp.z, life: 0.12, s0: 0.12, s1: 0.3, add: true, r: 5, gr: 0.4, b: 2.6, a: 0.8 }); } }
    this.r.setItems(items); this.r.setVeils(s.veils.map((v) => ({ ...v, age: v.age + (this.interp.tick - s.tick + this.interp.delay) * DT * 0 })));
    // ---- thermite flames
    this.fireT += dt; if (this.fireT > 0.045) { this.fireT = 0; for (const f of s.fires) for (let i = 0; i < 5; i++) { const c = f.cells[Math.floor(Math.random() * f.cells.length)]; this.r.fx.emit({ x: c[0] + (Math.random() - 0.5) * 0.4, y: c[1] + 0.3, z: c[2] + (Math.random() - 0.5) * 0.4, vy: 0.5, life: 0.5, s0: 0.3, s1: 0.42, kind: 4, add: true, r: 3.6, gr: 1.7, b: 0.5, a: 0.75 }); if (Math.random() < 0.3) this.r.fx.emit({ x: c[0], y: c[1] + 0.3, z: c[2], vx: (Math.random() - 0.5) * 1.5, vy: 2 + Math.random() * 2, vz: (Math.random() - 0.5) * 1.5, life: 0.8, s0: 0.012, s1: 0.004, add: true, r: 7, gr: 2.6, b: 0.5 }); } }
    this.burnSound -= dt; if (s.fires.length && this.burnSound <= 0) { this.burnSound = 0.7; for (const f of s.fires) { const c = f.cells[0]; this.audio.at('burn', c[0], c[1], c[2], 0.8, 5); } }
    // ---- viewmodel
    const cam = trs(mat(), e.x, e.y, e.z, e.yaw, e.pitch, e.roll); if (vmIn && team) { this.vm.update(dt, cam as M4, vmIn); this.flashLight = Math.max(0, this.flashLight - dt * 16); }
    this.r.setViewmodel(team && vmIn && !this.vm.hidden ? team : null, weapon, this.vm.parts, this.vm.arms, e, this.sunSmooth(e, dt), S.lefty); 
    this.pulseRings = this.pulseRings.filter((p) => (p.t += dt) < 1); const rings = this.pulseRings.map((p) => ({ x: p.x, y: this.floorY(p), z: p.z, r: 13 * Math.sqrt(p.t), a: (1 - p.t) * 0.8, c: [0.4, 3.4, 3] }));
    if (ui.practice && self && this.pred.arms && this.pred.arms.slot >= 3 && active) this.preview(e, rings);
    this.audio.indoor = this.r.sunAt(e.x, e.y, e.z) ? 0.35 : 1; this.audio.listen(e.x, e.y, e.z, e.yaw, e.pitch);
    this.r.frame(dt, e, s.fires, this.vmFovY(), rings);
    // ---- HUD
    this.hud.root.classList.toggle('cover', ui.overlay !== '' || !!ui.result);
    const z = zoneAt(this.map, e.x, e.y - 1.2, e.z); let prompt = '', act: { label: string; t: number; max: number } | null = null; const K = S.keys, a0 = self ?? null;
    if (a0?.act) act = { label: a0.act === 'arm' ? 'ARMING CIPHER' : a0.kit ? 'DISARMING WITH KIT' : 'DISARMING', t: a0.actT, max: a0.actMax }; else if (first?.act) act = { label: first.act === 'arm' ? 'ARMING CIPHER' : 'DISARMING', t: 0, max: first.act === 'arm' ? RULES.armTime : RULES.disarmTime };
    if (a0 && this.pred.body) { const b = this.pred.body, near = s.drops.filter((d) => Math.hypot(d.x - b.x, d.z - b.z) < 1.7 && Math.abs(d.y - b.y) < 1.5)[0]; if (a0.spike && s.round.phase === 'live' && vaultAt(this.map, b)) prompt = `Hold ${keyLabel(K.use)} to arm the Cipher`; else if (s.team === 'defend' && sp.state === 'armed' && Math.hypot(sp.x - b.x, sp.z - b.z) < RULES.interactRange) prompt = `Hold ${keyLabel(K.use)} to disarm`; else if (near && near.item !== 'spike' && a0.arms.primary?.id !== near.item && a0.arms.sidearm?.id !== near.item) prompt = `${keyLabel(K.use)}  take ${itemName(near.item)}`; }
    const fo = first?.first; const blind = a0 ? a0.blind : fo?.blind ?? 0; this.wasBlind = Math.max(this.wasBlind - dt, blind);
    this.hud.frame({ s, self: a0 && this.pred.arms ? { ...a0, arms: this.pred.arms } : null, view: { x: e.x, y: e.y, z: e.z, yaw: e.yaw }, spec: first ? this.roster.find((r) => r.id === first!.id) ?? null : null, first: first && fo ? { ...fo, weapon: first.weapon } : null, spread, fovY: e.fov, scope: this.vm.hidden ? scope : 0, zoneName: z?.name ?? '', prompt, act, blind, blindMax: a0?.blindMax ?? 2, fps: this.fps, net: `${this.r.drawCalls} draws · tick p95 ${this.serverMs.toFixed(2)} ms · corrections ${this.pred.corrections}`, dead: !a0, showCross: !!a0 && !ui.overlay && !this.vm.hidden && !(WEAPONS[weapon as WeaponId]?.scope && !scope) }, dt);
    void smooth; void this.hintShown; void this.bobPhase;
  }
  private teamOf(id: number, s: Snapshot): Team { return this.roster.find((r) => r.id === id)?.team ?? (s.team === 'attack' ? 'defend' : 'attack'); }
  private sunK = 0; private sunSmooth(e: Eye, dt: number) { const t = this.r.sunAt(e.x, e.y, e.z); this.sunK += (t - this.sunK) * (1 - Math.exp(-dt * 10)); return this.sunK; }
  private floorY(p: V3) { const y = this.world.support(p.x, p.z, 0.1, p.y + 0.1, 0.05, 3); return y === -Infinity ? p.y : y; }
  private preview(e: Eye, rings: { x: number; y: number; z: number; r: number; a: number; c: number[] }[]) { const b = this.pred.body!, a = this.pred.arms!, u = a.util[a.slot - 3]; if (!u) return; const path: V3[] = [], end = predictNade(this.world, launch(this.world, e.x, e.y, e.z, b.yaw, b.pitch, b.vx, b.vy, b.vz, a.underhand && a.throwing > 0), u, 3, path); for (const p of path) this.r.fx.emit({ x: p.x, y: p.y, z: p.z, life: 0.02, s0: 0.03, s1: 0.03, add: true, r: 0.6, gr: 3, b: 2.6, a: 1 }); rings.push({ x: end.x, y: this.floorY(end), z: end.z, r: u === 'veil' ? UTILITY.veil.radius : u === 'thermite' ? UTILITY.thermite.radius : 0.4, a: 0.7, c: [0.4, 3, 2.6] }); }

  // ------------------------------------------------------------------ menu backdrop
  menuActors: ActorDraw[] = [{ key: 1, team: 'defend', weapon: 'aster', spike: false, fade: 0, pose: { x: -22.1, y: 0, z: 11.2, yaw: 2.75, pitch: -0.05, crouch: 0, phase: 0.2, speed: 0, move: 0, ground: true, weapon: 'aster', act: '' } }, { key: 2, team: 'defend', weapon: 'longglass', spike: false, fade: 0, pose: { x: -24.9, y: 0, z: 15.4, yaw: 3.3, pitch: 0, crouch: 1, phase: 0.2, speed: 0, move: 0, ground: true, weapon: 'longglass', act: '' } }];
  private menu(dt: number) {
    this.menuT += dt; const t = getUi().settings.reducedMotion ? 0 : this.menuT, e = this.eye; e.x = -24.3 + Math.sin(t * 0.11) * 0.3; e.y = 1.35 + Math.sin(t * 0.17) * 0.05; e.z = 7.9 + Math.cos(t * 0.09) * 0.25; e.yaw = 0.3 + Math.sin(t * 0.07) * 0.05; e.pitch = 0.055 + Math.sin(t * 0.13) * 0.01; e.roll = 0; e.fov = 0.86; if (this.debugEye) Object.assign(e, { fov: 1.02 }, this.debugEye);
    for (const a of this.menuActors) { a.pose.pitch = -0.04 + Math.sin(t * 0.9 + a.key) * 0.012; } this.r.setActors(this.menuActors); this.r.setItems([{ key: 'spike', model: 'spike', m: trs(mat(), -24.2, 1.36, 13.5, 0.7) }]); this.r.setVeils([]); this.r.setViewmodel(null, 'vela', this.vm.parts, this.vm.arms, e, 0, false); this.audio.listen(e.x, e.y, e.z, e.yaw, e.pitch); this.r.frame(dt, e, [], 1);
  }
}
export type { SelfState };
