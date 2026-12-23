import type { Vec3 } from '../shared/math';
import { angleDelta, clamp, lerp } from '../shared/math';
import { CMD_DT, PROTOCOL_VERSION, type Action, type FieldPing, type GameEvent, type JoinMsg, type MatchMode, type NetActor, type NetContainer, type NetLoot, type NetProj, type Phase, type RosterEntry, type ServerMsg, type SkiffPath, type Snapshot, type StormView } from '../shared/protocol';
import { quantAngle, quantTime } from '../shared/codec';
import { stepPlayer, type SimCtx } from '../shared/sim/player';
import { clonePlayer, MODE, type Cmd, type PlayerSim } from '../shared/sim/state';
import type { World } from '../shared/world/layout';
import type { Transport } from './transport';

export interface InputSample { mx: number; mz: number; yaw: number; pitch: number; b: number; slot: number }
interface Frame { time: number; actors: Map<number, NetActor>; projs: NetProj[]; drone: Snapshot['drone'] }
/** Lossy links repeat the last ten commands (167 ms) in every packet; the in-process worker never drops any. */
const REDUNDANT = 10, LOCAL_REDUNDANT = 4;

/** Client half of the netcode: prediction, reconciliation, interpolation, reliable actions, clock sync. Has no DOM or renderer dependency. */
export class NetClient {
  id = 0; mode: MatchMode = 'solo'; joined = false; rejected: string | null = null;
  roster = new Map<number, RosterEntry>();
  sim: PlayerSim | null = null; private prev: PlayerSim | null = null;
  phase: Phase = 'staging'; phaseEnds = 0; skiff: SkiffPath | null = null; storm: StormView | null = null; pings: FieldPing[] = [];
  alive = 0; kills = 0; view = 0; viewVitals: [number, number, number] | null = null; mists: Snapshot['mists'] = [];
  readonly loot = new Map<number, NetLoot & { t: number }>(); readonly boxes = new Map<number, NetContainer & { t: number; openT: number }>();
  onEvent: (e: GameEvent) => void = () => {}; onRejected: (why: string) => void = () => {}; onWelcome: () => void = () => {};
  readonly predicted: Partial<SimCtx> = {};
  // Diagnostics
  corrections = 0; lastCorrection = 0; maxCorrection = 0; hardSnaps = 0; snapCount = 0; jitter = 0; rtt = 0;
  private pending: Cmd[] = []; private seq = 0; private acc = 0; private err: Vec3 = { x: 0, y: 0, z: 0 };
  private frames: Frame[] = []; private offset = 0; private synced = false; now = 0; private sendAcc = 0; private sentSeq = 0;
  private acts = new Map<number, { act: Action; at: number }>(); private actN = 0; private sentAt = new Map<number, number>();
  private live: SimCtx; private silent: SimCtx; private join: JoinMsg | null = null; private lastSnapTick = -1;

  constructor(readonly world: World, readonly transport: Transport) {
    this.live = { world, canFire: true }; this.silent = { world, canFire: true };
    transport.onMessage = (m) => this.receive(m);
    transport.onState = (s) => { if (s === 'open' && this.join) { this.reset(); this.transport.send(this.join); } };
  }

  start(j: Omit<JoinMsg, 't' | 'v' | 'mapHash'>): void { this.join = { t: 'join', v: PROTOCOL_VERSION, mapHash: this.world.mapHash, ...j }; this.mode = j.mode; this.reset(); this.transport.send(this.join); }
  private reset(): void {
    this.joined = false; this.sim = this.prev = null; this.pending = []; this.seq = 0; this.sentSeq = 0; this.acc = 0; this.frames = []; this.synced = false; this.loot.clear(); this.boxes.clear(); this.acts.clear(); this.lastSnapTick = -1;
    this.skiff = null; this.storm = null; this.pings = []; this.phase = 'staging'; this.err = { x: 0, y: 0, z: 0 };
  }
  leave(): void { this.join = null; this.joined = false; this.transport.close(); }
  pause(on: boolean): void { this.transport.send({ t: 'pause', on }); if (!on) this.synced = false; }

  get serverNow(): number { return this.now + this.offset; }
  get interpDelay(): number { return clamp(0.1 + this.jitter * 1.6, 0.1, 0.15); }
  get renderTime(): number { return this.serverNow - this.interpDelay; }

  act(act: Action): void { const n = ++this.actN; this.acts.set(n, { act, at: this.now }); this.transport.send({ t: 'act', n, act }); }

  private receive(m: ServerMsg): void {
    if (m.t === 'reject') { this.rejected = m.why; this.onRejected(m.why); return; }
    if (m.t === 'welcome') { this.id = m.id; this.mode = m.mode; this.joined = true; this.setRoster(m.roster); this.onWelcome(); return; }
    if (!this.joined) return;
    if (m.t === 'ev') { for (const e of m.ev) this.event(e, m.time); return; }
    this.snapshot(m);
  }
  private setRoster(r: RosterEntry[]): void { this.roster.clear(); for (const e of r) this.roster.set(e.id, e); }

  private event(e: GameEvent, time: number): void {
    switch (e.e) {
      case 'ack': this.acts.delete(e.n); return;
      case 'roster': this.setRoster(e.r); return;
      case 'loot+': for (const l of e.l) this.loot.set(l.id, { ...l, t: time }); break;
      case 'loot-': if (e.ids[0] === -1) this.loot.clear(); else for (const i of e.ids) this.loot.delete(i); break;
      case 'lootn': { const l = this.loot.get(e.id); if (l) l.s.n = e.n; break; }
      case 'box+': for (const b of e.c) { const o = this.boxes.get(b.id); this.boxes.set(b.id, { ...b, t: time, openT: o?.openT ?? (b.open ? 1 : 0) }); } break;
      case 'box-': if (e.ids[0] === -1) this.boxes.clear(); else for (const i of e.ids) this.boxes.delete(i); break;
      case 'boxopen': { const b = this.boxes.get(e.id); if (b) b.open = true; break; }
      case 'storm': this.storm = e.s; break;
      case 'ping': this.pings = e.p; break;
      case 'phase': this.phase = e.phase; this.phaseEnds = e.ends; if (e.skiff) this.skiff = e.skiff; break;
      default: break;
    }
    this.onEvent(e);
  }

  private snapshot(s: Snapshot): void {
    if (s.tick <= this.lastSnapTick) return; // late or duplicated
    this.lastSnapTick = s.tick; this.snapCount++;
    // Clock: track the smallest recent transit, bleeding slowly so drift is followed.
    const sample = s.time - this.now;
    if (!this.synced || Math.abs(sample - this.offset) > 0.6) { this.offset = sample; this.synced = true; this.frames.length = 0; }
    else { const d = sample - this.offset; this.jitter = lerp(this.jitter, Math.abs(d), 0.08); this.offset += d * (d > 0 ? 0.2 : 0.04); }
    this.phase = s.phase; this.phaseEnds = s.phaseEnds; this.alive = s.alive; this.kills = s.kills; this.view = s.view; this.viewVitals = s.viewVitals; this.mists = s.mists;
    this.frames.push({ time: s.time, actors: new Map(s.actors.map((a) => [a.id, a])), projs: s.projs, drone: s.drone }); if (this.frames.length > 14) this.frames.shift();
    const sent = this.sentAt.get(s.ack); if (sent !== undefined) { this.rtt = lerp(this.rtt || this.now - sent, this.now - sent, 0.1); for (const k of this.sentAt.keys()) if (k <= s.ack) this.sentAt.delete(k); }
    this.pending = this.pending.filter((c) => c.seq > s.ack);
    if (!s.self) { this.sim = null; return; }
    const old = this.sim, base = clonePlayer(s.self);
    this.configure(this.silent, base);
    for (const c of this.pending) stepPlayer(base, c, this.silent);
    if (old && old.mode !== MODE.SKIFF && base.mode !== MODE.SKIFF) {
      const dx = old.x - base.x, dy = old.y - base.y, dz = old.z - base.z, d = Math.hypot(dx, dy, dz);
      this.lastCorrection = d; if (d > 0.02) this.corrections++;
      if (d < 5) { this.err.x += dx; this.err.y += dy; this.err.z += dz; this.maxCorrection = Math.max(this.maxCorrection, d); } else { this.err = { x: 0, y: 0, z: 0 }; this.hardSnaps++; }
      if (this.prev) { this.prev.x -= dx; this.prev.y -= dy; this.prev.z -= dz; if (d >= 5) this.prev = base; }
    } else { this.err = { x: 0, y: 0, z: 0 }; this.prev = null; }
    this.sim = base;
  }
  private configure(c: SimCtx, s: PlayerSim): void { c.canFire = this.phase !== 'flight' || s.mode !== MODE.SKIFF; c.infinite = this.mode === 'practice'; }

  /** Advance local time: sample input at a fixed rate, predict, transmit. */
  update(dt: number, sample: () => InputSample): void {
    this.now += dt; this.transport.pump?.(this.now);
    for (const [n, a] of this.acts) if (this.now - a.at > 0.3) { a.at = this.now; this.transport.send({ t: 'act', n, act: a.act }); }
    const k = Math.exp(-dt * 11); this.err.x *= k; this.err.y *= k; this.err.z *= k;
    if (!this.joined || !this.synced) return;
    this.acc = Math.min(this.acc + dt, CMD_DT * 9);
    let made = false;
    while (this.acc >= CMD_DT) {
      this.acc -= CMD_DT; made = true;
      const i = sample(), c: Cmd = { seq: ++this.seq, dt: CMD_DT, mx: i.mx, mz: i.mz, yaw: quantAngle(i.yaw), pitch: quantAngle(i.pitch), b: i.b, slot: i.slot, vt: quantTime(this.renderTime) };
      this.pending.push(c); if (this.pending.length > 120) this.pending.shift();
      this.sentAt.set(c.seq, this.now); if (this.sentAt.size > 200) this.sentAt.delete(this.sentAt.keys().next().value!);
      if (this.sim) { this.prev = this.shallow(this.sim); this.configure(this.live, this.sim); Object.assign(this.live, this.predicted); stepPlayer(this.sim, c, this.live); }
    }
    this.sendAcc += dt;
    const local = this.transport.kind === 'local';
    if (made && this.sendAcc >= (local ? 1 / 70 : 0.031)) { this.sendAcc = 0; this.transport.send({ t: 'in', cmds: this.pending.slice(-Math.max(local ? LOCAL_REDUNDANT : REDUNDANT, this.seq - this.sentSeq)) }); this.sentSeq = this.seq; }
  }
  private shallow(s: PlayerSim): PlayerSim { return { ...s }; }

  /** Smooth position of the local player for rendering. */
  selfPos(out: Vec3): Vec3 {
    const s = this.sim!, p = this.prev, t = clamp(this.acc / CMD_DT, 0, 1);
    if (p) { out.x = lerp(p.x, s.x, t); out.y = lerp(p.y, s.y, t); out.z = lerp(p.z, s.z, t); } else { out.x = s.x; out.y = s.y; out.z = s.z; }
    out.x += this.err.x; out.y += this.err.y; out.z += this.err.z; return out;
  }

  /** Everyone else at the shared render time, with capped extrapolation. */
  actorsAt(out: Map<number, NetActor>): void {
    out.clear(); const f = this.frames; if (!f.length) return;
    const t = this.renderTime; let i = f.length - 1; while (i > 0 && f[i]!.time > t) i--;
    const a = f[i]!, b = f[i + 1];
    if (!b) { const e = clamp(t - a.time, 0, 0.1); for (const q of a.actors.values()) out.set(q.id, { ...q, x: q.x + q.vx * e, y: q.y + (q.f & 1 ? 0 : q.vy * e), z: q.z + q.vz * e }); return; }
    const k = clamp((t - a.time) / (b.time - a.time), 0, 1);
    for (const q of b.actors.values()) {
      const p = a.actors.get(q.id);
      if (!p || Math.hypot(p.x - q.x, p.z - q.z) > 12) { out.set(q.id, q); continue; }
      out.set(q.id, { ...q, x: lerp(p.x, q.x, k), y: lerp(p.y, q.y, k), z: lerp(p.z, q.z, k), vx: lerp(p.vx, q.vx, k), vy: lerp(p.vy, q.vy, k), vz: lerp(p.vz, q.vz, k), yaw: p.yaw + angleDelta(p.yaw, q.yaw) * k, pitch: lerp(p.pitch, q.pitch, k) });
    }
  }
  projsAt(): NetProj[] { const f = this.frames[this.frames.length - 1]; if (!f) return []; const e = clamp(this.serverNow - f.time, 0, 0.12); return f.projs.map((p) => ({ ...p, x: p.x + p.vx * e, y: p.y + p.vy * e, z: p.z + p.vz * e })); }
  droneAt(): Snapshot['drone'] {
    const f = this.frames; if (!f.length) return null; const t = this.renderTime; let i = f.length - 1; while (i > 0 && f[i]!.time > t) i--;
    const a = f[i]!.drone, b = f[i + 1]?.drone; if (!a || !b) return b ?? a ?? null; const k = clamp((t - f[i]!.time) / (f[i + 1]!.time - f[i]!.time), 0, 1);
    return [lerp(a[0], b[0], k), lerp(a[1], b[1], k), lerp(a[2], b[2], k), a[3] + angleDelta(a[3], b[3]) * k, b[4]];
  }
}
