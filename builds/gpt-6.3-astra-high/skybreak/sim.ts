import {clamp,dist,floor,ground,blocks,inside,pois,resolve,rng,trace,vents,caches,sockets,TAU,type Vec,type Point} from './world'
import {ammo,callsigns,caps,guns,item,limits,names,phases,power,tiers,times,ruleVersion,type Item} from './content'
export const dt=1/30
export const forward=(yaw:number,pitch:number)=>({x:Math.sin(yaw)*Math.cos(pitch),y:Math.sin(pitch),z:Math.cos(yaw)*Math.cos(pitch)})
export function along(a:Vec,b:Vec,t:number){return {x:a.x+b.x*t,y:a.y+b.y*t,z:a.z+b.z*t}}
export const up=(p:Vec,y:number)=>({...{x:p.x,z:p.z},y:p.y+y})
export function mix(a:number,b:number,f:number){return a+(b-a)*f}
export class Actor{
 x=0;y=0;z=0;yaw=0;pitch=0;vy=0;speed=0;stride=0;mode:'deck'|'fall'|'wing'|'land'='deck'
 hp=100;aegis=50;reserve=0;safe=0;kills=0;damage=0;distance=0;shots=0;hits=0;storm=0
 bag:(Item|null)[]=Array(5).fill(null);slot=0;ammo=[0,0,0];cool=0;busy=0;duration=0;action='';flash=0
 stamina=5;rest=0;slide=0;gate=0;crouch=false;ads=false;shoulder=1;grapple:Vec|null=null;launched=false;landed=false
 focus=-1;think=0;dest:Point={x:0,z:0};jumpAt=0;side=1;respawn=0;last=-1;lastTime=0
 constructor(public id:number,public name:string){}
 get held(){return this.bag[this.slot]}
 get height(){return this.crouch?1.25:1.92}
 get alive(){return this.hp>0}
 get altitude(){return this.y-ground(this.x,this.z)}
 get wet(){return this.mode==='land'&&ground(this.x,this.z)<-1&&this.y<0}
 cancel(){this.busy=0;this.action=''}
}
export function camera(a:Actor){
 const air=a.mode!=='land', deck=a.mode==='deck',dir=forward(a.yaw,a.pitch), r=forward(a.yaw+Math.PI/2,0)
 const pivot=up(a,air?1.3:a.height-.12)
 const end=along(along(up(pivot,air?.6:a.ads?.08:.26),r,air?0:(a.ads?.68:.86)*a.shoulder),dir,deck?-19:air?-6.9:a.ads?-1.83:-3.25)
 const t=Math.max(0,trace(pivot,end,.16)-.025)
 return {pos:{x:mix(pivot.x,end.x,t),y:mix(pivot.y,end.y,t),z:mix(pivot.z,end.z,t)},dir,t}
}
export type Loot=Vec & {id:number,it:Item|null,box:boolean,supply:boolean,ammo:number[]}
export type Signal={kind:string,p:Vec,end?:Vec,value?:string,enemy?:boolean}
export class Controls{keys=new Set<string>();press=new Set<string>();fire=false;aim=false
 has(k:string){return this.keys.has(k)}
 tap(k:string){return this.press.has(k)}
 clear(){this.keys.clear();this.press.clear();this.fire=this.aim=false}
}
export class Match{
 readonly version=ruleVersion
 random:()=>number
 actors:Actor[]=[];loot:Loot[]=[];serial=0;clock=0;time=0;phase=0;elapsed=0;wait=0;closing=false
 stage:'ready'|'play'|'over'='ready';place=0;watch=-1;survival=0;killer='';winner='';alive=24
 field={x:0,z:0,r:190};prev={...this.field};next={...this.field};target:Point={x:0,z:0}
 marker:Point|null=null;feed:{text:string,time:number}[]=[];events:Signal[]=[];log:string[]=[]
 notice='';noticeT=0;hit=0;hurt=0;bearing=0;hitColor='';supply:Loot|null=null;region=pois[0]
 get me(){return this.actors[0]}
 get nearby(){let o:Loot|undefined,d=3.35;for(const l of this.loot){const n=Math.hypot(this.me.x-l.x,this.me.z-l.z,this.me.y-l.y);if(n<d){d=n;o=l}}return o}
 constructor(public seed:number,public practice=false){
  this.random=rng(seed)
  this.target=[{x:0,z:3},{x:0,z:-7},{x:2,z:13},{x:-2,z:4}][seed>>>0&3]
  this.setPhase(0)
  for(const s of sockets)this.spawn(s,item(this.int(7),this.tier()))
  for(const s of caches)this.spawn(s,null)
  for(let i=0;i<(practice?7:24);i++){
   const a=new Actor(i,i?callsigns[i-1]:'You');this.actors.push(a)
   a.z=-123;a.y=78;a.pitch=-.44;a.jumpAt=(i-1+this.random())*.66
   a.dest=pois[1+this.int(5)]
   if(Math.abs(a.jumpAt-7.5)<2.5)a.dest=pois[0]
   else if(a.jumpAt<7)a.dest=pois[3+this.int(2)]
   else a.dest=pois[[1,2,5][this.int(3)]]
   if(i%3===1)a.dest={x:Math.sin(i*45)*23,z:-119+a.jumpAt*16}
   a.dest={x:a.dest.x+this.random()*28-14,z:a.dest.z+this.random()*26-13}
   if(practice){
    a.mode='land';a.landed=true;a.z=i?[-1,-3,2,10,15,22,30][i]:-19;a.x=i?[0,.83,-4,3,2,1,4][i]:0;a.y=ground(a.x,a.z);a.yaw=i?Math.PI:0;a.pitch=i?0:-.05
    a.dest={x:a.x,z:a.z};a.bag=[item(0,2),item(2,3),item(7,1,4),item(8,2,4),item(11,3)]
    a.ammo=[200,40,80];a.hp=i?100:76
   }
  }
  if(practice){this.alive=7;this.stage='play';for(let i=0;i<10;i++)this.spawn({x:3.2,z:-17+i*2.3},item([1,3,4,5,6,9,10,11,8,7][i],i%5))}
 }
 int(n:number){return Math.floor(this.random()*n)}
 tier(){const r=this.random();return r<.36?0:r<.7?1:r<.93?2:3}
 spawn(p:Point,it:Item|null,supply=false,y=ground(p.x,p.z)){
  const l={id:++this.serial,x:p.x,z:p.z,y,it,box:!it,supply,ammo:[0,0,0]};this.loot.push(l);return l
 }
 signal(kind:string,p:Vec,end?:Vec,value?:string,enemy=false){this.events.push({kind,p:up(p,0),end,value,enemy})}
 say(s:string){this.notice=s;this.noticeT=2.3}
 setPhase(i:number){
  this.phase=i;this.elapsed=0;this.prev={...this.field};this.wait=phases[i][0]
  const r=phases[i][2],f=[.25,.32,.45,.72,1,1,1][i],a=this.random()*TAU
  const offset=[36,22,14,7,0,5,0][i]
  this.next={x:mix(this.prev.x,this.target.x,f)+Math.sin(a)*offset,z:mix(this.prev.z,this.target.z,f)+Math.cos(a)*offset,r}
  const shift=dist(this.prev,this.next)
  if(i<5&&shift>this.prev.r-r){
   const step=(this.prev.r-r)/shift
   this.next.x=mix(this.prev.x,this.next.x,step);this.next.z=mix(this.prev.z,this.next.z,step)
  }
  if(i>=5&&blocks.some(b=>inside(this.next.x,this.next.z,b,1)))this.next={...this.target,r}
  if(i===2){this.supply=this.spawn({x:1,z:-4},null,true,50);this.say('Supply capsule inbound')}
 }
 tickField(){
  const [delay,dur]=phases[this.phase];this.elapsed+=dt;this.closing=this.elapsed>=delay
  const t=clamp((this.elapsed-delay)/dur,0,1);this.wait=Math.max(0,delay+(this.closing?dur:0)-this.elapsed)
  for(const k of ['x','z','r'] as const)this.field[k]=mix(this.prev[k],this.next[k],t)
  if(t===1&&this.phase<phases.length-1){this.setPhase(this.phase+1);this.closing=false}
  if(this.supply)this.supply.y=Math.max(6,this.supply.y-dt*6)
 }
 equip(a:Actor,n:number){if(n!==a.slot&&n>=0&&n<5){a.cancel();a.slot=n;a.cool=Math.max(a.cool,.12)}}
 drop(a:Actor,n:number){
  const it=a.bag[n];if(!it)return
  a.cancel();a.bag[n]=null
  this.spawn(a,it,false,a.y)
 }
 take(a:Actor,l:Loot){
  if(!this.loot.includes(l)||dist(a,l)>3.4||Math.abs(l.y-a.y)>3.4)return
  this.loot.splice(this.loot.indexOf(l),1)
  if(l===this.supply)this.supply=null
  if(!l.it){
   l.it=item(this.int(7),l.supply?4:Math.min(3,1+this.tier()))
   this.spawn({x:l.x+.9,z:l.z+.4},item(this.random()<.48?7:8,1,2),false,l.y)
   this.spawn({x:l.x-.95,z:l.z+.4},item([9,10,11][this.int(3)],2),false,l.y)
   this.signal('cache',l)
  }
  const it=l.it,g=guns[it.id]
  if(g)l.ammo[g[5]]+=g[0]*2
  a.ammo=a.ammo.map((n,i)=>Math.min(caps[i],n+l.ammo[i]))
  if(!g){
   const stack=a.bag.find(b=>b&&b.id===it.id&&b.n<limits[it.id-7])
   if(stack){const add=Math.min(it.n,limits[it.id-7]-stack.n);stack.n+=add;it.n-=add}
  }
  if(it.n>0||g){
   let n=a.bag.indexOf(null);if(n<0){n=a.slot;this.drop(a,n)}
   a.bag[n]=it;if(g||!a.held)this.equip(a,n)
  }
  if(!a.id){this.signal('pickup',a);this.say(tiers[it.tier]+' '+names[it.id]);this.log.push(this.notice)}
 }
 use(a:Actor,reload=false){
  const it=a.held;if(!it||a.busy||a.mode!=='land')return
  const g=guns[it.id]
  if(g){
   if(!reload||it.n>=g[0])return
   if(!a.ammo[g[5]]){if(!a.id)this.say('No '+ammo[g[5]]+' ammo');return}
   a.action='Reloading';a.busy=g[4]*(1-it.tier*.055)
  }else{
   if(reload)return
   if(it.id===11){
    if(a.cool>0||a.grapple)return
    const c=camera(a),end=along(c.pos,c.dir,33),f=trace(c.pos,end)
    a.grapple=along(c.pos,c.dir,33*f);a.grapple.y=Math.max(a.grapple.y,ground(a.grapple.x,a.grapple.z)+.1)
    a.cool=1.2;this.consume(a);this.signal('spring',a,a.grapple);return
   }
   if(([7,10].includes(it.id)&&a.hp>=100)||(it.id===8&&a.reserve>=50)||(it.id===9&&a.aegis>=50)){
    if(!a.id)this.say('Already full');return
   }
   a.action=names[it.id];a.busy=times[it.id-7]
  }
  a.duration=a.busy;if(!a.id)this.signal('use',a)
 }
 consume(a:Actor){if(a.held&&--a.held.n<=0){a.bag[a.slot]=null;const n=a.bag.findIndex(Boolean);if(n>=0)a.slot=n}}
 finish(a:Actor){
  const it=a.held;a.cancel();if(!it)return
  const g=guns[it.id]
  if(g){
   const n=Math.min(g[0]-it.n,a.ammo[g[5]])
   it.n+=n;a.ammo[g[5]]-=n
  }else{
   if(it.id===8)a.reserve=Math.min(50,a.reserve+25)
   else if(it.id===9)a.safe=8
   else a.hp=Math.min(100,a.hp+(it.id===7?35:100))
   this.consume(a)
  }
  if(!a.id)this.signal('ready',a)
 }
 hurtActor(v:Actor,n:number,by?:Actor,head=false){
  if(!v.alive||this.stage!=='play')return
  const shield=v.aegis+v.reserve
  const real=Math.min(n,v.hp+shield)
  if(by){
   v.last=by.id;v.lastTime=this.time;by.damage+=real;v.safe=0
   const first=Math.min(v.aegis,n);v.aegis-=first;n-=first
   const second=Math.min(v.reserve,n);v.reserve-=second;n-=second
   if(!by.id){
    this.hit=.19;this.hitColor=head?'#ffca4e':shield?'#68edff':'#fff'
    this.signal(head?'head':shield?'shield':'hit',up(v,v.height),undefined,''+Math.round(real))
    if(shield&&!v.aegis&&!v.reserve)this.signal('break',v)
   }
   if(!v.id){this.hurt=.65;this.bearing=Math.atan2(by.x-v.x,by.z-v.z);this.signal('hurt',v)}
  }else v.storm+=n
  if(v.held?.id===10)v.cancel()
  v.hp=Math.max(0,v.hp-n)
  if(v.hp>0)return
  if(!by&&v.last>=0&&this.time-v.lastTime<12)by=this.actors[v.last]
  if(by){by.kills++;if(!by.id){this.say('Eliminated  •  '+v.name);this.signal('kill',v)}}
  if(this.practice){v.respawn=3;return}
  this.feed.unshift({text:(by?.name??'Riftstorm')+'  ›  '+v.name,time:this.time})
  v.bag.forEach((it,i)=>{if(it){const l=this.spawn({x:v.x+Math.sin(i*2)*.8,z:v.z+Math.cos(i*2)*.8},it,false,v.y);if(i===0)l.ammo=v.ammo.slice()}})
  if(!v.id){this.place=this.alive;this.survival=this.time;this.killer=by?.name??'Riftstorm';this.watch=by?.alive?by.id:-1}
  this.alive--
  if(this.alive===1||!v.id){
   this.winner=this.actors.find(p=>p.alive)?.name??''
   if(this.alive>1)this.winner=''
   this.place=this.place||1;this.stage='over';this.signal(this.place===1?'victory':'out',this.me)
  }
 }
 shoot(a:Actor,foe?:Actor,melee=false){
  const it=a.held,g=it&&guns[it.id]
  if(a.mode!=='land'||a.cool>0||a.busy||a.wet)return
  if(!melee){
   if(!it)return
   if(!g){this.use(a);return}
   if(it.n<=0){this.use(a,true);return}
   it.n--;a.cool=1/g[2];a.flash=.09
  }else a.cool=.55
  a.shots++
  const muzzle=up(a,a.height-.39),range=melee?3:135
  let origin=muzzle,dir=forward(a.yaw,a.pitch)
  if(!a.id){const c=camera(a);origin=c.pos;dir=c.dir}
  if(foe){
   const d=dist(a,foe)||1
   a.yaw=Math.atan2(foe.x-a.x,foe.z-a.z);a.pitch=Math.atan2(foe.y+foe.height*.62-origin.y,d)
   dir=forward(a.yaw,a.pitch)
  }
  let scored=false
  const pellets=!melee&&g?.[5]===1?8:1
  const tally=new Map<Actor,{n:number,head:boolean}>()
  for(let i=0;i<pellets;i++){
   const spread=melee?.06:g![6]*(1-it!.tier*.08)*(pellets>1?1:a.ads?.32:a.crouch?.65:1)*(a.speed>5?1.6:1)+(foe?.id===0?.077:foe?.062:0)
   const angle=this.random()*TAU,r=spread*Math.sqrt(this.random())
   const ray={x:dir.x+Math.cos(angle)*Math.cos(a.yaw)*r,y:dir.y+Math.sin(angle)*r,z:dir.z-Math.cos(angle)*Math.sin(a.yaw)*r}
   let best=range*trace(origin,along(origin,ray,range)),victim:Actor|undefined,head=false,limb=false
   for(const v of this.actors){
    if(v===a||!v.alive||v.mode==='deck')continue
    const dx=v.x-origin.x,dz=v.z-origin.z
    const t=(dx*ray.x+dz*ray.z)/(ray.x**2+ray.z**2||1)
    const h=(origin.y+t*ray.y-v.y)/v.height
    if(t<=0||t>=best||h<0||h>1.08||Math.hypot(dx-ray.x*t,dz-ray.z*t)>(h>.8?.315:.48))continue
    best=t;victim=v;head=h>.8;limb=h<.33
   }
   let end=along(origin,ray,best)
   if(!a.id){
    const f=trace(muzzle,end)
    if(f<.995){end={x:mix(muzzle.x,end.x,f),y:mix(muzzle.y,end.y,f),z:mix(muzzle.z,end.z,f)};victim=undefined}
   }
   if(!i)this.signal(melee?'punch':'shot',along(muzzle,dir,.75),end,undefined,!!a.id)
   if(victim){
    const damage=melee?35:power(it!)*clamp(1-(best/g![3]-1)*.44,.35,1)*(head?1.65:limb?.8:1)
    const old=tally.get(victim);tally.set(victim,{n:(old?.n??0)+damage,head:head||!!old?.head});scored=true
   }
  }
  if(scored)a.hits++
  for(const [v,hit] of tally)this.hurtActor(v,Math.round(Math.min(hit.n,125)),a,hit.head)
  if(!a.id&&!melee)a.pitch=Math.min(1.28,a.pitch+(a.ads?.004:.009)*(1-it!.tier*.1))
 }
 spectate(next=false){
  if(this.me.alive||this.alive<2)return
  if(next||!this.actors[this.watch]?.alive){
   do{this.watch=(this.watch+1)%this.actors.length}while(!this.actors[this.watch]?.alive)
  }
  this.stage='play'
 }
 get watching(){return this.stage==='play'&&!this.me.alive}
 get viewer(){return this.watching?this.actors[this.watch]:this.me}
 fly(a:Actor,c:Controls){
  if(a.mode==='deck'){
   a.z=-123+this.time*16
   if(this.time<15.4&&(a.id?this.time<a.jumpAt:!c.tap('Space')))return
   a.mode='fall';a.vy=-9
   if(!a.id)this.signal('spring',a)
  }
  if(a.mode==='fall'&&((a.altitude<21&&a.vy<=0)||(!a.id&&c.tap('KeyZ')&&a.vy<=0))){a.mode='wing';a.vy=-5.3;a.launched=false;if(!a.id)this.signal('sail',a)}
  const wing=a.mode==='wing',speed=wing?13:16
  let dx=0,dz=0
  if(a.id){
   a.yaw=Math.atan2(a.dest.x-a.x,a.dest.z-a.z)
   const reach=Math.min(speed,dist(a,a.dest)*2)
   dx=Math.sin(a.yaw)*reach;dz=Math.cos(a.yaw)*reach
  }else{
   const f=(c.has('KeyW')?1:c.has('KeyS')?-.58:.28),r=+c.has('KeyD')-+c.has('KeyA')
   dx=(Math.sin(a.yaw)*f+Math.cos(a.yaw)*r)*speed
   dz=(Math.cos(a.yaw)*f-Math.sin(a.yaw)*r)*speed
  }
  a.x+=dx*dt;a.z+=dz*dt
  if(!wing)a.vy=Math.max(-28,a.vy-23*dt)
  const h=floor(a.x,a.z,a.y)
  a.y+=a.vy*dt
  if(a.y<=h){
   a.mode='land';a.vy=0;a.y=h;a.pitch=-.09;resolve(a)
   if(!a.landed){
    a.landed=true;const l=this.spawn(a,item(6),false,a.y);this.take(a,l)
    if(!a.id)this.say('Touchdown  •  Harbor Pistol')
   }
   if(!a.id)this.signal('land',a)
  }else resolve(a)
 }
 bot(a:Actor){
  if(this.practice){
   a.x=a.dest.x+Math.sin(this.time*.8+a.id)*(a.id===1?.18:1.4)
   a.stride+=dt*3;a.speed=1;a.y=ground(a.x,a.z);return
  }
  a.think-=dt
  const unsafe=dist(a,this.next)>this.next.r*.87&&(this.closing||this.wait<9)
  if(a.think<=0){
   a.think=.32+this.random()*.23
   let range=38;a.focus=-1
   for(const t of this.actors){
    if(t===a||!t.alive||t.mode!=='land')continue
    const d=dist(a,t)
    const facing=((t.x-a.x)*Math.sin(a.yaw)+(t.z-a.z)*Math.cos(a.yaw))/(d||1)
    if(d>14&&facing<.18&&t.flash<=0&&!(a.last===t.id&&this.time-a.lastTime<3))continue
    if(d<range&&trace(up(a,1.5),up(t,1.32))===1){a.focus=t.id;range=d}
   }
   if(this.random()<.22)a.side*=-1
   const heal=a.bag.findIndex(b=>b&&(b.id===7&&a.hp<62||b.id===8&&a.reserve<25))
   if(!a.busy&&heal>=0&&range>21){this.equip(a,heal);this.use(a)}
   if(!a.busy){
    let best=-1,score=-1
    a.bag.forEach((b,i)=>{if(b&&guns[b.id]&&(b.n||a.ammo[guns[b.id][5]])){
     const v=b.tier+(b.id===6?0:3)-(guns[b.id][5]===1&&range>18?2:0)
     if(v>score){best=i;score=v}
    }})
    if(best>=0){this.equip(a,best);if(!a.held?.n)this.use(a,true)}
   }
   let closest=unsafe&&this.closing?4:18,loot:Loot|undefined
   if(!a.busy&&a.bag.includes(null))for(const l of this.loot){
    const d=dist(a,l)
    if(d<closest&&Math.abs(l.y-a.y)<4&&(!l.it||l.it.id<9)){closest=d;loot=l}
   }
   if(loot&&closest<3)this.take(a,loot)
   if(loot&&closest>=3&&range>14)a.dest=loot
   else if((unsafe&&dist(a.dest,this.next)>this.next.r)||dist(a,a.dest)<3||!this.loot.includes(a.dest as Loot)&&'it' in a.dest){
    const ang=this.random()*TAU,rad=(.33+.61*this.random())*this.next.r
    if(unsafe||this.phase>3){
     const from=Math.atan2(a.x-this.next.x,a.z-this.next.z)+this.random()*.95-.475
     a.dest={x:this.next.x+Math.sin(from)*rad,z:this.next.z+Math.cos(from)*rad}
    }else{
     a.dest={x:a.x+Math.sin(ang)*26,z:a.z+Math.cos(ang)*26}
    }
   }
  }
  const t=this.actors[a.focus]
  let angle=Math.atan2(a.dest.x-a.x,a.dest.z-a.z),speed=unsafe?6.35:4.2
  if(t?.alive&&trace(up(a,1.5),up(t,1.32))===1){
   a.yaw=Math.atan2(t.x-a.x,t.z-a.z)
   if(!unsafe||dist(a,this.field)<this.field.r-10){angle=a.yaw+a.side*(dist(a,t)<8?2:1.13);speed=2.45}
   if(a.cool<=0&&!a.busy){
    this.shoot(a,t,dist(a,t)<2)
    a.cool+=this.random()*.32+.16+(t.id?0:.075)
   }
  }else a.yaw=angle
  const x=a.x,z=a.z
  this.move(a,angle,speed,false)
  if(Math.hypot(x-a.x,z-a.z)<speed*dt*.68){
   a.x+=Math.cos(angle)*a.side*dt*5;a.z-=Math.sin(angle)*a.side*dt*5;resolve(a)
   if(a.vy===0)a.vy=6.9
  }
 }
 move(a:Actor,angle:number,speed:number,jump:boolean){
  if(a.busy)speed*=.48
  if(a.wet)speed=Math.min(speed,5.2)
  if(a.grapple){
   const p=a.grapple,t=Math.min(1,dt*26/(Math.hypot(p.x-a.x,p.z-a.z,p.y-a.y)||1))
   a.x=mix(a.x,p.x,t);a.z=mix(a.z,p.z,t);a.y=mix(a.y,p.y,t);a.vy=0
   if(t===1)a.grapple=null
  }else{
   if(jump&&a.y<=floor(a.x,a.z,a.y)+.12){a.vy=6.9;if(!a.id)this.signal('spring',a)}
   a.x+=Math.sin(angle)*speed*dt;a.z+=Math.cos(angle)*speed*dt
  }
  resolve(a)
  const h=floor(a.x,a.z,a.y);a.vy-=dt*21;a.y+=a.vy*dt
  if(a.y<=h){a.y=h;a.vy=0}
  a.distance+=speed*dt;a.speed=speed;a.stride+=speed*dt*2.15
  if(vents.some(v=>dist(a,v)<1.85)&&a.altitude<.6){a.vy=32;a.mode='fall';a.launched=true;a.y+=.45;a.cancel();if(!a.id)this.signal('spring',a)}
 }
 control(a:Actor,c:Controls){
  const f=+c.has('KeyW')-+c.has('KeyS'),r=+c.has('KeyD')-+c.has('KeyA')
  const moving=!!(f||r),low=c.has('ControlLeft')||c.has('KeyC')
  a.ads=c.aim&&!!a.held&&a.held.id<7&&!a.busy
  const sprint=c.has('ShiftLeft')&&moving&&!a.ads&&a.stamina>0
  if(low&&a.speed>5.5&&a.gate<=0){a.slide=.94;a.gate=1.45;this.signal('slide',a)}
  a.crouch=low||a.slide>0
  if(sprint&&!a.crouch){a.stamina=Math.max(0,a.stamina-dt);a.rest=1.25}
  else if(a.rest<=0)a.stamina=Math.min(5,a.stamina+dt*1.5)
  const speed=a.slide>0?5+4*a.slide:!moving?0:a.crouch?2.8:sprint?7.3:a.ads?3:4.8
  this.move(a,a.yaw+Math.atan2(r,f),speed,c.tap('Space'))
  if(c.tap('KeyX'))a.shoulder*=-1
  if(c.tap('KeyE')){const l=this.nearby;if(l)this.take(a,l)}
  if(c.tap('KeyR'))this.use(a,true)
  if(c.tap('KeyF'))this.shoot(a,undefined,true)
  if(c.fire||c.tap('Fire'))this.shoot(a)
  if(c.tap('Ping')){
   const cam=camera(a),end=along(cam.pos,cam.dir,145)
   this.marker=along(cam.pos,cam.dir,145*trace(cam.pos,end))
  }
  this.region=pois.reduce((q,p)=>dist(a,p)<dist(a,q)?p:q)
 }
 step(c:Controls){
  if(this.stage==='over')return
  this.clock+=dt
  if(this.stage==='ready'){
   if(this.clock<3&&!c.tap('Space'))return
   this.stage='play';c.press.clear()
  }
  this.time+=dt;this.hit-=dt;this.hurt-=dt;this.noticeT-=dt
  if(!this.practice)this.tickField()
  for(const a of this.actors){
   if(this.alive===1||(!this.me.alive&&!this.watching))break
   if(!a.alive){if(this.practice&&(a.respawn-=dt)<=0){a.hp=100;a.aegis=50}continue}
   if(a.mode!=='land'){this.fly(a,c);continue}
   a.cool-=dt;a.flash-=dt;a.slide-=dt;a.gate-=dt;a.rest-=dt;a.safe+=dt
   if(a.safe>=8)a.aegis=Math.min(50,a.aegis+10*dt)
   if(a.busy>0&&(a.busy-=dt)<=0)this.finish(a)
   if(!this.practice&&(dist(a,this.field)>this.field.r||this.field.r===0))this.hurtActor(a,phases[this.phase][3]*dt)
   if(!a.alive||this.alive===1)continue
   if(a.id)this.bot(a);else this.control(a,c)
  }
  if(this.watching&&!this.viewer?.alive)this.spectate(true)
  c.press.clear()
 }
}
