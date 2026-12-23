import { RULESET_VERSION } from '../content/constants';
import { HERO_IDS, HEROES, type HeroId, type TalentId } from '../content/heroes';
import type { BotLevel, MatchConfig, MatchMode, Route, SeatConfig } from '../protocol/types';
import { Rng } from './rng';

const NAMES = ['Pell', 'Orsa', 'Tamsin', 'Dray', 'Lio', 'Marrow', 'Wick', 'Halden', 'Isolde', 'Corvin', 'Bram', 'Sable'];
export const BOT_TALENTS: Record<HeroId, [TalentId, TalentId]> = { brannoch: ['fold', 'brace'], suri: ['fold', 'mend'], oru: ['mend', 'dampen'], kesh: ['cull', 'fold'], ilyra: ['fold', 'brace'], vey: ['cull', 'dampen'] };
const JUNGLE: HeroId[] = ['kesh', 'vey', 'brannoch'];

/** Fill one team around an optional human pick, covering both lanes and the jungle without duplicates. */
export function draftTeam(rng: Rng, human?: { hero: HeroId; route: Route }): { hero: HeroId; route: Route }[] {
  const out = human ? [human] : []; const free = () => HERO_IDS.filter((h) => !out.some((o) => o.hero === h));
  for (const route of ['jungle', 'upper', 'lower'] as Route[]) {
    if (out.length >= 3) break; if (out.some((o) => o.route === route)) continue;
    const pool = free(), pref = route === 'jungle' ? pool.filter((h) => JUNGLE.includes(h)) : pool.filter((h) => HEROES[h].defaultRoute === route), any = pool.filter((h) => (route === 'jungle') === JUNGLE.includes(h));
    out.push({ hero: rng.pick(rng.chance(0.6) && pref.length ? pref : any.length ? any : pool), route });
  }
  return out;
}
export function makeConfig(o: { mode?: MatchMode; seed: number; hero?: HeroId; route?: Route; talents?: [TalentId, TalentId]; name?: string; bot?: BotLevel; allyBot?: BotLevel; enemies?: number; allies?: number }): MatchConfig {
  const rng = new Rng(o.seed), names = [...NAMES].sort(() => rng.next() - 0.5); const seats: SeatConfig[] = []; const bot = o.bot ?? 'steady';
  const mine = draftTeam(rng, o.hero ? { hero: o.hero, route: o.route ?? HEROES[o.hero].defaultRoute } : undefined).slice(0, 1 + (o.allies ?? 2)), foe = draftTeam(rng).slice(0, o.enemies ?? 3);
  mine.forEach((p, i) => seats.push({ name: i === 0 && o.hero ? (o.name ?? 'You') : names.pop()!, hero: p.hero, route: p.route, team: 0, talents: i === 0 && o.talents ? o.talents : BOT_TALENTS[p.hero], bot: i === 0 && o.hero ? null : (o.allyBot ?? bot) }));
  foe.forEach((p) => seats.push({ name: names.pop()!, hero: p.hero, route: p.route, team: 1, talents: BOT_TALENTS[p.hero], bot }));
  return { mode: o.mode ?? 'unranked', seed: o.seed, seats, ruleset: RULESET_VERSION };
}
