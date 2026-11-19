import assert from "node:assert/strict";
import test from "node:test";
import { gun, random, supply, weaponIds, weapons } from "../src/content.ts";
import { Field, Match, STEP, type Input } from "../src/simulation.ts";
import { clearPoint, coast, height, obstacle } from "../src/world.ts";

const idle: Input = { yaw: 0, pitch: 0, forward: 0, strafe: 0 };
function run(m: Match, seconds: number, input: Input = idle) {
  for (let i = 0; i < Math.ceil(seconds / STEP); i++) {
    m.step(input);
    m.signals.length = 0;
  }
}

test("Solo boards 24 pilots, departs, and lands the player without a manual sail", () => {
  const m = new Match(42);
  assert.equal(m.activeCount, 24);
  assert.equal(m.phase, "staging");
  m.step({ ...idle, jump: true });
  assert.equal(m.player.mode, "aboard");
  run(m, 4);
  assert.equal(m.phase, "insertion");
  m.step({ ...idle, jump: true });
  assert.equal(m.player.mode, "fall");
  run(m, 9);
  assert.equal(m.player.mode, "ground");
  assert.ok(m.actors.slice(1).some(a => a.mode === "ground" || a.mode === "sail"));
});

test("seed reproduces the loot manifest and field endpoints", () => {
  const a = new Match(73), b = new Match(73), c = new Match(74);
  assert.deepEqual(a.drops, b.drops);
  assert.deepEqual(a.field.circles, b.field.circles);
  assert.notDeepEqual(a.drops, c.drops);
});

test("field closes through six nested rings to usable land", () => {
  for (let seed = 0; seed < 25; seed++) {
    const f = new Field(random(seed));
    f.update(2000);
    const last = f.current;
    assert.equal(f.phase, 5);
    assert.equal(last.r, 1.5);
    assert.ok(coast(last.x,last.z) < .9);
    assert.equal(obstacle(last.x,last.z,height(last.x,last.z),.8),undefined);
    for (let i = 1; i < f.circles.length; i++) {
      const a = f.circles[i-1], b = f.circles[i];
      assert.ok(Math.hypot(a.x-b.x,a.z-b.z)+b.r <= a.r);
    }
  }
});

test("interaction opens a cache, respects ammo caps, and swaps the selected slot when full", () => {
  const m = new Match(1,true), p = m.player;
  p.ammo.Light=231;
  const cache = m.addDrop(p,"chest",[gun("harbor",3)],{Light:30});
  m.take(p,cache);
  assert.equal(cache.opened,true);
  assert.equal(p.ammo.Light,240);
  assert.equal(cache.ammo.Light,21);
  assert.deepEqual(p.inventory[0],gun("harbor",3));
  assert.deepEqual(cache.items,[gun("wayfarer",2)]);
  m.step({...idle,drop:true});
  assert.equal(p.inventory[0],null);
  assert.deepEqual(m.drops.at(-1)?.items,[gun("harbor",3)]);
});

test("health, reserve, and delayed Aegis recover on their own rules", () => {
  const m = new Match(88,true), p = m.player;
  m.step({...idle,slot:2,fire:true});
  assert.equal(p.hp,70);
  run(m,2.4);
  assert.equal(p.hp,100);
  assert.deepEqual(p.inventory[2],supply("med",2));
  m.step({...idle,slot:3,fire:true});
  run(m,2.1);
  assert.equal(p.reserve,25);
  m.damageActor(p,62,1,"torso");
  assert.equal(p.aegis,0);
  assert.equal(p.reserve,13);
  assert.equal(p.hp,100);
  run(m,7.8);
  assert.equal(p.aegis,0);
  run(m,1);
  assert.ok(p.aegis>7 && p.aegis<10);
});

test("each weapon consumes a round, enforces cadence, and reloads from its ammo pool", () => {
  for (const id of weaponIds) {
    const m=new Match(11,true), p=m.player, w=weapons[id];
    const item=gun(id,2);
    assert.equal(item.kind,"weapon");
    if(item.kind!=="weapon") continue;
    p.inventory[0]=item;
    p.ammo[w.ammo]=8;
    m.step({...idle,fire:true});
    m.step({...idle,fire:true});
    assert.equal(item.mag,w.mag-1,id);
    assert.equal(p.shots,1,id);
    m.step({...idle,reload:true});
    run(m,w.reload+.1);
    assert.equal(item.mag,w.mag,id);
    assert.equal(p.ammo[w.ammo],7,id);
  }
});

test("a short clear sightline damages a target while a building blocks a target", () => {
  const m=new Match(99,true),p=m.player,t=m.actors[1];
  const start=clearPoint(-77,-109);
  p.x=start.x;p.z=start.z;p.y=height(p.x,p.z);
  for(const other of m.actors.slice(2)) other.alive=false;
  t.x=p.x;t.z=p.z+6;t.y=height(t.x,t.z);
  p.inventory[0]=gun("sundial",3);
  const target={x:t.x,y:t.y+1.08,z:t.z};
  m.step({...idle,fire:true,ads:true,aim:target});
  assert.ok(t.aegis<12);
  const wallPoint={x:-90,z:-58};
  p.x=wallPoint.x;p.z=wallPoint.z-6;p.y=height(p.x,p.z);
  t.x=wallPoint.x;t.z=wallPoint.z+6;t.y=height(t.x,t.z);
  const prior=t.aegis;
  run(m,.55);
  m.step({...idle,fire:true,ads:true,aim:{x:t.x,y:t.y+1.08,z:t.z}});
  assert.equal(t.aegis,prior);
});

test("rift damage bypasses shields and a defeated pilot drops gear", () => {
  const m=new Match(3), p=m.player;
  p.inventory[0]=gun("harbor",1);
  p.ammo.Light=16;
  m.damageActor(p,100,-1,"torso");
  assert.equal(p.hp,0);
  assert.equal(p.aegis,50);
  assert.equal(m.placement,24);
  const cache=m.drops.at(-1)!;
  assert.equal(cache.type,"cache");
  assert.deepEqual(cache.items,[gun("harbor",1)]);
  assert.equal(cache.ammo.Light,16);
});

test("last survivor wins and the match stops ticking", () => {
  const m=new Match(31);
  for(const a of m.actors.slice(1)) m.damageActor(a,175,0,"torso");
  m.step(idle);
  assert.equal(m.winner,0);
  assert.equal(m.placement,1);
  assert.equal(m.phase,"finished");
  const ended=m.time;
  m.step(idle);
  assert.equal(m.time,ended);
});

test("four local bot matches resolve without ties or stalls", () => {
  for(const seed of [4,42,109,198]) {
    const m=new Match(seed);
    m.damageActor(m.player,300,-1,"torso");
    run(m,340);
    assert.equal(m.phase,"finished","seed "+seed+" alive "+m.activeCount);
    assert.notEqual(m.winner,null);
    assert.equal(m.activeCount,1);
    assert.ok(m.actors.some(a=>a.kills>0));
  }
});
