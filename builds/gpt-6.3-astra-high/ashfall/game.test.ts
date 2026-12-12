import {expect,it,describe} from 'vitest'
import {Game,create} from './game'
import {generate,rollItem,species,point,dist,offset} from './content'
import {pack,unpack} from './services'
const play=(hero=0)=>{let g=new Game(create(14213,hero));g.open();return g}
function ticks(g:Game,n:number){for(let i=0;i<n;i++)g.tick()}
describe('content',()=>{
 it('replays seed 14213 and distributes ten families across the route',()=>{
  const z=generate(14213)
  expect(z).toEqual(generate(14213))
  expect(z).not.toEqual(generate(14214))
  expect(new Set(z.flatMap(q=>q.mobs.map(m=>m.k))).size).toBe(12)
 })
 it('keeps every landmark and pack on the walkable strip for 100 seeds',()=>{
  for(let seed=0;seed<100;seed++){
   const g=new Game(create(seed,0))
   for(let i=0;i<5;i++){
    g.s.z=i
    for(const p of [...g.z.objects,...g.z.mobs])expect(dist(p,g.bound(p))).toBe(0)
    for(let m of g.z.mobs)expect(species[m.k]).toBeDefined()
    expect(g.z.objects.some(o=>o.type==='way')).toBe(true)
    if(i<4)expect(g.z.objects.find(o=>o.type==='gate')).toBeDefined()
   }
   expect(g.s.zones[1].objects.map(o=>o.type)).toEqual(expect.arrayContaining(['rescue','shrine']))
   expect(g.s.zones[3].objects.some(o=>o.type==='lever')).toBe(true)
  }
 })
 it('uses deterministic affix budgets and fixed relic bonuses',()=>{
  for(let tier=0;tier<4;tier++)for(let n=1;n<=40;n++){
   const it=rollItem(456,n,5,tier,1)
   expect(it).toEqual(rollItem(456,n,5,tier,1))
   expect(it.stats.filter(Boolean).length).toBeGreaterThanOrEqual([1,2,4,4][tier])
   expect(it.stats.filter(Boolean).length).toBeLessThanOrEqual([1,3,5,4][tier])
  }
 })
})
it('walks to objects and stops at bounds',()=>{
 const g=play();g.click(point(30,50));ticks(g,150);expect(g.s.p.x).toBeCloseTo(6);g.click(point(),undefined,g.z.objects[0]);ticks(g,90);expect(g.panel).toBe('quest')
})
it('uses limited step charges, potions, and a timed return',()=>{
 const g=play();g.travelTo(1);g.z.mobs=[]
 for(let i=0;i<3;i++){g.evade(point(4,0));ticks(g,11)}
 expect(g.step).toBeLessThan(1)
 g.s.hp=30;g.use(0);expect(g.s.hp).toBeGreaterThan(80);expect(g.s.belt[0]).toBe(4)
 g.channel=2;g.hurt(3,1,'slam');expect(g.channel).toBe(0)
 g.channel=2;ticks(g,61);expect(g.s.z).toBe(0)
})
it('spends and regenerates focus, prevents repeated casts during lock',()=>{
 let g=play();g.travelTo(1);g.cast(1,point(2,1));g.cast(1,point(2,1));expect(g.s.focus).toBe(62);ticks(g,10);expect(g.s.focus).toBeGreaterThan(62)
})
it('preserves echo gold on a second death and clears it once',()=>{
 const g=play();g.travelTo(1);g.s.gold=100
 for(let i=0;i<2;i++){g.hurt(1000,0,'slam');expect(g.panel).toBe('death');g.respawn()}
 expect(g.s.gold).toBe(90);expect(g.s.durability).toBe(90)
 const echo=g.z.objects.find(o=>o.type==='echo')!;g.activate(echo);g.activate(echo)
 expect(g.s.gold).toBe(100);expect(g.s.echo).toBeNull()
})
it('respects full inventory and favorite protection then crafts and equips',()=>{
 const g=play(),s=g.s
 for(let i=0;i<61;i++)g.activate(g.drop(s.p,1))
 expect(s.bag).toHaveLength(60)
 const it=s.bag.find(i=>i.tier===1)!
 it.fav=true;g.salvage(it);expect(s.dust).toBe(0)
 it.fav=false;g.salvage(it);expect(s.dust).toBe(2)
 const upgrade=s.bag[0];g.equip(upgrade);s.rescue=true
 const power=g.stats.power;g.forge(upgrade,0);expect(g.stats.power).toBeGreaterThan(power)
 expect(s.dust).toBe(1)
})
it('protects boss relic pity',()=>{
 const g=play();let tiers=[1,2,3].map(()=>g.drop(point(),2,true).item!.tier)
 expect(Math.min(...tiers)).toBeGreaterThanOrEqual(2);expect(tiers).toContain(3)
})
it('caps level and handles respec and exclusive capstones',()=>{
 const g=play();g.gain(99999);expect(g.s.level).toBe(20);g.learn(13);g.learn(14);expect(g.s.skills.slice(13)).toEqual([1,0]);g.respec();expect(g.s.sp).toBe(20);expect(g.s.gold).toBe(5)
})
it('loads inventory, settings and current map and rejects corrupt saves',()=>{
 const g=play(1);g.travelTo(2);g.activate(g.drop(g.s.p,2));g.s.settings.sound=false
 const data=pack(g.s);expect(unpack(data)).toEqual(g.s);expect(unpack({...data,n:99})).toBeNull();expect(unpack({...data,version:5})).toBeNull()
})
it('locks the crypt and lever until their prerequisites',()=>{
 const g=play();g.s.accepted=true;g.travelTo(1);g.activate(g.z.objects[1]);expect(g.s.z).toBe(1)
 g.travelTo(3);g.activate(g.z.objects[2]);expect(g.s.lever).toBe(false)
})
it('raises conduits on phase change, then grants a Veteran route after victory',()=>{
 const g=play();g.travelTo(4);let boss=g.z.mobs[0];g.hit(boss,400);g.tick()
 expect(g.z.mobs.filter(m=>m.k===12)).toHaveLength(3)
 for(let m of g.z.mobs.slice(1))g.hit(m,200)
 g.hit(boss,1000);expect(g.s.unlocked).toBe(true);g.replay(1,true)
 expect(g.s.z).toBe(1);expect(g.s.veteran).toBe(true);expect(g.z.mobs).toHaveLength(1)
})
for(let hero of [0,1])it('finishes a normal act through ticked movement, combat and interactions as class '+hero,()=>{
 const g=play(hero),s=g.s;s.accepted=true
 let deaths=0
 for(let frame=0;frame<30*900&&!s.won;frame++){
  if(g.panel==='death'){deaths++;g.respawn()}
  if(frame%6===0){
   if(s.hp<g.stats.hp*.44&&s.belt[0])g.use(0)
   if(s.sp)g.learn(s.skills[0]<3?0:s.skills[1]<3?1:3)
   let near=g.z.mobs.filter(m=>m.hp>0&&(dist(m,s.p)<8||m.awake)).sort((a,b)=>(a.k===12?-20:0)+dist(a,s.p)-(b.k===12?-20:0)-dist(b,s.p))[0]
   if(near){
    const d=dist(s.p,near)
    if(d<(hero?7:3.4)&&!g.cd[3])g.cast(3,near)
    else if(d<(hero?7:3.4)&&!g.cd[1])g.cast(1,near)
    else if(!hero&&d>3&&d<6&&!g.cd[2])g.cast(2,near)
    else if(hero&&d<9&&!g.cd[2])g.cast(2,near)
    g.click(near,near)
   }else{
    const o=g.z.objects.find(o=>o.type==='item'&&!o.used&&dist(s.p,o)<5)||g.goal
    if(o&&'type' in o)g.click(o,undefined,o)
    else if(o)g.click(o)
    if(s.bag.length){
     for(let it of [...s.bag]){
      let old=s.gear.find(a=>a.slot===it.slot)
      if(!old||it.stats[0]>old.stats[0])g.equip(it)
     }
    }
   }
  }
  g.tick()
 }
 expect({won:s.won,z:s.z,objective:g.objective[0]}).toEqual({won:true,z:4,objective:'Return to the Refuge'})
 expect(deaths).toBeLessThan(10)
})

