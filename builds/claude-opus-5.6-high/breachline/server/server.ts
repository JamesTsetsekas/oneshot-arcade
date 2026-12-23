/**
 * Optional authoritative match server. Runs the same GameRoom the browser hosts for bot matches, one process, many rooms.
 * Nothing in single-player depends on it.
 */
import { randomUUID } from 'node:crypto';
import { createServer } from 'node:http';
import type { AddressInfo } from 'node:net';
import { WebSocketServer, type WebSocket } from 'ws';
import { prims } from '../src/shared/content/map';
import { TEAM_CLASH, type MatchRules } from '../src/shared/content/rules';
import { PROTOCOL_VERSION, type ClientJson } from '../src/shared/net/protocol';
import { GameRoom, type Frame, type RoomClient, type Seat } from '../src/shared/net/room';
import { PHASE } from '../src/shared/sim/match';
import { NavGrid } from '../src/shared/sim/nav';
import { World } from '../src/shared/sim/world';

export interface ServerOptions { port: number; host?: string; rules?: Partial<MatchRules>; maxRooms?: number; perAddress?: number; snapEvery?: number; quiet?: boolean }
interface Live { room: GameRoom; emptyFor: number; overFor: number }
const TICK = 1000 / 60;

export async function startServer(o: ServerOptions) {
  const rules: MatchRules = { ...TEAM_CLASH, ...o.rules }, nav = new NavGrid(new World(prims)), rooms: Live[] = [], perIp = new Map<string, number>(), ticks: number[] = []; let made = 0;
  const log = (event: string, data: Record<string, unknown> = {}) => { if (!o.quiet) console.log(JSON.stringify({ t: new Date().toISOString(), event, ...data })); };
  const p95 = () => { const s = [...ticks].sort((a, b) => a - b); return s.length ? s[Math.floor(s.length * 0.95)]! : 0; };
  const http = createServer((q, r) => { if (q.url !== '/health') { r.writeHead(404).end(); return; } r.writeHead(200, { 'content-type': 'application/json', 'cache-control': 'no-store' }).end(JSON.stringify({ ok: true, protocol: PROTOCOL_VERSION, rooms: rooms.length, players: rooms.reduce((n, l) => n + l.room.humans, 0), tickP95Ms: Number(p95().toFixed(3)) })); });
  const wss = new WebSocketServer({ server: http, maxPayload: 8192, perMessageDeflate: false });

  const findRoom = () => { const open = rooms.filter((l) => l.room.joinable).sort((a, b) => b.room.humans - a.room.humans)[0]; if (open) return open.room; if (rooms.length >= (o.maxRooms ?? 8)) return null; const id = `srv-${Date.now().toString(36)}-${++made}`, room = new GameRoom({ rules, seed: Math.floor(Math.random() * 2 ** 31), snapEvery: o.snapEvery ?? 3, nav, id, reconnectSeconds: 30, token: randomUUID }); rooms.push({ room, emptyFor: 0, overFor: 0 }); log('room.open', { id }); return room; };

  wss.on('connection', (ws: WebSocket, req) => {
    const ip = req.socket.remoteAddress ?? '?', n = (perIp.get(ip) ?? 0) + 1; perIp.set(ip, n); let seat: Seat | null = null, room: GameRoom | null = null, pingAt = 0;
    const client: RoomClient = { send: (f: Frame) => { if (ws.readyState !== ws.OPEN) return; if (ws.bufferedAmount > 512 * 1024) { ws.terminate(); return; } ws.send(f); }, close: (why) => ws.close(4001, why) };
    const reject = (code: 'full' | 'version', text: string) => { client.send(JSON.stringify({ t: 'error', code, text })); ws.close(4000, code); }; if (n > (o.perAddress ?? 16)) { reject('full', 'Too many connections from this address.'); }
    const hello = setTimeout(() => { if (!seat) ws.close(4002, 'hello timeout'); }, 5000);
    ws.on('message', (data, binary) => {
      const buf = data as Buffer, frame: Frame = binary ? (buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength) as ArrayBuffer) : buf.toString('utf8'); if (seat && room) { room.receive(seat, frame); return; } if (typeof frame !== 'string') { ws.close(4002, 'hello first'); return; }
      let m: ClientJson; try { m = JSON.parse(frame) as ClientJson; } catch { ws.close(4002, 'bad hello'); return; } if (m?.t !== 'hello') { ws.close(4002, 'hello first'); return; }
      const token = typeof m.token === 'string' ? m.token : undefined; room = (token && rooms.find((l) => l.room.seats.some((s) => s.token === token && !s.client))?.room) || findRoom(); if (!room) { reject('full', 'Every room is busy.'); return; } seat = room.join(client, m); if (!seat) { ws.close(4000, 'refused'); return; } clearTimeout(hello); log('player.join', { room: room.id, seat: seat.player.id, back: !!token });
    });
    const beat = setInterval(() => { if (ws.readyState === ws.OPEN) { pingAt = performance.now(); ws.ping(); } }, 2000); ws.on('pong', () => { if (seat) seat.player.ping = Math.round(performance.now() - pingAt); });
    ws.on('error', () => ws.terminate()); ws.on('close', () => { clearTimeout(hello); clearInterval(beat); const k = (perIp.get(ip) ?? 1) - 1; if (k) perIp.set(ip, k); else perIp.delete(ip); if (seat && room && seat.client === client) { room.drop(seat); log('player.drop', { room: room.id, seat: seat.player.id }); } });
  });

  // Fixed 60 Hz with catch-up, so a late timer never slows the match down.
  let next = performance.now() + TICK; const timer = setInterval(() => {
    let guard = 0; while (performance.now() >= next && guard++ < 6) { next += TICK; const t = performance.now(); for (const l of rooms) l.room.step(); ticks.push(performance.now() - t); if (ticks.length > 1200) ticks.shift(); } if (guard >= 6) next = performance.now() + TICK;
    for (let i = rooms.length - 1; i >= 0; i--) { const l = rooms[i]!; l.emptyFor = l.room.humans ? 0 : l.emptyFor + 1; l.overFor = l.room.sim.phase === PHASE.POST ? l.overFor + 1 : 0; if (l.emptyFor > 32 * 250 || (l.overFor > 0 && l.emptyFor > 500) || l.overFor > 60 * 250) { for (const s of l.room.seats) s.client?.close?.('match over'); rooms.splice(i, 1); log('room.close', { id: l.room.id, score: l.room.sim.score }); } }
  }, 4);
  await new Promise<void>((r, j) => { http.once('error', j); http.listen(o.port, o.host ?? '127.0.0.1', r); }); const port = (http.address() as AddressInfo).port; log('listening', { port, protocol: PROTOCOL_VERSION });
  return { port, rooms, p95, close: () => new Promise<void>((r) => { clearInterval(timer); for (const c of wss.clients) { try { c.send(JSON.stringify({ t: 'error', code: 'shutdown', text: 'The server is closing.' })); } catch { /* gone */ } c.close(1001, 'shutdown'); } setTimeout(() => { for (const c of wss.clients) c.terminate(); wss.close(); http.close(() => r()); }, 250); }) };
}
