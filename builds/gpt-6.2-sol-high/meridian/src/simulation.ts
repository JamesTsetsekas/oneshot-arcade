import {angleDelta,blocked,buildings,closest,courierStops,distance,lineClear,manifest,market,rand,repair,route,safehouse,start,xs,zs,type Point} from './district.ts';
import {Alert,type Crime} from './alert.ts';
import {advance,initialProgress,type Progress} from './missions.ts';

export type Inputs={w:boolean;a:boolean;s:boolean;d:boolean;sprint:boolean;crouch:boolean;brake:boolean;aim:boolean;yaw:number};
export type CarType='bike'|'compact'|'van'|'coupe'|'patrol';
export const models = {
  bike:{name:'Kestrel 80', vmax:25, acceleration:12, turn:2.15,radius:.72},
  compact:{name:'Tern S2',vmax:25,acceleration:8.5,turn:1.65,radius:1.15},
  van:{name:'Dockhand',vmax:20,acceleration:6,turn:1.24,radius:1.35},
  coupe:{name:'Aster GT',vmax:31,acceleration:10.2,turn:1.58,radius:1.16},
  patrol:{name:'Quay Interceptor',vmax:26,acceleration:9,turn:1.6,radius:1.2}
};
export type Vehicle=Point&{id:number;type:CarType;yaw:number;speed:number;integrity:number;steer:number;paint:number;kind:'parked'|'traffic'|'police';owns:boolean;path:Point[];node:number;cooldown:number};
export type Person=Point&{id:number;yaw:number;moving:number;fear:number;stun:number;node:number;path:Point[];wait:number};
type Goal=Point&{name:string;task:string;label:string;detail:string};
const goal=(p:Point,name:string,task:string,label:string,detail:string):Goal=>({...p,name,task,label,detail});
const parked=(id:number,type:CarType,x:number,z:number,yaw:number,paint:number,owns=false):Vehicle=>({id,type,x,z,yaw,speed:0,integrity:100,steer:0,paint,kind:'parked',owns,path:[],node:0,cooldown:0});

function rectangle(x:number,z:number,w:number,d:number):Point[]{
  return [{x:x-w,z:z-d},{x:x+w,z:z-d},{x:x+w,z:z+d},{x:x-w,z:z+d}];
}
export const neutral:Inputs={w:false,a:false,s:false,d:false,sprint:false,crouch:false,brake:false,aim:false,yaw:0};
export class Game {
  player={...start,y:0,vy:0,yaw:.15,health:100,stamina:8,moving:0,crouch:false,charges:5,reserve:15};
  progress:Progress;
  alert=new Alert();
  vehicles:Vehicle[]=[];
  people:Person[]=[];
  driving:Vehicle|null=null;
  time=0;
  damagedAt=-20;
  failed=false;
  armed=false;
  aim=false;
  reload=0;
  shotCooldown=0;
  shot: {a:Point;b:Point;time:number}|null=null;
  notice={title:'',body:'',time:0};
  saveNeeded=false;
  private response=0;
  private parkedId=200;
  private policeBudget=0;
  private damageCooldown=0;

  constructor(checkpoint?:Progress) {
    this.progress=checkpoint?{...checkpoint}:initialProgress();
    if(this.progress.stage==='mount'||this.progress.stage==='ride'||this.progress.stage==='deliver') this.progress.stage='mount';
    if(this.progress.stage==='evade'||this.progress.stage==='return') this.progress.stage='collect';
    const inherited=this.progress.stage==='offer'||this.progress.stage==='collect';
    if(inherited) Object.assign(this.player,{x:market.x-4,z:market.z});
    this.vehicles=[
      parked(1,'bike',inherited?market.x-7:8,inherited?market.z-4:-102.45,Math.PI/2,0,true),
      parked(2,'compact',24,-100,Math.PI/2,1),
      parked(3,'coupe',104,-99,Math.PI/2,2),
      parked(4,'van',133,-55,0,3),
      parked(5,'bike',-63,-86,0,4),
      parked(6,'compact',-10,28,Math.PI/2,5),
      parked(7,'van',74,88,0,6),
      parked(8,'coupe',-133,45,0,4)
    ];
    for(let i=0;i<20;i++){
      const x=-108+(i%4)*72,z=-72+Math.floor(i/4)%4*72;
      const span=i%5===0?75.25:39.25;
      const ring=rectangle(x+(span===75.25&&x<100?36:0),z,span,39.25);
      const node=(i*7)%4, next=ring[(node+1)%4],from=ring[node];
      const f=.12+(i*.29)% .68;
      const v=parked(i+10,['compact','coupe','van','compact','bike'][i%5] as CarType,
        from.x+(next.x-from.x)*f,from.z+(next.z-from.z)*f,Math.atan2(next.x-from.x,next.z-from.z),i%7);
      v.kind='traffic';v.path=ring;v.node=(node+1)%4;v.speed=8+i%4;
      this.vehicles.push(v);
    }
    const random=rand(92400);
    for(let i=0;i<52;i++){
      const x=i<12?36:i<18?-36:-108+(i%4)*72;
      const z=i<18?-72:-72+Math.floor(i/4)%4*72;
      const inset=i<18?24.6:23+i%4;
      const path=rectangle(x,z,inset,inset);
      const n=i%4,p=path[n],q=path[(n+1)%4],t=random();
      this.people.push({id:i,x:p.x+(q.x-p.x)*t,z:p.z+(q.z-p.z)*t,yaw:Math.atan2(q.x-p.x,q.z-p.z),
        moving:0,fear:0,stun:0,node:(n+1)%4,path,wait:random()*3});
    }
  }
  get goal():Goal {
    switch(this.progress.stage){
      case 'mount':return goal(this.vehicles.find(v=>v.id===1)!,'First Shift','Mount your Kestrel','VEY DISPATCH / 01','Take the courier bike beside you.');
      case 'ride':return goal(market,'First Shift','Ride to Tide Market','VEY DISPATCH / 01','Follow the seafront. Brake at the market kiosk.');
      case 'deliver':return goal(market,'First Shift','Hand over the parcel','VEY DISPATCH / 01','Park, step off and speak to Iona at the kiosk.');
      case 'offer':return goal(market,'Lost Manifest','Talk to Iona','VEY DISPATCH / 02','The market contact has a second job for you.');
      case 'collect':return goal(manifest,'Lost Manifest','Copy the Port ledger','VEY DISPATCH / 02','Find the Foundry Row gate terminal. It is under surveillance.');
      case 'evade':return goal(repair,'Lost Manifest','Break contact with Harbor Patrol','VEY DISPATCH / 02','Use side streets or alleys. Stay out of sight until Alert clears.');
      case 'return':return goal(safehouse,'Lost Manifest','Return the ledger to Dispatch','VEY DISPATCH / 02','The curbside drop terminal will upload the evidence.');
      case 'free':return goal(market,'South Quay','Pick up a courier run','FREE ROAM','Jobs pay 90 credits. Repairs and refills are at Dock Service.');
      case 'courier':return goal(courierStops[this.progress.runs%courierStops.length],'Courier Run','Deliver the package','FREE ROAM / COURIER','Find the district handoff and deliver on foot.');
    }
  }
  get nearVehicle() {
    return this.vehicles.filter(v=>Math.abs(v.speed)<14&&(v.kind!=='police'||this.alert.tier===0)&&distance(v,this.player)<4.05).sort((a,b)=>distance(a,this.player)-distance(b,this.player))[0];
  }
  get prompt() {
    if(this.failed)return null;
    if(this.driving)return Math.abs(this.driving.speed)<7?['F','Step out']:null;
    const p=this.player,g=this.goal;
    if(distance(p,g)<5.8&&!['mount','ride','evade'].includes(this.progress.stage)) {
      const text=({deliver:'Hand over parcel',offer:'Speak to Iona',collect:'Copy ledger',return:'Upload evidence',free:'Accept delivery',courier:'Deliver package'} as Record<string,string>)[this.progress.stage];
      return ['E',text];
    }
    if(distance(p,repair)<6)return ['E','Service & refill · 45 CR'];
    if(distance(p,safehouse)<6&&this.alert.tier===0)return ['E','Rest & save'];
    const v=this.nearVehicle;
    return v?['E',v.owns?'Mount '+models[v.type].name:'Take '+models[v.type].name]:null;
  }
  show(title:string,body:string,time=4.3){this.notice={title,body,time};}
  interact(){
    if(this.failed)return;
    if(this.driving){this.exit();return;}
    const g=this.goal,p=this.player;
    if(distance(p,g)<5.8) {
      switch(this.progress.stage){
        case 'deliver':
          advance(this.progress,'delivered');this.saveNeeded=true;
          this.show('Delivery confirmed','+160 CR  /  +1 TRUST');return;
        case 'offer':
          advance(this.progress,'accepted');this.saveNeeded=true;
          this.show('Iona · Tide Market','“Their gate ledger has every ghost shipment. Bring me a copy.”',6);return;
        case 'collect':
          advance(this.progress,'collected');
          this.alert.report('trespass',p,'camera');
          this.show('Ledger copied','Camera ID confirmed. Harbor Patrol is inbound.');return;
        case 'return':
          advance(this.progress,'returned');this.saveNeeded=true;
          this.show('Evidence delivered','+340 CR  /  +2 TRUST  ·  South Quay is yours.',7);return;
        case 'free':
          advance(this.progress,'tookRun');this.saveNeeded=true;
          this.show('Courier run accepted','Deliver the package at the marked handoff.');return;
        case 'courier':
          advance(this.progress,'ranDelivery');this.saveNeeded=true;
          this.show('Package delivered','+90 CR');return;
      }
    }
    if(distance(p,repair)<6) {
      if(this.progress.cash<45){this.show('Dock Service','A service costs 45 CR.');return;}
      this.progress.cash-=45;
      this.player.health=100;this.player.charges=5;this.player.reserve=15;
      for(const v of this.vehicles)if(distance(v,repair)<18) v.integrity=100;
      this.show('Service complete','Health and pulse cells refilled. Nearby rides restored.');
      this.saveNeeded=true;return;
    }
    if(distance(p,safehouse)<6&&this.alert.tier===0) {
      this.player.health=100;this.saveNeeded=true;
      this.show('Safe checkpoint','Dispatch saved your progress.');return;
    }
    const v=this.nearVehicle;
    if(!v)return;
    if(!v.owns) this.crime('theft',v);
    v.kind='parked';v.path=[];v.owns=true;this.driving=v;
    this.player.x=v.x;this.player.z=v.z;
    this.armed=false;
    if(v.id===1)advance(this.progress,'mounted');
  }
  exit(){
    const v=this.driving;if(!v)return;
    if(Math.abs(v.speed)>=7){this.show('Slow down','Brake before stepping out.',1.6);return;}
    const offset=v.type==='bike'?1.05:1.65;
    for(const a of [v.yaw-Math.PI/2,v.yaw+Math.PI/2,v.yaw+Math.PI,v.yaw]){
      const x=v.x+Math.sin(a)*offset,z=v.z+Math.cos(a)*offset;
      if(blocked(x,z,.38))continue;
      v.speed=0;this.driving=null;Object.assign(this.player,{x,z,yaw:v.yaw,y:0,vy:0});
      return;
    }
    this.show('Door blocked','Move to a clearer spot.',1.6);
  }
  crime(type:Crime,at:Point){
    const witnesses=this.people.filter(p=>p.stun<=0&&distance(p,at)<21&&lineClear(p,at));
    const cameras=distance(at,manifest)<13;
    const police=this.vehicles.some(v=>v.kind==='police'&&distance(at,v)<25&&lineClear(v,at));
    this.alert.report(type,at,cameras||police?'camera':witnesses.length?'witness':'none');
    for(const p of witnesses)if(type!=='theft')p.fear=5+p.id%4;
  }
  fire(yaw:number) {
    if(this.driving||this.failed||this.reload>0||this.shotCooldown>0)return;
    this.armed=true;
    if(this.player.charges===0){this.show('Pulse coil empty','Press R to reload.',1.55);return;}
    this.player.charges--;this.shotCooldown=.29;
    const p=this.player, dx=Math.sin(yaw),dz=Math.cos(yaw);
    let b={x:p.x+dx*22,z:p.z+dz*22};
    for(let d=1;d<22;d+=.5)if(blocked(p.x+dx*d,p.z+dz*d,0)){b={x:p.x+dx*d,z:p.z+dz*d};break;}
    const threat=this.vehicles.filter(v=>v.kind==='police'&&distance(v,p)<distance(b,p)+.8&&Math.abs(angleDelta(yaw,Math.atan2(v.x-p.x,v.z-p.z)))<.16&&lineClear(p,v)).sort((a,c)=>distance(a,p)-distance(c,p))[0];
    const person=this.people.filter(v=>distance(v,p)<distance(b,p)&&Math.abs(angleDelta(yaw,Math.atan2(v.x-p.x,v.z-p.z)))<.092&&lineClear(p,v)).sort((a,c)=>distance(a,p)-distance(c,p))[0];
    if(person&&(!threat||distance(person,p)<distance(threat,p))){person.stun=3;b={...person};}
    else if(threat){threat.cooldown=3.2;b={...threat};}
    this.shot={a:{x:p.x,z:p.z},b,time:.11};
    this.crime('discharge',p);
  }
  recharge(){
    if(this.driving||this.reload||this.player.charges>=5||this.player.reserve===0)return;
    this.reload=.83;this.armed=true;
  }
  jump(){if(!this.driving&&this.player.y<=0&&!this.player.crouch)this.player.vy=5.2;}
  get police(){return this.vehicles.filter(v=>v.kind==='police');}
  private injure(amount:number){
    this.player.health=Math.max(0,this.player.health-amount);
    this.damagedAt=this.time;
    if(this.player.health===0)this.failed=true;
  }
  private createResponse(){
    if(this.police.length>=Math.min(4,this.alert.tier)||this.alert.phase==='Cooling'||this.policeBudget>=5)return;
    const p=this.player;
    const portals=[{x:-144,z:-108},{x:144,z:36},{x:-144,z:108},{x:144,z:180},{x:0,z:180},{x:144,z:-108}];
    const options=portals.map(point=>({point,distance:distance(p,point)})).filter(({point,distance:d})=>d>38&&(!lineClear(p,point)||d>105)&&!this.police.some(v=>distance(v,point)<12)).sort((a,b)=>a.distance-b.distance);
    if(!options.length)return;
    const at=options[0].point;
    const v=parked(this.parkedId++,'patrol',at.x,at.z,Math.atan2(p.x-at.x,p.z-at.z),7);
    v.kind='police';v.path=route(v,this.alert.last);
    this.vehicles.push(v);this.policeBudget++;
  }
  step(dt:number,input:Inputs){
    if(this.failed)return;
    const p=this.player;
    this.time+=dt;this.aim=input.aim;
    this.shotCooldown=Math.max(0,this.shotCooldown-dt);
    this.damageCooldown=Math.max(0,this.damageCooldown-dt);
    if(this.shot)this.shot.time-=dt;
    this.notice.time=Math.max(0,this.notice.time-dt);
    if(this.reload>0){
      this.reload=Math.max(0,this.reload-dt);
      if(this.reload===0){
        const n=Math.min(5-p.charges,p.reserve);p.charges+=n;p.reserve-=n;
      }
    }
    if(this.driving){
      this.drive(this.driving,input,dt);
      Object.assign(p,{x:this.driving.x,z:this.driving.z,y:0,yaw:this.driving.yaw,moving:0,crouch:false});
      if(this.progress.stage==='ride'&&distance(p,market)<10) advance(this.progress,'arrived');
    }else {
      const x=Number(input.d)-Number(input.a),z=Number(input.w)-Number(input.s),mag=Math.hypot(x,z);
      const sprint=input.sprint&&p.stamina>.15&&mag>0&&!input.aim&&!input.crouch;
      p.crouch=input.crouch;
      p.stamina=Math.max(0,Math.min(8,p.stamina+(sprint?-1:.82)*dt));
      p.moving=mag>0?(sprint?6.2:input.crouch?1.8:input.aim?2.1:4.4):0;
      if(mag>0){
        const angle=Math.atan2(x,z)+input.yaw,dx=Math.sin(angle)*p.moving*dt,dz=Math.cos(angle)*p.moving*dt;
        if(!blocked(p.x+dx,p.z,.39,p.y))p.x+=dx;
        if(!blocked(p.x,p.z+dz,.39,p.y))p.z+=dz;
        p.yaw+=angleDelta(p.yaw,input.aim?input.yaw:angle)*Math.min(dt*14,1);
      }else if(input.aim)p.yaw+=angleDelta(p.yaw,input.yaw)*Math.min(dt*17,1);
      if(p.y>0||p.vy>0){p.y=Math.max(0,p.y+p.vy*dt);p.vy-=15.7*dt;if(!p.y)p.vy=0;}
    }
    if(p.health<30&&this.time-this.damagedAt>8)p.health=Math.min(30,p.health+3*dt);
    this.updateCrowd(dt);
    const driving=this.driving;
    for(const v of this.vehicles){
      if(v===driving)continue;
      v.cooldown=Math.max(0,v.cooldown-dt);
      if(v.kind==='traffic')this.moveTraffic(v,dt);
      if(v.kind==='police')this.movePatrol(v,dt);
      if(v.kind==='parked'&&v.speed!==0)v.speed=0;
    }
    this.alert.step(dt,p,this.police,p.crouch);
    if(this.alert.tier){
      this.response-=dt;
      if(this.response<=0){this.response=2.8;this.createResponse();}
    }else {
      this.vehicles=this.vehicles.filter(v=>v.kind!=='police'||distance(v,p)<35);
      this.policeBudget=0;
      if(this.progress.stage==='evade'){
        advance(this.progress,'escaped');
        this.show('Patrol lost the trail','Upload the ledger back at Vey Dispatch.');
      }
    }
  }
  private drive(v:Vehicle,input:Inputs,dt:number){
    const cfg=models[v.type],power=.35+.65*v.integrity/100;
    const f=Number(input.w),b=Number(input.s);
    let a=f*cfg.acceleration*power;
    if(b) a-=v.speed>.3?21:cfg.acceleration*.65;
    if(input.brake) a-=Math.sign(v.speed)*Math.min(25,Math.abs(v.speed)/dt);
    v.speed+=a*dt;
    if(!f&&!b&&!input.brake) v.speed*=Math.pow(.56,dt);
    if(!v.integrity)v.speed*=Math.pow(.02,dt);
    v.speed=Math.min(cfg.vmax*power,Math.max(-7,v.speed));
    if(Math.abs(v.speed)<.08&&!f&&!b)v.speed=0;
    const steer=Number(input.d)-Number(input.a);
    v.steer+=(steer-v.steer)*Math.min(dt*9,1);
    const turn=cfg.turn*(.2+.8*Math.min(1,Math.abs(v.speed)/5))*(1-.51*Math.min(1,Math.abs(v.speed)/cfg.vmax));
    if(Math.abs(v.speed)>.1)v.yaw+=v.steer*turn*dt*Math.sign(v.speed)*(input.brake?1.4:1);
    const dx=Math.sin(v.yaw)*v.speed*dt,dz=Math.cos(v.yaw)*v.speed*dt;
    const outX=blocked(v.x+dx,v.z,cfg.radius);
    const outZ=blocked(v.x,v.z+dz,cfg.radius);
    const hit=this.vehicles.find(other=>other!==v&&distance(other,{x:v.x+dx,z:v.z+dz})<(cfg.radius+models[other.type].radius)*.88&&distance(other,{x:v.x+dx,z:v.z+dz})<distance(other,v));
    if(!hit){
      if(!outX)v.x+=dx;
      if(!outZ)v.z+=dz;
    }
    if(hit||outX||outZ){
      if(Math.abs(v.speed)>4&&this.damageCooldown===0){
        v.integrity=Math.max(0,v.integrity-Math.floor(Math.abs(v.speed)*1.12));
        this.injure(Math.floor(Math.abs(v.speed)*.53));this.damageCooldown=.36;
        if(!v.integrity)this.show('Engine stalled','Exit and find another ride.');
      }
      v.speed*=.12;
    }
    if(Math.abs(v.speed)>5&&this.damageCooldown===0){
      const hitPerson=this.people.find(person=>person.stun<=0&&distance(person,v)<cfg.radius+.43);
      if(hitPerson){
        hitPerson.stun=4;v.speed*=.5;this.damageCooldown=.6;
        this.progress.cash=Math.max(0,this.progress.cash-20);
        this.crime('collision',v);this.show('Civilian incident','20 CR deducted. Slow down near the footpaths.');
      }
    }
  }
  private moveTraffic(v:Vehicle,dt:number){
    const target=v.path[v.node];
    if(distance(v,target)<1.6)v.node=(v.node+1)%v.path.length;
    const dest=v.path[v.node];
    const delta=angleDelta(v.yaw,Math.atan2(dest.x-v.x,dest.z-v.z));
    v.yaw+=Math.sign(delta)*Math.min(Math.abs(delta),dt*2.3);
    const x=v.x+Math.sin(v.yaw)*4.6,z=v.z+Math.cos(v.yaw)*4.6;
    const obstacle=this.vehicles.some(other=>v!==other&&distance(other,{x,z})<2.65&&distance(other,v)<6.25);
    const p=this.player;
    const yields=!this.driving&&distance(p,{x,z})<1.8;
    const red=(Math.floor(this.time/8)+Math.floor(Math.abs(closest(dest.x,xs)+closest(dest.z,zs))/72))%2===v.node%2;
    const atLight=distance(v,dest)<12&&distance(v,dest)>7;
    const speed=obstacle||yields||(red&&atLight)?0:(Math.abs(delta)>.45?5:8.3+v.id%4);
    v.speed+=(speed-v.speed)*Math.min(dt*(speed===0?4:1.4),1);
    const nx=v.x+Math.sin(v.yaw)*v.speed*dt,nz=v.z+Math.cos(v.yaw)*v.speed*dt;
    if(!blocked(nx,nz,.8)){v.x=nx;v.z=nz;}
  }
  private movePatrol(v:Vehicle,dt:number){
    const p=this.player;
    if(!this.alert.tier){
      v.speed=Math.max(0,v.speed-dt*6);return;
    }
    const sees=distance(v,p)<31&&lineClear(v,p);
    if(sees) v.path=[{...p}];
    else if(Math.floor((this.time-dt)*1.5)!==Math.floor(this.time*1.5)||!v.path.length) v.path=route(v,this.alert.last);
    if(v.path.length>1&&distance(v,v.path[0])<2.7)v.path.shift();
    const target=v.path[0];
    if(!target)return;
    const d=distance(v,target);
    if(d>2.4&&v.cooldown===0){
      const dyaw=angleDelta(v.yaw,Math.atan2(target.x-v.x,target.z-v.z));
      v.yaw+=Math.max(-dt*3.7,Math.min(dyaw,dt*3.7));
      const s=sees?(this.driving?Math.min(14,11+this.alert.tier):5.1):9.2;
      v.speed+=((Math.abs(dyaw)>.7?4:s)-v.speed)*Math.min(3*dt,1);
      const dx=Math.sin(v.yaw)*dt*v.speed,dz=Math.cos(v.yaw)*dt*v.speed;
      if(!blocked(v.x+dx,v.z,1.02))v.x+=dx;
      if(!blocked(v.x,v.z+dz,1.02))v.z+=dz;
    }else v.speed=0;
    if(v.cooldown===0&&sees&&distance(v,p)<5.2&&this.damageCooldown===0){
      this.injure(this.driving?7:13);this.damageCooldown=1.3;
      if(p.health<=25&&!this.armed&&!this.driving){
        this.progress.cash=Math.max(0,this.progress.cash-35);
        if(this.progress.stage==='evade'||this.progress.stage==='return')this.progress.stage='collect';
        Object.assign(p,{...safehouse,health:100});this.alert.reset();this.saveNeeded=true;
        this.show('Released at Dispatch','Patrol issued a 35 CR fine. Restart at the last job checkpoint.',6);
      }
    }
  }
  private updateCrowd(dt:number){
    for(const person of this.people){
      person.stun=Math.max(0,person.stun-dt);person.fear=Math.max(0,person.fear-dt);
      person.wait=Math.max(0,person.wait-dt);
      const target=person.path[person.node];
      if(distance(person,target)<.8){
        person.node=(person.node+1)%person.path.length;
        person.wait=person.fear?0:(person.id%4)*.28;
      }
      const next=person.path[person.node];
      const threat=distance(person,this.player)<19&&person.fear>0;
      const yaw=threat?Math.atan2(person.x-this.player.x,person.z-this.player.z):Math.atan2(next.x-person.x,next.z-person.z);
      person.yaw+=angleDelta(person.yaw,yaw)*Math.min(1,dt*8);
      const speed=person.stun||person.wait?0:person.fear?3.6:1.18+person.id%4*.21;
      const dx=Math.sin(person.yaw)*speed*dt,dz=Math.cos(person.yaw)*speed*dt;
      if(!blocked(person.x+dx,person.z+dz,.3)){
        person.x+=dx;person.z+=dz;person.moving=speed;
      }else {person.fear=0;person.moving=0;}
    }
  }
}

export function viewLimit(a:Point,b:Point,y:number){
  let near=1;
  for(const box of buildings){
    if(box.h<y)continue;
    let low=0,high=1;
    for(const [from,to,center,size] of [[a.x,b.x,box.x,box.w],[a.z,b.z,box.z,box.d]]){
      const r=size/2+.36,d=to-from;
      if(Math.abs(d)<.001){if(Math.abs(from-center)>r){low=1;high=0;}continue;}
      const u=(center-r-from)/d,v=(center+r-from)/d;
      low=Math.max(low,Math.min(u,v));high=Math.min(high,Math.max(u,v));
    }
    if(low<=high&&low>0)near=Math.min(near,low);
  }
  return Math.min(1,Math.max(.14,near-.065));
}



