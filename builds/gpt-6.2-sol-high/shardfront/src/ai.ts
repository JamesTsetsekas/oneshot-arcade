import {dist2,getDef} from './data.ts';
import type {Point,Role} from './data.ts';
import {Simulation} from './simulation.ts';
import {MAIN,NATURAL,WATCH} from './world.ts';

const RALLY={x:23,z:-21};
const MAIN_FALLBACK={x:-34,z:23};
const OFFSETS=[[0,0],[0,4],[0,-4],[4,0],[-4,0],[4,-4],[-4,-4],[4,4],[-4,4],[0,8],[-8,0],[8,0],[0,-8]];
export class Opponent {
  state='Opening';
  lastPush=-9999;
  lastScout=-9999;
  lastEconomy=-9999;
  knownArmy=new Map<number,{role:Role;last:number}>();
  readonly sim:Simulation;
  constructor(sim:Simulation){this.sim=sim}
  build(role:Role,anchor:Point){
    const s=this.sim;
    if(s.list(1,role).some(e=>e.ready>0))return false;
    const d=getDef(s.factions[1],role);
    if(s.sides[1].ore<d.ore||s.sides[1].flux<d.flux)return false;
    const worker=s.list(1,'worker').filter(e=>e.orders[0]?.kind!=='repair'&&e.cargo===0).sort((a,b)=>dist2(s.point(a.id),anchor)-dist2(s.point(b.id),anchor))[0];
    if(!worker)return false;
    for(const [dx,dz] of role==='tap'?[[0,0]]:OFFSETS){
      if(s.issue(1,{ids:[worker.id],kind:'build',role,point:{x:anchor.x+dx,z:anchor.z+dz}}).ok)return true;
    }
    return false;
  }
  step(){
    const s=this.sim,t=s.tick,mode=s.difficulty;
    const cadence=mode==='Hard'?12:mode==='Easy'?35:21;
    if(t===0||t%cadence!==0||s.winner!==null)return;
    const sec=t/20,base=MAIN[1];
    const all=s.list(1),workers=all.filter(e=>e.role==='worker'),army=all.filter(e=>!!s.def(e).speed&&e.role!=='worker'&&e.role!=='scout');
    const scouts=all.filter(e=>e.role==='scout');
    const hqs=all.filter(e=>e.role==='core'&&s.ready(e));
    const enemies=[...s.visible[1]].map(id=>s.entities.get(id)).filter(e=>e?.side===0);
    for(const e of enemies)if(e&&s.def(e).speed)this.knownArmy.set(e.id,{role:e.role,last:t});
    for(const [id,item] of this.knownArmy)if(t-item.last>1800)this.knownArmy.delete(id);
    const threat=enemies.find(e=>e&&s.def(e).damage&&hqs.some(h=>dist2(s.point(e.id),s.point(h.id))<21**2));
    const relaxed=s.tutorial||mode==='Easy';
    if(sec<6)return;
    for(const w of workers){
      if(w.orders.length)continue;
      const n=s.oreNode(s.point(w.id),1);
      if(n)s.issue(1,{ids:[w.id],kind:'gather',point:n,target:n.id});
    }
    if(threat){
      this.state='Defend Threat';
      if(army.length&&t-this.lastPush>100){
        s.issue(1,{ids:army.map(e=>e.id),kind:'advance',point:s.point(threat.id)});
        this.lastPush=t;
      }
    }
    const root=hqs[0];
    if(root&&root.queue.length===0&&workers.length<(relaxed?8:mode==='Hard'?15:12)&&(!relaxed||sec>23))
      s.issue(1,{ids:[root.id],kind:'train',role:'worker'});
    const used=s.used(1)+s.pending(1);
    if(used>=s.cap(1)-2)this.build('node',{x:42,z:-12});
    if(sec>(relaxed?17:8)&&!all.some(e=>e.role==='yard'))this.build('yard',{x:29,z:-24});
    if(sec>25&&!all.some(e=>e.role==='tap'))this.build('tap',{x:36,z:-13});
    if(sec>(relaxed?105:55)&&!all.some(e=>e.role==='tech'))this.build('tech',{x:30,z:-15});
    const tap=all.find(e=>e.role==='tap'&&s.ready(e));
    if(tap&&t-this.lastEconomy>140){
      const n=s.ventFor(s.point(tap.id));
      const fluxWorkers=workers.filter(e=>e.orders[0]?.kind==='gather'&&e.orders[0].target===n?.id);
      if(n&&fluxWorkers.length<(relaxed?1:3)){
        const e=workers.find(e=>e.orders[0]?.kind==='gather'&&e.orders[0].target!==n.id&&!e.cargo);
        if(e)s.issue(1,{ids:[e.id],kind:'gather',point:n,target:n.id});
      }
      this.lastEconomy=t;
    }
    if(sec>(relaxed?155:77)&&all.filter(e=>e.role==='core').length<2)this.build('core',NATURAL[1]);
    if(sec>(relaxed?140:92)&&!all.some(e=>e.role==='turret'))this.build('turret',{x:31,z:-30});
    if(sec>(relaxed?180:106)&&all.filter(e=>e.role==='yard').length<2)this.build('yard',{x:26,z:-27});
    if(sec>115){
      const lab=all.find(e=>e.role==='tech'&&s.ready(e));
      if(lab&&!lab.queue.length&&!s.sides[1].stats.upgrade)s.issue(1,{ids:[lab.id],kind:'upgrade'});
    }
    const armored=[...this.knownArmy.values()].filter(e=>e.role==='heavy'||e.role==='siege'||e.role==='elite').length;
    for(const yard of all.filter(e=>e.role==='yard'&&s.ready(e))){
      if(!yard.rally)s.issue(1,{ids:[yard.id],kind:'rally',point:RALLY});
      if(yard.queue.length>=(relaxed?1:2)||s.cap(1)<=s.used(1)+s.pending(1)||relaxed&&army.length>=(s.tutorial?8:17))continue;
      const n=s.sides[1].stats.created;
      const desired:Role=n%8===0?'siege':n%5===0&&sec>125?'elite':n%4===0||armored>3&&n%2===0?'heavy':n%3===0?'support':'line';
      if(!s.issue(1,{ids:[yard.id],kind:'train',role:desired}).ok)
        s.issue(1,{ids:[yard.id],kind:'train',role:'line'});
    }
    if(sec>(relaxed?45:23)&&t-this.lastScout>820){
      const target=sec<90?WATCH[1]:sec<150?WATCH[0]:MAIN_FALLBACK;
      if(scouts.length)s.issue(1,{ids:[scouts[0].id],kind:'move',point:target});
      this.lastScout=t;
      if(!threat)this.state='Scout';
    }
    const threshold=relaxed?(s.tutorial?7:9):mode==='Hard'?7:10;
    const weakest=army.filter(e=>s.hp[e.id]<s.def(e).hp*.25);
    if(!relaxed&&weakest.length>0&&weakest.length<army.length/2&&t%3===0)
      for(const e of weakest)if(e.orders[0]?.kind!=='move')s.issue(1,{ids:[e.id],kind:'move',point:RALLY});
    if(sec>(s.tutorial?185:relaxed?138:mode==='Hard'?72:112)&&army.length>=threshold&&t-this.lastPush>(relaxed?850:570)){
      const structures=[...s.memory[1].values()];
      const known=structures.find(m=>m.role==='core')??structures[0];
      const target=threat?s.point(threat.id):known??(sec>240?MAIN_FALLBACK:WATCH[0]);
      const ids=army.filter(e=>s.hp[e.id]>s.def(e).hp*.28).map(e=>e.id);
      if(ids.length)s.issue(1,{ids,kind:'advance',point:target});
      this.lastPush=t;this.state='Attack';
    }else if(!threat&&this.state!=='Attack'&&sec>25)this.state='Assemble';
    if(sec>210&&army.length<threshold&&mode!=='Easy'&&s.values(1)>600&&t-this.lastPush>1100){
      s.issue(1,{ids:army.map(e=>e.id),kind:'advance',point:MAIN_FALLBACK});
      this.lastPush=t;this.state='Final Push';
    }
  }
}



