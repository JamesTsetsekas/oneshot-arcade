import { DEFS, type EntityDef } from '../faction-data';
import { F, FL, P, P_STRIDE, STRIDE, type HudState, type OrderInfo, type Snapshot } from '../network-protocol/snapshot';
import type { SimEvent } from '../simulation-core/state';

/** Client-side view of one entity: last two authoritative states plus cosmetic animation state. */
export interface View {
  id: number; type: number; def: EntityDef | null; owner: number;
  x: number; z: number; facing: number; aim: number;
  px: number; pz: number; pf: number; pa: number;
  tx: number; tz: number; tf: number; ta: number;
  hp: number; maxHp: number; flags: number; progress: number; cargo: number; energy: number; target: number; wind: number; speed: number;
  cdA: number; cdB: number; amount: number; size: number; seen: number; shield: number; order: number; deploy: number;
  // cosmetic
  phase: number; move: number; recoil: number; flash: number; mode: number; dep: number; tilt: number; born: number; shieldHit: number; tick: number; sparkAt: number; y: number;
}
export interface Corpse { v: View; t: number; dur: number }
export interface Shot { id: number; type: number; kind: number; owner: number; x: number; z: number; px: number; pz: number; tx: number; tz: number; sx: number; sz: number; gx: number; gz: number; progress: number; pp: number; tick: number }

const lerpAngle = (a: number, b: number, t: number) => {
  let d = b - a;
  while (d > Math.PI) d -= Math.PI * 2;
  while (d < -Math.PI) d += Math.PI * 2;
  return a + d * t;
};

/** Read model shared by renderer, input and UI. Fed only by snapshots. */
export class World {
  readonly views = new Map<number, View>();
  readonly shots = new Map<number, Shot>();
  corpses: Corpse[] = [];
  zones: Float32Array = new Float32Array(0);
  zoneCount = 0;
  tick = 0;
  hud: HudState | null = null;
  orders: Record<number, OrderInfo[]> = {};
  fog: Uint8Array | null = null;
  fogVersion = 0;
  speed = 1;
  paused = false;
  stepMs = 0;
  me = 0;
  private arrived = 0;
  /** seconds since the last snapshot, in simulation time */
  zoneTime = 0;

  clear(): void {
    this.views.clear();
    this.shots.clear();
    this.corpses = [];
    this.zoneCount = 0;
    this.hud = null;
    this.fog = null;
    this.tick = 0;
    this.orders = {};
  }

  apply(s: Snapshot, now: number, onEvent: (e: SimEvent) => void): void {
    this.arrived = now;
    this.tick = s.tick;
    this.speed = s.speed;
    this.paused = s.paused;
    this.stepMs = s.stepMs;
    this.hud = s.hud;
    this.orders = s.orders;
    if (s.fog) { this.fog = s.fog; this.fogVersion++; }
    const r = s.rows;
    for (let i = 0; i < s.count; i++) {
      const o = i * STRIDE;
      const id = r[o + F.id];
      let v = this.views.get(id);
      const x = r[o + F.x];
      const z = r[o + F.z];
      const facing = r[o + F.facing];
      const aim = r[o + F.aim];
      if (!v) {
        const type = r[o + F.type];
        v = { id, type, def: DEFS[type] ?? null, owner: 0, x, z, facing, aim, px: x, pz: z, pf: facing, pa: aim, tx: x, tz: z, tf: facing, ta: aim, hp: 0, maxHp: 1, flags: 0, progress: 0, cargo: 0, energy: 0, target: 0, wind: 0, speed: 0, cdA: 0, cdB: 0, amount: 0, size: 0, seen: 0, shield: 0, order: 0, deploy: 0, phase: (id % 7) * 0.9, move: 0, recoil: 0, flash: 0, mode: 0, dep: 0, tilt: 0, born: now, shieldHit: 0, tick: 0, sparkAt: 0, y: 0 };
        this.views.set(id, v);
      } else {
        const jump = Math.abs(x - v.tx) + Math.abs(z - v.tz) > 5;
        v.px = jump ? x : v.x;
        v.pz = jump ? z : v.z;
        v.pf = v.facing;
        v.pa = v.aim;
      }
      v.tx = x; v.tz = z; v.tf = facing; v.ta = aim;
      v.owner = r[o + F.owner];
      v.hp = r[o + F.hp];
      v.maxHp = r[o + F.maxHp];
      v.flags = r[o + F.flags];
      v.progress = r[o + F.progress];
      v.cargo = r[o + F.cargo];
      v.energy = r[o + F.energy];
      v.target = r[o + F.target];
      v.wind = r[o + F.wind];
      v.speed = r[o + F.speed];
      v.cdA = r[o + F.cdA];
      v.cdB = r[o + F.cdB];
      v.amount = r[o + F.amount];
      v.size = r[o + F.size];
      v.seen = r[o + F.seen];
      v.shield = r[o + F.shield];
      v.order = r[o + F.order];
      v.deploy = r[o + F.deploy];
      v.tick = s.tick;
    }
    // Deaths first: a killed entity becomes a corpse at its last drawn position.
    for (const e of s.events) {
      if (e.k !== 'death' || !e.id) continue;
      const v = this.views.get(e.id);
      if (v) this.corpses.push({ v, t: 0, dur: v.flags & FL.struct ? 1.3 : 0.85 });
    }
    for (const [id, v] of this.views) if (v.tick !== s.tick) this.views.delete(id);
    const q = s.projectiles;
    for (let i = 0; i < s.pcount; i++) {
      const o = i * P_STRIDE;
      const id = q[o + P.id];
      let p = this.shots.get(id);
      const x = q[o + P.x];
      const z = q[o + P.z];
      if (!p) {
        p = { id, type: q[o + P.type], kind: q[o + P.kind], owner: q[o + P.owner], x: q[o + P.sx], z: q[o + P.sz], px: q[o + P.sx], pz: q[o + P.sz], tx: x, tz: z, sx: q[o + P.sx], sz: q[o + P.sz], gx: 0, gz: 0, progress: 0, pp: 0, tick: 0 };
        this.shots.set(id, p);
      } else { p.px = p.x; p.pz = p.z; p.pp = p.progress; }
      p.tx = x;
      p.tz = z;
      p.gx = q[o + P.tx];
      p.gz = q[o + P.tz];
      p.progress = q[o + P.progress];
      p.tick = s.tick;
    }
    for (const [id, p] of this.shots) if (p.tick !== s.tick) this.shots.delete(id);
    this.zones = s.zones;
    this.zoneCount = s.zcount;
    for (const e of s.events) onEvent(e);
  }

  /** Blends between the last two snapshots. */
  interpolate(now: number, dt: number): void {
    const a = Math.min(1.15, ((now - this.arrived) * 20 * this.speed));
    this.zoneTime = this.paused ? 0 : Math.min(1.5, a);
    for (const v of this.views.values()) {
      v.x = v.px + (v.tx - v.px) * a;
      v.z = v.pz + (v.tz - v.pz) * a;
      v.facing = lerpAngle(v.pf, v.tf, Math.min(1, a));
      v.aim = lerpAngle(v.pa, v.ta, Math.min(1, a));
      const moving = v.flags & FL.moving ? 1 : 0;
      const k = this.paused ? 0 : dt;
      v.move += (moving * Math.min(1, v.speed / 2.5) - v.move) * Math.min(1, k * 9);
      v.phase += v.speed * k * moving;
      v.recoil = Math.max(0, v.recoil - k * 6);
      v.flash = Math.max(0, v.flash - k * 7);
      v.shieldHit = Math.max(0, v.shieldHit - k * 4);
      v.mode += ((v.flags & FL.mode ? 1 : 0) - v.mode) * Math.min(1, k * 7);
      v.dep += (v.deploy - v.dep) * Math.min(1, k * 14);
    }
    for (const p of this.shots.values()) { p.x = p.px + (p.tx - p.px) * Math.min(1, a); p.z = p.pz + (p.tz - p.pz) * Math.min(1, a); }
    for (const c of this.corpses) c.t += (this.paused ? 0 : dt) / c.dur;
    this.corpses = this.corpses.filter((c) => c.t < 1);
  }

  /** Current simulation time in fractional ticks. */
  get now(): number { return this.tick + this.zoneTime; }
  mine(v: View): boolean { return v.owner === this.me && !(v.flags & FL.ghost); }
}
