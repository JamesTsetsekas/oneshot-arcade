import {ABILITIES, BUILD, clamp, dist2, getDef, other, TICK_RATE, UPGRADE} from './data.ts';
import type {Difficulty,Faction,Point,Role,Side} from './data.ts';
import {crossing,chasm,inside,MAIN,NATURAL,path,resources,terrainBlocked,visionBlocked,WATCH} from './world.ts';
import type {Blocker} from './world.ts';

type OrderKind='move'|'advance'|'attack'|'gather'|'repair'|'patrol'|'guard';
export type Order={kind:OrderKind; point:Point; target?:number; origin?:Point};
type QueueItem={role:Role|'upgrade'; left:number; total:number; ore:number; flux:number};
export type Entity={
  id:number; side:Side; role:Role; ready:number; total:number; facing:number;
  orders:Order[]; route:Point[]; routeGoal?:Point; repath:number; cooldown:number; stance:'idle'|'hold';
  cargo:number; cargoKind:'ore'|'flux'; gathering:number; returnTrip:boolean;
  queue:QueueItem[]; rally?:Point; buff:number; brace:boolean; slow:number; hurt:number;
};
export type Command={
  ids:number[]; kind:OrderKind|'stop'|'hold'|'build'|'train'|'rally'|'ability'|'upgrade'|'cancel';
  point?:Point; target?:number; role?:Role; append?:boolean;
};
export type MatchEvent={tick:number;side:Side; kind:'order'|'shot'|'hit'|'death'|'alert'|'complete'|'capture'; text?:string; from?:Point; at?:Point; role?:Role; amount?:number};
type Stats={ore:number;flux:number;created:number;lost:number;expansion:number; upgrade:number};
type SkipResult={ok:boolean; text:string};
type Memory={id:number;role:Role;x:number;z:number;tick:number;side:Side};
type SideState={ore:number;flux:number;root:number; stats:Stats};
type Projectile={side:Side;role:Role;target:number;from:Point;at:Point;left:number;damage:number;splash:number};
export const PROTOCOL_VERSION=1;
export type Envelope={version:1; side:Side; seq:number; tick:number; command:Command};
const quant=(n:number)=>Math.round(n*1024)/1024;
const LIMIT=2048;
const gatherTime=32;
const ok:SkipResult={ok:true,text:''};
const no=(text:string):SkipResult=>({ok:false,text});
const approach=(a:Point,b:Point,range:number):Point=>{
  const dx=a.x-b.x,dz=a.z-b.z,d=Math.hypot(dx,dz)||1;
  return {x:b.x+dx/d*range,z:b.z+dz/d*range};
};

export class Simulation {
  tick=0;
  version=PROTOCOL_VERSION;
  entities=new Map<number,Entity>();
  x=new Float64Array(LIMIT);
  z=new Float64Array(LIMIT);
  hp=new Float64Array(LIMIT);
  next=1;
  seeds=resources();
  pylons=WATCH.map(p=>({...p,owner:null as Side|null,contest:null as Side|null,progress:0}));
  factions:[Faction,Faction];
  sides:SideState[]=[];
  visible=[new Set<number>(),new Set<number>()];
  memory=[new Map<number,Memory>(),new Map<number,Memory>()];
  projectiles:Projectile[]=[];
  events:MatchEvent[]=[];
  timeline:MatchEvent[]=[];
  samples:{tick:number; own:number; enemy:number}[]=[];
  commands:Envelope[]=[];
  lastSeq=[0,0];
  difficulty:Difficulty;
  winner:Side|null=null;
  pulseUntil=0;
  blockers:Blocker[]=[];
  tutorial:boolean;
  practice={select:false,move:false,gather:false,build:false,produce:false,group:false,advance:false,ability:false};
  alertTick=[-999,-999];
  constructor(faction:Faction='helix',difficulty:Difficulty='Normal',tutorial=false){
    this.factions=[faction,faction==='helix'?'chorus':'helix'];
    this.difficulty=difficulty;
    this.tutorial=tutorial;
    for(const s of [0,1] as const){
      const p=MAIN[s],sign=s===0?1:-1;
      const root=this.spawn(s,'core',p)!;
      this.sides.push({ore:265,flux:20,root:root.id,stats:{ore:0,flux:0,created:0,lost:0,expansion:0,upgrade:0}});
      for(let i=0;i<6;i++){
        const e=this.spawn(s,'worker',{x:p.x+sign*(-4.8+1.12*(i%3)),z:p.z+sign*(-4.5+1.25*Math.floor(i/3))})!;
        if(!tutorial||s===1||i>=2)this.assign(e,{kind:'gather',point:this.seeds[s*15+(i%5)],target:s*15+(i%5)});
      }
      this.spawn(s,'scout',{x:p.x+sign*5,z:p.z-sign*3});
    }
    this.refreshVisibility();
    this.notice(0,'Landing zone secured','complete',MAIN[0]);
  }
  def(e:Entity){return getDef(this.factions[e.side],e.role)}
  point(id:number):Point{return {x:this.x[id],z:this.z[id]}}
  ready(e:Entity){return e.ready<=0}
  spawn(side:Side,role:Role,p:Point,construction=0){
    if(this.next>=LIMIT)return undefined;
    const id=this.next++,d=getDef(this.factions[side],role);
    const e:Entity={id,side,role,ready:construction,total:construction,facing:side===0?2.2:-.9,orders:[],route:[],repath:0,cooldown:0,stance:'idle',cargo:0,cargoKind:'ore',gathering:0,returnTrip:false,queue:[],buff:0,brace:false,slow:0,hurt:-1000};
    this.entities.set(id,e);
    this.x[id]=quant(p.x);this.z[id]=quant(p.z);this.hp[id]=construction?d.hp*.12:d.hp;
    if(!d.speed)this.blockers.push({...p,r:d.radius,id});
    return e;
  }
  list(side:Side,role?:Role){return [...this.entities.values()].filter(e=>e.side===side&&(!role||e.role===role))}
  has(side:Side,role:Role){return this.list(side,role).some(e=>this.ready(e))}
  used(side:Side){return this.list(side).reduce((n,e)=>n+(this.def(e).supply??0),0)}
  cap(side:Side){return this.list(side).reduce((n,e)=>n+(this.ready(e)?this.def(e).cap??0:0),0)}
  pending(side:Side){return this.list(side).reduce((n,e)=>n+e.queue.reduce((q,item)=>q+(item.role==='upgrade'?0:getDef(this.factions[side],item.role).supply??0),0),0)}
  values(side:Side){return this.list(side).filter(e=>this.def(e).speed&&e.role!=='worker').reduce((n,e)=>n+this.def(e).ore+2*this.def(e).flux,0)}
  oreNode(p:Point,side?:Side){
    const loads=new Map<number,number>();
    if(side!==undefined)for(const worker of this.list(side,'worker')){
      const order=worker.orders[0];
      if(order?.kind==='gather'&&order.target!==undefined)loads.set(order.target,(loads.get(order.target)??0)+1);
    }
    const score=(n:typeof this.seeds[number])=>Math.sqrt(dist2(p,n))+5*Math.max(0,(loads.get(n.id)??0)-1);
    return this.seeds.filter(n=>n.kind==='ore'&&n.amount>0).sort((a,b)=>score(a)-score(b)||a.id-b.id)[0];
  }
  ventFor(p:Point){return this.seeds.find(n=>n.kind==='flux'&&n.amount>0&&dist2(p,n)<3.4**2)}
  tapFor(side:Side,p:Point){return this.list(side,'tap').find(e=>this.ready(e)&&dist2(this.point(e.id),p)<1)}
  isVisible(side:Side,id:number){return this.visible[side].has(id)}
  seesPoint(side:Side,p:Point){
    if(this.tick<this.pulseUntil)return true;
    for(const id of this.visible[side]){
      const e=this.entities.get(id);
      if(!e||e.side!==side||!this.ready(e))continue;
      const loc=this.point(id), r=this.def(e).sight+(e.role==='scout'&&e.buff>this.tick?8:0);
      if(dist2(loc,p)<r*r&&!visionBlocked(loc,p))return true;
    }
    return this.pylons.some(w=>w.owner===side&&dist2(w,p)<17**2);
  }
  refreshVisibility(){
    for(const s of [0,1] as const){
      const set=this.visible[s];set.clear();
      for(const e of this.entities.values())if(e.side===s)set.add(e.id);
      for(const e of this.entities.values()){
        if(e.side===s)continue;
        const p=this.point(e.id);
        if(!this.seesPoint(s,p))continue;
        set.add(e.id);
        if(!this.def(e).speed)this.memory[s].set(e.id,{...p,id:e.id,role:e.role,side:e.side,tick:this.tick});
      }
      for(const [id,m] of this.memory[s])if(!this.entities.has(id)&&this.seesPoint(s,m))this.memory[s].delete(id);
    }
  }
  notice(side:Side,text:string,kind:MatchEvent['kind']='alert',at?:Point){
    const ev={tick:this.tick,side,kind,text,at};
    this.events.push(ev); this.timeline.push(ev);
    if(this.timeline.length>180)this.timeline.shift();
  }
  drain(){const out=this.events;this.events=[];return out}
  placement(side:Side,role:Role,point:Point){
    const d=getDef(this.factions[side],role),vent=role==='tap'?this.ventFor(point):undefined;
    const p=vent?{x:vent.x,z:vent.z}:{x:Math.round(point.x*2)/2,z:Math.round(point.z*2)/2};
    const reject=(reason:string)=>({p,reason});
    if(!BUILD.includes(role))return reject('Invalid structure');
    if(!this.seesPoint(side,p))return reject('Scout this location first');
    if(role==='tap'&&!vent)return reject('Place this structure on a Flux vent');
    if(d.needs&&!this.has(side,d.needs))return reject('Requires '+getDef(this.factions[side],d.needs).name);
    if(role!=='core'&&!this.list(side).some(e=>(e.role==='node'||e.role==='core')&&this.ready(e)&&dist2(this.point(e.id),p)<22**2))return reject('Outside relay / node construction range');
    const r=d.radius;
    if([p,{x:p.x-r,z:p.z},{x:p.x+r,z:p.z},{x:p.x,z:p.z-r},{x:p.x,z:p.z+r}].some(terrainBlocked)||chasm(p.x,p.z))return reject('Terrain is not buildable');
    if(this.blockers.some(b=>(this.entities.get(b.id)?.side===side||this.isVisible(side,b.id))&&dist2(b,p)<(b.r+r+.65)**2))return reject('A structure blocks placement');
    if(this.seeds.some(n=>n.amount>0&&n.id!==vent?.id&&dist2(n,p)<(r+1.9)**2))return reject('Keep the resource approach clear');
    return {p,reason:''};
  }
  issue(side:Side,command:Command){
    return this.receive({version:1,side,seq:this.lastSeq[side]+1,tick:this.tick,command});
  }
  receive(envelope:Envelope){
    const {command:c,side}=envelope;
    if((side!==0&&side!==1)||envelope.version!==1||!Number.isInteger(envelope.seq)||envelope.seq<=this.lastSeq[side]||envelope.tick!==this.tick)return no('Stale command');
    this.lastSeq[side]=envelope.seq;
    if(this.winner!==null||!Array.isArray(c.ids)||c.ids.length>300||c.point&&(!Number.isFinite(c.point.x)||!Number.isFinite(c.point.z)||!inside(c.point)))return no('Invalid order');
    const own=[...new Set(c.ids)].map(id=>this.entities.get(id)).filter((e):e is Entity=>!!e&&e.side===side);
    if(!own.length)return no('Select a friendly unit first');
    const result=this.execute(side,own,c);
    if(result.ok){
      this.commands.push(structuredClone(envelope));
      if(this.tutorial&&side===0){
        const key:Partial<Record<Command['kind'],keyof Simulation['practice']>>={move:'move',gather:'gather',build:'build',train:'produce',advance:'advance',ability:'ability'};
        const field=key[c.kind]; if(field&&(c.kind!=='train'||c.role!=='worker')&&(c.kind!=='build'||c.role==='yard'))this.practice[field]=true;
      }
    }
    return result;
  }
  execute(side:Side,own:Entity[],c:Command):SkipResult{
    const state=this.sides[side];
    const ready=own.filter(e=>this.ready(e));
    const pay=(ore:number,flux:number)=>{
      if(state.ore<ore||state.flux<flux)return false;
      state.ore-=ore;state.flux-=flux;return true;
    };
    if(c.kind==='build'&&c.role&&c.point&&BUILD.includes(c.role)){
      const worker=ready.filter(e=>e.role==='worker').sort((a,b)=>dist2(this.point(a.id),c.point!)-dist2(this.point(b.id),c.point!))[0];
      if(!worker)return no('Select a worker to construct');
      const {p,reason}=this.placement(side,c.role,c.point);
      if(reason)return no(reason);
      const d=getDef(this.factions[side],c.role);
      if(this.next>=LIMIT)return no('Entity limit reached');
      if(!pay(d.ore,d.flux))return no('Insufficient resources');
      const site=this.spawn(side,c.role,p,Math.round(d.time*TICK_RATE))!;
      for(const e of this.entities.values()){
        if(!this.def(e).speed||dist2(this.point(e.id),p)>(d.radius+.45)**2)continue;
        e.route=[];e.routeGoal=undefined;
        const a=this.point(e.id),angle=Math.atan2(a.z-p.z,a.x-p.x);
        this.x[e.id]=quant(p.x+Math.cos(angle)*(d.radius+.7));
        this.z[e.id]=quant(p.z+Math.sin(angle)*(d.radius+.7));
      }
      this.assign(worker,{kind:'repair',point:p,target:site.id});
      this.notice(side,d.name+' foundation placed','order',p);
      return ok;
    }
    if(c.kind==='train'&&c.role){
      const d=getDef(this.factions[side],c.role);
      if(!d||d.needs&&!this.has(side,d.needs))return no('Technology prerequisite missing');
      const producer=ready.filter(e=>this.def(e).train?.includes(c.role!)).sort((a,b)=>a.queue.length-b.queue.length||a.id-b.id)[0];
      if(!producer)return no('Select the appropriate production structure');
      if(producer.queue.length>=6)return no('Production queue is full');
      if(!pay(d.ore,d.flux))return no('Insufficient resources');
      const total=Math.round(d.time*TICK_RATE);
      producer.queue.push({role:c.role,left:total,total,ore:d.ore,flux:d.flux});
      return ok;
    }
    if(c.kind==='upgrade'){
      const lab=ready.find(e=>e.role==='tech');
      if(!lab||state.stats.upgrade||this.list(side,'tech').some(e=>e.queue.some(q=>q.role==='upgrade')))return no('Systems upgrade unavailable');
      if(!pay(UPGRADE.ore,UPGRADE.flux))return no('Insufficient resources');
      lab.queue.push({role:'upgrade',left:UPGRADE.time*TICK_RATE,total:UPGRADE.time*TICK_RATE,ore:UPGRADE.ore,flux:UPGRADE.flux});
      return ok;
    }
    if(c.kind==='cancel'){
      const e=own[0];
      if(e.queue.length){
        const item=e.queue.pop()!;
        state.ore+=item.ore;state.flux+=item.flux;
        return ok;
      }
      if(e.ready>0){
        const d=this.def(e);
        state.ore+=Math.floor(d.ore*.75);state.flux+=Math.floor(d.flux*.75);
        this.remove(e,false);
        return ok;
      }
      return no('Nothing to cancel');
    }
    if(c.kind==='ability'){
      let changed=false;
      for(const e of ready){
        if(!ABILITIES[e.role])continue;
        if(e.role==='line'&&this.factions[side]==='helix'&&e.brace){e.brace=false;changed=true;continue}
        if(e.buff>this.tick||!pay(0,e.role==='scout'?10:8))continue;
        e.buff=this.tick+(e.role==='scout'?240:110);
        if(e.role==='line'&&this.factions[side]==='helix'){
          e.brace=true;e.orders=[];e.route=[];
        }
        changed=true;
        this.events.push({tick:this.tick,side,kind:'capture',at:this.point(e.id)});
      }
      return changed?ok:no('Ability unavailable · check Flux and cooldown');
    }
    if(c.kind==='rally'&&c.point){
      const makers=ready.filter(e=>this.def(e).train);
      for(const e of makers)e.rally=c.point;
      return makers.length?ok:no('Select a production structure');
    }
    const movers=ready.filter(e=>this.def(e).speed);
    if(!movers.length)return no('Select mobile units');
    if(c.kind==='stop'||c.kind==='hold'){
      for(const e of movers){e.orders=[];e.route=[];e.routeGoal=undefined;e.stance=c.kind==='hold'?'hold':'idle'}
      return ok;
    }
    if(!(['move','advance','attack','gather','repair','patrol','guard'] as string[]).includes(c.kind)||!c.point)return no('Invalid action');
    const target=c.target===undefined?undefined:this.entities.get(c.target);
    const node=c.target===undefined?undefined:this.seeds[c.target];
    if(c.kind==='attack'&&(!target||target.side===side||!this.isVisible(side,target.id)))return no('Target is outside your vision');
    if(c.kind==='gather'&&(!node||!node.amount||!this.seesPoint(side,node)||node.kind==='flux'&&!this.tapFor(side,node)))return no('Build a Flux extractor on this vent first');
    if((c.kind==='repair'||c.kind==='guard')&&(!target||target.side!==side))return no('Select a friendly target');
    let count=0;
    const rank=Math.max(1,Math.ceil(Math.sqrt(movers.length)));
    for(let i=0;i<movers.length;i++){
      const e=movers[i];
      if((c.kind==='gather'||c.kind==='repair')&&e.role!=='worker')continue;
      if(c.kind==='attack'&&!this.def(e).damage)continue;
      const form=(c.kind==='move'||c.kind==='advance'||c.kind==='patrol')&&movers.length>1;
      const p=form?{x:c.point.x+(i%rank-(rank-1)/2)*1.75,z:c.point.z+(Math.floor(i/rank)-(Math.ceil(movers.length/rank)-1)/2)*1.75}:c.point;
      const order={kind:c.kind as OrderKind,point:inside(p)?p:c.point,target:c.target,origin:this.point(e.id)};
      if(c.append&&e.orders.length&&e.orders.length<12)e.orders.push(order);
      else if(!c.append||e.orders.length===0)this.assign(e,order);
      count++;
    }
    if(count)this.events.push({side,kind:'order',tick:this.tick,at:c.point});
    return count?ok:no('Selection cannot perform this action');
  }
  assign(e:Entity,order:Order){
    e.orders=[order];e.route=[];e.routeGoal=undefined;e.repath=0;e.stance='idle';e.gathering=0;
    if(order.kind!=='attack')e.brace=false;
  }
  finish(e:Entity){e.orders.shift();e.route=[];e.routeGoal=undefined;e.repath=0;e.gathering=0}
  move(e:Entity,p:Point,ignore=-1){
    const a=this.point(e.id),d=this.def(e);
    if(dist2(a,p)<.45**2)return true;
    const hover=e.role==='scout'&&this.factions[e.side]==='chorus';
    if(!e.routeGoal||(this.tick>=e.repath&&dist2(e.routeGoal,p)>1.45**2)){
      e.route=hover?[p]:path(a,p,this.blockers,ignore);
      e.routeGoal=p;e.repath=this.tick+12+e.id%6;
    }
    if(!e.route.length)return true;
    const goal=e.route[0],dx=goal.x-a.x,dz=goal.z-a.z,n=Math.hypot(dx,dz);
    if(n<.24){e.route.shift();return e.route.length===0}
    if(e.brace)return false;
    const surge=this.factions[e.side]==='chorus'&&e.role==='line'&&e.buff>this.tick?1.52:1;
    const step=Math.min(n,d.speed!/TICK_RATE*surge*(e.slow>this.tick?.63:1));
    const dest={x:a.x+dx/n*step,z:a.z+dz/n*step};
    if(!hover&&(terrainBlocked(dest)||this.blockers.some(b=>b.id!==ignore&&dist2(b,dest)<(b.r+.1)**2&&dist2(b,dest)<dist2(b,a)))){
      if(this.tick>=e.repath){e.routeGoal=undefined;e.repath=this.tick+10}
      return false;
    }
    this.x[e.id]=quant(dest.x);this.z[e.id]=quant(dest.z);e.facing=Math.atan2(dx,dz);
    return false;
  }
  gather(e:Entity,order:Order){
    const p=this.point(e.id), side=e.side;
    let n=this.seeds[order.target!];
    if(!n?.amount){
      const replacement=this.oreNode(p,e.side);
      if(!replacement){this.finish(e);return}
      order.target=replacement.id;n=replacement;
      e.gathering=0;e.routeGoal=undefined;
    }
    if(e.cargo>0){
      const bases=this.list(side,'core').filter(b=>this.ready(b)).sort((a,b)=>dist2(p,this.point(a.id))-dist2(p,this.point(b.id)));
      if(!bases.length)return;
      const base=bases[0],loc=this.point(base.id),r=this.def(base).radius+1.08;
      if(dist2(p,loc)>r*r){this.move(e,approach(p,loc,r-.65));return}
      this.sides[side][e.cargoKind]+=e.cargo;this.sides[side].stats[e.cargoKind]+=e.cargo;
      e.cargo=0;e.returnTrip=false;e.routeGoal=undefined;
      if(e.orders.length>1)this.finish(e);
      return;
    }
    if(n.kind==='flux'&&!this.tapFor(side,n)){this.finish(e);return}
    const r=n.kind==='flux'?2.75:1.78;
    if(dist2(p,n)>r*r){this.move(e,approach(p,n,r-.65));return}
    if(++e.gathering<(this.tick>18*60*TICK_RATE?28:gatherTime))return;
    e.gathering=0;
    const peers=this.list(side,'worker').filter(w=>w.orders[0]?.kind==='gather'&&w.orders[0].target===n.id).length;
    const amount=Math.min(n.amount,Math.max(5,(n.kind==='ore'?15:12)-Math.max(0,peers-2)*3));
    e.cargo=amount;e.cargoKind=n.kind;e.returnTrip=true;n.amount-=amount;e.routeGoal=undefined;
    if(n.amount===0)this.notice(side,n.kind==='ore'?'Prism seam depleted':'Flux vent depleted','alert',n);
  }
  repair(e:Entity,order:Order){
    const target=this.entities.get(order.target!);
    if(!target||target.side!==e.side){this.finish(e);return}
    const p=this.point(e.id),b=this.point(target.id),d=this.def(target),r=d.radius+1.05;
    if(dist2(p,b)>r*r){this.move(e,approach(p,b,r-.65));return}
    if(target.ready>0){
      target.ready--;
      this.hp[target.id]=Math.min(d.hp,quant(this.hp[target.id]+d.hp*.88/target.total));
      if(target.ready===0){
        if(target.role==='core'&&!this.sides[e.side].stats.expansion)this.sides[e.side].stats.expansion=this.tick;
        this.notice(e.side,d.name+' online','complete',b);
        this.refreshVisibility();
        const n=target.role==='tap'?this.ventFor(b):this.oreNode(p,e.side);
        if(n&&!e.orders[1]){this.assign(e,{kind:'gather',point:n,target:n.id});return}
      }else return;
    }else if(this.hp[target.id]<d.hp){
      this.hp[target.id]=Math.min(d.hp,quant(this.hp[target.id]+.8));
      return;
    }
    this.finish(e);
  }
  produce(e:Entity){
    const item=e.queue[0];
    if(!item||!this.ready(e))return;
    if(item.role==='upgrade'){
      if(--item.left<=0){
        this.sides[e.side].stats.upgrade=1;e.queue.shift();
        this.notice(e.side,'Combat systems upgraded','complete',this.point(e.id));
      }
      return;
    }
    const d=getDef(this.factions[e.side],item.role);
    if(this.used(e.side)+(d.supply??0)>this.cap(e.side))return;
    if(--item.left>0)return;
    const p=this.point(e.id),r=this.def(e).radius+1.1;
    const candidates=Array.from({length:16},(_,i)=>{const a=(i+e.id%3)*Math.PI/8;return {x:p.x+Math.cos(a)*r,z:p.z+Math.sin(a)*r}});
    candidates.sort((a,b)=>dist2(a,e.rally??{x:0,z:0})-dist2(b,e.rally??{x:0,z:0}));
    const loc=candidates.find(pos=>!terrainBlocked(pos)&&!this.blockers.some(b=>dist2(b,pos)<(b.r+.6)**2));
    if(!loc){item.left=0;return}
    e.queue.shift();
    const unit=this.spawn(e.side,item.role,loc);
    if(!unit)return;
    this.sides[e.side].stats.created++;
    const ore=item.role==='worker'?this.oreNode(e.rally??p,e.side):undefined;
    if(ore)this.assign(unit,{kind:'gather',point:ore,target:ore.id});
    else if(e.rally)this.assign(unit,{kind:'advance',point:e.rally});
    if(item.role!=='worker')this.events.push({tick:this.tick,side:e.side,kind:'complete',text:d.name+' ready',at:loc});
  }
  acquire(e:Entity,range:number){
    const p=this.point(e.id),d=this.def(e);
    if(!d.damage)return undefined;
    let best:Entity|undefined,score=Infinity;
    for(const id of this.visible[e.side]){
      const t=this.entities.get(id);
      if(!t||t.side===e.side)continue;
      const n=dist2(this.point(id),p),r=this.def(t).radius;
      if(n>(range+r)**2||e.role==='siege'&&n<13)continue;
      const value=n+(t.role==='worker'?9:0)+(t.role==='core'?12:0);
      if(value<score){score=value;best=t}
    }
    return best;
  }
  fire(e:Entity,t:Entity){
    if(e.cooldown>0)return;
    const d=this.def(e),d2=this.def(t),from=this.point(e.id),at=this.point(t.id);
    let damage=d.damage!*(this.sides[e.side].stats.upgrade?1.1:1)*(this.sides[t.side].stats.upgrade?.92:1);
    if(e.role==='heavy'&&this.factions[e.side]==='helix'&&d2.armored)damage*=1.65;
    if(e.role==='siege'&&!d2.speed)damage*=1.65;
    if((d.range??0)>4&&((t.role==='heavy'&&this.factions[t.side]==='chorus')||(t.role==='elite'&&this.factions[t.side]==='helix')))damage*=.74;
    e.facing=Math.atan2(at.x-from.x,at.z-from.z);
    e.cooldown=Math.ceil(d.period!*TICK_RATE);
    const delay=(d.range??0)<3?1:Math.ceil(Math.sqrt(dist2(from,at))/(e.role==='siege'?18:55)*TICK_RATE);
    this.projectiles.push({side:e.side,role:e.role,target:t.id,from,at,left:delay,damage,splash:e.role==='siege'?2.9:0});
    this.events.push({tick:this.tick,side:e.side,kind:'shot',role:e.role,from,at,amount:delay/TICK_RATE});
  }
  hurtTarget(e:Entity,amount:number,side:Side,role:Role){
    this.hp[e.id]=quant(this.hp[e.id]-amount);e.hurt=this.tick;
    const p=this.point(e.id);
    if(this.factions[side]==='chorus'&&role==='support')e.slow=this.tick+30;
    this.events.push({tick:this.tick,side,kind:'hit',role,at:p,amount});
    if((e.role==='core'||e.role==='worker')&&this.tick-this.alertTick[e.side]>200){
      this.alertTick[e.side]=this.tick;
      this.notice(e.side,e.role==='core'?'Relay is under attack':'Workers are under attack','alert',p);
    }
    if(this.hp[e.id]<=0)this.remove(e,true);
  }
  remove(e:Entity,killed:boolean){
    this.entities.delete(e.id);
    this.blockers=this.blockers.filter(b=>b.id!==e.id);
    if(killed){
      this.sides[e.side].stats.lost++;
      this.events.push({tick:this.tick,side:e.side,kind:'death',at:this.point(e.id),role:e.role});
      if(e.id===this.sides[e.side].root){
        this.winner=other(e.side);
        this.notice(this.winner,'Enemy command relay destroyed','complete',this.point(e.id));
      }
    }
  }
  resolveShots(){
    this.projectiles=this.projectiles.filter(pr=>{
      if(--pr.left>0)return true;
      const target=this.entities.get(pr.target);
      if(pr.splash){
        for(const victim of [...this.entities.values()]){
          if(victim.side===pr.side||dist2(this.point(victim.id),pr.at)>(pr.splash+this.def(victim).radius)**2)continue;
          this.hurtTarget(victim,pr.damage*(victim.id===pr.target?1:.5),pr.side,pr.role);
        }
      }else if(target)this.hurtTarget(target,pr.damage,pr.side,pr.role);
      return false;
    });
  }
  act(e:Entity){
    const d=this.def(e),p=this.point(e.id),order=e.orders[0];
    if(e.cooldown>0)e.cooldown--;
    if(this.factions[e.side]==='chorus'&&d.speed&&this.tick-e.hurt>120){
      this.hp[e.id]=Math.min(d.hp,quant(this.hp[e.id]+.105));
      if(e.role==='elite'&&this.tick%10===0)
        for(const ally of this.list(e.side))if(this.def(ally).speed&&dist2(p,this.point(ally.id))<25)this.hp[ally.id]=Math.min(this.def(ally).hp,this.hp[ally.id]+2);
    }
    if(this.factions[e.side]==='helix'&&e.role==='support'&&this.tick%8===e.id%8){
      const ally=this.list(e.side).find(u=>u.id!==e.id&&this.ready(u)&&this.hp[u.id]<this.def(u).hp&&dist2(p,this.point(u.id))<24);
      if(ally){this.hp[ally.id]=Math.min(this.def(ally).hp,this.hp[ally.id]+5);this.events.push({tick:this.tick,side:e.side,kind:'shot',role:'support',from:p,at:this.point(ally.id),amount:.13})}
    }
    if(order?.kind==='gather'){this.gather(e,order);return}
    if(order?.kind==='repair'){this.repair(e,order);return}
    const range=(d.range??0)+(e.brace?2.1:0);
    if(order?.kind==='attack'){
      const enemy=this.entities.get(order.target!);
      if(enemy&&this.isVisible(e.side,enemy.id)){
        const loc=this.point(enemy.id),r=range+this.def(enemy).radius;
        if(dist2(p,loc)<=r*r&&(e.role!=='siege'||dist2(p,loc)>=13))this.fire(e,enemy);
        else if(d.speed)this.move(e,dist2(p,loc)<13&&e.role==='siege'?approach(p,loc,5):approach(p,loc,Math.max(1,r-.5)));
        return;
      }
      this.finish(e);return;
    }
    if(order?.kind!=='move'&&d.damage){
      const target=this.acquire(e,range);
      if(target){this.fire(e,target);return}
      if(d.speed&&!e.brace&&e.stance!=='hold'&&(!order||order.kind==='advance'||order.kind==='patrol')){
        const nearby=this.acquire(e,range+2.2);
        if(nearby&&this.move(e,approach(p,this.point(nearby.id),range+this.def(nearby).radius-.45))===false)return;
      }
    }
    if(!order||!d.speed)return;
    if(order.kind==='guard'){
      const target=this.entities.get(order.target!);
      if(!target){this.finish(e);return}
      const loc=this.point(target.id);
      if(dist2(p,loc)>12)this.move(e,approach(p,loc,2.5));
      return;
    }
    if(this.move(e,order.point)){
      if(order.kind==='patrol'&&e.orders.length===1&&order.origin){
        [order.point,order.origin]=[order.origin,order.point];
        e.routeGoal=undefined;
      }else this.finish(e);
    }
  }
  separate(){
    const mobiles=[...this.entities.values()].filter(e=>this.def(e).speed);
    const buckets=new Map<number,Entity[]>();
    for(const e of mobiles){
      const p=this.point(e.id),cx=Math.floor(p.x/3),cz=Math.floor(p.z/3);
      const r=this.def(e).radius;
      for(let dz=-1;dz<=1;dz++)for(let dx=-1;dx<=1;dx++){
        for(const a of buckets.get((cx+dx)*1000+cz+dz)??[]){
          const b=this.point(a.id),vx=p.x-b.x,vz=p.z-b.z,threshold=(r+this.def(a).radius)*.94;
          const length=Math.hypot(vx,vz);
          if(length>=threshold)continue;
          const d=(threshold-length)*.23;
          const nx=length>.001?vx/length:e.id%2?1:-1,nz=length>.001?vz/length:0;
          const moveIf=(u:Entity,pos:Point,s:number)=>{
            if(u.brace)return;
            const loc={x:pos.x+nx*d*s,z:pos.z+nz*d*s};
            const hover=u.role==='scout'&&this.factions[u.side]==='chorus';
            if(!inside(loc)||!hover&&terrainBlocked(loc)||this.blockers.some(b=>dist2(b,loc)<(b.r+.03)**2))return;
            this.x[u.id]=quant(loc.x);this.z[u.id]=quant(loc.z);
          };
          moveIf(a,b,-1);moveIf(e,this.point(e.id),1);
        }
      }
      const key=cx*1000+cz;
      if(!buckets.has(key))buckets.set(key,[]);
      buckets.get(key)!.push(e);
    }
  }
  capture(){
    for(const w of this.pylons){
      let friendly=false,enemy=false;
      for(const e of this.entities.values()){
        if(!this.def(e).speed||dist2(w,this.point(e.id))>3.5**2)continue;
        if(e.side===0)friendly=true;else enemy=true;
      }
      const presence=friendly===enemy?null:friendly?0:1;
      if(presence===null||presence===w.owner){w.contest=null;w.progress=0;continue}
      if(presence!==w.contest){w.contest=presence;w.progress=0}
      if(++w.progress>=60){
        w.owner=presence;w.progress=0;w.contest=null;
        this.notice(presence,'Watch pylon secured','capture',w);
      }
    }
  }
  step(){
    if(this.winner!==null)return;
    this.tick++;
    this.resolveShots();
    if(this.winner!==null)return;
    if(this.tick%5===1)this.refreshVisibility();
    for(const e of this.entities.values()){
      if(!this.ready(e))continue;
      this.produce(e);this.act(e);
    }
    this.separate();this.capture();
    if(this.tick%100===0)this.samples.push({tick:this.tick,own:this.values(0),enemy:this.values(1)});
    if(this.tick>=18*60*TICK_RATE&&(this.tick-18*60*TICK_RATE)%(90*TICK_RATE)===0){
      this.pulseUntil=this.tick+120;
      this.notice(0,'Central rift pulse · battlefield revealed','capture',{x:0,z:0});
    }
  }
  hash(){
    let h=2166136261;
    const add=(n:number)=>{h=Math.imul(h^Math.round(n*1024),16777619)};
    add(this.tick);
    for(const s of this.sides){add(s.ore);add(s.flux);add(s.stats.upgrade)}
    for(const e of this.entities.values()){add(e.id);add(this.x[e.id]);add(this.z[e.id]);add(this.hp[e.id]);add(e.ready);add(e.queue[0]?.left??0);add(e.cargo)}
    for(const n of this.seeds)add(n.amount);
    return (h>>>0).toString(16).padStart(8,'0');
  }
}
export {MAIN,NATURAL,crossing,clamp};




