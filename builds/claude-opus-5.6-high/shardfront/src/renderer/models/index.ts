import type * as THREE from 'three';
import { DEFS } from '../../faction-data';
import { T_BARRIER, T_ORE, T_POD, T_PYLON, T_SPIKE, T_VENT } from '../../simulation-core/state';
import * as chorus from './chorus';
import * as helix from './helix';
import { Kit } from './kit';
import * as neutral from './neutral';

export const X_SHARDS = 300;
export const X_SHELL = 301;
export const X_LOAD_ORE = 302;
export const X_LOAD_FLUX = 303;

const NEUTRAL: Record<number, (k: Kit) => void> = {
  [T_ORE]: neutral.ore, [T_VENT]: neutral.vent, [T_PYLON]: neutral.pylon, [T_POD]: neutral.pod, [T_BARRIER]: neutral.barrier, [T_SPIKE]: neutral.spike,
  [X_SHARDS]: neutral.shards, [X_SHELL]: neutral.shell, [X_LOAD_ORE]: neutral.loadOre, [X_LOAD_FLUX]: neutral.loadFlux,
};
/** Units are drawn a little larger than they collide so they read at the default camera height. */
export const MODEL_SCALE: Record<string, number> = { fabricator: 1.18, tender: 1.22, thornling: 1.3, bulwark: 1.12, sporecaster: 1.18, bloomsage: 1.18, kestrel: 1.12, glimmerwing: 1.3, carapace: 1.05 };

/** Vertex ranges of the two detail levels stored in every model buffer. */
export interface Detail { full: number; simple: number }
export const detailOf = (g: THREE.BufferGeometry): Detail => g.userData as Detail;

const cache = new Map<number, THREE.BufferGeometry>();
export function modelFor(type: number): THREE.BufferGeometry {
  let g = cache.get(type);
  if (!g) {
    const k = new Kit();
    const id = DEFS[type]?.id;
    const fn = NEUTRAL[type] ?? (helix as Record<string, (k: Kit) => void>)[id] ?? (chorus as Record<string, (k: Kit) => void>)[id];
    if (!fn) throw new Error(`No model for type ${type}`);
    k.at(0, 0, 0, () => fn(k), 0, 1);
    const full = k.vertices;
    const s = new Kit(true);
    s.at(0, 0, 0, () => fn(s), 0, 1);
    g = k.append(s).build();
    g.userData = { full, simple: s.vertices } satisfies Detail;
    g.setDrawRange(0, full);
    cache.set(type, g);
  }
  return g;
}
export const allModelTypes = (): number[] => [...DEFS.map((d) => d.idx), ...Object.keys(NEUTRAL).map(Number)];
