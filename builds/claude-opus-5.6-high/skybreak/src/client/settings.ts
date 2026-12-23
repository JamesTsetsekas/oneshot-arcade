import type { Quality, Tier } from '../render/engine';

export const ACTIONS = {
  forward: ['Move forward', 'KeyW'], back: ['Move back', 'KeyS'], left: ['Move left', 'KeyA'], right: ['Move right', 'KeyD'],
  jump: ['Jump, mantle', 'Space'], sprint: ['Sprint', 'ShiftLeft'], crouch: ['Crouch, slide', 'ControlLeft', 'KeyC'],
  fire: ['Fire, use item', 'Mouse0'], ads: ['Aim down sights', 'Mouse2'], reload: ['Reload', 'KeyR'], melee: ['Quick melee', 'KeyF'],
  interact: ['Interact, open, pick up', 'KeyE'], shoulder: ['Swap shoulder', 'KeyX'], sail: ['Wing-sail', 'KeyZ'], freelook: ['Free look', 'AltLeft'],
  slot1: ['Slot 1', 'Digit1'], slot2: ['Slot 2', 'Digit2'], slot3: ['Slot 3', 'Digit3'], slot4: ['Slot 4', 'Digit4'], slot5: ['Slot 5', 'Digit5'],
  throwable: ['Select or throw utility', 'KeyG'], inventory: ['Inventory', 'Tab'], map: ['Full map', 'KeyM'], marker: ['Place marker', 'Mouse1'], ready: ['Ready up on the pier', 'Enter'],
} as const;
export type ActionName = keyof typeof ACTIONS;
export type Binds = Record<ActionName, string[]>;
export const defaultBinds = (): Binds => Object.fromEntries(Object.entries(ACTIONS).map(([k, v]) => [k, v.slice(1)])) as Binds;

export interface Settings {
  quality: Quality; renderScale: number; dynamicRes: boolean; shadows: Tier; foliage: Tier; effects: Tier; aa: Tier; viewDistance: Tier; fov: number;
  sens: number; adsSens: number; scopeSens: number; invertY: boolean; toggleAds: boolean; toggleCrouch: boolean; toggleSprint: boolean;
  shake: number; reducedMotion: boolean; reducedFlash: boolean; colorblind: boolean; captions: boolean; visualSound: boolean; damageNumbers: boolean; hudScale: number; crosshair: string;
  master: number; sfx: number; music: number; ambience: number; perf: boolean; binds: Binds;
}
const still = typeof matchMedia !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches;
export const defaultSettings = (): Settings => ({
  quality: 'medium', renderScale: 1, dynamicRes: true, shadows: 'preset', foliage: 'preset', effects: 'preset', aa: 'preset', viewDistance: 'preset', fov: 90,
  sens: 1, adsSens: 0.75, scopeSens: 0.5, invertY: false, toggleAds: false, toggleCrouch: false, toggleSprint: false,
  shake: still ? 0 : 0.7, reducedMotion: still, reducedFlash: false, colorblind: false, captions: false, visualSound: false, damageNumbers: true, hudScale: 1, crosshair: '#fff6df',
  master: 0.8, sfx: 0.9, music: 0.45, ambience: 0.6, perf: false, binds: defaultBinds(),
});

export interface MatchRecord { at: number; mode: string; place: number; total: number; kills: number; damage: number; survival: number; xp: number }
export interface Profile {
  name: string; outfit: number; dye: number; sail: number; xp: number; practice: string[]; played: boolean; difficulty: 'relaxed' | 'standard' | 'fierce'; pace: 'standard' | 'swift';
  totals: { matches: number; wins: number; top5: number; kills: number; damage: number; distance: number; shots: number; hits: number; time: number }; history: MatchRecord[]; mastery: number[];
}
const NAMES = ['Wren', 'Marlow', 'Juniper', 'Sorrel', 'Tamsin', 'Corin', 'Isolde', 'Bram'];
export const defaultProfile = (): Profile => ({
  name: `${NAMES[Math.floor(Math.random() * NAMES.length)]}${10 + Math.floor(Math.random() * 89)}`, outfit: 0, dye: 2, sail: 0, xp: 0, practice: [], played: false, difficulty: 'standard', pace: 'standard',
  totals: { matches: 0, wins: 0, top5: 0, kills: 0, damage: 0, distance: 0, shots: 0, hits: 0, time: 0 }, history: [], mastery: [0, 0, 0, 0, 0, 0, 0, 0, 0],
});
/** Account level curve: gentle and cosmetic only. */
export const levelOf = (xp: number): { level: number; into: number; need: number } => { let l = 1, x = xp, need = 400; while (x >= need) { x -= need; l++; need = 400 + (l - 1) * 150; } return { level: l, into: x, need }; };

const KEY = 'skybreak.v1.';
function load<T extends object>(k: string, d: T): T {
  try { const v = JSON.parse(localStorage.getItem(KEY + k) ?? 'null') as Partial<T> | null; if (!v || typeof v !== 'object') return d; const o = { ...d }; for (const q of Object.keys(d) as (keyof T)[]) if (v[q] !== undefined && typeof v[q] === typeof d[q]) o[q] = v[q] as T[typeof q]; return o; } catch { return d; }
}
function save(k: string, v: object): void { try { localStorage.setItem(KEY + k, JSON.stringify(v)); } catch { /* private mode: session only */ } }
export const settings: Settings = load('settings', defaultSettings());
settings.binds = { ...defaultBinds(), ...settings.binds };
export const profile: Profile = load('profile', defaultProfile());
const subs = new Set<() => void>(); export const onSettings = (f: () => void): (() => void) => { subs.add(f); return () => subs.delete(f); };
let saveT: ReturnType<typeof setTimeout> | undefined;
export function changed(): void { clearTimeout(saveT); saveT = setTimeout(() => save('settings', settings), 150); for (const f of subs) f(); }
export const saveProfile = (): void => save('profile', profile);

const NAMED: Record<string, string> = { Mouse0: 'Left mouse', Mouse1: 'Middle mouse', Mouse2: 'Right mouse', Mouse3: 'Mouse 4', Mouse4: 'Mouse 5', Space: 'Space', ShiftLeft: 'Shift', ShiftRight: 'Right Shift', ControlLeft: 'Ctrl', ControlRight: 'Right Ctrl', AltLeft: 'Alt', AltRight: 'Right Alt', Tab: 'Tab', Enter: 'Enter', Escape: 'Esc', ArrowUp: 'Up', ArrowDown: 'Down', ArrowLeft: 'Left', ArrowRight: 'Right', MetaLeft: 'Meta', CapsLock: 'Caps' };
export const keyName = (c: string | undefined): string => (!c ? 'Unbound' : NAMED[c] ?? c.replace(/^Key|^Digit/, '').replace(/^Numpad/, 'Num '));
export const bindName = (a: ActionName): string => keyName(settings.binds[a][0]);
