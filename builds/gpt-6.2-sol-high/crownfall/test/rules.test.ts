import assert from 'node:assert/strict';
import { test } from 'node:test';
import { BRUSH, HEROES, dist, v } from '../src/content.ts';
import type { Slot } from '../src/content.ts';
import { Match, TICK } from '../src/sim.ts';

const ticks=(m:Match,seconds:number)=>{for(let i=0;i<Math.ceil(seconds/TICK);i++)m.tick();};
const sandbox=()=>{
  const m=new Match();
  m.actors=[m.player];m.waveAt=Infinity;
  return m;
};

test('draft fields unique allied heroes for every selection',()=>{
  for(const hero of HEROES){
    const m=new Match(hero.id);
    const roster=m.actors.filter(a=>a.hero&&a.team===0).map(a=>a.hero!.def.id);
    assert.equal(m.player.hero!.def,hero);
    assert.equal(new Set(roster).size,3);
  }
});
test('movement changes authoritative position and cannot leave the island',()=>{
  const m=sandbox(), a=m.player,start={...a.p};
  assert.match(m.command(a,{type:'move',p:v(-300,-400)}),/island/);
  assert.equal(m.command(a,{type:'move',p:v(-38,7)}),'');
  ticks(m,1);
  assert.ok(dist(a.p,start)>5);
  assert.ok(m.walkable(a.p));
});
test('rank and resource checks precede cast and cooldown consumption',()=>{
  const m=sandbox(), a=m.player,h=a.hero!,goal=v(-42,4);
  assert.match(m.command(a,{type:'cast',slot:0,p:goal}),/Rank/);
  assert.match(m.command(a,{type:'rank',slot:3}),/level 6/);
  assert.equal(m.command(a,{type:'rank',slot:0}),'');
  h.mana=5;
  assert.match(m.command(a,{type:'cast',slot:0,p:goal}),/aether/);
  h.mana=100;
  assert.equal(m.command(a,{type:'cast',slot:0,p:goal}),'');
  assert.equal(h.mana,78);
  assert.match(m.command(a,{type:'cast',slot:0,p:goal}),/recharging/);
});
test('every hero can execute each of the four ranked actions',()=>{
  for(const def of HEROES) for(const slot of [0,1,2,3] as Slot[]){
    const m=new Match(def.id), a=m.player,h=a.hero!;
    m.actors=[a];
    const target=m.spawnHero('brannoch',1,1,false);
    a.p=v(-6,23);target.p=v(-2,23);
    m.waveAt=Infinity;
    h.ranks[slot]=1;
    assert.equal(m.command(a,{type:'cast',slot,p:target.p,target:target.id}),'',def.name+' '+slot);
    assert.ok(m.casts.length>0);
    ticks(m,2);
    assert.equal(m.casts.length,0);
    assert.ok(m.effects.every(e=>Number.isFinite(e.p.x)&&Number.isFinite(e.p.z)));
    assert.ok(h.cd[slot]>0);
  }
});
test('ability cast is telegraphed before damage resolves',()=>{
  const m=sandbox(), a=m.player;
  a.p=v(-12,23);
  const b=m.add('guard',1,v(-5,23),320,.53,1,0);
  m.command(a,{type:'rank',slot:0});
  assert.equal(m.command(a,{type:'cast',slot:0,p:b.p}),'');
  m.tick();
  assert.equal(b.hp,320);
  ticks(m,.2);
  assert.ok(b.hp<320);
});
test('last hit pays gold to the killer and nearby allies gain shared XP',()=>{
  const m=sandbox(),a=m.player,b=m.spawnHero('oru',0,1,false);
  const unit=m.add('guard',1,v(-41,5),20,.53,1,0);
  m.damage(a,unit,150);
  assert.equal(a.hero!.gold,424);
  assert.equal(b.hero!.gold,400);
  assert.equal(a.hero!.cs,1);
  assert.ok(a.hero!.xp>0&&b.hero!.xp===a.hero!.xp);
});
test('shield absorbs damage before health',()=>{
  const m=sandbox(),a=m.player,b=m.spawnHero('oru',1,1,false);
  const hp=a.hp;
  m.shield(a,200,3);
  m.damage(b,a,120);
  assert.ok(a.shield<200);
  assert.equal(a.hp,hp);
});
test('fountain validates purchases, undo and sale refunds',()=>{
  const m=sandbox(),a=m.player,h=a.hero!,start=a.hp;
  assert.equal(m.command(a,{type:'buy',id:'plate'}),'');
  assert.equal(h.gold,20);
  assert.equal(a.hp,start+220);
  assert.equal(m.command(a,{type:'undo',id:'plate'}),'');
  assert.equal(a.max,start);
  assert.equal(h.gold,400);
  assert.equal(m.command(a,{type:'buy',id:'plate'}),'');
  assert.equal(m.command(a,{type:'sell',id:'plate'}),'');
  assert.equal(h.gold,267);
  a.p=v(0,24);
  assert.match(m.command(a,{type:'buy',id:'river'}),/fountain/);
});
test('recall cancels on champion damage and succeeds on uninterrupted channel',()=>{
  const m=sandbox(),a=m.player;
  const b=m.spawnHero('oru',1,1,false);
  a.p=v(-8,22);const start={...a.p};
  assert.equal(m.command(a,{type:'recall'}),'');
  m.damage(b,a,30);
  ticks(m,4.2);
  assert.deepEqual(a.p,start);
  assert.equal(m.command(a,{type:'recall'}),'');
  ticks(m,4.2);
  assert.deepEqual(a.p,a.home);
});
test('brush hides hostile heroes and ward restores vision',()=>{
  const m=sandbox(),a=m.player,p=BRUSH[0];
  a.p=v(p.x-6,p.z);
  const enemy=m.spawnHero('oru',1,1,false);enemy.p={...p};
  assert.equal(m.visible(enemy,0),false);
  assert.equal(m.command(a,{type:'ward',p}), '');
  assert.equal(m.visible(enemy,0),true);
  assert.match(m.command(a,{type:'ward',p}),/recharging/);
  ticks(m,71);
  assert.equal(m.visible(enemy,0),false);
});
test('tower prefers minions, then prioritizes a hero aggressor and ramps',()=>{
  const m=sandbox(),a=m.player,h=m.spawnHero('oru',1,1,false);
  const tower=m.add('tower',1,v(0,23),1000,1.4,1,0);
  const minion=m.add('guard',0,v(-3,23),500,.53,1,0);
  a.p=v(-4,23);h.p=v(0,24);
  m.tower(tower);
  assert.equal(tower.attack?.target,minion.id);
  m.damage(a,h,40);
  tower.attack=undefined;tower.next=0;
  m.tower(tower);
  assert.equal(tower.attack?.target,a.id);
  const first=tower.attack!.power;
  tower.attack=undefined;tower.next=0;
  m.tower(tower);
  assert.ok(tower.attack!.power>first);
});
test('backdoor protection lifts when the attacking army arrives',()=>{
  const m=sandbox(),a=m.player;
  const tower=m.add('tower',1,v(0,23),1000,1.45,1,0);
  assert.ok(Math.abs(m.damage(a,tower,100)-29)<1e-9);
  m.add('guard',0,v(-4,23),100,.5,1,0);
  assert.equal(m.damage(a,tower,100),100);
});
test('Catalysts and Colossus spawn on schedule and award different buffs',()=>{
  const m=new Match(),a=m.player;
  const col=m.actors.find(x=>x.kind==='colossus')!;
  const [gale,siege]=m.actors.filter(x=>x.kind==='catalyst');
  assert.equal(col.hp,0);assert.equal(gale.hp,0);
  m.time=58;m.tick();assert.ok(gale.hp>0&&siege.hp>0);
  m.damage(a,gale,5000);m.damage(a,siege,5000);
  assert.ok(m.swift[0]>m.time&&m.raid[0]>m.time);
  m.time=108;m.tick();assert.ok(col.hp>0);
  m.damage(a,col,5000);
  assert.ok(m.aether[0]>m.time);
  assert.ok(col.deadUntil>m.time);
});
test('siege gates control Seal, Vanguards, Core Towers and a single result',()=>{
  const m=new Match(),a=m.player;
  const seal=m.actors.find(x=>x.team===1&&x.kind==='seal'&&x.lane===1)!;
  const guard=m.actors.find(x=>x.team===1&&x.kind==='tower'&&x.stage===2&&x.lane===1)!;
  const cores=m.actors.filter(x=>x.team===1&&x.kind==='tower'&&x.stage===4);
  const engine=m.actors.find(x=>x.team===1&&x.kind==='engine')!;
  assert.equal(m.damage(a,seal,9999),0);
  assert.equal(m.damage(a,cores[0],9999),0);
  m.damage(a,guard,9999);m.damage(a,seal,9999);
  m.spawnWave();
  assert.ok(m.actors.some(x=>x.kind==='vanguard'&&x.team===0&&x.lane===1));
  m.damage(a,cores[0],9999);
  assert.equal(m.damage(a,engine,9999),0);
  m.damage(a,cores[1],9999);m.damage(a,engine,9999);
  const size=m.timeline.length, time=m.time;
  assert.equal(m.winner,0);
  m.tick();m.damage(a,engine,9999);
  assert.equal(m.timeline.length,size);
  assert.equal(m.time,time);
});
test('a complete 3v3 bot match reaches engine destruction with normal rules',()=>{
  const m=new Match('suri');
  m.player.hero!.bot=true;
  for(let i=0;i<30*540&&m.winner===null;i++) m.tick();
  assert.notEqual(m.winner,null);
  assert.match(m.timeline.at(-1)!.text,/Crown Engine destroyed/);
  assert.ok(m.kills[0]+m.kills[1]>0);
  assert.ok(m.actors.filter(a=>a.hero).every(a=>a.hero!.level>1&&a.hero!.items.length>0));
});

