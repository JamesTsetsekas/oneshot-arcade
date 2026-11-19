import test from 'node:test'
import assert from 'node:assert/strict'
import {Expedition,loot} from '../src/sim.js'
test('forge requires the Artificer, preserves Inscribed items and charges exact costs',()=>{const s=new Expedition();s.gear=loot(2,0,0);s.bag=[loot(1,0,1),loot(8,0,2)];s.gold=18;assert.equal(s.salvage(0),false);s.artificer=true;assert.equal(s.salvage(1),false);assert.equal(s.salvage(0),true);const power=s.gear.power;assert.equal(s.temper(),true);assert.equal(s.gold,0);assert.equal(s.dust,0);assert.equal(s.gear.power,power+3);assert.equal(s.temper(),false)})
test('Ranger detonates a movement-earned Trace',()=>{const s=new Expedition(4,'Veil Ranger'),e=s.enemies[0];Object.assign(e,{x:s.x,z:s.z-1,hp:300});s.stride=2;s.cast(0,e);assert.equal(e.marks,1);s.lock=0;const life=e.hp;s.cast(1,e);assert.equal(life-e.hp,35);assert.equal(e.marks,0)})
test('Cinder skill expends stored Heat on contact',()=>{const s=new Expedition(),e=s.enemies[0];Object.assign(e,{x:s.x,z:s.z-1,hp:300});s.heat=50;s.cast(1,e);assert.equal(e.hp,245);assert.equal(s.heat,0)})
test('boss beam is avoidable laterally and crossed lanes are added in last phase',()=>{const s=new Expedition();s.enter(2);const b=s.enemies[0];Object.assign(b,{x:0,z:-1,hp:60,pattern:1,cd:0});s.x=0;s.z=1;s.tick(1/30);assert.ok(b.mark.lane);assert.ok(b.extra[0].lane);const hp=s.hp;s.x=4;s.z=4;for(let i=0;i<42;i++)s.tick(1/30);assert.equal(s.hp,hp)})
test('an uninterrupted warning lands and records its source on defeat',()=>{const s=new Expedition(),e=s.enemies[0];s.hp=1;e.x=s.x;e.z=s.z-.5;e.cd=0;s.enemies=[e];for(let i=0;i<30;i++)s.tick(1/30);assert.ok(s.dead);assert.equal(s.killer,e.kind);s.enter(0);assert.equal(s.hp,s.maxHp);assert.equal(s.dead,false)})

