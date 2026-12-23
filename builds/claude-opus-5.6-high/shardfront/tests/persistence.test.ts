import 'fake-indexeddb/auto';
import { beforeEach, describe, expect, it } from 'vitest';
import { bound, conflicts, defaultBindings, normalizeBindings } from '../src/input-camera/bindings';
import { KEEP_REPLAYS, LocalRepository, MemoryRepository, openRepository, type SaveIssue } from '../src/persistence/repo';
import { bannerUnlocked, defaultProfile, defaultSettings, levelOf, normalizeProfile, normalizeSettings, type StoredReplay } from '../src/persistence/types';
import { config } from './helpers';

const rec = (id: string, at: number): StoredReplay => ({ id, record: { id, at, mode: 'skirmish', me: 'helix', foe: 'chorus', difficulty: 'normal', won: true, ticks: 100, replay: true }, replay: { version: 3, config: config(), log: [], hashes: [], ticks: 100, winner: 0 }, summary: {} as never });
let issues: SaveIssue[] = [];
beforeEach(async () => { issues = []; const r = await LocalRepository.open(() => {}); await r.reset(); r.close(); });

describe('persistence', () => {
  it('round-trips settings and profile across sessions', async () => {
    const a = await openRepository((i) => issues.push(i));
    expect(a.persistent).toBe(true);
    await a.saveSettings({ ...defaultSettings(), music: 0.2, palette: 'tritan' });
    await a.saveProfile({ ...defaultProfile(), tutorialDone: true, xp: { helix: 500, chorus: 0 } });
    a.close();
    const b = await openRepository((i) => issues.push(i));
    expect((await b.loadSettings()).music).toBe(0.2);
    expect((await b.loadSettings()).palette).toBe('tritan');
    expect((await b.loadProfile()).tutorialDone).toBe(true);
    expect(issues).toEqual([]);
    b.close();
  });
  it('replaces damaged documents with defaults and says so', async () => {
    const a = await openRepository((i) => issues.push(i));
    const db = await new Promise<IDBDatabase>((ok) => { const r = indexedDB.open('shardfront'); r.onsuccess = () => ok(r.result); });
    const t = db.transaction(['kv', 'matches'], 'readwrite');
    t.objectStore('kv').put('garbage', 'settings');
    t.objectStore('matches').put({ id: 'broken', at: 'yesterday' });
    await new Promise<void>((ok) => { t.oncomplete = () => ok(); });
    db.close();
    expect(await a.loadSettings()).toEqual(defaultSettings());
    expect(await a.history()).toEqual([]);
    expect(issues.map((i) => i.what)).toEqual(['settings', 'match history']);
    a.close();
  });
  it('sanitizes every settings and profile field', () => {
    expect(normalizeSettings({ preset: 'ultra', master: 9, renderScale: 'x', palette: 'neon', uiScale: -4, bindings: { stop: [1, 2], hold: ['KeyX', ''] } })).toMatchObject({ preset: 'medium', master: 1, renderScale: 1, palette: 'default', uiScale: 0.8 });
    expect(normalizeBindings({ hold: ['KeyX', ''], stop: 5 })).toMatchObject({ hold: ['KeyX', ''], stop: defaultBindings().stop });
    expect(normalizeProfile({ xp: { helix: -5, chorus: 'a' }, banner: 'gold', badges: [1, 'ok'] })).toMatchObject({ xp: { helix: 0, chorus: 0 }, banner: 'basalt', badges: ['ok'] });
  });
  it('keeps the newest replays and all history rows', async () => {
    const a = await openRepository(() => {});
    for (let i = 0; i < KEEP_REPLAYS + 3; i++) await a.addMatch(rec(`m${i}`, i));
    const h = await a.history();
    expect(h).toHaveLength(KEEP_REPLAYS + 3);
    expect(h.filter((r) => r.replay)).toHaveLength(KEEP_REPLAYS);
    expect(await a.loadReplay('m0')).toBeNull();
    expect((await a.loadReplay('m9'))!.id).toBe('m9');
    await a.deleteMatch('m9');
    expect(await a.loadReplay('m9')).toBeNull();
    a.close();
  });
  it('falls back to memory with a notice when storage is blocked', async () => {
    const real = globalThis.indexedDB;
    Object.defineProperty(globalThis, 'indexedDB', { value: undefined, configurable: true });
    const r = await openRepository((i) => issues.push(i));
    Object.defineProperty(globalThis, 'indexedDB', { value: real, configurable: true });
    expect(r).toBeInstanceOf(MemoryRepository);
    expect(issues[0].detail).toMatch(/not be kept/);
  });
  it('unlocks banners by mastery only', () => {
    const p = defaultProfile();
    expect(bannerUnlocked(p, 'lamplight')).toBe(false);
    p.xp.helix = 120;
    expect(levelOf(120)).toBe(2);
    expect(bannerUnlocked(p, 'lamplight')).toBe(true);
    expect(bannerUnlocked(p, 'membrane')).toBe(false);
  });
});

describe('key bindings', () => {
  it('binds by physical key, allows both slots, and flags real conflicts only', () => {
    const b = defaultBindings();
    expect(bound(b, 'amove', 'KeyA') && bound(b, 'amove', 'KeyT')).toBe(true);
    // A pans only when nothing is selected, so this pair is not a conflict.
    expect(conflicts(b, 'amove', 'KeyA')).toEqual([]);
    b.hold = ['KeyG', ''];
    expect(conflicts(b, 'hold', 'KeyG')).toEqual(['Guard / follow']);
    expect(conflicts(b, 'hold', 'Tab')).toEqual(['Next unit type (Shift: previous)']);
  });
});
