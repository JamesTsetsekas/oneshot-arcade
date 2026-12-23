import type { HeroId, TalentId } from '../content/heroes';
import type { BotLevel, MatchResult, Route } from '../protocol/types';
import type { AudioPrefs } from './audio/audio';

export type CastMode = 'quick' | 'indicator' | 'normal';
export type CastKey = 'Q' | 'W' | 'E' | 'R' | 'D' | 'F' | 'ward';
export const ACTIONS = {
  Q: ['Ability Q', 'KeyQ'], W: ['Ability W', 'KeyW'], E: ['Ability E', 'KeyE'], R: ['Ultimate R', 'KeyR'], D: ['Talent 1', 'KeyD'], F: ['Talent 2', 'KeyF'],
  item1: ['Item 1', 'Digit1'], item2: ['Item 2', 'Digit2'], item3: ['Item 3', 'Digit3'], item4: ['Item 4 / ward if empty', 'Digit4'], item5: ['Item 5', 'Digit5'], item6: ['Item 6', 'Digit6'],
  ward: ['Place ward', 'KeyT'], recall: ['Recall', 'KeyB'], shop: ['Shop', 'KeyP'], amove: ['Attack-move', 'KeyA'], stop: ['Stop', 'KeyS'], hold: ['Hold position', 'KeyH'],
  center: ['Follow hero (hold)', 'Space'], center2: ['Centre on hero', 'F1'], lock: ['Camera lock', 'KeyY'], score: ['Scoreboard (hold)', 'Tab'], stats: ['Advanced stats', 'KeyC'], map: ['Expanded map', 'KeyM'], ping: ['Ping wheel (hold)', 'KeyG'], chat: ['Team chat', 'Enter'], ranges: ['Show ranges (hold)', 'AltLeft'],
  camUp: ['Camera up', 'ArrowUp'], camDown: ['Camera down', 'ArrowDown'], camLeft: ['Camera left', 'ArrowLeft'], camRight: ['Camera right', 'ArrowRight'],
} as const satisfies Record<string, readonly [string, string]>;
export type Action = keyof typeof ACTIONS;
export interface Settings {
  v: 1; name: string; quality: 0 | 1 | 2; uiScale: 100 | 125 | 150; shake: number; colorblind: boolean; damageNumbers: boolean; captions: boolean; edgeScroll: boolean; cameraLock: boolean; panSpeed: number; autoAttack: boolean; hints: boolean; chat: boolean; pings: boolean; showFps: boolean;
  cast: Record<CastKey, CastMode>; keys: Record<Action, string>; audio: AudioPrefs;
  last: { hero: HeroId; route: Route; talents: [TalentId, TalentId]; bot: BotLevel }; tutorialDone: boolean;
}
export const DEFAULTS: Settings = {
  v: 1, name: 'Warden', quality: 1, uiScale: 100, shake: 0.7, colorblind: false, damageNumbers: true, captions: true, edgeScroll: true, cameraLock: true, panSpeed: 1, autoAttack: true, hints: true, chat: true, pings: true, showFps: false,
  cast: { Q: 'indicator', W: 'indicator', E: 'indicator', R: 'indicator', D: 'quick', F: 'quick', ward: 'indicator' }, keys: Object.fromEntries(Object.entries(ACTIONS).map(([k, v]) => [k, v[1]])) as Record<Action, string>,
  audio: { master: 0.8, music: 0.5, sfx: 0.8, muted: false }, last: { hero: 'suri', route: 'lower', talents: ['fold', 'mend'], bot: 'steady' }, tutorialDone: false,
};
export interface HistoryEntry { id: string; at: number; mode: string; win: boolean; hero: HeroId; bot: BotLevel; result: MatchResult }
export interface Profile { v: 1; xp: number; mastery: Record<string, number>; games: number; wins: number }
const KEY = 'crownfall.'; export let storageWarning = '';
/** Merge stored values over defaults, ignoring anything with the wrong type, so a corrupt save cannot break boot. */
export function merge<T>(def: T, raw: unknown): T {
  if (def === null || typeof def !== 'object' || Array.isArray(def)) return (typeof raw === typeof def && Array.isArray(raw) === Array.isArray(def) ? raw : def) as T;
  const out: Record<string, unknown> = { ...(def as Record<string, unknown>) }; if (raw && typeof raw === 'object') for (const k of Object.keys(out)) if (k in raw) out[k] = merge(out[k], (raw as Record<string, unknown>)[k]); return out as T;
}
function read<T>(k: string, def: T, fix: (raw: unknown) => T): T { let s: string | null = null; try { s = localStorage.getItem(KEY + k); } catch { return def; } if (!s) return def; try { return fix(JSON.parse(s)); } catch { storageWarning = 'Some saved data was unreadable. It was backed up and reset to defaults.'; try { localStorage.setItem(KEY + k + '.corrupt', s); localStorage.removeItem(KEY + k); } catch { /* storage unavailable */ } return def; } }
const write = (k: string, v: unknown) => { try { localStorage.setItem(KEY + k, JSON.stringify(v)); } catch { /* private mode or full: play on without saving */ } };
export const loadSettings = (): Settings => { const s = read('settings', DEFAULTS, (r) => merge(DEFAULTS, r)); if (![100, 125, 150].includes(s.uiScale)) s.uiScale = 100; if (![0, 1, 2].includes(s.quality)) s.quality = 1; return s; };
export const saveSettings = (s: Settings) => write('settings', s);
export const loadHistory = (): HistoryEntry[] => read<HistoryEntry[]>('history', [], (r) => (Array.isArray(r) ? r.filter((e) => e && typeof e === 'object' && e.result && Array.isArray(e.result.heroes)) : []));
export const loadProfile = (): Profile => read<Profile>('profile', { v: 1, xp: 0, mastery: {}, games: 0, wins: 0 }, (r) => { const p = merge({ v: 1 as const, xp: 0, games: 0, wins: 0 }, r); const m = (r as Profile)?.mastery; return { ...p, mastery: m && typeof m === 'object' ? Object.fromEntries(Object.entries(m).filter(([, v]) => typeof v === 'number')) : {} }; });
/** Cosmetic progression only. Nothing here changes a match. */
export function recordMatch(result: MatchResult, hero: HeroId, bot: BotLevel): { gained: number; profile: Profile } {
  const me = result.heroes[0], win = result.winner === 0, p = loadProfile(), gained = Math.round(result.duration / 6 + (win ? 90 : 40) + me.participation * 60); p.xp += gained; p.mastery[hero] = (p.mastery[hero] ?? 0) + gained; p.games++; if (win) p.wins++; write('profile', p);
  const h = loadHistory(); h.unshift({ id: `${Date.now().toString(36)}`, at: Date.now(), mode: result.mode, win, hero, bot, result }); write('history', h.slice(0, 30)); return { gained, profile: p };
}
export const resetData = () => { for (const k of ['settings', 'history', 'profile']) try { localStorage.removeItem(KEY + k); } catch { /* ignore */ } };
export const levelOf = (xp: number, step = 300) => { let l = 1, need = step; while (xp >= need) { xp -= need; l++; need = Math.round(need * 1.18); } return { level: l, into: xp, need }; };
export const MASTERY_TITLES = ['Newcomer', 'Apprentice', 'Adept', 'Expert', 'Master', 'Paragon'];
export function keyLabel(code: string): string { return code.replace(/^Key|^Digit/, '').replace(/^Arrow/, '').replace('AltLeft', 'Alt').replace('ControlLeft', 'Ctrl').replace('ShiftLeft', 'Shift').replace('Backquote', '`'); }
