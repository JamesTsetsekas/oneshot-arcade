import type { Character } from '../progression/character';
import { createCharacter } from '../progression/character';

/** On-disk envelope. `body` is the serialized character; the checksum covers exactly those bytes. */
export const SAVE_VERSION = 3;
export interface Envelope { v: number; at: number; sum: string; body: string }
export function checksum(s: string): string { // FNV-1a over two lanes: cheap, and enough to spot torn or edited writes
  let a = 0x811c9dc5, b = 0x9e3779b9; for (let i = 0; i < s.length; i++) { const c = s.charCodeAt(i); a = Math.imul(a ^ c, 0x01000193); b = Math.imul(b ^ (c + i), 0x85ebca6b); b ^= b >>> 13; }
  return (a >>> 0).toString(16).padStart(8, '0') + (b >>> 0).toString(16).padStart(8, '0');
}
export function seal(c: Character, at: number): Envelope { const body = JSON.stringify(c); return { v: SAVE_VERSION, at, sum: checksum(body), body }; }

type Raw = Record<string, unknown>;
/** Each step lifts a save by exactly one version. */
export const MIGRATIONS: Record<number, (r: Raw) => Raw> = {
  1: (r) => ({ ...r, dust: r.dust ?? 0, glyphs: r.glyphs ?? {}, loadouts: r.loadouts ?? [null, null, null] }), // v2 introduced crafting and loadouts
  2: (r) => ({ ...r, huntUnlocked: r.huntUnlocked ?? !!r.veteranUnlocked, bossTimes: r.bossTimes ?? {}, echo: r.echo ?? null, vendorSeed: r.vendorSeed ?? 1 }), // v3 introduced hunts and the Echo
};
const isObj = (v: unknown): v is Raw => !!v && typeof v === 'object' && !Array.isArray(v);
export function open(e: unknown): Character {
  if (!isObj(e) || typeof e.body !== 'string' || typeof e.v !== 'number') throw new Error('not a save');
  if (e.v > SAVE_VERSION) throw new Error('save is from a newer version'); if (checksum(e.body) !== e.sum) throw new Error('checksum mismatch');
  let r = JSON.parse(e.body) as Raw; for (let v = e.v; v < SAVE_VERSION; v++) { const m = MIGRATIONS[v]; if (!m) throw new Error(`no migration from v${v}`); r = m(r); }
  return repair(r);
}
/** Fill anything missing from a fresh character so a save can never crash the game for want of a field. */
function repair(r: Raw): Character {
  if (typeof r.id !== 'string' || typeof r.name !== 'string' || (r.cls !== 'cinder' && r.cls !== 'veil')) throw new Error('save has no Warden in it');
  const base = createCharacter(r.name, r.cls, 0, 0, Number(r.seed) || 1) as unknown as Raw, out: Raw = { ...base }; for (const k of Object.keys(base)) { const a = r[k], b = base[k]; if (a === undefined) continue; if (typeof b === 'number' && !(typeof a === 'number' && Number.isFinite(a))) continue; if (isObj(b) && !isObj(a)) continue; if (Array.isArray(b) && !Array.isArray(a)) continue; out[k] = isObj(b) && k !== 'equipment' && k !== 'skills' && k !== 'inventory' && k !== 'stash' ? { ...(b as Raw), ...(a as Raw) } : a; }
  out.id = r.id; out.echo = isObj(r.echo) ? r.echo : null; return out as unknown as Character;
}
export interface Slot { id: string; char: Character; at: number; recovered: boolean }
export interface Broken { id: string; reason: string }

/** Two copies per character. A write moves the last good copy to backup first, inside one transaction. */
export interface Store { get(k: string): Promise<unknown>; keys(): Promise<string[]>; commit(put: Record<string, unknown>, del?: string[]): Promise<void> }
export function idbStore(name = 'ashfall-covenant'): Promise<Store> {
  return new Promise((ok, no) => {
    const rq = indexedDB.open(name, 1); rq.onupgradeneeded = () => { rq.result.createObjectStore('kv'); }; rq.onerror = () => no(rq.error ?? new Error('idb')); rq.onblocked = () => no(new Error('blocked'));
    rq.onsuccess = () => { const db = rq.result; const p = <T,>(r: IDBRequest<T>) => new Promise<T>((a, b) => { r.onsuccess = () => a(r.result); r.onerror = () => b(r.error); });
      ok({ get: (k) => p(db.transaction('kv').objectStore('kv').get(k)), keys: async () => (await p(db.transaction('kv').objectStore('kv').getAllKeys())).map(String), commit: (put, del = []) => new Promise((a, b) => { const t = db.transaction('kv', 'readwrite'), s = t.objectStore('kv'); for (const k in put) s.put(put[k], k); for (const k of del) s.delete(k); t.oncomplete = () => a(); t.onerror = () => b(t.error); t.onabort = () => b(t.error ?? new Error('aborted')); }) }); };
  });
}
export function memoryStore(): Store { const m = new Map<string, unknown>(); return { get: async (k) => m.get(k), keys: async () => [...m.keys()], commit: async (put, del = []) => { for (const k in put) m.set(k, structuredClone(put[k])); for (const k of del) m.delete(k); } }; }

export class SaveRepo {
  volatile = false; private queue: Promise<void> = Promise.resolve(); lastError: string | null = null;
  constructor(public store: Store, private now: () => number = Date.now) {}
  static async create(): Promise<SaveRepo> { try { return new SaveRepo(await idbStore()); } catch { const r = new SaveRepo(memoryStore()); r.volatile = true; return r; } }
  /** Serialises immediately (the character keeps changing), writes in order. */
  save(c: Character): Promise<void> {
    const env = seal(c, this.now()); this.queue = this.queue.then(async () => { const old = await this.store.get(`c:${c.id}`), put: Record<string, unknown> = { [`c:${c.id}`]: env }; try { if (old) { open(old); put[`b:${c.id}`] = old; } } catch { /* never let a bad copy replace a good backup */ } await this.store.commit(put); this.lastError = null; }).catch((e: unknown) => { this.lastError = e instanceof Error ? e.message : 'write failed'; });
    return this.queue;
  }
  async load(id: string): Promise<Slot | Broken> {
    let why = 'missing'; for (const k of ['c', 'b'] as const) { try { const e = await this.store.get(`${k}:${id}`); if (!e) continue; return { id, char: open(e), at: (e as Envelope).at, recovered: k === 'b' }; } catch (e) { why = e instanceof Error ? e.message : 'unreadable'; } }
    return { id, reason: why };
  }
  async list(): Promise<{ slots: Slot[]; broken: Broken[] }> { await this.queue; const ids = new Set((await this.store.keys()).filter((k) => /^[cb]:/.test(k)).map((k) => k.slice(2))), slots: Slot[] = [], broken: Broken[] = []; for (const id of ids) { const r = await this.load(id); if ('char' in r) slots.push(r); else broken.push(r); } slots.sort((a, b) => b.at - a.at); return { slots, broken }; }
  async remove(id: string) { await this.queue; await this.store.commit({}, [`c:${id}`, `b:${id}`]); }
  async getSettings(): Promise<unknown> { try { return await this.store.get('settings'); } catch { return null; } }
  async putSettings(v: unknown) { try { await this.store.commit({ settings: v }); } catch { /* settings are a convenience */ } }
}
