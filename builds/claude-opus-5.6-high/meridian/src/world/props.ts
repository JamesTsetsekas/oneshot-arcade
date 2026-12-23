/** Street furniture and set dressing catalogue. `solid` props get static colliders, `loose` ones become dynamic near the player. */
export type PropType =
  | 'lamp' | 'plane' | 'palm' | 'cypress' | 'signal' | 'pillar' | 'crane' | 'container' | 'stall' | 'bench' | 'bollard' | 'planter' | 'shelter'
  | 'hydrant' | 'fountain' | 'boat' | 'ramp' | 'camera' | 'barrier' | 'shelf' | 'counter' | 'desk' | 'rack' | 'lift' | 'bed' | 'terminal' | 'board' | 'pallet' | 'spool'
  | 'cone' | 'bin' | 'crate' | 'table' | 'chair' | 'barrel' | 'newsbox';

export interface PropShape { hw: number; hh: number; hd: number; loose?: number; noNav?: boolean; soft?: boolean }
/** Collider half extents, base at ground. `loose` is mass in kg. */
export const PROP_SHAPE: Record<PropType, PropShape | null> = {
  lamp: { hw: 0.12, hh: 3.2, hd: 0.12 }, plane: { hw: 0.22, hh: 2.2, hd: 0.22 }, palm: { hw: 0.2, hh: 3, hd: 0.2 }, cypress: { hw: 0.25, hh: 2.5, hd: 0.25 },
  signal: { hw: 0.12, hh: 2.6, hd: 0.12 }, pillar: { hw: 0.75, hh: 3.7, hd: 0.75 }, crane: null, container: { hw: 1.25, hh: 1.3, hd: 6.05 },
  stall: { hw: 1.5, hh: 0.5, hd: 0.8 }, bench: { hw: 0.9, hh: 0.24, hd: 0.3 }, bollard: { hw: 0.13, hh: 0.45, hd: 0.13 }, planter: { hw: 0.9, hh: 0.35, hd: 0.5 },
  shelter: { hw: 2, hh: 1.2, hd: 0.08 }, hydrant: { hw: 0.17, hh: 0.4, hd: 0.17 }, fountain: { hw: 3, hh: 0.3, hd: 3 }, boat: null, ramp: null, camera: null,
  barrier: { hw: 1.1, hh: 0.45, hd: 0.22 }, shelf: { hw: 1.3, hh: 0.95, hd: 0.3 }, counter: { hw: 1.5, hh: 0.52, hd: 0.4 }, desk: { hw: 0.9, hh: 0.38, hd: 0.45 },
  rack: { hw: 0.45, hh: 1.05, hd: 0.5 }, lift: { hw: 0.2, hh: 1.4, hd: 0.2 }, bed: { hw: 0.8, hh: 0.3, hd: 1.05 }, terminal: { hw: 0.7, hh: 0.55, hd: 0.4 }, board: null,
  pallet: { hw: 0.65, hh: 0.7, hd: 0.65 }, spool: { hw: 0.8, hh: 0.8, hd: 0.6 },
  cone: { hw: 0.17, hh: 0.33, hd: 0.17, loose: 3 }, bin: { hw: 0.28, hh: 0.48, hd: 0.28, loose: 16 }, crate: { hw: 0.4, hh: 0.4, hd: 0.4, loose: 14 },
  table: { hw: 0.42, hh: 0.37, hd: 0.42, loose: 12 }, chair: { hw: 0.23, hh: 0.42, hd: 0.23, loose: 5 }, barrel: { hw: 0.3, hh: 0.45, hd: 0.3, loose: 24 },
  newsbox: { hw: 0.28, hh: 0.55, hd: 0.25, loose: 22 },
};
export interface Prop { type: PropType; x: number; y: number; z: number; yaw: number; s: number; v: number }
