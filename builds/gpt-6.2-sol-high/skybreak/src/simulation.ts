import { ammoCaps, clamp, distance, gun, lerp, random, supplies, supply, TAU, weaponIds, weapons, type Ammo, type LootItem, type Point } from "./content.ts";
import { clearPoint, coast, ground, height, landmarks, obstacle, path, props, sites, trace, type Vec3 } from "./world.ts";

export const STEP = 1 / 30;
export const CONTENT_VERSION = "highwake-1";
export type Circle = Point & { r: number };
const stormSchedule = [
  { wait: 43, close: 34, radius: 146, damage: 1.5 },
  { wait: 19, close: 31, radius: 100, damage: 3 },
  { wait: 15, close: 26, radius: 64, damage: 5 },
  { wait: 11, close: 22, radius: 36, damage: 8 },
  { wait: 8, close: 20, radius: 17, damage: 12 },
  { wait: 6, close: 26, radius: 1.5, damage: 25 },
];
const collapseDeadline = 20 + stormSchedule.reduce((sum, phase) => sum + phase.wait + phase.close, 0) + 18;
const finalAnchors = [clearPoint(-21, 12), clearPoint(22, -15), clearPoint(23, 29), clearPoint(-2, 37), clearPoint(-34,-18)];
export const sceneBounds = 245;
const emptyAmmo = (): Record<Ammo, number> => ({ Light: 0, Shell: 0, Heavy: 0, Charge: 0 });

export class Field {
  readonly circles: Circle[];
  current: Circle;
  next: Circle;
  phase = 0;
  time = 43;
  closing = false;
  damage = 0;

  constructor(rng: () => number) {
    const end = finalAnchors[Math.floor(rng() * finalAnchors.length)];
    const start = { x: 0, z: 0, r: 225 };
    this.circles = [start, ...stormSchedule.map((p, i) => {
      const t = (i + 1) / stormSchedule.length;
      return { x: end.x * t, z: end.z * t, r: p.radius };
    })];
    this.current = start;
    this.next = this.circles[1];
  }

  update(age: number) {
    let elapsed = Math.max(0, age);
    for (let i = 0; i < stormSchedule.length; i++) {
      const phase = stormSchedule[i], full = phase.wait + phase.close;
      if (elapsed < full || i === stormSchedule.length - 1) {
        const t = clamp((elapsed - phase.wait) / phase.close, 0, 1);
        const a = this.circles[i], b = this.circles[i + 1];
        this.current = { x: lerp(a.x, b.x, t), z: lerp(a.z, b.z, t), r: lerp(a.r, b.r, t) };
        this.next = b;
        this.phase = i;
        this.closing = elapsed >= phase.wait;
        this.time = Math.max(0, (this.closing ? full : phase.wait) - elapsed);
        this.damage = i === 0 && !this.closing ? 0 : phase.damage;
        return;
      }
      elapsed -= full;
    }
  }
}

export type Input = {
  forward: number; strafe: number; yaw: number; pitch: number; sprint?: boolean; crouch?: boolean;
  jump?: boolean; sail?: boolean; fire?: boolean; ads?: boolean; reload?: boolean; interact?: boolean;
  slot?: number; drop?: boolean; melee?: boolean; aim?: Vec3;
};
export type Mode = "ground" | "fall" | "sail" | "aboard";
export type Actor = Vec3 & {
  id: number; name: string; alive: boolean; yaw: number; pitch: number; vy: number; speed: number;
  mode: Mode; hp: number; aegis: number; reserve: number; stamina: number; lastSprint: number;
  inventory: (LootItem | null)[]; ammo: Record<Ammo, number>; slot: number; lastHit: number;
  attacker: number; attackedAt: number; nextShot: number; reloadUntil: number; useUntil: number; slideUntil: number; nextSlide: number;
  crouch: boolean; ads: boolean; shots: number; hits: number; damage: number; kills: number; storm: number; travel: number;
  deployAt: number; goal: Point; target: number; thinkAt: number; reaction: number; grapple: Vec3 | null;
};
export type Drop = Vec3 & { id: number; type: "ground" | "chest" | "cache" | "capsule"; items: LootItem[]; ammo: Partial<Record<Ammo, number>>; opened: boolean };
export type Signal =
  | { type: "shot"; actor: number; from: Vec3; to: Vec3; weapon: string }
  | { type: "hit"; actor: number; target: number; amount: number; zone: "head" | "torso" | "shield"; broke: boolean; bearing: number }
  | { type: "kill"; actor: number; target: number }
  | { type: "note"; text: string }
  | { type: "loot"; at: Vec3 };
type Projectile = { owner: number; from: Vec3; direction: Vec3; speed: number; max: number; damage: number; traveled: number; weapon: string; ammoHit: boolean };
const names = ["Sable","Tern","Lumen","Cinder","Osprey","Gannet","Mistral","Flint","Saffron","Wren","Bracken","Helio","Vesper","Rook","Kite","Pumice","Oriel","Junco","Sparrow","Cairn","Beryl","Meridian","Sirocco"];
const idle: Input = { forward: 0, strafe: 0, yaw: 0, pitch: 0 };
const eye = (a: Actor) => a.y + (a.crouch ? 1.13 : 1.66);

function makeActor(id: number, p: Point, mode: Mode): Actor {
  return {
    ...p, y: height(p.x,p.z), id, name: id ? names[id - 1] : "Pilot", alive: true, yaw: 0, pitch: 0,
    vy: 0, speed: 0, mode, hp: 100, aegis: 50, reserve: 0, stamina: 5, lastSprint: -10,
    inventory: Array(5).fill(null), ammo: emptyAmmo(), slot: 0, lastHit: -100, attacker: -1, attackedAt: -100, nextShot: 0,
    reloadUntil: 0, useUntil: 0, slideUntil: 0, nextSlide: 0, crouch: false, ads: false, shots: 0, hits: 0,
    damage: 0, kills: 0, storm: 0, travel: 0, deployAt: 0, goal: p, target: -1, thinkAt: 0, reaction: 0, grapple: null,
  };
}
function direction(yaw: number, pitch: number): Vec3 {
  return { x: Math.sin(yaw) * Math.cos(pitch), y: Math.sin(pitch), z: Math.cos(yaw) * Math.cos(pitch) };
}
function toward(a: Vec3, b: Vec3): Vec3 {
  const x = b.x-a.x, y = b.y-a.y, z = b.z-a.z, n = Math.hypot(x,y,z) || 1;
  return { x:x/n, y:y/n, z:z/n };
}
const along = (p: Vec3, v: Vec3, d: number): Vec3 => ({ x:p.x+v.x*d, y:p.y+v.y*d, z:p.z+v.z*d });
const yawTo = (a: Point, b: Point) => Math.atan2(b.x-a.x,b.z-a.z);

function raySphere(origin: Vec3, dir: Vec3, x: number, y: number, z: number, radius: number) {
  const ox = x-origin.x, oy = y-origin.y, oz = z-origin.z;
  const t = ox*dir.x + oy*dir.y + oz*dir.z;
  const d2 = ox*ox + oy*oy + oz*oz - t*t;
  if (t <= 0 || d2 > radius*radius) return Infinity;
  return Math.max(0, t-Math.sqrt(radius*radius-d2));
}

export class Match {
  readonly rng: () => number;
  readonly actors: Actor[];
  readonly player: Actor;
  readonly drops: Drop[] = [];
  readonly field: Field;
  readonly signals: Signal[] = [];
  readonly log: string[] = [];
  readonly history: string[] = [];
  readonly practice: boolean;
  readonly seed: number;
  phase: "staging" | "insertion" | "survival" | "finished";
  time = 0;
  winner: number | null = null;
  placement = 0;
  finishedAt = 0;
  nextDropId = 0;
  capsule = false;
  projectiles: Projectile[] = [];
  ship = { ...path.start, y: 88 };

  constructor(seed: number, practice = false) {
    this.rng = random(seed);
    this.seed = seed;
    this.field = new Field(this.rng);
    this.practice = practice;
    this.phase = practice ? "survival" : "staging";
    const start = clearPoint(-75,-101);
    this.player = makeActor(0, start, practice ? "ground" : "aboard");
    this.actors = [this.player];
    if (practice) {
      this.player.inventory = [gun("wayfarer", 2), gun("breakwater", 1), supply("med", 3), supply("flask", 3), supply("grapple", 3)];
      this.player.hp = 70;
      this.player.ammo = { Light: 120, Shell: 20, Heavy: 30, Charge: 12 };
      for (let i = 0; i < 6; i++) this.actors.push(makeActor(i+1, clearPoint(-94+i*7, -78+(i%2)*3), "ground"));
      for (const [i, id] of weaponIds.entries()) this.addDrop(clearPoint(-88+i*3.3,-96), "ground", [gun(id, i%5)], { [weapons[id].ammo]: weapons[id].mag * 2 });
    } else {
      for (let i = 1; i < 24; i++) {
        const site = sites[(i-1) % sites.length];
        const angle = this.rng() * TAU;
        const p = clearPoint(site.x + Math.cos(angle)*(7+this.rng()*19), site.z + Math.sin(angle)*(7+this.rng()*19));
        const a = makeActor(i, path.start, "aboard");
        a.goal = p;
        a.deployAt = 5.5 + (i % 4) * 2.2 + this.rng() * 5;
        a.thinkAt = i * .041;
        this.actors.push(a);
      }
    }
    for (const [i, site] of [...sites, ...landmarks].entries()) {
      for (const [j, [x,z]] of [[-8,1],[8,3],[-3,-6],[5,-13],[-13,15],[14,0],[0,13]].entries()) {
        const p = clearPoint(site.x + x, site.z + z);
        const id = weaponIds[(i*3 + j + Math.floor(this.rng()*4)) % weaponIds.length];
        const rarity = this.rollTier();
        const rounds = weapons[id].mag * 2;
        if (j === 2 || j === 4) {
          this.addDrop(p, "chest", [gun(id, Math.min(3,rarity+1)), supply(j === 2 ? "flask" : "med",2)], { [weapons[id].ammo]: rounds });
        } else {
          this.addDrop(p, "ground", [j === 5 ? supply("cell") : j === 6 ? supply("grapple",2) : gun(id,rarity)], { [weapons[id].ammo]: rounds });
        }
      }
    }
  }

  rollTier() {
    const n = this.rng();
    return n < .53 ? 0 : n < .82 ? 1 : n < .96 ? 2 : 3;
  }

  addDrop(p: Point, type: Drop["type"], items: LootItem[], ammo: Drop["ammo"] = {}) {
    const drop = { ...p, y: ground(p.x,p.z), id: this.nextDropId++, type, items, ammo, opened: type === "ground" };
    this.drops.push(drop);
    return drop;
  }

  get activeCount() { return this.actors.reduce((n, a) => n + Number(a.alive), 0); }
  get stormAge() { return this.time - 20; }
  get occupied() { return this.player.inventory[this.player.slot]; }
  get outside() { return !this.practice && this.field.damage > 0 && distance(this.player, this.field.current) > this.field.current.r; }

  closest(a: Actor, range = 3.5) {
    let result: Drop | undefined;
    let best = range;
    for (const d of this.drops) {
      if (Math.abs(d.y-a.y) > 2 || (d.opened && !d.items.length && !Object.values(d.ammo).some(Boolean))) continue;
      const gap = distance(a,d);
      if (gap < best) { best = gap; result = d; }
    }
    return result;
  }

  step(input: Input = idle) {
    if (this.phase === "finished") return;
    this.time += STEP;
    if (!this.practice) {
      if (this.time >= 4 && this.phase === "staging") {
        this.phase = "insertion";
        this.signals.push({ type:"note", text:"Transit is open · choose your drop" });
      }
      if (this.phase === "insertion" && this.time >= 20) this.phase = "survival";
      const p = clamp((this.time-4)/16, 0, 1);
      this.ship = { x:lerp(path.start.x,path.end.x,p), z:lerp(path.start.z,path.end.z,p), y:88 };
      this.field.update(this.stormAge);
      if (this.field.phase >= 2 && !this.capsule) {
        this.capsule = true;
        const at = clearPoint(this.field.next.x+16, this.field.next.z+5);
        this.addDrop(at,"capsule",[gun("longwake",4), supply("flask",3)],{ Heavy:30 });
        this.signals.push({ type:"note", text:"Prototype capsule detected · check the map" });
      }
    }
    for (const a of this.actors) {
      if (!a.alive) {
        if (this.practice && a.id > 0 && this.time-a.lastHit > 3.5) {
          Object.assign(a,makeActor(a.id, a.goal,"ground"));
        }
        continue;
      }
      this.updateActor(a, a.id === 0 ? input : this.brain(a));
    }
    this.moveProjectiles();
    if (!this.practice && this.time > collapseDeadline && this.activeCount > 1) this.resolveCollapse();
    if (!this.practice && this.activeCount <= 1) this.finish();
  }

  private resolveCollapse() {
    const survivors = this.actors.filter(a => a.alive).sort((a, b) =>
      distance(a, this.field.current) - distance(b, this.field.current) || b.hp - a.hp || a.id - b.id
    );
    const playerRank = survivors.indexOf(this.player);
    if (playerRank > 0) { this.placement = playerRank+1; this.finishedAt = this.time; }
    for (const a of survivors.slice(1)) {
      this.damageActor(a, a.hp, -1, "torso");
    }
  }

  finish() {
    this.winner = this.actors.find(a => a.alive)?.id ?? this.actors.reduce((a,b) => a.lastHit > b.lastHit ? a : b).id;
    if (!this.placement) {
      this.placement = this.winner === 0 ? 1 : this.activeCount + 1;
      this.finishedAt = this.time;
    }
    this.phase = "finished";
  }

  private brain(a: Actor): Input {
    if (this.practice) return { ...idle, yaw: yawTo(a,this.player) };
    if (a.mode === "aboard") return { ...idle, yaw: yawTo(this.ship,a.goal), jump: this.time >= a.deployAt };
    if (a.mode !== "ground") return { ...idle, yaw: yawTo(a,a.goal), forward: distance(a,a.goal) > 3 ? 1 : 0, sail: a.mode === "fall" && a.y-ground(a.x,a.z) < 30 };
    const field = this.field;
    const hasGun = a.inventory.some(item => item?.kind === "weapon");
    const nearingStorm = distance(a, field.next) > field.next.r - 5 &&
      (field.closing || field.time < 14 || distance(a,field.current) > field.current.r);
    if (a.thinkAt <= this.time) {
      a.thinkAt = this.time + .27 + this.rng() * .23;
      let best = hasGun ? 64 : 23;
      let target = -1;
      for (const other of this.actors) {
        if (!other.alive || other.id === a.id || other.mode !== "ground") continue;
        const gap = distance(a,other);
        if (gap >= best || (other.crouch && gap > 35)) continue;
        const origin = { x:a.x,y:eye(a),z:a.z }, to = { x:other.x,y:eye(other)-.35,z:other.z };
        const dir = toward(origin,to), length = Math.hypot(gap, to.y-origin.y);
        if (trace(origin,dir,length,1.35) >= length) { best = gap; target = other.id; }
      }
      if (target !== a.target) a.reaction = this.time + .28 + this.rng() * .44;
      a.target = target;
      if (nearingStorm) {
        const offset = Math.max(1,Math.min(field.next.r*.55,16));
        a.goal = clearPoint(field.next.x + Math.sin(a.id*2.4)*offset,field.next.z + Math.cos(a.id*2.4)*offset);
      } else if ((!hasGun || a.target === -1) && (distance(a,a.goal) < 4 || !hasGun)) {
        let closest = 42;
        for (const drop of this.drops) {
          const gap = distance(a,drop);
          const useful = !hasGun ? drop.items.some(item => item.kind === "weapon") :
            drop.items.some(item => item.kind === "weapon" && item.tier > (a.inventory[0]?.kind === "weapon" ? a.inventory[0].tier : 0));
          if (gap < closest && useful) { a.goal = drop; closest = gap; }
        }
        if (closest === 42 && distance(a,a.goal) < 4) {
          const radius = Math.max(1,Math.min(field.next.r*.72,60)), angle = this.rng()*TAU;
          a.goal = clearPoint(field.next.x + Math.sin(angle)*radius,field.next.z + Math.cos(angle)*radius);
        }
      }
    }
    const target = this.actors[a.target];
    const duel = hasGun && target?.alive && (!nearingStorm || distance(a,target) < 15);
    const yaw = yawTo(a,duel ? target : a.goal);
    let forward = distance(a,a.goal) > 2 ? 1 : 0;
    let strafe = 0;
    if (duel) {
      const gap = distance(a,target);
      forward = gap > 26 ? 1 : gap < 13 ? -.68 : .18;
      strafe = Math.sin(this.time*1.55+a.id) > 0 ? .74 : -.74;
    }
    const collide = obstacle(a.x+Math.sin(yaw)*1.7, a.z+Math.cos(yaw)*1.7,a.y+.15,.44);
    const weaponSlot = a.inventory.findIndex(item => item?.kind === "weapon" && (item.mag > 0 || a.ammo[weapons[item.id].ammo] > 0));
    const medSlot = a.inventory.findIndex(item => item?.kind === "supply" && (item.id === "med" && a.hp < 61 || item.id === "flask" && a.reserve < 25));
    const use = !duel && medSlot >= 0;
    const error = duel ? (Math.sin(this.time*2.8+a.id*2) * .035 + (this.rng()-.5)*.035) : 0;
    return {
      yaw: yaw+error, pitch: duel ? Math.atan2(eye(target)-eye(a)-.36,Math.max(1,distance(a,target)))+error*.6 : 0,
      forward, strafe: !duel && collide ? (a.id%2 ? .9 : -.9) : strafe, jump: Boolean(collide) && this.rng() < .07,
      sprint: !duel && !use, ads: Boolean(duel), slot: use ? medSlot : weaponSlot >= 0 ? weaponSlot : undefined,
      fire: use || Boolean(duel && this.time > a.reaction && this.rng() < .73), reload: !duel && weaponSlot >= 0 && a.inventory[weaponSlot]?.kind === "weapon" && (a.inventory[weaponSlot] as {mag:number}).mag < 3,
      interact: !duel && Boolean(this.closest(a,2.5)),
    };
  }

  private updateActor(a: Actor, input: Input) {
    const now = this.time;
    a.yaw = input.yaw;
    a.pitch = input.pitch;
    a.ads = Boolean(input.ads);
    if (a.mode === "aboard") {
      a.x = this.ship.x; a.z = this.ship.z; a.y = this.ship.y;
      if (this.phase !== "staging" && (input.jump || now >= 20)) {
        a.mode = "fall";
        if (!a.id) this.signals.push({type:"note",text:"Steer with WASD · Z opens your wing-sail"});
      }
      return;
    }
    const floor = ground(a.x,a.z);
    if (a.mode !== "ground") {
      const alt = a.y-floor;
      if (a.mode === "fall" && (input.sail || alt < 16)) a.mode = "sail";
      else if (a.mode === "sail" && input.sail && alt > 21) a.mode = "fall";
      const glide = a.mode === "sail";
      this.move(a,input,glide ? 22 : 17,true);
      a.y -= (glide ? 7.1 : 25) * STEP;
      const landing = ground(a.x,a.z);
      if (a.y <= landing+.12) {
        a.y = landing; a.mode = "ground"; a.vy = 0;
        if (!a.id) this.signals.push({type:"note",text:"Touchdown · find loot and watch the field"});
      }
      return;
    }
    if (input.slot !== undefined && input.slot !== a.slot && input.slot >= 0 && input.slot < 5) {
      a.slot = input.slot;
      a.reloadUntil = 0; a.useUntil = 0;
    }
    const item = a.inventory[a.slot];
    if (a.reloadUntil && now >= a.reloadUntil) {
      a.reloadUntil = 0;
      if (item?.kind === "weapon") {
        const w = weapons[item.id], n = Math.min(w.mag-item.mag,a.ammo[w.ammo]);
        item.mag += n; a.ammo[w.ammo] -= n;
      }
    }
    if (a.useUntil && now >= a.useUntil) {
      a.useUntil = 0;
      if (item?.kind === "supply") {
        if (item.id === "med") a.hp = Math.min(100,a.hp+35);
        if (item.id === "flask") a.reserve = Math.min(50,a.reserve+25);
        if (item.id === "cell") a.lastHit = now - 8;
        if (--item.count === 0) a.inventory[a.slot] = null;
        if (!a.id) this.signals.push({type:"note",text:"Supply applied"});
      }
    }
    if (now-a.lastHit >= 8) a.aegis = Math.min(50,a.aegis+10*STEP);
    if (input.crouch && a.speed > 6 && now > a.nextSlide && a.y < floor+.18) {
      a.slideUntil = now+.66; a.nextSlide = now+1.45;
    }
    const sliding = now < a.slideUntil;
    a.crouch = Boolean(input.crouch || sliding);
    const sprint = input.sprint && !a.crouch && !a.ads && input.forward > .1 && a.stamina > .2;
    if (sprint) { a.stamina = Math.max(0,a.stamina-STEP); a.lastSprint = now; }
    else if (now-a.lastSprint > 1.25) a.stamina = Math.min(5,a.stamina+STEP*1.55);
    const speed = sliding ? 10.2 : a.crouch ? 3.05 : sprint ? 8.6 : a.ads ? 3.6 : 6.1;
    if (input.jump && a.y < floor+.18) {
      const vent = props.find(p => p.type === "vent" && distance(p,a) < 3.1);
      if (vent) { a.y += 29; a.mode = "sail"; return; }
      a.vy = 5.8;
      const ledge = obstacle(a.x+Math.sin(a.yaw)*.85,a.z+Math.cos(a.yaw)*.85,a.y+.2,.35);
      if (ledge && height(ledge.x,ledge.z)+ledge.h-a.y < 1.6) a.vy = 7.9;
    }
    if (a.grapple) {
      const to = toward(a,a.grapple), gap = Math.hypot(distance(a,a.grapple),a.y-a.grapple.y);
      if (gap < 1.2 || obstacle(a.x+to.x,a.z+to.z,a.y+.4,.3)) a.grapple = null;
      else { a.x += to.x*STEP*29; a.z += to.z*STEP*29; a.y += to.y*STEP*29; a.vy = 0; }
    } else {
      this.move(a,sliding ? { ...input,forward:Math.max(.7,input.forward) } : input,speed*(a.useUntil ? .45 : 1)*(height(a.x,a.z)<-1.3 ? .68 : 1),false);
      a.vy -= 18*STEP; a.y += a.vy*STEP;
      const base = ground(a.x,a.z);
      if (a.y <= base) { a.y = base; a.vy = 0; }
    }
    if (input.drop && item) {
      const p = clearPoint(a.x + Math.sin(a.yaw)*2,a.z+Math.cos(a.yaw)*2);
      this.addDrop(p,"ground",[item]);
      a.inventory[a.slot] = null; a.reloadUntil = 0; a.useUntil = 0;
    }
    if (input.interact) {
      const drop = this.closest(a);
      if (drop) this.take(a,drop);
    }
    if (item?.kind === "weapon" && a.inventory[a.slot] === item) {
      if ((input.reload || input.fire && item.mag === 0) && a.ammo[weapons[item.id].ammo] > 0 && item.mag < weapons[item.id].mag && !a.reloadUntil) {
        a.reloadUntil = now + weapons[item.id].reload*(1-.045*item.tier);
      }
      if (input.fire && !a.reloadUntil && item.mag > 0 && now >= a.nextShot) this.fire(a,item,input);
    } else if (item?.kind === "supply" && a.inventory[a.slot] === item && input.fire && !a.useUntil && now >= a.nextShot) {
      if (item.id === "grapple") {
        const dir = direction(a.yaw,a.pitch);
        const origin = { x:a.x,y:eye(a),z:a.z };
        const d = trace(origin,dir,34);
        if (d > 4 && d < 34) {
          const to = along(origin,dir,d-1.2);
          a.grapple = { ...to,y:Math.max(ground(to.x,to.z)+.9,to.y) };
          a.nextShot=now+1;
          if (--item.count === 0) a.inventory[a.slot] = null;
        }
      } else if (item.id === "med" && a.hp < 100 || item.id === "flask" && a.reserve < 50 || item.id === "cell" && a.aegis < 50) {
        a.useUntil = now+supplies[item.id].duration;
      }
    }
    if (input.melee && now >= a.nextShot) {
      a.nextShot = now+.65;
      const aim = direction(a.yaw,0);
      const origin = {x:a.x,y:a.y+1.05,z:a.z};
      const hit = this.cast(a.id,origin,aim,2.8);
      if (hit.actor) this.damageActor(hit.actor,30,a.id,"torso");
    }
    if (!this.practice && this.field.damage > 0 && distance(a,this.field.current) > this.field.current.r) this.damageActor(a,this.field.damage*STEP,-1,"torso");
    if (!this.practice && coast(a.x,a.z) > 1.18) this.damageActor(a,16*STEP,-1,"torso");
  }

  private move(a: Actor, input: Input, speed: number, air: boolean) {
    const mag = Math.max(1,Math.hypot(input.forward,input.strafe));
    const dx = (Math.sin(a.yaw)*input.forward+Math.cos(a.yaw)*input.strafe)/mag*speed*STEP;
    const dz = (Math.cos(a.yaw)*input.forward-Math.sin(a.yaw)*input.strafe)/mag*speed*STEP;
    const x = clamp(a.x+dx,-sceneBounds,sceneBounds), z = clamp(a.z+dz,-sceneBounds,sceneBounds);
    const old = {x:a.x,z:a.z};
    if (air || !obstacle(x,a.z,a.y+.16,.39)) a.x=x;
    if (air || !obstacle(a.x,z,a.y+.16,.39)) a.z=z;
    const moved = distance(a,old);
    a.travel += moved;
    a.speed = moved/STEP;
  }

  take(a: Actor, d: Drop) {
    if (!d.opened) {
      d.opened = true;
      if (!a.id) this.signals.push({type:"loot",at:d},{type:"note",text:d.type === "chest" ? "Resonance cache opened" : "Salvage recovered"});
    }
    for (const key of Object.keys(d.ammo) as Ammo[]) {
      const n = Math.min(d.ammo[key] ?? 0,ammoCaps[key]-a.ammo[key]);
      a.ammo[key] += n; d.ammo[key] = (d.ammo[key] ?? 0)-n;
    }
    const item = d.items[0];
    if (!item) return;
    if (item.kind === "supply") {
      for (const existing of a.inventory) {
        if (existing?.kind !== "supply" || existing.id !== item.id) continue;
        const n = Math.min(item.count,supplies[item.id].cap-existing.count);
        existing.count += n; item.count -= n;
        if (item.count === 0) { d.items.shift(); return; }
      }
    }
    const empty = a.inventory.indexOf(null);
    if (a.id && empty === -1 && (item.kind !== "weapon" || a.inventory[a.slot]?.kind !== "weapon" || (a.inventory[a.slot] as {tier:number}).tier >= item.tier)) return;
    const slot = empty !== -1 ? empty : a.slot;
    const previous = a.inventory[slot];
    a.inventory[slot] = item;
    d.items.shift();
    if (previous) {
      d.items.push(previous);
      a.reloadUntil = 0; a.useUntil = 0;
    }
    if (!a.id) {
      if (item.kind === "weapon" && !a.inventory.some((other,index) => other?.kind === "weapon" && index !== slot)) a.slot = slot;
      this.history.push(item.kind === "weapon" ? weapons[item.id].name : supplies[item.id].name);
      this.signals.push({type:"loot",at:d});
    }
  }

  private cast(owner: number, from: Vec3, ray: Vec3, range: number) {
    let n = trace(from,ray,range);
    let actor: Actor | undefined;
    let zone: "head" | "torso" = "torso";
    for (const target of this.actors) {
      if (target.id === owner || !target.alive || target.mode === "aboard") continue;
      const head = raySphere(from,ray,target.x,eye(target),target.z,.27);
      const torso = raySphere(from,ray,target.x,target.y+(target.crouch?.74:1.02),target.z,.52);
      const lower = raySphere(from,ray,target.x,target.y+.48,target.z,.43);
      const d = Math.min(head,torso,lower);
      if (d < n) { actor = target; n = d; zone = head === d ? "head" : "torso"; }
    }
    return { actor, zone, n, to: along(from,ray,n) };
  }

  aimPoint(from: Vec3, yaw: number, pitch: number, owner: number) {
    return this.cast(owner,from,direction(yaw,pitch),190).to;
  }

  private fire(a: Actor, item: Extract<LootItem,{kind:"weapon"}>, input: Input) {
    const w = weapons[item.id], tier = item.tier;
    a.nextShot = this.time + w.rate*(tier === 4 && item.id === "longwake" ? 1.2 : 1);
    item.mag--; a.shots++;
    const from = { x:a.x+Math.cos(a.yaw)*.31,y:eye(a)-.18,z:a.z-Math.sin(a.yaw)*.31 };
    const aim = input.aim ? toward(from,input.aim) : direction(a.yaw,a.pitch);
    const spread = w.spread * (input.ads ? .45 : 1) * (a.crouch ? .78 : 1) * (1-.085*tier) * (a.speed > 5 ? 1.28 : 1);
    const muzzleBase = {x:a.x,y:from.y,z:a.z};
    if (trace(muzzleBase,toward(muzzleBase,from),.32,.1) < .32) {
      this.signals.push({type:"shot",actor:a.id,from:muzzleBase,to:from,weapon:item.id});
      return;
    }
    const damage = w.damage*(1+.045*tier);
    if (item.id === "gale" || item.id === "longwake") {
      this.projectiles.push({ owner:a.id,from,direction:aim,speed:item.id === "gale" ? 43 : 130,max:w.range*1.3,damage,traveled:0,weapon:item.id,ammoHit:false });
      this.signals.push({ type:"shot",actor:a.id,from,to:along(from,aim,2.4),weapon:item.id });
      return;
    }
    let hit = false;
    for (let i = 0; i < w.pellets; i++) {
      const aimYaw = Math.atan2(aim.x,aim.z) + (this.rng()-.5)*spread*2;
      const aimPitch = Math.asin(clamp(aim.y,-1,1)) + (this.rng()-.5)*spread*2;
      const cast = this.cast(a.id,from,direction(aimYaw,aimPitch),w.range*1.7);
      if (i === 0 || i === 4) this.signals.push({ type:"shot",actor:a.id,from,to:cast.to,weapon:item.id });
      if (!cast.actor) continue;
      hit = true;
      const falloff = lerp(1,.34,clamp((cast.n-w.range*.39)/w.range,0,1));
      this.damageActor(cast.actor,damage*falloff*(cast.zone === "head" ? (w.pellets > 1 ? 1.26 : 1.65) : 1),a.id,cast.zone);
    }
    if (hit) a.hits++;
  }

  private moveProjectiles() {
    this.projectiles = this.projectiles.filter(p => {
      const length = p.speed*STEP;
      const cast = this.cast(p.owner,p.from,p.direction,length);
      p.traveled += length;
      if (cast.n < length || p.traveled >= p.max) {
        if (p.weapon === "gale") {
          let hit = false;
          for (const a of this.actors) {
            const gap = distance(a,cast.to);
            if (!a.alive || a.id === p.owner || gap > 4.3 || Math.abs(a.y-cast.to.y) > 3.5) continue;
            this.damageActor(a,p.damage*(1-gap/7),p.owner,"torso");
            a.vy = Math.max(a.vy,5.3);
            const away = yawTo(cast.to,a);
            this.move(a,{...idle,forward:1,yaw:away},87,false);
            hit = true;
          }
          if (hit) this.actors[p.owner].hits++;
          this.signals.push({type:"loot",at:cast.to});
        } else if (cast.actor) {
          this.actors[p.owner].hits++;
          this.damageActor(cast.actor,p.damage*(cast.zone === "head" ? 1.75 : 1),p.owner,cast.zone);
        }
        return false;
      }
      p.from = cast.to;
      return true;
    });
  }

  damageActor(a: Actor, amount: number, owner: number, zone: "head" | "torso") {
    if (!a.alive) return;
    const previous = a.hp+a.aegis+a.reserve;
    const shield = a.aegis+a.reserve;
    a.lastHit = this.time;
    if (owner >= 0) { a.attacker = owner; a.attackedAt = this.time; }
    let harm = amount;
    if (owner < 0) {
      a.hp = Math.max(0,a.hp-harm);
      a.storm += harm;
    } else {
      const first = Math.min(a.aegis,harm);
      a.aegis -= first; harm -= first;
      const second = Math.min(a.reserve,harm);
      a.reserve -= second; harm -= second;
      a.hp = Math.max(0,a.hp-harm);
      this.actors[owner].damage += previous-(a.hp+a.aegis+a.reserve);
      const source = this.actors[owner];
      this.signals.push({ type:"hit",actor:owner,target:a.id,amount,zone:shield && !harm ? "shield" : zone,broke:shield > 0 && a.aegis+a.reserve <= 0,bearing:yawTo(a,source) });
    }
    if (a.hp > 0) return;
    if (!a.id && !this.placement) { this.placement = this.activeCount; this.finishedAt = this.time; }
    a.alive = false;
    if (!this.practice || !a.id) {
      const items = a.inventory.filter((item): item is LootItem => item !== null);
      this.addDrop(a,"cache",items,{...a.ammo});
      a.inventory = Array(5).fill(null);
    }
    const credited = owner >= 0 ? owner : this.time-a.attackedAt <= 12 ? a.attacker : -1;
    if (credited >= 0) this.actors[credited].kills++;
    this.signals.push({ type:"kill",actor:credited,target:a.id });
    const text = owner >= 0 ? this.actors[owner].name+" eliminated "+a.name : a.name+" was lost to the Riftstorm";
    this.log.unshift(text);
    if (this.log.length > 8) this.log.pop();
  }
}

