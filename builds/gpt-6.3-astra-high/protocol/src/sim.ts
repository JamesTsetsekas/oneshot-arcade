import {Point,free,clear,sites,siteAt,dist,clamp,trace,route} from "./map"
import {Input,step as dt,gun,loadout,guns,gear,names,idle,recoil} from "./content"
export class Actor{
 x=0;z=0;y=0;vy=0;vx=0;vz=0;yaw=0;pitch=0;duck=0;land=0;stride=0
 hp=100;cash=0;bag=loadout();slot=0;reload=0;cool=0;burst=0;recovery=0
 kills=0;deaths=0;actions=0;assists=0;hurt=Array(10).fill(0)
 focus=-1;react=0;think=0;way:Point|null=null;nextRoute=0;interact=0;speed=0;lastFoot=0
 constructor(public id:number){}
 get team(){return this.id<5?0:1}
 get name(){return names[this.id]}
 get weapon(){return this.bag.slots[this.slot]}
 get spec(){return guns[this.weapon.id]}
 get eye(){return this.y+1.59-.48*this.duck}
 get alive(){return this.hp>0}
 equip(slot:number){
  if(slot===this.slot||!this.bag.slots[slot]?.id&&slot!==1)return
  this.slot=slot;this.reload=this.burst=this.recovery=0;this.cool=.23
 }
}
export type Fx={kind:string,p:Actor,x?:number,z?:number,y?:number,victim?:Actor,head?:boolean}
type Cloud=Point & {time:number}
type Drop=Point & {weapon:ReturnType<typeof gun>}
export function obscured(a:Point,b:Point,clouds:Cloud[]){
 const x=b.x-a.x,z=b.z-a.z
 return clouds.some(s=>{
  const f=clamp(((s.x-a.x)*x+(s.z-a.z)*z)/(x*x+z*z||1))
  return Math.hypot(a.x+f*x-s.x,a.z+f*z-s.z)<3.2
 })
}
export function move(p:Actor,i:Input){
 p.duck+=clamp(+i.crouch-p.duck,-.1,.1)
 const v=p.spec.speed*(1-.6*p.duck)*(i.walk?.52:1)/Math.max(1,Math.hypot(i.forward,i.right))
 const vx=v*(Math.sin(p.yaw)*i.forward+Math.cos(p.yaw)*i.right),vz=v*(-Math.cos(p.yaw)*i.forward+Math.sin(p.yaw)*i.right)
 const accel=dt*(p.y>0?7:vx||vz?24:30)
 const k=Math.min(1,accel/(Math.hypot(vx-p.vx,vz-p.vz)||1))
 p.vx+=(vx-p.vx)*k;p.vz+=(vz-p.vz)*k
 if(free(p.x+p.vx*dt,p.z,.32))p.x+=p.vx*dt;else p.vx=0
 if(free(p.x,p.z+p.vz*dt,.32))p.z+=p.vz*dt;else p.vz=0
 p.speed=Math.hypot(p.vx,p.vz);p.stride+=p.speed*dt
 if(i.jump&&!p.y&&!p.land)p.vy=4.9
 p.land=Math.max(0,p.land-dt)
 p.vy-=15*dt;p.y+=p.vy*dt
 if(p.y<=0){if(p.vy< -2)p.land=.24;p.y=p.vy=0}
}
export class Match{
 players=names.map((_,i)=>new Actor(i))
 score=[0,0];loss=[0,0];round=1;attack=0;phase:"buy"|"live"|"armed"|"end"|"result"="buy"
 time=0;elapsed=0;carrier=0;spike:Point={x:0,z:0};vault=-1
 drops:Drop[]=[];clouds:Cloud[]=[];beep=0;plan=0;alert=-1;defuser=-1
 seed=41;winner=-1;reason="";history:{winner:number,reason:string,cash:number}[]=[]
 lastDrop=-1;dropCooldown=0;recon=-1;reportUntil=0;roundKills=0
 undo:{bag:Actor["bag"],cash:number,slot:number}[]=[]
 fx:(e:Fx)=>void=()=>{}
 constructor(public full=false,public hard=false){this.reset(true)}
 get me(){return this.players[0]}
 get active(){return this.phase==="live"||this.phase==="armed"}
 get swapped(){return this.round===(this.full?9:3)}
 random(){this.seed=(Math.imul(this.seed,1664525)+1013904223)>>>0;return this.seed/4294967296}
 alive(team:number){return this.players.filter(p=>p.alive&&p.team===team)}
 reset(fresh=false){
  if(this.swapped){this.attack=1;fresh=true}
  this.phase="buy";this.time=this.full?20:12;this.elapsed=0;this.drops=[];this.clouds=[];this.undo=[]
  this.lastDrop=this.recon=-1;this.reportUntil=this.dropCooldown=this.roundKills=0
  this.vault=this.alert=this.defuser=-1;this.plan=(this.round===1?0:(this.random()>.5?0:1))
  this.carrier=this.attack*5;this.spike={x:0,z:0}
  if(fresh)this.loss=[0,0]
  this.players.forEach((p,i)=>{
   const offense=p.team===this.attack,sign=this.plan===0?-1:1,j=i%5
   const alive=p.alive
   if(fresh||!alive)p.bag=loadout()
   if(fresh){p.cash=this.full?800:3800;if(!this.full){p.bag.slots[0]=gun(2);p.cash-=2650}}
   const {bag,cash,kills,deaths,actions,assists}=p
   Object.assign(p,new Actor(i),{bag,cash,kills,deaths,actions,assists})
   for(const item of p.bag.slots){
    item.ammo=guns[item.id].mag;item.reserve=guns[item.id].mag*3
   }
   p.x=(offense?[-13.2,-16,-19,-10,-6.5][j]*-sign:[-14,-19,14,19,6][j])
   p.z=offense?[17.9,16.6,16.7,19,19][j]:-22.5
   p.yaw=offense?sign*.217:Math.PI
   p.slot=p.bag.slots[0].id?0:1
   if(i){
    if(!p.bag.slots[0].id)this.buy(p,p.cash>=2650?2:1)
    if(!offense&&j%2===0)this.buy(p,7)
    this.buy(p,p.cash>=1000?6:5)
   }
  })
  // Quick practice starts with an auto-purchase the player may undo.
  if(fresh&&!this.full)this.undo.push({bag:loadout(),cash:3800,slot:1})
 }
 buy(p:Actor,id:number){
  if(this.phase!=="buy"||!p.alive||!Number.isInteger(id)||id<1||!gear[id]||Number(gear[id][1])>p.cash)return false
  const b=p.bag
  if(id<5&&b.slots[0].id===id||id===5&&b.armor===100||id===6&&b.helmet&&b.armor===100||id===7&&(p.team===this.attack||b.kit)||id===8&&b.veil)return false
  if(!p.id)this.undo.push({bag:structuredClone(b),cash:p.cash,slot:p.slot})
  p.cash-=Number(gear[id][1])
  if(id<5){b.slots[0]=gun(id);p.slot=0}
  if(id===5||id===6){b.armor=100;if(id===6)b.helmet=true}
  if(id===7)b.kit=true
  if(id===8)b.veil=true
  return true
 }
 refund(){
  if(this.phase!=="buy")return
  const prev=this.undo.pop();if(prev)Object.assign(this.me,prev)
 }
 start(){if(this.phase==="buy"){this.phase="live";this.time=105;this.undo=[];this.fx({kind:"go",p:this.me})}}
 reload(p:Actor){
  if(this.active&&p.alive&&!p.reload&&p.weapon.ammo<p.spec.mag&&p.weapon.reserve&&p.interact===0){
   p.reload=p.spec.reload;this.fx({kind:"reload",p})
  }
 }
 drop(p:Actor,spike=false){
  if(!this.active||!p.alive)return
  if(spike&&this.carrier===p.id){
   this.carrier=-1;this.spike={x:p.x,z:p.z};p.interact=0
   this.lastDrop=p.id;this.dropCooldown=this.elapsed+2
  }
  if(!spike&&p.bag.slots[0].id){
   this.drops.push({weapon:p.bag.slots[0],x:p.x,z:p.z});p.bag.slots[0]=gun(0);p.equip(1)
  }
 }
 veil(p:Actor){
  if(!p.alive||!this.active||!p.bag.veil||p.interact)return
  const dx=Math.sin(p.yaw),dz=-Math.cos(p.yaw)
  const d=Math.max(0,trace(p,1,dx,0,dz,14)-.55)
  this.clouds.push({x:p.x+dx*d,z:p.z+dz*d,time:17});p.bag.veil=false;this.fx({kind:"veil",p})
 }
 damage(p:Actor,v:Actor,n:number,head=false){
  if(!this.active||!v.alive||p.team===v.team)return
  if(v.bag.armor&&(!head||v.bag.helmet)){
   const absorb=Math.min(v.bag.armor,Math.round(n*.29));v.bag.armor-=absorb;n-=absorb
  }
  v.hp=Math.max(0,v.hp-n);v.hurt[p.id]+=n
  this.fx({kind:"hit",p,victim:v,head})
  if(!v.hp){
   if(v.id===this.carrier){this.spike={x:v.x,z:v.z};this.carrier=-1}
   if(v.bag.slots[0].id)this.drops.push({weapon:v.bag.slots[0],x:v.x,z:v.z})
   v.interact=0
   p.kills++;v.deaths++;p.cash=Math.min(12000,p.cash+(p.weapon.id===1?430:300))
   if(!p.id)this.roundKills++
   for(const a of this.players)if(a!==p&&v.hurt[a.id]>=32)a.assists++
   this.fx({kind:"kill",p,victim:v,head})
  }
 }
 fire(p:Actor){
  if(!this.active||!p.alive||p.cool>0||p.reload>0||p.interact)return
  if(!p.weapon.ammo){this.reload(p);return}
  const g=p.spec,b=p.burst,spread=.0015+.011*Math.max(0,p.speed-.45)+.06*+(p.y>0)+.08*p.land+.0006*Math.min(b,10)
  const yaw=p.yaw+recoil[b%16]*.011*g.kick+(this.random()-.5)*spread
  const pitch=p.pitch+Math.min(b,7)*.0034*g.kick+(this.random()-.5)*spread
  const x=Math.sin(yaw)*Math.cos(pitch),z=-Math.cos(yaw)*Math.cos(pitch),y=Math.sin(pitch)
  p.cool=g.delay;p.burst++;p.recovery=.32;p.weapon.ammo--
  let len=trace(p,p.eye,x,y,z),victim:Actor|undefined,zone=1
  for(const v of this.players){
   if(v.team===p.team||!v.alive)continue
   const dx=v.x-p.x,dz=v.z-p.z,t=(dx*x+dz*z)/(x*x+z*z)
   if(t<0||t>=len)continue
   const h=p.eye+y*t-v.y,high=v.eye-v.y
   if(h<0||h>high+.23)continue
   const head=h>high-.17
   if(Math.hypot(dx-x*t,dz-z*t)>(head?.205:.345))continue
   zone=head?4.1:h<.65?.73:1;victim=v;len=t
  }
  this.fx({kind:"shot",p,x:p.x+x*len,y:p.eye+y*len,z:p.z+z*len,victim})
  if(victim)this.damage(p,victim,Math.round(g.power*zone*clamp(1-(len-16)*.006,.72,1)),zone>2)
 }
 canUse(p:Actor){
  if(!p.alive)return false
  if(this.phase==="live")return this.carrier===p.id&&siteAt(p)>=0
  return this.phase==="armed"&&p.team!==this.attack&&dist(p,this.spike)<2.3&&clear(p,this.spike)
 }
 duration(p:Actor){return p.team===this.attack?3.2:p.bag.kit?5:8}
 interact(p:Actor,i:Input){
  if(!i.use||!this.canUse(p)||p.speed>.6||p.y>0){p.interact=0;return}
  p.reload=0
  if(!p.interact)this.fx({kind:"link",p})
  p.interact+=dt
  if(p.interact<this.duration(p))return
  p.interact=0;p.actions++;p.cash=Math.min(12000,p.cash+300)
  if(p.team===this.attack){
   this.phase="armed";this.time=35;this.carrier=-1;this.spike={x:p.x,z:p.z};this.vault=siteAt(p);this.beep=0
   this.fx({kind:"arm",p})
  }else this.end(p.team,"Cipher disarmed")
 }
 pickup(p:Actor){
  if(!this.active||!p.alive||this.canUse(p))return
  const n=this.drops.findIndex(d=>dist(p,d)<1.7&&clear(p,d))
  if(n<0)return
  const [d]=this.drops.splice(n,1);this.drop(p)
  p.bag.slots[0]=d.weapon;p.equip(0)
 }
 end(team:number,why:string){
  if(!this.active)return
  this.phase="end";this.winner=team;this.reason=why;this.score[team]++;this.time=4
  for(const p of this.players){
   const pay=p.team===team?3000:why==="Time expired"&&p.alive?1000:1900+400*this.loss[p.team]
   p.cash=Math.min(12000,p.cash+pay+(p.team===this.attack&&this.vault>=0?600:0));p.interact=0
  }
  this.loss[team]=Math.max(0,this.loss[team]-1);this.loss[1-team]=Math.min(3,this.loss[1-team]+1)
  this.history.push({winner:team,reason:why,cash:this.me.cash})
  this.fx({kind:team?"lost":"won",p:this.me})
 }
 bot(p:Actor){
  const input=idle(),atk=p.team===this.attack,j=p.id%5
  p.think-=dt;p.nextRoute-=dt
  if(p.think<=0){
   p.think=.11+this.random()*.09
   let best=45,target=-1
   for(const a of this.players){
    if(!a.alive||a.team===p.team)continue
    const d=dist(a,p)
    if(d>=best||!clear(p,a)||obscured(p,a,this.clouds))continue
    const front=((a.x-p.x)*Math.sin(p.yaw)-(a.z-p.z)*Math.cos(p.yaw))/d
    if(front<.12&&d>8&&a.recovery<=0&&a.speed<3)continue
    target=a.id;best=d
   }
   if(target!==p.focus){
    p.focus=target;p.react=.56+this.random()*.59+(target===0&&!this.hard?.44:0)
   }
   if(target>=0&&!atk&&Math.abs(this.players[target].x)>10){
    this.alert=+(this.players[target].x>0)
    if(!p.team){this.recon=this.alert;this.reportUntil=this.elapsed+3}
   }
  }
  const enemy=this.players[p.focus]
  if(!p.weapon.ammo)this.reload(p)
  if(enemy?.alive&&clear(p,enemy)&&!obscured(p,enemy,this.clouds)&&!(p.interact&&this.time<10)){
   const d=Math.max(.5,dist(p,enemy)),diff=Math.atan2(enemy.x-p.x,p.z-enemy.z)-p.yaw
   p.yaw+=clamp(Math.atan2(Math.sin(diff),Math.cos(diff)),-.16,.16)
   p.pitch=Math.atan2(enemy.eye-.38-p.eye,d)
   p.react-=dt
   if(p.react<=0&&p.cool<=0&&!p.reload){
    const err=(enemy.id===0?(this.hard?.78:1.4):1)*(.039+.61/d)
    p.yaw+=(this.random()-.5)*err*2;p.pitch+=(this.random()-.5)*err
    input.fire=true
    if(p.burst>=3)p.react=.49+this.random()*.45
   }
   return input
  }
  const side=this.vault>=0?this.vault:atk?this.plan:this.alert>=0?this.alert:+(j>=2&&j!==4)
  const site=sites[side],dir=side?1:-1
  let goal:Point=site
  if(atk){
   if(this.carrier===-1&&this.vault<0)goal=this.spike
   else if(this.carrier===p.id){
    if(this.canUse(p)){input.use=true;return input}
   }else{
    const post=this.vault>=0
    goal={x:site.x+[0,2.5,-3,5,-3.5][j]*dir,z:site.z+[-1,3,-3,-4,4][j]}
    if(!post&&j===4&&this.elapsed<6)goal={x:4,z:0}
   }
  }else if(this.vault>=0){
   if(this.defuser===p.id){
    goal=this.spike
    if(this.canUse(p)){input.use=true;return input}
   }else goal={x:site.x+[-3,0,3,3,-3][j],z:site.z+[-2,3,2,-3,1][j]}
  }else{
   goal={x:site.x+[-3,4,-3,4,-2.7][j]*dir,z:site.z+[-2,-4,-3,-3,4][j]}
   if(j===4&&this.alert<0)goal={x:3.5,z:-6}
   if(this.elapsed>24&&this.time>22&&j%2)goal={x:dir*17,z:14}
  }
  if(dist(p,goal)>.55){
   if(p.nextRoute<=0||!p.way||dist(p,p.way)<.3){p.way=route(p,goal);p.nextRoute=.34}
   p.yaw=Math.atan2(p.way.x-p.x,p.z-p.way.z);p.pitch=-.025
   input.forward=atk&&this.carrier===p.id?1:.84
   input.walk=!atk&&this.vault<0&&this.elapsed<2.5
  }else{p.yaw=(atk&&this.vault<0?0:Math.PI)+Math.sin(this.elapsed+j)*.73;p.pitch=0}
  return input
 }
 tick(cmd:Input){
  if(this.phase==="result")return
  this.time-=dt
  if(this.phase==="end"){
   if(this.time<=0){
    if(this.full?(Math.max(...this.score)>=9&&Math.abs(this.score[0]-this.score[1])>=2||this.round>=20):Math.max(...this.score)>=3)this.phase="result"
    else{this.round++;this.reset()}
   }
   return
  }
  if(this.phase==="buy"){if(this.time<=0)this.start();return}
  this.elapsed+=dt
  this.clouds=this.clouds.filter(s=>(s.time-=dt)>0)
  if(this.phase==="armed"){
   this.beep-=dt
   if(this.beep<=0){this.fx({kind:"beep",p:this.me,...this.spike});this.beep=this.time<5?.18:this.time<12?.45:1}
   this.defuser=this.alive(1-this.attack).filter(a=>a.id||a.interact).sort((a,b)=>(dist(a,this.spike)-3*+(a.interact>0))-(dist(b,this.spike)-3*+(b.interact>0)))[0]?.id??-1
  }
  if(this.time<=0){this.phase==="armed"?this.end(this.attack,"Cipher breached"):this.end(1-this.attack,"Time expired");return}
  for(const p of this.players){
   if(!p.alive||!this.active)continue
   p.cool-=dt
   if((p.recovery-=dt)<=0)p.burst=0
   if(p.reload>0&&(p.reload-=dt)<=0){
    const n=Math.min(p.weapon.reserve,p.spec.mag-p.weapon.ammo)
    p.weapon.ammo+=n;p.weapon.reserve-=n;p.reload=0
   }
   const i=p.id===0?cmd:this.bot(p)
   move(p,i)
   if(p.stride-p.lastFoot>1.95&&p.speed>2.9&&!p.y){p.lastFoot=p.stride;this.fx({kind:"step",p})}
   if(this.phase==="live"&&this.carrier===-1&&p.team===this.attack&&dist(p,this.spike)<1.35&&clear(p,this.spike)
    &&(p.id!==this.lastDrop||this.elapsed>=this.dropCooldown)){
    this.carrier=p.id;this.fx({kind:"take",p})
   }
   this.interact(p,i)
   if(i.fire)this.fire(p)
   if(!this.alive(1-this.attack).length)this.end(this.attack,"Custodians eliminated")
   else if(this.phase==="live"&&!this.alive(this.attack).length)this.end(1-this.attack,"Intruders eliminated")
  }
 }
}

