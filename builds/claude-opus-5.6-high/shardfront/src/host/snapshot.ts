import { DEFS } from '../faction-data';
import { F, FL, ORDER_CODES, P_KINDS, P_STRIDE, STRIDE, Z_KINDS, Z_STRIDE, type HudState, type MatchSummary, type OrderInfo, type PlayerSummary, type Snapshot } from '../network-protocol/snapshot';
import { dist } from '../simulation-core/dmath';
import type { Sim } from '../simulation-core/sim';
import { ENDGAME_TICK } from '../simulation-core/sim';
import { K_NODE, K_NONE, K_SPIKE, K_STRUCT, K_UNIT, T_ORE, T_PYLON, ticks, type SimEvent } from '../simulation-core/state';

/**
 * Builds what one player is allowed to know. Hidden enemy state never enters the snapshot, so a
 * modified client could not reveal it.
 */
export function buildSnapshot(sim: Sim, p: number, omniscient: boolean, events: SimEvent[], watch: number[], withFog: boolean): Omit<Snapshot, 'speed' | 'paused' | 'stepMs'> {
  const E = sim.e;
  const per = sim.perception[p];
  const rows = new Float32Array((E.high + per.ghosts.size) * STRIDE);
  let n = 0;
  const now = sim.tick;
  const saw = (e: number) => omniscient || sim.sees(p, e);
  for (let e = 0; e < E.high; e++) {
    const k = E.kind[e];
    if (k === K_NONE || !saw(e)) continue;
    const o = n * STRIDE;
    const mine = E.owner[e] === p || omniscient;
    const d = k === K_UNIT || k === K_STRUCT ? DEFS[E.type[e]] : null;
    let fl = 0;
    if (k === K_UNIT) fl |= FL.unit;
    if (k === K_STRUCT) fl |= FL.struct;
    if (E.speed[e] > 0.35) fl |= FL.moving;
    if (E.wind[e] > 0) fl |= FL.windup;
    if (d?.weapon?.setup && E.deploy[e] >= ticks(d.weapon.setup)) fl |= FL.deployed;
    if (E.mode[e]) fl |= FL.mode;
    if (E.silencedUntil[e] > now) fl |= FL.silenced;
    if (E.slowUntil[e] > now) fl |= FL.slowed;
    const ord = E.orders[e][0];
    if (k === K_UNIT && E.work[e] > 0) fl |= ord?.k === 'gather' ? FL.gathering : FL.working;
    if (E.progress[e] >= 1 || k !== K_STRUCT) fl |= FL.complete;
    if (E.frenzy[e] & 1) fl |= FL.frenzy;
    if (E.frenzy[e] & 2) fl |= FL.rooted;
    if (E.helping[e]) fl |= FL.healing;
    if (now - E.hurtAt[e] < 6) fl |= FL.hurt;
    if (k === K_SPIKE) fl |= FL.cloaked;
    if (E.weld[e] > now) fl |= FL.weld;
    rows[o + F.id] = E.id(e);
    rows[o + F.type] = E.type[e];
    rows[o + F.owner] = E.type[e] === T_PYLON && k === K_NODE ? E.captureBy[e] : E.owner[e];
    rows[o + F.x] = E.x[e];
    rows[o + F.z] = E.z[e];
    rows[o + F.facing] = E.facing[e];
    rows[o + F.aim] = E.aim[e];
    rows[o + F.hp] = E.hp[e];
    rows[o + F.maxHp] = E.maxHp[e];
    rows[o + F.flags] = fl;
    rows[o + F.progress] = E.type[e] === T_PYLON && k === K_NODE ? E.capture[e] / 60 : E.progress[e];
    rows[o + F.cargo] = E.cargo[e] ? E.cargoKind[e] * 100 + E.cargo[e] : 0;
    rows[o + F.energy] = mine ? E.energy[e] : 0;
    rows[o + F.target] = E.wind[e] > 0 || E.cd[e] > 0 ? E.target[e] : E.helping[e];
    rows[o + F.wind] = d?.weapon ? 1 - E.wind[e] / Math.max(1, ticks(d.weapon.windup)) : 0;
    rows[o + F.speed] = E.speed[e];
    rows[o + F.cdA] = mine ? Math.max(0, E.abilityCd[e * 2] - now) / 20 : 0;
    rows[o + F.cdB] = mine ? Math.max(0, E.abilityCd[e * 2 + 1] - now) / 20 : 0;
    rows[o + F.amount] = E.amount[e];
    rows[o + F.size] = E.size[e];
    rows[o + F.seen] = now;
    rows[o + F.shield] = E.shield[e];
    rows[o + F.order] = mine && ord ? ORDER_CODES.indexOf(ord.k) : 0;
    rows[o + F.deploy] = d?.weapon?.setup ? E.deploy[e] / ticks(d.weapon.setup) : 0;
    n++;
  }
  if (!omniscient) for (const g of per.ghosts.values()) {
    if (g.live) continue;
    const s = E.slot(g.id);
    if (s >= 0 && saw(s)) continue;
    const o = n * STRIDE;
    rows[o + F.id] = g.id;
    rows[o + F.type] = g.type;
    rows[o + F.owner] = g.type === T_PYLON ? g.captured : g.owner;
    rows[o + F.x] = g.x;
    rows[o + F.z] = g.z;
    rows[o + F.facing] = rows[o + F.aim] = g.facing;
    rows[o + F.hp] = g.hp;
    rows[o + F.maxHp] = g.maxHp;
    rows[o + F.flags] = FL.ghost | (g.owner >= 0 ? FL.struct : 0) | (g.progress >= 1 || g.owner < 0 ? FL.complete : 0);
    rows[o + F.progress] = g.owner >= 0 ? g.progress : 0;
    rows[o + F.amount] = g.amount;
    rows[o + F.size] = g.size;
    rows[o + F.seen] = g.seen;
    n++;
  }

  const vis = (x: number, z: number) => omniscient || sim.vision.visible(p, x, z);
  const shots = sim.projectiles.filter((q) => q.owner === p || vis(q.x, q.z) || vis(q.tx, q.tz));
  const projectiles = new Float32Array(shots.length * P_STRIDE);
  shots.forEach((q, i) => {
    const prog = q.kind === 'shell' ? q.age / q.life : 0;
    projectiles.set([q.id, q.type, P_KINDS.indexOf(q.kind), q.x, q.z, q.sx, q.sz, q.tx, q.tz, prog, q.owner], i * P_STRIDE);
  });
  const zs = sim.zones.filter((q) => q.owner === p || vis(q.x, q.z));
  const zones = new Float32Array(zs.length * Z_STRIDE);
  zs.forEach((q, i) => zones.set([q.id, Z_KINDS.indexOf(q.kind), q.owner, q.x, q.z, q.r, q.born, q.active, q.end], i * Z_STRIDE));

  let fog: Uint8Array | undefined;
  if (withFog) {
    const a = sim.vision.now[p];
    const b = sim.vision.explored[p];
    fog = new Uint8Array(a.length);
    for (let i = 0; i < fog.length; i++) fog[i] = omniscient || a[i] ? 2 : b[i] ? 1 : 0;
  }
  const orders: Record<number, OrderInfo[]> = {};
  for (const id of watch) {
    const e = E.slot(id);
    if (e >= 0 && (E.owner[e] === p || omniscient) && E.orders[e].length) orders[id] = E.orders[e].slice(0, 8).map((o) => ({ k: o.k, x: o.x, z: o.z, t: o.t }));
  }
  return {
    t: 'snap', tick: now, count: n, rows: rows.subarray(0, n * STRIDE), pcount: shots.length, projectiles, zcount: zs.length, zones, fog,
    events: events.filter((v) => (v.p >= 0 ? v.p === p : vis(v.x, v.z) || (v.tx !== undefined && v.owner === p))),
    hud: hud(sim, p), orders,
  };
}

function hud(sim: Sim, p: number): HudState {
  const E = sim.e;
  const P = sim.players[p];
  let workers = 0;
  let army = 0;
  const idle: number[] = [];
  const structures: HudState['structures'] = [];
  const built = new Set<string>();
  const load = new Map<number, number>();
  const hqs: number[] = [];
  for (let e = 0; e < E.high; e++) {
    if (E.owner[e] !== p) continue;
    if (E.kind[e] === K_UNIT) {
      const o = E.orders[e][0];
      if (E.def(e).worker) { workers++; if (!o) idle.push(E.id(e)); else if (o.k === 'gather') load.set(o.t, (load.get(o.t) ?? 0) + 1); } else if (E.def(e).weapon || E.def(e).energy) army++;
    } else if (E.kind[e] === K_STRUCT) {
      if (E.progress[e] >= 1) { built.add(E.def(e).id); if (E.def(e).dropoff) hqs.push(e); }
      if (E.prod[e].length || E.rally[e]) structures.push({ id: E.id(e), prod: E.prod[e].map((q) => ({ ...q })), rally: E.rally[e] ? { x: E.rally[e]!.x, z: E.rally[e]!.z } : null });
    }
  }
  const bases = hqs.map((h) => {
    let w = 0;
    let ideal = 0;
    let far = 0;
    let nodes = 0;
    for (let e = 0; e < E.high; e++) {
      const ore = E.kind[e] === K_NODE && E.type[e] === T_ORE;
      const tap = E.kind[e] === K_STRUCT && E.owner[e] === p && E.progress[e] >= 1 && E.def(e).tap;
      if ((!ore && !tap) || dist(E.x[e], E.z[e], E.x[h], E.z[h]) > 15) continue;
      w += load.get(E.id(e)) ?? 0;
      ideal += tap ? 3 : 2;
      if (ore) { nodes++; far += sim.gapTo(E.x[e], E.z[e], h); }
    }
    const site = sim.map.bases.find((b) => dist(b.x, b.z, E.x[h], E.z[h]) < 10);
    // 100% is the shortest legal haul; longer average hauls lower the figure.
    return { id: E.id(h), workers: w, ideal, travel: nodes ? Math.min(1, 6.4 / Math.max(1, far / nodes)) : 0, name: site?.name ?? 'Outpost' };
  });
  const last = P.series[P.series.length - 1];
  const prev = P.series[P.series.length - 4];
  const rate = last && prev ? ((last.ore - prev.ore) / ((last.t - prev.t) / 1200)) : 0;
  return {
    tick: sim.tick, faction: P.faction, ore: Math.floor(P.ore), flux: Math.floor(P.flux), used: P.supplyUsed, cap: P.supplyCap, workers, army, idle,
    attack: P.attack, armor: P.armor, techs: [...P.techs], built: [...built], structures, bases, incomeOre: Math.round(rate), endgame: sim.tick >= ENDGAME_TICK,
  };
}

export function buildSummary(sim: Sim, human: number): MatchSummary {
  const one = (p: number): PlayerSummary => ({ faction: sim.players[p].faction, stats: { ...sim.players[p].stats }, series: sim.players[p].series, timeline: sim.players[p].timeline });
  return { winner: sim.winner, human, ticks: sim.tick, players: [one(0), one(1)], hash: sim.hash() };
}
