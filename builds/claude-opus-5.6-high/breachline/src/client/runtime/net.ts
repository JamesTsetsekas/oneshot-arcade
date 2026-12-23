/** Client side of the netcode: prediction, reconciliation, remote interpolation, event timing. No rendering. */
import { prims } from '../../shared/content/map';
import { DEFAULT_LOADOUTS, type Loadout } from '../../shared/content/loadout';
import { DT, type MatchRules } from '../../shared/content/rules';
import { clamp, lerp, lerpAngle } from '../../shared/math';
import { decodeSnapshot, encodeInputs, PF, PROTOCOL_VERSION, quantizeCmd, type ClientJson, type MatchResult, type NetPlayer, type RosterEntry, type ServerJson, type Snapshot } from '../../shared/net/protocol';
import type { GameEvent } from '../../shared/sim/events';
import { PHASE } from '../../shared/sim/match';
import { copyState, emptyCmd, makeKit, PlayerState, stateError, stepPlayer, type InputCmd, type Kit, type StepSink } from '../../shared/sim/player';
import { World } from '../../shared/sim/world';
import type { Transport } from './transport';

const HIST = 256;
/** Events about you play at once; events about the world wait for the interpolated timeline. */
const IMMEDIATE = new Set<GameEvent['e']>(['hit', 'hurt', 'score', 'flash', 'supportEarned', 'supportDenied', 'pulse', 'recap', 'resupply', 'phase', 'end', 'support']);

export interface RemoteView { id: number; flags: number; x: number; y: number; z: number; yaw: number; pitch: number; crouch: number; weapon: number; vx: number; vz: number; vy: number; health: number; fresh: boolean }
export interface NetStats { reconciles: number; snaps: number; bytesDown: number; bytesUp: number; packets: number; snapAge: number; jitter: number; rtt: number; lastError: number }

export class NetClient {
  readonly world = new World(prims);
  id = -1; team: 0 | 1 = 0; token = ''; rules: MatchRules | null = null; snapEvery = 3; roster = new Map<number, RosterEntry>();
  state = new PlayerState(); prevState = new PlayerState(); kit: Kit; alive = false; result: MatchResult | null = null; error: { code: string; text: string } | null = null; closed = '';
  latest: Snapshot | null = null; private snaps: Snapshot[] = []; renderTick = 0; private lastArrive = 0; private clockTick = 0;
  readonly stats: NetStats = { reconciles: 0, snaps: 0, bytesDown: 0, bytesUp: 0, packets: 0, snapAge: 0, jitter: 0, rtt: 0, lastError: 0 };
  /** Visual correction that decays instead of popping. */
  readonly smooth = { x: 0, y: 0, z: 0 };
  private seq = 0; private readonly cmds: InputCmd[] = Array.from({ length: HIST }, emptyCmd); private readonly states: PlayerState[] = Array.from({ length: HIST }, () => new PlayerState());
  private outbox: InputCmd[] = []; private queue: { tick: number; ev: GameEvent }[] = []; private time = 0; private pingAt = 0; private loadout: Loadout;
  sink: StepSink = {}; batch = 1; onSpawn: () => void = () => {}; private wasAlive = false;

  constructor(readonly transport: Transport, readonly name: string, loadout: Loadout, token?: string) {
    this.loadout = structuredClone(loadout); this.kit = makeKit(this.loadout);
    transport.onFrame = (d) => this.frame(d); transport.onClose = (w) => { this.closed = w; };
    this.sendJson({ t: 'hello', v: PROTOCOL_VERSION, name, loadout: this.loadout, token });
  }
  private sendJson(m: ClientJson) { const s = JSON.stringify(m); this.stats.bytesUp += s.length; this.transport.send(s); }
  setLoadout(l: Loadout) { this.loadout = structuredClone(l); this.sendJson({ t: 'loadout', loadout: this.loadout }); }
  get ready() { return this.id >= 0 && this.latest !== null; }
  get phase() { return this.latest?.phase ?? PHASE.WARMUP; }
  get frozen() { return this.phase === PHASE.WARMUP || this.phase === PHASE.POST; }

  private frame(d: ArrayBuffer | string) {
    if (typeof d !== 'string') { this.stats.bytesDown += d.byteLength; this.snapshot(decodeSnapshot(d)); return; }
    this.stats.bytesDown += d.length; const m = JSON.parse(d) as ServerJson;
    switch (m.t) {
      case 'welcome': this.id = m.id; this.team = m.team; this.token = m.token; this.rules = m.rules; this.snapEvery = m.snapEvery; this.setRoster(m.roster); break;
      case 'roster': this.setRoster(m.roster); break; case 'result': this.result = m.result; break;
      case 'error': this.error = { code: m.code, text: m.text }; if (m.code === 'loadout') { this.loadout = structuredClone(DEFAULT_LOADOUTS[0]!); } break;
      case 'pong': this.stats.rtt = lerp(this.stats.rtt || this.time - m.at, this.time - m.at, 0.3) ; break;
    }
  }
  private setRoster(r: RosterEntry[]) { this.roster = new Map(r.map((e) => [e.id, e])); }

  private snapshot(s: Snapshot) {
    const st = this.stats; st.snaps++; st.packets++;
    const gap = (this.time - this.lastArrive) * 60; if (st.snaps > 3) st.jitter = lerp(st.jitter, Math.abs(gap - this.snapEvery), 0.06);
    this.lastArrive = this.time; this.latest = s; this.snaps.push(s); while (this.snaps.length > 40) this.snaps.shift();
    if (st.snaps === 1) this.renderTick = this.clockTick = s.tick - this.delay; else this.clockTick += clamp(s.tick - this.clockTick, -12, 12) * (Math.abs(s.tick - this.clockTick) > 20 ? 1 : 0.12);
    if (Math.abs(s.tick - this.clockTick) > 30) this.clockTick = s.tick;
    for (const ev of s.events) this.queue.push({ tick: IMMEDIATE.has(ev.e) ? 0 : s.tick, ev });
    for (let i = 0; i < this.world.paneCount; i++) this.world.broken[i] = s.broken & (1 << i) ? 1 : 0;
    const me = s.players.find((p) => p.id === this.id), q = s.self; if (!me || !q) return;
    const alive = (me.flags & PF.ALIVE) !== 0;
    if (alive && !this.wasAlive) {
      this.kit = makeKit(this.loadout); copyState(q.state, this.state); copyState(q.state, this.prevState); this.smooth.x = this.smooth.y = this.smooth.z = 0; this.alive = this.wasAlive = true; this.onSpawn();
      this.replay(q.ack); return;
    }
    this.alive = this.wasAlive = alive; if (!alive) return;
    // Reconcile against what we predicted for the acknowledged input.
    if (q.ack === 0 || this.seq - q.ack >= HIST - 1) return;
    const err = stateError(q.state, this.states[q.ack % HIST]!); st.lastError = err;
    if (err > 0.004) {
      st.reconciles++;
      const ox = this.state.x, oy = this.state.y, oz = this.state.z;
      copyState(q.state, this.state); copyState(q.state, this.states[q.ack % HIST]!); this.replay(q.ack);
      const dx = ox - this.state.x, dy = oy - this.state.y, dz = oz - this.state.z, d = Math.hypot(dx, dy, dz);
      if (d < 1.2) { this.smooth.x += dx; this.smooth.y += dy; this.smooth.z += dz; } else { this.smooth.x = this.smooth.y = this.smooth.z = 0; }
      if (d > 0.2) copyState(this.state, this.prevState);
    }
  }
  private replay(ack: number) { for (let n = Math.max(ack + 1, this.seq - HIST + 2); n <= this.seq; n++) { stepPlayer(this.state, this.cmds[n % HIST]!, this.kit, this.world, undefined, this.frozen); copyState(this.state, this.states[n % HIST]!); } }

  private get delay() { return this.snapEvery + 1 + Math.min(9, this.stats.jitter * 1.6); }

  /** One 60 Hz client tick: predict, remember, send. */
  tick(input: Pick<InputCmd, 'buttons' | 'mx' | 'mz' | 'yaw' | 'pitch' | 'slot' | 'support'>) {
    if (!this.ready) return;
    const n = ++this.seq, c = this.cmds[n % HIST]!;
    Object.assign(c, input); c.seq = n; c.viewTick = this.renderTick; quantizeCmd(c); c.viewTick = Math.fround(c.viewTick);
    copyState(this.state, this.prevState);
    if (this.alive) stepPlayer(this.state, c, this.kit, this.world, this.sink, this.frozen);
    copyState(this.state, this.states[n % HIST]!);
    this.outbox.push({ ...c });
    if (this.outbox.length >= this.batch) { const b = encodeInputs(this.outbox); this.stats.bytesUp += b.byteLength; this.outbox.length = 0; this.transport.send(b); }
  }

  /** Per-frame clock advance. */
  update(dt: number) {
    this.time += dt; if (!this.latest) return;
    this.clockTick += dt * 60; const target = this.clockTick - this.delay, e = target - this.renderTick - dt * 60;
    this.renderTick += dt * 60 + (Math.abs(e) > 20 ? e : clamp(e * 0.08, -0.3, 0.3)); this.stats.snapAge = (this.time - this.lastArrive) * 1000;
    const k = Math.exp(-14 * dt); this.smooth.x *= k; this.smooth.y *= k; this.smooth.z *= k;
    if (this.transport.kind === 'online' && this.time > this.pingAt) { this.pingAt = this.time + 1; this.sendJson({ t: 'ping', at: this.time }); }
  }
  pumpEvents(fn: (e: GameEvent) => void) {
    let i = 0; for (const q of this.queue) if (q.tick <= this.renderTick + 0.5) fn(q.ev); else this.queue[i++] = q; this.queue.length = i;
  }

  /** Interpolated remote pose; extrapolates at most 80 ms, then freezes. */
  sample(id: number, out: RemoteView): boolean {
    const t = this.renderTick; let a: NetPlayer | undefined, b: NetPlayer | undefined, ta = 0, tb = 0;
    for (let i = this.snaps.length - 1; i >= 0; i--) { const s = this.snaps[i]!, p = s.players.find((q) => q.id === id); if (!p) continue; if (s.tick > t) { b = p; tb = s.tick; } else { if (!a) { a = p; ta = s.tick; } break; } }
    if (!a && !b) return false; if (!a) { a = b!; ta = tb; }
    let f = 0; if (b && tb > ta) f = (t - ta) / (tb - ta); else if (!b) { const prev = this.before(id, ta); if (prev) { b = a; tb = ta; a = prev.p; ta = prev.t; f = Math.min(1 + 5 / Math.max(1, tb - ta), (t - ta) / (tb - ta)); } }
    const q = b ?? a, jump = Math.hypot(q.x - a.x, q.y - a.y, q.z - a.z) > 3 || (a.flags & 1) !== (q.flags & 1); if (jump) f = f >= 1 ? 1 : 0; const span = Math.max(1, tb - ta) * DT;
    out.id = id; out.flags = f >= 0.5 ? q.flags : a.flags; out.x = lerp(a.x, q.x, f); out.y = lerp(a.y, q.y, f); out.z = lerp(a.z, q.z, f); out.yaw = lerpAngle(a.yaw, q.yaw, f); out.pitch = lerp(a.pitch, q.pitch, Math.min(1, f)); out.crouch = clamp(lerp(a.crouch, q.crouch, f), 0, 1);
    out.weapon = f >= 0.5 ? q.weapon : a.weapon; out.vx = jump || !b ? 0 : (q.x - a.x) / span; out.vz = jump || !b ? 0 : (q.z - a.z) / span; out.vy = jump || !b ? 0 : (q.y - a.y) / span; out.health = q.health; out.fresh = !jump; return true;
  }
  private before(id: number, tick: number) { for (let i = this.snaps.length - 1; i >= 0; i--) { const s = this.snaps[i]!; if (s.tick < tick) { const p = s.players.find((q) => q.id === id); if (p) return { p, t: s.tick }; } } return null; }
  close() { this.transport.close(); }
}
