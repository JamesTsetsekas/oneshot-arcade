import type { Input } from './sim.ts';

const drive = new Set(['KeyW', 'KeyA', 'KeyS', 'KeyD', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space', 'ShiftLeft', 'ShiftRight', 'KeyR', 'KeyZ', 'KeyE', 'KeyX']);
export class Controls {
  private keys = new Set<string>();
  private previous: boolean[] = [];
  private pad: Gamepad | undefined;
  private mouse = 0;
  private lastLook = 0;
  private lastX = 0;
  private dragging = false;
  onAction?: (key: string) => void;
  constructor(private canvas: HTMLCanvasElement) {
    window.addEventListener('keydown', this.down);
    window.addEventListener('keyup', this.up);
    window.addEventListener('blur', this.blur);
    canvas.addEventListener('pointerdown', this.pointer);
    canvas.addEventListener('pointermove', this.move);
    canvas.addEventListener('lostpointercapture', this.pointerEnd);
  }
  private down = (event: KeyboardEvent) => {
    if (event.ctrlKey || event.metaKey || event.altKey || event.target instanceof HTMLSelectElement || event.target instanceof HTMLInputElement) return;
    if (event.code === 'Space' && event.target instanceof HTMLButtonElement && !document.querySelector('.hud')) return;
    if (drive.has(event.code)) {
      event.preventDefault();
      this.keys.add(event.code);
    }
    if (!event.repeat) this.onAction?.(event.code);
  };
  private up = (event: KeyboardEvent) => { this.keys.delete(event.code); };
  private blur = () => { this.clear(); this.onAction?.('Blur'); };
  private pointer = (event: PointerEvent) => {
    if (event.button !== 0) return;
    this.dragging = true;
    this.lastX = event.clientX;
    this.canvas.setPointerCapture(event.pointerId);
  };
  private move = (event: PointerEvent) => {
    if (!this.dragging) return;
    this.mouse = Math.max(-2.4, Math.min(2.4, this.mouse - (event.clientX - this.lastX) * .009));
    this.lastX = event.clientX;
    this.lastLook = performance.now();
  };
  private pointerEnd = () => { this.dragging = false; };
  scan(dt: number) {
    this.pad = Array.from(navigator.getGamepads?.() ?? []).find(Boolean) ?? undefined;
    const actions: Record<number, string> = { 9: 'Escape', 12: 'KeyC', 13: 'KeyM' };
    for (const [id, action] of Object.entries(actions)) {
      const pressed = this.pad?.buttons[Number(id)]?.pressed ?? false;
      if (pressed && !this.previous[Number(id)]) this.onAction?.(action);
      this.previous[Number(id)] = pressed;
    }
    if (performance.now() - this.lastLook > 800) this.mouse *= Math.exp(-dt * 5);
  }
  read(): Input {
    const k = this.keys;
    const left = Number(k.has('KeyA') || k.has('ArrowLeft'));
    const right = Number(k.has('KeyD') || k.has('ArrowRight'));
    const axis = this.pad?.axes[0] ?? 0;
    const stick = Math.abs(axis) > .14 ? Math.sign(axis) * (Math.abs(axis) - .14) / .86 : 0;
    return {
      throttle: k.has('KeyW') || k.has('ArrowUp') ? 1 : this.pad?.buttons[7]?.value ?? 0,
      brake: k.has('KeyS') || k.has('ArrowDown') ? 1 : this.pad?.buttons[6]?.value ?? 0,
      steer: right - left || stick,
      drift: k.has('Space') || !!this.pad?.buttons[0]?.pressed,
      boost: k.has('ShiftLeft') || k.has('ShiftRight') || !!this.pad?.buttons[1]?.pressed,
      reset: k.has('KeyR'),
    };
  }
  get look() {
    const padAim = this.pad?.axes[2] ?? 0;
    return this.keys.has('KeyZ') ? -1.42 : this.keys.has('KeyE') ? 1.42 : Math.abs(padAim) > .16 ? padAim * 2.38 : this.mouse;
  }
  get reverse() { return this.keys.has('KeyX') || !!this.pad?.buttons[3]?.pressed; }
  clear() { this.keys.clear(); }
  dispose() {
    window.removeEventListener('keydown', this.down);
    window.removeEventListener('keyup', this.up);
    window.removeEventListener('blur', this.blur);
    this.canvas.removeEventListener('pointerdown', this.pointer);
    this.canvas.removeEventListener('pointermove', this.move);
    this.canvas.removeEventListener('lostpointercapture', this.pointerEnd);
  }
}