/** The complete deterministic game simulation. No DOM, no renderer: tests and the browser run the same code. */
import { clamp, V3, wrapAngle } from "../core/math";
import type { GameEvent, Grade } from "../core/events";
import { Rng } from "../core/rng";
import { Fares, ARRIVE_R, CLEAN_R } from "../fares/fares";
import { PASSENGERS } from "../fares/passengers";
import { fade, PENALTY, rankFor, STYLE } from "../score/rules";
import { Score, ScoreFrame } from "../score/score";
import { LESSONS, medalFor, Medal, ModeConfig, TRIALS } from "../session/modes";
import { Crowd } from "../traffic/crowd";
import { Traffic, TRAFFIC_TYPES } from "../traffic/traffic";
import { DriveInput, NO_INPUT, packInput, quantise } from "../vehicle/input";
import { TAXIS, TaxiId } from "../vehicle/taxis";
import { Assists, Vehicle } from "../vehicle/vehicle";
import type { City, Spot } from "../world/city";
import { cellPos, edgePoint } from "../world/layout";
import { Nav, NavLoc, Route } from "../world/nav";
import { buildPhysics, DT, PhysicsWorld } from "./physics";

export interface SimOptions { city: City; nav?: Nav; mode: ModeConfig; taxi: TaxiId; seed: number; assists?: Partial<Assists>; density?: number; crowd?: number; discovered?: string[]; hub?: number }
export interface Results {
  mode: string; taxi: TaxiId; score: number; rank: string; deliveries: number; failed: number; fares: number; tips: number; bestChain: number; bestTier: number; collisions: number; shortcuts: number; discovered: string[];
  timeBonus: number; seconds: number; efficiency: number; medal?: Medal; par?: number; trial?: number; grades: Partial<Record<Grade, number>>;
}
interface GateState { stage: 0 | 1 | 2; fromA: boolean; t: number }

export class Sim {
  readonly city: City; readonly nav: Nav; readonly phys: PhysicsWorld; readonly taxi: Vehicle; readonly traffic: Traffic; readonly crowd: Crowd; readonly fares: Fares; readonly score: Score;
  readonly mode: ModeConfig; readonly rng: Rng;
  tick = 0; time = 0; clock: number; clockPause = 0; over = false; grace = 0; started = false;
  events: GameEvent[] = [];
  loc!: NavLoc; oncoming = false; route: Route | null = null; guide: V3 | null = null;
  tokens: boolean[]; sparks: boolean[]; propHit: Uint8Array;
  discovered: Set<string>; newFound: string[] = []; shortcutsRun = 0;
  stuckT = 0; stuck = false; private resetHold = 0; private sink = 0; private safe: { p: V3; yaw: number };
  private gates: GateState[]; private rough = 0; private propCells = new Map<number, number[]>();
  timeBonus = 0; fareTotal = 0; grades: Partial<Record<Grade, number>> = {};
  lesson = 0; lessonT = 0; lessonDone = 0; lessonN = 0; ring: { x: number; y: number; z: number; r: number } | null = null; schoolOver = false; private ringMax = 0;
  /** Kept after drop-off so presentation can show the passenger leaving. */
  lastRide: Fares["ride"] = null;
  trialPar = 0; inputs: number[] = []; record = true;

  constructor(readonly opt: SimOptions) {
    this.city = opt.city; this.nav = opt.nav ?? new Nav(opt.city); this.mode = opt.mode; this.rng = new Rng(opt.seed);
    const emit = (e: GameEvent): void => { this.events.push(e); };
    this.phys = buildPhysics(this.city);
    const T = opt.mode.id === "trial" ? TRIALS[opt.mode.trial ?? 0] : null, hub = this.city.hubs[T ? T.hub : (opt.hub ?? this.rng.int(this.city.hubs.length))];
    this.taxi = new Vehicle(this.phys, TAXIS[opt.taxi], hub, hub.yaw, { stability: true, steer: true, easyDrift: false, ...opt.assists });
    this.safe = { p: hub, yaw: hub.yaw };
    this.traffic = new Traffic(this.city, this.phys, new Rng(opt.seed ^ 0x51f15), opt.density ?? opt.mode.density);
    this.crowd = new Crowd(this.city, new Rng(opt.seed ^ 0xc40d), opt.crowd ?? opt.mode.crowd);
    this.fares = new Fares(this.city, this.nav, new Rng(opt.seed ^ 0xfa4e), emit);
    this.score = new Score(emit);
    this.clock = opt.mode.clock; this.discovered = new Set(opt.discovered ?? []);
    this.tokens = this.city.tokens.map(() => true); this.sparks = this.city.sparks.map(() => true); this.propHit = new Uint8Array(this.city.props.length);
    this.city.props.forEach((p, k) => { const c = this.cellKey(p.x, p.z); let l = this.propCells.get(c); if (!l) this.propCells.set(c, (l = [])); l.push(k); });
    this.gates = this.city.shortcuts.map(() => ({ stage: 0, fromA: true, t: 0 }));
    if (T) {
      const near = (id: string): Spot => { const d = this.city.destinations.find((q) => q.def.id === id)!; return [...this.city.spots].filter((s) => Math.hypot(s.x - d.x, s.z - d.z) > 14).sort((a, b) => Math.hypot(a.x - d.x, a.z - d.z) - Math.hypot(b.x - d.x, b.z - d.z))[0]; };
      this.fares.chain = T.legs.map((l) => ({ spot: near(l.from), dest: this.city.destinations.find((q) => q.def.id === l.to)!, cls: l.cls, who: PASSENGERS.find((p) => p.id === l.who)! }));
      let at: V3 = hub, par = 0;
      for (const c of this.fares.chain) { const a = this.nav.locate(at.x, at.y, at.z), r = this.nav.route(a, this.nav.locOf(c.spot.edge, c.spot.t)); par += r.dist / 19 + 3 + this.fares.routeInfo(c.spot, c.dest).par + 1; at = c.dest; }
      this.trialPar = Math.round(par);
    }
    this.loc = this.nav.locate(hub.x, hub.y, hub.z);
    if (opt.mode.id === "school") this.startLesson(opt.mode.lesson ?? 0);
    else { this.traffic.prewarm(hub.x, hub.z); this.crowd.scatter(hub); if (opt.mode.id !== "attract") this.fares.refill(hub, hub.yaw, 0, true); }
  }
  private cellKey(x: number, z: number): number { return Math.floor((x + 1000) / 12) * 1000 + Math.floor((z + 1000) / 12); }
  private emit = (e: GameEvent): void => { this.events.push(e); };
  get carrying(): boolean { return this.fares.phase === "ride" || this.fares.phase === "board"; }
  drain(): GameEvent[] { const e = this.events; this.events = []; return e; }
  private frame(): ScoreFrame { const t = this.taxi; return { x: t.pos.x, z: t.pos.z, kmh: t.kmh, carrying: this.carrying, boosting: t.boosting, oncoming: this.oncoming, dt: DT, likes: this.fares.ride?.who.likes }; }
  private addTime(s: number, why: string): void { if (!this.mode.extend || s <= 0) return; this.clock += s; this.timeBonus += s; this.emit({ t: "timeAdded", seconds: s, why }); }

  step(raw: DriveInput): void {
    if (this.over) return;
    const inp = quantise(this.sink > 0 ? NO_INPUT : raw), t = this.taxi, F = this.fares, seen = this.events.length;
    if (this.record) this.inputs.push(packInput(inp));
    this.tick++; this.time += DT;
    if (!this.started && (inp.throttle > 0 || inp.brake > 0)) this.started = true;

    // ---- ring logic feeds a gentle stop assist
    const ring = F.ringAt(t.pos); t.stopAssist = ring && t.kmh < 40 ? 1 : 0;
    t.frozen = (F.phase === "board" && F.phaseT < 0.9) || (F.phase === "unload" && F.phaseT < 0.4);
    t.pre(inp, this.emit);
    this.traffic.pre(this.time, { pos: t.pos, vel: t.vel, yaw: t.yaw, half: t.spec.half[2], shove: t.spec.shove }, inp.horn, this.emit);
    this.phys.world.step();
    const before = { ...t.vel };
    t.post(this.traffic.hitInfo, this.emit);
    this.traffic.post(t.col, before, t.spec.shove);
    if (this.crowd.step(t.pos, t.vel, t.spec.half[2], this.emit)) { const v = t.body.linvel(); t.body.setLinvel({ x: v.x * 0.9, y: v.y, z: v.z * 0.9 }, true); this.penalise(PENALTY.scare); }
    this.props(); this.nearMisses();
    if (this.tick % 6 === 0) this.locate();
    this.shortcuts(); this.pickups(); this.recovery(inp);

    // ---- fares
    F.tick(DT);
    if (this.mode.id !== "attract" && this.mode.id !== "school" && (F.phase === "seek" || F.phase === "unload") && this.tick % 4 === 0) F.refill(t.pos, t.yaw, this.time);
    this.rough = Math.max(0, this.rough - DT);
    if (ring?.kind === "pickup" && t.kmh < 5 && t.grounded >= 2 && this.sink === 0) {
      const clean = ring.d <= CLEAN_R && this.rough <= 0, s = F.board(ring.c, clean); this.clockPause = 1; this.addTime(s, "fare");
      if (clean) t.tailwind = Math.min(100, t.tailwind + this.score.award("stop", STYLE.stop.pts, this.frame(), "Clean Pickup"));
      this.updateRoute();
    } else if (F.phase === "board" && F.phaseT >= 0.9) { F.phase = "ride"; F.phaseT = 0; this.emit({ t: "boarded" }); this.updateRoute(); }
    else if (ring?.kind === "drop" && t.kmh < 8 && t.grounded >= 2 && this.sink === 0) {
      if (ring.d <= 3) t.tailwind = Math.min(100, t.tailwind + this.score.award("stop", STYLE.stop.pts, this.frame()));
      this.lastRide = F.ride; const { seconds, grade } = F.deliver(ring.d, this.score.bank()), e = this.events[this.events.length - 2];
      const d = e.t === "delivered" ? e : (this.events.find((q) => q.t === "delivered") as Extract<GameEvent, { t: "delivered" }>);
      this.score.total += d.fare; this.fareTotal += d.fare - d.tips; this.grades[grade] = (this.grades[grade] ?? 0) + 1;
      this.addTime(Math.max(1, Math.round(seconds * fade(F.deliveries))), grade); this.clockPause = Math.max(this.clockPause, 0.5);
      t.tailwind = Math.min(100, t.tailwind + (grade === "Blazing" ? 35 : grade === "Fast" ? 22 : 12)); t.damage = 0; this.route = null; this.guide = null;
    } else if (F.phase === "unload" && F.phaseT >= 0.4) { F.finishUnload(); }
    else if (F.phase === "ride" && F.ride!.left < -2) { this.score.bank(); this.lastRide = F.ride; F.fail(); this.route = null; this.guide = null; }
    if (this.fares.ride && this.tick % 12 === 0) this.updateRoute();

    // ---- scoring consumes this tick's typed events
    const fr = this.frame();
    for (let k = seen, n = this.events.length; k < n; k++) {
      const e = this.events[k]; const q = this.score.on(e, fr); if (q) t.tailwind = Math.min(100, t.tailwind + q);
      if (e.t === "collision") { this.rough = 1.2; if (F.ride && e.with !== "prop") { F.ride.crashes++; F.say(F.ride.who.bump, "angry"); } }
      if (F.ride && ((e.t === "land" && e.air > 0.7) || (e.t === "driftEnd" && e.metres > 26 && e.clean) || (e.t === "shortcut"))) F.say(F.ride.who.stunt, "happy");
      if (this.mode.id === "school") this.lessonEvent(e);
    }
    const q = this.score.tick(fr); if (q && !t.boosting) t.tailwind = Math.min(100, t.tailwind + q);
    if (this.score.tier === 3 && !F.special && F.phase === "seek" && !F.chain) F.special = true;
    if (this.fares.phase === "ride") F.driven += t.planar * DT;
    this.clocks();
    if (this.mode.id === "school") this.lessonTick();
  }

  private clocks(): void {
    if (this.clockPause > 0) { this.clockPause -= DT; return; }
    if (this.mode.clock > 0 && this.started) {
      const b = Math.ceil(this.clock); this.clock = Math.max(0, this.clock - DT); const a = Math.ceil(this.clock);
      if (a !== b && a <= 10) this.emit({ t: "clock", seconds: a });
      if (this.clock <= 0) { // an already-entered arrival ring earns two seconds of grace
        const r = this.fares.ringAt(this.taxi.pos); if (r?.kind === "drop" && this.grace < 2) this.grace += DT; else if (this.fares.phase !== "unload") this.finish();
      } else this.grace = 0;
    } else if (this.mode.id === "trial") {
      if (this.started) this.clock += DT;
      const F = this.fares; if (F.chain && F.deliveries + F.failed >= F.chain.length && F.phase === "seek") this.finish();
    }
  }
  finish(): void { if (!this.over) { this.over = true; this.emit({ t: "over" }); } }
  private penalise(n: number): void { this.score.total = Math.max(0, this.score.total - n); }

  private locate(): void {
    const t = this.taxi, L = (this.loc = this.nav.locate(t.pos.x, t.pos.y, t.pos.z)); this.oncoming = false;
    const e = L.edge, a = this.nav.pointAt(e, Math.max(0, L.s - 3)), b = this.nav.pointAt(e, Math.min(e.len, L.s + 3)), l = Math.hypot(b.x - a.x, b.z - a.z) || 1, dot = (Math.sin(t.yaw) * (b.x - a.x) + Math.cos(t.yaw) * (b.z - a.z)) / l;
    const half = e.road ? e.road.w / 2 : 7, along = e.road ? e.t0 + L.s : L.s, inside = e.road ? along > e.road.padA && along < e.road.len - e.road.padB : L.s > 25 && L.s < e.len - 25;
    if (Math.abs(L.lat) < half && inside && Math.abs(dot) > 0.88 && t.speed > 5) this.oncoming = L.lat * Math.sign(dot) < -1.1;
    if (t.grounded === 4 && t.up.y > 0.85 && t.wallTime === 0 && L.d < half + 1 && inside && this.sink === 0) {
      const dir = dot >= 0 ? 1 : -1, p = this.nav.pointAt(e, L.s, dir * Math.min(half * 0.45, 3)); this.safe = { p, yaw: Math.atan2((b.x - a.x) * dir, (b.z - a.z) * dir) };
    }
  }
  updateRoute(): void {
    const r = this.fares.ride; if (!r) { this.route = null; this.guide = null; return; }
    this.route = this.nav.route(this.loc, this.nav.locOf(r.dest.edge, r.dest.t), this.taxi.yaw);
    // Aim at the next road decision: far enough ahead to plan for, never past the destination.
    const P = this.route.pts, look = clamp(22 + this.taxi.kmh * 0.22, 24, 55); let s = 0, k = 0; while (k < P.length - 1 && s < look) { s += Math.hypot(P[k + 1].x - P[k].x, P[k + 1].z - P[k].z); k++; }
    this.guide = this.route.dist < 45 ? { x: r.dest.x, y: r.dest.y, z: r.dest.z } : P[k];
  }

  private nearMisses(): void {
    const t = this.taxi, s = Math.sin(t.yaw), c = Math.cos(t.yaw), sp = t.planar; if (sp < 50 / 3.6) { return; }
    for (const a of this.traffic.agents) {
      if (a.state === "knocked" || a.missCd > 0) continue;
      const rx = a.x - t.pos.x, rz = a.z - t.pos.z; if (Math.abs(rx) > 14 || Math.abs(rz) > 14 || Math.abs(a.y - t.pos.y) > 2.5) { a.minGap = 99; continue; }
      const f = rx * s + rz * c, l = rx * c - rz * s, d = wrapAngle(a.yaw - t.yaw), H = TRAFFIC_TYPES[a.type].half, ex = Math.abs(Math.cos(d)) * H[0] + Math.abs(Math.sin(d)) * H[2], ez = Math.abs(Math.sin(d)) * H[0] + Math.abs(Math.cos(d)) * H[2];
      const gap = Math.abs(l) - ex - t.spec.half[0], over = Math.abs(f) - ez - t.spec.half[2];
      if (over < 0 && gap >= -0.2) a.minGap = Math.min(a.minGap, Math.max(0, gap));
      if (f < -ez && a.minGap < 1.6) { const g = a.minGap; a.minGap = 99; a.missCd = 7; if (this.rough <= 0.7) this.emit({ t: "nearMiss", id: a.id, gap: g, speed: sp }); } else if (f < -ez) a.minGap = 99;
    }
  }
  private props(): void {
    const t = this.taxi, P = this.city.props, cx = t.pos.x, cz = t.pos.z, s = Math.sin(t.yaw), c = Math.cos(t.yaw), sp = t.planar; if (sp < 1.5) return;
    for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) for (const k of this.propCells.get(this.cellKey(cx + i * 12, cz + j * 12)) ?? []) {
      if (this.propHit[k]) continue; const p = P[k], rx = p.x - cx, rz = p.z - cz, f = rx * s + rz * c, l = rx * c - rz * s;
      if (Math.abs(f) > t.spec.half[2] + 0.35 || Math.abs(l) > t.spec.half[0] + 0.35 || Math.abs(p.y - (t.pos.y - 0.6)) > 1.6) continue;
      this.propHit[k] = 1; this.emit({ t: "propHit", index: k, speed: sp, dx: t.vel.x / sp, dz: t.vel.z / sp });
      const heavy = p.kind === "palm" || p.kind === "tree" || p.kind === "lamp" || p.kind === "pine" || p.kind === "cypress" || p.kind === "stall", k2 = heavy ? 0.9 : 0.97, v = t.body.linvel(); t.body.setLinvel({ x: v.x * k2, y: v.y, z: v.z * k2 }, true); t.vel.x *= k2; t.vel.z *= k2;
      if (heavy) this.emit({ t: "collision", impact: 3, hard: false, with: "prop", x: p.x, y: p.y, z: p.z });
    }
  }
  private shortcuts(): void {
    const p = this.taxi.pos;
    this.city.shortcuts.forEach((S, k) => {
      const G = this.gates[k], inG = (q: V3): boolean => Math.abs(q.y + 0.6 - p.y) < 5 && Math.hypot(q.x - p.x, q.z - p.z) < S.r;
      G.t += DT;
      if (inG(S.a) && (G.stage === 0 || !G.fromA)) { if (G.stage === 2 && !G.fromA) return this.cleared(k); G.stage = 1; G.fromA = true; G.t = 0; }
      else if (inG(S.b) && (G.stage === 0 || G.fromA)) { if (G.stage === 2 && G.fromA) return this.cleared(k); G.stage = 1; G.fromA = false; G.t = 0; }
      else if (G.stage === 1 && inG(S.m)) G.stage = 2;
      if (G.stage && G.t > 28) G.stage = 0;
    });
  }
  private cleared(k: number): void {
    const S = this.city.shortcuts[k], first = !this.discovered.has(S.def.id); this.gates[k] = { stage: 0, fromA: true, t: 0 }; this.shortcutsRun++;
    if (first) { this.discovered.add(S.def.id); this.newFound.push(S.def.id); if (this.fares.ride) this.fares.ride.discovery += 500; else this.score.total += 500; }
    this.emit({ t: "shortcut", index: k, first });
  }
  private pickups(): void {
    const p = this.taxi.pos, hit = (q: V3): boolean => Math.abs(q.x - p.x) < 3 && Math.abs(q.z - p.z) < 3 && Math.abs(q.y + 0.8 - p.y) < 3.2;
    this.city.tokens.forEach((q, k) => { if (this.tokens[k] && hit(q)) { this.tokens[k] = false; this.taxi.tailwind = Math.min(100, this.taxi.tailwind + 30); this.emit({ t: "token", index: k }); } });
    if (this.mode.extend) this.city.sparks.forEach((q, k) => { if (this.sparks[k] && hit(q) && this.sparks.filter((s) => !s).length < 3) { this.sparks[k] = false; this.addTime(1, "spark"); this.emit({ t: "spark", index: k }); } });
  }
  /** Water, void, flipped and stuck handling: always back on the road in under two seconds. */
  private recovery(inp: DriveInput): void {
    const t = this.taxi;
    if (this.sink > 0) { this.sink -= DT; const v = t.body.linvel(); t.body.setLinvel({ x: v.x * 0.94, y: Math.max(v.y * 0.9, -2.2), z: v.z * 0.94 }, true); if (this.sink <= 0) { this.sink = 0; this.respawn("water"); } return; }
    if (t.pos.y < -0.35) { this.sink = 0.8; this.emit({ t: "splash", x: t.pos.x, z: t.pos.z }); return; }
    if (t.pos.y > 400 || !Number.isFinite(t.pos.y)) { this.respawn("void"); return; }
    const jam = (inp.throttle > 0.5 || inp.brake > 0.5) && t.planar < 1 && !t.frozen, flipped = t.up.y < 0.3; this.stuckT = jam || flipped ? this.stuckT + DT : Math.max(0, this.stuckT - DT * 3); this.stuck = this.stuckT > 1.5;
    this.resetHold = inp.reset ? this.resetHold + DT : 0;
    if (this.resetHold > 0.45 || (flipped && this.stuckT > 1.8)) { this.resetHold = -1; this.respawn("stuck"); }
  }
  private respawn(why: "water" | "stuck" | "void"): void {
    this.taxi.place(this.safe.p, this.safe.yaw); this.stuckT = 0; this.stuck = false; this.score.crash(true, "solid"); this.score.collisions--; this.penalise(PENALTY.respawnScore);
    if (this.mode.clock > 0) this.clock = Math.max(0.01, this.clock - PENALTY.respawnTime); else if (this.mode.id === "trial") this.clock += PENALTY.respawnTime;
    this.traffic.agents.filter((a) => Math.hypot(a.x - this.safe.p.x, a.z - this.safe.p.z) < 12).forEach((a) => { a.s = Math.max(1, a.s - 14); });
    this.emit({ t: "respawn", why });
  }

  // ------------------------------------------------------------------ Skill School
  startLesson(n: number): void {
    const L = this.city.layout, id = LESSONS[n]?.id; if (!id) { this.schoolOver = true; this.finish(); return; }
    this.lesson = n; this.lessonT = 0; this.lessonN = 0; this.lessonDone = 0; this.ring = null; this.fares.candidates = []; this.fares.ride = null; this.fares.phase = "seek"; this.route = null; this.guide = null;
    let e = L.h(5, 0), p = edgePoint(e, e.len * 0.3, 4.6), yaw = Math.atan2(e.dx, e.dz), density = 0;
    if (id === "brake" || id === "stop") { const f = id === "brake" ? L.h(7, 0) : L.h(6, 0), q = edgePoint(f, f.len * (id === "brake" ? 0.25 : 0.6), 4.6); this.ring = { x: q.x, y: q.y, z: q.z, r: id === "brake" ? 9 : 5 }; }
    if (id === "near") { density = 34; e = L.h(5, 2); p = edgePoint(e, e.len * 0.3, 4.6); yaw = Math.atan2(e.dx, e.dz); }
    if (id === "jump") { const c = L.cell(7, 6), a = cellPos(c, 0.03, 0.5), b = cellPos(c, 0.4, 0.5); p = a; yaw = Math.atan2(b.x - a.x, b.z - a.z); }
    if (id === "shortcut") { const c = L.cell(4, 0), a = cellPos(c, 0.015, 0.5), b = cellPos(c, 0.4, 0.5); p = a; yaw = Math.atan2(b.x - a.x, b.z - a.z); }
    if (id === "fare") {
      const h = this.city.hubs[0]; p = h; yaw = h.yaw; density = 20;
      const s = [...this.city.spots].filter((q) => Math.hypot(q.x - h.x, q.z - h.z) > 40).sort((a, b) => Math.hypot(a.x - h.x, a.z - h.z) - Math.hypot(b.x - h.x, b.z - h.z))[0], d = this.city.destinations.find((q) => q.def.id === "dice")!, i = this.fares.routeInfo(s, d);
      this.fares.candidates = [{ id: 9000, spot: s, dest: d, cls: "short", who: PASSENGERS[2], dist: i.dist, par: i.par, patience: i.par * 1.9, born: 0 }];
    }
    this.ringMax = this.ring ? Math.hypot(this.ring.x - p.x, this.ring.z - p.z) + 70 : 0; // wandering this far restarts the lesson
    this.traffic.clear(); this.traffic.density = density; this.taxi.place(p, yaw); this.taxi.tailwind = id === "jump" ? 100 : 40; this.taxi.damage = 0;
    this.safe = { p, yaw }; if (density) this.traffic.prewarm(p.x, p.z); this.crowd.scatter(p); this.locate();
  }
  private passLesson(): void { if (this.lessonDone > 0) return; this.lessonDone = 1.6; this.emit({ t: "lesson", index: this.lesson, done: true }); }
  private lessonEvent(e: GameEvent): void {
    const id = LESSONS[this.lesson].id;
    if (id === "surge" && e.t === "surge") this.passLesson();
    if (id === "drift" && e.t === "driftEnd" && e.clean && e.metres > 9) this.passLesson();
    if (id === "grip" && e.t === "gripTurn") this.passLesson();
    if (id === "near" && e.t === "nearMiss" && ++this.lessonN >= 2) this.passLesson();
    if (id === "jump" && e.t === "land" && e.air > 0.6 && e.metres > 24) this.passLesson();
    if (id === "shortcut" && e.t === "shortcut" && this.city.shortcuts[e.index].def.id === "fishbone") this.passLesson();
    if (id === "fare" && e.t === "delivered") this.passLesson();
    if (id === "fare" && e.t === "fareFailed") this.startLesson(this.lesson);
  }
  private lessonTick(): void {
    this.lessonT += DT; const id = LESSONS[this.lesson].id, t = this.taxi, R = this.ring;
    if (this.lessonDone > 0) { this.lessonDone -= DT; if (this.lessonDone <= 0) this.startLesson(this.lesson + 1); return; }
    if (id === "accel" && t.kmh >= 80) this.passLesson();
    if (R) { const d = Math.hypot(R.x - t.pos.x, R.z - t.pos.z); if (t.kmh < 4 && d < (id === "stop" ? 3 : R.r)) this.passLesson(); else if (d > this.ringMax) this.startLesson(this.lesson); }
    if (id === "jump" && this.lessonT > 3 && t.grounded === 4 && t.pos.y < 24 && t.kmh < 60 && t.pos.x > this.city.layout.cell(8, 6).sw.x - 30) this.startLesson(this.lesson);
  }

  /** Cheap state fingerprint used by replay checks. */
  hash(): number { const p = this.taxi.pos; let h = 2166136261; for (const v of [p.x * 100, p.y * 100, p.z * 100, this.score.total, this.traffic.agents.length, this.fares.deliveries, this.clock * 100]) h = Math.imul(h ^ (Math.round(v) | 0), 16777619); return h >>> 0; }
  results(): Results {
    const S = this.score, F = this.fares, trial = this.mode.id === "trial", quick = this.mode.id === "quick" ? 0.8 : 1, total = Math.round(S.total), ok = trial && F.failed === 0;
    return {
      mode: this.mode.id, taxi: this.opt.taxi, score: total, rank: rankFor(total, quick), deliveries: F.deliveries, failed: F.failed, fares: this.fareTotal, tips: S.allTips, bestChain: S.bestChain, bestTier: S.best, collisions: S.collisions, shortcuts: this.shortcutsRun, discovered: [...this.newFound],
      timeBonus: this.timeBonus, seconds: trial ? this.clock : this.time, efficiency: F.driven > 1 ? clamp(F.legal / F.driven, 0, 2) : 0, grades: this.grades, ...(trial ? { medal: ok ? medalFor(this.clock, this.trialPar) : "none", par: this.trialPar, trial: this.mode.trial ?? 0 } : {}),
    };
  }
  dispose(): void { this.phys.world.free(); }
}
export { ARRIVE_R };
