import test from 'node:test';
import assert from 'node:assert/strict';
import {Opponent} from '../src/ai.ts';
import {dist2,FACTIONS} from '../src/data.ts';
import type {Faction,Role} from '../src/data.ts';
import {Simulation} from '../src/simulation.ts';
import {MAIN,NATURAL,path,terrainBlocked,WATCH} from '../src/world.ts';
import {macro,assault} from '../scripts/commander.mjs';

function tick(s:Simulation,n:number){
  for(let i=0;i<n;i++){
    s.step();
    s.drain();
  }
}
test('faction data validates positive integrity, integrity radius, duration, and references',()=>{
  for(const {units} of Object.values(FACTIONS)){
    assert.equal(Object.keys(units).length,13);
    for(const d of Object.values(units)){
      assert.ok(d.hp>0&&d.time>0&&d.radius>0&&d.sight>0&&d.ore>=0&&d.flux>=0);
      if(d.needs)assert.ok(units[d.needs]);
      for(const role of d.train??[])assert.ok(units[role].speed);
      if(d.damage)assert.ok(d.range&&d.period);
    }
  }
});
test('spawns six harvesters and a scout with fog-filtered opposing HQ',()=>{
  const s=new Simulation();
  for(const side of [0,1] as const){
    assert.equal(s.list(side,'worker').length,6);
    assert.equal(s.list(side,'scout').length,1);
    assert.equal(s.used(side),7);
    assert.equal(s.cap(side),15);
    assert.equal(s.visible[side].has(s.sides[1-side].root),false);
  }
});
test('workers actually travel, deplete seams, carry, and deposit Prism on both sides',()=>{
  const s=new Simulation();
  tick(s,20*25);
  assert.ok(s.sides[0].stats.ore>=200&&s.sides[1].stats.ore>=200);
  assert.ok(s.seeds.slice(0,5).some(n=>n.amount<n.initial));
  assert.ok(s.seeds.slice(15,20).some(n=>n.amount<n.initial));
});
test('Flux takes a vent extractor and a worker delivers it to the relay',()=>{
  const s=new Simulation(), w=s.list(0,'worker')[0],v=s.seeds[5];
  const gather={ids:[w.id],kind:'gather' as const,point:v,target:v.id};
  assert.equal(s.issue(0,gather).ok,false);
  assert.equal(s.issue(0,{ids:[w.id],kind:'build',role:'tap',point:v}).ok,true);
  tick(s,20*55);
  assert.ok(s.has(0,'tap'));
  assert.ok(s.sides[0].stats.flux>=24);
});
test('construction costs resources, has a foundation and refunds 75% on cancellation',()=>{
  const s=new Simulation(), worker=s.list(0,'worker')[0];
  const point={x:-30,z:21},before=s.sides[0].ore;
  const invalid=s.issue(0,{ids:[worker.id],kind:'build',role:'yard',point:MAIN[0]});
  assert.equal(invalid.ok,false);
  assert.equal(s.sides[0].ore,before);
  assert.ok(s.issue(0,{ids:[worker.id],kind:'build',role:'yard',point}).ok);
  const site=s.list(0,'yard')[0];
  assert.ok(site.ready>0&&s.hp[site.id]<s.def(site).hp*.2);
  assert.ok(s.issue(0,{ids:[site.id],kind:'cancel'}).ok);
  assert.equal(s.sides[0].ore,before-125+Math.floor(125*.75));
  assert.equal(s.entities.has(site.id),false);
});
test('queue pauses at supply cap and resumes at the same position after a node completes',()=>{
  const s=new Simulation(),yard=s.spawn(0,'yard',{x:-30,z:21})!;
  for(let i=0;i<8;i++)s.spawn(0,'line',{x:-32+i*1.5,z:25});
  assert.equal(s.used(0),s.cap(0));
  assert.ok(s.issue(0,{ids:[yard.id],kind:'train',role:'line'}).ok);
  const initial=yard.queue[0].left;
  tick(s,120);assert.equal(yard.queue[0].left,initial);
  s.spawn(0,'node',{x:-35,z:30});
  assert.ok(s.issue(0,{ids:[yard.id],kind:'rally',point:{x:-25,z:24}}).ok);
  tick(s,86);
  assert.equal(yard.queue.length,0);assert.equal(s.used(0),16);
  assert.equal(s.list(0,'line').at(-1)?.orders[0]?.kind,'advance');
});
test('advanced production requires tech and Combat systems completes once',()=>{
  const s=new Simulation(),yard=s.spawn(0,'yard',{x:-30,z:21})!;
  s.sides[0].flux=140;
  assert.equal(s.issue(0,{ids:[yard.id],kind:'train',role:'heavy'}).ok,false);
  const tech=s.spawn(0,'tech',{x:-30,z:14})!;
  assert.ok(s.issue(0,{ids:[yard.id],kind:'train',role:'heavy'}).ok);
  assert.ok(s.issue(0,{ids:[tech.id],kind:'upgrade'}).ok);
  tick(s,20*17);
  assert.equal(s.sides[0].stats.upgrade,1);assert.equal(s.list(0,'heavy').length,1);
  assert.equal(s.issue(0,{ids:[tech.id],kind:'upgrade'}).ok,false);
});
test('ownership, version, tick, visibility, replay sequence and bounds are validated',()=>{
  const s=new Simulation(),p={x:-29,z:25},scout=s.list(0,'scout')[0];
  assert.equal(s.issue(0,{ids:[s.list(1,'worker')[0].id],kind:'move',point:p}).ok,false);
  assert.equal(s.issue(0,{ids:[scout.id],kind:'attack',point:MAIN[1],target:s.sides[1].root}).ok,false);
  assert.equal(s.issue(0,{ids:[scout.id],kind:'move',point:{x:Infinity,z:0}}).ok,false);
  assert.ok(s.issue(0,{ids:[scout.id],kind:'move',point:p}).ok);
  assert.equal(s.receive(s.commands.at(-1)!).ok,false);
  const command={version:1 as const,side:0 as const,seq:200,tick:99,command:{ids:[scout.id],kind:'stop' as const}};
  assert.equal(s.receive(command).ok,false);
});
test('a scout crosses the ravine and a queued waypoint finishes after the first',()=>{
  const s=new Simulation('chorus'),scout=s.list(0,'scout')[0];
  assert.ok(s.issue(0,{ids:[scout.id],kind:'move',point:{x:-10,z:10}}).ok);
  assert.ok(s.issue(0,{ids:[scout.id],kind:'move',point:{x:10,z:10},append:true}).ok);
  assert.equal(scout.orders.length,2);
  tick(s,250);
  assert.equal(scout.orders.length,0);
  assert.ok(dist2(s.point(scout.id),{x:10,z:10})<1);
});
test('navigation routes ground units through a valid crossing',()=>{
  const a={x:-12,z:12},b={x:12,z:12},route=path(a,b,[]);
  assert.ok(route.length>1);
  assert.deepEqual(route.at(-1),b);
  let p=a;
  for(const q of route){
    for(let i=0;i<=20;i++){
      const t=i/20;
      assert.equal(terrainBlocked({x:p.x+(q.x-p.x)*t,z:p.z+(q.z-p.z)*t}),false);
    }
    p=q;
  }
});
test('Watch Pylon takes 60 uncontested ticks and grants vision',()=>{
  const s=new Simulation(),w=WATCH[0];
  const scout=s.spawn(0,'scout',w)!;
  tick(s,59);assert.equal(s.pylons[0].owner,null);
  tick(s,1);assert.equal(s.pylons[0].owner,0);
  s.remove(scout,false);s.refreshVisibility();
  assert.ok(s.seesPoint(0,w));
});
test('mobile contacts disappear when a scout leaves but structures remain in memory',()=>{
  const s=new Simulation(),p={x:29,z:-23},scout=s.spawn(0,'scout',p)!;
  s.refreshVisibility();
  assert.ok(s.isVisible(0,s.sides[1].root));
  const enemy=s.list(1,'scout')[0];
  assert.ok(s.isVisible(0,enemy.id));
  s.remove(scout,false);s.refreshVisibility();
  assert.equal(s.isVisible(0,enemy.id),false);
  assert.equal(s.isVisible(0,s.sides[1].root),false);
  assert.ok(s.memory[0].has(s.sides[1].root));
});
test('faction combat stances cost Flux, Helix unbraces and Chorus surge expires',()=>{
  for(const faction of ['helix','chorus'] as Faction[]){
    const s=new Simulation(faction),e=s.spawn(0,'line',{x:-30,z:21})!;
    assert.ok(s.issue(0,{ids:[e.id],kind:'ability'}).ok);
    assert.equal(s.sides[0].flux,12);
    assert.equal(e.brace,faction==='helix');assert.ok(e.buff>s.tick);
    if(e.brace){assert.ok(s.issue(0,{ids:[e.id],kind:'ability'}).ok);assert.equal(e.brace,false)}
    else {tick(s,111);assert.ok(e.buff<s.tick)}
  }
});
test('rotated spawns have equal approach lengths and nearby resource reserves',()=>{
  const distance=(p:typeof MAIN[0],q:typeof MAIN[0])=>Math.sqrt(dist2(p,q));
  const s=new Simulation();
  assert.equal(distance(MAIN[0],NATURAL[0]),distance(MAIN[1],NATURAL[1]));
  for(const kind of ['ore','flux']){
    const amounts=MAIN.map(p=>s.seeds.filter(n=>n.kind===kind&&distance(p,n)<17).reduce((a,n)=>a+n.initial,0));
    assert.equal(amounts[0],amounts[1]);
  }
});
test('scripted macro and combined arms can win against Easy for both factions',()=>{
  for(const faction of ['helix','chorus'] as Faction[]){
    const s=new Simulation(faction,'Easy'),ai=new Opponent(s);
    while(s.tick<20*60*11&&s.winner===null){
      const t=s.tick;
      if(t%40===0)macro(s);
      if(t===1500)assault(s,{x:-10,z:23});
      if(t===1940)assault(s,{x:12,z:25});
      if(t>=2200&&t%260===0)assault(s,{x:39,z:-23});
      ai.step();tick(s,1);
    }
    assert.equal(s.winner,0,faction);
    assert.ok(s.sides[0].stats.ore>500&&s.sides[0].stats.flux>60,faction);
    assert.ok(s.sides[0].stats.expansion>0&&s.sides[0].stats.upgrade===1,faction);
    assert.ok(s.sides[1].stats.created>3,'Opponent developed an economy and army');
  }
});
test('recorded envelopes replay at matching hashes across uneven frame batches',()=>{
  const original=new Simulation('helix','Normal'), ai=new Opponent(original), marks=new Map<number,string>();
  for(let i=0;i<1100;i++){
    if(original.tick%40===0)macro(original);
    ai.step();tick(original,1);
    if(original.tick%100===0)marks.set(original.tick,original.hash());
  }
  const replay=new Simulation('helix','Normal');let index=0,frame=0;
  while(replay.tick<original.tick){
    const batch=[1,2,0,4,1,5][frame++%6];
    for(let i=0;i<batch&&replay.tick<original.tick;i++){
      while(original.commands[index]?.tick===replay.tick)assert.ok(replay.receive(original.commands[index++]).ok);
      tick(replay,1);
      if(marks.has(replay.tick))assert.equal(replay.hash(),marks.get(replay.tick));
    }
  }
});

test('Normal AI researches and fields a force under the same economy rules',()=>{
  const s=new Simulation('helix','Normal'), ai=new Opponent(s);
  while(s.tick<2400&&s.winner===null){ai.step();tick(s,1)}
  assert.ok(s.sides[1].stats.ore>1500);
  assert.ok(s.has(1,'yard')&&s.has(1,'tap')&&s.has(1,'tech')&&s.has(1,'node'));
  assert.ok(s.list(1).filter(e=>s.def(e).speed&&e.role!=='worker').length>=8);
  assert.ok(s.sides[1].ore<=265+s.sides[1].stats.ore);
  assert.ok(s.sides[1].flux<=20+s.sides[1].stats.flux);
});

test('a forty-unit formation accepts attack-move across the lower bridge',()=>{
  const s=new Simulation();
  const ids=Array.from({length:40},(_,i)=>s.spawn(0,'line',{x:-22+(i%8)*1.6,z:21+Math.floor(i/8)*1.6})!.id);
  assert.ok(s.issue(0,{ids,kind:'advance',point:{x:13,z:25}}).ok);
  tick(s,460);
  assert.ok(ids.filter(id=>s.x[id]>5).length>=30);
});