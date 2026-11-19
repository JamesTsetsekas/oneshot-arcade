import { TAU, random, clear, blocked, caches } from "./world.js";
export const arms = [
  {
    name: "Harbor Pistol",
    mag: 15,
    power: 25,
    delay: 0.28,
    tier: "Field",
    color: "#dedac4",
  },
  {
    name: "Wayfarer Rifle",
    mag: 30,
    power: 29,
    delay: 0.15,
    tier: "Advanced",
    color: "#6ad2ee",
  },
  {
    name: "Breakwater",
    mag: 5,
    power: 65,
    delay: 0.68,
    tier: "Masterwork",
    color: "#d5a0f2",
  },
];
export function storm(t) {
  const u = Math.min(1, Math.max(0, (t - 18) / 160));
  return {
    x: 9 * u,
    z: 8 * u,
    r: 114 * (1 - u) + 1.5 * u,
    phase: Math.min(5, 1 + Math.floor(u * 5)),
    next: Math.max(1.5, 114 - 23 * (1 + Math.floor(u * 5))),
    wait: t < 18 ? 18 - t : Math.max(0, 178 - t),
  };
}
export function damage(a, n, t, stormHit = false) {
  if (!a.alive) return false;
  if (!stormHit) {
    a.hurt = t;
    const absorb = Math.min(a.aegis, n);
    a.aegis -= absorb;
    n -= absorb;
    const reserve = Math.min(a.shield, n);
    a.shield -= reserve;
    n -= reserve;
  }
  a.hp = Math.max(0, a.hp - n);
  a.alive = a.hp > 0;
  return !a.alive;
}
const names =
  "Moth Copper Vela Sable Juniper Halcyon Coil Wren Glint Thistle Hush Fennec Sol Finch Peregrine Oriel Nimbus Bramble Rook Saffron Talon Lumen Drift".split(
    " ",
  );
export function match(seed = 17) {
  const rng = random(seed),
    actors = Array.from({ length: 24 }, (_, i) => {
      let x = 0,
        z = 55;
      if (i)
        do {
          let a = rng() * TAU,
            r = 20 + rng() * 80;
          x = Math.cos(a) * r;
          z = Math.sin(a) * r;
        } while (!clear(x, z, 1) || Math.hypot(x, z - 55) < 15);
      return {
        id: i,
        name: i ? names[i - 1] : "You",
        x,
        z,
        heading: 0,
        hp: 100,
        aegis: 50,
        shield: 0,
        alive: true,
        hurt: -10,
        next: rng() * 2,
        kills: 0,
        nav: rng() * TAU,
        speed: 0,
      };
    });
  return {
    rng,
    actors,
    t: 0,
    kills: [],
    shots: 0,
    hits: 0,
    dealt: 0,
    travel: 0,
    inv: [0, null, null, "med", "shield"],
    counts: { med: 1, shield: 1 },
    slot: 0,
    ammo: [15, 0, 0],
    stock: 60,
    reload: 0,
    use: 0,
    next: 0,
    winner: null,
    boxes: caches.map(([x, z], i) => ({
      x,
      z,
      open: false,
      weapon: i % 3 === 1 ? 2 : 1,
    })),
    traces: [],
    seed,
  };
}
export function locomotion(a, input, t, dt) {
  a.energy ??= 5;
  a.slideUntil ??= 0;
  a.slideReady ??= 0;
  a.recoverAt ??= 0;
  if (
    input.slide &&
    input.forward &&
    input.sprint &&
    t >= a.slideReady &&
    a.energy > 0.4 &&
    input.grounded
  ) {
    a.slideUntil = t + 0.72;
    a.slideReady = t + 1.5;
    a.energy -= 0.4;
  }
  if (t < a.slideUntil) return { speed: 10.2, low: true, sliding: true };
  let fast =
    input.sprint && input.forward && !input.low && !input.slow && a.energy > 0;
  if (fast) {
    a.energy = Math.max(0, a.energy - dt);
    a.recoverAt = t + 1.25;
  } else if (t > a.recoverAt) a.energy = Math.min(5, a.energy + dt * 0.95);
  return {
    speed: input.slow ? 2.4 : input.low ? 2.7 : fast ? 8.8 : 5.6,
    low: input.low,
    sliding: false,
  };
}
export function move(a, dx, dz) {
  const ox = a.x,
    oz = a.z;
  if (clear(a.x + dx, a.z)) a.x += dx;
  if (clear(a.x, a.z + dz)) a.z += dz;
  const r = Math.hypot(a.x, a.z);
  if (r > 111) {
    a.x *= 111 / r;
    a.z *= 111 / r;
  }
  return Math.hypot(a.x - ox, a.z - oz);
}
export function loot(m) {
  const a = m.actors[0],
    box = m.boxes
      .filter((b) => !b.open && Math.hypot(a.x - b.x, a.z - b.z) < 4.5)
      .sort(
        (l, r) =>
          Math.hypot(a.x - l.x, a.z - l.z) - Math.hypot(a.x - r.x, a.z - r.z),
      )[0];
  if (!box) return false;
  box.open = true;
  const w = box.weapon;
  m.inv[w] = w;
  m.slot = w;
  m.ammo[w] = arms[w].mag;
  m.stock = Math.min(240, m.stock + 40);
  m.counts.med = Math.min(4, m.counts.med + 1);
  m.reload = m.use = 0;
  return true;
}
export function select(m, s) {
  m.slot = s;
  m.reload = m.use = 0;
}
export function reload(m) {
  const w = m.inv[m.slot];
  if (typeof w === "number" && m.stock && m.ammo[w] < arms[w].mag && !m.reload)
    m.reload = m.t + 1.35;
}
export function consume(m) {
  const w = m.inv[m.slot],
    a = m.actors[0];
  if (
    ((w === "med" && a.hp < 100) || (w === "shield" && a.shield < 50)) &&
    m.counts[w] &&
    !m.use
  )
    m.use = m.t + 2;
}
function strike(m, a, b, n) {
  if (damage(b, n, m.t)) {
    a.kills++;
    m.kills.push({ a: a.name, b: b.name, t: m.t });
    m.boxes.push({ x: b.x, z: b.z, open: false, weapon: 1 + (b.id % 2) });
  }
}
export function fire(m, b, head = false) {
  const w = m.inv[m.slot],
    a = m.actors[0];
  if (
    !a.alive ||
    typeof w !== "number" ||
    m.reload ||
    m.next > m.t ||
    !m.ammo[w]
  )
    return false;
  m.ammo[w]--;
  m.next = m.t + arms[w].delay;
  m.shots++;
  if (b && b.alive && b !== a && !blocked(a, b)) {
    let range = Math.hypot(b.x - a.x, b.z - a.z);
    let n = Math.round(
      arms[w].power * (head ? 1.5 : 1) * (w === 2 && range > 16 ? 0.42 : 1),
    );
    m.hits++;
    m.dealt += Math.min(n, b.hp + b.aegis + b.shield);
    strike(m, a, b, n);
    return n;
  }
  return true;
}
export function step(m, dt, practice = false) {
  if (m.winner !== null) return;
  m.t += dt;
  const circle = storm(m.t),
    p = m.actors[0];
  if (m.reload && m.t >= m.reload) {
    const w = m.inv[m.slot],
      n = Math.min(arms[w].mag - m.ammo[w], m.stock);
    m.ammo[w] += n;
    m.stock -= n;
    m.reload = 0;
  }
  if (m.use && m.t >= m.use) {
    let w = m.inv[m.slot];
    if (w === "med") p.hp = Math.min(100, p.hp + 35);
    else p.shield = Math.min(50, p.shield + 25);
    m.counts[w]--;
    m.use = 0;
  }
  if (practice) {
    for (let a of m.actors) {
      if (!a.id || !a.training) continue;
      if (!a.alive) {
        a.restore ??= m.t + 1.8;
        if (m.t >= a.restore) {
          Object.assign(a, { alive: true, hp: 100, aegis: 50, restore: null });
        }
      }
    }
    return;
  }
  let lastLiving = m.actors.find((a) => a.alive);
  for (const a of m.actors) {
    if (!a.alive) continue;
    if (m.t - a.hurt > 8) a.aegis = Math.min(50, a.aegis + 10 * dt);
    let r = Math.hypot(a.x - circle.x, a.z - circle.z);
    if (r > circle.r) damage(a, (1 + circle.phase * 1.5) * dt, m.t, true);
    if (!a.alive || !a.id) continue;
    if (!a.think || a.think <= m.t) {
      a.think = m.t + 0.45 + m.rng() * 0.3;
      let best = 33;
      a.target = null;
      for (const b of m.actors) {
        if (a === b || !b.alive) continue;
        let d = Math.hypot(b.x - a.x, b.z - a.z);
        if (d < best && !blocked(a, b)) {
          a.target = b;
          best = d;
        }
      }
      if (m.rng() < 0.16) a.nav += m.rng() * 2 - 1;
    }
    let b = a.target?.alive ? a.target : null,
      ang = a.nav,
      speed = 1.6;
    if (b) {
      let d = Math.hypot(a.x - b.x, a.z - b.z);
      a.heading = Math.atan2(b.x - a.x, b.z - a.z);
      ang =
        a.heading +
        (d < 17 ? (Math.PI / 2) * Math.sign(Math.sin(m.t * 0.45 + a.id)) : 0);
      if (m.t > a.next && !blocked(a, b)) {
        a.next = m.t + 0.65 + m.rng() * 1.2;
        m.traces.push({ x: a.x, z: a.z, tx: b.x, tz: b.z, t: m.t });
        if (m.rng() < (b.id ? 0.47 : 0.3)) strike(m, a, b, 10 + m.rng() * 16);
      }
    }
    if (r > circle.r - 9 || Math.hypot(a.x, a.z) > 100) {
      ang = Math.atan2(circle.x - a.x, circle.z - a.z);
      speed = 4.2;
    }
    if (!b) a.heading = ang;
    let amt = move(a, Math.sin(ang) * dt * speed, Math.cos(ang) * dt * speed);
    if (amt < speed * dt * 0.5) {
      a.nav += 1.3;
      move(a, Math.cos(ang) * dt * speed, -Math.sin(ang) * dt * speed);
    }
    a.speed = speed;
  }
  m.traces = m.traces.filter((v) => m.t - v.t < 0.12);
  const alive = m.actors.filter((a) => a.alive);
  if (alive.length <= 1 || m.t >= 200) {
    const winner =
      alive.sort(
        (a, b) => b.hp - a.hp || b.kills - a.kills || a.id - b.id,
      )[0] || lastLiving;
    m.winner = winner.id;
    winner.alive = true;
    winner.hp = Math.max(1, winner.hp);
    for (const a of alive)
      if (a !== winner) {
        a.alive = false;
        a.hp = 0;
      }
  }
}
