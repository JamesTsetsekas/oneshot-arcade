import type { PingKind } from '../protocol/types';
import type { LaneId, ObjectiveType, P2 } from '../content/map';
import { LANES, OBJECTIVES } from '../content/map';
import { dist, type Unit } from '../sim/unit';
import type { World } from '../sim/world';

export interface Sighting { x: number; z: number; t: number; hp: number; level: number }
export type Call = { kind: 'objective'; t: ObjectiveType } | { kind: 'defend'; lane: LaneId | null; at: P2; hold?: boolean } | { kind: 'siege'; lane: LaneId } | null;

/**
 * Shared team blackboard. It is built only from units the team can currently see plus
 * remembered sightings, so bots never act on hidden positions.
 */
export class TeamPlanner {
  last = new Map<number, Sighting>(); call: Call = null; callT = 0; private next = 0; siegeLane: LaneId = 'upper'; private announced = ''; private skipUntil: Partial<Record<ObjectiveType, number>> = {};
  /** A teammate's ping. Bots honour it for a while when it is something they can act on. */
  request: { k: PingKind; x: number; z: number; until: number } | null = null; danger: { x: number; z: number; until: number } | null = null;
  constructor(readonly team: 0 | 1) {}
  heed(w: World, k: PingKind, x: number, z: number) {
    if (k === 'danger') this.danger = { x, z, until: w.time + 3.5 }; else if (k === 'assist' || k === 'defend' || k === 'objective') { this.request = { k, x, z, until: w.time + (k === 'objective' ? 40 : 12) }; this.next = 0; this.callT = -99; if (k === 'objective') this.skipUntil = {}; }
  }
  update(w: World) {
    if (w.time < this.next) return; this.next = w.time + 0.5;
    const enemy = w.heroes.filter((h) => h.team !== this.team), mine = w.heroes.filter((h) => h.team === this.team);
    for (const e of enemy) { if (!e.alive) this.last.delete(e.id); else if (w.canSee(this.team, e)) this.last.set(e.id, { x: e.x, z: e.z, t: w.time, hp: e.hp / e.maxHp, level: e.hero!.seenLevel }); }
    const up = mine.filter((h) => h.alive).length, down = enemy.filter((h) => !h.alive).length, healthy = mine.filter((h) => h.alive && h.hp / h.maxHp > 0.55).length;
    const avg = mine.reduce((s, h) => s + h.hero!.level, 0) / mine.length;
    let call: Call = null;
    // 1. Base or deep towers under real pressure.
    const hot = w.structures.filter((s) => s.alive && s.team === this.team && w.time - s.st!.lastHit < 4 && (s.st!.key !== 'outer')).sort((a, b) => rank(b) - rank(a))[0];
    if (hot && [...this.last.values()].some((l) => w.time - l.t < 5 && Math.hypot(l.x - hot.x, l.z - hot.z) < 13)) call = { kind: 'defend', lane: hot.st!.def.lane ?? null, at: { x: hot.x, z: hot.z } };
    const rq = this.request && w.time < this.request.until ? this.request : null;
    if (!call && rq) { const t = (['gale', 'stone', 'colossus'] as const).find((q) => Math.hypot(OBJECTIVES[q].x - rq.x, OBJECTIVES[q].z - rq.z) < 9); if (rq.k === 'objective') { if (t && w.objs.find((q) => q.t === t)!.unit) call = { kind: 'objective', t }; } else call = { kind: 'defend', lane: null, at: { x: rq.x, z: rq.z }, hold: true }; }
    // 2. Neutral objectives when the numbers allow it.
    const cur = this.call;
    if (!call && cur?.kind === 'objective' && w.objs.find((q) => q.t === cur.t)!.unit) { // commit, then give up for a while if nobody shows
      const age = w.time - this.callT, ok = mine.filter((h) => h.alive && h.hp / h.maxHp > 0.32).length >= 2; if (ok && age < 50) call = cur; else this.skipUntil[cur.t] = w.time + 45;
    }
    if (!call && healthy >= 2) for (const t of ['colossus', 'stone', 'gale'] as const) {
      const o = w.objs.find((q) => q.t === t)!; if (!o.unit || w.time < (this.skipUntil[t] ?? 0)) continue; const need = t === 'colossus' ? (down >= 1 ? 6 : 7.5) : 4.5;
      if (avg >= need && (down >= 1 || healthy === up) && w.teams[this.team][t] < w.time) { call = { kind: 'objective', t }; break; }
    }
    // 3. Convert an advantage into structures.
    const seal = LANES.find((l) => w.teams[this.team === 0 ? 1 : 0].sealDown[l] > 0);
    if (!call && up >= 2 && (down >= 2 || (down >= 1 && w.time > 330) || w.teams[this.team].colossus > w.time || (w.time > 540 && healthy >= 2) || (seal && healthy >= 2))) call = { kind: 'siege', lane: seal ?? this.weakLane(w) };
    // Hold a decision for a few seconds to avoid dithering.
    const key = JSON.stringify(call); if (key !== JSON.stringify(this.call) && (w.time - this.callT > 6 || call?.kind === 'defend' || !this.call)) {
      this.call = call; this.callT = w.time;
      if (call && call.kind === 'objective' && this.announced !== key + Math.floor(w.time / 60)) { this.announced = key + Math.floor(w.time / 60); const b = mine.find((h) => h.alive && h.hero!.bot); const p = OBJECTIVES[call.t]; if (b) w.emit({ e: 'ping', k: 'objective', x: p.x, z: p.z, from: b.id }, { team: this.team }); }
      if (call?.kind === 'defend' && !call.hold) { const b = mine.find((h) => h.alive && h.hero!.bot); if (b) w.emit({ e: 'ping', k: 'defend', x: call.at.x, z: call.at.z, from: b.id }, { team: this.team }); }
    }
    if (this.call?.kind === 'objective' && !w.objs.find((o) => o.t === (this.call as { t: ObjectiveType }).t)!.unit) this.call = null;
  }
  /** Lane whose next enemy structure is closest to falling. */
  weakLane(w: World): LaneId { let best: LaneId = 'upper', bs = 1e9; for (const l of LANES) { const s = w.structures.filter((q) => q.alive && q.team !== this.team && q.st!.def.lane === l); const n = s.length * 3000 + (s.find((q) => w.structVulnerable(q))?.hp ?? 0); if (n < bs) { bs = n; best = l; } } return best; }
  /** Known enemies near a point, including recent memory. */
  known(w: World, x: number, z: number, r: number, mem = 3): { u: Unit; s: Sighting }[] { const o: { u: Unit; s: Sighting }[] = []; for (const [id, s] of this.last) if (w.time - s.t < mem && Math.hypot(s.x - x, s.z - z) < r) { const u = w.byId.get(id); if (u) o.push({ u, s }); } return o; }
}
function rank(s: Unit): number { return { outer: 0, inner: 1, guard: 2, seal: 3, core: 4, engine: 5 }[s.st!.key]; }
export { dist };
