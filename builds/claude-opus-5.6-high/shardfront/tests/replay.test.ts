import { describe, expect, it } from 'vitest';
import { Match, ReplayMatch } from '../src/host/match';
import { config } from './helpers';

describe('determinism', () => {
  it('replays a full recorded match to the same hashes and winner, through JSON', () => {
    const m = new Match(config({ seed: 4242, human: -1, ai: ['hard', 'normal'] }));
    while (!m.sim.over && m.sim.tick < 1200 * 30) m.step();
    expect(m.sim.over).toBe(true);
    const r = new ReplayMatch(JSON.parse(JSON.stringify(m.replay())));
    while (!r.done) r.step();
    expect(r.desyncAt).toBe(-1);
    expect(r.sim.winner).toBe(m.sim.winner);
    expect(r.sim.tick).toBe(m.sim.tick);
    expect(r.sim.hash()).toBe(m.sim.hash());
  });
  it('detects a tampered recording', () => {
    const m = new Match(config({ seed: 9, human: -1, ai: ['normal', 'normal'] }));
    for (let i = 0; i < 1600; i++) m.step();
    const rec = JSON.parse(JSON.stringify(m.replay()));
    rec.log.splice(3, 6);
    const r = new ReplayMatch(rec);
    while (!r.done) r.step();
    expect(r.desyncAt).toBeGreaterThan(0);
  });
});
