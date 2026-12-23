import type { Fighter } from '../combat/fighters';
import { Actor } from '../character/actor';
import { type P2, clamp, clamp01, dist2, yawOf } from '../core/math';
import type { Sim } from '../session/sim';
import { AiDriver } from '../vehicles/driver';
import type { Vehicle } from '../vehicles/vehicle';
import { SITES } from '../world/layout';
import { samplePath } from '../world/roadGraph';
import { CONTACTS, STORY } from './story';
import type { MissionDef, MissionNode } from './types';

export interface Snap { node: string; at: P2; yaw: number; flags: string[]; inv: string; time: number; health: number; label: string; car: { model: string; paint: number; health: number; id: string } | null }
interface MCar { v: Vehicle; ai: AiDriver | null; route: P2[]; ri: number; chase: boolean; marker: boolean; speed: number; crew: number; gunT: number; stopT: number }
export interface Marker { x: number; z: number; kind: 'objective' | 'contact' | 'activity' | 'car' | 'optional' | 'search'; r?: number; label: string }
export interface GhostSample { x: number; z: number; yaw: number }
export interface Lock { pos: number; dir: number; zone: number; width: number; pins: number; need: number; miss: number }

export interface SavedCheckpoint { mission: string; snap: Snap }

export class Missions {
  active: MissionDef | null = null; node: MissionNode | null = null; nodeId = ''; time = 0; nodeT = 0; flags = new Set<string>(); objective = ''; civHarm = 0; replay = false;
  completed: Record<string, { grade: string; best: number }> = {}; circuitBest = 0; bestGhost: GhostSample[] = [];
  markers: Marker[] = []; progress: { label: string; value: number } | null = null; choice: Extract<MissionNode, { t: 'choice' }> | null = null; lock: Lock | null = null;
  private tries = 0; gate = 0; lap = 0; lapT = 0; ghostT = 0; failed: { def: MissionDef; reason: string } | null = null; cargo = 100;
  private lineI = 0; private lineT = 0; private queue: { who: string; text: string; dur: number }[] = []; private got = new Set<number>(); private snap: Snap | null = null; private cars = new Map<string, MCar>(); private people = new Map<string, Actor>(); private waveI = 0; private hold = 0; private stopT = 0; private ghost: GhostSample[] = []; private seedN = 0;
  readonly contacts: { def: (typeof CONTACTS)[number]; actor: Actor }[] = [];

  easyLocks = false;
  constructor(private sim: Sim) {
    for (const c of CONTACTS) { const a = new Actor('contact', sim.look(c.look), c.x, sim.world.height(c.x, c.z), c.z, c.yaw); a.setPose('lean'); this.contacts.push({ def: c, actor: a }); }
  }
  extras(): Actor[] { return [...this.contacts.map((c) => c.actor), ...this.people.values()]; }
  car(id: string): Vehicle | null { return id === 'courier-bike' ? this.sim.courierBike : this.cars.get(id)?.v ?? null; }
  storyNext(): MissionDef | null { return STORY.find((m) => !this.completed[m.id] && (!m.after || this.completed[m.after])) ?? null; }
  /** The mission currently on offer from a contact, if any. */
  offer(contact: string): MissionDef | null { const m = this.storyNext(); return !this.active && m?.contact === contact ? m : null; }
  restricted(x: number, z: number): boolean { const a = this.active?.area; if (!a) return false; if (this.flags.has('badge') && !this.flags.has('detected')) return false; return Math.abs(x - a.x) < a.hw + 1 && Math.abs(z - a.z) < a.hd + 1; }

  start(def: MissionDef, replay = false): void {
    if (this.active) return;
    this.active = def; this.replay = replay; this.time = 0; this.flags.clear(); this.got.clear(); this.snap = null; this.failed = null; this.civHarm = 0; this.cargo = 100; this.queue = []; this.lap = 0; this.gate = 0;
    this.sim.events.emit('mission', { id: def.id, name: def.name, phase: 'start' });
    this.sim.events.emit('banner', { title: def.name, sub: def.brief, tone: 'story', dur: 5 });
    if (replay && def.kind === 'story') { const c = CONTACTS.find((q) => q.id === def.contact)!; this.sim.placePlayer({ x: c.x + Math.sin(c.yaw) * 2, z: c.z + Math.cos(c.yaw) * 2 }, c.yaw); this.sim.police.reset(); }
    this.enter(def.start);
  }

  private enter(id: string | undefined): void {
    const def = this.active; if (!def) return;
    const n = id ? def.nodes[id] : undefined; if (!n || !id) { this.complete(); return; }
    this.node = n; this.nodeId = id; this.nodeT = 0; this.hold = 0; this.stopT = 0; this.progress = null; this.lock = null; this.choice = null;
    const sim = this.sim, setObj = (t: string): void => { this.objective = t; sim.events.emit('objective', { text: t }); };
    switch (n.t) {
      case 'say': this.queue.push(...n.lines.map((l) => ({ who: l.who, text: l.text, dur: l.dur ?? 3.2 }))); if (n.wait === false) this.enter(n.next); else this.lineI = this.queue.length; break;
      case 'goto': case 'interact': case 'evade': case 'enter': case 'stopCar': setObj(n.text); break;
      case 'search': setObj(n.text); break;
      case 'survive': setObj(n.text); this.waveI = 0; break;
      case 'collect': this.got.clear(); setObj(`${n.text} (0/${n.need})`); break;
      case 'choice': this.choice = n; setObj('Decide how to proceed'); sim.events.emit('ui', { kind: 'choice' }); break;
      case 'spawn': this.spawnGroup(n); this.enter(n.next); break;
      case 'person': { const a = new Actor('contact', sim.look(n.look), n.at.x, sim.world.height(n.at.x, n.at.z), n.at.z, n.yaw); a.look = { ...a.look, top: 0x5b86a3, bottom: 0x6e6558 }; a.setPose('lean'); this.people.set(n.id, a); this.enter(n.next); break; }
      case 'car': this.spawnCar(n); this.enter(n.next); break;
      case 'flag': this.flags.add(n.set); if (n.set === 'badge') for (const f of sim.fighters.group('guards')) f.allowPass = true; this.enter(n.next); break;
      case 'if': this.enter(this.flags.has(n.flag) ? n.yes : n.no); break;
      case 'alert': sim.police.force(n.tier); this.enter(n.next); break;
      case 'checkpoint': this.checkpoint(n); this.enter(n.next); break;
      case 'gates': this.gate = 0; this.lap = 1; this.lapT = 0; this.ghost = []; this.ghostT = 0; setObj(n.text); break;
      case 'end': this.complete(); break;
    }
  }

  private spawnGroup(n: Extract<MissionNode, { t: 'spawn' }>): void {
    this.sim.fighters.removeGroup(n.group);
    for (const u of n.units) { const f = this.sim.fighters.spawn({ ...u, group: n.group }); if (n.passIf && this.flags.has(n.passIf) && !this.flags.has('detected')) f.allowPass = true; }
  }
  private spawnCar(n: Extract<MissionNode, { t: 'car' }>): void {
    const sim = this.sim; let { x, z } = n.at, yaw = n.yaw;
    if (n.chase) { // enters from a road the player cannot see
      const L = sim.world.roads.paths.filter((p) => p.kind === 'lane'), o = { x: 0, z: 0, dx: 0, dz: 0 }; let bd = 1e9;
      for (let k = 0; k < 60; k++) { const p = sim.rng.pick(L); samplePath(p, sim.rng.range(0, p.len), o); const d = dist2(o.x, o.z, sim.player.pos.x, sim.player.pos.z); if (d < 70 || d > 190 || d > bd || sim.inView(o.x, o.z) || sim.vehicles.some((v) => dist2(v.pos.x, v.pos.z, o.x, o.z) < 10)) continue; bd = d; x = o.x; z = o.z; yaw = yawOf(o.dx, o.dz); }
    }
    for (const v of [...sim.vehicles]) if (dist2(v.pos.x, v.pos.z, x, z) < 5 && v.driver !== 'player' && !v.playerOwned && !v.mission) sim.removeVehicle(v);
    this.cars.get(n.id)?.v.removed || this.dropCar(n.id);
    const v = sim.spawnVehicle(n.model, n.paint, x, z, yaw); v.mission = true; v.mode = n.rival ? 'free' : 'parked';
    if (n.rival) { v.driver = 'rival'; v.rider = sim.look('rival'); }
    this.cars.set(n.id, { v, ai: n.rival ? new AiDriver(v, sim.world, sim.phys) : null, route: n.route ?? [], ri: 0, chase: !!n.chase, marker: !!n.marker, speed: n.speed ?? 14, crew: n.crew ?? 0, gunT: 3, stopT: 0 });
  }
  private dropCar(id: string): void { const c = this.cars.get(id); if (!c) return; if (!c.v.removed && c.v.driver !== 'player') this.sim.removeVehicle(c.v); else { c.v.mission = false; } this.cars.delete(id); }

  private checkpoint(n: Extract<MissionNode, { t: 'checkpoint' }>): void {
    const p = this.sim.player, here = n.at.x === 0 && n.at.z === 0, v = p.vehicle, van = [...this.cars.entries()].find(([, c]) => c.v === v);
    this.tries = 0; this.snap = { node: this.nodeId, at: here ? { x: p.pos.x, z: p.pos.z } : n.at, yaw: here ? p.actor.yaw : n.yaw, flags: [...this.flags], inv: JSON.stringify(p.inv), time: this.time, health: Math.max(85, p.actor.health), label: n.label, car: van ? { id: van[0], model: van[1].v.spec.id, paint: van[1].v.paint, health: Math.max(70, van[1].v.health) } : null };
    this.sim.events.emit('mission', { id: this.active!.id, name: this.active!.name, phase: 'checkpoint', reason: n.label });
  }
  get hasCheckpoint(): boolean { return !!this.snap; }
  get checkpointLabel(): string { return this.snap?.label ?? ''; }
  /** Plain-data checkpoint for the save file. Replays never write to the main save. */
  exportCheckpoint(): SavedCheckpoint | null { return this.snap && this.active?.kind === 'story' && !this.replay ? { mission: this.active.id, snap: JSON.parse(JSON.stringify(this.snap)) as Snap } : null; }
  /** Rebuilds a mission from a saved checkpoint exactly as a retry would. Returns false if the save no longer matches the story data. */
  resume(c: SavedCheckpoint): boolean {
    const def = STORY.find((m) => m.id === c.mission); if (!def || def.nodes[c.snap?.node]?.t !== 'checkpoint') return false;
    this.active = null; this.replay = false; this.snap = c.snap; this.failed = { def, reason: '' }; this.civHarm = 0; this.cargo = 100; this.retry(); return !!this.active;
  }

  /** Retry from the last checkpoint (or the start), rebuilding every reserved actor and vehicle from data. */
  retry(): void {
    const def = this.failed?.def ?? this.active; if (!def) return;
    const s = this.snap, sim = this.sim, replay = this.replay; this.cleanup(); sim.police.reset(); this.failed = null; sim.revive();
    if (!s) { const c = CONTACTS.find((q) => q.id === def.contact); this.active = null; if (c) sim.placePlayer({ x: c.x + Math.sin(c.yaw) * 2, z: c.z + Math.cos(c.yaw) * 2 }, c.yaw); this.start(def, false); this.replay = replay; return; }
    this.active = def; this.replay = replay; this.flags = new Set(s.flags); this.time = s.time; this.snap = s; sim.player.inv = JSON.parse(s.inv) as typeof sim.player.inv; sim.player.actor.health = 100; this.tries++;
    if (def.kind === 'story' && !replay) { const v = sim.player.inv; v.medkits = Math.max(1, v.medkits); if (this.tries > 1) v.armor = 50; } // a repeated failure starts a little better prepared
    sim.placePlayer(s.at, s.yaw);
    if (s.car) { this.spawnCar({ t: 'car', id: s.car.id, model: s.car.model as never, paint: s.car.paint, at: s.at, yaw: s.yaw }); const c = this.cars.get(s.car.id)!; c.v.health = s.car.health; c.v.mode = 'free'; sim.player.sit(c.v); } else sim.bringBike(s.at);
    const cp = def.nodes[s.node] as Extract<MissionNode, { t: 'checkpoint' }>;
    for (const id of cp.setup) { const n = def.nodes[id]!; if (n.t === 'spawn') this.spawnGroup(n); else if (n.t === 'car') this.spawnCar(n); }
    this.enter(cp.next);
  }
  /** Start the current or failed mission over from its first node. */
  restart(): void { this.snap = null; this.retry(); }
  abandon(): void { const d = this.active ?? this.failed?.def; if (!d) return; this.cleanup(); this.active = null; this.failed = null; this.node = null; this.objective = ''; this.snap = null; this.sim.events.emit('objective', { text: '' }); this.sim.events.emit('mission', { id: d.id, name: d.name, phase: 'abandon' }); }
  fail(reason: string): void {
    if (!this.active || this.failed) return;
    this.failed = { def: this.active, reason }; const d = this.active; this.node = null; this.queue = []; this.progress = null; this.lock = null; this.choice = null;
    this.sim.events.emit('mission', { id: d.id, name: d.name, phase: 'fail', reason }); this.active = null; this.markers = [];
  }
  private cleanup(): void {
    for (const g of ['guards', 'port', 'waves', 'crew']) this.sim.fighters.removeGroup(g);
    for (const id of [...this.cars.keys()]) this.dropCar(id);
    this.people.clear(); this.queue = []; this.markers = []; this.progress = null; this.lock = null; this.choice = null; this.sim.police.disabledCameras.clear();
  }

  private complete(): void {
    const def = this.active!, sim = this.sim, optional = def.optional.map((o) => ({ o, ok: this.optionalOk(o.test) })), okN = optional.filter((q) => q.ok).length;
    let score = 50 + clamp01(1.6 - this.time / def.par) * 25 + (def.optional.length ? (okN / def.optional.length) * 25 : 15) - this.civHarm * 12;
    if (def.cargoCar || def.fragile) score += (this.cargo - 60) * 0.12;
    const grade = score >= 88 ? 'S' : score >= 74 ? 'A' : score >= 58 ? 'B' : 'C', prev = this.completed[def.id], first = !prev;
    const pay = Math.max(0, Math.round((def.reward * (0.8 + okN * 0.12) * (this.civHarm ? 0.7 : 1) * (def.fragile ? 0.5 + this.cargo / 200 : 1)) / 10) * 10), paid = (def.kind === 'activity' || first) && !this.replay;
    this.active = null; this.node = null; this.objective = ''; const t = this.time;
    if (def.kind === 'story') { if (!prev || 'SABC'.indexOf(grade) < 'SABC'.indexOf(prev.grade)) this.completed[def.id] = { grade, best: Math.min(prev?.best ?? 1e9, t) }; else prev.best = Math.min(prev.best, t); }
    let next: string | undefined;
    if (paid) { sim.pay(pay, def.name); sim.addTrust(def.kind === 'story' ? def.trust : 0.34); }
    if (def.id === 'signal-breakwater' && first) { sim.setRain(1); next = 'Free roam stays open: courier runs, the circuit and recovery calls are on your phone.'; } else if (first && def.kind === 'story') { const n = this.storyNext(); if (n) next = `Next: find ${CONTACTS.find((c) => c.id === n.contact)!.name}. ${def.unlock ?? ''}`; }
    const mmss = `${Math.floor(t / 60)}:${String(Math.floor(t % 60)).padStart(2, '0')}`;
    sim.events.emit('objective', { text: '' });
    sim.events.emit('mission', { id: def.id, name: def.name, phase: 'complete', grade, reward: paid ? pay : 0, next, stats: [['Time', mmss], ...(def.medal ? [['Best lap', this.circuitBest ? `${this.circuitBest.toFixed(1)}s` : '-'] as [string, string]] : []), ['Bystanders hurt', String(this.civHarm)], ...(def.cargoCar || def.fragile ? [['Cargo', `${Math.round(this.cargo)}%`] as [string, string]] : []), ...optional.map((q): [string, string] => [q.o.label, q.ok ? 'Yes' : 'No'])] });
    this.cleanup(); this.snap = null;
    if (!this.replay) sim.save(`${def.name} complete`);
  }
  private optionalOk(t: MissionDef['optional'][number]['test']): boolean { switch (t.kind) { case 'time': return this.time <= t.max; case 'civ': return this.civHarm === 0; case 'flag': return this.flags.has(t.flag); case 'noflag': return !this.flags.has(t.flag); case 'cargo': return this.cargo >= t.min; } }

  choose(i: number): void { const c = this.choice; if (!c) return; const o = c.options[i]; if (!o) return; this.choice = null; this.sim.events.emit('ui', { kind: 'close' }); this.enter(o.next); }

  // Hooks other systems call.
  onDetected(f: Fighter): void {
    if (!this.active || !f.group || this.flags.has('detected')) return;
    this.flags.add('detected'); for (const g of this.sim.fighters.group(f.group)) g.allowPass = false;
    this.sim.events.emit('say', { who: 'Guard', text: 'You! Stay where you are!', dur: 2, x: f.pos.x, z: f.pos.z });
    if (f.faction === 'security') this.sim.after(3, () => { if (f.active && this.active) { const r = this.sim.police.crime('trespass', this.sim.player.pos.x, this.sim.player.pos.z, 1); if (r) this.sim.police.confirm(r, 0.8); } });
  }
  onCivHarm(): void { if (this.active) this.civHarm++; }
  onVehicleImpact(v: Vehicle, power: number): void { if (this.active?.fragile && v === this.sim.player.vehicle && power > 3) { this.cargo = Math.max(0, this.cargo - (power - 2.5) * 3.2); if (this.cargo <= 0) this.fail('The parcel is now several parcels.'); } }
  onPlayerDown(kind: 'downed' | 'arrested'): boolean { if (!this.active) return false; this.fail(kind === 'arrested' ? 'You were arrested.' : 'You were knocked out.'); return true; }

  /** Interaction offered by the current node, for the shared prompt system. */
  interaction(): { at: P2; r: number; prompt: string; hold: number; run: () => void } | null {
    const n = this.node, p = this.sim.player.pos; if (!n || this.lock) return null;
    if (n.t === 'interact') return { at: n.at, r: n.r ?? 2, prompt: n.prompt, hold: n.hold, run: () => { if (n.lock) this.beginLock(); else { this.sim.events.emit('pickup', { what: n.carry ?? n.prompt }); this.enter(n.next); } } };
    if (n.t === 'collect') { let best = -1, bd = 2.3; n.items.forEach((it, i) => { const d = dist2(it.at.x, it.at.z, p.x, p.z); if (!this.got.has(i) && d < bd) { bd = d; best = i; } }); if (best >= 0) { const it = n.items[best]!; return { at: it.at, r: 2.3, prompt: it.prompt, hold: it.hold, run: () => { this.got.add(best); this.sim.events.emit('pickup', { what: 'photo' }); if (this.flags.has('badge')) for (const f of this.sim.fighters.group('guards')) if (f.active && dist2(f.pos.x, f.pos.z, p.x, p.z) < 12 && this.sim.sees(f, this.sim.player.actor)) { f.allowPass = false; f.detect = 0.6; this.flags.delete('badge'); } this.objective = `${n.text} (${this.got.size}/${n.need})`; this.sim.events.emit('objective', { text: this.objective }); if (this.got.size >= n.need) this.enter(n.next); } }; } }
    if (n.t === 'survive' && this.active?.id === 'signal-breakwater' && !this.flags.has('server')) { const o = { x: 0, z: 0 }; const s = SITES.find((q) => q.id === 'port')!; const c = Math.cos(s.yaw), sn = Math.sin(s.yaw); o.x = s.x + c * -8 + sn * -5; o.z = s.z - sn * -8 + c * -5; return { at: o, r: 1.9, prompt: 'Shut down the crane servers', hold: 2.2, run: () => { this.flags.add('server'); this.sim.events.emit('toast', { title: 'Crane servers offline', text: 'Optional objective complete', tone: 'good' }); } }; }
    return null;
  }
  private beginLock(): void { this.lock = { pos: 0, dir: 1, zone: 0.3 + this.sim.rng.next() * 0.5, width: this.easyLocks ? 0.32 : 0.17, pins: 0, need: 3, miss: 0 }; this.sim.events.emit('ui', { kind: 'lock' }); }
  /** Timing press for the lock bypass. */
  tapLock(): 'hit' | 'miss' | null {
    const l = this.lock, n = this.node; if (!l || n?.t !== 'interact') return null;
    if (Math.abs(l.pos - l.zone) <= l.width / 2) { l.pins++; l.zone = 0.15 + this.sim.rng.next() * 0.7; l.width *= 0.84; if (l.pins >= l.need) { this.lock = null; this.sim.events.emit('door', { x: n.at.x, z: n.at.z, open: true }); this.enter(n.next); } return 'hit'; }
    l.miss++; this.sim.disturb('fight', n.at.x, n.at.z, 7 + l.miss * 2, null); return 'miss';
  }

  update(dt: number): void {
    const sim = this.sim, p = sim.player;
    for (const a of this.extras()) a.beginTick(dt);
    for (const c of this.contacts) if (dist2(c.actor.pos.x, c.actor.pos.z, p.pos.x, p.pos.z) < 7) c.actor.face(yawOf(p.pos.x - c.actor.pos.x, p.pos.z - c.actor.pos.z), dt, 4);
    this.speak(dt);
    for (const c of this.cars.values()) this.driveCar(c, dt);
    if (!this.active || !this.node) { this.idleMarkers(); return; }
    const n = this.node, def = this.active; this.time += dt; this.nodeT += dt;
    if (def.cargoCar) { const v = this.cars.get(def.cargoCar)?.v; if (v) { this.cargo = v.health; if (v.health <= (def.cargoMin ?? 0) || v.flooded > 2) { this.fail('The cargo was destroyed.'); return; } } }
    if (def.quiet && sim.police.tier > 0) { this.fail('This was meant to be a quiet delivery.'); return; }
    const limit = 'limit' in n ? n.limit : undefined;
    if (limit) { this.progress = { label: `${Math.max(0, Math.ceil(limit - this.nodeT))}s left`, value: clamp01(1 - this.nodeT / limit) }; if (this.nodeT > limit) { this.fail(('why' in n && n.why) || 'Out of time.'); return; } }
    const M: Marker[] = [];
    switch (n.t) {
      case 'say': if (!this.queue.length) this.enter(n.next); break;
      case 'goto': {
        M.push({ x: n.at.x, z: n.at.z, kind: 'objective', r: n.r, label: n.text });
        if (n.car && p.vehicle !== this.car(n.car)) { const v = this.car(n.car); if (v) { M.length = 0; M.push({ x: v.pos.x, z: v.pos.z, kind: 'car', label: 'Return to the vehicle' }); } break; }
        const d = dist2(p.pos.x, p.pos.z, n.at.x, n.at.z), v = p.vehicle;
        if (d < n.r && (!n.onFoot || !v) && (!n.stop || !v || v.speed < 1.2)) { if (n.stop && (this.stopT += dt) < 0.35) break; if (n.car && this.chasersNear() && this.nodeT < 9999) { /* arrival ends the chase */ } this.enter(n.next); }
        break;
      }
      case 'interact': M.push({ ...n.at, kind: 'objective', r: n.r ?? 2, label: n.text }); if (this.lock) { const l = this.lock; l.pos += l.dir * dt * (0.75 + l.pins * 0.18); if (l.pos > 1) { l.pos = 1; l.dir = -1; } if (l.pos < 0) { l.pos = 0; l.dir = 1; } if (dist2(p.pos.x, p.pos.z, n.at.x, n.at.z) > 3) { this.lock = null; sim.events.emit('ui', { kind: 'close' }); } } break;
      case 'collect': n.items.forEach((it, i) => { if (!this.got.has(i)) M.push({ ...it.at, kind: 'objective', r: 2, label: it.prompt }); }); break;
      case 'choice': break;
      case 'enter': { const v = this.car(n.car); if (!v || v.stalled || v.flooded > 2) { this.fail('The vehicle was lost.'); return; } M.push({ x: v.pos.x, z: v.pos.z, kind: 'car', label: n.text }); if (p.vehicle === v) this.enter(n.next); break; }
      case 'stopCar': {
        const c = this.cars.get(n.car); if (!c) { this.fail('The target got away.'); return; }
        M.push({ x: c.v.pos.x, z: c.v.pos.z, kind: 'car', label: n.text }); const d = dist2(c.v.pos.x, c.v.pos.z, p.pos.x, p.pos.z);
        // Pressure, not destruction: staying close and shoving it slower wears the driver's nerve down.
        const near = d < 13, slow = c.v.speed < 3.4; this.stopT = clamp(this.stopT + dt * (near && slow ? 1 : near ? 0.09 : -0.12) + (near && c.v.impact > 2.5 ? 0.45 : 0), 0, 3);
        this.progress = { label: 'Driver\'s nerve', value: 1 - this.stopT / 3 };
        if (this.stopT >= 3 || c.v.driver === 'none' || c.v.driver === 'player') { if (c.v.driver === 'rival') { c.v.driver = 'none'; c.v.rider = null; c.ai = null; c.v.ctl.throttle = 0; c.v.ctl.hand = true; const q = c.v.toWorld(-c.v.spec.width / 2 - 0.7, 0, c.v.spec.seatZ); sim.peds.addOnFoot(sim.look('rival'), q.x, q.z, p.pos, 'panic'); } this.enter(n.next); }
        break;
      }
      case 'search': { const v = this.car(n.car); M.push({ ...n.at, kind: 'search', r: n.r, label: n.text }); if (v && dist2(v.pos.x, v.pos.z, p.pos.x, p.pos.z) < 24 && sim.phys.los(p.actor.eye(), { x: v.pos.x, y: v.pos.y + 0.6, z: v.pos.z }, p.vehicle?.body)) { sim.events.emit('toast', { title: 'Vehicle spotted', text: `${v.label}, plate ${v.plate}`, tone: 'info' }); this.enter(n.next); } break; }
      case 'evade': if (sim.police.tier === 0 && this.nodeT > 1 && !this.hostilesNear()) this.enter(n.next); break;
      case 'survive': {
        this.progress = { label: `Upload ${Math.floor(clamp01(this.nodeT / n.sec) * 100)}%`, value: clamp01(this.nodeT / n.sec) };
        while (this.waveI < n.waves.length && this.nodeT > n.waves[this.waveI]!.at) { for (const u of n.waves[this.waveI]!.units) sim.fighters.spawn({ ...u, group: 'waves' }); this.waveI++; }
        const a = def.area; if (a && (Math.abs(p.pos.x - a.x) > a.hw + 9 || Math.abs(p.pos.z - a.z) > a.hd + 9)) { this.fail('You left the upload unattended.'); return; }
        const srv = this.interaction(); if (srv) M.push({ ...srv.at, kind: 'optional', label: srv.prompt });
        if (this.nodeT >= n.sec) this.enter(n.next); break;
      }
      case 'gates': this.race(n, dt, M); break;
    }
    if (this.active) this.markers = M;
  }
  private chasersNear(): boolean { return [...this.cars.values()].some((c) => c.chase); }
  private hostilesNear(): boolean { return this.sim.fighters.list.some((f) => f.active && f.faction !== 'police' && f.aware && dist2(f.pos.x, f.pos.z, this.sim.player.pos.x, this.sim.player.pos.z) < 30); }

  private race(n: Extract<MissionNode, { t: 'gates' }>, dt: number, M: Marker[]): void {
    const sim = this.sim, p = sim.player, g = n.pts[this.gate]!; this.lapT += dt; this.ghostT -= dt;
    M.push({ ...g, kind: 'objective', r: 11, label: `Lap ${this.lap}/${n.laps}` }); const g2 = n.pts[(this.gate + 1) % n.pts.length]!; M.push({ ...g2, kind: 'optional', label: '' });
    if (this.ghostT <= 0) { this.ghostT = 0.2; this.ghost.push({ x: p.pos.x, z: p.pos.z, yaw: p.actor.yaw }); }
    this.progress = { label: `Lap ${this.lap}/${n.laps}  ${this.lapT.toFixed(1)}s`, value: this.gate / n.pts.length };
    if (dist2(p.pos.x, p.pos.z, g.x, g.z) < 13) {
      this.gate++; sim.events.emit('pickup', { what: 'gate' });
      if (this.gate >= n.pts.length) {
        this.gate = 0; if (!this.circuitBest || this.lapT < this.circuitBest) { this.circuitBest = this.lapT; this.bestGhost = this.ghost; sim.events.emit('toast', { title: 'Best lap', text: `${this.lapT.toFixed(1)} seconds`, tone: 'good' }); }
        this.lapT = 0; this.ghost = []; if (++this.lap > n.laps) { this.lap = n.laps; this.enter(n.next); }
      }
    }
  }
  ghostPose(): GhostSample | null { if (this.node?.t !== 'gates' || !this.bestGhost.length) return null; return this.bestGhost[Math.min(this.bestGhost.length - 1, Math.floor(this.lapT / 0.2))] ?? null; }
  racePenalty(): void { if (this.node?.t === 'gates') this.lapT += 5; }

  private speak(dt: number): void {
    this.lineT -= dt; if (this.lineT > 0) return;
    const l = this.queue.shift(); if (!l) return;
    this.sim.events.emit('say', l); this.lineT = l.dur + 0.25;
    if (!this.queue.length && this.node?.t === 'say') { this.lineT = Math.min(this.lineT, l.dur * 0.75); }
  }
  /** Skippable dialogue. */
  skip(): boolean { if (!this.queue.length && this.node?.t !== 'say') return false; this.queue = []; this.lineT = 0; this.sim.events.emit('say', { who: '', text: '', dur: 0 }); return true; }

  private driveCar(c: MCar, dt: number): void {
    const sim = this.sim, v = c.v, p = sim.player; if (!c.ai || v.removed || v.driver !== 'rival' || v.stalled) return;
    if (!c.chase) {
      const g = c.route[c.ri % c.route.length]!; const d = dist2(p.pos.x, p.pos.z, v.pos.x, v.pos.z);
      if (c.ai.follow(dt, g, c.speed + (d < 26 ? 4.5 : 0), 3) < 16) c.ri++;
    } else {
      const pv = p.vehicle, d = dist2(p.pos.x, p.pos.z, v.pos.x, v.pos.z), clear = d < 45 && sim.phys.los({ x: v.pos.x, y: v.pos.y + 0.8, z: v.pos.z }, { x: p.pos.x, y: p.pos.y + 1, z: p.pos.z }, v.body);
      c.stopT = v.impact > 2.5 ? 4 : Math.max(0, c.stopT - dt); // after a ram the driver drops back before trying again
      if (clear) c.ai.toward(dt, { x: p.pos.x + (pv ? pv.vel.x * 0.5 : 0), z: p.pos.z + (pv ? pv.vel.z * 0.5 : 0) }, Math.max(4, (pv ? pv.speed : 0) + (c.stopT > 0 ? -5 : d > 9 ? 6 : 2)), d > 12); else c.ai.follow(dt, { x: p.pos.x, z: p.pos.z }, 25, 1);
      c.gunT -= dt;
      if (c.gunT <= 0 && clear && d < 30 && !p.actor.dead) { c.gunT = 0.9 + sim.rng.next() * 1.6; const f = { x: v.pos.x + Math.cos(v.yaw) * 1.1, y: v.pos.y + 0.8, z: v.pos.z - Math.sin(v.yaw) * 1.1 }, dx = p.pos.x - f.x, dy = p.pos.y + 1 - f.y, dz = p.pos.z - f.z, l = Math.hypot(dx, dy, dz); sim.combat.fire(c.v.gunner ??= new Actor('rival', sim.look('rival'), f.x, f.y, f.z), f, { x: dx / l, y: dy / l, z: dz / l }, 'pistol', 0.05, 0.3 * sim.difficulty); }
      if (d > 250) { v.stalled = true; }
    }
  }

  private idleMarkers(): void {
    const m = this.storyNext(), M: Marker[] = [];
    if (m && !this.failed) { const c = CONTACTS.find((q) => q.id === m.contact)!; M.push({ x: c.x, z: c.z, kind: 'contact', label: `${c.name}: ${m.name}` }); }
    this.markers = M;
  }

  // ---- Repeatable activities: generated as ordinary mission graphs. ----
  courierRun(): MissionDef {
    const sim = this.sim, r = sim.rng, A = sim.world.anchors, p = sim.player.pos, near = [...A].sort((a, b) => dist2(a.x, a.z, p.x, p.z) - dist2(b.x, b.z, p.x, p.z)), a = near[r.int(1, 6)]!;
    const far = A.filter((q) => { const d = dist2(q.x, q.z, a.x, a.z); return d > 220 && d < 620; }), b = r.pick(far.length ? far : A.filter((q) => q !== a)), mod = r.pick(['fragile', 'urgent', 'quiet'] as const), len = sim.world.roads.route(a, b).length;
    const lim = Math.round(18 + len / 8.5), reward = Math.round((90 + len * 0.28) * (mod === 'urgent' ? 1.35 : 1.2) / 5) * 5, hint = { fragile: 'Fragile: every knock costs you.', urgent: `Urgent: ${lim} seconds once collected.`, quiet: 'Quiet: no warden attention at all.' }[mod];
    return { id: `courier-${++this.seedN}`, version: 1, name: `Courier run: ${mod}`, brief: `${a.name} to ${b.name}. ${hint}`, kind: 'activity', trust: 0, reward, par: lim * 1.4, start: 'a', fragile: mod === 'fragile', quiet: mod === 'quiet', optional: [{ id: 'civ', label: 'Clean run', test: { kind: 'civ' } }], nodes: { a: { t: 'goto', at: a, r: 5, text: `Collect from ${a.name}`, stop: true, next: 'b' }, b: { t: 'goto', at: b, r: 5, text: `Deliver to ${b.name}`, stop: true, next: 'end', ...(mod === 'urgent' ? { limit: lim, why: 'The parcel arrived in spirit only.' } : {}) }, end: { t: 'end' } } };
  }
  circuit(): MissionDef {
    const g = this.sim.world.roads, P = (id: string): P2 => { const n = g.node(id); return { x: n.x, z: n.z }; };
    return { id: 'circuit', version: 1, name: 'Street circuit', brief: 'Three laps of Glassline through live traffic. Resets cost five seconds.', kind: 'activity', trust: 0, reward: 420, par: 260, start: 'go', medal: true, optional: [{ id: 'civ', label: 'Clean run', test: { kind: 'civ' } }, { id: 'time', label: 'Under 3:30 total', test: { kind: 'time', max: 210 } }], nodes: { go: { t: 'goto', at: P('c3r3'), r: 14, text: 'Go to the start line, Halyard Cross', next: 'race' }, race: { t: 'gates', laps: 3, text: 'Follow the gates', pts: [P('c4r3'), P('c5r3'), P('c6r3'), P('c7r3'), P('c7r4'), P('c7r5'), P('c7r6'), P('c6r6'), P('c5r6'), P('c4r6'), P('c3r6'), P('c3r5'), P('c3r4'), P('c3r3')], next: 'end' }, end: { t: 'end' } } };
  }
  recovery(): MissionDef {
    const sim = this.sim, r = sim.rng, S = sim.world.roads.parking.filter((q) => { const d = dist2(q.x, q.z, 303, -331), e = dist2(q.x, q.z, sim.player.pos.x, sim.player.pos.z); return d > 260 && e > 80 && e < 520; }), s = r.pick(S.length ? S : sim.world.roads.parking), model = r.pick(['tansy', 'marlowe', 'quillon', 'brigand'] as const);
    return { id: `recovery-${++this.seedN}`, version: 1, name: 'Recovery call', brief: 'A stolen car has been dumped somewhere in the marked area. Bring it back with the panels on.', kind: 'activity', trust: 0, reward: 380, par: 300, start: 'spawn', cargoCar: 'lost', cargoMin: 5, optional: [{ id: 'cargo', label: 'Returned above 80%', test: { kind: 'cargo', min: 80 } }, { id: 'civ', label: 'Clean run', test: { kind: 'civ' } }], nodes: { spawn: { t: 'car', id: 'lost', model, paint: r.pick([0xd9a441, 0x7b2d26, 0x2f5d62]), at: { x: s.x, z: s.z }, yaw: s.yaw, next: 'find' }, find: { t: 'search', at: { x: clamp(s.x + r.range(-40, 40), -400, 400), z: clamp(s.z + r.range(-40, 40), -380, 400) }, r: 75, car: 'lost', text: 'Search the marked area for the stolen car', next: 'take' }, take: { t: 'enter', car: 'lost', text: 'Get in the stolen car', next: 'back' }, back: { t: 'goto', at: { x: 303, z: -331 }, r: 10, car: 'lost', stop: true, text: 'Return it to Oyelaran Motor Works', next: 'end' }, end: { t: 'end' } } };
  }
}
