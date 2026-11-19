import { BUILDINGS, BOUNDS, SHORTCUTS, START, X_ROADS, Z_ROADS, ROAD_WIDTH, distance, nearest, routeTo, type Point } from './world.ts';
import { candidates, type Fare } from './fares.ts';
import { advanceTraffic, createTraffic } from './traffic.ts';
import { awardStyle, breakPulse, newPulse, payout, updatePulse, type Style } from './score.ts';

export const DT = 1 / 60;
export const PICKUP_RADIUS = 5.3;
export const DROP_RADIUS = 6.2;
export const TAXIS = [
  { name: 'Gull Compact', type: 'Agile', color: '#f38b6c', trim: '#fcdfae', accel: 15.1, top: 43, steer: 2.48, mass: 0.85, grip: 6.8, length: 3.8 },
  { name: 'Breaker Sedan', type: 'Balanced', color: '#ff624d', trim: '#f4edb3', accel: 14, top: 46, steer: 2.25, mass: 1, grip: 7.8, length: 4.4 },
  { name: 'Tempest Wagon', type: 'Stable', color: '#70dad0', trim: '#ebe392', accel: 12.8, top: 49, steer: 1.99, mass: 1.23, grip: 8.7, length: 4.85 },
];
export type Input = { throttle: number; brake: number; steer: number; drift: boolean; boost: boolean; reset: boolean };
export const neutral: Input = { throttle: 0, brake: 0, steer: 0, drift: false, boost: false, reset: false };
export type TaxiState = Point & {
  vx: number; vz: number; heading: number; steer: number; speed: number; y: number; vy: number; slide: number;
};
type Notice = { title: string; detail: string; kind: 'style' | 'fare' | 'radio' | 'bad'; sequence: number; until: number };
const clamp = (n: number, min: number, max: number) => Math.max(min, Math.min(max, n));
const newTaxi = (): TaxiState => ({ ...START, vx: 0, vz: 0, heading: 0, steer: 0, speed: 0, y: 0, vy: 0, slide: 0 });

export class Shift {
  readonly tune;
  readonly traffic;
  readonly pulse = newPulse();
  readonly taxi = newTaxi();
  previous = newTaxi();
  offers = candidates(START, []);
  recent: number[] = [];
  discoveries = new Set<string>();
  fare: Fare | null = null;
  patience = 0;
  boarding = 0;
  clock = 60;
  elapsed = 0;
  total = 0;
  tips = 0;
  tripTips = 0;
  added = 0;
  deliveries = 0;
  collisions = 0;
  driven = 0;
  expected = 0;
  actual = 0;
  tripDistance = 0;
  expectedTrip = 0;
  grace = 0;
  ended = false;
  notice: Notice | null = null;
  lastFare: ReturnType<typeof payout> | null = null;
  collisionAge = 99;
  private sequence = 0;
  private driftTime = 0;
  private driftLoad = 0;
  private driftLock = false;
  private lastBrake = false;
  private lastThrottle = false;
  private brakeRelease = -99;
  private boostHeld = false;
  private resetFor = 0;
  private resetUsed = false;
  private previousMiss = -99;
  private cleanTime = 0;
  private airTime = 0;
  private cutIndex = -1;
  private cutSide = 0;
  private checkpoint: Point = START;

  constructor(readonly taxiId = 1, readonly seed = 413, density = 35) {
    this.tune = TAXIS[taxiId] ?? TAXIS[1];
    this.traffic = createTraffic(seed, density);
  }
  get goal() {
    return this.fare?.target ?? this.offers.reduce((best, offer) => distance(this.taxi, offer) < distance(this.taxi, best) ? offer : best);
  }
  get route() { return routeTo(this.taxi, this.goal); }
  get efficiency() { return this.actual ? Math.min(100, Math.round(100 * this.expected / this.actual)) : 0; }
  get deliveryRange() { return !!this.fare && distance(this.taxi, this.fare.target) < DROP_RADIUS; }
  announce(title: string, detail: string, kind: Notice['kind'], time = 2.25) {
    this.notice = { title, detail, kind, sequence: ++this.sequence, until: this.elapsed + time };
  }
  private style(kind: Style, value: number) {
    const points = awardStyle(this.pulse, kind, value);
    if (!points) return;
    const tip = points + (this.fare?.guest.likes === kind ? 100 : 0);
    this.tips += tip;
    this.total += tip;
    if (this.fare) this.tripTips += tip;
    if (!this.notice || this.notice.kind === 'style' || this.elapsed > this.notice.until - 0.6)
      this.announce(kind, '+' + tip + ' STYLE', 'style', 1.6);
  }
  private impact(speed: number) {
    if (speed < 2.8 || this.collisionAge < 0.55) return;
    this.collisions++;
    this.collisionAge = 0;
    this.cleanTime = 0;
    this.driftTime = this.driftLoad = 0;
    breakPulse(this.pulse, speed > 14);
    this.announce('Impact', 'Pulse interrupted', 'bad', 1);
  }
  private recover() {
    Object.assign(this.taxi, newTaxi(), this.checkpoint);
    this.previous = { ...this.taxi };
    this.clock = Math.max(0, this.clock - 3);
    this.total = Math.max(0, this.total - 150);
    this.cutIndex = -1;
    this.airTime = 0;
    this.driftTime = this.driftLoad = 0;
    this.cleanTime = 0;
    breakPulse(this.pulse, true);
    this.announce('Back on the road', '−3 SEC   /   −150 PTS', 'bad');
  }
  step(input: Input) {
    if (this.ended) return;
    const dt = DT, car = this.taxi, tune = this.tune;
    this.previous = { ...car };
    this.elapsed += dt;
    this.collisionAge += dt;
    updatePulse(this.pulse, dt, input.boost && !this.boostHeld);
    this.boostHeld = input.boost;
    this.resetFor = input.reset ? this.resetFor + dt : 0;
    if (!input.reset) this.resetUsed = false;
    if (this.resetFor > 1.25 && !this.resetUsed && car.speed < 3) {
      this.recover();
      this.resetUsed = true;
    }

    const side = Math.cos(car.heading), front = Math.sin(car.heading);
    let along = car.vx * front + car.vz * side;
    let across = car.vx * side - car.vz * front;
    const offRoad = Math.abs(car.x - nearest(car.x, X_ROADS)) > ROAD_WIDTH / 2
      && Math.abs(car.z - nearest(car.z, Z_ROADS)) > ROAD_WIDTH / 2;
    const drift = input.drift && Math.abs(along) > 9.6 && !this.driftLock
      && (Math.abs(input.steer) > .19 || Math.abs(car.slide) > .16);
    const steerGain = Math.min(1, Math.abs(along) / 5) * (1 - 0.59 * clamp(Math.abs(along) / tune.top, 0, 1));
    car.steer += (input.steer - car.steer) * Math.min(1, dt * 10);
    car.heading += car.steer * tune.steer * steerGain * dt * (drift ? 1.84 : 1) * (along < 0 ? -1 : 1) * (car.y > 0 ? 0.35 : 1);

    const brake = input.brake > 0.2;
    const throttle = input.throttle > 0.2;
    if (this.lastBrake && !brake && Math.abs(along) < 2.5) this.brakeRelease = this.elapsed;
    if (throttle && !this.lastThrottle && !brake && this.elapsed - this.brakeRelease < 0.22) {
      along += 3.8;
      this.brakeRelease = -99;
      this.style('Surge start', 90);
    }
    if (brake && !this.lastBrake && drift && this.driftTime > 0.22) this.driftLock = true;
    if (!input.drift) this.driftLock = false;
    if (throttle && !this.lastThrottle && this.driftLock) {
      this.style('Grip turn', 120);
      this.driftLock = false;
    }
    this.lastBrake = brake;
    this.lastThrottle = throttle;

    if (brake && along > 0.24) along = Math.max(0.23, along - input.brake * 27 * dt);
    else if (throttle) along += tune.accel * input.throttle * dt * (1 - 0.4 * clamp(along / tune.top, 0, 1));
    else if (brake) along -= 7.2 * input.brake * dt;
    if (this.pulse.active > 0 && along >= 0) along += 16 * dt;
    const drag = (offRoad ? 0.48 : 0.12) + (drift ? 0.22 : input.drift ? 3.8 : 0);
    along *= Math.exp(-drag * dt);
    if (!brake && !throttle && !this.pulse.active) along *= Math.exp(-0.22 * dt);
    if (input.drift && !drift && Math.abs(along) < 0.9) along = 0;
    along = clamp(along, -9, tune.top + (this.pulse.active ? 8 : 0));
    const newFront = Math.sin(car.heading), newSide = Math.cos(car.heading);
    const yaw = Math.atan2(front * newSide - side * newFront, front * newFront + side * newSide);
    across = (across + Math.sin(yaw) * along) * Math.exp(-(drift ? 1.45 : tune.grip * (offRoad ? 0.75 : 1)) * dt);
    car.slide = Math.atan2(across, Math.max(1, Math.abs(along)));
    car.vx = newFront * along + newSide * across;
    car.vz = newSide * along - newFront * across;
    car.x += car.vx * dt;
    car.z += car.vz * dt;
    car.speed = Math.hypot(car.vx, car.vz);
    for (const b of BUILDINGS) {
      const dx = car.x - b.x, dz = car.z - b.z;
      const px = b.width / 2 + 1.13 - Math.abs(dx), pz = b.depth / 2 + 1.13 - Math.abs(dz);
      if (px <= 0 || pz <= 0) continue;
      if (px < pz) {
        car.x += (dx >= 0 ? 1 : -1) * px;
        this.impact(Math.abs(car.vx));
        car.vx *= -0.22;
        car.vz *= 0.73;
      } else {
        car.z += (dz >= 0 ? 1 : -1) * pz;
        this.impact(Math.abs(car.vz));
        car.vz *= -0.22;
        car.vx *= 0.73;
      }
    }
    if (car.x < BOUNDS.west) this.recover();
    if (car.x > BOUNDS.east) {
      this.impact(Math.abs(car.vx)); car.x = BOUNDS.east; car.vx *= -0.35;
    }
    if (car.z < BOUNDS.south || car.z > BOUNDS.north) {
      this.impact(Math.abs(car.vz)); car.z = clamp(car.z, BOUNDS.south, BOUNDS.north); car.vz *= -0.35;
    }
    if (!offRoad && car.speed < 12 && car.x > -136 && this.collisionAge > 1 && this.elapsed % 1 < dt)
      this.checkpoint = { x: car.x, z: car.z };

    advanceTraffic(this.traffic, car, dt);
    for (const other of this.traffic) {
      const dx = car.x - other.x, dz = car.z - other.z;
      const fs = Math.sin(other.heading), fc = Math.cos(other.heading);
      const longitudinal = dx * fs + dz * fc, lateral = dx * fc - dz * fs;
      const gap = Math.hypot(dx, dz);
      if (car.y < 1.25 && Math.abs(longitudinal) < 3.4 && Math.abs(lateral) < 1.92) {
        const strength = Math.hypot(car.vx - fs * other.speed, car.vz - fc * other.speed);
        const n = lateral >= 0 ? 1 : -1;
        const push = (1.92 - Math.abs(lateral)) * n;
        car.x += fc * push;
        car.z -= fs * push;
        if (other.cooldown === 0 || strength > 10) {
          other.shoveX = -fc * push * tune.mass;
          other.shoveZ = fs * push * tune.mass;
          car.vx *= 0.57;
          car.vz *= 0.57;
          this.impact(strength);
        }
        other.cooldown = 1.3;
      } else if (other.relativeZ * longitudinal < 0 && gap < 4.5 && gap > 2 && car.speed > 13.9 && other.cooldown === 0 && car.y < 1.3 && this.collisionAge > 0.55) {
        this.style('Near miss', 135);
        if (this.elapsed - this.previousMiss < 0.7) this.style('Thread the needle', 180);
        this.previousMiss = this.elapsed;
        other.cooldown = 4;
      }
      other.relativeZ = longitudinal;
    }

    if (drift && Math.abs(car.slide) > 0.15 && this.collisionAge > 0.5 && car.y === 0) {
      this.driftTime += dt;
      this.driftLoad += car.speed * Math.abs(car.slide) * dt;
    } else if (!drift && this.driftTime) {
      if (this.driftTime > 0.38 && this.collisionAge > 0.6) this.style('Drift', Math.round(90 + Math.min(290, this.driftLoad * 9)));
      this.driftTime = this.driftLoad = 0;
    }

    car.speed = Math.hypot(car.vx, car.vz);
    this.shortcuts();
    if (car.vy !== 0 || car.y > 0) {
      this.airTime += dt;
      car.y += car.vy * dt;
      car.vy -= dt * 13.5;
      if (car.y <= 0) {
        car.vy = car.y = 0;
        if (this.airTime > 0.35 && Math.abs(car.slide) < 0.43 && this.collisionAge > this.airTime) this.style('Airtime', 200);
        this.airTime = 0;
      }
    }
    if (this.fare && car.speed > 20 && this.collisionAge > 1 && !offRoad) {
      this.cleanTime += dt;
      if (this.cleanTime >= 10) {
        this.style('Clean sector', 215);
        this.cleanTime = 0;
      }
    } else this.cleanTime = 0;

    const moving = Math.min(1.5, distance(this.previous, car));
    this.driven += moving;
    if (this.fare) this.tripDistance += moving;
    if (this.boarding > 0) this.boarding = Math.max(0, this.boarding - dt);
    else this.timers();
    if (!this.ended) this.resolveFare();
  }
  private shortcuts() {
    const car = this.taxi;
    for (const [i, cut] of SHORTCUTS.entries()) {
      if (Math.abs(car.z - cut.a.z) > 5.5) {
        if (this.cutIndex === i) this.cutIndex = -1;
        continue;
      }
      const a = cut.a.x, b = cut.b.x, mid = (a + b) / 2;
      if (cut.ramp && car.speed > 13 && car.y === 0 && car.vy === 0 && (this.previous.x - mid) * (car.x - mid) < 0)
        car.vy = 4.7;
      if (car.x > b + 4 || car.x < a - 4) continue;
      const enter = Math.abs(car.x - a) < 3 ? 1 : Math.abs(car.x - b) < 3 ? -1 : 0;
      if (!enter) continue;
      if (this.cutIndex === i && enter !== this.cutSide) {
        if (!this.discoveries.has(cut.name)) {
          this.discoveries.add(cut.name);
          this.style('Shortcut', 350);
        }
        this.cutIndex = -1;
      } else {
        this.cutIndex = i;
        this.cutSide = enter;
      }
    }
  }
  private timers() {
    const oldClock = this.clock;
    this.clock = Math.max(0, this.clock - DT);
    if (this.fare) this.patience -= DT;
    if (this.clock === 0) {
      if (oldClock > 0 && this.deliveryRange) this.grace = 2;
      this.grace -= DT;
      if (this.grace <= 0 || !this.deliveryRange) this.ended = true;
    }
  }
  private resolveFare() {
    const car = this.taxi;
    if (!this.fare) {
      if (car.speed >= 1.4 || car.y > 0.05) return;
      const fare = this.offers.find(f => distance(f, car) < PICKUP_RADIUS);
      if (!fare) return;
      this.fare = fare;
      this.boarding = 0.65;
      this.patience = fare.target.par;
      this.tripTips = this.tripDistance = 0;
      const route = routeTo(fare, fare.target);
      this.expectedTrip = route.reduce((d, p, i) => d + distance(p, i ? route[i - 1] : fare), 0);
      this.announce(fare.guest.name + ' boarded', fare.guest.line, 'radio', 3.8);
      return;
    }
    const error = distance(car, this.fare.target);
    if (this.patience < -2) {
      this.announce('Fare expired', this.fare.guest.name + ' called another cab.', 'bad');
      this.clearFare();
    } else if (error < DROP_RADIUS && car.speed < 2.2 && car.y < 0.05 && !this.boarding) {
      if (error < 2.2) this.style('Precision stop', 100);
      const award = payout(this.fare.tier, this.patience, this.fare.target.par, error, this.tripTips);
      this.lastFare = award;
      this.total += award.total - award.tips;
      this.added += award.time;
      this.deliveries++;
      this.clock = Math.min(90, this.clock + award.time);
      this.grace = 0;
      this.expected += this.expectedTrip;
      this.actual += this.tripDistance;
      if (!this.pulse.active) this.pulse.charge = Math.min(1, this.pulse.charge + 0.34);
      this.announce(award.grade + ' drop', '+' + award.total.toLocaleString('en-US') + ' PTS   /   +' + award.time + ' SEC', 'fare', 3.2);
      this.clearFare();
    }
  }
  private clearFare() {
    if (this.fare) this.recent = [this.fare.id, ...this.recent].slice(0, 6);
    this.fare = null;
    this.boarding = 0;
    this.offers = candidates(this.taxi, this.recent);
  }
}
