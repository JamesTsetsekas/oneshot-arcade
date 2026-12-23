/** Pointer-locked mouse and remappable keys, turned into per-tick commands. */
import { BTN } from '../../shared/sim/player';
import type { Action, Settings } from '../settings';

export class Input {
  yaw = 0; pitch = 0; lookX = 0; lookY = 0; locked = false; enabled = false; slot = 0; support = 0; onLock: (on: boolean) => void = () => {}; onAction: (a: Action, down: boolean) => void = () => {}; onError: () => void = () => {};
  private readonly down = new Set<Action>(); private map = new Map<string, Action[]>(); private latch = 0; private adsOn = false; private crouchOn = false; private sprintOn = false; private raw = true; mouseScale = 1; private settings: Settings; private readonly off: (() => void)[] = []; private deployTicks = 0;
  constructor(private readonly el: HTMLElement, s: Settings) {
    this.settings = s; this.configure(s); const on = <K extends keyof DocumentEventMap>(k: K, f: (e: DocumentEventMap[K]) => void, o?: AddEventListenerOptions) => { document.addEventListener(k, f, o); this.off.push(() => document.removeEventListener(k, f, o)); };
    on('keydown', (e) => { if (!this.enabled) return; const a = this.map.get(e.code); if (a || e.code === 'Tab') e.preventDefault(); if (e.repeat || !a) return; for (const x of a) this.press(x, true); }, { capture: true }); on('keyup', (e) => { for (const x of this.map.get(e.code) ?? []) this.press(x, false); });
    on('mousedown', (e) => { if (!this.enabled || !this.locked) return; e.preventDefault(); for (const x of this.map.get(`Mouse${e.button}`) ?? []) this.press(x, true); }); on('mouseup', (e) => { for (const x of this.map.get(`Mouse${e.button}`) ?? []) this.press(x, false); }); on('contextmenu', (e) => { if (this.enabled) e.preventDefault(); });
    on('wheel', (e) => { if (this.enabled && this.locked && Math.abs(e.deltaY) > 2) { this.slot ^= 1; this.adsOn = false; } }, { passive: true });
    on('mousemove', (e) => { if (!this.enabled || !this.locked) return; const mx = e.movementX, my = e.movementY; if (Math.abs(mx) > 700 || Math.abs(my) > 700) return; const k = 0.00038 * this.settings.sens * this.mouseScale; this.yaw += mx * k; this.pitch = Math.max(-1.5, Math.min(1.5, this.pitch + my * k * (this.settings.invertY ? -1 : 1))); this.lookX += mx * k; this.lookY += my * k; });
    on('pointerlockchange', () => { this.locked = document.pointerLockElement === this.el; if (!this.locked) this.release(); this.onLock(this.locked); }); on('pointerlockerror', () => this.onError()); const blur = () => this.release(); window.addEventListener('blur', blur); this.off.push(() => window.removeEventListener('blur', blur));
  }
  configure(s: Settings) { this.settings = s; this.map = new Map(); for (const a of Object.keys(s.binds) as Action[]) for (const c of s.binds[a]) this.map.set(c, [...(this.map.get(c) ?? []), a]); }
  async lock(): Promise<boolean> {
    try { const f = this.el.requestPointerLock.bind(this.el) as (o?: { unadjustedMovement?: boolean }) => Promise<void> | undefined; try { await f(this.raw ? { unadjustedMovement: true } : undefined); } catch (e) { if (this.raw && (e as Error).name === 'NotSupportedError') { this.raw = false; await f(); } else throw e; } return true; } catch { this.onError(); return false; }
  }
  unlock() { if (document.pointerLockElement) document.exitPointerLock(); }
  release() { for (const a of [...this.down]) { this.down.delete(a); this.onAction(a, false); } this.adsOn = this.crouchOn = this.sprintOn = false; this.latch = 0; this.deployTicks = 0; }
  reset(yaw: number) { this.yaw = yaw; this.pitch = 0; this.slot = 0; this.adsOn = this.crouchOn = this.sprintOn = false; }
  held(a: Action) { return this.down.has(a); }
  /** Queue a deploy press for the next ticks. */ deploy() { this.deployTicks = 2; }
  press(a: Action, d: boolean) {
    if (d === this.down.has(a)) return; if (d) this.down.add(a); else this.down.delete(a); const s = this.settings;
    if (d) { if (a === 'fire') this.latch |= BTN.FIRE; if (a === 'jump') this.latch |= BTN.JUMP; if (a === 'melee') this.latch |= BTN.MELEE; if (a === 'reload') this.latch |= BTN.RELOAD; if (a === 'ping') this.latch |= BTN.PING; if (a === 'lethal') this.latch |= BTN.LETHAL; if (a === 'tactical') this.latch |= BTN.TACTICAL; if (a === 'primary') this.slot = 0; if (a === 'sidearm') this.slot = 1; if (a === 'ads' && s.toggleAds) this.adsOn = !this.adsOn; if (a === 'crouch' && s.toggleCrouch) this.crouchOn = !this.crouchOn; if (a === 'sprint' && s.toggleSprint) { this.sprintOn = !this.sprintOn; } if (a === 'sprint' || a === 'jump') this.crouchOn = false; if (a === 'sprint') this.adsOn = false; }
    this.onAction(a, d);
  }
  /** Buttons for one tick. Quick taps are latched so they always reach the simulation. */
  sample(out: { buttons: number; mx: number; mz: number; yaw: number; pitch: number; slot: number; support: number }) {
    const h = (a: Action) => this.down.has(a), s = this.settings; let b = this.latch; this.latch = 0; if (h('fire')) b |= BTN.FIRE; if (s.toggleAds ? this.adsOn : h('ads')) b |= BTN.ADS; if (s.toggleCrouch ? this.crouchOn : h('crouch')) b |= BTN.CROUCH; if (s.toggleSprint ? this.sprintOn : h('sprint')) b |= BTN.SPRINT; if (h('jump')) b |= BTN.JUMP; if (h('reload')) b |= BTN.RELOAD; if (h('melee')) b |= BTN.MELEE; if (h('lethal')) b |= BTN.LETHAL; if (h('tactical')) b |= BTN.TACTICAL; if (h('ping')) b |= BTN.PING; if (this.deployTicks > 0) { this.deployTicks--; b |= BTN.DEPLOY; }
    out.buttons = b; out.mx = (h('right') ? 1 : 0) - (h('left') ? 1 : 0); out.mz = (h('forward') ? 1 : 0) - (h('back') ? 1 : 0); if (s.toggleSprint && out.mz <= 0) this.sprintOn = false; out.yaw = this.yaw; out.pitch = this.pitch; out.slot = this.slot; out.support = this.support;
  }
  dispose() { for (const f of this.off) f(); }
}
