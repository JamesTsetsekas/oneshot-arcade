import { beforeAll, describe } from 'vitest';
import { type Rig, drivesProperly, makeRig } from './rig';

let rig: Rig;
beforeAll(async () => { rig = await makeRig(); });
describe('vehicle dynamics: cars', () => { for (const id of ['tansy', 'marlowe', 'quillon', 'brigand'] as const) drivesProperly(() => rig, id); });
