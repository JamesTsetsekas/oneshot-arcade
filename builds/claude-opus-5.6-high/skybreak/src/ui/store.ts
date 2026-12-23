import { useSyncExternalStore } from 'react';
import type { MatchMode, MatchResult } from '../shared/protocol';

export type Overlay = null | 'pause' | 'inventory' | 'map' | 'results' | 'settings';
export interface UiState {
  screen: 'loading' | 'error' | 'menu' | 'match'; load: { f: number; label: string }; error: { title: string; body: string; reload: boolean } | null;
  overlay: Overlay; tab: 'play' | 'appearance' | 'career' | 'settings' | 'credits'; needClick: boolean; mode: MatchMode; result: MatchResult | null; xpGain: number; finished: boolean; spectate: string | null; rev: number; notice: string | null;
}
let state: UiState = { screen: 'loading', load: { f: 0, label: 'Waking the wind' }, error: null, overlay: null, tab: 'play', needClick: false, mode: 'solo', result: null, xpGain: 0, finished: false, spectate: null, rev: 0, notice: null };
const subs = new Set<() => void>();
export const ui = (): UiState => state;
export function setUi(p: Partial<UiState>): void { let diff = false; for (const k of Object.keys(p) as (keyof UiState)[]) if (state[k] !== p[k]) diff = true; if (!diff) return; state = { ...state, ...p }; for (const f of subs) f(); }
export const bump = (): void => setUi({ rev: state.rev + 1 });
export const useUi = (): UiState => useSyncExternalStore((f) => { subs.add(f); return () => subs.delete(f); }, () => state);
