/** Hosts the authoritative room off the main thread. Single-player talks to it exactly like a remote server. */
import { DT, SNAPSHOT_EVERY } from '../content/rules';
import type { Cmd, JoinOptions, Request } from '../protocol/types';
import { Room } from '../sim/room';

export type ToServer = { t: 'join'; o: JoinOptions } | { t: 'cmds'; c: Cmd[] } | { t: 'req'; r: Request } | { t: 'leave' };
const ctx = self as unknown as DedicatedWorkerGlobalScope;
let room: Room | null = null, id = -1, last = 0, acc = 0; const cost: number[] = [];
ctx.onmessage = (e: MessageEvent<ToServer>) => {
  const m = e.data;
  if (m.t === 'join') { room = new Room({ mode: m.o.mode, format: m.o.format, difficulty: m.o.difficulty, seed: m.o.seed }); id = room.start([{ name: m.o.name, side: m.o.side }])[0]; room.join(id); last = performance.now(); acc = 0; ctx.postMessage({ t: 'joined', id, hash: room.mapHash }); } else if (!room) return; else if (m.t === 'cmds') room.pushCmds(id, m.c); else if (m.t === 'req') room.request(id, m.r); else room = null;
};
setInterval(() => {
  if (!room) return; const now = performance.now(); acc = Math.min(0.25, acc + (now - last) / 1000); last = now;
  const wasPaused = room.paused; let ran = 0;
  while (acc >= DT) {
    acc -= DT; const n = room.fast ? 5 : 1;
    for (let k = 0; k < n; k++) { const t = performance.now(); room.step(); cost.push(performance.now() - t); if (cost.length > 640) cost.shift(); }
    if (++ran && (room.tick % SNAPSHOT_EVERY === 0 || room.fast || wasPaused)) ctx.postMessage({ t: 'snap', s: room.snapshot(id), ms: p95() });
  }
}, 4);
let cached = 0, at = 0;
function p95() { if (++at % 32 === 1 && cost.length) cached = [...cost].sort((a, b) => a - b)[Math.floor(cost.length * 0.95)]; return cached; }
