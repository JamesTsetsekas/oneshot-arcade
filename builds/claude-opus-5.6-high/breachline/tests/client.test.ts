import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { ACTIONS, DEFAULTS, keyName, mergeSettings } from '../src/client/settings';
import { buildFaces, layoutHash } from '../src/client/render/worldmesh';
import { prims } from '../src/shared/content/map';
import { openYaw } from '../src/shared/sim/spawn';
import { spawns } from '../src/shared/content/map';
import { newHit, World } from '../src/shared/sim/world';

describe('settings', () => {
  it('survive junk, wrong types and out-of-range values', () => { expect(mergeSettings(null)).toEqual(DEFAULTS); const s = mergeSettings({ fov: 400, sens: 'fast', preset: 'ultra', friend: 'red', mix: { master: 9, music: 0.2 }, binds: { reload: ['KeyT', 4, 'KeyY', 'KeyU'] }, evil: 1 }); expect(s.fov).toBe(110); expect(s.sens).toBe(DEFAULTS.sens); expect(s.preset).toBe('medium'); expect(s.friend).toBe(DEFAULTS.friend); expect(s.mix.master).toBe(1); expect(s.mix.music).toBe(0.2); expect(s.binds.reload).toEqual(['KeyT', 'KeyY']); expect('evil' in s).toBe(false); });
  it('bind every action once by default', () => { const all = Object.keys(ACTIONS).flatMap((a) => DEFAULTS.binds[a as keyof typeof ACTIONS]); expect(new Set(all).size).toBe(all.length); expect(Object.values(DEFAULTS.binds).every((b) => b.length > 0)).toBe(true); expect(keyName('KeyW')).toBe('W'); expect(keyName('Mouse0')).toBe('LMB'); });
});
describe('shipped art matches the map', () => {
  it('the baked lightmap belongs to the current geometry', () => { const meta = JSON.parse(readFileSync('public/bake/bake.json', 'utf8')) as { layout: string }; expect(layoutHash(buildFaces(prims).faces)).toBe(meta.layout); });
  it('no spawn faces a wall at arm\'s length', () => { const w = new World(prims), h = newHit(); for (const s of spawns) { const a = openYaw(w, s), d = w.raycast(s.x, s.y + 1.6, s.z, Math.sin(a), 0, Math.cos(a), 30, h) ? h.t : 30; expect(d).toBeGreaterThan(3); } });
});
