export const KITS=[
 {name:'AR-4 Jackal',type:'Assault rifle',mag:30,dmg:30,rate:.09,reload:1.52,spread:.014,tag:'BALANCED',color:'#ffd16a'},
 {name:'M7 Kestrel',type:'Compact SMG',mag:40,dmg:23,rate:.067,reload:1.25,spread:.024,tag:'MOBILITY',color:'#95e0cc'},
 {name:'BR-12 Mesa',type:'Battle rifle',mag:18,dmg:49,rate:.23,reload:1.84,spread:.007,tag:'PRECISION',color:'#a7bdde'},
 {name:'P9 Relay',type:'Sidearm',mag:14,dmg:34,rate:.19,reload:1.12,spread:.014,tag:'SIDEARM',color:'#ddd'}
];
export const NAMES=['Nomad','Flint','Sable','Quill','Vesper','Talon','Rook','Mica','Frost','Rift','Echo','Ash'];
// x,z,width,depth,height,visual family
export const blocks=[
 [-21,10,12,15,5.6,'station'],[-19,-13,14,13,6.8,'station'],[20,3,12,17,6.4,'bay'],[20,-21,13,10,5,'bay'],
 [-5,-6,8,7,3.6,'dish'],[12,19,7,4,3.1,'cargo'],[-12,25,7,4,3.1,'cargo'],[-9,8,5,2,1.35,'wall'],[5,3,4.5,2,1.35,'wall'],
 [5,-17,6,3,3,'cargo'],[-8,-22,5,2,1.35,'wall'],[24,23,5,2,1.35,'wall'],[-23,-28,6,2,1.35,'wall'],
 [-4,18,3.1,2.6,1.55,'crate'],[9,-8,3.1,2.6,1.55,'crate'],[-19,-1,3.2,2.5,1.55,'crate'],[0,-28,4,2,1.35,'wall']
];
export const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
const dist=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
export function clear(x,z,y=0,r=.36){return Math.abs(x)<29-r&&Math.abs(z)<33-r&&!blocks.some(([bx,bz,w,d,h])=>y<h-.01&&Math.abs(x-bx)<w/2+r&&Math.abs(z-bz)<d/2+r)}
export function wallRay(x,y,z,dx,dy,dz,max){
 let best=max;
 for(const [bx,bz,w,d,h] of blocks){
 let lo=0,hi=best;
 for(const [o,v,a,b] of [[x,dx,bx-w/2,bx+w/2],[y,dy,0,h],[z,dz,bz-d/2,bz+d/2]]){
 if(Math.abs(v)<1e-7){if(o<a||o>b){hi=-1;break}}else{let t=(a-o)/v,u=(b-o)/v;lo=Math.max(lo,Math.min(t,u));hi=Math.min(hi,Math.max(t,u))}
 }if(hi>=lo)best=lo;
 }return best
}
function visible(a,b){let d=dist(a,b);return wallRay(a.x,1.47+a.y,a.z,(b.x-a.x)/d,(b.y-a.y)/d,(b.z-a.z)/d,d)>=d-.05}
function move(a,x,z){if(clear(a.x+x,a.z,a.y))a.x+=x;if(clear(a.x,a.z+z,a.y))a.z+=z}
const grid=[];
for(let z=-31;z<=32;z+=3)for(let x=-27;x<=27;x+=3)if(clear(x,z,0,.68))grid.push({x,z,links:[]});
grid.forEach(n=>{n.links=grid.filter(m=>dist(n,m)>0&&dist(n,m)<=3.01&&clear((n.x+m.x)/2,(n.z+m.z)/2,0,.65))});
function nearest(a){let best=grid[0],d=1e6;for(const n of grid){let l=dist(a,n);if(l<d){best=n;d=l}}return best}
function route(a,b){let s=nearest(a),end=nearest(b),q=[end],prev=new Map([[end,null]]);
 for(let i=0;i<q.length&&!prev.has(s);i++)for(let n of q[i].links)if(!prev.has(n)){prev.set(n,q[i]);q.push(n)}
 let path=[],n=s;while(n){path.push(n);n=prev.get(n)}return path}
export class Match{
 constructor({seed=37,kit=0,limit=35,seconds=240}={}){
 this.seed=seed;this.limit=limit;this.left=seconds;this.time=0;this.score=[0,0];this.events=[];this.winner=null;this.scan=0;this.charges=[];this.kit=kit;
 this.units=NAMES.map((name,i)=>({name,id:i,team:i<6?0:1,k:0,d:0,assists:0,shots:0,hits:0,best:0}));
 this.units.forEach(a=>this.spawn(a,true));
 }
 rand(){this.seed=(Math.imul(this.seed,1664525)+1013904223)>>>0;return this.seed/4294967296}
 spawn(a,first=false){let side=a.team?-1:1;let spots=[5,-3,14,-18,24,-25].map((x,i)=>({x,z:side*(29+(i%2)*2)}));
 let spot=first?spots[a.id%6]:spots.sort((a1,b)=>{const rank=s=>Math.min(100,...this.units.filter(e=>e.team!==a.team&&e.hp>0).map(e=>dist(e,s)-(visible({...s,y:0},e)?7:0)));return rank(b)-rank(a1)})[0];
 Object.assign(a,spot,{y:0,vy:0,mantle:null,jumpHeld:false,triggerHeld:false,history:[],yaw:a.team?Math.PI:.15,pitch:0,hp:100,cd:0,dead:0,shield:2,last:-10,momentum:0,ready:false,weapon:a.id===0?this.kit:a.id%3,slot:0,reloading:0,path:[],think:0,target:null,aim:0,attackAt:0,grenade:1,pulse:1,damagers:{},fired:-10,spawnX:spot.x,spawnZ:spot.z});a.mag=KITS[a.weapon].mag;a.mags=[a.mag,14]}
 emit(type,data){this.events.push({type,...data})}
 damage(v,a,amt,source='firearm'){if(this.winner!==null||v.hp<=0||a.team===v.team||v.shield>0)return false;
 v.hp=Math.max(0,v.hp-amt);v.last=this.time;v.history.push({by:a.id,amount:amt,time:this.time,source});if(v.history.length>8)v.history.shift();v.damagers[a.id]=this.time;this.emit('hit',{from:a.id,to:v.id,amount:amt});
 if(v.hp===0){v.dead=3;v.d++;a.k++;a.momentum++;a.best=Math.max(a.best,a.momentum);if(a.momentum===3)a.ready=true;
 for(const [id,when] of Object.entries(v.damagers))if(+id!==a.id&&this.time-when<6){this.units[id].assists++;this.emit('assist',{id:+id})}
 this.score[a.team]++;this.emit('kill',{from:a.id,to:v.id,distance:Math.round(dist(a,v)),weapon:a.weapon,source});if(this.score[a.team]>=this.limit)this.winner=a.team}
 return true}
 reload(a){if(a.hp&&a.reloading<=0&&a.mag<KITS[a.weapon].mag)a.reloading=KITS[a.weapon].reload}
 swap(a){if(!a.hp)return;a.mags[a.slot]=a.mag;a.slot=1-a.slot;a.weapon=a.slot?3:this.kit;a.mag=a.mags[a.slot];a.reloading=0;a.cd=.24}
 fire(a,ads=false){if(!a.hp||a.cd>0||a.reloading>0||this.winner!==null)return;if(!a.mag){this.reload(a);return}
 let w=KITS[a.weapon];a.shield=0;a.mag--;a.cd=w.rate;a.shots++;a.fired=this.time;
 let spread=w.spread*(ads?.26:1)*(a.id?2.8:1),yaw=a.yaw+(this.rand()-.5)*spread,pitch=a.pitch+(this.rand()-.5)*spread,dx=-Math.sin(yaw)*Math.cos(pitch),dz=-Math.cos(yaw)*Math.cos(pitch),dy=Math.sin(pitch),y=a.y+(a.crouch?1.15:1.67);
 let end=wallRay(a.x,y,a.z,dx,dy,dz,75),victim=null,head=false;
 for(let b of this.units){if(!b.hp||b.team===a.team)continue;
 let rx=b.x-a.x,rz=b.z-a.z,flat=dx*dx+dz*dz,t=(rx*dx+rz*dz)/flat,rad=.43;let off=(rx-t*dx)**2+(rz-t*dz)**2;if(off>rad*rad)continue;t-=Math.sqrt((rad*rad-off)/flat);
 let h=y+t*dy-b.y,top=b.crouch?1.48:1.98;if(t>0&&t<end&&h>=0&&h<=top){end=t;victim=b;head=h>top-.35}}
 this.emit('shot',{id:a.id,x:a.x,y,z:a.z,ex:a.x+dx*end,ey:y+dy*end,ez:a.z+dz*end});
 if(victim&&this.damage(victim,a,Math.round(w.dmg*(head?1.45:1)*(end>28?.8:1))))a.hits++
 }
 melee(a=this.units[0]){
 if(!a.hp||a.cd>0||this.winner!==null)return false;
 a.cd=.46;a.shield=0;a.reloading=0;this.emit('melee',{id:a.id});
 for(const b of this.units)if(b.team!==a.team&&b.hp&&dist(a,b)<1.85&&visible(a,b)){
 let d=dist(a,b);if((-(b.x-a.x)*Math.sin(a.yaw)-(b.z-a.z)*Math.cos(a.yaw))/Math.max(.001,d)>.51){this.damage(b,a,56,'melee');break}}
 return true
 }
 throwCharge(a=this.units[0]){
 if(!a.hp||!a.grenade||this.winner!==null)return false;
 a.grenade=0;a.shield=0;let f=Math.cos(a.pitch)*13;this.charges.push({x:a.x,y:a.y+1.56,z:a.z,vx:-Math.sin(a.yaw)*f,vy:4+Math.sin(a.pitch)*13,vz:-Math.cos(a.yaw)*f,life:1.35,owner:a});return true
 }
 tick(dt,input={}){
 if(this.winner!==null)return;this.time+=dt;this.left-=dt;if(this.left<=0){if(this.score[0]===this.score[1]){this.left=60;this.limit=this.score[0]+1}else{this.winner=Number(this.score[1]>this.score[0]);return}}
 for(let g of this.charges){
 g.vy-=12*dt;
 if(!clear(g.x+g.vx*dt,g.z,g.y,.08))g.vx*=-.45;if(!clear(g.x,g.z+g.vz*dt,g.y,.08))g.vz*=-.45;
 g.x+=g.vx*dt;g.z+=g.vz*dt;g.y+=g.vy*dt;if(g.y<.12){g.y=.12;g.vy=Math.abs(g.vy)*.32;g.vx*=.72;g.vz*=.72}
 g.life-=dt;if(g.life<=0){this.emit('blast',{x:g.x,y:g.y,z:g.z});for(let a of this.units){let dx=a.x-g.x,dy=a.y+1-g.y,dz=a.z-g.z,d=Math.hypot(dx,dy,dz);if(d<6&&wallRay(g.x,g.y,g.z,dx/d,dy/d,dz/d,d)>=d-.05)this.damage(a,g.owner,Math.round(145*(1-d/8)),'frag')}}
 }this.charges=this.charges.filter(g=>g.life>0);
 this.scan=Math.max(0,this.scan-dt);
 for(let a of this.units){if(this.winner!==null)break;if(!a.hp){a.dead-=dt;if(a.dead<=0){this.spawn(a);this.emit('spawn',{id:a.id})}continue}
 a.shield=Math.max(0,a.shield-dt);if(Math.hypot(a.x-a.spawnX,a.z-a.spawnZ)>5)a.shield=0;a.cd=Math.max(0,a.cd-dt);if(a.reloading>0){a.reloading-=dt;if(a.reloading<=0)a.mag=KITS[a.weapon].mag}
 if(this.time-a.last>5)a.hp=Math.min(100,a.hp+22*dt);
 if(!a.id){let {forward=0,strafe=0,sprint=false,ads=false,jump=false,crouch=false,fire=false}=input;a.crouch=crouch;
 let speed=(crouch?2.9:ads?3.4:sprint&&!fire?7.3:5.35)*dt/Math.max(1,Math.hypot(forward,strafe));
 let floor=0;for(const [x,z,w,d,h] of blocks){if(h<=a.y+.01&&Math.abs(a.x-x)<w/2+.27&&Math.abs(a.z-z)<d/2+.27)floor=Math.max(floor,h)}
 if(jump&&!a.jumpHeld&&a.y<=floor+.01){
 let tx=a.x-Math.sin(a.yaw)*1.05,tz=a.z-Math.cos(a.yaw)*1.05;
 let ledge=forward>0&&blocks.find(([x,z,w,d,h])=>h-floor>=.6&&h-floor<=1.55&&Math.abs(tx-x)<w/2&&Math.abs(tz-z)<d/2);
 if(ledge&&clear(tx,tz,ledge[4]+.02))a.mantle={x:a.x,z:a.z,y:a.y,tx,tz,top:ledge[4],t:0};else a.vy=4.4}
 a.jumpHeld=jump;
 if(a.mantle){let m=a.mantle;m.t=Math.min(1,m.t+dt/.32);a.y=m.y+(m.top-m.y)*Math.min(1,m.t*2);let f=Math.max(0,m.t*2-1);a.x=m.x+(m.tx-m.x)*f;a.z=m.z+(m.tz-m.z)*f;a.vy=0;if(m.t===1)a.mantle=null;continue}
 a.vy-=12*dt;a.y=Math.max(floor,a.y+a.vy*dt);if(a.y===floor)a.vy=0;
 move(a,(strafe*Math.cos(a.yaw)-forward*Math.sin(a.yaw))*speed,(-forward*Math.cos(a.yaw)-strafe*Math.sin(a.yaw))*speed);if(fire&&(a.weapon<2||!a.triggerHeld))this.fire(a,ads);a.triggerHeld=fire;continue}
 a.think-=dt;if(a.think<=0){a.think=.22+this.rand()*.12;let targets=this.units.filter(b=>b.hp&&b.team!==a.team&&dist(a,b)<34&&visible(a,b)).sort((b,c)=>dist(a,b)-dist(a,c));let target=targets[0];
 if(target!==a.target){a.target=target;a.attackAt=this.time+.65+this.rand()*.55}
 if(!target&&a.path.length===0){let goals=[[-10,0],[0,9],[10,-5],[-12,-10],[7,12],[0,-13]];let [x,z]=goals[Math.floor(this.rand()*goals.length)];a.path=route(a,{x,z})}}
 let b=a.target;if(b&&b.hp&&visible(a,b)){let dx=b.x-a.x,dz=b.z-a.z,d=dist(a,b);a.yaw=Math.atan2(-dx,-dz)+.035*Math.sin(this.time*3.8+a.id*8);a.pitch=Math.atan2((b.crouch?1.0:1.27)+b.y-1.67,d);if(this.time>a.attackAt&&Math.sin(this.time*3+a.id)>-.42)this.fire(a);
 let s=Math.sin(this.time*1.55+a.id)*1.2*dt;move(a,Math.cos(a.yaw)*s,-Math.sin(a.yaw)*s)}
 else if(a.path.length){let n=a.path[0],d=dist(a,n);if(d<.35)a.path.shift();else{let dx=(n.x-a.x)/d,dz=(n.z-a.z)/d;a.yaw=Math.atan2(-dx,-dz);move(a,dx*dt*3.3,dz*dt*3.3)}}else a.target=null;
 if(!a.mag)this.reload(a)
 }}
 support(){let a=this.units[0];if(a.hp&&a.ready){a.ready=false;this.scan=8;return true}return false}
}



