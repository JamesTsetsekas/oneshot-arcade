import { DEFS, UPGRADE_ARMOR, UPGRADE_ATTACK, type Tag, type WeaponDef } from '../faction-data';
import { dcos, dist, dsin, heading, wrapAngle, clamp } from './dmath';
import type { Sim } from './sim';
import { DT, K_NODE, K_NONE, K_SPIKE, K_STRUCT, K_UNIT, T_BARRIER, ticks, type Projectile } from './state';

const scratch: number[] = [];
const scratch2: number[] = [];

export function weaponRange(sim: Sim, e: number): number {
  const w = sim.e.def(e).weapon;
  if (!w) return 0;
  return w.range + (sim.e.mode[e] && sim.e.def(e).id === 'bulwark' ? 3 : 0);
}

/** Rules of engagement: can weapon owner `e` legally damage `t` right now? */
export function canHit(sim: Sim, e: number, t: number): boolean {
  const E = sim.e;
  const w = E.def(e).weapon;
  if (!w || t < 0 || E.kind[t] === K_NONE || E.owner[t] === E.owner[e]) return false;
  if (E.kind[t] === K_NODE) return E.type[t] === T_BARRIER;
  if (E.kind[t] === K_SPIKE) return sim.sees(E.owner[e], t) && w.kind !== 'eruption';
  if (E.kind[t] === K_UNIT && E.def(t).hover && (w.groundOnly || w.kind === 'melee')) return false;
  return sim.sees(E.owner[e], t);
}

/** Best target within `radius` (edge to edge). Lower score wins; ties resolve by slot order. */
export function acquire(sim: Sim, e: number, radius: number): number {
  const E = sim.e;
  const d = E.def(e);
  const w = d.weapon;
  if (!w) return -1;
  const cands = sim.near(E.x[e], E.z[e], radius + 5, scratch);
  const range = weaponRange(sim, e);
  let best = -1;
  let bestS = Infinity;
  for (const t of cands) {
    if (E.kind[t] === K_NODE || E.owner[t] === E.owner[e] || !canHit(sim, e, t)) continue;
    const g = sim.gap(e, t);
    if (g > radius || (w.minRange && g < w.minRange)) continue;
    if (w.cone && Math.abs(wrapAngle(heading(E.x[t] - E.x[e], E.z[t] - E.z[e]) - E.facing[e])) > w.cone) continue;
    let s = g;
    if (g <= range) s -= 5;
    if (E.kind[t] === K_SPIKE) s += 6;
    else {
      const td = E.def(t);
      if (E.kind[t] === K_STRUCT) s += td.weapon ? 1 : w.bonus?.structure ? 5 : 11;
      else if (td.worker) s += 4;
      else if (!td.weapon) s += 2;
      if (w.bonus) for (const tag of td.tags) if (tag !== 'structure' && w.bonus[tag]) s -= 2;
      if (d.id === 'needlepod' && td.hover) s -= 20;
      if (E.kind[t] === K_UNIT && E.hp[t] < E.maxHp[t] * 0.4) s -= 1.5;
      if (E.mode[t] && td.id === 'carapace') s += 5;
    }
    if (E.id(t) === E.hurtBy[e] && sim.tick - E.hurtAt[e] < 60) s -= 3;
    if (E.id(t) === E.target[e]) s -= 2; // stick with a target rather than flicker
    if (s < bestS) { bestS = s; best = t; }
  }
  return best;
}

/**
 * Attack if possible, otherwise report what is missing. Movement stays with the caller so a
 * player order is never overridden here.
 */
export function engage(sim: Sim, e: number, t: number): 'attacking' | 'far' | 'close' {
  const E = sim.e;
  const w = E.def(e).weapon!;
  const g = sim.gap(e, t);
  const range = weaponRange(sim, e);
  if (g > range) return 'far';
  if (w.minRange && g < w.minRange) return 'close';
  E.target[e] = E.id(t);
  E.foughtAt[e] = sim.tick;
  const want = heading(E.x[t] - E.x[e], E.z[t] - E.z[e]);
  const turret = E.kind[e] === K_STRUCT || E.def(e).id === 'kestrel' || E.def(e).id === 'mortarcrawler';
  const turn = (turret ? 10 : E.def(e).turn) * DT;
  E.aim[e] = wrapAngle(E.aim[e] + clamp(wrapAngle(want - E.aim[e]), -turn, turn));
  if (!turret) E.facing[e] = E.aim[e];
  if (w.setup) {
    const full = ticks(w.setup);
    if (E.deploy[e] < full) { E.deploy[e]++; if (E.deploy[e] === 1) sim.emit({ k: 'deploy', x: E.x[e], z: E.z[e], p: -1, id: E.id(e) }); return 'attacking'; }
  }
  if (E.cd[e] <= 0 && E.wind[e] <= 0 && Math.abs(wrapAngle(want - E.aim[e])) < 0.4) {
    E.wind[e] = Math.max(1, ticks(w.windup));
    sim.emit({ k: 'windup', x: E.x[e], z: E.z[e], p: -1, id: E.id(e), type: E.type[e] });
  }
  return 'attacking';
}

function release(sim: Sim, e: number): void {
  const E = sim.e;
  const w = E.def(e).weapon!;
  const t = E.slot(E.target[e]);
  E.cd[e] = Math.max(1, ticks(w.period) - Math.max(1, ticks(w.windup)));
  if (t < 0 || !canHit(sim, e, t)) { E.cd[e] = 4; return; }
  const x = E.x[e];
  const z = E.z[e];
  const g = sim.gap(e, t);
  if (E.kind[e] === K_UNIT) E.revealedUntil[e] = sim.tick + 24;
  const base = { id: sim.newId(), type: E.type[e], owner: E.owner[e], src: E.id(e), target: E.id(t), x, z, sx: x, sz: z, tx: E.x[t], tz: E.z[t], speed: w.speed ?? 30, dmg: w.dmg, pierced: 0, hits: [], age: 0, life: 0 };
  switch (w.kind) {
    case 'melee': {
      if (g > w.range + 1.1) return;
      sim.emit({ k: 'melee', x: E.x[t], z: E.z[t], p: -1, id: E.id(e), type: E.type[e], tx: x, tz: z });
      if (w.splash) {
        const cx = x + dsin(E.facing[e]) * (E.radius[e] + 0.8);
        const cz = z + dcos(E.facing[e]) * (E.radius[e] + 0.8);
        for (const o of sim.near(cx, cz, w.splash + 4, scratch2).slice()) if (o === t || (sim.gapTo(cx, cz, o) < w.splash && canHit(sim, e, o) && E.kind[o] !== K_NODE)) hurt(sim, o, w, E.owner[e], E.id(e), x, z, false, o === t ? 1 : 0.6);
      } else hurt(sim, t, w, E.owner[e], E.id(e), x, z, false, 1);
      return;
    }
    case 'bullet':
      sim.projectiles.push({ ...base, kind: 'bullet' });
      break;
    case 'lance': {
      const l = Math.max(0.1, dist(x, z, E.x[t], E.z[t]));
      const reach = w.range + 4;
      sim.projectiles.push({ ...base, kind: 'lance', tx: x + ((E.x[t] - x) / l) * reach, tz: z + ((E.z[t] - z) / l) * reach, life: reach });
      break;
    }
    case 'shell':
      sim.projectiles.push({ ...base, kind: 'shell', life: Math.max(12, Math.round((dist(x, z, E.x[t], E.z[t]) / (w.speed ?? 15)) / DT)) });
      break;
    case 'eruption':
      sim.zones.push({ id: base.id, kind: 'eruption', owner: E.owner[e], x: E.x[t], z: E.z[t], r: w.splash ?? 2, born: sim.tick, active: sim.tick + ticks(w.delay ?? 1), end: sim.tick + ticks(w.delay ?? 1) + 1, type: E.type[e], src: E.id(e), dmg: w.dmg });
      break;
  }
  sim.emit({ k: 'shot', x, z, p: -1, id: E.id(e), type: E.type[e], tx: E.x[t], tz: E.z[t] });
}

export function damageAgainst(w: WeaponDef, tags: readonly Tag[], attackLevel: number): number {
  let v = w.dmg;
  if (w.bonus) for (const t of tags) v += w.bonus[t] ?? 0;
  return v * (1 + UPGRADE_ATTACK * attackLevel);
}

/** The single place where hit points are lost. */
export function hurt(sim: Sim, t: number, w: WeaponDef, owner: number, src: number, fx: number, fz: number, projectile: boolean, scale: number): void {
  const E = sim.e;
  if (E.kind[t] === K_NONE || E.hp[t] <= 0) return;
  const to = E.owner[t];
  let v: number;
  if (E.kind[t] === K_NODE || E.kind[t] === K_SPIKE) v = damageAgainst(w, E.kind[t] === K_NODE ? ['structure'] : [], sim.players[owner].attack) * scale;
  else {
    const d = E.def(t);
    v = damageAgainst(w, d.tags, sim.players[owner].attack) * scale;
    const front = Math.abs(wrapAngle(heading(fx - E.x[t], fz - E.z[t]) - E.facing[t])) < 1.15;
    if (d.shield && projectile && front && E.shield[t] > 0 && E.silencedUntil[t] <= sim.tick) {
      const soak = Math.min(E.shield[t], v);
      E.shield[t] -= soak;
      v -= soak;
      sim.emit({ k: 'shield', x: E.x[t], z: E.z[t], p: -1, id: E.id(t), tx: fx, tz: fz });
      E.hurtAt[t] = sim.tick;
      if (v <= 0) return;
    }
    if (E.kind[t] === K_UNIT) v *= 1 - UPGRADE_ARMOR * sim.players[to].armor;
    if (E.mode[t] && d.id === 'carapace' && front) v *= 0.35;
    v = Math.max(1, v - d.armor);
  }
  E.hp[t] -= v;
  E.hurtAt[t] = sim.tick;
  E.hurtBy[t] = src;
  if (owner !== to) sim.players[owner].stats.damage += v;
  if (w.slow && E.kind[t] === K_UNIT) E.slowUntil[t] = sim.tick + ticks(w.slow.time);
  sim.emit({ k: 'hit', x: E.x[t], z: E.z[t], p: -1, id: E.id(t), type: sim.e.slot(src) >= 0 ? E.type[sim.e.slot(src)] : -1, tx: fx, tz: fz, n: v });
  if (to >= 0 && owner !== to) {
    const worker = E.kind[t] === K_UNIT && E.def(t).worker;
    sim.alert(to, E.kind[t] === K_STRUCT ? 'base' : worker ? 'workers' : 'attack', E.x[t], E.z[t], E.kind[t] === K_UNIT && !worker ? 14 : 10);
  }
}

export function stepWeapons(sim: Sim): void {
  const E = sim.e;
  for (let e = 0; e < E.high; e++) {
    if (E.kind[e] !== K_UNIT && E.kind[e] !== K_STRUCT) continue;
    if (E.cd[e] > 0) E.cd[e]--;
    if (E.wind[e] > 0 && --E.wind[e] === 0) release(sim, e);
    if (E.kind[e] === K_UNIT) {
      const d = E.def(e);
      // Pack up after a lull unless emplaced by hand. Movement orders pack in steer().
      if (d.weapon?.setup && E.deploy[e] > 0 && E.wind[e] === 0) {
        const lull = sim.tick - E.foughtAt[e] > 50;
        const emplaced = E.mode[e] === 1;
        if (emplaced) { if (E.deploy[e] < ticks(d.weapon.setup)) E.deploy[e]++; }
        else if (lull) E.deploy[e]--;
      }
      if (d.shield && sim.tick - E.hurtAt[e] > 100 && E.shield[e] < d.shield) E.shield[e] = Math.min(d.shield, E.shield[e] + 2);
    }
  }
}

function splash(sim: Sim, x: number, z: number, r: number, w: WeaponDef, owner: number, src: number): void {
  const E = sim.e;
  for (const o of sim.near(x, z, r + 5, scratch2).slice()) {
    if (E.kind[o] === K_NODE ? E.type[o] !== T_BARRIER : E.kind[o] === K_UNIT && E.def(o).hover) continue;
    const g = sim.gapTo(x, z, o);
    if (g > r) continue;
    const edge = g > r * 0.5 ? 0.6 : 1;
    hurt(sim, o, w, owner, src, x, z, false, edge * (E.owner[o] === owner ? 0.5 : 1));
  }
}

const weaponOfType = (type: number): WeaponDef => DEFS[type].weapon!;

export function stepProjectiles(sim: Sim): void {
  const E = sim.e;
  const keep: Projectile[] = [];
  for (const q of sim.projectiles) {
    const w = weaponOfType(q.type);
    q.age++;
    if (q.kind === 'shell') {
      const f = Math.min(1, q.age / q.life);
      q.x = q.sx + (q.tx - q.sx) * f;
      q.z = q.sz + (q.tz - q.sz) * f;
      if (f >= 1) { sim.emit({ k: 'blast', x: q.tx, z: q.tz, p: -1, type: q.type, n: w.splash }); splash(sim, q.tx, q.tz, w.splash ?? 2, w, q.owner, q.src); } else keep.push(q);
      continue;
    }
    const step = q.speed * DT;
    if (q.kind === 'lance') {
      const l = Math.max(0.01, dist(q.sx, q.sz, q.tx, q.tz));
      const ux = (q.tx - q.sx) / l;
      const uz = (q.tz - q.sz) / l;
      let done = q.age * step >= q.life;
      const cands = sim.near(q.x + ux * step * 0.5, q.z + uz * step * 0.5, step + 4, scratch).filter((o) => E.owner[o] !== q.owner && E.kind[o] !== K_SPIKE && (E.kind[o] !== K_NODE || E.type[o] === T_BARRIER) && !q.hits.includes(E.id(o)));
      const hit = cands.map((o) => {
        const a = clamp((E.x[o] - q.x) * ux + (E.z[o] - q.z) * uz, 0, step);
        return { o, a, g: sim.gapTo(q.x + ux * a, q.z + uz * a, o) };
      }).filter((c) => c.g < 0.25 && (E.kind[c.o] !== K_NODE || E.id(c.o) === q.target)).sort((a, b) => a.a - b.a || a.o - b.o);
      for (const c of hit) {
        q.hits.push(E.id(c.o));
        const light = E.kind[c.o] === K_UNIT && E.def(c.o).tags.includes('light');
        hurt(sim, c.o, w, q.owner, q.src, q.sx, q.sz, true, 1);
        if (light && w.pierceLight && q.pierced === 0) q.pierced = 1;
        else { done = true; break; }
      }
      q.x += ux * step;
      q.z += uz * step;
      if (!done) keep.push(q);
      continue;
    }
    const t = E.slot(q.target);
    if (t >= 0) { q.tx = E.x[t]; q.tz = E.z[t]; }
    const l = dist(q.x, q.z, q.tx, q.tz);
    const reach = t >= 0 ? Math.max(0, E.size[t] ? sim.gapTo(q.x, q.z, t) : l - E.radius[t] * 0.6) : l;
    if (reach <= step) {
      if (t >= 0) hurt(sim, t, w, q.owner, q.src, q.sx, q.sz, true, 1);
      continue;
    }
    q.x += ((q.tx - q.x) / l) * step;
    q.z += ((q.tz - q.z) / l) * step;
    if (q.age < 100) keep.push(q);
  }
  sim.projectiles = keep;
}

export function stepZones(sim: Sim): void {
  const E = sim.e;
  for (const q of sim.zones) {
    if (sim.tick < q.active) continue;
    if (q.kind === 'eruption') {
      if (sim.tick === q.active) { sim.emit({ k: 'erupt', x: q.x, z: q.z, p: -1, type: q.type, n: q.r }); splash(sim, q.x, q.z, q.r, weaponOfType(q.type), q.owner, q.src); }
      continue;
    }
    for (const o of sim.near(q.x, q.z, q.r + 1, scratch2)) {
      if (E.kind[o] !== K_UNIT || sim.gapTo(q.x, q.z, o) > q.r) continue;
      if (q.kind === 'silence') E.silencedUntil[o] = Math.max(E.silencedUntil[o], sim.tick + 6);
      else if (E.owner[o] === q.owner && E.def(o).tags.includes('bio')) E.hp[o] = Math.min(E.maxHp[o], E.hp[o] + q.dmg * DT);
    }
  }
  sim.zones = sim.zones.filter((q) => sim.tick < q.end);
}
