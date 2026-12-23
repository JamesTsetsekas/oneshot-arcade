import { RULESET_VERSION } from '../src/content/constants';
import type { HeroId, Slot, TalentId } from '../src/content/heroes';
import type { MatchConfig, SeatConfig } from '../src/protocol/types';
import { World } from '../src/sim/world';
import type { Unit } from '../src/sim/unit';

export const seat = (hero: HeroId, team: 0 | 1, talents: [TalentId, TalentId] = ['fold', 'mend']): SeatConfig => ({ name: `${hero}${team}`, hero, team, talents, bot: null, route: 'upper' });
export function config(a: HeroId[], b: HeroId[], o: Partial<MatchConfig> = {}): MatchConfig { return { mode: 'practice', seed: 5, ruleset: RULESET_VERSION, seats: [...a.map((h) => seat(h, 0)), ...b.map((h) => seat(h, 1))], ...o }; }
/** Quiet laboratory: no waves, camps, objectives or passive gold unless asked for. Heroes start in open lane ground. */
export function lab(a: HeroId[], b: HeroId[], level = 6): World {
  const w = new World(config(a, b)); w.flags = { waves: false, camps: false, objectives: false, passiveGold: false };
  for (const u of w.heroes) { u.hero!.autoAttack = false; while (u.hero!.level < level) w.giveXp(u, 200); w.refresh(u); u.hp = u.maxHp; u.res = u.stats.res; }
  w.heroes.forEach((u, i) => put(w, u, -6 + (u.team ? 5 : 0), -38 + (i % 3) * 0.1)); run(w, 0.2); return w;
}
export const put = (w: World, u: Unit, x: number, z: number) => { w.teleport(u, x, z); u.px = u.x; u.pz = u.z; };
export const run = (w: World, s: number, f?: () => void) => { const n = Math.round(s * 30); for (let i = 0; i < n; i++) { w.step(); f?.(); } };
export const rank = (u: Unit, s: Slot, r = 1) => { u.hero!.ranks[s] = r; };
export const cast = (w: World, u: Unit, s: Slot, x: number, z: number, id = 0) => { if (!u.hero!.ranks[s]) rank(u, s); return w.command(u, { c: 'cast', slot: s, x, z, id }); };
export const close = (a: number, b: number, tol = 0.01) => Math.abs(a - b) <= tol * Math.max(1, Math.abs(b));
