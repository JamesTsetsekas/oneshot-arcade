
import type { ClientMsg } from '../shared/protocol';
import { buildWorld } from '../shared/world/layout';
import { NavGrid } from '../shared/world/nav';
import { Room } from './room';

/** The authoritative server for offline play, isolated from the page in its own thread. */
type DevMsg = { t: 'stats' } | { t: 'warp'; s: number } | { t: 'put'; sim: Record<string, unknown> };
const scope = self as unknown as { postMessage(m: unknown): void; onmessage: ((e: MessageEvent<ClientMsg | DevMsg>) => void) | null };
try {
  const world = buildWorld(), room = new Room(world, new NavGrid(world), false);
  const id = room.connect((m) => scope.postMessage(m));
  scope.onmessage = (e: MessageEvent<ClientMsg | DevMsg>) => {
    // The page only sends these when opened with ?debug.
    if (e.data.t === 'stats') { const v = room.match?.tickMs.slice().sort((a, b) => a - b) ?? []; scope.postMessage({ t: 'stats', p50: v[v.length >> 1] ?? 0, p95: v[Math.floor(v.length * 0.95)] ?? 0, n: v.length }); return; }
    if (e.data.t === 'warp') { for (let i = 0; i < e.data.s * 30 && room.match && room.match.phase !== 'ended'; i++) room.match.step(); return; } // debug hook: fast-forward
    if (e.data.t === 'put') { const a = room.match?.sessions.get(id)?.actor; if (a) Object.assign(a.sim, e.data.sim); return; } // debug hook: place the player for capture and traversal checks
    room.handle(id, e.data);
  };
  let last = performance.now();
  setInterval(() => { const now = performance.now(); room.advance((now - last) / 1000); last = now; }, 5);
  scope.postMessage({ t: 'ready', mapHash: world.mapHash });
} catch (err) { scope.postMessage({ t: 'fatal', why: err instanceof Error ? err.message : String(err) }); }
