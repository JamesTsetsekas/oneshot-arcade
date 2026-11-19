import test from "node:test";
import assert from "node:assert/strict";
import { Match, specs, route, walk, dist, ores, watch, vents } from "./sim";
const run = (m: Match, ticks: number) => {
  for (let i = 0; i < ticks; i++) m.step();
};
test("opposing starts have equal harvest distance, supply and army size", () => {
  const m = new Match();
  assert.equal(m.used(0), m.used(1));
  assert.equal(m.cap(0), 28);
  assert.equal(
    dist(m.ents[0], ores[0]),
    dist(m.ents.find((e) => e.side === 1)!, ores[1]),
  );
});
test("a corridor across the ravine stays on walkable ground", () => {
  let a = { x: -10, z: 3 },
    b = { x: 34, z: -33 };
  let path = route(a, b);
  assert.ok(path.length > 1);
  for (let p of path) {
    for (let t = 0; t <= 1; t += 0.025)
      assert.ok(walk({ x: a.x + (p.x - a.x) * t, z: a.z + (p.z - a.z) * t }));
    a = p;
  }
  assert.deepEqual(a, b);
  assert.deepEqual(route(b, { x: 100, z: 100 }), []);
});
test("mining conserves ore across seams, loads and deliveries", () => {
  let m = new Match();
  run(m, 600);
  assert.ok(m.stats[0].mined > 0);
  assert.equal(
    m.stats[0].mined +
      m.ents.filter((e) => e.side === 0).reduce((n, e) => n + e.load, 0) +
      m.nodes[0],
    4000,
  );
});
test("hostile production orders and unpaid purchases are rejected", () => {
  let m = new Match();
  assert.ok(m.command({ side: 1, ids: [1], action: "train", kind: "worker" }));
  m.bank[0].ore = 0;
  assert.ok(m.command({ side: 0, ids: [1], action: "train", kind: "worker" }));
  assert.equal(m.ents[0].queue.length, 0);
});
test("a flux tap requires a vent and only produces after construction", () => {
  let m = new Match(),
    w = m.ents.find((e) => e.t === "worker")!;
  assert.ok(
    m.command({
      side: 0,
      ids: [w.id],
      action: "build",
      point: { x: 5, z: 2 },
      kind: "tap",
    }),
  );
  assert.equal(
    m.command({
      side: 0,
      ids: [w.id],
      action: "build",
      point: vents[0],
      kind: "tap",
    }),
    "",
  );
  run(m, 150);
  assert.equal(m.bank[0].flux, 20);
  run(m, 70);
  assert.ok(m.bank[0].flux > 20);
});
test("supply blockade preserves queue until a pylon provides capacity", () => {
  let m = new Match();
  for (let i = 0; i < 15; i++) m.spawn(0, "worker", { x: -3, z: -3 });
  assert.equal(m.used(0), m.cap(0));
  m.command({ side: 0, ids: [1], action: "train", kind: "worker" });
  run(m, 120);
  assert.equal(m.ents[0].queue.length, 1);
  m.spawn(0, "grid", { x: -6, z: 3 });
  run(m, 110);
  assert.equal(m.ents[0].queue.length, 0);
});
test("scouting captures neutral vision after a three-second channel", () => {
  let m = new Match();
  assert.equal(m.visible(0, watch), false);
  let scout = m.ents.find((e) => !e.side && e.t === "scout")!;
  m.command({ side: 0, ids: [scout.id], action: "move", point: watch });
  run(m, 300);
  assert.equal(m.owner, 0);
  assert.ok(m.visible(0, watch));
});
test("brace toggles and a movement order unbraces", () => {
  let m = new Match(),
    g = m.ents.find((e) => e.t === "guard")!;
  m.command({ side: 0, ids: [g.id], action: "brace" });
  assert.equal(g.brace, true);
  m.command({ side: 0, ids: [g.id], action: "move", point: { x: 0, z: 2 } });
  assert.equal(g.brace, false);
});
test("fixed-tick simulation repeats economy and positions", () => {
  let a = new Match(),
    b = new Match();
  run(a, 400);
  for (let i = 0; i < 100; i++) run(b, 4);
  assert.deepEqual(a.ents, b.ents);
  assert.deepEqual(a.bank, b.bank);
});
test("an undefended expedition loses to AI attacks", () => {
  let m = new Match();
  run(m, 36000);
  assert.equal(m.winner, 1);
});
test("a player can finance an army, cross the ravine and win", () => {
  let m = new Match(0),
    bay = m.ents.find((e) => e.t === "bay")!,
    worker = m.ents.find((e) => e.t === "worker")!;
  for (let t = 0; t < 20000 && m.winner < 0; t++) {
    if (t === 0)
      m.command({
        side: 0,
        ids: [worker.id],
        action: "build",
        point: vents[0],
        kind: "tap",
      });
    if (t % 100 === 0) {
      if (m.used(0) + 3 > m.cap(0)) {
        let p = [
          { x: 0, z: -4 },
          { x: 2, z: -5 },
          { x: 4, z: -7 },
          { x: 6, z: -8 },
        ].find((v) => m.canBuild("grid", v, 0));
        if (p)
          m.command({
            side: 0,
            ids: [worker.id],
            action: "build",
            point: p,
            kind: "grid",
          });
      }
      if (!bay.queue.length)
        m.command({
          side: 0,
          ids: [bay.id],
          action: "train",
          kind: m.bank[0].flux >= 15 ? "lancer" : "guard",
        });
    }
    if (t >= 1900 && t % 240 === 0) {
      let army = m.ents.filter(
        (e) => e.side === 0 && specs[e.t].speed && specs[e.t].damage,
      );
      m.command({
        side: 0,
        ids: army.map((u) => u.id),
        action: "attack",
        point: { x: 26, z: -30 },
      });
    }
    m.step();
  }
  assert.equal(m.winner, 0);
});

import { recordedSkirmish } from "./capture-fixture";
test("recording reproduces the final outcome, economy and surviving units", () => {
  const a = recordedSkirmish(),
    b = new Match(0);
  let i = 0;
  while (b.tick < a.tick && b.winner < 0) {
    while (i < a.log.length && a.log[i].tick === b.tick)
      b.command(a.log[i++].command);
    b.step();
  }
  assert.equal(a.winner, 0);
  assert.deepEqual(b.ents, a.ents);
  assert.deepEqual(b.bank, a.bank);
  assert.equal(b.tick, a.tick);
  assert.equal(b.winner, 0);
});
test("calibration needs a completed tap and pays once", () => {
  let m = new Match(),
    grid = m.ents.find((e) => e.t === "grid")!,
    cmd = { side: 0, ids: [grid.id], action: "research" as const };
  assert.ok(m.command(cmd));
  m.spawn(0, "tap", vents[0]);
  assert.equal(m.command(cmd), "");
  let ore = m.bank[0].ore;
  assert.ok(m.command(cmd));
  assert.equal(m.bank[0].ore, ore);
  run(m, 240);
  assert.equal(m.tech[0], 1);
});
test("Chorus purchases use the mobile melee roster", () => {
  let m = new Match(1, 1),
    bay = m.ents.find((e) => e.t === "bay")!,
    start = m.bank[0].ore;
  m.command({ side: 0, ids: [bay.id], action: "train", kind: "guard" });
  assert.equal(start - m.bank[0].ore, 35);
  run(m, 100);
  assert.equal(m.stats[0].made, 1);
  assert.ok(m.spec("guard", 0).range < m.spec("guard", 1).range);
});
