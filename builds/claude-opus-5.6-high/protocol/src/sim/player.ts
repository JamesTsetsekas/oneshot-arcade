import type { Arms, Body, Cmd, Team } from '../protocol/types';
import type { ItemId } from '../content/weapons';
import { newArms } from './arms';
import { newBody } from './body';
import type { Receipt } from './economy';
import { Pose } from './pose';

export interface Player {
  id: number; name: string; squad: 0 | 1; bot: boolean; connected: boolean;
  body: Body; arms: Arms;
  alive: boolean; hp: number; armor: number; helmet: boolean; kit: boolean; spike: boolean;
  money: number; spent: number; receipts: Receipt[]; txs: Set<number>;
  act: '' | 'arm' | 'disarm'; actT: number; actMax: number;
  blind: number; blindMax: number;
  pose: Pose; poseTick: number;
  /** damage taken this life, by attacker id */
  hurtBy: Map<number, { dmg: number; tick: number }>;
  diedAt: number; killedBy: number;
  lastShot: number;
  k: number; d: number; a: number; dmg: number; hs: number; plants: number; defuses: number; first: number; trades: number; udmg: number; blinds: number;
  // per-round, for MVP
  rk: number; rdmg: number; robj: number;
  lastCmd: Cmd;
  hist: Float32Array; // HISTORY_TICKS * 9
  dummy: boolean;
}

export const team = (p: Player, attackSquad: 0 | 1): Team => (p.squad === attackSquad ? 'attack' : 'defend');

export function newPlayer(id: number, name: string, squad: 0 | 1, bot: boolean, histTicks: number): Player {
  return {
    id, name, squad, bot, connected: true, body: newBody(0, 0, 0, 0), arms: newArms(), alive: true, hp: 100, armor: 0, helmet: false, kit: false, spike: false,
    money: 0, spent: 0, receipts: [], txs: new Set(), act: '', actT: 0, actMax: 0, blind: 0, blindMax: 0, pose: new Pose(), poseTick: -1, hurtBy: new Map(), diedAt: 0, killedBy: -1, lastShot: -99,
    k: 0, d: 0, a: 0, dmg: 0, hs: 0, plants: 0, defuses: 0, first: 0, trades: 0, udmg: 0, blinds: 0, rk: 0, rdmg: 0, robj: 0,
    lastCmd: { seq: 0, btn: 0, yaw: 0, pitch: 0, slot: -1, view: 0 }, hist: new Float32Array(histTicks * 10), dummy: false,
  };
}
export type { ItemId };
