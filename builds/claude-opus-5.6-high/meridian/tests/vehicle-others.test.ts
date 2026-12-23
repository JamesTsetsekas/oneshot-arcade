import { beforeAll, describe } from 'vitest';
import { type Rig, drivesProperly, makeRig } from './rig';

let rig: Rig;
beforeAll(async () => { rig = await makeRig(); });
describe('vehicle dynamics: others', () => { for (const id of ['pike', 'sentinel', 'kite', 'peregrine'] as const) drivesProperly(() => rig, id); });
