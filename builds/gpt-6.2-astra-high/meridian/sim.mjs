export const XS = [-68, 0, 68],
  ZS = [-68, 0, 68, 136, 204],
  LIMIT = { xmin: -84, xmax: 81, zmin: -84, zmax: 220 };
export const places = [
  { name: "Tide Market", x: 4, z: 84, who: "Inez · Market desk" },
  { name: "Breakwater", x: 73, z: 183, who: "Sol · Harbor office" },
  { name: "Foundry Row", x: -63, z: 115, who: "Eno · Print room" },
  { name: "Glassline", x: -36, z: 4, who: "Mae · Service kiosk" },
];
export const garage = { x: 73, z: -36, name: "Quay Garage" };
export const tuning = {
  bike: { max: 31, accel: 12, grip: 3.5, radius: 0.72 },
  car: { max: 26, accel: 8.4, grip: 2.8, radius: 1.45 },
  foot: { max: 6.2, accel: 18, grip: 10, radius: 0.35 },
};
export const baseSave = () => ({
  v: 1,
  cash: 0,
  trust: 0,
  runs: 0,
  condition: 100,
});
export function restore(raw) {
  try {
    const p = JSON.parse(raw);
    return p.v === 1 &&
      ["cash", "trust", "runs", "condition"].every(
        (k) => Number.isFinite(p[k]) && p[k] >= 0,
      )
      ? {
          v: 1,
          cash: Math.floor(p.cash),
          runs: Math.floor(p.runs),
          trust: Math.min(5, Math.floor(p.trust)),
          condition: Math.min(100, p.condition),
        }
      : baseSave();
  } catch {
    return baseSave();
  }
}
export function create(save = baseSave()) {
  return {
    x: 73,
    z: -35,
    a: 0,
    speed: 0,
    steer: 0,
    mode: "bike",
    phase: "offer",
    pickup: 0,
    drop: 1,
    time: 0,
    hits: 0,
    cd: 0,
    alert: 0,
    report: 0,
    total: 0,
    reward: 0,
    grade: "",
    ...save,
  };
}
export const dist = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
export function target(s) {
  return s.phase === "drop" ? places[s.drop] : places[s.pickup];
}
export function action(s) {
  if (s.phase === "offer" || s.phase === "roam") {
    s.pickup = s.runs === 0 ? 0 : (s.runs + 1) % 4;
    s.drop = s.runs === 0 ? 1 : (s.pickup + 1 + (s.runs % 2)) % 4;
    s.phase = "pickup";
    s.time = 0;
    s.hits = 0;
    return "accepted";
  }
  if (Math.abs(s.speed) > 3 || dist(s, target(s)) > 8) return "far";
  if (s.phase === "pickup") {
    s.phase = "drop";
    return "loaded";
  }
  if (s.phase === "drop") {
    s.reward = 120 + (s.time < 100 ? 40 : 0) + (s.hits === 0 ? 40 : 0);
    s.grade = s.reward === 200 ? "A" : s.reward === 160 ? "B" : "C";
    s.cash += s.reward;
    s.trust = Math.min(s.trust + 1, 5);
    s.runs++;
    s.phase = "receipt";
    return "paid";
  }
  return "";
}
export function hit(s, witness = false) {
  if (s.cd > 0 || Math.abs(s.speed) < 4) return false;
  s.condition = Math.max(
    12,
    s.condition - Math.round(Math.abs(s.speed) * 0.48),
  );
  s.speed *= -0.19;
  s.hits++;
  s.cd = 1.1;
  if (witness && s.report === 0 && s.alert === 0) s.report = 2.4;
  return true;
}
export function repair(s) {
  if (
    dist(s, garage) > 10 ||
    s.cash < 30 ||
    s.condition >= 100 ||
    Math.abs(s.speed) > 2
  )
    return false;
  s.cash -= 30;
  s.condition = 100;
  return true;
}
export function tick(s, i, dt, blocked) {
  s.total += dt;
  if (["pickup", "drop"].includes(s.phase)) s.time += dt;
  s.cd = Math.max(0, s.cd - dt);
  s.alert = Math.max(0, s.alert - dt);
  if (s.report > 0) {
    s.report = Math.max(0, s.report - dt);
    if (!s.report) s.alert = 18;
  }
  let t = tuning[s.mode],
    foot = s.mode === "foot";
  if (foot) {
    s.speed = i.gas || i.turn ? (i.sprint ? 6.2 : 4.4) : 0;
    let dx = i.turn,
      dz = i.gas,
      l = Math.hypot(dx, dz) || 1;
    let angle = i.view ?? s.a;
    let vx = (dx * Math.cos(angle) + dz * Math.sin(angle)) / l,
      vz = (dz * Math.cos(angle) - dx * Math.sin(angle)) / l;
    if (s.speed) s.a = Math.atan2(vx, vz);
    move(s, vx * s.speed * dt, vz * s.speed * dt, t.radius, blocked);
    return;
  }
  s.steer += (i.turn - s.steer) * Math.min(1, dt * 6);
  const max = t.max * (0.65 + (0.35 * s.condition) / 100);
  let force =
    i.gas === 1
      ? s.speed < 0
        ? 24
        : t.accel
      : i.gas === -1
        ? s.speed > 0
          ? -23
          : -6
        : 0;
  s.speed += force * dt;
  let friction =
    (i.brake ? 18 : i.gas ? 0.35 : 2.6) + s.speed * s.speed * 0.007;
  s.speed = Math.sign(s.speed) * Math.max(0, Math.abs(s.speed) - friction * dt);
  s.speed = Math.min(max, Math.max(-7, s.speed));
  s.a +=
    s.steer *
    Math.sign(s.speed) *
    Math.min(1, Math.abs(s.speed) / 3) *
    (1.95 - 0.58 * Math.min(1, Math.abs(s.speed) / max)) *
    (i.brake ? 1.4 : 1) *
    dt;
  if (
    !move(
      s,
      Math.sin(s.a) * s.speed * dt,
      Math.cos(s.a) * s.speed * dt,
      t.radius,
      blocked,
    )
  ) {
    if (!hit(s)) s.speed = 0;
  }
}
function move(s, dx, dz, r, blocked) {
  let x = s.x + dx,
    z = s.z + dz;
  if (
    x < LIMIT.xmin ||
    x > LIMIT.xmax ||
    z < LIMIT.zmin ||
    z > LIMIT.zmax ||
    blocked(x, z, r)
  )
    return false;
  s.x = x;
  s.z = z;
  return true;
}
export function route(s, end) {
  const nearest = (arr, v) =>
    arr.reduce((a, b) => (Math.abs(a - v) < Math.abs(b - v) ? a : b));
  let sx = nearest(XS, s.x),
    sz = nearest(ZS, s.z),
    ex = nearest(XS, end.x),
    ez = nearest(ZS, end.z);
  let vertical = Math.abs(sx - s.x) < Math.abs(sz - s.z),
    ev = Math.abs(ex - end.x) < Math.abs(ez - end.z);
  let pts = [{ x: s.x, z: s.z }];
  if (vertical && ev && sx === ex) return [...pts, { x: sx, z: end.z }, end];
  if (!vertical && !ev && sz === ez) return [...pts, { x: end.x, z: sz }, end];
  if (vertical && ev) sz = nearest(ZS, (s.z + end.z) / 2);
  if (!vertical && !ev) sx = nearest(XS, (s.x + end.x) / 2);
  if (vertical) pts.push({ x: sx, z: s.z }, { x: sx, z: ev ? sz : ez });
  else pts.push({ x: s.x, z: sz }, { x: ev ? ex : sx, z: sz });
  pts.push(
    ev ? { x: ex, z: vertical ? sz : sz } : { x: sx, z: ez },
    ev ? { x: ex, z: end.z } : { x: end.x, z: ez },
    end,
  );
  return pts;
}
export function snapshot(s) {
  return {
    v: 1,
    cash: s.cash,
    trust: s.trust,
    runs: s.runs,
    condition: s.condition,
  };
}
