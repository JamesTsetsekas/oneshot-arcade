import { def, faction, tech, type EntityDef, type FactionDef } from '../faction-data';
import type { CommandInput } from '../network-protocol/commands';
import { dcos, dist, dsin, Rng } from '../simulation-core/dmath';
import { Sim } from '../simulation-core/sim';
import { T_ORE, T_VENT } from '../simulation-core/state';
import type { BaseSite } from '../world/glassRavine';
import { AiView, type OwnStructure, type OwnUnit, type Sighting } from './view';

export type Difficulty = 'easy' | 'normal' | 'hard';
export type Strategy = 'Opening' | 'Establish Economy' | 'Scout' | 'Defend Threat' | 'Harass' | 'Expand' | 'Tech' | 'Assemble' | 'Attack' | 'Recover' | 'Final Push';

interface Tuning {
  macro: number; army: number; workerCap: number; bases: number; bayCap: number;
  /** seconds before the first expansion / tech structure is considered */
  expandAt: number; techAt: number; attackAt: number; attackValue: number;
  retreat: number; kite: boolean; harass: boolean; abilities: boolean; upgrades: number; queue: number; rescout: number;
  /** army value it is willing to field: a base plus growth per second. Keeps Easy waves as small as the menu promises. */
  ceiling: [number, number];
}

/** Difficulty changes decision cadence, ambition and control. Never resources or vision. */
const TUNING: Record<Difficulty, Tuning> = {
  easy: { macro: 50, army: 24, workerCap: 20, bases: 2, bayCap: 2, expandAt: 420, techAt: 330, attackAt: 480, attackValue: 750, retreat: 0.35, kite: false, harass: false, abilities: false, upgrades: 1, queue: 1, rescout: 9999, ceiling: [300, 1.3] },
  normal: { macro: 34, army: 14, workerCap: 34, bases: 3, bayCap: 4, expandAt: 210, techAt: 170, attackAt: 390, attackValue: 1150, retreat: 0.7, kite: false, harass: false, abilities: true, upgrades: 4, queue: 1, rescout: 100, ceiling: [1e9, 0] },
  hard: { macro: 8, army: 5, workerCap: 46, bases: 4, bayCap: 8, expandAt: 130, techAt: 150, attackAt: 400, attackValue: 1900, retreat: 0.6, kite: true, harass: true, abilities: true, upgrades: 6, queue: 1, rescout: 60, ceiling: [1e9, 0] },
};

interface Memory { def: EntityDef; x: number; z: number; hp: number; seen: number }
interface Point { x: number; z: number }

/** Relative desire per unit, adjusted at runtime by what has actually been scouted. */
const BASE_MIX: Record<string, Record<string, number>> = {
  helix: { bulwark: 5, arclancer: 2.4, menderrig: 0.7, mortarcrawler: 1, aegisframe: 1.2 },
  chorus: { thornling: 3, sporecaster: 3.6, carapace: 2, bloomsage: 0.7, riftstag: 1, crownbeast: 1.2 },
};

export class Brain {
  readonly view: AiView;
  readonly tune: Tuning;
  readonly F: FactionDef;
  readonly memory = new Map<number, Memory>();
  strategy: Strategy = 'Opening';
  private readonly rng: Rng;
  private out: CommandInput[] = [];
  private lastOrder = new Map<number, { key: string; tick: number }>();
  private wave: 'none' | 'gather' | 'march' | 'retreat' = 'none';
  private waveSince = 0;
  private waves = 0;
  private lastRetreat = -9999;
  private scoutLeg = 0;
  private scoutLost = -1;
  private raiders = new Set<number>();
  private reservedOre = 0;
  private reservedFlux = 0;
  private pending: { type: string; tick: number; x: number; z: number }[] = [];
  private failedSites = new Map<string, number>();

  constructor(sim: Sim, readonly me: number, readonly difficulty: Difficulty, seed: number) {
    this.view = new AiView(sim, me);
    this.tune = { ...TUNING[difficulty] };
    this.F = faction(sim.players[me].faction);
    this.rng = new Rng(seed ^ (0x5bd1e995 * (me + 1)));
  }

  /** Called every tick; does work only on its own cadence. */
  update(): CommandInput[] {
    this.out = [];
    const t = this.view.tick;
    const macro = t % this.tune.macro === (this.me * 3) % this.tune.macro;
    const army = t % this.tune.army === (this.me * 2 + 1) % this.tune.army;
    if (!macro && !army) return this.out;
    const own = this.view.own();
    const seen = this.view.sightings();
    this.remember(seen);
    if (macro) this.runEconomy(own.units, own.structures, seen);
    if (army) this.runArmy(own.units, own.structures, seen);
    return this.out;
  }

  private get seconds(): number { return this.view.tick / 20; }

  private remember(seen: Sighting[]): void {
    const now = this.view.tick;
    const live = new Set(seen.map((s) => s.id));
    for (const s of seen) if (!s.structure) this.memory.set(s.id, { def: s.def, x: s.x, z: s.z, hp: s.hp / s.hpMax, seen: now });
    for (const [id, m] of this.memory) {
      if (live.has(id)) continue;
      // Forget faster when we look at the spot and find nothing.
      if (now - m.seen > 2400 || (now - m.seen > 60 && this.view.visible(m.x, m.z) && dist(m.x, m.z, m.x, m.z) === 0 && now - m.seen > 600)) this.memory.delete(id);
    }
  }

  /** Confidence-weighted estimate of the enemy army from memory only. */
  enemyEstimate(): number {
    let v = 0;
    for (const m of this.memory.values()) v += m.def.value * Math.max(0.15, 1 - (this.view.tick - m.seen) / 2400);
    return v;
  }

  // ── economy ────────────────────────────────────────────────────────────

  private runEconomy(units: OwnUnit[], structures: OwnStructure[], seen: Sighting[]): void {
    const { view, tune, F } = this;
    this.pending = this.pending.filter((q) => view.tick - q.tick < 500 && !structures.some((s) => s.def.id === q.type && dist(s.x, s.z, q.x, q.z) < 2));
    this.reservedOre = 0;
    this.reservedFlux = 0;
    const workers = units.filter((u) => u.def.worker);
    // Foundations are paid for on arrival, so keep that money aside while a builder is walking.
    if (!workers.some((w) => w.order === 'build')) this.pending = this.pending.filter((q) => view.tick - q.tick < 10);
    for (const q of this.pending) this.spend(def(q.type));
    const hqs = structures.filter((s) => s.def.dropoff);
    const doneHq = hqs.filter((s) => s.done);
    const known = view.known();
    const ore = known.filter((g) => g.type === T_ORE && g.amount > 0);
    const threat = seen.filter((s) => !s.structure && s.def.value > 15 && structures.some((b) => dist(b.x, b.z, s.x, s.z) < 16));

    this.assignWorkers(workers, structures, doneHq, ore, seen);

    const count = (id: string, done = false) => structures.filter((s) => s.def.id === id && (!done || s.done)).length + (done ? 0 : this.pending.filter((q) => q.type === id).length);
    const bays = structures.filter((s) => s.def.id === F.barracks && s.done);
    const nodesAt = (h: Point) => ore.filter((g) => dist(g.x, g.z, h.x, h.z) < 15).length;
    const taps = structures.filter((s) => s.def.tap && s.done).length;
    const ideal = Math.min(tune.workerCap, doneHq.reduce((t, h) => t + Math.min(16, nodesAt(h) * 2), 0) + taps * 3 + (hqs.length > doneHq.length ? 8 : 0));
    const queuedWorkers = doneHq.reduce((t, h) => t + h.prod.length, 0);
    const army = units.filter((u) => u.def.value > 15);
    const armyValue = army.reduce((t, u) => t + u.def.value, 0);

    // 1. supply, ahead of need
    const inFlight = structures.filter((s) => s.def.supplyGiven && !s.done).reduce((t, s) => t + s.def.supplyGiven, 0) + this.pending.filter((q) => q.type === F.supply).length * 10;
    const margin = 3 + bays.length * 3 + doneHq.length;
    if (view.cap + inFlight < 120 && view.cap + inFlight - view.used < margin && view.used > 9) this.construct(F.supply, workers, structures, true);

    // 2. workers
    if (workers.length + queuedWorkers < ideal) {
      for (const h of doneHq) if (h.prod.length < tune.queue && this.afford(def(F.worker))) { this.out.push({ k: 'train', ids: [h.id], a: F.worker }); this.spend(def(F.worker)); }
    }

    // 3. first production, extractor, tech
    if (count(F.barracks) === 0 && view.used >= 9) this.construct(F.barracks, workers, structures, true);
    // Stop adding extractors while Flux is already piling up.
    const wantTaps = view.flux > 350 ? 0 : !bays.length && count(F.barracks) === 0 ? 0 : Math.min(this.seconds < 200 ? 1 : 9, doneHq.length + (view.has(F.tech) ? 1 : 0) + (tune.bayCap > 3 && this.seconds > 420 ? 1 : 0));
    if (count(F.tap) < wantTaps && workers.length >= 9) this.constructTap(workers, hqs);
    if (bays.length && count(F.tech) === 0 && this.seconds > tune.techAt && army.length >= 2) this.construct(F.tech, workers, structures, true);

    // 4. expansion: when saturated, floating or simply on schedule, and nobody is attacking
    const saturated = workers.length >= ideal * 0.85;
    const building = hqs.some((h) => !h.done) || this.pending.some((q) => q.type === F.hq);
    if (!threat.length && !building && hqs.length < tune.bases && this.seconds > tune.expandAt + (hqs.length - 1) * 170 && (saturated || view.ore > 600) && armyValue > (this.difficulty === 'hard' ? 240 * (hqs.length - 1) + 80 : 160 * hqs.length)) this.expand(workers, hqs, ore);
    // Rebuild after losing an economy: always allowed.
    if (doneHq.length && !building && nodesAt(doneHq[0]) <= 2 && hqs.length === 1) this.expand(workers, hqs, ore);

    // 5. research
    const labs = structures.filter((s) => s.def.id === F.tech && s.done);
    const enemyLight = this.enemyShare('light');
    for (const lab of labs) {
      if (lab.prod.length) continue;
      const doctrines = this.F.id === 'helix' ? ['lattice', 'siege'] : ['crown', 'rift'];
      if (enemyLight > 0.7) doctrines.reverse();
      const list = [doctrines[0]];
      const p = this.F.id === 'helix' ? 'h' : 'c';
      for (let i = 1; i <= 3; i++) list.push(`${p}.atk${i}`, `${p}.arm${i}`);
      if (this.difficulty !== 'easy' && this.seconds > 540) list.splice(3, 0, doctrines[1]);
      const next = list.filter((t) => !view.techs.includes(t) && !structures.some((s) => s.prod.some((q) => q.id === t)))[0];
      if (next && view.techs.length < tune.upgrades + 2 && army.length >= 4) {
        const T = tech(next);
        if (view.ore - this.reservedOre >= T.ore && view.flux >= T.flux) { this.out.push({ k: 'train', ids: [lab.id], a: next }); this.spend(T); }
        else if (this.seconds > 300) { this.reservedFlux += T.flux * 0.6; }
      }
    }

    // 6. army production
    for (const b of bays) {
      if (b.prod.length >= tune.queue) continue;
      const scoutAlive = units.some((u) => u.def.id === F.scout);
      if (!scoutAlive && this.scoutLost >= 0 && this.seconds - this.scoutLost > tune.rescout && !b.prod.length && !bays.some((q) => q.prod.some((i) => i.id === F.scout))) {
        if (this.afford(def(F.scout))) { this.out.push({ k: 'train', ids: [b.id], a: F.scout }); this.spend(def(F.scout)); this.scoutLost = this.seconds; continue; }
      }
      const pick = this.chooseUnit(units, structures);
      if (pick && armyValue < tune.ceiling[0] + tune.ceiling[1] * this.seconds && this.afford(pick)) { this.out.push({ k: 'train', ids: [b.id], a: pick.id }); this.spend(pick); }
    }

    // 7. more production, defenses, spare money
    const wantBays = Math.min(tune.bayCap, 1 + (this.seconds > (this.difficulty === 'hard' ? 110 : 160) ? 1 : 0) + (doneHq.length - 1) * 2 + (view.ore > 700 ? 1 : 0));
    if (bays.length && count(F.barracks) < wantBays && view.ore > 200) this.construct(F.barracks, workers, structures, false);
    if (this.seconds > 270 && this.difficulty !== 'easy' && view.ore > 180) {
      for (const h of doneHq) {
        if (h === doneHq[0]) continue;
        const near = structures.filter((s) => s.def.id === F.turret && dist(s.x, s.z, h.x, h.z) < 16).length + this.pending.filter((q) => q.type === F.turret).length;
        if (near < (this.seconds > 480 ? 3 : 2)) { this.construct(F.turret, workers, structures, false, h); break; }
      }
    }

    // 8. upkeep
    if (F.builderStays) {
      const busy = new Map<number, number>();
      for (const w of workers) if (w.order === 'assist' || w.order === 'repair') busy.set(w.orderTarget, (busy.get(w.orderTarget) ?? 0) + 1);
      for (const s of structures) {
        const n = busy.get(s.id) ?? 0;
        const needs = !s.done ? 1 : s.hp < s.hpMax * 0.75 ? 2 : 0;
        if (n >= needs) continue;
        const w = this.nearestWorker(workers.filter((q) => q.order === 'gather' || q.order === ''), s);
        if (w && dist(w.x, w.z, s.x, s.z) < 40 && !threat.some((q) => dist(q.x, q.z, s.x, s.z) < 7)) this.out.push({ k: 'repair', ids: [w.id], t: s.id });
      }
    }

    if (this.strategy === 'Opening' && bays.length) this.strategy = 'Establish Economy';
  }

  private afford(d: { ore: number; flux: number }): boolean {
    return this.view.ore - this.reservedOre >= d.ore && (d.flux === 0 || this.view.flux - this.reservedFlux >= d.flux);
  }
  private spend(d: { ore: number; flux: number }): void {
    this.reservedOre += d.ore;
    this.reservedFlux += d.flux;
  }

  private nearestWorker(workers: OwnUnit[], p: Point): OwnUnit | undefined {
    let best: OwnUnit | undefined;
    let bd = Infinity;
    for (const w of workers) {
      const d = dist(w.x, w.z, p.x, p.z) + (w.cargo ? 4 : 0) + (w.order === 'gather' || w.order === '' ? 0 : 50);
      if (d < bd) { bd = d; best = w; }
    }
    return best;
  }

  private assignWorkers(workers: OwnUnit[], structures: OwnStructure[], hqs: OwnStructure[], ore: { id: number; x: number; z: number }[], seen: Sighting[]): void {
    if (!hqs.length) return;
    const danger = seen.filter((s) => !s.structure && s.def.value > 15);
    const isHot = (p: Point, r: number) => danger.some((s) => dist(s.x, s.z, p.x, p.z) < r);
    const load = new Map<number, number>();
    for (const w of workers) if (w.order === 'gather') load.set(w.orderTarget, (load.get(w.orderTarget) ?? 0) + 1);
    const bases = hqs.map((h) => {
      const nodes = ore.filter((g) => dist(g.x, g.z, h.x, h.z) < 15);
      return { h, nodes, has: nodes.reduce((t, n) => t + (load.get(n.id) ?? 0), 0), hot: isHot(h, 14) };
    });
    const place = (w: OwnUnit, avoidHot: boolean) => {
      let best: (typeof bases)[number] | undefined;
      let bs = Infinity;
      for (const b of bases) {
        if (!b.nodes.length || (avoidHot && b.hot)) continue;
        const s = b.has / (b.nodes.length * 2) * 40 + dist(w.x, w.z, b.h.x, b.h.z) * 0.35;
        if (s < bs) { bs = s; best = b; }
      }
      if (!best) return false;
      const n = [...best.nodes].sort((a, b) => (load.get(a.id) ?? 0) - (load.get(b.id) ?? 0) || a.id - b.id)[0];
      load.set(n.id, (load.get(n.id) ?? 0) + 1);
      best.has++;
      this.out.push({ k: 'gather', ids: [w.id], t: n.id });
      return true;
    };
    // Evacuate credible raids, but only the workers that are actually near them.
    for (const w of workers) {
      if (w.order !== 'gather' || this.difficulty === 'easy' || !isHot(w, 8) || w.hurtAgo > 60) continue;
      const safe = bases.find((b) => !b.hot);
      const flee = safe ? safe.h : hqs[0];
      const away = danger.reduce((m, s) => (dist(s.x, s.z, w.x, w.z) < dist(m.x, m.z, w.x, w.z) ? s : m), danger[0]);
      const l = Math.max(0.1, dist(away.x, away.z, w.x, w.z));
      const to = safe && dist(flee.x, flee.z, w.x, w.z) > 10 ? flee : { x: w.x + ((w.x - away.x) / l) * 12, z: w.z + ((w.z - away.z) / l) * 12 };
      this.out.push({ k: 'move', ids: [w.id], x: to.x, z: to.z });
    }
    for (const w of workers) if (w.order === '' && !isHot(w, 9)) place(w, true);
    // extractors
    const perTap = this.view.flux > 700 ? 0 : this.difficulty === 'easy' || this.view.flux > 400 ? 2 : 3;
    for (const s of structures) {
      if (!s.def.tap || !s.done || s.workers >= perTap || isHot(s, 9)) continue;
      const w = this.nearestWorker(workers.filter((q) => q.order === 'gather' && !structures.some((t) => t.id === q.orderTarget)), s);
      if (w && dist(w.x, w.z, s.x, s.z) < 40) this.out.push({ k: 'gather', ids: [w.id], t: s.id });
    }
    // rebalance one or two workers per pass from crowded to hungry bases
    const crowded = bases.filter((b) => b.has > b.nodes.length * 2 + 1).sort((a, b) => b.has - a.has)[0];
    const hungry = bases.filter((b) => b.nodes.length && !b.hot && b.has < b.nodes.length * 2 - 2).sort((a, b) => a.has - b.has)[0];
    if (crowded && hungry) {
      const movers = workers.filter((w) => w.order === 'gather' && !w.cargo && crowded.nodes.some((n) => n.id === w.orderTarget)).slice(0, 3);
      for (const w of movers) { const n = hungry.nodes[this.rng.int(hungry.nodes.length)]; this.out.push({ k: 'gather', ids: [w.id], t: n.id }); }
    }
  }

  private construct(id: string, workers: OwnUnit[], structures: OwnStructure[], urgent: boolean, at?: Point): void {
    const d = def(id);
    if (d.requires.some((r) => !this.view.has(r))) return;
    if (!this.afford(d)) { if (urgent) this.spend(d); return; }
    const spot = this.findSpot(d, structures, at);
    if (!spot) return;
    const w = this.nearestWorker(workers, spot);
    if (!w) return;
    const c = this.view.map.starts[1 - this.me];
    const f = Math.abs(spot.x - c.x) > Math.abs(spot.z - c.z) ? (c.x > spot.x ? 1.5708 : -1.5708) : c.z > spot.z ? 0 : 3.1416;
    this.out.push({ k: 'build', ids: [w.id], a: id, x: spot.x, z: spot.z, f });
    this.pending.push({ type: id, tick: this.view.tick, x: spot.x, z: spot.z });
    this.spend(d);
  }

  private constructTap(workers: OwnUnit[], hqs: OwnStructure[]): void {
    const d = def(this.F.tap);
    if (!this.afford(d)) return;
    const vents = this.view.known().filter((g) => g.type === T_VENT && hqs.some((h) => h.done && dist(h.x, h.z, g.x, g.z) < 16) && this.view.placement(d, g.x, g.z) === '' && !this.pending.some((q) => dist(q.x, q.z, g.x, g.z) < 2));
    const v = vents[0];
    const w = v && this.nearestWorker(workers, v);
    if (!v || !w) return;
    this.out.push({ k: 'build', ids: [w.id], a: d.id, x: v.x, z: v.z });
    this.pending.push({ type: d.id, tick: this.view.tick, x: v.x, z: v.z });
    this.spend(d);
  }

  private expand(workers: OwnUnit[], hqs: OwnStructure[], ore: { x: number; z: number }[]): void {
    const d = def(this.F.hq);
    const enemyStart = this.view.map.starts[1 - this.me];
    const enemies = this.view.known().filter((g) => g.owner === 1 - this.me);
    let best: BaseSite | undefined;
    let bs = Infinity;
    for (const b of this.view.map.bases) {
      if (hqs.some((h) => dist(h.x, h.z, b.x, b.z) < 12) || enemies.some((g) => dist(g.x, g.z, b.x, b.z) < 18)) continue;
      if (this.view.tick - (this.failedSites.get(b.name) ?? -9999) < 1800) continue;
      if (b.role === 'main' && b.side !== this.me) continue;
      const nodes = ore.filter((g) => dist(g.x, g.z, b.x, b.z) < 15).length;
      if (nodes < 4) continue;
      const s = Math.min(...hqs.map((h) => dist(h.x, h.z, b.x, b.z))) - dist(b.x, b.z, enemyStart.x, enemyStart.z) * 0.35 - nodes;
      if (s < bs) { bs = s; best = b; }
    }
    if (!best) return;
    this.strategy = 'Expand';
    if (!this.afford(d)) { this.spend(d); return; }
    const spot = this.siteNear(d, best);
    const w = spot && this.nearestWorker(workers, spot);
    if (!spot || !w) {
      // Usually unexplored: send a worker to look, and try another site if that keeps failing.
      const scout = this.nearestWorker(workers, best);
      if (scout) this.out.push({ k: 'move', ids: [scout.id], x: best.x, z: best.z });
      this.failedSites.set(best.name, this.view.tick - 1400);
      return;
    }
    this.out.push({ k: 'build', ids: [w.id], a: d.id, x: spot.x, z: spot.z });
    this.pending.push({ type: d.id, tick: this.view.tick, x: spot.x, z: spot.z });
    this.failedSites.set(best.name, this.view.tick - 1200);
    this.spend(d);
  }

  private siteNear(d: EntityDef, b: Point): Point | null {
    for (let r = 0; r <= 3; r++) for (let dz = -r; dz <= r; dz++) for (let dx = -r; dx <= r; dx++) {
      if (Math.max(Math.abs(dx), Math.abs(dz)) !== r) continue;
      if (this.view.placement(d, b.x + dx, b.z + dz) === '') return { x: b.x + dx, z: b.z + dz };
    }
    return null;
  }

  private findSpot(d: EntityDef, structures: OwnStructure[], at?: Point): Point | null {
    const anchors = structures.filter((s) => s.done && s.def.field > 0);
    if (!anchors.length) return null;
    const nodes = this.view.known().filter((g) => g.type === T_ORE || g.type === T_VENT);
    const center = { x: 80, z: 80 };
    let best: Point | null = null;
    let bs = Infinity;
    for (let i = 0; i < 46; i++) {
      const a = at ?? anchors[this.rng.int(anchors.length)];
      const ang = this.rng.range(0, 6.283);
      const r = this.rng.range(5.5, at ? 11 : d.field ? 15 : 12);
      const x = Sim.snap(a.x + dsin(ang) * r, d.size);
      const z = Sim.snap(a.z + dcos(ang) * r, d.size);
      if (nodes.some((g) => dist(g.x, g.z, x, z) < 4 + d.radius)) continue;
      if (this.view.placement(d, x, z) !== '' || !this.view.freeAround(x, z, d.radius + 1.6)) continue;
      const toCenter = dist(x, z, center.x, center.z);
      // Defenses go toward the enemy, supply spreads out, production stays compact.
      const s = d.weapon ? toCenter : d.field ? this.rng.range(0, 10) - Math.min(...anchors.map((q) => dist(q.x, q.z, x, z))) * 0.5 : r + this.rng.range(0, 3) - toCenter * 0.05;
      if (s < bs) { bs = s; best = { x, z }; }
    }
    return best;
  }

  private enemyShare(tag: string): number {
    let all = 0;
    let hit = 0;
    for (const m of this.memory.values()) { if (!m.def.value || m.def.worker) continue; all += m.def.value; if (m.def.tags.includes(tag as never)) hit += m.def.value; }
    return all > 200 ? hit / all : 0.5;
  }

  private chooseUnit(units: OwnUnit[], structures: OwnStructure[]): EntityDef | null {
    const mix = { ...BASE_MIX[this.F.id] };
    const light = this.enemyShare('light');
    const armored = this.enemyShare('armored');
    if (this.F.id === 'helix') { mix.bulwark *= 0.5 + light; mix.arclancer *= 0.4 + armored * 1.6; mix.mortarcrawler *= 0.7 + light * 0.6; }
    else { mix.thornling *= 1.3 - light * 0.5; mix.carapace *= 0.6 + light * 0.8; mix.sporecaster *= 0.7 + light * 0.5; }
    // Spend a Flux surplus on Flux-heavy units, and lean on ore units when it is scarce.
    const rich = Math.min(3, Math.max(0, this.view.flux - 120) / 160);
    for (const id of Object.keys(mix)) mix[id] *= 1 + rich * (def(id).flux / (def(id).ore + 1)) * 2;
    const have = new Map<string, number>();
    const add = (id: string) => have.set(id, (have.get(id) ?? 0) + def(id).value);
    for (const u of units) if (mix[u.def.id]) add(u.def.id);
    for (const s of structures) for (const q of s.prod) if (!q.tech && mix[q.id]) add(q.id);
    const total = [...have.values()].reduce((a, b) => a + b, 0) + 1;
    const sum = Object.values(mix).reduce((a, b) => a + b, 0);
    let best: EntityDef | null = null;
    let bs = -Infinity;
    for (const id of Object.keys(mix)) {
      const d = def(id);
      if (d.requires.some((r) => !this.view.has(r))) continue;
      if (d.flux && this.view.flux - this.reservedFlux < d.flux) continue;
      const s = mix[id] / sum - (have.get(id) ?? 0) / total;
      if (s > bs) { bs = s; best = d; }
    }
    return best;
  }

  // ── army ───────────────────────────────────────────────────────────────

  private order(ids: number[], k: 'amove' | 'move', x: number, z: number, tolerance = 5): void {
    const key = `${k}:${Math.round(x / tolerance)}:${Math.round(z / tolerance)}`;
    const fresh = ids.filter((id) => { const l = this.lastOrder.get(id); return !l || l.key !== key || this.view.tick - l.tick > 160; });
    if (!fresh.length) return;
    for (const id of fresh) this.lastOrder.set(id, { key, tick: this.view.tick });
    for (let i = 0; i < fresh.length; i += 60) this.out.push({ k, ids: fresh.slice(i, i + 60), x, z });
  }

  private rallyPoint(structures: OwnStructure[]): Point {
    const hqs = structures.filter((s) => s.def.dropoff);
    const nat = this.view.map.bases.find((b) => b.side === this.me && b.role === 'natural')!;
    const holdsNatural = hqs.some((h) => dist(h.x, h.z, nat.x, nat.z) < 10);
    const s = this.me === 0 ? 1 : -1;
    return holdsNatural || this.seconds > 200 ? { x: nat.x + s * 14, z: nat.z - s * 0 } : { x: nat.x + s * 11, z: nat.z + s * 10 };
  }

  private runArmy(units: OwnUnit[], structures: OwnStructure[], seen: Sighting[]): void {
    const { view, tune, F } = this;
    const alive = new Set(units.map((u) => u.id));
    for (const id of this.lastOrder.keys()) if (!alive.has(id)) this.lastOrder.delete(id);
    for (const id of this.raiders) if (!alive.has(id)) this.raiders.delete(id);
    const scouts = units.filter((u) => u.def.id === F.scout);
    const army = units.filter((u) => !u.def.worker && u.def.id !== F.scout && !this.raiders.has(u.id));
    this.runScouts(scouts, seen);
    const rally = this.rallyPoint(structures);
    const value = (list: { def: EntityDef; hp: number; hpMax: number }[]) => list.reduce((t, u) => t + u.def.value * (0.35 + 0.65 * (u.hp / u.hpMax)), 0);
    const mine = value(army);
    // Waiting only helps while there is something to wait for: once the seams run dry, commit.
    const desperate = this.seconds > 24 * 60 || (this.seconds > 18 * 60 && view.ore < 120 && !units.some((u) => u.def.worker && u.order === 'gather'));

    if (tune.abilities) this.useAbilities(army, seen);

    // Defense first.
    const threats = seen.filter((s) => !s.structure && structures.some((b) => dist(b.x, b.z, s.x, s.z) < 19));
    const armed = threats.filter((s) => s.def.value > 15 || s.def.worker);
    if (armed.length && this.wave !== 'march') {
      this.strategy = 'Defend Threat';
      const c = this.center(armed);
      const danger = value(armed);
      let team = army;
      if (danger < 130 && army.length > 4) team = [...army].sort((a, b) => dist(a.x, a.z, c.x, c.z) - dist(b.x, b.z, c.x, c.z)).slice(0, 4);
      if (desperate || mine > danger * 0.4 || danger < 200 || structures.filter((s) => s.def.dropoff).some((h) => dist(h.x, h.z, c.x, c.z) < 16)) this.order(team.map((u) => u.id), 'amove', c.x, c.z, 4);
      else this.order(army.map((u) => u.id), 'move', rally.x, rally.z);
      return;
    }

    this.runRaid(army, units);
    if (!army.length) { this.wave = 'none'; return; }
    const c = this.center(army);
    const estimate = this.enemyEstimate();
    const late = this.seconds > 18 * 60;
    const maxed = view.used >= 108;

    if (this.wave === 'none') {
      this.strategy = this.seconds < 90 ? this.strategy : view.tick - this.lastRetreat < 600 ? 'Recover' : 'Assemble';
      this.order(army.filter((u) => dist(u.x, u.z, rally.x, rally.z) > 9).map((u) => u.id), 'amove', rally.x, rally.z);
      const need = tune.attackValue * (1 + this.waves * 0.55);
      const ready = this.seconds > tune.attackAt && view.tick - this.lastRetreat > 900 && (mine >= Math.max(need, estimate * 1.15) || maxed || (late && mine > 900));
      if (ready || (desperate && view.tick - this.lastRetreat > 500)) { this.wave = 'gather'; this.waveSince = view.tick; }
      return;
    }

    const goal = this.attackGoal(c);
    if (this.wave === 'gather') {
      this.strategy = 'Assemble';
      const s = this.me === 0 ? 1 : -1;
      const stage = { x: 80 - s * 19, z: 80 + s * 19 };
      this.order(army.map((u) => u.id), 'amove', stage.x, stage.z);
      const close = army.filter((u) => dist(u.x, u.z, stage.x, stage.z) < 12).length;
      if (close > army.length * 0.75 || view.tick - this.waveSince > 700) { this.wave = 'march'; this.waveSince = view.tick; this.waves++; }
      return;
    }

    if (this.wave === 'march') {
      this.strategy = late || maxed ? 'Final Push' : 'Attack';
      const front = army.filter((u) => dist(u.x, u.z, c.x, c.z) < 20);
      const fc = this.center(front.length ? front : army);
      const localFoes = seen.filter((s) => s.def.value > 0 && s.done && dist(s.x, s.z, fc.x, fc.z) < 22);
      const odds = value(front) / Math.max(1, value(localFoes));
      if (localFoes.length > 1 && odds < tune.retreat && !maxed && !desperate && value(localFoes) > 200) {
        this.wave = 'retreat';
        this.waveSince = view.tick;
        this.lastRetreat = view.tick;
        this.strategy = 'Recover';
        this.order(army.map((u) => u.id), 'move', rally.x, rally.z);
        return;
      }
      if (army.length < 3 && mine < 250) { this.wave = 'retreat'; this.waveSince = view.tick; this.lastRetreat = view.tick; return; }
      // Keep the column together: leaders wait for stragglers when nothing is shooting at them.
      const spread = army.filter((u) => dist(u.x, u.z, c.x, c.z) > 15).length;
      if (!localFoes.length && spread > army.length * 0.4 && view.tick % 240 < 120) this.order(army.map((u) => u.id), 'amove', c.x, c.z, 8);
      else {
        const ids = army.filter((u) => !(tune.kite && this.kite(u, seen))).map((u) => u.id);
        this.order(ids, 'amove', goal.x, goal.z);
      }
      return;
    }

    // retreat
    this.strategy = 'Recover';
    this.order(army.map((u) => u.id), 'move', rally.x, rally.z);
    if (army.filter((u) => dist(u.x, u.z, rally.x, rally.z) < 14).length > army.length * 0.6 || view.tick - this.waveSince > 700) this.wave = 'none';
  }

  private center(list: Point[]): Point {
    let x = 0;
    let z = 0;
    for (const u of list) { x += u.x; z += u.z; }
    return { x: x / Math.max(1, list.length), z: z / Math.max(1, list.length) };
  }

  /** Closest known enemy structure, preferring headquarters; public start location as a fallback. */
  private attackGoal(from: Point): Point {
    const known = this.view.known().filter((g) => g.owner === 1 - this.me);
    let best: Point | null = null;
    let bs = Infinity;
    for (const g of known) {
      const isHq = g.type === def(this.F.id === 'helix' ? 'heartgrove' : 'corerelay').idx || g.type === def(this.F.hq).idx;
      const s = dist(from.x, from.z, g.x, g.z) - (isHq ? 12 : 0);
      if (s < bs) { bs = s; best = g; }
    }
    if (best) return best;
    const s = this.view.map.starts[1 - this.me];
    const sites = [s, ...this.view.map.bases.filter((b) => b.side !== this.me)];
    return dist(from.x, from.z, s.x, s.z) > 10 && this.waves < 3 ? s : sites[(this.view.tick / 900 | 0) % sites.length];
  }

  private kite(u: OwnUnit, seen: Sighting[]): boolean {
    const w = u.def.weapon;
    if (!w || w.kind === 'melee' || w.setup || !u.cooling || u.def.speed < 4) return false;
    let near: Sighting | null = null;
    let nd = 4.5;
    for (const s of seen) if (!s.structure && s.def.weapon?.kind === 'melee' && !s.def.worker) { const d = dist(s.x, s.z, u.x, u.z); if (d < nd) { nd = d; near = s; } }
    if (!near) return false;
    const l = Math.max(0.1, nd);
    this.out.push({ k: 'move', ids: [u.id], x: u.x + ((u.x - near.x) / l) * 3, z: u.z + ((u.z - near.z) / l) * 3 });
    this.lastOrder.delete(u.id);
    return true;
  }

  private useAbilities(army: OwnUnit[], seen: Sighting[]): void {
    const foes = seen.filter((s) => !s.structure && s.def.value > 15);
    for (const u of army) {
      const near = foes.filter((s) => dist(s.x, s.z, u.x, u.z) < 13);
      switch (u.def.id) {
        case 'bulwark': {
          const melee = near.some((s) => dist(s.x, s.z, u.x, u.z) < 4);
          const want = near.length > 1 && !melee && near.some((s) => dist(s.x, s.z, u.x, u.z) < 11);
          if (want !== u.mode && this.rng.next() < 0.5) this.out.push({ k: 'cast', ids: [u.id], a: 'brace' });
          break;
        }
        case 'carapace': {
          const want = u.hp < u.hpMax * 0.45 && u.hurtAgo < 20 && near.length > 0;
          if (want !== u.mode && (want || u.hurtAgo > 60)) this.out.push({ k: 'cast', ids: [u.id], a: 'curl' });
          break;
        }
        case 'bloomsage': {
          const hurt = army.filter((a) => a.def.tags.includes('bio') && a.hp < a.hpMax * 0.7 && dist(a.x, a.z, u.x, u.z) < 11);
          const lock = near.filter((s) => s.def.id === 'aegisframe' || s.def.id === 'menderrig' || s.def.id === 'bloomsage');
          if (lock.length && u.energy >= 60) this.out.push({ k: 'cast', ids: [u.id], a: 'silence', x: lock[0].x, z: lock[0].z });
          else if (hurt.length >= 2 && u.energy >= 40) { const c = this.center(hurt); this.out.push({ k: 'cast', ids: [u.id], a: 'mend', x: c.x, z: c.z }); }
          break;
        }
      }
    }
  }

  private runRaid(army: OwnUnit[], units: OwnUnit[]): void {
    if (!this.tune.harass) return;
    const raider = this.F.id === 'helix' ? 'kestrel' : 'thornling';
    if (this.raiders.size === 0 && this.seconds > 260 && army.length > 9 && this.wave === 'none' && this.view.tick % 600 < 10) {
      for (const u of army.filter((q) => q.def.id === raider).slice(0, 5)) this.raiders.add(u.id);
    }
    if (!this.raiders.size) return;
    const team = units.filter((u) => this.raiders.has(u.id));
    const c = this.center(team);
    const hq = this.view.known().filter((g) => g.owner === 1 - this.me && (g.type === def('corerelay').idx || g.type === def('heartgrove').idx)).sort((a, b) => dist(80, 80, a.x, a.z) - dist(80, 80, b.x, b.z))[0];
    if (!hq) { this.raiders.clear(); return; }
    const hurt = team.some((u) => u.hp < u.hpMax * 0.35);
    if (hurt) { this.raiders.clear(); return; }
    if (this.wave === 'none') this.strategy = 'Harass';
    const prey = this.view.sightings().filter((s) => s.def.worker && dist(s.x, s.z, c.x, c.z) < 14).sort((a, b) => dist(a.x, a.z, c.x, c.z) - dist(b.x, b.z, c.x, c.z))[0];
    if (prey) this.out.push({ k: 'attack', ids: team.map((u) => u.id), t: prey.id });
    else this.order(team.map((u) => u.id), 'move', hq.x, hq.z);
  }

  private runScouts(scouts: OwnUnit[], seen: Sighting[]): void {
    if (!scouts.length) { if (this.scoutLost < 0) this.scoutLost = this.seconds; return; }
    const m = this.view.map;
    const other = 1 - this.me;
    const site = (side: number, role: string) => m.bases.find((b) => b.side === side && b.role === role)!;
    const natural = site(other, 'natural');
    const legs: Point[] = [natural, m.starts[other], site(other, 'side'), { x: 80, z: 80 }, site(this.me, 'side'), natural];
    for (const s of scouts) {
      const foe = seen.find((f) => f.def.weapon && !f.def.worker && dist(f.x, f.z, s.x, s.z) < (f.def.weapon.range + 3.5));
      if (foe && s.hurtAgo < 60) {
        // Break contact, then continue with the next leg.
        const l = Math.max(0.1, dist(foe.x, foe.z, s.x, s.z));
        this.out.push({ k: 'move', ids: [s.id], x: s.x + ((s.x - foe.x) / l) * 14, z: s.z + ((s.z - foe.z) / l) * 14 });
        this.lastOrder.set(s.id, { key: 'flee', tick: this.view.tick });
        this.scoutLeg++;
        continue;
      }
      if (this.view.tick < (this.difficulty === 'easy' ? 900 : 200)) continue;
      if (this.strategy === 'Establish Economy' && this.scoutLeg === 0) this.strategy = 'Scout';
      const g = legs[this.scoutLeg % legs.length];
      if (dist(s.x, s.z, g.x, g.z) < 7) { this.scoutLeg++; continue; }
      const last = this.lastOrder.get(s.id);
      // A leg that cannot be completed is skipped rather than retried forever.
      if (last && s.order === '' && this.view.tick - last.tick > 40) { this.scoutLeg++; this.lastOrder.delete(s.id); continue; }
      this.order([s.id], 'move', g.x, g.z);
    }
  }
}
