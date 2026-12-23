import { describe, expect, it } from 'vitest';
import { STORY } from '../src/missions/story';
import type { MissionDef } from '../src/missions/types';
import { dist2 } from '../src/core/math';
import type { Sim } from '../src/session/sim';
import { Bot, makeSim } from './bot';

const unlock = (s: Sim, ...ids: string[]): void => { for (const i of ids) s.missions.completed[i] = { grade: 'B', best: 1 }; };
const warp = (s: Sim, x: number, z: number): void => s.placePlayer({ x, z }, 0);
const def = (id: string): MissionDef => STORY.find((m) => m.id === id)!;
/** Uses the offered interaction the way a player would after walking up to it. */
const use = (s: Sim, b: Bot, sec: number): void => { const n = s.missions.node!; if (n.t === 'interact') warp(s, n.at.x, n.at.z); b.wait(0.1); b.hold(sec); };
const pick = (s: Sim, b: Bot): void => { b.wait(0.1); b.hold(0.1); b.until(() => { const l = s.missions.lock; if (l && Math.abs(l.pos - l.zone) < l.width * 0.3) s.missions.tapLock(); return !l; }, 30); };

describe('mission graphs', () => {
  it('are well formed: every link resolves, every node is reachable, every mission can end', () => {
    for (const m of STORY) {
      const seen = new Set<string>(), q = [m.start];
      while (q.length) { const id = q.pop()!; if (seen.has(id)) continue; const n = m.nodes[id]; expect(n, `${m.id}:${id}`).toBeTruthy(); seen.add(id); if (n!.next) q.push(n!.next); if (n!.t === 'choice') q.push(...n!.options.map((o) => o.next)); if (n!.t === 'if') q.push(n!.yes, n!.no); if (n!.t === 'checkpoint') for (const s of n!.setup) expect(m.nodes[s]).toBeTruthy(); }
      expect(seen.has('end')).toBe(true); expect([...Object.keys(m.nodes)].filter((k) => !seen.has(k))).toEqual([]);
    }
  });
  it('Lost Manifest: quiet route, checkpoint, failure, retry, completion', async () => {
    const s = await makeSim(6, false), b = new Bot(s); unlock(s, 'first-shift'); s.missions.start(def('lost-manifest')); b.until(() => s.missions.nodeId === 'go', 20);
    warp(s, 218, -188); b.until(() => !!s.missions.choice, 3); expect(s.fighters.group('guards').length).toBe(4); s.missions.choose(0);
    s.player.godMode = true; use(s, b, 0.1); pick(s, b); expect(s.missions.nodeId).toBe('photos');
    for (const it of (def('lost-manifest').nodes.photos as { items: { at: { x: number; z: number } }[] }).items) { expect(s.world.nav.path(222, -164, it.at.x, it.at.z), 'photo spot reachable').not.toBeNull(); warp(s, it.at.x, it.at.z); expect(dist2(s.player.pos.x, s.player.pos.z, it.at.x, it.at.z)).toBeLessThan(2.2); b.wait(0.05); b.hold(1.6); }
    expect(s.missions.hasCheckpoint).toBe(true); expect(s.missions.nodeId).toBe('leave');
    s.missions.fail('test'); expect(s.missions.active).toBeNull(); expect(s.fighters.group('guards').length).toBe(4); s.missions.retry(); expect(s.missions.active?.id).toBe('lost-manifest'); expect(s.missions.nodeId).toBe('leave'); expect(s.fighters.group('guards').length).toBe(4);
    s.police.reset(); warp(s, 172, -240); b.until(() => s.missions.nodeId === 'back', 5); if (s.missions.nodeId !== 'back') { s.police.reset(); b.wait(2); }
    warp(s, -22, -311.5); expect(b.until(() => !!s.missions.completed['lost-manifest'], 20)).toBe(true); expect(s.fighters.group('guards').length).toBe(0);
  });
  it('Lost Manifest: the front-door story lets you walk past guards', async () => {
    const s = await makeSim(6, false), b = new Bot(s); unlock(s, 'first-shift'); s.missions.start(def('lost-manifest')); b.until(() => s.missions.nodeId === 'go', 20); warp(s, 218, -188); b.until(() => !!s.missions.choice, 3); s.missions.choose(1); use(s, b, 0.9);
    expect(s.missions.nodeId).toBe('photos'); warp(s, 236, -160); b.wait(4); expect(s.missions.flags.has('detected')).toBe(false);
  });
  it('Hot Cargo: van is stopped by pressure, driven home, and destroying it fails the mission', async () => {
    const s = await makeSim(7, false), b = new Bot(s); s.player.godMode = true; unlock(s, 'first-shift', 'lost-manifest'); s.missions.start(def('hot-cargo')); b.until(() => s.missions.nodeId === 'ask', 20);
    warp(s, -112, -157.5); b.wait(0.05); b.hold(1); warp(s, 96.4, -112); b.wait(0.05); b.hold(1); b.until(() => s.missions.nodeId === 'chase', 20);
    s.missions.fail('test'); s.missions.retry(); expect(s.missions.nodeId).toBe('chase'); expect(s.player.inv.armor).toBe(0); s.missions.fail('test'); s.missions.retry(); expect(s.player.inv.armor).toBe(50); expect(s.player.inv.medkits).toBeGreaterThan(0); expect(dist2(s.courierBike!.pos.x, s.courierBike!.pos.z, s.player.pos.x, s.player.pos.z)).toBeLessThan(60); b.wait(0.5);
    const van = s.missions.car('van')!; const x0 = van.pos.x, z0 = van.pos.z; b.wait(8); expect(dist2(van.pos.x, van.pos.z, x0, z0)).toBeGreaterThan(30);
    van.driver = 'none'; van.ctl.throttle = 0; van.ctl.hand = true; b.wait(4); expect(s.missions.nodeId).toBe('take'); const p = van.toWorld(-1.8, 0, 1.2); warp(s, p.x, p.z); s.player.sit(van); b.wait(0.1); expect(s.missions.nodeId).toBe('drive'); expect(s.missions.car('r1')).toBeTruthy();
    van.health = 10; b.wait(0.1); expect(s.missions.failed?.reason).toMatch(/cargo/i); s.missions.retry(); const v2 = s.missions.car('van')!; expect(v2.health).toBeGreaterThan(40); expect(s.player.vehicle).toBe(v2);
    v2.teleport(303, -331, 1.57); b.wait(1.2); expect(b.until(() => !!s.missions.completed['hot-cargo'], 25)).toBe(true); expect(s.missions.car('r1')).toBeNull();
  });
  it('Signal at the Breakwater: upload, waves, forced Tier 3, home, rain', async () => {
    const s = await makeSim(8, false), b = new Bot(s); s.player.godMode = true; unlock(s, 'first-shift', 'lost-manifest', 'hot-cargo'); s.missions.start(def('signal-breakwater')); b.until(() => s.missions.nodeId === 'go', 20);
    warp(s, 352, -284); b.until(() => !!s.missions.choice, 3); s.missions.choose(0); use(s, b, 0.1); pick(s, b); warp(s, 368, -314.5); b.until(() => s.missions.nodeId === 'upload', 3); use(s, b, 1.8); expect(s.missions.nodeId).toBe('hold');
    b.until(() => s.missions.nodeId === 'evade', 70); expect(s.police.tier).toBe(3); for (const c of ['escape-bike', 'escape-car']) expect(s.missions.car(c)?.removed, c).toBe(false); s.fighters.removeGroup('waves'); s.fighters.removeGroup('port'); s.police.reset(); b.until(() => s.missions.nodeId === 'home', 4); warp(s, -186, -243);
    expect(b.until(() => !!s.missions.completed['signal-breakwater'], 25)).toBe(true); expect(s.rainTarget).toBe(1);
  });
  it('abandoning restores free roam, and replays never pay twice', async () => {
    const s = await makeSim(9, false), b = new Bot(s); unlock(s, 'first-shift'); const before = s.vehicles.length; s.missions.start(def('lost-manifest')); b.until(() => s.missions.nodeId === 'go', 20); warp(s, 218, -188); b.until(() => !!s.missions.choice, 3); s.missions.abandon();
    expect(s.missions.active).toBeNull(); expect(s.fighters.list.length).toBe(0); expect(s.vehicles.length).toBe(before); const cash = s.money; s.missions.start({ ...def('first-shift'), start: 'done' }, true); b.until(() => !s.missions.active, 20); expect(s.money).toBe(cash);
  });
});
