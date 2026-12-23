import { describe, expect, it } from 'vitest';
import { alertText } from '../src/app-shell/hud-model';
import { STEPS, Tutorial } from '../src/app-shell/tutorial';
import { def, DEFS } from '../src/faction-data';
import { buildSnapshot } from '../src/host/snapshot';
import { previewPlacement } from '../src/input-camera/placement';
import { World } from '../src/renderer/views';
import { Rig } from './helpers';

const sync = (r: Rig, w: World, p = 0) => w.apply({ ...buildSnapshot(r.sim, p, false, r.sim.events, [], true), speed: 1, paused: false, stepMs: 0 }, 0, () => {});

describe('client read model', () => {
  it('agrees with the host about where structures may go', () => {
    const r = new Rig('sandbox').run(8);
    const w = new World();
    sync(r, w);
    let same = 0;
    let legal = 0;
    for (const d of ['gridpylon', 'assemblybay', 'sentryarc', 'corerelay', 'fluxtap']) for (let x = 6; x < 70; x += 2.5) for (let z = 74; z < 156; z += 2.5) {
      const p = previewPlacement(w, r.sim.map, def(d), x, z);
      const why = r.sim.placement(0, def(d), p.x, p.z);
      expect(!!p.why, `${d} at ${p.x},${p.z}: client '${p.why}', host '${why}'`).toBe(!!why);
      same++;
      if (!why) legal++;
    }
    expect(same).toBeGreaterThan(3000);
    expect(legal).toBeGreaterThan(40);
  });
  it('drops entities that leave vision and keeps corpses for the ones that died', () => {
    const r = new Rig('sandbox').run(8);
    const w = new World();
    const u = r.unit('thornling', 1, 30, 128);
    r.run(4);
    sync(r, w);
    expect(w.views.has(u)).toBe(true);
    r.sim.e.hp[r.slot(u)] = 0;
    r.run(1);
    sync(r, w);
    expect(w.views.has(u)).toBe(false);
    expect(w.corpses).toHaveLength(1);
  });
});

describe('tutorial script', () => {
  it('covers every action the brief lists', () => {
    expect(STEPS.map((s) => s.id)).toEqual(['camera', 'select', 'move', 'gather', 'train', 'supply', 'barracks', 'army', 'group', 'ability', 'amove', 'destroy']);
    for (const f of ['helix', 'chorus'] as const) for (const s of STEPS) expect(s.text(f).length).toBeGreaterThan(30);
  });
  it('advances on observed actions, not on clicks alone', () => {
    const r = new Rig('tutorial').run(8);
    const w = new World();
    sync(r, w);
    const t = new Tutorial('helix');
    const tick = () => { for (let i = 0; i < 20; i++) t.update(w, () => r.ids('fabricator')); };
    tick();
    expect(t.index).toBe(0);
    t.did('camera');
    t.did('camera');
    tick();
    expect(t.index).toBe(1);
    tick(); // the workers are already selected, so that step passes on its next check
    expect(t.index).toBe(2);
    t.did('move');
    tick();
    expect(t.index).toBe(3);
    r.cmd({ k: 'gather', ids: r.ids('fabricator'), t: r.sim.e.id(r.sim.oreNear(24, 135, 18)[0]) });
    r.run(3);
    sync(r, w);
    tick();
    expect(t.index).toBe(4);
  });
  it('can be won with what the lesson asks for', () => {
    for (const [f, unit, n] of [['helix', 'bulwark', 6], ['chorus', 'thornling', 6]] as const) {
      const r = new Rig('tutorial', f === 'helix' ? ['helix', 'chorus'] : ['chorus', 'helix']);
      const ids = Array.from({ length: n }, (_, i) => r.unit(unit, 0, 50 + (i % 3) * 2, 90 + Math.floor(i / 3) * 2));
      r.cmd({ k: 'amove', ids, x: 88, z: 84 });
      r.until(() => r.sim.over, 20 * 150);
      expect(r.sim.over && r.sim.winner === 0, f).toBe(true);
    }
  });
});

describe('alerts', () => {
  it('has words for every notification the simulation sends', () => {
    for (const k of ['base', 'workers', 'attack', 'built', 'research', 'supply', 'depleted', 'ore', 'flux', 'energy', 'cooldown', 'silenced', 'queue', 'done', 'tech', 'target', 'path', 'placement', 'captured', 'pylonlost', 'endgame']) expect(alertText(`alert.${k}`, 'gridpylon', 'helix')?.text, k).toBeTruthy();
    expect(alertText('shot', undefined, 'helix')).toBeNull();
    expect(DEFS.length).toBeGreaterThan(20);
  });
});
