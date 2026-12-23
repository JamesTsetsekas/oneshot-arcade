import { ECONOMY } from '../content/rules';
import { GEAR, isUtility, isWeapon, itemPrice, MAX_UTILITY, UTILITY, WEAPONS, type ItemId, type UtilityId } from '../content/weapons';
import type { Team, WinReason } from '../protocol/types';
import { activeGun, bestSlot, newGun } from './arms';
import type { Player } from './player';

export const addMoney = (p: { money: number }, n: number) => { p.money = Math.max(0, Math.min(ECONOMY.cap, p.money + n)); };

/** Loss streak is counted per squad; a win only steps it down one tier. */
export const lossReward = (streak: number) => Math.min(ECONOMY.lossMax, ECONOMY.lossBase + ECONOMY.lossStep * Math.max(0, streak - 1));
export const nextStreak = (streak: number, won: boolean) => (won ? Math.max(0, streak - 1) : Math.min(4, streak + 1));

export function roundIncome(o: { won: boolean; team: Team; streak: number; reason: WinReason; armed: boolean }): number {
  if (o.won) return ECONOMY.win;
  let n = lossReward(o.streak);
  if (o.team === 'attack' && o.reason === 'time') n = Math.round(n * ECONOMY.passiveLossFactor);
  if (o.team === 'attack' && o.armed) n += ECONOMY.armTeam;
  return n;
}

/** Why a purchase is refused, or null when legal. */
export function buyError(p: Player, item: ItemId, team: Team): string | null {
  const price = priceFor(p, item);
  if (isWeapon(item)) {
    if (item === 'tool') return 'Not for sale';
    const cur = WEAPONS[item].slot === 0 ? p.arms.primary : p.arms.sidearm;
    if (cur?.id === item) return 'Already carried';
  } else if (isUtility(item)) {
    if (p.arms.util.length >= MAX_UTILITY) return 'Utility full';
    if (p.arms.util.filter((u) => u === item).length >= UTILITY[item].cap) return 'Limit reached';
  } else if (item === 'vest') { if (p.armor >= 100) return 'Armor intact'; } else if (item === 'helmet') { if (p.armor >= 100 && p.helmet) return 'Armor intact'; } else if (item === 'kit') { if (team !== 'defend') return 'Custodians only'; if (p.kit) return 'Already carried'; }
  if (p.money < price) return 'Not enough credits';
  return null;
}
/** Upgrading an intact vest to a helmet only costs the difference. */
export function priceFor(p: { armor: number; helmet: boolean }, item: ItemId): number {
  if (item === 'helmet' && p.armor >= 100 && !p.helmet) return GEAR.helmet.price - GEAR.vest.price;
  return itemPrice(item);
}

export interface Receipt { item: ItemId; price: number; prevArmor?: number; prevHelmet?: boolean }

/** Apply a legal purchase. Returns the replaced gun so the server can drop it. */
export function applyBuy(p: Player, item: ItemId): { receipt: Receipt; dropped: ReturnType<typeof newGun> | null } {
  const price = priceFor(p, item);
  p.money -= price; p.spent += price;
  let dropped = null;
  const receipt: Receipt = { item, price };
  const a = p.arms;
  if (isWeapon(item)) {
    const g = newGun(item);
    if (WEAPONS[item].slot === 0) { dropped = a.primary; a.primary = g; } else { dropped = a.sidearm; a.sidearm = g; }
    a.last = a.slot; a.slot = WEAPONS[item].slot; a.draw = WEAPONS[item].draw; a.reload = 0; a.scope = 0; a.shots = 0; a.burst = 0;
  } else if (isUtility(item)) a.util.push(item);
  else if (item === 'kit') p.kit = true;
  else { receipt.prevArmor = p.armor; receipt.prevHelmet = p.helmet; p.armor = 100; if (item === 'helmet') p.helmet = true; }
  p.receipts.push(receipt);
  return { receipt, dropped };
}

/** Refund the latest untouched purchase of an item. Returns false when it was used, damaged or dropped. */
export function applyRefund(p: Player, item: ItemId): boolean {
  let i = -1;
  for (let k = p.receipts.length - 1; k >= 0; k--) if (p.receipts[k].item === item) { i = k; break; }
  if (i < 0) return false;
  const r = p.receipts[i], a = p.arms;
  if (isWeapon(item)) {
    const g = WEAPONS[item].slot === 0 ? a.primary : a.sidearm;
    if (!g || g.id !== item || g.mag !== WEAPONS[item].mag || g.reserve !== WEAPONS[item].reserve) return false;
    if (WEAPONS[item].slot === 0) a.primary = null; else a.sidearm = newGun('vela');
    if (!activeGun(a)) { a.slot = bestSlot(a); a.draw = 0.4; }
  } else if (isUtility(item)) {
    const k = a.util.lastIndexOf(item as UtilityId); if (k < 0) return false;
    a.util.splice(k, 1); if (a.slot >= 3) a.slot = bestSlot(a);
  } else if (item === 'kit') { if (!p.kit) return false; p.kit = false; } else {
    if (p.armor < 100) return false;
    if (item === 'vest' && p.helmet && !r.prevHelmet) return false; // helmet bought on top: refund that first
    p.armor = r.prevArmor ?? 0; p.helmet = r.prevHelmet ?? false;
  }
  p.receipts.splice(i, 1);
  p.money = Math.min(ECONOMY.cap, p.money + r.price); p.spent -= r.price;
  return true;
}

export function equipValue(p: Player): number {
  const a = p.arms;
  return (a.primary ? WEAPONS[a.primary.id].price : 0) + (a.sidearm ? WEAPONS[a.sidearm.id].price : 0) + (p.armor > 0 ? (p.helmet ? 1000 : 650) : 0) + (p.kit ? 400 : 0) + a.util.reduce((s, u) => s + UTILITY[u].price, 0);
}
