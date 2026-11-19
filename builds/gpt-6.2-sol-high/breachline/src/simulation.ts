import { blocks, botNames, routes, spawns, supportNames, tiers, weapons, type Point, type Team } from './content.ts';
import { angleDelta, clamp, clampPosition, direction, distance, findPath, floor, lineClear, obstruction, rayBox, wallRay } from './geometry.ts';

export const STEP = 1/60;
export type Difficulty = 'Cadet' | 'Operator' | 'Elite';
export type Rules = { target: number; seconds: number; difficulty: Difficulty };
export type Controls = {
  forward: number; side: number; yaw: number; pitch: number; fire: boolean; press: boolean;
  aim: boolean; sprint: boolean; crouch: boolean; jump: boolean; reload: boolean;
  slot?: number; frag?: boolean; probe?: boolean; support?: boolean; melee?: boolean;
};
export const idle = (): Controls => ({forward:0,side:0,yaw:0,pitch:0,fire:false,press:false,aim:false,sprint:false,crouch:false,jump:false,reload:false});
export type Hit = { source: number; weapon: string; at: number; value: number; range: number };
type Gun = { id: number; ammo: number; reserve: number; ready: number; reloadAt: number; reloadEnd: number; loaded: boolean; bloom: number };
type Mind = { target: number; seenAt: number; acquire: number; thinkAt: number; aimYaw: number; aimPitch: number; burstAt: number; path: Point[]; route: number; repath: number; strafe: number };
export type Actor = {
  id: number; name: string; team: Team; pos: Point; previous: Point; vx: number; vz: number; vy: number; yaw: number; pitch: number;
  hp: number; crouch: boolean; aim: number; sprint: boolean; sprintAt: number; ready: number;
  slot: number; guns: Gun[]; kit: number; died: number; respawn: number; protectedUntil: number; origin: Point;
  kills: number; deaths: number; assists: number; streak: number; best: number; unlocked: number; used: number;
  shots: number; hits: number; frag: boolean; probe: boolean; revealed: number; damageAt: number; damage: Hit[];
  mantle?: { start: Point; end: Point; at: number }; mind?: Mind;
};
type Charge = { id:number; pos:Point; vel:Point; owner:number; at:number; type:'frag'|'probe' };
type Field = { pos: Point; owner: number; until: number; pulse: number; type: 'probe'|'array' };
export type GameEvent =
  | { type:'shot'; actor:number; from:Point; pos:Point; gun:number; hit:boolean }
  | { type:'hit'; actor:number; target:number; head:boolean; dead:boolean; angle:number }
  | { type:'kill'; actor:number; target:number; weapon:string; head:boolean }
  | { type:'spawn'|'reload'|'mag'|'empty'|'throw'|'melee'; actor:number }
  | { type:'burst'|'scan'; pos:Point }
  | { type:'message'; title:string; detail:string }
  | { type:'phase'; phase:Phase };
export type Phase = 'warmup'|'live'|'overtime'|'results';

const gun = (id: number): Gun => ({id,ammo:weapons[id].mag,reserve:weapons[id].reserve,ready:0,reloadAt:0,reloadEnd:0,loaded:false,bloom:0});
export const eye = (a: Actor): Point => ({...a.pos,y:a.pos.y+(a.crouch?1.15:1.68)});
export const levelOf = (xp: number) => 1+Math.min(29,Math.floor(xp/500));
export function matchXp(a: Actor, won: boolean) {
  return 120+a.kills*85+a.assists*45+(won?130:0);
}
const approach = (n:number,t:number,step:number) => n+clamp(t-n,-step,step);

export class Match {
  readonly players: Actor[];
  readonly events: GameEvent[] = [];
  readonly charges: Charge[] = [];
  readonly fields: Field[] = [];
  readonly score: [number,number] = [0,0];
  readonly hotspots: {pos:Point; time:number; team:Team}[] = [];
  time = 0;
  phase: Phase = 'warmup';
  deadline = 4;
  winner: Team|null = null;
  overtimeBase = 0;
  support = 0;
  nextKit: number;
  private seed: number;
  private id = 0;
  readonly rules: Rules;
  constructor(rules: Rules, kit = 0, seed = 36717) {
    this.rules = rules;
    this.nextKit = kit;
    this.seed = seed >>> 0;
    this.players = Array.from({length:12},(_,id) => {
      const team: Team = id >= 6 ? 1 : 0;
      const local = id%6, pos = {...spawns[team][local],y:0};
      const primary = id === 0 ? kit : id%3;
      return {
        id,team,name:id===0?'You':botNames[team][local-(team===0?1:0)],pos,previous:{...pos},yaw:pos.yaw,pitch:0,vx:0,vy:0,vz:0,
        hp:100,crouch:false,aim:0,sprint:false,sprintAt:0,ready:0,slot:0,guns:[gun(primary),gun(3)],kit:primary,
        died:-100,respawn:0,protectedUntil:0,origin:pos,kills:0,deaths:0,assists:0,streak:0,best:0,unlocked:0,used:0,
        shots:0,hits:0,frag:true,probe:true,revealed:0,damageAt:-Infinity,damage:[],
        mind:id===0?undefined:{target:-1,seenAt:0,acquire:0,thinkAt:0,aimYaw:pos.yaw,aimPitch:0,burstAt:0,path:[],route:local,repath:0,strafe:1},
      };
    });
  }
  get player() { return this.players[0]; }
  get remaining() { return Math.max(0,this.deadline-this.time); }
  get available() { return tiers.map((_,i) => !!(this.player.unlocked&(1<<i)) && !(this.player.used&(1<<i))); }
  random() {
    this.seed = (Math.imul(1664525,this.seed)+1013904223)>>>0;
    return this.seed / 4294967296;
  }
  tick(input: Controls = idle()) {
    if (this.phase==='results') return;
    this.time += STEP;
    if (this.time >= this.deadline) {
      if (this.phase==='warmup') {
        this.phase='live'; this.deadline=this.time+this.rules.seconds;
        this.events.push({type:'phase',phase:'live'});
      } else if (this.phase==='live' && this.score[0]===this.score[1]) {
        this.startOvertime();
      } else {
        this.finish(); return;
      }
    }
    if (this.phase==='warmup') {
      this.player.yaw=input.yaw; this.player.pitch=input.pitch;
      return;
    }
    for (const a of this.players) {
      a.previous={...a.pos};
      if (a.hp <= 0) {
        if (this.time >= a.respawn) this.spawn(a);
        continue;
      }
      if (this.time-a.damageAt>=5) a.hp=Math.min(100,a.hp+22*STEP);
      const command = a.id===0 ? input : this.bot(a);
      this.move(a,command);
      this.act(a,command);
      if (this.phase==='results' as Phase) return;
    }
    this.updateEquipment();
  }
  private move(a: Actor,c: Controls) {
    a.yaw=c.yaw;
    a.pitch=clamp(c.pitch,-1.43,1.43);
    const grounded = a.vy<=0 && a.pos.y<=floor(a.pos.x,a.pos.z,a.pos.y)+.026;
    const g = weapons[a.guns[a.slot].id];
    a.crouch=c.crouch || (a.crouch && !!obstruction(a.pos.x,a.pos.y,a.pos.z,1.74));
    const wantsSprint=c.sprint && c.forward>.1 && !a.crouch && !c.aim && !c.fire && grounded;
    a.sprintAt=wantsSprint?a.sprintAt+STEP:0;
    const sprinting=a.sprintAt>.12;
    if (a.sprint && !sprinting) a.ready=Math.max(a.ready,this.time+.18);
    a.sprint=sprinting;
    a.aim=approach(a.aim,c.aim&&!sprinting?1:0,STEP/g.ads);
    if (a.mantle) {
      const {start,end,at} = a.mantle, t=clamp((this.time-at)/.31,0,1);
      const lift=clamp(t*2.15,0,1), shift=clamp((t-.45)/.55,0,1);
      a.pos={x:start.x+(end.x-start.x)*shift,y:start.y+(end.y-start.y)*lift,z:start.z+(end.z-start.z)*shift};
      if (t===1) a.mantle=undefined;
      return;
    }
    if (grounded && c.jump) {
      const f = direction(a.yaw,0);
      const ledge = blocks.find(b => b.y+b.h-a.pos.y>=.6 && b.y+b.h-a.pos.y<=1.35 &&
        Math.abs(a.pos.x+f.x*.95-b.x)<b.w/2 && Math.abs(a.pos.z+f.z*.95-b.z)<b.d/2);
      if (ledge) {
        const end = {x:a.pos.x+f.x*1.08,z:a.pos.z+f.z*1.08,y:ledge.y+ledge.h};
        if (!obstruction(end.x,end.y,end.z,1.76)) {
          a.mantle={start:{...a.pos},end,at:this.time}; a.vx=0; a.vz=0; return;
        }
      }
      a.vy=5.45;
    }
    const length=Math.max(1,Math.hypot(c.forward,c.side));
    const pace=(a.crouch?2.8:a.sprint?7.1:a.id===0?5.35:5.05)*(1-.34*a.aim);
    const vz=(Math.cos(a.yaw)*c.forward-Math.sin(a.yaw)*c.side)*pace/length;
    const vx=(Math.sin(a.yaw)*c.forward+Math.cos(a.yaw)*c.side)*pace/length;
    const acc=(vx||vz?32:38)*STEP*(grounded?1:.25);
    a.vx=approach(a.vx,vx,acc); a.vz=approach(a.vz,vz,acc);
    const next=clampPosition(a.pos.x+a.vx*STEP,a.pos.z+a.vz*STEP);
    const h=a.crouch?1.18:1.74;
    if (!obstruction(next.x,a.pos.y,a.pos.z,h)) a.pos.x=next.x;
    else a.vx=0;
    if (!obstruction(a.pos.x,a.pos.y,next.z,h)) a.pos.z=next.z;
    else a.vz=0;
    a.vy-=17.8*STEP;
    const ground=floor(a.pos.x,a.pos.z,a.pos.y);
    const y=Math.max(ground,a.pos.y+a.vy*STEP);
    if (a.vy<=0 && y===ground) a.vy=0;
    if (!obstruction(a.pos.x,y,a.pos.z,h)) a.pos.y=y;
    else a.vy=Math.min(0,a.vy);
  }
  private act(a: Actor,c: Controls) {
    if (distance(a.pos,a.origin)>5) a.protectedUntil=0;
    if (a.id===0 && (c.frag || c.probe)) this.throw(a,c.frag?'frag':'probe');
    if (a.id===0 && c.support) this.deploy(a);
    if (c.slot===0 || c.slot===1) {
      if (a.slot!==c.slot) {
        a.guns[a.slot].reloadEnd=0;
        a.slot=c.slot; a.ready=this.time+.22;
      }
    }
    const g=a.guns[a.slot], w=weapons[g.id];
    if (g.reloadEnd) {
      if (!g.loaded && this.time>=g.reloadAt) {
        const count=Math.min(w.mag-g.ammo,g.reserve); g.ammo+=count; g.reserve-=count; g.loaded=true;
        this.events.push({type:'mag',actor:a.id});
      }
      if (this.time>=g.reloadEnd) g.reloadEnd=0;
    }
    g.bloom=Math.max(0,g.bloom-STEP*2.5);
    if (c.reload && !g.reloadEnd && g.ammo<w.mag && g.reserve>0) {
      const duration=w.reload+(g.ammo===0?.24:0);
      g.reloadAt=this.time+duration*.72; g.reloadEnd=this.time+duration; g.loaded=false;
      this.events.push({type:'reload',actor:a.id});
    }
    if (a.mantle || a.sprint || this.time<a.ready || this.time<g.ready) return;
    if (c.melee) {
      this.events.push({type:'melee',actor:a.id});
      a.ready=this.time+.45; a.protectedUntil=0;
      const o=eye(a);
      const victim=this.players.find(e => e.team!==a.team && e.hp>0 && distance(a.pos,e.pos)<2 &&
        Math.abs(angleDelta(Math.atan2(e.pos.x-a.pos.x,e.pos.z-a.pos.z),a.yaw))<.55 && lineClear(o,eye(e)));
      if (victim) this.damage(a,victim,54,'Close strike',false,false);
      return;
    }
    if (g.reloadEnd || !(w.auto?c.fire||c.press:c.press)) return;
    if (!g.ammo) {
      if (c.press) this.events.push({type:'empty',actor:a.id});
      return;
    }
    this.shoot(a,g);
  }
  private shoot(a: Actor,g: Gun) {
    const w=weapons[g.id], o=eye(a);
    g.ready=this.time+60/w.rpm-1e-6; g.ammo--; a.shots++;
    a.protectedUntil=0;
    const spread=(w.hip+(w.aim-w.hip)*a.aim)*(1+Math.hypot(a.vx,a.vz)*.11+g.bloom*.5)*(a.crouch?.82:1);
    g.bloom=Math.min(2,g.bloom+.42);
    const d=direction(a.yaw+(this.random()-.5)*spread,a.pitch+(this.random()-.5)*spread);
    let t=wallRay(o,d,115), victim: Actor|undefined, zone=1;
    for (const e of this.players) {
      if (e.team===a.team || e.hp<=0) continue;
      const h=e.crouch?1.37:1.9;
      const x=e.pos.x,y=e.pos.y,z=e.pos.z;
      const head=rayBox(o,d,{x:x-.2,y:y+h-.34,z:z-.2},{x:x+.2,y:y+h,z:z+.2},t);
      const body=rayBox(o,d,{x:x-.37,y:y+.17,z:z-.32},{x:x+.37,y:y+h-.34,z:z+.32},t);
      if (Math.min(head,body)<t) {
        t=Math.min(head,body); victim=e;
        zone=head<body?1.6:o.y+d.y*t<y+h*.44?.80:1;
      }
    }
    this.events.push({type:'shot',actor:a.id,from:o,pos:{x:o.x+d.x*t,y:o.y+d.y*t,z:o.z+d.z*t},gun:g.id,hit:!!victim});
    if (victim && victim.protectedUntil<=this.time) {
      a.hits++;
      const falloff=1-(1-w.fall)*clamp((t-w.range)/(w.range+16),0,1);
      const botDamage=a.id===0?1:.82;
      this.damage(a,victim,w.dmg*zone*falloff*botDamage,w.name,zone>1,false);
    }
    if (a.id===0) a.pitch=clamp(a.pitch+w.kick,-1.43,1.43);
  }
  damage(source: Actor,target: Actor,value: number,weapon: string,head=false,support=false) {
    if (this.phase!=='live' && this.phase!=='overtime') return;
    if (source.team===target.team || target.hp<=0 || target.protectedUntil>this.time || source.protectedUntil>this.time) return;
    const actual=Math.min(target.hp,value), range=distance(source.pos,target.pos);
    target.hp-=actual; target.damageAt=this.time;
    target.damage=target.damage.filter(h => this.time-h.at<8);
    target.damage.push({source:source.id,weapon,at:this.time,value:actual,range});
    this.events.push({type:'hit',actor:source.id,target:target.id,head,dead:target.hp<=0,
      angle:angleDelta(Math.atan2(source.pos.x-target.pos.x,source.pos.z-target.pos.z),target.yaw)});
    if (target.hp>0) return;
    target.deaths++; target.died=this.time; target.respawn=this.time+3; target.streak=0; target.unlocked=0; target.used=0;
    source.kills++; this.score[source.team]++;
    if (!support && source.hp>0) this.momentum(source,1);
    for (const id of new Set(target.damage.map(h=>h.source))) {
      const ally=this.players[id];
      if (id===source.id || ally.team!==source.team) continue;
      if (target.damage.filter(h=>h.source===id).reduce((n,h)=>n+h.value,0)<20) continue;
      ally.assists++;
      if (ally.hp>0 && !support) this.momentum(ally,.5);
      if (ally.id===0) this.events.push({type:'message',title:'ASSIST',detail:'+50 SCORE'});
    }
    this.hotspots.push({pos:{...target.pos},time:this.time,team:target.team});
    if (this.hotspots.length>40) this.hotspots.shift();
    this.events.push({type:'kill',actor:source.id,target:target.id,weapon,head});
    if (this.phase==='live' && this.score[source.team]>=this.rules.target) {
      if (this.score[0]===this.score[1]) this.startOvertime();
      else this.finish();
    } else if (this.phase==='overtime' && this.score[source.team]>=this.overtimeBase+5) this.finish();
  }
  private startOvertime() {
    this.phase='overtime'; this.overtimeBase=this.score[0]; this.deadline=this.time+60;
    this.events.push({type:'phase',phase:'overtime'});
  }
  private finish() {
    this.phase='results'; this.winner=this.score[0]===this.score[1]?null:this.score[0]>this.score[1]?0:1;
    this.events.push({type:'phase',phase:'results'});
  }
  private momentum(a: Actor,n:number) {
    a.streak+=n; a.best=Math.max(a.best,a.streak);
    for (let i=0;i<tiers.length;i++) {
      if (a.streak<tiers[i] || a.unlocked&(1<<i)) continue;
      a.unlocked|=1<<i;
      if (a.id===0) {
        if (!this.available[this.support]) this.support=i;
        this.events.push({type:'message',title:supportNames[i].toUpperCase(),detail:'MOMENTUM READY'});
      }
    }
  }
  chooseSpawn(a: Actor) {
    return spawns[a.team].map((s,i) => {
      const p={...s,y:1.55};
      let score=a.id===0 && a.deaths===0 && i===0?4:0, unsafe=false;
      for (const e of this.players) {
        if (e.hp<=0 || e===a) continue;
        const d=distance(p,eye(e));
        if (e.team===a.team) { score-=d<2?25:0; continue; }
        score+=Math.min(d,60)*.11;
        if (d<36 && lineClear(eye(e),p)) { score-=32; unsafe=true; }
      }
      for (const h of this.hotspots) if (h.team===a.team && this.time-h.time<12) score-=Math.max(0,9-distance(p,h.pos));
      for (const c of this.charges) if (c.type==='frag' && this.players[c.owner].team!==a.team) score-=Math.max(0,14-distance(p,c.pos));
      for (const f of this.fields) if (f.type==='array' && this.players[f.owner].team!==a.team) score-=Math.max(0,24-distance(p,f.pos));
      return {s,score,unsafe};
    }).sort((a,b)=>Number(a.unsafe)-Number(b.unsafe)||b.score-a.score)[0].s;
  }
  private spawn(a: Actor) {
    const p=this.chooseSpawn(a);
    a.pos={x:p.x,y:0,z:p.z}; a.previous={...a.pos}; a.origin={...a.pos};
    a.hp=100; a.protectedUntil=this.time+2; a.vx=0; a.vy=0; a.vz=0;
    a.pitch=0; a.yaw=p.yaw; a.aim=0; a.sprint=false; a.sprintAt=0; a.crouch=false; a.ready=0; a.mantle=undefined;
    a.frag=true; a.probe=true; a.damage=[]; a.damageAt=-Infinity;
    a.kit=a.id===0?this.nextKit:a.kit; a.slot=0; a.guns=[gun(a.kit),gun(3)];
    if (a.mind) { a.mind.path=[]; a.mind.target=-1; a.mind.repath=0; a.mind.route=(a.mind.route+1)%routes.length; }
    this.events.push({type:'spawn',actor:a.id});
  }
  private bot(a: Actor): Controls {
    const m=a.mind!, c=idle(), o=eye(a), difficulty=['Cadet','Operator','Elite'].indexOf(this.rules.difficulty);
    if (this.time>=m.thinkAt) {
      m.thinkAt=this.time+.10+this.random()*.09;
      let candidate=-1, best=Infinity;
      for (const e of this.players) {
        if (e.team===a.team || e.hp<=0) continue;
        const d=distance(o,eye(e)), angle=Math.abs(angleDelta(Math.atan2(e.pos.x-o.x,e.pos.z-o.z),m.aimYaw));
        const provoked=a.damage.some(h=>h.source===e.id && this.time-h.at<1.5);
        if (d>51 || (angle>1.18 && d>7 && !provoked) || !lineClear(o,{...e.pos,y:e.pos.y+1.2})) continue;
        const score=d+(e.id===m.target?-6:0);
        if (score<best) { best=score; candidate=e.id; }
      }
      if (candidate!==m.target) {
        m.target=candidate;
        if (candidate!==-1) m.acquire=this.time+[.63,.39,.23][difficulty]+this.random()*.23;
      }
      if (candidate!==-1) m.seenAt=this.time;
    }
    const e=this.players[m.target];
    const w=a.guns[a.slot], reloading=!!w.reloadEnd;
    if (e && e.hp>0 && lineClear(o,{...e.pos,y:e.pos.y+1.23})) {
      const d=distance(a.pos,e.pos);
      const yaw=Math.atan2(e.pos.x-o.x,e.pos.z-o.z);
      const pitch=Math.atan2(e.pos.y+(e.crouch?.91:1.26)-o.y,d);
      m.aimYaw+=clamp(angleDelta(yaw,m.aimYaw),-5*STEP,5*STEP);
      m.aimPitch=approach(m.aimPitch,pitch,2.5*STEP);
      const err=[.13,.063,.032][difficulty]*(d<7?.67:1);
      c.yaw=m.aimYaw+Math.sin(this.time*8+a.id*2)*err;
      c.pitch=m.aimPitch+Math.cos(this.time*6+a.id)*err*.53;
      c.aim=true;
      c.forward=reloading?-.48:d>25?.72:d<5?-.35:.05;
      c.side=Math.sin(this.time*(1.8+a.id*.05)+a.id)*.72;
      c.crouch=d>19 && Math.sin(this.time*2+a.id)>.7;
      const burst=(this.time+a.id*.169)%[1.3,1,.78][difficulty];
      c.fire=c.press=this.time>=m.acquire && Math.abs(angleDelta(yaw,m.aimYaw))<.13 && burst<[.52,.62,.62][difficulty];
    } else {
      if (!m.path.length || this.time>=m.repath) {
        let x=routes[m.route], z=(a.team===0?1:-1)*(12+(a.id%3)*4);
        if (a.team===0?a.pos.z>9:a.pos.z<-9) {
          x=routes[(m.route+2)%routes.length]; z=(a.team===0?-1:1)*5;
        }
        m.path=findPath(a.pos,{x,y:0,z});
        m.repath=this.time+3+this.random()*2;
        if (!m.path.length) m.route=(m.route+1)%routes.length;
      }
      while (m.path.length && Math.hypot(m.path[0].x-a.pos.x,m.path[0].z-a.pos.z)<.56) m.path.shift();
      const p=m.path[0];
      if (p) {
        const yaw=Math.atan2(p.x-a.pos.x,p.z-a.pos.z);
        m.aimYaw+=clamp(angleDelta(yaw,m.aimYaw),-7*STEP,7*STEP);
        c.forward=Math.cos(yaw-m.aimYaw);
        c.side=Math.sin(yaw-m.aimYaw);
      }
      c.yaw=m.aimYaw; m.aimPitch=approach(m.aimPitch,0,STEP); c.pitch=m.aimPitch; c.sprint=true;
    }
    c.reload=w.ammo===0 || (!e && w.ammo<weapons[w.id].mag*.48);
    if (w.ammo===0 && w.reserve===0) c.slot=a.slot===0?1:0;
    return c;
  }
  private throw(a: Actor,type: Charge['type']) {
    if (!a[type] || this.time<a.ready) return;
    const pos=eye(a), d=direction(a.yaw,clamp(a.pitch+.21,-.35,1.2));
    a[type]=false; a.ready=this.time+.32; a.protectedUntil=0;
    this.charges.push({id:++this.id,pos,vel:{x:d.x*14,y:d.y*14+3,z:d.z*14},type,at:this.time+(type==='frag'?1.55:1.18),owner:a.id});
    this.events.push({type:'throw',actor:a.id});
  }
  private deploy(a: Actor) {
    if (!this.available[this.support]) return;
    const index=this.support;
    const d=direction(a.yaw,a.pitch), o=eye(a);
    const t=wallRay(o,d,30);
    const pos={x:o.x+d.x*Math.max(0,t-1), y:0, z:o.z+d.z*Math.max(0,t-1)};
    if (index===2 && (Math.abs(pos.x)>41 || Math.abs(pos.z)>36 || obstruction(pos.x,0,pos.z,.5,.1))) {
      this.events.push({type:'message',title:'ARRAY BLOCKED',detail:'AIM AT OPEN GROUND'}); return;
    }
    a.used|=1<<index;
    if (index===0) {
      for (const e of this.players) if (e.team!==a.team) e.revealed=this.time+6;
      this.events.push({type:'scan',pos:a.pos});
    }
    if (index===1) {
      a.frag=true; a.probe=true;
      for (const g of a.guns) g.reserve=weapons[g.id].reserve;
    }
    if (index===2) {
      a.protectedUntil=0;
      this.fields.push({pos,owner:a.id,until:this.time+2.7,pulse:this.time+2.5,type:'array'});
      this.events.push({type:'scan',pos});
    }
    this.events.push({type:'message',title:supportNames[index].toUpperCase(),detail:'SUPPORT DEPLOYED'});
  }
  private updateEquipment() {
    for (let i=this.charges.length-1;i>=0;i--) {
      const c=this.charges[i];
      c.vel.y-=14*STEP;
      const length=Math.hypot(c.vel.x,c.vel.y,c.vel.z);
      const ray={x:c.vel.x/length,y:c.vel.y/length,z:c.vel.z/length};
      const travel=wallRay(c.pos,ray,length*STEP);
      if (travel<length*STEP || c.pos.y<=.05) {
        c.vel.x*=.45; c.vel.z*=.45; c.vel.y=Math.max(0,-c.vel.y*.37);
        c.pos.y=Math.max(.062,c.pos.y);
      } else {
        c.pos.x+=c.vel.x*STEP; c.pos.y+=c.vel.y*STEP; c.pos.z+=c.vel.z*STEP;
      }
      if (this.time<c.at) continue;
      this.charges.splice(i,1);
      if (c.type==='frag') this.explode(c.pos,this.players[c.owner],7,false);
      else {
        this.fields.push({pos:c.pos,owner:c.owner,until:this.time+6,pulse:this.time,type:'probe'});
        this.events.push({type:'scan',pos:c.pos});
      }
      if (this.phase==='results') return;
    }
    for (let i=this.fields.length-1;i>=0;i--) {
      const f=this.fields[i];
      if (this.time>=f.until) { this.fields.splice(i,1); continue; }
      if (this.time<f.pulse) continue;
      if (f.type==='probe') {
        const source=this.players[f.owner];
        for (const e of this.players) if (e.team!==source.team && distance(f.pos,e.pos)<13) e.revealed=this.time+1.4;
        f.pulse=this.time+1; this.events.push({type:'scan',pos:f.pos});
      } else {
        this.explode({...f.pos,y:.5},this.players[f.owner],10,true);
        f.pulse=Infinity;
      }
      if (this.phase==='results') return;
    }
  }
  private explode(pos:Point,owner:Actor,radius:number,support:boolean) {
    this.events.push({type:'burst',pos});
    for (const e of this.players) {
      if (e.team===owner.team || e.hp<=0) continue;
      const o=eye(e), d=distance(pos,o);
      if (d<radius && lineClear({...pos,y:Math.max(.35,pos.y)},o)) this.damage(owner,e,143*(1-d/radius*.82),support?'Pulse Array':'Flux charge',false,support);
    }
  }
}

