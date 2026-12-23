import { expect } from 'vitest';
import { GameSession } from '../src/session/game';
import { Bot } from '../src/session/bot';
import { buildZone } from '../src/world/index';
import { createCharacter } from '../src/progression/character';
import { open, seal } from '../src/persistence/save';

/** Plays the whole act headlessly through player intents and session commands, the way the browser does. */
export async function playAct(cls: 'cinder' | 'veil', seed: number, maxDeaths = 6) {
  const c = createCharacter('Bot', cls, 0, 0, seed), s = new GameSession(c, async (id, sd, v) => buildZone(id, sd, v)); await s.enter('refuge'); const bot = new Bot(s); bot.skill = 0.6; let t = 0, deaths = 0; const seen = new Set<string>(), bosses = new Set<string>();
  while (t < 40 * 60 && (c.quests.main ?? 0) < 6) {
    if (s.dialogue) s.finishDialogue(); if (s.panels.size) s.closeAll(); if (s.death) { deaths++; expect(c.inventory.items.length).toBeGreaterThanOrEqual(0); if (deaths > maxDeaths) break; await s.respawn(); } while (s.loading) await new Promise((r) => setTimeout(r, 0));
    const w = s.world; seen.add(w.plan.id); if (w.bossActive) bosses.add(w.bossActive.def!.id); bot.think(); s.tick(); s.takeEvents(); t += 1 / 30;
  }
  expect(c.quests.main, `stopped in ${s.world.plan.id} after ${(t / 60).toFixed(1)} min with ${deaths} deaths`).toBe(6); expect([...seen]).toEqual(expect.arrayContaining(['refuge', 'march', 'archive1', 'archive2', 'archive3'])); expect(bosses).toEqual(new Set(['tollkeeper', 'engine'])); expect(c.veteranUnlocked).toBe(true); expect(c.huntUnlocked).toBe(true); expect(c.level).toBeGreaterThanOrEqual(9); expect(t / 60).toBeGreaterThan(4); expect(open(seal(c, 1))).toEqual(JSON.parse(JSON.stringify(c)));
  return { s, c, t, deaths };
}
