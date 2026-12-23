import { Actor, type Faction, type Look } from '../character/actor';
import { type P2, clamp01, dist2, wrapAngle, yawOf } from '../core/math';
import type { Sim } from '../session/sim';
import type { DisturbType } from '../sim/types';
import { muzzleOf } from './combat';
import { WEAPONS, type WeaponId } from './weapons';

export type FighterState = 'idle' | 'patrol' | 'investigate' | 'combat' | 'search' | 'arrest' | 'return' | 'talk';
export interface FighterSpawn { faction: Faction; look: string; x: number; z: number; yaw?: number; weapon?: WeaponId; patrol?: P2[]; group?: string; hostile?: boolean; health?: number }

export class Fighter extends Actor {
  state: FighterState = 'idle'; detect = 0; patrol: P2[] = []; pi = 0; group = ''; arm: WeaponId = 'baton'; path: P2[] = []; pathT = 0; goal: P2 | null = null; home: P2; homeYaw: number;
  last: P2 = { x: 0, z: 0 }; lostT = 0; burst = 0; burstT = 0; coverT = 0; wait = 0; hostile = false; mag = 10; nerve: number; strafe = 1; allowPass = false; unitId = -1;
  constructor(f: Faction, look: Look, x: number, y: number, z: number, nerve: number) { super(f, look, x, y, z); this.home = { x, z }; this.homeYaw = 0; this.nerve = nerve; }
  get aware(): boolean { return this.state === 'combat' || this.state === 'arrest'; }
}

/** On-foot opponents: security, rivals and wardens share movement, perception and gunplay; only their rules of engagement differ. */
export class Fighters {
  list: Fighter[] = [];
  detection = 0;
  constructor(private sim: Sim) {}

  spawn(s: FighterSpawn): Fighter {
    const sim = this.sim, y = sim.world.height(s.x, s.z), f = new Fighter(s.faction, { ...sim.look(s.look) }, s.x, y, s.z, sim.rng.next());
    f.look.skin = [0xf0c9a4, 0xd9a176, 0xb57a50, 0x8a5636, 0x5d3a26][f.id % 5]!; f.look.tall *= 0.96 + (f.id % 7) * 0.012;
    f.yaw = f.prevYaw = f.homeYaw = s.yaw ?? 0; f.arm = s.weapon ?? 'baton'; f.mag = WEAPONS[f.arm].mag; f.group = s.group ?? ''; f.health = f.maxHealth = s.health ?? 100; f.hostile = s.hostile ?? false;
    if (s.patrol) { f.patrol = s.patrol; f.state = 'patrol'; }
    if (f.hostile) { f.state = 'combat'; f.detect = 1; f.last = { x: sim.player.pos.x, z: sim.player.pos.z }; }
    this.list.push(f); return f;
  }
  removeGroup(g: string): void { for (const f of this.list) if (f.group === g) f.removed = true; this.list = this.list.filter((f) => !f.removed); }
  group(g: string): Fighter[] { return this.list.filter((f) => f.group === g); }

  /** Nonlethal takedown from behind on someone who has not noticed you. */
  takedown(by: Actor): boolean {
    for (const f of this.list) {
      if (!f.active || f.aware || f.vehicle) continue;
      const d = dist2(f.pos.x, f.pos.z, by.pos.x, by.pos.z), to = yawOf(f.pos.x - by.pos.x, f.pos.z - by.pos.z);
      if (d > 1.9 || Math.abs(wrapAngle(to - by.yaw)) > 1 || Math.abs(wrapAngle(f.yaw - to)) > 1.5) continue;
      by.meleeT = 0; this.sim.events.emit('melee', { x: f.pos.x, y: f.pos.y + 1.2, z: f.pos.z, hit: true });
      f.stun = 60; f.setPose('stunned'); f.hitT = 0; this.sim.onHarm(f, by, 5, false, true); return true;
    }
    return false;
  }

  disturb(type: DisturbType, x: number, z: number, r: number, by: Actor | null): void {
    if (type === 'horn' || type === 'siren' || type === 'reckless') return;
    for (const f of this.list) {
      if (!f.active || f.vehicle || f.aware || by === f || f.state === 'talk') continue;
      if (dist2(f.pos.x, f.pos.z, x, z) > r * (type === 'gunfire' ? 0.7 : 1)) continue;
      if (f.faction === 'police' && type === 'chirp') continue;
      f.state = 'investigate'; f.goal = { x, z }; f.path = []; f.wait = type === 'chirp' ? 6 : 3.5; if (type === 'gunfire') f.detect = Math.max(f.detect, 0.5);
    }
  }
  alertGroup(g: string, x: number, z: number): void { for (const f of this.list) if (f.group === g && f.active && !f.allowPass) this.engage(f, x, z); }
  engage(f: Fighter, x: number, z: number): void { if (f.state !== 'combat' && f.state !== 'arrest') { f.state = f.faction === 'police' ? 'arrest' : 'combat'; f.burstT = 0.5 + this.sim.rng.next() * 0.8; f.coverT = 0; } f.detect = 1; f.last = { x, z }; f.lostT = 0; }

  private canSee(f: Fighter, range: number): boolean {
    const p = this.sim.player, a = p.actor, d = dist2(f.pos.x, f.pos.z, a.pos.x, a.pos.z);
    if (d > range || a.dead || Math.abs(a.pos.y - f.pos.y) > 14) return false;
    if (d > 2.2 && !f.aware && Math.cos(yawOf(a.pos.x - f.pos.x, a.pos.z - f.pos.z) - f.yaw) < 0.3) return false;
    return this.sim.sees(f, a);
  }

  private volleyT = 0;
  update(dt: number): void {
    const sim = this.sim; let top = 0; this.volleyT = Math.max(0, this.volleyT - dt);
    for (const f of this.list) {
      f.beginTick(dt);
      if (f.dead || f.pose === 'down') { f.downT += dt; f.move(dt, 0, 0, sim.world, sim.phys, []); if (!f.dead && f.downT > 3.5) f.setPose('move'); if (f.dead && f.downT > 40 && !sim.inView(f.pos.x, f.pos.z)) f.removed = true; continue; }
      if (f.stun > 0) { f.stun -= dt; f.move(dt, 0, 0, sim.world, sim.phys, []); if (f.stun <= 0) { f.setPose('move'); f.state = 'investigate'; f.goal = { x: f.last.x || f.pos.x, z: f.last.z || f.pos.z }; f.wait = 4; } continue; }
      if (f.vehicle) continue;
      this.think(f, dt); if (!f.aware) top = Math.max(top, f.allowPass ? 0 : f.detect);
    }
    this.detection = top;
    if (this.list.some((f) => f.removed)) this.list = this.list.filter((f) => !f.removed);
  }

  private go(f: Fighter, dt: number, tx: number, tz: number, speed: number): number {
    const sim = this.sim; f.pathT -= dt;
    if (!f.path.length || f.pathT <= 0 && (!f.goal || dist2(f.goal.x, f.goal.z, tx, tz) > 1.5)) { f.path = sim.world.nav.path(f.pos.x, f.pos.z, tx, tz, 5000) ?? [{ x: tx, z: tz }]; f.goal = { x: tx, z: tz }; f.pathT = 0.6 + sim.rng.next() * 0.4; }
    while (f.path.length > 1 && dist2(f.path[0]!.x, f.path[0]!.z, f.pos.x, f.pos.z) < 0.7) f.path.shift();
    const p = f.path[0]!, dx = p.x - f.pos.x, dz = p.z - f.pos.z, d = Math.hypot(dx, dz) || 1, left = dist2(f.pos.x, f.pos.z, tx, tz);
    if (left < 0.6) { f.move(dt, 0, 0, sim.world, sim.phys, sim.vehiclesNear(f.pos.x, f.pos.z), 20); f.path = []; return left; }
    let wx = dx / d, wz = dz / d;
    for (const o of sim.actorsNear(f.pos.x, f.pos.z, 1.1)) if (o !== f && !o.vehicle && o !== sim.player.actor) { const ox = f.pos.x - o.pos.x, oz = f.pos.z - o.pos.z, od = Math.hypot(ox, oz) || 0.1; wx += (ox / od) * 0.6; wz += (oz / od) * 0.6; }
    if (f.move(dt, wx * speed, wz * speed, sim.world, sim.phys, sim.vehiclesNear(f.pos.x, f.pos.z), 20)) f.pathT = Math.min(f.pathT, 0.15);
    if (!f.aiming && f.speed > 0.3) f.face(yawOf(f.vel.x, f.vel.z), dt, 9);
    return left;
  }
  private hold(f: Fighter, dt: number): void { f.move(dt, 0, 0, this.sim.world, this.sim.phys, this.sim.vehiclesNear(f.pos.x, f.pos.z), 20); }

  private think(f: Fighter, dt: number): void {
    const sim = this.sim, pl = sim.player, a = pl.actor, d = dist2(f.pos.x, f.pos.z, a.pos.x, a.pos.z);
    f.weapon = f.aware || f.state === 'search' ? f.arm : f.faction === 'police' || f.arm === 'baton' ? null : f.arm; f.crouch = false;
    if (f.state === 'talk') { this.hold(f, dt); if (d < 6) f.face(yawOf(a.pos.x - f.pos.x, a.pos.z - f.pos.z), dt, 4); return; }
    const wary = f.faction === 'police' ? sim.police.wants(f) : !f.allowPass && (f.faction === 'rival' || sim.missions.restricted(a.pos.x, a.pos.z) || f.hostile);
    const seen = wary && this.canSee(f, f.aware ? 60 : f.faction === 'police' ? 48 : 22);
    if (!f.aware) {
      if (seen) {
        const rate = f.faction === 'police' ? 2.6 : (d < 3 ? 6 : d < 7 ? 2 : d < 13 ? 0.9 : 0.42) * (a.crouch ? 0.5 : 1) * (pl.outfit === 'rowanNight' ? 0.7 : 1) * (a.speed > 5 ? 1.5 : 1) * (f.state === 'investigate' || f.state === 'search' ? 1.6 : 1);
        f.detect = Math.min(1, f.detect + rate * dt); f.last = { x: a.pos.x, z: a.pos.z }; f.face(yawOf(a.pos.x - f.pos.x, a.pos.z - f.pos.z), dt, 5);
        if (f.detect >= 1) { this.engage(f, a.pos.x, a.pos.z); if (f.group) for (const o of this.list) if (o !== f && o.group === f.group && o.active && dist2(o.pos.x, o.pos.z, f.pos.x, f.pos.z) < 30) this.engage(o, a.pos.x, a.pos.z); if (f.faction !== 'police') sim.missions.onDetected(f); return; }
        if (f.detect > 0.35) { this.hold(f, dt); return; }
      } else f.detect = Math.max(0, f.detect - dt * 0.14);
      if (wary && !a.vehicle && pl.noise > 0.4 && d < 8.5 * pl.noise && f.state !== 'investigate') { f.state = 'investigate'; f.goal = { x: a.pos.x, z: a.pos.z }; f.path = []; f.wait = 3; }
    }
    switch (f.state) {
      case 'idle': this.hold(f, dt); if (dist2(f.pos.x, f.pos.z, f.home.x, f.home.z) > 1.5) f.state = 'return'; else f.face(f.homeYaw + Math.sin(sim.time * 0.4 + f.id) * 0.5, dt, 2); break;
      case 'return': if (this.go(f, dt, f.home.x, f.home.z, 1.7) < 0.8) f.state = f.patrol.length ? 'patrol' : 'idle'; break;
      case 'patrol': {
        if (f.wait > 0) { f.wait -= dt; this.hold(f, dt); f.face(f.yaw + Math.sin(sim.time * 0.7 + f.id) * 0.02, dt); break; }
        const p = f.patrol[f.pi % f.patrol.length]!; if (this.go(f, dt, p.x, p.z, 1.5) < 0.8) { f.pi++; f.wait = 1.6 + sim.rng.next() * 2.5; } break;
      }
      case 'investigate': {
        const g = f.goal; if (!g) { f.state = 'return'; break; }
        if (this.go(f, dt, g.x, g.z, 2.6) < 1.6) { f.wait -= dt; f.face(f.yaw + 0.9 * dt * Math.sin(sim.time * 1.4), dt); if (f.wait <= 0) { f.state = 'return'; f.path = []; } } break;
      }
      case 'search': { f.lostT += dt; if (this.go(f, dt, f.last.x, f.last.z, 3.2) < 2) { f.last = { x: f.last.x + sim.rng.range(-14, 14), z: f.last.z + sim.rng.range(-14, 14) }; const q = sim.world.nav.nearestFree(f.last.x, f.last.z, 8); if (q) f.last = q; } if (f.lostT > 26) { f.state = 'return'; f.detect = 0.3; f.path = []; } break; }
      case 'arrest': this.arrest(f, dt, d, seen); break;
      case 'combat': this.fight(f, dt, d, seen); break;
    }
  }

  /** Wardens at low threat close in with a stun baton and talk; at tier three they switch to the shared gunfight. */
  private arrest(f: Fighter, dt: number, d: number, seen: boolean): void {
    const sim = this.sim, a = sim.player.actor;
    if (sim.police.tier === 0) { f.state = 'return'; f.detect = 0; return; }
    if (seen) { f.last = { x: a.pos.x, z: a.pos.z }; f.lostT = 0; } else if ((f.lostT += dt) > 4) { f.state = 'search'; f.lostT = 0; return; }
    if (sim.police.lethalAllowed()) { this.fight(f, dt, d, seen); return; }
    f.aiming = d < 9 && d > 2.2; f.arm = 'stun';
    if (d > 1.7) this.go(f, dt, f.last.x, f.last.z, d > 14 ? 5.9 : 5.0); else { this.hold(f, dt); f.face(yawOf(a.pos.x - f.pos.x, a.pos.z - f.pos.z), dt, 10); }
    if (d < 2.4 && a.vehicle && a.vehicle.speed < 2.5 || d < 1.9) { sim.police.cuffing += dt * 1.0; if (f.meleeT > 2.4) { f.meleeT = 0; sim.events.emit('say', { who: 'Warden', text: sim.rng.pick(['Hands where I can see them!', 'Stop there, courier.', 'Down on the pavement!']), dur: 1.8, x: f.pos.x, z: f.pos.z, bark: true }); } }
  }

  private fight(f: Fighter, dt: number, d: number, seen: boolean): void {
    const sim = this.sim, a = sim.player.actor;
    if (f.faction === 'police' && (f.arm === 'stun' || f.arm === 'baton')) { f.arm = 'pistol'; f.mag = 10; }
    if (seen) { f.last = { x: a.pos.x, z: a.pos.z }; f.lostT = 0; } else f.lostT += dt;
    if (f.lostT > 9) { f.state = 'search'; f.lostT = 0; f.aiming = false; return; }
    const s = WEAPONS[f.arm], to = yawOf(f.last.x - f.pos.x, f.last.z - f.pos.z);
    if (s.slot === 'melee') {
      f.aiming = false;
      if (d > 1.5) this.go(f, dt, f.last.x, f.last.z, 4.9); else { this.hold(f, dt); f.face(to, dt, 12); if (f.meleeT > 1.25 && seen && !a.vehicle) { f.meleeT = 0; sim.events.emit('melee', { x: f.pos.x, y: f.pos.y + 1.2, z: f.pos.z, hit: true }); sim.after(0.22, () => { if (f.active && dist2(f.pos.x, f.pos.z, a.pos.x, a.pos.z) < 2) sim.player.hurt(13, f); }); } }
      return;
    }
    f.aiming = true; f.aimPitch = Math.atan2(a.pos.y - f.pos.y, Math.max(1, d)); f.face(to, dt, 8);
    f.coverT -= dt;
    if (f.coverT <= 0) { f.coverT = 2.6 + sim.rng.next() * 3; f.goal = this.position(f, s.range < 40 ? 9 : 16) ?? f.goal; f.path = []; }
    const g = f.goal; if (g && dist2(f.pos.x, f.pos.z, g.x, g.z) > 1) { const l = this.go(f, dt, g.x, g.z, f.health < 35 ? 4.4 : 3.3); if (l < 1.2) f.goal = null; } else { this.hold(f, dt); f.crouch = f.burst <= 0 && f.nerve < 0.75; }
    f.burstT -= dt;
    if (!seen) return;
    if (f.burst > 0) {
      if (f.fireT > s.interval * 1.25) {
        const m = muzzleOf(f), ty = a.pos.y + (a.vehicle ? 0.9 : a.crouch ? 0.7 : 1.15), dx = a.pos.x - m.x, dy = ty - m.y, dz = a.pos.z - m.z, l = Math.hypot(dx, dy, dz) || 1;
        // Aim error grows with range and target speed; suppression misses are intentional.
        const err = 0.022 + 0.0011 * d + 0.006 * Math.min(22, a.speed) * (a.vehicle ? 0.75 : 1) + (f.hitT < 0.6 ? 0.06 : 0);
        sim.combat.fire(f, m, { x: dx / l, y: dy / l, z: dz / l }, f.arm, err, 0.42 * sim.difficulty);
        f.burst--; f.mag--; if (f.mag <= 0) { f.burst = 0; f.burstT = s.reload + 0.4; f.reloadT = s.reload; f.mag = s.mag; }
      }
    } else if (f.burstT <= 0 && this.volleyT <= 0 && this.list.filter((o) => o !== f && o.active && o.burst > 0).length < (sim.difficulty > 1.2 ? 3 : 2)) { /* attack tokens: the rest reposition, and nobody opens up right after a colleague */ this.volleyT = 0.85 / sim.difficulty; f.burst = s.auto ? 3 + sim.rng.int(0, 3) : 1 + sim.rng.int(0, 2); f.burstT = 1.1 + sim.rng.next() * 1.3 + clamp01(d / 60); }
  }

  /** Scores nearby nav-free points for cover, range and flanking angle. */
  private position(f: Fighter, ideal: number): P2 | null {
    const sim = this.sim, p = f.last, n = sim.world.nav; let best: P2 | null = null, bs = -1e9;
    for (let k = 0; k < 9; k++) {
      const ang = sim.rng.next() * 6.283, r = 2 + sim.rng.next() * 9, x = f.pos.x + Math.cos(ang) * r, z = f.pos.z + Math.sin(ang) * r;
      if (!n.free(x, z) || Math.abs(sim.world.height(x, z) - f.pos.y) > 2) continue;
      const d = dist2(x, z, p.x, p.z), y = sim.world.height(x, z), low = sim.phys.los({ x, y: y + 0.75, z }, { x: p.x, y: y + 1.2, z: p.z }), high = sim.phys.los({ x, y: y + 1.5, z }, { x: p.x, y: y + 1.4, z: p.z });
      let s = -Math.abs(d - (f.health < 35 ? ideal * 1.8 : ideal)) * 0.5 + (high && !low ? 9 : high ? 2 : -3) - r * 0.2;
      for (const o of this.list) if (o !== f && o.active && dist2(o.pos.x, o.pos.z, x, z) < 3) s -= 4;
      if (s > bs) { bs = s; best = { x, z }; }
    }
    return best;
  }
}
