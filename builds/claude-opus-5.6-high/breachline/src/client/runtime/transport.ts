import type { Frame, GameRoom, Seat } from '../../shared/net/room';
import type { ClientJson } from '../../shared/net/protocol';
import { Rng } from '../../shared/math';

/** What the network client needs from any connection. */
export interface Transport { send(d: Frame): void; close(): void; onFrame: (d: Frame) => void; onClose: (why: string) => void; readonly kind: 'local' | 'online' }

export interface LinkSim { rtt: number; jitter: number; loss: number }
export const NO_LAG: LinkSim = { rtt: 0, jitter: 0, loss: 0 };

/**
 * Ordered, reliable link with delay, jitter and loss. Loss costs a retransmission delay and head-of-line blocking,
 * which is what a WebSocket actually experiences.
 */
class LagQueue {
  private q: { at: number; d: Frame }[] = []; private last = 0;
  constructor(private readonly link: LinkSim, private readonly rng: Rng, private readonly out: (d: Frame) => void) {}
  push(d: Frame, now: number) {
    const l = this.link; let at = now + l.rtt / 2 + (l.jitter ? this.rng.next() * l.jitter : 0);
    if (l.loss && this.rng.chance(l.loss)) at += Math.max(60, l.rtt * 1.2);
    this.last = at = Math.max(at, this.last); this.q.push({ at, d });
  }
  pump(now: number) { while (this.q.length && this.q[0]!.at <= now) this.out(this.q.shift()!.d); }
}

/** Runs an authoritative room inside the page and speaks the real protocol to it. */
export class LocalTransport implements Transport {
  readonly kind = 'local'; onFrame: (d: Frame) => void = () => {}; onClose: (why: string) => void = () => {};
  private seat: Seat | null = null; private readonly up: LagQueue; private readonly down: LagQueue; now = 0;
  constructor(readonly room: GameRoom, readonly link: LinkSim = NO_LAG, private readonly team?: 0 | 1, private readonly owned?: ReadonlySet<string>) {
    const rng = new Rng(9001);
    this.down = new LagQueue(link, rng, (d) => this.onFrame(d));
    this.up = new LagQueue(link, rng, (d) => {
      if (this.seat) this.room.receive(this.seat, d);
      else if (typeof d === 'string') this.seat = this.room.join({ send: (f) => this.down.push(f, this.now) }, JSON.parse(d) as ClientJson, this.owned, this.team);
    });
  }
  send(d: Frame) { this.up.push(d, this.now); if (!this.link.rtt && !this.link.jitter) this.up.pump(this.now); }
  close() { this.seat = null; }
  /** One 60 Hz server tick. */
  step(dtMs: number) { this.now += dtMs; this.up.pump(this.now); this.room.step(); this.down.pump(this.now); }
}

export class SocketTransport implements Transport {
  readonly kind = 'online'; onFrame: (d: Frame) => void = () => {}; onClose: (why: string) => void = () => {};
  private queue: Frame[] = []; private closed = false;
  constructor(private readonly ws: WebSocket) {
    ws.binaryType = 'arraybuffer';
    ws.addEventListener('open', () => { for (const d of this.queue) ws.send(d); this.queue = []; });
    ws.addEventListener('message', (e) => this.onFrame(e.data as Frame));
    ws.addEventListener('close', () => { if (!this.closed) { this.closed = true; this.onClose('The connection to the server dropped.'); } });
  }
  send(d: Frame) { if (this.ws.readyState === 1) this.ws.send(d); else if (this.ws.readyState === 0) this.queue.push(d); }
  close() { this.closed = true; this.ws.close(); }
}
