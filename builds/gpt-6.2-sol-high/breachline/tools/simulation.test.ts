import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { blocks, spawns, weapons } from '../src/content.ts';
import { direction, findPath, lineClear, obstruction, wallRay } from '../src/geometry.ts';
import { idle, Match, STEP, matchXp, levelOf } from '../src/simulation.ts';

const create=()=>new Match({difficulty:'Operator',target:75,seconds:480});
function setup() {
  const m=create();
  m.phase='live';m.deadline=480;
  for(const a of m.players.slice(1)) {a.hp=0;a.respawn=999;}
  return m;
}
const advance=(m:Match,seconds:number,input=idle())=>{
  for(let i=0;i<Math.ceil(seconds/STEP);i++) {m.tick(input);m.events.length=0;}
};
function place(m:Match,x:number,z:number,enemyZ:number) {
  const a=m.player,e=m.players[6];
  a.pos={x,y:0,z};a.origin={...a.pos};a.yaw=0;
  e.pos={x,y:0,z:enemyZ};e.origin={...e.pos};e.hp=100;
  e.mind!.thinkAt=999;e.mind!.repath=999;
  e.mind!.path=[e.pos];
  return {a,e};
}

describe('practice match',()=>{
  it('fills 6 seats on each team and completes a short match with active bots',()=>{
    const game=new Match({target:12,seconds:180,difficulty:'Operator'},0,6729);
    advance(game,4.1);
    assert.equal(game.phase,'live');
    assert.equal((game.players.filter(a=>a.team===0)).length,6);
    assert.equal((game.players.filter(a=>a.team===1)).length,6);
    for(let i=0;i<60 && game.phase!=='results' as string;i++) advance(game,5);
    assert.equal(game.phase,'results');
    assert.notEqual(game.winner,null);
    assert.ok((game.score[0]+game.score[1]) > (5));
    assert.equal(game.players.reduce((s,a)=>s+a.deaths,0),game.score[0]+game.score[1]);
  });
  it('prevents friendly fire and converts assists without adding a second point',()=>{
    const m=setup(), [p,a]=m.players,e=m.players[6]; e.hp=100;a.hp=100;
    m.damage(p,a,90,'Test'); assert.equal(a.hp,100);
    m.damage(p,e,30,'Test');m.damage(a,e,100,'Test');
    assert.deepEqual(m.score,[1,0]); assert.equal(p.assists,1);assert.equal(p.streak,.5);
  });
  it('resolves a lead at timeout and starts overtime for ties',()=>{
    const m=setup();
    m.score[0]=4;m.score[1]=4;m.deadline=STEP;
    m.tick();assert.equal(m.phase,'overtime');assert.ok(Math.abs((m.remaining)-(60)) < .006);
    for(let i=0;i<5;i++) {m.players[6].hp=100; m.damage(m.player,m.players[6],100,'Test');}
    assert.equal(m.winner,0);assert.equal(m.phase,'results');
    const lead=setup(); lead.score[1]=8;lead.deadline=STEP;lead.tick();assert.equal(lead.winner,1);
  });
  it('awards each Momentum tier once and excludes support eliminations',()=>{
    const m=setup(), p=m.player, e=m.players[6];
    for(let i=0;i<8;i++){e.hp=100;m.damage(p,e,100,'Test');}
    assert.deepEqual(m.available,[true,true,true]);assert.equal(p.best,8);
    m.support=0;m.tick({...idle(),support:true});
    assert.deepEqual(m.available,[false,true,true]);assert.ok((e.revealed) > (m.time));
    e.hp=100;m.damage(p,e,100,'Pulse Array',false,true);assert.equal(p.streak,8);
    e.hp=100;m.damage(e,p,100,'Test');
    assert.deepEqual(m.available,[false,false,false]);assert.equal(p.streak,0);
  });
  it('respawns in three seconds with queued kit, protection and new equipment',()=>{
    const m=setup(), p=m.player, e=m.players[6];
    e.hp=100;e.mind!.thinkAt=999;e.mind!.repath=999;e.mind!.path=[e.pos];
    p.frag=false;m.nextKit=2;m.damage(e,p,100,'Test');
    advance(m,2.9);assert.equal(p.hp,0);assert.equal(p.damage.at(-1)?.source,6);
    advance(m,.15);assert.equal(p.hp,100);assert.equal(p.guns[0].id,2);assert.equal(p.frag,true);
    m.damage(e,p,100,'Test');assert.equal(p.hp,100);
    m.tick({...idle(),fire:true,press:true});assert.equal(p.protectedUntil,0);
  });
  it('prioritizes a sheltered respawn when direct sight is unsafe',()=>{
    const m=setup(), e=m.players[6];e.hp=100;e.pos={x:0,y:0,z:-22};
    const candidate=m.chooseSpawn(m.player);
    const unsafe=(s:{x:number;z:number})=>Math.hypot(s.x-e.pos.x,s.z-e.pos.z)<36&&lineClear({...e.pos,y:1.68},{...s,y:1.55});
    assert.equal(spawns[0].some(unsafe),true);assert.equal(unsafe(candidate),false);
  });
  it('checks spawn safety over 10,000 seeded enemy positions',()=>{
    const m=setup(), e=m.players[6];e.hp=100;
    let compared=0;
    for(let i=0;i<10000;i++) {
      e.pos={x:m.random()*82-41,y:0,z:m.random()*72-36};
      if(obstruction(e.pos.x,0,e.pos.z,1.74)) continue;
      const unsafe=(s:{x:number;z:number})=>Math.hypot(s.x-e.pos.x,s.z-e.pos.z)<36&&lineClear({...e.pos,y:1.68},{...s,y:1.55});
      const candidates=spawns[0].map(unsafe);
      if(candidates.every(Boolean)||!candidates.some(Boolean)) continue;
      if(unsafe(m.chooseSpawn(m.player))) throw new Error('Exposed spawn chosen while sheltered alternatives were available.');
      compared++;
    }
    assert.ok((compared) > (1000));
  });
  it('delays regeneration and calculates bounded local progression',()=>{
    const m=setup(), p=m.player, e=m.players[6];e.hp=100;m.damage(e,p,60,'Test');e.hp=0;
    advance(m,4.9);assert.equal(p.hp,40);
    advance(m,1.1);assert.ok(Math.abs((p.hp)-(62)) < .51);
    assert.equal(matchXp(p,true),250);assert.equal(levelOf(0),1);assert.equal(levelOf(18000),30);
  });
});
describe('movement and combat',()=>{
  it('walks, jumps and lands, and sprints faster than walking',()=>{
    const walk=setup(),run=setup();
    advance(walk,1,{...idle(),forward:1});advance(run,1,{...idle(),forward:1,sprint:true});
    assert.ok((run.player.pos.z) > (walk.player.pos.z+1));
    walk.tick({...idle(),jump:true});advance(walk,.27);
    assert.ok((walk.player.pos.y) > (.7));
    advance(walk,.7);assert.equal(walk.player.pos.y,0);
  });
  it('collides with low cover and mantles when approached',()=>{
    const m=setup();m.player.pos={x:0,y:0,z:-22};
    advance(m,.55,{...idle(),forward:1});
    assert.ok((m.player.pos.z) < (-20.5));
    m.tick({...idle(),jump:true});advance(m,.34);
    assert.ok(Math.abs((m.player.pos.y)-(1.08)) < .006);
  });
  it('occludes routes and finds a connected flank path',()=>{
    assert.equal(lineClear({x:-21,y:1.4,z:-20},{x:-21,y:1.4,z:10}),false);
    assert.ok(Math.abs((wallRay({x:0,y:1,z:-23},direction(0,0),80))-(2.8)) < .006);
    const path=findPath({x:-26,y:0,z:-33},{x:27,y:0,z:33});
    assert.ok((path.length) > (15));
    for(const p of path) assert.equal(obstruction(p.x,0,p.z,1.74),undefined);
    assert.equal(blocks.every(b=>b.w>0&&b.d>0&&b.h>0),true);
  });
  it('fires a hit, respects cadence, and blocks shots behind cover',()=>{
    const m=setup();const {a,e}=place(m,4,-16,-5);
    m.tick({...idle(),fire:true,press:true,aim:true,pitch:-.039});
    assert.equal(a.guns[0].ammo,29);assert.ok((e.hp) < (100));
    m.tick({...idle(),fire:true});assert.equal(a.guns[0].ammo,29);
    const n=setup(), placed=place(n,0,-23,-17);
    n.tick({...idle(),fire:true,press:true,pitch:-.17});
    assert.equal(placed.e.hp,100);
  });
  it('loads a fresh magazine at the insert stage and retains it on swap',()=>{
    const m=setup(), g=m.player.guns[0];g.ammo=5;
    m.tick({...idle(),reload:true});
    advance(m,1); assert.equal(g.ammo,5);
    advance(m,.25);assert.equal(g.ammo,weapons[0].mag);assert.equal(g.reserve,95);
    m.tick({...idle(),slot:1});assert.equal(g.reloadEnd,0);assert.equal(g.ammo,30);
  });
  it('does not repeat semi-auto shots from a held trigger',()=>{
    const m=setup();m.player.slot=1;
    m.tick({...idle(),fire:true,press:true});
    advance(m,.6,{...idle(),fire:true});assert.equal(m.player.guns[1].ammo,11);
  });
  it('consumes equipment once and deploys a temporary signal field',()=>{
    const m=setup();
    m.tick({...idle(),probe:true});
    assert.equal(m.player.probe,false);assert.equal((m.charges).length,1);
    advance(m,1.24);
    assert.equal((m.charges).length,0);assert.equal(m.fields[0].type,'probe');
    advance(m,6.1);assert.equal((m.fields).length,0);
  });
  it('requires line of sight before a bot fires at a target',()=>{
    const m=setup(), a=m.player,e=m.players[6];
    a.pos={x:-21,y:0,z:-19};e.pos={x:-21,y:0,z:-2};e.hp=100;e.mind!.aimYaw=Math.PI;
    e.mind!.repath=999;e.mind!.path=[e.pos];
    advance(m,1);assert.equal(e.shots,0);
  });
});

