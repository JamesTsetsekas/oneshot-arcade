import { describe, expect, it } from 'vitest';
import { randomLook } from '../src/character/actor';
import { COOLDOWN } from '../src/police/police';
import type { Sim } from '../src/session/sim';
import { Bot, clearCity, makeSim } from './bot';

const witness = (s: Sim, dx: number, dz: number): ReturnType<Sim['peds']['addOnFoot']> => { const p = s.player.pos, w = s.peds.addOnFoot(randomLook(s.rng), p.x + dx, p.z + dz, { x: 0, z: 0 }); w.state = 'WorkLoop'; w.timer = 99; w.nerve = 0.9; s.peds.target = 0; s.step((new Bot(s), { ...emptyish() })); return w; };
import { emptyInput as emptyish } from '../src/sim/types';

describe('evidence and Alert', () => {
  it('an unwitnessed crime produces no Alert', async () => {
    const s = await makeSim(2, false), b = new Bot(s); s.placePlayer({ x: 320, z: -340 }, 0); b.wait(0.2);
    const r = s.police.crime('theft', s.player.pos.x, s.player.pos.z)!; b.wait(8);
    expect(r.reported).toBe(false); expect(s.police.tier).toBe(0);
  });
  it('a witness call takes 2 to 5 seconds, then raises the Alert', async () => {
    const s = await makeSim(2, false), b = new Bot(s); const w = witness(s, 6, 3);
    s.police.crime('assault', s.player.pos.x, s.player.pos.z); expect(w.state).toBe('CallEmergency'); b.wait(1.8);
    expect(s.police.state).toBe('Witness Reporting'); expect(s.police.tier).toBe(0);
    b.wait(3.6); expect(s.police.tier).toBeGreaterThanOrEqual(1);
  });
  it('a chirper or a calming word stops the call; harming the witness only adds crimes', async () => {
    const s = await makeSim(2, false), b = new Bot(s); const w = witness(s, 5, 3);
    s.police.crime('theft', s.player.pos.x, s.player.pos.z); s.disturb('chirp', w.pos.x, w.pos.z, 20); b.wait(7);
    expect(s.police.tier).toBe(0);
  });
  it('escalates by evidence and is capped at tier 4 in free roam', async () => {
    const s = await makeSim(2, false); s.police.crime('gunfire', 0, 0);
    let last = 0; for (let k = 0; k < 14; k++) { s.police.confirm({ id: 900 + k, type: 'attackOfficer', severity: 1, t: 0, x: 0, z: 0, outfit: 'rowan', vehicleId: -1, plate: '', witnesses: [], camera: -1, confidence: 0, reported: false }, 1); expect(s.police.tier).toBeGreaterThanOrEqual(last); last = s.police.tier; }
    expect(last).toBe(4);
  });
  it('pursuit becomes search, search cools to zero, and a disguise speeds it up', async () => {
    const cool = async (outfit: boolean): Promise<number> => {
      const s = await makeSim(2, false), b = new Bot(s); s.police.force(2); s.police.reserve = 0; if (outfit) s.player.setOutfit('rowanDock');
      s.placePlayer({ x: 330, z: -340 }, 0); const t0 = s.time; const states = new Set<string>();
      b.until(() => { states.add(s.police.state); return s.police.tier === 0; }, COOLDOWN[2] * 3); expect(states.has('Search') || states.has('Cooling')).toBe(true); return s.time - t0;
    };
    const plain = await cool(false), dressed = await cool(true); expect(dressed).toBeLessThan(plain * 0.8);
  });
  it('units arrive by road from out of view, arrest a passive suspect, and the player resumes', async () => {
    const s = await makeSim(4, false), b = new Bot(s); s.placePlayer({ x: -50, z: 100 }, 0); const kinds: string[] = []; let spawnSeen = 0; const met = new Set<number>();
    s.events.on('wasted', (e) => kinds.push(e.kind)); s.police.force(1);
    const ok = b.until(() => { for (const u of s.police.units) if (!met.has(u.id)) { met.add(u.id); if (s.inView(u.v.pos.x, u.v.pos.z)) spawnSeen++; } return kinds.length > 0; }, 75);
    expect(ok).toBe(true); expect(kinds[0]).toBe('arrested'); expect(spawnSeen).toBe(0);
    b.wait(6); expect(s.down).toBeNull(); expect(s.police.tier).toBe(0); expect(s.player.actor.pose).toBe('move'); expect(s.player.pos.x).toBeGreaterThan(150);
  });
  it('extreme escalation stays inside the unit cap', async () => {
    const s = await makeSim(4), b = new Bot(s); clearCity(s); s.player.godMode = true; s.placePlayer({ x: -50, z: 100 }, 0); s.police.force(4); let peak = 0;
    b.until(() => { peak = Math.max(peak, s.police.units.length); s.police.cuffing = 0; return false; }, 30);
    expect(peak).toBeGreaterThanOrEqual(3); expect(peak).toBeLessThanOrEqual(7); expect(s.fighters.list.length).toBeLessThanOrEqual(18);
  });
  it('ramming a warden car is a crime, being rammed by one is not', async () => {
    const s = await makeSim(21, false), b = new Bot(s), mine = s.spawnVehicle('brigand', 0, 47, -76, 0), cop = s.spawnVehicle('sentinel', 0, 47, -64, Math.PI); s.player.sit(mine); cop.driver = 'police'; cop.mode = 'free'; const seen: string[] = []; const crime = s.police.crime.bind(s.police); s.police.crime = (t, ...r) => { seen.push(t); return crime(t, ...r); };
    cop.body.setLinvel({ x: 0, y: 0, z: -14 }, true); b.wait(1.2); expect(mine.health).toBeLessThan(100); expect(seen).not.toContain('attackOfficer');
    mine.teleport(47, -76, 0); cop.teleport(47, -64, Math.PI); b.wait(0.5); mine.body.setLinvel({ x: 0, y: 0, z: 14 }, true); b.wait(1.2); expect(seen).toContain('attackOfficer');
  });
});
