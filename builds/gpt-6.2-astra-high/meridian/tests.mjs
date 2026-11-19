import test from "node:test";
import assert from "node:assert/strict";
import {
  create,
  action,
  target,
  route,
  hit,
  repair,
  garage,
  restore,
  baseSave,
  snapshot,
  tick,
  dist,
  places,
  XS,
  ZS,
} from "./sim.mjs";
const idle = { gas: 0, turn: 0, brake: false };
const open = () => false;
function steps(s, input, n, block = open) {
  for (let i = 0; i < n; i++) tick(s, input, 1 / 60, block);
}
function arrive(s) {
  Object.assign(s, { x: target(s).x, z: target(s).z, speed: 0 });
  return action(s);
}
test("assignment requires proximity and a stopped vehicle at both handoffs", () => {
  let s = create();
  assert.equal(action(s), "accepted");
  assert.equal(action(s), "far");
  Object.assign(s, target(s), { speed: 6 });
  assert.equal(action(s), "far");
  s.speed = 0;
  assert.equal(action(s), "loaded");
  assert.equal(action(s), "far");
});
test("timely clean First Shift pays once and updates reputation", () => {
  let s = create();
  action(s);
  arrive(s);
  assert.equal(arrive(s), "paid");
  assert.equal(s.cash, 200);
  assert.equal(s.runs, 1);
  assert.equal(s.trust, 1);
  action(s);
  assert.equal(s.cash, 200);
});
test("late damaged deliveries receive base pay and C grade", () => {
  let s = create();
  action(s);
  arrive(s);
  s.hits = 2;
  s.time = 125;
  arrive(s);
  assert.equal(s.grade, "C");
  assert.equal(s.cash, 120);
});
test("repeat deliveries always have distinct valid contacts, Trust caps at five", () => {
  let s = create();
  for (let i = 0; i < 16; i++) {
    action(s);
    assert.notEqual(s.pickup, s.drop);
    assert.ok(target(s));
    arrive(s);
    arrive(s);
    s.phase = "roam";
  }
  assert.equal(s.trust, 5);
  assert.equal(s.runs, 16);
});
test("throttle accelerates, braking stops and reverse is bounded", () => {
  let s = create();
  steps(s, { ...idle, gas: 1 }, 90);
  assert.ok(s.speed > 10 && s.z > -35);
  steps(s, { ...idle, brake: true }, 90);
  assert.equal(s.speed, 0);
  steps(s, { ...idle, gas: -1 }, 130);
  assert.ok(s.speed < 0 && s.speed >= -7);
});
test("steering reverses direction in reverse", () => {
  let s = create(),
    r = create();
  s.speed = 10;
  r.speed = -5;
  steps(s, { ...idle, turn: 1 }, 20);
  steps(r, { ...idle, turn: 1 }, 20);
  assert.ok(s.a > 0 && r.a < 0);
});
test("building collision rolls back movement and applies impact cooldown", () => {
  let s = create();
  s.speed = 19;
  let z = s.z;
  steps(s, idle, 1, () => true);
  assert.equal(z, s.z);
  assert.equal(s.hits, 1);
  assert.ok(s.condition < 100);
  assert.equal(hit(s, true), false);
});
test("unobserved impact never creates evidence; witnessed incident has reporting delay and cooldown", () => {
  let s = create();
  s.speed = 15;
  hit(s, false);
  assert.equal(s.report, 0);
  s.cd = 0;
  s.speed = 15;
  hit(s, true);
  assert.ok(s.report > 0);
  assert.equal(s.alert, 0);
  steps(s, idle, 150);
  assert.ok(s.alert > 17);
  steps(s, idle, 1200);
  assert.equal(s.alert, 0);
});
test("repairs require a stopped vehicle, damage, garage proximity and available cash", () => {
  let s = create();
  s.cash = 60;
  s.condition = 48;
  s.x = 0;
  assert.equal(repair(s), false);
  Object.assign(s, garage, { speed: 6 });
  assert.equal(repair(s), false);
  s.speed = 0;
  s.cash = 29;
  assert.equal(repair(s), false);
  s.cash = 60;
  assert.ok(repair(s));
  assert.equal(s.cash, 30);
  assert.equal(s.condition, 100);
  assert.equal(repair(s), false);
});
test("save round trip restores progress and rejects malformed or negative records", () => {
  let s = create();
  s.cash = 310;
  s.runs = 2;
  s.trust = 2;
  assert.deepEqual(restore(JSON.stringify(snapshot(s))), snapshot(s));
  for (let raw of [
    "null",
    "",
    JSON.stringify({ ...snapshot(s), cash: -10 }),
    "{",
  ])
    assert.deepEqual(restore(raw), baseSave());
});
test("courier routes connect all stops through orthogonal road corridors", () => {
  for (let a of places)
    for (let b of places) {
      let path = route(a, b);
      assert.equal(dist(path[0], a), 0);
      assert.equal(dist(path.at(-1), b), 0);
      for (let i = 1; i < path.length; i++) {
        let p = path[i - 1],
          q = path[i];
        assert.ok(p.x === q.x || p.z === q.z);
        for (let k = 0; k <= 10; k++) {
          let x = p.x + ((q.x - p.x) * k) / 10,
            z = p.z + ((q.z - p.z) * k) / 10;
          assert.ok(
            XS.some((v) => Math.abs(v - x) < 9) ||
              ZS.some((v) => Math.abs(v - z) < 9),
          );
        }
      }
    }
});
test("sprinting diagonally preserves foot speed; boundaries stop motion", () => {
  let s = create();
  s.mode = "foot";
  let p = { ...s };
  steps(s, { gas: 1, turn: 1, sprint: true, view: 0 }, 60);
  assert.ok(Math.abs(dist(s, p) - 6.2) < 0.01);
  s.x = 80.99;
  steps(s, { gas: 0, turn: 1, sprint: true, view: 0 }, 10);
  assert.ok(s.x <= 81);
});
