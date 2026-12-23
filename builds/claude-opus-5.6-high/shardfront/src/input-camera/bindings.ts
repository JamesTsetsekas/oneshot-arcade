/** Rebindable actions. Codes are physical keys (KeyboardEvent.code), so layouts do not shift them. */
export interface ActionDef { id: string; label: string; group: string; keys: [string, string] }

export const ACTIONS: ActionDef[] = [
  { id: 'panUp', label: 'Pan up', group: 'Camera', keys: ['KeyW', 'ArrowUp'] },
  { id: 'panLeft', label: 'Pan left', group: 'Camera', keys: ['KeyA', 'ArrowLeft'] },
  { id: 'panDown', label: 'Pan down', group: 'Camera', keys: ['KeyS', 'ArrowDown'] },
  { id: 'panRight', label: 'Pan right', group: 'Camera', keys: ['KeyD', 'ArrowRight'] },
  { id: 'rotLeft', label: 'Rotate left (if enabled)', group: 'Camera', keys: ['KeyQ', ''] },
  { id: 'rotRight', label: 'Rotate right (if enabled)', group: 'Camera', keys: ['KeyE', ''] },
  { id: 'alert', label: 'Jump to latest alert', group: 'Camera', keys: ['Space', ''] },
  { id: 'home', label: 'Jump to start base', group: 'Camera', keys: ['Home', 'Backspace'] },
  { id: 'focus', label: 'Focus selection', group: 'Camera', keys: ['KeyF', ''] },
  { id: 'amove', label: 'Attack-move', group: 'Orders', keys: ['KeyA', 'KeyT'] },
  { id: 'stop', label: 'Stop', group: 'Orders', keys: ['KeyS', ''] },
  { id: 'hold', label: 'Hold position', group: 'Orders', keys: ['KeyH', ''] },
  { id: 'patrol', label: 'Patrol', group: 'Orders', keys: ['KeyP', ''] },
  { id: 'guard', label: 'Guard / follow', group: 'Orders', keys: ['KeyG', ''] },
  { id: 'build', label: 'Construction palette', group: 'Orders', keys: ['KeyB', ''] },
  { id: 'rally', label: 'Set rally point', group: 'Orders', keys: ['KeyR', ''] },
  { id: 'return', label: 'Return cargo', group: 'Orders', keys: ['KeyC', ''] },
  { id: 'repair', label: 'Repair', group: 'Orders', keys: ['KeyV', ''] },
  { id: 'slot1', label: 'Card slot 1', group: 'Command card', keys: ['KeyQ', 'KeyY'] },
  { id: 'slot2', label: 'Card slot 2', group: 'Command card', keys: ['KeyW', 'KeyU'] },
  { id: 'slot3', label: 'Card slot 3', group: 'Command card', keys: ['KeyE', 'KeyI'] },
  { id: 'slot4', label: 'Card slot 4', group: 'Command card', keys: ['KeyR', 'KeyO'] },
  { id: 'slot5', label: 'Card slot 5', group: 'Command card', keys: ['KeyA', 'KeyJ'] },
  { id: 'slot6', label: 'Card slot 6', group: 'Command card', keys: ['KeyS', 'KeyK'] },
  { id: 'slot7', label: 'Card slot 7', group: 'Command card', keys: ['KeyD', 'KeyL'] },
  { id: 'slot8', label: 'Card slot 8', group: 'Command card', keys: ['KeyZ', ''] },
  { id: 'subtypeNext', label: 'Next unit type (Shift: previous)', group: 'Selection', keys: ['Tab', ''] },
  { id: 'idle', label: 'Next idle worker', group: 'Selection', keys: ['Period', 'F1'] },
  { id: 'army', label: 'Select all army units', group: 'Selection', keys: ['Comma', 'F2'] },
  { id: 'cancel', label: 'Cancel / pause', group: 'System', keys: ['Escape', ''] },
  { id: 'menu', label: 'Game menu', group: 'System', keys: ['F10', ''] },
  { id: 'fullscreen', label: 'Fullscreen', group: 'System', keys: ['F11', ''] },
];
export type ActionId = string;
export type Bindings = Record<ActionId, [string, string]>;

export const defaultBindings = (): Bindings => Object.fromEntries(ACTIONS.map((a) => [a.id, [...a.keys] as [string, string]]));

/** Merges stored bindings over defaults and drops anything malformed. */
export function normalizeBindings(raw: unknown): Bindings {
  const out = defaultBindings();
  if (typeof raw !== 'object' || raw === null) return out;
  for (const a of ACTIONS) {
    const v = (raw as Record<string, unknown>)[a.id];
    if (Array.isArray(v) && v.length === 2 && v.every((k) => typeof k === 'string' && k.length < 24)) out[a.id] = [v[0], v[1]];
  }
  return out;
}

export const bound = (b: Bindings, action: ActionId, code: string): boolean => !!code && !!b[action] && (b[action][0] === code || b[action][1] === code);

const NAMES: Record<string, string> = {
  ArrowUp: '↑', ArrowDown: '↓', ArrowLeft: '←', ArrowRight: '→', Escape: 'Esc', Space: 'Space', Period: '.', Comma: ',', Backquote: '`', Semicolon: ';',
  Slash: '/', Minus: '-', Equal: '=', BracketLeft: '[', BracketRight: ']', Quote: "'", Backslash: '\\', Backspace: 'Bksp', Enter: 'Enter',
};
export function keyLabel(code: string): string {
  if (!code) return '';
  if (code.startsWith('Key')) return code.slice(3);
  if (code.startsWith('Digit')) return code.slice(5);
  if (code.startsWith('Numpad')) return `Num ${code.slice(6)}`;
  return NAMES[code] ?? code;
}

/**
 * Actions that may share a key because they are never live at the same time: the camera pans with
 * WASD only while nothing is selected, and card slots replace unit orders on structures.
 */
const CONTEXT: Record<string, string> = { Camera: 'camera', Orders: 'orders', 'Command card': 'card', Selection: 'any', System: 'any' };
export function conflicts(b: Bindings, action: ActionId, code: string): string[] {
  if (!code) return [];
  const me = ACTIONS.find((a) => a.id === action)!;
  const ctx = CONTEXT[me.group];
  return ACTIONS.filter((a) => a.id !== action && bound(b, a.id, code) && (CONTEXT[a.group] === ctx || ctx === 'any' || CONTEXT[a.group] === 'any')).map((a) => a.label);
}
