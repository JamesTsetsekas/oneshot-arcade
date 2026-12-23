import { type PlayerInput, emptyInput } from '../sim/types';
import { type ActionId, type Settings, keyOf } from './settings';

/** Raw device state. Turns keys and mouse into one PlayerInput per fixed step; edges survive until a step consumes them. */
export class Input {
  private down = new Set<string>(); private edges = new Set<string>(); private btn = new Set<number>(); private btnEdge = new Set<number>(); dx = 0; dy = 0; locked = false; private aimT = false; private sprintT = false; steer = 0; wheel = 0; enabled = false; lastMouse = 0; onKey: ((code: string) => boolean) | null = null; onLost: (() => void) | null = null;
  constructor(private el: HTMLElement, private settings: () => Settings) {
    window.addEventListener('keydown', (e) => {
      if (this.onKey?.(e.code)) { e.preventDefault(); return; } const t = e.target as HTMLElement | null; if (t && /INPUT|SELECT|TEXTAREA/.test(t.tagName)) return;
      if (this.enabled && !e.metaKey && (e.code === 'Tab' || e.code === 'Space' || e.code.startsWith('Arrow') || e.ctrlKey || e.code === 'Quote' || e.code === 'Slash')) e.preventDefault(); if (e.repeat) return; this.down.add(e.code); this.edges.add(e.code);
    });
    window.addEventListener('keyup', (e) => { this.down.delete(e.code); }); window.addEventListener('blur', () => this.release());
    window.addEventListener('mousemove', (e) => { if (!this.locked && !this.freeLook) return; if (Math.abs(e.movementX) > 350 || Math.abs(e.movementY) > 350) return; this.dx += e.movementX; this.dy += e.movementY; this.lastMouse = performance.now(); });
    window.addEventListener('mousedown', (e) => { if (e.target !== el) return; if (this.enabled && !this.locked && !this.freeLook) { void this.lock(); return; } this.btn.add(e.button); this.btnEdge.add(e.button); }); window.addEventListener('mouseup', (e) => { this.btn.delete(e.button); }); el.addEventListener('contextmenu', (e) => e.preventDefault()); el.addEventListener('wheel', (e) => { this.wheel += Math.sign(e.deltaY); }, { passive: true });
    document.addEventListener('pointerlockchange', () => { const was = this.locked; this.locked = document.pointerLockElement === el; if (was && !this.locked) { if (this.asked) this.asked = false; else this.onLost?.(); } });
  }
  /** Browsers without pointer lock (or automation) can still steer the camera with a held mouse. */
  freeLook = false;
  release(): void { this.down.clear(); this.btn.clear(); this.edges.clear(); this.btnEdge.clear(); this.dx = this.dy = 0; }
  held(a: ActionId): boolean { return this.down.has(keyOf(this.settings(), a)); }
  pressed(a: ActionId): boolean { const k = keyOf(this.settings(), a); if (!this.edges.has(k)) return false; return true; }
  take(a: ActionId): boolean { const k = keyOf(this.settings(), a); return this.edges.delete(k); }
  /** A press of the aim button since the last fixed step. */
  get aimPressed(): boolean { return this.btnEdge.has(2); }
  takeKey(code: string): boolean { return this.edges.delete(code); }
  get aiming(): boolean { return this.settings().toggleAim ? this.aimT : this.btn.has(2); }
  get firing(): boolean { return this.btn.has(0); }
  /** Resolves false when the browser refuses (for example straight after Esc); the next click on the view tries again. */
  async lock(): Promise<boolean> {
    if (this.locked || this.freeLook) return true; const e = this.el as HTMLCanvasElement & { requestPointerLock?(o?: object): Promise<void> | undefined }; if (!e.requestPointerLock) { this.freeLook = true; return true; }
    try { await e.requestPointerLock({ unadjustedMovement: true }); return true; } catch { try { await e.requestPointerLock(); return true; } catch { return false; } }
  }
  private asked = false;
  unlock(): void { if (document.pointerLockElement) { this.asked = true; document.exitPointerLock(); } }

  sample(inVehicle: boolean, dt: number, crouched: boolean): PlayerInput {
    const s = this.settings(), i = emptyInput(), ax = (this.held('right') ? 1 : 0) - (this.held('left') ? 1 : 0), az = (this.held('forward') ? 1 : 0) - (this.held('back') ? 1 : 0);
    if (s.toggleAim && this.btnEdge.has(2)) this.aimT = !this.aimT; if (s.toggleSprint && this.pressed('sprint')) this.sprintT = !this.sprintT; if (!ax && !az) this.sprintT = false;
    i.interact = this.pressed('interact'); i.interactHeld = this.held('interact'); i.vehicle = inVehicle && this.pressed('vehicle'); i.fire = this.btn.has(0); i.firePressed = this.btnEdge.has(0); i.aim = this.aiming;
    if (inVehicle) {
      // Keyboard steering eases in and snaps back faster than it builds, so taps are corrections and holds are turns.
      const rate = (ax === 0 || Math.sign(ax) !== Math.sign(this.steer) ? 6.5 : 3.4) * s.steerSens; this.steer += Math.max(-rate * dt, Math.min(rate * dt, ax - this.steer)); i.steer = this.steer; i.throttle = az > 0 ? 1 : 0; i.brake = az < 0 ? 1 : 0; i.hand = this.held('handbrake'); i.horn = this.held('horn'); i.resetHeld = this.held('reload');
    } else { this.steer = 0; i.mx = ax; i.mz = az; i.sprint = s.toggleSprint ? this.sprintT : this.held('sprint'); i.crouch = s.toggleCrouch ? this.pressed('crouch') : this.held('crouch') !== crouched; i.jump = this.pressed('jump'); i.reload = this.pressed('reload'); i.melee = this.pressed('vehicle'); i.throwPressed = this.pressed('throw'); i.holster = this.pressed('holster'); }
    return i;
  }
  /** Called once a fixed step has seen the edges. */
  consume(): void { this.edges.clear(); this.btnEdge.clear(); }
}
