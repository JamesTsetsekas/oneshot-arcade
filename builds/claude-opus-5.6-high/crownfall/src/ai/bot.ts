import { TOWER_RANGE } from '../content/constants';
import { HEROES, TALENTS, rankCap, maxRank, abilityDamage, type Slot, type TalentId } from '../content/heroes';
import { ITEMS, priceFor } from '../content/items';
import { CAMPS, FOUNTAINS, OBJECTIVES, lanePath, type LaneId, type P2 } from '../content/map';
import type { BotLevel, Command } from '../protocol/types';
import { dist, type Unit } from '../sim/unit';
import type { World } from '../sim/world';
import { TeamPlanner } from './planner';

export type BotState = 'Lane' | 'LastHit' | 'Harass' | 'AvoidThreat' | 'RecallBuy' | 'Ward' | 'JungleCamp' | 'Gank' | 'Defend' | 'Push' | 'RotateObjective' | 'TeamFight' | 'ChaseLimited' | 'Retreat';
/** Difficulty changes reaction, aim, last-hit timing, warding and boldness. Never stats or vision. */
const LEVELS: Record<BotLevel, { think: number; react: number; aim: number; lastHit: number; ward: number; bold: number; cast: number }> = {
  calm: { think: 0.32, react: 0.6, aim: 1.5, lastHit: 0.45, ward: 0.3, bold: 0.72, cast: 0.45 },
  steady: { think: 0.2, react: 0.34, aim: 0.75, lastHit: 0.75, ward: 0.7, bold: 1.05, cast: 0.8 },
  sharp: { think: 0.13, react: 0.18, aim: 0.3, lastHit: 0.95, ward: 1, bold: 1.08, cast: 1 },
};
const WARD_SPOTS: P2[] = [{ x: 2.4, z: -30 }, { x: -2.4, z: -30 }, { x: 2.4, z: 25.6 }, { x: -2.4, z: 25.6 }, { x: 0, z: -13 }, { x: 0, z: 9 }, { x: 20, z: -1.6 }, { x: -20, z: -1.6 }, { x: 14.2, z: 29 }, { x: -14.2, z: 29 }, { x: 17.8, z: -22.6 }, { x: -17.8, z: -22.6 }];

export class Bot {
  state: BotState = 'Lane'; private next = 0; private dodgeAt = new Map<number, number>(); private campT = new Map<number, number>(); private lane: LaneId; private buildI = 0; private shopT = 0; private castT = 0; private wardT = 30; private gankUntil = 0; private gankId = 0; private lead: Map<number, { x: number; z: number; t: number; vx: number; vz: number }> = new Map(); private leaveAt = 0;
  constructor(readonly u: Unit, readonly plan: TeamPlanner, readonly level: BotLevel, w: World) {
    const h = u.hero!; this.lane = h.route === 'jungle' ? 'upper' : h.route; this.buildI = w.rng.chance(0.7) ? 0 : 1; this.next = w.rng.next() * 0.3; this.leaveAt = 1 + w.rng.next() * 3;
  }
  private L() { return LEVELS[this.level]; }
  private do(w: World, c: Command) { return w.command(this.u, c); }
  private go(w: World, x: number, z: number) { const o = this.u.order; if (o.t === 'move' && Math.hypot(o.x - x, o.z - z) < 0.9) return; if (Math.hypot(this.u.x - x, this.u.z - z) < 0.5) return; this.do(w, { c: 'move', x, z }); }
  private hit(w: World, t: Unit) { const o = this.u.order; if (o.t === 'attack' && o.id === t.id) return; this.do(w, { c: 'attack', id: t.id }); }

  tick(w: World) {
    if (w.time < this.next) return; this.next = w.time + this.L().think * (0.85 + w.rng.next() * 0.3);
    const u = this.u, h = u.hero!; this.learn(w);
    if (!u.alive) { this.shop(w); return; }
    this.track(w);
    if (w.atFountain(u)) { this.shop(w); if (u.hp < u.maxHp * 0.93 || (w.time < this.leaveAt)) { this.state = 'RecallBuy'; if (dist(u, FOUNTAINS[u.team as 0 | 1]) > 6) this.go(w, FOUNTAINS[u.team as 0 | 1].x, FOUNTAINS[u.team as 0 | 1].z); return; } }
    if (this.dodge(w)) return;
    if (h.recast) this.recasts(w);

    const hp = u.hp / u.maxHp, foes = this.plan.known(w, u.x, u.z, 12), allies = w.alliesIn(u.team, u.x, u.z, 10);
    const near = foes.filter((f) => w.canSee(u.team, f.u)).map((f) => f.u).sort((a, b) => dist(a, u) - dist(b, u));
    const mine = allies.reduce((s, a) => s + power(a, a.hp / a.maxHp, a.hero!.level), 0) + this.towerBias(w, u, u.team);
    const theirs = foes.reduce((s, f) => s + power(f.u, f.s.hp, f.s.level), 0) + this.towerBias(w, u, u.team === 0 ? 1 : 0) + Math.max(0, w.foesIn(u.team, u.x, u.z, 6).filter((m) => m.kind === 'minion').length - 3) * 0.8;
    const ratio = theirs ? mine / theirs : 9;

    const pot = h.items.findIndex((i) => i?.id === 'ember_draught'); if (pot >= 0 && hp < 0.62 && h.recall < 0 && !u.has('draught')) this.do(w, { c: 'item', i: pot, x: u.x, z: u.z });
    // Recall in progress: keep it unless threatened.
    if (h.recall >= 0) { if (near.length && dist(near[0], u) < 9) this.retreat(w, near); return; }
    // Survival first.
    const lowHp = hp < 0.24 || (hp < 0.42 && near.length > 0 && ratio < 1.25) || (near.length > 0 && dist(near[0], u) < 9 && ratio < 0.62 / this.L().bold);
    const killable = near.find((e) => dist(e, u) < u.range + 3 && e.hp < u.stats.ad * 2.2 + 40 && e.hp < u.hp * 1.4);
    if (lowHp && !(killable && hp > 0.15 && !this.underTower(w, killable))) { this.retreat(w, near); return; }

    const dg = this.plan.danger; if (dg && w.time < dg.until && Math.hypot(u.x - dg.x, u.z - dg.z) < 14 && !w.atFountain(u)) { this.retreat(w, near); return; }
    // Fights.
    const target = this.pickHero(w, near, ratio);
    if (target) { this.fight(w, target, near, ratio); return; }


    const call = this.plan.call, spend = this.wantsShop(w);
    if (spend && !near.length && !(call && call.kind !== 'siege' && dist(u, call.kind === 'objective' ? OBJECTIVES[call.t] : call.at) < 14) && !w.foesIn(u.team, u.x, u.z, 9).length) { this.state = 'RecallBuy'; this.do(w, { c: 'recall' }); return; }
    if (this.ward(w)) return;
    if (call?.kind === 'defend' && this.shouldJoin(w, call.at, 60)) { this.state = 'Defend'; if (dist(u, call.at) > 9) { this.go(w, call.at.x + (u.team ? 3 : -3), call.at.z); return; } if (call.hold) { if (near[0] && ratio > 0.8) this.fight(w, near[0], near, ratio); else this.wander(w); return; } this.laneWork(w, call.lane ?? this.lane, true); return; }
    if (call?.kind === 'objective' && hp > 0.5 && this.objective(w, call.t)) return;
    if (this.gank(w)) return;
    if (call?.kind === 'siege') { this.state = 'Push'; this.laneWork(w, call.lane, true); return; }
    if (h.route === 'jungle' && w.time > 30) { if (this.jungle(w)) return; }
    const quiet = !this.plan.known(w, u.x, u.z, 16, 6).length; // nobody home: shove the wave
    this.laneWork(w, this.lane, w.time > 420 || (quiet && h.level >= 3));
  }

  // --- perception helpers -------------------------------------------------------
  private track(w: World) {
    for (const e of w.heroes) if (e.alive && e.team !== this.u.team && w.canSee(this.u.team, e)) { const p = this.lead.get(e.id); const dt = p ? w.time - p.t : 0; const nv = { x: e.x, z: e.z, t: w.time, vx: 0, vz: 0 }; if (p && dt > 0.02 && dt < 1) { nv.vx = Math.max(-6, Math.min(6, (e.x - p.x) / dt)); nv.vz = Math.max(-6, Math.min(6, (e.z - p.z) / dt)); } this.lead.set(e.id, nv); }
  }
  /** Predicted position after t seconds, with difficulty-scaled error. */
  private aim(w: World, e: Unit, t: number): P2 { const l = this.lead.get(e.id), k = this.level === 'calm' ? 0.4 : 0.85, er = this.L().aim; const v = l ?? { vx: 0, vz: 0 }; return { x: e.x + v.vx * t * k + w.rng.range(-er, er), z: e.z + v.vz * t * k + w.rng.range(-er, er) }; }
  private towerBias(w: World, u: Unit, team: number): number { return w.structures.some((s) => s.alive && s.team === team && s.stats.ad > 0 && dist(s, u) < TOWER_RANGE + 1.5) ? 9 : 0; }
  private underTower(w: World, e: { x: number; z: number }): Unit | undefined { return w.structures.find((s) => s.alive && s.team !== this.u.team && s.stats.ad > 0 && dist(s, e) < TOWER_RANGE + 0.6); }
  /** Standing there would make this tower shoot us (no other minion target). */
  private towerDanger(w: World, p: P2): Unit | undefined { const t = this.underTower(w, p); if (!t) return undefined; const minions = w.units.filter((m) => m.alive && m.kind === 'minion' && m.team === this.u.team && dist(m, t) < TOWER_RANGE).length; return minions >= 2 && t.st!.target !== this.u.id ? undefined : t; }
  private shouldJoin(w: World, p: P2, max: number): boolean { void w; return dist(this.u, p) < max; }

  // --- behaviours ------------------------------------------------------------------
  private learn(w: World) {
    const h = this.u.hero!; let guard = 0;
    while (h.points > 0 && guard++ < 6) {
      const want = h.def.skillOrder[h.skillLog.length]; const ok = (s: Slot) => h.ranks[s] < maxRank(s) && h.ranks[s] < rankCap(s, h.level);
      const s = want && ok(want) ? want : (['R', 'Q', 'E', 'W'] as Slot[]).find(ok); if (!s) break; w.command(this.u, { c: 'rank', slot: s });
    }
  }
  /** Build graph: authored core order with branches for the enemy damage profile and match state. */
  private buildList(w: World): string[] {
    const h = this.u.hero!, b = h.def.builds[this.buildI] ?? h.def.builds[0], l = [...b.items];
    const en = w.heroes.filter((e) => e.team !== this.u.team), arcane = en.filter((e) => e.hero!.def.roles.includes('Mage') || e.hero!.def.roles.includes('Support')).length, tanky = en.filter((e) => e.hero!.def.roles.includes('Tank') || e.hero!.def.roles.includes('Fighter')).length;
    const lift = (id: string, to: number) => { const i = l.indexOf(id); if (i > to) { l.splice(i, 1); l.splice(to, 0, id); } };
    if (h.def.roles.includes('Tank') || h.def.roles.includes('Fighter')) { if (arcane >= 2) { lift('null_bell', 1); lift('choir_veil', 1); } else lift('kilnheart_plate', 0); }
    if (tanky >= 2) { lift('keelbreaker', 1); lift('unbound_codex', 1); } return l;
  }
  private nextBuy(w: World): { id: string; cost: number } | null {
    const h = this.u.hero!, own = h.items.map((i) => i?.id ?? null);
    if (!h.items.some(Boolean) && w.time < 60) return { id: h.route === 'jungle' ? 'reed_totem' : h.def.builds[this.buildI]?.starter ?? h.def.builds[0].starter, cost: 450 };
    for (const id of this.buildList(w)) {
      if (own.includes(id)) continue; const p = priceFor(id, own); if (p.cost <= h.gold) return { id, cost: p.cost };
      const parts = [...(ITEMS[id].from ?? [])]; for (const o of own) { const k = o ? parts.indexOf(o) : -1; if (k >= 0) parts.splice(k, 1); }
      const c = parts.map((q) => ITEMS[q]).sort((a, b) => b.cost - a.cost).find((q) => q.cost <= h.gold); if (c) return { id: c.id, cost: c.cost };
      return { id, cost: p.cost };
    }
    return null;
  }
  private shop(w: World) {
    if (w.time < this.shopT) return; const h = this.u.hero!;
    for (let i = 0; i < 6; i++) {
      const n = this.nextBuy(w); if (!n || n.cost > h.gold) break;
      if (!h.items.some((q) => !q) && !priceFor(n.id, h.items.map((q) => q?.id ?? null)).consumed.length) { const s = h.items.findIndex((q) => q && (ITEMS[q.id].tier === 'starter' || ITEMS[q.id].tier === 'consumable')); if (s < 0) break; w.command(this.u, { c: 'sell', i: s }); }
      if (w.command(this.u, { c: 'buy', id: n.id })) break;
    }
    if (h.gold >= 50 && w.time < 500 && h.items.filter((i) => !i).length > 1 && !h.items.some((i) => i?.id === 'ember_draught')) w.command(this.u, { c: 'buy', id: 'ember_draught' });
    this.shopT = w.time + 1.5;
  }
  private wantsShop(w: World): boolean { const h = this.u.hero!, hp = this.u.hp / this.u.maxHp; if (w.atFountain(this.u) || w.time < 90) return false; const n = this.nextBuy(w); if (hp < 0.4) return true; if (h.def.resource === 'mana' && this.u.res < this.u.stats.res * 0.12 && hp < 0.7) return true; return !!n && h.gold >= n.cost && (ITEMS[n.id].tier === 'completed' || ITEMS[n.id].tier === 'boots' || h.gold > 1300); }

  private dodge(w: World): boolean {
    const u = this.u;
    for (const z of w.zones) {
      if (!z.tele || z.team === u.team || z.follow || !(w.pointVisible(u.team, z.x, z.z) || z.global)) continue;
      const inside = z.shape === 'circle' ? dist(z, u) < z.r + u.radius + 0.2 : z.shape === 'rect' ? w.inRect({ x: u.x, z: u.z, radius: u.radius + 0.3 } as Unit, z.x, z.z, z.a, z.r, z.w) : w.foesInCone(z.team, z.x, z.z, z.a, z.w, z.r).includes(u);
      if (!inside) continue;
      let at = this.dodgeAt.get(z.id); if (at === undefined) { at = w.time + this.L().react * (0.8 + w.rng.next() * 0.6); this.dodgeAt.set(z.id, at); if (this.dodgeAt.size > 60) this.dodgeAt.clear(); }
      if (w.time < at) continue;
      let dx = u.x - z.x, dz = u.z - z.z;
      if (z.shape === 'rect') { const nx = -Math.sin(z.a), nz = Math.cos(z.a), s = Math.sign(dx * nx + dz * nz) || 1; dx = nx * s; dz = nz * s; }
      const l = Math.hypot(dx, dz) || 1, out = (z.shape === 'rect' ? z.w / 2 : z.r) + 1.5; this.state = 'AvoidThreat'; const p = w.nav.nearestOpen(u.x + (dx / l) * out, u.z + (dz / l) * out); this.do(w, { c: 'move', x: p.x, z: p.z }); return true;
    }
    return false;
  }
  private retreat(w: World, near: Unit[]) {
    const u = this.u, h = u.hero!, f = FOUNTAINS[u.team as 0 | 1]; this.state = 'Retreat'; const threat = near[0], d = threat ? dist(threat, u) : 99;
    if (threat && d < 7) {
      this.useTalentIf(w, 'brace', u.hp / u.maxHp < 0.4 && d < 5); this.useTalentIf(w, 'mend', u.hp / u.maxHp < 0.45); this.useTalentIf(w, 'tailwind', d < 6);
      const dn = h.talents.indexOf('dampen'); if (dn >= 0 && d < 6) this.do(w, { c: 'talent', i: dn as 0 | 1, x: threat.x, z: threat.z, id: threat.id });
      const l = Math.hypot(f.x - u.x, f.z - u.z) || 1; let ax = (f.x - u.x) / l, az = (f.z - u.z) / l; const p = u.path[u.pathI]; if (p) { const q = Math.hypot(p.x - u.x, p.z - u.z) || 1; ax = (p.x - u.x) / q; az = (p.z - u.z) / q; }
      const fo = h.talents.indexOf('fold'); if (fo >= 0 && u.hp / u.maxHp < 0.25 && d < 4.5) this.do(w, { c: 'talent', i: fo as 0 | 1, x: u.x + ax * 5, z: u.z + az * 5 });
      if (w.time > this.castT && !u.cast) {
        const esc = (s: Slot, x: number, z: number) => { if (this.ready(w, s)) { this.castT = w.time + 0.5; this.do(w, { c: 'cast', slot: s, x, z }); } };
        if (h.hid === 'suri') esc('W', u.x + ax * 5, u.z + az * 5); if (h.hid === 'kesh') { esc('E', u.x + ax * 5, u.z + az * 5); if (d < 4) esc('W', u.x, u.z); }
        if (h.hid === 'brannoch') { if (d < 6) esc('W', u.x - ax * 1.8, u.z - az * 1.8); if (d < 3.5) esc('Q', threat.x, threat.z); }
        if (h.hid === 'oru') { esc('W', threat.x, threat.z); esc('E', u.x, u.z); } if (h.hid === 'vey' && !h.recast) esc('W', u.x + ax * 8, u.z + az * 8);
        if (h.hid === 'ilyra' && d < 5) esc('E', threat.x, threat.z);
      }
    }
    if (h.recall >= 0 && !(threat && d < 9)) return;
    const danger = this.plan.known(w, u.x, u.z, 14, 2).length > 0 || w.foesIn(u.team, u.x, u.z, 7).some((m) => m.kind !== 'monster' || m.npc?.aggro === u.id) || !!this.underTower(w, u);
    if (!danger && !w.atFountain(u)) { this.do(w, { c: 'recall' }); return; }
    this.go(w, f.x, f.z);
  }
  private pickHero(w: World, near: Unit[], ratio: number): Unit | null {
    const u = this.u, L = this.L(); let best: Unit | null = null, bs = 0; const early = w.time < 240;
    for (const e of near) {
      const d = dist(e, u), reach = u.range + (u.missile ? 2.2 : 4.5); if (d > reach + 2) continue; const frac = e.hp / e.maxHp; const td = this.towerDanger(w, e);
      if (td && !(frac < 0.22 && u.hp / u.maxHp > 0.55 && d < u.range + 1.5)) continue;
      const cc = e.stunned || e.rooted ? 1.2 : 0; const s = ratio * L.bold * (early ? 0.62 : 0.92) + (1 - frac) * 1.1 + cc - d * 0.05 + (e.maxHp < 900 ? 0.1 : 0) - (this.plan.call?.kind === 'objective' ? 0.1 : 0);
      if (s > 1.15 && s > bs) { bs = s; best = e; }
    }
    return best;
  }
  private fight(w: World, t: Unit, near: Unit[], ratio: number) {
    const u = this.u, h = u.hero!, d = dist(u, t); this.state = near.length > 1 ? 'TeamFight' : 'ChaseLimited';
    if (d < 8) { this.useTalentIf(w, 'brace', u.hp / u.maxHp < 0.5 && u.hurtT > w.time - 1); this.useTalentIf(w, 'mend', w.alliesIn(u.team, u.x, u.z, 7).some((a) => a.hp / a.maxHp < 0.45)); const dn = h.talents.indexOf('dampen'); if (dn >= 0 && d < 6 && ratio < 1.6) this.do(w, { c: 'talent', i: dn as 0 | 1, x: t.x, z: t.z, id: t.id }); this.useTalentIf(w, 'tailwind', d > u.range + 1.5 && t.hp / t.maxHp < 0.5); }
    for (let i = 0; i < 6; i++) { const it = h.items[i]; if (it?.id === 'null_bell' && (u.stunned || u.rooted || u.silenced)) this.do(w, { c: 'item', i, x: u.x, z: u.z }); if (it?.id === 'skyhook_harness' && d < 9) this.do(w, { c: 'item', i, x: u.x, z: u.z }); if (it?.id === 'ember_draught' && u.hp / u.maxHp < 0.6 && !u.has('draught')) this.do(w, { c: 'item', i, x: u.x, z: u.z }); }
    if (this.abilities(w, t, near)) return;
    // Orb-walk: attack when ready, reposition between shots.
    const melee = near.find((e) => e.range < 3 && dist(e, u) < 3.6);
    if (u.missile && !u.wind && u.atkReady - w.time > 0.22 && (melee || d < u.range * 0.6) && this.level !== 'calm') { const from = melee ?? t, l = dist(from, u) || 1; const p = w.nav.nearestOpen(u.x + ((u.x - from.x) / l) * 2.2, u.z + ((u.z - from.z) / l) * 2.2); if (dist(p, from) > dist(u, from)) { this.do(w, { c: 'move', x: p.x, z: p.z }); return; } }
    this.hit(w, t);
  }
  private ready(w: World, s: Slot): boolean { const u = this.u, h = u.hero!, r = h.ranks[s]; return r > 0 && w.time >= h.cd[s] && !u.silenced && !u.stunned && !u.cast && !u.dash && u.res >= h.def.abilities[s].cost[r - 1] && !(h.def.abilities[s].tags?.includes('dash') && u.rooted); }
  private useTalentIf(w: World, id: TalentId, cond: boolean) { const i = this.u.hero!.talents.indexOf(id); if (cond && i >= 0) this.do(w, { c: 'talent', i: i as 0 | 1, x: this.u.x, z: this.u.z }); void TALENTS; }

  /** Kit-authored utility: each entry scores hit chance, value and reserve, best option wins. */
  private abilities(w: World, t: Unit, near: Unit[]): boolean {
    const u = this.u, h = u.hero!; if (w.time < this.castT || u.cast || u.silenced) return false; if (!w.rng.chance(this.L().cast)) { this.castT = w.time + 0.3; return false; }
    const d = dist(u, t), frac = t.hp / t.maxHp, locked = t.stunned || t.rooted, A = h.def.abilities, opts: { s: Slot; v: number; x: number; z: number; id?: number }[] = [];
    const est = (s: Slot) => abilityDamage(A[s], Math.max(1, h.ranks[s]), u.stats.ad, u.stats.ap) * 0.72;
    const add = (s: Slot, v: number, p: P2, id?: number) => { if (v > 0.35 && this.ready(w, s)) opts.push({ s, v: v + w.rng.next() * 0.1, x: p.x, z: p.z, id }); };
    const cluster = (r: number) => near.filter((e) => dist(e, t) < r).length;
    switch (h.hid) {
      case 'brannoch':
        if (d < 4.6) add('Q', 0.8 + (d < 2.8 ? 0.3 : 0), this.aim(w, t, 0.25));
        if (d < 6 && d > 1.5 && frac < 0.75) { const k = (d + 1.8) / d; add('W', 0.6, { x: u.x + (t.x - u.x) * k, z: u.z + (t.z - u.z) * k }); }
        if (d < 11 && d > 2) add('R', 0.35 + cluster(4) * 0.25 + (1 - frac) * 0.4 + (locked ? 0.4 : 0), this.aim(w, t, 1.2));
        if (d > 5 && d < 9) add('E', 0.5, t); break;
      case 'suri':
        if (d < 10) add('Q', 0.75, this.aim(w, t, 0.2 + d / 21)); if (d < 6.8) add('E', 0.85, t, t.id);
        if (d < 3.5) add('W', 0.8, { x: u.x * 2 - t.x, z: u.z * 2 - t.z });
        if (d < 32) add('R', (t.hp < est('R') * 1.3 ? 1.1 : 0) + (locked ? 0.5 : 0) + cluster(5) * 0.12, this.aim(w, t, 1 + d / 40)); break;
      case 'oru': {
        const hurt = w.alliesIn(u.team, u.x, u.z, 9).filter((a) => a !== u && w.inCombat(a)).sort((a, b) => a.hp / a.maxHp - b.hp / b.maxHp)[0];
        if (hurt) { add('Q', 0.9 + (1 - hurt.hp / hurt.maxHp) * 0.5, hurt); add('E', 0.7, hurt, hurt.id); } else { if (d < 9) add('Q', 0.7, this.aim(w, t, 0.2 + d / 10.5)); add('E', 0.4, u, u.id); }
        if (d < 8.5) add('W', 0.65 + cluster(3.5) * 0.12, this.aim(w, t, 0.3)); if (d < 13) add('R', near.length * 0.3 + (hurt && hurt.hp / hurt.maxHp < 0.45 ? 0.5 : 0), this.aim(w, t, 0.5 + d / 9)); break;
      }
      case 'kesh':
        if (d < 3.7) { add('Q', 0.9, t); add('W', 0.7, u); } if (d > 2.8 && d < 7) add('E', 0.75, this.aim(w, t, 0.4)); if (d < 7) add('R', 0.45 + (1 - frac) * 0.4 + near.length * 0.15, this.aim(w, t, 0.4)); break;
      case 'ilyra':
        if (d < 8.5) add('W', 0.72 + (locked ? 0.3 : 0), this.aim(w, t, 0.7)); if (d < 10) add('Q', 0.75, this.aim(w, t, 0.22 + d / 19)); if (d < 7.5) add('E', 0.62 + (t.cast ? 0.5 : 0) + (d < 4 ? 0.3 : 0), this.aim(w, t, 0.3));
        if (d < 9.5) add('R', 0.3 + cluster(4) * 0.22 + (1 - frac) * 0.4 + (locked ? 0.6 : 0), this.aim(w, t, 0.5)); break;
      case 'vey':
        if (d < 5.2 && (h.shardLock.get(t.id) ?? 0) < w.time) add('Q', 0.95, t, t.id); if (d < 5) add('E', 0.8, this.aim(w, t, 0.18));
        if (!h.recast && d < 6) add('W', 0.45, { x: u.x * 2 - t.x, z: u.z * 2 - t.z }); if (d < 7.5) add('R', (t.hp < est('R') * 1.6 ? 1.2 : 0.2) + (1 - frac) * 0.4, t, t.id); break;
    }
    const b = opts.sort((p, q) => q.v - p.v)[0]; if (!b) return false; const e = this.do(w, { c: 'cast', slot: b.s, x: b.x, z: b.z, id: b.id }); this.castT = w.time + (e ? 0.4 : 0.35); return !e;
  }
  private recasts(w: World) {
    const u = this.u, h = u.hero!, r = h.recast!; const foe = this.plan.known(w, u.x, u.z, 9, 1);
    if (h.hid === 'brannoch') { const t = foe[0]; const x = r.x, z = r.z; if (!t || Math.hypot(t.s.x - x, t.s.z - z) < 5 || this.state === 'Retreat') this.do(w, { c: 'cast', slot: 'E', x, z }); }
    if (h.hid === 'vey') { const d = w.byId.get(r.id); if (d && (this.state === 'Retreat' || u.hp / u.maxHp < 0.4) && dist(d, u) > 4) this.do(w, { c: 'cast', slot: 'W', x: d.x, z: d.z }); }
  }
  private farmCast(w: World, t: Unit, group: number) {
    const u = this.u, h = u.hero!; if (w.time < this.castT || u.cast) return; const monster = t.kind !== 'minion'; const reserve = h.def.resource === 'mana' ? u.res / u.stats.res : 1; if (!monster && (reserve < 0.55 || group < 3)) return; if (monster && reserve < 0.25) return; const d = dist(u, t);
    const c = (s: Slot, r: number, id?: number) => { if (this.ready(w, s) && d < r) { this.castT = w.time + 0.8; this.do(w, { c: 'cast', slot: s, x: t.x, z: t.z, id }); return true; } return false; };
    if (h.hid === 'kesh' || h.hid === 'brannoch') { if (c('Q', 3.8)) return; if (monster && h.hid === 'kesh') c('W', 3); }
    else if (h.hid === 'vey') { if (monster && (h.shardLock.get(t.id) ?? 0) < w.time && c('Q', 4.8, t.id)) return; c('E', 4.5); } else if (h.hid === 'ilyra') { if (c('Q', 10)) return; if (monster) c('W', 8); } else if (h.hid === 'suri') { if (monster && c('E', 6.8, t.id)) return; c('Q', 9); } else if (h.hid === 'oru' && w.time > 420) c('W', 8);
    const cu = h.talents.indexOf('cull'); if (cu >= 0 && monster && t.hp < 390 + 55 * (h.level - 1) && t.hp > 200 && (t.kind === 'objective' || t.maxHp > 900)) this.do(w, { c: 'talent', i: cu as 0 | 1, x: t.x, z: t.z, id: t.id });
  }

  private laneWork(w: World, lane: LaneId, push: boolean) {
    const u = this.u, team = u.team as 0 | 1, foe = team === 0 ? 1 : 0, path = lanePath(lane, team);
    // Progress along the lane: index of nearest path sample.
    const prog = (p: P2) => progress(path, p); let front: Unit | null = null, fp = -1, count = 0;
    for (const m of w.units) if (m.alive && m.kind === 'minion' && m.team === team && m.npc!.lane === lane) { const q = prog(m); count++; if (q > fp) { fp = q; front = m; } }
    const next = w.structures.filter((s) => s.alive && s.team === foe && (s.st!.def.lane === lane || !s.st!.def.lane) && w.structVulnerable(s)).sort((a, b) => prog(a) - prog(b))[0];
    const own = w.structures.filter((s) => s.alive && s.team === team && s.st!.def.lane === lane && s.stats.ad > 0).sort((a, b) => prog(b) - prog(a))[0];
    const hold = own ? pointAt(path, prog(own) + 1) : pointAt(path, 8); if (!this.state || this.state !== 'Defend') this.state = push ? 'Push' : 'Lane';
    // No friendly wave to walk with: wait at the foremost tower.
    if (!front || fp < prog(hold) - 6) { const e = this.minionNear(w, u.range + 6); if (e && !this.towerDanger(w, e)) { this.lastHit(w, e, true); return; } this.go(w, hold.x, hold.z); return; }
    const mp = prog(u); if (mp < fp - 14 || dist(u, front) > 16) { const p = pointAt(path, fp - 3); this.go(w, p.x, p.z); return; }
    const td = this.towerDanger(w, u); if (td && td.st!.target === u.id) { const p = pointAt(path, prog(td) - TOWER_RANGE - 3); this.state = 'AvoidThreat'; this.go(w, p.x, p.z); return; }
    // Structures: hit them when the wave is tanking.
    if (next && dist(next, u) < u.range + 9) { const tank = w.units.filter((m) => m.alive && m.kind === 'minion' && m.team === team && dist(m, next) < 8).length; const foesNear = this.plan.known(w, u.x, u.z, 12, 3).length, al = w.alliesIn(u.team, u.x, u.z, 12).length; if ((tank >= 2 || (tank >= 1 && next.hp < 500) || (!next.stats.ad && tank >= 1)) && foesNear <= al && next.st!.target !== u.id) { const m = this.minionNear(w, u.range + 1.5, true); if (!m) { this.state = 'Push'; this.hit(w, next); return; } } }
    const m = this.bestMinion(w, push);
    if (m) { this.farmCast(w, m.t, w.foesIn(u.team, m.t.x, m.t.z, 3).length); this.lastHit(w, m.t, m.now); if (m.now) return;
      if (m.soon && !this.towerDanger(w, m.t)) { const d = dist(m.t, u), k = (u.range - 0.4) / (d || 1); if (d > u.range) this.go(w, m.t.x + (u.x - m.t.x) * k, m.t.z + (u.z - m.t.z) * k); return; } }
    // Trade when an enemy hero steps up.
    const hp0 = u.hp / u.maxHp, e = this.plan.known(w, u.x, u.z, 10, 0.5).map((q) => q.u)[0]; const mana = u.hero!.def.resource === 'energy' ? 0.8 : u.res / u.stats.res;
    if (e && w.canSee(u.team, e) && !this.towerDanger(w, e) && !this.towerDanger(w, u)) { if (mana > (w.time < 240 ? 0.65 : 0.5) && hp0 > 0.45 && dist(e, u) < 9 && w.time > this.castT) { this.state = 'Harass'; if (this.abilities(w, e, [e])) return; } if (dist(e, u) < u.range + 0.6 && u.missile && hp0 > 0.5 && hp0 >= e.hp / e.maxHp - 0.1 && w.foesIn(u.team, u.x, u.z, 7).filter((q) => q.kind === 'minion').length < 4) { this.state = 'Harass'; this.hit(w, e); return; } }
    // Spacing: ranged heroes stand behind the wave, melee just beside it.
    const back = u.missile ? 4.2 : 2.6, p = pointAt(path, Math.max(prog(hold) - 2, fp - back)); const side = ((u.id % 3) - 1) * 1.4 + Math.sin(w.time * 0.6 + u.id) * 0.9; const q = w.nav.nearestOpen(p.x + side * 0.7, p.z + side); void count;
    if (dist(q, u) > 1.3) this.go(w, q.x, q.z);
  }
  private minionNear(w: World, r: number, dying = false): Unit | null { const u = this.u; let b: Unit | null = null, bd = r; for (const m of w.units) if (m.alive && m.kind === 'minion' && m.team !== u.team && w.canSee(u.team, m)) { const d = dist(m, u); if (d < bd && (!dying || m.hp < u.stats.ad * 1.1)) { bd = d; b = m; } } return b; }
  /** Next minion to finish. Predicts health at impact from who is already hitting it. */
  private bestMinion(w: World, push: boolean): { t: Unit; now: boolean; soon: boolean } | null {
    const u = this.u, dmg = u.stats.ad + (w.hasItem(u, 'road_knife') ? 6 : 0), delay = w.attackPeriod(u) * u.windupFrac; let best: Unit | null = null, bs = 1e9, now = false, soon = false;
    const inc = new Map<number, number>(); for (const m of w.units) if (m.alive && m.kind === 'minion' && m.team === u.team && m.npc!.aggro) inc.set(m.npc!.aggro, (inc.get(m.npc!.aggro) ?? 0) + m.stats.ad / w.attackPeriod(m));
    for (const m of w.units) {
      if (!m.alive || m.kind !== 'minion' || m.team === u.team || !w.canSee(u.team, m)) continue; const d = dist(m, u); if (d > u.range + 5 || this.towerDanger(w, m)) continue;
      const mult = 100 / (100 + m.stats.armor), real = dmg * mult, dps = (inc.get(m.id) ?? 0) * mult, walk = Math.max(0, d - u.range) / u.stats.ms, eta = walk + delay + (u.missile ? d / u.missile : 0) + Math.max(0, u.atkReady - w.time);
      const slack = 1 + (1 - this.L().lastHit) * 0.6 * Math.sin(m.id * 7.3 + u.id), left = m.hp - dps * eta * this.L().lastHit; const kill = left <= real * slack, close = m.hp - dps * (eta + 1.5) <= real * 1.2; const s = (kill ? 0 : close ? 40 : 100) + d + m.hp / 30;
      if (s < bs) { bs = s; best = m; now = kill; soon = close; }
    }
    if (!best) return null; return { t: best, now: now || push, soon };
  }
  private lastHit(w: World, m: Unit, now: boolean) { if (now) { this.state = 'LastHit'; this.hit(w, m); } else if (this.u.order.t === 'attack' && this.u.order.id !== m.id) { /* finishing another target */ } else if (this.u.order.t === 'attack') this.do(w, { c: 'stop' }); }

  private jungle(w: World): boolean {
    const u = this.u; const side = u.team; let best: (typeof CAMPS)[number] | null = null, bs = 1e9;
    for (const c of CAMPS) { if (c.side !== side) continue; const at = this.campT.get(c.id) ?? 0; const eta = dist(u, c) / u.stats.ms; const wait = Math.max(0, at - w.time - eta); const s = eta + wait * 1.6 - (c.buff ? 6 : 0); if (s < bs) { bs = s; best = c; } }
    if (!best || bs > 26) return false; this.state = 'JungleCamp'; const mob = w.units.filter((m) => m.alive && m.npc?.camp?.id === best!.id && w.canSee(u.team, m)).sort((a, b) => a.hp - b.hp)[0];
    if (mob) { if (mob.npc!.reset) { this.go(w, best.x, best.z); return true; } this.farmCast(w, mob, 1); this.hit(w, mob); return true; }
    if (dist(u, best) < 2.5) { if ((this.campT.get(best.id) ?? 0) <= w.time) this.campT.set(best.id, w.time < 40 ? 40 : w.time + (best.buff ? 90 : 55)); return true; }
    this.go(w, best.x, best.z); return true;
  }
  private gank(w: World): boolean {
    const u = this.u, h = u.hero!; if (h.level < 3 || u.hp / u.maxHp < 0.6) return false; const roam = h.route === 'jungle' || h.hid === 'vey';
    if (this.gankId && w.time < this.gankUntil) { const s = this.plan.last.get(this.gankId); if (s && w.time - s.t < 4 && !this.towerDanger(w, s)) { this.state = 'Gank'; this.go(w, s.x, s.z); return true; } this.gankId = 0; }
    if (!roam || w.time < this.gankUntil + 12) return false;
    for (const [id, s] of this.plan.last) { if (w.time - s.t > 1.5) continue; const e = w.byId.get(id)!; const d = dist(u, s); if (d > 34) continue; const ally = w.alliesIn(u.team, s.x, s.z, 11).some((a) => a !== u); const over = u.team === 0 ? s.x < 6 : s.x > -6; const others = this.plan.known(w, s.x, s.z, 10, 5).length; if (over && ally && others <= 1 && (s.hp < 0.75 || h.level >= 5) && !this.towerDanger(w, s)) { this.gankId = e.id; this.gankUntil = w.time + 11; this.state = 'Gank'; w.emit({ e: 'ping', k: 'omw', x: s.x, z: s.z, from: u.id }, { team: u.team }); return true; } }
    return false;
  }
  private objective(w: World, t: keyof typeof OBJECTIVES): boolean {
    const u = this.u, p = OBJECTIVES[t], o = w.byId.get(w.objs.find((q) => q.t === t)!.unit); const d = dist(u, p); this.state = 'RotateObjective';
    if (d > 7) { this.go(w, p.x + (u.team ? 1.5 : -1.5), p.z + (t === 'colossus' ? 9 : 0)); if (t === 'colossus' && d < 11) this.go(w, p.x, p.z + 4); return true; }
    const group = w.alliesIn(u.team, p.x, p.z, 12).length; if (group < 2 && t === 'colossus') { this.wander(w); return true; } if (group < 2 && u.hero!.level < 6) { return w.time % 20 < 12 ? (this.wander(w), true) : false; }
    if (o && w.canSee(u.team, o)) { this.farmCast(w, o, 1); this.hit(w, o); return true; } return true;
  }
  private wander(w: World) { const u = this.u; if (u.order.t === 'none') this.go(w, u.x + w.rng.range(-1.5, 1.5), u.z + w.rng.range(-1.5, 1.5)); }
  private ward(w: World): boolean {
    const u = this.u, h = u.hero!; if (h.wards < 1 || w.time < this.wardT || w.rng.next() > this.L().ward) return false;
    const have = w.units.filter((q) => q.alive && q.kind === 'ward' && q.team === u.team);
    const s = WARD_SPOTS.filter((p) => dist(p, u) < (h.wards > 1 ? 11 : 6.5) && !have.some((q) => dist(q, p) < 8)).sort((a, b) => dist(a, u) - dist(b, u))[0];
    if (!s) { this.wardT = w.time + 2; return false; } if (dist(s, u) < 5) { this.do(w, { c: 'ward', x: s.x, z: s.z }); this.wardT = w.time + 15; return false; } this.state = 'Ward'; this.go(w, s.x, s.z); return true;
  }
}

function power(u: Unit, hp: number, level: number): number { const items = u.hero!.seenItems.length && u.hero!.bot === null ? 0 : 0; void items; return (7 + level * 1.15) * (0.3 + 0.7 * hp); }
/** Arc-length progress of a point along a polyline. */
function progress(path: P2[], p: P2): number { let best = 1e9, at = 0, acc = 0; for (let i = 0; i + 1 < path.length; i++) { const a = path[i], b = path[i + 1], dx = b.x - a.x, dz = b.z - a.z, l = Math.hypot(dx, dz) || 1, k = Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.z - a.z) * dz) / (l * l))), d = Math.hypot(p.x - a.x - dx * k, p.z - a.z - dz * k); if (d < best) { best = d; at = acc + l * k; } acc += l; } return at; }
function pointAt(path: P2[], s: number): P2 { let acc = 0; for (let i = 0; i + 1 < path.length; i++) { const a = path[i], b = path[i + 1], l = dist(a, b); if (acc + l >= s) { const k = Math.max(0, (s - acc) / l); return { x: a.x + (b.x - a.x) * k, z: a.z + (b.z - a.z) * k }; } acc += l; } return path[path.length - 1]; }
void HEROES;
