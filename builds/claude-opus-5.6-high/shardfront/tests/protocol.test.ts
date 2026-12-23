import { describe, expect, it } from 'vitest';
import { HostSession } from '../src/host/session';
import type { FromHost } from '../src/network-protocol/messages';
import { sanitizeCommand } from '../src/network-protocol/commands';
import { config, Rig } from './helpers';

describe('command validation', () => {
  it('rejects malformed input of every kind', () => {
    const bad: unknown[] = [null, 5, 'move', {}, { k: 'teleport', ids: [1] }, { k: 'move', ids: [1] }, { k: 'move', ids: [1], x: NaN, z: 3 }, { k: 'move', ids: ['a'], x: 1, z: 1 }, { k: 'attack', ids: [1] }, { k: 'stop', ids: [] },
      { k: 'move', ids: [-4], x: 1, z: 1 }, { k: 'stop', ids: Array.from({ length: 900 }, (_, i) => i + 1) }, { k: 'train', ids: [1], a: 'x'.repeat(80) }, { k: 'cancelTrain', ids: [1], n: 99 }];
    for (const b of bad) expect(sanitizeCommand(b, 0, 1, 160), JSON.stringify(b)?.slice(0, 60)).toBeNull();
  });
  it('stamps the player, clamps coordinates and removes duplicate ids', () => {
    expect(sanitizeCommand({ k: 'move', ids: [3, 3, 4], x: 1e9, z: -5, p: 1, seq: 99 }, 0, 7, 160)).toEqual({ k: 'move', p: 0, seq: 7, ids: [3, 4], x: 159, z: 1 });
  });
  it('ignores orders for units the player does not own and limits the rate', () => {
    const r = new Rig('skirmish');
    const theirs = r.ids('tender', 1);
    r.cmd({ k: 'move', ids: theirs, x: 80, z: 80 }, 0);
    r.run(1);
    expect(r.sim.e.orders[r.slot(theirs[0])][0].k).toBe('gather');
    let ok = 0;
    for (let i = 0; i < 100; i++) if (r.cmd({ k: 'stop', ids: r.ids('kestrel') })) ok++;
    expect(ok).toBeLessThanOrEqual(40);
  });
  it('refuses to target what the player has never seen', () => {
    const r = new Rig('skirmish');
    const [scout] = r.ids('kestrel');
    r.cmd({ k: 'attack', ids: [scout], t: r.ids('heartgrove', 1)[0] });
    r.run(1);
    expect(r.sim.e.orders[r.slot(scout)]).toHaveLength(0);
  });
  it('refuses illegal placement on the host whatever the client claims', () => {
    const r = new Rig('sandbox');
    const [w] = r.ids('fabricator');
    for (const [x, z, a] of [[24.5, 135.5, 'gridpylon'], [36, 114, 'gridpylon'], [130, 30, 'gridpylon'], [60, 128, 'assemblybay'], [30, 130, 'heartgrove'], [30, 130, 'fluxtap']] as const) r.cmd({ k: 'build', ids: [w], a, x, z });
    r.run(600);
    expect(r.sim.players[0].stats.structuresMade).toBe(0);
    expect(r.sim.players[0].ore).toBeGreaterThanOrEqual(5000);
  });
});

describe('host session', () => {
  it('serves filtered snapshots, pauses, and ignores commands while paused', () => {
    const out: FromHost[] = [];
    const h = new HostSession((m) => out.push(m));
    h.handle({ t: 'start', config: config() });
    h.handle({ t: 'seek', tick: 100 });
    h.handle({ t: 'pause', on: true });
    const last = out[out.length - 1];
    expect(last.t).toBe('snap');
    if (last.t === 'snap') { expect(last.paused).toBe(true); expect(last.tick).toBe(100); expect(last.hud.faction).toBe('helix'); }
    h.handle({ t: 'cmd', cmd: { k: 'concede', ids: [] } });
    h.handle({ t: 'pause', on: false });
    h.handle({ t: 'seek', tick: 110 });
    expect(out.some((m) => m.t === 'over')).toBe(false);
    h.handle({ t: 'cmd', cmd: { k: 'concede', ids: [] } });
    h.handle({ t: 'seek', tick: 120 });
    const over = out.find((m) => m.t === 'over');
    expect(over && over.t === 'over' && over.summary.winner).toBe(1);
    h.handle({ t: 'stop' });
  });
  it('will not reveal the map in a skirmish', () => {
    const out: FromHost[] = [];
    const h = new HostSession((m) => out.push(m));
    h.handle({ t: 'start', config: config() });
    h.handle({ t: 'reveal', on: true });
    h.handle({ t: 'seek', tick: 8 });
    const s = out[out.length - 1];
    expect(s.t === 'snap' && s.fog!.some((v) => v !== 2)).toBe(true);
    h.handle({ t: 'stop' });
  });
  it('reports a replay from another protocol version instead of playing it wrongly', () => {
    const out: FromHost[] = [];
    const h = new HostSession((m) => out.push(m));
    h.handle({ t: 'replay', replay: { version: 1, config: config(), log: [], hashes: [], ticks: 10, winner: 0 } });
    expect(out[0].t).toBe('error');
  });
});
