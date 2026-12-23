import { BTN } from '../protocol/types';
import type { Action, Settings } from './settings';

/** Raw pointer-lock look plus key state. Produces button masks; knows nothing about game rules. */
export class Input {
  yaw = 0; pitch = 0; held = new Set<string>(); fire = false; alt = false; locked = false; slot = -1; private crouchT = false; private walkT = false;
  sensMul = 1; onAction: (a: Action, down: boolean) => void = () => {}; onLock: (l: boolean) => void = () => {}; enabled = false; wheel = 0;
  private off: (() => void)[] = [];
  constructor(private el: HTMLElement, public s: Settings) {
    const on = <K extends keyof DocumentEventMap>(k: K, f: (e: DocumentEventMap[K]) => void) => { document.addEventListener(k, f as EventListener); this.off.push(() => document.removeEventListener(k, f as EventListener)); };
    on('mousemove', (e) => { if (!this.locked || !this.enabled) return; const k = ((0.022 * Math.PI) / 180) * this.s.sens * this.sensMul; const mx = Math.abs(e.movementX) > 900 ? 0 : e.movementX, my = Math.abs(e.movementY) > 900 ? 0 : e.movementY; this.yaw += mx * k; this.pitch = Math.max(-1.54, Math.min(1.54, this.pitch - my * k * (this.s.invertY ? -1 : 1))); if (this.yaw > Math.PI) this.yaw -= Math.PI * 2; if (this.yaw < -Math.PI) this.yaw += Math.PI * 2; });
    on('mousedown', (e) => { if (!this.locked) return; if (e.button === 0) this.fire = true; if (e.button === 2) this.alt = true; if (e.button === 1) { e.preventDefault(); this.onAction('ping', true); } });
    on('mouseup', (e) => { if (e.button === 0) this.fire = false; if (e.button === 2) this.alt = false; });
    on('wheel', (e) => { if (this.locked) this.wheel = Math.sign(e.deltaY); }); on('contextmenu', (e) => { if (this.enabled) e.preventDefault(); });
    on('keydown', (e) => { if (!this.enabled || (e.target as HTMLElement)?.tagName === 'INPUT') return; if (e.code === 'Tab' || (this.locked && (e.code === 'Space' || e.ctrlKey || e.code.startsWith('F') === false && e.code !== 'Escape'))) e.preventDefault(); if (e.repeat) return; this.held.add(e.code); for (const [a, c] of Object.entries(this.s.keys)) if (c === e.code) { if (a === 'crouch') this.crouchT = !this.crouchT; if (a === 'walk') this.walkT = !this.walkT; this.onAction(a as Action, true); } });
    on('keyup', (e) => { this.held.delete(e.code); for (const [a, c] of Object.entries(this.s.keys)) if (c === e.code) this.onAction(a as Action, false); });
    on('pointerlockchange', () => { this.locked = document.pointerLockElement === this.el; if (!this.locked) this.clear(); this.onLock(this.locked); });
    const blur = () => this.clear(); window.addEventListener('blur', blur); this.off.push(() => window.removeEventListener('blur', blur));
  }
  clear() { this.held.clear(); this.fire = this.alt = false; this.crouchT = this.walkT = false; }
  lock() { try { const p = this.el.requestPointerLock({ unadjustedMovement: true } as PointerLockOptions) as unknown as Promise<void> | undefined; p?.catch?.(() => { try { (this.el.requestPointerLock() as unknown as Promise<void> | undefined)?.catch?.(() => {}); } catch { /* denied */ } }); } catch { /* denied */ } }
  unlock() { if (document.pointerLockElement) document.exitPointerLock(); }
  is(a: Action) { return this.held.has(this.s.keys[a]); }
  buttons(active: boolean): number {
    if (!active) return 0; let b = 0; if (this.is('fwd')) b |= BTN.fwd; if (this.is('back')) b |= BTN.back; if (this.is('left')) b |= BTN.left; if (this.is('right')) b |= BTN.right; if (this.is('jump')) b |= BTN.jump; if (this.s.crouchToggle ? this.crouchT : this.is('crouch')) b |= BTN.crouch; if (this.s.walkToggle ? this.walkT : this.is('walk')) b |= BTN.walk; if (this.fire) b |= BTN.fire; if (this.alt) b |= BTN.alt; if (this.is('reload')) b |= BTN.reload; if (this.is('use')) b |= BTN.use; if (this.is('inspect')) b |= BTN.inspect; return b;
  }
  dispose() { for (const f of this.off) f(); }
}
