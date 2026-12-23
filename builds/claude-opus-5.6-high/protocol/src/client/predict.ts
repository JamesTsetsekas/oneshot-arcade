import { DT } from '../content/rules';
import type { Arms, Body, Cmd, SelfState, Snapshot, ActorSnap } from '../protocol/types';
import { carrySpeed, stepArms, type ArmsEvent } from '../sim/arms';
import { stepBody, type MoveOut } from '../sim/body';
import type { CollisionWorld } from '../sim/collision';
import { lerp, lerpAngle } from '../sim/math';
import { clampToZone } from '../sim/room';
import { getAnnex } from '../map/annex';

const copyArms = (a: Arms): Arms => ({ ...a, primary: a.primary && { ...a.primary }, sidearm: a.sidearm && { ...a.sidearm }, util: [...a.util] });

/** Client-side prediction and reconciliation. Runs the same step functions as the server. */
export class Predictor {
  body: Body | null = null; prev: Body | null = null; arms: Arms | null = null; prevRecoil = { p: 0, y: 0 };
  pending: Cmd[] = []; err = { x: 0, y: 0, z: 0 }; corrections = 0; maxCorrection = 0;
  self: SelfState | null = null; phase: Snapshot['round']['phase'] = 'warmup'; team: Snapshot['team'] = 'attack'; paused = false;
  constructor(private world: CollisionWorld) {}

  private step(b: Body, a: Arms, c: Cmd, emit: (e: ArmsEvent) => void): MoveOut {
    const s = this.self!, live = this.phase === 'live' || this.phase === 'armed' || this.phase === 'roundEnd' || this.phase === 'practice', frozen = s.act !== '' || this.phase === 'halftime' || this.phase === 'matchEnd';
    const o = stepBody(b, c, this.world, carrySpeed(a), frozen);
    if (this.phase === 'buy') clampToZone(b, getAnnex().buyZones[this.team]);
    stepArms(a, b, c, frozen || !live, s.infinite, emit); return o;
  }
  /** Predict one new command; cosmetic events fire only here, never on replay. */
  predict(c: Cmd, emit: (e: ArmsEvent) => void): MoveOut | null {
    this.pending.push(c); if (this.pending.length > 160) this.pending.shift();
    if (!this.body || !this.arms || !this.self) return null;
    this.prev = { ...this.body }; this.prevRecoil = { p: this.arms.rp, y: this.arms.ry };
    return this.step(this.body, this.arms, c, emit);
  }
  reconcile(s: Snapshot) {
    this.phase = s.round.phase; this.team = s.team; this.paused = s.round.paused;
    if (!s.self) { this.self = null; this.body = this.prev = null; this.arms = null; this.pending.length = 0; return; }
    const fresh = !this.self; this.self = s.self; this.pending = this.pending.filter((c) => c.seq > s.self!.ack);
    const b = { ...s.self.body }, a = copyArms(s.self.arms); let before: Body | null = null;
    for (const c of this.pending) { before = { ...b }; this.step(b, a, c, () => {}); }
    if (this.body && !fresh) {
      const ex = this.body.x - b.x, ey = this.body.y - b.y, ez = this.body.z - b.z, d = Math.hypot(ex, ey, ez);
      if (d > 0.002) { this.corrections++; this.maxCorrection = Math.max(this.maxCorrection, d); }
      if (d < 2.5) { this.err.x += ex; this.err.y += ey; this.err.z += ez; const l = Math.hypot(this.err.x, this.err.y, this.err.z); if (l > 0.6) { const k = 0.6 / l; this.err.x *= k; this.err.y *= k; this.err.z *= k; } } else this.err = { x: 0, y: 0, z: 0 };
    }
    this.body = b; this.arms = a; if (before) this.prev = before; else if (fresh || !this.prev || Math.hypot(this.prev.x - b.x, this.prev.z - b.z) > 1) this.prev = { ...b };
  }
  /** Smoothed render position between the last two predicted ticks. */
  view(alpha: number, dt: number) { const b = this.body!, p = this.prev ?? b, k = Math.exp(-dt * 14); this.err.x *= k; this.err.y *= k; this.err.z *= k; return { x: lerp(p.x, b.x, alpha) + this.err.x, y: lerp(p.y, b.y, alpha) + this.err.y, z: lerp(p.z, b.z, alpha) + this.err.z, crouch: lerp(p.crouch, b.crouch, alpha), phase: Math.abs(b.phase - p.phase) > 2 ? b.phase : lerp(p.phase, b.phase, alpha), rp: lerp(this.prevRecoil.p, this.arms!.rp, alpha), ry: lerp(this.prevRecoil.y, this.arms!.ry, alpha) }; }
}

/** Interpolates remote players a few snapshots in the past; never extrapolates more than two snapshots. */
export class Interpolator {
  snaps: Snapshot[] = []; tick = 0; delay = 5.5;
  push(s: Snapshot) { this.snaps.push(s); if (this.snaps.length > 40) this.snaps.shift(); }
  advance(dt: number) {
    const last = this.snaps[this.snaps.length - 1]; if (!last) return; if (last.round.paused) return;
    this.tick += dt / DT; const want = last.tick - this.delay, e = want - this.tick; if (Math.abs(e) > 24) this.tick = want; else this.tick += e * Math.min(1, dt * 5);
    this.tick = Math.min(this.tick, last.tick + 4);
    while (this.snaps.length > 2 && this.snaps[1].tick <= this.tick) this.snaps.shift();
  }
  /** Interpolated actors at the current view tick. */
  actors(): ActorSnap[] {
    const a = this.snaps[0], b = this.snaps[1]; if (!a) return []; if (!b) return a.actors;
    const f = Math.max(0, Math.min(1, (this.tick - a.tick) / Math.max(1, b.tick - a.tick))), out: ActorSnap[] = [];
    for (const q of b.actors) { const p = a.actors.find((k) => k.id === q.id); if (!p || Math.hypot(p.x - q.x, p.z - q.z) > 3) { out.push(q); continue; } out.push({ ...(f > 0.5 ? q : p), x: lerp(p.x, q.x, f), y: lerp(p.y, q.y, f), z: lerp(p.z, q.z, f), yaw: lerpAngle(p.yaw, q.yaw, f), pitch: lerp(p.pitch, q.pitch, f), crouch: lerp(p.crouch, q.crouch, f), phase: Math.abs(q.phase - p.phase) > 4 ? q.phase : lerp(p.phase, q.phase, f), speed: lerp(p.speed, q.speed, f), move: lerpAngle(p.move, q.move, f), first: q.first && p.first ? { ...q.first, rp: lerp(p.first.rp, q.first.rp, f), ry: lerp(p.first.ry, q.first.ry, f) } : q.first }); }
    return out;
  }
  nades() { const a = this.snaps[0], b = this.snaps[1]; if (!a) return []; if (!b) return a.nades; const f = Math.max(0, Math.min(1, (this.tick - a.tick) / Math.max(1, b.tick - a.tick))); return b.nades.map((q) => { const p = a.nades.find((k) => k.id === q.id); return p ? { ...q, x: lerp(p.x, q.x, f), y: lerp(p.y, q.y, f), z: lerp(p.z, q.z, f) } : q; }); }
}

/** Latency lab: delays, jitters and "loses" messages. Loss on an ordered stream shows up as a retransmit stall. */
export class LagLine<T> {
  private q: { at: number; m: T }[] = []; private lastAt = 0;
  constructor(private oneWay: number, private jitter: number, private loss: number, private rnd: () => number = Math.random) {}
  send(m: T, now: number) { let at = now + this.oneWay + this.rnd() * this.jitter; if (this.rnd() < this.loss) at += this.oneWay * 2 + 20; at = Math.max(at, this.lastAt); this.lastAt = at; this.q.push({ at, m }); }
  recv(now: number): T[] { const out: T[] = []; while (this.q.length && this.q[0].at <= now) out.push(this.q.shift()!.m); return out; }
}
