export const TAU = Math.PI * 2;
export const clamp = (x: number, min: number, max: number) => Math.max(min, Math.min(max, x));
export const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
export const distance = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.z - b.z);
export type Point = { x: number; z: number };

export function random(seed: number) {
  return () => {
    seed |= 0;
    seed = (seed + 0x6d2b79f5) | 0;
    let n = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    n = (n + Math.imul(n ^ (n >>> 7), 61 | n)) ^ n;
    return ((n ^ (n >>> 14)) >>> 0) / 4294967296;
  };
}

export const rarities = [
  { name: "Field", color: "#e1e6e3", symbol: "●" },
  { name: "Tuned", color: "#90e5a0", symbol: "⌃" },
  { name: "Advanced", color: "#74c9ff", symbol: "◆" },
  { name: "Masterwork", color: "#d7a1ff", symbol: "♛" },
  { name: "Prototype", color: "#ffdb84", symbol: "✦" },
] as const;

export const weapons = {
  wayfarer: { name: "Wayfarer Rifle", label: "RIFLE", ammo: "Light", mag: 30, damage: 25, rate: 0.16, range: 66, spread: .018, reload: 1.7, pellets: 1 },
  tempest: { name: "Tempest Carbine", label: "CARBINE", ammo: "Light", mag: 28, damage: 19, rate: 0.112, range: 48, spread: .025, reload: 1.6, pellets: 1 },
  breakwater: { name: "Breakwater Scattergun", label: "SCATTERGUN", ammo: "Shell", mag: 5, damage: 14, rate: .82, range: 24, spread: .103, reload: 2.2, pellets: 8 },
  coil: { name: "Coil Shotgun", label: "SHOTGUN", ammo: "Shell", mag: 6, damage: 11, rate: .42, range: 20, spread: .115, reload: 2, pellets: 7 },
  needler: { name: "Needler SMG", label: "SMG", ammo: "Light", mag: 36, damage: 15, rate: .093, range: 33, spread: .036, reload: 1.55, pellets: 1 },
  sundial: { name: "Sundial DMR", label: "DMR", ammo: "Heavy", mag: 12, damage: 43, rate: .35, range: 108, spread: .011, reload: 1.85, pellets: 1 },
  longwake: { name: "Longwake Rail", label: "RAIL", ammo: "Heavy", mag: 5, damage: 66, rate: .95, range: 148, spread: .006, reload: 2.3, pellets: 1 },
  harbor: { name: "Harbor Pistol", label: "SIDEARM", ammo: "Light", mag: 15, damage: 24, rate: .27, range: 43, spread: .025, reload: 1.25, pellets: 1 },
  gale: { name: "Gale Launcher", label: "LAUNCHER", ammo: "Charge", mag: 4, damage: 34, rate: .74, range: 52, spread: .012, reload: 2.15, pellets: 1 },
} as const;

export const supplies = {
  med: { name: "Med Injector", label: "HEALTH", duration: 2.3, cap: 4, color: "#ff9d91" },
  flask: { name: "Shield Flask", label: "RESERVE", duration: 2, cap: 4, color: "#85dbff" },
  cell: { name: "Aegis Cell", label: "AEGIS", duration: 1.6, cap: 2, color: "#bfaaff" },
  grapple: { name: "Grapple Spool", label: "TRAVERSAL", duration: 0, cap: 3, color: "#f9d888" },
} as const;

export type WeaponId = keyof typeof weapons;
export type SupplyId = keyof typeof supplies;
export type Ammo = typeof weapons[WeaponId]["ammo"];
export type LootItem = { kind: "weapon"; id: WeaponId; tier: number; mag: number } | { kind: "supply"; id: SupplyId; count: number };
export const weaponIds = Object.keys(weapons) as WeaponId[];
export const ammoCaps: Record<Ammo, number> = { Light: 240, Shell: 48, Heavy: 80, Charge: 18 };
export const gun = (id: WeaponId, tier = 0): LootItem => ({ kind: "weapon", id, tier, mag: weapons[id].mag });
export const supply = (id: SupplyId, count = 1): LootItem => ({ kind: "supply", id, count });
export const itemName = (item: LootItem) => item.kind === "weapon" ? weapons[item.id].name : supplies[item.id].name;
