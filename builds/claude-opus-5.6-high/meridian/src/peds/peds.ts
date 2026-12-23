import { Actor, type Look, type Pose, randomLook } from '../character/actor';
import { type P2, clamp, dist2, yawOf } from '../core/math';
import type { Sim } from '../session/sim';
import type { DisturbType } from '../sim/types';
import { zoneAt } from '../world/layout';
import type { PedLink } from '../world/roadGraph';

export type PedState = 'WalkRoute' | 'WaitSignal' | 'CrossStreet' | 'Browse' | 'Sit' | 'Talk' | 'WorkLoop' | 'ReactCurious' | 'Panic' | 'Flee' | 'Hide' | 'CallEmergency' | 'AssistInjured' | 'Down';
export type Role = 'commuter' | 'vendor' | 'dockworker' | 'tourist' | 'courier' | 'musician' | 'resident';

const BARKS: Record<string, string[]> = {
  idle: ['Tide\'s in. Rent\'s up.', 'They say the cranes will drive themselves by spring.', 'You smell rain? I smell rain.', 'The tram was early. I don\'t trust it.', 'Second fishmonger from the left. Always.', 'My cousin works the locks. Worked the locks.', 'Lantern Hill has views and no parking.', 'Somebody painted the floodwall again. Better this time.'],
  bump: ['Oi, mind the elbows.', 'Pavement\'s this wide, friend.', 'Watch it.', 'Do I look like a bollard?'],
  curious: ['Did you see that?', 'Well, that\'s going in the paper.', 'Is anyone filming this?', 'That can\'t be legal.'],
  panic: ['Get down!', 'Not again, not today!', 'Run!', 'Somebody call the wardens!'],
  call: ['Yes, wardens? Right now, right in front of me.', 'I need a warden. I\'m looking at them.', 'Hello, emergency? You won\'t believe this.'],
  carjack: ['That\'s my car!', 'Take it, take it!', 'I just had it washed!'],
  calm: ['All right. All right. I didn\'t see a thing.', 'Fine. But tell people I was brave.'],
};
const PAIRS: [string, string][] = [['Automated port, they said. Jobs, they said.', 'Which jobs? The robot\'s?'], ['You going up the Lantern tonight?', 'If the switch fog holds off.'], ['I heard Veldmark bought the whole quay.', 'You can\'t buy a tide.'], ['He fixed the noodle stall sign.', 'It says "noddles" now.'], ['Three trams in a row!', 'That\'s not a schedule, that\'s a parade.']];

export class Ped extends Actor {
  state: PedState = 'WalkRoute'; role: Role; at: number; link: PedLink; side: number; wait = 0; timer = 0; threatX = 0; threatZ = 0; nerve: number; pace: number;
  spot: { x: number; z: number; yaw: number } | null = null; partner: Ped | null = null; caller = 0; callFor = 0; barkT = 0; path: P2[] = []; fleeFrom = -1; talkIdx = 0; reported = false;
  constructor(look: Look, x: number, y: number, z: number, at: number, link: PedLink, role: Role, nerve: number, pace: number, side: number) { super('civ', look, x, y, z); this.at = at; this.link = link; this.role = role; this.nerve = nerve; this.pace = pace; this.side = side; }
  get detailed(): boolean { return this.state !== 'WalkRoute'; }
}

/** Crowd simulation on the pavement graph. Within the bubble everyone is a full state machine; beyond it the crowd is synthesised out of sight. */
export class Peds {
  list: Ped[] = [];
  target = 60;
  private spawnT = 0; private benchUse = new Map<object, Ped>();
  constructor(private sim: Sim) {}

  bark(p: Ped, set: string, dur = 2.6): void {
    if (p.barkT > this.sim.time) return;
    p.barkT = this.sim.time + 9; this.sim.events.emit('say', { who: '', text: this.sim.rng.pick(BARKS[set]!), dur, x: p.pos.x, z: p.pos.z, bark: true });
  }
  fill(): void { for (let i = 0; i < 240 && this.list.length < this.target; i++) this.trySpawn(6, true); }

  private trySpawn(minD: number, initial = false): void {
    const sim = this.sim, r = sim.rng, P = sim.world.roads.peds, f = sim.focus(), at = r.int(0, P.length - 1), a = P[at]!;
    const d = dist2(a.x, a.z, f.x, f.z);
    if (d > 118 || !a.links.length) return;
    const walk = a.links.filter((l) => l.kind === 'walk'), link = r.pick(walk.length ? walk : a.links), b = P[link.to]!, t = link.kind === 'walk' ? r.next() : 0, side = r.range(-1.1, 1.1);
    const x = a.x + (b.x - a.x) * t, z = a.z + (b.z - a.z) * t;
    const pd = dist2(x, z, f.x, f.z);
    if (pd < minD || pd > 112 || (!initial && sim.inView(x, z)) || !sim.world.nav.free(x, z)) return;
    const zone = zoneAt(x, z);
    if ((zone === 'foundry' || zone === 'dock') && r.chance(0.55)) return;
    const role: Role = zone === 'dock' || zone === 'foundry' ? 'dockworker' : zone === 'market' ? r.pick(['tourist', 'vendor', 'resident', 'musician', 'commuter']) : zone === 'hill' ? r.pick(['resident', 'resident', 'tourist']) : r.pick(['commuter', 'commuter', 'courier', 'resident', 'tourist']);
    const look = randomLook(r); if (role === 'dockworker') { look.vest = true; look.hat = 1; look.accent = 0xe07a2f; }
    const p = new Ped(look, x, sim.world.height(x, z), z, at, link, role, r.next(), r.range(1.15, 1.75), side);
    p.yaw = p.prevYaw = yawOf(b.x - a.x, b.z - a.z); this.list.push(p);
    if (initial || pd > 60) this.assignActivity(p);
  }

  /** Puts some of the new arrivals straight into a place-appropriate activity. */
  private assignActivity(p: Ped): void {
    const sim = this.sim, r = sim.rng;
    if (zoneAt(p.pos.x, p.pos.z) === 'market' && r.chance(0.6)) { // the market draws people from the surrounding streets
      const f = sim.focus(), stalls = sim.world.browse.filter((s) => s.name === 'stall' && dist2(s.x, s.z, f.x, f.z) < 95 && !this.benchUse.has(s) && !(sim.time > 1 && sim.inView(s.x, s.z)));
      if (stalls.length) { const s = r.pick(stalls); this.benchUse.set(s, p); p.spot = s; p.state = 'Browse'; p.timer = r.range(25, 90); p.teleport(s.x, sim.world.height(s.x, s.z), s.z, s.yaw); p.setPose(p.role === 'musician' ? 'music' : 'browse'); return; }
    }
    if (p.role === 'dockworker' && r.chance(0.5)) { p.state = 'WorkLoop'; p.timer = r.range(15, 40); return; }
    const pool = r.chance(0.6) ? sim.world.browse : sim.world.benches, near = pool.filter((s) => dist2(s.x, s.z, p.pos.x, p.pos.z) < 42 && !this.benchUse.has(s));
    if (!near.length || r.chance(0.35)) return;
    const s = r.pick(near), sit = pool === sim.world.benches, x = s.x + (sit ? 0 : 0), z = s.z;
    if (sim.inView(x, z) && sim.time > 1) return;
    this.benchUse.set(s, p); p.spot = s; p.state = sit ? 'Sit' : 'Browse'; p.timer = r.range(18, 60);
    p.teleport(x, sim.world.height(x, z), z, s.yaw); p.setPose(sit ? 'sit' : p.role === 'musician' ? 'music' : 'browse');
  }
  private free(p: Ped): void { for (const [k, v] of this.benchUse) if (v === p) this.benchUse.delete(k); p.spot = null; if (p.partner) { p.partner.partner = null; if (p.partner.state === 'Talk') this.resume(p.partner); p.partner = null; } }
  resume(p: Ped): void { this.freeSpot(p); p.state = 'WalkRoute'; p.setPose('move'); p.path = []; }
  private freeSpot(p: Ped): void { if (p.spot) { this.benchUse.delete(p.spot); p.spot = null; } }

  update(dt: number): void {
    const sim = this.sim, f = sim.focus();
    this.spawnT -= dt;
    if (this.spawnT <= 0) {
      this.spawnT = 0.2;
      if (this.list.length < this.target) this.trySpawn(48);
      for (const p of this.list) { const d = dist2(p.pos.x, p.pos.z, f.x, f.z); if (d > 135 || (d > 60 && !sim.inView(p.pos.x, p.pos.z) && (p.dead || p.wait > 20 || this.list.length > this.target + 2))) { this.free(p); p.removed = true; } }
      if (this.list.some((p) => p.removed)) this.list = this.list.filter((p) => !p.removed);
      if (sim.rng.chance(0.22)) this.startTalk();
    }
    for (const p of this.list) { p.beginTick(dt); this.think(p, dt); }
  }

  private startTalk(): void {
    const r = this.sim.rng, a = this.list.find((p) => p.state === 'WalkRoute' && !p.partner && p.link.kind === 'walk' && r.chance(0.2));
    if (!a) return;
    const b = this.list.find((q) => q !== a && q.state === 'WalkRoute' && !q.partner && q.link.kind === 'walk' && dist2(a.pos.x, a.pos.z, q.pos.x, q.pos.z) < 5);
    if (!b) return;
    a.partner = b; b.partner = a; a.state = b.state = 'Talk'; a.timer = b.timer = r.range(8, 20); a.setPose('talk'); b.setPose('talk'); a.talkIdx = r.int(0, PAIRS.length - 1); b.talkIdx = -1;
  }

  private step(p: Ped, dt: number, tx: number, tz: number, speed: number): boolean {
    const sim = this.sim, dx = tx - p.pos.x, dz = tz - p.pos.z, d = Math.hypot(dx, dz) || 1;
    let wx = dx / d, wz = dz / d;
    // Reciprocal-ish separation keeps people from walking through each other and lets them pass on the right.
    for (const o of sim.actorsNear(p.pos.x, p.pos.z, 1.7)) {
      if (o === p || o.vehicle || o.pose === 'down') continue;
      const ox = p.pos.x - o.pos.x, oz = p.pos.z - o.pos.z, od = Math.hypot(ox, oz) || 0.01, k = clamp((1.5 - od) / 1.5, 0, 1);
      wx += (ox / od) * k * 1.3 + wz * k * 0.7; wz += (oz / od) * k * 1.3 - wx * k * 0.7;
      if (o === sim.player.actor && od < 0.75 && sim.player.actor.speed > 3.5) this.bark(p, 'bump');
    }
    const l = Math.hypot(wx, wz) || 1; wx /= l; wz /= l;
    const hit = p.move(dt, wx * speed, wz * speed, sim.world, sim.phys, sim.vehiclesNear(p.pos.x, p.pos.z), 12);
    if (p.speed > 0.2) p.face(yawOf(p.vel.x, p.vel.z), dt, 7);
    if (hit) { p.side = -p.side; p.wait += dt; } else p.wait = Math.max(0, p.wait - dt * 0.5);
    return d < 0.9;
  }
  private idle(p: Ped, dt: number): void { p.move(dt, 0, 0, this.sim.world, this.sim.phys, this.sim.vehiclesNear(p.pos.x, p.pos.z), 14); }
  private linkPoint(p: Ped): P2 {
    const P = this.sim.world.roads.peds, a = P[p.at]!, b = P[p.link.to]!, l = p.link.len || 1;
    const s = clamp(p.side, -1.2, 1.2) * (p.link.kind === 'cross' ? 0.9 : 1);
    return { x: b.x + ((b.z - a.z) / l) * s, z: b.z - ((b.x - a.x) / l) * s };
  }
  private advance(p: Ped, fromX?: number, fromZ?: number): void {
    const r = this.sim.rng, P = this.sim.world.roads.peds, prev = p.at; p.at = p.link.to;
    const opts = P[p.at]!.links.filter((l) => l.to !== prev), all = opts.length ? opts : P[p.at]!.links;
    if (fromX !== undefined && fromZ !== undefined) { let best = all[0]!, bd = -1; for (const l of all) { const d = dist2(P[l.to]!.x, P[l.to]!.z, fromX, fromZ); if (d > bd) { bd = d; best = l; } } p.link = best; return; }
    const walks = all.filter((l) => l.kind === 'walk'); p.link = walks.length && r.chance(0.72) ? r.pick(walks) : r.pick(all);
  }

  private think(p: Ped, dt: number): void {
    const sim = this.sim;
    if (p.dead || p.pose === 'down') { p.downT += dt; p.state = 'Down'; this.idle(p, dt); if (!p.dead && p.downT > 5) { p.setPose('move'); p.state = 'Flee'; p.timer = 12; } return; }
    if (p.stun > 0) { p.stun -= dt; this.idle(p, dt); if (p.stun <= 0) { p.setPose('move'); p.state = 'Flee'; p.timer = 10; } return; }
    switch (p.state) {
      case 'WalkRoute': {
        const t = this.linkPoint(p); p.setPose('move');
        if (p.link.kind === 'cross') {
          const node = sim.world.roads.nodes[p.link.node]!, ok = node.signal ? sim.signals.walk(p.link.node, p.link.arm) : !this.trafficNear(p);
          if (!ok) { p.state = 'WaitSignal'; p.timer = 0; return; }
          p.state = 'CrossStreet'; return;
        }
        if (this.step(p, dt, t.x, t.z, p.pace)) this.advance(p);
        if (p.wait > 3) { p.wait = 0; const l = P_link(sim, p); if (l) { p.at = p.link.to; p.link = l; } }
        if (sim.rng.chance(dt * 0.012)) { p.setPose('phone'); p.state = 'WorkLoop'; p.timer = 6; }
        if (sim.rng.chance(dt * 0.02) && dist2(p.pos.x, p.pos.z, sim.player.pos.x, sim.player.pos.z) < 7) this.bark(p, 'idle');
        break;
      }
      case 'WaitSignal': {
        p.timer += dt; this.idle(p, dt); p.setPose(p.timer > 5 && p.nerve > 0.6 ? 'phone' : 'move');
        const t = this.linkPoint(p); p.face(yawOf(t.x - p.pos.x, t.z - p.pos.z), dt, 5);
        const node = sim.world.roads.nodes[p.link.node]!;
        if (node.signal ? sim.signals.walk(p.link.node, p.link.arm) : !this.trafficNear(p) || p.timer > 12) { p.state = 'CrossStreet'; p.setPose('move'); }
        break;
      }
      case 'CrossStreet': { p.setPose('move'); const t = this.linkPoint(p); if (this.step(p, dt, t.x, t.z, p.pace * 1.15)) { this.advance(p); p.state = 'WalkRoute'; } break; }
      case 'Browse': case 'Sit': {
        p.timer -= dt; p.speed = 0; if (p.spot) p.face(p.spot.yaw, dt, 4);
        if (p.timer <= 0) { const s = this.nearestNode(p); this.resume(p); p.at = s; p.link = sim.rng.pick(sim.world.roads.peds[s]!.links); }
        break;
      }
      case 'WorkLoop': { p.timer -= dt; this.idle(p, dt); if (p.pose === 'move') p.setPose(p.role === 'dockworker' ? 'work' : 'phone'); if (p.timer <= 0) this.resume(p); break; }
      case 'Talk': {
        p.timer -= dt; const o = p.partner; this.idle(p, dt);
        if (o) p.face(yawOf(o.pos.x - p.pos.x, o.pos.z - p.pos.z), dt, 6);
        if (o && p.talkIdx >= 0 && p.poseT > 1 && dist2(p.pos.x, p.pos.z, sim.player.pos.x, sim.player.pos.z) < 11) {
          const pair = PAIRS[p.talkIdx]!; p.talkIdx = -1; sim.events.emit('say', { who: '', text: pair[0], dur: 2.6, x: p.pos.x, z: p.pos.z, bark: true }); sim.after(2.8, () => { if (p.state === 'Talk') sim.events.emit('say', { who: '', text: pair[1], dur: 2.6, x: o.pos.x, z: o.pos.z, bark: true }); });
        }
        if (p.timer <= 0 || !o) { if (o) { o.partner = null; this.resume(o); } p.partner = null; this.resume(p); }
        break;
      }
      case 'ReactCurious': { p.timer -= dt; this.idle(p, dt); p.face(yawOf(p.threatX - p.pos.x, p.threatZ - p.pos.z), dt, 5); if (p.pose === 'move') p.setPose(p.nerve > 0.72 ? 'film' : 'move'); if (p.timer <= 0) this.resume(p); break; }
      case 'Hide': { p.timer -= dt; this.idle(p, dt); p.setPose('cower'); if (p.timer <= 0) this.resume(p); break; }
      case 'CallEmergency': {
        p.setPose('phone'); this.idle(p, dt); p.face(yawOf(p.threatX - p.pos.x, p.threatZ - p.pos.z), dt, 4); p.caller -= dt;
        if (p.caller <= 0) { sim.police.report(p); p.state = 'Flee'; p.timer = 6; p.setPose('move'); }
        break;
      }
      case 'AssistInjured': { p.timer -= dt; if (!this.step(p, dt, p.threatX, p.threatZ, 2.4)) p.setPose('move'); else p.setPose('cower'); if (p.timer <= 0) this.resume(p); break; }
      case 'Panic': case 'Flee': {
        p.timer -= dt; p.setPose('move');
        const t = this.linkPoint(p), away = (t.x - p.pos.x) * (p.pos.x - p.threatX) + (t.z - p.pos.z) * (p.pos.z - p.threatZ);
        if (away < 0 && p.fleeFrom !== p.link.to && dist2(p.pos.x, p.pos.z, p.threatX, p.threatZ) < 25) { const back = p.at; p.fleeFrom = back; const l = sim.world.roads.peds[p.link.to]!.links.find((q) => q.to === back); if (l) { p.at = p.link.to; p.link = l; } }
        if (this.step(p, dt, t.x, t.z, 4.2 + p.nerve)) this.advance(p, p.threatX, p.threatZ);
        if (p.timer <= 0) { p.fleeFrom = -1; this.resume(p); }
        break;
      }
      case 'Down': p.state = 'WalkRoute'; break;
    }
  }
  private nearestNode(p: Actor): number { const P = this.sim.world.roads.peds; let b = 0, bd = 1e9; for (let i = 0; i < P.length; i++) { const d = dist2(P[i]!.x, P[i]!.z, p.pos.x, p.pos.z); if (d < bd && this.sim.world.nav.clear(p.pos.x, p.pos.z, P[i]!.x, P[i]!.z)) { bd = d; b = i; } } return b; }
  private trafficNear(p: Ped): boolean {
    const n = this.sim.world.roads.nodes[p.link.node]!, a = n.arms[p.link.arm]!, x = n.x + a.dx * (a.cut + 2), z = n.z + a.dz * (a.cut + 2);
    return this.sim.vehicles.some((v) => v.speed > 1.5 && dist2(v.pos.x, v.pos.z, x, z) < 6 + v.speed * 1.4);
  }

  /** Someone knocked over by a vehicle: non-graphic tumble, recovers unless the hit was severe. */
  struck(p: Actor, v: { vel: { x: number; z: number }; speed: number }): void {
    p.vel.x = v.vel.x * 0.8; p.vel.z = v.vel.z * 0.8; p.vel.y = 2 + v.speed * 0.12; p.grounded = false; p.setPose('down'); p.downT = v.speed > 13 ? -60 : 0; if (p instanceof Ped) this.free(p);
  }
  /** Eject a driver onto the street when their car is taken. */
  addOnFoot(look: Look, x: number, z: number, threat: P2, line = 'carjack'): Ped {
    const sim = this.sim, n = this.nearestNode({ pos: { x, y: 0, z } } as Actor), p = new Ped(look, x, sim.world.height(x, z), z, n, sim.world.roads.peds[n]!.links[0]!, 'commuter', sim.rng.next(), 1.5, 0);
    p.threatX = threat.x; p.threatZ = threat.z; p.state = 'Flee'; p.timer = 9; this.list.push(p); this.bark(p, line); return p;
  }

  disturb(type: DisturbType, x: number, z: number, r: number): void {
    const sim = this.sim;
    for (const p of this.list) {
      if (!p.active || p.vehicle) continue;
      const d = dist2(p.pos.x, p.pos.z, x, z);
      if (d > r) continue;
      if (type === 'chirp') { if (p.state === 'CallEmergency' && d < 9) { p.state = 'ReactCurious'; p.timer = 4; p.setPose('move'); p.threatX = x; p.threatZ = z; } continue; }
      if (type === 'horn' || type === 'siren' || p.state === 'CallEmergency') continue;
      p.threatX = x; p.threatZ = z;
      const scared = type === 'gunfire' || (type === 'reckless' && d < 7) || (type === 'smoke' && d < 8);
      if (scared) {
        if (p.state === 'Flee' || p.state === 'Panic' || p.state === 'Hide') { p.timer = Math.max(p.timer, 6); continue; }
        this.free(p); if (sim.rng.chance(0.3)) this.bark(p, 'panic');
        if (p.nerve < 0.22 && type === 'gunfire') { p.state = 'Hide'; p.timer = 9 + p.nerve * 20; } else { p.state = 'Flee'; p.timer = 8 + p.nerve * 8; }
      } else if (p.state === 'WalkRoute' || p.state === 'Talk') {
        this.free(p);
        if (type === 'fight' && p.nerve < 0.35 && d < 10) { p.state = 'Flee'; p.timer = 6; }
        else if (type === 'crash' && p.nerve > 0.8 && d < 16) { p.state = 'AssistInjured'; p.timer = 9; }
        else if (type !== 'reckless') { p.state = 'ReactCurious'; p.timer = 3 + p.nerve * 5; if (sim.rng.chance(0.25)) this.bark(p, 'curious'); }
      }
    }
  }
  setPoseAll(p: Pose): void { for (const q of this.list) q.setPose(p); }
}
function P_link(sim: Sim, p: Ped): PedLink | null { const l = sim.world.roads.peds[p.link.to]!.links; return l.length ? sim.rng.pick(l) : null; }
