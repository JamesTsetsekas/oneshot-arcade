import { B } from '../shared/sim/state';
import { ACTIONS, settings, type ActionName } from './settings';

/** Keyboard and mouse state mapped through the player's bindings. Mouse look only counts while the pointer is captured. */
export class Input {
  private down = new Set<string>(); private latched = new Set<ActionName>(); private toggles = { ads: false, crouch: false, sprint: false };
  dx = 0; dy = 0; wheel = 0; enabled = false; locked = false; lockFailed = false;
  onPress: (a: ActionName) => void = () => {}; onRelease: (a: ActionName) => void = () => {}; onLock: (on: boolean) => void = () => {}; onEscape: () => void = () => {};
  constructor(readonly el: HTMLElement) {
    addEventListener('keydown', (e) => {
      if (e.code === 'Escape') { if (!e.repeat) this.onEscape(); return; }
      const t = e.target as HTMLElement | null; if (t && /INPUT|SELECT|TEXTAREA/.test(t.tagName)) return;
      if (!this.enabled && !this.uiKey(e.code)) return; if (e.code !== 'F11' && e.code !== 'F12' && e.code !== 'F5') e.preventDefault();
      if (!e.repeat) this.press(e.code);
    });
    addEventListener('keyup', (e) => this.release(e.code)); addEventListener('blur', () => this.clear());
    el.addEventListener('mousedown', (e) => { if (!this.enabled) return; if (!this.locked && !this.lockFailed) { this.capture(); return; } e.preventDefault(); this.press(`Mouse${e.button}`); });
    addEventListener('mouseup', (e) => this.release(`Mouse${e.button}`)); el.addEventListener('contextmenu', (e) => e.preventDefault());
    addEventListener('mousemove', (e) => { if (!this.enabled || !(this.locked || this.lockFailed)) return; if (Math.abs(e.movementX) > 600 || Math.abs(e.movementY) > 600) return; this.dx += e.movementX; this.dy += e.movementY; });
    el.addEventListener('wheel', (e) => { if (this.enabled) { this.wheel += Math.sign(e.deltaY); e.preventDefault(); } }, { passive: false });
    document.addEventListener('pointerlockchange', () => { this.locked = document.pointerLockElement === el; if (this.locked) this.lockFailed = false; else this.clear(); this.onLock(this.locked); });
    document.addEventListener('pointerlockerror', () => { this.lockFailed = true; this.onLock(false); });
  }
  private uiKey(code: string): boolean { return settings.binds.inventory.includes(code) || settings.binds.map.includes(code); }
  capture(): void {
    this.enabled = true;
    try { const p = this.el.requestPointerLock({ unadjustedMovement: true } as never) as unknown as Promise<void> | undefined; p?.catch?.(() => { try { const q = this.el.requestPointerLock() as unknown as Promise<void> | undefined; q?.catch?.(() => { this.lockFailed = true; this.onLock(false); }); } catch { this.lockFailed = true; } }); } catch { this.lockFailed = true; }
  }
  releasePointer(): void { this.clear(); if (document.pointerLockElement) document.exitPointerLock(); }
  clear(): void { for (const c of [...this.down]) this.release(c); this.down.clear(); this.latched.clear(); this.dx = this.dy = 0; this.toggles = { ads: false, crouch: false, sprint: false }; }
  private press(code: string): void {
    if (this.down.has(code)) return; this.down.add(code);
    for (const a of Object.keys(ACTIONS) as ActionName[]) if (settings.binds[a].includes(code)) {
      this.latched.add(a); if (a === 'ads') this.toggles.ads = !this.toggles.ads; if (a === 'crouch') this.toggles.crouch = !this.toggles.crouch; if (a === 'sprint') this.toggles.sprint = !this.toggles.sprint; if (a === 'jump') this.toggles.crouch = false; this.onPress(a);
    }
  }
  private release(code: string): void { if (!this.down.delete(code)) return; for (const a of Object.keys(ACTIONS) as ActionName[]) if (settings.binds[a].includes(code)) this.onRelease(a); }
  held(a: ActionName): boolean { return this.enabled && settings.binds[a].some((c) => this.down.has(c)); }
  /** Held now, or tapped since the last sampled command, so quick taps are never lost between frames. */
  on(a: ActionName): boolean { return this.enabled && (this.held(a) || this.latched.has(a)); }
  consume(): void { this.latched.clear(); }
  buttons(): number {
    const t = this.toggles, s = settings; let b = 0;
    if (this.on('jump')) b |= B.JUMP; if (s.toggleSprint ? t.sprint : this.on('sprint')) b |= B.SPRINT; if (s.toggleCrouch ? t.crouch : this.on('crouch')) b |= B.CROUCH;
    if (this.on('fire')) b |= B.FIRE; if (s.toggleAds ? t.ads : this.on('ads')) b |= B.ADS; if (this.on('reload')) b |= B.RELOAD; if (this.on('melee')) b |= B.MELEE; if (this.on('sail')) b |= B.SAIL; if (this.on('shoulder')) b |= B.SHOULDER;
    return this.enabled ? b : 0;
  }
  axis(): { mx: number; mz: number } { return { mx: (this.held('right') ? 1 : 0) - (this.held('left') ? 1 : 0), mz: (this.held('forward') ? 1 : 0) - (this.held('back') ? 1 : 0) }; }
  look(): { x: number; y: number } { const r = { x: this.dx, y: this.dy }; this.dx = this.dy = 0; return r; }
  stopToggles(): void { this.toggles.sprint = false; }
}
