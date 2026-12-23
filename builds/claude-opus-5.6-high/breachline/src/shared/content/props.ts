/** Prop catalogue: collision proxies in local space. The renderer owns the detailed meshes. */
import type { MatId } from '../sim/world';

export type PropType =
  | 'container' | 'barrier' | 'crate' | 'hardcase' | 'genset' | 'spool' | 'barrels' | 'tank' | 'forklift' | 'crawler'
  | 'pipelow' | 'pipehigh' | 'lockers' | 'desk' | 'console' | 'rack' | 'planter' | 'acunit' | 'lamp' | 'rock' | 'radome' | 'dish'
  | 'mast' | 'railing' | 'bollard' | 'pallet' | 'shelf' | 'bench' | 'sign' | 'pillar' | 'valve' | 'windsock' | 'truss' | 'ceillamp' | 'walllamp' | 'crane' | 'extinguisher' | 'vent';

export interface PropDef { t: PropType; x: number; y: number; z: number; yaw: number; s: number; v: number; text?: string }
/** [x, z, halfX, halfZ, y0, y1, material, kind, blocksShots] */
export type LocalBox = readonly [number, number, number, number, number, number, MatId, ('box' | 'cyl')?, boolean?];

/** `s` stretches length-type props (pipes, railings, lockers) and scales rocks. */
export function propColliders(t: PropType, s: number, v: number): readonly LocalBox[] {
  switch (t) {
    case 'container': return [[0, 0, 3.05, 1.22, 0, 2.6, 'corrugated']];
    case 'barrier': return [[0, 0, 1.2, 0.28, 0, 1.05, 'concrete']];
    case 'crate': return [[0, 0, 0.6 * s, 0.6 * s, 0, 1.2 * s, 'crate']];
    case 'hardcase': return [[0, 0, 0.6, 0.38, 0, 0.72, 'crate']];
    case 'genset': return [[0, 0, 1.4, 0.65, 0, 1.55, 'steel']];
    case 'spool': return [[0, 0, 0.5, 0.75, 0, 1.45, 'crate']];
    case 'barrels': return [[-0.33, 0, 0.3, 0.3, 0, 0.92, 'sheet', 'cyl'], [0.33, 0.05, 0.3, 0.3, 0, 0.92, 'sheet', 'cyl'], [0, 0.58, 0.3, 0.3, 0, 0.92, 'sheet', 'cyl']];
    case 'tank': return [[0, 0, 3.2 * s, 3.2 * s, 0, 5.6 * s, 'steel', 'cyl']];
    case 'forklift': return [[0, -0.35, 0.62, 1.0, 0, 1.15, 'steel'], [0, 0.85, 0.55, 0.14, 0, 2.3, 'sheet']];
    case 'crawler': return [[0, -0.9, 1.45, 2.6, 0.0, 1.5, 'steel'], [0, -1.3, 1.3, 2.0, 1.5, 2.9, 'steel'], [0, 2.4, 1.35, 0.95, 0.0, 2.6, 'steel']];
    case 'pipelow': return [[0, 0, s / 2, 0.62, 0, 1.12, 'steel']];
    case 'pipehigh': return [[0, 0, s / 2, 0.55, 2.7, 3.5, 'steel']];
    case 'lockers': return [[0, 0, s / 2, 0.27, 0, 1.95, 'sheet']];
    case 'desk': return [[0, 0, s / 2, 0.42, 0, 0.78, 'crate']];
    case 'console': return [[0, 0, s / 2, 0.45, 0, 1.12, 'sheet']];
    case 'rack': return [[0, 0, 0.32, 0.5, 0, 2.05, 'sheet']];
    case 'planter': return [[0, 0, s / 2, 0.55, 0, 0.82, 'concrete']];
    case 'acunit': return [[0, 0, 0.9, 0.6, 0, 1.3, 'sheet']];
    case 'lamp': return [[0, 0, 0.12, 0.12, 0, 5.4, 'steel', 'cyl']];
    case 'rock': return v % 2 ? [[0, 0, 1.25 * s, 1.0 * s, -0.4, 1.35 * s, 'rock']] : [[0, 0, 1.15 * s, 1.15 * s, -0.4, 1.9 * s, 'rock', 'cyl']];
    case 'radome': return [[0, 0, 4.2, 4.2, 0, 5.8, 'concrete', 'cyl']];
    case 'dish': return [[0, 0, 3.0, 3.0, 0, 2.5, 'concrete', 'cyl'], [0, 0, 1.0, 1.0, 2.5, 7.2, 'steel', 'cyl']];
    case 'mast': return [[0, 0, 0.45, 0.45, 0, 11, 'steel']];
    case 'railing': return [[0, 0, s / 2, 0.05, 0, 1.05 + v / 100, 'steel', 'box', false]] /* v = rise in cm along local +X */;
    case 'bollard': return [[0, 0, 0.13, 0.13, 0, 0.95, 'steel', 'cyl']];
    case 'shelf': return [[0, 0, s / 2, 0.45, 0, 2.3, 'crate']];
    case 'bench': return [[0, 0, s / 2, 0.24, 0, 0.46, 'crate']];
    case 'pillar': return [[0, 0, 0.42, 0.42, 0, s, 'concrete']];
    case 'pallet': return [[0, 0, 0.6, 0.5, 0, 0.9, 'crate']];
    case 'valve': return [[0, 0, 0.35, 0.35, 0, 1.2, 'steel', 'cyl']];
    default: return []; // sign, windsock, truss, lamps, crane, extinguisher, vent: visual only
  }
}
