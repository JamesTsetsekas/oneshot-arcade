import { defaultProfile, defaultSettings, normalizeProfile, normalizeSettings, type MatchRecord, type Profile, type Settings, type StoredReplay } from './types';

/** Everything the game stores. A cloud-backed implementation could replace the local one. */
export interface Repository {
  readonly persistent: boolean;
  loadSettings(): Promise<Settings>;
  saveSettings(s: Settings): Promise<void>;
  loadProfile(): Promise<Profile>;
  saveProfile(p: Profile): Promise<void>;
  history(): Promise<MatchRecord[]>;
  addMatch(r: StoredReplay): Promise<void>;
  loadReplay(id: string): Promise<StoredReplay | null>;
  deleteMatch(id: string): Promise<void>;
  reset(): Promise<void>;
  close(): void;
}

const DB = 'shardfront';
const VERSION = 1;
export const KEEP_REPLAYS = 20;
/** What went wrong with stored data during this session, in words for the player. */
export interface SaveIssue { what: string; detail: string }

const wrap = <T>(r: IDBRequest<T>): Promise<T> => new Promise((ok, no) => { r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error ?? new Error('storage request failed')); });
const finished = (t: IDBTransaction): Promise<void> => new Promise((ok, no) => { t.oncomplete = () => ok(); t.onabort = t.onerror = () => no(t.error ?? new Error('storage transaction failed')); });

const isRecord = (r: unknown): r is MatchRecord => {
  const q = r as MatchRecord;
  return typeof r === 'object' && r !== null && typeof q.id === 'string' && typeof q.at === 'number' && typeof q.ticks === 'number' && typeof q.won === 'boolean' && (q.me === 'helix' || q.me === 'chorus') && (q.foe === 'helix' || q.foe === 'chorus');
};

export class LocalRepository implements Repository {
  readonly persistent = true;
  private constructor(private readonly db: IDBDatabase, private readonly onIssue: (i: SaveIssue) => void) {}

  static open(onIssue: (i: SaveIssue) => void): Promise<LocalRepository> {
    return new Promise((ok, no) => {
      if (typeof indexedDB === 'undefined') { no(new Error('This browser has no IndexedDB.')); return; }
      const r = indexedDB.open(DB, VERSION);
      const timer = setTimeout(() => no(new Error('Local storage did not answer.')), 4000);
      r.onupgradeneeded = () => {
        const db = r.result;
        // v1: a key/value store for documents, match rows, and replay blobs kept apart so the list stays light.
        if (!db.objectStoreNames.contains('kv')) db.createObjectStore('kv');
        if (!db.objectStoreNames.contains('matches')) db.createObjectStore('matches', { keyPath: 'id' });
        if (!db.objectStoreNames.contains('replays')) db.createObjectStore('replays', { keyPath: 'id' });
      };
      r.onsuccess = () => { clearTimeout(timer); r.result.onversionchange = () => r.result.close(); ok(new LocalRepository(r.result, onIssue)); };
      r.onerror = () => { clearTimeout(timer); no(r.error ?? new Error('Local storage could not be opened.')); };
      r.onblocked = () => { clearTimeout(timer); no(new Error('Another tab is upgrading the saved data.')); };
    });
  }

  private async doc<T>(key: string, normalize: (raw: unknown) => T, fallback: () => T, what: string): Promise<T> {
    let raw: unknown;
    try { raw = await wrap(this.db.transaction('kv').objectStore('kv').get(key)); } catch (e) { this.onIssue({ what, detail: String(e) }); return fallback(); }
    if (raw === undefined) return fallback();
    if (typeof raw !== 'object' || raw === null || (raw as { v?: unknown }).v !== 1) {
      this.onIssue({ what, detail: 'The stored data was damaged and has been replaced with defaults.' });
      return fallback();
    }
    return normalize((raw as { data?: unknown }).data);
  }
  private async put(key: string, data: unknown): Promise<void> {
    const t = this.db.transaction('kv', 'readwrite');
    t.objectStore('kv').put({ v: 1, data }, key);
    await finished(t);
  }

  loadSettings(): Promise<Settings> { return this.doc('settings', normalizeSettings, defaultSettings, 'settings'); }
  saveSettings(s: Settings): Promise<void> { return this.put('settings', s); }
  loadProfile(): Promise<Profile> { return this.doc('profile', normalizeProfile, defaultProfile, 'profile'); }
  saveProfile(p: Profile): Promise<void> { return this.put('profile', p); }

  async history(): Promise<MatchRecord[]> {
    const all = await wrap(this.db.transaction('matches').objectStore('matches').getAll()) as unknown[];
    const good = all.filter(isRecord);
    if (good.length !== all.length) this.onIssue({ what: 'match history', detail: `${all.length - good.length} damaged entr${all.length - good.length === 1 ? 'y was' : 'ies were'} skipped.` });
    return good.sort((a, b) => b.at - a.at);
  }
  async addMatch(r: StoredReplay): Promise<void> {
    const t = this.db.transaction(['matches', 'replays'], 'readwrite');
    t.objectStore('matches').put(r.record);
    t.objectStore('replays').put(r);
    await finished(t);
    // Old replays are dropped, their history rows stay.
    const rows = await this.history();
    const old = rows.filter((q) => q.replay).slice(KEEP_REPLAYS);
    if (!old.length) return;
    const t2 = this.db.transaction(['matches', 'replays'], 'readwrite');
    for (const q of old) { t2.objectStore('replays').delete(q.id); t2.objectStore('matches').put({ ...q, replay: false }); }
    await finished(t2);
  }
  async loadReplay(id: string): Promise<StoredReplay | null> {
    const r = await wrap(this.db.transaction('replays').objectStore('replays').get(id)) as StoredReplay | undefined;
    if (!r) return null;
    if (!r.replay || !Array.isArray(r.replay.log) || !Array.isArray(r.replay.hashes) || typeof r.replay.ticks !== 'number' || !r.replay.config) throw new Error('This replay is damaged and cannot be played. You can delete it.');
    return r;
  }
  async deleteMatch(id: string): Promise<void> {
    const t = this.db.transaction(['matches', 'replays'], 'readwrite');
    t.objectStore('matches').delete(id);
    t.objectStore('replays').delete(id);
    await finished(t);
  }
  async reset(): Promise<void> {
    const t = this.db.transaction(['kv', 'matches', 'replays'], 'readwrite');
    for (const s of ['kv', 'matches', 'replays']) t.objectStore(s).clear();
    await finished(t);
  }
  close(): void { this.db.close(); }
}

/** Used when storage is unavailable (private windows, blocked storage). Nothing survives a reload. */
export class MemoryRepository implements Repository {
  readonly persistent = false;
  private settings = defaultSettings();
  private profile = defaultProfile();
  private rows = new Map<string, StoredReplay>();
  async loadSettings(): Promise<Settings> { return this.settings; }
  async saveSettings(s: Settings): Promise<void> { this.settings = s; }
  async loadProfile(): Promise<Profile> { return this.profile; }
  async saveProfile(p: Profile): Promise<void> { this.profile = p; }
  async history(): Promise<MatchRecord[]> { return [...this.rows.values()].map((r) => r.record).sort((a, b) => b.at - a.at); }
  async addMatch(r: StoredReplay): Promise<void> { this.rows.set(r.id, r); }
  async loadReplay(id: string): Promise<StoredReplay | null> { return this.rows.get(id) ?? null; }
  async deleteMatch(id: string): Promise<void> { this.rows.delete(id); }
  async reset(): Promise<void> { this.settings = defaultSettings(); this.profile = defaultProfile(); this.rows.clear(); }
  close(): void { /* nothing to release */ }
}

export async function openRepository(onIssue: (i: SaveIssue) => void): Promise<Repository> {
  try { return await LocalRepository.open(onIssue); } catch (e) {
    onIssue({ what: 'saved data', detail: `${e instanceof Error ? e.message : String(e)} Progress will not be kept after this tab closes.` });
    return new MemoryRepository();
  }
}
