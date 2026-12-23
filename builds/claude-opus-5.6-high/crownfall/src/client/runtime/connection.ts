import type { Command, MatchConfig, Snapshot, ToClient, ToServer } from '../../protocol/types';

/** Client end of the match link. Today it talks to a Web Worker; the message shapes are socket-ready. */
export class Connection {
  private w: Worker; private seq = 1; onSnap: (s: Snapshot) => void = () => {}; onError: (code: string, text: string) => void = () => {}; paused = false; speed = 1; private started = false; private early: Command[] = [];
  constructor() {
    this.w = new Worker(new URL('../../worker/sim.worker.ts', import.meta.url), { type: 'module' });
    this.w.onmessage = (e: MessageEvent<ToClient>) => { const d = e.data; if (d.m === 'snap') this.onSnap(d.s); else if (d.m === 'error') this.onError(d.code, d.text); };
    this.w.onerror = (e) => this.onError('crash', e.message || 'The match worker failed to start');
  }
  private post(m: ToServer) { this.w.postMessage(m); }
  /** Commands issued before the room exists are held so sequence numbers never start with a gap. */
  start(config: MatchConfig, seat = 0) { this.post({ m: 'start', config, seat }); this.started = true; for (const c of this.early.splice(0)) this.send(c); }
  send(cmd: Command) { if (!this.started) { this.early.push(cmd); return; } this.post({ m: 'cmd', env: { seq: this.seq++, cmd } }); }
  pause(on: boolean) { this.paused = on; this.post({ m: 'pause', on }); }
  setSpeed(x: number) { this.speed = x; this.post({ m: 'speed', x }); }
  close() { this.post({ m: 'stop' }); this.w.terminate(); }
}
