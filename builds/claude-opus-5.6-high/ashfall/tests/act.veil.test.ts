import { it } from 'vitest';
import { playAct } from './act.shared';
it('a Veil Ranger can finish the act from a new character', async () => { await playAct('veil', 9); });
