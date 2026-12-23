import { DEFS, def, faction, type EntityDef, type FactionId } from '../faction-data';
import type { Command } from '../network-protocol/commands';
import { NavGrid } from '../navigation/navgrid';
import { buildGlassRavine, F_CHASM, F_NOBUILD, MAP, NODE_SIZE, type MapDef } from '../world/glassRavine';
import { VisionGrid } from '../world/visibility';
import { applyCommand } from './commands';
import { stepProjectiles, stepWeapons, stepZones } from './combat';
import { clamp, dist, quant, Rng } from './dmath';
import { stepEconomy } from './economy';
import { stepMovement } from './movement';
import { think } from './orders';
import { Perception } from './perception';
import { stepProduction } from './production';
import {
  Entities, K_NODE, K_NONE, K_SPIKE, K_STRUCT, K_UNIT, MAX_ENT, newPlayer, SUPPLY_MAX, T_BARRIER, T_ORE, T_POD, T_PYLON, T_VENT, TICK_RATE, ticks,
  type PlayerState, type Projectile, type SimEvent, type Zone,
} from './state';

export interface SimOptions {
  seed: number;
  factions: [FactionId, FactionId];
  scenario: 'skirmish' | 'tutorial' | 'sandbox' | 'bench';
  /** benchmark: number of active units to place */
  units?: number;
}

export const ENDGAME_TICK = 18 * 60 * TICK_RATE;
export const PULSE_PERIOD = 90 * TICK_RATE;
export const PULSE_LENGTH = 4 * TICK_RATE;
const HASH_CELL = 4;
const HN = MAP / HASH_CELL;

/** The authoritative match state. Advances only through step(), 20 times per simulated second. */
export class Sim {
  readonly map: MapDef;
  readonly nav: NavGrid;
  readonly vision: VisionGrid;
  readonly e = new Entities();
  readonly players: [PlayerState, PlayerState];
  readonly perception: [Perception, Perception];
  readonly rng: Rng;
  tick = 0;
  projectiles: Projectile[] = [];
  zones: Zone[] = [];
  events: SimEvent[] = [];
  winner = -1;
  over = false;
  private nextId = 1;
  private hashHead = new Int32Array(HN * HN).fill(-1);
  private hashNext = new Int32Array(MAX_ENT).fill(-1);

  constructor(readonly opts: SimOptions) {
    this.map = buildGlassRavine();
    this.nav = new NavGrid(this.map);
    this.vision = new VisionGrid(this.map);
    this.rng = new Rng(opts.seed);
    this.players = [newPlayer(opts.factions[0]), newPlayer(opts.factions[1])];
    this.perception = [new Perception(this, 0), new Perception(this, 1)];
    this.setup();
    this.rebuildHash();
    this.recountSupply();
    this.updateVision();
  }

  // ── setup ──────────────────────────────────────────────────────────────

  private setup(): void {
    for (const m of this.map.entities) {
      const type = { ore: T_ORE, vent: T_VENT, pylon: T_PYLON, pod: T_POD, barrier: T_BARRIER }[m.kind];
      const e = this.alloc(K_NODE, type, -1, m.x, m.z);
      this.e.size[e] = NODE_SIZE[m.kind];
      this.e.radius[e] = NODE_SIZE[m.kind] / 2;
      this.e.amount[e] = m.amount;
      this.e.maxHp[e] = this.e.hp[e] = m.kind === 'barrier' ? 500 : 1;
      this.e.captureBy[e] = -1;
      if (m.kind !== 'pod') this.occupy(e, true);
    }
    if (this.opts.scenario === 'bench') { this.setupBench(); return; }
    for (let p = 0; p < 2; p++) {
      const f = faction(this.players[p].faction);
      const s = this.map.starts[p];
      if (this.opts.scenario === 'tutorial' && p === 1) { this.setupOutpost(f.id); continue; }
      const hq = this.spawnStructure(def(f.hq), p, s.x, s.z, true);
      const dir = p === 0 ? 1 : -1;
      const nodes = this.oreNear(s.x, s.z, 16);
      for (let i = 0; i < 6; i++) {
        const w = this.spawnUnit(def(f.worker), p, s.x + dir * (-5 + (i % 3) * 1.3), s.z + dir * (4.8 + Math.floor(i / 3) * 1.3) * (p === 0 ? 1 : 1));
        if (this.opts.scenario !== 'tutorial' && nodes.length) this.e.orders[w] = [this.order('gather', this.e.x[nodes[i % nodes.length]], this.e.z[nodes[i % nodes.length]], this.e.id(nodes[i % nodes.length]))];
      }
      this.spawnUnit(def(f.scout), p, s.x + dir * 6, s.z - dir * 5);
      void hq;
    }
    if (this.opts.scenario === 'tutorial') { this.players[0].ore = 250; this.players[0].flux = 0; }
    if (this.opts.scenario === 'sandbox') for (const p of this.players) { p.ore = 5000; p.flux = 3000; }
  }

  /** Tutorial opponent: a small, dormant forward post that can be beaten with a handful of units. */
  private setupOutpost(f: FactionId): void {
    const F = faction(f);
    const hq = this.spawnStructure(def(F.hq), 1, 88.5, 80.5, true);
    this.e.maxHp[hq] = this.e.hp[hq] = 500;
    this.spawnStructure(def(F.supply), 1, 86.5, 73.5, true);
    const guard = f === 'chorus' ? 'thornling' : 'bulwark';
    for (const [x, z] of [[84, 86], [87, 86.5], [90, 86]]) this.spawnUnit(def(guard), 1, x, z);
  }

  private setupBench(): void {
    const n = this.opts.units ?? 220;
    const rosters = [0, 1].map((p) => DEFS.filter((d) => d.faction === this.players[p].faction && d.kind === 'unit' && !d.worker && d.weapon));
    for (let p = 0; p < 2; p++) {
      const s = this.map.starts[p];
      this.spawnStructure(def(faction(this.players[p].faction).hq), p, s.x, s.z, true);
      this.players[p].ore = 9999;
      const side = p === 0 ? -1 : 1;
      for (let i = 0; i < n / 2; i++) {
        const col = i % 14;
        const row = Math.floor(i / 14);
        const u = 24 + row * 2.4;
        const s2 = (col - 6.5) * 2.4;
        const x = 80 + side * u * 0.7071 + s2 * 0.7071;
        const z = 80 - side * u * 0.7071 + s2 * 0.7071;
        const slot = this.spawnUnit(rosters[p][i % rosters[p].length], p, x, z);
        this.e.orders[slot] = [this.order('amove', 80 - side * 14, 80 + side * 14)];
      }
    }
  }

  order(k: import('./state').OrderKind, x: number, z: number, t = 0): import('./state').Order {
    return { k, x, z, t, gx: x, gz: z, cap: 0, a: 0, ox: 0, oz: 0, f: 0 };
  }

  // ── entity lifecycle ───────────────────────────────────────────────────

  alloc(kind: number, type: number, owner: number, x: number, z: number): number {
    const E = this.e;
    let s = 0;
    while (s < MAX_ENT && E.kind[s] !== K_NONE) s++;
    if (s >= MAX_ENT) throw new Error('entity limit reached');
    E.gen[s]++;
    E.kind[s] = kind;
    E.type[s] = type;
    E.owner[s] = owner;
    E.x[s] = x;
    E.z[s] = z;
    for (const a of [E.radius, E.facing, E.aim, E.speed, E.hp, E.maxHp, E.shield, E.energy, E.dirX, E.dirZ, E.slowTo, E.capSpd, E.wpX, E.wpZ, E.wpKey, E.anchorX, E.anchorZ, E.amount, E.progress]) a[s] = 0;
    for (const a of [E.size, E.want, E.wpOk, E.stall, E.ghost, E.target, E.wind, E.cd, E.deploy, E.mode, E.slowUntil, E.silencedUntil, E.revealedUntil, E.hurtBy, E.weld, E.frenzy, E.helping, E.cargo, E.cargoKind, E.work, E.busy, E.link, E.builders, E.expires, E.capture, E.captureBy]) a[s] = 0;
    E.abilityCd[s * 2] = E.abilityCd[s * 2 + 1] = 0;
    E.hurtAt[s] = E.foughtAt[s] = -9999;
    E.born[s] = this.tick;
    E.orders[s] = [];
    E.prod[s] = [];
    E.rally[s] = null;
    if (s >= E.high) E.high = s + 1;
    return s;
  }

  spawnUnit(d: EntityDef, owner: number, x: number, z: number): number {
    const E = this.e;
    const e = this.alloc(K_UNIT, d.idx, owner, x, z);
    E.radius[e] = d.radius;
    E.hp[e] = E.maxHp[e] = d.hp;
    E.shield[e] = d.shield;
    E.energy[e] = d.energy ? 60 : 0;
    E.facing[e] = E.aim[e] = owner === 0 ? 2.4 : -0.75;
    E.anchorX[e] = x;
    E.anchorZ[e] = z;
    return e;
  }

  spawnStructure(d: EntityDef, owner: number, x: number, z: number, complete: boolean, facing = 0): number {
    const E = this.e;
    const e = this.alloc(K_STRUCT, d.idx, owner, x, z);
    E.size[e] = d.size;
    E.radius[e] = d.radius;
    E.maxHp[e] = d.hp;
    E.hp[e] = complete ? d.hp : d.hp * 0.1;
    E.progress[e] = complete ? 1 : 0;
    E.facing[e] = E.aim[e] = facing;
    E.anchorX[e] = x;
    E.anchorZ[e] = z;
    this.occupy(e, true);
    return e;
  }

  occupy(e: number, on: boolean): void {
    const s = this.e.size[e];
    this.nav.setFootprint(Math.round(this.e.x[e] - s / 2), Math.round(this.e.z[e] - s / 2), s, on ? e + 1 : 0);
  }

  /** Removes an entity. `killed` distinguishes combat losses from consumption or cancellation. */
  remove(e: number, killed: boolean): void {
    const E = this.e;
    const kind = E.kind[e];
    const o = E.owner[e];
    if (killed) {
      this.emit({ k: 'death', x: E.x[e], z: E.z[e], p: -1, id: E.id(e), type: E.type[e], owner: o, n: E.facing[e] });
      if (o >= 0 && kind !== K_SPIKE) {
        const st = this.players[o].stats;
        if (kind === K_UNIT) st.unitsLost++; else st.structuresLost++;
        this.players[1 - o].stats.kills++;
        if (kind === K_STRUCT) {
          this.mark(o, 'lost', E.def(e).id);
          this.mark(1 - o, 'razed', E.def(e).id);
        }
      }
    }
    if (kind === K_STRUCT || (kind === K_NODE && E.type[e] !== T_POD)) this.occupy(e, false);
    if (kind === K_STRUCT && E.link[e]) {
      const v = E.slot(E.link[e]);
      if (v >= 0) { E.link[v] = 0; this.occupy(v, true); }
    }
    E.kind[e] = K_NONE;
    E.orders[e] = [];
    E.prod[e] = [];
  }

  emit(ev: SimEvent): void {
    this.events.push(ev);
  }

  /** Private notification for one player, rate limited by key. */
  alert(p: number, k: string, x: number, z: number, cooldownS: number, s?: string): void {
    const P = this.players[p];
    if (P.lastAlert[k] !== undefined && this.tick - P.lastAlert[k] < ticks(cooldownS)) return;
    P.lastAlert[k] = this.tick;
    this.emit({ k: `alert.${k}`, x, z, p, s });
  }

  mark(p: number, k: string, id: string): void {
    this.players[p].timeline.push({ t: this.tick, k, id });
  }

  // ── queries ────────────────────────────────────────────────────────────

  /** Edge-to-edge distance; boxes for structures and nodes, circles for units. */
  gap(a: number, b: number): number {
    const E = this.e;
    return this.gapTo(E.x[a], E.z[a], b) - E.radius[a];
  }
  gapTo(x: number, z: number, b: number): number {
    const E = this.e;
    if (E.size[b] > 0) {
      const h = E.size[b] / 2;
      const dx = Math.max(Math.abs(x - E.x[b]) - h, 0);
      const dz = Math.max(Math.abs(z - E.z[b]) - h, 0);
      return Math.sqrt(dx * dx + dz * dz);
    }
    return dist(x, z, E.x[b], E.z[b]) - E.radius[b];
  }

  rebuildHash(): void {
    const E = this.e;
    this.hashHead.fill(-1);
    for (let e = E.high - 1; e >= 0; e--) {
      if (E.kind[e] === K_NONE) continue;
      const h = clamp(Math.floor(E.z[e] / HASH_CELL), 0, HN - 1) * HN + clamp(Math.floor(E.x[e] / HASH_CELL), 0, HN - 1);
      this.hashNext[e] = this.hashHead[h];
      this.hashHead[h] = e;
    }
  }

  /** Collects slots whose center lies within r of (x,z), in deterministic order. */
  near(x: number, z: number, r: number, out: number[]): number[] {
    out.length = 0;
    const E = this.e;
    const i0 = clamp(Math.floor((x - r) / HASH_CELL), 0, HN - 1);
    const i1 = clamp(Math.floor((x + r) / HASH_CELL), 0, HN - 1);
    const j0 = clamp(Math.floor((z - r) / HASH_CELL), 0, HN - 1);
    const j1 = clamp(Math.floor((z + r) / HASH_CELL), 0, HN - 1);
    const r2 = r * r;
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
      for (let e = this.hashHead[j * HN + i]; e >= 0; e = this.hashNext[e]) {
        if (E.kind[e] === K_NONE) continue;
        const dx = E.x[e] - x;
        const dz = E.z[e] - z;
        if (dx * dx + dz * dz <= r2) out.push(e);
      }
    }
    return out;
  }

  oreNear(x: number, z: number, r: number): number[] {
    const E = this.e;
    const out: number[] = [];
    for (let e = 0; e < E.high; e++) if (E.kind[e] === K_NODE && E.type[e] === T_ORE && dist(x, z, E.x[e], E.z[e]) < r) out.push(e);
    return out;
  }

  levelAt(x: number, z: number): number {
    const i = clamp(Math.floor(x), 0, MAP - 1);
    const j = clamp(Math.floor(z), 0, MAP - 1);
    const k = j * MAP + i;
    return this.map.flags[k] & F_CHASM ? 1 : this.map.level[k];
  }

  /** Whether player p currently perceives entity e. The only visibility test in the game. */
  sees(p: number, e: number): boolean {
    const E = this.e;
    if (E.owner[e] === p) return true;
    if (E.kind[e] === K_SPIKE) return this.spikeDetected(p, e);
    if (E.revealedUntil[e] > this.tick && E.kind[e] === K_UNIT) return true;
    if (E.size[e] >= 3) {
      const h = E.size[e] / 2 - 0.5;
      const x = E.x[e];
      const z = E.z[e];
      return this.vision.visible(p, x, z) || this.vision.visible(p, x - h, z - h) || this.vision.visible(p, x + h, z - h) || this.vision.visible(p, x - h, z + h) || this.vision.visible(p, x + h, z + h);
    }
    return this.vision.visible(p, E.x[e], E.z[e]);
  }

  private spikeDetected(p: number, s: number): boolean {
    const E = this.e;
    for (let e = 0; e < E.high; e++) {
      if (E.kind[e] === K_UNIT && E.owner[e] === p && E.def(e).id === 'glimmerwing' && dist(E.x[e], E.z[e], E.x[s], E.z[s]) < 9) return true;
    }
    return false;
  }

  hasReq(p: number, id: string): boolean {
    if (this.players[p].techs.includes(id)) return true;
    const E = this.e;
    for (let e = 0; e < E.high; e++) if (E.kind[e] === K_STRUCT && E.owner[e] === p && E.progress[e] >= 1 && E.def(e).id === id) return true;
    return false;
  }

  inField(p: number, x: number, z: number): boolean {
    const E = this.e;
    for (let e = 0; e < E.high; e++) {
      if (E.kind[e] === K_STRUCT && E.owner[e] === p && E.progress[e] >= 1) {
        const f = E.def(e).field;
        if (f > 0 && dist(E.x[e], E.z[e], x, z) <= f) return true;
      }
    }
    return false;
  }

  /** '' when placement is legal, otherwise a reason code the UI can explain. */
  placement(p: number, d: EntityDef, x: number, z: number): '' | 'blocked' | 'slope' | 'field' | 'vent' | 'close' | 'unexplored' | 'units' {
    const E = this.e;
    const s = d.size;
    // Vent locations are public map knowledge, so taps do not need explored ground.
    if (d.tap) {
      const v = this.ventAt(x, z);
      return v >= 0 && !E.link[v] ? '' : 'vent';
    }
    if (!this.vision.isExplored(p, x, z)) return 'unexplored';
    const i0 = Math.round(x - s / 2);
    const j0 = Math.round(z - s / 2);
    const base = this.map.level[clamp(j0, 0, MAP - 1) * MAP + clamp(i0, 0, MAP - 1)];
    for (let j = j0; j < j0 + s; j++) for (let i = i0; i < i0 + s; i++) {
      if (this.nav.blockedCell(i, j)) return 'blocked';
      const k = j * MAP + i;
      if (this.map.flags[k] & F_NOBUILD || Math.abs(this.map.level[k] - base) > 0.05) return 'slope';
    }
    if (d.dropoff) {
      for (let e = 0; e < E.high; e++) if (E.kind[e] === K_NODE && (E.type[e] === T_ORE || E.type[e] === T_VENT) && Math.max(Math.abs(E.x[e] - x), Math.abs(E.z[e] - z)) < 6.4) return 'close';
    } else if (d.id !== 'gridpylon' && !this.inField(p, x, z)) return 'field';
    const h = s / 2 + 0.3;
    for (let e = 0; e < E.high; e++) {
      if (E.kind[e] === K_UNIT && E.owner[e] !== p && !E.def(e).hover && Math.abs(E.x[e] - x) < h && Math.abs(E.z[e] - z) < h) return 'units';
    }
    return '';
  }

  ventAt(x: number, z: number): number {
    const E = this.e;
    for (let e = 0; e < E.high; e++) if (E.kind[e] === K_NODE && E.type[e] === T_VENT && Math.abs(E.x[e] - x) < 1.6 && Math.abs(E.z[e] - z) < 1.6) return e;
    return -1;
  }

  /** Structures sit on whole cells: odd sizes center on a cell, even sizes on a corner. */
  static snap(v: number, size: number): number {
    return size % 2 ? Math.floor(v) + 0.5 : Math.round(v);
  }

  armyValue(p: number): number {
    const E = this.e;
    let v = 0;
    for (let e = 0; e < E.high; e++) if (E.kind[e] === K_UNIT && E.owner[e] === p) v += E.def(e).value;
    return v;
  }

  recountSupply(): void {
    const E = this.e;
    const used = [0, 0];
    const cap = [0, 0];
    for (let e = 0; e < E.high; e++) {
      const o = E.owner[e];
      if (E.kind[e] === K_UNIT) used[o] += E.def(e).supply;
      else if (E.kind[e] === K_STRUCT) {
        if (E.progress[e] >= 1) cap[o] += E.def(e).supplyGiven;
        const it = E.prod[e][0];
        if (it && !it.tech && !it.paused && it.progress > 0) used[o] += def(it.id).supply;
      }
    }
    for (let p = 0; p < 2; p++) {
      const P = this.players[p];
      P.supplyUsed = used[p];
      P.supplyCap = Math.min(SUPPLY_MAX, cap[p]);
      if (used[p] > P.stats.peakSupply) P.stats.peakSupply = used[p];
    }
  }

  // ── main loop ──────────────────────────────────────────────────────────

  step(commands: readonly Command[]): void {
    if (this.over) { this.events = []; return; }
    this.events = [];
    this.tick++;
    this.nav.beginTick(this.tick, 8);
    for (const c of commands) applyCommand(this, c);
    this.recountSupply();
    stepProduction(this);
    const E = this.e;
    for (let e = 0; e < E.high; e++) if (E.kind[e] === K_UNIT || E.kind[e] === K_STRUCT) think(this, e);
    stepMovement(this);
    this.rebuildHash();
    stepWeapons(this);
    stepProjectiles(this);
    stepZones(this);
    stepEconomy(this);
    this.reap();
    if (this.tick % 4 === 0) this.updateVision();
    this.endgame();
    if (this.tick % 200 === 0) this.sample();
    this.checkVictory();
  }

  private reap(): void {
    const E = this.e;
    for (let e = 0; e < E.high; e++) {
      if (E.kind[e] === K_NONE) continue;
      if ((E.expires[e] && this.tick >= E.expires[e])) this.remove(e, false);
      else if (E.hp[e] <= 0) this.remove(e, true);
      else { E.x[e] = quant(E.x[e]); E.z[e] = quant(E.z[e]); E.hp[e] = quant(E.hp[e]); }
    }
    while (E.high > 0 && E.kind[E.high - 1] === K_NONE) E.high--;
  }

  get pulseActive(): boolean {
    return this.tick >= ENDGAME_TICK && (this.tick - ENDGAME_TICK) % PULSE_PERIOD < PULSE_LENGTH;
  }

  updateVision(): void {
    const E = this.e;
    const V = this.vision;
    V.clearNow();
    if (this.pulseActive) { V.revealAll(0); V.revealAll(1); }
    for (let e = 0; e < E.high; e++) {
      const k = E.kind[e];
      if (k === K_NONE) continue;
      if (k === K_NODE) {
        if (E.type[e] === T_PYLON && E.captureBy[e] >= 0) V.reveal(E.captureBy[e], E.x[e], E.z[e], 21, 2.2);
        continue;
      }
      let r: number;
      let eye = this.levelAt(E.x[e], E.z[e]);
      if (k === K_SPIKE) r = 10;
      else {
        const d = E.def(e);
        r = d.sight;
        if (d.hover) eye += 1.6;
        if (eye >= 1.9 && k === K_UNIT) r += 2;
        if (k === K_STRUCT && E.progress[e] < 1) r = 5;
      }
      V.reveal(E.owner[e], E.x[e], E.z[e], r, eye);
    }
    this.perception[0].update();
    this.perception[1].update();
  }

  private endgame(): void {
    if (this.tick === ENDGAME_TICK) for (const p of [0, 1]) this.emit({ k: 'alert.endgame', x: 80, z: 80, p });
    if (this.tick >= ENDGAME_TICK && (this.tick - ENDGAME_TICK) % PULSE_PERIOD === 0) {
      this.emit({ k: 'pulse', x: 80, z: 80, p: 0 });
      this.emit({ k: 'pulse', x: 80, z: 80, p: 1 });
    }
    // Seepage: 2 ore/s for both sides once seams start running dry, so nobody is ever unable to act again.
    if (this.tick >= ENDGAME_TICK && this.tick % 200 === 0) for (const P of this.players) P.ore += 20;
  }

  sample(): void {
    const E = this.e;
    for (let p = 0; p < 2; p++) {
      const P = this.players[p];
      let workers = 0;
      for (let e = 0; e < E.high; e++) if (E.kind[e] === K_UNIT && E.owner[e] === p && E.def(e).worker) workers++;
      P.series.push({ t: this.tick, army: this.armyValue(p), ore: Math.round(P.stats.oreMined + P.stats.fluxMined), supply: P.supplyUsed, workers });
    }
  }

  private checkVictory(): void {
    if (this.opts.scenario === 'sandbox' || this.opts.scenario === 'bench') return;
    const E = this.e;
    const alive = [false, false];
    for (let e = 0; e < E.high; e++) if (E.kind[e] === K_STRUCT && E.def(e).dropoff && E.progress[e] >= 1) alive[E.owner[e]] = true;
    for (let p = 0; p < 2; p++) if (!alive[p]) this.players[p].lost = true;
    if (this.players[0].lost || this.players[1].lost) {
      // Simultaneous loss goes to whoever still fields the larger army; ties go to player 0.
      this.winner = this.players[0].lost && this.players[1].lost ? (this.armyValue(1) > this.armyValue(0) ? 1 : 0) : this.players[0].lost ? 1 : 0;
      this.over = true;
      this.sample();
      this.emit({ k: 'over', x: 80, z: 80, p: 0, n: this.winner });
      this.emit({ k: 'over', x: 80, z: 80, p: 1, n: this.winner });
    }
  }

  /** FNV-1a over quantized gameplay state. Equal hashes mean equal matches. */
  hash(): number {
    let h = 0x811c9dc5;
    const mix = (v: number) => {
      h ^= v | 0;
      h = Math.imul(h, 0x01000193);
      h ^= h >>> 15;
    };
    const E = this.e;
    mix(this.tick);
    mix(this.rng.state);
    for (const p of this.players) { mix(p.ore * 16); mix(p.flux * 16); mix(p.supplyUsed); mix(p.supplyCap); mix(p.attack * 8 + p.armor); mix(p.techs.length); }
    for (let e = 0; e < E.high; e++) {
      if (E.kind[e] === K_NONE) continue;
      mix(e); mix(E.gen[e]); mix(E.type[e]); mix(E.owner[e]);
      mix(E.x[e] * 1024); mix(E.z[e] * 1024); mix(E.facing[e] * 1024); mix(E.hp[e] * 64);
      mix(E.cd[e]); mix(E.wind[e]); mix(E.target[e]); mix(E.cargo[e]); mix(E.amount[e]); mix(E.progress[e] * 4096); mix(E.orders[e].length);
    }
    mix(this.projectiles.length);
    for (const q of this.projectiles) { mix(q.x * 1024); mix(q.z * 1024); mix(q.target); }
    mix(this.zones.length);
    return h >>> 0;
  }

  newId(): number {
    return this.nextId++;
  }
}
