/** Passenger candidates, boarding, patience and payouts. */
import { clamp, V3 } from "../core/math";
import type { FareClass, GameEvent, Grade } from "../core/events";
import { Rng } from "../core/rng";
import { CLASS, fade, gradeFor, GRADE_PAY, GRADE_TIME, parTime, PATIENCE, PICKUP_PAR } from "../score/rules";
import type { City, Destination, Spot } from "../world/city";
import { Nav } from "../world/nav";
import { FAILED, Passenger, PASSENGERS, URGENT } from "./passengers";

export interface Candidate { id: number; spot: Spot; dest: Destination; cls: FareClass; who: Passenger; dist: number; par: number; patience: number; born: number }
export interface Ride extends Candidate { left: number; elapsed: number; crashes: number; discovery: number; warned: boolean; barkCd: number }
export type FarePhase = "seek" | "board" | "ride" | "unload";
export const PICKUP_R = 6.5, CLEAN_R = 3.5, ARRIVE_R = 9;

export class Fares {
  candidates: Candidate[] = []; ride: Ride | null = null; phase: FarePhase = "seek"; phaseT = 0; deliveries = 0; failed = 0;
  legal = 0; driven = 0; /** route efficiency inputs */
  special = false;
  chain: { spot: Spot; dest: Destination; cls: FareClass; who: Passenger }[] | null = null;
  private nextId = 1; private recent: number[] = []; private recentWho: string[] = []; private lastSpot: V3 | null = null;
  constructor(private city: City, private nav: Nav, private rng: Rng, private emit: (e: GameEvent) => void) {}

  routeInfo(spot: Spot, dest: Destination): { dist: number; par: number } {
    const r = this.nav.route(this.nav.locOf(spot.edge, spot.t), this.nav.locOf(dest.edge, dest.t)); return { dist: r.dist, par: parTime(r.dist, r.turns) };
  }
  private make(spot: Spot, dest: Destination, cls: FareClass, who: Passenger, time: number): Candidate {
    const { dist, par } = this.routeInfo(spot, dest); return { id: this.nextId++, spot, dest, cls, who, dist, par, patience: par * (cls === "special" ? 1.12 : PATIENCE), born: time };
  }
  /** Keep a varied, reachable set of fares around the taxi. */
  refill(pos: V3, yaw: number, time: number, instant = false): void {
    if (this.chain) {
      if (this.phase === "seek" && !this.candidates.length && this.deliveries + this.failed < this.chain.length) { const c = this.chain[this.deliveries + this.failed]; this.candidates = [this.make(c.spot, c.dest, c.cls, c.who, time)]; }
      return;
    }
    const D = (c: { spot: Spot }): number => Math.hypot(c.spot.x - pos.x, c.spot.z - pos.z);
    this.candidates = this.candidates.filter((c) => D(c) < 430);
    const want: Record<FareClass, number> = { short: 3, medium: 3, long: 2, special: this.special ? 1 : 0 };
    for (let guard = 0; guard < (instant ? 60 : 1); guard++) {
      const cls = (["short", "medium", "long", "special"] as FareClass[]).find((k) => this.candidates.filter((c) => c.cls === k).length < want[k]);
      if (!cls) return;
      const S = this.city.spots, C = CLASS[cls];
      for (let k = 0; k < 14; k++) {
        const s = this.rng.pick(S), d = Math.hypot(s.x - pos.x, s.z - pos.z);
        const near = this.candidates.filter((c) => D(c) < 170).length;
        if (d < 34 || d > (near < 3 ? 170 : 330)) continue;
        if (this.lastSpot && Math.hypot(s.x - this.lastSpot.x, s.z - this.lastSpot.z) < 50) continue;
        if (this.candidates.some((c) => Math.hypot(c.spot.x - s.x, c.spot.z - s.z) < 48)) continue;
        const ds = this.city.destinations.filter((q) => { const e = Math.hypot(q.x - s.x, q.z - s.z); return !this.recent.includes(q.id) && e > C.min * 0.6 && e < C.max && !this.candidates.some((c) => c.dest.id === q.id); });
        if (!ds.length) continue;
        const dest = this.rng.pick(ds), info = this.routeInfo(s, dest);
        if (info.dist < C.min || info.dist > C.max) continue;
        const pool = PASSENGERS.filter((p) => !this.recentWho.includes(p.id) && !this.candidates.some((c) => c.who.id === p.id));
        this.candidates.push(this.make(s, dest, cls, this.rng.pick(pool), time));
        break;
      }
    }
  }
  say(text: string, mood: "happy" | "angry" | "worried" | "neutral", force = false): void {
    const r = this.ride; if (!r || (!force && r.barkCd > 0)) return; r.barkCd = 5; this.emit({ t: "bark", who: r.who.name, text, mood, voice: r.who.voice });
  }
  /** Ring the taxi currently occupies while eligible to stop, if any. */
  ringAt(pos: V3): { kind: "pickup"; c: Candidate; d: number } | { kind: "drop"; d: number } | null {
    if (this.phase === "seek") { for (const c of this.candidates) { const d = Math.hypot(c.spot.x - pos.x, c.spot.z - pos.z); if (d < PICKUP_R && Math.abs(c.spot.y - pos.y) < 4) return { kind: "pickup", c, d }; } }
    else if (this.phase === "ride" && this.ride) { const q = this.ride.dest, d = Math.hypot(q.x - pos.x, q.z - pos.z); if (d < ARRIVE_R && Math.abs(q.y - pos.y) < 4) return { kind: "drop", d }; }
    return null;
  }
  board(c: Candidate, clean: boolean): number {
    this.ride = { ...c, left: c.patience - (clean ? 0 : 1), elapsed: 0, crashes: 0, discovery: 0, warned: false, barkCd: 0 };
    this.candidates = []; this.phase = "board"; this.phaseT = 0; this.recentWho = [c.who.id, ...this.recentWho].slice(0, 8);
    const seconds = Math.round((CLASS[c.cls].pickup + PICKUP_PAR * c.par) * fade(this.deliveries));
    this.emit({ t: "pickup", id: c.id, clean, seconds }); this.say(c.who.hail, "neutral", true);
    if (c.cls === "special") this.special = false;
    return seconds;
  }
  tick(dt: number): void {
    this.phaseT += dt; const r = this.ride; if (!r) return;
    r.barkCd -= dt;
    if (this.phase === "ride") { r.elapsed += dt; r.left -= dt; if (!r.warned && r.left < Math.min(9, r.patience * 0.22)) { r.warned = true; this.say(URGENT[Math.floor(r.who.voice * 10) % URGENT.length], "worried", true); } }
  }
  deliver(d: number, tips: number): { seconds: number; grade: Grade } {
    const r = this.ride!, C = CLASS[r.cls], grade = gradeFor(r.left, r.patience), base = Math.round((C.base + r.dist * C.perM) / 10) * 10;
    const time = Math.round((base * GRADE_PAY[grade]) / 10) * 10, accuracy = Math.round((200 * clamp(1 - (d - 1.5) / (ARRIVE_R - 1.5), 0, 1)) / 10) * 10, tipK = Math.pow(r.who.crash, r.crashes), t = Math.round((tips * tipK) / 10) * 10;
    const seconds = GRADE_TIME[grade] + C.tier;
    this.legal += r.dist; this.deliveries++; this.phase = "unload"; this.phaseT = 0; this.recent = [r.dest.id, ...this.recent].slice(0, 6); this.lastSpot = { x: r.dest.x, y: r.dest.y, z: r.dest.z };
    this.emit({ t: "delivered", grade, fare: base + time + accuracy + t + r.discovery, base, time, tips: t, accuracy, discovery: r.discovery, seconds, cls: r.cls });
    this.say(r.who.arrive, grade === "Late" ? "worried" : "happy", true);
    return { seconds, grade };
  }
  fail(): void {
    const r = this.ride!; this.failed++; this.emit({ t: "fareFailed", id: r.id }); this.say(FAILED[Math.floor(r.who.voice * 10) % FAILED.length], "angry", true);
    this.recent = [r.dest.id, ...this.recent].slice(0, 6); this.ride = null; this.phase = "seek"; this.phaseT = 0;
  }
  finishUnload(): void { this.ride = null; this.phase = "seek"; this.phaseT = 0; }
}
