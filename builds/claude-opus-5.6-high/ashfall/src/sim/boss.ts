import { TAU, angleDiff, angleTo, clamp, dist, segDist, turnToward } from '../core/math';
import { ENEMIES, type AttackDef } from '../content/enemies';
import type { Actor } from './types';
import type { World } from './world';
import { applyStatus, phaseFor } from './combat';
import { enemyShot } from './abilities';
import { begin, stepAttack, strike } from './ai';

/** Boss director: phases, weighted anti-repeat pattern choice, stagger meter, enrage, scripted attacks. */
export function stepBoss(w: World, a: Actor, dt: number, far: number) {
  const b = a.boss!, p = w.player, def = a.def!, ar = w.plan.arena;
  if (!a.alert) {
    if (!p.dead && ar && dist(p.x, p.z, ar.x, ar.z) < ar.r - 1 && w.visible) { a.alert = true; b.intro = 1.6; w.bossActive = a; w.emit({ e: 'bossStart', def: def.id }); sealArena(w, true); }
    return;
  }
  if (p.dead) { a.action = null; b.beam = 0; return; }
  b.t += dt;
  if (b.intro > 0) { b.intro -= dt; return; }
  if (b.t > 240 && !b.enrage) { b.enrage = true; a.dmg *= 1.5; w.emit({ e: 'toast', text: `${def.name} is enraged`, tone: 'bad' }); }

  // phases by health
  const want = phaseFor(def.id, a.hp / a.maxHp);
  if (want > b.phase) nextPhase(w, a, want);

  if (b.broken > 0) {
    b.broken -= dt;
    if (b.broken <= 0) { // Toll-Keeper armor stays broken until the second phase re-forges it once
      if (def.id === 'tollkeeper') b.meter = b.phase === 2 && !b.reformed ? ((b.reformed = true), b.meterMax) : 0;
      else b.meter = b.meterMax;
    }
    return;
  }
  if (def.id === 'engine') stepEngine(w, a, dt);
  if (a.action) { if (!scripted(w, a, dt)) stepAttack(w, a, dt); return; }

  a.think -= dt;
  if (def.speed > 0) { // keep walking pressure between attacks
    a.a = turnToward(a.a, angleTo(a.x, a.z, p.x, p.z), 3.2 * dt);
    if (far > 3.4) { const s = def.speed * (b.phase === 2 ? 1.2 : 1) * (a.statuses.some((q) => q.id === 'slow' || q.id === 'chill') ? 0.75 : 1) * dt; a.x += Math.sin(a.a) * s; a.z += Math.cos(a.a) * s; }
  }
  if (a.think > 0) return;
  const pool = def.attacks.filter((q) => (q.weight ?? 0) > 0 && (!q.phase || q.phase.includes(b.phase)) && (a.cds[q.id] ?? 0) <= 0 && far <= q.range + 1.4 && far >= (q.minRange ?? 0));
  if (!pool.length) return;
  const q = w.rng.weighted(pool, (x) => (x.weight ?? 1) * (b.recent[0] === x.id ? 0.12 : b.recent[1] === x.id ? 0.55 : 1));
  b.recent.unshift(q.id); b.recent.length = Math.min(3, b.recent.length);
  a.think = (b.phase === 2 && def.id === 'tollkeeper' ? 0.35 : 0.6) * (b.enrage ? 0.4 : 1);
  begin(w, a, q);
  if (q.id === 'quadrant') telegraphQuadrant(w, a);
}

function nextPhase(w: World, a: Actor, phase: number) {
  const b = a.boss!; b.phase = phase; b.recent = [];
  if (a.action?.tele) w.removeTelegraph(a.action.tele);
  w.telegraphs = w.telegraphs.filter((t) => t.owner !== a.id); w.blasts = w.blasts.filter((q) => q.src !== a.id);
  a.action = null; b.beam = 0; a.think = 1.4;
  w.emit({ e: 'bossPhase', def: a.def!.id, phase });
  if (a.def!.id === 'tollkeeper') { if (b.broken <= 0) { b.meter = b.meterMax; b.reformed = true; } }
  else if (phase === 2) {
    const ar = w.plan.arena!; a.untargetable = true; b.conduits = [];
    for (let i = 0; i < 3; i++) { const an = (i / 3) * TAU + 0.5; const c = w.spawnEnemy('conduit', ar.x + Math.sin(an) * 9, ar.z + Math.cos(an) * 9, a.pack, { summoned: true }); c.maxHp = c.hp = a.maxHp * 0.065; c.noReward = true; b.conduits.push(c.id); }
  } else if (phase === 3) { a.untargetable = false; b.meter = b.meterMax; b.race = 0; a.cds.orison = 5; }
}

function sealArena(w: World, shut: boolean) {
  const s = w.objects.find((o) => o.plan.type === 'seal'); if (!s) return;
  if (shut && s.state === 'idle') { s.state = 'done'; s.t = 0; s.cells = new Map(); w.nav.setBox(s.x, s.z, s.plan.rot, s.plan.hx!, s.plan.hz!, 1, s.cells); w.nav.rebuild(); w.emit({ e: 'object', type: 'seal', id: s.id, x: s.x, z: s.z, state: 'shut' }); }
  if (!shut && s.cells) { w.openCells(s); s.state = 'open'; s.t = 0; w.emit({ e: 'object', type: 'seal', id: s.id, x: s.x, z: s.z, state: 'open' }); }
}
export const openArena = (w: World) => sealArena(w, false);

/** Scripted attacks return true while they own the action clock. */
function scripted(w: World, a: Actor, dt: number): boolean {
  const ac = a.action!, q = ac.attack!, b = a.boss!;
  if (q.shape !== 'script') { if (q.id === 'sweep' && b.phase === 2 && !ac.fired && ac.t + dt * 1000 >= ac.windup && ac.combo === 0) queueFollowUp(w, a, q); return false; }
  ac.t += dt * 1000;
  if (q.id === 'orison') { orison(w, a); return true; }
  if (!ac.fired && ac.t >= ac.windup) {
    ac.fired = true; w.emit({ e: 'enemyStrike', id: a.id, x: a.x, z: a.z, a: a.a, attack: q.id, shape: 'script', type: q.type, radius: 3, angle: 360 });
    if (q.id === 'lanterns') { const n = w.veteran ? 4 : 3, ar = w.plan.arena!; for (let i = 0; i < n; i++) { const an = w.rng.range(0, TAU), c = w.nav.nearest(ar.x + Math.sin(an) * 8, ar.z + Math.cos(an) * 8, w.nav.compNear(w.player.x, w.player.z), 5); if (c) { const m = w.spawnEnemy('mite', c.x, c.z, a.pack, { summoned: true, spawnT: 0.7 }); m.alert = true; m.state = 'approach'; } } }
    if (q.id === 'repair') for (let i = 0; i < (w.veteran ? 3 : 2); i++) { const ar = w.plan.arena!, an = w.rng.range(0, TAU), c = w.nav.nearest(ar.x + Math.sin(an) * 9.5, ar.z + Math.cos(an) * 9.5, w.nav.compNear(w.player.x, w.player.z), 5); if (c) { const m = w.spawnEnemy('scribe', c.x, c.z, a.pack, { summoned: true, spawnT: 0.7 }); m.alert = true; m.hp = m.maxHp *= 0.7; } }
    if (q.id === 'beams') { b.beam = q.execute / 1000; b.beamA = angleTo(a.x, a.z, w.player.x, w.player.z) + Math.PI / (b.phase === 3 ? 3 : 2); b.beamDir = w.rng.chance(0.5) ? 1 : -1; b.beams = b.phase === 3 ? 3 : 2; }
    if (q.id === 'quadrant') { const ar = w.plan.arena!; const an = ac.a; w.pools.push({ id: w.newId(), x: ar.x, z: ar.z, r: ar.r + 2, t: 0, dur: 3.6, type: 'blight', friendly: false, coef: 0, dmg: 0, tick: 99, look: `quad:${an.toFixed(3)}`, skill: 'Blighted Quarter', arm: 0, src: a.id }); }
  }
  if (q.id === 'volley' && ac.fired) { // three rings, each rotated into the gaps of the last
    const n = Math.floor((ac.t - ac.windup) / 300); if (n >= ac.combo && ac.combo < 3) { const k = w.veteran ? 14 : 11; for (let i = 0; i < k; i++) enemyShot(w, a, ac.a + ((i + ac.combo * 0.5) / k) * TAU, { ...q, speed: 6.6, width: 0.34, range: 16 }, 'star', a.dmg * q.coef); ac.combo++; w.emit({ e: 'enemyCue', id: a.id, x: a.x, z: a.z, cue: 'volley', heavy: false }); }
  }
  if (ac.t >= ac.windup + ac.execute + ac.recover) { a.cds[q.id] = q.cooldown; a.action = null; }
  return true;
}
function queueFollowUp(w: World, a: Actor, q: AttackDef) { // phase two answers its own sweep with a delayed line
  const ang = angleTo(a.x, a.z, w.player.x, w.player.z);
  a.action!.combo = 1;
  w.addTelegraph({ shape: 'line', x: a.x, z: a.z, a: ang, r: 0, angle: 0, len: 10, width: 1.8, dur: 0.95, type: 'ember', owner: a.id, friendly: false });
  for (let i = 1; i <= 5; i++) w.blasts.push({ id: w.newId(), x: a.x + Math.sin(ang) * i * 2, z: a.z + Math.cos(ang) * i * 2, r: 1.05, t: 0, dur: 0.95 + i * 0.05, type: 'ember', coef: 0, friendly: false, dmg: a.dmg * q.coef * 0.7, opts: { burn: 60 }, skill: 'The Toll-Keeper: Afterchain', look: 'fissure', follow: false, src: a.id, tele: 0 });
}
function telegraphQuadrant(w: World, a: Actor) {
  const ar = w.plan.arena!, ac = a.action!; ac.a = Math.floor(angleTo(ar.x, ar.z, w.player.x, w.player.z) / (TAU / 4)) * (TAU / 4) + TAU / 8;
  ac.tele = w.addTelegraph({ shape: 'quad', x: ar.x, z: ar.z, a: ac.a, r: ar.r + 1, angle: 90, len: 0, width: 0, dur: ac.windup / 1000, type: 'blight', owner: a.id, friendly: false });
}

function stepEngine(w: World, a: Actor, dt: number) {
  const b = a.boss!, p = w.player, ar = w.plan.arena!;
  a.x = a.homeX; a.z = a.homeZ;
  // phase 2: the shell opens only through its conduits
  if (b.phase === 2 && a.untargetable) {
    const left = b.conduits.filter((id) => w.byId.get(id) && !w.byId.get(id)!.dead).length;
    if (!left) { a.untargetable = false; b.meter = 1; b.conduits = []; a.hp = Math.min(a.hp, a.maxHp * 0.6); w.emit({ e: 'toast', text: 'The shell is open', tone: 'good' }); applyStatus(w, a, 'stun', 1, 0); }
  }
  // sweeping beams
  if (b.beam > 0) {
    b.beam -= dt; const sp = (b.phase === 3 ? 0.42 : 0.62) * (w.veteran ? 1.12 : 1) * b.beamDir;
    b.beamA += sp * dt * clamp((a.action?.t ?? 9999) / 600 - 2, 0.2, 1);
    a.modT.beam = (a.modT.beam ?? 0) - dt;
    for (let i = 0; i < b.beams; i++) {
      const an = b.beamA + (i / b.beams) * TAU;
      if (a.modT.beam <= 0 && segDist(p.x, p.z, a.x + Math.sin(an) * 2, a.z + Math.cos(an) * 2, a.x + Math.sin(an) * ar.r, a.z + Math.cos(an) * ar.r)[0] < 0.62 && !w.dash?.evade) { a.modT.beam = 0.45; w.hurtPlayer(a.dmg * 0.75, 'ember', a, 'Orison Engine: Rotating Orison', { burn: 40 }); }
    }
  }
  // lingering quadrant blight
  for (const q of w.pools) if (q.look.startsWith('quad:') && q.t > 0) { a.modT.quad = (a.modT.quad ?? 0) - dt; if (a.modT.quad <= 0 && Math.abs(angleDiff(Number(q.look.slice(5)), angleTo(q.x, q.z, p.x, p.z))) < TAU / 8 && dist(p.x, p.z, q.x, q.z) < q.r) { a.modT.quad = 0.5; w.hurtPlayer(a.dmg * 0.34, 'blight', a, 'Orison Engine: Blighted Quarter', { poison: 30 }); } }
  // phase 3: the stagger race
  if (b.phase === 3 && !a.action && (a.cds.orison ?? 0) <= 0 && b.beam <= 0) { b.meter = b.meterMax * 0.8; begin(w, a, ENEMIES.engine!.attacks.find((q) => q.id === 'orison')!); w.emit({ e: 'toast', text: 'The Engine begins its final orison. Break it!', tone: 'bad' }); a.action!.tele = w.addTelegraph({ shape: 'circle', x: a.x, z: a.z, a: 0, r: ar.r + 2, angle: 360, len: 0, width: 0, dur: 9, type: 'ember', owner: a.id, friendly: false }); }
}
function orison(w: World, a: Actor) { // breaking the meter clears this action; otherwise the whole arena burns
  const ac = a.action!, b = a.boss!; b.race = clamp(ac.t / ac.windup, 0, 1);
  if (!ac.fired && ac.t >= ac.windup) { ac.fired = true; w.emit({ e: 'blast', x: a.x, z: a.z, r: w.plan.arena!.r + 2, type: 'ember', look: 'orison' }); strike(w, a, ac.attack!, w.veteran ? 1.1 : 0.95); }
  if (ac.t >= ac.windup + ac.execute + ac.recover) { a.cds.orison = 20; a.action = null; b.race = 0; }
}
