import * as T from "three";
import {
  buildWorld,
  character,
  chest,
  sail,
  batch,
  heldWeapon,
} from "./art.js";
import { height, sites, TAU, clear, obstacles } from "./world.js";
import {
  match,
  arms,
  loot,
  step,
  fire,
  locomotion,
  reload,
  select,
  consume,
  storm,
  move,
} from "./sim.js";
import { chart } from "./chart.js";
import { icon } from "./icons.js";
const $ = (s) => document.getElementById(s),
  canvas = $("world");
document
  .querySelectorAll(".insignia")
  .forEach((e) => (e.innerHTML = icon("wing")));
let renderer;
try {
  renderer = new T.WebGLRenderer({
    canvas,
    antialias: true,
    powerPreference: "high-performance",
  });
} catch (e) {
  $("panelbody").innerHTML =
    "<h2>WebGL 2 required</h2><p>Enable graphics acceleration and reload Skybreak.</p>";
  throw e;
}
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = T.PCFSoftShadowMap;
renderer.setPixelRatio(Math.min(devicePixelRatio, 1.5));
renderer.outputColorSpace = T.SRGBColorSpace;
const scene = new T.Scene(),
  camera = new T.PerspectiveCamera(56, 1, 0.08, 850),
  rotors = buildWorld(scene);
rotors.forEach(batch);
const resize = () => {
  renderer.setSize(innerWidth, innerHeight, false);
  camera.aspect = innerWidth / innerHeight;
  camera.updateProjectionMatrix();
};
resize();
onresize = resize;
const heroes = Array.from({ length: 24 }, (_, i) => {
  let g = batch(character(!!i, i));
  scene.add(g);
  return g;
});
const wing = batch(sail());
heroes[0].add(wing);
wing.visible = false;
const weapons = [0, 1, 2].map((w) => {
  let g = heldWeapon(w);
  heroes[0].add(g);
  return g;
});
function skiff() {
  let g = new T.Group();
  function piece(geom, col, x, y, z, sx, sy, sz) {
    let v = new T.Mesh(
      geom,
      new T.MeshLambertMaterial({ color: col, flatShading: true }),
    );
    v.scale.set(sx, sy, sz);
    v.position.set(x, y, z);
    g.add(v);
    return v;
  }
  piece(new T.SphereGeometry(1, 12, 8), "#e7be78", 0, 6.5, 0, 3.3, 2.8, 7.2);
  for (let z of [-3, 0, 3])
    piece(
      new T.TorusGeometry(1, 0.036, 4, 28),
      "#995f43",
      0,
      6.5,
      z,
      3.4 * (1 - Math.abs(z) * 0.034),
      2.89 * (1 - Math.abs(z) * 0.034),
      1,
    );
  piece(new T.CylinderGeometry(1, 0.65, 1, 8), "#685343", 0, 1.2, 0, 1.8, 1, 4);
  for (let x of [-1.1, 1.1])
    for (let z of [-2, 2])
      piece(new T.BoxGeometry(), "#483f35", x, 3, z, 0.085, 3, 0.085);
  scene.add(g);
  return batch(g);
}
const ship = skiff();
const shader = new T.ShaderMaterial({
  transparent: true,
  side: T.DoubleSide,
  depthWrite: false,
  uniforms: { t: { value: 0 } },
  vertexShader:
    "varying vec2 v;void main(){v=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}",
  fragmentShader:
    "varying vec2 v;uniform float t;void main(){float q=abs(fract(v.x*80.+v.y*14.-t*.06)-.5);float s=abs(fract(v.x*80.-v.y*14.)-.5);float line=(1.-smoothstep(.012,.06,min(q,s)));gl_FragColor=vec4(.63,.47,.83,(.047+.10*line+.17*pow(1.-v.y,5.))*(1.-smoothstep(.35,.95,v.y)));}",
});
const wall = new T.Mesh(new T.CylinderGeometry(1, 1, 65, 128, 1, true), shader);
scene.add(wall);
let boxes = [],
  beams = [];
const beaconMat = new T.MeshBasicMaterial({
    color: 0xffdf80,
    transparent: true,
    opacity: 0.17,
    side: T.DoubleSide,
    depthWrite: false,
  }),
  cb = batch(chest());
function syncBoxes() {
  while (boxes.length < m.boxes.length) {
    let g = cb.clone();
    scene.add(g);
    boxes.push(g);
    let beam = new T.Mesh(
      new T.CylinderGeometry(0.037, 0.19, 4.2, 5),
      beaconMat,
    );
    scene.add(beam);
    beams.push(beam);
  }
  for (let i = 0; i < boxes.length; i++) {
    let b = m.boxes[i],
      v = !!b && !b.open;
    boxes[i].visible = beams[i].visible = v;
    if (v) {
      let y = height(b.x, b.z);
      boxes[i].position.set(b.x, y, b.z);
      beams[i].position.set(b.x, y + 2.9, b.z);
    }
  }
}
let m = match(),
  phase = "menu",
  paused = false,
  mapOn = false,
  yaw = 0,
  pitch = -0.055,
  alt = 0,
  vy = 0,
  shoulder = 1,
  aim = false,
  held = false,
  keys = new Set(),
  air = 0,
  clock = 0,
  acc = 0,
  notice = "",
  noticeTo = 0,
  hitTo = 0,
  prevHp = 150,
  hurtAt = -10,
  killCount = 0,
  snd,
  glide = true,
  airtime = 0,
  training = false,
  heard = 0,
  slideTap = false,
  low = false,
  rankAtDeath = 0,
  watching = 1,
  muted = false,
  sensitivity = 1;
function tone(f, d = 0.1, type = "sine", volume = 0.04, end = f * 0.6) {
  if (!snd || muted) return;
  let o = snd.createOscillator(),
    g = snd.createGain();
  o.type = type;
  o.frequency.setValueAtTime(f, snd.currentTime);
  o.frequency.exponentialRampToValueAtTime(end, snd.currentTime + d);
  g.gain.setValueAtTime(volume, snd.currentTime);
  g.gain.exponentialRampToValueAtTime(0.0001, snd.currentTime + d);
  o.connect(g).connect(snd.destination);
  o.start();
  o.stop(snd.currentTime + d);
}
function announce(v, d = 2.4) {
  notice = v;
  noticeTo = clock + d;
}
const button = (id, text) => '<button id="' + id + '">' + text + "</button>";
function menu() {
  phase = "menu";
  paused = false;
  $("overlay").hidden = false;
  $("hud").hidden = true;
  $("panelbody").innerHTML =
    '<h1>SKYBREAK</h1><div class="subtitle">The Highwake</div><div class="specs"><span>SOLO</span><span>◇</span><span>24 PILOTS</span><span>◇</span><span>ONE SURVIVOR</span></div><p class="blurb">Drop into the wind-carved abbey. Scavenge its caches and outrun the Riftstorm.</p>' +
    button("start", "QUICK DROP &nbsp; ↗") +
    " " +
    button("practice", "PRACTICE RANGE") +
    '<div class="guide">WASD &nbsp;MOVE　 /　 MOUSE &nbsp;AIM　 /　 CLICK &nbsp;FIRE<br>E &nbsp;SCAVENGE　 /　 1–5 &nbsp;EQUIP　 /　 M &nbsp;MAP</div>';
  $("start").onclick = () => start(false);
  $("practice").onclick = () => start(true);
  wall.visible = false;
  wing.visible = false;
  syncBoxes();
}
menu();
function lock() {
  try {
    canvas.requestPointerLock()?.catch(() => {});
  } catch {}
}
function start(range = false) {
  training = range === true;
  heard = 0;
  low = slideTap = false;
  rankAtDeath = 0;
  snd ??= new AudioContext();
  snd.resume();
  tone(295, 0.32, "triangle", 0.06, 590);
  m = match(Math.floor(Math.random() * 2 ** 31));
  let p = m.actors[0];
  p.z = 68;
  p.x = -4;
  phase = "skiff";
  yaw = 0;
  pitch = -0.14;
  clock = airtime = alt = acc = 0;
  air = 36;
  prevHp = 150;
  killCount = 0;
  hurtAt = -10;
  hitTo = 0;
  glide = true;
  mapOn = paused = held = aim = false;
  keys.clear();
  $("mapview").hidden = $("overlay").hidden = true;
  $("hud").hidden = false;
  syncBoxes();
  lock();
  announce("Aboard the Kite Tender", 2.1);
  if (training) {
    phase = "ground";
    air = 0;
    p.x = 0;
    p.z = 48;
    p.hp = 65;
    m.stock = 240;
    m.inv = [0, 1, 2, "med", "shield"];
    m.ammo = [15, 30, 5];
    m.slot = 1;
    wing.visible = false;
    pitch = -0.055;
    for (let b of m.actors.slice(1)) {
      b.training = b.id <= 4;
      b.alive = b.training;
      b.x = [0, -4, -1, 5, 10][b.id] || 0;
      b.z = [0, 35, 25, 18, 6][b.id] || 0;
      b.heading = 0;
    }
    announce("Practice Range  ·  Fire on the training pilots", 3);
  }
}
function deploy() {
  phase = "drop";
  glide = true;
  wing.visible = true;
  tone(420, 0.35, "sine", 0.035, 200);
  announce("Wing-sail deployed");
}
function land() {
  phase = "ground";
  air = 0;
  wing.visible = false;
  pitch = -0.055;
  tone(100, 0.2, "triangle");
  announce("Find a resonance cache");
  let p = m.actors[0];
  if (!clear(p.x, p.z, 1)) {
    p.x = 0;
    p.z = 51;
  }
}
function end() {
  phase = "end";
  held = aim = false;
  document.exitPointerLock?.();
  $("hud").hidden = true;
  $("overlay").hidden = false;
  let p = m.actors[0],
    win = m.winner === 0,
    rank = win
      ? 1
      : rankAtDeath || 1 + m.actors.filter((a) => a.alive && a !== p).length;
  $("panelbody").innerHTML =
    '<div class="micro" style="margin-top:30px">FLIGHT RECORD &nbsp; / &nbsp; SOLO</div><h2>' +
    (win ? "Last wing standing" : "Flight concluded") +
    '</h2><div class="subtitle">Placed #' +
    rank +
    ' of 24</div><div class="statrow">' +
    [
      ["KNOCKOUTS", p.kills],
      ["DAMAGE", m.dealt],
      ["ACCURACY", Math.round((100 * m.hits) / (m.shots || 1)) + "%"],
      ["SURVIVED", fmt(m.t)],
    ]
      .map(([s, n]) => "<div><b>" + n + "</b><small>" + s + "</small></div>")
      .join("") +
    "</div>" +
    button("again", "FLY AGAIN &nbsp; ↗") +
    (m.winner === null
      ? " " + button("watch", "WATCH SURVIVORS")
      : '<p class="guide">WINNER &nbsp; ' +
        m.actors[m.winner].name.toUpperCase() +
        "</p>");
  if ($("watch"))
    $("watch").onclick = () => {
      watching = m.actors.find((a) => a.alive).id;
      phase = "spectate";
      $("hud").hidden = false;
      $("overlay").hidden = true;
      lock();
    };
  $("again").onclick = () => start(false);
}
function pause() {
  if (mapOn) {
    toggleMap();
    return;
  }
  if (!active()) return;
  paused = !paused;
  held = aim = false;
  keys.clear();
  $("overlay").hidden = !paused;
  if (paused) {
    document.exitPointerLock?.();
    $("panelbody").innerHTML =
      '<h2>Flight paused</h2><p class="blurb">WASD move · Shift sprint · Space jump<br>Left click fire or use · Right click aim<br>R reload · X swap shoulder · E search cache<br>1–5 equip · M map · Z fold wing-sail</p>' +
      button("resume", "RESUME FLIGHT") +
      " " +
      button("lobby", "FLIGHT MENU") +
      '<div class="settings"><label>Audio <input id="audio" type="checkbox" ' +
      (muted ? "" : "checked") +
      '></label><label>Shadows <input id="shadows" type="checkbox" ' +
      (renderer.shadowMap.enabled ? "checked" : "") +
      '></label><label>Look speed <input id="sens" type="range" min=".4" max="2" step=".1" value="' +
      sensitivity +
      '"></label></div>';
    $("audio").onchange = (e) => (muted = !e.target.checked);
    $("shadows").onchange = (e) =>
      (renderer.shadowMap.enabled = e.target.checked);
    $("sens").oninput = (e) => (sensitivity = Number(e.target.value));
    $("resume").onclick = pause;
    $("lobby").onclick = () => {
      training = false;
      keys.clear();
      wing.visible = false;
      menu();
    };
  } else lock();
}
function active() {
  return ["skiff", "drop", "ground", "spectate"].includes(phase);
}
function toggleMap() {
  if (!active() || paused) return;
  mapOn = !mapOn;
  held = aim = false;
  keys.clear();
  $("mapview").hidden = !mapOn;
  if (mapOn) chart($("map"), m.actors[0], storm(m.t), yaw, true);
}
addEventListener("keydown", (e) => {
  if (!active()) return;
  if (["Space", "Tab", "ControlLeft", "ArrowUp", "ArrowDown"].includes(e.code))
    e.preventDefault();
  if (e.repeat) return;
  if (e.code === "Escape" || e.code === "KeyP") {
    pause();
    return;
  }
  if (e.code === "KeyM") {
    toggleMap();
    return;
  }
  if (paused || mapOn) return;
  keys.add(e.code);
  if (phase === "spectate") {
    if (e.code === "Enter") {
      end();
      return;
    }
    if (e.code === "Space") {
      let choices = m.actors.filter((a) => a.alive && a.id);
      watching =
        choices[
          (choices.findIndex((a) => a.id === watching) + 1) % choices.length
        ].id;
    }
    return;
  }
  if (e.code.startsWith("Control")) slideTap = true;
  if (training && e.code === "Enter") {
    start(false);
    return;
  }
  if (e.code === "Space") {
    if (phase === "skiff") deploy();
    else if (phase === "ground" && alt <= 0) vy = 5.8;
  }
  if (e.code === "KeyZ" && phase === "drop") glide = !glide;
  if (e.code === "KeyX") shoulder *= -1;
  if (phase !== "ground") return;
  if (e.code === "KeyE" && loot(m)) {
    syncBoxes();
    tone(530, 0.22, "triangle", 0.05, 920);
    announce(arms[m.inv[m.slot]].tier + "  ·  " + arms[m.inv[m.slot]].name);
  }
  if (e.code === "KeyR") reload(m);
  if (/^Digit[1-5]$/.test(e.code)) select(m, Number(e.code.slice(-1)) - 1);
});
addEventListener("keyup", (e) => keys.delete(e.code));
addEventListener("blur", () => {
  keys.clear();
  held = aim = false;
});
canvas.oncontextmenu = (e) => e.preventDefault();
canvas.onwheel = (e) => {
  if (phase === "ground" && !paused && !mapOn)
    select(m, (m.slot + (e.deltaY > 0 ? 1 : 4)) % 5);
  e.preventDefault();
};
canvas.onmousedown = (e) => {
  if (!active() || paused || mapOn) return;
  if (!document.pointerLockElement) lock();
  if (e.button === 0) {
    held = true;
    if (phase === "ground") shoot();
  }
  if (e.button === 2) aim = true;
};
onmouseup = (e) => {
  if (e.button === 0) held = false;
  if (e.button === 2) aim = false;
};
onmousemove = (e) => {
  if (
    !active() ||
    paused ||
    mapOn ||
    (!document.pointerLockElement && !e.buttons)
  )
    return;
  yaw += e.movementX * sensitivity * (aim ? 0.0015 : 0.0025);
  pitch = T.MathUtils.clamp(
    pitch - e.movementY * sensitivity * 0.002,
    -1.03,
    0.85,
  );
};
const tracers = new T.LineSegments(
  new T.BufferGeometry(),
  new T.LineBasicMaterial({
    color: 0xffe49e,
    transparent: true,
    opacity: 0.85,
  }),
);
scene.add(tracers);
tracers.frustumCulled = false;
let ownTrace = null;
function shoot() {
  let w = m.inv[m.slot];
  if (typeof w !== "number") {
    if (w) consume(m);
    return;
  }
  let p = m.actors[0];
  let camDir = new T.Vector3();
  camera.getWorldDirection(camDir);
  let ray = new T.Ray(camera.position, camDir),
    best = 120,
    target = null,
    head = false;
  for (let b of m.actors) {
    if (!b.alive || !b.id) continue;
    let base = height(b.x, b.z);
    for (let j of [1.25, 2.18, 0.55]) {
      let v = new T.Vector3(b.x, base + j, b.z),
        near = ray.closestPointToPoint(v, new T.Vector3()),
        d = near.distanceTo(camera.position);
      if (near.distanceTo(v) < (j > 2 ? 0.43 : 0.62) + d * 0.003 && d < best) {
        best = d;
        target = b;
        head = j > 2;
      }
    }
  }
  let res = fire(m, target, head);
  if (!res) {
    if (!m.ammo[w]) reload(m);
    return;
  }
  let to = ray.at(best, new T.Vector3());
  ownTrace = {
    t: clock,
    x: p.x + 0.3 * Math.cos(yaw) + Math.sin(yaw),
    y: height(p.x, p.z) + alt + 1.65,
    z: p.z + 0.3 * Math.sin(yaw) - Math.cos(yaw),
    to,
  };
  tone(w === 2 ? 105 : 160, 0.13, "sawtooth", 0.055, 35);
  if (res !== true) {
    hitTo = clock + 0.38;
    $("hit").textContent = "× " + res;
    tone(730, 0.06, "triangle", 0.045, 930);
  }
}
function tick(dt) {
  if (paused || mapOn || !active()) return;
  if (phase === "spectate") {
    step(m, dt);
    if (m.winner !== null) {
      end();
      return;
    }
    if (!m.actors[watching].alive) watching = m.actors.find((a) => a.alive).id;
    return;
  }
  const p = m.actors[0];
  let dx = Number(keys.has("KeyD")) - Number(keys.has("KeyA")),
    dz = Number(keys.has("KeyW")) - Number(keys.has("KeyS"));
  let norm = Math.max(1, Math.hypot(dx, dz)),
    sx = (Math.cos(yaw) * dx + Math.sin(yaw) * dz) / norm,
    sz = (Math.sin(yaw) * dx - Math.cos(yaw) * dz) / norm;
  p.heading = Math.PI - yaw;
  if (phase === "skiff") {
    p.x += dt * 3.15;
    airtime += dt;
    if (airtime >= 6) deploy();
    return;
  }
  if (phase === "drop") {
    move(
      p,
      (sx * 9 + Math.sin(yaw) * 2.7) * dt,
      (sz * 9 - Math.cos(yaw) * 2.7) * dt,
    );
    air = Math.max(0, air - dt * (glide ? 5 : 14));
    wing.visible = glide;
    if (!air) land();
    return;
  }
  let motion = locomotion(
    p,
    {
      sprint: keys.has("ShiftLeft"),
      forward: dz > 0,
      grounded: alt === 0,
      low: keys.has("ControlLeft") || keys.has("ControlRight"),
      slow: aim || !!m.use,
      slide: slideTap,
    },
    m.t,
    dt,
  );
  slideTap = false;
  low = motion.low;
  if (motion.sliding) {
    sx = Math.sin(yaw);
    sz = -Math.cos(yaw);
  }
  let speed = motion.speed;
  p.speed = Math.hypot(dx, dz) ? speed : 0;
  m.travel += move(p, sx * speed * dt, sz * speed * dt);
  vy -= 15 * dt;
  alt = Math.max(0, alt + vy * dt);
  if (!alt) vy = 0;
  step(m, dt, training);
  if (!training && m.t > heard + 0.3) {
    let tr = m.traces.find((t) => Math.hypot(t.x - p.x, t.z - p.z) < 32);
    if (tr) {
      tone(105, 0.085, "triangle", 0.022, 31);
      heard = m.t;
    }
  }
  if (held) shoot();
  if (m.kills.length !== killCount) {
    let q = m.kills.at(-1);
    if (q.a === "You") {
      announce("Eliminated  ·  " + q.b);
      tone(540, 0.25, "triangle", 0.05, 820);
    }
    killCount = m.kills.length;
    syncBoxes();
  }
  let health = p.hp + p.aegis + p.shield;
  if (health < prevHp - 0.02) {
    hurtAt = clock;
    if (prevHp - health > 2) tone(90, 0.13, "triangle");
  }
  prevHp = health;
  if (!training && (!p.alive || m.winner !== null)) {
    if (!p.alive) rankAtDeath = 1 + m.actors.filter((a) => a.alive).length;
    end();
  }
}
const fmt = (v) =>
    Math.floor(v / 60) + ":" + String(Math.floor(v % 60)).padStart(2, "0"),
  names = ["N", "NE", "E", "SE", "S", "SW", "W", "NW"];
function ui() {
  let spectating = phase === "spectate",
    p = m.actors[spectating ? watching : 0],
    s = storm(m.t),
    deg = ((Math.round((yaw * 180) / Math.PI) % 360) + 360) % 360,
    card = Math.round(deg / 45) % 8;
  $("compass").innerHTML =
    names[(card + 6) % 8] +
    "　┆　" +
    names[(card + 7) % 8] +
    "　╵ <b>" +
    names[card] +
    " " +
    String(deg).padStart(3, "0") +
    "</b> ╵　" +
    names[(card + 1) % 8] +
    "　┆　" +
    names[(card + 2) % 8];
  chart($("mini"), p, s, yaw, false);
  $("field").innerHTML =
    "<span>◈ &nbsp;FIELD 0" + s.phase + "</span><b>" + fmt(s.wait) + "</b>";
  $("place").textContent = training
    ? "Practice Range"
    : Math.abs(p.x) < 27 && p.z > 32
      ? "Pilgrim Road"
      : sites
          .reduce((a, b) =>
            Math.hypot(a.x - p.x, a.z - p.z) < Math.hypot(b.x - p.x, b.z - p.z)
              ? a
              : b,
          )
          .name.toLowerCase()
          .replace(/\b\w/g, (c) => c.toUpperCase());
  $("population").innerHTML =
    "<span><b>" +
    m.actors.filter((a) => a.alive).length +
    "</b> ALIVE</span><span><b>" +
    p.kills +
    "</b> K.O.</span>";
  $("feed").innerHTML = m.kills
    .filter((k) => m.t - k.t < 6)
    .slice(-3)
    .map((k) => k.a + " &nbsp;›&nbsp; " + k.b)
    .join("<br>");
  $("toast").textContent = clock < noticeTo ? notice : "";
  $("hit").style.opacity = clock < hitTo ? 1 : 0;
  $("hurt").style.opacity = Math.max(0, 0.53 - (clock - hurtAt));
  $("ag").style.width = Math.max(0, p.aegis * 2) + "%";
  $("agnum").textContent = Math.ceil(p.aegis + p.shield);
  $("hp").style.width = p.hp + "%";
  $("hpnum").textContent = Math.ceil(p.hp);
  let w = m.inv[m.slot],
    gun = arms[w],
    item =
      w === "med" ? "Med Injector" : w === "shield" ? "Shield Flask" : "Empty";
  $("weapon").innerHTML =
    "<small>" +
    (gun ? gun.name : item).toUpperCase() +
    "</small><strong>" +
    (gun ? m.ammo[w] : "") +
    "</strong><small>" +
    (gun ? "/ " + m.stock : "") +
    "</small>";
  $("slots").innerHTML = m.inv
    .map(
      (v, i) =>
        '<div class="slot ' +
        (m.slot === i ? "on " : "") +
        (v === null ? "empty" : "") +
        '" style="--tier:' +
        (arms[v]?.color || (v ? "#84ba9a" : "#868e7b")) +
        '"><i>' +
        (i + 1) +
        "</i>" +
        icon(
          { 0: "pistol", 1: "rifle", 2: "shot", med: "med", shield: "shield" }[
            v
          ],
        ) +
        (typeof v === "string" ? "<em>×" + m.counts[v] + "</em>" : "") +
        "</div>",
    )
    .join("");
  let msg =
    phase === "skiff"
      ? "[ SPACE ]　 JUMP FROM TENDER"
      : phase === "drop"
        ? Math.ceil(air) +
          " M　 /　 " +
          (glide ? "WING-SAIL" : "FREEFALL") +
          "　 ·　 [ Z ] SWITCH"
        : m.reload
          ? "RELOADING　 " + (m.reload - m.t).toFixed(1) + "s"
          : m.use
            ? "USING　 " + (m.use - m.t).toFixed(1) + "s"
            : m.boxes.some(
                  (b) => !b.open && Math.hypot(p.x - b.x, p.z - b.z) < 4.5,
                )
              ? "[ E ]　 OPEN RESONANCE CACHE"
              : Math.hypot(p.x - s.x, p.z - s.z) > s.r
                ? "RIFTSTORM　 ·　 MOVE INSIDE FIELD"
                : "";
  $("prompt").textContent =
    msg || (training ? "PRACTICE　 ·　 [ ENTER ] QUICK DROP" : "");
  $("gear").hidden = spectating;
  $("vitals").hidden = spectating;
  if (spectating)
    $("prompt").textContent =
      "WATCHING " +
      p.name.toUpperCase() +
      "　 ·　 [ SPACE ] NEXT　 [ ENTER ] RESULTS";
  if (training) {
    $("field").innerHTML = "<span>◇ &nbsp; RANGE OPEN</span>";
    $("population").innerHTML =
      "<span><b>" + p.kills + "</b> TARGETS DOWN</span>";
  }
}
const shadowTex = (() => {
  let b = document.createElement("canvas");
  b.width = b.height = 32;
  let c = b.getContext("2d"),
    s = c.createRadialGradient(16, 16, 1, 16, 16, 16);
  s.addColorStop(0, "rgba(53,40,25,.48)");
  s.addColorStop(1, "rgba(53,40,25,0)");
  c.fillStyle = s;
  c.fillRect(0, 0, 32, 32);
  return new T.CanvasTexture(b);
})();
let shadows = new T.InstancedMesh(
  new T.PlaneGeometry(1, 1),
  new T.MeshBasicMaterial({
    map: shadowTex,
    transparent: true,
    depthWrite: false,
  }),
  24,
);
shadows.frustumCulled = false;
scene.add(shadows);
let sm = new T.Object3D();
sm.rotation.x = -Math.PI / 2;
let last = performance.now(),
  nextUI = 0,
  worldTime = 0,
  renderTicks = 0;
const temp = new T.Vector3(),
  look = new T.Vector3();
function frame(now) {
  requestAnimationFrame(frame);
  let dt = Math.min(0.1, (now - last) / 1000);
  last = now;
  if (!paused && !mapOn) {
    clock += dt;
    worldTime += dt;
    acc += dt;
    while (acc >= 1 / 30) {
      tick(1 / 30);
      acc -= 1 / 30;
    }
  }
  let spectating = phase === "spectate",
    p = m.actors[spectating ? watching : 0],
    menuScene = phase === "menu",
    fly = phase === "drop" || phase === "skiff";
  for (let i = 0; i < 24; i++) {
    let a = m.actors[i],
      g = heroes[i];
    g.visible = a.alive && (!menuScene || !i);
    let x = menuScene && !i ? 1.65 : a.x,
      z = menuScene && !i ? 48 : a.z,
      y = height(x, z);
    let gait = !i && fly ? 0 : a.speed || 0;
    g.position.set(
      x,
      y +
        (!i ? (fly ? air : alt) : 0) +
        (gait ? Math.abs(Math.sin(worldTime * gait * 1.6)) * 0.036 : 0),
      z,
    );
    g.rotation.y = menuScene ? -0.16 : !i ? Math.PI - yaw : a.heading;
    g.userData.legs.forEach(
      (l, k) =>
        (l.rotation.x = gait
          ? Math.sin(worldTime * (gait > 6 ? 12 : 8) + i + k * Math.PI) * 0.47
          : fly && i === 0
            ? 0.3
            : 0),
    );
    sm.position.set(x + 0.08, y + 0.07, z + 0.07);
    sm.scale.set(g.visible ? 1.55 : 0, 1.45, 1);
    sm.updateMatrix();
    shadows.setMatrixAt(i, sm.matrix);
  }
  shadows.instanceMatrix.needsUpdate = true;
  weapons.forEach((g, i) => {
    g.visible = !fly && i === (menuScene ? 1 : m.inv[m.slot]);
    g.rotation.x = phase === "ground" ? -pitch : 0;
    g.position.z =
      0.66 - (ownTrace ? Math.max(0, 0.085 - (clock - ownTrace.t)) : 0);
  });
  heroes[0].scale.y = low && phase === "ground" ? 0.74 : 1;
  ship.visible = menuScene || phase === "skiff" || phase === "drop";
  if (ship.visible)
    ship.position.set(
      menuScene
        ? 33
        : phase === "skiff"
          ? p.x - 3.9
          : p.x - 4 - Math.max(0, 36 - air) * 0.5,
      menuScene ? 26 : height(p.x, p.z) + 33.5,
      menuScene
        ? -58
        : phase === "skiff"
          ? p.z - 2
          : p.z - 3 - Math.max(0, 36 - air) * 0.15,
    );
  rotors.forEach((r, i) => (r.rotation.z = worldTime * (0.23 + i * 0.03)));
  if (menuScene) {
    camera.position.set(-1.25, height(1, 48) + 1.85, 52.6);
    camera.lookAt(-0.64, height(1, 48) + 1.69, 44);
    camera.fov = 50;
  } else {
    let fwd = new T.Vector3(
        Math.sin(yaw) * Math.cos(pitch),
        Math.sin(pitch),
        -Math.cos(yaw) * Math.cos(pitch),
      ),
      right = new T.Vector3(Math.cos(yaw), 0, Math.sin(yaw));
    let y = heroes[p.id].position.y,
      base = new T.Vector3(
        p.x,
        y + (fly ? 2.45 : low && phase === "ground" ? 1.36 : 1.87),
        p.z,
      ),
      dist = fly ? 8 : aim ? 2.15 : 3.95;
    temp
      .copy(base)
      .addScaledVector(right, (fly ? 1.2 : aim ? 0.64 : 0.91) * shoulder)
      .addScaledVector(fwd, -dist);
    temp.y += fly ? 1.1 : 0.34;
    if (!fly) {
      for (let f = 0.1; f <= 1; f += 0.1) {
        look.lerpVectors(base, temp, f);
        if (!clear(look.x, look.z, 0.12)) {
          temp.lerpVectors(base, temp, Math.max(0.12, f - 0.1));
          break;
        }
      }
      temp.y = Math.max(temp.y, height(temp.x, temp.z) + 0.44);
    }
    camera.position.copy(temp);
    look.copy(temp).addScaledVector(fwd, 80);
    camera.lookAt(look);
    camera.fov = fly ? 66 : aim ? 40 : 58;
  }
  camera.updateProjectionMatrix();
  const s = storm(m.t);
  wall.visible = (phase === "ground" || spectating) && !training;
  wall.position.set(s.x, 27, s.z);
  wall.scale.set(s.r, 1, s.r);
  shader.uniforms.t.value = worldTime;
  let lines = [];
  for (let v of m.traces)
    lines.push(
      v.x,
      height(v.x, v.z) + 1.6,
      v.z,
      v.tx,
      height(v.tx, v.tz) + 1.4,
      v.tz,
    );
  if (ownTrace && clock - ownTrace.t < 0.075) {
    let t = ownTrace;
    lines.push(t.x, t.y, t.z, t.to.x, t.to.y, t.to.z);
  }
  tracers.geometry.setAttribute(
    "position",
    new T.Float32BufferAttribute(lines, 3),
  );
  if (active() && now > nextUI) {
    ui();
    nextUI = now + 80;
  }
  renderer.render(scene, camera);
  renderTicks++;
}
requestAnimationFrame(frame);
canvas.addEventListener("webglcontextlost", (e) => {
  e.preventDefault();
  paused = true;
  $("overlay").hidden = false;
  $("panelbody").innerHTML =
    "<h2>Graphics interrupted</h2><p>Reload this page to start another flight.</p>";
});
