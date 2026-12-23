import { ATTACHMENTS, ATTACH_SLOTS, WEAPONS, type AttachmentId, type WeaponId } from './weapons';

export type PerkId = 'fleet' | 'mantle' | 'lightkit' | 'trace' | 'signal' | 'munitions' | 'rapid' | 'patch' | 'scavenger';
export type PerkGroup = 'Mobility' | 'Awareness' | 'Sustain';
export interface PerkDef { id: PerkId; group: PerkGroup; name: string; text: string }
export const PERKS: Record<PerkId, PerkDef> = {
  fleet: { id: 'fleet', group: 'Mobility', name: 'Fleet Boots', text: 'Sprint 6% faster.' },
  mantle: { id: 'mantle', group: 'Mobility', name: 'Quick Mantle', text: 'Climb ledges 40% faster and land quietly.' },
  lightkit: { id: 'lightkit', group: 'Mobility', name: 'Light Kit', text: 'Fire 20% sooner after sprinting.' },
  trace: { id: 'trace', group: 'Awareness', name: 'Trace Reader', text: 'See the recent footprints of sprinting enemies.' },
  signal: { id: 'signal', group: 'Awareness', name: 'Signal Filter', text: 'Sweeps and signal darts lose you after a blink. Flashes fade 40% faster.' },
  munitions: { id: 'munitions', group: 'Awareness', name: 'Munitions Eye', text: 'Enemy equipment within 18 m is marked, even through walls.' },
  rapid: { id: 'rapid', group: 'Sustain', name: 'Rapid Ready', text: 'Swap weapons 40% faster.' },
  patch: { id: 'patch', group: 'Sustain', name: 'Field Patch', text: 'Healing begins 0.8 s sooner.' },
  scavenger: { id: 'scavenger', group: 'Sustain', name: 'Scavenger Rig', text: 'Pick up ammo where enemies fall. Ammo only.' },
};
export const PERK_IDS = Object.keys(PERKS) as PerkId[];
export const PERK_GROUPS: readonly PerkGroup[] = ['Mobility', 'Awareness', 'Sustain'];

export type EquipId = 'frag' | 'sticky' | 'mine' | 'flash' | 'smoke' | 'dart';
export interface EquipDef {
  id: EquipId; kind: 'lethal' | 'tactical'; name: string; text: string; count: number;
  speed: number; lob: number; gravity: number; bounce: number; fuse: number; radius: number; dmg: number; cook: boolean;
}
export const EQUIPMENT: Record<EquipId, EquipDef> = {
  frag: { id: 'frag', kind: 'lethal', name: 'Frag Charge', text: 'Hold to cook. Bounces. 6.5 m blast.', count: 1, speed: 19, lob: 3.2, gravity: 14, bounce: 0.42, fuse: 3, radius: 6.5, dmg: 150, cook: true },
  sticky: { id: 'sticky', kind: 'lethal', name: 'Adhesive Charge', text: 'Sticks to anything, including people. 4.2 m blast.', count: 1, speed: 16, lob: 2.6, gravity: 14, bounce: 0, fuse: 1.7, radius: 4.2, dmg: 145, cook: false },
  mine: { id: 'mine', kind: 'lethal', name: 'Breach Mine', text: 'Directional. Its beam is visible, and it can be shot.', count: 1, speed: 6, lob: 1.5, gravity: 16, bounce: 0, fuse: 0.9, radius: 6.5, dmg: 200, cook: false },
  flash: { id: 'flash', kind: 'tactical', name: 'Flash Pulse', text: 'Blinds anyone looking toward it with line of sight.', count: 2, speed: 20, lob: 3, gravity: 14, bounce: 0.4, fuse: 1.25, radius: 14, dmg: 0, cook: false },
  smoke: { id: 'smoke', kind: 'tactical', name: 'Obscurant', text: 'Opaque cloud for 9 seconds. Bots cannot see through it either.', count: 1, speed: 17, lob: 3, gravity: 14, bounce: 0.3, fuse: 1.1, radius: 4.4, dmg: 0, cook: false },
  dart: { id: 'dart', kind: 'tactical', name: 'Signal Dart', text: 'Reveals moving enemies within 9 m for 8 seconds.', count: 1, speed: 34, lob: 1, gravity: 9, bounce: 0, fuse: 8, radius: 9, dmg: 0, cook: false },
};
export const EQUIP_IDS = Object.keys(EQUIPMENT) as EquipId[];

export type SupportId = 'recon' | 'ammopod' | 'drone' | 'mortar' | 'flight' | 'uplink';
export interface SupportDef { id: SupportId; tier: 0 | 1 | 2; cost: 3 | 5 | 8; name: string; text: string; targeted: boolean; duration: number }
export const SUPPORTS: Record<SupportId, SupportDef> = {
  recon: { id: 'recon', tier: 0, cost: 3, name: 'Recon Sweep', text: 'Three minimap pulses show enemies. Signal Filter hides after the first.', targeted: false, duration: 9 },
  ammopod: { id: 'ammopod', tier: 0, cost: 3, name: 'Ammo Pod', text: 'Drops a resupply crate at your feet for the team.', targeted: false, duration: 40 },
  drone: { id: 'drone', tier: 1, cost: 5, name: 'Hunter Drone', text: 'Marks enemies it can see for 30 s. Unarmed. Can be shot down.', targeted: false, duration: 30 },
  mortar: { id: 'mortar', tier: 1, cost: 5, name: 'Mortar Mark', text: 'Two telegraphed shells on an outdoor target you aim at.', targeted: true, duration: 5 },
  flight: { id: 'flight', tier: 2, cost: 8, name: 'Interdiction Flight', text: 'One strafing pass along your line of aim. Get indoors.', targeted: true, duration: 7 },
  uplink: { id: 'uplink', tier: 2, cost: 8, name: 'Team Uplink', text: '20 s of rapid equipment recharge and shared assists for the team.', targeted: false, duration: 20 },
};
export const SUPPORT_IDS = Object.keys(SUPPORTS) as SupportId[];

export const RULESET_VERSION = 1;
export interface Loadout {
  name: string;
  primary: WeaponId; sidearm: WeaponId; attachments: AttachmentId[]; sideAttachments: AttachmentId[];
  perks: [PerkId, PerkId, PerkId]; lethal: EquipId; tactical: EquipId; supports: [SupportId, SupportId, SupportId];
}
export const MAX_ATTACHMENTS = 3;

export const DEFAULT_LOADOUTS: readonly Loadout[] = [
  { name: 'Assault', primary: 'jackal', sidearm: 'relay', attachments: ['reflex'], sideAttachments: [], perks: ['fleet', 'signal', 'patch'], lethal: 'frag', tactical: 'flash', supports: ['recon', 'mortar', 'flight'] },
  { name: 'Runner', primary: 'kestrel', sidearm: 'relay', attachments: ['reflex', 'lightstock'], sideAttachments: [], perks: ['lightkit', 'trace', 'rapid'], lethal: 'sticky', tactical: 'flash', supports: ['recon', 'drone', 'uplink'] },
  { name: 'Entry', primary: 'breacher', sidearm: 'relay', attachments: [], sideAttachments: [], perks: ['mantle', 'munitions', 'rapid'], lethal: 'frag', tactical: 'smoke', supports: ['ammopod', 'drone', 'uplink'] },
  { name: 'Anchor', primary: 'anchor', sidearm: 'rook', attachments: ['stablegrip'], sideAttachments: [], perks: ['lightkit', 'munitions', 'scavenger'], lethal: 'mine', tactical: 'smoke', supports: ['ammopod', 'mortar', 'flight'] },
  { name: 'Overwatch', primary: 'warden', sidearm: 'cinder', attachments: [], sideAttachments: [], perks: ['fleet', 'trace', 'patch'], lethal: 'mine', tactical: 'dart', supports: ['recon', 'mortar', 'flight'] },
];

/** Returns a human-readable list of problems. Empty means legal. `owned` omitted = everything available (Practice). */
export function validateLoadout(l: unknown, owned?: ReadonlySet<string>): string[] {
  const e: string[] = [];
  const o = l as Loadout;
  if (!o || typeof o !== 'object') return ['Loadout is missing.'];
  const has = (t: object, k: unknown): boolean => typeof k === 'string' && Object.hasOwn(t, k);
  const own = (k: string, label: string) => { if (owned && !owned.has(k)) e.push(`${label} is locked.`); };
  if (!has(WEAPONS, o.primary) || WEAPONS[o.primary].slot !== 0) e.push('Primary is not a primary weapon.'); else own(o.primary, WEAPONS[o.primary].name);
  if (!has(WEAPONS, o.sidearm) || WEAPONS[o.sidearm].slot !== 1) e.push('Sidearm is not a sidearm.'); else own(o.sidearm, WEAPONS[o.sidearm].name);
  const checkAtt = (atts: unknown, w: WeaponId, label: string) => {
    if (!Array.isArray(atts)) { e.push(`${label} attachments are malformed.`); return 0; }
    const used = new Set<string>();
    for (const a of atts as AttachmentId[]) {
      if (!has(ATTACHMENTS, a)) { e.push(`Unknown attachment on ${label}.`); continue; }
      const d = ATTACHMENTS[a];
      if (d.not?.includes(w)) e.push(`${d.name} does not fit the ${WEAPONS[w]?.name ?? label}.`);
      if (used.has(d.slot)) e.push(`Two ${d.slot} attachments on ${label}.`);
      used.add(d.slot); own(a, d.name);
    }
    return atts.length;
  };
  const n = checkAtt(o.attachments, o.primary, 'primary') + checkAtt(o.sideAttachments, o.sidearm, 'sidearm');
  if (n > MAX_ATTACHMENTS) e.push(`Maximum ${MAX_ATTACHMENTS} attachments per loadout.`);
  PERK_GROUPS.forEach((g, i) => {
    const p = o.perks?.[i];
    if (!has(PERKS, p) || PERKS[p!].group !== g) e.push(`Pick one ${g} perk.`); else own(p!, PERKS[p!].name);
  });
  if (!has(EQUIPMENT, o.lethal) || EQUIPMENT[o.lethal].kind !== 'lethal') e.push('Lethal slot is invalid.'); else own(o.lethal, EQUIPMENT[o.lethal].name);
  if (!has(EQUIPMENT, o.tactical) || EQUIPMENT[o.tactical].kind !== 'tactical') e.push('Tactical slot is invalid.'); else own(o.tactical, EQUIPMENT[o.tactical].name);
  for (let i = 0; i < 3; i++) {
    const s = o.supports?.[i];
    if (!has(SUPPORTS, s) || SUPPORTS[s!].tier !== i) e.push(`Pick one tier ${[3, 5, 8][i]} support action.`); else own(s!, SUPPORTS[s!].name);
  }
  return e;
}
export { ATTACH_SLOTS };
export const cloneLoadout = (l: Loadout): Loadout => structuredClone(l);
