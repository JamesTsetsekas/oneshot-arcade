import type { Sim } from './sim';
import { K_NODE, K_NONE, K_STRUCT, T_PYLON } from './state';

export interface Ghost {
  id: number;
  type: number;
  owner: number;
  x: number;
  z: number;
  size: number;
  facing: number;
  hp: number;
  maxHp: number;
  progress: number;
  amount: number;
  captured: number;
  /** tick of last sighting */
  seen: number;
  live: boolean;
}

/**
 * What one player knows: live sightings plus last-known structures and neutral sites. The client
 * snapshot and the AI are both built from this, so neither can use hidden information.
 */
export class Perception {
  readonly ghosts = new Map<number, Ghost>();
  private ready = false;

  constructor(private readonly sim: Sim, readonly player: number) {}

  update(): void {
    const { sim, player: p } = this;
    const E = sim.e;
    if (!this.ready) {
      // The map itself is public: both players start knowing where neutral sites are.
      this.ready = true;
      for (let e = 0; e < E.high; e++) if (E.kind[e] === K_NODE) this.record(e, false);
    }
    for (let e = 0; e < E.high; e++) {
      const k = E.kind[e];
      if (k === K_NONE || (k !== K_NODE && (k !== K_STRUCT || E.owner[e] === p))) continue;
      if (sim.sees(p, e)) this.record(e, true);
      else { const g = this.ghosts.get(E.id(e)); if (g) g.live = false; }
    }
    for (const g of this.ghosts.values()) {
      if (E.slot(g.id) >= 0) continue;
      g.live = false;
      // Only learn that something is gone by looking at the spot.
      if (sim.vision.visible(p, g.x, g.z)) this.ghosts.delete(g.id);
    }
  }

  private record(e: number, live: boolean): void {
    const E = this.sim.e;
    const id = E.id(e);
    let g = this.ghosts.get(id);
    if (!g) {
      g = { id, type: E.type[e], owner: E.owner[e], x: E.x[e], z: E.z[e], size: E.size[e], facing: E.facing[e], hp: 0, maxHp: 1, progress: 0, amount: 0, captured: -1, seen: 0, live };
      this.ghosts.set(id, g);
    }
    g.hp = E.hp[e];
    g.maxHp = E.maxHp[e];
    g.progress = E.progress[e];
    g.amount = E.amount[e];
    g.captured = E.type[e] === T_PYLON ? E.captureBy[e] : -1;
    g.seen = this.sim.tick;
    g.live = live;
  }

  /** Whether the player has any legitimate knowledge of this entity id. */
  knows(id: number): boolean {
    const e = this.sim.e.slot(id);
    if (this.ghosts.has(id)) return true;
    return e >= 0 && this.sim.sees(this.player, e);
  }
}

