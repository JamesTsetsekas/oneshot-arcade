export const TICK = 1 / 64
export const RULES = {
  version: 'annex-local-1', buy: 14, action: 85, armed: 35, arm: 3.2, defuse: 8, kitDefuse: 5, recap: 4,
  startingMoney: 800, moneyCap: 12000, swapAfter: 3, winRounds: 4, winMargin: 2, maxRounds: 9,
}
export const WEAPONS = {
  vela: { name: 'P-5 Vela', type: 'Sidearm', cost: 0, damage: 36, interval: .23, mag: 15, reserve: 45, reload: 1.32, speed: 5.2, spread: .005, kick: .017, range: 27, auto: false },
  kite: { name: 'Kite-9', type: 'Submachine gun', cost: 1250, damage: 27, interval: .083, mag: 28, reserve: 84, reload: 1.65, speed: 5, spread: .009, kick: .012, range: 19, auto: true },
  aster: { name: 'Aster 4', type: 'Carbine', cost: 2650, damage: 40, interval: .112, mag: 24, reserve: 72, reload: 1.94, speed: 4.7, spread: .003, kick: .015, range: 36, auto: true },
  sable: { name: 'Sable DMR', type: 'Precision rifle', cost: 3100, damage: 61, interval: .38, mag: 10, reserve: 30, reload: 2.1, speed: 4.35, spread: .002, kick: .032, range: 55, auto: false },
} as const
export type WeaponId = keyof typeof WEAPONS
export const EQUIPMENT = {
  vest: { name: 'Composite vest', cost: 650 },
  kit: { name: 'Disarm tool', cost: 400 },
  veil: { name: 'Veil canister', cost: 300 },
} as const
export type EquipmentId = keyof typeof EQUIPMENT
export type Item = WeaponId | EquipmentId
export const RECOIL = [0, -.24, -.36, -.17, .18, .48, .55, .36, -.08, -.5, -.56, -.3]
