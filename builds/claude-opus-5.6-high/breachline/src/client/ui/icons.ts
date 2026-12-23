/** UI icons. Weapon and equipment silhouettes are projected from the real models, so art and icon cannot drift apart. */
import type { EquipId, SupportId } from '../../shared/content/loadout';
import type { AttachmentId, WeaponId } from '../../shared/content/weapons';
import { buildEquip, buildGun } from '../render/guns';
import { Geo, KIT } from '../render/geo';

const cache = new Map<string, string>();
function silhouette(key: string, parts: () => { g: Geo; o: readonly [number, number, number] }[], axis: 0 | 2, w: number, h: number): string {
  const had = cache.get(key); if (had) return had; const ps = parts(); let u0 = 9, u1 = -9, v0 = 9, v1 = -9; for (const { g, o } of ps) { const d = g.parts.get(KIT); if (!d) continue; for (let i = 0; i < d.pos.length; i += 3) { const u = d.pos[i + axis]! + o[axis], v = d.pos[i + 1]! + o[1]; u0 = Math.min(u0, u); u1 = Math.max(u1, u); v0 = Math.min(v0, v); v1 = Math.max(v1, v); } }
  const c = document.createElement('canvas'); c.width = w; c.height = h; const x = c.getContext('2d')!, k = Math.min((w - 6) / (u1 - u0), (h - 6) / (v1 - v0)), ox = (w - (u1 - u0) * k) / 2, oy = (h - (v1 - v0) * k) / 2; x.fillStyle = '#fff'; x.beginPath();
  for (const { g, o } of ps) { const d = g.parts.get(KIT); if (!d) continue; const P = (i: number): [number, number] => [ox + (d.pos[i * 3 + axis]! + o[axis] - u0) * k, h - oy - (d.pos[i * 3 + 1]! + o[1] - v0) * k]; for (let i = 0; i < d.idx.length; i += 3) { const a = P(d.idx[i]!), b = P(d.idx[i + 1]!), e = P(d.idx[i + 2]!); if ((b[0] - a[0]) * (e[1] - a[1]) - (b[1] - a[1]) * (e[0] - a[0]) < 0) continue; x.moveTo(a[0], a[1]); x.lineTo(b[0], b[1]); x.lineTo(e[0], e[1]); } } x.fill(); x.strokeStyle = '#fff'; x.lineWidth = 0.7; x.stroke();
  const url = c.toDataURL(); cache.set(key, url); return url;
}
export const weaponIcon = (id: WeaponId, atts: readonly AttachmentId[] = []) => silhouette(`w${id}${[...atts].sort().join()}`, () => { const m = buildGun(id, atts); return [{ g: m.body, o: [0, 0, 0] }, { g: m.bolt, o: [0, 0, 0] }, ...(id === 'breacher' ? [] : [{ g: m.mag, o: m.magAt }])]; }, 2, 420, 130);
export const equipIcon = (id: EquipId) => silhouette(`e${id}`, () => [{ g: buildEquip(id), o: [0, 0, 0] }], 0, 96, 96);
const P: Record<SupportId | 'melee' | 'world' | 'skull' | 'head', string> = {
  recon: '<path d="M32 32 L52 12"/><circle cx="32" cy="32" r="5" fill="#fff"/><path d="M32 18a14 14 0 1 0 14 14"/><path d="M32 8a24 24 0 1 0 24 24"/>', ammopod: '<rect x="10" y="24" width="44" height="28" rx="3"/><path d="M10 34h44M22 24v-8h20v8"/><path d="M26 40v6M32 40v6M38 40v6"/>',
  drone: '<rect x="24" y="26" width="16" height="12" rx="4" fill="#fff"/><path d="M24 28L14 20M40 28l10-8M24 37l-10 7M40 37l10 7"/><circle cx="12" cy="18" r="7"/><circle cx="52" cy="18" r="7"/><circle cx="12" cy="46" r="7"/><circle cx="52" cy="46" r="7"/>', mortar: '<path d="M32 6v24M24 22l8 10 8-10"/><path d="M14 46c6-8 30-8 36 0M20 56h24"/><circle cx="32" cy="42" r="3" fill="#fff"/>',
  flight: '<path d="M32 6l5 20 21 13v5l-21-6-2 13 7 5v3l-10-3-10 3v-3l7-5-2-13-21 6v-5l21-13z" fill="#fff" stroke="none"/>', uplink: '<circle cx="32" cy="38" r="5" fill="#fff"/><path d="M32 43v13M22 28a14 14 0 0 1 20 0M14 20a25 25 0 0 1 36 0"/>', melee: '<path d="M14 50L42 22l8-12-12 8L10 46zM18 38l8 8" fill="#fff"/>', world: '<circle cx="32" cy="32" r="18"/><path d="M20 44l24-24"/>', skull: '<path d="M32 8c-13 0-21 9-21 20 0 7 3 12 8 15v9h26v-9c5-3 8-8 8-15C53 17 45 8 32 8z" fill="#fff" stroke="none"/><circle cx="24" cy="30" r="5" fill="#111" stroke="none"/><circle cx="40" cy="30" r="5" fill="#111" stroke="none"/>', head: '<circle cx="32" cy="32" r="16"/><path d="M32 6v14M32 44v14M6 32h14M44 32h14"/>',
};
export const glyph = (id: keyof typeof P) => `data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" fill="none" stroke="#fff" stroke-width="4" stroke-linecap="round" stroke-linejoin="round">${P[id]}</svg>`)}`;
