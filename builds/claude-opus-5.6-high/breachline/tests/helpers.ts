import { DEFAULT_LOADOUTS, type Loadout } from '../src/shared/content/loadout';
import { TEAM_CLASH, type MatchRules } from '../src/shared/content/rules';
import { MatchSim, PHASE, type SimPlayer } from '../src/shared/sim/match';
import { NavGrid } from '../src/shared/sim/nav';
import { World } from '../src/shared/sim/world';
import { prims } from '../src/shared/content/map';
import { BTN, emptyCmd, type InputCmd } from '../src/shared/sim/player';
import { pitchTo, yawTo } from '../src/shared/math';
import { chestY } from '../src/shared/sim/hitbox';

export const sharedNav = new NavGrid(new World(prims));
export const { FIRE, ADS } = BTN;
export function lab(rules: Partial<MatchRules> = {}, a: Loadout = DEFAULT_LOADOUTS[0]!, b: Loadout = DEFAULT_LOADOUTS[0]!) {
  const sim = new MatchSim({ ...TEAM_CLASH, warmup: 0, bots: false, ...rules }, 7, sharedNav);
  const p = sim.addPlayer('A', 0, a), q = sim.addPlayer('B', 1, b);
  run(sim, 3); // leave warmup, spawn
  while (!p.alive || !q.alive) sim.step();
  if (sim.phase !== PHASE.LIVE) throw new Error('not live');
  return { sim, p, q };
}
let seq = 1;
export function cmd(o: Partial<InputCmd> = {}): InputCmd { return { ...emptyCmd(), ...o, seq: seq++ }; }
export function run(sim: MatchSim, ticks: number, f?: (i: number) => void) { for (let i = 0; i < ticks; i++) { f?.(i); sim.step(); } }
export function place(p: SimPlayer, x: number, y: number, z: number, yaw = 0) { p.s.x = x; p.s.y = y; p.s.z = z; p.s.yaw = yaw; p.s.vx = p.s.vy = p.s.vz = 0; p.protectUntil = 0; p.s.prev = 0; p.s.ws = 0; p.s.wt = 0; }
export function aimAt(p: SimPlayer, q: SimPlayer) { const ey = p.s.y + 1.68; return { yaw: yawTo(q.s.x - p.s.x, q.s.z - p.s.z), pitch: pitchTo(q.s.x - p.s.x, q.s.y + chestY(0) - ey, q.s.z - p.s.z) }; }
/** Flat, empty strip of the west yard used as a firing lane. */
export const LANE = { x: -53.5, z0: -40, z1: 20 };
