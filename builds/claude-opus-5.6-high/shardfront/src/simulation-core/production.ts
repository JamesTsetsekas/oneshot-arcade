import { def, faction, isTech, tech } from '../faction-data';
import { dist } from './dmath';
import type { Sim } from './sim';
import { K_NODE, K_STRUCT, K_UNIT, MAX_QUEUE, T_ORE, ticks } from './state';

/** Why something cannot be queued right now, or '' when it can. Shared by validation, AI and UI. */
export function trainProblem(sim: Sim, e: number, id: string): '' | 'tech' | 'ore' | 'flux' | 'queue' | 'done' {
  const E = sim.e;
  const p = E.owner[e];
  const P = sim.players[p];
  const isT = isTech(id);
  const d = isT ? tech(id) : def(id);
  if (E.prod[e].length >= MAX_QUEUE) return 'queue';
  if (isT) {
    if (P.techs.includes(id)) return 'done';
    for (let s = 0; s < E.high; s++) if (E.kind[s] === K_STRUCT && E.owner[s] === p && E.prod[s].some((q) => q.id === id)) return 'done';
    if (tech(id).tier2 && !P.techs.some((t) => tech(t).doctrine)) return 'tech';
  }
  if (d.requires.some((r) => !sim.hasReq(p, r))) return 'tech';
  if (P.ore < d.ore) return 'ore';
  if (P.flux < d.flux) return 'flux';
  return '';
}

export function enqueue(sim: Sim, e: number, id: string): void {
  const isT = isTech(id);
  const d = isT ? tech(id) : def(id);
  const P = sim.players[sim.e.owner[e]];
  P.ore -= d.ore;
  P.flux -= d.flux;
  sim.e.prod[e].push({ id, tech: isT, progress: 0, total: ticks(d.time), ore: d.ore, flux: d.flux, paused: '' });
}

export function stepProduction(sim: Sim): void {
  const E = sim.e;
  for (let e = 0; e < E.high; e++) {
    if (E.kind[e] !== K_STRUCT) continue;
    const d = E.def(e);
    const p = E.owner[e];
    if (E.progress[e] < 1) {
      const grows = d.faction === 'chorus';
      const rate = grows ? 1 : E.builders[e] ? 1 + (E.builders[e] - 1) * 0.5 : 0;
      E.builders[e] = 0;
      if (rate > 0) {
        const before = E.progress[e];
        const next = Math.min(1, before + rate / ticks(d.time));
        E.progress[e] = next;
        E.hp[e] = Math.min(E.maxHp[e], E.hp[e] + (next - before) * E.maxHp[e] * 0.9);
        if (next >= 1) {
          sim.players[p].stats.structuresMade++;
          sim.mark(p, 'built', d.id);
          sim.emit({ k: 'alert.built', x: E.x[e], z: E.z[e], p, s: d.id, id: E.id(e) });
          sim.recountSupply();
        }
      }
      continue;
    }
    const it = E.prod[e][0];
    if (!it) continue;
    if (!it.tech && it.progress === 0) {
      const P = sim.players[p];
      if (P.supplyUsed + def(it.id).supply > P.supplyCap) {
        it.paused = 'supply';
        sim.alert(p, 'supply', E.x[e], E.z[e], 20);
        continue;
      }
      it.paused = '';
      P.supplyUsed += def(it.id).supply;
    }
    if (++it.progress < it.total) continue;
    E.prod[e].shift();
    if (it.tech) {
      const t = tech(it.id);
      const P = sim.players[p];
      P.techs.push(it.id);
      P.attack += t.effect?.attack ?? 0;
      P.armor += t.effect?.armor ?? 0;
      sim.mark(p, 'tech', it.id);
      sim.emit({ k: 'alert.research', x: E.x[e], z: E.z[e], p, s: it.id });
    } else deliver(sim, e, it.id);
  }
}

function deliver(sim: Sim, e: number, id: string): void {
  const E = sim.e;
  const d = def(id);
  const p = E.owner[e];
  const r = E.rally[e];
  const tx = r ? r.x : 80;
  const tz = r ? r.z : 80;
  const l = Math.max(0.1, dist(E.x[e], E.z[e], tx, tz));
  const out = E.radius[e] + d.radius + 0.4;
  let x = E.x[e] + ((tx - E.x[e]) / l) * out * 1.2;
  let z = E.z[e] + ((tz - E.z[e]) / l) * out * 1.2;
  if (!d.hover) {
    const k = sim.nav.nearest(x, z, d.radius > 0.95 ? 2 : 1);
    if (k >= 0) { x = (k % 160) + 0.5; z = Math.floor(k / 160) + 0.5; }
  }
  const u = sim.spawnUnit(d, p, x, z);
  E.facing[u] = E.aim[u] = E.facing[e];
  sim.players[p].stats.unitsMade++;
  sim.emit({ k: 'spawn', x, z, p, id: E.id(u), type: d.idx, s: id });
  const t = r ? E.slot(r.t) : -1;
  if (d.worker) {
    const canMine = t >= 0 && ((E.kind[t] === K_NODE && E.type[t] === T_ORE) || (E.kind[t] === K_STRUCT && E.def(t).tap));
    if (canMine) E.orders[u] = [sim.order('gather', E.x[t], E.z[t], E.id(t))];
    else if (r) E.orders[u] = [sim.order('move', r.x, r.z)];
    return;
  }
  if (r) {
    if (t >= 0 && E.kind[t] === K_UNIT) E.orders[u] = [sim.order('guard', r.x, r.z, E.id(t))];
    else {
      // Spread arrivals around the flag so rallied units do not pile up.
      const n = sim.players[p].stats.unitsMade;
      const o = sim.order(d.weapon ? 'amove' : 'move', r.x + ((n * 7) % 5 - 2) * 1.1, r.z + ((n * 3) % 5 - 2) * 1.1);
      o.gx = r.x;
      o.gz = r.z;
      E.orders[u] = [o];
    }
  }
}

export const hqId = (sim: Sim, p: number): string => faction(sim.players[p].faction).hq;
