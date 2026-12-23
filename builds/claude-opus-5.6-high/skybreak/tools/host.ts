/** Optional LAN host: `npm run host [port]`, then open the game with `?server=ws://127.0.0.1:5955`. */
import { WebSocketServer } from 'ws';
import { decodeClient, encodeServer } from '../src/shared/codec';
import { Room } from '../src/server/room';
import { buildWorld } from '../src/shared/world/layout';
import { NavGrid } from '../src/shared/world/nav';

const port = Number(process.argv[2] ?? 5955), address = process.env.HOST ?? '127.0.0.1';
const world = buildWorld(), room = new Room(world, new NavGrid(world), true);
const wss = new WebSocketServer({ port, host: address, maxPayload: 32 * 1024 });
wss.on('connection', (ws) => {
  const id = room.connect((m) => { if (ws.readyState === ws.OPEN && ws.bufferedAmount < 1 << 20) ws.send(encodeServer(m)); });
  ws.on('message', (d) => { try { room.handle(id, decodeClient(String(d))); } catch { ws.close(1003, 'bad message'); } });
  ws.on('close', () => room.disconnect(id)); ws.on('error', () => ws.close());
});
let last = performance.now();
setInterval(() => { const now = performance.now(); room.advance((now - last) / 1000); last = now; }, 5);
console.log(`Skybreak host on ws://${address}:${port} (map ${world.mapHash})`);
