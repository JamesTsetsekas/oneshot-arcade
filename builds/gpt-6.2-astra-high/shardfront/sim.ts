export type Kind =
  | "core"
  | "bay"
  | "grid"
  | "tap"
  | "worker"
  | "scout"
  | "guard"
  | "lancer";
export type Point = { x: number; z: number };
type Spec = {
  name: string;
  hp: number;
  ore: number;
  flux: number;
  time: number;
  speed: number;
  damage: number;
  range: number;
  r: number;
  supply: number;
};
export const specs: Record<Kind, Spec> = {
  core: {
    name: "Core Relay",
    hp: 820,
    ore: 240,
    flux: 0,
    time: 20,
    speed: 0,
    damage: 6,
    range: 6,
    r: 2,
    supply: 0,
  },
  bay: {
    name: "Assembly Bay",
    hp: 440,
    ore: 95,
    flux: 0,
    time: 10,
    speed: 0,
    damage: 0,
    range: 0,
    r: 1.5,
    supply: 0,
  },
  grid: {
    name: "Grid Pylon",
    hp: 240,
    ore: 55,
    flux: 0,
    time: 6,
    speed: 0,
    damage: 0,
    range: 0,
    r: 0.9,
    supply: 0,
  },
  tap: {
    name: "Flux Tap",
    hp: 200,
    ore: 70,
    flux: 0,
    time: 8,
    speed: 0,
    damage: 0,
    range: 0,
    r: 1,
    supply: 0,
  },
  worker: {
    name: "Fabricator",
    hp: 48,
    ore: 30,
    flux: 0,
    time: 5,
    speed: 2.3,
    damage: 0,
    range: 0,
    r: 0.43,
    supply: 1,
  },
  scout: {
    name: "Kestrel",
    hp: 70,
    ore: 45,
    flux: 0,
    time: 6,
    speed: 3.8,
    damage: 5,
    range: 4,
    r: 0.48,
    supply: 1,
  },
  guard: {
    name: "Bulwark",
    hp: 112,
    ore: 45,
    flux: 0,
    time: 6,
    speed: 1.9,
    damage: 13,
    range: 4.4,
    r: 0.55,
    supply: 2,
  },
  lancer: {
    name: "Arc Lancer",
    hp: 145,
    ore: 75,
    flux: 15,
    time: 9,
    speed: 1.65,
    damage: 24,
    range: 6.6,
    r: 0.65,
    supply: 3,
  },
};
export const chorus: Record<Kind, Spec> = {
  ...specs,
  core: { ...specs.core, name: "Heartgrove" },
  bay: { ...specs.bay, name: "Brood Hollow" },
  grid: { ...specs.grid, name: "Root Node" },
  worker: { ...specs.worker, name: "Tender", speed: 2.6 },
  scout: { ...specs.scout, name: "Glimmerwing", speed: 4.6, damage: 3 },
  guard: {
    ...specs.guard,
    name: "Thornling",
    hp: 102,
    ore: 35,
    speed: 2.85,
    damage: 17,
    range: 1.4,
    time: 5,
  },
  lancer: {
    ...specs.lancer,
    name: "Sporecaster",
    hp: 120,
    speed: 2.1,
    range: 5.9,
    damage: 21,
    time: 7,
  },
};
export const islands = [
  { x: 0, z: 0, rx: 15, rz: 12 },
  { x: 11, z: -17, rx: 7, rz: 7 },
  { x: 24, z: -30, rx: 15, rz: 12 },
];
export const bridges = [
  [
    { x: 6, z: -8 },
    { x: 9.5, z: -13 },
  ],
  [
    { x: 13, z: -21 },
    { x: 17, z: -24 },
  ],
  [
    { x: 12, z: -4 },
    { x: 24, z: -19 },
  ],
];
export const ores = [
    { x: 6, z: -4 },
    { x: 18, z: -26 },
    { x: 9, z: -18 },
  ],
  vents = [
    { x: -5, z: -4 },
    { x: 29, z: -26 },
    { x: 13, z: -15 },
  ];
export const watch = { x: 10, z: -15 };
export const dist = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.z - b.z);
export function region(p: Point) {
  return islands.findIndex(
    (i) => ((p.x - i.x) / i.rx) ** 2 + ((p.z - i.z) / i.rz) ** 2 < 0.91,
  );
}
export function walk(p: Point) {
  return (
    region(p) >= 0 ||
    bridges.some(([a, b]) => {
      let dx = b.x - a.x,
        dz = b.z - a.z,
        t = Math.max(
          0,
          Math.min(
            1,
            ((p.x - a.x) * dx + (p.z - a.z) * dz) / (dx * dx + dz * dz),
          ),
        );
      return dist(p, { x: a.x + dx * t, z: a.z + dz * t }) < 1.45;
    })
  );
}
export type Entity = Point & {
  id: number;
  t: Kind;
  side: number;
  hp: number;
  build: number;
  job: string;
  path: Point[];
  target: number;
  load: number;
  clock: number;
  cd: number;
  angle: number;
  queue: Kind[];
  progress: number;
  rally?: Point;
  brace: boolean;
};
export type Command = {
  side: number;
  ids: number[];
  action:
    | "move"
    | "attack"
    | "mine"
    | "train"
    | "build"
    | "stop"
    | "brace"
    | "rally"
    | "research";
  focus?: number;
  point?: Point;
  kind?: Kind;
  append?: boolean;
};
export function route(a: Point, b: Point): Point[] {
  if (!walk(b)) return [];
  let r = region(a),
    s = region(b);
  if (r === s && r >= 0) return [b];
  const nodes = [a, b, ...bridges.flat()];
  const prev = [-1],
    q = [0];
  while (q.length) {
    const i = q.shift()!;
    if (i === 1) break;
    for (let j = 1; j < nodes.length; j++) {
      if (prev[j] !== undefined) continue;
      let u = nodes[i],
        v = nodes[j],
        n = Math.ceil(dist(u, v) * 2);
      if (
        Array.from({ length: n }, (_, k) =>
          walk({
            x: u.x + ((v.x - u.x) * (k + 1)) / n,
            z: u.z + ((v.z - u.z) * (k + 1)) / n,
          }),
        ).every(Boolean)
      ) {
        prev[j] = i;
        q.push(j);
      }
    }
  }
  if (prev[1] === undefined) return [];
  let out: Point[] = [];
  for (let i = 1; i > 0; i = prev[i]) out.unshift({ ...nodes[i] });
  return out;
}
export class Match {
  ents: Entity[] = [];
  bank = [
    { ore: 195, flux: 20 },
    { ore: 145, flux: 20 },
  ];
  stats = [
    { mined: 0, made: 0, lost: 0 },
    { mined: 0, made: 0, lost: 0 },
  ];
  nodes = [4000, 4000, 1500];
  tech = [0, 0];
  research = [0, 0];
  tick = 0;
  next = 1;
  winner = -1;
  owner = -1;
  channel = 0;
  channelSide = -1;
  alert = "";
  shots: { a: Point; b: Point; side: number; tick: number }[] = [];
  log: { tick: number; command: Command }[] = [];
  spec(t: Kind, side: number) {
    return (this.faction !== side ? chorus : specs)[t];
  }
  constructor(
    public difficulty = 1,
    public faction = 0,
  ) {
    for (let s = 0; s < 2; s++) {
      let p = (x: number, z: number) =>
        s ? { x: 24 - x, z: -30 - z } : { x, z };
      this.spawn(s, "core", p(-2, 0));
      this.spawn(s, "bay", p(3.5, 3.5));
      this.spawn(s, "grid", p(-5, 4));
      for (let i = 0; i < 6; i++) {
        let e = this.spawn(s, "worker", p(1 + i * 0.63, -1.3 - (i % 2)));
        e.job = "mine";
        e.target = s;
        e.clock = i * 4;
      }
      this.spawn(s, "scout", p(-0.4, 4.9));
      for (let i = 0; i < 3; i++)
        this.spawn(s, "guard", p(3 + i * 1.3, 0.9 + (i % 2) * 0.6));
    }
  }
  spawn(side: number, t: Kind, p: Point) {
    let e: Entity = {
      ...p,
      id: this.next++,
      side,
      t,
      hp: this.spec(t, side).hp,
      build: 0,
      job: "idle",
      path: [],
      target: -1,
      load: 0,
      clock: 0,
      cd: 0,
      angle: 0.5,
      queue: [],
      progress: 0,
      brace: false,
    };
    this.ents.push(e);
    return e;
  }
  cap(s: number) {
    return this.ents.reduce(
      (v, e) =>
        v +
        (e.side === s && !e.build
          ? e.t === "core"
            ? 16
            : e.t === "grid"
              ? 12
              : 0
          : 0),
      0,
    );
  }
  used(s: number) {
    return this.ents.reduce(
      (v, e) => v + (e.side === s ? specs[e.t].supply : 0),
      0,
    );
  }
  visible(s: number, p: Point) {
    return (
      (this.owner === s && dist(watch, p) < 10) ||
      this.ents.some(
        (e) => e.side === s && dist(e, p) < (e.t === "scout" ? 12 : 8),
      )
    );
  }
  canBuild(t: Kind, p: Point, s: number) {
    return (
      ["tap", "core", "grid", "bay"].includes(t) &&
      region(p) >= 0 &&
      this.ents.some(
        (e) => e.side === s && e.t === "worker" && dist(e, p) < 12,
      ) &&
      !this.ents.some(
        (e) =>
          !specs[e.t].speed && dist(e, p) < specs[e.t].r + specs[t].r + 0.35,
      ) &&
      (t !== "tap" || vents.some((v) => dist(v, p) < 2))
    );
  }
  command(c: Command) {
    if (this.winner >= 0) return "Match complete";
    let es = this.ents.filter(
      (e) => e.side === c.side && c.ids.includes(e.id) && !e.build,
    );
    if (!es.length) return "Select an available unit";
    let p = c.point,
      t = c.kind,
      b = this.bank[c.side],
      e = es[0];
    if (c.action === "research") {
      if (
        e.t !== "grid" ||
        !this.ents.some((u) => u.side === c.side && u.t === "tap" && !u.build)
      )
        return "Requires a Grid Pylon and active Flux Tap";
      if (this.tech[c.side] || this.research[c.side])
        return "Calibration already active";
      if (b.ore < 65 || b.flux < 20) return "Requires 65 ore and 20 flux";
      b.ore -= 65;
      b.flux -= 20;
      this.research[c.side] = 240;
    } else if (c.action === "train" || c.action === "build") {
      if (!t) return "Unknown blueprint";
      let d = this.spec(t, c.side);
      if (
        c.action === "train" &&
        !(
          (e.t === "core" && t === "worker") ||
          (e.t === "bay" && ["guard", "scout", "lancer"].includes(t))
        )
      )
        return "Requires a production structure";
      if (
        c.action === "build" &&
        (!p ||
          !es.some((u) => u.t === "worker") ||
          !this.canBuild(t, p, c.side))
      )
        return t === "tap"
          ? "Place on a marked flux vent near a worker"
          : "Place on clear ground near a worker";
      if (e.queue.length >= 5) return "Queue full";
      if (b.ore < d.ore || b.flux < d.flux) return "Insufficient resources";
      b.ore -= d.ore;
      b.flux -= d.flux;
      if (c.action === "train") e.queue.push(t);
      else {
        let n = this.spawn(c.side, t, p!);
        n.build = d.time * 20;
        n.hp = 1;
      }
    } else
      for (const u of es) {
        if (c.action === "rally" && p && walk(p)) {
          u.rally = p;
          continue;
        }
        if (!specs[u.t].speed) continue;
        if (c.action === "brace") {
          if (u.t === "guard") u.brace = !u.brace;
          continue;
        }
        if (c.action === "stop") {
          u.path = [];
          u.job = "idle";
          continue;
        }
        if (!p || !walk(p)) continue;
        u.brace = false;
        if (c.action === "mine" && u.t === "worker") {
          u.job = "mine";
          u.target = ores.reduce(
            (k, v, i) => (dist(v, p) < dist(ores[k], p) ? i : k),
            0,
          );
          u.path = [];
          continue;
        }
        let dest = p;
        if (es.length > 1) {
          let i = es.indexOf(u),
            q = {
              x: p.x + ((i % 4) - 1.5) * 1.1,
              z: p.z + Math.floor(i / 4) * 1.1,
            };
          if (walk(q)) dest = q;
        }
        const path = route(
          c.append && u.path.length ? u.path[u.path.length - 1] : u,
          dest,
        );
        if (path.length) {
          u.job = c.action === "attack" ? "attack" : "move";
          u.target =
            c.focus &&
            this.ents.some(
              (a) =>
                a.id === c.focus &&
                a.side !== u.side &&
                this.visible(u.side, a),
            )
              ? c.focus
              : -1;
          u.path = c.append ? [...u.path, ...path] : path;
        }
      }
    if (c.side === 0)
      this.log.push({ tick: this.tick, command: structuredClone(c) });
    return "";
  }
  move(e: Entity, p: Point) {
    let dx = p.x - e.x,
      dz = p.z - e.z,
      d = Math.hypot(dx, dz),
      v = this.spec(e.t, e.side).speed / 20;
    if (d < v + 0.08) return true;
    e.x += (v * dx) / d;
    e.z += (v * dz) / d;
    e.angle = Math.atan2(dx, dz);
    return false;
  }
  step() {
    if (this.winner >= 0) return;
    this.tick++;
    for (let s = 0; s < 2; s++)
      if (this.research[s] > 0 && --this.research[s] === 0) {
        this.tech[s] = 1;
        if (!s) this.alert = "Calibration complete · damage +10%";
      }
    this.shots = this.shots.filter((s) => s.tick > this.tick - 7);
    for (const e of this.ents) {
      if (e.hp <= 0) continue;
      let d = this.spec(e.t, e.side);
      if (
        this.faction !== e.side &&
        e.t === "guard" &&
        e.brace &&
        this.tick % 10 === 0
      )
        e.hp = Math.min(d.hp, e.hp + 2);
      if (e.build) {
        e.hp = Math.min(d.hp, e.hp + d.hp / (d.time * 20));
        e.build--;
        continue;
      }
      if (e.queue.length) {
        let t = e.queue[0];
        if (
          this.used(e.side) + specs[t].supply <= this.cap(e.side) &&
          ++e.progress >= this.spec(t, e.side).time * 20
        ) {
          let n = this.spawn(e.side, t, {
            x: e.x + Math.cos(this.next * 2) * 2,
            z: e.z + Math.sin(this.next * 2) * 2,
          });
          e.queue.shift();
          e.progress = 0;
          this.stats[e.side].made++;
          if (e.rally) {
            n.path = route(n, e.rally);
            n.job = "attack";
          }
        }
      }
      if (e.t === "tap" && this.tick % 30 === 0) this.bank[e.side].flux += 2;
      if (e.job === "mine") {
        let node = ores[e.target],
          base = this.ents
            .filter((u) => u.t === "core" && u.side === e.side && !u.build)
            .sort((a, b) => dist(e, a) - dist(e, b))[0];
        if (!base) continue;
        let dest = e.load ? base : node;
        if (dist(e, dest) > (e.load ? 2.1 : 1.25)) {
          if (!e.path.length) e.path = route(e, dest);
          if (e.path.length && this.move(e, e.path[0])) e.path.shift();
        } else if (++e.clock >= 32) {
          e.clock = 0;
          e.path = [];
          if (e.load) {
            this.bank[e.side].ore += e.load;
            this.stats[e.side].mined += e.load;
            e.load = 0;
          } else {
            e.load = Math.min(7, this.nodes[e.target]);
            this.nodes[e.target] -= e.load;
            if (!e.load) e.job = "idle";
          }
        }
        continue;
      }
      let foe: Entity | undefined;
      if (d.damage && e.job !== "move") {
        let best = d.range + (e.brace ? 2 : 0) + (e.job === "attack" ? 2 : 0);
        for (let u of this.ents) {
          if (u.side === e.side || u.hp <= 0) continue;
          let dd = dist(e, u) - specs[u.t].r;
          if (e.job === "attack" && e.target === u.id && dd < d.range + 3) {
            foe = u;
            break;
          }
          if (dd <= best) {
            best = dd;
            foe = u;
          }
        }
      }
      if (e.cd) e.cd--;
      if (foe) {
        e.angle = Math.atan2(foe.x - e.x, foe.z - e.z);
        if (dist(e, foe) - specs[foe.t].r <= d.range + (e.brace ? 2 : 0)) {
          if (!e.cd) {
            e.cd = e.t === "lancer" ? 26 : 17;
            foe.hp -= d.damage * (this.tech[e.side] ? 1.1 : 1);
            this.shots.push({
              a: { x: e.x, z: e.z },
              b: { x: foe.x, z: foe.z },
              side: e.side,
              tick: this.tick,
            });
            if (foe.t === "core" && foe.side === 0)
              this.alert = "Core Relay under attack";
          }
        } else if (!e.brace) this.move(e, foe);
      } else if (!e.brace && e.path.length && this.move(e, e.path[0])) {
        e.path.shift();
        if (!e.path.length) e.job = "idle";
      }
    }
    for (let i = 0; i < this.ents.length; i++) {
      let a = this.ents[i];
      if (!specs[a.t].speed) continue;
      for (let j = i + 1; j < this.ents.length; j++) {
        let b = this.ents[j];
        if (!specs[b.t].speed) continue;
        let dx = a.x - b.x,
          dz = a.z - b.z,
          d = Math.hypot(dx, dz),
          min = (specs[a.t].r + specs[b.t].r) * 0.86;
        if (d < min) {
          let f = Math.min(0.085, (min - d) / 2) / (d || 1);
          for (let [u, k] of [
            [a, 1],
            [b, -1],
          ] as [Entity, number][]) {
            let p = { x: u.x + (dx || 0.01) * f * k, z: u.z + dz * f * k };
            if (walk(p)) Object.assign(u, p);
          }
        }
      }
    }
    for (let e of this.ents)
      if (e.hp <= 0) {
        this.stats[e.side].lost++;
        if (
          e.t === "core" &&
          !this.ents.some(
            (n) => n !== e && n.t === "core" && n.side === e.side && n.hp > 0,
          )
        )
          this.winner = 1 - e.side;
      }
    this.ents = this.ents.filter((e) => e.hp > 0);
    const sides = new Set(
      this.ents
        .filter((e) => specs[e.t].speed && dist(e, watch) < 3)
        .map((e) => e.side),
    );
    if (sides.size === 1) {
      const s = [...sides][0];
      this.channel = this.channelSide === s ? this.channel + 1 : 1;
      this.channelSide = s;
      if (this.channel >= 60) this.owner = s;
    } else this.channel = 0;
    if (this.tick % 60 === 0) this.ai();
  }
  ai() {
    let army = this.ents.filter((e) => e.side === 1),
      bay = army.find((e) => e.t === "bay"),
      worker = army.find((e) => e.t === "worker"),
      guards = army.filter((e) => e.t === "guard" || e.t === "lancer");
    if (!bay || !worker) return;
    const hq = army.find((e) => e.t === "core"),
      grid = army.find((e) => e.t === "grid" && !e.build);
    if (this.difficulty > 0 && hq) {
      if (this.tick >= 540 && !army.some((e) => e.t === "tap"))
        this.command({
          side: 1,
          ids: [worker.id],
          action: "build",
          kind: "tap",
          point: vents[1],
        });
      if (grid && this.tick >= 900 && !this.tech[1] && !this.research[1])
        this.command({ side: 1, ids: [grid.id], action: "research" });
      if (army.filter((e) => e.t === "worker").length < 7 && !hq.queue.length)
        this.command({
          side: 1,
          ids: [hq.id],
          action: "train",
          kind: "worker",
        });
      const threat = this.ents.find(
        (e) => !e.side && this.visible(1, e) && dist(e, hq) < 8,
      );
      if (threat && guards.length)
        this.command({
          side: 1,
          ids: guards.filter((e) => dist(e, hq) < 14).map((e) => e.id),
          action: "attack",
          point: { x: threat.x, z: threat.z },
          focus: threat.id,
        });
    }
    if (this.used(1) + 2 > this.cap(1)) {
      const spots = [
        { x: 29, z: -33 },
        { x: 26, z: -35 },
        { x: 21, z: -35 },
        { x: 18, z: -31 },
      ];
      let p = spots.find((p) => this.canBuild("grid", p, 1));
      if (p)
        this.command({
          side: 1,
          ids: [worker.id],
          action: "build",
          kind: "grid",
          point: p,
        });
    }
    if (
      !bay.queue.length &&
      this.tick % (this.difficulty === 2 ? 60 : this.difficulty ? 120 : 240) ===
        0
    )
      this.command({
        side: 1,
        ids: [bay.id],
        action: "train",
        kind:
          this.difficulty > 0 &&
          this.bank[1].flux >= 15 &&
          guards.length % 3 === 2
            ? "lancer"
            : "guard",
      });
    if (
      this.tick %
        (this.difficulty === 2 ? 1140 : this.difficulty ? 1500 : 2400) ===
        0 &&
      guards.length >= 5
    )
      this.command({
        side: 1,
        ids: guards.slice(1).map((e) => e.id),
        action: "attack",
        point: { x: -2, z: 0 },
      });
    if (this.tick === 420) {
      let scout = army.find((e) => e.t === "scout");
      if (scout)
        this.command({
          side: 1,
          ids: [scout.id],
          action: "attack",
          point: watch,
        });
    }
  }
}
