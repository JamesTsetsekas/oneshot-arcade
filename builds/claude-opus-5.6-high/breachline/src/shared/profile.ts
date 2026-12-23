/** Guest profile: schema, migrations, unlock table, XP and idempotent match results. Pure functions; storage is injected. */
import { ATTACHMENT_IDS, WEAPON_IDS, WEAPONS, type WeaponId } from './content/weapons';
import { DEFAULT_LOADOUTS, EQUIP_IDS, PERK_IDS, SUPPORT_IDS, validateLoadout, type Loadout } from './content/loadout';
import type { MatchResult } from './net/protocol';

export const PROFILE_VERSION = 2;
export const MAX_LEVEL = 30;
export type FinishId = 'standard' | 'tideglass' | 'rustproof' | 'blackout';
export const FINISHES: Record<FinishId, { name: string; tint: readonly [number, number, number]; kills: number }> = { standard: { name: 'Standard issue', tint: [1, 1, 1], kills: 0 }, tideglass: { name: 'Tideglass', tint: [0.55, 0.92, 1.05], kills: 10 }, rustproof: { name: 'Rustproof', tint: [1.25, 0.72, 0.48], kills: 30 }, blackout: { name: 'Blackout', tint: [0.42, 0.43, 0.46], kills: 75 } };
export type ReticleId = 'ember' | 'mint' | 'ice' | 'gold';
export const RETICLES: Record<ReticleId, { name: string; color: string; kills: number }> = { ember: { name: 'Ember', color: '#ff5a2a', kills: 0 }, mint: { name: 'Mint', color: '#5bffb0', kills: 5 }, ice: { name: 'Ice', color: '#74e4ff', kills: 20 }, gold: { name: 'Gold', color: '#ffd04a', kills: 50 } };
/** What each account level adds. Everything not listed is available from level 1. */
export const UNLOCKS: Readonly<Record<number, string>> = { 2: 'mesa', 3: 'scope2x', 4: 'anchor', 5: 'trace', 6: 'warden', 7: 'rook', 8: 'compensator', 9: 'mine', 10: 'drone', 11: 'stablegrip', 12: 'cinder', 13: 'mantle', 14: 'extmag', 15: 'flight', 16: 'suppressor', 17: 'munitions', 18: 'sticky', 19: 'quickmag', 20: 'dart', 21: 'fixedstock', 22: 'scavenger', 23: 'lightbarrel' };
const LOCKED = new Map(Object.entries(UNLOCKS).map(([l, id]) => [id, Number(l)]));
const ALL_IDS: readonly string[] = [...WEAPON_IDS, ...ATTACHMENT_IDS, ...PERK_IDS, ...EQUIP_IDS, ...SUPPORT_IDS];
export const unlockLevel = (id: string) => LOCKED.get(id) ?? 1;
export const ownedAt = (level: number): ReadonlySet<string> => new Set(ALL_IDS.filter((id) => unlockLevel(id) <= level));

export const xpToNext = (level: number) => (level >= MAX_LEVEL ? Infinity : 900 + (level - 1) * 120);
export function levelFor(xp: number): { level: number; into: number; need: number } { let level = 1, left = Math.max(0, xp); while (level < MAX_LEVEL && left >= xpToNext(level)) { left -= xpToNext(level); level++; } return { level, into: left, need: level >= MAX_LEVEL ? 0 : xpToNext(level) }; }

export const STARTER_LOADOUTS: readonly Loadout[] = [
  { name: 'Assault', primary: 'jackal', sidearm: 'relay', attachments: ['reflex'], sideAttachments: [], perks: ['fleet', 'signal', 'patch'], lethal: 'frag', tactical: 'flash', supports: ['recon', 'mortar', 'uplink'] },
  { name: 'Runner', primary: 'kestrel', sidearm: 'relay', attachments: ['reflex', 'lightstock'], sideAttachments: [], perks: ['lightkit', 'signal', 'rapid'], lethal: 'frag', tactical: 'flash', supports: ['recon', 'mortar', 'uplink'] },
  { name: 'Entry', primary: 'breacher', sidearm: 'relay', attachments: [], sideAttachments: [], perks: ['fleet', 'signal', 'rapid'], lethal: 'frag', tactical: 'smoke', supports: ['ammopod', 'mortar', 'uplink'] },
  { name: 'Holdfast', primary: 'jackal', sidearm: 'relay', attachments: ['anglegrip', 'reflex'], sideAttachments: [], perks: ['lightkit', 'signal', 'patch'], lethal: 'frag', tactical: 'smoke', supports: ['ammopod', 'mortar', 'uplink'] },
  { name: 'Custom', primary: 'kestrel', sidearm: 'relay', attachments: ['anglegrip'], sideAttachments: [], perks: ['fleet', 'signal', 'patch'], lethal: 'frag', tactical: 'flash', supports: ['recon', 'mortar', 'uplink'] },
];
export type ChallengeId = 'ads' | 'equipment' | 'assists' | 'counter' | 'routes';
export const CHALLENGES: Record<ChallengeId, { name: string; text: string; goal: number; xp: number }> = {
  ads: { name: 'Steady hand', text: 'Eliminate 5 enemies while aiming down sights.', goal: 5, xp: 400 }, equipment: { name: 'Full kit', text: 'Damage enemies with equipment 3 times.', goal: 3, xp: 400 }, assists: { name: 'Second pair of eyes', text: 'Earn 5 assists.', goal: 5, xp: 400 }, counter: { name: 'Pull the plug', text: 'Destroy 1 hostile drone, pod or mine.', goal: 1, xp: 500 }, routes: { name: 'Know the station', text: 'Fight in 5 different areas of K-17.', goal: 5, xp: 500 },
};
export const CHALLENGE_IDS = Object.keys(CHALLENGES) as ChallengeId[];
export interface WeaponStats { shots: number; hits: number; kills: number; heads: number; dmg: number }
export interface Profile {
  v: number; name: string; xp: number; created: number; stats: { matches: number; wins: number; kills: number; deaths: number; assists: number; bestStreak: number; seconds: number; supportsDown: number };
  weapons: Partial<Record<string, WeaponStats>>; challenges: Record<ChallengeId, number>; zones: string[]; loadouts: Loadout[]; practice: Loadout[]; selected: number; finishes: Partial<Record<WeaponId, FinishId>>; reticle: ReticleId; seen: string[];
}
export function newProfile(name = 'Operator', now = 0): Profile { return { v: PROFILE_VERSION, name, xp: 0, created: now, stats: { matches: 0, wins: 0, kills: 0, deaths: 0, assists: 0, bestStreak: 0, seconds: 0, supportsDown: 0 }, weapons: {}, challenges: { ads: 0, equipment: 0, assists: 0, counter: 0, routes: 0 }, zones: [], loadouts: structuredClone(STARTER_LOADOUTS) as Loadout[], practice: structuredClone(DEFAULT_LOADOUTS) as Loadout[], selected: 0, finishes: {}, reticle: 'ember', seen: [] }; }
const num = (v: unknown, max = 1e9) => (typeof v === 'number' && Number.isFinite(v) ? Math.min(max, Math.max(0, Math.floor(v))) : 0);
export const cleanName = (s: unknown) => (typeof s === 'string' ? s.replace(/[^\p{L}\p{N} _.-]/gu, '').trim().slice(0, 16) : '') || 'Operator';

/** Accepts anything from storage and always returns a legal profile. */
export function loadProfile(raw: unknown): Profile {
  const p = newProfile(), o = raw as Partial<Profile> | null; if (!o || typeof o !== 'object') return p;
  // v1 stored one loadout list shared by both modes.
  if (o.v === 1) o.practice = undefined; else if (o.v !== PROFILE_VERSION) return p;
  p.name = cleanName(o.name); p.xp = num(o.xp, 1e7); p.created = num(o.created, 1e14); for (const k of Object.keys(p.stats) as (keyof Profile['stats'])[]) p.stats[k] = num(o.stats?.[k]); for (const w of WEAPON_IDS) { const s = o.weapons?.[w]; if (s) p.weapons[w] = { shots: num(s.shots), hits: num(s.hits), kills: num(s.kills), heads: num(s.heads), dmg: num(s.dmg) }; } for (const c of CHALLENGE_IDS) p.challenges[c] = num(o.challenges?.[c], CHALLENGES[c].goal);
  if (Array.isArray(o.zones)) p.zones = [...new Set(o.zones.filter((z) => typeof z === 'string'))].slice(0, 12); if (Array.isArray(o.seen)) p.seen = o.seen.filter((s) => typeof s === 'string').slice(-40);
  const owned = ownedAt(levelFor(p.xp).level), fix = (l: unknown, d: readonly Loadout[], own?: ReadonlySet<string>) => d.map((def, i) => { const c = Array.isArray(l) ? (l[i] as Loadout) : null; if (!c || validateLoadout(c, own).length) return structuredClone(def); const { name, primary, sidearm, attachments, sideAttachments, perks, lethal, tactical, supports } = c; return structuredClone({ name: cleanName(name), primary, sidearm, attachments, sideAttachments, perks, lethal, tactical, supports }); });
  p.loadouts = fix(o.loadouts, STARTER_LOADOUTS, owned); p.practice = fix(o.practice, DEFAULT_LOADOUTS); p.selected = Math.min(4, num(o.selected)); for (const w of WEAPON_IDS) { const f = o.finishes?.[w]; if (f && FINISHES[f] && (p.weapons[w]?.kills ?? 0) >= FINISHES[f].kills) p.finishes[w] = f; } if (o.reticle && RETICLES[o.reticle] && bestMastery(p) >= RETICLES[o.reticle].kills) p.reticle = o.reticle; return p;
}
export const bestMastery = (p: Profile) => Math.max(0, ...Object.values(p.weapons).map((w) => w?.kills ?? 0));
export const masteryRank = (kills: number) => (kills >= 75 ? 4 : kills >= 30 ? 3 : kills >= 10 ? 2 : kills >= 3 ? 1 : 0);

/** Things only the player's own client can observe during a match; they feed onboarding challenges only. */
export interface MatchExtras { adsKills: number; equipmentHits: number; zones: string[] }
export interface Award { xp: number; lines: { label: string; xp: number }[]; before: number; after: number; unlocked: string[]; challenges: ChallengeId[]; duplicate: boolean }
/** Applies a finished match once. A repeated matchId changes nothing. */
export function applyResult(p: Profile, r: MatchResult, playerId: number, extras: MatchExtras): Award {
  const before = levelFor(p.xp).level, me = r.players.find((x) => x.id === playerId); if (!me || p.seen.includes(r.matchId)) return { xp: 0, lines: [], before, after: before, unlocked: [], challenges: [], duplicate: true };
  const won = r.winner === me.team, lines: Award['lines'] = [], add = (label: string, xp: number) => { if (xp > 0) lines.push({ label, xp }); }; add('Match complete', 250); add('Victory', won ? 300 : 0); add(`${me.kills} eliminations`, me.kills * 50); add(`${me.assists} assists`, me.assists * 25); add(`${me.supportsDown} support devices destroyed`, me.supportsDown * 50); add('Time on station', Math.min(300, Math.round(r.seconds / 2)));
  const s = p.stats; s.matches++; if (won) s.wins++; s.kills += me.kills; s.deaths += me.deaths; s.assists += me.assists; s.bestStreak = Math.max(s.bestStreak, me.bestStreak); s.seconds += Math.round(r.seconds); s.supportsDown += me.supportsDown;
  for (const [w, t] of Object.entries(me.weapons)) if (w in WEAPONS) { const q = (p.weapons[w] ??= { shots: 0, hits: 0, kills: 0, heads: 0, dmg: 0 }); q.shots += t.shots; q.hits += t.hits; q.kills += t.kills; q.heads += t.heads; q.dmg += Math.round(t.dmg); }
  p.zones = [...new Set([...p.zones, ...extras.zones])]; const gain: Record<ChallengeId, number> = { ads: extras.adsKills, equipment: extras.equipmentHits, assists: me.assists, counter: me.supportsDown, routes: 0 }, done: ChallengeId[] = []; for (const c of CHALLENGE_IDS) { const was = p.challenges[c], now = Math.min(CHALLENGES[c].goal, c === 'routes' ? p.zones.length : was + gain[c]); p.challenges[c] = now; if (now >= CHALLENGES[c].goal && was < CHALLENGES[c].goal) { done.push(c); add(`Challenge: ${CHALLENGES[c].name}`, CHALLENGES[c].xp); } }
  const xp = lines.reduce((q, l) => q + l.xp, 0); p.xp += xp; p.seen = [...p.seen, r.matchId].slice(-40); const after = levelFor(p.xp).level, unlocked: string[] = []; for (let l = before + 1; l <= after; l++) if (UNLOCKS[l]) unlocked.push(UNLOCKS[l]!); return { xp, lines, before, after, unlocked, challenges: done, duplicate: false };
}
