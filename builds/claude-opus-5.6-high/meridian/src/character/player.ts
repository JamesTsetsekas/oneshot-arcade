import { WEAPONS, type GadgetId, type SlotId, type WeaponId } from '../combat/weapons';
import { muzzleOf } from '../combat/combat';
import { type V3, approach, clamp, clamp01, damp, dampAngle, dist2, lerp, toLocal, toWorld, wrapAngle, yawOf } from '../core/math';
import type { Sim } from '../session/sim';
import type { PlayerInput } from '../sim/types';
import { floorAt } from '../sim/physics';
import type { Vehicle } from '../vehicles/vehicle';
import type { ColliderBox } from '../world/world';
import { Actor, LOOKS } from './actor';

export type OutfitId = 'rowan' | 'rowanDock' | 'rowanNight' | 'rowanTide';
export const OUTFITS: Record<OutfitId, { name: string; price: number; blurb: string }> = {
  rowan: { name: 'Kittiwake courier', price: 0, blurb: 'Orange shell, work boots, visible from orbit.' },
  rowanDock: { name: 'Dockhand', price: 180, blurb: 'Vest and cap. You could be anyone on Breakwater.' },
  rowanNight: { name: 'Night shift', price: 260, blurb: 'Dark layers. Guards take longer to notice you.' },
  rowanTide: { name: 'Tide Market linen', price: 220, blurb: 'Cream and coral. Reads as a tourist.' },
};
export interface Inventory {
  sidearm: WeaponId; long: WeaponId | null; ammo: Record<WeaponId, number>; mag: Record<WeaponId, number>;
  gadgets: Record<GadgetId, number>; medkits: number; armor: number; owned: WeaponId[]; outfits: OutfitId[];
}
export const freshInventory = (): Inventory => ({
  sidearm: 'stun', long: null, ammo: { fists: 0, baton: 0, stun: 9, pistol: 0, smg: 0, carbine: 0, shotgun: 0, marksman: 0 }, mag: { fists: 0, baton: 0, stun: 3, pistol: 0, smg: 0, carbine: 0, shotgun: 0, marksman: 0 },
  gadgets: { smoke: 1, chirper: 2 }, medkits: 1, armor: 0, owned: ['stun'], outfits: ['rowan'],
});
export const SPEED = { walk: 2.1, jog: 4.4, sprint: 6.2, crouch: 1.8, swim: 1.9 };
interface Act { kind: 'vault' | 'mantle' | 'enter' | 'exit' | 'roll'; t: number; dur: number; from: V3; mid: V3; to: V3; vehicle?: Vehicle }

export class Player {
  readonly actor: Actor;
  inv = freshInventory();
  outfit: OutfitId = 'rowan';
  slot: SlotId = 'melee';
  drawn = false;
  gadget: GadgetId = 'chirper';
  stamina = 8; hurtAt = -99; act: Act | null = null; bloom = 0; recoilPitch = 0; recoilYaw = 0; invuln = 0; airV = 0; noise = 0; medT = 0;
  enterTarget: Vehicle | null = null; busted = 0; godMode = false; lastSafe = { x: 0, z: 0 }; swimT = 0; private wedgeT = 0; toggled = false; autoEnterT = 0; prompt: { key: string; text: string; warn?: boolean } | null = null;

  constructor(private sim: Sim, x: number, z: number, yaw: number) { this.actor = new Actor('player', LOOKS.rowan!, x, sim.world.height(x, z), z, yaw); }

  get vehicle(): Vehicle | null { return this.actor.vehicle; }
  get weapon(): WeaponId { return this.slot === 'melee' ? 'baton' : this.slot === 'sidearm' ? this.inv.sidearm : this.inv.long ?? 'baton'; }
  get armed(): boolean { return this.drawn && WEAPONS[this.weapon].lethal; }
  get pos(): V3 { return this.actor.pos; }
  get sneaking(): boolean { return this.actor.crouch && !this.vehicle; }
  setOutfit(o: OutfitId): void { this.outfit = o; this.actor.look = LOOKS[o]!; }
  select(slot: SlotId): void { if (slot === 'long' && !this.inv.long) return; if (this.slot !== slot) { this.slot = slot; this.actor.reloadT = 0; } this.drawn = true; }

  hurt(amount: number, by: Actor | null, fromX = by?.pos.x ?? this.pos.x, fromZ = by?.pos.z ?? this.pos.z): void {
    const a = this.actor;
    if (this.invuln > 0 || a.dead || this.godMode) return;
    if (by && this.vehicle && !this.vehicle.isBike) amount *= 0.3; // doors and glass take some of it
    const abs = Math.min(this.inv.armor, amount * 0.65); this.inv.armor -= abs;
    a.health -= amount - abs; a.hitT = 0; this.hurtAt = this.sim.time;
    this.sim.events.emit('hurt', { id: a.id, amount, fromX, fromZ });
    if (a.health <= 0) { a.health = 0; this.sim.downed(); }
  }
  heal(): boolean {
    if (this.inv.medkits <= 0 || this.actor.health >= 100) return false;
    this.inv.medkits--; this.actor.health = Math.min(100, this.actor.health + 60); this.sim.events.emit('pickup', { what: 'medkit used' });
    return true;
  }
  knock(vx: number, vz: number, sec: number): void { const a = this.actor; a.vel.x = vx; a.vel.z = vz; a.vel.y = 2.5; a.grounded = false; a.setPose('down'); a.downT = sec; this.act = null; }

  update(dt: number, i: PlayerInput): void {
    const a = this.actor, sim = this.sim;
    a.beginTick(dt);
    this.invuln = Math.max(0, this.invuln - dt);
    if (sim.time - this.hurtAt > 8 && a.health < 30 && !a.dead) a.health = Math.min(30, a.health + 4 * dt);
    this.bloom = Math.max(0, this.bloom - dt * 1.6); this.recoilPitch = damp(this.recoilPitch, 0, 7, dt); this.recoilYaw = damp(this.recoilYaw, 0, 7, dt);
    this.noise = damp(this.noise, 0, 4, dt);
    if (a.dead || a.pose === 'cuffed') { a.move(dt, 0, 0, sim.world, sim.phys, []); return; }
    if (a.pose === 'down') {
      a.downT -= dt; a.move(dt, 0, 0, sim.world, sim.phys, sim.vehicles, 9);
      if (a.downT <= 0) { a.setPose('move'); this.invuln = 0.6; }
      return;
    }
    if (this.act) { this.runAct(dt); return; }
    if (a.vehicle) this.updateVehicle(dt, i, a.vehicle);
    else this.updateFoot(dt, i);
    this.updateWeapons(dt, i);
  }

  private runAct(dt: number): void {
    const c = this.act!, a = this.actor;
    if (c.vehicle && (c.vehicle.removed || c.vehicle.speed > 6) && c.kind === 'enter') { this.act = null; a.setPose('move'); return; }
    if (c.kind === 'enter' && c.vehicle) { const v = c.vehicle, d = this.doorOf(v); c.mid = d; c.to = v.toWorld(v.spec.seatX, 0.15, v.spec.seatZ); }
    c.t += dt;
    const t = clamp01(c.t / c.dur), e = t * t * (3 - 2 * t);
    const u = 1 - e, x = u * u * c.from.x + 2 * u * e * c.mid.x + e * e * c.to.x, y = u * u * c.from.y + 2 * u * e * c.mid.y + e * e * c.to.y, z = u * u * c.from.z + 2 * u * e * c.mid.z + e * e * c.to.z;
    a.pos.x = x; a.pos.y = y; a.pos.z = z; a.phase += dt * 2.4;
    if (c.kind === 'enter' && c.vehicle) a.face(c.vehicle.yaw, dt, 10);
    if (t < 1) return;
    this.act = null; a.vel.x = a.vel.z = a.vel.y = 0; a.setPose('move'); a.grounded = true;
    if (c.kind === 'enter' && c.vehicle) this.sit(c.vehicle);
    if (c.kind === 'vault') { a.vel.x = Math.sin(a.yaw) * 4; a.vel.z = Math.cos(a.yaw) * 4; }
  }
  private doorOf(v: Vehicle): V3 { const p = v.toWorld(v.isBike ? -0.65 : -(v.spec.width / 2 + 0.55), 0, v.spec.seatZ); p.y = floorAt(this.sim.world, this.sim.phys.boxes, p.x, v.pos.y + 0.4, p.z); return p; }

  sit(v: Vehicle): void {
    const a = this.actor;
    a.vehicle = v; a.crouch = false; a.aiming = false; this.enterTarget = null; v.driver = 'player'; v.mode = 'free'; v.body.setGravityScale(1, true); v.ctl.throttle = v.ctl.brake = v.ctl.steer = 0; v.ctl.hand = false; v.body.wakeUp();
    a.setPose(v.isBike ? 'ride' : 'drive');
    this.sim.events.emit('door', { x: v.pos.x, z: v.pos.z, open: false });
    this.sim.events.emit('vehicle', { id: v.id, entered: true, name: v.label, stolen: v.stolen });
  }
  leave(force = false): void {
    const a = this.actor, v = a.vehicle;
    if (!v) return;
    const sides = [-(v.spec.width / 2 + 0.6), v.spec.width / 2 + 0.6];
    let spot: V3 | null = null;
    for (const s of sides) { const p = v.toWorld(s, 0, v.spec.seatZ); p.y = floorAt(this.sim.world, this.sim.phys.boxes, p.x, v.pos.y + 0.2, p.z); if (!spot || this.sim.world.nav.free(p.x, p.z) && !this.sim.world.nav.free(spot.x, spot.z)) spot = p; }
    a.vehicle = null; v.driver = 'none'; v.ctl.throttle = 0; v.ctl.brake = 0; v.ctl.hand = false; v.ctl.steer = 0; v.siren = false;
    const p = spot!;
    a.teleport(p.x, force ? v.pos.y : p.y, p.z, v.yaw); a.setPose('move'); a.grounded = !force;
    if (v.speed > 5) { this.knock(v.vel.x * 0.75, v.vel.z * 0.75, 1.1); this.hurt((v.speed - 5) * 2.2, null); }
    this.sim.events.emit('door', { x: v.pos.x, z: v.pos.z, open: true });
    this.sim.events.emit('vehicle', { id: v.id, entered: false, name: v.label, stolen: v.stolen });
  }

  private updateVehicle(dt: number, i: PlayerInput, v: Vehicle): void {
    const a = this.actor;
    v.ctl.throttle = i.throttle; v.ctl.brake = i.brake; v.ctl.steer = i.steer; v.ctl.hand = i.hand;
    if (i.horn && v.horn <= 0) { v.horn = 0.35; this.sim.events.emit('horn', { x: v.pos.x, z: v.pos.z, id: v.id }); this.sim.disturb('horn', v.pos.x, v.pos.z, 25, a); }
    const seat = v.toWorld(v.spec.seatX, v.spec.seatY - 0.42, v.spec.seatZ);
    a.pos.x = seat.x; a.pos.y = seat.y; a.pos.z = seat.z; a.prev.x = seat.x; a.prev.y = seat.y; a.prev.z = seat.z; a.yaw = v.yaw; a.lean = v.lean; a.speed = v.speed; a.vel.x = v.vel.x; a.vel.z = v.vel.z; a.crouch = false;
    if (i.vehicle || (v.flooded > 1.6 && !a.dead)) { if (v.flooded > 1) this.sim.events.emit('splash', { x: a.pos.x, z: a.pos.z, big: true }); this.leave(v.flooded > 1); return; }
    if (v.impact > (v.isBike ? 8.5 : 99) ) { const vx = v.vel.x, vz = v.vel.z, k = v.impact; const dx = v.impactX, dz = v.impactZ; const safe = this.invuln; this.invuln = 1; this.leave(true); this.invuln = safe; this.knock(vx * 0.4 + dx * k * 0.5, vz * 0.4 + dz * k * 0.5, 1.7); this.hurt(Math.min(40, k * 1.4), null); /* the fall is charged once */ }
    else if (v.impact > 9) this.hurt((v.impact - 8) * 1.6, null);
  }

  private updateFoot(dt: number, i: PlayerInput): void {
    const a = this.actor, sim = this.sim, w = sim.world;
    const len = Math.hypot(i.mx, i.mz), moving = len > 0.1;
    if (i.crouch) a.crouch = !a.crouch;
    const aim = i.aim && this.drawn && !a.swimming; a.aiming = aim;
    const wantSprint = i.sprint && moving && !aim && !a.crouch || (i.sprint && a.crouch && moving && (a.crouch = false, true));
    const canSprint = wantSprint && this.stamina > 0.05 && !this.toggled;
    if (canSprint) { this.stamina = Math.max(0, this.stamina - dt); if (this.stamina <= 0.05) this.toggled = true; } else { this.stamina = Math.min(8, this.stamina + dt * (moving ? 1.1 : 1.9)); if (this.toggled && (this.stamina > 2 || !i.sprint)) this.toggled = false; }
    const top = a.swimming ? SPEED.swim : a.crouch ? SPEED.crouch : aim ? SPEED.walk * 1.15 : canSprint ? SPEED.sprint : SPEED.jog;
    const s = Math.sin(i.camYaw), c = Math.cos(i.camYaw), k = moving ? top * Math.min(1, len) / len : 0;
    const wx = (c * i.mx + s * i.mz) * k, wz = (-s * i.mx + c * i.mz) * k;
    const wasAir = !a.grounded && !a.swimming, vy = a.vel.y, wasSwim = a.swimming;
    // Wedged between a vehicle and street furniture: after a second of trying, let the player squeeze past the vehicle.
    if (Math.hypot(wx, wz) > 0.5 && a.speed < 0.3 && a.grounded) this.wedgeT += dt; else if (this.wedgeT < 1 || !sim.vehicles.some((v) => dist2(v.pos.x, v.pos.z, a.pos.x, a.pos.z) < v.spec.len / 2 + 0.6)) this.wedgeT = 0;
    const blocked = a.move(dt, wx, wz, w, sim.phys, this.wedgeT > 1 ? [] : sim.vehicles);
    if (wasAir && a.grounded) { sim.events.emit('footstep', { ...a.pos, surf: a.surf, run: true, player: true }); if (vy < -10.5) this.hurt((-vy - 10.5) * 9, null); }
    if (!wasSwim && a.swimming) sim.events.emit('splash', { x: a.pos.x, z: a.pos.z, big: vy < -5 });
    if (aim) { a.face(i.camYaw, dt, 18); a.aimPitch = i.camPitch; } else if (moving) a.face(yawOf(wx, wz), dt, 11);
    a.setPose(a.swimming ? 'swim' : 'move');
    if (a.swimming) { this.swimT += dt; if (this.swimT > 45) sim.recoverFromWater('The harbour current had you. The pilot boat did not mind.'); } else { this.swimT = 0; if (a.grounded && w.nav.free(a.pos.x, a.pos.z)) { this.lastSafe.x = a.pos.x; this.lastSafe.z = a.pos.z; } }
    if (a.grounded && a.speed > 1) { a.stepAcc += a.speed * dt; const stride = a.crouch ? 1 : a.speed > 5 ? 2.1 : 1.6; if (a.stepAcc > stride) { a.stepAcc = 0; this.noise = Math.max(this.noise, a.crouch ? 0.12 : a.speed > 5 ? 1 : 0.55); sim.events.emit('footstep', { ...a.pos, surf: a.surf, run: a.speed > 5, player: true }); } }
    sim.phys.nudge(a.pos.x, a.pos.z, a.vel.x, a.vel.z);
    if (i.jump || (blocked && (a.swimming || canSprint) && moving)) {
      const dir = moving ? yawOf(wx, wz) : a.yaw;
      if (!this.tryClimb(dir) && i.jump && a.grounded && !a.crouch) { a.vel.y = Math.sqrt(2 * 15.5 * 0.85); a.grounded = false; }
      else if (i.jump && a.crouch) a.crouch = false;
    }
  }

  /** Contextual vault (thin or low) and mantle (up to 1.6 m), plus climbing out of the water. */
  private tryClimb(dir: number): boolean {
    const a = this.actor, w = this.sim.world, sx = Math.sin(dir), sz = Math.cos(dir), y = a.pos.y;
    if (a.swimming) {
      for (const r of [0.7, 1.1, 1.5]) { const x = a.pos.x + sx * r, z = a.pos.z + sz * r; if (w.terrain.isLand(x, z)) { const px = x + sx * 0.7, pz = z + sz * 0.7; return this.climb('mantle', { x: px, y: w.height(px, pz), z: pz }, 1.0, dir); } }
      return false;
    }
    if (!a.grounded) return false;
    const px = a.pos.x + sx * 0.75, pz = a.pos.z + sz * 0.75;
    for (const v of this.sim.vehicles) {
      if (dist2(v.pos.x, v.pos.z, px, pz) > v.spec.len || v.speed > 1.5) continue;
      const l = toLocal({ x: v.pos.x, z: v.pos.z, yaw: v.yaw, hw: 0, hd: 0 }, px, pz);
      if (Math.abs(l.x) < v.spec.width / 2 + 0.1 && Math.abs(l.z) < v.spec.len / 2 + 0.1 && Math.abs(l.z) > v.spec.len * 0.27 && v.spec.cls !== 'van') {
        const out = toWorld({ x: v.pos.x, z: v.pos.z, yaw: v.yaw }, l.x < 0 ? v.spec.width / 2 + 0.6 : -v.spec.width / 2 - 0.6, l.z);
        if (Math.abs(wrapAngle(yawOf(out.x - a.pos.x, out.z - a.pos.z) - dir)) < 1.1 && w.nav.free(out.x, out.z)) return this.climb('vault', { x: out.x, y: w.height(out.x, out.z), z: out.z }, 0.75, dir, 1.05);
      }
    }
    let box = null as null | { top: number; b: ColliderBox };
    for (const b of this.sim.phys.boxes.at(px, pz)) {
      const l = toLocal(b, px, pz), top = b.y + b.hh;
      if (Math.abs(l.x) > b.hw + 0.25 || Math.abs(l.z) > b.hd + 0.25 || b.y - b.hh > y + 1.5) continue;
      if (top - y > 0.4 && (!box || top > box.top)) box = { top, b };
    }
    if (!box) return false;
    const h = box.top - y;
    if (h > 1.65) return false;
    // Depth of the obstacle along the direction of travel decides vault versus mantle.
    const lyaw = dir - box.b.yaw, depth = Math.min((2 * box.b.hd) / Math.max(0.2, Math.abs(Math.cos(lyaw))), (2 * box.b.hw) / Math.max(0.2, Math.abs(Math.sin(lyaw))));
    if (h <= 1.15 && depth < 1.8) {
      const r = 0.75 + depth + 0.75, tx = a.pos.x + sx * r, tz = a.pos.z + sz * r, ty = floorAt(w, this.sim.phys.boxes, tx, y + 0.3, tz);
      const free = !this.sim.phys.boxes.at(tx, tz).some((b) => { const l = toLocal(b, tx, tz); return b.y + b.hh > ty + 0.4 && b.y - b.hh < ty + 1.5 && Math.abs(l.x) < b.hw + 0.3 && Math.abs(l.z) < b.hd + 0.3; });
      if (free) return this.climb('vault', { x: tx, y: Math.max(ty, -1.6), z: tz }, 0.58, dir, h + 0.25);
    }
    const mx = a.pos.x + sx * 1.15, mz = a.pos.z + sz * 1.15;
    return this.climb('mantle', { x: mx, y: box.top, z: mz }, 0.55 + h * 0.2, dir, h + 0.2);
  }
  private climb(kind: 'vault' | 'mantle', to: V3, dur: number, dir: number, rise = 0.6): boolean {
    const a = this.actor;
    a.yaw = dir; a.setPose('vault'); a.crouch = false; a.swimming = false;
    this.act = { kind, t: 0, dur, from: { ...a.pos }, mid: { x: kind === 'mantle' ? lerp(a.pos.x, to.x, 0.12) : (a.pos.x + to.x) / 2, y: kind === 'mantle' ? to.y + 0.35 : a.pos.y + rise * 1.35, z: kind === 'mantle' ? lerp(a.pos.z, to.z, 0.12) : (a.pos.z + to.z) / 2 }, to };
    return true;
  }

  /** Called by the session when the player presses the vehicle key next to something drivable. */
  startEnter(v: Vehicle): void {
    const a = this.actor, d = this.doorOf(v);
    a.setPose('enter'); a.crouch = false; a.aiming = false;
    const far = dist2(a.pos.x, a.pos.z, d.x, d.z);
    this.act = { kind: 'enter', t: 0, dur: clamp(0.55 + far * 0.13, 0.6, 1.15), from: { ...a.pos }, mid: d, to: v.toWorld(v.spec.seatX, 0.15, v.spec.seatZ), vehicle: v };
    this.sim.events.emit('door', { x: v.pos.x, z: v.pos.z, open: true });
  }

  /** World-space aim direction from muzzle to the crosshair target. */
  aimDir(i: PlayerInput): { from: V3; dir: V3 } {
    const a = this.actor, from = a.vehicle ? { x: a.pos.x + Math.sin(i.camYaw) * 0.9, y: a.pos.y + 1.05, z: a.pos.z + Math.cos(i.camYaw) * 0.9 } : muzzleOf(a);
    const cp = Math.cos(i.camPitch), t = i.aimPoint ?? { x: from.x + Math.sin(i.camYaw) * cp * 60, y: from.y + Math.sin(i.camPitch) * 60, z: from.z + Math.cos(i.camYaw) * cp * 60 };
    const dx = t.x - from.x, dy = t.y - from.y, dz = t.z - from.z, l = Math.hypot(dx, dy, dz) || 1;
    return { from, dir: { x: dx / l, y: dy / l, z: dz / l } };
  }
  spread(): number {
    const s = WEAPONS[this.weapon], a = this.actor;
    return s.spread * (a.vehicle ? 2.2 : a.aiming ? 1 : 2.6) * (1 + clamp01(a.vehicle ? 0.4 : a.speed / 5) * 1.6) * (a.crouch ? 0.75 : 1) + this.bloom * 0.03;
  }
  private updateWeapons(dt: number, i: PlayerInput): void {
    const a = this.actor, sim = this.sim, id = this.weapon, s = WEAPONS[id];
    if (i.holster) this.drawn = !this.drawn;
    a.weapon = this.drawn && !a.swimming ? id : null;
    if (a.swimming) return;
    if (a.reloadT > 0 && a.reloadT - dt <= 0) { const need = s.mag - this.inv.mag[id], got = Math.min(need, this.inv.ammo[id]); this.inv.mag[id] += got; this.inv.ammo[id] -= got; sim.events.emit('reload', { x: a.pos.x, z: a.pos.z, stage: 'end' }); a.reloadT = 0; }
    if (i.melee && !a.vehicle && a.meleeT > 0.5) { this.drawn = true; a.weapon = this.weapon; if (!sim.fighters.takedown(a)) sim.combat.melee(a, 'baton'); return; }
    if (i.throwPressed && this.inv.gadgets[this.gadget] > 0 && !a.vehicle) { this.inv.gadgets[this.gadget]--; const d = this.aimDir(i).dir; a.yaw = i.camYaw; a.meleeT = 0.15; sim.combat.throwGadget(this.gadget, a, d); }
    if (a.vehicle && (s.slot !== 'sidearm' || !this.drawn)) return;
    if (s.slot === 'melee') { if (i.firePressed && this.drawn && a.meleeT > s.interval) { a.yaw = dampAngle(a.yaw, i.camYaw, 60, dt); sim.combat.melee(a, id); } return; }
    if (i.reload) this.reload();
    const pull = s.auto ? i.fire : i.firePressed;
    if (!pull || a.reloadT > 0 || a.fireT < s.interval) return;
    if (!this.drawn) { this.drawn = true; return; }
    if (this.inv.mag[id] <= 0) { if (this.inv.ammo[id] > 0) this.reload(); else sim.events.emit('dryFire', {}); a.fireT = 0; return; }
    this.inv.mag[id]--;
    if (!a.vehicle) a.yaw = i.camYaw;
    const { from, dir } = this.aimDir(i);
    sim.combat.fire(a, from, dir, id, this.spread());
    this.bloom = Math.min(1, this.bloom + (s.auto ? 0.16 : 0.3)); this.recoilPitch += s.recoil * (a.crouch ? 0.7 : 1); this.recoilYaw += s.recoil * (sim.rng.next() - 0.5) * 0.8;
    if (s.lethal) sim.police.crime('gunfire', a.pos.x, a.pos.z, 1);
    if (this.inv.mag[id] <= 0 && this.inv.ammo[id] > 0) this.reload();
  }
  reload(): void {
    const id = this.weapon, s = WEAPONS[id];
    if (this.actor.reloadT > 0 || s.mag === 0 || this.inv.mag[id] >= s.mag || this.inv.ammo[id] <= 0) return;
    this.actor.reloadT = s.reload; this.sim.events.emit('reload', { x: this.pos.x, z: this.pos.z, stage: 'start' });
  }
  approachStamina(v: number): void { this.stamina = approach(this.stamina, v, 1); }
}
