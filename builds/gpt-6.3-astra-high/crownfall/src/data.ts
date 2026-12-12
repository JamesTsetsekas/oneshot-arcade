export type Point = { x: number; z: number }
export const pos = (x: number, z: number) => ({ x, z })
export const dist = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.z - b.z)
export const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v))
export const along = (a: Point, b: Point, d: number) => {
  const m = d / (dist(a, b) || 1)
  return pos(a.x + (b.x - a.x) * m, a.z + (b.z - a.z) * m)
}
export const laneZ = (x: number, l: number) =>
  l * (15 + 1.7 * Math.sin((x + 4 * l) * 0.13)) * clamp((45 - Math.abs(x)) / 16, 0, 1)
export const home = (team: number) => pos(-49 * team, 0)
export const points = [-1, 1]
export const bushes = [
  pos(-7, -10),
  pos(7, 10),
  pos(7, -10),
  pos(-7, 10),
  pos(-18, 20),
  pos(18, -20),
  pos(-24, -10),
  pos(24, 10),
]
export const brush = (p: Point) => bushes.findIndex((b) => dist(b, p) < 2.2)
export type Skill = {
  name: string
  desc: string
  kind: string
  icon: string
  cd: number
  range: number
  power: number
  radius: number
}
const skill = (
  name: string,
  desc: string,
  kind: string,
  icon: string,
  cd: number,
  range: number,
  power: number,
  radius: number,
): Skill => ({ name, desc, kind, icon, cd, range, power, radius })
function hero(
  name: string,
  title: string,
  role: string,
  color: string,
  hp: number,
  atk: number,
  range: number,
  passive: string,
  trait: string,
  skills: Skill[],
) {
  return { name, title, role, color, hp, atk, range, passive, trait, skills }
}
export const heroes = [
  hero(
    'Brannoch',
    'Bastion Mason',
    'Vanguard',
    '#58ccfb',
    1120,
    66,
    2.6,
    'Set in Stone',
    'Gain 25 armor after 3 seconds in close combat.',
    [
      skill('Fault Hammer', 'Smash forward and slow foes.', 'cone', 'hammer', 5, 5, 145, 3),
      skill('Rampart Fold', 'Shield yourself for 4 seconds.', 'shield', 'shield', 11, 0, 230, 0),
      skill('Anchor Line', 'Lunge and gain a shield.', 'dash', 'hook', 8, 6, 95, 2),
      skill('Citybreaker', 'Leap into a delayed stunning blast.', 'leap', 'quake', 31, 9, 330, 4.8),
    ],
  ),
  hero(
    'Suri Vale',
    'Ember Courier',
    'Marksman',
    '#ff8141',
    810,
    84,
    7.4,
    'Hot Route',
    'Travel 12 m to ignite your next attack for 50% bonus damage.',
    [
      skill(
        'Ricochet Bolt',
        'Fire a piercing bolt that arcs to a nearby foe.',
        'bolt',
        'arrow',
        4,
        12,
        165,
        0.8,
      ),
      skill('Slipstream', 'Dash and accelerate nearby allies.', 'dash', 'wind', 8, 5, 65, 2),
      skill('Parcel Charge', 'Plant an explosive charge at the cursor.', 'bomb', 'fire', 7, 9, 205, 3.1),
      skill('Redline Delivery', 'Wind up a long, devastating beam.', 'beam', 'meteor', 28, 19, 470, 1.5),
    ],
  ),
  hero(
    'Oru',
    'Choir of Moths',
    'Support',
    '#57edcf',
    890,
    64,
    6.7,
    'Shared Wing',
    'Your shields restore 20% of their strength as health.',
    [
      skill('Luminous Swarm', 'Pierce foes with a swarm of light.', 'bolt', 'wing', 4, 11, 140, 1.1),
      skill('Hush Field', 'Create a slowing field of moths.', 'field', 'moon', 10, 8, 48, 4),
      skill('Guiding Draft', 'Shield and haste nearby allies.', 'aid', 'wind', 9, 0, 172, 7),
      skill('Night Migration', 'Root enemies and shield allies in a wave.', 'beam', 'star', 30, 13, 300, 3),
    ],
  ),
  hero(
    'Kesh',
    'Mirebound',
    'Fighter',
    '#b0eb60',
    1030,
    80,
    2.8,
    'Predator’s Patience',
    'Recover 12% of basic attack damage against living targets.',
    [
      skill('Reed Cleaver', 'Slash in an arc twice.', 'cone', 'blade', 5, 5, 110, 3),
      skill('Bogskin', 'Shield yourself and slow nearby foes.', 'shield', 'shield', 10, 0, 215, 4),
      skill('Sinkstep', 'Dash, then strike faster for 4 seconds.', 'dash', 'claw', 8, 6, 110, 2.5),
      skill('Fen Claim', 'Swamp the ground, slowing and hurting foes.', 'field', 'wave', 27, 8, 116, 5),
    ],
  ),
  hero(
    'Ilyra Quill',
    'Archive Exile',
    'Artillery',
    '#bc92ff',
    780,
    65,
    7,
    'Margin Notes',
    'Every third spell hit on a target deals 80 extra damage.',
    [
      skill('Linebreak', 'Launch a piercing line of ink.', 'bolt', 'quill', 4, 13, 190, 0.95),
      skill(
        'Footnote',
        'Inscribe a slowing sigil that erupts after a delay.',
        'bomb',
        'star',
        7,
        10,
        218,
        3.6,
      ),
      skill('Redaction', 'Strike and silence foes in a line.', 'beam', 'book', 9, 10, 150, 1.8),
      skill(
        'Final Draft',
        'Call down three widening blasts. The last stuns.',
        'rings',
        'moon',
        32,
        11,
        182,
        5,
      ),
    ],
  ),
  hero(
    'Vey',
    'Glassknife',
    'Assassin',
    '#ff699e',
    850,
    88,
    2.7,
    'Refraction',
    'Passing through brush charges your next attack for 65% extra damage.',
    [
      skill('Shardstep', 'Dash through foes, cutting a path.', 'dash', 'blade', 5, 6, 150, 1.6),
      skill('Mirror Rush', 'Shift forward with a short shield.', 'dash', 'wind', 9, 5, 75, 1.8),
      skill('Cut the Light', 'Slash a cone and disable wards.', 'cone', 'claw', 6, 5, 190, 3),
      skill(
        'Prism Sentence',
        'Blink into an area after a tell and shatter it.',
        'leap',
        'shard',
        25,
        10,
        430,
        3.2,
      ),
    ],
  ),
]
export const talents = [
  ['Flicker', 'Blink up to 5 m.', 'star'],
  ['Renew', 'Heal 30% of your maximum health.', 'heart'],
  ['Gale', 'Gain 50% speed for 6 seconds.', 'wind'],
  ['Aegis', 'Gain a 40% shield for 4 seconds.', 'shield'],
  ['Fervor', 'Double attack speed for 5 seconds.', 'blade'],
  ['Smite', 'Strike a nearby creature for 700 damage.', 'quake'],
]
export type Gear = {
  name: string
  icon: string
  color: string
  cost: number
  desc: string
  hp?: number
  ad?: number
  ap?: number
  speed?: number
  armor?: number
  as?: number
}
export const items: Gear[] = [
  { name: 'Foundry Edge', icon: 'blade', color: '#ec7846', cost: 350, desc: '+19 Attack', ad: 19 },
  { name: 'Sky Opal', icon: 'shard', color: '#9971ed', cost: 350, desc: '+42 Power', ap: 42 },
  { name: 'Bronze Oath', icon: 'shield', color: '#e3ae4a', cost: 350, desc: '+210 Health', hp: 210 },
  { name: 'Riverglass Boots', icon: 'wind', color: '#31cbcf', cost: 600, desc: '+0.85 Speed', speed: 0.85 },
  {
    name: 'Sunspoke Bow',
    icon: 'arrow',
    color: '#fc973c',
    cost: 980,
    desc: '+36 Attack · +32% Rate',
    ad: 36,
    as: 0.32,
  },
  { name: 'Quiet Index', icon: 'book', color: '#bc73fd', cost: 940, desc: '+115 Power', ap: 115 },
  {
    name: 'Kilnheart Plate',
    icon: 'shield',
    color: '#ef6c5a',
    cost: 990,
    desc: '+320 Health · +28 Armor',
    hp: 320,
    armor: 28,
  },
  {
    name: 'Beacon Loom',
    icon: 'wing',
    color: '#52dba8',
    cost: 920,
    desc: '+220 Health · +68 Power',
    hp: 220,
    ap: 68,
  },
  {
    name: 'Rift Splitter',
    icon: 'hammer',
    color: '#4f9aff',
    cost: 1350,
    desc: '+72 Attack · +180 Health',
    ad: 72,
    hp: 180,
  },
  {
    name: 'Astral Lens',
    icon: 'moon',
    color: '#728aff',
    cost: 1300,
    desc: '+155 Power · +0.4 Speed',
    ap: 155,
    speed: 0.4,
  },
  {
    name: 'Dusk Talons',
    icon: 'claw',
    color: '#fa618b',
    cost: 1250,
    desc: '+48 Attack · +55% Rate',
    ad: 48,
    as: 0.55,
  },
  {
    name: 'Gilded Root',
    icon: 'heart',
    color: '#64bd52',
    cost: 1150,
    desc: '+575 Health · +14 Armor',
    hp: 575,
    armor: 14,
  },
]
export const build = (h: number) =>
  [
    [2, 6, 3, 8, 11, 7],
    [0, 4, 3, 10, 8, 6],
    [1, 7, 3, 5, 6, 9],
    [0, 8, 3, 6, 4, 11],
    [1, 5, 3, 9, 7, 6],
    [0, 10, 3, 4, 8, 6],
  ][h]
export const clock = (t: number) => Math.floor(t / 60) + ':' + String(Math.floor(t % 60)).padStart(2, '0')
export const keys = 'QWERDF'
