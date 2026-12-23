export type FactionId = 'helix' | 'chorus';
export type Tag = 'light' | 'armored' | 'massive' | 'bio' | 'mech' | 'structure' | 'hover' | 'worker';

export type WeaponKind = 'melee' | 'bullet' | 'lance' | 'shell' | 'eruption';

export interface WeaponDef {
  name: string;
  kind: WeaponKind;
  dmg: number;
  /** seconds between attacks */
  period: number;
  /** seconds from attack start to release: the readable anticipation */
  windup: number;
  /** edge-to-edge range in world units */
  range: number;
  minRange?: number;
  /** projectile speed in units/s; shells use it for flight time, eruptions ignore it */
  speed?: number;
  /** fixed delay for eruptions */
  delay?: number;
  bonus?: Partial<Record<Tag, number>>;
  splash?: number;
  /** seconds to deploy before the first shot, and to pack up before moving */
  setup?: number;
  pierceLight?: boolean;
  slow?: { mult: number; time: number };
  /** cannot hit hovering units */
  groundOnly?: boolean;
  /** attack can only be aimed inside this half angle of the structure facing, radians */
  cone?: number;
}

export type AbilityTarget = 'none' | 'ground' | 'structure' | 'grove';
export interface AbilityDef {
  id: string;
  name: string;
  desc: string;
  target: AbilityTarget;
  toggle?: boolean;
  flux?: number;
  energy?: number;
  /** seconds */
  cooldown: number;
  range?: number;
  radius?: number;
  duration?: number;
}

export interface EntityDef {
  /** stable numeric index, assigned by index.ts */
  idx: number;
  id: string;
  faction: FactionId;
  kind: 'unit' | 'structure';
  name: string;
  role: string;
  desc: string;
  strong: string;
  weak: string;
  tags: Tag[];
  hp: number;
  armor: number;
  ore: number;
  flux: number;
  /** build time in seconds */
  time: number;
  sight: number;
  /** collision radius for units, half footprint for structures */
  radius: number;
  requires: string[];
  weapon?: WeaponDef;
  abilities: string[];
  hotkey: string;
  /** weight used by the AI when it estimates army strength */
  value: number;

  // units
  supply: number;
  speed: number;
  turn: number;
  accel: number;
  hover: boolean;
  worker: boolean;
  energy: number;
  shield: number;

  // structures
  size: number;
  supplyGiven: number;
  dropoff: boolean;
  /** radius of the construction field / root zone granted when complete */
  field: number;
  tap: boolean;
  produces: string[];
  researches: string[];
}

export interface TechDef {
  idx: number;
  id: string;
  faction: FactionId;
  name: string;
  desc: string;
  ore: number;
  flux: number;
  time: number;
  requires: string[];
  /** any tier-two doctrine must be finished first */
  tier2?: boolean;
  doctrine?: boolean;
  effect?: { attack?: number; armor?: number };
  hotkey: string;
}

export interface FactionDef {
  id: FactionId;
  name: string;
  short: string;
  tagline: string;
  blurb: string;
  traits: string[];
  worker: string;
  scout: string;
  hq: string;
  supply: string;
  barracks: string;
  tech: string;
  tap: string;
  turret: string;
  /** builders must stay on site for the whole construction */
  builderStays: boolean;
}
