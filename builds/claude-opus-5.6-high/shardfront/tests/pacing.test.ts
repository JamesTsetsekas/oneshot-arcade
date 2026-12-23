import { describe, expect, it } from 'vitest';
import { HostSession } from '../src/host/session';
import type { FromHost } from '../src/network-protocol/messages';
import { config } from './helpers';

describe('frame-rate independence', () => {
  it('reaches the same state however the host is paced', () => {
    const hash = (chunks: number[]) => {
      const out: FromHost[] = [];
      const h = new HostSession((m) => out.push(m));
      h.handle({ t: 'start', config: config({ seed: 31, human: 0, ai: ['normal', 'hard'] }) });
      let t = 0;
      for (let i = 0; t < 4000; i++) { t = Math.min(4000, t + chunks[i % chunks.length]); h.handle({ t: 'seek', tick: t }); }
      h.handle({ t: 'cmd', cmd: { k: 'concede', ids: [] } });
      h.handle({ t: 'seek', tick: 4010 });
      h.handle({ t: 'stop' });
      const o = out.find((m) => m.t === 'over');
      return o?.t === 'over' ? o.summary.hash : 0;
    };
    const a = hash([1, 1, 2]);
    expect(a).not.toBe(0);
    expect(hash([3, 7])).toBe(a);
    expect(hash([400])).toBe(a);
  });
});
