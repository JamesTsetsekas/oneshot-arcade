import { describe, expect, it } from 'vitest';
import type { Command, Envelope, Snapshot } from '../src/protocol/types';
import { Rng } from '../src/sim/rng';
import { Room } from '../src/sim/room';
import { makeConfig } from '../src/sim/setup';
import { config } from './helpers';

/** Lossy link: 120 ms RTT, 20 ms jitter (so packets reorder), 1% loss both ways, and occasional duplicates. */
class Link {
  private q: { at: number; seq: number; run: () => void }[] = []; private n = 0; sent = 0; lost = 0;
  constructor(private r: Rng, private loss = 0.01) {}
  send(now: number, run: () => void) { this.sent++; if (this.r.next() < this.loss) { this.lost++; return; } const d = () => 0.06 + (this.r.next() - 0.5) * 0.02; this.q.push({ at: now + d(), seq: this.n++, run }); if (this.r.next() < 0.02) this.q.push({ at: now + d(), seq: this.n++, run }); }
  pump(now: number) { const due = this.q.filter((p) => p.at <= now).sort((a, b) => a.at - b.at || a.seq - b.seq); this.q = this.q.filter((p) => p.at > now); for (const p of due) p.run(); }
}
/** Reference client: keeps unacknowledged envelopes and resends them, ignores stale snapshots. */
class Client {
  seq = 1; unacked = new Map<number, { env: Envelope; at: number }>(); last: Snapshot | null = null; stale = 0;
  constructor(readonly up: Link, readonly down: Link, readonly room: Room, readonly seat: number) {}
  send(now: number, cmd: Command) { const env = { seq: this.seq++, cmd }; this.unacked.set(env.seq, { env, at: now }); this.up.send(now, () => this.room.receive(this.seat, env)); return env.seq; }
  tick(now: number) { this.up.pump(now); this.down.pump(now); for (const p of this.unacked.values()) if (now - p.at > 0.25) { p.at = now; this.up.send(now, () => this.room.receive(this.seat, p.env)); } }
  deliver(now: number, s: Snapshot) { this.down.send(now, () => { if (this.last && s.tick <= this.last.tick) { this.stale++; return; } this.last = s; for (const k of [...this.unacked.keys()]) if (k <= s.ack) this.unacked.delete(k); }); }
}
const duel = () => { const room = new Room(config(['suri'], ['kesh'], { mode: 'unranked' })); room.world.flags = { waves: false, camps: false, objectives: false, passiveGold: false }; return room; };

describe('command stream', () => {
  it('120 ms RTT, 20 ms jitter, 1% loss: every command applies once, in order', () => {
    const room = duel(), w = room.world, r = new Rng(77), up = new Link(r), c = new Client(up, new Link(r), room, 0), log: number[] = []; let casts = 0; const real = w.command.bind(w);
    w.command = (u, cmd) => { if (cmd.c === 'move') log.push(Math.round(cmd.x * 1000)); const e = real(u, cmd); if (cmd.c === 'cast' && !e) casts++; return e; };
    const u = w.heroes[0]; while (u.hero!.level < 9) w.giveXp(u, 300); let n = 0, wanted = 0; c.send(0, { c: 'rank', slot: 'Q' });
    for (let k = 0; k < 30 * 120; k++) { const now = k / 30; if (k % 4 === 0) c.send(now, { c: 'move', x: ++n / 1000, z: 0 }); if (k > 30 && k % 270 === 0) { wanted++; u.res = u.stats.res; c.send(now, { c: 'cast', slot: 'Q', x: 0, z: 0 }); } c.tick(now); room.step(); if (k % 2 === 0) c.deliver(now, room.snapshot(0)); }
    for (let k = 0; k < 60; k++) { const now = 120 + k / 30; c.tick(now); room.step(); c.deliver(now, room.snapshot(0)); }
    expect(up.lost).toBeGreaterThan(0); expect(log).toEqual(Array.from({ length: n }, (_, i) => i + 1)); expect(casts).toBe(wanted); expect(c.unacked.size).toBe(0); expect(c.last!.ack).toBe(c.seq - 1);
  });
  it('replayed, future and malformed envelopes are ignored', () => { const room = duel(), w = room.world; let n = 0; const real = w.command.bind(w); w.command = (u, c) => { n++; return real(u, c); }; const e: Envelope = { seq: 1, cmd: { c: 'stop' } }; for (let i = 0; i < 5; i++) { room.receive(0, e); room.step(); } expect(n).toBe(1); room.receive(0, { seq: 9999, cmd: { c: 'stop' } }); room.receive(0, { seq: NaN, cmd: { c: 'stop' } }); room.receive(9, e); room.receive(0, { seq: 3, cmd: { c: 'stop' } }); room.step(); expect(n).toBe(1); room.receive(0, { seq: 2, cmd: { c: 'stop' } }); room.step(); expect(n).toBe(3); });
  it('hostile payloads cannot corrupt the world', () => { const room = duel(), w = room.world, u = w.heroes[0]; const bad = [{ c: 'move', x: NaN, z: 0 }, { c: 'move', x: Infinity, z: -Infinity }, { c: 'cast', slot: 'Z', x: 0, z: 0 }, { c: 'cast', slot: 'Q' }, { c: 'item', i: 99, x: 0, z: 0 }, { c: 'item', i: -1, x: 0, z: 0 }, { c: 'sell', i: 77 }, { c: 'buy', id: '__proto__' }, { c: 'rank', slot: 'constructor' }, { c: 'attack', id: u.id }, { c: 'practice', op: 'gold' }, { c: 'talent', i: 5, x: 0, z: 0 }, { c: 'nonsense' }, null] as unknown as Command[]; const g = u.hero!.gold; bad.forEach((cmd, i) => { room.receive(0, { seq: i + 1, cmd }); expect(() => room.step(), JSON.stringify(cmd)).not.toThrow(); }); for (let i = 0; i < 30; i++) room.step(); expect(Number.isFinite(u.x) && Number.isFinite(u.z)).toBe(true); expect(u.hero!.gold).toBe(g); });
  it('floods are throttled and pings are rate limited', () => { const room = duel(), w = room.world; let n = 0; const real = w.command.bind(w); w.command = (u, c) => { n++; return real(u, c); }; for (let i = 1; i <= 200; i++) room.receive(0, { seq: i, cmd: i <= 20 ? { c: 'ping', k: 'assist', x: 0, z: 0 } : { c: 'stop' } }); room.step(); expect(n).toBeLessThanOrEqual(30); for (let i = 0; i < 10; i++) room.step(); const pings = room.snapshot(0).events.filter((e) => e.e === 'ping').length; expect(pings).toBe(5); });
});
describe('reconnect', () => {
  it('a caretaker bot takes over after 20 s, and the player gets full state back', () => {
    const room = new Room(config(['suri'], ['kesh'], { mode: 'unranked' })), w = room.world, u = w.heroes[0]; room.receive(0, { seq: 1, cmd: { c: 'buy', id: 'road_knife' } }); room.step(); expect(u.hero!.items[0]?.id).toBe('road_knife'); room.disconnect(0);
    for (let i = 0; i < 30 * 19; i++) room.step(); expect(room.seats[0].bot).toBeNull(); for (let i = 0; i < 30 * 10; i++) room.step(); expect(room.seats[0].bot).not.toBeNull(); const x = u.x; for (let i = 0; i < 150; i++) room.step(); expect(Math.abs(u.x - x)).toBeGreaterThan(1);
    const next = room.reconnect(0); expect(next).toBe(2); const s = room.snapshot(0); expect(room.seats[0].bot).toBeNull(); expect(s.me!.items[0]?.id).toBe('road_knife'); expect(s.units.some((q) => q.i === u.id)).toBe(true); expect(s.heroes.length).toBe(2); room.receive(0, { seq: next, cmd: { c: 'stop' } }); room.step(); expect(room.snapshot(0).ack).toBe(2);
  });
});
describe('six human seats', () => {
  it('draft six different clients into one room and play to one shared victory', () => {
    const cfg = makeConfig({ seed: 11, hero: 'suri' }); cfg.seats.forEach((s) => (s.bot = null)); const room = new Room(cfg), w = room.world; const r = new Rng(4), cs = cfg.seats.map((_, i) => new Client(new Link(r), new Link(r), room, i)); w.flags.objectives = false; const ends = cs.map(() => 0); let k = 0;
    const step = () => { const now = k / 30; for (const c of cs) c.tick(now); room.step(); if (k % 3 === 0) cs.forEach((c, i) => { const s = room.snapshot(i); ends[i] += s.events.filter((e) => e.e === 'end').length; c.deliver(now, s); }); k++; };
    cs.forEach((c) => { c.send(0, { c: 'rank', slot: 'Q' }); c.send(0, { c: 'buy', id: 'road_knife' }); }); for (let i = 0; i < 60; i++) step(); for (const h of w.heroes) { expect(h.hero!.ranks.Q).toBe(1); expect(h.hero!.items[0]?.id).toBe('road_knife'); }
    // Blue are made strong enough that ordinary attack-move orders decide the match.
    for (const h of w.heroes) if (h.team === 0) while (h.hero!.level < 12) w.giveXp(h, 500); const buff = w.refresh.bind(w); w.refresh = (u) => { buff(u); if (u.hero && u.team === 0) { u.stats.ad += 900; u.stats.hp += 20000; } }; for (const h of w.heroes) { w.refresh(h); h.hp = h.maxHp; }
    while (!w.over && k < 30 * 600) { if (k % 30 === 0) cs.forEach((c, i) => { const h = w.heroes[i], lane = i % 2 ? 'lower' : 'upper', t = w.structures.filter((s) => s.alive && s.team !== h.team && w.structVulnerable(s)).sort((a, b) => (a.st!.def.lane === 'upper' ? 0 : 1) - (b.st!.def.lane === 'upper' ? 0 : 1))[0]; void lane; if (h.alive && h.team === 0 && t) c.send(k / 30, Math.hypot(t.x - h.x, t.z - h.z) < 9 ? { c: 'attack', id: t.id } : { c: 'amove', x: t.x, z: t.z }); }); step(); }
    expect(w.over?.winner).toBe(0); for (let i = 0; i < 90; i++) step(); expect(ends).toEqual([1, 1, 1, 1, 1, 1]); for (const c of cs) expect(c.last!.over!.winner).toBe(0); expect(w.over!.heroes.length).toBe(6);
  }, 60000);
});
