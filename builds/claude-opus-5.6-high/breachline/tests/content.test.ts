import { describe, expect, it } from 'vitest';
import { ATTACHMENTS, ATTACHMENT_IDS, attachmentsFor, PRIMARIES, resolveWeapon, SIDEARMS, timeToKill, WEAPON_IDS, WEAPONS } from '../src/shared/content/weapons';
import { DEFAULT_LOADOUTS, EQUIP_IDS, PERK_IDS, SUPPORT_IDS, validateLoadout, type Loadout } from '../src/shared/content/loadout';
import { MOVE } from '../src/shared/content/rules';

describe('content tables', () => {
  it('ships the full MVP roster', () => { expect([PRIMARIES.length, SIDEARMS.length, PERK_IDS.length, EQUIP_IDS.length, SUPPORT_IDS.length]).toEqual([6, 3, 9, 6, 6]); });
  it('keeps full-auto body-shot time to kill above 150 ms and below 0.7 s', () => {
    for (const id of WEAPON_IDS) { const w = WEAPONS[id]; if (w.mode !== 'auto') continue; const t = timeToKill(w, w.rangeNear); expect(t, id).toBeGreaterThan(0.15); expect(t, id).toBeLessThan(0.7); }
  });
  it('every attachment has a benefit and a cost, and none touches damage or headshots', () => {
    for (const id of ATTACHMENT_IDS) { const a = ATTACHMENTS[id]; expect(a.pro.length * a.con.length).toBeGreaterThan(0); for (const k of ['dmgNear', 'dmgFar', 'headMul', 'torsoMul', 'pellets', 'rpm'] as const) expect(a.mul[k], `${id}.${k}`).toBeUndefined(); }
  });
  it('resolves attachments without mutating the base table', () => { const b = WEAPONS.jackal.mag; expect(resolveWeapon('jackal', ['extmag']).mag).toBe(42); expect(WEAPONS.jackal.mag).toBe(b); });
  it('jump velocity gives a 0.85 m apex', () => { expect((MOVE.jumpVel ** 2) / (2 * MOVE.gravity)).toBeCloseTo(0.85, 6); });
});

describe('loadout validation', () => {
  const ok = DEFAULT_LOADOUTS[0]!; const mod = (o: object) => validateLoadout({ ...ok, ...o } as Loadout);
  it('accepts every default loadout', () => { for (const l of DEFAULT_LOADOUTS) expect(validateLoadout(l), l.name).toEqual([]); });
  it.each([
    ['missing', undefined], ['prototype key as weapon', { ...ok, primary: 'constructor' }], ['sidearm in primary slot', { ...ok, primary: 'relay' }], ['two optics', { ...ok, attachments: ['reflex', 'scope2x'] }],
    ['incompatible part', { ...ok, primary: 'warden', attachments: ['scope2x'] }], ['four attachments', { ...ok, attachments: ['reflex', 'suppressor', 'extmag'], sideAttachments: ['suppressor'] }], ['two mobility perks', { ...ok, perks: ['fleet', 'mantle', 'patch'] }],
    ['tactical as lethal', { ...ok, lethal: 'flash' }], ['tier swap', { ...ok, supports: ['flight', 'mortar', 'flight'] }], ['attachments not an array', { ...ok, attachments: 'reflex' }],
  ])('rejects %s', (_n, l) => { expect(validateLoadout(l).length).toBeGreaterThan(0); });
  it('rejects locked items only when ownership applies', () => { expect(mod({ primary: 'warden', attachments: [] })).toEqual([]); expect(validateLoadout({ ...ok, primary: 'warden', attachments: [] }, new Set(['jackal']))[0]).toContain('locked'); });
  it('every primary can be fielded with some legal attachment', () => { for (const w of PRIMARIES) expect(attachmentsFor(w).length, w).toBeGreaterThan(2); });
});
