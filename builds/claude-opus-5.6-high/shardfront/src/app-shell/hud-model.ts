import { ability, def, DEFS, faction, isTech, nameOf, tech, TECHS, UPGRADE_ARMOR, UPGRADE_ATTACK, type EntityDef } from '../faction-data';
import { keyLabel, type Bindings } from '../input-camera/bindings';
import type { GameInput } from '../input-camera/input';
import { FL, ORDER_CODES, type HudState } from '../network-protocol/snapshot';
import type { View, World } from '../renderer/views';
import { MAX_QUEUE, SUPPLY_MAX, T_BARRIER, T_ORE, T_POD, T_PYLON, T_SPIKE, T_VENT } from '../simulation-core/state';

/** Plain data for React. Rebuilt about ten times a second and on every selection change. */
export interface CardButton {
  id: string;
  /** 0-11, row-major on a 4 x 3 grid */
  slot: number;
  key: string;
  codes: string[];
  type?: number;
  glyph?: string;
  label: string;
  ore: number; flux: number; supply: number; time: number;
  energy: number;
  /** '' when usable, otherwise the reason in words */
  why: string;
  /** missing prerequisites are shown differently from missing money */
  locked: boolean;
  active: boolean;
  /** 0 ready .. 1 just used */
  cool: number;
  coolText: string;
  /** queued count */
  count: number;
  tip: { kind: 'entity' | 'tech' | 'ability' | 'order'; id: string };
  act: { do: 'cmd' | 'ability' | 'train' | 'place' | 'cancelBuild'; id: string };
}

export interface QueueItem { index: number; structure: number; id: string; type: number; tech: boolean; f: number; left: number; paused: boolean }
export interface SingleInfo {
  id: number; type: number; name: string; role: string; side: 'me' | 'foe' | 'neutral'; hp: number; maxHp: number;
  shield: number; maxShield: number; energy: number; maxEnergy: number;
  stats: [string, string][]; tags: string[]; status: { text: string; tone: 'good' | 'bad' | 'info' }[]; order: string; note: string;
  progress: { label: string; f: number } | null;
}
export interface HudModel {
  live: boolean;
  tick: number;
  faction: 'helix' | 'chorus';
  ore: number; flux: number; used: number; cap: number; workers: number; army: number; idle: number; income: number; endgame: boolean;
  attack: number; armor: number;
  bases: HudState['bases'];
  selCount: number;
  single: SingleInfo | null;
  types: { type: number; name: string; count: number; active: boolean }[];
  tiles: { id: number; type: number; f: number; sub: boolean }[];
  queue: QueueItem[];
  queueCap: number;
  card: CardButton[];
  cardTitle: string;
  groups: { n: number; count: number; type: number; on: boolean }[];
  hint: string;
  modeActive: boolean;
}

export const emptyHud = (): HudModel => ({
  live: false, tick: 0, faction: 'helix', ore: 0, flux: 0, used: 0, cap: 0, workers: 0, army: 0, idle: 0, income: 0, endgame: false, attack: 0, armor: 0,
  bases: [], selCount: 0, single: null, types: [], tiles: [], queue: [], queueCap: MAX_QUEUE, card: [], cardTitle: '', groups: [], hint: '', modeActive: false,
});

const NEUTRAL: Record<number, [string, string, string]> = {
  [T_ORE]: ['Prism Ore', 'Crystal seam', 'Send workers here to mine. Two per seam is ideal.'],
  [T_VENT]: ['Flux Vent', 'Gas well', 'Build a Flux extractor on top to harvest it.'],
  [T_PYLON]: ['Watch Pylon', 'Neutral sensor', 'Hold a unit beside it for 3 seconds to capture its vision.'],
  [T_POD]: ['Salvage Pod', 'Pickup', 'Move any ground unit over it for 100 Ore and 40 Flux.'],
  [T_BARRIER]: ['Crystal Barrier', 'Destructible', 'Attack it to open a new route.'],
  [T_SPIKE]: ['Sensor Spike', 'Cloaked sensor', 'Watches the area until it runs out.'],
};

export const TAG_NAMES: Record<string, string> = { light: 'Light', armored: 'Armored', massive: 'Massive', bio: 'Biological', mech: 'Mechanical', structure: 'Structure', hover: 'Hovering', worker: 'Worker' };
const ORDER_TEXT: Record<string, string> = { '': 'Idle', move: 'Moving', fmove: 'Moving, ignoring enemies', amove: 'Attack-moving', attack: 'Attacking', patrol: 'Patrolling', guard: 'Guarding', gather: 'Harvesting', return: 'Returning cargo', build: 'Going to build', assist: 'Constructing', repair: 'Repairing', cast: 'Using ability', capture: 'Capturing', hold: 'Holding position' };

const n1 = (v: number) => (Math.round(v * 10) / 10).toString();

/** Combat numbers shown in the panel and in tooltips. `up` is the attack upgrade level. */
export function weaponStats(d: EntityDef, up = 0): [string, string][] {
  const w = d.weapon;
  if (!w) return [];
  const out: [string, string][] = [['Damage', `${n1(w.dmg * (1 + UPGRADE_ATTACK * up))}${up ? ` (+${Math.round(UPGRADE_ATTACK * up * 100)}%)` : ''}`]];
  for (const [t, v] of Object.entries(w.bonus ?? {})) out.push([`vs ${TAG_NAMES[t]}`, `+${v}`]);
  out.push(['Every', `${w.period} s`], ['Range', w.kind === 'melee' ? 'Melee' : w.minRange ? `${n1(w.minRange)}–${n1(w.range)}` : n1(w.range)]);
  if (w.speed && w.kind !== 'eruption') out.push(['Projectile', `${w.speed} u/s`]);
  if (w.splash) out.push(['Splash', `${n1(w.splash)} radius`]);
  if (w.setup) out.push(['Setup', `${n1(w.setup)} s`]);
  if (w.cone) out.push(['Firing cone', `${Math.round((w.cone * 360) / Math.PI)}°`]);
  if (w.slow) out.push(['Slow', `${Math.round((1 - w.slow.mult) * 100)}% for ${w.slow.time} s`]);
  if (w.delay) out.push(['Delay', `${w.delay} s`]);
  return out;
}
export function bodyStats(d: EntityDef): [string, string][] {
  const out: [string, string][] = [['Hit points', `${d.hp}`]];
  if (d.shield) out.push(['Front shield', `${d.shield}`]);
  if (d.armor) out.push(['Armor', `${d.armor}`]);
  if (d.speed) out.push(['Speed', n1(d.speed)]);
  out.push(['Sight', `${d.sight}`]);
  if (d.supplyGiven) out.push(['Supply', `+${d.supplyGiven}`]);
  return out;
}

/** What still has to be built or researched before this can be made. */
export function missingFor(id: string, h: HudState): string[] {
  const t = isTech(id) ? tech(id) : null;
  const d = t ?? def(id);
  const out = d.requires.filter((r) => !h.built.includes(r) && !h.techs.includes(r)).map(nameOf);
  if (t?.tier2 && !h.techs.some((q) => tech(q).doctrine)) out.push(h.faction === 'helix' ? 'a Doctrine' : 'a Rite');
  return out;
}

const inQueue = (h: HudState, id: string) => h.structures.reduce((s, q) => s + q.prod.filter((p) => p.id === id).length, 0);

/** Upgrades are shown as one button per line, always the next level. */
export function researchList(h: HudState, d: EntityDef): string[] {
  const out: string[] = [];
  const lines = new Set<string>();
  for (const id of d.researches) {
    const m = /^(.*?)(\d)$/.exec(id);
    if (!m) { out.push(id); continue; }
    if (lines.has(m[1])) continue;
    lines.add(m[1]);
    const seq = d.researches.filter((r) => r.startsWith(m[1]));
    out.push(seq.find((r) => !h.techs.includes(r)) ?? seq[seq.length - 1]);
  }
  return out;
}

const STRUCT_SLOTS = [0, 1, 2, 4, 5, 6, 8, 9, 10];
const SLOT_ACTION = ['slot1', 'slot2', 'slot3', 'slot4', 'slot5', 'slot6', 'slot7', '', 'slot8', '', '', ''];

export function buildCard(w: World, input: GameInput, b: Bindings): { title: string; card: CardButton[] } {
  const h = w.hud;
  const act = input.active();
  if (!h || !act) return { title: '', card: [] };
  const d = DEFS[act.type];
  const card: CardButton[] = [];
  const put = (slot: number, action: string, c: Partial<CardButton> & Pick<CardButton, 'id' | 'label' | 'tip' | 'act'>) => {
    const codes = action && b[action] ? b[action].filter(Boolean) : [];
    card.push({ slot, key: codes[0] ? keyLabel(codes[0]) : '', codes, ore: 0, flux: 0, supply: 0, time: 0, energy: 0, why: '', locked: false, active: false, cool: 0, coolText: '', count: 0, ...c });
  };
  const order = (slot: number, id: string, label: string, glyph = id, extra: Partial<CardButton> = {}) =>
    put(slot, id, { id, label, glyph, active: input.mode.k === id, tip: { kind: 'order', id }, act: { do: 'cmd', id }, ...extra });
  const price = (id: string): Pick<CardButton, 'ore' | 'flux' | 'supply' | 'time' | 'why' | 'locked'> => {
    const t = isTech(id) ? tech(id) : null;
    const e = t ?? def(id);
    const miss = missingFor(id, h);
    const why = miss.length ? `Requires ${miss.join(' and ')}` : h.ore < e.ore ? `Needs ${e.ore - h.ore} more Prism Ore` : h.flux < e.flux ? `Needs ${e.flux - h.flux} more Flux` : '';
    return { ore: e.ore, flux: e.flux, supply: t ? 0 : (e as EntityDef).supply, time: e.time, why, locked: miss.length > 0 };
  };

  if (d.kind === 'structure') {
    const vs = act.ids.map((id) => w.views.get(id)!).filter(Boolean);
    if (vs.every((v) => !(v.flags & FL.complete))) {
      const back = vs.reduce((s, v) => s + Math.floor(v.def!.ore * 0.75), 0);
      put(11, '', { id: 'cancelBuild', label: 'Cancel construction', glyph: 'cancel', tip: { kind: 'order', id: 'cancelBuild' }, act: { do: 'cancelBuild', id: 'cancelBuild' }, coolText: `+${back}` });
      return { title: `${d.name} under construction`, card };
    }
    let i = 0;
    for (const id of d.produces) {
      const s = STRUCT_SLOTS[i++];
      put(s, SLOT_ACTION[s], { id, type: def(id).idx, label: nameOf(id), ...price(id), count: act.ids.reduce((n, sid) => n + (h.structures.find((q) => q.id === sid)?.prod.filter((p) => p.id === id).length ?? 0), 0), tip: { kind: 'entity', id }, act: { do: 'train', id } });
    }
    for (const id of researchList(h, d)) {
      const s = STRUCT_SLOTS[i++];
      const busy = inQueue(h, id) > 0;
      const done = h.techs.includes(id);
      const p = price(id);
      put(s, SLOT_ACTION[s], { id, glyph: techGlyph(id), label: nameOf(id), ...p, why: done ? 'Research complete' : busy ? 'Already being researched' : p.why, active: busy, locked: p.locked || done, tip: { kind: 'tech', id }, act: { do: 'train', id } });
    }
    if (d.produces.length) order(3, 'rally', 'Set rally point');
    return { title: d.name, card };
  }

  if (input.palette && d.worker) {
    faction(d.faction);
    DEFS.filter((q) => q.faction === d.faction && q.kind === 'structure').forEach((q, i) => {
      const slot = i < 4 ? i : i;
      put(slot, SLOT_ACTION[slot], { id: q.id, type: q.idx, label: q.name, ...price(q.id), active: input.mode.k === 'place' && input.mode.def === q, tip: { kind: 'entity', id: q.id }, act: { do: 'place', id: q.id } });
    });
    order(11, 'back', 'Back', 'back');
    card[card.length - 1].key = 'Esc';
    return { title: 'Construct', card };
  }

  const vs = act.ids.map((id) => w.views.get(id)!).filter(Boolean);
  d.abilities.forEach((id, i) => {
    const a = ability(id);
    const cds = vs.map((v) => (i === 0 ? v.cdA : v.cdB));
    const cd = cds.length ? Math.min(...cds) : 0;
    const on = a.toggle ? vs.every((v) => (v.flags & FL.mode) !== 0) : input.mode.k === 'cast' && input.mode.ability.id === id;
    const noEnergy = a.energy ? !vs.some((v) => v.energy >= a.energy!) : false;
    const hushed = vs.every((v) => (v.flags & FL.silenced) !== 0);
    put(i, SLOT_ACTION[i], {
      id, glyph: id, label: a.toggle && on ? `Release ${a.name}` : a.name, flux: a.flux ?? 0, energy: a.energy ?? 0, active: on,
      cool: cd > 0 ? Math.min(1, cd / a.cooldown) : 0, coolText: cd > 0.95 ? `${Math.ceil(cd)}` : '',
      why: hushed ? 'Silenced by a Hush Patch' : cd > 0 ? 'Recharging' : a.flux && h.flux < a.flux ? `Needs ${a.flux - h.flux} more Flux` : noEnergy ? `Needs ${a.energy} energy` : '',
      tip: { kind: 'ability', id }, act: { do: 'ability', id },
    });
  });
  const base = 4;
  order(base, 'amove', 'Attack-move');
  order(base + 1, 'stop', 'Stop');
  order(base + 2, 'hold', 'Hold position');
  order(base + 3, 'patrol', 'Patrol');
  order(8, 'guard', 'Guard');
  if (d.worker) {
    order(9, 'build', d.faction === 'helix' ? 'Construct' : 'Germinate');
    order(10, 'return', 'Return cargo', 'return', vs.some((v) => v.cargo > 0) ? {} : { why: 'Not carrying anything' });
    if (faction(d.faction).builderStays) order(11, 'repair', 'Repair');
  }
  return { title: d.name, card };
}

export const techGlyph = (id: string): string => (/atk/.test(id) ? 'atk' : /arm/.test(id) ? 'arm' : id);
export const techLevel = (id: string): number => { const m = /(\d)$/.exec(id); return m ? +m[1] : 0; };
export const TECH_COUNT = TECHS.length;

function single(w: World, v: View): SingleInfo {
  const h = w.hud!;
  const d = v.def;
  if (!d) {
    const [name, role, note] = NEUTRAL[v.type] ?? ['Unknown', '', ''];
    const stats: [string, string][] = v.type === T_ORE || v.type === T_VENT ? [['Remaining', `${Math.round(v.amount)}`]] : [];
    const side = v.owner < 0 ? 'neutral' : v.owner === w.me ? 'me' : 'foe';
    return { id: v.id, type: v.type, name, role: v.type === T_PYLON && v.owner >= 0 ? (side === 'me' ? 'Watching for you' : 'Held by the enemy') : role, side, hp: v.type === T_BARRIER ? v.hp : 0, maxHp: v.type === T_BARRIER ? v.maxHp : 0, shield: 0, maxShield: 0, energy: 0, maxEnergy: 0, stats, tags: [], status: [], order: '', note, progress: v.type === T_PYLON && v.progress > 0 ? { label: 'Capturing', f: v.progress } : null };
  }
  const mine = w.mine(v);
  const fl = v.flags;
  const status: SingleInfo['status'] = [];
  const say = (on: number | boolean, text: string, tone: 'good' | 'bad' | 'info') => { if (on) status.push({ text, tone }); };
  say(fl & FL.ghost, `Last seen ${clock(Math.max(0, v.seen))}`, 'info');
  say(fl & FL.silenced, 'Silenced', 'bad');
  say(fl & FL.slowed, 'Slowed', 'bad');
  say(fl & FL.rooted, 'On rooted ground: faster, mending', 'good');
  say(fl & FL.frenzy, 'Blood scent: +30% speed', 'good');
  say(fl & FL.weld, 'Emergency weld', 'good');
  say(fl & FL.mode, d.id === 'bulwark' ? 'Braced: +3 range' : d.id === 'carapace' ? 'Curled' : 'Emplaced', 'info');
  say(!!d.weapon?.setup && v.deploy > 0 && v.deploy < 1, 'Setting up', 'info');
  const stats: [string, string][] = d.weapon ? weaponStats(d, mine ? h.attack : 0).filter(([k]) => k !== 'Projectile').slice(0, 5) : [];
  const armor = mine && d.kind === 'unit' && h.armor ? `${d.armor} · −${Math.round(UPGRADE_ARMOR * h.armor * 100)}%` : `${d.armor}`;
  stats.push(['Armor', armor]);
  if (d.kind === 'unit') stats.push(['Speed', n1(d.speed)]);
  let note = '';
  const base = h.bases.find((q) => q.id === v.id);
  if (base && mine) { stats.length = 0; stats.push(['Workers', `${base.workers} / ${base.ideal}`], ['Haul efficiency', `${Math.round(base.travel * 100)}%`]); note = base.workers > base.ideal ? 'Over-saturated: extra workers wait in line' : ''; }
  if (d.tap && mine) { let n = 0; for (const q of w.views.values()) if (q.def?.worker && w.mine(q) && q.target === v.id) n++; note = n ? '' : 'Right-click with up to three workers to harvest'; stats.length = 0; let left = 0; for (const q of w.views.values()) if (q.type === T_VENT && Math.abs(q.x - v.x) < 1 && Math.abs(q.z - v.z) < 1) left = q.amount; if (left) stats.push(['Vent', `${Math.round(left)} Flux`]); }
  if (d.supplyGiven && !d.dropoff) stats.push(['Supply', `+${d.supplyGiven}`]);
  if (v.cargo > 0) note = `Carrying ${v.cargo % 100} ${v.cargo >= 200 ? 'Flux' : 'Prism Ore'}`;
  return {
    id: v.id, type: v.type, name: d.name, role: d.role, side: v.owner === w.me ? 'me' : 'foe', hp: Math.max(1, Math.ceil(v.hp)), maxHp: v.maxHp,
    shield: Math.round(v.shield), maxShield: d.shield, energy: mine ? Math.floor(v.energy) : 0, maxEnergy: mine ? d.energy : 0,
    stats, tags: d.tags.filter((t) => t !== 'structure').map((t) => TAG_NAMES[t]), status,
    order: mine && d.kind === 'unit' ? ORDER_TEXT[ORDER_CODES[v.order] ?? ''] ?? '' : '', note,
    progress: !(fl & FL.complete) && d.kind === 'structure' ? { label: d.faction === 'helix' ? 'Construction' : 'Growth', f: v.progress } : null,
  };
}

export const clock = (ticks: number): string => { const s = Math.floor(ticks / 20); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; };

export function buildHud(w: World, input: GameInput, b: Bindings, readOnly: boolean): HudModel {
  const h = w.hud;
  if (!h) return emptyHud();
  const vs = input.views();
  const { title, card } = readOnly ? { title: '', card: [] } : buildCard(w, input, b);
  const active = input.active();
  const queue: QueueItem[] = [];
  let cap = 0;
  for (const v of vs) {
    if (!v.def || v.def.kind !== 'structure' || !w.mine(v) || (!v.def.produces.length && !v.def.researches.length)) continue;
    cap += MAX_QUEUE;
    const s = h.structures.find((q) => q.id === v.id);
    s?.prod.forEach((p, i) => queue.push({ index: i, structure: v.id, id: p.id, type: p.tech ? -1 : def(p.id).idx, tech: p.tech, f: p.progress / p.total, left: Math.ceil((p.total - p.progress) / 20), paused: p.paused !== '' }));
  }
  return {
    live: true, tick: h.tick, faction: h.faction, ore: h.ore, flux: h.flux, used: h.used, cap: h.cap, workers: h.workers, army: h.army, idle: h.idle.length, income: h.incomeOre, endgame: h.endgame,
    attack: h.attack, armor: h.armor, bases: h.bases,
    selCount: vs.length, single: vs.length === 1 ? single(w, vs[0]) : null,
    types: input.subtypes().map((s) => ({ type: s.type, name: DEFS[s.type].name, count: s.ids.length, active: active?.type === s.type })),
    tiles: vs.length > 1 ? vs.sort((p, q) => p.type - q.type || p.id - q.id).slice(0, 60).map((v) => ({ id: v.id, type: v.type, f: v.hp / v.maxHp, sub: active?.type === v.type })) : [],
    queue, queueCap: cap || MAX_QUEUE, card, cardTitle: title,
    groups: [...input.groups.entries()].sort((p, q) => p[0] - q[0]).map(([n, ids]) => ({ n, count: ids.length, type: majority(w, ids), on: ids.length === input.selection.size && ids.every((i) => input.selection.has(i)) })),
    hint: input.hint(), modeActive: input.mode.k !== 'none',
  };
}
function majority(w: World, ids: number[]): number {
  const c = new Map<number, number>();
  for (const id of ids) { const t = w.views.get(id)?.type; if (t !== undefined) c.set(t, (c.get(t) ?? 0) + 1); }
  return [...c.entries()].sort((a, b) => b[1] - a[1])[0]?.[0] ?? 0;
}

// ── alerts ───────────────────────────────────────────────────────────────

export interface AlertText { text: string; tone: 'danger' | 'warn' | 'good' | 'info'; cat: 'attack' | 'economy' | 'production' | 'order'; prio: number; jump: boolean }
const PLACE: Record<string, string> = { blocked: 'Cannot build: something is in the way', slope: 'Cannot build: ground is not level', field: 'Cannot build outside your construction zone', vent: 'That needs a free Flux vent', close: 'Too close to resources', unexplored: 'Cannot build on unexplored ground', units: 'Enemy units are in the way' };

/** Words for a simulation notification. Unknown kinds return null and are ignored. */
export function alertText(k: string, s: string | undefined, me: 'helix' | 'chorus', capped = false): AlertText | null {
  const F = faction(me);
  const A = (text: string, tone: AlertText['tone'], cat: AlertText['cat'], prio: number, jump = true): AlertText => ({ text, tone, cat, prio, jump });
  switch (k) {
    case 'alert.base': return A('Your base is under attack', 'danger', 'attack', 5);
    case 'alert.workers': return A('Workers under attack', 'danger', 'attack', 4);
    case 'alert.attack': return A('Units under attack', 'danger', 'attack', 3);
    case 'alert.pylonlost': return A('A Watch Pylon was taken from you', 'warn', 'attack', 3);
    case 'alert.captured': return A('Watch Pylon captured', 'good', 'economy', 2);
    case 'alert.built': return A(`${nameOf(s ?? '')} complete`, 'good', 'production', 2);
    case 'alert.research': return A(`${nameOf(s ?? '')} researched`, 'good', 'production', 2);
    case 'alert.supply': return A(capped ? `Supply limit reached: ${SUPPLY_MAX} is the most any army can hold` : `Supply blocked: build a ${nameOf(F.supply)}`, 'warn', 'economy', 3);
    case 'alert.depleted': return A('An ore field is depleted', 'warn', 'economy', 3);
    case 'alert.endgame': return A('Wells surge: +15% yield, and ore seeps to both sides. The center pulses every 90 seconds', 'info', 'economy', 4);
    case 'pulse': return A('Reveal pulse: the whole map is visible', 'info', 'attack', 3, false);
    case 'pod': return A('Salvage recovered: +100 Ore, +40 Flux', 'good', 'economy', 1);
    case 'alert.ore': return A('Not enough Prism Ore', 'warn', 'order', 1, false);
    case 'alert.flux': return A('Not enough Flux', 'warn', 'order', 1, false);
    case 'alert.energy': return A('Not enough energy', 'warn', 'order', 1, false);
    case 'alert.cooldown': return A('Ability is still recharging', 'warn', 'order', 1, false);
    case 'alert.silenced': return A('Silenced: no abilities here', 'warn', 'order', 1, false);
    case 'alert.queue': return A('Production queue is full', 'warn', 'order', 1, false);
    case 'alert.done': return A('Already researched', 'warn', 'order', 1, false);
    case 'alert.tech': return A('Requirements not met', 'warn', 'order', 1, false);
    case 'alert.target': return A('Invalid target', 'warn', 'order', 1, false);
    case 'alert.path': return A('No path to that location', 'warn', 'order', 2);
    case 'alert.placement': return A(PLACE[s ?? ''] ?? 'Cannot build there', 'warn', 'order', 1, false);
    default: return null;
  }
}
