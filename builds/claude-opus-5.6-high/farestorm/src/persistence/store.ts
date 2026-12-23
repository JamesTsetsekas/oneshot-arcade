/** IndexedDB save with versioned migrations; falls back to memory if storage is unavailable or corrupt. */
import type { Medal } from "../session/modes";
import type { TaxiId } from "../vehicle/taxis";
import type { Action } from "../ui/controls";

export const SAVE_VERSION = 2;
export interface Settings {
  quality: "auto" | "low" | "medium" | "high"; traffic: number; crowd: number; fov: number; shake: number; sensitivity: number; smoothing: number; deadzone: number; vibration: boolean; easyDrift: boolean;
  master: number; music: number; sfx: number; voice: number; subtitles: boolean; colorblind: boolean; reducedMotion: boolean; photosafe: boolean; directArrow: boolean; hudScale: number; keys: Partial<Record<Action, string[]>>;
}
export interface ScoreRow { score: number; rank: string; deliveries: number; taxi: TaxiId; date: string; assisted: boolean }
/** Ghost: rules version, taxi, and x/y/z/yaw/pitch samples at 10 Hz, quantised to integers. */
export interface Ghost { v: number; taxi: TaxiId; time: number; data: number[] }
export interface Save {
  version: number; settings: Settings; best: Record<string, ScoreRow[]>; trials: Record<string, { time: number; medal: Medal }>; ghosts: Record<string, Ghost>; shortcuts: string[]; lessons: string[]; taxi: TaxiId; paint: string; shifts: number; totalFares: number;
}
export const defaultSettings = (): Settings => ({ quality: "auto", traffic: 1, crowd: 1, fov: 1, shake: 1, sensitivity: 1, smoothing: 0.35, deadzone: 0.12, vibration: true, easyDrift: false, master: 0.8, music: 0.55, sfx: 0.85, voice: 0.8, subtitles: true, colorblind: false, reducedMotion: typeof matchMedia !== "undefined" && matchMedia("(prefers-reduced-motion: reduce)").matches, photosafe: false, directArrow: false, hudScale: 1, keys: {} });
export const defaultSave = (): Save => ({ version: SAVE_VERSION, settings: defaultSettings(), best: {}, trials: {}, ghosts: {}, shortcuts: [], lessons: [], taxi: "breaker", paint: "coral", shifts: 0, totalFares: 0 });

/** Bring any stored blob up to the current shape. Unknown or damaged data yields defaults, never a crash. */
export function migrate(raw: unknown): { save: Save; recovered: boolean } {
  const d = defaultSave(); if (raw === undefined || raw === null) return { save: d, recovered: false }; if (typeof raw !== "object") return { save: d, recovered: true };
  const r = raw as Partial<Save> & { version?: number; bestScores?: Record<string, ScoreRow[]> }; if (typeof r.version !== "number" || r.version > SAVE_VERSION) return { save: d, recovered: true };
  if (r.version < 2) { r.best = r.bestScores ?? r.best ?? {}; } // v1 kept scores under another key
  const obj = <T extends object>(v: unknown, f: T): T => (v && typeof v === "object" && !Array.isArray(v) ? (v as T) : f), arr = (v: unknown): string[] => (Array.isArray(v) ? v.filter((q): q is string => typeof q === "string") : []);
  const ghosts: Record<string, Ghost> = {}; for (const [k, g] of Object.entries(obj(r.ghosts, {} as Record<string, Ghost>))) if (g && g.v === 1 && Array.isArray(g.data) && g.data.length % 5 === 0 && g.data.length < 60000) ghosts[k] = g;
  return { save: { ...d, version: SAVE_VERSION, settings: { ...d.settings, ...obj(r.settings, d.settings) }, best: obj(r.best, {}), trials: obj(r.trials, {}), ghosts, shortcuts: arr(r.shortcuts), lessons: arr(r.lessons), taxi: r.taxi && ["gull", "breaker", "tempest"].includes(r.taxi) ? r.taxi : d.taxi, paint: typeof r.paint === "string" ? r.paint : d.paint, shifts: Number(r.shifts) || 0, totalFares: Number(r.totalFares) || 0 }, recovered: false };
}
export function addScore(s: Save, key: string, row: ScoreRow): number { const l = [...(s.best[key] ?? []), row].sort((a, b) => b.score - a.score).slice(0, 10); s.best[key] = l; return l.indexOf(row) + 1; }

const DB = "farestorm", STORE = "save";
export class Store {
  data: Save = defaultSave(); recovered = false; volatile = false; private db: IDBDatabase | null = null; private timer: ReturnType<typeof setTimeout> | null = null;
  async load(): Promise<void> {
    try {
      this.db = await new Promise<IDBDatabase>((ok, no) => { const r = indexedDB.open(DB, 1); r.onupgradeneeded = () => { if (!r.result.objectStoreNames.contains(STORE)) r.result.createObjectStore(STORE); }; r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error); r.onblocked = () => no(new Error("blocked")); setTimeout(() => no(new Error("timeout")), 3000); });
      const raw = await new Promise<unknown>((ok, no) => { const q = this.db!.transaction(STORE).objectStore(STORE).get("main"); q.onsuccess = () => ok(q.result); q.onerror = () => no(q.error); }); const m = migrate(raw); this.data = m.save; this.recovered = m.recovered;
    } catch { this.volatile = true; }
  }
  /** Debounced write. */
  touch(): void { if (this.timer) clearTimeout(this.timer); this.timer = setTimeout(() => this.flush(), 250); }
  flush(): void { if (!this.db) return; try { this.db.transaction(STORE, "readwrite").objectStore(STORE).put(JSON.parse(JSON.stringify(this.data)), "main"); } catch { this.volatile = true; } }
}
