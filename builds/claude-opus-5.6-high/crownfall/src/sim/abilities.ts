import { HEROES, abilityDamage, type HeroId, type Slot } from '../content/heroes';
import { brushAt } from '../content/map';
import { dist, type CastTarget, type Unit } from './unit';
import type { Proj, World, Zone } from './world';

export interface AbilityImpl {
  check?(w: World, u: Unit, t: CastTarget): string | null;
  /** Ground warning shown to both teams during the windup. Returns the zone id. */
  telegraph?(w: World, u: Unit, t: CastTarget, dur: number): number;
  fire(w: World, u: Unit, t: CastTarget, rank: number, castId: number): void;
  recast?(w: World, u: Unit): string | null;
  recastEnd?(w: World, u: Unit): void;
}
export interface Kit {
  abilities: Record<Slot, AbilityImpl>;
  tick?(w: World, u: Unit): void;
  onAttackStart?(w: World, u: Unit, t: Unit): void;
  onAttackHit?(w: World, u: Unit, t: Unit, dmg: number): void;
  onAbilityHit?(w: World, u: Unit, t: Unit, slot: Slot, castId: number): void;
}

const def = (u: Unit, s: Slot) => u.hero!.def.abilities[s];
const val = (u: Unit, s: Slot, k: string, r: number) => def(u, s).v[k][r - 1];
const dmg = (u: Unit, s: Slot, r: number, k = 'dmg') => abilityDamage(def(u, s), r, u.stats.ad, u.stats.ap, k);
const ang = (t: CastTarget) => Math.atan2(t.uz, t.ux);
const circleTele = (slot: Slot, r: number) => (w: World, u: Unit, t: CastTarget, dur: number) => w.zone(u, { kind: `tele_${u.type}_${slot}`, shape: 'circle', x: t.x, z: t.z, r, dur, tele: true, ultimate: slot === 'R' }).id;
const coneTele = (slot: Slot) => (w: World, u: Unit, t: CastTarget, dur: number) => { const i = def(u, slot).indicator as { half: number }; return w.zone(u, { kind: `tele_${u.type}_${slot}`, shape: 'cone', x: u.x, z: u.z, a: ang(t), r: def(u, slot).range, w: i.half, dur, tele: true }).id; };

// --- Brannoch --------------------------------------------------------------------
const brannoch: Kit = {
  tick(w, u) {
    const p = u.hero!.passive, near = w.heroes.some((h) => h.alive && h.team !== u.team && dist(h, u) < 7);
    if (near) { p.a += 1 / 30; if (p.a >= 3 + p.b) { p.b++; w.addBuff(u, { id: 'setinstone', dur: 4, src: u, max: 5, mods: { armor: 4 + u.hero!.level * 0.5, ward: 4 + u.hero!.level * 0.5 } }); } }
    else { p.a = 0; p.b = 0; }
  },
  abilities: {
    Q: {
      telegraph: coneTele('Q'),
      fire(w, u, t, r, c) {
        const a = ang(t), R = def(u, 'Q').range; w.fx('hammer', u.x, u.z, { a, r: R, tm: u.team });
        for (const e of w.foesInCone(u.team, u.x, u.z, a, 0.82, R)) {
          const inner = dist(u, e) - e.radius < R * 0.52;
          w.abilityHit(u, e, 'Q', dmg(u, 'Q', r) + (inner ? val(u, 'Q', 'bonus', r) : 0), 'physical', 'Fault Hammer', c);
          if (inner) w.addBuff(e, { id: 'stagger', cc: 'stun', dur: val(u, 'Q', 'stun', r), src: u });
          else w.addBuff(e, { id: 'faultslow', cc: 'slow', slow: val(u, 'Q', 'slow', r), dur: 1.5, src: u });
        }
      },
    },
    W: {
      fire(w, u, t, r) {
        const a = ang(t), segs = [-2, -1, 0, 1, 2].map((i) => { const off = i * 1.15, back = -Math.abs(i) * Math.abs(i) * 0.18; return { x: t.x - t.uz * off + t.ux * back, z: t.z + t.ux * off + t.uz * back }; }).filter((s) => w.nav.clearance(s.x, s.z) > -0.4);
        if (!segs.length) return;
        const wall = w.spawn('wall', 'rampart', u.team, t.x, t.z, 0.7); wall.stats.hp = wall.hp = val(u, 'W', 'hp', r); wall.segs = segs; wall.owner = u.id; wall.face = a; wall.sight = 0; wall.expires = w.time + 3;
        for (const s of segs) w.nav.addBlocker({ id: wall.id, x: s.x, z: s.z, r: 0.65 });
        w.fx('rampart', t.x, t.z, { a, tm: u.team });
        for (const e of w.units) if (e.alive && e.mobile) w.nav.resolve(e, Math.min(0.5, e.radius));
      },
    },
    E: {
      fire(w, u, t) {
        const R = def(u, 'E').range; let best: { x: number; z: number; id: number; d: number } | null = null;
        for (const h of w.heroes) if (h !== u && h.alive && h.team === u.team) { const rx = h.x - u.x, rz = h.z - u.z, l = rx * t.ux + rz * t.uz; if (l > 0.5 && l < R && Math.abs(-rx * t.uz + rz * t.ux) < 1.1 && (!best || l < best.d)) best = { x: h.x, z: h.z, id: h.id, d: l }; }
        const hit = w.nav.raycast(u.x, u.z, t.ux, t.uz, R, 0.1);
        if (hit && (!best || hit.dist < best.d)) best = { x: hit.x, z: hit.z, id: 0, d: hit.dist };
        if (!best || best.d < 1.2) { const h = u.hero!; h.cd.E = w.time + 1.5; h.cdDur.E = 1.5; w.err(u, 'Nothing to anchor to'); w.fx('anchormiss', u.x, u.z, { x2: u.x + t.ux * R, z2: u.z + t.uz * R }); return; }
        u.hero!.recast = { slot: 'E', until: w.time + 3, x: best.x, z: best.z, id: best.id };
        w.zone(u, { kind: 'anchor', shape: 'circle', x: best.x, z: best.z, r: 0.6, dur: 3 }); w.fx('anchor', u.x, u.z, { x2: best.x, z2: best.z });
      },
      recast(w, u) {
        const rc = u.hero!.recast!; const a = rc.id ? w.byId.get(rc.id) : null; const x = a?.x ?? rc.x, z = a?.z ?? rc.z, d = Math.hypot(x - u.x, z - u.z) || 1;
        u.hero!.recast = null; for (const q of w.zones) if (q.kind === 'anchor' && q.owner === u.id) q.dead = true;
        const r = u.hero!.ranks.E, k = Math.max(0, d - (rc.id ? 1.2 : 0.8)) / d; if (u.cast || u.dash) return 'Busy';
        w.startDash(u, u.x + (x - u.x) * k, u.z + (z - u.z) * k, 20); w.shield(u, u, val(u, 'E', 'shield', r) + u.stats.ap * 0.4, 2.5, 'anchorshield'); w.fx('dash', u.x, u.z, { x2: x, z2: z, id: u.id }); return null;
      },
    },
    R: {
      telegraph: (w, u, t, dur) => w.zone(u, { kind: 'tele_brannoch_R', shape: 'circle', x: t.x, z: t.z, r: 3.8, dur: dur + 0.55, tele: true, ultimate: true }).id,
      fire(w, u, t, r, c) {
        w.startDash(u, t.x, t.z, 1, { dur: 0.55, untargetable: false, hop: 6, onEnd: () => {
          w.fx('citybreaker', t.x, t.z, { r: 3.8, tm: u.team });
          for (const e of w.foesIn(u.team, t.x, t.z, 3.8)) { w.abilityHit(u, e, 'R', dmg(u, 'R', r), 'physical', 'Citybreaker', c); w.addBuff(e, { id: 'cityair', cc: 'airborne', dur: val(u, 'R', 'air', r), src: u }); }
        } });
      },
    },
  },
};

// --- Suri Vale ----------------------------------------------------------------------
const suri: Kit = {
  tick(w, u) { const p = u.hero!.passive; const m = Math.hypot(u.x - p.b, u.z - p.c); p.b = u.x; p.c = u.z; if (m < 3) p.a = Math.min(1, p.a + m / 6); void w; },
  onAttackStart(_w, u) { const p = u.hero!.passive; p.id = Math.round(p.a * 100); p.a = 0; },
  onAttackHit(w, u, t) {
    const p = u.hero!.passive, h = u.hero!;
    if (p.id > 10 && t.kind !== 'structure') { const k = p.id / 100; w.damage(u, t, k * (14 + 5 * (h.level - 1) + 0.25 * u.stats.ad), 'arcane', { label: 'Hot Route' }); if (k > 0.8) w.fx('ember', t.x, t.z, { id: t.id }); }
    const b = t.has('parcel'); if (b && b.src === u.id) { b.until -= 0.8; for (const z of w.zones) if (z.kind === 'parcel' && z.follow === t.id && z.owner === u.id) { z.born -= 0.8; } }
  },
  abilities: {
    Q: {
      fire(w, u, t, r, c) {
        const base = dmg(u, 'Q', r);
        w.shoot(u, { kind: 'ricochet', x: u.x + t.ux * 0.5, z: u.z + t.uz * 0.5, ux: t.ux, uz: t.uz, speed: 21, r: 0.4, left: def(u, 'Q').range, bounces: 1, onHit: (_w, p, e) => { w.abilityHit(u, e, 'Q', base * (p.bounces ? 1 : 1.25), 'physical', 'Ricochet Bolt', c); w.fx('boltHit', e.x, e.z, { r: 1 }); return true; } });
      },
    },
    W: {
      fire(w, u, t, r) {
        const p = w.dashDir(u, t.ux, t.uz, def(u, 'W').range), len = Math.hypot(p.x - u.x, p.z - u.z), a = ang(t);
        w.fx('dash', u.x, u.z, { x2: p.x, z2: p.z, id: u.id });
        if (len > 0.5) w.zone(u, { kind: 'slipstream', shape: 'rect', x: (u.x + p.x) / 2, z: (u.z + p.z) / 2, a, r: len + 1, w: 2, dur: 4, every: 0.1, data: new Set([u.id]), onTick: (_w, z) => { for (const h of w.alliesIn(u.team, z.x, z.z, 5)) if (!z.data!.has(h.id) && w.inRect(h, z.x, z.z, a, len + 1, 2)) { z.data!.add(h.id); w.addBuff(h, { id: 'slipstream', dur: 2, src: u, mods: { msPct: val(u, 'W', 'speed', r) } }); w.fx('speed', h.x, h.z, { id: h.id }); } } });
        w.startDash(u, p.x, p.z, 15);
      },
    },
    E: {
      fire(w, u, t, r, c) {
        const e = t.unit; if (!e || !e.alive) return; const n = dmg(u, 'E', r), fuse = val(u, 'E', 'fuse', r);
        const boom = (x: number, z: number) => { w.fx('parcelboom', x, z, { r: 2.7, tm: u.team }); for (const f of w.foesIn(u.team, x, z, 2.7)) w.abilityHit(u, f, 'E', n, 'physical', 'Parcel Charge', c); };
        w.addBuff(e, { id: 'parcel', dur: fuse, src: u, onEnd: (_w, q, _b, why) => { if (why !== 'cleanse') boom(q.x, q.z); for (const z of w.zones) if (z.kind === 'parcel' && z.follow === q.id && z.owner === u.id) z.dead = true; } });
        w.zone(u, { kind: 'parcel', shape: 'circle', x: e.x, z: e.z, r: 2.7, dur: fuse, follow: e.id, tele: true }); w.fx('attach', e.x, e.z, { id: e.id });
      },
    },
    R: {
      telegraph(w, u, t, dur) { u.reveal[u.team === 0 ? 1 : 0] = w.time + dur + 0.4; const L = def(u, 'R').range; return w.zone(u, { kind: 'tele_suri_R', shape: 'rect', x: u.x + (t.ux * L) / 2, z: u.z + (t.uz * L) / 2, a: ang(t), r: L, w: 1.7, dur, tele: true, ultimate: true, global: true }).id; },
      fire(w, u, t, r, c) {
        const base = dmg(u, 'R', r); w.fx('redline', u.x, u.z, { a: ang(t), tm: u.team });
        w.shoot(u, { kind: 'redline', x: u.x, z: u.z, ux: t.ux, uz: t.uz, speed: 40, r: 0.85, left: def(u, 'R').range, pierceTerrain: true, ultimate: true, onHit: (_w, p, e) => { w.abilityHit(u, e, 'R', base * (1 + 0.8 * Math.min(1, p.traveled / 25)), 'physical', 'Redline Delivery', c); w.fx('boltHit', e.x, e.z, { r: 1.6 }); return false; } });
      },
    },
  },
};

// --- Oru --------------------------------------------------------------------------------
/** Shared Wing: unbroken shields return part of what is left as health. */
const sharedWing = (w: World, src: Unit) => (_w: World, q: Unit, b: { shield?: number }, why: string) => { if (why === 'expire' && b.shield && b.shield > 1) w.heal(src, q, b.shield * 0.35); };
const oru: Kit = {
  abilities: {
    Q: {
      fire(w, u, t, r, c) {
        w.shoot(u, {
          kind: 'swarm', x: u.x + t.ux * 0.6, z: u.z + t.uz * 0.6, ux: t.ux, uz: t.uz, speed: 10.5, r: 0.65, left: def(u, 'Q').range,
          filter: (_w, _p, e) => e.id !== u.id && (e.team !== u.team || e.kind === 'hero'),
          onHit: (_w, _p, e) => { if (e.team === u.team) w.shield(u, e, val(u, 'Q', 'shield', r) + 0.65 * u.stats.ap, 3, 'swarm', sharedWing(w, u)); else { w.abilityHit(u, e, 'Q', dmg(u, 'Q', r), 'arcane', 'Luminous Swarm', c); w.fx('mothburst', e.x, e.z, { r: 1.2 }); } return true; },
        });
      },
    },
    W: {
      telegraph: circleTele('W', 3.8),
      fire(w, u, t, r, c) {
        const slow = val(u, 'W', 'slow', r), n = dmg(u, 'W', r); w.fx('hush', t.x, t.z, { r: 3.8 });
        w.zone(u, { kind: 'hush', shape: 'circle', x: t.x, z: t.z, r: 3.8, dur: 4, every: 0.5, onTick: (_w, z) => { const full = Math.round((w.time - z.born) * 2) % 2 === 0; for (const e of w.foesIn(u.team, z.x, z.z, z.r)) { w.addBuff(e, { id: 'hushed', cc: 'slow', slow, sight: 3.5, dur: 0.65, src: u }); if (full) w.abilityHit(u, e, 'W', n, 'arcane', 'Hush Field', w.time - z.born < 0.2 ? c : 0); } } });
      },
    },
    E: { fire(w, u, t, r) { const a = t.unit ?? u; w.addBuff(a, { id: 'draft', dur: 2.5, src: u, mods: { msPct: val(u, 'E', 'speed', r) } }); w.addBuff(a, { id: 'guiding', dur: 6, src: u, data: dmg(u, 'E', r) }); w.fx('draft', a.x, a.z, { id: a.id }); } },
    R: {
      telegraph: (w, u, t, dur) => w.zone(u, { kind: 'tele_oru_R', shape: 'rect', x: u.x + t.ux * 7.5, z: u.z + t.uz * 7.5, a: ang(t), r: 15, w: 8, dur: dur + 0.4, tele: true, ultimate: true }).id,
      fire(w, u, t, r, c) {
        const a = ang(t), done = new Set<number>(), sp = 9, x0 = u.x, z0 = u.z, n = dmg(u, 'R', r); let trav = 0;
        w.zone(u, { kind: 'migration', shape: 'rect', x: x0, z: z0, a, r: 1.6, w: 8, dur: 15 / sp, ultimate: true, every: 0, onTick: (_w, z) => {
          trav = Math.min(15, trav + sp / 30); z.x = x0 + t.ux * trav; z.z = z0 + t.uz * trav;
          for (const h of w.alliesIn(u.team, z.x, z.z, 6)) if (!done.has(h.id) && w.inRect(h, z.x, z.z, a, 1.6, 8)) { done.add(h.id); w.shield(u, h, val(u, 'R', 'shield', r) + 0.6 * u.stats.ap, 4, 'migration', sharedWing(w, u)); }
          for (const e of w.foesIn(u.team, z.x, z.z, 6)) if (!done.has(e.id) && w.inRect(e, z.x, z.z, a, 1.6, 8)) { done.add(e.id); w.abilityHit(u, e, 'R', n, 'arcane', 'Night Migration', c); w.addBuff(e, { id: 'nightroot', cc: 'root', dur: val(u, 'R', 'root', r), src: u }); }
        } });
      },
    },
  },
};

// --- Kesh ---------------------------------------------------------------------------------
const keshMark = (w: World, u: Unit, t: Unit) => { if ((t.kind === 'hero' || t.kind === 'monster' || t.kind === 'objective' || t.kind === 'dummy') && u.hero!.passive.id !== t.id) { u.hero!.passive.id = t.id; w.addBuff(t, { id: 'keshmark', dur: 8, src: u }); } };
const kesh: Kit = {
  onAttackHit(w, u, t) {
    const p = u.hero!.passive;
    if (p.id === t.id && t.has('keshmark') && w.time >= p.a) { p.a = w.time + 2.5; w.heal(u, u, (14 + 4 * (u.hero!.level - 1)) * (t.kind === 'monster' || t.kind === 'objective' ? 2 : 1)); w.addBuff(t, { id: 'keshmark', dur: 8, src: u }); }
    else { const b = t.has('keshmark'); if (!b) p.id = 0; keshMark(w, u, t); }
  },
  onAbilityHit(w, u, t) { keshMark(w, u, t); },
  abilities: {
    Q: {
      telegraph: coneTele('Q'),
      fire(w, u, t, r, c) {
        const a = ang(t), R = def(u, 'Q').range; const swing = (n: number) => {
          if (!u.alive) return; w.fx('cleave', u.x, u.z, { a, r: R, id: n, tm: u.team });
          for (const e of w.foesInCone(u.team, u.x, u.z, a, 1, R)) { const miss = n ? Math.min(e.kind === 'hero' ? 1e9 : 160, (e.maxHp - e.hp) * val(u, 'Q', 'miss', r)) : 0; w.abilityHit(u, e, 'Q', dmg(u, 'Q', r) + miss, 'physical', 'Reed Cleaver', n ? c : 0); w.emit({ e: 'hit', id: e.id, by: 'cleave', x: e.x, z: e.z }, w.at(e)); }
        };
        swing(0); w.zone(u, { kind: 'cleave2', shape: 'cone', x: u.x, z: u.z, a, r: R, w: 1, dur: 0.38, tele: true, follow: u.id, onEnd: () => swing(1) });
      },
    },
    W: {
      fire(w, u, _t, r, c) {
        w.fx('bogskin', u.x, u.z, { id: u.id });
        w.addBuff(u, { id: 'bogskin', dur: 2.5, src: u, dr: val(u, 'W', 'dr', r), data: 0, onEnd: (_w, q, b, why) => {
          if (why === 'death') return; const got = b.data ?? 0, k = Math.min(1, got / (q.maxHp * 0.12)); w.fx('bogburst', q.x, q.z, { r: 4, tm: q.team });
          for (const e of w.foesIn(q.team, q.x, q.z, 4)) { w.addBuff(e, { id: 'bogslow', cc: 'slow', slow: val(q, 'W', 'slow', r) + 0.3 * k, dur: 1.8, src: q }); w.abilityHit(q, e, 'W', 20 + Math.min(q.maxHp * 0.12, got * 0.5), 'arcane', 'Bogskin', c); }
        } });
      },
    },
    E: { fire(w, u, t, r) { const p = w.nav.nearestOpen(t.x, t.z, u.radius), d = dist(u, p); const q = d > def(u, 'E').range + 1.5 ? w.dashDir(u, t.ux, t.uz, def(u, 'E').range) : p; w.fx('burrow', u.x, u.z); w.startDash(u, q.x, q.z, 1, { dur: 0.38, untargetable: true, hop: -1, onEnd: () => { w.fx('emerge', u.x, u.z, { id: u.id }); w.addBuff(u, { id: 'sinkstep', dur: 4, src: u, mods: { as: val(u, 'E', 'as', r) } }); } }); } },
    R: {
      telegraph: circleTele('R', 5.5),
      fire(w, u, t, r, c) {
        w.fx('fen', t.x, t.z, { r: 5.5 });
        w.zone(u, { kind: 'fen', shape: 'circle', x: t.x, z: t.z, r: 5.5, dur: val(u, 'R', 'dur', r), ultimate: true, every: 0.5, onTick: (_w, z) => {
          const full = Math.round((w.time - z.born) * 2) % 2 === 0;
          for (const e of w.foesIn(u.team, z.x, z.z, z.r)) { w.addBuff(e, { id: 'fenslow', cc: 'slow', slow: val(u, 'R', 'slow', r), dur: 0.65, src: u }); e.reveal[u.team as 0 | 1] = w.time + 0.7; if (full) w.abilityHit(u, e, 'R', dmg(u, 'R', r), 'arcane', 'Fen Claim', w.time - z.born < 0.2 ? c : 0); if (e.kind === 'hero') w.fx('wake', e.x, e.z); }
          if (u.alive && dist(u, z) < z.r) w.addBuff(u, { id: 'fenhaste', dur: 0.65, src: u, mods: { msPct: 0.3 } });
        } });
      },
    },
  },
};

// --- Ilyra Quill -------------------------------------------------------------------------------
function annotate(w: World, u: Unit, t: Unit, note: number) {
  if (t.kind === 'structure') return; const b = t.has('notes'); const mask = (b?.data ?? 0) | (1 << note); const n = ((mask & 1) + ((mask >> 1) & 1) + ((mask >> 2) & 1) + ((mask >> 3) & 1));
  if (n >= 3) { if (b) w.endBuff(t, b, 'expire'); w.fx('notes', t.x, t.z, { id: t.id }); w.damage(u, t, 40 + 14 * (u.hero!.level - 1) + 0.3 * u.stats.ap, 'arcane', { label: 'Margin Notes' }); } else { const nb = w.addBuff(t, { id: 'notes', dur: 6, src: u, data: mask }); if (nb) nb.stacks = n; }
}
function footnoteEcho(w: World, u: Unit, x: number, z: number, run: (sx: number, sz: number, ux: number, uz: number, k: number) => void, x0: number, z0: number) {
  for (const s of w.zones) {
    if (s.kind !== 'footnote' || s.owner !== u.id || s.dead || w.time - s.born < 0.6) continue;
    const dx = x - x0, dz = z - z0, l2 = dx * dx + dz * dz || 1, k = Math.max(0, Math.min(1, ((s.x - x0) * dx + (s.z - z0) * dz) / l2));
    if (Math.hypot(x0 + dx * k - s.x, z0 + dz * k - s.z) > s.r) continue;
    const near = w.foesIn(u.team, s.x, s.z, 9).filter((e) => w.canSee(u.team, e)).sort((a, b) => (a.hero ? -20 : 0) + dist(a, s) - ((b.hero ? -20 : 0) + dist(b, s)))[0];
    let ux = -dz, uz = dx; if (near) { ux = near.x - s.x; uz = near.z - s.z; } const l = Math.hypot(ux, uz) || 1;
    s.dead = true; w.fx('echo', s.x, s.z); run(s.x, s.z, ux / l, uz / l, val(u, 'W', 'echo', 1)); return;
  }
}
const lineShot = (w: World, u: Unit, x: number, z: number, ux: number, uz: number, base: number, c: number, note: number, range: number) => {
  let heroHit = false; w.shoot(u, { kind: 'linebreak', x, z, ux, uz, speed: 19, r: 0.45, left: range, onHit: (_w, _p, e) => { w.abilityHit(u, e, note === 3 ? 'W' : 'Q', base * (heroHit ? 0.6 : 1), 'arcane', note === 3 ? 'Footnote' : 'Linebreak', c); w.fx('inkhit', e.x, e.z); if (e.hero) heroHit = true; return false; } });
};
const ilyra: Kit = {
  onAbilityHit(w, u, t, slot) { annotate(w, u, t, slot === 'Q' ? 0 : slot === 'W' ? 1 : slot === 'E' ? 2 : 3); },
  abilities: {
    Q: { fire(w, u, t, r, c) { const n = dmg(u, 'Q', r), R = def(u, 'Q').range; lineShot(w, u, u.x + t.ux * 0.5, u.z + t.uz * 0.5, t.ux, t.uz, n, c, 0, R); footnoteEcho(w, u, u.x + t.ux * R, u.z + t.uz * R, (sx, sz, ux, uz, k) => lineShot(w, u, sx, sz, ux, uz, n * k, c, 3, R), u.x, u.z); } },
    W: {
      fire(w, u, t, r, c) {
        const old = w.zones.find((z) => z.kind === 'footnote' && z.owner === u.id); if (old) old.dead = true;
        w.zone(u, { kind: 'tele_ilyra_W', shape: 'circle', x: t.x, z: t.z, r: 1.9, dur: 0.6, tele: true, onEnd: () => { w.fx('sigil', t.x, t.z, { r: 1.9 }); for (const e of w.foesIn(u.team, t.x, t.z, 1.9)) w.abilityHit(u, e, 'W', dmg(u, 'W', r), 'arcane', 'Footnote', c); } });
        w.zone(u, { kind: 'footnote', shape: 'circle', x: t.x, z: t.z, r: 1.9, dur: 6 });
      },
    },
    E: {
      telegraph: (w, u, t, dur) => w.zone(u, { kind: 'tele_ilyra_E', shape: 'rect', x: t.x, z: t.z, a: ang(t), r: 2.8, w: 5.6, dur, tele: true }).id,
      fire(w, u, t, r, c) {
        const strike = (x: number, z: number, a: number, k: number, note: Slot) => {
          w.fx('redact', x, z, { a, r: 2.8 });
          for (const e of w.foesIn(u.team, x, z, 5)) if (w.inRect(e, x, z, a, 2.8, 5.6)) { w.abilityHit(u, e, note, dmg(u, 'E', r) * k, 'arcane', 'Redaction', c); w.addBuff(e, { id: 'redacted', cc: 'silence', dur: val(u, 'E', 'silence', r) * k, src: u }); }
          for (const p of w.projs) if (p.team !== u.team && !p.ultimate && !p.homing && w.inRect({ x: p.x, z: p.z, radius: p.r } as Unit, x, z, a, 2.8, 5.6)) { p.dead = true; w.fx('erase', p.x, p.z); }
          for (const q of w.zones) if (q.team !== u.team && q.team !== 2 && !q.ultimate && !q.follow && w.inRect({ x: q.x, z: q.z, radius: q.shape === 'circle' ? q.r * 0.6 : 0.5 } as Unit, x, z, a, 2.8, 5.6)) { q.dead = true; w.fx('erase', q.x, q.z); }
        };
        strike(t.x, t.z, ang(t), 1, 'E');
        footnoteEcho(w, u, t.x, t.z, (sx, sz, ux, uz, k) => strike(sx + ux * 1.5, sz + uz * 1.5, Math.atan2(uz, ux), k, 'W'), u.x, u.z);
      },
    },
    R: {
      telegraph: circleTele('R', 5.2),
      fire(w, u, t, r, c) {
        const hits = new Map<number, number>(); const R = [2.4, 3.8, 5.2];
        for (let i = 0; i < 3; i++) w.zone(u, { kind: `draft${i}`, shape: 'circle', x: t.x, z: t.z, r: R[i], dur: 0.7 * (i + 1), tele: true, ultimate: true, onEnd: () => {
          w.fx('draftring', t.x, t.z, { r: R[i], id: i });
          for (const e of w.foesIn(u.team, t.x, t.z, R[i])) { const n = (hits.get(e.id) ?? 0) + 1; hits.set(e.id, n); w.abilityHit(u, e, 'R', dmg(u, 'R', r), 'arcane', 'Final Draft', c); if (i === 2 && n === 3) w.addBuff(e, { id: 'finaldraft', cc: 'stun', dur: val(u, 'R', 'stun', r), src: u }); }
        } });
      },
    },
  },
};

// --- Vey ------------------------------------------------------------------------------------------
const vey: Kit = {
  tick(w, u) {
    const p = u.hero!.passive, hidden = brushAt(u.x, u.z) >= 0 || !u.seen[u.team === 0 ? 1 : 0];
    p.b = hidden ? p.b + 1 / 30 : 0; // must stay concealed for a moment
    if (hidden && p.b > 0.6 && w.time > p.c) w.addBuff(u, { id: 'refraction', dur: 4, src: u });
  },
  onAttackHit(w, u, t) { const b = u.has('refraction'); if (b && t.kind !== 'structure') { u.hero!.passive.c = w.time + 5; w.endBuff(u, b, 'expire'); w.damage(u, t, 20 + 7 * (u.hero!.level - 1), 'physical', { label: 'Refraction' }); w.fx('refract', t.x, t.z, { id: t.id }); } },
  abilities: {
    Q: {
      check(w, u, t) { const l = u.hero!.shardLock.get(t.unit!.id) ?? 0; return l > w.time ? `Shardstep on this target again in ${(l - w.time).toFixed(1)}s` : null; },
      fire(w, u, t, r, c) {
        const e = t.unit!; u.hero!.shardLock.set(e.id, w.time + val(u, 'Q', 'lock', r));
        const d = dist(u, e), k = (d + e.radius + 1.3) / (d || 1); let x = u.x + (e.x - u.x) * k, z = u.z + (e.z - u.z) * k; if (!w.nav.isOpen(x, z, 0.4)) { const p = w.nav.nearestOpen(x, z, 0.5); x = p.x; z = p.z; if (dist({ x, z }, e) > 3) { x = u.x + (e.x - u.x) * 0.8; z = u.z + (e.z - u.z) * 0.8; } }
        w.fx('shardstep', u.x, u.z, { x2: x, z2: z, id: u.id }); const keep = u.order; w.startDash(u, x, z, 24, { onEnd: () => { if (keep.t !== 'none' && keep.t !== 'cast') u.order = keep; } });
        w.abilityHit(u, e, 'Q', dmg(u, 'Q', r), 'physical', 'Shardstep', c);
      },
    },
    W: {
      fire(w, u, t, r) {
        const d = w.spawn('decoy', 'vey', u.team, u.x, u.z, 0.45), p = w.dashDir(u, t.ux, t.uz, 12); d.stats.ms = 4.2; d.stats.hp = d.hp = 60; d.sight = 0; d.owner = u.id; d.expires = w.time + val(u, 'W', 'dur', r); d.path = w.nav.findPath(d.x, d.z, p.x, p.z); d.face = ang(t);
        u.hero!.recast = { slot: 'W', until: d.expires, x: p.x, z: p.z, id: d.id }; w.fx('decoy', u.x, u.z);
      },
      recast(w, u) { const d = w.byId.get(u.hero!.recast!.id); if (!d || !d.alive) { u.hero!.recast = null; return 'Decoy is gone'; } if (dist(d, u) > 9) return 'Decoy is too far'; const x = u.x, z = u.z; w.fx('swap', x, z); w.fx('swap', d.x, d.z); w.teleport(u, d.x, d.z); d.x = x; d.z = z; d.path = []; d.expires = Math.min(d.expires, w.time + 0.5); u.hero!.recast = null; u.order = { t: 'none' }; return null; },
    },
    E: {
      telegraph: coneTele('E'),
      fire(w, u, t, r, c) {
        const a = ang(t), R = def(u, 'E').range; w.fx('cutlight', u.x, u.z, { a, r: R, tm: u.team });
        for (const e of w.foesInCone(u.team, u.x, u.z, a, 0.62, R)) { w.abilityHit(u, e, 'E', dmg(u, 'E', r), 'physical', 'Cut the Light', c); w.emit({ e: 'hit', id: e.id, by: 'glass', x: e.x, z: e.z }, w.at(e)); }
        for (const q of w.units) if (q.kind === 'ward' && q.alive && q.team !== u.team && dist(q, u) < R + 0.5) { q.disabledUntil = w.time + 5; q.reveal[u.team as 0 | 1] = w.time + 5; w.fx('wardoff', q.x, q.z); u.hero!.stat.vision += 1; }
      },
    },
    R: {
      fire(w, u, t, r, c) {
        const e = t.unit; if (!e || !e.alive) return; w.fx('prismmark', e.x, e.z, { id: e.id }); w.addBuff(e, { id: 'prism', dur: 1.25, src: u });
        w.zone(u, { kind: 'prism', shape: 'circle', x: e.x, z: e.z, r: 1.6, dur: 1.2, follow: e.id, ultimate: true, tele: true, onEnd: () => {
          if (!e.alive || !u.alive || e.untargetable) return; const los = w.nav.los(u.x, u.z, e.x, e.z) && dist(u, e) < 16, n = dmg(u, 'R', r) * (los ? 1 : 0.5);
          w.fx('prismhit', e.x, e.z, { x2: u.x, z2: u.z, r: los ? 1 : 0.5, id: e.id });
          if (los && !u.stunned && !u.rooted) { const d = dist(u, e) || 1, p = w.nav.nearestOpen(e.x + ((e.x - u.x) / d) * 1.4, e.z + ((e.z - u.z) / d) * 1.4, 0.5); w.teleport(u, p.x, p.z); u.face = Math.atan2(e.z - u.z, e.x - u.x); u.order = { t: 'attack', id: e.id }; }
          w.abilityHit(u, e, 'R', n, 'physical', 'Prism Sentence', c);
        } });
      },
    },
  },
};

export const KITS: Record<HeroId, Kit> = { brannoch, suri, oru, kesh, ilyra, vey };
export type { Proj, Zone };
void HEROES;
