import { describe, expect, it } from 'vitest';
import { LocalTransport, type LinkSim } from '../src/client/runtime/transport';
import { NetClient } from '../src/client/runtime/net';
import { DEFAULT_LOADOUTS } from '../src/shared/content/loadout';
import { DT, TEAM_CLASH, type MatchRules } from '../src/shared/content/rules';
import { Rng } from '../src/shared/math';
import { decodeInputs, decodeSnapshot, encodeInputs, encodeSnapshot, quantizeCmd, type Snapshot } from '../src/shared/net/protocol';
import { GameRoom } from '../src/shared/net/room';
import { BTN, emptyCmd, PlayerState } from '../src/shared/sim/player';
import { PHASE } from '../src/shared/sim/match';
import { sharedNav } from './helpers';

function session(link: LinkSim, seconds: number, rules: Partial<MatchRules> = {}, snapEvery = 3) {
  const room = new GameRoom({ rules: { ...TEAM_CLASH, warmup: 0.5, ...rules }, seed: 3, snapEvery, nav: sharedNav }), tr = new LocalTransport(room, link), c = new NetClient(tr, 'Tester', DEFAULT_LOADOUTS[0]!);
  const r = new Rng(4); let yaw = 0, mx = 0, mz = 1, btn = 0, slot = 0, shots = 0, maxPending = 0; c.sink = { onShot: () => shots++ }; const pops: number[] = [];
  for (let i = 0; i < seconds * 60; i++) {
    if (r.chance(0.03)) { yaw += r.range(-1, 1); mx = r.range(-1, 1); mz = r.range(-0.4, 1); } if (r.chance(0.05)) btn = (r.chance(0.5) ? BTN.FIRE : 0) | (r.chance(0.4) ? BTN.ADS : 0) | (r.chance(0.5) ? BTN.SPRINT : 0) | (r.chance(0.1) ? BTN.JUMP : 0) | (r.chance(0.1) ? BTN.RELOAD : 0) | (r.chance(0.05) ? BTN.TACTICAL : 0); if (r.chance(0.006)) slot ^= 1;
    c.update(DT); const alive = c.alive; const bx = c.state.x, bz = c.state.z;
    c.tick({ yaw, pitch: 0, mx, mz, buttons: btn, slot, support: 0 }); tr.step(1000 / 60);
    if (alive && c.alive) pops.push(Math.hypot(c.state.x - bx, c.state.z - bz)); maxPending = Math.max(maxPending, room.seats[0]?.player.queue.length ?? 0);
  }
  return { room, c, tr, shots, maxPending, pops };
}
/** Stop input, let everything in flight arrive, and compare both ends. */
function settle(s: ReturnType<typeof session>, link: LinkSim) { for (let i = 0; i < 90 + link.rtt; i++) { s.c.update(DT); s.c.tick({ yaw: 0, pitch: 0, mx: 0, mz: 0, buttons: 0, slot: 0, support: 0 }); s.tr.step(1000 / 60); } }

describe('protocol', () => {
  it('round-trips inputs and rejects malformed packets', () => {
    const c = quantizeCmd({ ...emptyCmd(), seq: 9, buttons: 1023, mx: -0.7, mz: 1, yaw: 2.2, pitch: -1.1, slot: 1, support: 2, viewTick: 100.5 }); const d = decodeInputs(encodeInputs([c]))!;
    expect(d[0]).toEqual(c); expect(decodeInputs(new ArrayBuffer(0))).toBeNull(); expect(decodeInputs(encodeInputs([c]).slice(0, 12))).toBeNull(); const bad = new Uint8Array(encodeInputs([c])); bad[1] = 200; expect(decodeInputs(bad.buffer)).toBeNull();
  });
  it('round-trips a snapshot with every section', () => {
    const st = new PlayerState(); st.x = 12.5; st.ammo0 = 17;
    const s: Snapshot = { tick: 4242, phase: 1, clock: 123.4, score: [12, 9], uplink: [3, 0], broken: 5, ents: [{ id: 3, kind: 'drone', team: 1, owner: 4, x: 1, y: 9, z: -3, yaw: 1, age: 2, left: 28, armed: true }], players: [{ id: 1, flags: 77, x: -52.25, y: 2.4, z: 33.5, yaw: 1.5, pitch: 0.25, crouch: 1, weapon: 4, kills: 3, deaths: 2, assists: 1, score: 450, ping: 80, sdown: 1, health: 0 }], self: { ack: 77, health: 63, momentum: 4.5, ready: 3, respawn: 0, protect: 0.5, recharge: 0, state: st },
      events: [{ e: 'shot', id: 2, w: 'mesa', sup: true, ends: [{ x: 1, y: 2, z: 3, nx: 0, ny: 1, nz: 0, surf: 'metal' }, { x: 1, y: 2, z: 3, nx: 0, ny: 1, nz: 0, surf: null }] }, { e: 'recap', att: 3, src: 'mortar', dist: 12.5, yaw: 0, attHealth: 40, hits: [{ att: 3, dmg: 44, zone: 1, src: 'mortar', ago: 0.5 }] }, { e: 'supportDenied', reason: 'Recon Sweep needs 3 Momentum' }] };
    const d = decodeSnapshot(encodeSnapshot(s)); expect(d.tick).toBe(4242); expect(d.players[0]!.x).toBeCloseTo(-52.25, 2); expect(d.players[0]!.yaw).toBeCloseTo(1.5, 3); expect(d.self!.state.ammo0).toBe(17); expect(d.self!.momentum).toBe(4.5); expect(d.ents[0]!.kind).toBe('drone'); expect(d.events).toEqual(s.events);
  });
});

describe('prediction and reconciliation', () => {
  it('predicts exactly on a perfect link', () => { const s = session({ rtt: 0, jitter: 0, loss: 0 }, 40, {}, 2); expect(s.shots).toBeGreaterThan(20); expect(s.c.stats.reconciles).toBeLessThanOrEqual(3); });
  it.each([['80 ms RTT, 10 ms jitter', { rtt: 80, jitter: 10, loss: 0 }], ['150 ms RTT, 30 ms jitter, 2% loss', { rtt: 150, jitter: 30, loss: 0.02 }]])('stays stable at %s', (_n, link) => {
    const s = session(link, 60); expect(s.c.stats.reconciles).toBeLessThan(25); expect(s.maxPending).toBeLessThan(30); settle(s, link);
    const p = s.room.seats[0]!.player; if (p.alive && s.c.alive) { expect(Math.hypot(p.s.x - s.c.state.x, p.s.z - s.c.state.z)).toBeLessThan(0.02); expect([s.c.state.ammo0, s.c.state.ammo1, s.c.state.res0]).toEqual([p.s.ammo0, p.s.ammo1, p.s.res0]); }
    // Server fired exactly the shots the client predicted (no duplicates, no drops) within in-flight tolerance around deaths.
    let server = 0; for (const w of p.weapons.values()) server += w.shots; expect(Math.abs(server - s.shots)).toBeLessThanOrEqual(12);
    const jumps = s.pops.filter((d) => d > 0.35).length; expect(jumps).toBeLessThan(6);
  });
  it('stays inside the bandwidth budget with 12 players', () => { const s = session({ rtt: 60, jitter: 5, loss: 0 }, 60); const down = s.c.stats.bytesDown / 60 / 1024, up = s.c.stats.bytesUp / 60 / 1024; expect(down).toBeLessThan(35); expect(up).toBeLessThan(12); });
});

describe('room', () => {
  const mk = (rules: Partial<MatchRules> = {}) => new GameRoom({ rules: { ...TEAM_CLASH, warmup: 0, ...rules }, seed: 11, snapEvery: 3, nav: sharedNav, reconnectSeconds: 2 }); const client = () => { const got: unknown[] = []; return { got, send: (d: ArrayBuffer | string) => { if (typeof d === 'string') got.push(JSON.parse(d)); } }; }; const hello = { t: 'hello', v: 1, name: 'x', loadout: DEFAULT_LOADOUTS[0]! } as const;
  it('replaces bots with humans, balances teams, refuses a 13th and a wrong version', () => { const r = mk(); const seats = Array.from({ length: 12 }, () => r.join(client(), hello)); expect(seats.every(Boolean)).toBe(true); expect(r.sim.players.length).toBe(12); expect(r.sim.players.filter((p) => p.bot).length).toBe(0); expect(r.sim.players.filter((p) => p.team === 0).length).toBe(6); const c = client(); expect(r.join(c, hello)).toBeNull(); expect(c.got[0]).toMatchObject({ code: 'full' }); const d = client(); expect(mk().join(d, { ...hello, v: 99 })).toBeNull(); expect(d.got[0]).toMatchObject({ code: 'version' }); });
  it('rejects a tampered loadout and falls back to a legal one', () => { const r = mk(), c = client(), s = r.join(c, { ...hello, loadout: { ...DEFAULT_LOADOUTS[0]!, primary: 'relay' as never } })!; expect(c.got.some((m) => (m as { code?: string }).code === 'loadout')).toBe(true); expect(s.player.kit.weapons[0].id).toBe('jackal'); });
  it('restores the seat and score on reconnect, then backfills with a bot after the grace period', () => { const r = mk(), s = r.join(client(), hello)!; s.player.score = 300; r.drop(s); for (let i = 0; i < 30; i++) r.step(); const back = r.join(client(), { ...hello, token: s.token })!; expect(back.player.score).toBe(300); r.drop(back); for (let i = 0; i < 130; i++) r.step(); expect(r.seats.length).toBe(0); expect(r.sim.players.length).toBe(12); });
  it('kicks a client that floods garbage without harming the room', () => { const r = mk(); let closed = ''; const s = r.join({ send: () => {}, close: (w) => { closed = w; } }, hello)!; for (let i = 0; i < 200; i++) r.receive(s, new ArrayBuffer(3)); expect(closed).toBe('protocol'); r.step(); });
  it('cannot be sped up by sending extra commands', () => { const r = mk({ bots: false }), s = r.join(client(), hello)!; for (let i = 0; i < 90; i++) r.step(); const p = s.player; p.s.x = -53.5; p.s.z = -20; let seq = 0; const z0 = p.s.z; for (let i = 0; i < 60; i++) { r.receive(s, encodeInputs(Array.from({ length: 4 }, () => ({ ...emptyCmd(), seq: ++seq, mz: 1 })))); r.step(); } expect(p.s.z - z0).toBeLessThan(6.6); });
});

describe('full matches', () => {
  it('a bot match reaches a deterministic winner with one result', () => {
    const play = () => { const r = new GameRoom({ rules: { ...TEAM_CLASH, scoreLimit: 20, warmup: 0 }, seed: 21, snapEvery: 3, nav: sharedNav }); r.sim.nav.heat.forEach((h) => h.fill(0)); let results = 0; r.join({ send: (d) => { if (typeof d === 'string' && d.includes('"result"')) results++; } }, { t: 'hello', v: 1, name: 'idle', loadout: DEFAULT_LOADOUTS[0]! }); while (r.sim.phase !== PHASE.POST && r.sim.tick < 40000) r.step(); for (let i = 0; i < 60; i++) r.step(); return { res: r.result!, results }; };
    const a = play(), b = play(); expect(a.results).toBe(1); expect(a.res.winner).toBeGreaterThanOrEqual(0); expect(b.res).toEqual(a.res); const k = (t: number) => a.res.players.filter((p) => p.team === t).reduce((n, p) => n + p.kills, 0); expect([k(0), k(1)]).toEqual(a.res.score);
  });
});
