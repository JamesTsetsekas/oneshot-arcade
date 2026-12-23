import { expect, it } from 'vitest';
import { playAct } from './act.shared';
it('a Cinder Vow can finish the act from a new character', async () => { const { s, c } = await playAct('cinder', 11); await s.newExpedition('veteran', 5); expect(c.difficulty).toBe('veteran'); expect(c.quests.main).toBeLessThan(6); });
