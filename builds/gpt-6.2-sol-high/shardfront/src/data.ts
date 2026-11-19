export type Side = 0 | 1;
export type Faction = 'helix' | 'chorus';
export type Role = 'core' | 'worker' | 'scout' | 'line' | 'heavy' | 'support' | 'siege' | 'elite' | 'yard' | 'node' | 'tech' | 'turret' | 'tap';
export type Difficulty = 'Easy' | 'Normal' | 'Hard';
export type Point = {x:number; z:number};
export type Def = {
  name:string; detail:string; hp:number; ore:number; flux:number; time:number;
  radius:number; sight:number; speed?:number; damage?:number; range?:number;
  period?:number; supply?:number; cap?:number; armored?:boolean;
  train?:Role[]; needs?:Role;
};
const structures: Record<'core'|'yard'|'node'|'tech'|'turret'|'tap',Def> = {
  core:{name:'Core Relay',detail:'Headquarters and drop-off. Losing your starting relay ends the operation.',hp:1500,ore:330,flux:0,time:17,radius:3.15,sight:22,cap:15,train:['worker']},
  yard:{name:'Assembly Bay',detail:'Trains the fighting force. Right click terrain to set its rally.',hp:590,ore:125,flux:0,time:8,radius:2.25,sight:11,train:['scout','line','support','heavy','siege','elite']},
  node:{name:'Grid Pylon',detail:'Adds 10 supply and extends the local construction zone.',hp:345,ore:70,flux:0,time:5,radius:1.4,sight:13,cap:10},
  tech:{name:'Signal Foundry',detail:'Unlocks advanced units and the combat systems upgrade.',hp:475,ore:130,flux:35,time:9,radius:2,sight:11,needs:'yard'},
  turret:{name:'Sentry Arc',detail:'Area defense. Excels against light attackers.',hp:410,ore:105,flux:20,time:7,radius:1.5,sight:13,damage:21,range:10,period:0.85,needs:'yard'},
  tap:{name:'Flux Tap',detail:'Build on a vent. Fabricators carry Flux from here to a relay.',hp:310,ore:65,flux:0,time:5,radius:1.55,sight:10}
};
export const FACTIONS: Record<Faction,{name:string; title:string; desc:string; tint:string; units:Record<Role,Def>}> = {
  helix:{name:'Helix Directorate',title:'HOLD THE LINE',desc:'Armored walkers and long-range projectiles reward disciplined firing lines. Brace Bulwarks to defend a position.',tint:'#eeb880',units:{
    ...structures,
    worker:{name:'Fabricator',detail:'Harvests, constructs, and repairs friendly structures.',hp:68,ore:45,flux:0,time:6,radius:.53,sight:9,speed:5.7,supply:1},
    scout:{name:'Kestrel',detail:'Fast reconnaissance rover. Use Pulse to extend its vision.',hp:85,ore:55,flux:0,time:5,radius:.63,sight:19,speed:8.6,supply:1,damage:6,range:5,period:.68},
    line:{name:'Bulwark',detail:'Reliable rifle walker. Brace to anchor a firing line and gain range.',hp:135,ore:50,flux:0,time:4,radius:.69,sight:12,speed:5.05,supply:1,damage:17,range:8,period:.85},
    heavy:{name:'Arc Lancer',detail:'Charged lance deals 65% bonus damage against armored targets.',hp:190,ore:85,flux:25,time:7,radius:.83,sight:13,speed:4.45,supply:2,damage:32,range:10,period:1.45,needs:'tech',armored:true},
    support:{name:'Mender Rig',detail:'Automatically repairs the most injured nearby ally.',hp:95,ore:55,flux:20,time:6,radius:.67,sight:10,speed:5.7,supply:1},
    siege:{name:'Mortar Crawler',detail:'Long-range splash shells deal bonus damage to structures.',hp:157,ore:100,flux:45,time:9,radius:.86,sight:13,speed:3.9,supply:2,damage:45,range:16,period:2.7,needs:'tech',armored:true},
    elite:{name:'Aegis Frame',detail:'Heavy assault chassis with inherent projectile resistance.',hp:405,ore:165,flux:75,time:12,radius:1.12,sight:14,speed:3.9,supply:4,damage:42,range:9,period:1.15,needs:'tech',armored:true},
  }},
  chorus:{name:'Verdant Chorus',title:'ENCIRCLE AND OVERRUN',desc:'Mobile organisms regenerate between fights. Surge Thornlings into the flanks and slow targets with Sporecasters.',tint:'#e8adfc',units:{
    core:{...structures.core,name:'Heartgrove',detail:'Headquarters and drop-off. Losing the starting Heartgrove ends the operation.'},
    yard:{...structures.yard,name:'Brood Hollow',train:['scout','line','support','heavy','siege','elite']},
    node:{...structures.node,name:'Root Node'}, tech:{...structures.tech,name:'Memory Bloom'},
    turret:{...structures.turret,name:'Needle Pod',damage:14,range:9,period:.54},
    tap:{...structures.tap,name:'Flux Root',detail:'Grow on a vent. Tenders carry Flux from here to a Heartgrove.'},
    worker:{name:'Tender',detail:'Harvests, germinates structures, and restores friendly structures.',hp:62,ore:43,flux:0,time:5,radius:.51,sight:9,speed:6.1,supply:1},
    scout:{name:'Glimmerwing',detail:'Fast reconnaissance flyer that can cross the ravine. Pulse extends its vision.',hp:70,ore:50,flux:0,time:5,radius:.57,sight:21,speed:9.6,supply:1},
    line:{name:'Thornling',detail:'Fast melee attacker. Surge grants a short burst of speed.',hp:106,ore:38,flux:0,time:3,radius:.59,sight:11,speed:7.4,supply:1,damage:19,range:1.1,period:.58},
    heavy:{name:'Carapace Guard',detail:'Plated melee screen. Takes 26% less damage from ranged fire.',hp:280,ore:88,flux:25,time:7,radius:.94,sight:12,speed:5.1,supply:2,damage:32,range:1.55,period:.88,needs:'tech',armored:true},
    support:{name:'Sporecaster',detail:'Ranged skirmisher. Spores slow enemies briefly on impact.',hp:105,ore:64,flux:15,time:5,radius:.64,sight:13,speed:5.9,supply:1,damage:13,range:8,period:.72},
    siege:{name:'Rift Stag',detail:'Attacks structures with delayed splash eruptions from long range.',hp:155,ore:105,flux:45,time:8,radius:.92,sight:14,speed:5.2,supply:2,damage:43,range:15,period:2.55,needs:'tech'},
    elite:{name:'Crownbeast',detail:'Massive charge beast that regenerates allied units nearby.',hp:445,ore:160,flux:75,time:11,radius:1.12,sight:14,speed:5.5,supply:4,damage:52,range:2.4,period:1.1,needs:'tech',armored:true},
  }}
};
export const BUILD:Role[]=['yard','node','tap','tech','turret','core'];
export const BUILD_KEYS=['A','P','X','T','D','C'];
export const ABILITIES:Partial<Record<Role,{name:string; detail:string}>>={
  scout:{name:'Scan pulse',detail:'Temporarily adds 8 sight. Costs 10 Flux.'},
  line:{name:'Combat stance',detail:'Brace Helix walkers or surge Chorus Thornlings. Costs 8 Flux per activation.'}
};
export function getDef(faction:Faction,role:Role){return FACTIONS[faction].units[role];}
export const TICK_RATE=20;
export const UPGRADE={ore:125,flux:55,time:14};
export const other=(side:Side):Side=>side===0?1:0;
export const dist2=(a:Point,b:Point)=>(a.x-b.x)**2+(a.z-b.z)**2;
export const clamp=(n:number,min:number,max:number)=>Math.max(min,Math.min(max,n));
