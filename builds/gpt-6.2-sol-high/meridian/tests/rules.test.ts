import test from 'node:test';
import assert from 'node:assert/strict';
import {Alert} from '../src/alert.ts';
import {blocked,distance,lineClear,manifest,market,repair,route,safehouse,start} from '../src/district.ts';
import {advance,initialProgress} from '../src/missions.ts';
import {Game,neutral} from '../src/simulation.ts';
import {loadSave,writeSave} from '../src/save.ts';

const simulate=(game:Game,seconds:number,patch:Partial<typeof neutral>={})=>{
  for(let i=0;i<Math.ceil(seconds*60);i++)game.step(1/60,{...neutral,...patch});
};
const move=(game:Game,x:number,z:number)=>Object.assign(game.player,{x,z});
const memory=()=>{
  const data=new Map<string,string>();
  return {getItem:(k:string)=>data.get(k)??null,setItem:(k:string,v:string)=>{data.set(k,v);}};
};

test('the graph rejects skipped stages and pays each completion once',()=>{
  const p=initialProgress();
  assert.equal(advance(p,'delivered'),false);
  for(const event of ['mounted','arrived','delivered','accepted','collected','escaped','returned'] as const)assert.equal(advance(p,event),true);
  assert.equal(advance(p,'returned'),false);
  assert.deepEqual(p,{stage:'free',cash:500,trust:3,runs:0});
});

test('first delivery is reachable on the starter bike using control inputs',()=>{
  const g=new Game();
  assert.deepEqual(g.prompt,['E','Mount Kestrel 80']);
  g.interact();
  assert.equal(g.progress.stage,'ride');
  g.vehicles=g.vehicles.filter(v=>v===g.driving);
  g.people=[];
  simulate(g,2.65,{w:true});
  simulate(g,1,{brake:true});
  assert.ok(distance(g.player,market)<7);
  g.exit();
  assert.equal(g.driving,null);
  g.interact();
  assert.equal(g.progress.stage,'offer');
  assert.equal(g.progress.cash,160);
  assert.equal(g.saveNeeded,true);
  assert.equal(g.alert.tier,0);
});

test('a car brakes, reverses and banks with bounded speed',()=>{
  const g=new Game();
  move(g,24,-100);g.people=[];
  g.interact();
  g.vehicles=g.vehicles.filter(v=>v===g.driving);
  const v=g.driving!;
  simulate(g,1,{w:true});
  assert.ok(v.speed>5);
  simulate(g,.8,{brake:true});
  assert.ok(Math.abs(v.speed)<.15);
  simulate(g,1,{s:true,d:true});
  assert.ok(v.speed<0&&v.speed>=-7);
  assert.ok(v.yaw<Math.PI/2);
});

test('world scale anchors stay walkable and road routing spans obstruction',()=>{
  for(const p of [start,market,manifest,repair,safehouse])assert.equal(blocked(p.x,p.z,.39),false,JSON.stringify(p));
  assert.equal(lineClear({x:0,z:-108},{x:0,z:108}),true);
  const a={x:-70,z:-86},b={x:-2,z:-86};
  assert.equal(lineClear(a,b),false);
  const path=route(a,b);
  assert.deepEqual(path.at(-1),b);
  assert.ok(path.every((p,i)=>lineClear(i?path[i-1]:a,p)));
});

test('a sealed checkpoint restores a valid copy and rolls back active pursuit',()=>{
  const store=memory();
  const p={...initialProgress(),stage:'evade' as const,cash:160,trust:1};
  assert.ok(writeSave(store,p));
  const loaded=loadSave(store)!;
  assert.deepEqual(loaded.progress,p);
  const g=new Game(loaded.progress);
  assert.equal(g.progress.stage,'collect');
  assert.equal(g.progress.cash,160);
  assert.equal(g.alert.tier,0);
});

test('a damaged save recovers the prior valid generation',()=>{
  const store=memory();
  const p=initialProgress();
  assert.ok(writeSave(store,p));
  assert.ok(writeSave(store,{...p,cash:160}));
  store.setItem('meridian.run.v1','{"v":');
  assert.deepEqual(loadSave(store)?.progress,p);
});

test('witness evidence is delayed and unwitnessed incidents are ignored',()=>{
  const a=new Alert();
  a.report('theft',start,'none');
  a.step(5,start,[]);
  assert.equal(a.tier,0);
  a.report('theft',start,'witness');
  a.step(1,start,[]);
  assert.equal(a.phase,'Witness reporting');
  a.step(1.5,start,[]);
  assert.equal(a.tier,2);
});

test('seen suspects cannot cool down and losing sight de-escalates pursuit',()=>{
  const a=new Alert(),here={x:0,z:-108};
  a.report('trespass',here,'camera');
  for(let i=0;i<50;i++)a.step(.1,here,[{x:0,z:-119}]);
  assert.equal(a.phase,'Pursuit');
  const hiding={x:-70,z:36};
  for(let i=0;i<30;i++)a.step(.1,hiding,[]);
  assert.equal(a.phase,'Search');
  for(let i=0;i<60;i++)a.step(.1,hiding,[]);
  assert.equal(a.tier,0);
  assert.equal(a.phase,'Clear');
});

test('Lost Manifest dispatches road patrol, clears and awards evidence delivery',()=>{
  const g=new Game({stage:'collect',cash:160,trust:1,runs:0});
  move(g,manifest.x,manifest.z);g.interact();
  simulate(g,.25);
  assert.equal(g.progress.stage,'evade');
  assert.equal(g.alert.tier,2);
  assert.ok(g.police.length>0);
  assert.ok(g.police.every(v=>distance(v,g.player)>38));
  move(g,-143,-106);
  simulate(g,14);
  assert.equal(g.progress.stage,'return');
  move(g,safehouse.x,safehouse.z);g.interact();
  assert.deepEqual(g.progress,{stage:'free',cash:500,trust:3,runs:0});
});

test('courier deliveries rotate handoffs and spend earned cash at the shop',()=>{
  const g=new Game({stage:'free',cash:500,trust:3,runs:0});
  move(g,market.x,market.z);g.interact();
  const p=g.goal;move(g,p.x,p.z);g.interact();
  assert.equal(g.progress.cash,590);
  move(g,market.x,market.z);g.interact();
  assert.ok(distance(g.goal,p)>20);
  g.player.health=50;
  move(g,repair.x,repair.z);g.interact();
  assert.equal(g.player.health,100);
  assert.equal(g.progress.cash,545);
});

test('pulse cells honor cadence and draw finite reserve on recharge',()=>{
  const g=new Game();
  g.fire(0);g.fire(0);
  assert.equal(g.player.charges,4);
  g.recharge();simulate(g,1.1);
  assert.equal(g.player.charges,5);
  assert.equal(g.player.reserve,14);
});


