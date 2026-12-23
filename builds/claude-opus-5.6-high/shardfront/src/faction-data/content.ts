import type { AbilityDef, EntityDef, FactionDef, TechDef } from './types';

type RawEntity = Partial<EntityDef> & Pick<EntityDef, 'id' | 'faction' | 'kind' | 'name' | 'role' | 'desc' | 'tags' | 'hp' | 'ore' | 'time' | 'sight' | 'radius' | 'hotkey'>;

export const FACTIONS: Record<string, FactionDef> = {
  helix: {
    id: 'helix', name: 'Helix Directorate', short: 'Directorate',
    tagline: 'Hold the line. Then move it.',
    blurb: 'Industrial expeditionaries in modular walkers. Durable firing lines, braced rifles and siege guns that reward setting up first.',
    traits: ['Builders weld on site; several weld faster', 'Grid Pylons project construction fields', 'Mender Rigs repair between fights'],
    worker: 'fabricator', scout: 'kestrel', hq: 'corerelay', supply: 'gridpylon', barracks: 'assemblybay', tech: 'signalfoundry', tap: 'fluxtap', turret: 'sentryarc', builderStays: true,
  },
  chorus: {
    id: 'chorus', name: 'Verdant Chorus', short: 'Chorus',
    tagline: 'Everything it touches takes root.',
    blurb: 'A bio-synthetic ecology that spreads through living root zones. Fast, regenerating, and at its best attacking from two sides.',
    traits: ['Structures grow alone once germinated', 'Units heal and hurry on rooted ground', 'Tenders Rootstep between groves'],
    worker: 'tender', scout: 'glimmerwing', hq: 'heartgrove', supply: 'rootnode', barracks: 'broodhollow', tech: 'memorybloom', tap: 'fluxroot', turret: 'needlepod', builderStays: false,
  },
};

export const ABILITY_LIST: AbilityDef[] = [
  { id: 'weld', name: 'Emergency Weld', desc: 'Restores 60 hit points to a friendly structure over 4 seconds.', target: 'structure', flux: 15, cooldown: 8, range: 3, duration: 4 },
  { id: 'spike', name: 'Sensor Spike', desc: 'Plants a cloaked sensor that watches a small area for 45 seconds. Glimmerwings can reveal it.', target: 'ground', flux: 10, cooldown: 25, range: 9, radius: 10, duration: 45 },
  { id: 'brace', name: 'Brace', desc: 'Lock the legs: +3 range, but movement drops to 30%. Toggle.', target: 'none', toggle: true, cooldown: 1 },
  { id: 'emplace', name: 'Emplace', desc: 'Deploy here and stay deployed, ready to fire. Toggle.', target: 'none', toggle: true, cooldown: 1 },
  { id: 'rootstep', name: 'Rootstep', desc: 'Travel instantly from one friendly grove to another. Must start within 6 of a Heartgrove or Root Node.', target: 'grove', cooldown: 25, range: 6 },
  { id: 'curl', name: 'Curl', desc: 'Close the shell: cannot move or attack, takes 65% less damage from the front. Toggle.', target: 'none', toggle: true, cooldown: 1.5 },
  { id: 'mend', name: 'Mend Spores', desc: 'Heals friendly living units in the area for 50 over 5 seconds.', target: 'ground', energy: 40, cooldown: 2, range: 9, radius: 4, duration: 5 },
  { id: 'silence', name: 'Hush Patch', desc: 'After a 1 second warning, silences the area for 6 seconds: no abilities, repairs or Aegis shields.', target: 'ground', energy: 55, cooldown: 4, range: 10, radius: 4.5, duration: 6 },
];

export const RAW_ENTITIES: RawEntity[] = [
  // ─── Helix Directorate units ───────────────────────────────────────────
  {
    id: 'fabricator', faction: 'helix', kind: 'unit', name: 'Fabricator', role: 'Worker',
    desc: 'Mines, builds and repairs. Everything starts here.', strong: 'Economy', weak: 'Any attacker',
    tags: ['light', 'mech', 'worker'], hp: 50, ore: 50, time: 11, sight: 9, radius: 0.55, hotkey: 'Q', supply: 1, speed: 5.2, turn: 12, accel: 26, worker: true, value: 0,
    weapon: { name: 'Fusion cutter', kind: 'melee', dmg: 4, period: 1, windup: 0.2, range: 0.4 }, abilities: ['weld'],
  },
  {
    id: 'kestrel', faction: 'helix', kind: 'unit', name: 'Kestrel', role: 'Scout',
    desc: 'Fast wheeled scout with long sight. Plants Sensor Spikes.', strong: 'Scouting, chasing workers', weak: 'Bulwark, Sporecaster',
    tags: ['light', 'mech'], hp: 70, ore: 60, time: 13, sight: 15, radius: 0.65, hotkey: 'W', supply: 1, speed: 8.6, turn: 7, accel: 16, value: 40,
    weapon: { name: 'Twin stub guns', kind: 'bullet', dmg: 5, period: 0.8, windup: 0.1, range: 6, speed: 34, bonus: { worker: 3 } }, abilities: ['spike'],
  },
  {
    id: 'bulwark', faction: 'helix', kind: 'unit', name: 'Bulwark', role: 'Line rifle',
    desc: 'Dependable rifle walker. Brace before the enemy arrives.', strong: 'Thornling, light units', weak: 'Carapace Guard, siege',
    tags: ['light', 'mech'], hp: 115, armor: 1, ore: 80, time: 15, sight: 11, radius: 0.75, hotkey: 'E', supply: 2, speed: 4.3, turn: 9, accel: 18, value: 80,
    weapon: { name: 'Slug rifle', kind: 'bullet', dmg: 10, period: 0.95, windup: 0.12, range: 8, speed: 40, bonus: { light: 3 } }, abilities: ['brace'],
  },
  {
    id: 'arclancer', faction: 'helix', kind: 'unit', name: 'Arc Lancer', role: 'Anti-armor',
    desc: 'Slow walker with a lance that passes through one light unit and keeps going.', strong: 'Carapace Guard, Crownbeast', weak: 'Thornling swarms',
    tags: ['armored', 'mech'], hp: 135, armor: 1, ore: 110, flux: 35, time: 21, sight: 11, radius: 0.85, hotkey: 'R', supply: 3, speed: 3.6, turn: 6, accel: 14, value: 150, requires: ['signalfoundry'],
    weapon: { name: 'Arc lance', kind: 'lance', dmg: 24, period: 2, windup: 0.45, range: 9.5, speed: 46, bonus: { armored: 24, massive: 12 }, pierceLight: true },
  },
  {
    id: 'menderrig', faction: 'helix', kind: 'unit', name: 'Mender Rig', role: 'Support',
    desc: 'Repairs nearby machines automatically while its charge lasts. Unarmed.', strong: 'Keeping a line alive', weak: 'Hush Patch, flanks',
    tags: ['light', 'mech'], hp: 95, ore: 75, flux: 40, time: 20, sight: 10, radius: 0.8, hotkey: 'A', supply: 2, speed: 4.6, turn: 6, accel: 14, energy: 100, value: 90, requires: ['signalfoundry'],
  },
  {
    id: 'mortarcrawler', faction: 'helix', kind: 'unit', name: 'Mortar Crawler', role: 'Siege',
    desc: 'Deploys, then lobs shells over any terrain. Shells also hurt friends at half strength.', strong: 'Structures, clumped units', weak: 'Anything that gets close',
    tags: ['armored', 'mech'], hp: 150, armor: 1, ore: 150, flux: 80, time: 28, sight: 11, radius: 1.1, hotkey: 'S', supply: 4, speed: 3.2, turn: 4, accel: 9, value: 230, requires: ['siege'],
    weapon: { name: 'Siege mortar', kind: 'shell', dmg: 42, period: 3.4, windup: 0.35, range: 17, minRange: 6, speed: 15, splash: 2.4, bonus: { structure: 45 }, setup: 1.5, groundOnly: true }, abilities: ['emplace'],
  },
  {
    id: 'aegisframe', faction: 'helix', kind: 'unit', name: 'Aegis Frame', role: 'Heavy',
    desc: 'Its frontal shield soaks 220 projectile damage and recovers out of combat. Flank it.', strong: 'Sporecaster, Bulwark', weak: 'Melee, flanks, Hush Patch',
    tags: ['armored', 'massive', 'mech'], hp: 420, armor: 3, ore: 260, flux: 140, time: 40, sight: 11, radius: 1.35, hotkey: 'D', supply: 6, speed: 3.3, turn: 2.8, accel: 8, shield: 220, value: 420, requires: ['lattice'],
    weapon: { name: 'Rotary driver', kind: 'bullet', dmg: 17, period: 0.6, windup: 0.1, range: 7, speed: 38 },
  },
  // ─── Helix structures ──────────────────────────────────────────────────
  {
    id: 'corerelay', faction: 'helix', kind: 'structure', name: 'Core Relay', role: 'Headquarters',
    desc: 'Builds Fabricators and receives resources. Lose your last one and the match is over.',
    tags: ['structure', 'armored', 'mech'], hp: 2600, armor: 4, ore: 400, time: 60, sight: 13, radius: 3.5, hotkey: 'Q', size: 7, supplyGiven: 16, dropoff: true, field: 17, produces: ['fabricator'], value: 0,
  },
  {
    id: 'gridpylon', faction: 'helix', kind: 'structure', name: 'Grid Pylon', role: 'Supply',
    desc: '+10 supply, and projects a field that other structures can be built in.',
    tags: ['structure', 'light', 'mech'], hp: 480, armor: 2, ore: 80, time: 16, sight: 9, radius: 1.5, hotkey: 'W', size: 3, supplyGiven: 10, field: 13,
  },
  {
    id: 'assemblybay', faction: 'helix', kind: 'structure', name: 'Assembly Bay', role: 'Production',
    desc: 'Assembles every Directorate combat unit.',
    tags: ['structure', 'armored', 'mech'], hp: 1250, armor: 4, ore: 150, time: 30, sight: 9, radius: 2.5, hotkey: 'E', size: 5, requires: ['corerelay'], produces: ['kestrel', 'bulwark', 'arclancer', 'menderrig', 'mortarcrawler', 'aegisframe'],
  },
  {
    id: 'fluxtap', faction: 'helix', kind: 'structure', name: 'Flux Tap', role: 'Extractor',
    desc: 'Caps a Flux vent. Assign up to three workers to it.',
    tags: ['structure', 'light', 'mech'], hp: 560, armor: 2, ore: 60, time: 15, sight: 7, radius: 1.5, hotkey: 'R', size: 3, tap: true,
  },
  {
    id: 'signalfoundry', faction: 'helix', kind: 'structure', name: 'Signal Foundry', role: 'Technology',
    desc: 'Unlocks Lancers and Menders, researches upgrades and one of two doctrines.',
    tags: ['structure', 'armored', 'mech'], hp: 1000, armor: 4, ore: 150, flux: 60, time: 32, sight: 9, radius: 2.5, hotkey: 'A', size: 5, requires: ['assemblybay'], researches: ['h.atk1', 'h.atk2', 'h.atk3', 'h.arm1', 'h.arm2', 'h.arm3', 'siege', 'lattice'],
  },
  {
    id: 'sentryarc', faction: 'helix', kind: 'structure', name: 'Sentry Arc', role: 'Defense',
    desc: 'Heavy repeater with a fixed firing cone. Face it the right way.',
    tags: ['structure', 'light', 'mech'], hp: 560, armor: 3, ore: 125, time: 20, sight: 11, radius: 1, hotkey: 'S', size: 2, requires: ['assemblybay'], value: 130,
    weapon: { name: 'Sentry repeater', kind: 'bullet', dmg: 16, period: 0.6, windup: 0.05, range: 9.5, speed: 42, cone: 1.05 },
  },
  // ─── Verdant Chorus units ──────────────────────────────────────────────
  {
    id: 'tender', faction: 'chorus', kind: 'unit', name: 'Tender', role: 'Worker',
    desc: 'Harvests and germinates structures, then leaves them to grow.', strong: 'Economy, relocation', weak: 'Any attacker',
    tags: ['light', 'bio', 'worker'], hp: 45, ore: 50, time: 11, sight: 9, radius: 0.55, hotkey: 'Q', supply: 1, speed: 5.4, turn: 14, accel: 30, worker: true, value: 0,
    weapon: { name: 'Thorn jab', kind: 'melee', dmg: 4, period: 1, windup: 0.2, range: 0.4 }, abilities: ['rootstep'],
  },
  {
    id: 'glimmerwing', faction: 'chorus', kind: 'unit', name: 'Glimmerwing', role: 'Scout',
    desc: 'Drifts over cliffs and chasms. Unarmed. Reveals cloaked Sensor Spikes.', strong: 'Scouting, detection', weak: 'Needle Pod, any ranged unit',
    tags: ['light', 'bio', 'hover'], hp: 45, ore: 60, time: 14, sight: 14, radius: 0.6, hotkey: 'W', supply: 1, speed: 7.8, turn: 9, accel: 14, hover: true, value: 10,
  },
  {
    id: 'thornling', faction: 'chorus', kind: 'unit', name: 'Thornling', role: 'Melee screen',
    desc: 'Cheap and quick. Smells damage: runs 30% faster near wounded enemies.', strong: 'Arc Lancer, siege, workers', weak: 'Bulwark, Sentry Arc',
    tags: ['light', 'bio'], hp: 72, ore: 45, time: 9, sight: 9, radius: 0.55, hotkey: 'E', supply: 1, speed: 6.3, turn: 14, accel: 34, value: 46,
    weapon: { name: 'Hook claws', kind: 'melee', dmg: 10, period: 0.75, windup: 0.18, range: 0.5 },
  },
  {
    id: 'sporecaster', faction: 'chorus', kind: 'unit', name: 'Sporecaster', role: 'Skirmisher',
    desc: 'Ranged attacker whose spores slow the target by 25%. Made for kiting.', strong: 'Bulwark, slow armor', weak: 'Aegis Frame, siege',
    tags: ['light', 'bio'], hp: 100, ore: 85, flux: 10, time: 16, sight: 11, radius: 0.7, hotkey: 'R', supply: 2, speed: 4.9, turn: 12, accel: 24, value: 95,
    weapon: { name: 'Spore bolt', kind: 'bullet', dmg: 14, period: 1.2, windup: 0.2, range: 8.5, speed: 24, slow: { mult: 0.75, time: 1.5 } },
  },
  {
    id: 'carapace', faction: 'chorus', kind: 'unit', name: 'Carapace Guard', role: 'Tank',
    desc: 'Plated wall of a creature. Curl to shrug off frontal fire.', strong: 'Bulwark, Sentry Arc', weak: 'Arc Lancer, siege',
    tags: ['armored', 'bio'], hp: 260, armor: 2, ore: 120, flux: 25, time: 22, sight: 9, radius: 1, hotkey: 'A', supply: 3, speed: 4.1, turn: 7, accel: 16, value: 150, requires: ['memorybloom'],
    weapon: { name: 'Shell slam', kind: 'melee', dmg: 18, period: 1.2, windup: 0.3, range: 0.7, bonus: { light: 4 } }, abilities: ['curl'],
  },
  {
    id: 'bloomsage', faction: 'chorus', kind: 'unit', name: 'Bloom Sage', role: 'Support',
    desc: 'Heals groups with Mend Spores and shuts down casters with a Hush Patch.', strong: 'Mender Rig, Aegis Frame', weak: 'Kestrel, flanks',
    tags: ['light', 'bio'], hp: 85, ore: 90, flux: 60, time: 24, sight: 11, radius: 0.7, hotkey: 'S', supply: 2, speed: 4.4, turn: 9, accel: 18, energy: 100, value: 120, requires: ['memorybloom'],
    weapon: { name: 'Pollen dart', kind: 'bullet', dmg: 6, period: 1.3, windup: 0.2, range: 7, speed: 24 }, abilities: ['mend', 'silence'],
  },
  {
    id: 'riftstag', faction: 'chorus', kind: 'unit', name: 'Rift Stag', role: 'Artillery',
    desc: 'Mobile artillery. Ground erupts a moment after the call, so moving targets can dodge.', strong: 'Sentry Arc, braced lines', weak: 'Kestrel, anything close',
    tags: ['armored', 'bio'], hp: 150, armor: 0, ore: 160, flux: 85, time: 29, sight: 11, radius: 1.15, hotkey: 'D', supply: 4, speed: 4.4, turn: 6, accel: 14, value: 230, requires: ['rift'],
    weapon: { name: 'Rift eruption', kind: 'eruption', dmg: 40, period: 3, windup: 0.5, range: 14, minRange: 3, delay: 0.9, splash: 2.2, bonus: { structure: 28 }, groundOnly: true },
  },
  {
    id: 'crownbeast', faction: 'chorus', kind: 'unit', name: 'Crownbeast', role: 'Assault',
    desc: 'Late assault unit. Its aura regenerates allies that are out of combat.', strong: 'Aegis Frame, structures', weak: 'Arc Lancer',
    tags: ['armored', 'massive', 'bio'], hp: 560, armor: 2, ore: 280, flux: 150, time: 42, sight: 11, radius: 1.4, hotkey: 'F', supply: 6, speed: 4.2, turn: 5, accel: 13, value: 430, requires: ['crown'],
    weapon: { name: 'Crown sweep', kind: 'melee', dmg: 38, period: 1.3, windup: 0.35, range: 1, splash: 1.8, bonus: { structure: 14 } },
  },
  // ─── Chorus structures ─────────────────────────────────────────────────
  {
    id: 'heartgrove', faction: 'chorus', kind: 'structure', name: 'Heartgrove', role: 'Headquarters',
    desc: 'Grows Tenders and receives resources. Lose your last one and the match is over.',
    tags: ['structure', 'armored', 'bio'], hp: 2400, armor: 4, ore: 400, time: 62, sight: 13, radius: 3.5, hotkey: 'Q', size: 7, supplyGiven: 16, dropoff: true, field: 18, produces: ['tender'], value: 0,
  },
  {
    id: 'rootnode', faction: 'chorus', kind: 'structure', name: 'Root Node', role: 'Supply',
    desc: '+10 supply and spreads the root zone. Must be planted on rooted ground.',
    tags: ['structure', 'light', 'bio'], hp: 440, armor: 2, ore: 75, time: 18, sight: 9, radius: 1.5, hotkey: 'W', size: 3, supplyGiven: 10, field: 15,
  },
  {
    id: 'broodhollow', faction: 'chorus', kind: 'structure', name: 'Brood Hollow', role: 'Production',
    desc: 'Grows every Chorus combat unit.',
    tags: ['structure', 'armored', 'bio'], hp: 1150, armor: 4, ore: 150, time: 32, sight: 9, radius: 2.5, hotkey: 'E', size: 5, requires: ['heartgrove'], produces: ['glimmerwing', 'thornling', 'sporecaster', 'carapace', 'bloomsage', 'riftstag', 'crownbeast'],
  },
  {
    id: 'fluxroot', faction: 'chorus', kind: 'structure', name: 'Flux Root', role: 'Extractor',
    desc: 'Drinks from a Flux vent. Assign up to three workers to it.',
    tags: ['structure', 'light', 'bio'], hp: 520, armor: 2, ore: 60, time: 17, sight: 7, radius: 1.5, hotkey: 'R', size: 3, tap: true,
  },
  {
    id: 'memorybloom', faction: 'chorus', kind: 'structure', name: 'Memory Bloom', role: 'Technology',
    desc: 'Unlocks Guards and Sages, researches upgrades and one of two rites.',
    tags: ['structure', 'armored', 'bio'], hp: 920, armor: 4, ore: 150, flux: 60, time: 34, sight: 9, radius: 2.5, hotkey: 'A', size: 5, requires: ['broodhollow'], researches: ['c.atk1', 'c.atk2', 'c.atk3', 'c.arm1', 'c.arm2', 'c.arm3', 'rift', 'crown'],
  },
  {
    id: 'needlepod', faction: 'chorus', kind: 'structure', name: 'Needle Pod', role: 'Defense',
    desc: 'All-round defense that picks off hovering scouts first.',
    tags: ['structure', 'light', 'bio'], hp: 500, armor: 3, ore: 110, time: 20, sight: 11, radius: 1, hotkey: 'S', size: 2, requires: ['broodhollow'], value: 115,
    weapon: { name: 'Needle volley', kind: 'bullet', dmg: 13, period: 0.75, windup: 0.08, range: 9, speed: 32, bonus: { hover: 14 } },
  },
];

type RawTech = Omit<TechDef, 'idx'>;
const line = (faction: 'helix' | 'chorus', p: string, names: [string, string], hk: [string, string]): RawTech[] =>
  [1, 2, 3].flatMap((n) => [
    { id: `${p}.atk${n}`, faction, name: `${names[0]} ${'I'.repeat(n)}`, desc: `+8% damage for all ${faction === 'helix' ? 'units and Sentry Arcs' : 'units and Needle Pods'}.`, ore: 60 + n * 40, flux: 35 + n * 40, time: 40 + n * 12, requires: n > 1 ? [`${p}.atk${n - 1}`] : [], tier2: n > 1, effect: { attack: 1 }, hotkey: hk[0] },
    { id: `${p}.arm${n}`, faction, name: `${names[1]} ${'I'.repeat(n)}`, desc: 'All units take 6% less damage.', ore: 60 + n * 40, flux: 35 + n * 40, time: 40 + n * 12, requires: n > 1 ? [`${p}.arm${n - 1}`] : [], tier2: n > 1, effect: { armor: 1 }, hotkey: hk[1] },
  ]);

export const RAW_TECHS: RawTech[] = [
  ...line('helix', 'h', ['Coil Tuning', 'Layered Plating'], ['Q', 'W']),
  { id: 'siege', faction: 'helix', name: 'Siege Doctrine', desc: 'Unlocks the Mortar Crawler and second-tier upgrades.', ore: 100, flux: 75, time: 38, requires: [], doctrine: true, hotkey: 'E' },
  { id: 'lattice', faction: 'helix', name: 'Lattice Doctrine', desc: 'Unlocks the Aegis Frame and second-tier upgrades.', ore: 125, flux: 100, time: 45, requires: [], doctrine: true, hotkey: 'R' },
  ...line('chorus', 'c', ['Venom Memory', 'Bark Memory'], ['Q', 'W']),
  { id: 'rift', faction: 'chorus', name: 'Rite of the Rift', desc: 'Unlocks the Rift Stag and second-tier upgrades.', ore: 100, flux: 75, time: 38, requires: [], doctrine: true, hotkey: 'E' },
  { id: 'crown', faction: 'chorus', name: 'Rite of the Crown', desc: 'Unlocks the Crownbeast and second-tier upgrades.', ore: 125, flux: 100, time: 45, requires: [], doctrine: true, hotkey: 'R' },
];
