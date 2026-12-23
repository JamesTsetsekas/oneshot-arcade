import { describe, expect, it } from 'vitest';
import { dist2 } from '../src/core/math';
import { Bot, makeSim } from './bot';

type P = { x: number; z: number };
/** Rides away from a Tier 3 response using ordinary driving inputs: far junctions first, then out of sight until the search ends. */
async function escape(seed: number): Promise<{ out: 'clear' | 'thrown' | 'down' | 'chased'; units: number }> {
  const s = await makeSim(seed), b = new Bot(s); s.placePlayer({ x: 344, z: -300 }, 0); b.wait(0.2);
  const v = s.spawnVehicle('peregrine', 0x24344d, 338, -289, -Math.PI / 2); s.player.sit(v); s.police.force(3); let units = 0, hide: P = { x: 0, z: 0 };
  const pos = s.player.pos, near = (q: P): number => Math.min(400, ...s.police.units.map((u) => dist2(u.v.pos.x, u.v.pos.z, q.x, q.z)));
  const pick = (): void => { const L = s.police.last, N = s.world.roads.nodes.filter((q) => dist2(q.x, q.z, L.x, L.z) > s.police.region + 80 && dist2(q.x, q.z, pos.x, pos.z) > 60).sort((a, c) => near(c) - near(a)); hide = N[Math.floor(s.rng.next() * 4)] ?? hide; };
  pick();
  for (let k = 0; k < 20 && s.police.tier > 0 && !s.player.actor.dead && s.player.vehicle; k++) {
    if (dist2(hide.x, hide.z, s.player.pos.x, s.player.pos.z) < 25) pick();
    b.drive(hide, 9, 16, 8, () => { units = Math.max(units, s.police.units.length); return s.police.tier === 0 || s.player.actor.dead || dist2(hide.x, hide.z, s.player.pos.x, s.player.pos.z) < 20; });
    if (s.police.unseen > 8 && dist2(s.player.pos.x, s.player.pos.z, s.police.last.x, s.police.last.z) > s.police.region + 10) b.until(() => s.police.tier === 0 || s.police.unseen < 1, 30, (i) => { i.hand = true; });
  }
  return { out: s.police.tier === 0 ? 'clear' : s.player.actor.dead ? 'down' : s.player.vehicle ? 'chased' : 'thrown', units };
}

describe('pursuit', () => {
  it('a Tier 3 response arrives, and can be shaken by riding well', async () => {
    const runs = []; for (const seed of [31, 42, 30]) { const r = await escape(seed); runs.push(r); if (r.out === 'clear') break; }
    expect(runs.some((r) => r.units > 1)).toBe(true); expect(runs.map((r) => r.out)).toContain('clear');
  });
});
