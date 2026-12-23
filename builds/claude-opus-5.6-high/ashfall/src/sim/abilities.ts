import { angleDiff, angleTo, dist, segDist } from '../core/math';
import { enemyDmg, enemyHp } from '../content/enemies';
import type { Effect } from '../content/skills';
import type { Action, Actor, HitOpts, Projectile } from './types';
import type { World } from './world';
import { addMark, applyStatus, dealToEnemy, hitEnemy, isBoss, knock, wake } from './combat';
import { smashObject } from './objects';

const RAD = Math.PI / 180;
let volleyId = 1;

export function inArc(ax: number, az: number, a: number, radius: number, angleDeg: number, t: { x: number; z: number; radius: number }) {
  const d = dist(ax, az, t.x, t.z);
  if (d > radius + t.radius) return false;
  if (angleDeg >= 360 || d < t.radius + 0.35) return true;
  return Math.abs(angleDiff(a, angleTo(ax, az, t.x, t.z))) <= (angleDeg * RAD) / 2 + Math.atan2(t.radius, d);
}
function smashNear(w: World, test: (o: { x: number; z: number; radius: number }) => boolean) {
  for (const o of w.objects) if ((o.plan.type === 'urn' || o.plan.type === 'brazier' || o.plan.type === 'barricade') && o.state === 'idle' && test({ x: o.x, z: o.z, radius: o.plan.type === 'barricade' ? 2.4 : 0.5 })) smashObject(w, o);
}

function spawnShot(w: World, e: Extract<Effect, { t: 'shot' }>, x: number, z: number, a: number, m: number, skill: string, o: HitOpts, trace: boolean) {
  const vid = volleyId++;
  for (let i = 0; i < e.count; i++) {
    const off = e.count > 1 ? (i / (e.count - 1) - 0.5) * e.spread * RAD : 0, b = a + off;
    const q: Projectile = { id: w.newId(), x: x + Math.sin(b) * 0.5, z: z + Math.cos(b) * 0.5, px: x, pz: z, vx: Math.sin(b) * e.speed, vz: Math.cos(b) * e.speed, w: e.width, left: e.range, friendly: true, look: e.look, type: e.type, pierce: e.pierce ?? 0, hits: [], coef: e.coef * m, src: w.player.id, skill, opts: o, volley: vid, dmg: 0, trace };
    w.projectiles.push(q);
  }
}

export const fireSkill = {
  /** Run a skill's execution graph at its impact frame. */
  player(w: World, ac: Action) {
    const def = ac.skill!, p = w.player, m = def.kind === 'basic' ? 1 : w.skillMul(def.id), pw = w.d.powers;
    const effects = def.effects3 && ac.combo === 2 ? def.effects3 : def.effects;
    w.combatT = Math.max(w.combatT, 1.5);
    const strike = w.mothStrike ? 1.6 : 1; void strike;
    for (const e of effects) {
      switch (e.t) {
        case 'arc': {
          const area = 1 + (def.tags.includes('area') ? (w.d.bag.areaPct ?? 0) * 0.003 : 0), rad = e.radius * area;
          w.emit({ e: 'swing', id: p.id, skill: def.id, x: p.x, z: p.z, a: ac.a, combo: ac.combo, radius: rad, angle: e.angle });
          let hits = 0;
          for (const t of w.actors) if (!t.dead && inArc(p.x, p.z, ac.a, rad, e.angle, { x: t.x, z: t.z, radius: t.radius * t.scale })) {
            const dmg = hitEnemy(w, t, e.coef * m, e.type, def.id, { burn: e.burn ?? 0, knock: e.knock ?? 0, stagger: e.stagger ?? 5, ...(e.vsBurning ? { vsBurning: e.vsBurning } : {}) });
            if (dmg > 0) hits++;
          }
          if (hits && def.gain) { w.addFocus(def.gain + (w.d.bag.focusOnHit ?? 0) * hits); w.heal((w.d.bag.lifeOnHit ?? 0) * hits); }
          smashNear(w, (o) => inArc(p.x, p.z, ac.a, rad, e.angle, o));
          break;
        }
        case 'shot': {
          const steady = w.hasBuff('steady'), trace = def.id === 'quickshot' && (w.moved >= 2 || pw.has('palefinger'));
          const o: HitOpts = { stagger: e.stagger ?? 5, knock: e.knock ?? 0, ...(e.detonate ? { detonate: e.detonate * m } : {}), ...(e.perTargetCap ? { perTargetCap: e.perTargetCap } : {}), ...(steady ? { mul: 1.7 } : {}) };
          if (def.id === 'ironLitany' && pw.has('unspentBell')) for (const off of [-0.7, 0.7]) spawnShot(w, e, p.x, p.z, ac.a + off, m, def.id, o, false);
          spawnShot(w, e, p.x, p.z, ac.a, m, def.id, o, trace);
          if (def.id === 'quickshot') { w.moved = 0; if (pw.has('palefinger')) spawnShot(w, { ...e, coef: e.coef * 0.5 }, p.x, p.z, ac.a + 0.09, m, def.id, o, false); }
          w.emit({ e: 'swing', id: p.id, skill: def.id, x: p.x, z: p.z, a: ac.a, combo: 0, radius: 0, angle: 0 });
          if (steady) w.removeBuff('steady');
          break;
        }
        case 'blast': {
          let mul = m;
          if (e.heatSpend) { const spent = Math.min(e.heatSpend, w.heat); mul *= 1 + spent * 0.015; w.addHeat(-spent * (pw.has('livingCrucible') ? 0.6 : 1)); }
          const r = e.radius * (1 + (w.d.bag.areaPct ?? 0) * 0.003), x = e.where === 'self' ? p.x : ac.tx, z = e.where === 'self' ? p.z : ac.tz;
          const o: HitOpts = { burn: e.burn ?? 0, knock: e.knock ?? 0, stagger: e.stagger ?? 10 };
          const tele = w.addTelegraph({ shape: 'circle', x, z, a: 0, r, angle: 360, len: 0, width: 0, dur: e.delay / 1000, type: e.type, owner: p.id, friendly: true });
          w.blasts.push({ id: w.newId(), x, z, r, t: 0, dur: e.delay / 1000, type: e.type, coef: e.coef * mul, friendly: true, dmg: 0, opts: o, skill: def.id, look: 'ring', follow: true, src: p.id, tele });
          if (pw.has('mournersTithe')) w.blasts.push({ id: w.newId(), x, z, r: r * 1.1, t: 0, dur: e.delay / 1000 + 0.6, type: e.type, coef: e.coef * mul * 0.6, friendly: true, dmg: 0, opts: o, skill: def.id, look: 'ring', follow: true, src: p.id, tele: 0 });
          break;
        }
        case 'dash': {
          let len = e.dist, a = e.dir === 'away' ? ac.a + Math.PI : ac.a;
          if (e.dir === 'cursor') len = Math.min(e.dist, Math.max(2, dist(p.x, p.z, ac.tx, ac.tz)));
          w.startDash(a, len, (e.dur * len) / e.dist, { coef: (e.coef ?? 0) * m, radius: e.radius ?? 0.6, interrupt: !!e.interrupt, skill: def.id, evade: e.dir === 'away' });
          break;
        }
        case 'pool': w.pools.push({ id: w.newId(), x: p.x, z: p.z, r: e.radius * (1 + (w.d.bag.areaPct ?? 0) * 0.003), t: 0, dur: e.dur, type: e.type, friendly: true, coef: e.coef * m, dmg: 0, tick: 0.15, look: 'flask', skill: def.id, arm: 0, src: p.id }); w.emit({ e: 'blast', x: p.x, z: p.z, r: e.radius, type: e.type, look: 'flask' }); break;
        case 'buff':
          if (e.id === 'guard') w.addPlayerBuff('guard', e.dur * (pw.has('unbrokenOath') ? 2 : 1), 'Guard', 'bastionStep');
          if (e.id === 'mothcloak') { w.addPlayerBuff('mothcloak', e.dur + 0.15 * (m - 1) * 5, 'Mothcloak', 'mothcloak'); w.visible = false; for (const t of w.actors) if (t.alert && !t.boss) t.lostT = 0; }
          if (e.id === 'furnace') w.addPlayerBuff('furnace', e.dur, 'Furnace Heart', 'furnaceHeart', { attackSpeed: 25 * m });
          break;
        case 'trap': {
          const max = 2 + (w.d.bag.trapCount ?? 0); if (w.traps.length >= max) w.traps.shift();
          let l = Math.min(def.range, dist(p.x, p.z, ac.tx, ac.tz)); const c = w.nav.compNear(p.x, p.z);
          while (l > 0.5 && !w.nav.sight(p.x, p.z, p.x + Math.sin(ac.a) * l, p.z + Math.cos(ac.a) * l)) l -= 0.4;
          const q = w.nav.nearest(p.x + Math.sin(ac.a) * l, p.z + Math.cos(ac.a) * l, c, 3) ?? { x: p.x, z: p.z };
          w.traps.push({ id: w.newId(), x: q.x, z: q.z, t: 0, arm: e.arm / 1000, r: e.radius * (1 + (w.d.bag.areaPct ?? 0) * 0.003), trigger: e.trigger, coef: e.coef * m, root: e.root, life: e.life, trapped: false });
          break;
        }
        case 'chain': {
          const hit = w.actors.filter((t) => !t.dead && !t.untargetable && t.def!.ai !== 'inert' || (!t.dead && t.def!.id === 'dummy')).map((t) => ({ t, s: segDist(t.x, t.z, p.x, p.z, p.x + Math.sin(ac.a) * e.range, p.z + Math.cos(ac.a) * e.range) })).filter((q) => q.s[0] <= e.width + q.t.radius * q.t.scale && w.nav.sight(p.x, p.z, q.t.x, q.t.z)).sort((a, b) => a.s[1] - b.s[1])[0]?.t;
          const ex = hit ? hit.x : p.x + Math.sin(ac.a) * e.range, ez = hit ? hit.z : p.z + Math.cos(ac.a) * e.range;
          w.emit({ e: 'chain', x0: p.x, z0: p.z, x1: ex, z1: ez, friendly: true });
          if (!hit) break;
          hitEnemy(w, hit, e.coef * m, 'physical', def.id, { stagger: 30, interrupt: true });
          const gap = dist(p.x, p.z, hit.x, hit.z);
          if (!hit.dead && hit.def!.mass === 'light' && !hit.elite) { const pull = Math.max(0, gap - 1.3); hit.kx -= Math.sin(ac.a) * pull * 7.4; hit.kz -= Math.cos(ac.a) * pull * 7.4; applyStatus(w, hit, 'stun', 0.7, 0); }
          else if (gap > 2.2) w.startDash(ac.a, gap - hit.radius * hit.scale - 1, 220, { skill: def.id, evade: true });
          w.addHeat(8);
          break;
        }
        case 'standard': w.standards = [{ id: w.newId(), x: p.x, z: p.z, t: 0, dur: e.dur, r: e.radius, tick: 0.1, coef: 0.8 * m }]; w.emit({ e: 'blast', x: p.x, z: p.z, r: e.radius, type: 'ember', look: 'standard' }); break;
        case 'rain': w.rains.push({ id: w.newId(), x: p.x + Math.sin(ac.a) * 1.5, z: p.z + Math.cos(ac.a) * 1.5, a: ac.a, len: e.length, width: e.width, t: 0, dur: e.dur, hits: e.hits, done: 0, coef: e.coef * m }); break;
      }
    }
  },
  dashHit(w: World, q: NonNullable<World['dash']>) {
    const p = w.player;
    for (const t of w.enemiesNear(p.x, p.z, q.radius + 0.4)) if (!q.hit.includes(t.id)) { q.hit.push(t.id); hitEnemy(w, t, q.coef, 'physical', q.skill, { knock: 1.4, stagger: 24, interrupt: q.interrupt }); if (t.def!.mass !== 'light' || t.elite || t.boss) q.t = q.dur; }
    smashNear(w, (o) => dist(o.x, o.z, p.x, p.z) < q.radius + 0.6);
  },
};

function springTrap(w: World, t: World['traps'][number]) {
  t.trapped = true;
  w.emit({ e: 'blast', x: t.x, z: t.z, r: t.r, type: 'blight', look: 'snare' });
  for (const e of w.enemiesNear(t.x, t.z, t.r)) hitEnemy(w, e, t.coef, 'blight', 'snareBloom', { poison: 100, root: t.root, stagger: 18 }, t.x, t.z);
  if (w.d.powers.has('widowOfKilns')) { w.emit({ e: 'blast', x: t.x, z: t.z, r: t.r, type: 'ember', look: 'burst' }); for (const e of w.enemiesNear(t.x, t.z, t.r)) hitEnemy(w, e, 1.8, 'ember', 'widowOfKilns', { tags: ['trap', 'area'], burn: 100 }, t.x, t.z); }
}

/** Projectiles, delayed blasts, pools, traps, standards and rain. */
export function stepEffects(w: World, dt: number) {
  const p = w.player;
  w.visible = !w.hasBuff('mothcloak');
  for (const q of w.projectiles) {
    const sp = Math.hypot(q.vx, q.vz), step = sp * dt, n = Math.max(1, Math.ceil(step / 0.35));
    for (let i = 0; i < n && q.left > 0; i++) {
      const ox = q.x, oz = q.z; q.x += (q.vx * dt) / n; q.z += (q.vz * dt) / n; q.left -= step / n;
      if (w.nav.solidAt(q.x, q.z) === 1 && w.nav.solidAt(q.x + (q.vz / sp) * 0.18, q.z - (q.vx / sp) * 0.18) === 1 && w.nav.solidAt(q.x - (q.vz / sp) * 0.18, q.z + (q.vx / sp) * 0.18) === 1) { /* grazing a corner is forgiven */ q.left = -1; w.emit({ e: 'impact', x: ox, z: oz, type: q.type, look: q.look }); break; }
      if (q.friendly) {
        for (const t of w.actors) {
          if (t.dead || t.untargetable || q.hits.includes(t.id)) continue;
          if (segDist(t.x, t.z, ox, oz, q.x, q.z)[0] > q.w + t.radius * t.scale) continue;
          q.hits.push(t.id);
          if (q.opts.perTargetCap) { const c = w.projectiles.filter((o) => o !== q && o.volley === q.volley && o.hits.includes(t.id)).length; if (c >= q.opts.perTargetCap) continue; }
          if (t.mirror > 0) { q.friendly = false; q.vx *= -0.6; q.vz *= -0.6; q.left = 10; q.dmg = t.dmg * 0.6; q.hits = []; q.look = 'mirror'; w.emit({ e: 'block', x: q.x, z: q.z, id: t.id }); break; }
          const dmg = hitEnemy(w, t, q.coef, q.type, q.skill, q.opts, ox - q.vx * 0.05, oz - q.vz * 0.05);
          if (q.skill === 'quickshot' && dmg > 0) { w.addFocus(7 + (w.d.bag.focusOnHit ?? 0)); w.heal(w.d.bag.lifeOnHit ?? 0); }
          if (q.trace && !t.dead) addMark(w, t, 1);
          w.emit({ e: 'impact', x: q.x, z: q.z, type: q.type, look: q.look });
          if (q.pierce-- <= 0) { q.left = -1; break; }
        }
        if (q.left > 0) for (const o of w.objects) if ((o.plan.type === 'urn' || o.plan.type === 'brazier' || o.plan.type === 'barricade') && o.state === 'idle' && dist(o.x, o.z, q.x, q.z) < q.w + (o.plan.type === 'barricade' ? 1.2 : 0.5)) { smashObject(w, o); if (q.pierce-- <= 0) { q.left = -1; break; } }
      } else if (!p.dead && segDist(p.x, p.z, ox, oz, q.x, q.z)[0] <= q.w + 0.36) {
        const src = w.byId.get(q.src) ?? null, at = q.attack;
        const hit = w.hurtPlayer(q.dmg, q.type, src, src?.def ? `${src.def.name}: ${at?.name ?? 'reflected arrow'}` : 'A reflected arrow', { burn: at?.burn ?? 0, chill: at?.chill ?? 0, poison: at?.poison ?? 0, dir: Math.atan2(q.vx, q.vz) });
        if (hit) w.emit({ e: 'impact', x: q.x, z: q.z, type: q.type, look: q.look });
        q.left = -1; break;
      }
    }
  }
  w.projectiles = w.projectiles.filter((q) => q.left > 0);

  for (const b of w.blasts) {
    b.t += dt;
    if (b.friendly && b.follow && b.t < b.dur) { b.x = p.x; b.z = p.z; const t = w.telegraphs.find((q) => q.id === b.tele); if (t) { t.x = p.x; t.z = p.z; } }
    if (b.t < b.dur) continue;
    w.emit({ e: 'blast', x: b.x, z: b.z, r: b.r, type: b.type, look: b.look });
    if (b.friendly) { for (const t of w.enemiesNear(b.x, b.z, b.r)) hitEnemy(w, t, b.coef, b.type, b.skill, b.opts, b.x, b.z); smashNear(w, (o) => dist(o.x, o.z, b.x, b.z) < b.r); }
    else {
      const src = w.byId.get(b.src) ?? null;
      if (dist(p.x, p.z, b.x, b.z) <= b.r + 0.3) w.hurtPlayer(b.dmg, b.type, src, b.skill, { burn: b.opts.burn ?? 0, chill: b.opts.chill ?? 0, poison: b.opts.poison ?? 0, knock: b.opts.knock ?? 0, dir: angleTo(b.x, b.z, p.x, p.z) });
      if (b.hurtsAll) { const hp = enemyHp(w.zoneLevel()); for (const t of w.enemiesNear(b.x, b.z, b.r)) if (t.id !== b.src) { dealToEnemy(w, t, hp * 1.1 * (isBoss(t) ? 0.8 : 1), false, 'ember', 'environment', false, angleTo(b.x, b.z, t.x, t.z), true); if (!t.dead && !isBoss(t)) knock(t, angleTo(b.x, b.z, t.x, t.z), 1.4); } smashNear(w, (o) => dist(o.x, o.z, b.x, b.z) < b.r); }
    }
  }
  w.blasts = w.blasts.filter((b) => b.t < b.dur);

  for (const q of w.pools) {
    q.t += dt; q.tick -= dt;
    if (q.tick > 0 || q.t < q.arm) continue; q.tick = 0.5;
    if (q.friendly) { for (const t of w.enemiesNear(q.x, q.z, q.r)) hitEnemy(w, t, q.coef, q.type, q.skill, { tags: ['area'], poison: q.type === 'blight' ? 40 : 0, stagger: 2, ...(q.skill === 'cartographersEyes' ? { burn: 50 } : {}) }, q.x, q.z); }
    else if (!p.dead && !w.dash?.evade && dist(p.x, p.z, q.x, q.z) < q.r + 0.1) w.hurtPlayer(q.dmg, q.type, null, q.skill, { dot: true });
  }
  w.pools = w.pools.filter((q) => q.t < q.dur);

  for (const t of w.traps) {
    t.t += dt;
    if (t.t >= t.arm && !t.trapped && w.actors.some((e) => !e.dead && !e.untargetable && e.def!.ai !== 'inert' && dist(e.x, e.z, t.x, t.z) < t.trigger + e.radius)) springTrap(w, t);
  }
  w.traps = w.traps.filter((t) => !t.trapped && t.t < t.life);

  for (const s of w.standards) {
    s.t += dt; s.tick -= dt;
    if (s.tick > 0) continue; s.tick = 2.5;
    w.emit({ e: 'blast', x: s.x, z: s.z, r: s.r, type: 'ember', look: 'pulse' });
    for (const e of w.enemiesNear(s.x, s.z, s.r)) { hitEnemy(w, e, s.coef, 'ember', 'ashenStandard', { tags: ['area'], burn: 30, stagger: 8 }, s.x, s.z); if (!e.dead && e.def!.mass === 'light' && !e.elite) applyStatus(w, e, 'taunt', 1.6, 0, s.x, s.z); }
  }
  w.standards = w.standards.filter((s) => s.t < s.dur);

  for (const r of w.rains) {
    r.t += dt;
    const due = Math.min(r.hits, Math.floor((r.t / r.dur) * r.hits) + 1);
    while (r.done < due) {
      const f = (r.done + 0.5) / r.hits, cx = r.x + Math.sin(r.a) * r.len * f, cz = r.z + Math.cos(r.a) * r.len * f; r.done++;
      w.emit({ e: 'blast', x: cx, z: cz, r: r.width / 2, type: 'physical', look: 'rain' });
      for (const e of w.enemiesNear(cx, cz, r.width / 2)) hitEnemy(w, e, r.coef, 'physical', 'horizonCall', { stagger: 9, knock: 0.2 }, r.x, r.z);
    }
  }
  w.rains = w.rains.filter((r) => r.t < r.dur);
}

/** Enemy-side helpers shared by AI and boss code. */
export function enemyShot(w: World, a: Actor, ang: number, at: NonNullable<Action['attack']>, look: string, dmg = a.dmg * at.coef) {
  const sp = at.speed ?? 10;
  w.projectiles.push({ id: w.newId(), x: a.x + Math.sin(ang) * (a.radius * a.scale + 0.2), z: a.z + Math.cos(ang) * (a.radius * a.scale + 0.2), px: a.x, pz: a.z, vx: Math.sin(ang) * sp, vz: Math.cos(ang) * sp, w: at.width ?? 0.3, left: at.range + 5, friendly: false, look, type: at.type, pierce: 0, hits: [], coef: 0, src: a.id, skill: at.id, opts: {}, volley: 0, attack: at, dmg, trace: false });
}
export { wake, enemyDmg };
