import { useSyncExternalStore } from 'react';
import type { MatchResult, RosterRow, SelfState, Snapshot } from '../protocol/types';
import { loadSettings, saveSettings, type Settings } from '../client/settings';

export interface UiState {
  screen: 'loading' | 'menu' | 'game' | 'error'; loadP: number; loadLabel: string; error: string;
  overlay: '' | 'buy' | 'pause'; score: boolean; practice: boolean; pauseTab: string;
  round: Snapshot['round'] | null; self: SelfState | null; team: Snapshot['team']; roster: RosterRow[]; myId: number; result: MatchResult | null; settings: Settings;
}
type L = () => void;
let state: UiState = { screen: 'loading', loadP: 0, loadLabel: 'Starting', error: '', overlay: '', score: false, practice: false, pauseTab: '', round: null, self: null, team: 'attack', roster: [], myId: 0, result: null, settings: loadSettings() };
const subs = new Set<L>();
export const getUi = () => state;
export function setUi(p: Partial<UiState>) { let ch = false; for (const k in p) if (state[k as keyof UiState] !== p[k as keyof UiState]) { ch = true; break; } if (!ch) return; state = { ...state, ...p }; for (const f of subs) f(); }
export const useUi = () => useSyncExternalStore((f) => { subs.add(f); return () => subs.delete(f); }, () => state);
let onSettings: (s: Settings) => void = () => {};
export const bindSettings = (f: (s: Settings) => void) => { onSettings = f; };
export function patchSettings(p: Partial<Settings>) { const s = { ...state.settings, ...p }; saveSettings(s); setUi({ settings: s }); onSettings(s); }

const HK = 'last-protocol.history.v1';
export function loadHistory(): MatchResult[] { try { return JSON.parse(localStorage.getItem(HK) ?? '[]'); } catch { return []; } }
/** Results are keyed by match id, so storing the same result twice is harmless. */
export function storeResult(r: MatchResult) { const h = loadHistory().filter((x) => x.id !== r.id); h.unshift(r); try { localStorage.setItem(HK, JSON.stringify(h.slice(0, 20))); } catch { /* storage unavailable */ } }
