/** Lane-following traffic agents that become real rigid bodies around the taxi. */
import { approach, clamp, damp, lerp, Quat, quatYawPitch, wrapAngle, yawOf, V3 } from "../core/math";
import type { GameEvent } from "../core/events";
import { Rng } from "../core/rng";
import type { City } from "../world/city";
import { DT, G_KNOCKED, G_LANE, PhysicsWorld, RAPIER } from "../sim/physics";
import { hasSignal, Lane, LaneGraph, lanePose, signal } from "./lanes";

export interface TrafficType { id: string; half: [number, number, number]; mass: number; speed: number; weight: number }
export const TRAFFIC_TYPES: TrafficType[] = [
  { id: "hatch", half: [0.88, 0.7, 1.85], mass: 900, speed: 1.05, weight: 5 }, { id: "sedan", half: [0.92, 0.7, 2.2], mass: 1150, speed: 1, weight: 6 },
  { id: "coupe", half: [0.9, 0.6, 2.05], mass: 1000, speed: 1.15, weight: 3 }, { id: "van", half: [1.0, 1.05, 2.4], mass: 1700, speed: 0.92, weight: 3 },
  { id: "pickup", half: [1.0, 0.85, 2.5], mass: 1500, speed: 0.95, weight: 2 }, { id: "bus", half: [1.25, 1.45, 5.2], mass: 5200, speed: 0.8, weight: 1.2 },
  { id: "truck", half: [1.2, 1.5, 3.8], mass: 3800, speed: 0.82, weight: 1.4 },
];
export type AgentState = "cruise" | "follow" | "signal" | "turn" | "avoid" | "knocked";
export interface Agent {
  id: number; type: number; color: number; lane: Lane; next: Lane; s: number; v: number; bias: number; lat: number; latT: number;
  state: AgentState; timer: number; wait: number; honkCd: number; missCd: number; side: number; minGap: number;
  x: number; y: number; z: number; rot: Quat; yaw: number; body: RAPIER.RigidBody; col: RAPIER.Collider; near: boolean; brake: boolean;
}
const NEAR = 42, SPAWN_MIN = 95, SPAWN_MAX = 235, DESPAWN = 275;

export class Traffic {
  readonly graph: LaneGraph; readonly agents: Agent[] = []; private byHandle = new Map<number, Agent>(); private nextId = 1;
  private lists = new Map<number, Agent[]>();
  constructor(city: City, private pw: PhysicsWorld, private rng: Rng, public density: number) { this.graph = new LaneGraph(city); }

  hitInfo = (h: number): { mass: number } | null => { const a = this.byHandle.get(h); return a ? { mass: TRAFFIC_TYPES[a.type].mass } : null; };

  private acquire(): Agent {
    const r = this.rng, total = TRAFFIC_TYPES.reduce((s, t) => s + t.weight, 0); let w = r.next() * total, type = 0;
    while (w > TRAFFIC_TYPES[type].weight) w -= TRAFFIC_TYPES[type++].weight;
    const T = TRAFFIC_TYPES[type], body = this.pw.world.createRigidBody(RAPIER.RigidBodyDesc.dynamic().setGravityScale(0).setEnabled(false).setAngularDamping(0.9).setLinearDamping(0.15));
    const col = this.pw.world.createCollider(RAPIER.ColliderDesc.roundCuboid(T.half[0] - 0.1, T.half[1] - 0.1, T.half[2] - 0.1, 0.1).setMass(T.mass).setFriction(0.35).setRestitution(0.25).setCollisionGroups(G_LANE), body);
    const lane = this.graph.drivable[0], a: Agent = { id: this.nextId++, type, color: r.int(12), lane, next: lane, s: 0, v: 0, bias: r.range(0.85, 1.15), lat: 0, latT: 0, state: "cruise", timer: 0, wait: 0, honkCd: 0, missCd: 0, side: 0, minGap: 99, x: 0, y: 0, z: 0, rot: { x: 0, y: 0, z: 0, w: 1 }, yaw: 0, body, col, near: false, brake: false };
    this.byHandle.set(col.handle, a); return a;
  }
  private release(a: Agent): void { this.byHandle.delete(a.col.handle); this.pw.world.removeRigidBody(a.body); const k = this.agents.indexOf(a); if (k >= 0) this.agents.splice(k, 1); }

  clear(): void { while (this.agents.length) this.release(this.agents[0]); }
  /** Fill the streets around a start point before the player can see them. */
  prewarm(x: number, z: number): void { for (let k = 0; k < 900 && this.agents.length < this.density; k++) this.trySpawn(x, z, 30, SPAWN_MAX, 0, 0); }

  private trySpawn(px: number, pz: number, rMin: number, rMax: number, fx: number, fz: number): boolean {
    const l = this.rng.pick(this.graph.drivable), s = this.rng.range(3, Math.max(4, l.len - 8)), p = lanePose(l, s, 0), dx = p.x - px, dz = p.z - pz, d = Math.hypot(dx, dz);
    if (d < rMin || d > rMax) return false;
    // Never pop in ahead of the taxi unless well beyond readable distance.
    if ((dx * fx + dz * fz) / d > 0.55 && d < 185) return false;
    for (const a of this.agents) if (Math.hypot(a.x - p.x, a.z - p.z) < 16) return false;
    const a = this.acquire(); a.lane = l; a.s = s; a.v = l.limit * 0.8; a.next = this.choose(l);
    this.pose(a); this.agents.push(a); return true;
  }
  private choose(l: Lane): Lane {
    const x = l.exits; if (x.length === 1) return x[0];
    const straight = x.filter((e) => e.turn === "straight");
    return straight.length && this.rng.chance(0.62) ? this.rng.pick(straight) : this.rng.pick(x);
  }
  private pose(a: Agent): void {
    const h = TRAFFIC_TYPES[a.type].half[2] * 0.7, p = lanePose(a.lane, a.s, a.lat), f = a.s + h <= a.lane.len ? lanePose(a.lane, a.s + h, a.lat) : lanePose(a.next, a.s + h - a.lane.len, a.lat);
    const dx = f.x - p.x, dz = f.z - p.z, l = Math.hypot(dx, dz) || 1, yaw = Math.atan2(dx, dz), pitch = Math.atan2(f.y - p.y, l);
    a.x = p.x; a.y = p.y + TRAFFIC_TYPES[a.type].half[1] + 0.28; a.z = p.z; a.yaw = yaw; a.rot = quatYawPitch(yaw, clamp(pitch, -0.35, 0.35));
  }

  /** Decide and move. `taxi` is treated as just another road user, with extra caution. */
  pre(time: number, taxi: { pos: V3; vel: V3; yaw: number; half: number; shove: number }, honking: boolean, emit: (e: GameEvent) => void): void {
    const { pos, vel } = taxi, fx = Math.sin(taxi.yaw), fz = Math.cos(taxi.yaw);
    for (let k = 0; k < 3 && this.agents.length < this.density; k++) this.trySpawn(pos.x, pos.z, SPAWN_MIN, SPAWN_MAX, fx, fz);
    this.lists.clear();
    for (const a of this.agents) if (a.state !== "knocked") { let l = this.lists.get(a.lane.id); if (!l) this.lists.set(a.lane.id, (l = [])); l.push(a); }
    for (const l of this.lists.values()) l.sort((p, q) => p.s - q.s);
    for (const a of [...this.agents]) {
      const dx = a.x - pos.x, dz = a.z - pos.z, d = Math.hypot(dx, dz);
      if (d > DESPAWN || a.y < -4) { this.release(a); continue; }
      a.honkCd -= DT; a.missCd -= DT;
      if (a.state === "knocked") { this.tumbling(a, d, dx * fx + dz * fz); continue; }
      this.drive(a, time, pos, vel, taxi.half, d, honking, emit);
      this.moveBody(a, d);
    }
  }

  private drive(a: Agent, time: number, pos: V3, vel: V3, taxiHalf: number, d: number, honking: boolean, emit: (e: GameEvent) => void): void {
    const T = TRAFFIC_TYPES[a.type], L = a.lane, len = T.half[2];
    let target = L.limit * T.speed * a.bias, gap = 1e9, lead = target; a.state = L.kind === "conn" && L.turn !== "straight" ? "turn" : "cruise";
    if (a.next.kind === "conn" && a.next.turn !== "straight") target = Math.min(target, a.next.limit + (L.len - a.s) * 0.35);
    const list = this.lists.get(L.id)!, i = list.indexOf(a);
    const see = (o: Agent, dist: number): void => { const g = dist - len - TRAFFIC_TYPES[o.type].half[2]; if (g < gap) { gap = g; lead = o.v; } };
    if (i < list.length - 1) see(list[i + 1], list[i + 1].s - a.s);
    else {
      const n1 = this.lists.get(a.next.id); if (n1?.length) see(n1[0], L.len - a.s + n1[0].s);
      else if (a.next.kind === "conn") { const n2 = this.lists.get(a.next.exits[0].id); if (n2?.length) see(n2[0], L.len - a.s + a.next.len + n2[0].s); }
    }
    // Junction control: signals where fitted, otherwise first-come right of way.
    const toEnd = L.len - a.s - len;
    if (L.kind === "road" && L.node && toEnd < 22) {
      const n = L.node; let hold = false;
      if (hasSignal(n)) { const c = signal(n, time)[L.axis!]; hold = c === "r" || (c === "y" && toEnd > 5); }
      if (!hold && toEnd < 7 && a.wait < 7) hold = this.agents.some((o) => {
        if (o === a || o.lane.kind !== "conn" || o.lane.node !== n || o.state === "knocked") return false;
        const c = a.next, q = o.lane; if (q.from === c.from) return false;
        const opposing = q.axis === c.axis; return !(opposing && q.turn !== "left" && c.turn !== "left");
      });
      const exit = this.lists.get(a.next.exits[0].id); if (exit?.length && exit[0].s < 9 + len && exit[0].v < 2) hold = true;
      if (hold) { a.state = "signal"; a.wait += DT; if (toEnd < gap) { gap = Math.max(0, toEnd); lead = 0; } }
    } else a.wait = 0;
    // The taxi: queue behind it, brake or swerve if it is bearing down.
    a.latT = 0;
    if (d < 48) {
      const s = Math.sin(a.yaw), c = Math.cos(a.yaw), rx = pos.x - a.x, rz = pos.z - a.z, f = rx * s + rz * c, l = rx * c - rz * s, along = vel.x * s + vel.z * c, dy = Math.abs(pos.y - a.y);
      if (dy < 3.5) {
        if (f > 0 && f < 34 && Math.abs(l - a.lat) < 2.1) {
          const g = f - len - taxiHalf - 0.6;
          if (along > -3 && g < gap) { gap = Math.max(0, g); lead = Math.max(0, along); if (g < 4 && a.v < 1.5) { a.timer += DT; if (a.timer > 2.2 && a.honkCd <= 0) { a.honkCd = 4; emit({ t: "honk", x: a.x, z: a.z }); } if (a.timer > 4) a.latT = l > 0 ? -1.7 : 1.7; } }
          if (along < -8) { a.state = "avoid"; a.latT = l > a.lat ? -1.5 : 1.5; target *= 0.5; if (a.honkCd <= 0 && f < 26) { a.honkCd = 3; emit({ t: "honk", x: a.x, z: a.z }); } }
        } else a.timer = 0;
        if (honking && f < 0 && f > -26 && Math.abs(l) < 2.4) { a.state = "avoid"; a.latT = 1.8; target *= 0.8; }
        else if (f < 0 && f > -20 && Math.abs(l) < 2 && along - a.v > 14) a.latT = l > 0 ? -1.1 : 1.1;
      }
    }
    if (gap < 1e8) { const safe = lead + Math.sqrt(Math.max(0, 2 * 5.5 * Math.max(0, gap - 2))); if (safe < target) { target = safe; if (a.state === "cruise") a.state = "follow"; } if (gap < 1.2) target = 0; }
    a.brake = target < a.v - 0.4;
    a.v = approach(a.v, target, (target > a.v ? 3.6 : 9) * DT); a.lat = damp(a.lat, a.latT, 2.6, DT);
    // Occasional lane changes on avenues, only into a clear space.
    if (L.kind === "road" && L.count === 2 && a.s > 12 && a.s < L.len - 26 && Math.abs(a.lat) < 0.2 && this.rng.chance(0.0012)) {
      const o = this.graph.lanes[L.id + (L.idx === 0 ? 1 : -1)], ol = this.lists.get(o.id);
      if (!ol?.some((q) => Math.abs(q.s - a.s) < 15)) { a.lane = o; a.lat = L.idx === 0 ? -4.3 : 4.3; a.next = this.choose(o); }
    }
    a.s += a.v * DT;
    if (a.s >= a.lane.len) { a.s -= a.lane.len; a.lane = a.next; a.next = this.choose(a.lane); a.wait = 0; }
  }
  private moveBody(a: Agent, d: number): void {
    const ox = a.x, oy = a.y, oz = a.z, oyaw = a.yaw;
    this.pose(a);
    const near = d < NEAR;
    if (near && !a.near) { a.near = true; a.body.setEnabled(true); a.body.setGravityScale(0, true); a.col.setCollisionGroups(G_LANE); a.body.setTranslation({ x: ox, y: oy, z: oz }, true); a.body.setRotation(a.rot, true); }
    else if (!near && a.near) { a.near = false; a.body.setEnabled(false); }
    if (near) {
      const t = a.body.translation();
      a.body.setLinvel({ x: (a.x - t.x) / DT, y: (a.y - t.y) / DT, z: (a.z - t.z) / DT }, true); a.body.setAngvel({ x: 0, y: wrapAngle(a.yaw - oyaw) / DT, z: 0 }, true); a.body.setRotation(a.rot, true);
    }
  }
  private tumbling(a: Agent, d: number, ahead: number): void {
    a.timer += DT;
    const v = a.body.linvel(), sp = Math.hypot(v.x, v.y, v.z);
    if (a.timer > 2.4 && (sp < 2 || a.timer > 6)) { if (d > 60 || (ahead < -8 && d > 24)) this.release(a); else if (a.timer > 4.5) this.recover(a); }
  }
  /** Hop back into the nearest lane once things have calmed down. */
  private recover(a: Agent): void {
    let best: Lane | null = null, bs = 0, bd = 14;
    for (const l of this.graph.drivable) { if (Math.hypot(l.mid.x - a.x, l.mid.z - a.z) > l.len / 2 + 20) continue; for (let s = 2; s < l.len - 6; s += 3) { const p = lanePose(l, s, 0), q = Math.hypot(p.x - a.x, p.z - a.z) + Math.abs(p.y - a.y) + Math.abs(wrapAngle(p.yaw - yawOf(a.rot))) * 1.5; if (q < bd && !this.agents.some((o) => o !== a && Math.hypot(o.x - p.x, o.z - p.z) < 9)) { bd = q; best = l; bs = s; } } }
    if (!best) { if (a.timer > 9) this.release(a); return; }
    a.lane = best; a.s = bs; a.next = this.choose(best); a.v = 0; a.lat = 0; a.latT = 0; a.timer = 0; a.state = "cruise"; a.near = false; this.pose(a);
  }
  /** Contact resolution: struck vehicles leave lane control and obey physics. Returns ids hit. */
  post(taxiCol: RAPIER.Collider, taxiVel: V3, shove: number): void {
    const w = this.pw.world;
    w.contactPairsWith(taxiCol, (o) => {
      const a = this.byHandle.get(o.handle); if (!a || a.state === "knocked") return;
      let touch = false; w.contactPair(taxiCol, o, (m) => { if (m.numContacts() > 0 && m.contactDist(0) < 0.02) touch = true; });
      if (!touch) return;
      const v = a.body.linvel(), rel = Math.hypot(taxiVel.x - v.x, taxiVel.z - v.z);
      a.state = "knocked"; a.timer = 0; a.missCd = 6; a.body.setGravityScale(1, true); a.col.setCollisionGroups(G_KNOCKED);
      const T = TRAFFIC_TYPES[a.type], heavy = clamp(1200 / T.mass, 0.2, 1.2) * shove, side = Math.sign((taxiVel.x * Math.cos(a.yaw) - taxiVel.z * Math.sin(a.yaw)) || 1);
      a.body.setLinvel({ x: lerp(v.x, taxiVel.x, 0.45 * heavy), y: v.y + Math.min(5, rel * 0.13 * heavy), z: lerp(v.z, taxiVel.z, 0.45 * heavy) }, true);
      a.body.setAngvel({ x: 0, y: side * clamp(rel * 0.11 * heavy, 0, 3.2), z: 0 }, true);
    });
    for (const a of this.agents) if (a.state === "knocked") { const t = a.body.translation(), q = a.body.rotation(); a.x = t.x; a.y = t.y; a.z = t.z; a.rot = { x: q.x, y: q.y, z: q.z, w: q.w }; a.yaw = yawOf(a.rot); }
  }
}
