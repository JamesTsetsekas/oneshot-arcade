import { WebSocket } from 'ws';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { startServer } from '../server/server';
import { NetClient } from '../src/client/runtime/net';
import { SocketTransport } from '../src/client/runtime/transport';
import { DEFAULT_LOADOUTS } from '../src/shared/content/loadout';
import { BTN, emptyCmd } from '../src/shared/sim/player';

type Server = Awaited<ReturnType<typeof startServer>>; let srv: Server; const url = () => `ws://127.0.0.1:${srv.port}`;
const open = (name: string, token?: string) => new NetClient(new SocketTransport(new WebSocket(url()) as unknown as globalThis.WebSocket), name, DEFAULT_LOADOUTS[0]!, token);
const until = async (f: () => boolean, ms = 4000) => { const t = Date.now(); while (!f() && Date.now() - t < ms) await new Promise((r) => setTimeout(r, 5)); return f(); };
beforeAll(async () => { srv = await startServer({ port: 0, quiet: true, rules: { warmup: 0.3 } }); }); afterAll(() => srv.close());

describe('match server over real sockets', () => {
  it('runs twelve clients in one room, in step, inside the tick and bandwidth budget', async () => {
    const cs = Array.from({ length: 12 }, (_, i) => open(`P${i}`)); expect(await until(() => cs.every((c) => c.ready))).toBe(true); expect(srv.rooms.length).toBe(1); expect(srv.rooms[0]!.room.humans).toBe(12); expect(new Set(cs.map((c) => c.id)).size).toBe(12); expect(cs.filter((c) => c.team === 0).length).toBe(6);
    const cmd = emptyCmd(), t0 = performance.now(); let done = 0; await new Promise<void>((r) => { const h = setInterval(() => { const want = Math.floor((performance.now() - t0) * 0.06); while (done < want) { cs.forEach((c, i) => { cmd.mz = 1; cmd.mx = Math.sin(done * 0.02 + i); cmd.yaw = c.state.yaw + 0.01 * Math.sin(done * 0.03 + i); cmd.buttons = done % 40 < 12 ? BTN.FIRE : 0; c.tick(cmd); c.update(1 / 60); }); done++; } if (done >= 300) { clearInterval(h); r(); } }, 4); });
    const secs = 5, down = cs.map((c) => c.stats.bytesDown / secs / 1024), up = cs.map((c) => c.stats.bytesUp / secs / 1024); expect(Math.max(...down)).toBeLessThan(40); expect(Math.max(...up)).toBeLessThan(12); expect(srv.p95()).toBeLessThan(4);
    const sim = srv.rooms[0]!.room.sim; for (const c of cs) { const p = sim.players.find((q) => q.id === c.id)!; if (p.alive && c.alive) expect(Math.hypot(p.s.x - c.state.x, p.s.z - c.state.z)).toBeLessThan(2.5); } expect(cs.every((c) => c.stats.snaps > 60)).toBe(true); for (const c of cs) c.close();
  }, 20000);
  it('gives a dropped player the same seat back', async () => {
    const a = open('Back'); expect(await until(() => a.ready)).toBe(true); const id = a.id, token = a.token; a.close(); await new Promise((r) => setTimeout(r, 80)); const b = open('Back', token); expect(await until(() => b.ready)).toBe(true); expect(b.id).toBe(id); b.close();
  });
  it('refuses strangers who do not say hello, and answers health checks', async () => {
    const w = new WebSocket(url()), code = await new Promise<number>((r) => { w.on('open', () => w.send('{"t":"ping","at":1}')); w.on('close', (c) => r(c)); }); expect(code).toBe(4002); const h = (await (await fetch(`http://127.0.0.1:${srv.port}/health`)).json()) as { ok: boolean }; expect(h.ok).toBe(true);
  });
});
