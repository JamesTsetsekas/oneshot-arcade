import { BASES, BRUSH, dist, HEROES, ITEMS, LANES, onIsland, opposite, ROCKS, segmentDistance, TALENTS, toward, v } from './content.ts';
import type { Hero, HeroId, ItemId, Lane, Skill, Slot, Talent, Team, Vec } from './content.ts';

export const TICK=1/30;
type Kind='hero'|'guard'|'bolt'|'siege'|'vanguard'|'tower'|'seal'|'engine'|'camp'|'catalyst'|'colossus'|'ward';
type Order={ p:Vec; id?:number; sweep?:boolean };
type Cast={ owner:number; slot:Slot; skill:Skill; from:Vec; aim:Vec; target?:number; time:number; pulse?:number };
type Shot={ owner:number; team:Team; target:number; p:Vec; power:number; speed:number };
type Hit={ target:number; time:number; power:number };
export type Effect={ id:number; type:'hit'|'shield'|'heal'|'burst'|'trail'|'down'|'rise'|'ping'|'zone'|'dash'; p:Vec; end?:Vec; team:Team; born:number; ttl:number; size:number; value?:number };
export type Notice={ time:number; text:string; tone:'blue'|'red'|'gold' };
export interface Actor {
  id:number; kind:Kind; team:Team|-1; p:Vec; home:Vec; hp:number; max:number; radius:number; angle:number;
  lane:Lane; stage:number; path:number; next:number; deadUntil:number; attack?:Hit;
  aggro?:number; aggroUntil:number; shield:number; shieldUntil:number; slowUntil:number; stunUntil:number;
  hasteUntil:number; silenceUntil:number; shadeUntil:number; ramp:number; lastHit?:number; lastHitAt:number;
  order?:Order; detour?:Vec; hero?:HeroState;
}
export interface HeroState {
  def:Hero; bot:boolean; mana:number; maxMana:number; level:number; xp:number; gold:number; points:number;
  ranks:[number,number,number,number]; cd:[number,number,number,number]; talents:[Talent,Talent]; talentCD:[number,number];
  items:ItemId[]; kills:number; deaths:number; assists:number; cs:number; damage:number; wardCount:number;
  recall:number; wardReady:number; charge:number; stone:number; primed:boolean; notes:Map<number,number>;
  prevTarget:number; shopLog?:{ id:ItemId; time:number }; damageFrom:Map<number,number>; brain:number; retreat:boolean;
}
export type Command =
  | { type:'move'; p:Vec; target?:number; sweep?:boolean }
  | { type:'cast'; slot:Slot; p:Vec; target?:number }
  | { type:'rank'; slot:Slot }
  | { type:'talent'; slot:0|1; p:Vec }
  | { type:'buy'|'undo'|'sell'; id:ItemId }
  | { type:'ward'|'ping'; p:Vec }
  | { type:'recall'|'stop' };
export const xpGate=(level:number)=>106+level*47;
const STRUCTURES:Kind[]=['tower','seal','engine'];
export const isStructure=(a:Actor)=>STRUCTURES.includes(a.kind);
const neutral=(a:Actor)=>a.team===-1;
export const isMinion=(a:Actor)=>!a.hero&&!isStructure(a)&&a.kind!=='ward'&&!neutral(a);
export const FACTIONS=['Lumen Guild','Cinder Court'] as const;

export class Match {
  time=0;
  actors:Actor[]=[];
  casts:Cast[]=[];
  shots:Shot[]=[];
  effects:Effect[]=[];
  feed:Notice[]=[];
  timeline:Notice[]=[];
  barriers:{p:Vec;r:number;until:number}[]=[];
  wave=0;
  waveAt=1.5;
  kills:[number,number]=[0,0];
  broken:[number,number]=[0,0];
  aether:[number,number]=[0,0];
  raid:[number,number]=[0,0];
  swift:[number,number]=[0,0];
  winner:Team|null=null;
  player:Actor;
  nextId=1;
  constructor(hero:HeroId='suri',talents:[Talent,Talent]=['vault','mend']) {
    this.player=this.spawnHero(hero,0,1,false,talents);
    const others=HEROES.filter(h=>h.id!==hero);
    this.spawnHero(others[1].id,0,0,true);
    this.spawnHero(others[3].id,0,1,true);
    this.spawnHero('brannoch',1,1,true);
    this.spawnHero('suri',1,0,true);
    this.spawnHero('oru',1,0,true);
    for(const team of [0,1] as const){
      for(const lane of [0,1] as const) {
        const path=LANES[lane];
        const indices=team===0?[3,2,1]:[6,7,8];
        indices.forEach((n,stage)=>this.add('tower',team,path[n], [1210,1060,950][stage],1.45,lane,stage));
        this.add('seal',team,toward(BASES[team],path[indices[2]],6),680,1.35,lane,3);
      }
      this.add('tower',team,v(BASES[team].x+(team===0?2:-2),-4.8),1000,1.35,0,4);
      this.add('tower',team,v(BASES[team].x+(team===0?2:-2),4.8),1000,1.35,1,4);
      this.add('engine',team,v(BASES[team].x+(team===0?-2:2),0),1800,2.4,0,5);
    }
    for(const p of [v(-31,-7),v(-31,12),v(32,-12),v(32,11)]) this.add('camp',-1,p,510,1.25,0,0);
    this.add('catalyst',-1,v(-5,-16),960,1.75,0,0).deadUntil=58;
    this.add('catalyst',-1,v(7,17),960,1.75,1,0).deadUntil=58;
    this.add('colossus',-1,v(0,0),2710,2.5,0,0).deadUntil=108;
    for(const a of this.actors) if(a.deadUntil) a.hp=0;
    this.say('The Broken Diadem');
  }
  add(kind:Kind,team:Team|-1,p:Vec,hp:number,radius:number,lane:Lane,stage:number):Actor {
    const a:Actor={id:this.nextId++,kind,team,p:{...p},home:{...p},hp,max:hp,radius,lane,stage,
      angle:team===1?-Math.PI/2:Math.PI/2,path:team===1?8:1,next:0,deadUntil:0,aggroUntil:0,
      shield:0,shieldUntil:0,slowUntil:0,stunUntil:0,hasteUntil:0,silenceUntil:0,shadeUntil:0,ramp:0,lastHitAt:-99};
    this.actors.push(a);return a;
  }
  spawnHero(id:HeroId,team:Team,lane:Lane,bot:boolean,talents:[Talent,Talent]=['vault','mend']) {
    const def=HEROES.find(h=>h.id===id)!;
    const p=v(BASES[team].x+(team===0?5:-5),lane===1?4:-4);
    if(bot&&this.actors.some(a=>dist(a.p,p)<1)) p.z-=2.7;
    const a=this.add('hero',team,p,def.hp,.77,lane,0);
    a.hero={def,bot,mana:205,maxMana:205,gold:400,level:1,xp:0,points:1,ranks:[0,0,0,0],cd:[0,0,0,0],
      talents,talentCD:[0,0],items:[],kills:0,deaths:0,assists:0,cs:0,damage:0,wardCount:0,recall:0,
      wardReady:0,charge:0,stone:0,primed:false,notes:new Map(),prevTarget:0,damageFrom:new Map(),brain:0,retreat:false};
    return a;
  }
  actor(id?:number) { return id===undefined?undefined:this.actors.find(a=>a.id===id); }
  team(a:Actor) { return a.team as Team; }
  say(text:string,tone:Notice['tone']='gold') {
    const item={time:this.time,text,tone};this.feed.unshift(item);
    this.feed.length=Math.min(this.feed.length,7);this.timeline.push(item);
  }
  fx(type:Effect['type'],p:Vec,team:Team,size=1,ttl=.5,end?:Vec,value?:number) {
    this.effects.push({id:this.nextId++,type,p:{...p},team,born:this.time,ttl,size,end:end&&{...end},value});
  }
  shop(a:Actor) { return !!a.hero&&a.hp>0&&dist(a.p,BASES[this.team(a)])<9; }
  stat(a:Actor,stat:typeof ITEMS[number]['stat']) {
    return a.hero?.items.reduce((total,id)=>{
      const item=ITEMS.find(i=>i.id===id)!;
      return total+(item.stat===stat?item.value:0);
    },0)??0;
  }
  brush(p:Vec) { return BRUSH.findIndex(c=>dist(c,p)<3.6); }
  visible(a:Actor,team:Team) {
    if(a.team===team||isStructure(a)||neutral(a)) return true;
    if(a.hp<=0) return false;
    const grass=this.brush(a.p);
    return this.actors.some(observer=>{
      if(observer.team!==team||observer.hp<=0) return false;
      const sight=observer.shadeUntil>this.time?5:observer.hero?16:observer.kind==='ward'?12:isStructure(observer)?13:9;
      const d=dist(a.p,observer.p);
      if(a.kind==='ward') return d<2.1;
      return d<sight&&(grass<0||observer.kind==='ward'||this.brush(observer.p)===grass||d<2.5);
    });
  }
  vulnerable(a:Actor) {
    if(a.kind==='seal') return !this.actors.some(x=>x.team===a.team&&x.kind==='tower'&&x.lane===a.lane&&x.stage===2&&x.hp>0);
    if(a.stage<4||!isStructure(a)) return true;
    const sealDown=this.actors.some(x=>x.team===a.team&&x.kind==='seal'&&x.hp<=0);
    return sealDown&&(a.kind!=='engine'||!this.actors.some(x=>x.team===a.team&&x.kind==='tower'&&x.stage===4&&x.hp>0));
  }
  targetable(a:Actor,b:Actor) {
    return b.hp>0&&a.team!==b.team&&b.kind!=='ward'&&this.vulnerable(b)&&(a.team===-1||this.visible(b,a.team));
  }
  blockers() { return [...ROCKS,...this.barriers]; }
  walkable(p:Vec) { return onIsland(p)&&!this.blockers().some(b=>dist(p,b.p)<b.r); }
  shield(a:Actor,amount:number,time:number) {
    a.shield=Math.max(a.shield,amount);a.shieldUntil=this.time+time;
    this.fx('shield',a.p,this.team(a),a.radius+1);
  }
  damage(a:Actor,b:Actor,raw:number,arcane=false) {
    if(this.winner!==null||b.hp<=0||!this.vulnerable(b)||raw<=0) return 0;
    const source=a.hero,h=b.hero,t=this.time;
    const defense=(h?(arcane?13:19)+h.level*1.1+h.stone*8:0)+this.stat(b,'armor');
    let amount=raw*100/(100+defense);
    if(isStructure(b)&&a.team!==-1){
      const wave=this.actors.some(m=>m.team===a.team&&isMinion(m)&&m.hp>0&&dist(m.p,b.p)<9);
      amount*=wave?1:.29;
      if(this.raid[a.team]>t) amount*=1.24;
    }
    if(h&&source){
      h.damageFrom.set(a.id,t);
      for(const m of this.actors) if(m.team===b.team&&isMinion(m)&&m.hp>0&&dist(m.p,b.p)<7){
        m.aggro=a.id;m.aggroUntil=t+2.8;
      }
      const tower=this.actors.find(x=>x.team===b.team&&x.kind==='tower'&&x.hp>0&&dist(x.p,b.p)<9&&dist(x.p,a.p)<11);
      if(tower){tower.aggro=a.id;tower.aggroUntil=t+3.3;}
      source.damage+=Math.min(amount,b.hp);
    }
    if(h&&(source||isStructure(a))) h.recall=0;
    const absorbed=Math.min(b.shield,amount);
    b.shield-=absorbed;b.hp=Math.max(0,b.hp-(amount-absorbed));b.lastHit=a.id;b.lastHitAt=t;
    if(a===this.player||b===this.player) this.fx('hit',b.p,a.team===-1?1:a.team,b.radius,.68,undefined,Math.round(amount));
    if(b.hp<=0) this.die(a,b);
    return amount;
  }
  die(a:Actor,b:Actor) {
    const t=this.time,h=b.hero;
    const team=a.team===-1?opposite(this.team(b)):a.team;
    this.fx('down',b.p,b.team===-1?1:b.team,b.radius+1,1.15);
    b.order=undefined;b.attack=undefined;b.shield=0;
    if(h){
      h.deaths++;h.recall=0;b.deadUntil=t+7+Math.min(10,h.level*.65);
      if(a.team!==-1) this.kills[team]++;
      if(a.hero){a.hero.gold+=245+Math.min(105,Math.max(0,h.kills-h.deaths)*25);a.hero.kills++;}
      for(const [id,at] of h.damageFrom) {
        const helper=this.actor(id);
        if(helper?.hero&&helper!==a&&t-at<9){helper.hero.assists++;helper.hero.gold+=85;}
      }
      h.damageFrom.clear();this.rewardXP(a.team,b.p,167);
      this.say(`${a.hero?.def.name??(a.team===-1?'A neutral guardian':FACTIONS[team])} defeated ${h.def.name}`,a.team===0?'blue':'red');
    } else if(isMinion(b)){
      if(a.hero){a.hero.gold+=b.kind==='siege'||b.kind==='vanguard'?40:24;a.hero.cs++;}
      this.rewardXP(a.team,b.p,b.kind==='siege'||b.kind==='vanguard'?43:30);
    } else if(isStructure(b)){
      this.broken[team]++;
      for(const ally of this.actors) if(ally.hero&&ally.team===team) ally.hero.gold+=b.kind==='tower'?115:150;
      this.rewardXP(team,b.p,125);
      const tag=b.kind==='seal'?'Seal breached':b.kind==='engine'?'Crown Engine destroyed':b.stage===4?'Core Tower down':'Tower down';
      this.say(`${FACTIONS[this.team(b)]} · ${tag}`,team===0?'blue':'red');
      if(b.kind==='engine') this.winner=team;
      if(b.kind==='seal'&&!b.deadUntil) b.deadUntil=t+240;
    } else if(neutral(b)){
      const large=b.kind!=='camp';
      b.deadUntil=t+(large?150:47);
      if(a.hero) a.hero.gold+=large?155:73;
      this.rewardXP(a.team,b.p,large?205:90);
      if(a.team!==-1&&large){
        if(b.kind==='colossus') this.aether[team]=t+85;
        else if(b.lane===0) this.swift[team]=t+80;
        else this.raid[team]=t+80;
        for(const ally of this.actors) if(ally.hero&&ally.team===team) ally.hero.gold+=75;
        this.say(`${FACTIONS[team]} claimed ${b.kind==='colossus'?'the Aether Colossus':b.lane===0?'the Gale Catalyst':'the Siege Catalyst'}`,team===0?'blue':'red');
      }
    }
  }
  rewardXP(team:Team|-1,p:Vec,amount:number) {
    const nearby=this.actors.filter(a=>a.team===team&&a.hero&&a.hp>0&&dist(a.p,p)<15);
    for(const a of nearby) this.xp(a,amount/(1+(nearby.length-1)*.22));
  }
  xp(a:Actor,amount:number) {
    const h=a.hero!;
    if(h.level===12) return;
    h.xp+=amount;
    while(h.xp>=xpGate(h.level)&&h.level<12){
      h.xp-=xpGate(h.level);h.level++;h.points++;a.max+=52;a.hp=Math.min(a.max,a.hp+75);
      h.maxMana+=13;h.mana=Math.min(h.maxMana,h.mana+35);this.fx('rise',a.p,this.team(a),2.4,.9);
    }
  }
  command(a:Actor,c:Command):string {
    const h=a.hero;
    if(!h||this.winner!==null||a.hp<=0) return 'Unavailable while down';
    switch(c.type){
      case 'move': {
        if(!onIsland(c.p)) return 'Choose ground on the island';
        const target=this.actor(c.target);
        a.order={p:{...c.p},id:target&&this.targetable(a,target)?target.id:undefined,sweep:c.sweep};
        a.detour=undefined;h.recall=0;a.attack=undefined;return '';
      }
      case 'stop': a.order=undefined;a.attack=undefined;h.recall=0;return '';
      case 'rank': {
        const max=c.slot===3?(h.level>=11?2:h.level>=6?1:0):Math.min(4,Math.ceil(h.level/2));
        if(h.points<1||h.ranks[c.slot]>=max) return c.slot===3&&h.level<6?'Ultimate unlocks at level 6':'No rank available';
        h.ranks[c.slot]++;h.points--;return '';
      }
      case 'cast': return this.startCast(a,c.slot,c.p,c.target);
      case 'talent': {
        if(h.talentCD[c.slot]>this.time) return 'Talent recharging';
        if(a.stunUntil>this.time) return 'Immobilized';
        const talent=TALENTS.find(t=>t.id===h.talents[c.slot])!;
        if(talent.id==='vault') this.dash(a,c.p,7);
        else if(talent.id==='mend'){
          a.hp=Math.min(a.max,a.hp+a.max*.3);this.fx('heal',a.p,this.team(a),2,.85);
        } else if(talent.id==='guard') this.shield(a,285,5);
        else {
          const target=this.closest(a,8,b=>!isStructure(b)&&this.targetable(a,b));
          if(!target) return 'No hostile unit within range';
          this.damage(a,target,250,true);this.fx('burst',target.p,this.team(a),2,.65);
        }
        h.recall=0;h.talentCD[c.slot]=this.time+talent.cooldown;return '';
      }
      case 'ward': {
        if(this.time<h.wardReady) return 'Ward recharging';
        if(dist(a.p,c.p)>10||!this.walkable(c.p)) return 'Place a ward on nearby ground';
        const existing=this.actors.filter(w=>w.team===a.team&&w.kind==='ward'&&w.hp>0&&w.stage===a.id);
        if(existing.length>=2) existing[0].hp=0;
        const ward=this.add('ward',a.team,c.p,50,.45,a.lane,a.id);
        ward.deadUntil=this.time+70;h.wardReady=this.time+28;h.wardCount++;
        this.fx('rise',c.p,this.team(a),2,.65);return '';
      }
      case 'ping': this.fx('ping',c.p,this.team(a),3,1.4);return '';
      case 'recall':
        if(this.shop(a)) return 'Already at the fountain';
        a.order=undefined;a.attack=undefined;h.recall=this.time+4;
        this.fx('trail',a.p,this.team(a),1.4,4);return '';
      case 'buy': case 'undo': case 'sell': return this.transact(a,c.type,c.id);
    }
  }
  transact(a:Actor,type:'buy'|'undo'|'sell',id:ItemId) {
    const h=a.hero!;
    if(!this.shop(a)) return 'Return to the fountain to trade';
    const item=ITEMS.find(i=>i.id===id);
    if(!item) return 'Unknown item';
    if(type==='buy'){
      if(h.items.length>=6) return 'Inventory full';
      if(h.items.includes(id)) return 'Already equipped';
      if(h.gold<item.cost) return 'Insufficient gold';
      h.items.push(id);h.gold-=item.cost;h.shopLog={id,time:this.time};
      if(item.stat==='hp'){a.max+=item.value;a.hp+=item.value;}
    } else {
      if(!h.items.includes(id)) return 'Item absent';
      if(type==='undo'&&(h.shopLog?.id!==id||this.time-h.shopLog.time>6)) return 'Undo window expired';
      h.items=h.items.filter(i=>i!==id);h.gold+=Math.floor(item.cost*(type==='undo'?1:.65));h.shopLog=undefined;
      if(item.stat==='hp'){a.max-=item.value;a.hp=Math.min(a.hp,a.max);}
    }
    return '';
  }
  closest(a:Actor,r:number,filter:(b:Actor)=>boolean) {
    let best:Actor|undefined,d=r;
    for(const b of this.actors){
      if(b===a||b.hp<=0) continue;
      const range=dist(a.p,b.p);
      if(range<d&&filter(b)){best=b;d=range;}
    }
    return best;
  }
  speed(a:Actor) {
    return ((a.hero?.def.speed??(a.kind==='vanguard'?4.2:4.7))+this.stat(a,'speed'))*
      (a.slowUntil>this.time?.62:1)*(a.hasteUntil>this.time?1.32:1)*
      (this.swift[this.team(a)]>this.time&&this.time-a.lastHitAt>3?1.15:1);
  }
  advance(a:Actor,goal:Vec,step:number) {
    if(a.stunUntil>this.time) return;
    const len=dist(a.p,goal);
    if(len<.05) return;
    if(a.detour&&dist(a.p,a.detour)<.55) a.detour=undefined;
    if(!a.detour&&a.hero){
      const obstruction=this.blockers().find(b=>segmentDistance(b.p,a.p,goal)<b.r+.15&&dist(a.p,b.p)<b.r+9);
      if(obstruction){
        const dx=(goal.x-a.p.x)/len,dz=(goal.z-a.p.z)/len;
        const options=[-1,1].map(s=>v(obstruction.p.x-dz*(obstruction.r+2)*s,obstruction.p.z+dx*(obstruction.r+2)*s));
        a.detour=options.filter(p=>this.walkable(p)).sort((p,q)=>dist(a.p,p)+dist(p,goal)-dist(a.p,q)-dist(q,goal))[0];
      }
    }
    const dest=a.detour??goal;
    const p=toward(a.p,dest,Math.min(len,step,dist(a.p,dest)));
    if(isMinion(a)){
      const neighbor=this.closest(a,1.05,b=>b.team===a.team&&isMinion(b)&&!b.attack);
      if(neighbor){
        const overlap=1.05-dist(neighbor.p,a.p);
        const away=toward(neighbor.p,a.p,overlap*.48);
        p.x+=away.x-neighbor.p.x;p.z+=away.z-neighbor.p.z;
      }
    }
    if(this.walkable(p)||(!this.walkable(a.p)&&onIsland(p))){
      if(a.hero?.def.id==='suri') a.hero.charge=Math.min(1,a.hero.charge+dist(a.p,p)*.1);
      a.angle=Math.atan2(p.x-a.p.x,p.z-a.p.z);a.p=p;
      if(a.hero&&!this.shop(a)) a.hero.shopLog=undefined;
    } else {
      const rock=this.blockers().find(r=>dist(r.p,p)<r.r);
      if(rock){
        const dx=(a.p.x-rock.p.x)/rock.r,dz=(a.p.z-rock.p.z)/rock.r;
        const s=(goal.x-a.p.x)*-dz+(goal.z-a.p.z)*dx<0?-1:1;
        const slide=v(a.p.x+(-dz*s+dx*.2)*step,a.p.z+(dx*s+dz*.2)*step);
        if(this.walkable(slide)) a.p=slide;
      }
      a.detour=undefined;
    }
  }
  dash(a:Actor,to:Vec,limit:number) {
    const from={...a.p},d=Math.min(limit,dist(a.p,to));
    for(let moved=.35;moved<d+.35;moved+=.35){
      const p=toward(from,to,Math.min(d,moved));
      if(!this.walkable(p)) break;
      a.p=p;
    }
    a.order=undefined;a.detour=undefined;this.fx('dash',from,this.team(a),1.1,.45,a.p);
  }
  startCast(a:Actor,slot:Slot,pos:Vec,id?:number) {
    const h=a.hero!,skill=h.def.kit[slot],t=this.time;
    if(h.ranks[slot]===0) return slot===3?'Rank ultimate at level 6':'Rank this ability first';
    if(a.stunUntil>t||a.silenceUntil>t) return 'Unable to cast';
    if(h.cd[slot]>t) return 'Ability recharging';
    if(h.mana<skill.cost) return 'Insufficient aether';
    if(this.casts.some(c=>c.owner===a.id&&c.pulse===undefined)) return 'Cast in progress';
    const target=this.actor(id)??this.actors.filter(b=>this.targetable(a,b)&&!isStructure(b)&&dist(pos,b.p)<b.radius+1.55)
      .sort((x,y)=>dist(x.p,pos)-dist(y.p,pos))[0];
    if(skill.shape==='target'&&(!target||isStructure(target)||!this.targetable(a,target)||dist(a.p,target.p)>skill.range||
      (h.def.id==='vey'&&slot===3&&!target.hero))) return 'Aim at a visible hostile in range';
    h.cd[slot]=t+skill.cooldown*(1-.055*(h.ranks[slot]-1));h.mana-=skill.cost;h.recall=0;
    a.attack=undefined;
    const d=dist(a.p,pos),reach=skill.shape==='cone'||skill.shape==='line'?skill.range:Math.min(d,skill.range);
    const aim=skill.shape==='self'?a.p:toward(a.p,d<.1?v(a.p.x+Math.sin(a.angle),a.p.z+Math.cos(a.angle)):pos,reach);
    a.angle=Math.atan2(aim.x-a.p.x,aim.z-a.p.z);
    this.casts.push({owner:a.id,slot,skill,from:{...a.p},aim:{...(skill.shape==='target'&&target?target.p:aim)},target:target?.id,time:t+skill.delay});
    return '';
  }
  resolve(c:Cast,a:Actor) {
    const {slot,skill,from}=c;
    const h=a.hero!,id=h.def.id,team=this.team(a),t=this.time,target=this.actor(c.target);
    let aim=skill.shape==='target'&&target?.hp?target.p:c.aim;
    let lineEnd=aim;
    if(skill.shape==='line'){
      for(let x=.6;x<dist(from,aim);x+=.6){
        const p=toward(from,aim,x);
        if(this.blockers().some(b=>dist(b.p,p)<b.r)){lineEnd=p;break;}
      }
    }
    let reflected:Vec|undefined;
    if(id==='suri'&&slot===0&&lineEnd!==aim){
      const rock=this.blockers().find(b=>dist(b.p,lineEnd)<b.r);
      if(rock){
        const nx=lineEnd.x-rock.p.x,nz=lineEnd.z-rock.p.z,dx=aim.x-from.x,dz=aim.z-from.z;
        const len=dist(aim,from),dot=2*(dx*nx+dz*nz)/(nx*nx+nz*nz||1),left=Math.max(0,len-dist(from,lineEnd));
        reflected=v(lineEnd.x+(dx-dot*nx)*left/len,lineEnd.z+(dz-dot*nz)*left/len);
      }
    }
    if(skill.shape==='dash'||(id==='brannoch'&&slot===3)||(id==='vey'&&slot===0)){
      this.dash(a,aim,skill.range);
      if(skill.shape==='dash'||id==='brannoch') aim=a.p;
      if(id==='suri'||id==='kesh'){
        a.hasteUntil=t+2.2;
        if(id==='suri') for(const ally of this.actors) if(ally.hero&&ally.team===team&&segmentDistance(ally.p,from,a.p)<3) ally.hasteUntil=t+2.2;
      }
      if(id==='vey'||id==='brannoch') this.shield(a,145+this.stat(a,'shield'),3.5);
    }
    if(id==='brannoch'&&slot===1&&this.walkable(aim)){
      this.barriers.push({p:aim,r:2.2,until:t+3});this.fx('zone',aim,team,2.2,3);
    }
    if(id==='kesh'&&slot===1&&c.pulse===undefined){
      this.shield(a,200+this.stat(a,'shield'),3);this.casts.push({...c,time:t+.62,pulse:1});return;
    }
    if(id==='ilyra'&&slot===3&&(c.pulse??0)<2) this.casts.push({...c,time:t+.42,pulse:(c.pulse??0)+1});
    if(id==='kesh'&&slot===0&&c.pulse===undefined) this.casts.push({...c,time:t+.32,pulse:1});
    if(id==='ilyra'&&slot===1) h.primed=true;
    const bonusNote=id==='ilyra'&&slot!==1&&slot!==3&&h.primed;
    if(bonusNote) h.primed=false;
    const radius=id==='ilyra'&&slot===3?skill.size*(.62+(c.pulse??0)*.19):skill.size;
    const hitShape=(b:Actor)=>{
      if(skill.shape==='line') return segmentDistance(b.p,from,lineEnd)<radius+b.radius||
        !!reflected&&segmentDistance(b.p,lineEnd,reflected)<radius+b.radius;
      if(skill.shape==='cone'){
        const d=dist(b.p,from);
        return d<skill.range+b.radius&&d+dist(from,aim)-dist(b.p,aim)>d*1.45-.5;
      }
      if(skill.shape==='target'&&!(id==='suri'&&slot===2)) return b===target;
      if(skill.shape==='dash') return dist(b.p,aim)<radius+1.9+b.radius;
      return dist(b.p,aim)<radius+b.radius;
    };
    for(const b of [...this.actors]){
      if(b.hp<=0||isStructure(b)||!hitShape(b)) continue;
      if(b.team===team){
        if(id==='oru'&&b.hero&&slot!==1){
          this.shield(b,(slot===3?220:117)+this.stat(a,'shield'),4);
          if(slot===2) b.hasteUntil=t+3.2;
        }
        continue;
      }
      if(b.kind==='ward'){if(id==='vey'&&slot===2) b.hp=0;continue;}
      let power=skill.power===0?0:(skill.power+this.stat(a,'power')+h.level*4)*(1+(h.ranks[slot]-1)*.19);
      if(id==='suri'&&slot===3) power*=.7+dist(from,b.p)/skill.range*.55;
      if(id==='kesh'&&slot===0) power*=c.pulse?.46+.29*(1-b.hp/b.max):.54;
      if(id==='ilyra'&&slot===3) power*=.34;
      if(id==='vey'&&slot===3&&!this.visible(b,team)) power*=.45;
      if(id==='ilyra'&&power>0){
        const note=(h.notes.get(b.id)??0)|(1<<slot)|(bonusNote?2:0);
        if([1,2,4,8].filter(bit=>note&bit).length>=3){power+=90;h.notes.delete(b.id);}
        else h.notes.set(b.id,note);
      }
      this.damage(a,b,power,true);
      if((id==='brannoch'&&slot===3)||(id==='oru'&&slot===3)||(id==='ilyra'&&slot===3&&c.pulse===2)) b.stunUntil=t+1.02;
      if((id==='brannoch'&&slot===0)||(id==='kesh'&&(slot===1||slot===3))||(id==='oru'&&slot===1)) b.slowUntil=t+2.4;
      if(id==='oru'&&slot===1) b.shadeUntil=t+3.8;
      if(id==='ilyra'&&slot===2) b.silenceUntil=t+2.3;
    }
    const beam=skill.shape==='line'||skill.shape==='cone';
    this.fx('burst',beam?from:aim,team,skill.shape==='cone'?2.7:Math.max(1.4,radius),.51,beam?lineEnd:undefined);
    if(reflected) this.fx('burst',lineEnd,team,1,.44,reflected);
    if((id==='kesh'&&slot===3)||(id==='oru'&&slot===1)) this.fx('zone',aim,team,radius,2.4);
  }

  tick() {
    if(this.winner!==null) return;
    this.time+=TICK;
    const t=this.time;
    if(t>=this.waveAt){this.spawnWave();this.waveAt+=19;}
    this.effects=this.effects.filter(e=>e.born+e.ttl>t);
    this.barriers=this.barriers.filter(b=>b.until>t);
    const due=this.casts.filter(c=>c.time<=t);
    this.casts=this.casts.filter(c=>c.time>t);
    for(const c of due){
      const a=this.actor(c.owner);
      if(a&&a.hp>0&&a.stunUntil<=t) this.resolve(c,a);
    }
    this.stepShots();
    for(const a of this.actors){
      if(a.hp<=0){
        if(a.deadUntil>0&&a.deadUntil<=t) this.respawn(a);
        continue;
      }
      if(a.kind==='ward'){if(a.deadUntil<=t){a.hp=0;a.deadUntil=0;}continue;}
      const h=a.hero;
      if(a.shieldUntil<=t&&a.shield>0){
        if(h?.def.id==='oru'){a.hp=Math.min(a.max,a.hp+a.shield*.45);this.fx('heal',a.p,this.team(a),1.2);}
        a.shield=0;
      }
      if(h) this.updateHero(a,h);
      if(a.attack&&a.attack.time<=t) this.release(a);
      if(a.hp>0&&a.stunUntil<=t){
        if(h) this.heroOrder(a);
        else if(a.kind==='tower') this.tower(a);
        else if(neutral(a)) this.monster(a);
        else if(isMinion(a)) this.minion(a);
      }
    }
    if(Math.floor(t)!==Math.floor(t-TICK)){
      this.actors=this.actors.filter(a=>a.hp>0||(!isMinion(a)&&a.kind!=='ward'));
      const living=new Set(this.actors.filter(a=>a.hp>0).map(a=>a.id));
      for(const a of this.actors) if(a.hero) for(const id of a.hero.notes.keys()) if(!living.has(id)) a.hero.notes.delete(id);
    }
  }
  respawn(a:Actor) {
    a.deadUntil=a.kind==='seal'?-1:0;a.hp=a.max;a.p={...a.home};a.aggro=undefined;a.ramp=0;
    if(a.hero){
      a.hero.mana=a.hero.maxMana;a.hero.retreat=false;a.hero.recall=0;
      a.shadeUntil=a.slowUntil=a.stunUntil=a.silenceUntil=0;
    }
    if(a.kind==='colossus'||a.kind==='catalyst') this.say(a.kind==='colossus'?'Aether Colossus has awakened':a.lane===0?'Gale Catalyst has emerged':'Siege Catalyst has emerged');
    this.fx('rise',a.p,a.team===-1?1:a.team,3,1);
  }
  spawnWave() {
    this.wave++;
    for(const team of [0,1] as const) for(const lane of [0,1] as const){
      const seal=this.actors.find(x=>x.team===opposite(team)&&x.kind==='seal'&&x.lane===lane);
      const list:Kind[]=['guard','guard','guard','bolt','bolt','bolt'];
      if(this.wave%3===0) list.push('siege');
      if(seal&&seal.hp<=0) list.push('vanguard');
      const path=LANES[lane],ep=team===0?path[1]:path[8];
      list.forEach((kind,i)=>{
        const p=toward(BASES[team],ep,5-i*.53);
        p.z+=(i%3-1)*1.21;
        const power=kind==='vanguard'?470:kind==='siege'?345:kind==='guard'?223:145;
        const a=this.add(kind,team,p,power+Math.min(145,this.wave*7),kind==='vanguard'?1.05:kind==='siege'?.85:.53,lane,0);
        a.next=this.time+i*.07;
      });
    }
  }
  beginAttack(a:Actor,b:Actor,power:number,period:number,windup:number) {
    if(this.time<a.next||a.attack) return;
    a.attack={target:b.id,time:this.time+windup,power};
    a.next=this.time+period;a.angle=Math.atan2(b.p.x-a.p.x,b.p.z-a.p.z);
  }
  release(a:Actor) {
    const shot=a.attack!;a.attack=undefined;
    const target=this.actor(shot.target);
    if(!target||!this.targetable(a,target)||a.stunUntil>this.time) return;
    const h=a.hero;let power=shot.power;
    if(h){
      if(h.def.id==='suri'){power+=48*h.charge;h.charge=0;}
      if(h.def.id==='vey'&&h.primed){power+=52;h.primed=false;}
      if(h.def.id==='kesh'&&h.prevTarget===target.id) a.hp=Math.min(a.max,a.hp+20);
      h.prevTarget=target.id;
    }
    if(a.kind==='tower'||a.kind==='bolt'||a.kind==='siege'||h&&h.def.range>3){
      this.shots.push({owner:a.id,team:a.team as Team,target:target.id,p:{...a.p},power,speed:a.kind==='tower'?23:31});
    } else {
      this.damage(a,target,power);
      if(h) this.fx('burst',target.p,this.team(a),1.15,.23);
    }
  }
  stepShots() {
    const live:Shot[]=[];
    for(const s of this.shots){
      const b=this.actor(s.target),a=this.actor(s.owner);
      if(!b||b.hp<=0||!a) continue;
      if(dist(s.p,b.p)<s.speed*TICK+b.radius*.65){this.damage(a,b,s.power);continue;}
      const next=toward(s.p,b.p,s.speed*TICK);
      if(this.barriers.some(w=>dist(next,w.p)<w.r)) continue;
      s.p=next;live.push(s);
    }
    this.shots=live;
  }
  updateHero(a:Actor,h:HeroState) {
    const t=this.time;
    h.gold+=2.2*TICK;
    h.mana=Math.min(h.maxMana,h.mana+(this.shop(a)?48:5.4)*TICK);
    a.hp=Math.min(a.max,a.hp+(this.shop(a)?160:2.9)*TICK);
    if(h.def.id==='vey'&&this.brush(a.p)>=0) h.primed=true;
    if(h.def.id==='brannoch'){
      const close=this.closest(a,5,b=>!!b.hero&&b.team!==a.team&&this.visible(b,this.team(a)));
      h.stone=Math.min(3,Math.max(0,h.stone+(close?.66:-1.3)*TICK));
    }
    if(h.recall&&t>=h.recall){
      h.recall=0;a.p={...a.home};a.order=undefined;a.detour=undefined;this.fx('rise',a.p,this.team(a),2,.8);
    }
    if(h.bot&&h.brain<=t){h.brain=t+.25+(a.id%3)*.058;this.bot(a,h);}
  }
  heroOrder(a:Actor) {
    const h=a.hero!,order=a.order;
    if(h.recall||this.casts.some(c=>c.owner===a.id&&c.pulse===undefined)) return;
    let target=this.actor(order?.id);
    if(target&&!this.targetable(a,target)){if(order) order.id=undefined;target=undefined;}
    if(!target&&order?.sweep) target=this.closest(a,8,b=>this.targetable(a,b));
    if(target){
      const range=h.def.range+target.radius*.62;
      if(dist(a.p,target.p)<=range) this.beginAttack(a,target,h.def.attack+(h.level-1)*7+this.stat(a,'attack'),.86-(h.level-1)*.015,.18);
      else if(!a.attack) this.advance(a,target.p,this.speed(a)*TICK);
    } else if(order){
      if(dist(a.p,order.p)>.19) this.advance(a,order.p,this.speed(a)*TICK);
      else a.order=undefined;
    }
  }
  tower(a:Actor) {
    const range=a.stage===4?9.6:9.05,aim=this.actor(a.aggro);
    const forced=aim&&a.aggroUntil>this.time&&dist(a.p,aim.p)<range+aim.radius&&this.targetable(a,aim);
    const target=forced?aim:this.closest(a,range,b=>isMinion(b)&&this.targetable(a,b))??
      this.closest(a,range,b=>!!b.hero&&this.targetable(a,b));
    if(!target||this.time<a.next||a.attack) return;
    if(target.id!==a.lastHit) a.ramp=0;
    const power=a.stage===4?121:110;
    this.beginAttack(a,target,power*(1+a.ramp*.23)*(target.hero?1:1.08),1.05,.23);
    a.lastHit=target.id;a.ramp=Math.min(3,a.ramp+1);
  }
  minion(a:Actor) {
    const forced=this.actor(a.aggro);
    const target=forced&&a.aggroUntil>this.time&&dist(a.p,forced.p)<9&&this.targetable(a,forced)?forced:
      this.closest(a,6.4,b=>!neutral(b)&&this.targetable(a,b)&&(!b.hero||!this.closest(a,4,m=>isMinion(m)&&m.team===b.team)));
    const team=this.team(a),buff=this.aether[team]>this.time;
    if(target){
      const range=(a.kind==='bolt'?5.7:a.kind==='siege'?7.5:1.28)+target.radius;
      if(dist(a.p,target.p)<range){
        const power=a.kind==='vanguard'?93:a.kind==='siege'?61:a.kind==='bolt'?30:34;
        this.beginAttack(a,target,(power+Math.min(60,this.wave*2.1))*(buff?1.42:1)*(isStructure(target)?1.27:1),1.12,.21);
      } else if(!a.attack) this.advance(a,target.p,this.speed(a)*TICK);
    } else if(!a.attack){
      const path=LANES[a.lane],direction=team===0?1:-1;
      if(dist(a.p,path[a.path])<1.55&&a.path+direction>=0&&a.path+direction<path.length) a.path+=direction;
      const goal=path[a.path],sway=(a.id%5-2)*.48;
      this.advance(a,v(goal.x,goal.z+sway),this.speed(a)*TICK);
    }
  }
  monster(a:Actor) {
    const fromHome=dist(a.home,a.p),marked=this.actor(a.lastHit);
    if(fromHome>7||(this.time-a.lastHitAt>4&&fromHome>.2)){
      a.hp=Math.min(a.max,a.hp+270*TICK);this.advance(a,a.home,5*TICK);return;
    }
    const target=marked?.hero&&marked.hp>0&&dist(marked.p,a.home)<10&&this.time-a.lastHitAt<6?marked:
      this.closest(a,a.kind==='colossus'?5:3.9,b=>!!b.hero);
    if(!target){if(this.time-a.lastHitAt>5) a.hp=Math.min(a.max,a.hp+90*TICK);return;}
    if(dist(a.p,target.p)<2.3+a.radius){
      this.beginAttack(a,target,a.kind==='colossus'?103:a.kind==='catalyst'?71:52,1.45,.41);
    } else if(!a.attack) this.advance(a,target.p,2.8*TICK);
  }
  bot(a:Actor,h:HeroState) {
    const t=this.time,team=this.team(a);
    for(const slot of [3,0,1,2] as const) if(h.points) this.command(a,{type:'rank',slot});
    if(this.shop(a)){
      const builds:Record<HeroId,ItemId[]>={
        suri:['spoke','river','cage','plate'],brannoch:['plate','bell','spoke','river'],
        oru:['index','loom','river','plate'],kesh:['spoke','plate','bell','river'],
        ilyra:['index','lens','river','plate'],vey:['spoke','cage','river','plate']};
      for(const id of builds[h.def.id]) if(!h.items.includes(id)&&!this.transact(a,'buy',id)) break;
      if(a.hp<a.max*.83){a.order=undefined;return;}
      h.retreat=false;
    }
    if(h.recall) return;
    if(a.hp<a.max*.27&&!this.shop(a)) h.retreat=true;
    if(h.retreat){
      if(!this.closest(a,10,b=>!!b.hero&&this.targetable(a,b))&&t-a.lastHitAt>2){
        this.command(a,{type:'recall'});return;
      }
      a.order={p:BASES[team]};return;
    }
    if(a.hp<a.max*.55&&h.talentCD[1]<=t) this.command(a,{type:'talent',slot:1,p:a.p});
    const hostileHero=this.closest(a,9,b=>!!b.hero&&this.targetable(a,b));
    const tower=this.closest(a,10,b=>b.kind==='tower'&&b.team!==team&&this.vulnerable(b));
    const allyWave=tower&&this.closest(tower,9,b=>b.team===team&&isMinion(b));
    if(tower&&!allyWave&&dist(tower.p,a.p)<9.4){
      const exit=toward(tower.p,a.p,11.3);
      a.order={p:this.walkable(exit)?exit:toward(a.p,BASES[team],6)};return;
    }
    const nearbyMinion=this.closest(a,7,b=>isMinion(b)&&this.targetable(a,b));
    const enemy=this.closest(a,8,b=>isStructure(b)&&this.targetable(a,b)&&(!tower||!!allyWave||b.kind!=='tower'));
    const jungle=a.id%2===1&&this.time>65?this.closest(a,8,b=>neutral(b)&&b.kind!=='camp'):undefined;
    const focus=hostileHero??nearbyMinion??enemy??jungle;
    if(focus){
      if(!isStructure(focus)){
        for(const slot of [3,0,2,1] as const){
          const s=h.def.kit[slot];
          if((slot===3&&!hostileHero)||s.shape==='dash'||(h.def.id==='brannoch'&&slot===1)) continue;
          if(dist(a.p,focus.p)<=Math.max(4,s.range)&&!this.startCast(a,slot,focus.p,focus.id)) break;
        }
      }
      a.order={p:focus.p,id:focus.id};
    } else {
      const path=LANES[a.lane],sequence=team===0?path:[...path].reverse();
      const blocking=this.actors.filter(b=>b.team===opposite(team)&&isStructure(b)&&b.hp>0&&b.lane===a.lane&&this.vulnerable(b))
        .sort((x,y)=>x.stage-y.stage)[0]??this.actors.find(b=>b.team===opposite(team)&&b.kind==='tower'&&b.stage===4&&b.hp>0&&this.vulnerable(b))??
        this.actors.find(b=>b.team===opposite(team)&&b.kind==='engine'&&this.vulnerable(b));
      let nearest=0;
      sequence.forEach((p,index)=>{if(dist(p,a.p)<dist(sequence[nearest],a.p)) nearest=index;});
      const next=sequence[Math.min(sequence.length-1,nearest+1)];
      if(blocking&&dist(a.p,blocking.p)<13){
        a.order={p:blocking.p,id:!tower||allyWave||blocking.kind!=='tower'?blocking.id:undefined};
      } else a.order={p:next,sweep:true};
    }
    if(h.wardReady<t&&t>30&&t%13<.4){
      const patch=BRUSH.find(p=>dist(p,a.p)<8);
      if(patch) this.command(a,{type:'ward',p:patch});
    }
  }
}
