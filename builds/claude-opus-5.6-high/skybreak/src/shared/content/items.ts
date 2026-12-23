export type UseKind = 'heal' | 'throw' | 'grapple' | 'beacon';

export interface ItemDef {
  id: number; name: string; short: string; kind: UseKind; stack: number; useTime: number; slow: number; interruptible: boolean;
  desc: string; rarity: number;
}

export const I_MED = 0, I_TRAUMA = 1, I_FLASK = 2, I_CELL = 3, I_MIST = 4, I_GRAPPLE = 5, I_BEACON = 6, I_ORB = 7;

export const ITEMS: readonly ItemDef[] = [
  { id: 0, name: 'Med Injector', short: 'Med', kind: 'heal', stack: 4, useTime: 3, slow: 0.62, interruptible: false, desc: 'Restores 35 Health', rarity: 0 },
  { id: 1, name: 'Trauma Kit', short: 'Trauma', kind: 'heal', stack: 2, useTime: 7, slow: 0.35, interruptible: true, desc: 'Restores Health to 100. Damage cancels it', rarity: 2 },
  { id: 2, name: 'Shield Flask', short: 'Flask', kind: 'heal', stack: 4, useTime: 2.5, slow: 0.62, interruptible: false, desc: 'Adds 25 Reserve Shield, max 50', rarity: 1 },
  { id: 3, name: 'Aegis Cell', short: 'Cell', kind: 'heal', stack: 2, useTime: 3, slow: 0.62, interruptible: false, desc: 'Starts Aegis recharge at once', rarity: 1 },
  { id: 4, name: 'Mist Capsule', short: 'Mist', kind: 'throw', stack: 2, useTime: 0.35, slow: 0.9, interruptible: false, desc: 'Throws a cloud that blocks sight for 12 s', rarity: 1 },
  { id: 5, name: 'Grapple Spool', short: 'Grapple', kind: 'grapple', stack: 3, useTime: 0.15, slow: 1, interruptible: false, desc: 'Pulls you to a surface up to 38 m away', rarity: 2 },
  { id: 6, name: 'Echo Beacon', short: 'Beacon', kind: 'beacon', stack: 2, useTime: 0.6, slow: 0.85, interruptible: false, desc: 'Shows recent footprints within 45 m for 8 s', rarity: 2 },
  { id: 7, name: 'Wind Orb', short: 'Orb', kind: 'throw', stack: 3, useTime: 0.35, slow: 0.9, interruptible: false, desc: 'Blast that shoves everyone nearby', rarity: 1 },
];

export const VITALS = {
  health: 100, aegis: 50, reserve: 50, aegisDelay: 8, aegisRate: 10,
  med: 35, flask: 25,
} as const;

export const THROW = { speed: 21, gravity: 15, mistRadius: 5.5, mistTime: 12, orbRadius: 6.5, orbPush: 16, orbDamage: 12, fuse: 1.6 } as const;
export const GRAPPLE = { range: 38, speed: 24, maxTime: 2.2 } as const;
export const BEACON = { radius: 45, time: 8, memory: 20 } as const;

/** A slot stack. k=0 weapon (n = rounds in magazine), k=1 item (n = stack count), k=2 loose ammo (world only). */
export interface Stack { k: 0 | 1 | 2; id: number; r: number; n: number }
