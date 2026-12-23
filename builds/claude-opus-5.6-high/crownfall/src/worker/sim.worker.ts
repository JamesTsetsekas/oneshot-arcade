/// <reference lib="webworker" />
import { DT, PROTOCOL_VERSION, RULESET_VERSION } from '../content/constants';
import type { ToClient, ToServer } from '../protocol/types';
import { Room } from '../sim/room';

/** Hosts the authoritative room off the main thread. Only filtered snapshots leave this file. */
const post = (m: ToClient) => (self as unknown as DedicatedWorkerGlobalScope).postMessage(m);
let room: Room | null = null, seat = 0, speed = 1, last = 0, acc = 0, timer: ReturnType<typeof setInterval> | null = null;

function loop() {
  const now = performance.now(); let dt = (now - last) / 1000; last = now; if (!room || room.paused) return;
  dt = Math.min(dt, 0.25); acc += dt * speed; let n = 0;
  try { while (acc >= DT && n < 10 * Math.max(1, speed)) { room.step(); acc -= DT; n++; } } catch (e) { post({ m: 'error', code: 'crash', text: String((e as Error)?.stack ?? e) }); room = null; return; }
  if (acc > 1) acc = 0; if (n) post({ m: 'snap', s: room.snapshot(seat) });
}
self.onmessage = (ev: MessageEvent<ToServer>) => {
  const d = ev.data;
  switch (d.m) {
    case 'start':
      if (d.config.ruleset !== RULESET_VERSION) { post({ m: 'error', code: 'version', text: `Ruleset ${d.config.ruleset} does not match ${RULESET_VERSION}` }); return; }
      room = new Room(d.config); seat = d.seat; speed = 1; acc = 0; last = performance.now(); if (timer) clearInterval(timer); timer = setInterval(loop, 1000 / 60); post({ m: 'ready', version: PROTOCOL_VERSION, ruleset: RULESET_VERSION }); post({ m: 'snap', s: room.snapshot(seat) }); break;
    case 'cmd': room?.receive(seat, d.env); break;
    case 'pause': if (room) { room.paused = d.on; last = performance.now(); } break;
    case 'speed': speed = Math.max(0.1, Math.min(8, d.x)); break;
    case 'stop': if (timer) clearInterval(timer); timer = null; room = null; break;
  }
};
