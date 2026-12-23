import { angleDiff, angleTo, dist, hypot, segDist, turnToward } from '../core/math';
import type { AttackDef } from '../content/enemies';
import { DT, type Actor } from './types';
import type { World } from './world';
import { applyStatus, dealToEnemy, hasStatus, incapacitated, knock, slowFactor, tickStatuses, wake } from './combat';
import { enemyShot, inArc } from './abilities';
import { stepBoss } from './boss';

const MAX_MELEE = 5;

export function stepEnemies(w: World, dt: number) {
  const p = w.player;
  const live: Actor[] = [];
  for (const a of w.actors) {
    if (a.dead) { a.deadT += dt; continue; }
    if (a.hitT > 0) a.hitT -= dt;
    if (a.spawnT > 0) { a.spawnT -= dt; continue; }
    tickStatuses(w, a, dt); if (a.dead) continue;
    live.push(a);
  }
  // Attack slots and heavy-attack tokens keep fights readable.
  if (w.tick % 6 === 0) {
    const melee = live.filter((a) => a.alert && ['melee', 'flanker', 'flock', 'shield'].includes(a.def!.ai)).sort((a, b) => dist(a.x, a.z, p.x, p.z) - (a.engaged ? 0.8 : 0) - (dist(b.x, b.z, p.x, p.z) - (b.engaged ? 0.8 : 0)));
    melee.forEach((a, i) => { a.engaged = i < MAX_MELEE + (w.veteran ? 1 : 0); });
    w.heavyWind = live.filter((a) => a.action?.attack?.heavy && !a.action.fired && !a.boss).length;
  }
  for (const a of live) {
    a.x += a.kx * dt; a.z += a.kz * dt; const kd = Math.pow(0.0006, dt); a.kx *= kd; a.kz *= kd;
    if (a.ward > 0) a.ward -= dt; if (a.mirror > 0) a.mirror -= dt;
    a.staggerDr = Math.min(1, a.staggerDr + dt * 0.06);
    for (const k in a.cds) a.cds[k]! -= dt;
    const far = dist(a.x, a.z, p.x, p.z);
    if (a.def!.ai === 'inert') { stepInert(w, a, dt); continue; }
    if (!a.alert && far > 30) continue; // dormant and distant: nothing observable to simulate
    if (a.boss) { stepBoss(w, a, dt, far); w.nav.resolve(a, Math.min(0.9, a.radius)); continue; }
    if (a.elite) stepElite(w, a, dt, far);
    if (a.state !== 'burrow') brain(w, a, dt, far);
  }
  separate(w, live);
}

function separate(w: World, live: Actor[]) {
  for (let i = 0; i < live.length; i++) {
    const a = live[i]!; if (a.def!.speed === 0 || a.state === 'burrow') continue;
    if (!a.alert && w.tick % 10) continue;
    for (let j = i + 1; j < live.length; j++) {
      const b = live[j]!; if (b.state === 'burrow') continue;
      const dx = b.x - a.x, dz = b.z - a.z, r = (a.radius * a.scale + b.radius * b.scale) * 0.95;
      if (Math.abs(dx) > r || Math.abs(dz) > r) continue;
      const l = hypot(dx, dz) || 0.01; if (l >= r) continue;
      const push = ((r - l) / l) * 0.35, ma = b.def!.mass === 'light' ? 0.35 : 0.65;
      if (b.def!.speed > 0) { b.x += dx * push * (1 - ma) * 1.4; b.z += dz * push * (1 - ma) * 1.4; }
      a.x -= dx * push * ma * 1.4; a.z -= dz * push * ma * 1.4;
    }
    w.nav.resolve(a, Math.min(0.48, a.radius * a.scale * 0.85));
  }
}

function stepInert(w: World, a: Actor, dt: number) {
  if (a.def!.id === 'dummy') { a.hp = Math.min(a.maxHp, a.hp + a.maxHp * 0.02 * dt); a.x += (a.homeX - a.x) * 0.1; a.z += (a.homeZ - a.z) * 0.1; }
  if (a.def!.id === 'ward' && w.tick % 6 === 0) for (const e of w.actors) if (!e.dead && e.def!.ai !== 'inert' && !e.boss && dist(e.x, e.z, a.x, a.z) < 6.5) e.ward = 0.4;
}

function canSee(w: World, a: Actor, far: number) {
  if (!w.visible || w.player.dead) return false;
  if (far < 3) return true;
  return far < a.def!.perception && w.nav.sight(a.x, a.z, w.player.x, w.player.z);
}

function brain(w: World, a: Actor, dt: number, far: number) {
  const p = w.player, def = a.def!;
  if (incapacitated(a)) { a.state = a.state === 'dormant' ? 'dormant' : 'recover'; if (a.action && !a.action.fired) cancel(w, a); return; }
  if (!a.alert) {
    if (canSee(w, a, far)) { wake(w, a); w.emit({ e: 'enemyCue', id: a.id, x: a.x, z: a.z, cue: 'aggro', heavy: false }); }
    else { idle(w, a, dt); return; }
  }
  if (a.action) { stepAttack(w, a, dt); return; }
  const taunt = a.statuses.find((s) => s.id === 'taunt');
  // memory: chase the last known position, search, then give up
  if (w.visible && !p.dead && (far < 26)) { a.lastX = p.x; a.lastZ = p.z; a.lostT = 0; }
  else { a.lostT += dt; a.state = 'investigate'; if (a.lostT > 4) { a.alert = false; a.state = 'dormant'; return; } if (dist(a.x, a.z, a.lastX, a.lastZ) > 1) moveTo(w, a, a.lastX, a.lastZ, 0.7, dt); else a.a += Math.sin(w.time * 2 + a.id) * dt * 2; return; }
  if (taunt && taunt.x !== undefined) { if (dist(a.x, a.z, taunt.x, taunt.z!) > 1.4) moveTo(w, a, taunt.x, taunt.z!, 1, dt); return; }

  const los = w.nav.sight(a.x, a.z, p.x, p.z);
  // choose an attack
  const at = far < 14 ? def.attacks.find((q) => (a.cds[q.id] ?? 0) <= 0 && far - p.radius <= q.range + (q.shape === 'projectile' || q.shape === 'lob' || q.shape === 'ward' ? 0 : a.radius * a.scale * 0.6) && far >= (q.minRange ?? 0) && (los || q.shape === 'ward') && allowed(w, a, q)) : undefined;
  if (at) { begin(w, a, at); return; }

  switch (def.ai) {
    case 'ranged': case 'support': case 'caster': {
      const [lo, hi] = def.keep!;
      a.think -= dt;
      if (far < lo * 0.72) { a.state = 'flee'; const away = angleTo(p.x, p.z, a.x, a.z); if (!step(w, a, away + a.strafe * 0.35, 1, dt)) a.strafe *= -1; face(a, angleTo(a.x, a.z, p.x, p.z), dt, 9); }
      else if (far > hi || !los) { a.state = 'approach'; chase(w, a, dt); }
      else {
        a.state = 'reposition';
        if (a.think <= 0) { a.think = w.rng.range(0.8, 1.8); // avoid stacking with other shooters
          const pal = w.actors.find((e) => e !== a && !e.dead && e.def!.keep && dist(e.x, e.z, a.x, a.z) < 2.6); a.strafe = pal ? (angleDiff(angleTo(p.x, p.z, a.x, a.z), angleTo(p.x, p.z, pal.x, pal.z)) > 0 ? -1 : 1) : w.rng.chance(0.4) ? 0 : w.rng.chance(0.5) ? 1 : -1; }
        if (a.strafe) step(w, a, angleTo(a.x, a.z, p.x, p.z) + (Math.PI / 2) * a.strafe, 0.5, dt);
        face(a, angleTo(a.x, a.z, p.x, p.z), dt, 9);
      }
      break;
    }
    case 'flanker': {
      a.state = 'reposition';
      if ((a.cds.lunge ?? 0) > 0) { // circle wide until the next lunge
        const want = 4.6, ang = angleTo(p.x, p.z, a.x, a.z) + a.strafe * 0.7;
        moveTo(w, a, p.x + Math.sin(ang) * want, p.z + Math.cos(ang) * want, 0.85, dt); if (a.vx === 0 && a.vz === 0) a.strafe *= -1;
      } else chase(w, a, dt);
      break;
    }
    case 'bomber': a.state = 'approach'; chase(w, a, dt); break;
    default: {
      a.state = 'approach';
      const reach = def.attacks[def.attacks.length - 1]!.range * 0.8 + p.radius;
      if (a.engaged || far > 6) { if (far > reach) chase(w, a, dt); else { face(a, angleTo(a.x, a.z, p.x, p.z), dt, def.ai === 'shield' ? 2.2 : 7); a.vx = a.vz = 0; } }
      else { const ang = angleTo(p.x, p.z, a.x, a.z) + a.strafe * 0.25; if (!moveTo(w, a, p.x + Math.sin(ang) * 3.8, p.z + Math.cos(ang) * 3.8, 0.55, dt)) a.strafe *= -1; face(a, angleTo(a.x, a.z, p.x, p.z), dt, 6); }
    }
  }
}

function idle(w: World, a: Actor, dt: number) {
  a.state = 'dormant'; a.think -= dt;
  if (a.think <= 0) { a.think = w.rng.range(2, 5); a.strafe = w.rng.range(-3, 3); }
  if (dist(a.x, a.z, a.homeX, a.homeZ) > 3) moveTo(w, a, a.homeX, a.homeZ, 0.5, dt); else a.a = turnToward(a.a, a.strafe, dt * 0.8);
}
const face = (a: Actor, to: number, dt: number, rate: number) => { a.a = turnToward(a.a, to, rate * dt); };

function speedOf(w: World, a: Actor) {
  let s = a.speed * slowFactor(a);
  if (a.modT.rally && a.modT.rally > w.time) s *= 1.3;
  return s;
}
function step(w: World, a: Actor, dir: number, mul: number, dt: number): boolean {
  const s = speedOf(w, a) * mul * dt; if (s <= 0) return false;
  const nx = a.x + Math.sin(dir) * s, nz = a.z + Math.cos(dir) * s;
  if (!w.nav.walkable(nx, nz) && w.nav.walkable(a.x, a.z)) return false;
  a.x = nx; a.z = nz; return true;
}
/** Follow the shared flow field; go straight once the lane is clear. */
function chase(w: World, a: Actor, dt: number) {
  const p = w.player, s = speedOf(w, a); if (s <= 0) return;
  const direct = w.nav.clearLine(a.x, a.z, p.x, p.z);
  const v = direct ? null : w.nav.flowDir(a.x, a.z);
  let dir = v ? Math.atan2(v[0], v[1]) : angleTo(a.x, a.z, p.x, p.z);
  if (direct && a.def!.role === 'fodder' && dist(a.x, a.z, p.x, p.z) > 2.6) dir += Math.sin(w.time * 1.7 + a.id * 2.3) * 0.45; // surround rather than queue
  a.x += Math.sin(dir) * s * dt; a.z += Math.cos(dir) * s * dt;
  face(a, dir, dt, a.def!.ai === 'shield' ? 2.4 : 10);
  w.nav.resolve(a, Math.min(0.48, a.radius * a.scale * 0.85));
}
function moveTo(w: World, a: Actor, x: number, z: number, mul: number, dt: number) {
  const l = dist(a.x, a.z, x, z); if (l < 0.2) return true;
  const dir = angleTo(a.x, a.z, x, z); face(a, dir, dt, 8);
  return step(w, a, dir, Math.min(mul, l / (a.speed * dt)), dt) || step(w, a, dir + 0.9, mul, dt) || step(w, a, dir - 0.9, mul, dt);
}
function allowed(w: World, a: Actor, q: AttackDef) {
  if (q.heavy && a.def!.ai !== 'bomber' && w.heavyWind >= (w.veteran ? 3 : 2)) return false;
  if (q.shape === 'ward') return !w.actors.some((e) => e.def?.id === 'ward' && !e.dead && e.pack === a.pack) && w.actors.some((e) => e !== a && !e.dead && e.alert && dist(e.x, e.z, a.x, a.z) < 9);
  if (['strike', 'arc', 'circle'].includes(q.shape) && a.def!.ai === 'melee' && !a.engaged && q.range < 2.5) return false;
  return true;
}
function cancel(w: World, a: Actor) { if (a.action?.tele) w.removeTelegraph(a.action.tele); a.action = null; }

export function begin(w: World, a: Actor, q: AttackDef, over: { a?: number; x?: number; z?: number; windup?: number } = {}) {
  const p = w.player, haste = a.modT.rally && a.modT.rally > w.time ? 1.2 : 1, wind = (over.windup ?? q.windup) / haste;
  // light lead on projectiles
  const lead = q.shape === 'projectile' ? (dist(a.x, a.z, p.x, p.z) / (q.speed ?? 10)) * 0.55 : 0;
  const tx = over.x ?? p.x + p.vx * lead, tz = over.z ?? p.z + p.vz * lead, ang = over.a ?? angleTo(a.x, a.z, tx, tz);
  a.state = 'telegraph'; a.last = q.id; a.vx = a.vz = 0;
  a.action = { id: q.id, t: 0, windup: wind, execute: q.execute, recover: q.recover, cancel: 1, speed: haste, a: ang, tx, tz, fired: false, combo: 0, clip: q.clip, attack: q };
  a.a = ang;
  const base = { a: ang, angle: q.angle ?? 360, dur: wind / 1000, type: q.type, owner: a.id, friendly: false, r: q.radius ?? 0, len: q.length ?? 0, width: q.width ?? 0 };
  if (q.shape === 'arc') a.action.tele = w.addTelegraph({ ...base, shape: 'arc', x: a.x, z: a.z, r: q.radius! });
  if (q.shape === 'circle' && !a.boss) { const f = q.range > 2 ? Math.min(1.6, dist(a.x, a.z, p.x, p.z) * 0.6) : 0; a.action.tx = a.x + Math.sin(ang) * f; a.action.tz = a.z + Math.cos(ang) * f; a.action.tele = w.addTelegraph({ ...base, shape: 'circle', x: a.action.tx, z: a.action.tz }); }
  else if (q.shape === 'circle') { a.action.tx = a.x; a.action.tz = a.z; a.action.tele = w.addTelegraph({ ...base, shape: 'circle', x: a.x, z: a.z }); }
  if (q.shape === 'explode') a.action.tele = w.addTelegraph({ ...base, shape: 'circle', x: a.x, z: a.z });
  if (q.shape === 'lob') a.action.tele = w.addTelegraph({ ...base, shape: 'circle', x: tx, z: tz, dur: wind / 1000 + 0.35 });
  if (q.shape === 'line' || q.shape === 'hook' || q.shape === 'lunge') a.action.tele = w.addTelegraph({ ...base, shape: 'line', x: a.x, z: a.z, len: q.length!, width: q.width! });
  if (q.shape !== 'strike') w.emit({ e: 'enemyCue', id: a.id, x: a.x, z: a.z, cue: q.cue, heavy: !!q.heavy });
}

export function stepAttack(w: World, a: Actor, dt: number) {
  const ac = a.action!, q = ac.attack!, p = w.player;
  ac.t += dt * 1000;
  const tel = ac.tele ? w.telegraphs.find((t) => t.id === ac.tele) : undefined;
  if (!ac.fired) {
    // Light attacks track the target early in the wind-up; heavies commit at once.
    if (!q.heavy && ac.t < ac.windup * 0.55 && q.shape !== 'lob') { ac.a = turnToward(ac.a, angleTo(a.x, a.z, p.x, p.z), 3.5 * dt); a.a = ac.a; if (tel) tel.a = ac.a; }
    if (q.shape === 'explode') { if (tel) { tel.x = a.x; tel.z = a.z; } if (ac.t < ac.windup * 0.6) { const dir = angleTo(a.x, a.z, p.x, p.z); step(w, a, dir, 0.45, dt); if (tel) { tel.x = a.x; tel.z = a.z; } } }
    if (ac.t >= ac.windup) { ac.fired = true; a.state = 'execute'; execute(w, a, q); if (a.dead) return; }
    return;
  }
  if (q.shape === 'lunge' && ac.t < ac.windup + ac.execute) {
    const v = (q.length! / (ac.execute / 1000)) * dt, n = 4;
    for (let i = 0; i < n; i++) { a.x += (Math.sin(ac.a) * v) / n; a.z += (Math.cos(ac.a) * v) / n; w.nav.resolve(a, Math.min(0.48, a.radius)); }
    if (!ac.hot && dist(a.x, a.z, p.x, p.z) < q.width! * 0.5 + a.radius * a.scale * 0.6 + 0.35) { ac.hot = true; strike(w, a, q); }
  }
  if (ac.t >= ac.windup + ac.execute) a.state = 'recover';
  if (ac.t >= ac.windup + ac.execute + ac.recover) { a.cds[q.id] = q.cooldown * (w.veteran ? 0.9 : 1) * w.rng.range(0.85, 1.2); a.action = null; }
}

export function strike(w: World, a: Actor, q: AttackDef, mul = 1) {
  const hit = w.hurtPlayer(a.dmg * q.coef * mul * w.rng.range(0.92, 1.08), q.type, a, `${a.elite?.title ?? a.def!.name}: ${q.name}`, { burn: q.burn ?? 0, chill: q.chill ?? 0, poison: q.poison ?? 0, stun: q.stun ?? 0, knock: q.knock ?? 0 });
  if (hit && a.elite?.mods.includes('vampiricBond')) a.hp = Math.min(a.maxHp, a.hp + a.maxHp * 0.04);
  return hit;
}

function execute(w: World, a: Actor, q: AttackDef) {
  const p = w.player, ac = a.action!, me = { x: p.x, z: p.z, radius: p.radius * 0.7 };
  w.emit({ e: 'enemyStrike', id: a.id, x: q.shape === 'circle' ? ac.tx : a.x, z: q.shape === 'circle' ? ac.tz : a.z, a: ac.a, attack: q.id, shape: q.shape, type: q.type, radius: q.radius ?? q.range, angle: q.angle ?? 60 });
  switch (q.shape) {
    case 'strike': if (inArc(a.x, a.z, ac.a, q.range + a.radius * a.scale * 0.7, 100, me)) strike(w, a, q); break;
    case 'arc': if (inArc(a.x, a.z, ac.a, q.radius!, q.angle!, me)) strike(w, a, q); break;
    case 'circle': if (dist(ac.tx, ac.tz, p.x, p.z) <= q.radius! + 0.2) strike(w, a, q); break;
    case 'line': if (segDist(p.x, p.z, a.x, a.z, a.x + Math.sin(ac.a) * q.length!, a.z + Math.cos(ac.a) * q.length!)[0] <= q.width! / 2 + 0.25) strike(w, a, q); break;
    case 'projectile': { const n = q.count ?? 1; for (let i = 0; i < n; i++) enemyShot(w, a, ac.a + (n > 1 ? (i / (n - 1) - 0.5) * (q.spread ?? 0.5) : 0), q, q.type === 'blight' ? 'ink' : 'soot'); break; }
    case 'lob': w.blasts.push({ id: w.newId(), x: ac.tx, z: ac.tz, r: q.radius!, t: 0, dur: 0.35, type: q.type, coef: 0, friendly: false, dmg: a.dmg * q.coef, opts: { burn: q.burn ?? 0 }, skill: `${a.def!.name}: ${q.name}`, look: 'censer', follow: false, src: a.id, tele: 0 });
      if (q.pool) w.pools.push({ id: w.newId(), x: ac.tx, z: ac.tz, r: q.pool.radius, t: -0.35, dur: q.pool.dur, type: q.type, friendly: false, coef: 0, dmg: a.dmg * q.pool.coef, tick: 0.5, look: 'smoke', skill: `${a.def!.name}: ${q.name}`, arm: 0, src: a.id }); break;
    case 'ward': { const n = w.nav.nearest(a.x + Math.sin(a.a + 0.8) * 1.4, a.z + Math.cos(a.a + 0.8) * 1.4, w.nav.compNear(p.x, p.z), 3); if (n) w.spawnEnemy('ward', n.x, n.z, a.pack, { summoned: true }); break; }
    case 'hook': {
      const ex = a.x + Math.sin(ac.a) * q.length!, ez = a.z + Math.cos(ac.a) * q.length!; const hit = segDist(p.x, p.z, a.x, a.z, ex, ez)[0] <= q.width! + 0.2 && w.nav.sight(a.x, a.z, p.x, p.z);
      w.emit({ e: 'chain', x0: a.x, z0: a.z, x1: hit ? p.x : ex, z1: hit ? p.z : ez, friendly: false });
      if (hit && strike(w, a, q)) { const l = dist(a.x, a.z, p.x, p.z) - 1.6; if (l > 0 && !w.buff('guard')) { p.kx -= Math.sin(ac.a) * l * 7; p.kz -= Math.cos(ac.a) * l * 7; p.action = null; } a.cds.flail = 0; }
      break;
    }
    case 'explode': {
      w.emit({ e: 'blast', x: a.x, z: a.z, r: q.radius!, type: 'ember', look: 'explosion' });
      if (dist(a.x, a.z, p.x, p.z) <= q.radius! + 0.25) strike(w, a, q);
      for (const e of w.enemiesNear(a.x, a.z, q.radius!)) if (e !== a && !e.boss) { dealToEnemy(w, e, a.maxHp * 1.4, false, 'ember', 'environment', false, angleTo(a.x, a.z, e.x, e.z), true); if (!e.dead) knock(e, angleTo(a.x, a.z, e.x, e.z), 1); }
      if (!a.dead) dealToEnemy(w, a, a.hp + 1, false, 'ember', 'environment', false, 0, true);
      break;
    }
    case 'lunge': case 'script': break;
  }
}

/** Elite modifiers. Each has a readable cue and leaves room to stand somewhere. */
function stepElite(w: World, a: Actor, dt: number, far: number) {
  if (!a.alert) return;
  const p = w.player, m = a.elite!.mods, T = a.modT;
  const ready = (k: string, cd: number) => { T[k] = (T[k] ?? cd * 0.5) - dt; if (T[k]! <= 0) { T[k] = cd; return true; } return false; };
  if (m.includes('emberWake') && (a.x !== a.px || a.z !== a.pz) && ready('wake', 0.55)) w.pools.push({ id: w.newId(), x: a.x, z: a.z, r: 0.95, t: 0, dur: 3.2, type: 'ember', friendly: false, coef: 0, dmg: a.dmg * 0.22, tick: 0.4, look: 'emberTrail', skill: 'Ember Wake', arm: 0.4, src: a.id });
  if (m.includes('mirrorShell') && ready('mirror', 7.5)) { a.mirror = 2.4; w.emit({ e: 'enemyCue', id: a.id, x: a.x, z: a.z, cue: 'mirror', heavy: false }); }
  if (m.includes('rallying') && w.tick % 10 === 0) for (const e of w.actors) if (e !== a && !e.dead && e.pack === a.pack && dist(e.x, e.z, a.x, a.z) < 8) e.modT.rally = w.time + 0.6;
  if (m.includes('frostPulse') && far < 8 && ready('frost', 6.5)) {
    const tele = w.addTelegraph({ shape: 'circle', x: a.x, z: a.z, a: 0, r: 3.6, angle: 360, len: 0, width: 0, dur: 1.2, type: 'frost', owner: a.id, friendly: false });
    w.blasts.push({ id: w.newId(), x: a.x, z: a.z, r: 3.6, t: 0, dur: 1.2, type: 'frost', coef: 0, friendly: false, dmg: a.dmg * 1.1, opts: { chill: 100 }, skill: 'Frost Pulse', look: 'nova', follow: false, src: a.id, tele });
    w.emit({ e: 'enemyCue', id: a.id, x: a.x, z: a.z, cue: 'frost', heavy: true });
  }
  if (m.includes('burrowing')) {
    if (a.state === 'burrow') {
      a.burrow -= dt;
      if (a.burrow <= 0) { a.untargetable = false; a.state = 'recover'; w.emit({ e: 'blast', x: a.x, z: a.z, r: 2.4, type: 'physical', look: 'erupt' }); if (dist(a.x, a.z, p.x, p.z) < 2.6) w.hurtPlayer(a.dmg * 1.3, 'physical', a, `${a.elite!.title}: Eruption`, { knock: 1.4 }); }
      return;
    }
    if (!a.action && far > 3 && far < 12 && !hasStatus(a, 'root') && !incapacitated(a) && ready('burrow', 9)) {
      const c = w.nav.compNear(p.x, p.z), n = w.nav.nearest(p.x, p.z, c, 2);
      if (n) { w.emit({ e: 'blast', x: a.x, z: a.z, r: 1.4, type: 'physical', look: 'burrow' }); a.state = 'burrow'; a.untargetable = true; a.burrow = 1.25; a.x = n.x; a.z = n.z; a.px = n.x; a.pz = n.z; w.addTelegraph({ shape: 'circle', x: n.x, z: n.z, a: 0, r: 2.4, angle: 360, len: 0, width: 0, dur: 1.25, type: 'physical', owner: a.id, friendly: false }); w.emit({ e: 'enemyCue', id: a.id, x: n.x, z: n.z, cue: 'burrow', heavy: true }); }
    }
  }
}
export { applyStatus, DT };
