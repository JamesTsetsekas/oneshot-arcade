import { Fighter } from '../combat/fighters';
import { type P2, clamp, dist2, yawOf } from '../core/math';
import type { Ped } from '../peds/peds';
import type { Sim } from '../session/sim';
import type { AlertState, CrimeType } from '../sim/types';
import { AiDriver } from '../vehicles/driver';
import type { Vehicle } from '../vehicles/vehicle';

export interface CrimeRecord { id: number; type: CrimeType; severity: number; t: number; x: number; z: number; outfit: string; vehicleId: number; plate: string; witnesses: number[]; camera: number; confidence: number; reported: boolean }
type UnitState = 'respond' | 'pursue' | 'deployed' | 'recall' | 'search' | 'block' | 'leave';
export interface PoliceUnit { id: number; v: Vehicle; ai: AiDriver; state: UnitState; crew: number; officers: Fighter[]; t: number; goal: P2; tactical: boolean; stopT: number; ramT: number }
export interface Drone { x: number; y: number; z: number; yaw: number; active: boolean }

export const CRIME_WEIGHT: Record<CrimeType, number> = { theft: 1, assault: 1.3, display: 0.6, gunfire: 1.3, trespass: 0.9, property: 0.45, collision: 1.2, attackOfficer: 2.4 };
export const TIER_AT = [0, 0.01, 2, 5, 10, 1e9] as const;
export const COOLDOWN = [0, 11, 20, 32, 46, 60] as const;
const BUDGET = [0, 1, 3, 5, 7, 8] as const, ACTIVE = [0, 1, 2, 4, 5, 6] as const;
const NAMES: Record<CrimeType, string> = { theft: 'vehicle theft', assault: 'assault', display: 'person with a weapon', gunfire: 'shots fired', trespass: 'trespass', property: 'property damage', collision: 'pedestrian struck', attackOfficer: 'warden under attack' };

/** Evidence-driven Alert. Nothing here reacts to a crime directly: only to police sight, cameras, or a completed witness call. */
export class Police {
  heat = 0; tier = 0; state: AlertState = 'Unnoticed'; records: CrimeRecord[] = []; units: PoliceUnit[] = [];
  known: { outfit: string | null; vehicles: Set<number> } = { outfit: null, vehicles: new Set() };
  last: P2 = { x: 0, z: 0 }; region = 60; unseen = 99; cool = 0; cuffing = 0; seen = false; drone: Drone = { x: 0, y: 40, z: 0, yaw: 0, active: false };
  spikes: { x: number; z: number; yaw: number; t: number }[] = []; reserve = 0; maxTier = 4; disabledCameras = new Set<number>(); suppressed = 0;
  private spawnT = 0; private blockT = 0; private lastCrime = new Map<CrimeType, number>(); private nextId = 1; private prevState: AlertState = 'Unnoticed';
  constructor(private sim: Sim) {}

  reset(): void {
    for (const u of [...this.units]) this.drop(u);
    this.units = []; this.heat = 0; this.tier = 0; this.records = []; this.known = { outfit: null, vehicles: new Set() }; this.unseen = 99; this.cool = 0; this.cuffing = 0; this.spikes = []; this.drone.active = false; this.setState('Unnoticed');
    for (const p of this.sim.peds.list) if (p.state === 'CallEmergency') { p.state = 'WalkRoute'; p.setPose('move'); }
  }
  private drop(u: PoliceUnit): void { for (const o of u.officers) o.removed = true; u.officers = []; if (!u.v.removed && u.v.driver !== 'player') this.sim.removeVehicle(u.v); this.units = this.units.filter((q) => q !== u); }

  /** Entry point for every crime. Returns the record, or null when it was de-duplicated. */
  crime(type: CrimeType, x: number, z: number, severity = 1): CrimeRecord | null {
    const sim = this.sim, gap = type === 'display' ? 7 : type === 'gunfire' ? 2.2 : 1.2;
    if (sim.time - (this.lastCrime.get(type) ?? -99) < gap || sim.player.actor.dead) return null;
    this.lastCrime.set(type, sim.time);
    const v = sim.player.vehicle, r: CrimeRecord = { id: this.nextId++, type, severity, t: sim.time, x, z, outfit: sim.player.outfit, vehicleId: v?.id ?? -1, plate: v?.plate ?? '', witnesses: [], camera: -1, confidence: 0, reported: false };
    this.records.push(r); if (this.records.length > 40) this.records.shift();
    if (this.policeSee()) { this.confirm(r, 1); return r; }
    const a = sim.player.actor;
    sim.world.cameras.forEach((c, i) => {
      if (r.camera >= 0 || this.disabledCameras.has(i) || dist2(c.x, c.z, a.pos.x, a.pos.z) > c.range) return;
      if (Math.cos(yawOf(a.pos.x - c.x, a.pos.z - c.z) - c.yaw) > 0.45 && sim.phys.los({ x: c.x + Math.sin(c.yaw) * 0.4, y: c.y, z: c.z + Math.cos(c.yaw) * 0.4 }, a.eye()) && !sim.combat.smokeBlocks(c, a.eye())) { r.camera = i; sim.after(1.4, () => this.confirm(r, 0.85)); }
    });
    // Civilians need a plausible view (or, for gunshots, to be in earshot), and have to finish a phone call.
    const loud = type === 'gunfire', range = loud ? 48 : 30;
    const cand = sim.peds.list.filter((p) => p.active && !p.vehicle && p.state !== 'CallEmergency' && dist2(p.pos.x, p.pos.z, x, z) < range && (loud || sim.phys.los(p.eye(), a.eye()))).sort((p, q) => dist2(p.pos.x, p.pos.z, x, z) - dist2(q.pos.x, q.pos.z, x, z));
    r.witnesses = cand.map((p) => p.id);
    let callers = 0;
    for (const p of cand) {
      if (callers >= 2 || p.nerve < 0.3) continue;
      callers++; p.state = 'CallEmergency'; p.caller = 2 + sim.rng.next() * 3; p.callFor = r.id; p.threatX = x; p.threatZ = z; p.setPose('phone'); sim.peds.bark(p, 'call');
    }
    return r;
  }
  /** A witness completed their call. */
  report(p: Ped): void { const r = this.records.find((q) => q.id === p.callFor); if (r) this.confirm(r, 0.6); }
  get calling(): number { return this.sim.peds.list.filter((p) => p.state === 'CallEmergency').length; }

  confirm(r: CrimeRecord, confidence: number): void {
    if (r.reported && r.confidence >= confidence) return;
    const first = !r.reported; r.reported = true; r.confidence = confidence;
    this.known.outfit = r.outfit; if (r.vehicleId >= 0) this.known.vehicles.add(r.vehicleId);
    if (this.tier === 0 || this.unseen > 3) { this.last = { x: r.x, z: r.z }; this.region = 55; this.unseen = Math.max(this.unseen, 3); }
    this.cool = 0;
    if (first) { this.heat += CRIME_WEIGHT[r.type] * r.severity * (0.6 + 0.4 * confidence); const e = this.sim.world.roads.nearestEdge(r.x, r.z).edge.name; this.sim.events.emit('dispatch', { text: `Control: ${NAMES[r.type]}, ${e}. Suspect in ${this.sim.outfitDesc(r.outfit)}${r.plate ? `, plate ${r.plate}` : ''}.` }); }
    this.retier();
  }
  force(tier: number): void { this.heat = Math.max(this.heat, TIER_AT[tier]! + 0.2); this.known.outfit = this.sim.player.outfit; if (this.sim.player.vehicle) this.known.vehicles.add(this.sim.player.vehicle.id); this.last = { x: this.sim.player.pos.x, z: this.sim.player.pos.z }; this.region = 70; this.unseen = 3; this.cool = 0; this.retier(); }
  private retier(): void {
    let t = 0; for (let i = 1; i <= 5; i++) if (this.heat >= TIER_AT[i]!) t = i;
    t = Math.min(t, this.maxTier);
    if (t !== this.tier) { const prev = this.tier; this.tier = t; if (t > prev) this.reserve = Math.max(this.reserve, BUDGET[t]!); this.sim.events.emit('alert', { tier: t, state: this.state, prevTier: prev }); }
  }
  lethalAllowed(): boolean { return this.tier >= 3; }
  /** Is this warden interested in the player at all? */
  wants(f: Fighter): boolean { return this.tier > 0 && this.recognise(f.pos.x, f.pos.z); }

  /** Descriptions matter: a new outfit or a clean vehicle only works once nobody is watching. */
  recognise(x: number, z: number): boolean {
    const p = this.sim.player, d = dist2(x, z, p.pos.x, p.pos.z);
    if (this.unseen < 2.5) return true;
    const outfit = this.known.outfit === p.outfit, v = p.vehicle;
    return v ? this.known.vehicles.has(v.id) || (outfit && d < 13) : outfit || d < 4;
  }
  get disguised(): boolean { const p = this.sim.player; return this.tier > 0 && this.known.outfit !== p.outfit && (!p.vehicle || !this.known.vehicles.has(p.vehicle.id)); }

  policeSee(): boolean {
    const sim = this.sim, a = sim.player.actor, e = a.eye();
    const eye = (x: number, y: number, z: number, r: number, yaw: number | null, v?: Vehicle): boolean => {
      const d = dist2(x, z, a.pos.x, a.pos.z);
      if (d > r || (yaw !== null && d > 9 && Math.cos(yawOf(a.pos.x - x, a.pos.z - z) - yaw) < 0.1)) return false;
      const from = { x, y, z }; return !sim.combat.smokeBlocks(from, e) && sim.phys.los(from, e, v?.body);
    };
    for (const u of this.units) { if (u.crew > 0 && !u.v.stalled && eye(u.v.pos.x, u.v.pos.y + 0.8, u.v.pos.z, 62, u.v.yaw, u.v)) return true; }
    for (const f of sim.fighters.list) if (f.faction === 'police' && f.active && eye(f.pos.x, f.pos.y + 1.6, f.pos.z, 46, f.yaw)) return true;
    for (const c of sim.traffic.cars) if (c.patrol && c.v.driver === 'police' && eye(c.v.pos.x, c.v.pos.y + 0.8, c.v.pos.z, 46, c.v.yaw, c.v)) return true;
    return this.drone.active && eye(this.drone.x, this.drone.y, this.drone.z, 48, null);
  }

  update(dt: number): void {
    const sim = this.sim, p = sim.player, a = p.actor;
    this.suppressed = Math.max(0, this.suppressed - dt);
    if (this.tier > 0 && !a.dead) {
      const look = this.policeSee(), rec = look && (this.recognise(a.pos.x, a.pos.z) && this.anyClose());
      this.seen = rec;
      if (rec) {
        this.unseen = 0; this.cool = 0; this.last = { x: a.pos.x, z: a.pos.z }; this.region = 45 + this.tier * 12; this.known.outfit = p.outfit; if (p.vehicle) this.known.vehicles.add(p.vehicle.id);
        if (a.speed > 5 && this.heat < 4.8) { this.heat += dt * 0.055; this.retier(); }
      } else {
        this.unseen += dt;
        if (this.unseen > 3) {
          this.region = Math.min(170, this.region + dt * 1.6);
          const outside = dist2(a.pos.x, a.pos.z, this.last.x, this.last.z) > this.region;
          const enRoute = this.units.some((u) => u.state === 'respond' && u.t < 30); // nobody stands down before someone has actually looked
          this.cool += dt * (enRoute ? 0.35 : 1) * (outside ? 1.9 : 1) * (this.disguised ? 1.9 : 1) * (p.sneaking || a.vehicle && a.speed < 1 ? 1.15 : 1);
          if (this.cool >= COOLDOWN[this.tier]!) { const prev = this.tier; this.heat = 0; this.tier = 0; this.known = { outfit: null, vehicles: new Set() }; this.cool = 0; this.records = []; this.units.forEach((u) => (u.state = u.officers.length ? 'recall' : 'leave')); this.drone.active = false; sim.events.emit('alert', { tier: 0, state: 'Unnoticed', prevTier: prev }); sim.events.emit('dispatch', { text: 'Control: no further sightings. All units, resume patrol.' }); }
        }
      }
    } else this.seen = false;
    this.setState(this.tier === 0 ? (this.calling ? 'Witness Reporting' : 'Unnoticed') : this.unseen < 3 ? (this.units.length || this.seen ? 'Pursuit' : 'Identified') : this.cool > 2 && (dist2(a.pos.x, a.pos.z, this.last.x, this.last.z) > this.region || this.disguised) ? 'Cooling' : 'Search');
    this.dispatchUnits(dt);
    for (const u of [...this.units]) this.unit(u, dt);
    this.arrest(dt);
    this.roadblocks(dt);
    this.fly(dt);
  }
  private anyClose(): boolean { return true; }
  private setState(s: AlertState): void { this.state = s; if (s !== this.prevState) { this.prevState = s; this.sim.events.emit('alert', { tier: this.tier, state: s, prevTier: this.tier }); } }

  private dispatchUnits(dt: number): void {
    const sim = this.sim; this.spawnT -= dt;
    if (this.tier === 0 || this.reserve <= 0 || this.spawnT > 0 || this.units.length >= ACTIVE[this.tier]!) return;
    this.spawnT = this.tier >= 3 ? 3.2 : 5;
    // A patrol car already nearby answers first.
    const near = sim.traffic.cars.find((c) => c.patrol && c.v.mode === 'lane' && dist2(c.v.pos.x, c.v.pos.z, this.last.x, this.last.z) < 170);
    if (near) { sim.traffic.release(near); this.enlist(near.v, false, 2); this.reserve--; return; }
    const spot = this.portal(95, 210); if (!spot) { this.spawnT = 0.6; return; }
    const tac = this.tier >= 4 && this.units.filter((u) => u.tactical).length < 2 && sim.rng.chance(0.5);
    const v = sim.spawnVehicle(tac ? 'pike' : 'sentinel', tac ? 0x1b2431 : 0xf2efe6, spot.x, spot.z, spot.yaw); this.enlist(v, tac, tac ? 3 : 2); this.reserve--;
  }
  private enlist(v: Vehicle, tactical: boolean, crew: number): PoliceUnit {
    v.driver = 'police'; v.mode = 'free'; v.siren = true; v.rider = { ...this.sim.look(tactical ? 'tactical' : 'warden') };
    const u: PoliceUnit = { id: this.nextId++, v, ai: new AiDriver(v, this.sim.world, this.sim.phys), state: 'respond', crew, officers: [], t: 0, goal: { ...this.last }, tactical, stopT: 0, ramT: 0 };
    this.units.push(u); return u;
  }
  /** Lane positions at a sensible distance that the camera cannot see: the only places units may appear. */
  private portal(min: number, max: number): { x: number; z: number; yaw: number } | null {
    const sim = this.sim, L = sim.world.roads.paths, f = sim.player.pos;
    let best: { x: number; z: number; yaw: number } | null = null, bd = 1e9;
    for (let k = 0; k < 40; k++) {
      const p = sim.rng.pick(L); if (p.kind !== 'lane') continue;
      const t = sim.rng.next(), x = p.pts[0]! + (p.pts[2]! - p.pts[0]!) * t, z = p.pts[1]! + (p.pts[3]! - p.pts[1]!) * t, d = dist2(x, z, f.x, f.z);
      if (d < min || d > max || d > bd || sim.inView(x, z) || sim.vehicles.some((v) => dist2(v.pos.x, v.pos.z, x, z) < 9)) continue;
      best = { x, z, yaw: yawOf(p.pts[2]! - p.pts[0]!, p.pts[3]! - p.pts[1]!) }; bd = d;
    }
    return best;
  }

  private unit(u: PoliceUnit, dt: number): void {
    const sim = this.sim, v = u.v, a = sim.player.actor, pv = sim.player.vehicle; u.t += dt;
    u.officers = u.officers.filter((o) => !o.removed);
    if (v.removed || v.driver === 'player') { for (const o of u.officers) o.unitId = -1; this.units = this.units.filter((q) => q !== u); return; }
    const d = dist2(v.pos.x, v.pos.z, a.pos.x, a.pos.z), alive = u.officers.filter((o) => !o.dead);
    if ((v.stalled || v.flooded > 1) && u.state !== 'leave' && u.crew > 0) { v.siren = false; if (v.speed < 3 && v.flooded < 1) this.deploy(u); }
    if ((d > 260 || (d > 70 && u.t > 6 && (v.stalled || v.flooded > 1 || (u.crew === 0 && !alive.length)))) && !sim.inView(v.pos.x, v.pos.z)) { this.drop(u); return; }
    if (v.stalled || v.flooded > 1) return;
    const top = v.spec.top * 0.92;
    switch (u.state) {
      case 'respond': case 'search': {
        v.siren = this.tier > 0 && u.state === 'respond';
        if (this.unseen < 1.5) { u.state = 'pursue'; break; }
        if (u.state === 'search' && u.ai.goal && dist2(v.pos.x, v.pos.z, u.goal.x, u.goal.z) < 12) { const r = this.region * Math.sqrt(sim.rng.next()), g = sim.rng.next() * 6.283; u.goal = { x: clamp(this.last.x + Math.cos(g) * r, -395, 395), z: clamp(this.last.z + Math.sin(g) * r, -370, 395) }; u.ai.routeTo(u.goal); }
        else if (u.state === 'respond') { u.goal = { ...this.last }; if (dist2(v.pos.x, v.pos.z, u.goal.x, u.goal.z) < 16) { u.state = 'search'; } }
        u.ai.follow(dt, u.goal, u.state === 'respond' ? 24 : 9); break;
      }
      case 'pursue': {
        v.siren = true;
        if (this.unseen > 3) { u.state = 'respond'; break; }
        const slow = !pv || pv.speed < 2.2; u.stopT = slow ? u.stopT + dt : 0;
        if (slow && d < (pv ? 13 : 17) && u.stopT > 0.5) { u.ai.stop(); if (v.speed < 1.6) this.deploy(u); break; }
        const lead = clamp(d / 28, 0, 1.1), tx = a.pos.x + (pv ? pv.vel.x * lead : 0), tz = a.pos.z + (pv ? pv.vel.z * lead : 0);
        if (d < 45 && sim.phys.los({ x: v.pos.x, y: v.pos.y + 0.9, z: v.pos.z }, { x: a.pos.x, y: a.pos.y + 1, z: a.pos.z }, v.body)) {
          u.ramT = v.impact > 2.5 ? 4.5 : Math.max(0, u.ramT - dt); // one contact, then room to react
          const oncoming = !!pv && d < 40 && pv.speed > 7 && (pv.vel.x * (v.pos.x - a.pos.x) + pv.vel.z * (v.pos.z - a.pos.z)) / (d * pv.speed || 1) > 0.8;
          const gap = this.tier <= 1 || u.ramT > 0 ? 9 : this.tier === 2 ? 3.5 : pv?.isBike ? 4 : 1, want = Math.min(top, (pv ? pv.speed : 0) + (d > gap + 4 ? 6 + d * 0.25 : d < gap ? -4 : 1.5));
          // Wardens block an oncoming vehicle by stopping across it; they never drive head-on.
          if (oncoming) u.ai.stop(); else u.ai.toward(dt, { x: tx, z: tz }, Math.max(slow ? 4 : 6, want), d > 14);
        } else u.ai.follow(dt, { x: a.pos.x, z: a.pos.z }, top, 0.9);
        break;
      }
      case 'deployed': {
        u.ai.stop(); u.t += 0;
        if (this.tier === 0 || (pv && pv.speed > 6 && d > 14) || d > 48) u.state = 'recall';
        break;
      }
      case 'recall': {
        u.ai.stop();
        for (const o of alive) { const od = dist2(o.pos.x, o.pos.z, v.pos.x, v.pos.z); o.state = 'return'; o.home = { x: v.pos.x + Math.cos(v.yaw) * 1.6, z: v.pos.z - Math.sin(v.yaw) * 1.6 }; if (od < 3.2 || (od < 30 && u.t > 5 && !sim.inView(o.pos.x, o.pos.z))) { o.removed = true; u.crew++; } }
        if (!alive.length || u.t > 14) { u.state = this.tier > 0 ? (this.unseen < 2 ? 'pursue' : 'respond') : 'leave'; u.t = 0; if (u.crew <= 0) u.crew = 0; }
        break;
      }
      case 'block': { u.ai.stop(); v.siren = true; if (this.tier < 3 || d > 150 || (d < 40 && pv && pv.speed > 8 && u.t > 9)) u.state = this.tier ? 'respond' : 'leave'; break; }
      case 'leave': {
        v.siren = false; if (u.t % 45 < dt || !u.ai.line.length) { const g = sim.rng.pick(sim.world.roads.nodes); u.goal = { x: g.x, z: g.z }; }
        u.ai.follow(dt, u.goal, 9); if (d > 80 && !sim.inView(v.pos.x, v.pos.z)) this.drop(u); if (this.tier > 0) u.state = 'respond'; break;
      }
    }
  }
  private deploy(u: PoliceUnit): void {
    const sim = this.sim, v = u.v;
    for (let k = 0; k < u.crew; k++) {
      const s = k % 2 ? 1 : -1, p = v.toWorld(s * (v.spec.width / 2 + 0.7), 0, k > 1 ? -1.6 : 0.2), q = sim.world.nav.nearestFree(p.x, p.z, 4) ?? p;
      const o = sim.fighters.spawn({ faction: 'police', look: u.tactical ? 'tactical' : 'warden', x: q.x, z: q.z, yaw: v.yaw, weapon: this.tier >= 4 ? (u.tactical ? 'carbine' : 'smg') : this.tier >= 3 ? 'pistol' : 'stun', health: u.tactical ? 130 : 90 });
      o.unitId = u.id; o.state = 'arrest'; o.detect = 1; o.last = { ...this.last }; u.officers.push(o);
    }
    u.crew = 0; u.state = 'deployed'; u.t = 0;
  }

  /** Cuffing fills while a warden is close and the player is not actively getting away. */
  private arrest(dt: number): void {
    const sim = this.sim, a = sim.player.actor;
    if (this.cuffing > 0) {
      const slow = a.speed < 2.6 || a.pose === 'down' || (a.vehicle !== null && a.vehicle.speed < 2.5);
      if (!slow) this.cuffing = Math.max(0, this.cuffing - dt * 4); else this.cuffing = Math.max(0, this.cuffing - dt * 0.35);
      if (this.cuffing >= 1.7 && !a.dead) { this.cuffing = 0; sim.arrested(); }
    }
  }

  private roadblocks(dt: number): void {
    const sim = this.sim, pv = sim.player.vehicle; this.blockT -= dt;
    for (const s of this.spikes) { s.t += dt; for (const v of sim.vehicles) if (!v.blownTyres && v.driver === 'player' && dist2(v.pos.x, v.pos.z, s.x, s.z) < 5) { const dx = v.pos.x - s.x, dz = v.pos.z - s.z, along = Math.abs(dx * Math.sin(s.yaw) + dz * Math.cos(s.yaw)); if (along < v.spec.wheelbase / 2 + 0.4) { v.blownTyres = true; sim.events.emit('crash', { x: v.pos.x, y: v.pos.y, z: v.pos.z, power: 3, id: v.id }); sim.events.emit('toast', { title: 'Tyres shredded', text: 'Spike strip. Swap vehicles or find a garage.', tone: 'bad' }); } } }
    this.spikes = this.spikes.filter((s) => s.t < 45);
    if (this.tier < 3 || !pv || pv.speed < 10 || this.unseen > 2 || this.blockT > 0 || this.reserve <= 0 || this.units.length >= ACTIVE[this.tier]! + 1) return;
    // Predict: follow the current heading along the road graph and set up beyond the next junction, out of sight.
    const g = sim.world.roads, f = { x: Math.sin(pv.yaw), z: Math.cos(pv.yaw) };
    for (const e of g.edges) {
      const A = g.nodes[e.a]!, x = A.x + e.dx * e.len * 0.5, z = A.z + e.dz * e.len * 0.5, dx = x - pv.pos.x, dz = z - pv.pos.z, d = Math.hypot(dx, dz);
      if (d < 85 || d > 170 || (dx * f.x + dz * f.z) / d < 0.86 || Math.abs(e.dx * f.x + e.dz * f.z) < 0.8 || sim.inView(x, z)) continue;
      if (sim.vehicles.some((v) => dist2(v.pos.x, v.pos.z, x, z) < 14)) continue;
      const yaw = Math.atan2(e.dz, -e.dx);
      for (const s of [-1, 1]) { const v = sim.spawnVehicle('sentinel', 0xf2efe6, x - e.dz * s * 2.9, z + e.dx * s * 2.9, yaw + (s > 0 ? 0.25 : Math.PI - 0.25)); const u = this.enlist(v, false, 2); u.state = 'block'; this.deploy(u); u.state = 'block'; }
      if (this.tier >= 4) this.spikes.push({ x: x - f.x * 16, z: z - f.z * 16, yaw: pv.yaw, t: 0 });
      this.reserve = Math.max(0, this.reserve - 2); this.blockT = 26; sim.events.emit('dispatch', { text: `Control: roadblock set on ${e.name}.` }); return;
    }
    this.blockT = 1.5;
  }
  private fly(dt: number): void {
    const D = this.drone, a = this.sim.player.pos;
    if (this.tier < 4) { D.active = false; return; }
    if (!D.active) { D.active = true; D.x = 190; D.z = 104; D.y = 60; }
    const t = this.unseen < 3 ? a : this.last, dx = t.x + Math.sin(this.sim.time * 0.3) * 14 - D.x, dz = t.z + Math.cos(this.sim.time * 0.3) * 14 - D.z, d = Math.hypot(dx, dz) || 1, s = Math.min(17, d * 0.8);
    D.x += (dx / d) * s * dt; D.z += (dz / d) * s * dt; D.y += (this.sim.world.height(clamp(D.x, -470, 470), clamp(D.z, -390, 470)) * 0.98 + 30 - D.y) * dt * 0.7; D.yaw = yawOf(dx, dz);
  }
  isUnitVehicle(v: Vehicle): boolean { return this.units.some((u) => u.v === v); }
}
export { Fighter };
