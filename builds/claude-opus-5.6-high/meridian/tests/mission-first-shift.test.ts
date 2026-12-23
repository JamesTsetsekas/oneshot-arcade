import { expect, it } from 'vitest';
import { Bot, makeSim } from './bot';

it('First Shift can be finished with nothing but player input', async () => {
  const s = await makeSim(5), b = new Bot(s), phases: string[] = []; let saved = '';
  s.events.on('mission', (e) => phases.push(e.phase)); s.events.on('save', (e) => { saved = e.reason; });
  expect(b.walk({ x: -184.8, z: -236.6 }, 0.9, 20)).toBe(true); b.hold(0.2);
  expect(s.missions.active?.id).toBe('first-shift');
  b.until(() => s.missions.node?.t === 'enter', 15); b.walk({ x: -185, z: -248 }, 0.8, 20);
  expect(b.mount()).toBe(true);
  expect(b.drive({ x: -61.6, z: -128 }, 6, 13, 120)).toBe(true); b.wait(0.6); b.exit();
  expect(s.missions.nodeId).toBe('pick');
  b.walk({ x: -51.2, z: -137.2 }, 0.7, 30); b.hold(1.2);
  expect(s.missions.hasCheckpoint).toBe(true);
  const v = s.courierBike!; b.walk({ x: v.pos.x + 1, z: v.pos.z }, 1.4, 30); expect(b.mount()).toBe(true);
  expect(b.drive({ x: -395.7, z: 338 }, 5, 14, 200)).toBe(true); b.wait(0.6); b.exit();
  b.walk({ x: -352, z: 336 }, 1.6, 50); b.hold(1.2);
  expect(b.until(() => !!s.missions.completed['first-shift'], 20)).toBe(true);
  expect(phases).toEqual(['start', 'checkpoint', 'complete']);
  expect(s.money).toBeGreaterThan(300); expect(s.trustLevel).toBe(1); expect(saved).toContain('First Shift');
  const money = s.money; b.wait(3); expect(s.money).toBe(money);
  expect(s.police.tier).toBe(0);
});
