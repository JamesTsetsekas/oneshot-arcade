import { ABILITIES, DEFS, isTech } from '../faction-data';
import type { Command } from '../network-protocol/commands';
import { MAP } from '../world/glassRavine';
import { canHit } from './combat';
import { clamp, dist } from './dmath';
import { assigned, pickOre } from './economy';
import { castProblem, cast } from './orders';
import { enqueue, trainProblem } from './production';
import { Sim } from './sim';
import { K_NODE, K_STRUCT, K_UNIT, T_ORE, T_PYLON, type Order } from './state';

const MAX_WAYPOINTS = 16;

/** Validates and applies one command. Illegal requests are dropped or answered with an alert. */
export function applyCommand(sim: Sim, c: Command): void {
  const E = sim.e;
  const p = c.p;
  const P = sim.players[p];
  if (P.lost) return;
  P.stats.commands++;
  if (c.k === 'concede') { P.lost = true; return; }
  const own: number[] = [];
  for (const id of c.ids) { const e = E.slot(id); if (e >= 0 && E.owner[e] === p) own.push(e); }
  if (!own.length) return;
  const units = own.filter((e) => E.kind[e] === K_UNIT);
  const structs = own.filter((e) => E.kind[e] === K_STRUCT);
  // Targets the player has no knowledge of are treated as absent.
  const t = c.t && sim.perception[p].knows(c.t) ? E.slot(c.t) : -1;

  switch (c.k) {
    case 'move':
    case 'fmove':
    case 'amove':
    case 'patrol':
      group(sim, units, c);
      break;
    case 'stop':
      for (const e of units) clearOrders(sim, e);
      for (const e of structs) E.target[e] = 0;
      break;
    case 'hold':
      for (const e of units) { clearOrders(sim, e); give(sim, e, sim.order('hold', E.x[e], E.z[e]), false); }
      break;
    case 'attack': {
      // A ghosted structure that is already gone becomes an attack-move to where it was.
      if (t < 0) {
        const g = c.t ? sim.perception[p].ghosts.get(c.t) : undefined;
        if (g) group(sim, units, { ...c, k: 'amove', x: g.x, z: g.z });
        break;
      }
      if (E.owner[t] === p) break;
      for (const e of units) {
        if (!E.def(e).weapon) { give(sim, e, sim.order('move', E.x[t], E.z[t]), !!c.q); continue; }
        if (canHit(sim, e, t) || !sim.sees(p, t)) give(sim, e, sim.order(canHit(sim, e, t) ? 'attack' : 'amove', E.x[t], E.z[t], E.id(t)), !!c.q);
        else give(sim, e, sim.order('amove', E.x[t], E.z[t]), !!c.q);
      }
      break;
    }
    case 'guard':
      if (t >= 0 && E.owner[t] === p) for (const e of units) if (e !== t) give(sim, e, sim.order('guard', E.x[t], E.z[t], E.id(t)), !!c.q);
      break;
    case 'gather': {
      if (t < 0) break;
      const tap = E.kind[t] === K_STRUCT && E.owner[t] === p && E.def(t).tap;
      const ore = E.kind[t] === K_NODE && E.type[t] === T_ORE;
      if (E.kind[t] === K_NODE && E.type[t] === T_PYLON) { for (const e of units) give(sim, e, sim.order('capture', E.x[t], E.z[t], E.id(t)), !!c.q); break; }
      let first = true;
      for (const e of units) {
        if (!E.def(e).worker) { if (tap || ore) group(sim, [e], { ...c, k: 'move', x: E.x[t], z: E.z[t] }); continue; }
        if (!tap && !ore) continue;
        let node = t;
        // The clicked node fills first, then the rest of its field.
        if (ore && (!first || assigned(sim, E.id(t)) >= 2)) { const n = pickOre(sim, E.x[t], E.z[t], 14, E.x[t], E.z[t]); if (n >= 0) node = n; }
        first = false;
        give(sim, e, sim.order('gather', E.x[node], E.z[node], E.id(node)), !!c.q);
      }
      break;
    }
    case 'return':
      for (const e of units) if (E.def(e).worker && E.cargo[e] > 0) {
        const o = sim.order('return', E.x[e], E.z[e]);
        const cur = E.orders[e][0];
        if (cur?.k === 'gather') { o.k = 'gather'; o.t = cur.t; o.x = cur.x; o.z = cur.z; }
        give(sim, e, o, !!c.q);
      }
      break;
    case 'repair':
      if (t < 0 || E.owner[t] !== p) break;
      for (const e of units) {
        if (!E.def(e).worker || P.faction !== 'helix' || e === t) continue;
        const back = E.orders[e][0]?.k === 'gather' ? { ...E.orders[e][0] } : null;
        give(sim, e, sim.order('repair', E.x[t], E.z[t], E.id(t)), !!c.q);
        if (back && !c.q) E.orders[e].push(back);
      }
      break;
    case 'build': {
      const d = DEFS.find((q) => q.id === c.a);
      if (!d || d.kind !== 'structure' || d.faction !== P.faction) break;
      const workers = units.filter((e) => E.def(e).worker);
      if (!workers.length) break;
      let x = Sim.snap(c.x!, d.size);
      let z = Sim.snap(c.z!, d.size);
      if (d.tap) { const v = sim.ventAt(x, z); if (v >= 0) { x = E.x[v]; z = E.z[v]; } }
      if (d.requires.some((r) => !sim.hasReq(p, r))) { sim.alert(p, 'tech', x, z, 1, d.id); break; }
      const why = sim.placement(p, d, x, z);
      if (why) { sim.alert(p, 'placement', x, z, 0.5, why); break; }
      if (P.ore < d.ore) { sim.alert(p, 'ore', x, z, 1); break; }
      if (P.flux < d.flux) { sim.alert(p, 'flux', x, z, 1); break; }
      // One builder goes: the nearest one that is not already building.
      let best = workers[0];
      let bs = Infinity;
      for (const e of workers) {
        const s = dist(E.x[e], E.z[e], x, z) + (E.orders[e].some((o) => o.k === 'build' || o.k === 'assist') ? 100 : 0) + (E.cargo[e] ? 3 : 0);
        if (s < bs) { bs = s; best = e; }
      }
      const o = sim.order('build', x, z);
      o.a = d.idx;
      o.f = c.f ?? 0;
      const prev = E.orders[best][0];
      const back = prev?.k === 'gather' ? { ...prev } : null;
      const keep = c.q || prev?.k === 'build' || prev?.k === 'assist';
      if (keep) {
        const tail = E.orders[best];
        const resume = tail[tail.length - 1]?.k === 'gather' ? tail.pop() : undefined;
        give(sim, best, o, true);
        if (resume) E.orders[best].push(resume);
      } else {
        give(sim, best, o, false);
        if (back) E.orders[best].push(back);
      }
      // After a tap, its builder starts harvesting it.
      if (d.tap) E.orders[best] = E.orders[best].filter((q) => q.k !== 'gather');
      break;
    }
    case 'cancelBuild':
      for (const e of structs) {
        if (E.progress[e] >= 1) continue;
        const d = E.def(e);
        P.ore += Math.floor(d.ore * 0.75);
        P.flux += Math.floor(d.flux * 0.75);
        sim.emit({ k: 'cancel', x: E.x[e], z: E.z[e], p: -1, id: E.id(e), type: E.type[e] });
        sim.remove(e, false);
      }
      break;
    case 'cast': {
      const i = ABILITIES.findIndex((a) => a.id === c.a);
      if (i < 0) break;
      const a = ABILITIES[i];
      let who = units.filter((e) => E.def(e).abilities.includes(a.id));
      if (!who.length) break;
      if (a.target === 'none') {
        // Toggle as a group: if anyone is off, turn everyone on.
        const on = who.some((e) => !E.mode[e]);
        for (const e of who) if (!!E.mode[e] !== on) cast(sim, e, i, E.x[e], E.z[e], 0);
        break;
      }
      const ready = who.filter((e) => !castProblem(sim, e, i));
      if (!ready.length) { sim.alert(p, castProblem(sim, who[0], i) || 'cooldown', E.x[who[0]], E.z[who[0]], 0.8); break; }
      who = ready;
      if (a.target === 'structure' || a.target === 'grove') {
        if (t < 0 || E.kind[t] !== K_STRUCT || E.owner[t] !== p || (a.target === 'grove' && (E.def(t).field <= 0 || E.progress[t] < 1))) { sim.alert(p, 'target', c.x ?? E.x[who[0]], c.z ?? E.z[who[0]], 0.5); break; }
      } else if (c.x === undefined) break;
      const x = t >= 0 && a.target !== 'ground' ? E.x[t] : c.x!;
      const z = t >= 0 && a.target !== 'ground' ? E.z[t] : c.z!;
      // Rootstep moves everyone; other casts use only the closest ready caster.
      if (a.id !== 'rootstep') { who.sort((m, n) => dist(E.x[m], E.z[m], x, z) - dist(E.x[n], E.z[n], x, z) || m - n); who = [who[0]]; }
      for (const e of who) {
        const o = sim.order('cast', x, z, t >= 0 ? E.id(t) : 0);
        o.a = i;
        const rest = c.q ? [] : E.orders[e].slice(0, 1).filter((q) => q.k === 'amove' || q.k === 'hold');
        give(sim, e, o, !!c.q);
        E.orders[e].push(...rest);
      }
      break;
    }
    case 'train': {
      if (!c.a || (!isTech(c.a) && !DEFS.some((d) => d.id === c.a))) break;
      const able = structs.filter((e) => E.progress[e] >= 1 && (E.def(e).produces.includes(c.a!) || E.def(e).researches.includes(c.a!)));
      if (!able.length) break;
      able.sort((m, n) => E.prod[m].length - E.prod[n].length || m - n);
      const why = trainProblem(sim, able[0], c.a);
      if (why === '') { enqueue(sim, able[0], c.a); } else sim.alert(p, why, E.x[able[0]], E.z[able[0]], 0.8, c.a);
      break;
    }
    case 'cancelTrain': {
      const e = structs[0];
      if (e === undefined) break;
      const i = c.n ?? E.prod[e].length - 1;
      const it = E.prod[e][i];
      if (!it) break;
      P.ore += it.ore;
      P.flux += it.flux;
      E.prod[e].splice(i, 1);
      break;
    }
    case 'rally':
      for (const e of structs) if (E.def(e).produces.length) E.rally[e] = c.x === undefined && t < 0 ? null : { x: t >= 0 ? E.x[t] : c.x!, z: t >= 0 ? E.z[t] : c.z!, t: t >= 0 ? E.id(t) : 0 };
      break;
  }
}

function clearOrders(sim: Sim, e: number): void {
  const E = sim.e;
  E.orders[e] = [];
  E.anchorX[e] = E.x[e];
  E.anchorZ[e] = E.z[e];
  E.target[e] = 0;
  E.stall[e] = 0;
  E.wpKey[e] = 0;
  E.wpOk[e] = 0;
  E.work[e] = 0;
}

function give(sim: Sim, e: number, o: Order, queue: boolean): void {
  const E = sim.e;
  if (queue) { if (E.orders[e].length < MAX_WAYPOINTS) E.orders[e].push(o); return; }
  clearOrders(sim, e);
  // Emplacement and curl release automatically when the unit is told to go somewhere.
  const id = E.def(e).id;
  if (E.mode[e] && o.k !== 'hold' && o.k !== 'cast' && (id === 'carapace' || id === 'mortarcrawler')) E.mode[e] = 0;
  if (o.k === 'move' || o.k === 'fmove') E.wind[e] = 0;
  E.orders[e] = [o];
}

/** Formation move: one shared corridor, one personal slot each, melee ahead of ranged. */
function group(sim: Sim, units: number[], c: Command): void {
  const E = sim.e;
  const n = units.length;
  if (!n) return;
  const kind = c.k as 'move' | 'fmove' | 'amove' | 'patrol';
  let cx = 0;
  let cz = 0;
  let slowest = Infinity;
  let maxR = 0;
  const kinds = new Set<number>();
  for (const e of units) {
    cx += E.x[e];
    cz += E.z[e];
    slowest = Math.min(slowest, E.def(e).speed);
    maxR = Math.max(maxR, E.radius[e]);
    kinds.add(E.type[e]);
  }
  cx /= n;
  cz /= n;
  const gx = clamp(c.x!, 4, MAP - 4);
  const gz = clamp(c.z!, 4, MAP - 4);
  let dx = gx - cx;
  let dz = gz - cz;
  const l = Math.sqrt(dx * dx + dz * dz);
  if (l < 0.5) { dx = 0; dz = 1; } else { dx /= l; dz /= l; }
  const order = [...units].sort((a, b) => rank(sim, a) - rank(sim, b) || (E.x[a] * -dz + E.z[a] * dx) - (E.x[b] * -dz + E.z[b] * dx) || a - b);
  const cols = Math.max(1, Math.min(12, Math.ceil(Math.sqrt(n * 2))));
  const gap = Math.max(1.5, maxR * 1.7 + 0.35);
  // Tight groups keep pace with their slowest member; scattered ones just converge.
  const spread = units.reduce((m, e) => Math.max(m, dist(E.x[e], E.z[e], cx, cz)), 0);
  const cap = kinds.size > 1 && spread < 16 && kind !== 'fmove' ? slowest * 1.2 : 0;
  for (let r = 0; r * cols < n; r++) {
    const row = order.slice(r * cols, r * cols + cols);
    row.sort((a, b) => (E.x[a] * -dz + E.z[a] * dx) - (E.x[b] * -dz + E.z[b] * dx) || a - b);
    row.forEach((e, i) => {
      const side = (i - (row.length - 1) / 2) * gap;
      const back = (r - (Math.ceil(n / cols) - 1) / 2) * gap;
      let x = gx - dz * side - dx * back;
      let z = gz + dx * side - dz * back;
      const d = E.def(e);
      if (!d.hover) {
        const cls = d.radius > 0.95 ? 2 : 1;
        // Slots that fall on a cliff or across a wall collapse toward the goal.
        const from = c.q && E.orders[e].length ? E.orders[e][E.orders[e].length - 1] : { x: E.x[e], z: E.z[e] };
        const g = sim.nav.nearest(gx, gz, cls, from.x, from.z);
        const ggx = g >= 0 ? (g % MAP) + 0.5 : gx;
        const ggz = g >= 0 ? Math.floor(g / MAP) + 0.5 : gz;
        if (n > 1 || g < 0 || dist(ggx, ggz, gx, gz) > 0.8) {
          const s = sim.nav.nearest(clamp(x, 4, MAP - 4), clamp(z, 4, MAP - 4), cls, ggx, ggz, 8);
          if (s >= 0 && sim.nav.los(ggx, ggz, (s % MAP) + 0.5, Math.floor(s / MAP) + 0.5, 1)) { x = (s % MAP) + 0.5; z = Math.floor(s / MAP) + 0.5; } else { x = ggx; z = ggz; }
        }
      } else { x = clamp(x, 4, MAP - 4); z = clamp(z, 4, MAP - 4); }
      const o = sim.order(kind, x, z);
      o.gx = gx;
      o.gz = gz;
      o.cap = cap;
      if (kind === 'patrol') { o.ox = E.x[e]; o.oz = E.z[e]; }
      give(sim, e, o, !!c.q);
    });
  }
}

/** Front rows first. */
function rank(sim: Sim, e: number): number {
  const d = sim.e.def(e);
  if (d.worker) return 6;
  if (!d.weapon) return 5;
  if (d.weapon.kind === 'melee') return d.tags.includes('armored') ? 0 : 1;
  if (d.weapon.minRange) return 4;
  return d.tags.includes('massive') ? 0 : 2 + (d.energy ? 1 : 0);
}

