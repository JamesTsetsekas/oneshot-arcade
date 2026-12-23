export type Quality = 'low' | 'medium' | 'high' | 'ultra';
export type Bind = 'skill0' | 'skill1' | 'skill2' | 'skill3' | 'potion0' | 'potion1' | 'potion2' | 'potion3' | 'stand' | 'labels' | 'compare' | 'evade' | 'automap' | 'map' | 'inventory' | 'skills' | 'character' | 'quests' | 'interact' | 'gate' | 'menu';
export const BIND_LABEL: Record<Bind, string> = { skill0: 'Skill 1', skill1: 'Skill 2', skill2: 'Skill 3', skill3: 'Skill 4 / Ultimate', potion0: 'Potion 1', potion1: 'Potion 2', potion2: 'Potion 3', potion3: 'Potion 4', stand: 'Stand still (hold)', labels: 'Show labels (hold)', compare: 'Compare gear (hold)', evade: 'Evade', automap: 'Automap overlay', map: 'Zone map', inventory: 'Inventory', skills: 'Skills', character: 'Character', quests: 'Quests', interact: 'Interact', gate: 'Town gate', menu: 'Close / Menu' };
export const DEFAULT_BINDS: Record<Bind, string> = { skill0: 'KeyQ', skill1: 'KeyW', skill2: 'KeyE', skill3: 'KeyR', potion0: 'Digit1', potion1: 'Digit2', potion2: 'Digit3', potion3: 'Digit4', stand: 'ShiftLeft', labels: 'AltLeft', compare: 'ControlLeft', evade: 'Space', automap: 'Tab', map: 'KeyM', inventory: 'KeyI', skills: 'KeyK', character: 'KeyC', quests: 'KeyJ', interact: 'KeyF', gate: 'KeyT', menu: 'Escape' };
export const LEFT_BINDS: Record<Bind, string> = { ...DEFAULT_BINDS, skill0: 'KeyU', skill1: 'KeyI', skill2: 'KeyO', skill3: 'KeyP', potion0: 'Digit7', potion1: 'Digit8', potion2: 'Digit9', potion3: 'Digit0', stand: 'ShiftRight', labels: 'AltRight', compare: 'ControlRight', inventory: 'KeyL', skills: 'KeyK', character: 'KeyJ', quests: 'KeyH', interact: 'KeyY', gate: 'KeyG', map: 'KeyM', automap: 'KeyN' };
export interface Settings {
  quality: Quality; dynamicRes: boolean; shadows: boolean; particles: number; gore: boolean; shake: number; damageNumbers: 'all' | 'crits' | 'off'; labels: 'hold' | 'always'; uiScale: number;
  binds: Record<Bind, string>; swapMouse: boolean; holdGround: boolean;
  master: number; music: number; sfx: number; ambience: number; ui: number;
  subtitles: boolean; flashes: boolean; reducedMotion: boolean; colorblind: boolean; healthBars: 'hurt' | 'always'; showFps: boolean; textLarge: boolean;
}
export const defaultSettings = (): Settings => ({ quality: 'high', dynamicRes: true, shadows: true, particles: 1, gore: true, shake: 0.8, damageNumbers: 'all', labels: 'always', uiScale: 1, binds: { ...DEFAULT_BINDS }, swapMouse: false, holdGround: false, master: 0.8, music: 0.55, sfx: 0.85, ambience: 0.6, ui: 0.7, subtitles: true, flashes: true, reducedMotion: false, colorblind: false, healthBars: 'hurt', showFps: false, textLarge: false });
/** Accept anything stored earlier, keep only what still makes sense. */
export function cleanSettings(raw: unknown): Settings {
  const d = defaultSettings(); if (!raw || typeof raw !== 'object') return d; const r = raw as Record<string, unknown>, out = d as unknown as Record<string, unknown>;
  for (const k of Object.keys(d)) { if (k === 'binds') continue; if (typeof r[k] === typeof out[k]) out[k] = r[k]; }
  for (const k of ['master', 'music', 'sfx', 'ambience', 'ui', 'particles', 'shake'] as const) d[k] = Math.min(1, Math.max(0, Number.isFinite(d[k]) ? d[k] : 1)); d.uiScale = Math.min(1.3, Math.max(0.8, Number.isFinite(d.uiScale) ? d.uiScale : 1));
  if (!['low', 'medium', 'high', 'ultra'].includes(d.quality)) d.quality = 'high'; if (!['all', 'crits', 'off'].includes(d.damageNumbers)) d.damageNumbers = 'all'; if (!['hold', 'always'].includes(d.labels)) d.labels = 'always'; if (!['hurt', 'always'].includes(d.healthBars)) d.healthBars = 'hurt';
  const b = r.binds as Record<string, unknown> | undefined; if (b && typeof b === 'object') for (const k of Object.keys(DEFAULT_BINDS) as Bind[]) if (typeof b[k] === 'string') d.binds[k] = b[k] as string; return d;
}
export const keyLabel = (code: string) => code.replace(/^Key|^Digit/, '').replace('ShiftLeft', 'Shift').replace('ShiftRight', 'R-Shift').replace('AltLeft', 'Alt').replace('AltRight', 'R-Alt').replace('ControlLeft', 'Ctrl').replace('ControlRight', 'R-Ctrl').replace('Escape', 'Esc').replace('Arrow', '').replace(/^Mouse/, 'Mouse ');
