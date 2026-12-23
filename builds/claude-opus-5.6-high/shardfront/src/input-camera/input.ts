import { ability, faction, type AbilityDef, type EntityDef } from '../faction-data';
import { FL } from '../network-protocol/snapshot';
import type { CommandInput } from '../network-protocol/commands';
import type { Settings } from '../persistence/types';
import { map } from '../renderer/heightfield';
import type { GameRenderer, OverlayState } from '../renderer/renderer';
import type { View, World } from '../renderer/views';
import { T_BARRIER, T_ORE, T_PYLON } from '../simulation-core/state';
import { MAP } from '../world/glassRavine';
import { bound } from './bindings';
import { CURSORS, type CursorName } from './cursors';
import { previewPlacement, type PlaceProblem } from './placement';

export type Mode =
  | { k: 'none' }
  | { k: 'amove' | 'patrol' | 'guard' | 'rally' | 'repair' }
  | { k: 'place'; def: EntityDef }
  | { k: 'cast'; ability: AbilityDef };

export type AckKind = 'select' | 'move' | 'attack' | 'gather' | 'build' | 'ability' | 'rally';

export interface InputHooks {
  send(c: CommandInput): void;
  settings(): Settings;
  /** selection, mode or groups changed; the HUD model must be rebuilt */
  changed(): void;
  ack(kind: AckKind, v: View | null): void;
  invalid(reason: string): void;
  /** Escape with nothing left to cancel, or the menu key */
  menu(): void;
  /** returns true when the command card consumed the key */
  cardKey(code: string): boolean;
  jumpAlert(): void;
  /** true while gameplay input must be ignored */
  blocked(): boolean;
  /** replays and AI-only matches: look, do not touch */
  readOnly(): boolean;
  /** observable actions for the tutorial */
  did(what: string, detail?: string): void;
}

const MAX_SELECT = 200;
const CLICK_SLOP = 5;

/** Pointer and keyboard to selection, camera and commands. Holds no gameplay state of its own. */
export class GameInput {
  readonly selection = new Set<number>();
  /** index into the subtype list, cycled with Tab */
  subtype = 0;
  mode: Mode = { k: 'none' };
  /** construction palette open on the command card */
  palette = false;
  readonly groups = new Map<number, number[]>();
  readonly overlay: OverlayState = { selection: this.selection, hover: 0, placement: null, targeting: null, pings: [], showAllBars: false, showField: false };
  mouse = { x: 0, y: 0, inside: false };
  ground = { x: 80, z: 80 };
  private held = new Set<string>();
  private down: { x: number; y: number; button: number; shift: boolean; ctrl: boolean; box: boolean; wx: number; wz: number } | null = null;
  private pan: { x: number; y: number } | null = null;
  private lastClick = { t: 0, id: 0 };
  private lastGroup = { t: 0, n: -1 };
  private facing = 0;
  placeWhy: PlaceProblem = '';
  private readonly box: HTMLDivElement;
  private readonly off: (() => void)[] = [];
  private cursor: CursorName | '' = '';
  private shift = false;

  constructor(private readonly r: GameRenderer, private readonly w: World, private readonly hooks: InputHooks) {
    this.box = document.createElement('div');
    this.box.className = 'dragbox';
    r.canvas.parentElement!.appendChild(this.box);
    const c = r.canvas;
    const on = <T extends Event>(t: EventTarget, n: string, f: (e: T) => void, o?: AddEventListenerOptions) => { t.addEventListener(n, f as EventListener, o); this.off.push(() => t.removeEventListener(n, f as EventListener, o)); };
    on<PointerEvent>(c, 'pointerdown', this.pointerDown);
    on<PointerEvent>(window, 'pointermove', this.pointerMove);
    on<PointerEvent>(window, 'pointerup', this.pointerUp);
    on<PointerEvent>(window, 'pointercancel', () => this.abortDrag());
    on<WheelEvent>(c, 'wheel', (e) => { e.preventDefault(); if (!this.hooks.blocked()) this.r.rig.zoom(Math.exp(Math.sign(e.deltaY) * Math.min(0.24, Math.abs(e.deltaY) * 0.0011) * this.hooks.settings().zoomSpeed)); }, { passive: false });
    on<MouseEvent>(c, 'contextmenu', (e) => e.preventDefault());
    on<MouseEvent>(c, 'auxclick', (e) => e.preventDefault());
    on<PointerEvent>(document.documentElement, 'pointerleave', () => { this.mouse.inside = false; });
    on<KeyboardEvent>(window, 'keydown', this.keyDown);
    on<KeyboardEvent>(window, 'keyup', (e) => { this.held.delete(e.code); this.shift = e.shiftKey; });
    on(window, 'blur', () => { this.held.clear(); this.abortDrag(); });
  }
  dispose(): void { for (const f of this.off) f(); this.box.remove(); this.r.canvas.style.cursor = ''; }

  // ── selection ──────────────────────────────────────────────────────────

  views(): View[] {
    const out: View[] = [];
    for (const id of this.selection) { const v = this.w.views.get(id); if (v) out.push(v); }
    return out;
  }
  mine(): View[] { return this.views().filter((v) => v.def && this.w.mine(v)); }
  /** Selected own types ordered by importance. */
  subtypes(): { type: number; ids: number[] }[] {
    const m = new Map<number, number[]>();
    for (const v of this.mine()) { const l = m.get(v.type); if (l) l.push(v.id); else m.set(v.type, [v.id]); }
    return [...m.entries()].map(([type, ids]) => ({ type, ids })).sort((a, b) => weight(this.w, b.ids[0]) - weight(this.w, a.ids[0]) || a.type - b.type);
  }
  active(): { type: number; ids: number[] } | null {
    const s = this.subtypes();
    return s.length ? s[this.subtype % s.length] : null;
  }

  select(ids: Iterable<number>, add = false, silent = false): void {
    const before = [...this.selection].join();
    if (!add) this.selection.clear();
    for (const id of ids) if (this.selection.size < MAX_SELECT && this.w.views.has(id)) this.selection.add(id);
    // Foreign entities are inspected alone.
    const own = this.mine();
    if (own.length && own.length !== this.selection.size) { this.selection.clear(); for (const v of own) this.selection.add(v.id); }
    else if (!own.length && this.selection.size > 1) { const f = [...this.selection][this.selection.size - 1]; this.selection.clear(); this.selection.add(f); }
    if ([...this.selection].join() !== before) { this.subtype = 0; this.palette = false; this.setMode({ k: 'none' }); }
    if (!silent && this.selection.size) {
      const a = this.active();
      this.hooks.ack('select', a ? this.w.views.get(a.ids[0]) ?? null : null);
      this.hooks.did('select', own.length > 1 ? 'many' : 'one');
    }
    this.hooks.changed();
  }
  toggle(id: number): void {
    if (this.selection.has(id)) { this.selection.delete(id); this.subtype = 0; this.hooks.changed(); } else this.select([id], true);
  }
  selectSameType(v: View, add = false): void {
    const ids: number[] = [];
    for (const q of this.w.views.values()) if (q.type === v.type && this.w.mine(q) && this.r.project(q).on) ids.push(q.id);
    this.select(ids, add);
  }
  /** Drops units that died or vanished. Called after each snapshot. */
  prune(): void {
    let gone = false;
    for (const id of this.selection) if (!this.w.views.has(id)) { this.selection.delete(id); gone = true; }
    for (const [n, ids] of this.groups) { const l = ids.filter((id) => this.w.views.has(id)); if (l.length !== ids.length) { gone = true; if (l.length) this.groups.set(n, l); else this.groups.delete(n); } }
    if (gone) { if (!this.selection.size) { this.palette = false; this.setMode({ k: 'none' }); } this.hooks.changed(); }
  }
  reset(): void { this.selection.clear(); this.groups.clear(); this.palette = false; this.setMode({ k: 'none' }); this.overlay.pings = []; this.held.clear(); }

  group(n: number, how: 'assign' | 'add' | 'select'): void {
    if (how === 'select') {
      const ids = this.groups.get(n);
      if (!ids?.length) return;
      const now = performance.now();
      this.select(ids);
      if (this.lastGroup.n === n && now - this.lastGroup.t < 380) this.focus();
      this.lastGroup = { t: now, n };
      this.hooks.did('group.select', String(n));
      return;
    }
    const own = this.mine().map((v) => v.id);
    if (!own.length) return;
    this.groups.set(n, how === 'add' ? [...new Set([...(this.groups.get(n) ?? []), ...own])] : own);
    this.hooks.did('group.assign', String(n));
    this.hooks.changed();
  }
  focus(): void {
    const v = this.views();
    if (!v.length) return;
    // Center on the densest part instead of the average of two far-apart squads.
    let best = v[0];
    let bn = -1;
    for (const a of v) { const n = v.reduce((s, b) => s + (Math.hypot(a.x - b.x, a.z - b.z) < 14 ? 1 : 0), 0); if (n > bn) { bn = n; best = a; } }
    this.r.rig.jump(best.x, best.z);
    this.hooks.did('camera');
  }
  home(): void {
    let best: View | null = null;
    for (const v of this.w.views.values()) if (v.def?.dropoff && this.w.mine(v) && (!best || v.id < best.id)) best = v;
    if (best) this.r.rig.jump(best.x, best.z + 3);
  }
  nextIdle(): void {
    const idle = this.w.hud?.idle ?? [];
    if (!idle.length) return;
    const cur = this.selection.size === 1 ? [...this.selection][0] : -1;
    const id = idle[(idle.indexOf(cur) + 1) % idle.length];
    this.select([id]);
    this.focus();
  }
  allArmy(): void {
    const ids: number[] = [];
    for (const v of this.w.views.values()) if (v.def?.kind === 'unit' && !v.def.worker && this.w.mine(v) && (v.def.weapon || v.def.energy)) ids.push(v.id);
    if (ids.length) this.select(ids);
  }

  // ── picking ────────────────────────────────────────────────────────────

  pick(px: number, py: number): View | null {
    const g = this.r.ground(px, py);
    let best: View | null = null;
    let bs = 1;
    for (const v of this.w.views.values()) {
      if (v.type === 201 && this.tapOn(v)) continue;
      const p = this.r.project(v);
      if (!p.on) continue;
      let s: number;
      if (v.def?.kind === 'unit') s = Math.hypot(p.x - px, p.y - py) / Math.max(13, p.r * 1.15) - 0.35;
      else {
        const h = (v.size || 1.4) / 2 + 0.2;
        const inside = Math.abs(g.x - v.x) < h && Math.abs(g.z - v.z) < h;
        const d = Math.hypot(p.x - px, p.y - py) / Math.max(12, p.r * 0.95);
        s = inside ? Math.min(0.55, d) : d;
      }
      if (s < bs) { bs = s; best = v; }
    }
    return best;
  }
  private tapOn(vent: View): boolean {
    for (const v of this.w.views.values()) if (v.def?.tap && Math.abs(v.x - vent.x) < 1 && Math.abs(v.z - vent.z) < 1) return true;
    return false;
  }

  // ── modes and commands ─────────────────────────────────────────────────

  setMode(m: Mode): void {
    this.mode = m;
    this.overlay.placement = null;
    this.overlay.targeting = null;
    this.overlay.showField = m.k === 'place';
    this.placeWhy = '';
    this.facing = 0;
    this.hooks.changed();
  }
  units(): number[] { return this.mine().filter((v) => v.def!.kind === 'unit').map((v) => v.id); }
  producers(): number[] { return this.mine().filter((v) => v.def!.kind === 'structure' && v.def!.produces.length).map((v) => v.id); }

  private order(c: CommandInput, kind: AckKind, at?: { x: number; z: number }, color = '#7dffb0'): void {
    if (!c.ids.length || this.hooks.readOnly()) return;
    this.hooks.send(c);
    if (at) this.ping(at.x, at.z, color);
    const a = this.active();
    this.hooks.ack(kind, a ? this.w.views.get(a.ids[0]) ?? null : null);
    this.hooks.did(c.k, c.a);
  }
  ping(x: number, z: number, color: string): void { this.overlay.pings.push({ x, z, t: 0, color }); if (this.overlay.pings.length > 12) this.overlay.pings.shift(); }

  /** Right click, on the world or on the minimap. */
  context(x: number, z: number, v: View | null, q: boolean, force: boolean): void {
    if (this.hooks.readOnly()) return;
    const units = this.units();
    const t = v?.id;
    if (!units.length) {
      const p = this.producers();
      if (p.length) this.order({ k: 'rally', ids: p, x: v ? v.x : x, z: v ? v.z : z, ...(v && (v.type === T_ORE || v.def) && v.id !== p[0] ? { t } : {}) }, 'rally', { x: v ? v.x : x, z: v ? v.z : z }, '#ffd27a');
      return;
    }
    if (force || !v) { this.order({ k: force ? 'fmove' : 'move', ids: units, x, z, q }, 'move', { x, z }); return; }
    const workers = units.filter((id) => this.w.views.get(id)!.def!.worker);
    if ((v.def && v.owner !== this.w.me) || v.type === T_BARRIER) { this.order({ k: 'attack', ids: units, t, q }, 'attack', v, '#ff5a4a'); return; }
    if (v.type === T_PYLON) { this.order(v.owner === this.w.me ? { k: 'move', ids: units, x, z, q } : { k: 'gather', ids: units, t, q }, 'move', v); if (v.owner !== this.w.me) this.hooks.did('capture'); return; }
    if (v.type === T_ORE) { this.order({ k: 'gather', ids: units, t, q }, workers.length ? 'gather' : 'move', v, '#8fe9ff'); return; }
    if (v.def && this.w.mine(v)) {
      const d = v.def;
      const fixer = workers.length > 0 && faction(d.faction).builderStays;
      if (d.kind === 'structure') {
        const done = (v.flags & FL.complete) !== 0;
        if (workers.length && ((fixer && !done) || (fixer && v.hp < v.maxHp - 1 && d.tags.includes('mech')))) { this.order({ k: 'repair', ids: workers, t, q }, 'build', v, '#ffd27a'); return; }
        if (d.tap && done && workers.length) { this.order({ k: 'gather', ids: workers, t, q }, 'gather', v, '#c9f24a'); return; }
        const loaded = workers.filter((id) => this.w.views.get(id)!.cargo > 0);
        if (d.dropoff && loaded.length) { this.order({ k: 'return', ids: loaded, q }, 'gather', v, '#8fe9ff'); return; }
      } else if (workers.length === units.length && fixer && v.hp < v.maxHp - 1 && d.tags.includes('mech')) { this.order({ k: 'repair', ids: workers, t, q }, 'build', v, '#ffd27a'); return; }
    }
    this.order({ k: 'move', ids: units, x, z, q }, 'move', { x, z });
  }

  /** Left click while a command mode is active. */
  private confirm(x: number, z: number, v: View | null, q: boolean): void {
    const m = this.mode;
    const units = this.units();
    switch (m.k) {
      case 'amove':
        if (v && ((v.def && v.owner !== this.w.me) || v.type === T_BARRIER)) this.order({ k: 'attack', ids: units, t: v.id, q }, 'attack', v, '#ff5a4a');
        else this.order({ k: 'amove', ids: units, x, z, q }, 'attack', { x, z }, '#ff5a4a');
        break;
      case 'patrol': this.order({ k: 'patrol', ids: units, x, z, q }, 'move', { x, z }); break;
      case 'guard':
        if (!v || !this.w.mine(v)) { this.hooks.invalid('Guard needs a friendly unit or structure'); return; }
        this.order({ k: 'guard', ids: units, t: v.id, q }, 'move', v);
        break;
      case 'repair':
        if (!v || !this.w.mine(v)) { this.hooks.invalid('Repair needs a friendly machine or structure'); return; }
        this.order({ k: 'repair', ids: units, t: v.id, q }, 'build', v, '#ffd27a');
        break;
      case 'rally':
        this.order({ k: 'rally', ids: this.producers(), x: v ? v.x : x, z: v ? v.z : z, ...(v && (v.type === T_ORE || (v.def && this.w.mine(v))) ? { t: v.id } : {}) }, 'rally', { x, z }, '#ffd27a');
        break;
      case 'place': {
        const p = previewPlacement(this.w, map, m.def, x, z);
        if (p.why) { this.hooks.invalid(PLACE_TEXT[p.why]); return; }
        const ids = units.filter((id) => this.w.views.get(id)?.def?.worker);
        this.order({ k: 'build', ids, a: m.def.id, x: p.x, z: p.z, f: this.facing || this.defaultFacing(p.x, p.z), q }, 'build', p, '#ffd27a');
        if (!q) this.palette = false;
        break;
      }
      case 'cast': {
        const a = m.ability;
        const ids = units.filter((id) => this.w.views.get(id)?.def?.abilities.includes(a.id));
        if (a.target === 'structure' || a.target === 'grove') {
          const ok = v?.def?.kind === 'structure' && this.w.mine(v) && v.flags & FL.complete && (a.target === 'structure' || v.def.field > 0);
          if (!ok) { this.hooks.invalid(a.target === 'grove' ? 'Choose a friendly Heartgrove or Root Node' : 'Choose a friendly structure'); return; }
          this.order({ k: 'cast', ids, a: a.id, t: v!.id, x: v!.x, z: v!.z, q }, 'ability', v!, '#ffd27a');
        } else this.order({ k: 'cast', ids, a: a.id, x, z, q }, 'ability', { x, z }, '#ffd27a');
        break;
      }
    }
    if (!q) this.setMode({ k: 'none' });
  }
  private defaultFacing(x: number, z: number): number {
    // Turrets look away from the nearest own headquarters unless the player drags a direction.
    let best = Infinity;
    let f = 0;
    for (const v of this.w.views.values()) if (v.def?.dropoff && this.w.mine(v)) { const d = Math.hypot(v.x - x, v.z - z); if (d < best) { best = d; f = Math.atan2(x - v.x, z - v.z); } }
    return f;
  }

  /** Card buttons and hotkeys end up here. */
  command(id: string): void {
    if (this.hooks.readOnly()) return;
    const units = this.units();
    switch (id) {
      case 'amove': case 'patrol': case 'guard': if (units.length) this.setMode({ k: id }); break;
      case 'repair': if (units.length) this.setMode({ k: 'repair' }); break;
      case 'rally': if (this.producers().length) this.setMode({ k: 'rally' }); break;
      case 'stop': this.setMode({ k: 'none' }); this.order({ k: 'stop', ids: this.mine().map((v) => v.id) }, 'move'); break;
      case 'hold': this.order({ k: 'hold', ids: units }, 'move'); break;
      case 'return': this.order({ k: 'return', ids: units }, 'gather'); break;
      case 'build': if (units.some((u) => this.w.views.get(u)?.def?.worker)) { this.palette = !this.palette; this.setMode({ k: 'none' }); this.hooks.did('palette'); } break;
      case 'back': this.palette = false; this.setMode({ k: 'none' }); break;
    }
  }
  useAbility(id: string): void {
    if (this.hooks.readOnly()) return;
    const a = ability(id);
    if (a.target === 'none') this.order({ k: 'cast', ids: this.units().filter((u) => this.w.views.get(u)!.def!.abilities.includes(id)), a: id }, 'ability');
    else this.setMode({ k: 'cast', ability: a });
  }

  // ── pointer ────────────────────────────────────────────────────────────

  private local(e: PointerEvent): { x: number; y: number } {
    const b = this.r.canvas.getBoundingClientRect();
    // getBoundingClientRect and clientX share CSS pixels, so zoom and device ratio cancel out.
    return { x: ((e.clientX - b.left) * this.r.canvas.clientWidth) / b.width, y: ((e.clientY - b.top) * this.r.canvas.clientHeight) / b.height };
  }
  private pointerDown = (e: PointerEvent): void => {
    if (this.hooks.blocked()) return;
    (document.activeElement as HTMLElement | null)?.blur?.();
    this.r.canvas.focus({ preventScroll: true });
    const p = this.local(e);
    this.mouse = { ...p, inside: true };
    this.shift = e.shiftKey;
    if (e.button === 1) { e.preventDefault(); this.pan = p; return; }
    const g = this.r.ground(p.x, p.y);
    if (e.button === 2) {
      if (this.mode.k !== 'none') { this.setMode({ k: 'none' }); return; }
      if (this.down) { this.abortDrag(); return; }
      this.context(g.x, g.z, this.pick(p.x, p.y), e.shiftKey, e.altKey);
      return;
    }
    if (e.button === 0) this.down = { ...p, button: 0, shift: e.shiftKey, ctrl: e.ctrlKey || e.metaKey, box: false, wx: g.x, wz: g.z };
  };
  private pointerMove = (e: PointerEvent): void => {
    const p = this.local(e);
    this.mouse = { ...p, inside: true };
    this.shift = e.shiftKey;
    if (this.pan) {
      const a = this.r.ground(this.pan.x, this.pan.y);
      const b = this.r.ground(p.x, p.y);
      this.r.rig.jump(this.r.rig.x + (a.x - b.x), this.r.rig.z + (a.z - b.z), true);
      this.pan = p;
      return;
    }
    const d = this.down;
    if (!d || this.mode.k !== 'none') return;
    if (!d.box && Math.hypot(p.x - d.x, p.y - d.y) > CLICK_SLOP) d.box = true;
    if (d.box) {
      const s = this.box.style;
      s.display = 'block';
      s.left = `${Math.min(p.x, d.x)}px`;
      s.top = `${Math.min(p.y, d.y)}px`;
      s.width = `${Math.abs(p.x - d.x)}px`;
      s.height = `${Math.abs(p.y - d.y)}px`;
    }
  };
  private pointerUp = (e: PointerEvent): void => {
    if (e.button === 1) { this.pan = null; return; }
    const d = this.down;
    if (e.button !== 0 || !d) return;
    this.down = null;
    this.box.style.display = 'none';
    if (this.hooks.blocked()) return;
    const p = this.local(e);
    if (this.mode.k !== 'none') {
      const at = this.mode.k === 'place' ? { x: d.wx, z: d.wz } : this.r.ground(p.x, p.y);
      this.confirm(at.x, at.z, this.mode.k === 'place' ? null : this.pick(p.x, p.y), e.shiftKey);
      return;
    }
    if (d.box) { this.boxSelect(Math.min(p.x, d.x), Math.min(p.y, d.y), Math.max(p.x, d.x), Math.max(p.y, d.y), e.shiftKey); return; }
    const v = this.pick(p.x, p.y);
    const now = performance.now();
    if (!v) { if (!e.shiftKey) this.select([]); this.lastClick.id = 0; return; }
    const own = v.def && this.w.mine(v);
    if (own && (d.ctrl || (this.lastClick.id === v.id && now - this.lastClick.t < 340))) { this.selectSameType(v, e.shiftKey); this.lastClick.id = 0; return; }
    this.lastClick = { t: now, id: v.id };
    if (e.shiftKey && own) this.toggle(v.id);
    else this.select([v.id]);
  };
  private boxSelect(x0: number, y0: number, x1: number, y1: number, add: boolean): void {
    const units: number[] = [];
    const structs: number[] = [];
    for (const v of this.w.views.values()) {
      if (!v.def || !this.w.mine(v)) continue;
      const p = this.r.project(v);
      const m = p.r * 0.35;
      if (!p.on || p.x < x0 - m || p.x > x1 + m || p.y < y0 - m || p.y > y1 + m) continue;
      (v.def.kind === 'unit' ? units : structs).push(v.id);
    }
    const ids = units.length ? units : structs;
    if (ids.length || !add) this.select(ids, add);
  }
  private abortDrag(): void { this.down = null; this.pan = null; this.box.style.display = 'none'; }

  /** Orders and camera through the minimap. */
  minimap(x: number, z: number, button: number, e: { shiftKey: boolean; altKey: boolean }, first: boolean): void {
    if (this.hooks.blocked()) return;
    if (button === 2) { if (first) this.context(x, z, null, e.shiftKey, e.altKey); if (first) this.hooks.did('minimap.order'); return; }
    if (first && this.mode.k !== 'none' && this.mode.k !== 'place') { this.confirm(x, z, null, e.shiftKey); this.hooks.did('minimap.order'); return; }
    this.r.rig.jump(x, z);
    if (first) this.hooks.did('camera');
  }

  // ── keyboard ───────────────────────────────────────────────────────────

  private keyDown = (e: KeyboardEvent): void => {
    const el = e.target as HTMLElement | null;
    if (el && (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA' || el.tagName === 'SELECT')) return;
    const st = this.hooks.settings();
    const b = st.bindings;
    const is = (a: string) => bound(b, a, e.code);
    this.shift = e.shiftKey;
    if (is('fullscreen')) { e.preventDefault(); toggleFullscreen(); return; }
    if (this.hooks.blocked()) return;
    const digit = /^(?:Digit|Numpad)([1-9])$/.exec(e.code);
    if (digit) {
      e.preventDefault();
      if (!e.repeat && !this.hooks.readOnly()) this.group(+digit[1], e.ctrlKey || e.metaKey || e.altKey ? 'assign' : e.shiftKey ? 'add' : 'select');
      return;
    }
    if (e.ctrlKey || e.metaKey) return;
    if (is('menu')) { e.preventDefault(); this.hooks.menu(); return; }
    if (is('cancel')) {
      e.preventDefault();
      if (this.down?.box) this.abortDrag();
      else if (this.mode.k !== 'none') this.setMode({ k: 'none' });
      else if (this.palette) this.command('back');
      else this.hooks.menu();
      return;
    }
    if (is('subtypeNext')) { e.preventDefault(); const n = this.subtypes().length; if (n > 1) { this.subtype = (this.subtype + (e.shiftKey ? n - 1 : 1)) % n; this.palette = false; this.setMode({ k: 'none' }); } return; }
    if (is('alert')) { e.preventDefault(); this.hooks.jumpAlert(); return; }
    if (is('home')) { e.preventDefault(); this.home(); return; }
    if (is('idle')) { e.preventDefault(); this.nextIdle(); return; }
    if (is('army')) { e.preventDefault(); this.allArmy(); return; }

    const panning = ['panUp', 'panDown', 'panLeft', 'panRight'].some((a) => is(a));
    const arrow = e.code.startsWith('Arrow');
    const owns = this.mine().length > 0 && !this.hooks.readOnly();
    if (panning && (arrow || st.wasd === 'always' || !owns)) { e.preventDefault(); if (!this.held.has(e.code)) this.hooks.did('camera'); this.held.add(e.code); return; }
    if (e.repeat && !is('stop')) { if (owns && this.hooks.cardKey(e.code)) e.preventDefault(); return; }
    if (owns && this.hooks.cardKey(e.code)) { e.preventDefault(); return; }
    if (st.rotate && (is('rotLeft') || is('rotRight'))) { this.r.rig.yaw += (is('rotLeft') ? 1 : -1) * (Math.PI / 2); return; }
    if (is('focus')) { this.focus(); return; }
    if (owns) for (const a of ['amove', 'stop', 'hold', 'patrol', 'guard', 'build', 'rally', 'return', 'repair']) if (is(a)) { e.preventDefault(); this.command(a); return; }
  };

  // ── per frame ──────────────────────────────────────────────────────────

  update(dt: number): void {
    const st = this.hooks.settings();
    const rig = this.r.rig;
    const o = this.overlay;
    for (const p of o.pings) p.t += dt * 1.9;
    o.pings = o.pings.filter((p) => p.t < 1);
    o.showAllBars = st.healthBars === 'always';
    if (this.hooks.blocked()) { this.held.clear(); o.hover = 0; this.setCursor('normal'); return; }

    // Pan speed scales with zoom; Shift adds 60%.
    let dx = 0;
    let dz = 0;
    for (const c of this.held) {
      if (bound(st.bindings, 'panLeft', c)) dx -= 1;
      if (bound(st.bindings, 'panRight', c)) dx += 1;
      if (bound(st.bindings, 'panUp', c)) dz -= 1;
      if (bound(st.bindings, 'panDown', c)) dz += 1;
    }
    const cw = this.r.canvas.clientWidth;
    const ch = this.r.canvas.clientHeight;
    if (st.edgeScroll && this.mouse.inside && !this.pan && !this.down) {
      if (this.mouse.x < 4) dx -= 1;
      if (this.mouse.x > cw - 5) dx += 1;
      if (this.mouse.y < 4) dz -= 1;
      if (this.mouse.y > ch - 5) dz += 1;
    }
    if (dx || dz) {
      const l = Math.hypot(dx, dz);
      const v = rig.height * 1.15 * st.scrollSpeed * (this.shift ? 1.6 : 1) * Math.min(0.05, dt);
      rig.pan((dx / l) * v, (dz / l) * v);
    }

    const { x, y } = this.mouse;
    const m = this.mode;
    const over = document.elementFromPoint(this.r.canvas.getBoundingClientRect().left + x, this.r.canvas.getBoundingClientRect().top + y) === this.r.canvas;
    this.ground = this.r.ground(x, y);
    const v = over && m.k !== 'place' ? this.pick(x, y) : null;
    o.hover = v?.id ?? 0;
    if (m.k === 'place') {
      const drag = this.down;
      const at = drag ? { x: drag.wx, z: drag.wz } : this.ground;
      if (drag) { const gx = this.ground.x - drag.wx; const gz = this.ground.z - drag.wz; if (Math.hypot(gx, gz) > 1.2) this.facing = Math.atan2(gx, gz); }
      const p = previewPlacement(this.w, map, m.def, at.x, at.z);
      this.placeWhy = p.why;
      o.placement = { def: m.def, x: p.x, z: p.z, ok: !p.why, facing: this.facing || this.defaultFacing(p.x, p.z) };
    }
    if (m.k === 'cast') {
      const a = m.ability;
      const casters = this.mine().filter((q) => q.def!.abilities.includes(a.id));
      const near = casters.some((c) => Math.hypot(c.x - this.ground.x, c.z - this.ground.z) <= (a.range ?? 0) + 0.5);
      const okTarget = a.target === 'ground' || (!!v?.def && v.def.kind === 'structure' && this.w.mine(v) && (a.target === 'structure' || v.def.field > 0));
      o.targeting = { range: a.range ?? 0, radius: a.radius ?? 0, x: v && a.target !== 'ground' ? v.x : this.ground.x, z: v && a.target !== 'ground' ? v.z : this.ground.z, casters: casters.map((c) => c.id), color: near || a.target === 'grove' ? '#7dffb0' : '#ffd27a', ok: okTarget };
    }
    this.setCursor(this.cursorFor(v, over));
  }
  /** Tooltip line beside the cursor while placing or aiming. */
  hint(): string {
    const m = this.mode;
    if (m.k === 'place') return this.placeWhy ? PLACE_TEXT[this.placeWhy] : m.def.weapon?.cone ? 'Click to place, drag to aim the cone' : 'Click to place. Shift places several';
    if (m.k === 'cast') return m.ability.target === 'grove' ? 'Choose a destination grove' : m.ability.target === 'structure' ? 'Choose a friendly structure' : `Choose where to use ${m.ability.name}`;
    if (m.k === 'amove') return 'Attack-move: click a destination or target';
    if (m.k === 'patrol') return 'Patrol: click the far end of the route';
    if (m.k === 'guard') return 'Guard: click a friendly unit or structure';
    if (m.k === 'repair') return 'Repair: click a damaged machine or structure';
    if (m.k === 'rally') return 'Rally: click a destination, ore node or unit';
    return '';
  }
  private cursorFor(v: View | null, over: boolean): CursorName {
    if (this.pan) return 'grab';
    if (!over) return 'normal';
    const m = this.mode;
    if (m.k === 'place') return this.placeWhy ? 'invalid' : 'target';
    if (m.k === 'amove') return 'attack';
    if (m.k !== 'none') return 'target';
    if (!v) return 'normal';
    const units = this.hooks.readOnly() ? [] : this.mine().filter((q) => q.def!.kind === 'unit');
    if (units.length && ((v.def && v.owner !== this.w.me) || v.type === T_BARRIER)) return 'attack';
    if (units.length && units.some((q) => q.def!.worker)) {
      if (v.type === T_ORE || (v.def?.tap && v.flags & FL.complete && this.w.mine(v))) return 'gather';
      if (v.def?.kind === 'structure' && this.w.mine(v) && faction(v.def.faction).builderStays && v.hp < v.maxHp - 1) return 'repair';
    }
    if (units.length && v.type === T_PYLON && v.owner !== this.w.me) return 'target';
    return v.def ? 'select' : 'normal';
  }
  private setCursor(c: CursorName): void {
    if (c === this.cursor) return;
    this.cursor = c;
    this.r.canvas.style.cursor = CURSORS[c];
  }
}

export const PLACE_TEXT: Record<Exclude<PlaceProblem, ''>, string> = {
  blocked: 'Something is in the way', slope: 'Ground is not level here', field: 'Outside your construction zone', vent: 'Needs a free Flux vent',
  close: 'Too close to resources', unexplored: 'Unexplored ground', units: 'Enemy units in the way', ore: 'Not enough Prism Ore', flux: 'Not enough Flux',
};

function weight(w: World, id: number): number {
  const d = w.views.get(id)?.def;
  if (!d) return 0;
  return d.kind === 'structure' ? (d.dropoff ? 60 : d.produces.length ? 50 : 10) : d.worker ? 5 : 100 + d.value + (d.abilities.length ? 200 : 0);
}

export function toggleFullscreen(): void {
  if (document.fullscreenElement) void document.exitFullscreen().catch(() => {});
  else void document.documentElement.requestFullscreen?.().catch(() => {});
}
export const inMap = (x: number, z: number): boolean => x > 0 && z > 0 && x < MAP && z < MAP;
