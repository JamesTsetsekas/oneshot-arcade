import type { ZoneId, ZonePlan } from './plan';
import { buildMarch } from './march';
import { buildArchiveFloor, buildOrison } from './archive';
import { buildCell, buildRefuge, buildTollHunt } from './refuge';
import { validatePlan } from './validate';

export function buildZoneRaw(id: ZoneId, seed: number, veteran: boolean): ZonePlan {
  switch (id) {
    case 'refuge': return buildRefuge(seed);
    case 'march': return buildMarch(seed, veteran);
    case 'archive1': return buildArchiveFloor(1, seed, veteran);
    case 'archive2': return buildArchiveFloor(2, seed, veteran);
    case 'archive3': return buildOrison(seed, veteran);
    case 'huntEngine': return buildOrison(seed, veteran, true);
    case 'huntToll': return buildTollHunt(seed, veteran);
    case 'cell': return buildCell(seed);
  }
}
/** Generation is validated; a failed layout deterministically advances to the next sub-seed. */
export function buildZone(id: ZoneId, seed: number, veteran = false): ZonePlan {
  for (let i = 0; i < 24; i++) {
    const plan = buildZoneRaw(id, (seed + i * 7919) >>> 0, veteran);
    if (!validatePlan(plan).length) return plan;
  }
  throw new Error(`No valid layout for ${id} from seed ${seed}`);
}
export type { ZoneId, ZonePlan };
