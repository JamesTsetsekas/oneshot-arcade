/** Player options and key bindings, persisted locally. */
import type { Mix } from './audio/audio';
import type { Preset } from './render/quality';

export const ACTIONS = { forward: 'Move forward', back: 'Move back', left: 'Move left', right: 'Move right', sprint: 'Sprint', jump: 'Jump / mantle', crouch: 'Crouch', fire: 'Fire', ads: 'Aim down sights', reload: 'Reload', melee: 'Melee', lethal: 'Lethal equipment', tactical: 'Tactical equipment', primary: 'Primary weapon', sidearm: 'Sidearm', cycle: 'Cycle support action', deploy: 'Deploy support action', ping: 'Ping for the team', inspect: 'Inspect weapon', loadout: 'Change loadout (when down)', scores: 'Scoreboard' } as const;
export type Action = keyof typeof ACTIONS;
export type Binds = Record<Action, string[]>;
export const DEFAULT_BINDS: Binds = { forward: ['KeyW', 'ArrowUp'], back: ['KeyS', 'ArrowDown'], left: ['KeyA', 'ArrowLeft'], right: ['KeyD', 'ArrowRight'], sprint: ['ShiftLeft'], jump: ['Space'], crouch: ['ControlLeft', 'KeyC'], fire: ['Mouse0'], ads: ['Mouse2'], reload: ['KeyR'], melee: ['KeyF', 'Mouse4'], lethal: ['KeyG'], tactical: ['KeyQ'], primary: ['Digit1'], sidearm: ['Digit2'], cycle: ['Digit3'], deploy: ['Digit4'], ping: ['KeyX'], inspect: ['KeyB'], loadout: ['KeyM'], scores: ['Tab'] };

export interface Settings {
  v: 1; preset: Preset; scale: number; dynamic: boolean; shadows: 'preset' | 'low' | 'high'; effects: 'preset' | 'low' | 'high'; aa: 'preset' | 'off' | 'fxaa' | 'msaa'; bloom: boolean; brightness: number; fov: number; vmFov: number;
  sens: number; adsMul: number; scopeMul: number; invertY: boolean; toggleAds: boolean; toggleCrouch: boolean; toggleSprint: boolean; binds: Binds;
  mix: Mix; hrtf: boolean; hitSound: boolean; subtitles: boolean; soundCues: boolean;
  crossColor: string; crossSize: number; crossDot: boolean; friend: string; foe: string; outline: number; hudScale: number; reducedMotion: boolean; reduceFlash: boolean; shake: number; bob: number; showNet: boolean; damageNumbers: boolean;
}
export const DEFAULTS: Settings = {
  v: 1, preset: 'medium', scale: 1, dynamic: true, shadows: 'preset', effects: 'preset', aa: 'preset', bloom: true, brightness: 1, fov: 90, vmFov: 64,
  sens: 2.2, adsMul: 1, scopeMul: 1, invertY: false, toggleAds: false, toggleCrouch: false, toggleSprint: false, binds: DEFAULT_BINDS,
  mix: { master: 0.8, sfx: 0.85, steps: 0.95, ui: 0.7, music: 0.55, announcer: 0.8, ambience: 0.6 }, hrtf: true, hitSound: true, subtitles: true, soundCues: false,
  crossColor: '#eafcff', crossSize: 1, crossDot: false, friend: '#39d5ea', foe: '#ff7a2e', outline: 0.5, hudScale: 1, reducedMotion: false, reduceFlash: false, shake: 1, bob: 1, showNet: false, damageNumbers: false,
};
const KEY = 'breachline.settings';
/** Keeps only known keys with matching types, so stale or edited storage cannot break the game. */
export function mergeSettings(raw: unknown): Settings {
  const o = structuredClone(DEFAULTS) as unknown as Record<string, unknown>, r = raw as Record<string, unknown> | null; if (r && typeof r === 'object') for (const k in o) { const a = o[k], b = r[k]; if (typeof a === typeof b && typeof a !== 'object') { if (typeof b !== 'number' || Number.isFinite(b)) o[k] = b; } }
  const s = o as unknown as Settings, m = r?.mix as Record<string, number> | undefined, b = r?.binds as Record<string, unknown> | undefined; if (m) for (const k in s.mix) if (Number.isFinite(m[k])) s.mix[k as keyof Mix] = Math.min(1, Math.max(0, m[k]!)); if (b) for (const k in s.binds) if (Array.isArray(b[k])) s.binds[k as Action] = (b[k] as unknown[]).filter((x): x is string => typeof x === 'string').slice(0, 2);
  const lim = (k: 'fov' | 'vmFov' | 'sens' | 'scale' | 'brightness' | 'adsMul' | 'scopeMul' | 'crossSize' | 'hudScale' | 'shake' | 'bob' | 'outline', a: number, z: number) => { s[k] = Math.min(z, Math.max(a, s[k])); }; lim('fov', 75, 110); lim('vmFov', 55, 75); lim('sens', 0.1, 10); lim('scale', 0.5, 1.5); lim('brightness', 0.7, 1.5); lim('adsMul', 0.2, 2); lim('scopeMul', 0.2, 2); lim('crossSize', 0.5, 2); lim('hudScale', 0.7, 1.3); lim('shake', 0, 1); lim('bob', 0, 1); lim('outline', 0, 1); if (!['low', 'medium', 'high'].includes(s.preset)) s.preset = 'medium'; for (const k of ['crossColor', 'friend', 'foe'] as const) if (!/^#[0-9a-f]{6}$/i.test(s[k])) s[k] = DEFAULTS[k]; return s;
}
export function loadSettings(): Settings { try { return mergeSettings(JSON.parse(localStorage.getItem(KEY) ?? 'null')); } catch { return structuredClone(DEFAULTS); } }
export function saveSettings(s: Settings) { try { localStorage.setItem(KEY, JSON.stringify(s)); } catch { /* private mode: play on with defaults */ } }
export const keyName = (c: string | undefined) => !c ? '—' : c === 'Mouse0' ? 'LMB' : c === 'Mouse1' ? 'MMB' : c === 'Mouse2' ? 'RMB' : c.startsWith('Mouse') ? `M${Number(c.slice(5)) + 1}` : c.replace(/^Key|^Digit/, '').replace('ControlLeft', 'Ctrl').replace('ShiftLeft', 'Shift').replace('Arrow', '').replace('Left', ' L').replace('Right', ' R').trim() || c;
