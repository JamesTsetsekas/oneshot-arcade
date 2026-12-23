import { describe, expect, it } from 'vitest';
import { MemoryStore, SaveRepo, checksum, migrate } from '../src/persistence/repo';
import { DEFAULTS, conflicts, sanitize } from '../src/app/settings';
import { STORY } from '../src/missions/story';
import { SAVE_VERSION } from '../src/session/sim';
import { Bot, makeSim } from './bot';

const V1 = { version: 1, when: 1000, cash: 740, trustLevel: 2, clock: 19.25, day: 3, rain: 1, position: { x: -100, z: -120, yaw: 1 }, health: 80, inv: { sidearm: 'pistol', long: null, ammo: { pistol: 24 }, mag: { pistol: 12 }, owned: ['stun', 'pistol'], medkits: 2, armor: 10 }, done: ['first-shift'], playTime: 900, tutorial: false };
describe('save repository', () => {
  it('migrates a version 1 save and fills in what did not exist yet', () => {
    const d = migrate(structuredClone(V1)); expect(d.version).toBe(SAVE_VERSION); expect(d.money).toBe(740); expect(d.trust).toBe(2); expect(d.x).toBe(-100); expect(d.completed['first-shift']?.grade).toBe('C'); expect(d.inv.ammo.pistol).toBe(24); expect(d.inv.ammo.stun).toBe(9); expect(d.inv.gadgets.chirper).toBe(2); expect(d.outfit).toBe('rowan'); expect(d.checkpoint).toBeNull();
  });
  it('rejects foreign data and future versions, and clamps nonsense values', () => {
    expect(() => migrate({ hello: 1 })).toThrow(); expect(() => migrate({ version: 99 })).toThrow(/newer/); const d = migrate({ ...V1, version: 2, money: -50, trust: 900, health: NaN, x: 1e9, outfit: 'crown' }); expect(d.money).toBe(0); expect(d.trust).toBe(5); expect(d.health).toBe(100); expect(d.x).toBe(470); expect(d.outfit).toBe('rowan');
  });
  it('survives an interruption at every single storage operation without losing both old and new', async () => {
    const old = migrate(structuredClone(V1)), next = { ...old, money: 999 };
    for (let n = 0; n < 9; n++) {
      const st = new MemoryStore(), r = new SaveRepo(st); await r.save('auto', old); st.arm(n); let threw = false; try { await r.save('auto', next); } catch { threw = true; } st.arm(Infinity);
      const l = await new SaveRepo(st).load('auto'); expect(l, `cut at op ${n}`).toBeTruthy(); expect([740, 999]).toContain(l!.data.money); if (!threw) expect(l!.data.money).toBe(999); if (n >= 1) expect(l!.data.money).toBe(999); expect(await st.get('journal:auto')).toBeUndefined();
    }
  });
  it('falls back through rolling backups when the primary record is corrupt', async () => {
    const st = new MemoryStore(), r = new SaveRepo(st), d = migrate(structuredClone(V1)); for (const money of [1, 2, 3]) await r.save('slot1', { ...d, money }); const e = st.m.get('save:slot1') as { body: string }; e.body = e.body.slice(0, 40);
    expect(await r.load('slot1')).toMatchObject({ source: 'backup', data: { money: 2 } }); (st.m.get('bak1:slot1') as { sum: string }).sum = 'nope'; expect((await r.load('slot1'))!.data.money).toBe(1);
  });
  it('round-trips an exported file and refuses a tampered one', () => { const r = new SaveRepo(new MemoryStore()), d = migrate(structuredClone(V1)), t = r.export(d); expect(r.import(t).money).toBe(740); expect(() => r.import(t.replace('740', '741'))).toThrow(/damaged/); expect(() => r.import('{}')).toThrow(); expect(checksum('a')).not.toBe(checksum('b')); });
});
describe('simulation snapshots', () => {
  it('restores cash, Trust, inventory, garage car, clock, weather and a mission checkpoint', async () => {
    const s = await makeSim(3, false), b = new Bot(s); s.money = 555; s.trust = 2.4; s.player.inv.medkits = 2; s.player.inv.owned.push('smg'); s.garageSlot = { model: 'quillon', paint: 0x2f5d62 }; s.clock = 20.5; s.rain = s.rainTarget = 1; s.landmarks.add('clock'); s.missions.completed['first-shift'] = { grade: 'A', best: 150 };
    const m = STORY.find((q) => q.id === 'lost-manifest')!; s.missions.start(m); const cp = Object.entries(m.nodes).find(([, n]) => n.t === 'checkpoint')![0]; (s.missions as unknown as { enter(i: string): void }).enter(cp); b.wait(0.2); expect(s.missions.hasCheckpoint).toBe(true);
    const saved = migrate(JSON.parse(JSON.stringify(s.serialize('test')))), t = await makeSim(9, false); t.restore(saved);
    expect(t.money).toBe(555); expect(t.trust).toBeCloseTo(2.4); expect(t.player.inv.medkits).toBe(2); expect(t.player.inv.owned).toContain('smg'); expect(t.clock).toBeCloseTo(s.clock, 3); expect(t.rainTarget).toBe(1); expect(t.landmarks.has('clock')).toBe(true); expect(t.vehicles.some((v) => v.playerOwned && v.spec.id === 'quillon')).toBe(true);
    expect(t.missions.active?.id).toBe('lost-manifest'); expect(t.missions.nodeId).toBe('leave'); expect(t.missions.objective).toBe('Get clear of the storehouse'); new Bot(t).wait(1); expect(t.player.actor.dead).toBe(false);
  });
});
describe('settings', () => {
  it('drops unknown keys and wrong types, clamps ranges', () => { const s = sanitize({ fov: 400, master: -3, quality: 'cinema', sens: 'fast', evil: 1, keys: { map: 'KeyJ', nope: 'KeyA', jump: 5 } }); expect(s.fov).toBe(100); expect(s.master).toBe(0); expect(s.quality).toBe('high'); expect(s.sens).toBe(DEFAULTS.sens); expect('evil' in s).toBe(false); expect(s.keys).toEqual({ map: 'KeyJ' }); });
  it('has no conflicting default bindings and reports new ones', () => { const s = sanitize(null); for (const k of ['forward', 'jump', 'handbrake', 'horn', 'map', 'reload'] as const) expect(conflicts(s, k, sanitize(null).keys[k] ?? ({ forward: 'KeyW', jump: 'Space', handbrake: 'Space', horn: 'KeyH', map: 'KeyM', reload: 'KeyR' } as const)[k])).toEqual([]); expect(conflicts(s, 'map', 'KeyW')).toEqual(['forward']); });
});
