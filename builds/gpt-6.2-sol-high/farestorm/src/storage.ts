export type Saved = {
  best: number;
  taxiId: number;
  driver: number;
  traffic: number;
  mute: boolean;
  reduced: boolean;
  discoveries: string[];
};
const key = 'farestorm.local.v1';
const defaults: Saved = {
  best: 0, taxiId: 1, driver: 0, traffic: 35, mute: false,
  reduced: matchMedia('(prefers-reduced-motion: reduce)').matches, discoveries: [],
};
export function readSave(): Saved {
  try {
    const data = JSON.parse(localStorage.getItem(key) ?? '{}');
    return {
      best: typeof data.best === 'number' && Number.isFinite(data.best) ? Math.max(0, data.best) : 0,
      taxiId: [0, 1, 2].includes(data.taxiId) ? data.taxiId : defaults.taxiId,
      driver: [0, 1, 2].includes(data.driver) ? data.driver : defaults.driver,
      traffic: [18, 35, 48].includes(data.traffic) ? data.traffic : defaults.traffic,
      mute: typeof data.mute === 'boolean' ? data.mute : defaults.mute,
      reduced: typeof data.reduced === 'boolean' ? data.reduced : defaults.reduced,
      discoveries: Array.isArray(data.discoveries) ? data.discoveries.filter((x: unknown) => typeof x === 'string') : [],
    };
  } catch { return { ...defaults }; }
}
export function save(data: Saved) {
  try { localStorage.setItem(key, JSON.stringify(data)); } catch { /* Private or storage-restricted session. */ }
}