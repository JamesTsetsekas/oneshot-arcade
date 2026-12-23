export type WeaponId = 'fists' | 'baton' | 'stun' | 'pistol' | 'smg' | 'carbine' | 'shotgun' | 'marksman';
export type GadgetId = 'smoke' | 'chirper';
export type SlotId = 'melee' | 'sidearm' | 'long';
export interface WeaponSpec {
  id: WeaponId; name: string; slot: SlotId; lethal: boolean; damage: number; interval: number; mag: number; reload: number; spread: number; recoil: number;
  range: number; falloff: number; pellets: number; auto: boolean; price: number; ammoPrice: number; ammoPack: number; trust: number; blurb: string; noise: number; zoom: number;
}
const w = (s: Partial<WeaponSpec> & Pick<WeaponSpec, 'id' | 'name' | 'slot' | 'blurb'>): WeaponSpec => ({
  lethal: true, damage: 0, interval: 0.3, mag: 0, reload: 1.5, spread: 0.01, recoil: 0.01, range: 60, falloff: 20, pellets: 1, auto: false, price: 0, ammoPrice: 0, ammoPack: 0, trust: 0, noise: 70, zoom: 0.72, ...s,
});
/** All fictional. Damage is per hit to the torso; head x2.4, limbs x0.65. */
export const WEAPONS: Record<WeaponId, WeaponSpec> = {
  fists: w({ id: 'fists', name: 'Bare hands', slot: 'melee', lethal: false, damage: 14, interval: 0.5, range: 1.5, blurb: 'Shove first, apologise later.' }),
  baton: w({ id: 'baton', name: 'Courier baton', slot: 'melee', lethal: false, damage: 36, interval: 0.55, range: 1.9, blurb: 'Collapsible. Nonlethal. Persuasive.' }),
  stun: w({ id: 'stun', name: 'Hush stun projector', slot: 'sidearm', lethal: false, damage: 100, interval: 0.9, mag: 3, reload: 2.1, spread: 0.004, recoil: 0.012, range: 19, falloff: 19, ammoPrice: 40, ammoPack: 6, noise: 9, blurb: 'Drops one target for a while. Nobody dies.' }),
  pistol: w({ id: 'pistol', name: 'Tern compact', slot: 'sidearm', damage: 27, interval: 0.17, mag: 12, reload: 1.35, spread: 0.012, recoil: 0.018, range: 70, falloff: 24, price: 450, ammoPrice: 30, ammoPack: 24, trust: 1, blurb: 'Small, honest, loud.' }),
  smg: w({ id: 'smg', name: 'Sandpiper machine pistol', slot: 'long', damage: 17, interval: 0.075, mag: 28, reload: 1.8, spread: 0.028, recoil: 0.012, range: 55, falloff: 16, auto: true, price: 1100, ammoPrice: 55, ammoPack: 56, trust: 2, blurb: 'Empties fast. So do streets.' }),
  carbine: w({ id: 'carbine', name: 'Gannet carbine', slot: 'long', damage: 25, interval: 0.11, mag: 30, reload: 2.1, spread: 0.014, recoil: 0.015, range: 120, falloff: 50, auto: true, price: 2200, ammoPrice: 80, ammoPack: 60, trust: 3, zoom: 0.6, blurb: 'Port security surplus.' }),
  shotgun: w({ id: 'shotgun', name: 'Bittern pump', slot: 'long', damage: 13, interval: 0.85, mag: 6, reload: 2.7, spread: 0.055, recoil: 0.05, range: 32, falloff: 10, pellets: 8, price: 1300, ammoPrice: 50, ammoPack: 12, trust: 2, blurb: 'Keep the other end pointed away.' }),
  marksman: w({ id: 'marksman', name: 'Heron marksman rifle', slot: 'long', damage: 72, interval: 0.75, mag: 8, reload: 2.5, spread: 0.002, recoil: 0.04, range: 260, falloff: 160, price: 3100, ammoPrice: 90, ammoPack: 16, trust: 4, zoom: 0.32, blurb: 'Patience, with a scope.' }),
};
export const GADGETS: Record<GadgetId, { id: GadgetId; name: string; price: number; max: number; blurb: string }> = {
  smoke: { id: 'smoke', name: 'Fogbank canister', price: 60, max: 4, blurb: 'Blocks sight lines for twelve seconds.' },
  chirper: { id: 'chirper', name: 'Distraction chirper', price: 35, max: 4, blurb: 'Draws guards; interrupts phone calls.' },
};
