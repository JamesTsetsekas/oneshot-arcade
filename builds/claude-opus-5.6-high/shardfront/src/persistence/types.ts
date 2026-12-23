import type { Difficulty } from '../ai/brain';
import type { FactionId } from '../faction-data';
import type { Replay } from '../host/match';
import { defaultBindings, normalizeBindings, type Bindings } from '../input-camera/bindings';
import type { MatchSummary } from '../network-protocol/snapshot';

export type PresetId = 'low' | 'medium' | 'high';
export type PaletteId = 'default' | 'deutan' | 'tritan' | 'contrast';

export interface Settings {
  preset: PresetId;
  /** lower the preset by itself when a match runs slowly; ends once the player picks a preset */
  autoQuality: boolean;
  renderScale: number;
  shadows: boolean;
  bloom: boolean;
  aa: boolean;
  effects: number;
  reducedMotion: boolean;
  master: number;
  music: number;
  sfx: number;
  voice: number;
  ui: number;
  edgeScroll: boolean;
  wasd: 'idle' | 'always';
  scrollSpeed: number;
  zoomSpeed: number;
  rotate: boolean;
  palette: PaletteId;
  uiScale: number;
  captions: boolean;
  alerts: { attack: boolean; economy: boolean; production: boolean };
  healthBars: 'smart' | 'always';
  bindings: Bindings;
}

export const defaultSettings = (): Settings => ({
  preset: 'medium', autoQuality: true, renderScale: 1, shadows: true, bloom: true, aa: true, effects: 1, reducedMotion: false,
  master: 0.8, music: 0.55, sfx: 0.85, voice: 0.7, ui: 0.7,
  edgeScroll: false, wasd: 'idle', scrollSpeed: 1, zoomSpeed: 1, rotate: false,
  palette: 'default', uiScale: 1, captions: false, alerts: { attack: true, economy: true, production: true }, healthBars: 'smart',
  bindings: defaultBindings(),
});

export const PALETTES: Record<PaletteId, { name: string; me: string; foe: string }> = {
  default: { name: 'Azure / Vermilion', me: '#2f9bff', foe: '#ff4a36' },
  deutan: { name: 'Blue / Amber (red-green safe)', me: '#3d8bff', foe: '#ffae1a' },
  tritan: { name: 'Teal / Magenta (blue-yellow safe)', me: '#17c3b2', foe: '#ff3f7f' },
  contrast: { name: 'White / Orange (high contrast)', me: '#f2f6ff', foe: '#ff7a00' },
};

const num = (v: unknown, lo: number, hi: number, d: number) => (typeof v === 'number' && Number.isFinite(v) ? Math.min(hi, Math.max(lo, v)) : d);
const bool = (v: unknown, d: boolean) => (typeof v === 'boolean' ? v : d);
const pick = <T extends string>(v: unknown, list: readonly T[], d: T): T => (list.includes(v as T) ? (v as T) : d);

/** Accepts anything and returns valid settings, so an old or damaged save can never break boot. */
export function normalizeSettings(raw: unknown): Settings {
  const d = defaultSettings();
  if (typeof raw !== 'object' || raw === null) return d;
  const r = raw as Record<string, unknown>;
  const al = (typeof r.alerts === 'object' && r.alerts !== null ? r.alerts : {}) as Record<string, unknown>;
  return {
    preset: pick(r.preset, ['low', 'medium', 'high'], d.preset),
    autoQuality: bool(r.autoQuality, true),
    renderScale: num(r.renderScale, 0.5, 1.5, 1),
    shadows: bool(r.shadows, true), bloom: bool(r.bloom, true), aa: bool(r.aa, true), effects: num(r.effects, 0.2, 1, 1), reducedMotion: bool(r.reducedMotion, false),
    master: num(r.master, 0, 1, d.master), music: num(r.music, 0, 1, d.music), sfx: num(r.sfx, 0, 1, d.sfx), voice: num(r.voice, 0, 1, d.voice), ui: num(r.ui, 0, 1, d.ui),
    edgeScroll: bool(r.edgeScroll, false), wasd: pick(r.wasd, ['idle', 'always'], 'idle'), scrollSpeed: num(r.scrollSpeed, 0.4, 2.5, 1), zoomSpeed: num(r.zoomSpeed, 0.4, 2.5, 1), rotate: bool(r.rotate, false),
    palette: pick(r.palette, Object.keys(PALETTES) as PaletteId[], 'default'), uiScale: num(r.uiScale, 0.8, 1.3, 1), captions: bool(r.captions, false),
    alerts: { attack: bool(al.attack, true), economy: bool(al.economy, true), production: bool(al.production, true) },
    healthBars: pick(r.healthBars, ['smart', 'always'], 'smart'),
    bindings: normalizeBindings(r.bindings),
  };
}

export interface MatchRecord {
  id: string;
  /** epoch ms */
  at: number;
  mode: 'skirmish' | 'tutorial';
  me: FactionId;
  foe: FactionId;
  difficulty: Difficulty;
  won: boolean;
  ticks: number;
  /** whether a replay blob is stored under the same id */
  replay: boolean;
}
export interface StoredReplay { id: string; record: MatchRecord; replay: Replay; summary: MatchSummary }

export interface Profile {
  tutorialDone: boolean;
  tutorialStep: number;
  xp: Record<FactionId, number>;
  banner: string;
  badges: string[];
}
export const defaultProfile = (): Profile => ({ tutorialDone: false, tutorialStep: 0, xp: { helix: 0, chorus: 0 }, banner: 'basalt', badges: [] });

export function normalizeProfile(raw: unknown): Profile {
  const d = defaultProfile();
  if (typeof raw !== 'object' || raw === null) return d;
  const r = raw as Record<string, unknown>;
  const xp = (typeof r.xp === 'object' && r.xp !== null ? r.xp : {}) as Record<string, unknown>;
  return {
    tutorialDone: bool(r.tutorialDone, false), tutorialStep: num(r.tutorialStep, 0, 99, 0),
    xp: { helix: num(xp.helix, 0, 1e7, 0), chorus: num(xp.chorus, 0, 1e7, 0) },
    banner: typeof r.banner === 'string' && BANNERS.some((b) => b.id === r.banner) ? r.banner : 'basalt',
    badges: Array.isArray(r.badges) ? r.badges.filter((b): b is string => typeof b === 'string').slice(0, 40) : [],
  };
}

/** Cosmetic only: a colored banner next to the commander record. Unlocked by mastery level. */
export const BANNERS: { id: string; name: string; colors: [string, string]; faction: FactionId | null; level: number }[] = [
  { id: 'basalt', name: 'Basalt', colors: ['#33414d', '#6f8796'], faction: null, level: 0 },
  { id: 'ravine', name: 'Ravine Teal', colors: ['#0f5e60', '#4be0cf'], faction: null, level: 2 },
  { id: 'lamplight', name: 'Lamplight', colors: ['#5c3b12', '#ffc05e'], faction: 'helix', level: 2 },
  { id: 'arcwhite', name: 'Arc White', colors: ['#58707f', '#f2fbff'], faction: 'helix', level: 4 },
  { id: 'membrane', name: 'Membrane', colors: ['#3b1d5e', '#c48bff'], faction: 'chorus', level: 2 },
  { id: 'canopy', name: 'Canopy', colors: ['#1f4a22', '#a7e05a'], faction: 'chorus', level: 4 },
];
export const levelOf = (xp: number): number => 1 + Math.floor(Math.sqrt(xp / 120));
export const xpForLevel = (l: number): number => (l - 1) * (l - 1) * 120;
export function bannerUnlocked(p: Profile, id: string): boolean {
  const b = BANNERS.find((q) => q.id === id);
  if (!b) return false;
  return b.faction ? levelOf(p.xp[b.faction]) >= b.level : Math.max(levelOf(p.xp.helix), levelOf(p.xp.chorus)) >= b.level;
}
