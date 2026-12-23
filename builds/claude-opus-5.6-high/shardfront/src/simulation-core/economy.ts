import { dist } from './dmath';
import { finish } from './orders';
import { steerToEntity } from './movement';
import type { Sim } from './sim';
import { K_NODE, K_STRUCT, K_UNIT, T_ORE, T_POD, T_PYLON, ticks, type Order } from './state';

export const GATHER_TICKS = ticks(1.6);
export const ORE_LOAD = 5;
export const FLUX_LOAD = 4;
export const CAPTURE_TICKS = ticks(3);
const scratch: number[] = [];

/** Workers currently committed to a node or tap. */
export function assigned(sim: Sim, id: number): number {
  const E = sim.e;
  let n = 0;
  for (let e = 0; e < E.high; e++) if (E.kind[e] === K_UNIT && E.orders[e].length && (E.orders[e][0].k === 'gather' || E.orders[e][0].k === 'return') && E.orders[e][0].t === id) n++;
  return n;
}

/** Least crowded ore node near a point. */
export function pickOre(sim: Sim, x: number, z: number, r: number, wx: number, wz: number): number {
  const E = sim.e;
  let best = -1;
  let bestS = Infinity;
  for (const n of sim.oreNear(x, z, r)) {
    const s = assigned(sim, E.id(n)) * 7 + dist(wx, wz, E.x[n], E.z[n]) * 0.4;
    if (s < bestS) { bestS = s; best = n; }
  }
  return best;
}

export function nearestDropoff(sim: Sim, p: number, x: number, z: number): number {
  const E = sim.e;
  let best = -1;
  let bd = Infinity;
  for (let e = 0; e < E.high; e++) {
    if (E.kind[e] !== K_STRUCT || E.owner[e] !== p || E.progress[e] < 1 || !E.def(e).dropoff) continue;
    const d = sim.gapTo(x, z, e);
    if (d < bd) { bd = d; best = e; }
  }
  return best;
}

export function harvest(sim: Sim, e: number, o: Order): void {
  const E = sim.e;
  const p = E.owner[e];
  if (E.cargo[e] > 0) {
    const hq = nearestDropoff(sim, p, E.x[e], E.z[e]);
    if (hq < 0) { finish(sim, e); return; }
    const r = steerToEntity(sim, e, hq, 0.45);
    if (r === 'there') {
      const P = sim.players[p];
      const n = E.cargo[e];
      if (E.cargoKind[e] === 2) { P.flux += n; P.stats.fluxMined += n; } else { P.ore += n; P.stats.oreMined += n; }
      sim.emit({ k: 'deposit', x: E.x[e], z: E.z[e], p, n, id: E.id(e), type: E.cargoKind[e] });
      E.cargo[e] = 0;
      E.stall[e] = 0;
      if (o.k === 'return' && !o.t) finish(sim, e);
    } else if (r === 'stuck') finish(sim, e);
    return;
  }
  let t = E.slot(o.t);
  const isTap = t >= 0 && E.kind[t] === K_STRUCT;
  const usable = t >= 0 && (isTap ? E.owner[t] === p && E.def(t).tap && E.progress[t] >= 1 && E.link[t] !== 0 : E.kind[t] === K_NODE && E.type[t] === T_ORE);
  if (!usable) {
    t = pickOre(sim, o.x, o.z, 15, E.x[e], E.z[e]);
    if (t < 0) {
      // The whole field is gone: fall back to ore near any own headquarters.
      let best = Infinity;
      for (let h = 0; h < E.high; h++) {
        if (E.kind[h] !== K_STRUCT || E.owner[h] !== p || !E.def(h).dropoff || E.progress[h] < 1) continue;
        const c = pickOre(sim, E.x[h], E.z[h], 15, E.x[e], E.z[e]);
        if (c >= 0) { const d = dist(E.x[e], E.z[e], E.x[c], E.z[c]); if (d < best) { best = d; t = c; } }
      }
    }
    if (t < 0) { finish(sim, e); return; }
    o.t = E.id(t);
    o.x = E.x[t];
    o.z = E.z[t];
    E.work[e] = 0;
  }
  const r = steerToEntity(sim, e, t, 0.55);
  if (r === 'stuck') { finish(sim, e); return; }
  if (r !== 'there') { E.work[e] = 0; return; }
  const me = E.id(e);
  const holder = E.slot(E.busy[t]);
  const free = holder < 0 || E.busy[t] === me || E.work[holder] === 0 || E.orders[holder][0]?.t !== E.id(t);
  if (!free) {
    E.work[e] = 0;
    // Occupied: look for an idle neighbour node now and then, otherwise wait in line.
    if (!isTap && (sim.tick + e) % 10 === 0) {
      for (const n of sim.oreNear(E.x[t], E.z[t], 9)) {
        const h = E.slot(E.busy[n]);
        if ((h < 0 || E.work[h] === 0) && assigned(sim, E.id(n)) < assigned(sim, E.id(t))) { o.t = E.id(n); o.x = E.x[n]; o.z = E.z[n]; break; }
      }
    }
    return;
  }
  E.busy[t] = me;
  const rate = sim.tick >= 18 * 60 * 20 ? 1.15 : 1;
  if (++E.work[e] < GATHER_TICKS / rate) return;
  E.work[e] = 0;
  E.busy[t] = 0;
  const src = isTap ? E.slot(E.link[t]) : t;
  const want = isTap ? FLUX_LOAD : ORE_LOAD;
  const got = src >= 0 ? Math.min(want, Math.max(E.amount[src], isTap ? 1 : 0)) : 0; // vents trickle forever
  if (src >= 0) E.amount[src] = Math.max(0, E.amount[src] - got);
  E.cargo[e] = got;
  E.cargoKind[e] = isTap ? 2 : 1;
  if (!isTap && E.amount[t] <= 0) {
    const x = E.x[t];
    const z = E.z[t];
    sim.remove(t, false);
    sim.emit({ k: 'depleted', x, z, p: -1 });
    if (!sim.oreNear(x, z, 14).length) sim.alert(p, 'depleted', x, z, 5);
  }
}

/** Neutral sites, welds and structure upkeep. */
export function stepEconomy(sim: Sim): void {
  const E = sim.e;
  for (let e = 0; e < E.high; e++) {
    if (E.kind[e] === K_STRUCT) {
      if (E.hp[e] <= 0) continue; // already lost this tick; upkeep must not revive it
      if (E.weld[e] > sim.tick) E.hp[e] = Math.min(E.maxHp[e], E.hp[e] + 15 / 20);
      if (E.progress[e] >= 1 && E.def(e).faction === 'chorus' && sim.tick - E.hurtAt[e] > 140 && E.hp[e] < E.maxHp[e]) E.hp[e] = Math.min(E.maxHp[e], E.hp[e] + 2 / 20);
      continue;
    }
    if (E.kind[e] !== K_NODE) continue;
    if (E.type[e] === T_POD) {
      for (const u of sim.near(E.x[e], E.z[e], 2.2, scratch)) {
        if (E.kind[u] !== K_UNIT || E.def(u).hover) continue;
        const P = sim.players[E.owner[u]];
        P.ore += 100;
        P.flux += 40;
        sim.emit({ k: 'pod', x: E.x[e], z: E.z[e], p: E.owner[u] });
        sim.remove(e, false);
        break;
      }
    } else if (E.type[e] === T_PYLON) capture(sim, e);
  }
}

function capture(sim: Sim, e: number): void {
  const E = sim.e;
  let a = 0;
  let b = 0;
  for (const u of sim.near(E.x[e], E.z[e], 5, scratch)) {
    if (E.kind[u] !== K_UNIT || E.speed[u] > 1.5 || E.def(u).hover) continue;
    if (E.owner[u] === 0) a++; else b++;
  }
  const by = a && !b ? 0 : b && !a ? 1 : -1;
  if (by < 0 || E.captureBy[e] === by) { E.capture[e] = by < 0 && a && b ? E.capture[e] : 0; return; }
  // link stores which player is channeling (+1)
  if (E.link[e] !== by + 1) { E.link[e] = by + 1; E.capture[e] = 0; }
  if (++E.capture[e] >= CAPTURE_TICKS) {
    const old = E.captureBy[e];
    E.captureBy[e] = by;
    E.capture[e] = 0;
    sim.emit({ k: 'alert.captured', x: E.x[e], z: E.z[e], p: by });
    if (old >= 0) sim.emit({ k: 'alert.pylonlost', x: E.x[e], z: E.z[e], p: old });
    sim.mark(by, 'capture', 'pylon');
  }
}

