import { DEFS, type EntityDef } from '../faction-data';
import { dist } from '../simulation-core/dmath';
import type { Sim } from '../simulation-core/sim';
import type { Ghost } from '../simulation-core/perception';
import { K_NONE, K_STRUCT, K_UNIT, type ProdItem } from '../simulation-core/state';

export interface OwnUnit {
  id: number; def: EntityDef; x: number; z: number; hp: number; hpMax: number; energy: number;
  order: string; orderTarget: number; queue: number; cargo: number; cooling: boolean; mode: boolean; hurtAgo: number; deployed: boolean;
}
export interface OwnStructure { id: number; def: EntityDef; x: number; z: number; hp: number; hpMax: number; done: boolean; prod: readonly ProdItem[]; hurtAgo: number; workers: number }
export interface Sighting { id: number; def: EntityDef; x: number; z: number; hp: number; hpMax: number; structure: boolean; done: boolean }

/**
 * The only window the AI has onto the match. It exposes the AI's own assets and what its fog of
 * war shows, never raw simulation state, so "no vision cheats" is a property of the interface.
 */
export class AiView {
  constructor(private readonly sim: Sim, readonly me: number) {}

  get tick(): number { return this.sim.tick; }
  get ore(): number { return this.sim.players[this.me].ore; }
  get flux(): number { return this.sim.players[this.me].flux; }
  get used(): number { return this.sim.players[this.me].supplyUsed; }
  get cap(): number { return this.sim.players[this.me].supplyCap; }
  get techs(): readonly string[] { return this.sim.players[this.me].techs; }
  /** Public map knowledge: start locations and base sites. */
  get map() { return this.sim.map; }

  has(id: string): boolean { return this.sim.hasReq(this.me, id); }

  own(): { units: OwnUnit[]; structures: OwnStructure[] } {
    const E = this.sim.e;
    const units: OwnUnit[] = [];
    const structures: OwnStructure[] = [];
    const load = new Map<number, number>();
    for (let e = 0; e < E.high; e++) {
      if (E.owner[e] !== this.me || E.kind[e] === K_NONE) continue;
      if (E.kind[e] === K_UNIT) {
        const o = E.orders[e][0];
        if (o?.k === 'gather') load.set(o.t, (load.get(o.t) ?? 0) + 1);
        units.push({
          id: E.id(e), def: DEFS[E.type[e]], x: E.x[e], z: E.z[e], hp: E.hp[e], hpMax: E.maxHp[e], energy: E.energy[e], order: o?.k ?? '', orderTarget: o?.t ?? 0,
          queue: E.orders[e].length, cargo: E.cargo[e], cooling: E.cd[e] > 3, mode: E.mode[e] === 1, hurtAgo: this.sim.tick - E.hurtAt[e], deployed: E.deploy[e] > 0,
        });
      } else if (E.kind[e] === K_STRUCT) {
        structures.push({ id: E.id(e), def: DEFS[E.type[e]], x: E.x[e], z: E.z[e], hp: E.hp[e], hpMax: E.maxHp[e], done: E.progress[e] >= 1, prod: E.prod[e], hurtAgo: this.sim.tick - E.hurtAt[e], workers: 0 });
      }
    }
    for (const s of structures) s.workers = load.get(s.id) ?? 0;
    return { units, structures };
  }

  /** Enemy units and structures inside current vision. */
  sightings(): Sighting[] {
    const E = this.sim.e;
    const out: Sighting[] = [];
    for (let e = 0; e < E.high; e++) {
      if (E.owner[e] !== 1 - this.me || (E.kind[e] !== K_UNIT && E.kind[e] !== K_STRUCT) || !this.sim.sees(this.me, e)) continue;
      out.push({ id: E.id(e), def: DEFS[E.type[e]], x: E.x[e], z: E.z[e], hp: E.hp[e], hpMax: E.maxHp[e], structure: E.kind[e] === K_STRUCT, done: E.kind[e] === K_UNIT || E.progress[e] >= 1 });
    }
    return out;
  }

  /** Last-known structures and neutral sites. */
  known(): Ghost[] { return [...this.sim.perception[this.me].ghosts.values()]; }

  visible(x: number, z: number): boolean { return this.sim.vision.visible(this.me, x, z); }
  placement(d: EntityDef, x: number, z: number): string { return this.sim.placement(this.me, d, x, z); }
  freeAround(x: number, z: number, half: number): boolean {
    for (let j = Math.floor(z - half); j < z + half; j++) for (let i = Math.floor(x - half); i < x + half; i++) if (this.sim.nav.blockedCell(i, j)) return false;
    return true;
  }
  /** Resource left on a node this player is harvesting or has last seen. */
  static dist = dist;
}
