import {test} from "node:test"
import assert from "node:assert/strict"
import {Match,move,Actor,obscured} from "../src/sim"
import {idle,step,gun} from "../src/content"
import {free,sites,clear,siteAt,dist,trace,walls,route} from "../src/map"
function frozen(){
 const m=new Match()
 m.bot=()=>idle()
 m.start()
 return m
}
function advance(m:Match,t:number,use=false){for(let k=0;k<Math.round(t/step);k++)m.tick({...idle(),use})}
function arm(m:Match,n=0){
 Object.assign(m.me,{x:sites[n].x,z:sites[n].z})
 advance(m,3.21,true)
 assert.equal(m.phase,"armed")
 assert.equal(m.vault,n)
}
test("starting economies and refund restore the entire previous loadout",()=>{
 const m=new Match(),p=m.me
 assert.equal(new Match(true).me.cash,800)
 assert.equal(p.cash,1150);m.refund();assert.equal(p.cash,3800);assert.equal(p.slot,1)
 assert.ok(m.buy(p,4));assert.ok(m.buy(p,5))
 assert.equal(p.cash,50);assert.equal(p.bag.armor,100)
 m.refund();assert.equal(p.bag.armor,0);assert.equal(p.cash,700)
 m.refund();assert.equal(p.cash,3800);assert.equal(p.bag.slots[0].id,0)
})
test("invalid, duplicate, unaffordable and live purchases rejected",()=>{
 const m=new Match()
 for(const n of [0,-1,99,NaN,1.5,2,4,7])assert.equal(m.buy(m.me,n),false)
 assert.ok(m.buy(m.me,8));assert.equal(m.buy(m.me,8),false)
 m.start();assert.equal(m.buy(m.me,5),false);m.refund();assert.equal(m.me.cash,850)
})
test("gear on the ground preserves rounds remaining",()=>{
 const m=frozen();m.fire(m.me);m.drop(m.me)
 assert.equal(m.me.slot,1);assert.equal(m.drops.length,1)
 m.pickup(m.me);assert.equal(m.me.weapon.ammo,29);assert.equal(m.drops.length,0)
})
test("loss steps, cap, survival carry and side reset",()=>{
 const m=new Match(true);m.me.bag.slots[0]=gun(4);m.me.cash=9000
 m.start();m.end(1,"Intruders eliminated");assert.equal(m.me.cash,10900)
 advance(m,4);assert.equal(m.me.bag.slots[0].id,4)
 m.start();m.end(1,"Intruders eliminated");assert.equal(m.me.cash,12000)
 assert.equal(m.loss[0],2);m.round=9;m.reset()
 assert.equal(m.me.cash,800);assert.equal(m.me.slot,1);assert.equal(m.attack,1);assert.equal(m.loss[0],0)
})
test("illegal zone, interruption, time to arm, personal and team credit",()=>{
 const m=frozen();advance(m,4,true);assert.equal(m.me.interact,0)
 Object.assign(m.me,{x:16,z:-6})
 advance(m,3,true);advance(m,.1);advance(m,3,true);assert.equal(m.phase,"live")
 advance(m,.22,true);assert.equal(m.vault,1);assert.equal(m.me.cash,1450)
 m.end(1,"Cipher disarmed");assert.equal(m.me.cash,3950)
})
for(const kit of [false,true])test("disarm resets on release, kit "+kit,()=>{
 const m=frozen();arm(m,+kit)
 const d=m.players[6];Object.assign(d,m.spike);d.bag.kit=kit
 let held=true;m.bot=p=>({...idle(),use:p===d&&held})
 advance(m,2);held=false;advance(m,.1);held=true
 advance(m,kit?4.95:7.95);assert.equal(m.phase,"armed")
 advance(m,.1);assert.equal(m.reason,"Cipher disarmed");assert.equal(m.winner,1)
})
test("dropped Cipher can be recovered and planted by another attacker",()=>{
 const m=frozen();m.damage(m.players[5],m.me,180);assert.equal(m.carrier,-1)
 Object.assign(m.players[2],m.spike);advance(m,.1);assert.equal(m.carrier,2)
 Object.assign(m.players[2],{x:sites[0].x,z:sites[0].z});m.bot=p=>({...idle(),use:p.id===2});advance(m,3.22)
 assert.equal(m.vault,0)
})
test("voluntary handoff gives the squad a pickup window",()=>{
 const m=frozen();m.drop(m.me,true);advance(m,.2)
 assert.equal(m.carrier,-1)
 Object.assign(m.players[3],m.spike);advance(m,.2)
 assert.equal(m.carrier,3)
})
test("armed round continues with no attackers, expires exactly once",()=>{
 const m=frozen();arm(m)
 m.alive(0).forEach(a=>a.hp=0);advance(m,34.9);assert.equal(m.phase,"armed")
 advance(m,.2);assert.equal(m.reason,"Cipher breached");assert.equal(m.score[0],1)
 m.end(1,"test");assert.equal(m.winner,0)
})
test("no defenders immediately secures armed site",()=>{
 const m=frozen();arm(m);m.alive(1).forEach(a=>a.hp=0);advance(m,.1);assert.equal(m.winner,0)
})
test("clock and pre-arm elimination award defense",()=>{
 const m=frozen();m.time=.1;advance(m,.11);assert.equal(m.reason,"Time expired");assert.equal(m.me.cash,2150)
 const n=frozen();n.alive(0).forEach(a=>a.hp=0);advance(n,.05);assert.equal(n.winner,1)
})
test("rate limit, recovery, reload and slot cancellation",()=>{
 const m=frozen(),p=m.me
 m.fire(p);m.fire(p);assert.equal(p.weapon.ammo,29)
 advance(m,.13);m.fire(p);assert.equal(p.burst,2)
 advance(m,.4);assert.equal(p.burst,0)
 m.reload(p);advance(m,1.9);assert.equal(p.weapon.ammo,28)
 p.equip(1);assert.equal(p.reload,0);p.equip(0)
 m.reload(p);advance(m,2);assert.equal(p.weapon.ammo,30);assert.equal(p.weapon.reserve,88)
})
test("armor absorbs, head resolution and kill credit lock after round",()=>{
 const m=frozen(),a=m.players[7]
 a.bag.armor=100;m.damage(m.me,a,35)
 assert.equal(a.hp,75);assert.equal(a.bag.armor,90)
 Object.assign(m.me,{x:-16,z:11,yaw:0});Object.assign(a,{x:-16,z:8})
 m.fire(m.me);assert.equal(a.hp,0);assert.equal(m.me.kills,1)
 m.end(0,"done");m.damage(m.me,m.players[5],150);assert.equal(m.players[5].hp,100)
})
test("movement, walk, crouch, jump and solid boundary",()=>{
 const a=new Actor(1);a.x=-16;a.z=10;a.slot=1
 const i={...idle(),forward:1}
 for(let k=0;k<32;k++)move(a,i);assert.equal(a.speed,5.2)
 for(let k=0;k<32;k++)move(a,{...i,walk:true});assert.ok(a.speed<3)
 for(let k=0;k<32;k++)move(a,{...i,crouch:true});assert.ok(a.eye<1.2)
 for(let k=0;k<20;k++)move(a,{...i,jump:true});assert.ok(a.y>.72&&a.y<.81)
 for(let k=0;k<700;k++)move(a,i)
 assert.ok(a.z> -11.5&&a.z< -10.9)
})
test("spawn safety, legal sites and routes, collision and sightline agreement",()=>{
 const m=new Match()
 for(const plan of [0,1]){
  m.random=()=>plan===0?.9:.1;m.round=4;m.reset()
  for(const a of m.players)assert.ok(free(a.x,a.z))
  for(const a of m.alive(0))for(const b of m.alive(1))assert.ok(!clear(a,b),a.id+" "+b.id)
  for(const s of sites){
   assert.ok(free(s.x,s.z));assert.equal(siteAt(s),sites.indexOf(s))
   for(const a of m.players){
    let p={x:a.x,z:a.z}
    for(let k=0;k<20&&dist(p,s)>.3;k++){
     const v=route(p,s);assert.ok(clear(p,v,.32));p=v
    }
    assert.ok(dist(p,s)<.3)
   }
  }
 }
 for(const b of walls)assert.ok(!free(b.x,b.z))
 assert.equal(trace({x:0,z:0},1,0,0,1),4)
})
test("Veil consumes a charge, blocks visibility and expires",()=>{
 const m=frozen(),a=m.me;a.bag.veil=true;m.veil(a);m.veil(a)
 assert.equal(m.clouds.length,1);assert.ok(obscured(a,m.clouds[0],m.clouds))
 advance(m,17);assert.equal(m.clouds.length,0)
})
test("bot carrier takes a vault and a defender finds and disarms the Spike",()=>{
 const m=new Match();m.round=3;m.reset();m.start()
 for(const p of m.players)if(p.id!==5&&p.id!==1)p.hp=0
 m.fire=()=>{}
 const bot=m.bot.bind(m)
 m.bot=p=>m.vault<0&&p.id===1||m.vault>=0&&p.id===5?idle():bot(p)
 m.players[1].x=0;m.players[1].z=-24
 for(let i=0;i<64*20&&m.vault<0;i++)m.tick(idle())
 assert.ok(m.vault>=0);m.players[5].hp=0
 for(let i=0;i<64*34&&m.active;i++)m.tick(idle())
 assert.equal(m.reason,"Cipher disarmed")
})
test("full local match honors halftime and win-by-two",()=>{
 const m=new Match(true)
 for(let i=0;i<18;i++){m.start();m.end(i%2,"fixture");advance(m,4)}
 assert.equal(m.attack,1);assert.equal(m.phase,"buy")
 for(let i=0;i<2;i++){m.start();m.end(0,"fixture");advance(m,4)}
 assert.equal(m.phase,"result");assert.deepEqual(m.score,[11,9])
})
test("repeatable quick match from live simulation through result",()=>{
 function play(){
  const m=new Match()
  for(let n=0;n<64*610&&m.phase!=="result";n++){
   if(m.phase==="buy")m.start()
   m.tick(idle())
  }
  assert.equal(m.phase,"result");assert.equal(Math.max(...m.score),3)
  return {history:m.history,kills:m.players.map(a=>a.kills)}
 }
 assert.deepEqual(play(),play())
})
