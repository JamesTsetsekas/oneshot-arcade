import { DEFS, faction, type FactionId } from '../faction-data';
import { FL } from '../network-protocol/snapshot';
import type { World } from '../renderer/views';

/** What the tutorial can observe: accepted player actions and the client's own read model. */
export interface TutorialCtx { w: World; done(what: string, detail?: string): number; selected(): number[]; seconds: number }
interface Hint { x: number; z: number }
export interface Step {
  id: string;
  title: string;
  text: (f: FactionId) => string;
  /** 0..1 progress; 1 completes the step */
  check: (c: TutorialCtx) => number;
  goal?: (f: FactionId) => string;
  point?: (c: TutorialCtx) => Hint | null;
  /** command-card or HUD element to highlight */
  mark?: string | ((f: FactionId) => string);
}

const own = (c: TutorialCtx, id: string, complete = true) => { let n = 0; for (const v of c.w.views.values()) if (v.def?.id === id && c.w.mine(v) && (!complete || v.flags & FL.complete)) n++; return n; };
const army = (c: TutorialCtx) => { let n = 0; for (const v of c.w.views.values()) if (v.def?.kind === 'unit' && !v.def.worker && v.def.weapon && c.w.mine(v)) n++; return n; };
const line = (f: FactionId) => (f === 'helix' ? 'bulwark' : 'thornling');
const nameById = (id: string) => DEFS.find((d) => d.id === id)!.name;
const find = (c: TutorialCtx, p: (v: import('../renderer/views').View) => boolean): Hint | null => { for (const v of c.w.views.values()) if (p(v)) return { x: v.x, z: v.z }; return null; };
/** The abilities taught here need nothing but the starting roster. */
const teachAbility = (f: FactionId) => (f === 'helix' ? 'brace' : 'rootstep');

export const STEPS: Step[] = [
  { id: 'camera', title: 'Look around', text: () => 'Pan with the arrow keys, WASD while nothing is selected, or by dragging with the middle mouse button. The wheel zooms. Clicking the minimap jumps there.', goal: () => 'Move the camera', check: (c) => Math.min(1, c.done('camera') / 2) },
  { id: 'select', title: 'Select your workers', text: (f) => `Drag a box around your six ${nameById(faction(f).worker)}s. Shift+click adds or removes one, and a double-click takes every unit of that type on screen.`, goal: () => 'Select at least 3 workers', check: (c) => Math.min(1, c.selected().filter((id) => c.w.views.get(id)?.def?.worker).length / 3), point: (c) => find(c, (v) => !!v.def?.worker && c.w.mine(v)) },
  { id: 'move', title: 'Give a move order', text: () => 'Right-click open ground to move there. Hold Shift to queue several waypoints.', goal: () => 'Move your workers', check: (c) => (c.done('move') ? 1 : 0) },
  { id: 'gather', title: 'Mine Prism Ore', text: () => 'Prism Ore pays for everything. Right-click a pale crystal seam with your workers selected; they will haul loads until told otherwise.', goal: () => 'Put 4 workers on ore', check: (c) => { let n = 0; for (const v of c.w.views.values()) if (v.def?.worker && c.w.mine(v) && (v.order === 7 || v.order === 8)) n++; return Math.min(1, n / 4); }, point: (c) => find(c, (v) => v.type === 200 && !!v.amount && Math.hypot(v.x - 24, v.z - 135) < 18) },
  { id: 'train', title: 'Train another worker', text: (f) => `Select your ${nameById(faction(f).hq)} and press Q, or click the first card button. Workers are your economy: keep making them.`, goal: () => 'Queue a worker', check: (c) => (c.done('train') ? 1 : 0), point: (c) => find(c, (v) => !!v.def?.dropoff && c.w.mine(v)), mark: (f) => faction(f).worker },
  { id: 'supply', title: 'Raise your supply', text: (f) => `Units use supply. Select a worker, press B for the construction palette, choose ${nameById(faction(f).supply)} and click clear ground. ${f === 'helix' ? 'The builder stays until it is finished.' : 'It grows by itself once planted, on rooted ground.'}`, goal: (f) => `Finish a ${nameById(faction(f).supply)}`, check: (c) => { const id = faction(c.w.hud!.faction).supply; return own(c, id) ? 1 : own(c, id, false) ? 0.5 : 0; }, mark: (f) => faction(f).supply },
  { id: 'barracks', title: 'Build a production structure', text: (f) => `Now place a ${nameById(faction(f).barracks)}. Green means the ground is level, clear and inside your construction zone.`, goal: (f) => `Finish a ${nameById(faction(f).barracks)}`, check: (c) => { const id = faction(c.w.hud!.faction).barracks; return own(c, id) ? 1 : own(c, id, false) ? 0.5 : 0; }, mark: (f) => faction(f).barracks },
  { id: 'army', title: 'Produce a squad', text: (f) => `Queue ${nameById(line(f))}s from the new structure. Keep workers mining while they are made, and press R there to set a rally point.`, goal: () => 'Have 6 combat units', check: (c) => Math.min(1, army(c) / 6), point: (c) => { const b = faction(c.w.hud!.faction).barracks; return find(c, (v) => v.def?.id === b && c.w.mine(v)); } },
  { id: 'group', title: 'Make a control group', text: () => 'Select the squad (comma selects your whole army), then press Ctrl+1. If your browser keeps that shortcut, use Alt+1. From now on 1 selects them, and 1 twice jumps to them.', goal: () => 'Assign a group, then recall it with its number', check: (c) => (c.done('group.assign') ? 0.5 : 0) + (c.done('group.select') ? 0.5 : 0) },
  { id: 'ability', title: 'Use an ability', text: (f) => (f === 'helix' ? 'With Bulwarks selected press Q to Brace: they gain 3 range but walk slowly. Press Q again to release.' : 'Select Tenders near your Heartgrove, press Q for Rootstep, then click a Root Node. They travel there instantly.'), goal: () => 'Use an ability', check: (c) => (c.done('cast') ? 1 : 0), mark: (f) => teachAbility(f) },
  { id: 'amove', title: 'Attack-move', text: () => 'Never walk into a fight with a plain move. Press A and click the marked spot: the squad advances and fights whatever it meets.', goal: () => 'Attack-move toward the outpost', check: (c) => (c.done('amove') ? 1 : 0), point: () => ({ x: 82, z: 87 }), mark: 'amove' },
  { id: 'destroy', title: 'Destroy the outpost', text: () => 'An enemy headquarters stands on the canyon floor at the center of the map. A match ends when a side loses its last one. Reinforce, watch health bars, and pull back wounded units.', goal: () => 'Destroy the enemy headquarters', check: () => 0, point: () => ({ x: 88.5, z: 80.5 }) },
];

export interface TutorialView { index: number; total: number; title: string; text: string; goal: string; f: number; done: string[]; mark: string }

export class Tutorial {
  index = 0;
  private counts = new Map<string, number>();
  private since = 0;
  private hold = 0;
  constructor(readonly f: FactionId) {}

  did(what: string, detail?: string): void {
    // Only actions performed while a step is active count for it, except ones that teach the same thing early.
    this.counts.set(what, (this.counts.get(what) ?? 0) + 1);
    if (detail) this.counts.set(`${what}:${detail}`, (this.counts.get(`${what}:${detail}`) ?? 0) + 1);
  }
  /** Returns true when a step was completed. */
  update(w: World, selected: () => number[]): boolean {
    const s = STEPS[this.index];
    if (!s || !w.hud) return false;
    const c = this.ctx(w, selected);
    if (s.check(c) < 1) { this.hold = 0; return false; }
    // A short beat so the player sees the check mark before the next instruction.
    if (++this.hold < 14) return false;
    this.hold = 0;
    this.index++;
    this.counts.clear();
    this.since = w.tick;
    return true;
  }
  private ctx(w: World, selected: () => number[]): TutorialCtx {
    return { w, done: (a, d) => this.counts.get(d ? `${a}:${d}` : a) ?? 0, selected, seconds: (w.tick - this.since) / 20 };
  }
  point(w: World, selected: () => number[]): Hint | null { return w.hud ? STEPS[this.index]?.point?.(this.ctx(w, selected)) ?? null : null; }
  view(w: World, selected: () => number[]): TutorialView | null {
    const s = STEPS[this.index];
    if (!s || !w.hud) return null;
    return { index: this.index, total: STEPS.length, title: s.title, text: s.text(this.f), goal: s.goal?.(this.f) ?? '', f: Math.min(1, s.check(this.ctx(w, selected))), done: STEPS.slice(0, this.index).map((q) => q.title), mark: typeof s.mark === 'function' ? s.mark(this.f) : s.mark ?? '' };
  }
}
