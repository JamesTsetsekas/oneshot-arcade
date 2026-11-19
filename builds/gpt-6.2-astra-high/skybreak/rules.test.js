import test from "node:test";
import assert from "node:assert/strict";
import {
  match,
  damage,
  move,
  locomotion,
  fire,
  loot,
  reload,
  step,
  select,
  consume,
  storm,
} from "./sim.js";
import { clear } from "./world.js";
test("24 repeatable seats spawn clear of collision", () => {
  let a = match(19),
    b = match(19);
  assert.equal(a.actors.length, 24);
  assert.deepEqual(a.actors, b.actors);
  for (const p of a.actors) assert.ok(clear(p.x, p.z));
});
test("movement stops at abbey tower", () => {
  let a = { x: -8, z: -20 };
  move(a, 0, -2);
  assert.equal(a.z, -20);
});
test("Aegis and Reserve absorb damage in order", () => {
  let p = match().actors[0];
  p.shield = 25;
  damage(p, 60, 2);
  assert.equal(p.shield, 15);
  assert.equal(p.aegis, 0);
  assert.equal(p.hp, 100);
  damage(p, 130, 3);
  assert.equal(p.alive, false);
});
test("a cache awards loot once and respects proximity and ammo cap", () => {
  let m = match();
  assert.equal(loot(m), false);
  Object.assign(m.actors[0], { x: 0, z: 48 });
  m.stock = 234;
  assert.ok(loot(m));
  assert.equal(m.stock, 240);
  assert.equal(m.slot, 1);
  assert.equal(loot(m), false);
});
test("weapon cadence and reload conserve ammo", () => {
  let m = match();
  assert.equal(fire(m, null), true);
  assert.equal(fire(m, null), false);
  assert.equal(m.ammo[0], 14);
  reload(m);
  for (let i = 0; i < 45; i++) step(m, 1 / 30);
  assert.equal(m.ammo[0], 15);
  assert.equal(m.stock, 59);
});
test("line of sight blocks damage through tower", () => {
  let m = match(),
    [p, b] = m.actors;
  Object.assign(p, { x: -8, z: -16 });
  Object.assign(b, { x: -8, z: -32 });
  assert.equal(fire(m, b), true);
  assert.equal(b.aegis, 50);
});
test("heals are delayed and switching slots cancels use", () => {
  let m = match(),
    p = m.actors[0];
  p.hp = 40;
  select(m, 3);
  consume(m);
  select(m, 4);
  assert.equal(m.use, 0);
  select(m, 3);
  consume(m);
  for (let i = 0; i < 61; i++) step(m, 1 / 30);
  assert.equal(p.hp, 75);
  assert.equal(m.counts.med, 0);
});
test("field contracts continuously and ends at a reachable center", () => {
  let prev = storm(0);
  for (let t = 1; t < 201; t++) {
    let s = storm(t);
    assert.ok(s.r <= prev.r);
    prev = s;
  }
  assert.ok(clear(prev.x, prev.z));
  assert.equal(prev.r, 1.5);
});
test("seeded full-match soak always records a single stable winner", () => {
  for (let seed of [8, 50, 219, 71]) {
    let m = match(seed);
    for (let i = 0; i < 6100 && m.winner === null; i++) step(m, 1 / 30);
    assert.ok(Number.isInteger(m.winner));
    const t = m.t;
    step(m, 1);
    assert.equal(m.t, t);
  }
});
test("slide covers a short interval and spends sprint energy", () => {
  let a = match().actors[0],
    cmd = {
      sprint: true,
      forward: true,
      grounded: true,
      slide: true,
      low: true,
    };
  assert.ok(locomotion(a, cmd, 1, 1 / 30).sliding);
  assert.ok(a.energy < 5);
  assert.ok(!locomotion(a, { ...cmd, slide: false }, 1.9, 1 / 30).sliding);
  assert.equal(
    locomotion(a, { ...cmd, sprint: false, slide: false }, 2, 1 / 30).speed,
    2.7,
  );
});
test("shield flask restores Reserve and Aegis recovers after eight seconds", () => {
  let m = match(),
    p = m.actors[0];
  m.actors.slice(1).forEach((a) => {
    a.x = -70;
    a.z = -65;
  });
  damage(p, 30, 0);
  select(m, 4);
  consume(m);
  for (let i = 0; i < 65; i++) step(m, 1 / 30);
  assert.equal(p.shield, 25);
  assert.equal(p.aegis, 20);
  for (let i = 0; i < 210; i++) step(m, 1 / 30);
  assert.ok(p.aegis > 20);
});
test("a lethal aimed hit creates one consolidated cache", () => {
  let m = match(),
    [p, b] = m.actors;
  Object.assign(b, { x: p.x, z: p.z - 3, aegis: 0, hp: 8 });
  let initial = m.boxes.length;
  fire(m, b);
  assert.equal(p.kills, 1);
  assert.equal(m.boxes.length, initial + 1);
  assert.equal(b.alive, false);
});
test("practice targets return without ending the range", () => {
  let m = match(),
    b = m.actors[1];
  b.alive = false;
  b.training = true;
  for (let i = 0; i < 60; i++) step(m, 1 / 30, true);
  assert.equal(b.alive, true);
  assert.equal(m.winner, null);
});
test("final deadline resolves ties to exactly one living actor", () => {
  let m = match();
  m.t = 200;
  step(m, 0.01);
  assert.equal(m.actors.filter((a) => a.alive).length, 1);
  assert.ok(m.actors[m.winner].alive);
});
