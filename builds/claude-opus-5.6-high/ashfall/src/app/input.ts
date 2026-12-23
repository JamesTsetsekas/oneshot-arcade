import type { Runtime } from './runtime';
import { DEFAULT_BINDS, type Bind } from './settings';
import { dist } from '../core/math';

/** Keyboard and mouse to player intent. Holds no game state beyond which buttons are down. */
export class Input {
  mx = 0; my = 0; over = false; private keys = new Set<string>(); private lmb = false; private press = false; private rmb = false; private orbitX: number | null = null; labels = false; compare = false; persistLabels = false; private pendingInteract: string | null = null; private off: (() => void)[] = []; capture: ((code: string) => void) | null = null;
  constructor(private rt: Runtime, el: HTMLElement) {
    const on = <K extends keyof WindowEventMap>(t: EventTarget, k: K, f: (e: WindowEventMap[K]) => void, o?: AddEventListenerOptions) => { t.addEventListener(k, f as EventListener, o); this.off.push(() => t.removeEventListener(k, f as EventListener, o)); };
    on(window, 'pointermove', (e) => { this.mx = e.clientX; this.my = e.clientY; this.over = e.target === el; if (this.orbitX !== null) rt.view!.orbitWant = Math.max(-0.436, Math.min(0.436, (e.clientX - this.orbitX) * 0.004)); });
    on(el, 'pointerdown', (e) => { rt.audio.unlock(); this.mx = e.clientX; this.my = e.clientY; this.over = true; (document.activeElement as HTMLElement | null)?.blur?.(); const a = this.rt.settings.swapMouse ? 2 : 0; if (e.button === a) this.primary(); else if (e.button === 2 - a) this.rmb = true; else if (e.button === 1) { this.orbitX = e.clientX; e.preventDefault(); } });
    on(window, 'pointerup', (e) => { const a = this.rt.settings.swapMouse ? 2 : 0; if (e.button === a) { this.lmb = false; } else if (e.button === 2 - a) this.rmb = false; else if (e.button === 1) { this.orbitX = null; if (rt.view) rt.view.orbitWant = 0; } });
    on(window, 'contextmenu', (e) => e.preventDefault()); on(el, 'wheel', (e) => { if (rt.view) rt.view.zoomWant += Math.sign(e.deltaY) * 1.1; }, { passive: true }); on(window, 'blur', () => this.release());
    on(window, 'pointerdown', (e) => { if (e.button > 2) { e.preventDefault(); this.down({ code: `Mouse${e.button + 1}`, target: e.target, repeat: false, preventDefault() {} } as unknown as KeyboardEvent); } }); on(window, 'pointerup', (e) => { if (e.button > 2) this.keys.delete(`Mouse${e.button + 1}`); });
    on(window, 'keydown', (e) => this.down(e)); on(window, 'keyup', (e) => { this.keys.delete(e.code); if (e.code === this.bind('labels')) { this.labels = false; e.preventDefault(); } if (e.code === this.bind('compare')) { this.compare = false; rt.bump(); } });
  }
  release() { this.keys.clear(); this.lmb = this.rmb = this.press = false; this.labels = false; this.compare = false; this.orbitX = null; }
  dispose() { for (const f of this.off) f(); }
  bind(b: Bind) { return this.rt.settings.binds[b] ?? DEFAULT_BINDS[b]; }
  private primary() { const h = this.rt.view?.hoverObj; if (h) { this.pendingInteract = h; return; } this.lmb = true; this.press = true; }
  interact(id: string) { this.rt.audio.unlock(); this.pendingInteract = id; }
  private down(e: KeyboardEvent) {
    const rt = this.rt; if (this.capture) { e.preventDefault(); const f = this.capture; this.capture = null; f(e.code); return; }
    const t = e.target as HTMLElement; if (t.tagName === 'INPUT' && (t as HTMLInputElement).type === 'text') return; const s = rt.session, code = e.code; rt.audio.unlock();
    if (!s || rt.screen !== 'game') { if (code === 'Escape') rt.back(); return; }
    const B = (b: Bind) => this.bind(b) === code; if (['Tab', 'Space', 'AltLeft', 'AltRight'].includes(code) || B('automap')) e.preventDefault(); if (e.repeat) return;
    if (B('menu')) { if (s.death) return; if (rt.settingsOpen) { rt.settingsOpen = false; rt.bump(); } else if (s.panels.has('dialogue')) s.finishDialogue(); else if (s.panels.size) s.closeAll(); else s.open('pause'); rt.audio.ui('panel'); return; }
    if (s.death || s.loading) return;
    if (s.panels.has('dialogue')) { if (code === 'Space' || code === 'Enter' || B('interact')) rt.advanceDialogue?.(); return; }
    if (B('inventory')) return s.toggle('inventory'); if (B('skills')) return s.toggle('skills'); if (B('character')) return s.toggle('character'); if (B('quests')) return s.toggle('quests'); if (B('map')) return s.toggle('map');
    if (B('automap')) { rt.automap = !rt.automap; rt.bump(); return; } if (B('labels')) { this.labels = true; return; } if (B('compare')) { this.compare = true; rt.bump(); return; }
    if (s.panels.has('pause') || s.panels.has('settings')) return; this.keys.add(code); const w = s.world, it = w.intent;
    if (B('evade')) it.evade = true; for (let i = 0; i < 4; i++) if (B(`potion${i}` as Bind)) it.potion = i; if (B('gate')) { if (w.plan.safe) w.emit({ e: 'toast', text: 'You are already home', tone: 'info' }); else it.gate = true; }
    if (B('interact')) { const o = this.nearest(); if (o) it.interact = o; }
  }
  /** Closest thing worth pressing F on. */
  private nearest(): string | null { const w = this.rt.session!.world, p = w.player; let best: string | null = null, bd = 3.4; for (const o of w.objects) { if (!this.rt.usable(o)) continue; const d = dist(o.x, o.z, p.x, p.z); if (d < bd) { bd = d; best = o.id; } } for (const k of w.pickups) { if (k.kind !== 'item') continue; const d = dist(k.x, k.z, p.x, p.z); if (d < bd) { bd = d; best = `p:${k.id}`; } } return best; }
  /** Fill the intent before the simulation runs. Aim is always the ground point under the cursor. */
  sample() {
    const rt = this.rt, s = rt.session!, v = rt.view!, w = s.world, it = w.intent; const g = v.ground(this.mx, this.my); it.cx = g.x; it.cz = g.z; this.hover();
    const blocked = s.frozen || !!s.death; if (blocked) { it.primary = 'none'; it.skill = -1; it.hover = 0; this.press = false; if (s.panels.size) this.lmb = this.rmb = false; return g; }
    it.hover = v.hover; it.stand = this.keys.has(this.bind('stand')) || (rt.settings.holdGround && v.hover > 0); if (this.press) { it.primary = 'press'; this.press = false; } else if (!this.lmb) it.primary = 'none'; else if (it.primary === 'none') it.primary = 'hold';
    if (this.pendingInteract) { it.interact = this.pendingInteract; this.pendingInteract = null; }
    it.skill = -1; if (this.rmb) it.skill = 0; for (let i = 0; i < 4; i++) if (this.keys.has(this.bind(`skill${i}` as Bind))) it.skill = i + 1; return g;
  }
  private hover() {
    const rt = this.rt, v = rt.view!, w = rt.session!.world; if (!this.over || rt.session!.frozen) { v.hover = 0; v.hoverObj = null; return; }
    // Enemies: generous capsule in screen space, nearest first, sticky while attacking.
    let best = 0, bd = 1e9; for (const a of w.actors) { if (a.dead || a.untargetable || a.spawnT > 0) continue; const av = v.actors.get(a.id); if (!av || av.seen < 0.5) continue; const lo = v.project(av.x, 0.1, av.z), hi = v.project(av.x, a.height * a.scale, av.z); if (!lo.ok) continue; const H = Math.max(18, lo.y - hi.y), t = Math.max(0, Math.min(1, (lo.y - this.my) / H)), dx = this.mx - (lo.x + (hi.x - lo.x) * t), dy = this.my - (lo.y - H * t), d = Math.hypot(dx, dy) - Math.max(16, a.radius * a.scale * 34) - (a.id === v.hover ? 8 : 0); if (d < 10 && d < bd) { bd = d; best = a.id; } }
    v.hover = best; v.hoverObj = null; if (best) return; bd = 1e9; for (const o of w.objects) { if (!rt.usable(o)) continue; const h = o.plan.type === 'npc' ? 1.7 : o.plan.type === 'exit' ? 2.4 : o.plan.type === 'waypoint' ? 0.5 : 0.9; const lo = v.project(o.x, 0, o.z), hi = v.project(o.x, h, o.z); if (!lo.ok) continue; const H = Math.max(12, lo.y - hi.y), t = Math.max(0, Math.min(1, (lo.y - this.my) / H)), d = Math.hypot(this.mx - lo.x, this.my - (lo.y - H * t)) - (o.plan.type === 'exit' || o.plan.type === 'waypoint' ? 34 : 18); if (d < 6 && d < bd) { bd = d; v.hoverObj = o.id; } }
  }
}
