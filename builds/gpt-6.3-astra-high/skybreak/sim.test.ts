import test from 'node:test'
import assert from 'node:assert/strict'
import {Match,Controls,dt} from './sim'
import {dist,ground,inside,blocks,trace,vents} from './world'
import {caps,guns,item,phases,power} from './content'
function advance(m:Match,n:number,c=new Controls()){
 for(let i=0;i<n;i++)m.step(c)
}
test('identical seed produces identical route, loot and bot assignments',()=>{
 const a=new Match(431),b=new Match(431)
 assert.deepEqual(a.loot,b.loot);assert.deepEqual(a.actors,b.actors);assert.deepEqual(a.next,b.next)
 assert.equal(new Set(a.actors.map(p=>p.name)).size,24)
 assert.notDeepEqual(new Match(432).loot,b.loot)
})
test('staging, voluntary exit, automatic wing-sail and starting sidearm',()=>{
 const m=new Match(33),c=new Controls()
 assert.equal(m.stage,'ready');advance(m,92);assert.equal(m.me.mode,'deck')
 c.press.add('Space');advance(m,1,c);assert.equal(m.me.mode,'fall')
 advance(m,85);assert.equal(m.me.mode,'wing')
 advance(m,165);assert.equal(m.me.mode,'land')
 assert.equal(m.me.held?.id,6);assert.equal(m.me.ammo[0],30)
})
test('manual deployment trades speed for airtime',()=>{
 const m=new Match(15),c=new Controls();advance(m,95)
 c.press.add('Space');m.step(c);c.press.add('KeyZ');m.step(c)
 assert.equal(m.me.mode,'wing');assert.ok(m.me.altitude>50)
})
test('Aegis absorbs before reserve and health, regenerates after eight seconds',()=>{
 const m=new Match(4,true),a=m.me
 a.reserve=25;m.hurtActor(a,64,m.actors[1])
 assert.deepEqual([a.aegis,a.reserve,a.hp],[0,11,76])
 m.hurtActor(a,20,m.actors[1]);assert.deepEqual([a.reserve,a.hp],[0,67])
 advance(m,239);assert.equal(a.aegis,0);advance(m,32);assert.ok(a.aegis>9&&a.aegis<12)
})
test('heal timing, cancel on swap, reserve cap and Aegis cell',()=>{
 const m=new Match(4,true),a=m.me
 m.equip(a,2);m.use(a);advance(m,60);assert.equal(a.hp,76)
 m.equip(a,3);assert.equal(a.busy,0)
 for(let i=0;i<3;i++){m.use(a);advance(m,80)}
 assert.equal(a.reserve,50);assert.equal(a.bag[3]?.n,2)
 m.equip(a,2);m.use(a);advance(m,92);assert.equal(a.hp,100)
 a.aegis=0;a.safe=0;a.bag[2]=item(9);m.use(a);advance(m,100)
 assert.ok(a.aegis>0)
})
test('all seven weapons gate shots, spend the right ammo and reload',()=>{
 guns.forEach((g,id)=>{
  const m=new Match(10,true),a=m.me;a.bag[0]=item(id)
  const before=a.ammo[g[5]]
  m.shoot(a);m.shoot(a);assert.equal(a.shots,1);assert.equal(a.held?.n,g[0]-1)
  assert.ok(a.cool>=1/g[2]);m.use(a,true);advance(m,80)
  assert.equal(a.held?.n,g[0]);assert.equal(a.ammo[g[5]],before-1)
  assert.ok(power(item(id,4))<=power(item(id))*1.18)
 })
})
test('practice aim inflicts damage and regenerates targets',()=>{
 const m=new Match(7,true),a=m.me
 a.ads=true;m.shoot(a);assert.ok(a.damage>0)
 m.hurtActor(m.actors[1],300,a);assert.equal(a.kills,1);advance(m,95)
 assert.ok(m.actors[1].alive)
})
test('opening a cache only once, replacing a full slot, caps and drop',()=>{
 const m=new Match(17,true),a=m.me,l=m.spawn(a,null),count=m.loot.length
 a.ammo=[...caps];m.take(a,l);assert.equal(m.loot.length,count+2);assert.deepEqual(a.ammo,caps)
 m.take(a,l);assert.equal(m.loot.length,count+2);assert.equal(a.bag.length,5)
 m.drop(a,1);assert.equal(a.bag[1],null)
 const far=m.spawn({x:100,z:100},item(4));m.take(a,far);assert.ok(m.loot.includes(far))
})
test('cover blocks sight and movement, sprint consumes stamina, slide has cooldown',()=>{
 const m=new Match(7,true),a=m.me,c=new Controls()
 assert.ok(trace({x:-12,y:8,z:-7},{x:-12,y:8,z:7})<1)
 c.keys.add('ShiftLeft');c.keys.add('KeyW');advance(m,10,c)
 assert.ok(a.stamina<5&&a.speed>7)
 c.keys.add('ControlLeft');m.step(c);assert.ok(a.slide>0);advance(m,30,c);assert.ok(a.slide<=0)
 a.x=-12;a.z=-7;a.y=6;c.keys.delete('ControlLeft');advance(m,35,c)
 assert.ok(a.z<=-2.88)
})
test('grapple consumes a charge and a vent redeploys without duplicating gear',()=>{
 const m=new Match(11,true),a=m.me
 m.equip(a,4);advance(m,5);m.use(a);assert.ok(a.grapple);assert.equal(a.held?.n,2)
 advance(m,45);assert.equal(a.grapple,null)
 a.x=vents[0].x;a.z=vents[0].z;a.y=ground(a.x,a.z);a.vy=0
 const bag=JSON.stringify(a.bag);advance(m,45);assert.ok(a.altitude>15)
 advance(m,200);assert.equal(a.mode,'land');assert.equal(JSON.stringify(a.bag),bag)
})
test('phases shrink, nested until moving field, final centers stay on clear land',()=>{
 for(let seed=0;seed<24;seed++){
  const m=new Match(seed)
  for(let i=0;i<phases.length;i++){
   m.setPhase(i)
   assert.ok(m.next.r<=m.field.r)
   if(i<5)assert.ok(dist(m.field,m.next)+m.next.r<=m.field.r+.01)
   if(i>=5){assert.ok(ground(m.next.x,m.next.z)>1);assert.ok(!blocks.some(b=>inside(m.next.x,m.next.z,b,.5)))}
   m.field={...m.next}
  }
 }
})
test('supply delivery and guaranteed final collapse',()=>{
 const m=new Match(4)
 for(let i=0;i<360/dt;i++)m.tickField()
 assert.equal(m.phase,6);assert.equal(m.field.r,0);assert.equal(m.supply?.y,6)
})
test('last elimination freezes winner, placement and damage',()=>{
 const m=new Match(2);m.stage='play'
 for(const b of m.actors.slice(1))m.hurtActor(b,200,m.me)
 assert.equal(m.winner,'You');assert.equal(m.place,1);assert.equal(m.me.kills,23)
 const t=m.time;advance(m,10);assert.equal(m.time,t)
})
test('seeded 24-seat simulations finish after player death, with a unique survivor',()=>{
 for(const seed of [1,27,631]){
  const m=new Match(seed),c=new Controls()
  for(let i=0;i<9600&&m.alive>1;i++){
   if(m.stage==='over')m.spectate()
   m.step(c);m.events.length=0
   if(m.watching)assert.ok(m.viewer.alive)
  }
  const left=m.actors.filter(a=>a.alive)
  console.log('seed',seed,'field',m.phase+1,'seconds',Math.floor(m.time),'survivors',left.length,'winner',m.winner,'human place',m.place)
  assert.equal(left.length,1);assert.equal(left[0].name,m.winner);assert.equal(m.stage,'over')
  assert.ok(m.actors.some(a=>a.id&&a.kills>0));assert.ok(m.actors.every(a=>a.landed))
 }
})
