import { CAPS, CLASSES, LEVEL_CAP, addBag, xpToNext, type AttrId, type ClassId, type StatBag } from '../content/stats';
import { PASSIVES, SKILLS, type PowerId } from '../content/skills';
import { BASES, RELICS, type PotionId, type Slot } from '../content/items';
import { itemStats, makeItem, weaponDamage, type Item } from '../items/generate';
import { addItem, isTwoHand, newGrid, type Equipment, type Grid } from '../items/inventory';
import type { WaypointId } from '../world/plan';
import { Rng, hashString } from '../core/rng';

export interface BeltSlot { potion: PotionId; count: number }
export interface Loadout { name: string; skills: Record<string, number>; hotbar: (string | null)[]; gear: Partial<Record<Slot, string>>; attrs: Record<AttrId, number> }
export interface RunStats { kills: number; elites: number; deaths: number; damageDealt: number; damageTaken: number; goldFound: number; itemsFound: number; relicsFound: number; timeMs: number; bySkill: Record<string, number>; bestHit: number; lastDeath?: string }
export interface Echo { zone: string; x: number; z: number; gold: number }
export interface Character {
  id: string; name: string; cls: ClassId; body: number; voice: number; created: number;
  level: number; xp: number; skillPts: number; attrPts: number; attrs: Record<AttrId, number>;
  skills: Record<string, number>; hotbar: (string | null)[];
  gold: number; dust: number; glyphs: Record<string, number>; belt: BeltSlot[]; potionCap: number;
  inventory: Grid; stash: Grid; equipment: Equipment; loadouts: (Loadout | null)[];
  waypoints: WaypointId[]; lastWaypoint: WaypointId; difficulty: 'normal' | 'veteran'; veteranUnlocked: boolean; huntUnlocked: boolean;
  quests: Record<string, number>; flags: Record<string, boolean>;
  seed: number; expedition: number; uidCounter: number; pity: { relic: number }; lootCounter: number;
  echo: Echo | null; stats: RunStats; bossTimes: Record<string, number>; vendorSeed: number;
}
export const newStats = (): RunStats => ({ kills: 0, elites: 0, deaths: 0, damageDealt: 0, damageTaken: 0, goldFound: 0, itemsFound: 0, relicsFound: 0, timeMs: 0, bySkill: {}, bestHit: 0 });

export function createCharacter(name: string, cls: ClassId, body: number, voice: number, seed: number, now = 0): Character {
  const def = CLASSES[cls];
  const c: Character = {
    id: `w${hashString(name + cls + seed + now).toString(36)}`, name: name.trim().slice(0, 18) || 'Warden', cls, body, voice, created: now,
    level: 1, xp: 0, skillPts: 0, attrPts: 0, attrs: { ...def.attrs }, skills: { [def.basic]: 1, [def.core]: 1 }, hotbar: [def.core, null, null, null, null],
    gold: 40, dust: 0, glyphs: {}, belt: [{ potion: 'health', count: 3 }, { potion: 'focus', count: 2 }, { potion: 'cleanse', count: 0 }, { potion: 'tonic', count: 0 }], potionCap: 5,
    inventory: newGrid(10, 6), stash: newGrid(10, 8), equipment: {}, loadouts: [null, null],
    waypoints: ['refuge'], lastWaypoint: 'refuge', difficulty: 'normal', veteranUnlocked: false, huntUnlocked: false,
    quests: { main: 0, hunter: 0 }, flags: {}, seed, expedition: 1, uidCounter: 1, pity: { relic: 0 }, lootCounter: 0, echo: null, stats: newStats(), bossTimes: {}, vendorSeed: 1,
  };
  const rng = new Rng(seed ^ 0xbeef);
  for (const b of def.startItems) {
    const base = BASES[b]!, it = makeItem(base, 'worn', 1, cls, rng, nextUid(c));
    c.equipment[base.kind === 'shield' || base.kind === 'quiver' ? 'off' : base.kind === 'chest' ? 'chest' : 'main'] = it;
  }
  const spare = makeItem(BASES[cls === 'cinder' ? 'maul1' : 'boots1']!, 'worn', 1, cls, rng, nextUid(c));
  addItem(c.inventory, spare);
  return c;
}
export const nextUid = (c: Character) => `${c.id}-${(c.uidCounter++).toString(36)}`;

export interface Buff { id: string; t: number; dur: number; mods?: StatBag; label: string; good: boolean; icon: string }
export interface Derived {
  bag: StatBag; maxHp: number; maxFocus: number; armor: number; res: { ember: number; frost: number; blight: number };
  weapon: [number, number]; aps: number; attackSpeed: number; mainMul: number; critChance: number; critMul: number; moveSpeed: number; block: number; thorns: number;
  cdr: number; evadeCharges: number; evadeTime: number; powers: Set<PowerId>; twoHand: boolean; shield: boolean; hpRegen: number; focusRegen: number; ailmentRes: number;
}
export const WALK_SPEED = 4.6;

export function rankOf(c: Character, d: Derived | null, id: string): number {
  const base = c.skills[id] ?? 0, def = SKILLS[id];
  if (!base || !def || !d) return base;
  return base + (def.kind === 'core' ? d.bag.rankCore ?? 0 : 0) + (def.kind === 'active' || def.kind === 'ultimate' ? d.bag.rankActive ?? 0 : 0);
}
/** Single source for every derived number: sim, character sheet and item comparison all call this. */
export function derive(c: Character, buffs: Buff[] = [], override?: Equipment): Derived {
  const eq = override ?? c.equipment, bag: StatBag = {}, powers = new Set<PowerId>();
  addBag(bag, c.attrs as StatBag);
  for (const it of Object.values(eq)) { if (!it) continue; addBag(bag, itemStats(it)); if (it.relic && it.identified) powers.add(RELICS[it.relic]!.power); }
  const twoHand = isTwoHand(eq.main), shield = !!eq.off && BASES[eq.off.base]!.kind === 'shield';
  for (const p of Object.values(PASSIVES)) {
    const r = c.skills[p.id] ?? 0;
    if (!r || p.cls !== c.cls) continue;
    if (p.cond === 'twoHand' && !twoHand) continue;
    if (p.cond === 'shield' && !shield) continue;
    if (p.mods) addBag(bag, p.mods, r);
    if (p.power) powers.add(p.power);
  }
  for (const b of buffs) if (b.mods) addBag(bag, b.mods);
  const all = bag.allAttr ?? 0;
  const might = (bag.might ?? 0) + all, finesse = (bag.finesse ?? 0) + all, will = (bag.will ?? 0) + all, vigor = (bag.vigor ?? 0) + all;
  bag.might = might; bag.finesse = finesse; bag.will = will; bag.vigor = vigor;
  const def = CLASSES[c.cls];
  const res = (v?: number) => Math.min(CAPS.res, (v ?? 0) + (bag.resAll ?? 0) + will * 0.25 - (c.difficulty === 'veteran' ? 20 : 0));
  const main = eq.main, base = main ? BASES[main.base]! : null;
  const speed = 1 + Math.min(CAPS.attackSpeed, bag.attackSpeed ?? 0) / 100;
  return {
    bag, powers, twoHand, shield,
    maxHp: Math.round((def.hp + def.hpPerLevel * (c.level - 1) + (vigor - def.attrs.vigor) * 5 + (bag.maxHp ?? 0)) * (1 + (bag.maxHpPct ?? 0) / 100)),
    maxFocus: Math.round(90 + will + (bag.maxFocus ?? 0)),
    armor: Math.round(((bag.armor ?? 0) + might * 2) * (1 + (bag.armorPct ?? 0) / 100)),
    res: { ember: res(bag.resEmber), frost: res(bag.resFrost), blight: res(bag.resBlight) },
    weapon: main ? weaponDamage(main) : [2, 4], aps: base?.speed ?? 1, attackSpeed: (base?.speed ?? 1) * speed,
    mainMul: 1 + (def.mainAttr === 'might' ? might : finesse) / 100,
    critChance: Math.min(CAPS.critChance, 5 + finesse * 0.25 + (bag.critChance ?? 0)), critMul: 1.5 + (bag.critDamage ?? 0) / 100,
    moveSpeed: WALK_SPEED * (1 + Math.min(CAPS.moveSpeed, bag.moveSpeed ?? 0) / 100),
    block: shield ? Math.min(CAPS.block, bag.block ?? 0) : 0, thorns: ((bag.thorns ?? 0) + might * 0.5) * (1 + (bag.thornsPct ?? 0) / 100),
    cdr: Math.min(CAPS.cdr, bag.cdr ?? 0), evadeCharges: 3 + (bag.evadeCharges ?? 0), evadeTime: 2.8 / (1 + (bag.evadeRecharge ?? 0) / 100),
    hpRegen: 0.6 + c.level * 0.12 + (bag.hpRegen ?? 0), focusRegen: 2.2 + (bag.focusRegen ?? 0), ailmentRes: Math.min(CAPS.ailmentRes, vigor * 0.5 + (bag.ailmentRes ?? 0)),
  };
}
/** Damage reduction against one hit: strong against many small blows, weaker against a single huge one. */
export const armorReduction = (armor: number, rawHit: number) => Math.min(CAPS.armorDr, armor / (armor + 60 + rawHit * 5));
/** Rough sheet DPS for tooltips and comparison. */
export function sheetDps(d: Derived): number {
  const b = d.bag, avg = (d.weapon[0] + d.weapon[1]) / 2 + (b.addPhysical ?? 0) + (b.addEmber ?? 0) + (b.addFrost ?? 0) + (b.addBlight ?? 0);
  return avg * d.mainMul * (1 + (b.dmgPct ?? 0) / 100 + ((b.physPct ?? 0) + (b.emberPct ?? 0) + (b.blightPct ?? 0) + (b.frostPct ?? 0)) / 300) * (1 + (d.critChance / 100) * (d.critMul - 1)) * d.attackSpeed * 2.1;
}
export function compareEquip(c: Character, it: Item, slot: Slot): { dps: number; hp: number; armor: number } {
  const now = derive(c), eq: Equipment = { ...c.equipment, [slot]: it };
  if (slot === 'main' && isTwoHand(it)) delete eq.off;
  if (slot === 'off' && isTwoHand(eq.main)) delete eq.main;
  const next = derive(c, [], eq);
  return { dps: sheetDps(next) / Math.max(1, sheetDps(now)) - 1, hp: next.maxHp - now.maxHp, armor: next.armor - now.armor };
}

export function grantXp(c: Character, amount: number): number {
  if (c.level >= LEVEL_CAP) return 0;
  c.xp += Math.round(amount); let ups = 0;
  while (c.level < LEVEL_CAP && c.xp >= xpToNext(c.level)) {
    c.xp -= xpToNext(c.level); c.level++; ups++; c.skillPts++;
    if (c.level % 2 === 0) c.attrPts += 3;
  }
  if (c.level >= LEVEL_CAP) c.xp = 0;
  return ups;
}
export function canLearn(c: Character, id: string): string | null {
  const s = SKILLS[id], p = PASSIVES[id], def = s ?? p;
  if (!def || def.cls !== c.cls) return 'Unknown skill';
  if (s?.kind === 'basic') return 'Always known';
  if ((c.skills[id] ?? 0) >= def.maxRank) return 'Mastered';
  if (c.level < def.reqLevel) return `Requires level ${def.reqLevel}`;
  if (p?.capstone) { const other = Object.values(PASSIVES).find((q) => q.capstone && q.cls === c.cls && q.id !== id && c.skills[q.id]); if (other) return `Exclusive with ${other.name}`; }
  if (c.skillPts < 1) return 'No skill points';
  return null;
}
export function learn(c: Character, id: string): string | null {
  const e = canLearn(c, id); if (e) return e;
  c.skillPts--; c.skills[id] = (c.skills[id] ?? 0) + 1;
  if (SKILLS[id] && c.skills[id] === 1 && !c.hotbar.includes(id)) { const i = c.hotbar.indexOf(null); if (i >= 0) c.hotbar[i] = id; }
  return null;
}
export function spendAttr(c: Character, a: AttrId): string | null { if (c.attrPts < 1) return 'No attribute points'; c.attrPts--; c.attrs[a]++; return null; }
export const respecCost = (c: Character) => (c.level <= 8 ? 0 : 40 * (c.level - 8));
export function respec(c: Character): string | null {
  const cost = respecCost(c); if (c.gold < cost) return 'Not enough gold';
  c.gold -= cost;
  const def = CLASSES[c.cls]; let pts = 0;
  for (const id in c.skills) { if (id === def.basic) continue; pts += c.skills[id]! - (id === def.core ? 1 : 0); }
  let ap = 0; for (const a in def.attrs) ap += c.attrs[a as AttrId] - def.attrs[a as AttrId];
  c.skills = { [def.basic]: 1, [def.core]: 1 }; c.skillPts += pts; c.attrPts += ap; c.attrs = { ...def.attrs }; c.hotbar = [def.core, null, null, null, null];
  return null;
}
