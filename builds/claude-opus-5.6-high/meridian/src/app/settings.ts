import type { Quality } from '../render/stage';

export type ActionId = 'forward' | 'back' | 'left' | 'right' | 'sprint' | 'crouch' | 'jump' | 'interact' | 'vehicle' | 'reload' | 'throw' | 'gadget' | 'wheel' | 'map' | 'phone' | 'shoulder' | 'holster' | 'horn' | 'camera' | 'handbrake' | 'medkit' | 'waypoint' | 'radio' | 'slot1' | 'slot2' | 'slot3' | 'skip';
export const ACTIONS: Record<ActionId, { label: string; def: string; group: 'Movement' | 'Action' | 'Vehicle' | 'Interface' }> = {
  forward: { label: 'Forward / throttle', def: 'KeyW', group: 'Movement' }, back: { label: 'Back / brake, reverse', def: 'KeyS', group: 'Movement' }, left: { label: 'Left / steer left', def: 'KeyA', group: 'Movement' }, right: { label: 'Right / steer right', def: 'KeyD', group: 'Movement' },
  sprint: { label: 'Sprint', def: 'ShiftLeft', group: 'Movement' }, crouch: { label: 'Crouch / sneak', def: 'ControlLeft', group: 'Movement' }, jump: { label: 'Jump, vault, climb', def: 'Space', group: 'Movement' },
  interact: { label: 'Interact', def: 'KeyE', group: 'Action' }, vehicle: { label: 'Melee / exit vehicle', def: 'KeyF', group: 'Action' }, reload: { label: 'Reload / reset vehicle (hold)', def: 'KeyR', group: 'Action' }, throw: { label: 'Throw gadget', def: 'KeyG', group: 'Action' }, gadget: { label: 'Switch gadget', def: 'KeyQ', group: 'Action' }, holster: { label: 'Holster / horn', def: 'KeyH', group: 'Action' }, medkit: { label: 'Use medkit', def: 'KeyV', group: 'Action' }, slot1: { label: 'Baton', def: 'Digit1', group: 'Action' }, slot2: { label: 'Sidearm', def: 'Digit2', group: 'Action' }, slot3: { label: 'Long weapon', def: 'Digit3', group: 'Action' },
  handbrake: { label: 'Handbrake', def: 'Space', group: 'Vehicle' }, camera: { label: 'Camera distance', def: 'KeyC', group: 'Vehicle' }, horn: { label: 'Horn', def: 'KeyH', group: 'Vehicle' }, radio: { label: 'Radio station', def: 'KeyT', group: 'Vehicle' },
  shoulder: { label: 'Swap shoulder / look back', def: 'KeyX', group: 'Interface' }, wheel: { label: 'Inventory wheel (hold)', def: 'Tab', group: 'Interface' }, map: { label: 'Map', def: 'KeyM', group: 'Interface' }, phone: { label: 'Phone', def: 'KeyP', group: 'Interface' }, waypoint: { label: 'Clear waypoint', def: 'KeyN', group: 'Interface' }, skip: { label: 'Skip dialogue', def: 'Enter', group: 'Interface' },
};
export interface Settings {
  quality: Quality; scale: number; dynamicRes: boolean; fov: number; sens: number; aimSens: number; invertY: boolean; steerSens: number; recenter: boolean; camReturn: number; toggleAim: boolean; toggleCrouch: boolean; toggleSprint: boolean;
  traffic: number; peds: number; master: number; sfx: number; music: number; voice: number; ambience: number; station: number; streamer: boolean; subtitles: boolean; subSize: number; reducedMotion: boolean; reducedFlash: boolean; colorblind: 'off' | 'deutan' | 'tritan'; assist: boolean; easyLocks: boolean; aimAssist: boolean; gore: boolean; northUp: boolean; difficulty: number; uiScale: number; keys: Partial<Record<ActionId, string>>;
}
export const DEFAULTS: Settings = { quality: 'high', scale: 1, dynamicRes: true, fov: 85, sens: 1, aimSens: 0.7, invertY: false, steerSens: 1, recenter: false, camReturn: 1.4, toggleAim: false, toggleCrouch: true, toggleSprint: false, traffic: 1, peds: 1, master: 0.8, sfx: 0.9, music: 0.6, voice: 0.9, ambience: 0.7, station: 1, streamer: false, subtitles: true, subSize: 1, reducedMotion: false, reducedFlash: false, colorblind: 'off', assist: true, easyLocks: false, aimAssist: false, gore: false, northUp: false, difficulty: 1, uiScale: 1, keys: {} };
/** Settings are untrusted once they have been on disk: unknown keys are dropped, wrong types fall back. */
export function sanitize(raw: unknown): Settings {
  const o: Settings = { ...DEFAULTS, keys: {} }; if (!raw || typeof raw !== 'object') return o; const r = raw as Record<string, unknown>, w = o as unknown as Record<string, unknown>;
  for (const k of Object.keys(DEFAULTS)) { const d = (DEFAULTS as unknown as Record<string, unknown>)[k], v = r[k]; if (k === 'keys') continue; if (typeof v !== typeof d || (typeof v === 'number' && !Number.isFinite(v))) continue; w[k] = v; }
  if (!['low', 'medium', 'high', 'ultra'].includes(o.quality)) o.quality = 'high'; if (!['off', 'deutan', 'tritan'].includes(o.colorblind)) o.colorblind = 'off'; o.fov = Math.min(100, Math.max(75, o.fov)); o.scale = Math.min(1, Math.max(0.5, o.scale));
  for (const k of ['master', 'sfx', 'music', 'voice', 'ambience'] as const) o[k] = Math.min(1, Math.max(0, o[k])); o.traffic = Math.min(1.5, Math.max(0, o.traffic)); o.peds = Math.min(1.5, Math.max(0, o.peds));
  if (r['keys'] && typeof r['keys'] === 'object') for (const [k, v] of Object.entries(r['keys'] as object)) if (k in ACTIONS && typeof v === 'string' && v.length < 24) o.keys[k as ActionId] = v; return o;
}
export const keyOf = (s: Settings, a: ActionId): string => s.keys[a] ?? ACTIONS[a].def;
export const keyName = (c: string): string => c.replace(/^Key|^Digit/, '').replace('ControlLeft', 'Ctrl').replace('ShiftLeft', 'Shift').replace('Escape', 'Esc').replace(/^Arrow/, '').replace('Mouse0', 'Left mouse').replace('Mouse2', 'Right mouse');
/** Two actions may share a key only when they can never be live together. */
export function conflicts(s: Settings, a: ActionId, code: string): ActionId[] {
  const ok = new Set(['jump|handbrake', 'handbrake|jump', 'holster|horn', 'horn|holster']); return (Object.keys(ACTIONS) as ActionId[]).filter((b) => b !== a && keyOf(s, b) === code && !ok.has(`${a}|${b}`));
}
