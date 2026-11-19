export type Vec = { x: number; z: number };
export type Team = 0 | 1;
export type Lane = 0 | 1;
export type Slot = 0 | 1 | 2 | 3;
export type HeroId = 'brannoch' | 'suri' | 'oru' | 'kesh' | 'ilyra' | 'vey';
export type Shape = 'line' | 'cone' | 'area' | 'self' | 'dash' | 'target';
export interface Skill {
  name: string; icon: string; shape: Shape; range: number; size: number;
  power: number; cost: number; cooldown: number; delay: number; detail: string;
}
export interface Hero {
  id: HeroId; name: string; title: string; role: string; color: string;
  hp: number; attack: number; range: number; speed: number;
  passive: string; passiveDetail: string; kit: [Skill, Skill, Skill, Skill];
}
const skill = (name: string, icon: string, shape: Shape, range: number, size: number,
  power: number, cost: number, cooldown: number, delay: number, detail: string): Skill =>
  ({ name, icon, shape, range, size, power, cost, cooldown, delay, detail });

export const HEROES: Hero[] = [
  { id:'suri', name:'Suri Vale', title:'Ember Courier', role:'Marksman', color:'#f19958', hp:610, attack:62, range:7, speed:5.7,
    passive:'Hot Route', passiveDetail:'Travel to charge your next shot with Ember damage.',
    kit:[
      skill('Ricochet Bolt','bolt','line',14,1,130,22,4.4,.16,'Fire a bolt that can bank off stone.'),
      skill('Slipstream','dash','dash',7,1,0,20,8,.03,'Dash toward the cursor and leave a short allied speed trail.'),
      skill('Parcel Charge','mark','target',10,3.2,161,24,8,.8,'Tag the enemy under your cursor with a timed blast.'),
      skill('Redline Delivery','beam','line',25,2.3,375,48,31,.65,'Wind up a long corridor shot that gains damage with distance.')
    ]},
  { id:'brannoch', name:'Brannoch', title:'Bastion Mason', role:'Vanguard', color:'#dfbc79', hp:910, attack:75, range:2.6, speed:5.1,
    passive:'Set in Stone', passiveDetail:'Gain armor after staying close to enemy heroes.',
    kit:[
      skill('Fault Hammer','fan','cone',7,1,177,24,4.7,.23,'Slam a broad arc and slow enemies inside.'),
      skill('Rampart Fold','wall','area',8,2.2,0,25,12,.22,'Raise a temporary stone barricade that blocks movement and bolts.'),
      skill('Anchor Line','dash','dash',8,1,0,23,10,.12,'Pull toward the cursor and gain a shield.'),
      skill('Citybreaker','crown','area',12,5,350,47,32,.65,'Leap into the marked circle and stun enemies on impact.')
    ]},
  { id:'oru', name:'Oru', title:'Choir of Moths', role:'Controller', color:'#7de3c2', hp:670, attack:54, range:6.5, speed:5.45,
    passive:'Shared Wing', passiveDetail:'When your shield expires unbroken, heal for part of its remainder.',
    kit:[
      skill('Luminous Swarm','beam','line',13,1.3,126,22,4.4,.2,'Send a swarm that hurts enemies and shields allies.'),
      skill('Hush Field','ring','area',12,4.4,110,27,10,.38,'Conjure a pale circle that slows and reduces enemy sight.'),
      skill('Guiding Draft','ward','area',12,4.5,0,23,9,.18,'Grant nearby allies speed and a shield.'),
      skill('Night Migration','fan','line',19,3.1,285,48,31,.57,'Send a wide wave that shields allies and roots enemies.')
    ]},
  { id:'kesh', name:'Kesh', title:'Mirebound', role:'Jungler', color:'#a3c775', hp:810, attack:83, range:2.7, speed:5.5,
    passive:'Predator’s Patience', passiveDetail:'Repeated basic hits on the same target restore health.',
    kit:[
      skill('Reed Cleaver','fan','cone',6,1,186,21,3.9,.16,'Swing twice. The second cut scales with missing health.'),
      skill('Bogskin','shield','self',0,4.5,95,22,10,.12,'Gain a heavy shield, then slow enemies close by.'),
      skill('Sinkstep','dash','dash',8.5,1,98,20,9,.16,'Burrow ahead, damaging enemies at your emergence and gaining speed.'),
      skill('Fen Claim','ring','area',9,6,285,46,29,.5,'Flood a wide area with mire that damages and slows enemies.')
    ]},
  { id:'ilyra', name:'Ilyra Quill', title:'Archive Exile', role:'Artillery', color:'#bda5ff', hp:580, attack:52, range:6.7, speed:5.3,
    passive:'Margin Notes', passiveDetail:'Three distinct spell hits on one target trigger an Arcane burst.',
    kit:[
      skill('Linebreak','beam','line',17,1,169,27,4.7,.22,'Cast a long piercing manuscript line.'),
      skill('Footnote','mark','area',13,3.6,108,24,7,.48,'Inscribe a delayed blast. Your next basic spell carries an extra annotation.'),
      skill('Redaction','wall','line',12,1.9,116,27,10,.26,'Strike a rectangular strip and briefly prevent ability casts.'),
      skill('Final Draft','crown','area',17,5.7,370,49,32,.7,'Open three successive manuscript rings, stunning enemies on the final pulse.')
    ]},
  { id:'vey', name:'Vey', title:'Glassknife', role:'Assassin', color:'#ec91ce', hp:650, attack:79, range:2.9, speed:6,
    passive:'Refraction', passiveDetail:'Brush primes your next attack with a glass shard.',
    kit:[
      skill('Shardstep','bolt','target',9,1,173,22,5.5,.16,'Dash through the targeted enemy and cut them.'),
      skill('Mirror Decoy','dash','dash',8,1,0,21,10,.16,'Slip forward with a brief shield and leave a mirror flare.'),
      skill('Cut the Light','fan','cone',7,1,164,25,7,.2,'Cut a broad arc and extinguish hostile wards in its path.'),
      skill('Prism Sentence','mark','target',13,2,393,46,31,.86,'Mark a hero for a delayed strike. Breaking sight weakens the hit.')
    ]}
];
export const ITEMS = [
  { id:'spoke', name:'Sunspoke Bow', icon:'bolt', color:'#ffc278', cost:370, detail:'+24 attack damage', stat:'attack', value:24 },
  { id:'plate', name:'Kilnheart Plate', icon:'shield', color:'#f18f66', cost:380, detail:'+220 maximum health', stat:'hp', value:220 },
  { id:'index', name:'Quiet Index', icon:'mark', color:'#c7a9ff', cost:360, detail:'+44 Arcane damage on abilities', stat:'power', value:44 },
  { id:'river', name:'Riverglass Boots', icon:'dash', color:'#7bd7da', cost:310, detail:'+1.15 movement speed', stat:'speed', value:1.15 },
  { id:'loom', name:'Beacon Loom', icon:'ward', color:'#86ebad', cost:530, detail:'+135 shield strength', stat:'shield', value:135 },
  { id:'bell', name:'Null Bell', icon:'ring', color:'#ffd78c', cost:530, detail:'+22 defense against all hits', stat:'armor', value:22 },
  { id:'lens', name:'Furnace Lens', icon:'beam', color:'#fa819e', cost:680, detail:'+82 Arcane damage on abilities', stat:'power', value:82 },
  { id:'cage', name:'Skyhook Cage', icon:'wall', color:'#afcbe9', cost:640, detail:'+43 attack damage', stat:'attack', value:43 },
] as const;
export type ItemId = typeof ITEMS[number]['id'];
export const TALENTS = [
  { id:'vault', name:'Aether Vault', icon:'dash', detail:'Blink toward your cursor.', cooldown:24 },
  { id:'mend', name:'Dawn Mending', icon:'ward', detail:'Restore 30% maximum health.', cooldown:32 },
  { id:'sunder', name:'Rift Harvest', icon:'bolt', detail:'Smite the nearest hostile unit or monster.', cooldown:22 },
  { id:'guard', name:'Brass Aegis', icon:'shield', detail:'Gain a 285-point shield for five seconds.', cooldown:29 },
] as const;
export type Talent = typeof TALENTS[number]['id'];

export const v = (x: number, z: number): Vec => ({ x, z });
export const dist = (a: Vec, b: Vec) => Math.hypot(a.x - b.x, a.z - b.z);
export const toward = (a: Vec, b: Vec, n: number): Vec => {
  const d = dist(a,b);
  return d < .001 ? {...a} : v(a.x+(b.x-a.x)*n/d,a.z+(b.z-a.z)*n/d);
};
export const LANES: [Vec[],Vec[]] = [
  [v(-51,0),v(-43,-7),v(-36,-19),v(-24,-25),v(-9,-25),v(7,-22),v(23,-22),v(35,-18),v(45,-7),v(51,0)],
  [v(-51,0),v(-43,8),v(-35,18),v(-23,21),v(-9,23),v(8,26),v(23,24),v(36,20),v(45,8),v(51,0)],
];
export const BASES = [v(-51,0),v(51,0)] as const;
export const BRUSH = [v(-29,-12),v(-22,11),v(22,-11),v(27,12),v(-9,-12),v(10,13)];
export const ROCKS = [
  {p:v(-22,-6),r:3.7},{p:v(-33,6),r:3},{p:v(22,6),r:3.5},{p:v(34,-6),r:3},
  {p:v(-10,11),r:3},{p:v(11,-10),r:3},{p:v(-22,29),r:2},{p:v(26,-29),r:2}
];
export const ISLAND = [v(-58,-10),v(-53,-22),v(-42,-27),v(-33,-35),v(-12,-35),v(3,-30),v(20,-32),v(36,-30),v(48,-20),v(57,-15),v(60,2),v(55,19),v(43,25),v(33,32),v(12,36),v(-5,32),v(-22,33),v(-39,27),v(-47,19),v(-57,12),v(-61,0)];
export function onIsland(p:Vec) {
  let inside=false;
  for(let i=0,j=ISLAND.length-1;i<ISLAND.length;j=i++) {
    const a=ISLAND[i], b=ISLAND[j];
    if ((a.z>p.z)!==(b.z>p.z) && p.x<(b.x-a.x)*(p.z-a.z)/(b.z-a.z)+a.x) inside=!inside;
  }
  return inside;
}
export function segmentDistance(p:Vec,a:Vec,b:Vec) {
  const dx=b.x-a.x,dz=b.z-a.z;
  const t=Math.max(0,Math.min(1,((p.x-a.x)*dx+(p.z-a.z)*dz)/(dx*dx+dz*dz || 1)));
  return dist(p,v(a.x+t*dx,a.z+t*dz));
}
export const laneDistance = (p:Vec) => Math.min(...LANES.flatMap(l=>l.slice(1).map((q,i)=>segmentDistance(p,l[i],q))));
export const opposite = (t:Team):Team => t===0?1:0;
