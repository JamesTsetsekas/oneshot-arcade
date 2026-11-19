import { test } from 'node:test';
import assert from 'node:assert/strict';
import { DT, Shift, TAXIS, neutral } from '../src/sim.ts';
import { FARES, candidates } from '../src/fares.ts';
import { LANDMARKS, SHORTCUTS, BUILDINGS, START, routeTo, distance } from '../src/world.ts';
import { awardStyle, breakPulse, multiplier, newPulse, payout, rank, updatePulse } from '../src/score.ts';
import { advanceTraffic, createTraffic } from '../src/traffic.ts';

const throttle = { ...neutral, throttle: 1 };
const stop = { ...neutral, brake: 1, drift: true };
function step(shift, input, count) { for (let i = 0; i < count; i++) shift.step(input); }
function park(shift, point, speed = 0) {
  Object.assign(shift.taxi, { x: point.x, z: point.z, vx: 0, vz: speed, speed, y: 0, vy: 0 });
}
function board(shift, fare = shift.offers[0]) {
  park(shift, fare);
  shift.step(neutral);
  assert.equal(shift.fare?.id, fare.id);
  step(shift, neutral, 40);
}

test('default cab drives to the first passenger and destination on the live lane layout', () => {
  const s = new Shift();
  while (s.taxi.z < -17.2 && s.elapsed < 4) s.step(throttle);
  step(s, stop, 40);
  assert.equal(s.fare?.target, LANDMARKS[0]);
  while (s.taxi.z < 49 && s.elapsed < 15) s.step(throttle);
  step(s, stop, 45);
  assert.equal(s.deliveries, 1);
  assert.equal(s.lastFare.grade, 'Blazing');
  assert.equal(s.added, 4);
  assert.ok(s.pulse.charge >= .29);
});

test('parking below threshold is required for boarding, and boarding pauses both clocks', () => {
  const s = new Shift(1, 413, 0);
  park(s, s.offers[0], 6);
  s.step(neutral);
  assert.equal(s.fare, null);
  park(s, s.offers[0]);
  s.step(neutral);
  assert.ok(s.fare);
  const clock = s.clock, patience = s.patience;
  step(s, neutral, 25);
  assert.equal(s.clock, clock);
  assert.equal(s.patience, patience);
  step(s, neutral, 30);
  assert.ok(s.patience < patience && s.clock < clock);
});

test('multiple completed fares add time, count tips once, and rotate riders', () => {
  const s = new Shift(1, 413, 0);
  const first = s.offers[0];
  board(s, first);
  park(s, first.target);
  s.step(neutral);
  assert.equal(s.total, s.lastFare.total);
  assert.equal(s.lastFare.tips, 200);
  assert.ok(s.clock > 60);
  assert.ok(!s.offers.some(f => f.id === first.id));
  const second = s.offers[0];
  board(s, second);
  park(s, second.target);
  s.step(neutral);
  assert.equal(s.deliveries, 2);
  assert.equal(s.total, s.lastFare.total + 1450);
});

test('missed personal grace removes the fare without paying or extending', () => {
  const s = new Shift(1, 413, 0);
  const f = s.offers[0];
  board(s, f);
  s.patience = -.5;
  step(s, neutral, 85);
  assert.equal(s.fare?.id, f.id);
  step(s, neutral, 10);
  assert.equal(s.fare, null);
  assert.equal(s.added, 0);
  assert.equal(s.total, 0);
});

test('shift expiry ends a run immediately outside a drop zone', () => {
  const s = new Shift(1, 413, 0);
  s.clock = DT / 2;
  s.step(neutral);
  assert.ok(s.ended);
  const elapsed = s.elapsed;
  s.step(throttle);
  assert.equal(s.elapsed, elapsed);
});

test('shift grace allows a final stop inside the ring to restore time', () => {
  const s = new Shift(1, 413, 0);
  const f = s.offers[0];
  board(s, f);
  park(s, f.target, 5);
  s.clock = DT / 2;
  s.step(neutral);
  assert.ok(!s.ended && s.grace > 1.9);
  step(s, stop, 18);
  assert.equal(s.deliveries, 1);
  assert.ok(s.clock > 3);
});

test('leaving the drop zone ends shift grace', () => {
  const s = new Shift(1, 413, 0);
  const f = s.offers[0];
  board(s, f);
  park(s, f.target, 9);
  s.clock = DT / 2;
  s.step(neutral);
  park(s, { x: f.target.x, z: f.target.z + 30 }, 9);
  s.step(neutral);
  assert.ok(s.ended);
});

test('payout boundaries and ranks distinguish pace, range, and stop accuracy', () => {
  assert.equal(payout(0, 5, 20, 1, 0).grade, 'Blazing');
  assert.equal(payout(1, 2, 20, 3, 0).grade, 'Fast');
  assert.equal(payout(1, .001, 20, 5, 0).grade, 'Close');
  assert.deepEqual(payout(2, -.1, 20, 6, 280), {
    grade: 'Late', base: 1450, pace: 0, accuracy: 0, tips: 280, total: 1730, time: 3,
  });
  assert.deepEqual([0, 1200, 2800, 4400, 6500].map(rank), ['D', 'C', 'B', 'A', 'S']);
});

test('variety grows Pulse while repeats saturate and downtime clears the chain', () => {
  const p = newPulse();
  assert.equal(awardStyle(p, 'Drift', 120), 120);
  assert.equal(awardStyle(p, 'Drift', 120), 120);
  assert.equal(awardStyle(p, 'Drift', 120), 80);
  assert.equal(awardStyle(p, 'Drift', 120), 0);
  assert.equal(p.chain, 2);
  for (const kind of ['Near miss', 'Airtime', 'Shortcut', 'Grip turn', 'Clean sector']) awardStyle(p, kind, 120);
  assert.equal(multiplier(p.chain), 5);
  breakPulse(p, false);
  assert.equal(multiplier(p.chain), 3);
  updatePulse(p, 3.51, false);
  assert.equal(p.chain, 0);
  assert.equal(p.best, 7);
});

test('Tailwind requires charge and styles do not refill it during a burst', () => {
  const p = newPulse();
  updatePulse(p, DT, true);
  assert.equal(p.active, 0);
  p.charge = .8;
  updatePulse(p, DT, true);
  assert.ok(p.active > 1.7 && p.active <= 2.2);
  const charge = p.charge;
  awardStyle(p, 'Drift', 120);
  assert.equal(p.charge, charge);
  updatePulse(p, 2, false);
  assert.equal(p.active, 0);
  assert.ok(p.charge < .0001);
});

test('stationary handbrake and throttle spasms cannot farm style', () => {
  const s = new Shift(1, 413, 0);
  for (let i = 0; i < 500; i++) s.step({ ...neutral, steer: 1, drift: true, throttle: i % 2 });
  assert.equal(s.total, 0);
  assert.equal(s.pulse.charge, 0);
});

test('a shortcut needs opposite ordered gates and scores only once per shift', () => {
  const s = new Shift(1, 413, 0);
  const cut = SHORTCUTS[1];
  park(s, cut.a);
  s.step(neutral);
  park(s, cut.a);
  s.step(neutral);
  assert.equal(s.discoveries.size, 0);
  for (const p of [cut.a, cut.b, cut.a, cut.b]) {
    park(s, p);
    s.step(neutral);
  }
  assert.equal(s.discoveries.size, 1);
  assert.equal(s.tips, 350);
});

test('hold-to-reset penalizes once until released', () => {
  const s = new Shift(0, 413, 0);
  park(s, { x: -104, z: -30 });
  step(s, { ...neutral, reset: true }, 200);
  assert.ok(distance(s.taxi, START) < 1e-6);
  assert.ok(Math.abs(s.clock - (60 - 3 - 200 * DT)) < 0.001);
});

test('all destinations, routes and shortcut paths are accessible in the slice', () => {
  const collides = p => BUILDINGS.some(b => Math.abs(p.x - b.x) < b.width / 2 + 1.13 && Math.abs(p.z - b.z) < b.depth / 2 + 1.13);
  for (const target of LANDMARKS) {
    assert.ok(FARES.some(f => f.target === target));
    assert.ok(!collides(target), target.name);
  }
  for (const f of FARES) {
    assert.ok(!collides(f), 'offer ' + f.id);
    const route = routeTo(f, f.target);
    assert.deepEqual(route.at(-1), f.target);
  }
  for (const cut of SHORTCUTS) {
    for (let x = cut.a.x; x <= cut.b.x; x += 1) assert.ok(!collides({ x, z: cut.a.z }), cut.name);
  }
  assert.ok(candidates(START, []).length >= 5);
});

test('seeded traffic remains finite during a two-minute busy-density soak', () => {
  const a = createTraffic(413, 48), b = createTraffic(413, 48);
  for (let i = 0; i < 7200; i++) {
    advanceTraffic(a, START, DT);
    advanceTraffic(b, START, DT);
  }
  assert.deepEqual(a, b);
  for (const car of a) {
    assert.ok(Number.isFinite(car.x) && Number.isFinite(car.z));
    assert.ok(car.speed >= 0 && car.speed <= car.pace);
  }
});

test('same seed and fixed input replay reproduce the same sim state', () => {
  const a = new Shift(2, 93), b = new Shift(2, 93);
  for (let i = 0; i < 1200; i++) {
    const input = { ...neutral, throttle: i % 320 < 115 ? 1 : 0, steer: Math.sin(i / 50), drift: i % 171 < 25 };
    a.step(input); b.step(input);
  }
  assert.deepEqual(a.taxi, b.taxi);
  assert.deepEqual(a.traffic, b.traffic);
  assert.equal(a.total, b.total);
  assert.equal(a.pulse.charge, b.pulse.charge);
  assert.notEqual(TAXIS[0].mass, TAXIS[1].mass);
  assert.notEqual(TAXIS[1].accel, TAXIS[2].accel);
});