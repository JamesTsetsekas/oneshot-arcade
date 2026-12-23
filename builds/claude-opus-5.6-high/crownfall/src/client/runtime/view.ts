import type { ProjSnap, Snapshot, UnitSnap, ZoneSnap } from '../../protocol/types';

export interface ViewUnit { s: UnitSnap; x: number; z: number; f: number; speed: number; age: number; hpLag: number; hitT: number; born: number }
export interface ViewProj { s: ProjSnap; x: number; z: number }
const TICK = 1 / 30;
/** Interpolates between authoritative snapshots; never extrapolates more than a tick. */
export class WorldView {
  private buf: Snapshot[] = []; private clock = 0; latest: Snapshot | null = null; units = new Map<number, ViewUnit>(); projs = new Map<number, ViewProj>(); zones: ZoneSnap[] = []; time = 0; delay = TICK * 1.35;
  push(s: Snapshot) { this.buf.push(s); if (this.buf.length > 12) this.buf.shift(); this.latest = s; if (Math.abs(s.time - this.delay - this.clock) > 0.4) this.clock = s.time - this.delay; }
  update(dt: number, speed: number) {
    const L = this.latest; if (!L) return; const target = L.time - this.delay;
    this.clock += dt * speed; const err = target - this.clock; this.clock += err * Math.min(1, dt * 6); if (this.clock > L.time) this.clock = L.time;
    let a = this.buf[0], b = this.buf[0]; for (const s of this.buf) { if (s.time <= this.clock) a = s; b = s; if (s.time > this.clock) break; }
    if (b.time < a.time) b = a; const k = b.time > a.time ? Math.max(0, Math.min(1, (this.clock - a.time) / (b.time - a.time))) : 1; this.time = this.clock;
    const pa = new Map(a.units.map((u) => [u.i, u])), seen = new Set<number>();
    for (const u of b.units) {
      seen.add(u.i); const p = pa.get(u.i) ?? u; let v = this.units.get(u.i); const jump = Math.hypot(u.x - p.x, u.z - p.z) > 2.2; const q = jump ? 1 : k;
      const x = p.x + (u.x - p.x) * q, z = p.z + (u.z - p.z) * q;
      if (!v) { v = { s: u, x, z, f: u.f, speed: 0, age: 0, hpLag: u.h, hitT: -9, born: this.time }; this.units.set(u.i, v); }
      v.speed += ((u.v ?? 0) - v.speed) * Math.min(1, dt * 14); if (u.h < v.s.h - 0.5) v.hitT = this.time; v.s = u; v.x = x; v.z = z; v.age += dt;
      let df = u.f - v.f; df = Math.atan2(Math.sin(df), Math.cos(df)); v.f += df * Math.min(1, dt * 16); if (v.hpLag < u.h) v.hpLag = u.h; else v.hpLag += (u.h - v.hpLag) * Math.min(1, dt * 4);
    }
    for (const id of this.units.keys()) if (!seen.has(id)) this.units.delete(id);
    const qa = new Map(a.projs.map((u) => [u.i, u])), ps = new Set<number>();
    for (const u of b.projs) { ps.add(u.i); const p = qa.get(u.i) ?? u; const v = this.projs.get(u.i) ?? { s: u, x: u.x, z: u.z }; v.s = u; v.x = p.x + (u.x - p.x) * k; v.z = p.z + (u.z - p.z) * k; this.projs.set(u.i, v); }
    for (const id of this.projs.keys()) if (!ps.has(id)) this.projs.delete(id);
    this.zones = b.zones.map((z) => ({ ...z, t: z.t - (b.time - this.clock) }));
  }
}
