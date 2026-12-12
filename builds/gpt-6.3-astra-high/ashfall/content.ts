export type P = { x:number, y:number }
export const point=(x=0,y=0):P=>({x,y})
export const dist=(a:P,b:P)=>Math.hypot(a.x-b.x,a.y-b.y)
export const dir=(a:P,b:P)=>Math.atan2(b.x-a.x,b.y-a.y)
export const offset=(p:P,a:number,r:number)=>point(p.x+r*Math.sin(a),p.y+r*Math.cos(a))
export const clamp=(x:number,min:number,max:number)=>Math.max(min,Math.min(max,x))
export function random(seed:number) {
 return ()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296}
}
export const locations=['Ember Refuge','The Soot March','Hollow Archive','The Reliquary','Orison Vault']
export const ends=[6,40,24,26,12]
export const classes=['Cinder Vow','Veil Ranger']
export const attributes=['Might','Finesse','Will','Vigor']
export const statHelp=['+2 strike power','+3% critical chance','+10 Focus • +1 power','+15 life']
export const keys=['LMB','RMB','Q','W','E','R','D']
export type Skill={name:string,cd:number,cost:number,power:number,info:string,color:string,icon:string,delay:number}
const skill=(name:string,icon:string,color:string,info:string,power:number,cost=0,cd=0,delay=.18):Skill=>({name,icon,color,info,power,cost,cd,delay})
export const abilities=[
 [skill('Iron Litany','mace','#ffca72','Strike nearby foes. Every third blow sends a shockwave.',1,0,.48),
 skill('Brand Arc','slash','#ff713a','Sweep a burning arc. Deals extra damage to burning foes.',2,18,.75),
 skill('Bastion Step','guard','#64d6ed','Rush forward and gain 60% damage reduction for 2s.',1.5,0,4),
 skill('Cinder Ring','fire','#ff9639','Erupt after 0.65s. Spends Heat for extra damage.',2.8,25,4,.65),
 skill('Vow Chain','hook','#e5c57d','Draw a foe close or pull yourself to a heavy foe.',2,10,3),
 skill('Furnace Heart','sun','#ff5833','Spend Heat to hasten attacks and empower hits for 6s.',0,10,14),
 skill('Ashen Standard','flag','#ffd376','Raise a ward for 8s. Heals and grants Guard inside.',0,24,19)],
 [skill('Quickshot','arrow','#91e7df','Shoot a foe. Moving 2m before firing applies Trace.',1,0,.43),
 skill('Splinter Volley','volley','#76ddff','Rake enemies in a wide cone with arrows.',1.9,17,.68),
 skill('Ghostline','bolt','#bda3ff','Pierce a line and detonate Trace for double damage.',2.2,8,2.5),
 skill('Snare Bloom','trap','#a3fbba','Set a trap that roots foes after 0.5s.',2,20,4,.5),
 skill('Mothcloak','wings','#9de7fd','Vanish for 1.5s. Avoid a hit. Attacking ends stealth.',0,0,5),
 skill('Backstep Flask','bottle','#d88bff','Leap back and leave a damaging pool for 5s.',.8,10,7),
 skill('Horizon Call','rain','#ffe187','Rain arrows down a corridor for 3s.',1.4,24,15)]
]
export const passives=[['Iron Skin','Pyre','Heavy Hand','Oathbound','Deep Flask','Reprisal'],['Long Trail','Tangle','Sure Eye','Venom','Fleetfoot','Reclaim']]
export const passiveInfo=[['+6 armor','+25% burn','+3 power','+15 life','+10% healing','Reflect 15%'],['+40% Trace','+25% trap','+4% crit','+25% pool','+5% speed','+3 Focus on hit']]
export const caps=[['Living Crucible','Unbroken Oath'],['Thousand Trails','Patient Hunter']]
export const capInfo=[['Double Heat gain. Ring costs 0 Focus.','Guard reflects all received damage.'],['Quickshot always marks targets.','Rooted foes suffer double damage.']]
export const slots=['Weapon','Crown','Coat','Gloves','Boots','Amulet','Ring','Belt']
export const icons=['mace','helm','coat','hand','boot','sun','ring','belt']
export const rarity=['Worn','Tempered','Inscribed','Relic']
export const tints=['#d2c9b2','#7dd8ff','#dcadff','#ffaf51']
export const affixes=['Power','Armor','Life','Focus','Critical %','Speed %','Ward %','Recovery']
export const rolls=[3,6,16,12,4,4,5,2]
const bases=[['Knell','Gavel','Starfall'],['Clasp','Diadem','Mask'],['Hauberk','Mantle','Mail'],['Grips','Claws','Gauntlets'],['Treads','Sabatons','Strides'],['Locket','Rosary','Charm'],['Band','Signet','Loop'],['Buckle','Sash','Girdle']]
const names=['Scorched','Gilded','Moonlit','Briar','Pale','Drifting','Veiled','Vesper']
const relics=['Last Word','Unsetting Sun','Windless Sea','Red Harvest','Dancing Coal','Jade Choir','Violet Eye','Dusk Thread']
export type Item={id:number,slot:number,name:string,level:number,tier:number,stats:number[],fav?:boolean,temper?:number}
export function rollItem(seed:number,id:number,level:number,tier:number,ranger:number,slot=-1):Item{
 const rng=random(seed+Math.imul(id,6791))
 if(slot<0)slot=Math.floor(rng()*8)
 const stats=affixes.map(()=>0)
 const base=slot===0?0:slot===5?3:slot===6?2:1
 stats[base]=Math.ceil((.75+level*.26)*rolls[base])
 let pool=rolls.map((_,i)=>i).filter(i=>i!==base)
 let title=(!slot&&ranger?['Yew Bow','Longbow','Recurve']:bases[slot])[Math.floor(rng()*3)]
 const count=[0,1+Math.floor(rng()*2),3+Math.floor(rng()*2),3][tier]
 for(let i=0;i<count;i++){
  let s=pool.splice(Math.floor(rng()*pool.length),1)[0]
  stats[s]=Math.ceil(rolls[s]*(.45+rng()*.6+level*.055+tier*.08))
  if(!i)title=names[s]+' '+title
 }
 if(tier===3){title=relics[slot];stats[base]*=2}
 return {id,slot,name:title,level,tier,stats}
}
export const species=[
 // title, life, hit, speed, reach, windup, radius, recovery
 ['Ash Crawler',32,9,2.65,1.45,.55,1.45,1.1],
 ['Bell Husk',77,21,1.55,2.15,1,2.35,1.55],
 ['Soot Archer',44,13,2,7,.94,1.65,1.7],
 ['Grave Scribe',59,14,1.8,6,1.25,2.2,2],
 ['Lantern Mite',29,23,3.2,1.85,1.1,2.45,1],
 ['Chain Pilgrim',65,15,1.8,5,.9,1.5,1.5],
 ['Archive Warden',110,24,1.5,2.1,1.15,2.6,1.7],
 ['Quill Swarm',46,9,3.4,1.6,.5,1.4,.9],
 ['Mire Hound',52,16,3.7,2,.8,1.8,1.45],
 ['Censer Adept',68,17,2.2,7,1.35,2.3,2.1],
 ['The Toll-Keeper',460,32,1.65,4,1.25,4.2,1.6],
 ['Orison Engine',1020,39,1.3,8,1.4,3.2,1.6],
 ['Star Conduit',80,0,0,0,1,1,1]
] as const
export const mods=['Ember Wake','Frost Pulse','Vampiric Bond']
export type Mob=P & {id:number,k:number,hp:number,max:number,elite:number,a:number,wind:number,wait:number,root:number,hit:number,burn:number,mark:boolean,round:number,awake:boolean,home:P,phase:number}
export type Obj=P & {name:string,type:string,item?:Item,used?:boolean}
export type Zone={mobs:Mob[],objects:Obj[],seen:number}
export function mob(k:number,id:number,p:P,veteran:boolean,elite=-1):Mob {
 const max=Math.round(species[k][1]*(elite>=0?2.3:1)*(veteran?2.45:1))
 return {...p,k,id,max,hp:max,elite,a:Math.PI,wind:0,wait:0,root:0,hit:0,burn:0,mark:false,round:0,awake:false,home:{...p},phase:1}
}
export function generate(seed:number,veteran=false,hunt=0){
 return ends.map((end,z)=>{
  const rng=random(seed+z*253)
  const objects:Obj[]=[],mobs:Mob[]=[]
  function add(name:string,type:string,x:number,y:number){objects.push({name,type,x,y})}
  function spawn(k:number,x:number,y:number,elite=-1){mobs.push(mob(k,mobs.length+1,point(x,y),veteran,elite))}
  if(z===0){
   add('Vesper • Keeper','quest',-2,2.3); add('Soot March','gate',0,6)
   add('Ashway','way',-5,-1);add('Merchant','vendor',3.7,1);add('Stash','stash',3.8,-2.6);add('Artificer','smith',-1.5,-4.8)
  }else{
   add('Ashway','way',-3,-2)
   if(z<4)add(['','Hollow Archive','Descend','Orison Vault'][z],'gate',0,end)
   if(z===1){
    add('Ashway Shrine','shrine',-3.5,12);add('Free Artificer','rescue',3.8,21)
    spawn(10,0,33)
   }
   if(z===3)add('Seal lever','lever',-3.5,21)
   if(z===4)spawn(11,0,6)
   if(z<4&&!hunt){
    for(let j=0;j<3;j++){
     let y=(z===1?[5,16,24]:[4,11,18])[j]
     const set=z===1?[[0,0,1,2],[8,0,2,4],[5,1,4,2]]:z===2?[[6,4,4,0],[3,7,7,1],[5,9,6,4]]:[[2,3,6,8],[9,4,4,7],[6,3,5,7]]
     let x=(rng()-.5)*3
     set[j].forEach((k,i)=>spawn(k,x+(i%2?1:-1)*(1+rng()*1.7),y+Math.floor(i/2)*2+rng(),i===0&&(j===2||veteran)?Math.floor(rng()*3):-1))
     add('Iron coffer','chest',rng()<.5?-5:5,y+.8)
    }
   }
  }
  return {objects,mobs,seen:0}
 })
}


