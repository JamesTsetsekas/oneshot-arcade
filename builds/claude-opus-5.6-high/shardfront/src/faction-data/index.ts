import { ABILITY_LIST, FACTIONS, RAW_ENTITIES, RAW_TECHS } from './content';
import type { AbilityDef, EntityDef, FactionDef, FactionId, Tag, TechDef } from './types';

export * from './types';

export const DEFS: EntityDef[] = RAW_ENTITIES.map((r, idx) => ({
  strong: '', weak: '', armor: 0, flux: 0, requires: [], abilities: [], value: 0,
  supply: 0, speed: 0, turn: 0, accel: 0, hover: false, worker: false, energy: 0, shield: 0,
  size: 0, supplyGiven: 0, dropoff: false, field: 0, tap: false, produces: [], researches: [],
  ...r, idx,
}));
export const TECHS: TechDef[] = RAW_TECHS.map((t, idx) => ({ ...t, idx }));
export const ABILITIES: AbilityDef[] = ABILITY_LIST;

const byId = new Map(DEFS.map((d) => [d.id, d]));
const techById = new Map(TECHS.map((d) => [d.id, d]));
const abilityById = new Map(ABILITIES.map((d) => [d.id, d]));

export function def(id: string): EntityDef {
  const d = byId.get(id);
  if (!d) throw new Error(`Unknown entity type "${id}"`);
  return d;
}
export function tech(id: string): TechDef {
  const d = techById.get(id);
  if (!d) throw new Error(`Unknown technology "${id}"`);
  return d;
}
export const isTech = (id: string): boolean => techById.has(id);
export function ability(id: string): AbilityDef {
  const d = abilityById.get(id);
  if (!d) throw new Error(`Unknown ability "${id}"`);
  return d;
}
export function faction(id: FactionId): FactionDef {
  return FACTIONS[id];
}
export const nameOf = (id: string): string => byId.get(id)?.name ?? techById.get(id)?.name ?? id;

/** Schema check used by the tests and by the boot sequence. Returns human-readable problems. */
export function validateContent(): string[] {
  const out: string[] = [];
  const known = (id: string) => byId.has(id) || techById.has(id);
  const tags: Tag[] = ['light', 'armored', 'massive', 'bio', 'mech', 'structure', 'hover', 'worker'];
  if (byId.size !== DEFS.length) out.push('duplicate entity id');
  if (techById.size !== TECHS.length) out.push('duplicate technology id');
  for (const d of DEFS) {
    const bad = (m: string) => out.push(`${d.id}: ${m}`);
    if (!(d.hp > 0) || !(d.time > 0) || !(d.sight > 0) || !(d.radius > 0) || d.ore < 0 || d.flux < 0) bad('non-positive base stat');
    if (!d.desc || !d.name || !d.role) bad('missing text');
    if (d.tags.some((t) => !tags.includes(t))) bad('unknown tag');
    if (!d.tags.includes('bio') && !d.tags.includes('mech')) bad('needs a bio or mech tag');
    for (const r of [...d.requires, ...d.produces, ...d.researches]) if (!known(r)) bad(`unknown reference ${r}`);
    for (const a of d.abilities) if (!abilityById.has(a)) bad(`unknown ability ${a}`);
    if (d.kind === 'unit' && (d.speed <= 0 || d.supply <= 0 || d.turn <= 0)) bad('unit needs speed, turn and supply');
    if (d.kind === 'unit' && (!d.strong || !d.weak)) bad('unit needs counter text');
    if (d.kind === 'structure' && Math.abs(d.size / 2 - d.radius) > 0.001) bad('footprint and radius disagree');
    const w = d.weapon;
    if (w && (w.windup >= w.period || w.dmg <= 0 || w.range <= 0 || (w.minRange ?? 0) >= w.range)) bad('weapon timing or range invalid');
    if (w && (w.kind === 'bullet' || w.kind === 'lance' || w.kind === 'shell') && !w.speed) bad('projectile needs a speed');
  }
  for (const f of Object.values(FACTIONS)) {
    for (const k of [f.worker, f.scout, f.hq, f.supply, f.barracks, f.tech, f.tap, f.turret]) {
      if (byId.get(k)?.faction !== f.id) out.push(`${f.id}: role ${k} missing`);
    }
    if (DEFS.filter((d) => d.faction === f.id && d.kind === 'unit').length < 7) out.push(`${f.id}: roster incomplete`);
  }
  for (const t of TECHS) {
    // Brief: no single upgrade above 12% effective power.
    if (t.effect?.attack && UPGRADE_ATTACK > 0.12) out.push(`${t.id}: upgrade too strong`);
    for (const r of t.requires) if (!known(r)) out.push(`${t.id}: unknown requirement ${r}`);
  }
  return out;
}

export const UPGRADE_ATTACK = 0.08;
export const UPGRADE_ARMOR = 0.06;
export { FACTIONS };
