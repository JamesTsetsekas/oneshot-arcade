import { ABILITIES, ability, DEFS, faction } from '../faction-data';
import { acquire, canHit, engage, weaponRange } from './combat';
import { dcos, dist, dsin, heading, wrapAngle } from './dmath';
import { harvest } from './economy';
import { steer, steerToEntity } from './movement';
import type { Sim } from './sim';
import { DT, K_SPIKE, K_STRUCT, K_UNIT, T_PYLON, T_SPIKE, ticks, type Order } from './state';

const scratch: number[] = [];

/** Finishes the current order and moves on to the next queued one. */
export function finish(sim: Sim, e: number): void {
  const E = sim.e;
  E.orders[e].shift();
  E.anchorX[e] = E.x[e];
  E.anchorZ[e] = E.z[e];
  E.stall[e] = 0;
  E.wpKey[e] = 0;
  E.wpOk[e] = 0;
  E.target[e] = 0;
  E.work[e] = 0;
}

const LEASH = 11;

export function think(sim: Sim, e: number): void {
  const E = sim.e;
  if (E.kind[e] === K_STRUCT) { turret(sim, e); return; }
  passive(sim, e);
  if (E.wind[e] > 0) return;
  const o = E.orders[e][0];
  E.capSpd[e] = o ? o.cap : 0;
  if (!o) { idle(sim, e, false); return; }
  switch (o.k) {
    case 'move':
    case 'fmove':
      if (travel(sim, e, o)) finish(sim, e);
      break;
    case 'amove':
      if (!fight(sim, e, acquireRadius(sim, e)) && !support(sim, e) && travel(sim, e, o)) finish(sim, e);
      break;
    case 'patrol':
      if (!fight(sim, e, acquireRadius(sim, e)) && !support(sim, e) && travel(sim, e, o)) {
        if (E.orders[e].length > 1) finish(sim, e);
        else { const { x, z } = o; o.x = o.gx = o.ox; o.z = o.gz = o.oz; o.ox = x; o.oz = z; E.wpKey[e] = 0; }
      }
      break;
    case 'hold':
      idle(sim, e, true);
      break;
    case 'attack': {
      const t = E.slot(o.t);
      if (t < 0) { finish(sim, e); break; }
      if (!canHit(sim, e, t)) {
        // Lost sight: walk to the last known position, then give up.
        if (E.def(e).weapon && !sim.sees(E.owner[e], t)) { o.k = 'amove'; o.t = 0; o.gx = o.x; o.gz = o.z; } else finish(sim, e);
        break;
      }
      o.x = E.x[t];
      o.z = E.z[t];
      pursue(sim, e, t);
      break;
    }
    case 'guard': {
      const t = E.slot(o.t);
      if (t < 0) { finish(sim, e); break; }
      if (fight(sim, e, acquireRadius(sim, e)) || support(sim, e)) break;
      if (sim.gap(e, t) > 2.2) steerToEntity(sim, e, t, 2);
      break;
    }
    case 'gather':
    case 'return':
      harvest(sim, e, o);
      break;
    case 'build':
      build(sim, e, o);
      break;
    case 'assist':
    case 'repair':
      repair(sim, e, o);
      break;
    case 'cast':
      castOrder(sim, e, o);
      break;
    case 'capture': {
      const t = E.slot(o.t);
      if (t < 0 || E.type[t] !== T_PYLON || E.captureBy[t] === E.owner[e]) { finish(sim, e); break; }
      if (!fight(sim, e, acquireRadius(sim, e))) steerToEntity(sim, e, t, 1.4);
      break;
    }
  }
}

function acquireRadius(sim: Sim, e: number): number {
  return Math.max(8.5, weaponRange(sim, e) + 1.5);
}

/** Point travel with crowd-aware arrival, so large groups settle instead of jostling. */
function travel(sim: Sim, e: number, o: Order): boolean {
  const E = sim.e;
  const r = steer(sim, e, o.x, o.z, 0.2, o.gx, o.gz);
  if (r === 'there') return true;
  if (r === 'stuck') { sim.alert(E.owner[e], 'path', E.x[e], E.z[e], 3); return true; }
  const d = dist(E.x[e], E.z[e], o.x, o.z);
  if (d < Math.min(8, E.stall[e] * 0.12)) return true;
  return E.stall[e] > 260;
}

/** Chase and attack one specific target. */
function pursue(sim: Sim, e: number, t: number): void {
  const E = sim.e;
  if (E.mode[e] && E.def(e).id === 'carapace') return;
  const r = engage(sim, e, t);
  if (r === 'far') {
    if (E.size[t] > 0) steerToEntity(sim, e, t, weaponRange(sim, e) * 0.98);
    else steer(sim, e, E.x[t], E.z[t], 0.1);
  } else if (r === 'close' && E.deploy[e] === 0) {
    // inside minimum range: back away
    const l = Math.max(0.1, dist(E.x[e], E.z[e], E.x[t], E.z[t]));
    steer(sim, e, E.x[e] + ((E.x[e] - E.x[t]) / l) * 3, E.z[e] + ((E.z[e] - E.z[t]) / l) * 3, 0.1);
  }
}

/** Automatic target acquisition. Returns true while a target is being engaged. */
function fight(sim: Sim, e: number, radius: number): boolean {
  const E = sim.e;
  const d = E.def(e);
  if (!d.weapon || d.worker) return false;
  if (E.mode[e] && d.id === 'carapace') return false;
  let t = E.slot(E.target[e]);
  if (t >= 0 && (!canHit(sim, e, t) || sim.gap(e, t) > radius * 1.25)) { t = -1; E.target[e] = 0; }
  if (t < 0 || (sim.tick + e) % 6 === 0) t = acquire(sim, e, radius);
  if (t < 0) return false;
  E.target[e] = E.id(t);
  pursue(sim, e, t);
  return true;
}

function idle(sim: Sim, e: number, hold: boolean): void {
  const E = sim.e;
  const d = E.def(e);
  if (d.weapon && !d.worker) {
    const r = hold ? weaponRange(sim, e) : acquireRadius(sim, e);
    const away = dist(E.x[e], E.z[e], E.anchorX[e], E.anchorZ[e]);
    if (hold || away < LEASH) {
      if (fight(sim, e, r)) return;
      // Answer attackers we can see even when they outrange our normal alertness.
      const h = E.slot(E.hurtBy[e]);
      if (!hold && h >= 0 && sim.tick - E.hurtAt[e] < 40 && E.kind[h] === K_UNIT && canHit(sim, e, h) && sim.gap(e, h) < 19) { E.target[e] = E.id(h); pursue(sim, e, h); return; }
    } else E.target[e] = 0;
    if (!hold && away > 2.5 && !E.mode[e]) steer(sim, e, E.anchorX[e], E.anchorZ[e], 1);
    return;
  }
  if (!hold) support(sim, e);
}

/** Mender Rigs look for damaged machines on their own. */
function support(sim: Sim, e: number): boolean {
  const E = sim.e;
  if (E.def(e).id !== 'menderrig' || E.silencedUntil[e] > sim.tick || E.energy[e] < 1) { E.helping[e] = 0; return false; }
  let t = E.slot(E.helping[e]);
  const valid = (o: number) => o >= 0 && o !== e && E.owner[o] === E.owner[e] && E.kind[o] === K_UNIT && E.hp[o] < E.maxHp[o] && E.def(o).tags.includes('mech');
  if (!valid(t) || (sim.tick + e) % 20 === 0) {
    t = -1;
    let bestS = Infinity;
    for (const o of sim.near(E.x[e], E.z[e], 11, scratch)) {
      if (!valid(o)) continue;
      const s = sim.gap(e, o) + (E.hp[o] / E.maxHp[o]) * 8;
      if (s < bestS) { bestS = s; t = o; }
    }
  }
  if (t < 0) { E.helping[e] = 0; return false; }
  E.helping[e] = E.id(t);
  if (sim.gap(e, t) > 4.5) { steer(sim, e, E.x[t], E.z[t], 0.5); return true; }
  E.aim[e] = E.facing[e] = wrapAngle(E.facing[e] + Math.max(-0.3, Math.min(0.3, wrapAngle(heading(E.x[t] - E.x[e], E.z[t] - E.z[e]) - E.facing[e]))));
  E.hp[t] = Math.min(E.maxHp[t], E.hp[t] + 11 * DT);
  E.energy[e] = Math.max(0, E.energy[e] - 5 * DT);
  E.foughtAt[e] = sim.tick;
  return true;
}

function turret(sim: Sim, e: number): void {
  const E = sim.e;
  if (!E.def(e).weapon || E.progress[e] < 1 || E.wind[e] > 0) return;
  let t = E.slot(E.target[e]);
  if (t >= 0 && (!canHit(sim, e, t) || sim.gap(e, t) > weaponRange(sim, e))) t = -1;
  if (t < 0 || (sim.tick + e) % 8 === 0) t = acquire(sim, e, weaponRange(sim, e));
  if (t >= 0) engage(sim, e, t); else E.target[e] = 0;
}

/** Regeneration, energy, faction ground effects. Heavier queries run every 8 ticks. */
function passive(sim: Sim, e: number): void {
  const E = sim.e;
  const d = E.def(e);
  if (d.energy && E.energy[e] < d.energy) E.energy[e] = Math.min(d.energy, E.energy[e] + 1.6 * DT);
  if ((sim.tick + e) % 8 !== 0) return;
  let f = 0;
  if (d.faction === 'chorus') {
    const rooted = sim.inField(E.owner[e], E.x[e], E.z[e]);
    if (rooted) f |= 2;
    const calm = sim.tick - E.hurtAt[e] > 100 && sim.tick - E.foughtAt[e] > 60;
    if (calm && E.hp[e] < E.maxHp[e]) E.hp[e] = Math.min(E.maxHp[e], E.hp[e] + (rooted ? 3 : 0.8) * 8 * DT);
    if (d.id === 'thornling') {
      for (const o of sim.near(E.x[e], E.z[e], 9, scratch)) {
        if (E.kind[o] === K_UNIT && E.owner[o] !== E.owner[e] && E.hp[o] < E.maxHp[o] * 0.65 && sim.sees(E.owner[e], o)) { f |= 1; break; }
      }
    }
    if (d.id === 'crownbeast') {
      for (const o of sim.near(E.x[e], E.z[e], 8, scratch)) {
        if (E.kind[o] === K_UNIT && E.owner[o] === E.owner[e] && E.hp[o] < E.maxHp[o] && sim.tick - E.hurtAt[o] > 60) E.hp[o] = Math.min(E.maxHp[o], E.hp[o] + 5 * 8 * DT);
      }
    }
  }
  E.frenzy[e] = f;
}

// ── construction ─────────────────────────────────────────────────────────

function build(sim: Sim, e: number, o: Order): void {
  const E = sim.e;
  const d = DEFS[o.a];
  const p = E.owner[e];
  if (o.t) { // foundation exists: Chorus lingers briefly, Helix switches to assist
    if (sim.tick >= o.ox) { finish(sim, e); }
    return;
  }
  const h = d.radius + E.radius[e];
  const dx = Math.max(Math.abs(E.x[e] - o.x) - h, 0);
  const dz = Math.max(Math.abs(E.z[e] - o.z) - h, 0);
  if (dx * dx + dz * dz > 0.8) {
    const v = d.tap ? sim.ventAt(o.x, o.z) : -1;
    const r = v >= 0 ? steerToEntity(sim, e, v, 0.5) : steer(sim, e, o.x, o.z, 0.3);
    if (r === 'stuck' || E.stall[e] > 260) { sim.alert(p, 'path', E.x[e], E.z[e], 3); finish(sim, e); }
    return;
  }
  const P = sim.players[p];
  const why = sim.placement(p, d, o.x, o.z);
  if (why) { sim.alert(p, 'placement', o.x, o.z, 1, why); finish(sim, e); return; }
  if (P.ore < d.ore) { sim.alert(p, 'ore', o.x, o.z, 2); finish(sim, e); return; }
  if (P.flux < d.flux) { sim.alert(p, 'flux', o.x, o.z, 2); finish(sim, e); return; }
  P.ore -= d.ore;
  P.flux -= d.flux;
  let vent = -1;
  if (d.tap) { vent = sim.ventAt(o.x, o.z); sim.occupy(vent, false); }
  const s = sim.spawnStructure(d, p, vent >= 0 ? E.x[vent] : o.x, vent >= 0 ? E.z[vent] : o.z, false, o.f);
  if (vent >= 0) { E.link[s] = E.id(vent); E.link[vent] = E.id(s); }
  sim.emit({ k: 'place', x: E.x[s], z: E.z[s], p: -1, id: E.id(s), type: d.idx, owner: p });
  if (d.dropoff && !P.stats.firstExpansion) P.stats.firstExpansion = sim.tick;
  if (d.dropoff) sim.mark(p, 'expand', d.id);
  if (faction(P.faction).builderStays) { o.k = 'assist'; o.t = E.id(s); }
  else { o.t = E.id(s); o.ox = sim.tick + ticks(1); }
}

/** Shared by Helix construction, resuming a foundation, and repair. */
function repair(sim: Sim, e: number, o: Order): void {
  const E = sim.e;
  const t = E.slot(o.t);
  if (t < 0 || E.owner[t] !== E.owner[e]) { finish(sim, e); return; }
  const isStruct = E.kind[t] === K_STRUCT;
  const unfinished = isStruct && E.progress[t] < 1;
  if (!unfinished && (E.hp[t] >= E.maxHp[t] || !E.def(t).tags.includes('mech'))) { finish(sim, e); return; }
  const r = steerToEntity(sim, e, t, 0.9);
  if (r === 'stuck' || E.stall[e] > 260) { finish(sim, e); return; }
  if (r !== 'there') return;
  E.facing[e] = heading(E.x[t] - E.x[e], E.z[t] - E.z[e]);
  E.work[e] = 1;
  if (unfinished) E.builders[t]++;
  else {
    const P = sim.players[E.owner[e]];
    const heal = Math.min(16 * DT, E.maxHp[t] - E.hp[t]);
    if (P.ore < heal * 0.15) { sim.alert(E.owner[e], 'ore', E.x[e], E.z[e], 4); return; }
    P.ore -= heal * 0.15;
    E.hp[t] += heal;
  }
}

// ── abilities ────────────────────────────────────────────────────────────

function castOrder(sim: Sim, e: number, o: Order): void {
  const E = sim.e;
  const a = ABILITIES[o.a];
  const range = a.range ?? 3;
  if (a.target === 'structure') {
    const t = E.slot(o.t);
    if (t < 0) { finish(sim, e); return; }
    if (steerToEntity(sim, e, t, range) !== 'there') { if (E.stall[e] > 200) finish(sim, e); return; }
  } else if (a.target === 'grove') {
    // walk to the closest own grove first
    let g = -1;
    let best = Infinity;
    for (let s = 0; s < E.high; s++) if (E.kind[s] === K_STRUCT && E.owner[s] === E.owner[e] && E.progress[s] >= 1 && E.def(s).field > 0) { const d = sim.gap(e, s); if (d < best) { best = d; g = s; } }
    if (g < 0) { finish(sim, e); return; }
    if (steerToEntity(sim, e, g, range - 2) !== 'there') return;
  } else if (a.target === 'ground' && dist(E.x[e], E.z[e], o.x, o.z) > range) {
    if (steer(sim, e, o.x, o.z, range * 0.95) === 'stuck' || E.stall[e] > 200) finish(sim, e);
    return;
  }
  cast(sim, e, o.a, o.x, o.z, o.t);
  finish(sim, e);
}

/** '' when the ability can be used now, else a reason code. */
export function castProblem(sim: Sim, e: number, a: number): '' | 'cooldown' | 'flux' | 'energy' | 'silenced' {
  const E = sim.e;
  const ab = ABILITIES[a];
  const slot = E.def(e).abilities.indexOf(ab.id);
  if (E.silencedUntil[e] > sim.tick) return 'silenced';
  if (E.abilityCd[e * 2 + slot] > sim.tick) return 'cooldown';
  if (ab.flux && sim.players[E.owner[e]].flux < ab.flux) return 'flux';
  if (ab.energy && E.energy[e] < ab.energy) return 'energy';
  return '';
}

export function cast(sim: Sim, e: number, a: number, x: number, z: number, tid: number): boolean {
  const E = sim.e;
  const ab = ABILITIES[a];
  const p = E.owner[e];
  const slot = E.def(e).abilities.indexOf(ab.id);
  const why = castProblem(sim, e, a);
  if (slot < 0 || why) { if (why && why !== 'cooldown') sim.alert(p, why, E.x[e], E.z[e], 1.5); return false; }
  switch (ab.id) {
    case 'brace':
    case 'curl':
    case 'emplace':
      E.mode[e] = E.mode[e] ? 0 : 1;
      if (ab.id === 'emplace' && E.mode[e]) { E.foughtAt[e] = sim.tick; E.deploy[e] = Math.max(1, E.deploy[e]); }
      break;
    case 'weld': {
      const t = E.slot(tid);
      if (t < 0 || E.kind[t] !== K_STRUCT || E.owner[t] !== p || E.progress[t] < 1 || E.weld[t] > sim.tick) return false;
      E.weld[t] = sim.tick + ticks(ab.duration!);
      x = E.x[t];
      z = E.z[t];
      break;
    }
    case 'spike': {
      const s = sim.alloc(K_SPIKE, T_SPIKE, p, x, z);
      E.hp[s] = E.maxHp[s] = 30;
      E.radius[s] = 0.4;
      E.expires[s] = sim.tick + ticks(ab.duration!);
      break;
    }
    case 'rootstep': {
      const t = E.slot(tid);
      if (t < 0 || E.owner[t] !== p || E.kind[t] !== K_STRUCT || E.def(t).field <= 0 || E.progress[t] < 1) return false;
      sim.emit({ k: 'rootstep', x: E.x[e], z: E.z[e], p: -1, id: E.id(e) });
      const ang = ((e * 5) % 16) * 0.3927;
      const r = E.radius[t] + 1.6;
      const k = sim.nav.nearest(E.x[t] + dsin(ang) * r, E.z[t] + dcos(ang) * r, 1);
      if (k < 0) return false;
      E.x[e] = (k % 160) + 0.5;
      E.z[e] = Math.floor(k / 160) + 0.5;
      x = E.x[e];
      z = E.z[e];
      break;
    }
    case 'mend':
      sim.zones.push({ id: sim.newId(), kind: 'mend', owner: p, x, z, r: ab.radius!, born: sim.tick, active: sim.tick + 4, end: sim.tick + ticks(ab.duration!) + 4, type: E.type[e], src: E.id(e), dmg: 10 });
      break;
    case 'silence':
      sim.zones.push({ id: sim.newId(), kind: 'silence', owner: p, x, z, r: ab.radius!, born: sim.tick, active: sim.tick + ticks(1), end: sim.tick + ticks(1 + ab.duration!), type: E.type[e], src: E.id(e), dmg: 0 });
      break;
  }
  if (ab.flux) sim.players[p].flux -= ab.flux;
  if (ab.energy) E.energy[e] -= ab.energy;
  E.abilityCd[e * 2 + slot] = sim.tick + ticks(ab.cooldown);
  sim.emit({ k: 'cast', x, z, p: -1, id: E.id(e), type: E.type[e], s: ab.id, n: E.mode[e] });
  return true;
}

export const abilityIndex = (id: string): number => ABILITIES.indexOf(ability(id));
