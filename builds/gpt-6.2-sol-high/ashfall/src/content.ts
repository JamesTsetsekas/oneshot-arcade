import type { EnemyKind } from './world.ts'

export type Calling = 'cinder' | 'veil'
export type Slot = 'weapon' | 'ward' | 'coat' | 'boots' | 'charm'
export type Stat = 'power' | 'armor' | 'life' | 'focus' | 'crit' | 'speed'
export type Rarity = 'Worn' | 'Tempered' | 'Inscribed' | 'Relic'
export type Affix = { name: string; stat: Stat; value: number }
export type Item = { id: string; name: string; slot: Slot; rarity: Rarity; level: number; affixes: Affix[]; favorite?: boolean }
export type Skill = {
  id: string; name: string; icon: string; color: string; description: string; cost: number; cooldown: number
  damage: number; range: number; width: number; windup: number; tags: string[]; type: 'cone' | 'line' | 'ring' | 'zone' | 'rush' | 'ward'
}
const skill = (id: string, name: string, icon: string, color: string, description: string, type: Skill['type'], cost: number, cooldown: number, damage: number, range: number, width: number, windup: number, ...tags: string[]): Skill =>
  ({ id, name, icon, color, description, type, cost, cooldown, damage, range, width, windup, tags })

export const callings = {
  cinder: {
    name: 'Cinder Vow', role: 'IRON & EMBER', basic: 'Iron Litany', range: 2.7, damage: 18, health: 132, speed: 6,
    text: 'An armored oathkeeper. Take the fight up close, turn incoming blows into Heat, and answer with sweeping flame.',
    skills: [
      skill('brand', 'Brand Arc', 'arc', '#f29559', 'Sweep a broad arc of flame. Heat adds damage and is consumed on hit.', 'cone', 22, .55, 38, 5.8, .47, .15, 'Ember', 'Sweep'),
      skill('bastion', 'Bastion Step', 'shield', '#7bddc7', 'Rush toward the cursor and gain Guard for two seconds.', 'rush', 9, 5, 21, 5, 2.6, .1, 'Physical', 'Guard'),
      skill('ring', 'Cinder Ring', 'sun', '#efae67', 'Etch a ring at your feet. It erupts after a short delay.', 'ring', 20, 6, 55, 5.3, 0, .58, 'Ember', 'Area'),
      skill('chain', 'Vow Chain', 'chain', '#d3b394', 'Cast a narrow barbed chain that pulls and staggers lesser foes.', 'line', 13, 4.5, 36, 12, 1.1, .21, 'Physical', 'Control'),
      skill('heart', 'Furnace Heart', 'flame', '#ef795a', 'Ignite the furnace. For six seconds, deal more damage and build extra Heat.', 'ward', 15, 15, 0, 0, 0, .12, 'Ember', 'Stance'),
      skill('standard', 'Ashen Standard', 'flag', '#e6cb86', 'Plant a standard at the cursor. The impact staggers enemies and grants Guard.', 'zone', 24, 11, 54, 12, 3.9, .35, 'Physical', 'Guard'),
    ],
  },
  veil: {
    name: 'Veil Ranger', role: 'TRACE & THORN', basic: 'Quickshot', range: 10.8, damage: 15, health: 103, speed: 6.45,
    text: 'A bow hunter of the ashlands. Move between shots to mark your quarry, then burst the Trace or pin the pack in place.',
    skills: [
      skill('volley', 'Splinter Volley', 'arc', '#e7c179', 'Fire a wide fan of arrows. Enemies nearest the bow take extra damage.', 'cone', 21, .65, 30, 9.4, .62, .13, 'Physical', 'Sweep'),
      skill('ghost', 'Ghostline', 'arrow', '#89e4dd', 'Loose a piercing bolt that consumes Trace marks for bonus damage.', 'line', 13, 3.8, 29, 16, 1.2, .13, 'Frost', 'Trace'),
      skill('snare', 'Snare Bloom', 'sun', '#b9a2ed', 'Plant a snare that roots lesser enemies and slows heavy ones.', 'zone', 17, 5.5, 41, 14, 3.4, .48, 'Blight', 'Control'),
      skill('moth', 'Mothcloak', 'moth', '#a9cef1', 'Take on the veil. Gain speed and avoid the next hit within two seconds.', 'ward', 11, 8, 0, 0, 0, .1, 'Utility'),
      skill('flask', 'Backstep Flask', 'flask', '#c2a2f3', 'Leap back from the cursor and leave a bursting Blight flask.', 'rush', 15, 6, 48, 4.8, 3.3, .22, 'Blight', 'Mobility'),
      skill('horizon', 'Horizon Call', 'flag', '#e2cc8d', 'Call a broad line of arrows down the target lane.', 'line', 28, 12, 72, 19, 2.5, .48, 'Physical', 'Area'),
    ],
  },
} satisfies Record<Calling, { name: string; role: string; basic: string; range: number; damage: number; health: number; speed: number; text: string; skills: Skill[] }>

type EnemySpec = { name: string; hp: number; speed: number; range: number; damage: number; windup: number; recover: number; size: number; color: string; pattern: 'circle' | 'lane' | 'fan'; xp: number }
export const enemies: Record<EnemyKind, EnemySpec> = {
  crawler: { name: 'Ash Crawler', hp: 34, speed: 3.9, range: 1.7, damage: 9, windup: .46, recover: .9, size: .73, color: '#ac5146', pattern: 'fan', xp: 14 },
  husk: { name: 'Bell Husk', hp: 83, speed: 2.15, range: 2.8, damage: 24, windup: 1.03, recover: 1.5, size: 1.35, color: '#ad804b', pattern: 'circle', xp: 31 },
  archer: { name: 'Soot Archer', hp: 42, speed: 2.6, range: 9.2, damage: 15, windup: .87, recover: 1.48, size: .94, color: '#c69553', pattern: 'lane', xp: 21 },
  scribe: { name: 'Grave Scribe', hp: 45, speed: 2.1, range: 8.2, damage: 15, windup: .86, recover: 1.49, size: 1.04, color: '#a89adf', pattern: 'circle', xp: 27 },
  mite: { name: 'Lantern Mite', hp: 28, speed: 4.5, range: 1.9, damage: 23, windup: .91, recover: 1.7, size: .62, color: '#ffb446', pattern: 'circle', xp: 16 },
  pilgrim: { name: 'Chain Pilgrim', hp: 68, speed: 2.7, range: 6.7, damage: 18, windup: .85, recover: 1.45, size: 1.22, color: '#ed9a61', pattern: 'lane', xp: 30 },
  warden: { name: 'Archive Warden', hp: 81, speed: 2.45, range: 2.45, damage: 17, windup: .71, recover: 1.16, size: 1.16, color: '#76b7bf', pattern: 'fan', xp: 29 },
  hound: { name: 'Mire Hound', hp: 46, speed: 4.5, range: 3.2, damage: 15, windup: .63, recover: 1.16, size: .87, color: '#b9b274', pattern: 'fan', xp: 21 },
  censer: { name: 'Censer Adept', hp: 57, speed: 2.1, range: 8, damage: 17, windup: .91, recover: 1.3, size: 1, color: '#bd79be', pattern: 'circle', xp: 26 },
  quill: { name: 'Quill Swarm', hp: 42, speed: 3.5, range: 2.3, damage: 11, windup: .51, recover: .91, size: .85, color: '#a4afb8', pattern: 'circle', xp: 17 },
  toll: { name: 'The Toll-Keeper', hp: 387, speed: 2.7, range: 5.2, damage: 29, windup: 1.05, recover: 1.25, size: 2.45, color: '#ff8e4a', pattern: 'fan', xp: 100 },
  engine: { name: 'Orison Engine', hp: 680, speed: 0, range: 15, damage: 32, windup: 1.22, recover: 1.4, size: 3.15, color: '#95eee2', pattern: 'lane', xp: 210 },
  conduit: { name: 'Star Conduit', hp: 62, speed: 0, range: 0, damage: 0, windup: 0, recover: 0, size: 1.28, color: '#d8a3ee', pattern: 'circle', xp: 0 },
}
export const slots: Slot[] = ['weapon', 'ward', 'coat', 'boots', 'charm']
export const statNames: Record<Stat, string> = { power: 'Strike power', armor: 'Armor', life: 'Maximum health', focus: 'Maximum Focus', crit: 'Critical chance', speed: 'Movement speed' }
export const rarities: Rarity[] = ['Worn', 'Tempered', 'Inscribed', 'Relic']
const baseNames: Record<Slot, string[]> = {
  weapon: ['Ferric Edge', 'Cairnbow', 'Vigil Blade', 'Ember Branch', 'Iron Canticle', 'Long Ash'],
  ward: ['Pilgrim Guard', 'Lacquer Seal', 'Hourplate', 'Glass Buckler'],
  coat: ['Weeping Mail', 'Soot Mantle', 'Wardweave', 'Censer Coat'],
  boots: ['Marsh Treads', 'Vault Walkers', 'Cairn Spurs', 'Roadwarden Boots'],
  charm: ['Vesper Dial', 'Wardglass', 'Cinder Locket', 'Comet Shard'],
}
const pools: Record<Slot, Stat[]> = {
  weapon: ['power', 'crit', 'focus'], ward: ['armor', 'life', 'focus'], coat: ['armor', 'life', 'speed'],
  boots: ['speed', 'life', 'crit'], charm: ['focus', 'power', 'crit', 'armor', 'life'],
}
const affixNames: Record<Stat, string[]> = {
  power: ['Edged', 'Graven', 'Cindertouched'], armor: ['Banded', 'Watchful', 'Ironbound'], life: ['Vital', 'Sheltering', 'Oathbound'],
  focus: ['Lucid', 'Vesper', 'Starwise'], crit: ['Keen', 'Unerring', 'Severe'], speed: ['Wayfarer', 'Windward', 'Fleet'],
}
const rollSize: Record<Stat, number> = { power: 5, armor: 5, life: 12, focus: 9, crit: 3, speed: 6 }
export const starter = (calling: Calling): Item => ({ id: 'starter', name: calling === 'cinder' ? 'Oathkeeper Mace' : 'Ashwood Bow', slot: 'weapon', rarity: 'Worn', level: 1, affixes: [{ name: 'Forged', stat: 'power', value: 3 }] })
export function makeItem(random: () => number, id: string, level: number, calling: Calling, veteran: boolean, minimum = 0): Item {
  const roll = random() + (veteran ? .095 : 0)
  const tier = Math.max(minimum, roll > .97 ? 3 : roll > .76 ? 2 : roll > .36 ? 1 : 0)
  const slot = slots[Math.floor(random() * slots.length)]
  const bases = baseNames[slot]
  const name = tier === 3 ? { weapon: calling === 'cinder' ? 'Oath of the Broken Star' : 'Last Light Over Varrow', ward: 'Dawnshield', coat: 'Mantle of the Unburied', boots: 'The Long Road', charm: 'Orison’s Little Heart' }[slot]
    : slot === 'weapon' ? bases[Math.floor(random() * 3) * 2 + (calling === 'veil' ? 1 : 0)] : bases[Math.floor(random() * bases.length)]
  const pool = [...pools[slot]]
  const affixes: Affix[] = []
  for (let i = 0; i <= tier && pool.length; i++) {
    const stat = i === 0 ? pool.shift()! : pool.splice(Math.floor(random() * pool.length), 1)[0]
    const names = affixNames[stat]
    affixes.push({ stat, name: names[Math.floor(random() * names.length)], value: Math.ceil(rollSize[stat] * (.5 + random() * .45 + level * .075 + tier * .18 + (veteran ? .15 : 0))) })
  }
  return { id, name, slot, rarity: rarities[tier], level, affixes }
}
export const xpNeeded = (level: number) => 44 + level * 23


export const relicPower: Record<Slot, string> = {
  weapon: 'Basic attacks that hit generate five extra Focus.',
  ward: 'Take 14% less damage while all three evade charges are ready.',
  coat: 'Mend potions heal 73% of maximum health.',
  boots: 'Evade charges recover in 2.15 seconds.',
  charm: 'Recover two additional Focus per second outside Ember Refuge.',
}
