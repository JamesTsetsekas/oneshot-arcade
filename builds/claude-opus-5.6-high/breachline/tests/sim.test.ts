import { describe, expect, it } from 'vitest';
import { prims, spawns } from '../src/shared/content/map';
import { DEFAULT_LOADOUTS, type Loadout, type SupportId } from '../src/shared/content/loadout';
import { DT, MOVE, SPAWN } from '../src/shared/content/rules';
import { WEAPON_IDS, WEAPONS, type WeaponId } from '../src/shared/content/weapons';
import { Rng, yawTo } from '../src/shared/math';
import { PHASE } from '../src/shared/sim/match';
import { BTN, copyState, makeKit, PlayerState, resetForSpawn, stepPlayer, WS } from '../src/shared/sim/player';
import { chooseSpawn } from '../src/shared/sim/spawn';
import { World } from '../src/shared/sim/world';
import { aimAt, cmd, lab, LANE, place, run, sharedNav } from './helpers';

const world = new World(prims), kit = makeKit(DEFAULT_LOADOUTS[0]!);
const spawnAt = (x: number, y: number, z: number, yaw = 0) => { const p = new PlayerState(); resetForSpawn(p, kit, x, y, z, yaw); p.ws = 0; p.wt = 0; return p; };
const drive = (p: PlayerState, sec: number, o: Parameters<typeof cmd>[0], k = kit) => { for (let i = 0; i < sec * 60; i++) stepPlayer(p, cmd({ yaw: p.yaw, ...o }), k, world); };

describe('movement', () => {
  it('walks, sprints and crouches at the tuned speeds', () => {
    const m = WEAPONS.jackal.moveMul; const speed = (b: number) => { const p = spawnAt(LANE.x, 0, -20); drive(p, 1, { mz: 1, buttons: b }); return Math.hypot(p.vx, p.vz); };
    expect(speed(0)).toBeCloseTo(MOVE.stand * m, 1); expect(speed(BTN.SPRINT)).toBeCloseTo(MOVE.sprint * 1.06 * m, 1); expect(speed(BTN.CROUCH)).toBeCloseTo(MOVE.crouch * m, 1); expect(speed(BTN.ADS)).toBeCloseTo(MOVE.stand * m * kit.weapons[0].adsMove, 1);
  });
  it('jumps to a 0.85 m apex and lands', () => { const p = spawnAt(LANE.x, 0, 0); let top = 0; for (let i = 0; i < 80; i++) { stepPlayer(p, cmd({ buttons: i === 0 ? BTN.JUMP : 0 }), kit, world); top = Math.max(top, p.y); } expect(top).toBeGreaterThan(0.78); expect(top).toBeLessThan(0.88); expect(p.grounded).toBe(1); expect(p.y).toBe(0); });
  it('gains no speed from bunny hopping', () => { const p = spawnAt(LANE.x, 0, -30); let v = 0; for (let i = 0; i < 260; i++) { stepPlayer(p, cmd({ mz: 1, mx: i % 40 < 20 ? 1 : -1, buttons: BTN.SPRINT | (i % 2 ? BTN.JUMP : 0) }), kit, world); v = Math.max(v, Math.hypot(p.vx, p.vz)); } expect(v).toBeLessThanOrEqual(MOVE.sprint * 1.06 + 0.01); });
  it('mantles a waist-high barrier', () => { const b = prims.find((p) => !p.vis && Math.abs(p.y1 - 1.05) < 0.01 && Math.abs(p.x + 14.6) < 0.1)!; const p = spawnAt(b.x - 1.0, 0, b.z, Math.PI / 2); let did = false; for (let i = 0; i < 60; i++) { stepPlayer(p, cmd({ yaw: Math.PI / 2, mz: 1, buttons: i === 20 ? BTN.JUMP : 0 }), kit, world); did ||= p.mantle >= 0; } expect(did).toBe(true); expect(p.x).toBeGreaterThan(b.x - 0.4); });
  it('climbs the tunnel stairs without losing the ground', () => { const p = spawnAt(-18, -3.2, -11, -Math.PI / 2); let air = 0; for (let i = 0; i < 170; i++) { stepPlayer(p, cmd({ yaw: -Math.PI / 2, mz: 1 }), kit, world); if (!p.grounded) air++; } expect(p.y).toBeCloseTo(0, 1); expect(air).toBe(0); });
  it('never ends a tick inside geometry or out of bounds (fuzz)', () => {
    const r = new Rng(5);
    for (let n = 0; n < 40; n++) {
      const node = r.int(sharedNav.count); if (!sharedNav.comp[node]) continue; const p = spawnAt(sharedNav.x[node]!, sharedNav.y[node]!, sharedNav.z[node]!, r.range(-3, 3)); let yaw = p.yaw;
      for (let i = 0; i < 400; i++) { if (r.chance(0.03)) yaw = r.range(-3, 3); stepPlayer(p, cmd({ yaw, mz: 1, mx: r.range(-1, 1), buttons: BTN.SPRINT | (r.chance(0.1) ? BTN.JUMP : 0) }), kit, world); if (p.mantle < 0) expect(world.blocked(p.x, p.z, p.y + MOVE.step + 0.02, p.y + 1.2, MOVE.radius - 0.03), `${p.x},${p.y},${p.z}`).toBe(false); expect(Math.abs(p.x)).toBeLessThan(57.5); expect(Math.abs(p.z)).toBeLessThan(47.6); expect(p.y).toBeGreaterThan(-3.3); }
    }
  });
});

describe('weapons', () => {
  const lo = (id: WeaponId): Loadout => ({ ...DEFAULT_LOADOUTS[0]!, attachments: [], ...(WEAPONS[id].slot ? { sidearm: id } : { primary: id }) });
  it.each(WEAPON_IDS)('%s fires at its rate, spends ammo and climbs', (id) => {
    const k = makeKit(lo(id)), w = k.weapons[WEAPONS[id].slot], p = spawnAt(LANE.x, 0, 0); resetForSpawn(p, k, LANE.x, 0, 0, 0); p.ws = 0; p.slot = w.slot;
    let shots = 0, up = 0; const before = p.slot ? p.ammo1 : p.ammo0;
    for (let i = 0; i < 60; i++) { stepPlayer(p, cmd({ slot: w.slot, buttons: BTN.ADS | (w.mode === 'auto' || i % 2 ? BTN.FIRE : 0) }), k, world, { onShot: () => shots++ }); up = Math.min(up, p.recP); }
    const expected = Math.min(before, w.rpm / 60); expect(Math.abs(shots - expected)).toBeLessThanOrEqual(1.5); expect((p.slot ? p.ammo1 : p.ammo0)).toBe(before - shots); expect(up).toBeLessThan(0);
  });
  it('reload is staged, conserves ammo, and keeps the magazine when interrupted late', () => {
    const p = spawnAt(LANE.x, 0, 0); p.ammo0 = 10; const total = p.ammo0 + p.res0, stages: number[] = [], sink = { onReload: (_: PlayerState, s: number) => stages.push(s) };
    stepPlayer(p, cmd({ buttons: BTN.RELOAD }), kit, world, sink); while (p.ws === WS.RELOAD) stepPlayer(p, cmd(), kit, world, sink);
    expect(stages).toEqual([0, 1, 2, 3]); expect(p.ammo0).toBe(31); expect(p.ammo0 + p.res0).toBe(total);
    const early = spawnAt(LANE.x, 0, 0); early.ammo0 = 5; stepPlayer(early, cmd({ buttons: BTN.RELOAD }), kit, world); drive(early, 0.3, {}); drive(early, 0.1, { slot: 1 }); expect(early.ammo0).toBe(5);
    const late = spawnAt(LANE.x, 0, 0); late.ammo0 = 5; stepPlayer(late, cmd({ buttons: BTN.RELOAD }), kit, world); drive(late, 1.4, {}); drive(late, 0.1, { slot: 1 }); expect(late.ammo0).toBe(31);
  });
  it('empty reload is slower than tactical for magazine weapons', () => { for (const id of WEAPON_IDS) if (!WEAPONS[id].shellReload) expect(WEAPONS[id].reloadEmpty).toBeGreaterThan(WEAPONS[id].reloadTac); });
  it('cannot fire during sprint until the sprint-to-fire delay passes', () => { const p = spawnAt(LANE.x, 0, -20); drive(p, 0.6, { mz: 1, buttons: BTN.SPRINT }); let t = 0, fired = false; while (!fired && t < 60) { stepPlayer(p, cmd({ mz: 1, buttons: BTN.SPRINT | BTN.FIRE }), kit, world, { onShot: () => { fired = true; } }); t++; } expect(t * DT).toBeGreaterThanOrEqual(WEAPONS.jackal.sprintToFire - 0.02); expect(t * DT).toBeLessThan(0.4); });
  it.each(WEAPON_IDS)('%s kills an authoritative opponent', (id) => {
    const { sim, p, q } = lab({}, lo(id)); const w = p.kit.weapons[WEAPONS[id].slot]; place(p, LANE.x, 0, -20); place(q, LANE.x, 0, -20 + Math.min(12, w.rangeNear * 0.7)); p.s.slot = w.slot;
    run(sim, 400, (i) => { if (q.alive) p.queue.push(cmd({ ...aimAt(p, q), slot: w.slot, buttons: BTN.ADS | (i > 30 && (w.mode === 'auto' || i % 2) ? BTN.FIRE : 0) })); }); expect(p.kills).toBeGreaterThanOrEqual(1); expect(sim.score[0]).toBe(p.kills); expect(p.weapons.get(id)!.kills).toBe(p.kills);
  });
});

describe('match rules', () => {
  it('ignores friendly fire and spawn-protected targets', () => {
    const { sim, p, q } = lab(); const mate = sim.addPlayer('M', 0, DEFAULT_LOADOUTS[0]!); run(sim, 80); const at = { x: 0, y: 0, z: 0 };
    sim.damage(mate, p, 60, 'jackal', 1, 0, at); expect(mate.health).toBe(100); q.protectUntil = sim.time + 1; sim.damage(q, p, 60, 'jackal', 1, 0, at); expect(q.health).toBe(100); q.protectUntil = 0; sim.damage(q, p, 60, 'jackal', 1, 0, at); expect(q.health).toBe(40);
  });
  it('regenerates after five seconds at 22 HP/s', () => { const { sim, p, q } = lab({}, DEFAULT_LOADOUTS[0]!, DEFAULT_LOADOUTS[3]!); place(q, 52, 0, 0); sim.damage(q, p, 60, 'jackal', 1, 0, { x: 0, y: 0, z: 0 }); run(sim, 294); expect(q.health).toBe(40); run(sim, 66); expect(q.health).toBeGreaterThan(55); expect(q.health).toBeLessThan(65); });
  it('earns all three tiers in one life; support kills add score but no Momentum; death resets', () => {
    const { sim, p, q } = lab(); const at = { x: 0, y: 0, z: 0 }; const slay = (src: 'jackal' | 'mortar') => { q.protectUntil = 0; q.alive = true; q.health = 100; sim.damage(q, p, 200, src, 1, 0, at); };
    for (let i = 0; i < 3; i++) slay('jackal'); expect(p.ready).toEqual([true, false, false]); slay('mortar'); slay('mortar'); expect(p.momentum).toBe(3); expect(p.kills).toBe(5); expect(sim.score[0]).toBe(5); expect(p.ready[1]).toBe(false);
    for (let i = 0; i < 5; i++) slay('jackal'); expect(p.ready).toEqual([true, true, true]); expect(p.momentum).toBe(8); p.protectUntil = 0; sim.damage(p, q, 200, 'jackal', 1, 0, at); expect(p.momentum).toBe(0);
  });
  it('credits assists without adding team score', () => { const { sim, p, q } = lab(); const m = sim.addPlayer('M', 0, DEFAULT_LOADOUTS[0]!); run(sim, 80); const at = { x: 0, y: 0, z: 0 }; q.protectUntil = 0; sim.damage(q, m, 50, 'jackal', 1, 0, at); sim.damage(q, p, 60, 'jackal', 1, 0, at); expect(m.assists).toBe(1); expect(m.momentum).toBe(0.5); expect(sim.score[0]).toBe(1); });
  it('death recap equals the damage the victim actually took', () => {
    const { sim, p, q } = lab(); q.protectUntil = 0; sim.out.length = 0; const at = { x: 0, y: 0, z: 0 }; sim.damage(q, p, 28, 'jackal', 1, 0.5, at); sim.damage(q, p, 40.6, 'jackal', 0, 0.5, at); sim.damage(q, p, 40, 'jackal', 1, 0.5, at);
    const r = sim.out.map((o) => o.ev).find((e) => e.e === 'recap')!; if (r.e !== 'recap') throw new Error(); expect(r.hits.map((h) => h.zone)).toEqual([1, 0, 1]); expect(r.hits.reduce((a, h) => a + h.dmg, 0)).toBeCloseTo(100, -1); expect(sim.out.find((o) => o.ev.e === 'recap')!.to).toBe(q.id);
  });
  it('ends at the score limit, and a tie goes to sudden death (+5)', () => {
    const a = lab({ scoreLimit: 2 }); for (let i = 0; i < 2; i++) { a.q.alive = true; a.q.health = 100; a.q.protectUntil = 0; a.sim.damage(a.q, a.p, 200, 'jackal', 1, 0, { x: 0, y: 0, z: 0 }); } run(a.sim, 2); expect(a.sim.phase).toBe(PHASE.POST); expect(a.sim.winner).toBe(0);
    const b = lab({ timeLimit: 1 }); run(b.sim, 62); expect(b.sim.phase).toBe(PHASE.SUDDEN); b.sim.score[1] = 5; run(b.sim, 2); expect(b.sim.winner).toBe(1);
  });
  it('bullets pass thin partitions weakened and never pass structure', () => {
    const { sim, p, q } = lab(); const shoot = (px: number, pz: number, qx: number, qz: number) => { q.alive = true; q.health = 100; place(p, px, 0, pz); place(q, qx, 0, qz); let got = 0; run(sim, 24, (i) => { q.protectUntil = 0; q.health = 100; p.queue.push(cmd({ ...aimAt(p, q), buttons: BTN.ADS | (i > 15 ? BTN.FIRE : 0) })); }); for (const o of sim.out) if (o.ev.e === 'hit') got = Math.max(got, o.ev.dmg); sim.out.length = 0; return got; };
    const through = shoot(-30.4, 9, -30.4, 3.4); expect(through).toBeGreaterThan(5); expect(through).toBeLessThan(WEAPONS.jackal.dmgNear); expect(shoot(-46, -14, -41, -14)).toBe(0);
  });
});

describe('equipment and support', () => {
  const kitWith = (o: Partial<Loadout>): Loadout => ({ ...DEFAULT_LOADOUTS[0]!, ...o }); const kills = (sim: { out: { ev: { e: string } }[] }, k: string) => sim.out.filter((o) => o.ev.e === k).length;
  it('frag, adhesive and mine each kill; flash blinds; obscurant blocks sight; dart reveals movers', () => {
    for (const lethal of ['frag', 'sticky'] as const) { const { sim, p, q } = lab({}, kitWith({ lethal })); place(p, LANE.x, 0, -30); place(q, LANE.x, 0, lethal === 'frag' ? -9 : -18); run(sim, 260, (i) => { q.protectUntil = 0; if (q.deaths === 0) { q.s.vx = 0; p.queue.push(cmd({ yaw: 0, pitch: lethal === 'frag' ? 0.02 : -0.02, buttons: i > 2 && i < (lethal === 'frag' ? 80 : 6) ? BTN.LETHAL : 0 })); } }); expect(q.deaths, lethal).toBe(1); }
    { const { sim, p, q } = lab({}, kitWith({ lethal: 'mine' })); place(p, LANE.x, 0, -30); place(q, LANE.x, 0, -10, Math.PI); run(sim, 420, (i) => { q.protectUntil = 0; p.queue.push(cmd({ yaw: 0, pitch: 0.5, buttons: i > 2 && i < 6 ? BTN.LETHAL : 0 })); if (i > 90) q.queue.push(cmd({ yaw: Math.PI, mz: 1 })); }); expect(q.deaths).toBe(1); }
    { const { sim, p, q } = lab({}, kitWith({ tactical: 'flash' })); place(p, LANE.x, 0, -30); place(q, LANE.x, 0, -16, Math.PI); run(sim, 120, (i) => p.queue.push(cmd({ yaw: 0, buttons: i > 2 && i < 6 ? BTN.TACTICAL : 0 }))); expect(q.blindAmt).toBeGreaterThan(0.2); }
    { const { sim, p } = lab({}, kitWith({ tactical: 'smoke' })); place(p, LANE.x, 0, -34); run(sim, 200, (i) => p.queue.push(cmd({ yaw: 0, buttons: i > 2 && i < 6 ? BTN.TACTICAL : 0 }))); const c = sim.ents.find((e) => e.kind === 'cloud')!; expect(c).toBeTruthy(); expect(sim.smoked(c.x - 8, c.y, c.z, c.x + 8, c.y, c.z)).toBe(true); expect(sim.smoked(c.x - 8, c.y, c.z + 9, c.x + 8, c.y, c.z + 9)).toBe(false); }
    { const { sim, p, q } = lab({}, kitWith({ tactical: 'dart' })); place(p, LANE.x, 0, -34); place(q, LANE.x + 2, 0, -22); let marked = 0; run(sim, 200, (i) => { p.queue.push(cmd({ yaw: 0, pitch: 0.12, buttons: i > 2 && i < 6 ? BTN.TACTICAL : 0 })); q.queue.push(cmd({ mx: Math.floor(i / 20) % 2 ? 1 : -1 })); if (q.markUntil > sim.time) marked++; }); expect(marked).toBeGreaterThan(20); }
  });
  const deploy = (id: SupportId, tier: 0 | 1 | 2, f?: (l: ReturnType<typeof lab>) => void) => { const sup = [...DEFAULT_LOADOUTS[0]!.supports] as Loadout['supports']; sup[tier] = id; const l = lab({}, kitWith({ supports: sup })); place(l.p, LANE.x, 0, -30); place(l.q, LANE.x, 0, -8); f?.(l); l.p.ready[tier] = true; l.sim.out.length = 0; expect(l.sim.deploySupport(l.p, tier), id).toBe(true); return l; };
  it('recon pulses three times but Signal Filter only shows once', () => { const l = deploy('recon', 0); run(l.sim, 460); const pulses = l.sim.out.map((o) => o.ev).filter((e) => e.e === 'pulse'); expect(pulses.length).toBe(3); expect(pulses.map((e) => (e.e === 'pulse' ? e.pts.length : 0))).toEqual([2, 0, 0]); });
  it('drone marks and can be shot down for score and Momentum', () => { const l = deploy('drone', 1); let m = 0; run(l.sim, 400, () => { if (l.q.markUntil > l.sim.time) m++; }); expect(m).toBeGreaterThan(30); const d = l.sim.ents.find((e) => e.kind === 'drone')!; l.sim.hurtEntity(d, l.q, 200); expect(l.q.supportsDown).toBe(1); expect(l.q.momentum).toBe(1); run(l.sim, 2); expect(l.sim.ents.some((e) => e.kind === 'drone')).toBe(false); });
  it('mortar warns for two seconds then kills outdoors without adding Momentum', () => { const l = deploy('mortar', 1, ({ p, q }) => Object.assign(p.s, { yaw: 0, pitch: Math.atan2(1.68, q.s.z - p.s.z) })); run(l.sim, 110); expect(kills(l.sim, 'boom')).toBe(0); run(l.sim, 140, () => { l.q.protectUntil = 0; }); expect(kills(l.sim, 'boom')).toBe(2); expect(l.p.kills).toBe(1); expect(l.p.momentum).toBe(0); });
  it('interdiction flight needs open sky and cannot reach indoors', () => { const l = deploy('flight', 2, ({ p, q }) => Object.assign(p.s, { yaw: 0, pitch: Math.atan2(1.68, q.s.z - p.s.z) })); l.p.ready[2] = true; expect(l.sim.deploySupport(l.p, 2)).toBe(false); run(l.sim, 330, () => { l.q.protectUntil = 0; }); expect(kills(l.sim, 'boom')).toBeGreaterThan(12); expect(l.q.deaths).toBe(1);
    const m = lab(); place(m.p, -26, 0, 3); m.p.s.pitch = 0.6; expect(m.sim.aimSupport(m.p.s).ok).toBe(false); });
  it('ammo pod refills and uplink recharges equipment', () => { const l = deploy('ammopod', 0, ({ p }) => { p.s.res0 = 0; p.s.lethal = 0; }); run(l.sim, 10); expect(l.p.s.res0).toBeGreaterThan(30); expect(l.p.s.lethal).toBe(1); const u = deploy('uplink', 2, ({ p }) => { p.s.lethal = 0; }); run(u.sim, 10); expect(u.p.s.lethal).toBe(1); });
});

describe('spawn director', () => {
  it('10,000 respawns never pick a visible point while a safe one exists', () => {
    const r = new Rng(77), recent = new Float64Array(64).fill(-99); let bad = 0, forced = 0; const pick = () => { let n = r.int(sharedNav.count); while (!sharedNav.comp[n]) n = r.int(sharedNav.count); return { x: sharedNav.x[n]!, y: sharedNav.y[n]!, z: sharedNav.z[n]! }; };
    for (let i = 0; i < 10000; i++) {
      const enemies = Array.from({ length: 6 }, pick), c = chooseSpawn({ world, team: (i & 1) as 0 | 1, enemies, mates: [pick(), pick()], deaths: [], dangers: [], recent, now: i, rand: () => r.next() });
      const seen = enemies.some((e) => Math.hypot(e.x - c.point.x, e.z - c.point.z) + Math.abs(e.y - c.point.y) * 0.5 < SPAWN.unsafeDist && world.los(e.x, e.y + 1.6, e.z, c.point.x, c.point.y + 1.5, c.point.z)); if (seen && c.anySafe) bad++; if (seen) forced++;
    }
    expect(bad).toBe(0); expect(forced).toBeLessThan(200);
  });
  it('no spawn point has a cross-map sightline at standing height', () => { let worst = 0; for (const s of spawns) for (let a = 0; a < sharedNav.count; a += 5) { if (!sharedNav.comp[a] || sharedNav.x[a]! * s.x > 0) continue; if (world.los(s.x, s.y + 1.6, s.z, sharedNav.x[a]!, sharedNav.y[a]! + 1.6, sharedNav.z[a]!)) worst++; } expect(worst).toBe(0); });
});

describe('state copying', () => { it('is lossless', () => { const a = spawnAt(1, 2, 3); a.recP = 0.3; expect(copyState(a, new PlayerState())).toEqual(a); expect(yawTo(1, 0)).toBeCloseTo(Math.PI / 2); }); });

describe('team pings', () => {
  it('reach only the team, mark a visible enemy, and cannot be spammed', () => {
    const { sim, p, q } = lab(); place(p, LANE.x, 0, -30); place(q, LANE.x, 0, -15); const a = aimAt(p, q), got: { foe: boolean; to: number }[] = [];
    run(sim, 40, (i) => { p.queue.push(cmd({ ...a, buttons: i % 2 ? BTN.PING : 0 })); for (const o of sim.out) if (o.ev.e === 'ping') got.push({ foe: o.ev.foe, to: o.team }); sim.out.length = 0; }); expect(got).toEqual([{ foe: true, to: 0 }]);
  });
});
