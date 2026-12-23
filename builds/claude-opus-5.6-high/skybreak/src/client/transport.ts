import { decodeServer, encodeClient } from '../shared/codec';
import type { ClientMsg, ServerMsg } from '../shared/protocol';

export interface Transport {
  readonly kind: 'local' | 'socket' | 'test';
  onMessage: (m: ServerMsg) => void; onState: (s: 'open' | 'closed', why?: string) => void;
  send(m: ClientMsg): void; close(): void; pump?(now: number): void;
}

/** The bundled server running in a Web Worker. One worker is reused for every match. */
export class WorkerTransport implements Transport {
  readonly kind = 'local';
  onMessage: (m: ServerMsg) => void = () => {}; onState: (s: 'open' | 'closed', why?: string) => void = () => {};
  private w: Worker; readonly ready: Promise<number>; onStats: ((s: { p50: number; p95: number; n: number }) => void) | null = null;
  constructor() {
    this.w = new Worker(new URL('../server/worker.ts', import.meta.url), { type: 'module' });
    this.ready = new Promise((ok, bad) => {
      this.w.onerror = (e) => { bad(new Error(e.message || 'The match server could not start.')); this.onState('closed', 'The match server stopped.'); };
      this.w.onmessage = (e) => { const m = e.data; if (m.t === 'ready') ok(m.mapHash); else if (m.t === 'fatal') bad(new Error(m.why)); else if (m.t === 'stats') this.onStats?.(m); else this.onMessage(m); };
    });
  }
  send(m: ClientMsg): void { this.w.postMessage(m); }
  stats(): Promise<{ p50: number; p95: number; n: number }> { return new Promise((r) => { this.onStats = r; this.w.postMessage({ t: 'stats' }); }); }
  close(): void { this.w.postMessage({ t: 'leave' }); }
}

export class SocketTransport implements Transport {
  readonly kind = 'socket';
  onMessage: (m: ServerMsg) => void = () => {}; onState: (s: 'open' | 'closed', why?: string) => void = () => {};
  private ws: WebSocket | null = null; private dead = false; private tries = 0;
  constructor(readonly url: string) { this.open(); }
  private open(): void {
    const ws = this.ws = new WebSocket(this.url);
    ws.onopen = () => { this.tries = 0; this.onState('open'); };
    ws.onmessage = (e) => this.onMessage(decodeServer(e.data as string));
    ws.onclose = () => { if (this.dead) return; this.onState('closed', 'Connection to the game server was lost.'); if (this.tries++ < 6) setTimeout(() => { if (!this.dead) this.open(); }, 700 * this.tries); };
  }
  send(m: ClientMsg): void { if (this.ws?.readyState === WebSocket.OPEN) this.ws.send(encodeClient(m)); }
  close(): void { this.dead = true; this.send({ t: 'leave' }); this.ws?.close(); }
}

/** Network lab: delays, jitters and drops traffic. Inputs and snapshots are lossy; events and actions behave like a retransmitting stream. */
export class LabTransport implements Transport {
  readonly kind = 'test';
  onMessage: (m: ServerMsg) => void = () => {}; onState: (s: 'open' | 'closed', why?: string) => void = () => {};
  private q: { at: number; up: boolean; m: ClientMsg | ServerMsg }[] = []; private now = 0; private lastEv = 0; dropped = 0; private seed = 99;
  constructor(readonly inner: Transport, readonly rtt: number, readonly jitter: number, readonly loss: number) {
    inner.onMessage = (m) => {
      if (m.t === 'snap') { if (this.lost()) return; this.q.push({ at: this.now + this.delay(), up: false, m }); return; }
      let at = this.now + this.delay(); if (this.lost()) at += this.rtt * 1.5; at = Math.max(at, this.lastEv); this.lastEv = at; this.q.push({ at, up: false, m });
    };
    inner.onState = (s, w) => this.onState(s, w);
  }
  private rnd(): number { this.seed = (this.seed * 48271) % 2147483647; return this.seed / 2147483647; }
  private lost(): boolean { const l = this.rnd() < this.loss; if (l) this.dropped++; return l; }
  private delay(): number { return this.rtt / 2 + (this.rnd() - 0.5) * 2 * this.jitter; }
  send(m: ClientMsg): void { if ((m.t === 'in' || m.t === 'act') && this.lost()) return; this.q.push({ at: this.now + this.delay(), up: true, m }); }
  pump(now: number): void {
    this.now = now; if (!this.q.length) return;
    const due = this.q.filter((e) => e.at <= now).sort((a, b) => a.at - b.at); this.q = this.q.filter((e) => e.at > now);
    for (const e of due) if (e.up) this.inner.send(e.m as ClientMsg); else this.onMessage(e.m as ServerMsg);
  }
  close(): void { this.q.length = 0; this.inner.close(); }
}
