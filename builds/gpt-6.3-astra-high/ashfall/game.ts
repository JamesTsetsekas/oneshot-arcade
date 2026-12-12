import {point,dir,offset,dist,clamp,abilities,ends,locations,mods,mob,generate,species,rollItem,rolls,random, type Mob,type Obj,type P,type Item} from './content'
export const dt=1/30
export function create(seed:number,hero:number,variant=0){
 return {seed,hero,variant,z:0,zones:generate(seed),p:point(),a:0,level:1,xp:0,ap:0,sp:1,attributes:[0,0,0,0],skills:[1,1,1,1,0,0,0,0,0,0,0,0,0,0,0],
  hp:130,focus:80,heat:0,belt:[5,4,2,2],gold:45,dust:0,gear:[rollItem(seed,0,1,0,hero,0)],bag:[] as Item[],stash:[] as Item[],serial:0,
  accepted:false,way:false,rescue:false,toll:false,lever:false,won:false,unlocked:false,veteran:false,hunt:0,kills:0,time:0,record:0,
  echo:null as null | P & {z:number,gold:number},durability:100,pity:0,last:0,settings:{sound:true,numbers:true,motion:true,labels:true},
  cause:'',victories:0}
}
export type Save=ReturnType<typeof create>
export type Event=P & {kind:string,color:string,r:number,age:number,duration:number,text:string,a:number}
type Area=P & {r:number,left:number,total:number,dmg:number,owner:number,kind:string,a:number,interval:number}
export class Game{
 s:Save
 panel='start';notice='';noticeTime=0;log:Event[]=[];areas:Area[]=[]
 sound=(name:string)=>{};save=()=>{};changed=()=>{}
 move:P|null=null;target:Mob|null=null;interact:Obj|null=null;aim=point();held=false;stand=false
 cd=abilities[0].map(()=>0);step=3;dash=0;dashA=0;lock=0;guard=0;haste=0;veil=0;tonic=0;bless=0;slow=0;channel=0;travel=0;combo=0;flash=0;walk=0;anim=0;lastSkill=0
 pending:{i:number,p:P,a:number,delay:number,power:number,target:Mob|null}[]=[]
 constructor(s:Save){this.s=s}
 get z(){return this.s.zones[this.s.z]}
 get boss(){return this.z.mobs.find(m=>m.k>=10&&m.k<12&&m.hp>0&&m.awake)}
 get book(){return abilities[this.s.hero]}
 get stats(){
  const s=this.s,b=s.attributes,k=s.skills,c=s.hero,x=Array(8).fill(0) as number[]
  for(const item of s.gear)item.stats.forEach((v,i)=>x[i]+=v)
  return {power:Math.round((15+s.level*2+x[0]+b[0]*2+b[2]+(!c?k[9]*3:0))*(s.durability>0?1:.8)),armor:x[1]+(c?1:6+k[7]*6),
   hp:120+s.level*10+x[2]+b[3]*15+(!c?k[10]*15:0)+(this.bless>0?10:0),
   focus:80+x[3]+b[2]*10,crit:7+x[4]+b[1]*3+(c?k[9]*4:0),speed:4.6*(1+(x[5]+(c?k[11]*5:0))/100),
   ward:Math.min(75,x[6]+(this.tonic>0?45:0)),regen:4+x[7]}
 }
 get threshold(){return 60+this.s.level*20}
 get objective():[string,number,string]{
  const s=this.s
  if(s.won)return ['Return to the Refuge',s.z,s.z?'way':'quest']
  if(s.hunt)return [s.hunt===1?'Slay the Toll-Keeper':'Silence the Engine',s.hunt,'boss']
  if(!s.accepted)return ['Speak to Vesper',0,'quest']
  if(!s.way)return ['Activate the Ashway Shrine',1,'shrine']
  if(!s.rescue)return ['Free the Artificer',1,'rescue']
  if(!s.toll)return ['Defeat the Toll-Keeper',1,'boss']
  if(!s.lever)return ['Break the Archive seal',3,'lever']
  return ['Silence the Orison Engine',4,'boss']
 }
 get goal(){
  const [,z,type]=this.objective
  if(z!==this.s.z)return this.z.objects.find(o=>o.type===(z<this.s.z?'way':'gate'))
  return type==='boss'?this.z.mobs.find(m=>m.k===10||m.k===11):this.z.objects.find(o=>o.type===type)
 }
 msg(t:string){this.notice=t;this.noticeTime=2.5;this.changed()}
 open(panel=''){this.panel=panel;this.stop();this.changed()}
 stop(){this.move=this.interact=this.target=null;this.held=false;this.channel=0}
 effect(p:P,kind:string,r=1,color='#ffd788',duration=.4,text='',a=0){this.log.push({x:p.x,y:p.y,kind,r,color,duration,age:0,text,a})}
 gain(xp:number){
  const s=this.s;if(s.level>=20)return
  s.xp+=xp
  while(s.xp>=this.threshold&&s.level<20){
   s.xp-=this.threshold;s.level++;s.sp++;if(!(s.level%2))s.ap++
   s.hp=this.stats.hp;s.focus=this.stats.focus
   this.sound('level');this.effect(s.p,'burst',2);this.msg('Level '+s.level+'   •   K to invest a skill point')
  }
 }
 learn(i:number){
  let s=this.s,k=s.skills
  if(!s.sp||k[i]>=(i>=13||i===4&&s.hero||i===5&&!s.hero||i===6&&!s.hero?1:3))return
  if(i>=13&&(s.level<8||k[i===13?14:13]))return this.msg('Requires level 8 and no other oath')
  k[i]++;s.sp--;this.sound('loot');this.save()
 }
 respec(){
  let s=this.s,c=s.level>8?40:0
  if(s.gold<c)return this.msg('Need 40 gold')
  s.gold-=c;s.skills=create(1,0).skills;s.sp=s.level;s.ap=Math.floor(s.level/2);s.attributes.fill(0);this.save()
 }
 equip(it:Item){
  let s=this.s;if(!s.bag.includes(it))return
  s.bag.splice(s.bag.indexOf(it),1)
  let old=s.gear.find(i=>i.slot===it.slot)
  if(old){s.gear.splice(s.gear.indexOf(old),1);s.bag.push(old)}
  s.gear.push(it);this.sound('loot');this.save()
 }
 salvage(it:Item){
  let s=this.s
  if(it.fav||it.tier===3||!s.bag.includes(it))return
  s.dust+=1+it.tier;s.bag.splice(s.bag.indexOf(it),1);this.sound('hit');this.save()
 }
 forge(it:Item,stat:number){
  const s=this.s,c=1+(it.temper||0)
  if(!s.rescue||s.dust<c||s.gold<15||c>3||!s.gear.includes(it))return this.msg('Insufficient materials or fully tempered')
  s.dust-=c;s.gold-=15;it.temper=c;it.stats[stat]+=rolls[stat];this.sound('level');this.save()
 }
 buy(i:number){
  let s=this.s
  if(s.gold<10||s.belt[i]>=5)return
  s.gold-=10;s.belt[i]++;this.sound('loot');this.save()
 }
 use(i:number){
  let s=this.s;if(!s.belt[i])return this.msg('No doses left')
  if(i===0&&s.hp>=this.stats.hp||i===1&&s.focus>=this.stats.focus)return this.msg('Already full')
  s.belt[i]--;this.sound('heal')
  if(i===0)s.hp=Math.min(this.stats.hp,s.hp+Math.ceil(this.stats.hp*(.55+(s.hero?0:s.skills[11]*.1))))
  if(i===1)s.focus=this.stats.focus
  if(i===2){this.slow=0;this.step=3}
  if(i===3)this.tonic=16
  this.effect(s.p,'burst',1.3,['#ff5261','#6ba6ff','#ffffff','#ffcc52'][i])
 }
 travelTo(z:number,y=0){
  let s=this.s
  this.stop();this.log=[];this.areas=[];this.pending=[];this.lock=this.dash=0
  s.z=z;s.p=point(0,y);s.a=0
  if(z){s.last=Math.max(z,s.last);this.noticeTime=0}else{s.hp=this.stats.hp;s.focus=this.stats.focus;this.step=3}
  for(let m of this.z.mobs){m.wind=0;m.awake=false;m.wait=0}
  this.open();this.effect(s.p,'burst',2,'#73faff',.8);this.sound('level');this.save()
 }
 replay(hunt:number,veteran:boolean){
  let s=this.s
  if(!s.unlocked)return
  s.seed=(s.seed+77731)>>>0;s.time=0;s.kills=0;s.hunt=hunt;s.veteran=veteran;s.zones=generate(s.seed,veteran,hunt)
  s.won=false;s.toll=s.lever=s.way=s.rescue=s.accepted=!!hunt;s.echo=null;s.last=0;s.belt=[5,4,2,2]
  this.travelTo(hunt,hunt===1?26:0)
 }
 respawn(){
  const s=this.s
  s.hp=this.stats.hp;s.focus=this.stats.focus;this.step=3;this.guard=3
  for(const m of this.z.mobs){Object.assign(m,m.home);if(m.k>=10&&m.k<12&&m.hp>0){m.hp=m.max;m.phase=1;m.round=0}}
  this.z.mobs=this.z.mobs.filter(m=>m.k!==12)
  this.travelTo(s.z,s.z===1?(s.hunt?26:s.way?12:0):0)
 }
 visible(o:Obj){return !o.used&&(o.type!=='smith'||this.s.rescue)}
 nearest(){
  return this.z.objects.filter(o=>this.visible(o)).sort((a,b)=>dist(this.s.p,a)-dist(this.s.p,b))[0]
 }
 click(p:P,m?:Mob,o?:Obj){
  this.stop()
  if(m){this.target=m;this.held=true}
  else if(o)this.interact=o
  else if(this.stand)this.cast(0,p)
  else{this.move=this.bound(p);this.effect(this.move,'ping',.42,'#f7dc90',.5)}
 }
 bound(p:P){return point(clamp(p.x,-6,6),clamp(p.y,-6,ends[this.s.z]+.3))}
 activate(o:Obj){
  const s=this.s,t=o.type
  if(!this.visible(o))return
  if(t==='quest'){
   if(s.won)return this.open('victory')
   return this.open('quest')
  }
  if(['vendor','stash','smith'].includes(t))return this.open(t)
  if(t==='way')return this.open('way')
  if(t==='gate'){
   if(!s.accepted)return this.open('quest')
   if(s.z===1&&(!s.toll||!s.rescue||!s.way)||s.z===3&&!s.lever)return this.msg(this.objective[0])
   this.travelTo(s.z+1);return
  }
  if(t==='shrine'){
   if(s.way)return this.open('way')
   s.way=true;this.gain(55);this.msg('Ashway lit   •   Checkpoint saved');o.name='Ashway'
  }
  if(t==='rescue'){
   if(!s.way)return this.msg('Activate the Ashway first')
   s.rescue=true;o.used=true;this.gain(65);this.msg('Artificer rescued   •   Forge unlocked in town')
  }
  if(t==='lever'){
   if(this.z.mobs.some(m=>m.elite>=0&&m.hp>0))return this.msg('Defeat the gilded guardian first')
   s.lever=true;this.gain(80);o.used=true;this.msg('The vault opens')
  }
  if(t==='chest'){o.used=true;this.drop(o,1);s.gold+=15;if(s.belt[0]<5)s.belt[0]++;this.msg('Coffer opened   •   +15 gold')}
  if(t==='item'&&o.item){
   if(s.bag.length>=60)return this.msg('Bag full • Salvage items')
   s.bag.push(o.item);o.used=true;this.msg(o.name+'   •   I to equip')
  }
  if(t==='echo'&&s.echo){
   s.gold+=s.echo.gold;s.echo=null;o.used=true;this.bless=60;this.msg('Echo reclaimed   •   Life blessed for 60s')
  }
  if(t==='summary')return this.open('victory')
  this.effect(o,'burst',1.6,'#78f9e1');this.sound('loot');this.save()
 }
 drop(p:P,min=0,boss=false){
  const s=this.s,n=++s.serial,rng=random(s.seed+Math.imul(n,99017)),r=rng()
  let tier=Math.max(min,r<.045?3:r<.23?2:r<.83?1:0)
  if(boss){if(++s.pity>=3)tier=3;if(tier===3)s.pity=0}
  const it=rollItem(s.seed,n,Math.min(25,s.level+(s.veteran?5:0)),tier,s.hero,n===1?0:-1)
  const o={...this.bound(offset(p,rng()*6.28,.7)),type:'item',item:it,name:it.name}
  this.z.objects.push(o);this.effect(o,'burst',1,'#ffda81')
  return o
 }
 kill(m:Mob){
  const s=this.s;m.hp=0;s.kills++;const boss=m.k===10||m.k===11
  const gold=boss?75:m.elite>=0?24:5
  s.gold+=gold;this.gain(boss?165:m.elite>=0?65:23)
  this.effect(m,'burst',boss?4:1.25,'#fe7e3e',.65);this.effect(m,'num',1,'#ffda81',.92,'+'+gold+' g')
  if(m.k===12)return
  if(boss||m.elite>=0||s.kills%3===1)this.drop(m,boss?2:m.elite>=0||s.veteran?1:0,boss)
  if(s.kills%4===0&&s.belt[0]<5)s.belt[0]++
  if(m.k===10){s.toll=true;this.msg('The Toll-Keeper falls   •   Passage granted')}
  if(m.k===11||s.hunt===1&&m.k===10){
   s.won=s.unlocked=true;s.victories++;s.record=Math.round(s.time)
   this.z.objects.push({...this.bound(offset(m,1.7,2.5)),type:'summary',name:'Act complete'})
   this.msg('Act complete   •   Loot the field, then press J for results')
   for(let a of this.z.mobs)a.hp=0
   this.areas=[];this.sound('level')
  }
  if(boss)this.save()
 }
 hit(m:Mob,damage:number,crit=false){
  if(m.hp<=0||damage<=0)return
  if(m.k===11&&this.z.mobs.some(a=>a.k===12&&a.hp>0))damage*=.18
  if(this.s.hero&&this.s.skills[14]&&m.root>0)damage*=2
  const d=Math.max(1,Math.round(damage))
  m.hp-=d;m.hit=.13;m.awake=true
  if(this.s.settings.numbers)this.effect(m,'num',crit?1.5:1,crit?'#ffcf57':'#fff4d3',.67,String(d))
  this.effect(m,'spark',crit?1.25:.75,'#ffbe66',.3)
  if(m.hp<=0)this.kill(m)
 }
 hurt(damage:number,id:number,kind:string){
  let s=this.s;if(s.hp<=0||!s.z)return
  if(this.veil>0){this.veil=0;return}
  const m=this.z.mobs.find(m=>m.id===id)
  let d=Math.max(1,Math.round(damage*(s.veteran?1.55:1)*(this.guard>0?.4:1)*(kind==='slam'?65/(65+this.stats.armor):1-this.stats.ward/100)))
  this.channel=0;s.hp-=d;this.flash=.29
  this.effect(s.p,'num',1.2,'#ff6658',.72,'−'+d);this.sound('hurt')
  if(kind==='frost'||kind==='blight')this.slow=2
  if(m?.elite===2&&m.hp>0)m.hp=Math.min(m.max,m.hp+d)
  if(!s.hero){
   s.heat=Math.min(100,s.heat+d*(s.skills[13]?3:1.5))
   if(m&&s.hp>0)this.hit(m,d*(s.skills[12]*.15+(s.skills[14]&&this.guard>0?1:0)))
  }
  if(s.hp<=0){
   s.hp=0;s.cause=(m?species[m.k][0]:'The Archive')+' • '+kind
   const gold=s.echo?s.echo.gold:Math.floor(s.gold*.1)
   if(!s.echo)s.gold-=gold
   for(let z of s.zones)z.objects=z.objects.filter(o=>o.type!=='echo')
   s.echo={...s.p,z:s.z,gold};this.z.objects.push({...s.p,name:'Lost Echo',type:'echo'})
   s.durability=Math.max(0,s.durability-5);this.open('death');this.save()
  }
 }
 evade(p:P){
  if(this.step<1||this.dash>0)return
  this.stop();this.step--;this.dash=.32;this.lock=.21;this.dashA=dir(this.s.p,p);this.sound('swing')
 }
 cast(i:number,p:P,m:Mob|null=null){
  const s=this.s,k=s.skills,b=this.book[i],a=dir(s.p,p)
  if(!s.z){if(i)this.msg('The Refuge is a sanctuary');return}
  if(!k[i])return this.msg('Learn '+b.name+' in Skills  •  K')
  if(this.lock>0||this.cd[i]>0||this.dash>0)return
  const cost=!s.hero&&i===3&&k[13]?0:b.cost
  if(s.focus<cost)return this.msg('Need Focus   •   Strike or press 2')
  if(!s.hero&&i===5&&!s.heat)return this.msg('Build Heat by taking damage')
  s.focus-=cost;this.channel=0;this.veil=0;s.a=a;this.anim=.37;this.lastSkill=i
  this.cd[i]=b.cd*(this.haste>0&&i<2?.6:1);this.lock=i===0?.26:.32
  if(i)this.move=this.target=this.interact=null
  this.sound('swing')
  let power=this.stats.power*b.power*(1+.24*(k[i]-1))*(this.haste>0?1.4:1)
  if(!s.hero){
   if(i===2){this.dash=.23;this.dashA=a;this.guard=2}
   if(i===3){power*=1+s.heat*.012;s.heat=0;this.effect(s.p,'ring',4,b.color,.65)}
   if(i===5){s.heat=0;this.haste=6;this.effect(s.p,'burst',2);return}
   if(i===6){this.zone(s.p,3,8,0,0,'ward');return}
  }else{
   if(i===3){p=offset(s.p,a,Math.min(8,dist(s.p,p)));this.effect(p,'ring',3,b.color,.5)}
   if(i===4){this.veil=1.5;return}
   if(i===5){this.zone(s.p,3,5,power*(1+k[10]*.25),0,'pool');this.dash=.25;this.dashA=a+Math.PI;return}
   if(i===6){for(let j=0;j<4;j++)this.zone(offset(s.p,a,2+j*2),1.9,3,power,0,'rain');return}
  }
  this.pending.push({i,p:{x:p.x,y:p.y},a,delay:b.delay,power,target:m})
 }
 resolve({i,p,a,power,target}:Game['pending'][number]){
  const s=this.s,c=s.hero,k=s.skills,b=this.book[i],center=c&&i===3?p:s.p
  if(!i)this.combo++
  const wave=!c&&!i&&this.combo%3===0,r=c?[10,8,11,3][i]:[wave?4:2.6,3.8,3,4,7][i]
  const width=c?[.24,.68,.15,4][i]:[1.38,1.7,4,4,.28][i]
  let targets=this.z.mobs.filter(m=>m.hp>0&&dist(m,center)<=r+.3&&(Math.cos(a-dir(center,m))>=Math.cos(Math.min(Math.PI,width))||m===target||dist(center,m)<.85))
  if(c&&!i||!c&&i===4)targets=target&&targets.includes(target)?[target]:targets.sort((m,n)=>dist(m,p)-dist(n,p)).slice(0,1)
  if(c&&i<3||!c&&i===4){
   const angle=targets.length===1?dir(s.p,targets[0]):a
   for(let j=c&&i===1?-3:0;j<=(c&&i===1?3:0);j++)this.effect(s.p,'line',(!i||i===4)&&targets.length?dist(s.p,targets[0]):r,b.color,.24,'',angle+j*.2)
  }else this.effect(center,width>3?'burst':'arc',r,b.color,width>3?.6:.38,'',a)
  if(!i&&targets.length)s.focus=Math.min(this.stats.focus,s.focus+12+(c?k[12]*3:0))
  for(let m of targets){
   let d=power
   if(c){
    if(!i&&(this.travel>=2||k[13]))m.mark=true
    if(i===2&&m.mark){m.mark=false;d*=2+k[7]*.4;this.effect(m,'burst',1.8,b.color)}
    if(i===3){m.root=m.k>=10?.65:2.5;d*=1+k[8]*.25}
   }else{
    if(i===1){if(m.burn>0)d*=1.4;m.burn=3}
    if(i===2&&m.k<10){m.wind=0;m.wait=1.2;this.areas=this.areas.filter(t=>t.owner!==m.id)}
    if(i===4){if(m.k>=6)s.p=this.bound(offset(m,a,-1));else Object.assign(m,this.bound(offset(s.p,a,1)))}
   }
   const crit=random((s.seed+Math.floor(s.time*30)*5903+m.id*1987)>>>0)()*100<this.stats.crit
   this.hit(m,d*(crit?1.8:1),crit)
  }
  if(targets.length){this.sound('hit');if(!i)this.travel=0}
 }
 zone(p:P,r:number,left:number,dmg:number,owner:number,kind:string,a=0){
  this.areas.push({x:p.x,y:p.y,r,left,total:left,dmg,owner,kind,a,interval:.05})
 }

 ai(m:Mob){
  const s=this.s,p=s.p,k=m.k,[, ,hit,speed,reach,wind,size,recover]=species[k],b=k>=10,d=dist(p,m)
  m.hit-=dt;m.root-=dt;m.wait-=dt
  if(m.burn>0){
   m.burn-=dt;if(Math.floor((m.burn+dt)*2)!==Math.floor(m.burn*2))this.hit(m,this.stats.power*.15*(1+s.skills[8]*.25))
  }
  if(!m.hp||k===12)return
  if(d<1.15&&k!==11&&this.dash<=0)Object.assign(m,this.bound(offset(p,dir(p,m),1.15)))
  if(!m.awake&&d<(b?9:6.6))m.awake=true
  if(!m.awake||this.veil>0)return
  if(m.wind>0){m.wind-=dt;return}
  if(k===11&&m.hp<m.max*.69&&m.phase===1){
   m.phase=2;this.msg('Shatter the three conduits to lower the ward')
   for(let x of [-4,0,4])this.z.mobs.push(mob(12,this.z.mobs.length+1,point(x,x?5:10),s.veteran))
  }
  if(b&&m.hp<m.max*.34)m.phase=3
  m.a=dir(m,p)
  if(m.root>0)return
  if(d<=reach&&m.wait<=0){
   m.round++
   const time=wind*(s.veteran?.88:1),dmg=hit*(m.elite>=0?1.25:1)
   m.wind=time;m.wait=time+recover*(m.phase===3?.64:1)
   this.sound('warn')
   if(k===11){
    if(m.round%2){
     this.zone(m,1.25,time,dmg,m.id,'beam',m.a)
     if(m.phase===3||s.veteran)this.zone(m,1.15,time,dmg,m.id,'beam',m.a+Math.PI/2)
    }else{
     this.zone(p,2.7,time,dmg,m.id,'blight')
     this.zone(offset(p,m.a+Math.PI/2,4),2.5,time,dmg,m.id,'blight')
     if(m.phase===1&&m.round===2)this.z.mobs.push(mob(3,this.z.mobs.length+1,point(-4,8),s.veteran))
    }
   }else{
    if(k===10&&m.round%3===1){
     for(let x of [-4,4])this.z.mobs.push(mob(4,this.z.mobs.length+1,point(x,m.y),s.veteran))
    }
    if(k===3)for(let ally of this.z.mobs)if(ally.hp>0&&dist(m,ally)<5)ally.hp=Math.min(ally.max,ally.hp+10)
    this.zone(reach>4?p:k===4||b?m:offset(m,m.a,reach*.68),size,time,dmg,m.id,k===9||k===3?'blight':k===4||k===2?'ember':'slam')
    if(m.elite>=0&&m.elite!==2)this.zone(m,3.3,time+.4,12,m.id,m.elite?'frost':'ember')
   }
  }else if(k!==11&&m.wait<recover*.62){
   let r=d>reach*.84?1:reach>4&&d<3?-1:0
   const approach=m.a+(reach<3&&d>2&&d<5?(m.id%2?.48:-.48):0)
   const q=this.bound(offset(m,approach,r*speed*dt))
   for(let other of this.z.mobs)if(m!==other&&other.hp&&dist(q,other)<1.37){
    const away=offset(q,dir(other,q),.088);q.x=away.x;q.y=away.y
   }
   Object.assign(m,this.bound(q))
  }
 }
 updateAreas(){
  for(let t of this.areas){
   t.left-=dt;t.interval-=dt
   if(!t.owner){
    if(t.interval<=0){
     t.interval=.53
     if(t.kind==='ward'&&dist(this.s.p,t)<t.r){this.guard=.7;this.s.hp=Math.min(this.stats.hp,this.s.hp+6)}
     else for(let m of this.z.mobs)if(dist(m,t)<t.r)this.hit(m,t.dmg)
    }
    continue
   }
   const m=this.z.mobs.find(m=>m.id===t.owner)
   if(!m?.hp){t.left=0;continue}
   if(t.left>0)continue
   let d=dist(this.s.p,t)
   if(t.kind==='beam')d*=Math.abs(Math.sin(dir(t,this.s.p)-t.a))
   if(d<t.r)this.hurt(t.dmg,t.owner,t.kind)
   if(m.k===4){for(let a of this.z.mobs)if(a!==m&&dist(t,a)<t.r)this.hit(a,25);this.kill(m)}
   this.effect(t,t.kind==='beam'?'beam':'burst',t.r,t.kind==='blight'?'#dc81ff':'#ff6334',.38,'',t.a)
  }
  this.areas=this.areas.filter(t=>t.left>0)
 }
 tick(){
  if(this.panel)return
  const s=this.s,p=s.p
  if(s.z&&!s.won)s.time+=dt
  this.noticeTime-=dt;this.guard-=dt;this.haste-=dt;this.veil-=dt;this.bless-=dt;this.tonic-=dt;this.slow-=dt;this.anim-=dt;this.flash-=dt
  this.step=Math.min(this.step+dt/2.8,3);this.lock-=dt
  this.cd=this.cd.map(n=>Math.max(0,n-dt))
  const stats=this.stats
  s.focus=Math.min(stats.focus,s.focus+stats.regen*dt);s.hp=Math.min(stats.hp,s.hp)
  if(this.channel>0){this.channel-=dt;if(this.channel<=0){this.travelTo(0);return}}
  let dest=this.move
  if(this.interact){
   if(dist(p,this.interact)<1.85){const o=this.interact;this.stop();this.activate(o);return}
   dest=this.interact
  }
  if(this.target){
   if(this.target.hp<=0)this.target=null
   else if(dist(p,this.target)<(s.hero?9.6:2.2)||this.stand)this.cast(0,this.target,this.target)
   else dest=this.target
  }
  if(this.dash>0){
   this.dash-=dt;s.p=this.bound(offset(p,this.dashA,14*dt));this.effect(p,'spark',.42,'#74fff8',.23)
  }else if(dest&&this.lock<=0){
   const d=dist(p,dest);s.a=dir(p,dest)
   s.p=this.bound(offset(p,s.a,Math.min(d,stats.speed*dt*(this.veil>0?1.8:this.slow>0?.55:1))))
   if(d<.18)this.move=null
  }
  this.travel+=dist(s.p,p);this.walk+=dist(s.p,p)*2.9
  this.z.seen=Math.max(this.z.seen,s.p.y+8)
  for(let action of this.pending)if((action.delay-=dt)<=0)this.resolve(action)
  this.pending=this.pending.filter(a=>a.delay>0)
  for(let m of this.z.mobs)if(m.hp>0)this.ai(m)
  this.updateAreas()
  this.log=this.log.filter(t=>(t.age+=dt)<t.duration)
 }
}


