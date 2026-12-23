import { BUFF_CAMP_RESPAWN, CAMP_FIRST, CAMP_RESPAWN, DT, FOUNTAIN_RADIUS, MINION_SIGHT, TOWER_RANGE, WAVE_INTERVAL, type Team } from '../content/constants';
import { CAMPS, FOUNTAINS, LANES, OBJECTIVES, lanePath, type CampDef, type LaneId, type ObjectiveType } from '../content/map';
import { MINIONS, MONSTERS, OBJECTIVE_UNITS, type MinionType, type NpcDef } from '../content/units';
import { dist, type Unit } from './unit';
import type { World } from './world';

const PATHS = { 0: { upper: lanePath('upper', 0), lower: lanePath('lower', 0) }, 1: { upper: lanePath('upper', 1), lower: lanePath('lower', 1) } } as const;

function applyDef(w: World, u: Unit, d: NpcDef) {
  const m = w.time / 60; u.stats.hp = u.hp = d.hp + d.hpMin * m; u.stats.ad = d.ad + d.adMin * m; u.stats.armor = d.armor; u.stats.ward = d.ward; u.stats.ms = d.ms;
  u.range = d.range; u.baseAs = d.as; u.missile = d.missile ?? 0; u.windupFrac = 0.35; u.sight = d.sight ?? MINION_SIGHT;
}
export function spawnMinion(w: World, type: MinionType, team: 0 | 1, lane: LaneId, back = 0): Unit {
  const p = PATHS[team][lane], a = p[0], b = p[1], l = dist(a, b) || 1, d = MINIONS[type];
  const u = w.spawn('minion', type, team, a.x - ((b.x - a.x) / l) * back, a.z - ((b.z - a.z) / l) * back, d.radius);
  applyDef(w, u, d); u.npc = { def: d, minion: type, lane, wp: 1, path: p, aggro: 0, aggroUntil: 0, think: w.rng.next() * 0.2, special: 0, empowered: false, hitBy: new Map() }; return u;
}
export function spawnWaves(w: World) {
  if (w.time < w.nextWave) return; w.nextWave += WAVE_INTERVAL; w.waveN++;
  for (const team of [0, 1] as const) for (const lane of LANES) {
    let k = 0; const enemySealDown = w.teams[team === 0 ? 1 : 0].sealDown[lane] > 0;
    if (enemySealDown) spawnMinion(w, 'vanguard', team, lane, k++ * 1.1);
    for (let i = 0; i < 3; i++) spawnMinion(w, 'guard', team, lane, k++ * 1.1);
    if (w.waveN % 3 === 0) spawnMinion(w, 'siege', team, lane, k++ * 1.1);
    for (let i = 0; i < 3; i++) spawnMinion(w, 'bolt', team, lane, k++ * 1.1);
  }
}
export function spawnCamps(w: World) {
  if (!w.campNext.length) w.campNext = CAMPS.map(() => CAMP_FIRST);
  for (const c of CAMPS) {
    if (w.campNext[c.id] > w.time) continue;
    if (w.campNext[c.id] === -1) { if (!w.units.some((u) => u.alive && u.npc?.camp?.id === c.id)) w.campNext[c.id] = w.time + (c.buff ? BUFF_CAMP_RESPAWN : CAMP_RESPAWN); continue; }
    spawnCamp(w, c); w.campNext[c.id] = -1;
  }
}
export function spawnCamp(w: World, c: CampDef) {
  const d = MONSTERS[c.type];
  for (let i = 0; i < d.count; i++) {
    const a = (i / d.count) * Math.PI * 2, r = d.count > 1 ? 1.1 : 0, u = w.spawn('monster', c.type, 2, c.x + Math.cos(a) * r, c.z + Math.sin(a) * r, d.radius);
    applyDef(w, u, d); u.face = c.side ? Math.PI : 0; u.npc = { def: d, wp: 0, aggro: 0, aggroUntil: 0, think: 0, camp: c, home: { x: u.x, z: u.z }, special: 0, empowered: false, hitBy: new Map() };
  }
}
export function objectiveTick(w: World) {
  for (const o of w.objs) {
    if (o.unit) continue;
    if (!o.warned && w.time > o.next - 30) { o.warned = true; w.emit({ e: 'obj', t: o.t, what: 'soon' }, { all: true }); }
    if (w.time >= o.next) { o.unit = spawnObjective(w, o.t).id; w.emit({ e: 'obj', t: o.t, what: 'spawn' }, { all: true }); }
  }
}
export function spawnObjective(w: World, t: ObjectiveType): Unit {
  const d = OBJECTIVE_UNITS[t], p = OBJECTIVES[t], u = w.spawn('objective', t, 2, p.x, p.z, d.radius); applyDef(w, u, d); u.face = Math.PI * 0.75;
  u.npc = { def: d, wp: 0, aggro: 0, aggroUntil: 0, think: 0, home: { ...p }, obj: t, special: w.time + 4, empowered: false, hitBy: new Map() }; return u;
}

function follow(w: World, u: Unit, t: Unit) { if (!w.tryAttack(u, t)) { if (u.wind) u.wind = null; if (!u.rooted) { w.goTo(u, t.x, t.z); w.stepPath(u); } else u.vel = 0; } }

function minion(w: World, u: Unit) {
  const n = u.npc!, enemy = (u.team === 0 ? 1 : 0) as 0 | 1;
  if (w.time >= n.think) {
    n.think = w.time + 0.25 + w.rng.next() * 0.1;
    // Colossus empowerment follows living allied heroes.
    const emp = w.teams[u.team as 0 | 1].colossus > w.time && w.heroes.some((h) => h.alive && h.team === u.team && dist(h, u) < 14);
    if (emp !== n.empowered) { n.empowered = emp; const k = emp ? 1.45 : 1 / 1.45; u.stats.ad *= k; u.stats.armor += emp ? 30 : -30; u.stats.ward += emp ? 30 : -30; if (n.def.missile) u.range += emp ? 1.6 : -1.6; }
    const cur = w.byId.get(n.aggro);
    const keep = cur && w.validTarget(u, cur) && w.time < n.aggroUntil && dist(cur, u) < 9;
    if (!keep) {
      n.aggro = 0; let bs = 1e9;
      for (const t of w.units) {
        if (t.team !== enemy || !t.alive || t.kind === 'ward' || !w.validTarget(u, t)) continue;
        const d = w.distTo(u, t) - t.radius; if (d > 6.6) continue;
        const s = d + (t.kind === 'hero' ? 4 : t.kind === 'structure' ? 2.5 : t.kind === 'wall' ? 3 : 0);
        if (s < bs) { bs = s; n.aggro = t.id; }
      }
      n.aggroUntil = w.time + (n.aggro && w.byId.get(n.aggro)!.kind === 'hero' ? 1.5 : 2.5);
    }
  }
  const t = w.byId.get(n.aggro);
  if (t && w.validTarget(u, t)) {
    // Chase limit: heroes cannot drag minions far from the lane.
    const p = n.path![Math.min(n.wp, n.path!.length - 1)], q = n.path![Math.max(0, n.wp - 1)];
    if (t.kind !== 'hero' || lineDist(u.x, u.z, q.x, q.z, p.x, p.z) < 6) { follow(w, u, t); return; }
    n.aggro = 0;
  }
  if (u.rooted) { u.vel = 0; return; }
  const p = n.path!; while (n.wp < p.length - 1 && dist(u, p[n.wp]) < 3) n.wp++;
  const g = p[n.wp]; if (dist(u, g) < 1.5) { u.vel = 0; return; }
  if (!u.path.length || w.time > u.repath || u.pathI >= u.path.length) { const off = ((u.id % 5) - 2) * 0.55; w.goTo(u, g.x, g.z + off); }
  w.stepPath(u);
}
function lineDist(x: number, z: number, ax: number, az: number, bx: number, bz: number): number { const dx = bx - ax, dz = bz - az, l = dx * dx + dz * dz || 1, k = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / l)); return Math.hypot(x - ax - dx * k, z - az - dz * k); }

function monster(w: World, u: Unit) {
  const n = u.npc!, home = n.home!, leash = n.obj ? 9.5 : 8.5, away = dist(u, home);
  if (n.reset) {
    u.hp = Math.min(u.maxHp, u.hp + u.maxHp * 0.25 * DT); n.aggro = 0; w.goTo(u, home.x, home.z); w.stepPath(u);
    if (away < 0.6) { n.reset = false; n.hitBy.clear(); u.hp = Math.max(u.hp, u.maxHp * 0.5); w.halt(u); } return;
  }
  let t = w.byId.get(n.aggro);
  if (n.aggro) {
    if (!t || !t.alive || t.untargetable && w.time > n.aggroUntil || dist(t, home) > leash || w.time > n.aggroUntil) {
      const alt = w.heroes.filter((h) => h.alive && !h.untargetable && dist(h, u) < 7.5 && dist(h, home) < leash && n.hitBy.has(h.id)).sort((a, b) => dist(a, u) - dist(b, u))[0];
      if (alt) { n.aggro = alt.id; n.aggroUntil = w.time + 4; t = alt; } else { n.reset = true; u.wind = null; return; }
    }
    if (n.camp) for (const m of w.units) if (m !== u && m.npc?.camp === n.camp && !m.npc.aggro && !m.npc.reset) { m.npc.aggro = n.aggro; m.npc.aggroUntil = w.time + 5; }
    if (t) {
      if (dist(t, u) <= w.attackRange(u, t) + 0.5) n.aggroUntil = w.time + 4;
      if (n.obj && w.time >= n.special && !u.wind) { special(w, u, t); return; }
      follow(w, u, t);
    }
    return;
  }
  if (away > 0.8) { w.goTo(u, home.x, home.z); w.stepPath(u); } else { u.vel = 0; if (u.hp < u.maxHp) u.hp = Math.min(u.maxHp, u.hp + u.maxHp * 0.06 * DT); }
}
/** Telegraphed neutral-objective attacks. */
function special(w: World, u: Unit, t: Unit) {
  const n = u.npc!, a = Math.atan2(t.z - u.z, t.x - u.x); u.face = a; const hit = (e: Unit, k: number, label: string) => w.damage(u, e, u.stats.ad * k, 'arcane', { label });
  if (n.obj === 'gale') {
    n.special = w.time + 6; const L = 11;
    w.zone(u, { kind: 'tele_gale', shape: 'rect', x: u.x + Math.cos(a) * L / 2, z: u.z + Math.sin(a) * L / 2, a, r: L, w: 3, dur: 0.9, tele: true, ultimate: true, onEnd: (_w, z) => { if (!u.alive) return; w.fx('gust', u.x, u.z, { a, r: L }); for (const e of w.foesIn(2, z.x, z.z, L)) if (w.inRect(e, z.x, z.z, a, L, 3)) { hit(e, 1.2, 'Gale Lance'); w.addBuff(e, { id: 'gust', cc: 'slow', slow: 0.4, dur: 1.5, src: u }); } } });
  } else if (n.obj === 'stone') {
    n.special = w.time + 7;
    w.zone(u, { kind: 'tele_stone', shape: 'circle', x: u.x, z: u.z, r: 4.4, dur: 1.1, tele: true, ultimate: true, onEnd: (_w, z) => { if (!u.alive) return; w.fx('quake', z.x, z.z, { r: 4.4 }); for (const e of w.foesIn(2, z.x, z.z, 4.4)) { hit(e, 1.5, 'Stone Quake'); w.addBuff(e, { id: 'quake', cc: 'airborne', dur: 0.6, src: u }); } } });
  } else {
    n.special = w.time + 5.5; const near = w.heroes.filter((h) => h.alive && dist(h, u) < 9); const spots = near.length ? near : [t];
    for (const s of spots) { const x = s.x, z = s.z; w.zone(u, { kind: 'tele_colossus', shape: 'circle', x, z, r: 2.6, dur: 1.15, tele: true, ultimate: true, onEnd: () => { if (!u.alive) return; w.fx('aetherfall', x, z, { r: 2.6 }); for (const e of w.foesIn(2, x, z, 2.6)) { hit(e, 1.1, 'Aetherfall'); w.addBuff(e, { id: 'aetherfall', cc: 'airborne', dur: 0.7, src: u }); } } }); }
  }
  u.atkReady = w.time + 1;
}

function tower(w: World, s: Unit) {
  const st = s.st!; if (!s.stats.ad) { return; }
  if (w.time - st.lastHit > 12 && s.hp < s.maxHp) s.hp = Math.min(s.maxHp, s.hp + 3 * DT);
  const enemy = (s.team === 0 ? 1 : 0) as Team, inR = (t: Unit | undefined): t is Unit => !!t && t.alive && !t.untargetable && t.team === enemy && dist(t, s) <= TOWER_RANGE + t.radius && w.canSee(s.team, t) && t.kind !== 'ward' && t.kind !== 'wall' && t.kind !== 'dummy';
  let t = w.byId.get(st.target);
  if (!inR(t)) {
    st.target = 0; st.ramp = 0; let bs = 1e9; t = undefined;
    for (const u of w.units) { if (!inR(u)) continue; const p = (u.kind === 'minion' ? (u.type === 'vanguard' || u.type === 'siege' ? 0 : 100) : u.kind === 'decoy' ? 150 : 1000) + dist(u, s); if (p < bs) { bs = p; t = u; } }
    if (t) { st.target = t.id; if (t.hero) { st.warnT = w.time; w.emit({ e: 'fx', n: 'towerwarn', x: s.x, z: s.z, id: t.id }, { hero: t.id }); } }
  }
  if (!t || w.time < s.atkReady) return;
  s.atkReady = w.time + 1.15; st.shotT = w.time;
  if (st.rampId !== t.id) { st.ramp = 0; st.rampId = t.id; }
  const ramp = st.ramp; if (t.hero) st.ramp = Math.min(4, st.ramp + 1);
  w.emit({ e: 'atk', id: s.id, tg: t.id, ranged: true }, w.at(s));
  w.shoot(s, { kind: 'tower', x: s.x, z: s.z, ux: 1, uz: 0, speed: 16, r: 0.3, left: 40, homing: t.id, w: ramp, onHit: (_w, _p, e) => {
    const n = e.kind === 'minion' ? e.maxHp * (e.type === 'guard' ? 0.45 : e.type === 'bolt' ? 0.7 : e.type === 'siege' ? 0.16 : 0.1) * (e.npc!.empowered ? 0.6 : 1) : s.stats.ad * (1 + w.time / 1500) * (1 + 0.35 * ramp);
    if (e.kind === 'minion') w.damage(s, e, n, 'pure'); else w.damage(s, e, n, 'physical', { label: `${ramp > 1 ? 'Ramped ' : ''}Tower shot` });
    w.emit({ e: 'hit', id: e.id, by: 'tower', x: e.x, z: e.z, heavy: true }, w.at(e)); return true;
  } });
}

export function npcTick(w: World) {
  for (const u of w.units) {
    if (!u.alive) continue;
    if (u.kind === 'structure') { tower(w, u); continue; }
    if (u.kind === 'decoy') { if (!w.stepPath(u)) u.vel = 0; continue; }
    if (u.kind === 'dummy') { if (w.time - (u.hurtT || 0) > 4 && u.hp < u.maxHp) u.hp = Math.min(u.maxHp, u.hp + u.maxHp * DT); continue; }
    if (!u.npc) continue;
    if (u.stunned) { u.vel = 0; w.halt(u); continue; }
    if (w.tickWind(u)) continue;
    if (u.kind === 'minion') minion(w, u); else monster(w, u);
  }
  // Fountains punish intruders.
  for (const h of w.heroes) if (h.alive && dist(h, FOUNTAINS[h.team === 0 ? 1 : 0]) < FOUNTAIN_RADIUS - 1) { w.damage(null, h, 700 * DT, 'pure', { label: 'Fountain Ward', quiet: w.tick % 15 !== 0 }); if (w.tick % 10 === 0) w.fx('spark', h.x, h.z); }
}
