import { expect, it } from 'vitest';
import type { Command } from '../src/protocol/types';
import { Room } from '../src/sim/room';
import { makeConfig } from '../src/sim/setup';
import { TUTORIAL_STEPS } from '../src/sim/tutorial';

const cfg = () => makeConfig({ mode: 'tutorial', seed: 1, hero: 'suri', allies: 0, enemies: 1 });
it('can be finished with ordinary commands, teaching every step in order', () => {
  const room = new Room(cfg()), w = room.world, u = w.heroes[0]; let seq = 1; const send = (cmd: Command) => room.receive(0, { seq: seq++, cmd }); const seen: string[] = []; let when = 0;
  while (!w.over && w.time < 600) {
    room.step(); if (w.tick % 8) continue; const t = room.snapshot(0).tutorial!; if (seen[seen.length - 1] !== t.id) { seen.push(t.id); when = w.time; } expect(w.time - when, `stuck on ${t.id}`).toBeLessThan(150); const m = t.marker; const near = w.units.filter((q) => q.alive && q.team === 1 && q.kind !== 'structure').sort((a, b) => Math.hypot(a.x - u.x, a.z - u.z) - Math.hypot(b.x - u.x, b.z - u.z))[0];
    if (!u.alive) continue;
    if (t.id === 'move' && m) send({ c: 'move', x: m.x, z: m.z }); else if (t.id === 'attack' && near) send({ c: 'attack', id: near.id }); else if (t.id === 'learn') send({ c: 'rank', slot: 'Q' }); else if (t.id === 'cast' && near) send({ c: 'cast', slot: 'Q', x: near.x, z: near.z });
    else if (t.id === 'lasthit') { const l = w.units.find((q) => q.alive && q.kind === 'minion' && q.team === 1 && q.hp < 70 && Math.hypot(q.x - u.x, q.z - u.z) < 12); if (l) send({ c: 'attack', id: l.id }); } else if (t.id === 'recall') { if (u.hero!.recall < 0) send({ c: 'recall' }); } else if (t.id === 'shop') send({ c: 'buy', id: 'road_knife' }); else if (t.id === 'ward') { send({ c: 'move', x: -6, z: -26 }); if (m) send({ c: 'ward', x: m.x, z: m.z }); }
    else if (['tower', 'objective', 'victory'].includes(t.id)) { const s = m && w.units.filter((q) => q.alive && q.team !== 0).sort((a, b) => Math.hypot(a.x - m.x, a.z - m.z) - Math.hypot(b.x - m.x, b.z - m.z))[0]; if (s) send({ c: 'attack', id: s.id }); }
  }
  expect(w.over?.winner).toBe(0); expect(seen).toEqual(['move', 'attack', 'learn', 'cast', 'lasthit', 'recall', 'shop', 'ward', 'tower', 'objective', 'victory']); expect(seen.length).toBe(TUTORIAL_STEPS); expect(w.time).toBeLessThan(480);
});
it('every step can be skipped without breaking the lesson', () => { const room = new Room(cfg()); let seq = 1; for (let i = 0; i < TUTORIAL_STEPS + 3; i++) { room.receive(0, { seq: seq++, cmd: { c: 'tutorialSkip' } }); for (let k = 0; k < 40; k++) room.step(); } expect(room.snapshot(0).tutorial!.id).toBe('victory'); });
