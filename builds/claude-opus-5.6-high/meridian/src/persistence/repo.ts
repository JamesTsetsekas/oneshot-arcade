import { SAVE_VERSION, type SaveData } from '../session/sim';

export type SlotId = 'auto' | 'slot1' | 'slot2' | 'slot3';
export const SLOTS: SlotId[] = ['auto', 'slot1', 'slot2', 'slot3'];
export interface Envelope { slot: string; seq: number; sum: string; body: string }
/** Smallest storage contract the repository needs; IndexedDB in the browser, a Map in tests. */
export interface Store { get(k: string): Promise<unknown>; put(k: string, v: unknown): Promise<void>; del(k: string): Promise<void>; keys(): Promise<string[]> }

/** FNV-1a: detects torn or hand-edited records, not tampering. */
export function checksum(s: string): string { let h = 0x811c9dc5; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 0x01000193); } return (h >>> 0).toString(16).padStart(8, '0'); }
export class SaveError extends Error {}

type Raw = Record<string, unknown>;
/** Ordered migrations. Each lifts exactly one version, so old saves walk the whole chain. */
export const MIGRATIONS: Record<number, (d: Raw) => Raw> = {
  // v1 kept a flat purse and a list of finished missions, before grades, outfits and checkpoints existed.
  1: (d) => {
    const done = Array.isArray(d['done']) ? (d['done'] as unknown[]).filter((x): x is string => typeof x === 'string') : [];
    const { cash, trustLevel, done: _done, position, ...rest } = d; void _done; const p = (position ?? {}) as Raw;
    return { ...rest, version: 2, money: typeof cash === 'number' ? cash : 0, trust: typeof trustLevel === 'number' ? trustLevel : 0, x: p['x'] ?? -183.5, z: p['z'] ?? -241, yaw: p['yaw'] ?? 0, completed: Object.fromEntries(done.map((id) => [id, { grade: 'C', best: 9999 }])), outfit: 'rowan', landmarks: [], ghost: [], circuitBest: 0, owned: [], checkpoint: null, mission: null };
  },
};
const num = (v: unknown, d: number, lo = -Infinity, hi = Infinity): number => (typeof v === 'number' && Number.isFinite(v) ? Math.min(hi, Math.max(lo, v)) : d);
/** Lifts any known version to the current one and repairs out-of-range values. Throws on files that are not saves. */
export function migrate(raw: unknown): SaveData {
  if (!raw || typeof raw !== 'object' || typeof (raw as Raw)['version'] !== 'number') throw new SaveError('This is not a Meridian Run save.');
  let d = raw as Raw; if ((d['version'] as number) > SAVE_VERSION) throw new SaveError('This save comes from a newer version of the game.');
  while ((d['version'] as number) < SAVE_VERSION) { const m = MIGRATIONS[d['version'] as number]; if (!m) throw new SaveError(`No migration from version ${String(d['version'])}.`); d = m(d); }
  const inv = (d['inv'] && typeof d['inv'] === 'object' ? d['inv'] : null) as Raw | null, base = { sidearm: 'stun', long: null, ammo: { fists: 0, baton: 0, stun: 9, pistol: 0, smg: 0, carbine: 0, shotgun: 0, marksman: 0 }, mag: { fists: 0, baton: 0, stun: 3, pistol: 0, smg: 0, carbine: 0, shotgun: 0, marksman: 0 }, gadgets: { smoke: 1, chirper: 2 }, medkits: 1, armor: 0, owned: ['stun'], outfits: ['rowan'] };
  const merged = { ...base, ...inv, ammo: { ...base.ammo, ...(inv?.['ammo'] as object | undefined) }, mag: { ...base.mag, ...(inv?.['mag'] as object | undefined) }, gadgets: { ...base.gadgets, ...(inv?.['gadgets'] as object | undefined) } };
  if (!Array.isArray(merged.owned)) merged.owned = ['stun']; if (!Array.isArray(merged.outfits)) merged.outfits = ['rowan'];
  const outfit = ['rowan', 'rowanDock', 'rowanNight', 'rowanTide'].includes(d['outfit'] as string) ? d['outfit'] : 'rowan';
  return { ...d, version: SAVE_VERSION, when: num(d['when'], 0), money: Math.round(num(d['money'], 0, 0, 1e7)), trust: num(d['trust'], 0, 0, 5), clock: num(d['clock'], 15.5, 0, 24) % 24, day: num(d['day'], 1, 1), rain: num(d['rain'], 0, 0, 1), x: num(d['x'], -183.5, -470, 470), z: num(d['z'], -241, -470, 470), yaw: num(d['yaw'], 0), health: num(d['health'], 100, 20, 100), outfit, inv: merged, completed: d['completed'] && typeof d['completed'] === 'object' ? d['completed'] : {}, circuitBest: num(d['circuitBest'], 0, 0), ghost: Array.isArray(d['ghost']) ? d['ghost'] : [], owned: Array.isArray(d['owned']) ? d['owned'] : [], landmarks: Array.isArray(d['landmarks']) ? d['landmarks'] : [], tutorial: d['tutorial'] !== false, reason: typeof d['reason'] === 'string' ? d['reason'] : '', playTime: num(d['playTime'], 0, 0), mission: typeof d['mission'] === 'string' ? d['mission'] : null, checkpoint: d['checkpoint'] ?? null } as unknown as SaveData;
}

export interface Loaded { data: SaveData; source: 'primary' | 'journal' | 'backup' }
/** Write-ahead journal, checksummed records and two rolling backups per slot. */
export class SaveRepo {
  private seq = Date.now(); private chain: Promise<unknown> = Promise.resolve();
  constructor(private s: Store) {}
  private seal(slot: string, d: SaveData): Envelope { const body = JSON.stringify(d); return { slot, seq: ++this.seq, sum: checksum(body), body }; }
  private open(e: unknown): SaveData | null { const v = e as Envelope | undefined; if (!v || typeof v.body !== 'string' || checksum(v.body) !== v.sum) return null; try { return migrate(JSON.parse(v.body)); } catch { return null; } }
  /** Writes are serialised, so an autosave can never interleave with a manual one. */
  save(slot: SlotId, d: SaveData): Promise<void> { const run = async (): Promise<void> => { const e = this.seal(slot, d); await this.s.put(`journal:${slot}`, e); await this.commit(slot, e); }; const p = this.chain.then(run, run); this.chain = p.catch(() => undefined); return p; }
  private async commit(slot: string, e: Envelope): Promise<void> { const cur = await this.s.get(`save:${slot}`); if (cur && this.open(cur)) { const b1 = await this.s.get(`bak1:${slot}`); if (b1) await this.s.put(`bak2:${slot}`, b1); await this.s.put(`bak1:${slot}`, cur); } await this.s.put(`save:${slot}`, e); await this.s.del(`journal:${slot}`); }
  /** Finishes any write the last session did not, then returns the newest record that verifies. */
  async load(slot: SlotId): Promise<Loaded | null> {
    const j = (await this.s.get(`journal:${slot}`)) as Envelope | undefined; if (j) { const d = this.open(j); if (d) { await this.commit(slot, j); return { data: d, source: 'journal' }; } await this.s.del(`journal:${slot}`); }
    const p = this.open(await this.s.get(`save:${slot}`)); if (p) return { data: p, source: 'primary' };
    for (const b of ['bak1', 'bak2']) { const d = this.open(await this.s.get(`${b}:${slot}`)); if (d) return { data: d, source: 'backup' }; } return null;
  }
  async list(): Promise<{ slot: SlotId; data: SaveData }[]> { const o: { slot: SlotId; data: SaveData }[] = []; for (const slot of SLOTS) { const l = await this.load(slot); if (l) o.push({ slot, data: l.data }); } return o; }
  async remove(slot: SlotId): Promise<void> { for (const k of ['save', 'bak1', 'bak2', 'journal']) await this.s.del(`${k}:${slot}`); }
  export(d: SaveData): string { const body = JSON.stringify(d); return JSON.stringify({ game: 'meridian-run', sum: checksum(body), body }); }
  import(text: string): SaveData { let o: Raw; try { o = JSON.parse(text) as Raw; } catch { throw new SaveError('That file could not be read.'); } if (o['game'] !== 'meridian-run' || typeof o['body'] !== 'string') throw new SaveError('This is not a Meridian Run save.'); if (checksum(o['body']) !== o['sum']) throw new SaveError('The save file is damaged.'); return migrate(JSON.parse(o['body'])); }
  async getRaw(k: string): Promise<unknown> { return this.s.get(k); }
  async putRaw(k: string, v: unknown): Promise<void> { return this.s.put(k, v); }
}
export class MemoryStore implements Store { readonly m = new Map<string, unknown>(); failAfter = Infinity; private n = 0; private hit(): void { if (++this.n > this.failAfter) throw new Error('storage lost'); } async get(k: string): Promise<unknown> { return this.m.get(k); } async put(k: string, v: unknown): Promise<void> { this.hit(); this.m.set(k, structuredClone(v)); } async del(k: string): Promise<void> { this.hit(); this.m.delete(k); } async keys(): Promise<string[]> { return [...this.m.keys()]; } arm(n: number): void { this.n = 0; this.failAfter = n; } }
export class IdbStore implements Store {
  private constructor(private db: IDBDatabase) {}
  static open(): Promise<IdbStore> { return new Promise((ok, no) => { const r = indexedDB.open('meridian-run', 1); r.onupgradeneeded = () => r.result.createObjectStore('kv'); r.onsuccess = () => ok(new IdbStore(r.result)); r.onerror = () => no(r.error ?? new Error('IndexedDB unavailable')); r.onblocked = () => no(new Error('IndexedDB blocked')); }); }
  private tx<T>(mode: IDBTransactionMode, f: (s: IDBObjectStore) => IDBRequest<T>): Promise<T> { return new Promise((ok, no) => { const t = this.db.transaction('kv', mode, { durability: 'strict' }), r = f(t.objectStore('kv')); t.oncomplete = () => ok(r.result); t.onerror = t.onabort = () => no(t.error ?? new Error('storage failed')); }); }
  get(k: string): Promise<unknown> { return this.tx('readonly', (s) => s.get(k)); }
  async put(k: string, v: unknown): Promise<void> { await this.tx('readwrite', (s) => s.put(v, k)); }
  async del(k: string): Promise<void> { await this.tx('readwrite', (s) => s.delete(k)); }
  async keys(): Promise<string[]> { return (await this.tx('readonly', (s) => s.getAllKeys())).map(String); }
}
