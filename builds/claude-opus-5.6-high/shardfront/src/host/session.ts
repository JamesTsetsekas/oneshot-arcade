import { def } from '../faction-data';
import type { FromHost, ToHost } from '../network-protocol/messages';
import type { SimEvent } from '../simulation-core/state';
import { TICK_RATE } from '../simulation-core/state';
import { Match, ReplayMatch } from './match';
import { buildSnapshot, buildSummary } from './snapshot';

const STEP_MS = 1000 / TICK_RATE;

/**
 * Message-driven match server. It runs inside a Web Worker for local play; the transport is the
 * only thing that would change for a Node process behind a WebSocket.
 */
export class HostSession {
  private match: Match | null = null;
  private replay: ReplayMatch | null = null;
  private view = 0;
  private reveal = false;
  private paused = false;
  private speed = 1;
  private watch: number[] = [];
  private timer: ReturnType<typeof setTimeout> | null = null;
  private clock = 0;
  private events: SimEvent[] = [];
  private fogDirty = true;
  private reported = false;
  private stepMs = 0;

  constructor(private readonly send: (m: FromHost, transfer?: Transferable[]) => void) {}

  handle(m: ToHost): void {
    try {
      this.dispatch(m);
    } catch (err) {
      this.stop();
      this.send({ t: 'error', message: err instanceof Error ? err.message : String(err) });
    }
  }

  private get sim() { return this.match?.sim ?? this.replay?.sim ?? null; }

  private dispatch(m: ToHost): void {
    switch (m.t) {
      case 'start':
        this.reset();
        this.match = new Match(m.config);
        this.view = Math.max(0, m.config.human);
        this.reveal = m.config.human < 0 || m.config.scenario === 'bench';
        this.begin();
        break;
      case 'replay':
        this.reset();
        this.replay = new ReplayMatch(m.replay);
        this.view = Math.max(0, m.replay.config.human);
        this.begin();
        break;
      case 'cmd':
        if (this.match && !this.paused) this.match.submit(this.view, m.cmd);
        break;
      case 'watch':
        this.watch = m.ids.slice(0, 240);
        break;
      case 'pause':
        this.paused = m.on;
        this.clock = performance.now();
        this.publish();
        break;
      case 'speed':
        this.speed = Math.min(16, Math.max(0.25, m.v));
        break;
      case 'reveal':
        if (this.replay || this.match?.config.scenario !== 'skirmish') { this.reveal = m.on; this.fogDirty = true; }
        break;
      case 'seek':
        this.seek(m.tick);
        break;
      case 'spawn': {
        const s = this.match?.sim;
        if (s && (s.opts.scenario === 'sandbox' || s.opts.scenario === 'bench')) { const d = def(m.type); if (d.kind === 'unit') s.spawnUnit(d, m.owner, m.x, m.z); else s.spawnStructure(d, m.owner, m.x, m.z, true); }
        break;
      }
      case 'stop':
        this.reset();
        break;
    }
  }

  private reset(): void {
    this.stop();
    this.match = null;
    this.replay = null;
    this.reveal = false;
    this.paused = false;
    this.speed = 1;
    this.watch = [];
    this.events = [];
    this.fogDirty = true;
    this.reported = false;
  }

  private stop(): void {
    if (this.timer) clearTimeout(this.timer);
    this.timer = null;
  }

  private begin(): void {
    this.clock = performance.now();
    this.publish();
    this.loop();
  }

  private loop = (): void => {
    const now = performance.now();
    const step = STEP_MS / this.speed;
    if (this.paused) this.clock = now;
    let n = 0;
    try {
      while (now - this.clock >= step && n < Math.max(6, this.speed * 2)) { this.clock += step; this.advance(); n++; }
    } catch (err) {
      this.stop();
      this.send({ t: 'error', message: err instanceof Error ? err.message : String(err) });
      return;
    }
    // After a long stall, resume from now rather than fast-forwarding through it.
    if (now - this.clock > step * 6) this.clock = now;
    if (n) this.publish();
    this.timer = setTimeout(this.loop, Math.max(1, step - (performance.now() - this.clock)));
  };

  private advance(): void {
    const s = this.sim;
    if (!s || s.over || this.replay?.done) return;
    const t0 = performance.now();
    if (this.match) this.match.step(); else this.replay!.step();
    this.stepMs = this.stepMs * 0.95 + (performance.now() - t0) * 0.05;
    for (const e of s.events) this.events.push(e);
    if (s.tick % 4 === 0) this.fogDirty = true;
  }

  private publish(): void {
    const s = this.sim;
    if (!s) return;
    const snap = buildSnapshot(s, this.view, this.reveal, this.events, this.watch, this.fogDirty);
    this.fogDirty = false;
    this.events = [];
    const msg = { ...snap, speed: this.speed, paused: this.paused, stepMs: this.stepMs };
    this.send(msg, [msg.rows.buffer, msg.projectiles.buffer, msg.zones.buffer, ...(msg.fog ? [msg.fog.buffer] : [])] as Transferable[]);
    const done = s.over || this.replay?.done;
    if (done && !this.reported) {
      this.reported = true;
      this.send({ t: 'over', summary: buildSummary(s, this.view), replay: this.match?.replay() ?? null, desyncAt: this.replay?.desyncAt ?? -1 });
    }
  }

  private seek(tick: number): void {
    if (this.replay && this.replay.sim.tick > tick) { this.replay = new ReplayMatch(this.replay.rec); this.reported = false; }
    const s = this.sim;
    if (!s) return;
    while (s.tick < tick && !s.over && !this.replay?.done) this.advance();
    this.events = this.events.slice(-40);
    this.clock = performance.now();
    this.fogDirty = true;
    this.publish();
  }
}
