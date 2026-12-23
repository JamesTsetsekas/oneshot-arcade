/**
 * Wire protocol, versioned. Rare control messages are JSON text frames; the hot path (inputs, snapshots, events) is
 * compact binary. Angles are quantized before prediction so client and server integrate identical inputs.
 */
import { EQUIP_IDS, SUPPORT_IDS, type Loadout } from '../content/loadout';
import type { MatchRules } from '../content/rules';
import { WEAPON_IDS, type HitZone, type WeaponId } from '../content/weapons';
import { SURFACES, type Surface } from '../sim/world';
import type { DamageSource, GameEvent, RecapHit, ScoreKind, ShotEnd } from '../sim/events';
import { ENT_KINDS, type EntKind, type WeaponTally } from '../sim/match';
import { PlayerState, STATE_KEYS, type InputCmd } from '../sim/player';
import { qAngle, Reader, uAngle, Writer } from './bytes';

export const PROTOCOL_VERSION = 1;
export const MSG = { INPUT: 1, SNAP: 2 } as const;

export interface RosterEntry { id: number; name: string; team: 0 | 1; bot: boolean }
export interface PlayerResult { id: number; name: string; team: 0 | 1; bot: boolean; score: number; kills: number; deaths: number; assists: number; bestStreak: number; supportsDown: number; supportUses: number; weapons: Record<string, WeaponTally> }
export interface MatchResult { matchId: string; winner: number; score: [number, number]; seconds: number; players: PlayerResult[] }
export type ServerJson =
  | { t: 'welcome'; v: number; id: number; team: 0 | 1; token: string; rules: MatchRules; snapEvery: number; roster: RosterEntry[]; map: string }
  | { t: 'roster'; roster: RosterEntry[] } | { t: 'result'; result: MatchResult } | { t: 'error'; code: 'version' | 'full' | 'loadout' | 'kicked' | 'shutdown'; text: string } | { t: 'pong'; at: number };
export type ClientJson = { t: 'hello'; v: number; name: string; loadout: Loadout; token?: string } | { t: 'loadout'; loadout: Loadout } | { t: 'ping'; at: number };

// ── Inputs ──
export function quantizeCmd(c: InputCmd): InputCmd { c.yaw = uAngle(qAngle(c.yaw)); c.pitch = Math.round(c.pitch * 20000) / 20000; c.mx = Math.round(c.mx * 127) / 127; c.mz = Math.round(c.mz * 127) / 127; return c; }
const wIn = new Writer();
export function encodeInputs(cmds: readonly InputCmd[]): ArrayBuffer {
  const w = wIn.reset(); w.u8(MSG.INPUT); w.u8(cmds.length);
  for (const c of cmds) { w.u32(c.seq); w.u16(c.buttons); w.i8(Math.round(c.mx * 127)); w.i8(Math.round(c.mz * 127)); w.ang(c.yaw); w.i16(c.pitch * 20000); w.u8((c.slot & 1) | ((c.support & 3) << 1)); w.f32(c.viewTick); }
  return w.done();
}
/** Returns null when the packet is malformed, so a room can count strikes instead of throwing. */
export function decodeInputs(b: ArrayBuffer): InputCmd[] | null {
  const r = new Reader(b); if (b.byteLength < 2 || r.u8() !== MSG.INPUT) return null;
  const n = r.u8(); if (n > 32 || r.left !== n * 17) return null;
  const out: InputCmd[] = [];
  for (let i = 0; i < n; i++) {
    const seq = r.u32(), buttons = r.u16(), mx = r.i8() / 127, mz = r.i8() / 127, yaw = r.ang(), pitch = r.i16() / 20000, f = r.u8(), viewTick = r.f32();
    if (!Number.isFinite(viewTick)) return null;
    out.push({ seq, buttons, mx: Math.max(-1, mx), mz: Math.max(-1, mz), yaw, pitch, slot: f & 1, support: Math.min(2, (f >> 1) & 3), viewTick });
  }
  return out;
}

// ── Snapshots ──
export const PF = { ALIVE: 1, ADS: 2, RELOAD: 4, SPRINT: 8, GROUND: 16, PROTECT: 32, MARKED: 64, LOUD: 128, BLIND: 256, MANTLE: 512, THROW: 1024, SLOT1: 2048, MELEE: 4096, GLINT: 8192 } as const;
export interface NetPlayer { id: number; flags: number; x: number; y: number; z: number; yaw: number; pitch: number; crouch: number; weapon: number; kills: number; deaths: number; assists: number; score: number; ping: number; sdown: number; health: number }
export interface NetEntity { id: number; kind: EntKind; team: number; owner: number; x: number; y: number; z: number; yaw: number; age: number; left: number; armed: boolean }
export interface Snapshot {
  tick: number; phase: number; clock: number; score: [number, number]; uplink: [number, number]; players: NetPlayer[]; ents: NetEntity[]; broken: number;
  self: { ack: number; health: number; momentum: number; ready: number; respawn: number; protect: number; recharge: number; state: PlayerState } | null; events: GameEvent[];
}
const wS = new Writer();
export function encodeSnapshot(s: Snapshot): ArrayBuffer {
  const w = wS.reset(); w.u8(MSG.SNAP); w.u32(s.tick); w.u8(s.phase); w.u16(Math.ceil(s.clock * 10)); w.u8(s.score[0]); w.u8(s.score[1]); w.u8(Math.ceil(s.uplink[0] * 10)); w.u8(Math.ceil(s.uplink[1] * 10)); w.u32(s.broken);
  w.u8(s.players.length);
  for (const p of s.players) { w.u8(p.id); w.u16(p.flags); w.pos(p.x); w.pos(p.y); w.pos(p.z); w.ang(p.yaw); w.i8(Math.round(p.pitch * 80)); w.u8(Math.round(p.crouch * 255)); w.u8(p.weapon); w.u8(p.kills); w.u8(p.deaths); w.u8(p.assists); w.u16(p.score); w.u8(Math.min(255, p.ping >> 1)); w.u8(p.sdown); w.u8(p.health); }
  w.u8(Math.min(255, s.ents.length));
  for (const e of s.ents.slice(0, 255)) { w.u16(e.id); w.u8(ENT_KINDS.indexOf(e.kind)); w.u8(e.team | (e.armed ? 2 : 0)); w.u8(e.owner); w.pos(e.x); w.pos(e.y); w.pos(e.z); w.ang(e.yaw); w.u16(Math.min(65535, e.age * 100)); w.u16(Math.min(65535, Math.max(0, e.left * 100))); }
  const q = s.self; w.u8(q ? 1 : 0);
  if (q) { w.u32(q.ack); w.u8(Math.max(0, Math.ceil(q.health))); w.u8(Math.round(q.momentum * 2)); w.u8(q.ready); w.u8(Math.min(255, Math.ceil(q.respawn * 20))); w.u8(Math.min(255, Math.ceil(q.protect * 20))); w.u8(Math.min(255, Math.ceil(q.recharge * 10))); for (const k of STATE_KEYS) w.f32(q.state[k]); }
  w.u16(s.events.length); for (const e of s.events) writeEvent(w, e);
  return w.done();
}
export function decodeSnapshot(b: ArrayBuffer): Snapshot {
  const r = new Reader(b); r.u8();
  const s: Snapshot = { tick: r.u32(), phase: r.u8(), clock: r.u16() / 10, score: [r.u8(), r.u8()], uplink: [r.u8() / 10, r.u8() / 10], broken: r.u32(), players: [], ents: [], self: null, events: [] };
  for (let n = r.u8(); n > 0; n--) s.players.push({ id: r.u8(), flags: r.u16(), x: r.pos(), y: r.pos(), z: r.pos(), yaw: r.ang(), pitch: r.i8() / 80, crouch: r.u8() / 255, weapon: r.u8(), kills: r.u8(), deaths: r.u8(), assists: r.u8(), score: r.u16(), ping: r.u8() * 2, sdown: r.u8(), health: r.u8() });
  for (let n = r.u8(); n > 0; n--) { const id = r.u16(), kind = ENT_KINDS[r.u8()]!, f = r.u8(); s.ents.push({ id, kind, team: f & 1, armed: (f & 2) !== 0, owner: r.u8(), x: r.pos(), y: r.pos(), z: r.pos(), yaw: r.ang(), age: r.u16() / 100, left: r.u16() / 100 }); }
  if (r.u8()) { const q = { ack: r.u32(), health: r.u8(), momentum: r.u8() / 2, ready: r.u8(), respawn: r.u8() / 20, protect: r.u8() / 20, recharge: r.u8() / 10, state: new PlayerState() }; for (const k of STATE_KEYS) q.state[k] = r.f32(); s.self = q; }
  for (let n = r.u16(); n > 0; n--) s.events.push(readEvent(r));
  return s;
}

// ── Events ──
const SOURCES: readonly DamageSource[] = [...WEAPON_IDS, ...EQUIP_IDS, ...SUPPORT_IDS, 'melee', 'world'];
const SCORES: readonly ScoreKind[] = ['kill', 'headshot', 'assist', 'melee', 'double', 'triple', 'multi', 'streak5', 'longshot', 'revenge', 'savior', 'supportDown', 'equipDown', 'supportKill', 'firstBlood'];
const DENY = ['Aim at the ground', 'No open sky above target', 'Team already has a tier 8 action active', 'Drone already airborne'];
const BOOM = [...EQUIP_IDS, 'mortar', 'flight'] as const;
type FT = 'u8' | 'i8' | 'u16' | 'pos' | 'ang' | 'bool' | 'f32' | 'src' | 'weapon' | 'support' | 'equip' | 'boom' | 'score' | 'thing' | 'deny' | 'ids' | 'pts' | 'ends' | 'hits' | 'unit';
const THING = [...SUPPORT_IDS, ...EQUIP_IDS];
const EV: Record<GameEvent['e'], readonly (readonly [string, FT])[]> = {
  shot: [['id', 'u8'], ['w', 'weapon'], ['sup', 'bool'], ['ends', 'ends']], hit: [['victim', 'u8'], ['dmg', 'u8'], ['zone', 'u8'], ['kill', 'bool'], ['x', 'pos'], ['y', 'pos'], ['z', 'pos']],
  hurt: [['att', 'i8'], ['dmg', 'u8'], ['yaw', 'ang'], ['src', 'src'], ['flinch', 'f32']], kill: [['killer', 'u8'], ['victim', 'u8'], ['src', 'src'], ['head', 'bool'], ['assists', 'ids'], ['dx', 'unit'], ['dz', 'unit']],
  score: [['kind', 'score'], ['pts', 'u8']], boom: [['kind', 'boom'], ['x', 'pos'], ['y', 'pos'], ['z', 'pos']], bounce: [['kind', 'equip'], ['x', 'pos'], ['y', 'pos'], ['z', 'pos']], throw: [['id', 'u8'], ['kind', 'equip']],
  flash: [['amt', 'f32'], ['dur', 'f32']], glass: [['pane', 'u8']], spawn: [['id', 'u8']], support: [['id', 'u8'], ['team', 'u8'], ['kind', 'support'], ['x', 'pos'], ['y', 'pos'], ['z', 'pos'], ['yaw', 'ang']],
  supportEarned: [['kind', 'support']], supportDenied: [['reason', 'deny']], pulse: [['pts', 'pts']], melee: [['id', 'u8']], reload: [['id', 'u8'], ['stage', 'u8']],
  recap: [['att', 'u8'], ['src', 'src'], ['dist', 'f32'], ['yaw', 'ang'], ['attHealth', 'u8'], ['hits', 'hits']], ping: [['id', 'u8'], ['x', 'pos'], ['y', 'pos'], ['z', 'pos'], ['foe', 'bool']], destroyed: [['by', 'u8'], ['kind', 'thing'], ['x', 'pos'], ['y', 'pos'], ['z', 'pos']], resupply: [], phase: [['phase', 'u8']], end: [['winner', 'i8']],
};
const EV_KEYS = Object.keys(EV) as GameEvent['e'][];
const idx = (a: readonly unknown[], v: unknown) => Math.max(0, a.indexOf(v));
function writeEvent(w: Writer, ev: GameEvent) {
  w.u8(EV_KEYS.indexOf(ev.e)); const o = ev as unknown as Record<string, unknown>;
  for (const [k, t] of EV[ev.e]) {
    const v = o[k], n = v as number;
    switch (t) {
      case 'u8': w.u8(Math.min(255, Math.max(0, Math.round(n)))); break; case 'i8': w.i8(n); break; case 'u16': w.u16(n); break; case 'pos': w.pos(n); break; case 'ang': w.ang(n); break; case 'bool': w.u8(v ? 1 : 0); break; case 'f32': w.f32(n); break; case 'unit': w.i8(Math.round(n * 127)); break;
      case 'src': w.u8(idx(SOURCES, v)); break; case 'weapon': w.u8(idx(WEAPON_IDS, v)); break; case 'support': w.u8(idx(SUPPORT_IDS, v)); break; case 'equip': w.u8(idx(EQUIP_IDS, v)); break; case 'boom': w.u8(idx(BOOM, v)); break; case 'score': w.u8(idx(SCORES, v)); break; case 'thing': w.u8(idx(THING, v)); break;
      case 'deny': { const i = DENY.indexOf(v as string); w.u8(i < 0 ? 255 : i); if (i < 0) { const s = String(v).slice(0, 80); w.u8(s.length); for (let c = 0; c < s.length; c++) w.u8(s.charCodeAt(c) & 127); } break; }
      case 'ids': { const a = v as number[]; w.u8(a.length); for (const x of a) w.u8(x); break; } case 'pts': { const a = v as number[]; w.u8(a.length); for (const x of a) w.i8(x); break; }
      case 'ends': { const a = v as ShotEnd[]; w.u8(a.length); for (const e of a) { w.pos(e.x); w.pos(e.y); w.pos(e.z); w.i8(Math.round(e.nx * 127)); w.i8(Math.round(e.ny * 127)); w.i8(Math.round(e.nz * 127)); w.u8(e.surf ? SURFACES.indexOf(e.surf) : 255); } break; }
      case 'hits': { const a = v as RecapHit[]; w.u8(a.length); for (const h of a) { w.i8(h.att); w.u8(h.dmg); w.u8(h.zone); w.u8(idx(SOURCES, h.src)); w.u16(Math.round(h.ago * 1000)); } break; }
    }
  }
}
function readEvent(r: Reader): GameEvent {
  const e = EV_KEYS[r.u8()]!, o: Record<string, unknown> = { e };
  for (const [k, t] of EV[e]) {
    switch (t) {
      case 'u8': o[k] = r.u8(); break; case 'i8': o[k] = r.i8(); break; case 'u16': o[k] = r.u16(); break; case 'pos': o[k] = r.pos(); break; case 'ang': o[k] = r.ang(); break; case 'bool': o[k] = r.u8() === 1; break; case 'f32': o[k] = r.f32(); break; case 'unit': o[k] = r.i8() / 127; break;
      case 'src': o[k] = SOURCES[r.u8()]; break; case 'weapon': o[k] = WEAPON_IDS[r.u8()]; break; case 'support': o[k] = SUPPORT_IDS[r.u8()]; break; case 'equip': o[k] = EQUIP_IDS[r.u8()]; break; case 'boom': o[k] = BOOM[r.u8()]; break; case 'score': o[k] = SCORES[r.u8()]; break; case 'thing': o[k] = THING[r.u8()]; break;
      case 'deny': { const i = r.u8(); if (i < 255) o[k] = DENY[i]; else { let s = ''; for (let n = r.u8(); n > 0; n--) s += String.fromCharCode(r.u8()); o[k] = s; } break; }
      case 'ids': { const a: number[] = []; for (let n = r.u8(); n > 0; n--) a.push(r.u8()); o[k] = a; break; } case 'pts': { const a: number[] = []; for (let n = r.u8(); n > 0; n--) a.push(r.i8()); o[k] = a; break; }
      case 'ends': { const a: ShotEnd[] = []; for (let n = r.u8(); n > 0; n--) { const x = r.pos(), y = r.pos(), z = r.pos(), nx = r.i8() / 127, ny = r.i8() / 127, nz = r.i8() / 127, s = r.u8(); a.push({ x, y, z, nx, ny, nz, surf: s === 255 ? null : (SURFACES[s] as Surface) }); } o[k] = a; break; }
      case 'hits': { const a: RecapHit[] = []; for (let n = r.u8(); n > 0; n--) a.push({ att: r.i8(), dmg: r.u8(), zone: r.u8() as HitZone, src: SOURCES[r.u8()]!, ago: r.u16() / 1000 }); o[k] = a; break; }
    }
  }
  return o as unknown as GameEvent;
}
export const weaponIndex = (w: WeaponId) => WEAPON_IDS.indexOf(w);
export const weaponAt = (i: number): WeaponId => WEAPON_IDS[i] ?? 'jackal';
