import { randomLook } from '../character/actor';
import { type V3, clamp, damp, dampAngle, dist2, hash2, quatFromYPR, wrapAngle, yawOf } from '../core/math';
import type { Sim } from '../session/sim';
import { AiDriver } from '../vehicles/driver';
import { CIVILIAN_MODELS, PAINTS, type VehicleId } from '../vehicles/specs';
import type { Vehicle } from '../vehicles/vehicle';
import { type LanePath, samplePath } from '../world/roadGraph';

export interface TrafficCar {
  v: Vehicle; path: LanePath; s: number; speed: number; next: number; lateral: number; wantLat: number; caution: number;
  wait: number; panic: number; upset: number; recover: AiDriver | null; patrol: boolean; stopReason: 'none' | 'signal' | 'lead' | 'obstacle' | 'yield' | 'junction' | 'siren'; yaw: number; cmd: V3;
}
interface Obstacle { x: number; z: number; r: number; vx: number; vz: number; soft: boolean; v: Vehicle | null }
const O = { x: 0, z: 0, dx: 0, dz: 0 };

/** Lane-graph traffic. Cars ride a velocity servo on their lane until physics disagrees, then hand over to the full vehicle model. */
export class Traffic {
  cars: TrafficCar[] = [];
  target = 24; parkedTarget = 20;
  private byPath = new Map<number, TrafficCar[]>();
  private parked = new Map<number, Vehicle>();
  private touched = new Set<number>();
  private spawnT = 0;
  constructor(private sim: Sim) {}

  private lanes(): LanePath[] { return this.sim.world.roads.paths.filter((p) => p.kind === 'lane'); }
  private laneList: LanePath[] | null = null;

  fill(): void { for (let i = 0; i < 140 && this.cars.length < this.target; i++) this.trySpawn(28, true); this.updateParked(true); }

  private trySpawn(minD: number, initial = false): boolean {
    const sim = this.sim, r = sim.rng, L = (this.laneList ??= this.lanes()), c = sim.focus();
    for (let k = 0; k < 14; k++) {
      const path = r.pick(L), s = r.range(4, Math.max(5, path.len - 8));
      samplePath(path, s, O);
      const d = dist2(O.x, O.z, c.x, c.z);
      if (d < minD || d > 215 || (!initial && sim.inView(O.x, O.z)) || sim.vehicles.some((v) => dist2(v.pos.x, v.pos.z, O.x, O.z) < 13)) continue;
      const patrol = this.cars.filter((q) => q.patrol).length < 1 && r.chance(0.25);
      const id: VehicleId = patrol ? 'sentinel' : r.pick(CIVILIAN_MODELS);
      const v = sim.spawnVehicle(id, patrol ? 0xf2efe6 : r.pick(PAINTS.civ!), O.x, O.z, yawOf(O.dx, O.dz));
      v.driver = patrol ? 'police' : 'civ'; v.rider = patrol ? { ...sim.look('warden') } : randomLook(r);
      this.attach(v, path, s, patrol);
      return true;
    }
    return false;
  }
  attach(v: Vehicle, path: LanePath, s: number, patrol = false): TrafficCar {
    v.mode = 'lane'; v.body.setGravityScale(0, true);
    const r = this.sim.rng;
    const car: TrafficCar = { v, path, s, speed: Math.min(v.speed, path.speed) || path.speed * 0.6, next: this.pickNext(path), lateral: 0, wantLat: 0, caution: r.range(0.8, 1.25), wait: 0, panic: 0, upset: 0, recover: null, patrol, stopReason: 'none', yaw: v.yaw, cmd: { x: 0, y: 0, z: 0 } };
    this.cars.push(car);
    return car;
  }
  private pickNext(p: LanePath): number {
    const opts = p.next.map((i) => this.sim.world.roads.paths[i]!);
    const w = opts.map((o) => (o.turn === 'straight' ? 3 : 1)), sum = w.reduce((a, b) => a + b, 0);
    let q = this.sim.rng.next() * sum;
    for (let i = 0; i < opts.length; i++) { q -= w[i]!; if (q <= 0) return opts[i]!.id; }
    return opts[0]!.id;
  }
  release(car: TrafficCar): void { this.cars = this.cars.filter((c) => c !== car); car.v.body.setGravityScale(1, true); car.v.mode = 'free'; }
  carOf(v: Vehicle): TrafficCar | undefined { return this.cars.find((c) => c.v === v); }

  /** Parked cars are deterministic per kerb slot, so the same street always looks the same until you change it. */
  private updateParked(initial = false): void {
    const sim = this.sim, c = sim.focus(), slots = sim.world.roads.parking, lots = sim.world.parkingLots, n = slots.length + lots.length;
    for (let i = 0; i < n; i++) {
      const p = i < slots.length ? slots[i]! : lots[i - slots.length]!, d = dist2(p.x, p.z, c.x, c.z), have = this.parked.get(i);
      if (have) {
        if (have.driver !== 'none' || dist2(have.pos.x, have.pos.z, p.x, p.z) > 4 || have.playerOwned) { this.parked.delete(i); this.touched.add(i); }
        else if (d > 165 && !have.mission) { sim.removeVehicle(have); this.parked.delete(i); }
        continue;
      }
      if (this.touched.has(i)) { if (d > 230) this.touched.delete(i); continue; }
      if (d > 135 || this.parked.size >= this.parkedTarget + 8 || hash2(i, 77) > (i < slots.length ? 0.24 : 0.72)) continue;
      if (!initial && d < 100 && sim.inView(p.x, p.z)) continue;
      if (sim.vehicles.some((v) => dist2(v.pos.x, v.pos.z, p.x, p.z) < 5.5) || (d < 9 && initial)) continue;
      const id = CIVILIAN_MODELS[Math.floor(hash2(i, 5) * CIVILIAN_MODELS.length)]!, v = sim.spawnVehicle(id, PAINTS.civ![Math.floor(hash2(i, 9) * 12)]!, p.x, p.z, p.yaw);
      v.mode = 'parked'; v.locked = hash2(i, 13) < 0.28 && id !== 'kite'; v.body.sleep(); this.parked.set(i, v);
    }
  }

  update(dt: number): void {
    const sim = this.sim, f = sim.focus();
    this.spawnT -= dt;
    if (this.spawnT <= 0) {
      this.spawnT = 0.35;
      if (this.cars.length < this.target) this.trySpawn(85);
      for (const c of [...this.cars]) {
        const d = dist2(c.v.pos.x, c.v.pos.z, f.x, f.z);
        if ((d > 245 || (d > 95 && c.upset > 14)) && !c.v.mission && !sim.inView(c.v.pos.x, c.v.pos.z)) { this.release(c); sim.removeVehicle(c.v); }
      }
      this.updateParked();
    }
    for (const l of this.byPath.values()) l.length = 0;
    for (const c of this.cars) if (c.v.mode === 'lane') { let l = this.byPath.get(c.path.id); if (!l) this.byPath.set(c.path.id, (l = [])); l.push(c); }
    const obs: Obstacle[] = [];
    for (const v of sim.vehicles) if (v.mode !== 'lane') obs.push({ x: v.pos.x, z: v.pos.z, r: v.spec.width * 0.5 + 0.3, vx: v.vel.x, vz: v.vel.z, soft: false, v });
    for (const a of sim.actorsNear(f.x, f.z, 170)) if (!a.vehicle && a.surf === 1) obs.push({ x: a.pos.x, z: a.pos.z, r: 0.55, vx: a.vel.x, vz: a.vel.z, soft: true, v: null });
    for (const c of [...this.cars]) { if (c.v.mode === 'lane') this.drive(c, dt, obs); else this.disturbed(c, dt); }
  }

  private lead(c: TrafficCar): { gap: number; speed: number } {
    let gap = 999, speed = 0;
    const half = c.v.spec.len / 2;
    for (const o of this.byPath.get(c.path.id) ?? []) if (o !== c && o.s > c.s && o.s - c.s < gap) { gap = o.s - c.s - half - o.v.spec.len / 2; speed = o.speed; }
    if (gap > 60) {
      let base = c.path.len - c.s, id = c.path.kind === 'lane' ? c.next : c.path.next[0]!;
      for (let k = 0; k < 2 && base < 45; k++) {
        const p = this.sim.world.roads.paths[id]!;
        for (const o of this.byPath.get(id) ?? []) { const g = base + o.s - half - o.v.spec.len / 2; if (g < gap) { gap = g; speed = o.speed; } }
        base += p.len; id = p.next[0]!;
      }
    }
    return { gap, speed };
  }

  private junctionClear(c: TrafficCar, turn: LanePath): boolean {
    for (const id of turn.conflicts) { const l = this.byPath.get(id); if (l && l.length) return false; }
    // Yield left turns to oncoming traffic about to enter.
    const exit = this.sim.world.roads.paths[turn.next[0]!]!;
    for (const o of this.byPath.get(exit.id) ?? []) if (o.s < c.v.spec.len + 3.5) return false;
    if (turn.turn === 'left') for (const id of turn.conflicts) { const q = this.sim.world.roads.paths[id]!; if (q.turn === 'left') continue; for (const o of this.cars) if (o.v.mode === 'lane' && o.next === id && o.path.kind === 'lane' && o.path.len - o.s < 16 && o.speed > 2.5) return false; }
    return true;
  }

  private drive(c: TrafficCar, dt: number, obs: Obstacle[]): void {
    const sim = this.sim, roads = sim.world.roads, v = c.v, half = v.spec.len / 2;
    if (v.impact > 2.6) { this.upset(c); return; }
    c.panic = Math.max(0, c.panic - dt);
    let vmax = c.path.speed * (c.panic > 0 ? 1.55 : 1 / c.caution);
    if (c.path.kind === 'lane' && c.path.len - c.s < 16) vmax = Math.min(vmax, Math.max(roads.paths[c.next]!.speed, 4) + (c.path.len - c.s) * 0.35);
    let gap = 999, lead = 0; c.stopReason = 'none';
    const l = this.lead(c);
    if (l.gap < gap) { gap = l.gap; lead = l.speed; if (gap < 14) c.stopReason = 'lead'; }
    if (c.path.kind === 'lane') {
      const toLine = c.path.len - c.s - half - 0.4, node = roads.nodes[c.path.node]!, turn = roads.paths[c.next]!;
      if (toLine > -2 && toLine < 40) {
        let hold = false;
        if (node.signal && c.panic <= 0) { const ph = sim.signals.vehicle(node.idx, c.path.arm); if (ph === 'red' || (ph === 'yellow' && toLine > c.speed * 1.1)) { hold = true; c.stopReason = 'signal'; } }
        if (!hold && toLine < 7 && !this.junctionClear(c, turn) && c.wait < 9) { hold = true; c.stopReason = 'junction'; }
        if (!hold && !node.signal && node.arms.length > 2 && toLine < 9 && c.wait < 0.7) { hold = toLine > 0.6 || c.speed > 0.6 || c.wait < 0.7; if (toLine < 1.4 && c.speed < 0.8) c.wait += dt; c.stopReason = 'yield'; }
        if (hold && Math.max(0.05, toLine) < gap) { gap = Math.max(0.05, toLine); lead = 0; }
      }
    }
    // Dynamic obstacles sampled along the path ahead: people, the player, wrecks.
    const reach = 5 + c.speed * 1.7;
    let siren = false;
    for (const o of obs) {
      const dx = o.x - v.pos.x, dz = o.z - v.pos.z, d2 = dx * dx + dz * dz;
      if (o.v?.siren && d2 < 45 * 45) siren = true;
      if (d2 > (reach + 6) * (reach + 6)) continue;
      const ahead = dx * Math.sin(c.yaw) + dz * Math.cos(c.yaw);
      if (ahead < 0.5) continue;
      for (let q = half + 0.8; q < reach + half; q += 1.7) {
        this.along(c, q);
        const lx = O.x + O.dz * c.lateral, lz = O.z - O.dx * c.lateral;
        const pred = o.soft ? 0.35 : 0;
        if (dist2(o.x + o.vx * pred, o.z + o.vz * pred, lx, lz) < o.r + v.spec.width / 2 + (o.soft ? 0.25 : 0.05)) {
          const g = q - half - 1.2;
          if (g < gap) { gap = Math.max(0.05, g); lead = Math.max(0, o.vx * O.dx + o.vz * O.dz) * 0.8; c.stopReason = 'obstacle'; }
          break;
        }
      }
    }
    if (siren && c.path.kind === 'lane') { c.wantLat = 1.5; vmax = Math.min(vmax, 3.2); c.stopReason = 'siren'; } else if (c.stopReason !== 'obstacle') c.wantLat = 0;
    // Intelligent driver model.
    const amax = c.panic > 0 ? 5 : 2.4, want = 1.7 + c.speed * 1.05 * c.caution + (c.speed * (c.speed - lead)) / (2 * Math.sqrt(amax * 4));
    const acc = amax * (1 - (c.speed / Math.max(0.5, vmax)) ** 4 - (gap < 90 ? (Math.max(0, want) / Math.max(0.3, gap)) ** 2 : 0));
    c.speed = Math.max(0, c.speed + clamp(acc, -9, amax) * dt);
    if (c.speed < 0.3 && c.stopReason !== 'signal') { c.wait += dt; } else if (c.speed > 2.5) c.wait = 0;
    if (c.stopReason === 'obstacle' && c.wait > 2.2) {
      if (v.horn <= 0 && sim.rng.chance(dt * (0.5 / c.caution))) { v.horn = 0.5; sim.events.emit('horn', { x: v.pos.x, z: v.pos.z, id: v.id }); }
      if (c.wait > 4) c.wantLat = c.wantLat || (c.path.edge >= 0 && roads.edges[c.path.edge]!.half > 7 && c.path.laneIdx > 0 ? 0 : -2.4); // squeeze around toward the centre line
      if (c.wait > 26 && !sim.inView(v.pos.x, v.pos.z)) { this.release(c); if (!v.mission) sim.removeVehicle(v); return; }
    }
    c.lateral = damp(c.lateral, c.wantLat, 1.6, dt);
    c.s += c.speed * dt;
    while (c.s >= c.path.len) { c.s -= c.path.len; const id = c.path.kind === 'lane' ? c.next : c.path.next[0]!; c.path = roads.paths[id]!; if (c.path.kind === 'lane') c.next = this.pickNext(c.path); }
    this.servo(c, dt);
  }
  private along(c: TrafficCar, d: number): void {
    let s = c.s + d, p = c.path;
    if (s > p.len) { s -= p.len; p = this.sim.world.roads.paths[p.kind === 'lane' ? c.next : p.next[0]!]!; if (s > p.len) { s -= p.len; p = this.sim.world.roads.paths[p.kind === 'lane' ? p.next[0]! : p.next[0]!]!; } }
    samplePath(p, Math.min(s, p.len), O);
  }

  private servo(c: TrafficCar, dt: number): void {
    const v = c.v, w = this.sim.world, wb = v.spec.wheelbase / 2;
    samplePath(c.path, c.s, O);
    const x = O.x + O.dz * c.lateral, z = O.z - O.dx * c.lateral, slew = clamp((c.wantLat - c.lateral) * 0.08, -0.25, 0.25);
    c.yaw = dampAngle(c.yaw, yawOf(O.dx, O.dz) + slew, 7, dt);
    const sy = Math.sin(c.yaw), cy = Math.cos(c.yaw), hf = w.height(x + sy * wb, z + cy * wb), hb = w.height(x - sy * wb, z - cy * wb);
    const pitch = -Math.atan2(hf - hb, wb * 2), y = (hf + hb) / 2 + v.spec.com, b = v.body;
    const lim = c.speed + 7;
    const g = 9; c.cmd.x = clamp((x - v.pos.x) * g + O.dx * c.speed, -lim, lim); c.cmd.y = clamp((y - v.pos.y) * 12, -9, 9); c.cmd.z = clamp((z - v.pos.z) * g + O.dz * c.speed, -lim, lim);
    b.setLinvel(c.cmd, true); v.expect(c.cmd.x, c.cmd.y, c.cmd.z);
    const q = quatFromYPR(c.yaw, pitch, 0), r = v.quat;
    // Angular velocity that rotates current orientation onto the target.
    let ex = q.w * -r.x + q.x * r.w + q.y * -r.z - q.z * -r.y, ey = q.w * -r.y - q.x * -r.z + q.y * r.w + q.z * -r.x, ez = q.w * -r.z + q.x * -r.y - q.y * -r.x + q.z * r.w;
    const ew = q.w * r.w + q.x * r.x + q.y * r.y + q.z * r.z; if (ew < 0) { ex = -ex; ey = -ey; ez = -ez; }
    b.setAngvel({ x: ex * 2 * 14, y: ey * 2 * 14, z: ez * 2 * 14 }, true);
    v.brakeLight = c.stopReason !== 'none' && c.speed < c.path.speed * 0.6; v.rpm = 0.18 + 0.4 * (c.speed / 14); v.grounded = 4;
    v.steerAngle = damp(v.steerAngle, clamp(wrapAngle(yawOf(O.dx, O.dz) - c.yaw) * 2.4, -0.5, 0.5), 8, dt);
    for (const wh of v.wheels) { wh.comp = 0; wh.slip = 0; wh.ground = true; }
  }

  private upset(c: TrafficCar): void {
    const v = c.v; v.mode = 'free'; v.body.setGravityScale(1, true); c.upset = 0.01; c.recover = null;
    v.ctl.throttle = 0; v.ctl.brake = 1; v.ctl.steer = 0;
  }
  /** CollisionRecovery: stop, take stock, then steer back to the lane; wrecks wait for the player to look away. */
  private disturbed(c: TrafficCar, dt: number): void {
    const v = c.v, roads = this.sim.world.roads;
    if (v.mode === 'parked') return;
    c.upset += dt;
    if (v.driver !== 'civ' && !c.patrol) { this.cars = this.cars.filter((q) => q !== c); return; }
    if (c.upset < 3 + c.caution || v.stalled) { v.ctl.throttle = 0; v.ctl.brake = v.speed > 0.4 && v.fwdSpeed > 0 ? 1 : 0; v.ctl.hand = v.speed < 1; v.ctl.steer = 0; return; }
    v.ctl.hand = false;
    let best: LanePath | null = null, bs = 0, bd = 1e9;
    const e = roads.nearestEdge(v.pos.x, v.pos.z).edge;
    for (const id of [...roads.lanesBetween(e.a, e.b), ...roads.lanesBetween(e.b, e.a)]) {
      const p = roads.paths[id]!; samplePath(p, 0, O);
      if (Math.abs(wrapAngle(yawOf(O.dx, O.dz) - v.yaw)) > 1.6) continue;
      const s = clamp((v.pos.x - p.pts[0]!) * O.dx + (v.pos.z - p.pts[1]!) * O.dz + 8, 2, p.len - 2); samplePath(p, s, O);
      const d = dist2(O.x, O.z, v.pos.x, v.pos.z); if (d < bd) { bd = d; best = p; bs = s; }
    }
    if (!best) { v.ctl.throttle = 0.3; v.ctl.steer = 1; return; }
    samplePath(best, Math.max(0, bs - 8), O);
    const off = dist2(O.x, O.z, v.pos.x, v.pos.z);
    if (off < 1.1 && Math.abs(wrapAngle(yawOf(O.dx, O.dz) - v.yaw)) < 0.3 && !(this.byPath.get(best.id) ?? []).some((o) => Math.abs(o.s - bs + 8) < 8)) {
      c.path = best; c.s = Math.max(0, bs - 8); c.next = this.pickNext(best); c.speed = Math.max(0, v.fwdSpeed); c.upset = 0; c.yaw = v.yaw; c.lateral = 0; c.wantLat = 0; c.wait = 0; v.mode = 'lane'; v.body.setGravityScale(0, true); return;
    }
    c.recover ??= new AiDriver(v, this.sim.world, this.sim.phys);
    samplePath(best, bs, O); c.recover.toward(dt, { x: O.x, z: O.z }, 5);
  }

  panic(x: number, z: number, r: number): void { for (const c of this.cars) if (!c.patrol && dist2(c.v.pos.x, c.v.pos.z, x, z) < r) c.panic = 8; }
}
