import { LARGE, N, SMALL } from '../navigation/navgrid';
import { MAP } from '../world/glassRavine';
import { clamp, heading, wrapAngle } from './dmath';
import type { Sim } from './sim';
import { DT, K_UNIT, MAX_ENT } from './state';

const wp = { x: 0, z: 0 };
const pushX = new Float64Array(MAX_ENT);
const pushZ = new Float64Array(MAX_ENT);
const scratch: number[] = [];

export const clearanceClass = (radius: number): number => (radius > 0.95 ? LARGE : SMALL);

/** Units that cannot translate at the moment, whatever they were ordered to do. */
export function rooted(sim: Sim, e: number): boolean {
  const E = sim.e;
  const d = E.def(e);
  if (E.wind[e] > 0) return true;
  if (E.mode[e] && d.id === 'carapace') return true;
  return E.deploy[e] > 0;
}

/**
 * Sets this tick's desired direction toward a point, using a straight line when one is walkable
 * and a shared flow field otherwise. Returns 'there', 'going' or 'stuck'.
 */
export function steer(sim: Sim, e: number, tx: number, tz: number, stop: number, gx = tx, gz = tz, targetSlot = -1): 'there' | 'going' | 'stuck' {
  const E = sim.e;
  const d = E.def(e);
  const x = E.x[e];
  const z = E.z[e];
  let dx = tx - x;
  let dz = tz - z;
  const dd = Math.sqrt(dx * dx + dz * dz);
  if (dd <= stop) { E.stall[e] = 0; return 'there'; }
  if (E.deploy[e] > 0) { if (!E.mode[e] && E.wind[e] === 0) E.deploy[e]--; return 'going'; } // pack up first
  if (rooted(sim, e)) return 'going';
  let last = true;
  if (!d.hover) {
    const cls = clearanceClass(E.radius[e]);
    const key = Math.round(tx * 8) * 4096 + Math.round(tz * 8) + 1;
    const ex = E.wpX[e] - x;
    const ez = E.wpZ[e] - z;
    const reached = ex * ex + ez * ez < 0.8;
    if (E.wpKey[e] !== key || reached || (sim.tick + e) % 8 === 0) {
      E.wpKey[e] = key;
      if (dd < 40 && sim.nav.los(x, z, tx, tz, cls)) {
        E.wpX[e] = tx;
        E.wpZ[e] = tz;
        E.wpOk[e] = 2;
      } else {
        const g = targetSlot >= 0 ? Math.floor(E.z[targetSlot]) * N + Math.floor(E.x[targetSlot]) : sim.nav.nearest(gx, gz, cls, x, z);
        if (g < 0) return 'stuck';
        const f = sim.nav.field(g % N, Math.floor(g / N), cls, targetSlot >= 0 ? targetSlot + 1 : 0);
        if (f) {
          if (!sim.nav.waypoint(f, x, z, wp)) return 'stuck';
          E.wpX[e] = wp.x;
          E.wpZ[e] = wp.z;
          E.wpOk[e] = 1;
          // Close to the shared goal with no line to the personal slot: the goal is good enough.
          const ax = wp.x - x;
          const az = wp.z - z;
          if (targetSlot < 0 && ax * ax + az * az < 0.3 && Math.floor(z) * N + Math.floor(x) === g) return 'there';
        } else if (!E.wpOk[e]) return 'going';
      }
    }
    last = E.wpOk[e] === 2;
    dx = E.wpX[e] - x;
    dz = E.wpZ[e] - z;
  }
  const l = Math.sqrt(dx * dx + dz * dz);
  if (l < 0.02) return E.wpOk[e] === 2 ? 'there' : 'going';
  E.want[e] = 1;
  E.dirX[e] = dx / l;
  E.dirZ[e] = dz / l;
  // Ease into the final point instead of overshooting it.
  E.slowTo[e] = last ? Math.max(1.2, l * 5) : 0;
  return 'going';
}

/** Walks up to a structure or resource node. */
export function steerToEntity(sim: Sim, e: number, t: number, gap: number): 'there' | 'going' | 'stuck' {
  const E = sim.e;
  if (sim.gap(e, t) <= gap) { E.stall[e] = 0; return 'there'; }
  if (E.size[t] > 0 && E.kind[t] !== K_UNIT) {
    const h = E.size[t] / 2 + E.radius[e] * 0.9;
    const px = clamp(E.x[e], E.x[t] - h, E.x[t] + h);
    const pz = clamp(E.z[e], E.z[t] - h, E.z[t] + h);
    return steer(sim, e, px, pz, 0.05, E.x[t], E.z[t], sim.nav.occ[Math.floor(E.z[t]) * N + Math.floor(E.x[t])] === t + 1 ? t : -1);
  }
  return steer(sim, e, E.x[t], E.z[t], 0.05);
}

export function unitSpeed(sim: Sim, e: number): number {
  const E = sim.e;
  const d = E.def(e);
  let s = d.speed;
  if (E.capSpd[e] > 0 && s > E.capSpd[e]) s = E.capSpd[e];
  if (d.id === 'bulwark' && E.mode[e]) s *= 0.3;
  if (E.slowUntil[e] > sim.tick) s *= 0.75;
  if (E.frenzy[e] & 1) s *= 1.3;
  if (E.frenzy[e] & 2) s *= 1.1; // rooted ground
  return s;
}

const isHarvesting = (sim: Sim, e: number) => {
  const o = sim.e.orders[e][0];
  return o !== undefined && (o.k === 'gather' || o.k === 'return');
};

export function stepMovement(sim: Sim): void {
  const E = sim.e;
  const near = scratch;
  // 1. steering with look-ahead avoidance
  for (let e = 0; e < E.high; e++) {
    if (E.kind[e] !== K_UNIT) continue;
    const d = E.def(e);
    pushX[e] = pushZ[e] = 0;
    if (E.ghost[e] > 0) E.ghost[e]--;
    if (E.want[e] !== 1) {
      E.speed[e] = Math.max(0, E.speed[e] - d.accel * 1.5 * DT);
      if (E.speed[e] > 0) { E.x[e] += E.dirX[e] * E.speed[e] * DT * 0.5; E.z[e] += E.dirZ[e] * E.speed[e] * DT * 0.5; }
      continue;
    }
    let dx = E.dirX[e];
    let dz = E.dirZ[e];
    const ghost = E.ghost[e] > 0 || (d.worker && isHarvesting(sim, e));
    if (!ghost) {
      const look = 2.2 + E.radius[e];
      sim.near(E.x[e], E.z[e], look + 1, near);
      let side = 0;
      for (const o of near) {
        if (o === e || E.kind[o] !== K_UNIT || E.def(o).hover !== d.hover || E.ghost[o] > 0) continue;
        const rx = E.x[o] - E.x[e];
        const rz = E.z[o] - E.z[e];
        const ahead = rx * dx + rz * dz;
        if (ahead <= 0 || ahead > look + E.radius[o]) continue;
        // Same-direction traffic flows; only react to slower or opposing neighbours.
        if (E.want[o] === 1 && E.dirX[o] * dx + E.dirZ[o] * dz > 0.5 && E.speed[o] > E.speed[e] * 0.8) continue;
        const lat = rx * dz - rz * dx; // positive: neighbour is to one side
        const need = E.radius[e] + E.radius[o] + 0.12;
        if (lat > need || lat < -need) continue;
        const w = 1 - ahead / (look + E.radius[o] + 0.01);
        side += (lat > 0.02 || (lat >= -0.02 && ((e ^ o) & 1) === 0) ? -1 : 1) * w * (1 - Math.abs(lat) / need * 0.5);
      }
      if (side !== 0) {
        const s = clamp(side * 1.5, -1.3, 1.3);
        const nx = dx + dz * s;
        const nz = dz - dx * s;
        const l = Math.sqrt(nx * nx + nz * nz);
        dx = nx / l;
        dz = nz / l;
      }
    }
    const want = heading(dx, dz);
    const diff = wrapAngle(want - E.facing[e]);
    const maxTurn = d.turn * DT;
    E.facing[e] = wrapAngle(E.facing[e] + clamp(diff, -maxTurn, maxTurn));
    const off = Math.abs(diff);
    let top = unitSpeed(sim, e) * (off > 1.6 ? 0.15 : off > 0.8 ? 0.55 : 1);
    if (E.slowTo[e] > 0 && top > E.slowTo[e]) top = E.slowTo[e];
    const a = d.accel * DT;
    E.speed[e] = E.speed[e] < top ? Math.min(top, E.speed[e] + a) : Math.max(top, E.speed[e] - a * 2);
    E.dirX[e] = dx;
    E.dirZ[e] = dz;
    const ox = E.x[e];
    const oz = E.z[e];
    E.x[e] = ox + dx * E.speed[e] * DT;
    E.z[e] = oz + dz * E.speed[e] * DT;
  }

  // 2. overlap resolution
  sim.rebuildHash();
  for (let e = 0; e < E.high; e++) {
    if (E.kind[e] !== K_UNIT) continue;
    const d = E.def(e);
    const harv = d.worker && isHarvesting(sim, e);
    sim.near(E.x[e], E.z[e], E.radius[e] + 1.45, near);
    for (const o of near) {
      if (o <= e || E.kind[o] !== K_UNIT) continue;
      const od = E.def(o);
      if (od.hover !== d.hover) continue;
      if (harv && od.worker && isHarvesting(sim, o)) continue;
      if ((E.ghost[e] > 0 || E.ghost[o] > 0) && E.owner[e] === E.owner[o]) continue;
      let dx = E.x[o] - E.x[e];
      let dz = E.z[o] - E.z[e];
      const need = E.radius[e] + E.radius[o];
      const d2 = dx * dx + dz * dz;
      if (d2 >= need * need) continue;
      let l = Math.sqrt(d2);
      if (l < 0.001) { dx = (e & 1) ? 1 : -1; dz = (o & 1) ? 1 : -1; l = 1.414; }
      const over = (need - (d2 < 0.000001 ? 0 : l)) * 0.7;
      const me = mobility(sim, e);
      const mo = mobility(sim, o);
      const share = me / (me + mo);
      const ux = dx / l;
      const uz = dz / l;
      pushX[e] -= ux * over * share;
      pushZ[e] -= uz * over * share;
      pushX[o] += ux * over * (1 - share);
      pushZ[o] += uz * over * (1 - share);
    }
  }

  // 3. apply, collide with the world, detect stalls
  for (let e = 0; e < E.high; e++) {
    if (E.kind[e] !== K_UNIT) continue;
    const d = E.def(e);
    E.x[e] = clamp(E.x[e] + clamp(pushX[e], -0.5, 0.5), 3.5, MAP - 3.5);
    E.z[e] = clamp(E.z[e] + clamp(pushZ[e], -0.5, 0.5), 3.5, MAP - 3.5);
    if (!d.hover) collideWorld(sim, e);
    if (E.want[e] === 1) {
      // progress along the intended direction, measured against the waypoint
      const wx = d.hover ? E.x[e] : E.wpX[e] - E.x[e];
      const wz = d.hover ? E.z[e] : E.wpZ[e] - E.z[e];
      const key = Math.sqrt(wx * wx + wz * wz);
      const moved = Math.abs(pushX[e]) + Math.abs(pushZ[e]) > E.speed[e] * DT * 0.6 || E.speed[e] < d.speed * 0.2;
      if (moved && key > 0.3) E.stall[e]++; else if (E.stall[e] > 0) E.stall[e]--;
      if (E.stall[e] > 40 && E.stall[e] % 40 === 0) { E.ghost[e] = 24; E.wpKey[e] = 0; }
    }
    E.want[e] = 0;
    E.slowTo[e] = 0;
  }
}

function mobility(sim: Sim, e: number): number {
  const E = sim.e;
  if (E.want[e] === 1) return 1;
  if (E.wind[e] > 0 || E.cd[e] > 0 || E.deploy[e] > 0 || E.mode[e] || E.orders[e][0]?.k === 'hold') return 0.08;
  return 0.6;
}

function collideWorld(sim: Sim, e: number): void {
  const E = sim.e;
  const nav = sim.nav;
  const r = E.radius[e];
  let x = E.x[e];
  let z = E.z[e];
  const ci = Math.floor(x);
  const cj = Math.floor(z);
  if (nav.blockedCell(ci, cj)) {
    // Inside a new building or pushed over an edge: hop to the closest legal cell, a bit per tick.
    const k = nav.nearest(x, z, SMALL, -1, -1, 12);
    if (k >= 0) {
      const tx = (k % N) + 0.5;
      const tz = Math.floor(k / N) + 0.5;
      const l = Math.max(0.001, Math.sqrt((tx - x) * (tx - x) + (tz - z) * (tz - z)));
      const s = Math.min(l, 0.45);
      E.x[e] = x + ((tx - x) / l) * s;
      E.z[e] = z + ((tz - z) / l) * s;
    }
    return;
  }
  const n = Math.ceil(r);
  for (let j = cj - n; j <= cj + n; j++) for (let i = ci - n; i <= ci + n; i++) {
    if (!nav.blockedCell(i, j)) continue;
    const px = clamp(x, i, i + 1);
    const pz = clamp(z, j, j + 1);
    const dx = x - px;
    const dz = z - pz;
    const d2 = dx * dx + dz * dz;
    if (d2 >= r * r || d2 === 0) continue;
    const l = Math.sqrt(d2);
    x += (dx / l) * (r - l);
    z += (dz / l) * (r - l);
  }
  if (!nav.blockedCell(Math.floor(x), Math.floor(z))) { E.x[e] = x; E.z[e] = z; }
}
