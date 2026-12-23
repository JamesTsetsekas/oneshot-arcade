/** Keyboard, mouse and gamepad to driver intent, with remapping and smoothing. */
import { clamp, damp } from "../core/math";
import type { CamInput } from "../render/camera";
import { DriveInput, NO_INPUT } from "../vehicle/input";

export type Action = "throttle" | "brake" | "left" | "right" | "hand" | "boost" | "reset" | "horn" | "glanceL" | "glanceR" | "back" | "map" | "camera" | "pause";
export const ACTION_LABEL: Record<Action, string> = { throttle: "Accelerate", brake: "Brake / reverse", left: "Steer left", right: "Steer right", hand: "Handbrake / drift", boost: "Tailwind", reset: "Reset taxi (hold)", horn: "Horn", glanceL: "Glance left", glanceR: "Glance right", back: "Look back", map: "City map", camera: "Change camera", pause: "Pause" };
export const DEFAULT_KEYS: Record<Action, string[]> = { throttle: ["KeyW", "ArrowUp"], brake: ["KeyS", "ArrowDown"], left: ["KeyA", "ArrowLeft"], right: ["KeyD", "ArrowRight"], hand: ["Space"], boost: ["ShiftLeft", "ShiftRight"], reset: ["KeyR"], horn: ["KeyE", "KeyH"], glanceL: ["KeyZ"], glanceR: ["KeyC"], back: ["KeyX"], map: ["KeyM"], camera: ["KeyV"], pause: ["Escape", "KeyP"] };
export const keyName = (c: string): string => ({ Space: "Space", ShiftLeft: "Shift", ShiftRight: "R Shift", ArrowUp: "Up", ArrowDown: "Down", ArrowLeft: "Left", ArrowRight: "Right", Escape: "Esc" })[c] ?? c.replace(/^Key|^Digit/, "");

export interface ControlSettings { sensitivity: number; smoothing: number; deadzone: number; vibration: boolean; keys: Partial<Record<Action, string[]>> }
export class Controls {
  private down = new Set<string>(); private pressed = new Set<Action>(); private steer = 0; private dx = 0; private dy = 0; private padPrev: boolean[] = []; private drag = false; padConnected = false; padName = "";
  onPadChange: ((on: boolean) => void) | null = null; onAnyInput: (() => void) | null = null; capture: ((code: string) => void) | null = null; enabled = true;
  constructor(el: HTMLElement, public s: ControlSettings) {
    addEventListener("keydown", (e) => { this.onAnyInput?.(); if (this.capture) { e.preventDefault(); const c = this.capture; this.capture = null; c(e.code); return; } if ((e.target as HTMLElement)?.tagName === "INPUT" && e.code !== "Escape") return; if (!e.repeat) for (const a of this.actions(e.code)) this.pressed.add(a); this.down.add(e.code); if (this.enabled && ["Space", "ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight"].includes(e.code)) e.preventDefault(); });
    addEventListener("keyup", (e) => this.down.delete(e.code)); addEventListener("blur", () => this.down.clear());
    el.addEventListener("pointerdown", (e) => { this.onAnyInput?.(); this.drag = true; el.setPointerCapture?.(e.pointerId); }); el.addEventListener("pointerup", () => (this.drag = false)); el.addEventListener("pointermove", (e) => { if (this.drag) { this.dx += e.movementX; this.dy += e.movementY; } });
    addEventListener("gamepadconnected", (e) => { this.padConnected = true; this.padName = e.gamepad.id; this.onPadChange?.(true); }); addEventListener("gamepaddisconnected", () => { this.padConnected = false; this.onPadChange?.(false); });
  }
  keysFor(a: Action): string[] { return this.s.keys[a]?.length ? this.s.keys[a]! : DEFAULT_KEYS[a]; }
  private actions(code: string): Action[] { return (Object.keys(DEFAULT_KEYS) as Action[]).filter((a) => this.keysFor(a).includes(code)); }
  private is(a: Action): boolean { return this.keysFor(a).some((k) => this.down.has(k)); }
  /** One-shot button, consumed on read. */
  take(a: Action): boolean { return this.pressed.delete(a); }
  flush(): void { this.pressed.clear(); }
  private pad(): Gamepad | null { return [...(navigator.getGamepads?.() ?? [])].find((g) => g?.connected && g.mapping === "standard") ?? null; }
  read(dt: number): { drive: DriveInput; cam: CamInput } {
    const p = this.pad(), dz = (v: number): number => (Math.abs(v) < this.s.deadzone ? 0 : (v - Math.sign(v) * this.s.deadzone) / (1 - this.s.deadzone)), b = (k: number): number => p?.buttons[k]?.value ?? 0;
    if (p) { const now = p.buttons.map((q) => q.pressed), hit = (k: number, a: Action): void => { if (now[k] && !this.padPrev[k]) { this.pressed.add(a); this.onAnyInput?.(); } }; hit(9, "pause"); hit(12, "camera"); hit(13, "map"); this.padPrev = now; }
    const key = (this.is("right") ? 1 : 0) - (this.is("left") ? 1 : 0); this.steer = this.s.smoothing > 0.01 ? damp(this.steer, key, 34 - this.s.smoothing * 26, dt) : key; if (key === 0 && Math.abs(this.steer) < 0.02) this.steer = 0;
    const ax = p ? dz(p.axes[0]) : 0, steer = clamp((Math.abs(ax) > Math.abs(this.steer) ? Math.sign(ax) * Math.pow(Math.abs(ax), 1.35) : this.steer) * this.s.sensitivity, -1, 1);
    const drive: DriveInput = { ...NO_INPUT, throttle: Math.max(this.is("throttle") ? 1 : 0, b(7)), brake: Math.max(this.is("brake") ? 1 : 0, b(6)), steer, hand: this.is("hand") || b(0) > 0.5, boost: this.is("boost") || b(1) > 0.5, reset: this.is("reset") || b(8) > 0.5, horn: this.is("horn") || b(2) > 0.5 };
    const cam: CamInput = { lookX: this.dx * 0.006 + (p ? dz(p.axes[2]) * 3.2 * dt : 0), lookY: this.dy * 0.003 + (p ? dz(p.axes[3]) * 1.6 * dt : 0), glance: (this.is("glanceR") ? 1 : 0) - (this.is("glanceL") ? 1 : 0), back: this.is("back") || b(3) > 0.5 }; this.dx = this.dy = 0; return { drive, cam };
  }
  rumble(strong: number, ms: number): void { if (!this.s.vibration) return; const p = this.pad() as (Gamepad & { vibrationActuator?: { playEffect(t: string, o: object): Promise<unknown> } }) | null; void p?.vibrationActuator?.playEffect("dual-rumble", { duration: ms, strongMagnitude: strong, weakMagnitude: strong * 0.6 }).catch(() => undefined); }
}
