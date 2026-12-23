import { Actor, LOOKS, type Look } from '../character/actor';
import { OUTFITS, type OutfitId, Player, freshInventory } from '../character/player';
import { Combat } from '../combat/combat';
import { Fighter, Fighters } from '../combat/fighters';
import { GADGETS, type GadgetId, WEAPONS, type WeaponId } from '../combat/weapons';
import { EventBus } from '../core/events';
import { type P2, Rng, clamp, damp, dist2, toLocal, wrapAngle, yawOf } from '../core/math';
import { Missions, type SavedCheckpoint } from '../missions/missions';
import { CONTACTS, STORY } from '../missions/story';
import { Ped, Peds } from '../peds/peds';
import { Police } from '../police/police';
import { FIXED_DT, Physics } from '../sim/physics';
import type { DisturbType, PlayerInput, SimEvents } from '../sim/types';
import { Traffic } from '../traffic/traffic';
import type { VehicleId } from '../vehicles/specs';
import { Vehicle } from '../vehicles/vehicle';
import { siteById } from '../world/layout';
import { Signals } from '../world/roadGraph';
import type { World } from '../world/world';
import { toWorld } from '../core/math';

export interface SaveData {
  version: number; when: number; money: number; trust: number; clock: number; day: number; rain: number; x: number; z: number; yaw: number; health: number; outfit: OutfitId; inv: Player['inv'];
  completed: Missions['completed']; circuitBest: number; ghost: Missions['bestGhost']; owned: { model: VehicleId; paint: number }[]; landmarks: string[]; tutorial: boolean; reason: string; playTime: number; mission: string | null; checkpoint: SavedCheckpoint | null;
}
export const SAVE_VERSION = 2;
interface Spot { id: string; x: number; z: number; r: number; prompt: () => string | null; hold: number; run: () => void }
export interface PromptInfo { text: string; hold: number; progress: number; warn: boolean; key: string }

/** The whole game without a screen: owns the fixed step and wires the systems together through narrow calls and events. */
export class Sim {
  readonly events = new EventBus<SimEvents>();
  readonly rng: Rng; readonly phys: Physics; readonly signals: Signals; readonly vehicles: Vehicle[] = [];
  readonly player: Player; readonly traffic: Traffic; readonly peds: Peds; readonly fighters: Fighters; readonly police: Police; readonly combat: Combat; readonly missions: Missions;
  time = 0; clock = 15.5; day = 1; rain = 0; rainTarget = 0; wet = 0; money = 120; trust = 0; difficulty = 1; clockRate = 1; playTime = 0;
  courierBike: Vehicle | null = null; garageSlot: { model: VehicleId; paint: number } | null = null; prompt: PromptInfo | null = null; landmarks = new Set<string>(); down: { kind: 'downed' | 'arrested'; t: number } | null = null; tutorial = true;
  viewer = { x: 0, y: 0, z: 0, yaw: 0, set: false };
  private holdT = 0; private holdId = ''; private timers: { t: number; f: () => void }[] = []; private byId = new Map<number, Vehicle>(); private hash = new Map<number, Actor[]>(); private spots: Spot[] = []; private actorsAll: Actor[] = []; private strikeT = new Map<number, number>(); private recklessT = 0; private displayT = 0; private looseT = 0;

  constructor(readonly world: World, seed = 1) {
    this.rng = new Rng(seed); this.phys = new Physics(world); this.signals = new Signals(world.roads);
    this.player = new Player(this, -183.5, -241, Math.PI / 2);
    this.traffic = new Traffic(this); this.peds = new Peds(this); this.fighters = new Fighters(this); this.police = new Police(this); this.combat = new Combat(this); this.missions = new Missions(this);
    this.registerSpots(); this.phys.step(); this.spawnBike(); this.rehash(); this.traffic.fill(); this.peds.fill();
  }

  // ---- Shared services -------------------------------------------------------------------------------------------
  look(id: string): Look { return LOOKS[id] ?? LOOKS.rival!; }
  outfitDesc(id: string): string { return ({ rowan: 'an orange jacket', rowanDock: 'dock work gear', rowanNight: 'dark clothing', rowanTide: 'a cream shirt' } as Record<string, string>)[id] ?? 'plain clothes'; }
  focus(): P2 { return this.player.pos; }
  after(sec: number, f: () => void): void { this.timers.push({ t: this.time + sec, f }); }
  spawnVehicle(id: VehicleId, paint: number, x: number, z: number, yaw: number): Vehicle { const v = new Vehicle(this.phys, this.world, id, paint, x, z, yaw); this.vehicles.push(v); this.byId.set(v.id, v); return v; }
  removeVehicle(v: Vehicle): void { if (v.removed || v === this.player.vehicle) return; const c = this.traffic.carOf(v); if (c) this.traffic.cars.splice(this.traffic.cars.indexOf(c), 1); const i = this.vehicles.indexOf(v); if (i >= 0) this.vehicles.splice(i, 1); this.byId.delete(v.id); if (v === this.courierBike) this.courierBike = null; v.dispose(); }
  vehicleById(id: number): Vehicle | undefined { return this.byId.get(id); }
  /** Moves the player's stopped vehicle to the nearest clear patch it fits on. Returns false when it is moving, dead or boxed in. */
  freeVehicle(): boolean {
    const v = this.player.vehicle; if (!v || v.speed > 1.5 || v.stalled) return false; const hw = v.spec.width / 2 + 0.3, hl = v.spec.len / 2 + 0.3, N = this.world.nav;
    for (let r = 0.5; r < 14; r += 1.5) for (let k = 0; k < 12; k++) {
      const a = (k / 12) * Math.PI * 2, x = v.pos.x + Math.sin(a) * r, z = v.pos.z + Math.cos(a) * r, s = Math.sin(v.yaw), c = Math.cos(v.yaw); let ok = this.world.height(x, z) > -0.5 && !this.vehicles.some((o) => o !== v && dist2(o.pos.x, o.pos.z, x, z) < hl + o.spec.len / 2);
      for (let i = -1; i <= 1 && ok; i++) for (let j = -2; j <= 2 && ok; j++) { const lx = i * hw, lz = (j / 2) * hl; ok = N.free(x + c * lx + s * lz, z - s * lx + c * lz); }
      if (ok) { v.teleport(x, z, v.yaw); return true; }
    }
    return false;
  }
  vehiclesNear(x: number, z: number): Vehicle[] { const o: Vehicle[] = []; for (const v of this.vehicles) if (Math.abs(v.pos.x - x) < 5 && Math.abs(v.pos.z - z) < 5) o.push(v); return o; }
  private rehash(): void {
    this.actorsAll = [this.player.actor, ...this.peds.list, ...this.fighters.list, ...this.missions.extras()];
    for (const l of this.hash.values()) l.length = 0;
    for (const a of this.actorsAll) { const k = (Math.floor(a.pos.x / 8) + 200) * 1000 + Math.floor(a.pos.z / 8) + 200; let l = this.hash.get(k); if (!l) this.hash.set(k, (l = [])); l.push(a); }
  }
  get actors(): readonly Actor[] { return this.actorsAll; }
  actorsNear(x: number, z: number, r: number): Actor[] {
    if (r > 30) return this.actorsAll.filter((a) => Math.abs(a.pos.x - x) < r && Math.abs(a.pos.z - z) < r);
    const o: Actor[] = [];
    for (let i = Math.floor((x - r) / 8); i <= Math.floor((x + r) / 8); i++) for (let j = Math.floor((z - r) / 8); j <= Math.floor((z + r) / 8); j++) { const l = this.hash.get((i + 200) * 1000 + j + 200); if (l) for (const a of l) if (dist2(a.pos.x, a.pos.z, x, z) <= r) o.push(a); }
    return o;
  }
  /** Conservative visibility: inside the camera cone, close enough to notice, and not hidden behind a building. */
  inView(x: number, z: number): boolean {
    const v = this.viewer, ox = v.set ? v.x : this.player.pos.x, oz = v.set ? v.z : this.player.pos.z, oy = v.set ? v.y : this.player.pos.y + 2, d = dist2(x, z, ox, oz);
    if (d > 260) return false; if (d < 14) return true;
    if (Math.cos(wrapAngle(yawOf(x - ox, z - oz) - (v.set ? v.yaw : this.player.actor.yaw))) < 0.42) return false;
    const h = this.world.height(x, z); return this.phys.los({ x: ox, y: oy, z: oz }, { x, y: h + 1.2, z }) || this.phys.los({ x: ox, y: oy, z: oz }, { x, y: h + 2.4, z });
  }
  sees(a: Actor, b: Actor): boolean { const e = a.eye(), t = b.eye(); if (this.combat.smokeBlocks(e, t)) return false; if (b.vehicle) t.y += 0.5; return this.phys.los(e, t) || (!b.crouch && this.phys.los(e, { x: t.x, y: t.y - 0.5, z: t.z })); }
  isAlertTo(t: Actor, by: Actor): boolean { void by; return t instanceof Fighter ? t.aware : t instanceof Ped ? t.state === 'Flee' : true; }
  disturb(type: DisturbType, x: number, z: number, r: number, by: Actor | null = null): void { this.peds.disturb(type, x, z, r); this.fighters.disturb(type, x, z, r, by); if (type === 'gunfire') this.traffic.panic(x, z, 45); }
  onHarm(t: Actor, by: Actor | null, amount: number, lethal: boolean, quiet = false): void {
    if (t instanceof Fighter && t.active && by) this.fighters.engage(t, by.pos.x, by.pos.z);
    if (t instanceof Fighter && !quiet && t.group && by === this.player.actor) this.fighters.alertGroup(t.group, by.pos.x, by.pos.z);
    if (by !== this.player.actor || amount <= 0) return;
    if (t instanceof Fighter && t.faction === 'police') this.police.crime('attackOfficer', t.pos.x, t.pos.z, lethal ? 1.6 : 1);
    else if (t.faction === 'civ') { this.missions.onCivHarm(); this.police.crime('assault', t.pos.x, t.pos.z, lethal ? 2 : 1); if (t instanceof Ped) { t.threatX = by.pos.x; t.threatZ = by.pos.z; if (t.active) { t.state = 'Flee'; t.timer = 14; } } }
    else if (!quiet) this.police.crime('assault', t.pos.x, t.pos.z, lethal ? 1.2 : 0.6);
  }
  ejectDead(t: Actor): void { t.vehicle = null; }
  pay(n: number, why: string): void { this.money += n; this.events.emit('money', { delta: n, total: this.money, why }); }
  spend(n: number, why: string): boolean { if (this.money < n) { this.events.emit('toast', { title: 'Not enough cash', text: `${why} costs $${n}`, tone: 'warn' }); return false; } this.pay(-n, why); return true; }
  addTrust(n: number): void { const a = Math.floor(this.trust); this.trust = Math.min(5, this.trust + n); if (Math.floor(this.trust + 1e-6) > a) this.events.emit('trust', { level: Math.floor(this.trust + 1e-6) }); }
  setRain(v: number): void { this.rainTarget = v; }
  get trustLevel(): number { return Math.floor(this.trust + 1e-6); }
  get night(): number { const c = this.clock; return c < 5.2 || c > 20.4 ? 1 : c < 6.8 ? 1 - (c - 5.2) / 1.6 : c > 18.4 ? (c - 18.4) / 2 : 0; }

  spawnBike(): void { if (this.courierBike && !this.courierBike.removed) this.removeVehicle(this.courierBike); for (const v of [...this.vehicles]) if (dist2(v.pos.x, v.pos.z, -183.7, -248) < 3) this.removeVehicle(v); const b = this.spawnVehicle('kite', 0xd9643a, -183.7, -248, 0); b.playerOwned = true; b.mode = 'parked'; this.courierBike = b; }
  placePlayer(p: P2, yaw: number): void { const pl = this.player; if (pl.vehicle) pl.leave(true); pl.act = null; const q = this.world.nav.nearestFree(p.x, p.z, 8) ?? p; pl.actor.teleport(q.x, this.world.height(q.x, q.z), q.z, yaw); pl.actor.setPose('move'); pl.actor.grounded = true; pl.actor.crouch = false; pl.invuln = 2; }
  revive(): void { const a = this.player.actor; a.dead = false; a.health = Math.max(a.health, 70); a.setPose('move'); a.stun = 0; this.down = null; this.events.emit('respawn', {}); }
  recoverFromWater(text: string): void { this.placePlayer(this.player.lastSafe, this.player.actor.yaw); this.events.emit('toast', { title: 'Fished out', text, tone: 'info' }); }

  // ---- Failure and recovery --------------------------------------------------------------------------------------
  downed(): void { if (this.down || this.player.actor.dead) return; const a = this.player.actor; if (a.vehicle) this.player.leave(true); a.dead = true; a.setPose('down'); this.down = { kind: 'downed', t: 0 }; this.missions.onPlayerDown('downed'); this.events.emit('wasted', { kind: 'downed', fee: this.fee('downed') }); }
  arrested(): void { if (this.down || this.player.actor.dead) return; if (this.player.vehicle) this.player.leave(); const a = this.player.actor; a.setPose('cuffed'); this.down = { kind: 'arrested', t: 0 }; this.missions.onPlayerDown('arrested'); this.events.emit('wasted', { kind: 'arrested', fee: this.fee('arrested') }); }
  fee(k: 'downed' | 'arrested'): number { return Math.min(this.money, k === 'downed' ? 80 : 60 + this.police.tier * 70); }
  private resolveDown(): void {
    const k = this.down!.kind, fee = this.fee(k); if (fee) this.pay(-fee, k === 'downed' ? 'Clinic fee' : 'Fine');
    if (k === 'arrested') { const i = this.player.inv; for (const w of ['pistol', 'smg', 'carbine', 'shotgun', 'marksman'] as const) i.ammo[w] = Math.floor(i.ammo[w] / 2); i.gadgets.smoke = 0; }
    this.police.reset(); const s = siteById(k === 'downed' ? 'safehouse' : 'police'), p = toWorld(s, 0, s.hd + 2.5);
    this.placePlayer(p, s.yaw); this.player.drawn = false; this.player.actor.health = 75; this.revive();
  }

  // ---- Interactions ----------------------------------------------------------------------------------------------
  private registerSpots(): void {
    const S = (id: string, site: string, lx: number, lz: number, prompt: () => string | null, run: () => void, hold = 0.25, r = 2): void => { const p = toWorld(siteById(site), lx, lz); this.spots.push({ id, x: p.x, z: p.z, r, prompt, hold, run }); };
    S('rest', 'safehouse', -6, -3.2, () => (this.missions.active ? null : this.police.tier ? 'Not while the wardens are looking for you' : 'Rest and save'), () => { if (!this.police.tier) this.rest(); }, 0.6);
    S('board', 'safehouse', 0.8, -5, () => (this.missions.active ? null : 'Use the mission board'), () => this.events.emit('shop', { id: 'board' }));
    S('store', 'store', 3.6, 1.5, () => 'Shop at Brightwater Provisions', () => this.events.emit('shop', { id: 'store' }));
    S('kiosk', 'kiosk', 2.2, -0.8, () => (this.police.tier && this.police.unseen < 3 ? 'Not while they can see you' : 'Browse clothes'), () => { if (!(this.police.tier && this.police.unseen < 3)) this.events.emit('shop', { id: 'kiosk' }); });
    S('gear', 'garage', 8.6, -3.5, () => (this.trustLevel < 1 ? 'Equipment locker (Trust 1)' : 'Buy equipment'), () => { if (this.trustLevel >= 1) this.events.emit('shop', { id: 'gear' }); else this.events.emit('toast', { title: 'Tamsin shakes her head', text: 'Earn some Trust first.', tone: 'warn' }); });
    S('impound', 'police', -0.4, -0.7, () => (this.police.tier ? 'Turn yourself in' : 'Ask about the impound lot'), () => { if (this.police.tier) this.arrested(); else this.events.emit('shop', { id: 'impound' }); });
    const g = toWorld(siteById('garage'), -4, 2), g2 = toWorld(siteById('garage'), 4.5, 2);
    for (const q of [g, g2]) this.spots.push({ id: 'repair', x: q.x, z: q.z, r: 5, hold: 0.5, prompt: () => (this.player.vehicle ? this.police.tier && this.police.unseen < 3 ? 'Not with wardens at the door' : 'Open the workshop menu' : null), run: () => { if (!(this.police.tier && this.police.unseen < 3)) this.events.emit('shop', { id: 'garage' }); } });
    for (const c of CONTACTS) this.spots.push({ id: `c-${c.id}`, x: c.x + Math.sin(c.yaw) * 1.1, z: c.z + Math.cos(c.yaw) * 1.1, r: 2.4, hold: 0, prompt: () => { const m = this.missions.offer(c.id); return m ? `Talk to ${c.name}: ${m.name}` : this.missions.active ? null : `Talk to ${c.name}`; }, run: () => { const m = this.missions.offer(c.id); if (m && this.police.tier) this.events.emit('say', { who: c.name, text: 'Not with half the wardens behind you. Lose them first.', dur: 3 }); else if (m) this.missions.start(m); else this.events.emit('say', { who: c.name, text: { imre: 'Runs on your phone. The board remembers your grades. I try not to.', odile: 'I am reading. This is what reading looks like.', tamsin: 'Workshop\'s open. Bring it in on its wheels if you can.' }[c.id]!, dur: 3.2 }); } });
  }
  rest(): void { this.player.actor.health = 100; this.clock = this.clock > 15 || this.clock < 5 ? 9 : 15.5; if (this.clock === 9) this.day++; this.police.reset(); this.save('Rested at the depot'); this.events.emit('toast', { title: 'Rested', text: 'Health restored, game saved', tone: 'good' }); }
  save(reason: string): void { this.events.emit('save', { reason }); }

  nearestVehicle(max = 3.4): Vehicle | null {
    const a = this.player.actor; let best: Vehicle | null = null, bd = max;
    for (const v of this.vehicles) { if (v.stalled && v.health <= 0 && v.isBike || v.flooded > 0.5 || Math.abs(v.pos.y - a.pos.y) > 2.4) continue; const l = toLocal({ x: v.pos.x, z: v.pos.z, yaw: v.yaw, hw: 0, hd: 0 }, a.pos.x, a.pos.z), d = Math.hypot(Math.max(0, Math.abs(l.x) - v.spec.width / 2), Math.max(0, Math.abs(l.z) - v.spec.len / 2)); const face = Math.cos(yawOf(v.pos.x - a.pos.x, v.pos.z - a.pos.z) - a.yaw); const s = d + (1 - face) * 0.5 - (v.playerOwned || v.mission ? 0.8 : 0) + (v.locked && !v.playerOwned ? 0.4 : 0); if (d < 2.1 && s < bd) { bd = s; best = v; } }
    return best;
  }
  enterVehicle(v: Vehicle): void {
    const p = this.player;
    if (v.locked && !v.playerOwned) { this.events.emit('toast', { title: 'Locked', text: `${v.label} will not open. Try another.`, tone: 'warn' }); v.horn = 0.4; this.events.emit('horn', { x: v.pos.x, z: v.pos.z, id: v.id }); this.disturb('horn', v.pos.x, v.pos.z, 20, p.actor); return; }
    if (v.speed > 5 || v.driver === 'rival' || (v.driver === 'police' && v.speed > 1)) return;
    const occupied = v.driver === 'civ' || v.driver === 'police', cop = v.driver === 'police' || v.spec.cls === 'police';
    if (occupied) { const d = v.toWorld(-(v.spec.width / 2 + 1), 0, v.spec.seatZ - 1); if (v.driver === 'civ') this.peds.addOnFoot(v.rider ?? this.look('imre'), d.x, d.z, p.pos); v.driver = 'none'; v.rider = null; const c = this.traffic.carOf(v); if (c) this.traffic.release(c); v.mode = 'free'; v.siren = false; }
    if (!v.playerOwned && !v.mission && !v.stolen) { v.stolen = true; this.after(0.7, () => this.police.crime('theft', v.pos.x, v.pos.z, cop ? 2 : occupied ? 1.2 : 0.7)); }
    p.startEnter(v);
  }

  private interactions(dt: number, i: PlayerInput): void {
    const p = this.player, a = p.actor; this.prompt = null;
    if (a.dead || p.act || a.pose === 'down' || this.down || this.missions.choice) { this.holdT = 0; return; }
    let best: { id: string; text: string; hold: number; warn: boolean; run: () => void } | null = null, bd = 1e9;
    const m = this.missions.interaction();
    if (m && !a.vehicle) { const d = dist2(m.at.x, m.at.z, a.pos.x, a.pos.z); if (d < m.r) { best = { id: 'mission', text: m.prompt, hold: m.hold, warn: false, run: m.run }; bd = 0; } }
    if (!best) for (const s of this.spots) { if (!!a.vehicle !== (s.id === 'repair')) continue; const d = dist2(s.x, s.z, a.pos.x, a.pos.z); if (d > s.r || d > bd) continue; const t = s.prompt(); if (!t) continue; bd = d; best = { id: s.id, text: t, hold: s.hold, warn: t.startsWith('Not '), run: s.run }; }
    if (!best && !a.vehicle) {
      const w = this.peds.list.find((q) => q.state === 'CallEmergency' && dist2(q.pos.x, q.pos.z, a.pos.x, a.pos.z) < 3.2);
      if (w && !p.armed) best = { id: `calm${w.id}`, text: 'Reassure the caller ($20)', hold: 0.35, warn: false, run: () => { if (this.spend(20, 'Reassurance')) { w.state = 'WalkRoute'; w.setPose('move'); w.barkT = 0; this.peds.bark(w, 'calm'); } } };
    }
    if (!best && !a.vehicle && !a.swimming) {
      const v = this.nearestVehicle();
      if (v && v.driver !== 'rival') { const own = v.playerOwned || v.mission || v.stolen, occ = v.driver === 'civ'; best = { id: `v${v.id}`, text: v.locked && !own ? `${v.label} (locked)` : own ? `${v.isBike ? 'Ride' : 'Drive'} ${v.label}` : occ ? `Take ${v.label}; the driver will report it` : v.spec.cls === 'police' ? `Take ${v.label}; a serious offence` : `Take ${v.label}; owner may report it`, hold: occ ? 0.4 : 0, warn: !own, run: () => this.enterVehicle(v) }; if (i.vehicle && !occ) { best.run(); return; } }
    }
    if (!best) { this.holdT = 0; this.holdId = ''; return; }
    if (this.holdId !== best.id) { this.holdId = best.id; this.holdT = 0; }
    const isV = best.id.startsWith('v');
    if (best.hold <= 0) { if (i.interact) { best.run(); return; } } else if (i.interactHeld || (isV && i.vehicle)) { if (this.holdT >= 0) this.holdT += dt; if (this.holdT >= best.hold) { this.holdT = -1; best.run(); return; } } else this.holdT = 0;
    this.prompt = { text: best.text, hold: best.hold, progress: best.hold ? clamp(this.holdT / best.hold, 0, 1) : 0, warn: best.warn, key: 'E' };
  }

  // ---- Shops -----------------------------------------------------------------------------------------------------
  buyMedkit(): boolean { const i = this.player.inv; if (i.medkits >= 2 || !this.spend(60, 'Medkit')) return false; i.medkits++; return true; }
  buyArmor(): boolean { const i = this.player.inv; if (i.armor >= 50 || !this.spend(140, 'Light armour')) return false; i.armor = 50; return true; }
  buyGadget(g: GadgetId): boolean { const i = this.player.inv, s = GADGETS[g]; if (i.gadgets[g] >= s.max || !this.spend(s.price, s.name)) return false; i.gadgets[g]++; return true; }
  buyWeapon(w: WeaponId): boolean { const i = this.player.inv, s = WEAPONS[w]; if (i.owned.includes(w) || this.trustLevel < s.trust || !this.spend(s.price, s.name)) return false; i.owned.push(w); i.mag[w] = s.mag; i.ammo[w] += s.ammoPack; this.equip(w); return true; }
  buyAmmo(w: WeaponId): boolean { const i = this.player.inv, s = WEAPONS[w]; if (!i.owned.includes(w) || i.ammo[w] >= s.ammoPack * 6 || !this.spend(s.ammoPrice, `${s.name} ammunition`)) return false; i.ammo[w] += s.ammoPack; return true; }
  equip(w: WeaponId): void { const s = WEAPONS[w], i = this.player.inv; if (!i.owned.includes(w)) return; if (s.slot === 'sidearm') i.sidearm = w; else if (s.slot === 'long') i.long = w; this.player.select(s.slot); }
  wear(o: OutfitId): boolean { const i = this.player.inv; if (!i.outfits.includes(o)) { if (!this.spend(OUTFITS[o].price, OUTFITS[o].name)) return false; i.outfits.push(o); } this.player.setOutfit(o); this.events.emit('toast', { title: OUTFITS[o].name, text: this.police.tier ? 'Description no longer matches. Do not let them see you change back.' : OUTFITS[o].blurb, tone: 'good' }); return true; }
  repairCost(): number { const v = this.player.vehicle; return v ? Math.ceil((100 - v.health) * 2.2 / 5) * 5 + (v.blownTyres ? 60 : 0) : 0; }
  repair(): boolean { const v = this.player.vehicle; if (!v) return false; const c = this.repairCost(); if (!c || !this.spend(c, 'Repairs')) return false; v.repair(); return true; }
  respray(paint: number): boolean { const v = this.player.vehicle; if (!v || !this.spend(120, 'Respray and plates')) return false; const n = this.spawnVehicle(v.spec.id, paint, v.pos.x, v.pos.z + 0.01, v.yaw); n.health = v.health; n.playerOwned = v.playerOwned; n.stolen = v.stolen; n.mission = v.mission; const p = this.player; p.actor.vehicle = null; if (v === this.courierBike) this.courierBike = n; const owned = this.courierBike === n; v.driver = 'none'; this.removeVehicle(v); if (owned) this.courierBike = n; p.sit(n); return true; }
  storeInGarage(): boolean { const v = this.player.vehicle; if (!v || v.mission || v.isBike && v.playerOwned || !this.spend(150, 'Garage slot')) return false; v.playerOwned = true; v.stolen = false; this.garageSlot = { model: v.spec.id, paint: v.paint }; return true; }
  /** After a retry the courier bike is waiting at the nearest kerb, so nobody restarts a chase on foot. */
  bringBike(at: { x: number; z: number }): void {
    if (!this.courierBike || this.courierBike.removed) this.spawnBike(); const b = this.courierBike!; if (this.player.vehicle === b || (!b.stalled && dist2(b.pos.x, b.pos.z, at.x, at.z) < 60)) return;
    const R = this.world.roads, q = R.nearestEdge(at.x, at.z), e = q.edge, A = R.nodes[e.a]!, t = clamp(q.t, e.cutA + 6, e.len - e.cutB - 6), cx = A.x + e.dx * t, cz = A.z + e.dz * t, side = (at.x - cx) * e.dz - (at.z - cz) * e.dx < 0 ? -1 : 1, off = (e.half - 1.1) * side, x = cx + e.dz * off, z = cz - e.dx * off;
    for (const v of [...this.vehicles]) if (v !== b && !v.mission && v.driver !== 'player' && dist2(v.pos.x, v.pos.z, x, z) < 4) this.removeVehicle(v);
    b.repair(); b.driver = 'none'; b.mode = 'parked'; b.teleport(x, z, yawOf(e.dx * side, e.dz * side));
  }
  recoverBike(): boolean { if (this.missions.active) return false; if (!this.spend(40, 'Impound fee')) return false; this.spawnBike(); return true; }
  fetchGarage(): boolean { const g = this.garageSlot; if (!g) return false; for (const v of [...this.vehicles]) if (v.playerOwned && v !== this.courierBike && v !== this.player.vehicle) this.removeVehicle(v); const v = this.spawnVehicle(g.model, g.paint, 296, -343, 0); v.playerOwned = true; v.mode = 'parked'; return true; }

  // ---- Persistence -----------------------------------------------------------------------------------------------
  serialize(reason: string): SaveData {
    const p = this.player, safe = p.vehicle || p.actor.swimming ? p.lastSafe : p.pos;
    return { version: SAVE_VERSION, when: Date.now(), money: this.money, trust: this.trust, clock: this.clock, day: this.day, rain: this.rainTarget, x: safe.x, z: safe.z, yaw: p.actor.yaw, health: Math.max(40, p.actor.health), outfit: p.outfit, inv: JSON.parse(JSON.stringify(p.inv)) as Player['inv'], completed: { ...this.missions.completed }, circuitBest: this.missions.circuitBest, ghost: this.missions.bestGhost, owned: this.garageSlot ? [this.garageSlot] : [], landmarks: [...this.landmarks], tutorial: this.tutorial, reason, playTime: this.playTime, mission: this.missions.active?.kind === 'story' ? this.missions.active.id : null, checkpoint: this.missions.exportCheckpoint() };
  }
  restore(d: SaveData): void {
    this.money = d.money; this.trust = d.trust; this.clock = d.clock; this.day = d.day; this.rain = this.rainTarget = d.rain; this.wet = d.rain; const p = this.player; p.inv = { ...freshInventory(), ...(JSON.parse(JSON.stringify(d.inv)) as Player['inv']) }; p.setOutfit(d.outfit); this.missions.completed = { ...d.completed }; this.missions.circuitBest = d.circuitBest; this.missions.bestGhost = d.ghost; this.garageSlot = d.owned[0] ?? null; this.landmarks = new Set(d.landmarks); this.tutorial = d.tutorial; this.playTime = d.playTime;
    this.placePlayer({ x: d.x, z: d.z }, d.yaw); p.actor.health = d.health; this.police.reset();
    for (const c of [...this.traffic.cars]) { this.traffic.release(c); this.removeVehicle(c.v); } this.peds.list = []; this.rehash(); this.traffic.fill(); this.peds.fill(); if (this.garageSlot) this.fetchGarage();
    if (d.checkpoint) { const ok = this.missions.resume(d.checkpoint); this.rehash(); if (!ok) this.events.emit('toast', { title: 'Mission reset', text: 'The checkpoint could not be rebuilt. Speak to the contact again.', tone: 'warn' }); }
  }
  get storyDone(): number { return STORY.filter((m) => this.missions.completed[m.id]).length; }

  // ---- Fixed step ------------------------------------------------------------------------------------------------
  step(i: PlayerInput): void {
    const dt = FIXED_DT; this.time += dt; this.playTime += dt;
    // 15:30 to 23:00 takes 45 minutes; the small hours pass quickly.
    const fast = this.clock >= 23 || this.clock < 14 ? 5 : 1; this.clock += (dt * 7.5 / 2700) * fast * this.clockRate; if (this.clock >= 24) { this.clock -= 24; this.day++; if (this.rainTarget && this.rng.chance(0.7)) this.rainTarget = 0; else if (this.rng.chance(0.25)) this.rainTarget = 1; }
    this.rain = damp(this.rain, this.rainTarget, 0.12, dt); this.wet = this.rain > this.wet ? damp(this.wet, this.rain, 0.08, dt) : damp(this.wet, this.rain, 0.02, dt);
    if (this.timers.length) { const due = this.timers.filter((t) => t.t <= this.time); if (due.length) { this.timers = this.timers.filter((t) => t.t > this.time); for (const t of due) t.f(); } }
    this.signals.update(dt); this.rehash();
    if (this.down) { this.down.t += dt; if (this.down.t > 4.2 && !this.missions.failed) this.resolveDown(); }
    this.interactions(dt, i);
    this.player.update(dt, i);
    this.traffic.update(dt); this.police.update(dt); this.missions.update(dt);
    for (const v of this.vehicles) { v.wet = this.wet; if (v.mode === 'free') { if (v.driver === 'none' && v.speed < 0.1 && v.grounded >= 2 && v.spawnT > 2) { v.idle += dt; if (v.idle > 2 && v.flooded === 0) { v.mode = 'parked'; v.idle = 0; v.body.sleep(); continue; } } else v.idle = 0; v.drive(dt); } else if (v.mode === 'parked' && !v.body.isSleeping()) { v.mode = 'free'; v.ctl.brake = 0; } }
    this.phys.step();
    for (const v of [...this.vehicles]) { v.post(dt); this.afterVehicle(v); }
    this.peds.update(dt); this.fighters.update(dt); this.strikes(dt); this.combat.update(dt);
    if ((this.looseT -= dt) <= 0 || this.player.vehicle) { this.phys.updateLoose(this.player.pos.x, this.player.pos.z); this.looseT = 0.05; }
    this.discover(); this.reckless(dt);
  }

  private afterVehicle(v: Vehicle): void {
    if (v.impact > 2.2) {
      const p = v.toWorld(0, 0.6, 0), mine = v === this.player.vehicle; p.x += v.impactX * v.spec.len * 0.45; p.z += v.impactZ * v.spec.len * 0.45;
      this.events.emit('crash', { x: p.x, y: p.y, z: p.z, power: v.impact, id: v.id });
      // A stolen van is not written off by its own thief, and a recovered one survives an ordinary escape.
      const cargo = mine && v === this.missions.car(this.missions.active?.cargoCar ?? '-');
      v.applyDamage(Math.max(0, v.impact - 3) * (cargo ? 0.5 : mine ? 1.25 : v.driver === 'rival' && v.mission ? 0.35 : 2.1));
      this.missions.onVehicleImpact(v, v.impact);
      if (v.impact > 4) this.disturb('crash', p.x, p.z, 26, null);
      if (mine) { const o = this.vehicles.find((q) => q !== v && dist2(q.pos.x, q.pos.z, v.pos.x, v.pos.z) < 5.5); const dx = o ? o.pos.x - v.pos.x : 0, dz = o ? o.pos.z - v.pos.z : 0, mineIn = v.preVel.x * dx + v.preVel.z * dz, theirs = o ? -(o.preVel.x * dx + o.preVel.z * dz) : 0; // being rammed is not a crime
        if (o && v.impact > 3.5 && o.driver !== 'rival' && mineIn > theirs) { if (o.driver === 'police') this.police.crime('attackOfficer', v.pos.x, v.pos.z, 0.45); else this.police.crime('property', v.pos.x, v.pos.z, 1); } }
    }
    if (v.pos.y < -5.5 || !Number.isFinite(v.pos.x)) { if (v === this.player.vehicle) this.player.leave(true); this.removeVehicle(v); }
  }
  /** Vehicles against people. */
  private strikes(dt: number): void {
    for (const [k, t] of this.strikeT) if (t - dt <= 0) this.strikeT.delete(k); else this.strikeT.set(k, t - dt);
    for (const v of this.vehicles) {
      if (v.speed < 2.6) continue;
      for (const a of this.actorsNear(v.pos.x, v.pos.z, v.spec.len / 2 + 1.2)) {
        if (a.vehicle || a.dead || this.strikeT.has(a.id) || Math.abs(a.pos.y - (v.pos.y - v.spec.com)) > 1.4 || a.pose === 'down') continue;
        const l = toLocal({ x: v.pos.x, z: v.pos.z, yaw: v.yaw, hw: 0, hd: 0 }, a.pos.x, a.pos.z); if (Math.abs(l.x) > v.spec.width / 2 + 0.38 || Math.abs(l.z) > v.spec.len / 2 + 0.42) continue;
        const rx = v.vel.x - a.vel.x, rz = v.vel.z - a.vel.z, dx = a.pos.x - v.pos.x, dz = a.pos.z - v.pos.z; if (rx * dx + rz * dz < 0 && Math.abs(l.z) > 0.5) continue;
        this.strikeT.set(a.id, 1.2); const mine = v === this.player.vehicle;
        if (a === this.player.actor) { if (this.player.act) continue; this.player.knock(v.vel.x * 0.7, v.vel.z * 0.7, 1.2 + v.speed * 0.03); this.player.hurt(v.speed * 2.1, null, v.pos.x, v.pos.z); continue; }
        if (a.faction === 'contact') continue;
        if (v.speed < 4.2) { a.vel.x += v.vel.x * 0.8; a.vel.z += v.vel.z * 0.8; if (a instanceof Ped) { a.threatX = v.pos.x; a.threatZ = v.pos.z; a.state = 'Flee'; a.timer = 5; a.setPose('move'); } continue; }
        this.peds.struck(a, v); this.events.emit('impact', { p: { x: a.pos.x, y: a.pos.y + 1, z: a.pos.z }, n: { x: 0, y: 1, z: 0 }, mat: 'flesh' });
        if (mine) { if (a instanceof Ped) { this.missions.onCivHarm(); this.police.crime('collision', a.pos.x, a.pos.z, v.speed > 13 ? 1.6 : 1); } else if (a.faction === 'police') this.police.crime('attackOfficer', a.pos.x, a.pos.z, 1); if (a instanceof Fighter) { a.health -= v.speed * 4; a.stun = 5; } this.disturb('crash', a.pos.x, a.pos.z, 24, null); }
      }
    }
  }
  private reckless(dt: number): void {
    const v = this.player.vehicle; this.recklessT -= dt; this.displayT -= dt;
    if (v && v.speed > 9 && this.recklessT <= 0) { this.recklessT = 0.4; const s = this.world.terrain.surfaceAt(v.pos.x, v.pos.z); if (s !== 1 || v.speed > 24) this.disturb('reckless', v.pos.x + v.vel.x * 0.5, v.pos.z + v.vel.z * 0.5, s !== 1 ? 9 : 7, null); }
    if (this.displayT <= 0 && !v && this.player.armed && this.player.actor.weapon) { this.displayT = 4; if (this.actorsNear(this.player.pos.x, this.player.pos.z, 16).some((a) => a.faction === 'civ' || a.faction === 'police')) { this.police.crime('display', this.player.pos.x, this.player.pos.z, 1); this.disturb('fight', this.player.pos.x, this.player.pos.z, 10, null); } }
  }
  private discover(): void {
    if (this.time % 1 > FIXED_DT) return; const p = this.player.pos;
    for (const l of LANDMARKS) if (!this.landmarks.has(l.id) && dist2(l.x, l.z, p.x, p.z) < l.r) { this.landmarks.add(l.id); this.events.emit('toast', { title: `Discovered: ${l.name}`, text: l.text, tone: 'story' }); this.addTrust(0.05); }
  }
}
export const LANDMARKS: { id: string; name: string; x: number; z: number; r: number; text: string }[] = [
  { id: 'lantern', name: 'The Lantern', x: -345, z: 340, r: 30, text: 'A lighthouse without a sea.' }, { id: 'clock', name: 'Tide Clock', x: -116, z: -192, r: 22, text: 'Tells the tide. Refuses to tell the time.' },
  { id: 'prism', name: 'Prism Tower', x: -10, z: 220, r: 38, text: 'Eleven refractions, one tenant.' }, { id: 'cranes', name: 'Breakwater Cranes', x: 252, z: -398, r: 34, text: 'Soon to be driving themselves, allegedly.' },
  { id: 'canal', name: 'Canal Leap', x: 92, z: -25, r: 14, text: 'Somebody left a ramp here. Somebody always does.' }, { id: 'pier', name: 'Long Pier', x: -20, z: -378, r: 14, text: 'Good fishing. Terrible parking.' },
];
