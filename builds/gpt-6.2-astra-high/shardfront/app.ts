import * as T from "three";
import { View } from "./view";
import {
  Match,
  walk,
  dist,
  islands,
  bridges,
  watch,
  ores,
  vents,
  specs,
  type Point,
  type Kind,
  type Command,
} from "./sim";
import { icon, logo } from "./icons";
const el = <T extends HTMLElement = HTMLElement>(id: string) =>
  document.getElementById(id) as T;
const world = el<HTMLCanvasElement>("world"),
  map = el<HTMLCanvasElement>("map"),
  overlay = el("overlay"),
  modal = el("modal");
let view: View;
try {
  view = new View(world);
} catch {
  overlay.hidden = false;
  modal.innerHTML =
    "<h2>Graphics unavailable</h2><p>Enable hardware acceleration in a WebGL 2 compatible desktop browser and reload Shardfront.</p>";
  throw Error("WebGL 2 unavailable");
}
world.addEventListener("webglcontextlost", (e) => {
  e.preventDefault();
  paused = true;
  dialog(
    "Graphics interrupted",
    "Reload the battlefield to start a fresh match.",
    [["Reload", () => location.reload()]],
  );
});
type Recording = {
  version: 1;
  difficulty: number;
  faction?: number;
  commands: Match["log"];
};
let saved: Recording | undefined,
  playback: Recording | undefined,
  recIndex = 0,
  speed = 1,
  perf = false;
try {
  let r = JSON.parse(localStorage.getItem("sf-replay") || "null");
  if (
    r?.version === 1 &&
    Array.isArray(r.commands) &&
    r.commands.every(
      (u: { tick: number; command: Command }) =>
        Number.isInteger(u.tick) &&
        Array.isArray(u.command?.ids) &&
        u.command.side === 0,
    )
  )
    saved = r;
} catch {}
let tutorial = false;
let lessons = new Set<string>();
let history: { time: string; won: boolean }[] = [];
try {
  let h = JSON.parse(localStorage.getItem("sf-history") || "[]");
  if (Array.isArray(h))
    history = h
      .filter(
        (v) => v && typeof v.time === "string" && typeof v.won === "boolean",
      )
      .slice(-10);
} catch {}
let sim = new Match(),
  sel = [1],
  paused = false,
  mode = "",
  blueprint: Kind = "grid",
  sound = true,
  audio: AudioContext | undefined,
  acc = 0,
  prev = 0,
  uiTime = 0,
  elapsed = 0,
  lastShots = 0,
  toastUntil = 0,
  actionSig = "",
  groups: Record<string, number[]> = {},
  lastGroup = "",
  lastGroupTime = 0,
  drag:
    | { x: number; y: number; btn: number; ax: number; az: number }
    | undefined,
  mouse = { x: 0, y: 0 },
  pointMarker: Point | undefined,
  markerEnd = 0,
  keys = new Set<string>(),
  intro = true;
function chirp(
  freq = 450,
  length = 0.07,
  type: OscillatorType = "sine",
  volume = 0.04,
) {
  if (!sound) return;
  try {
    audio ??= new AudioContext();
    if (audio.state === "suspended") void audio.resume();
    let o = audio.createOscillator(),
      g = audio.createGain();
    o.type = type;
    o.frequency.value = freq;
    o.frequency.exponentialRampToValueAtTime(
      freq * 0.54,
      audio.currentTime + length,
    );
    g.gain.setValueAtTime(volume, audio.currentTime);
    g.gain.exponentialRampToValueAtTime(0.001, audio.currentTime + length);
    o.connect(g);
    g.connect(audio.destination);
    o.start();
    o.stop(audio.currentTime + length);
  } catch {}
}
function stars() {
  let c = el<HTMLCanvasElement>("stars");
  c.width = innerWidth;
  c.height = innerHeight;
  let ctx = c.getContext("2d")!,
    w = c.width,
    h = c.height;
  let grad = ctx.createLinearGradient(0, 0, w * 0.5, h);
  grad.addColorStop(0, "#241d35");
  grad.addColorStop(0.48, "#41364d");
  grad.addColorStop(1, "#231e33");
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, h);
  let glow = ctx.createRadialGradient(
    w * 0.13,
    h * 0.55,
    1,
    w * 0.13,
    h * 0.55,
    w * 0.53,
  );
  glow.addColorStop(0, "#50647777");
  glow.addColorStop(0.55, "#4b4a6966");
  glow.addColorStop(1, "#34314500");
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, w, h);
  let s = 11,
    r = () => (s = (s * 16807) % 2147483647) / 2147483647;
  for (let i = 0; i < 650; i++) {
    let x = r() * w,
      y = r() * h,
      k = r();
    ctx.fillStyle = "rgba(223,207,242," + (k * 0.5 + 0.1) + ")";
    ctx.fillRect(x, y, k * 1.55 + 0.45, k * 1.55 + 0.45);
    if (k > 0.985) {
      ctx.fillRect(x - 2, y + 0.8, 5, 0.55);
      ctx.fillRect(x + 0.8, y - 2, 0.55, 5);
    }
  }
}
stars();
el("logo").innerHTML = logo;
el("menu").innerHTML = icon("menu");
el("audio").innerHTML = icon("sound");
el("audio").onclick = () => {
  sound = !sound;
  el("audio").classList.toggle("muted", !sound);
  toast(sound ? "Audio enabled" : "Audio muted");
  chirp();
};
function toast(s: string) {
  el("notify").textContent = s;
  el("notify").style.opacity = "1";
  toastUntil = performance.now() + 2600;
}
const label = (t: Kind, side: number) => sim.spec(t, side).name;
const selected = () =>
  sim.ents.filter((e) => sel.includes(e.id) && (!e.side || sim.visible(0, e)));
const fmt = (n: number) =>
  String(Math.floor(n / 60)).padStart(2, "0") +
  ":" +
  String(Math.floor(n % 60)).padStart(2, "0");
function select(ids: number[]) {
  if (ids.length) lessons.add("select");
  sel = [...new Set(ids)];
  mode = "";
  actionSig = "";
  hud();
  chirp(740, 0.045);
}
function army() {
  select(
    sim.ents
      .filter((e) => !e.side && specs[e.t].damage && specs[e.t].speed)
      .map((e) => e.id),
  );
  toast(sel.length + " combat units selected");
}
function submit(
  action: Command["action"],
  point?: Point,
  kind?: Kind,
  append = false,
  focus?: number,
) {
  if (playback) {
    toast("Viewing recorded commands");
    return false;
  }
  let err = sim.command({
    side: 0,
    ids: sel,
    action,
    point,
    kind,
    append,
    focus,
  });
  if (err) {
    toast(err);
    chirp(135, 0.12);
    return false;
  }
  lessons.add(action);
  chirp(action === "train" ? 800 : 470);
  if (point) {
    pointMarker = point;
    markerEnd = performance.now() + 900;
  }
  if (action === "train")
    toast(sim.spec(kind!, 0).name + " added to production");
  hud();
  return true;
}
function setMode(m: string, msg: string) {
  mode = m;
  toast(msg);
  hud();
}
function place(t: Kind) {
  if (!selected().some((e) => e.t === "worker")) {
    let w = sim.ents.find((e) => e.side === 0 && e.t === "worker");
    if (!w) {
      toast("Train a Fabricator at the Core Relay");
      return;
    }
    select([w.id]);
  }
  blueprint = t;
  setMode(
    "place",
    "Click clear ground to place " + sim.spec(t, 0).name + " · Esc cancels",
  );
}
type Card = [string, string, string, string, () => void];
let cards: Card[] = [];
function actions(): Card[] {
  let u = selected()[0];
  if (!u || u.side)
    return [
      ["army", "Select army", "Combat units", "Z", army],
      ["core", "Headquarters", "Focus base", "⌂", home],
    ];
  let train = (t: Kind, k: string): Card => [
    t,
    sim.spec(t, 0).name,
    sim.spec(t, 0).ore +
      " ore" +
      (specs[t].flux ? " + " + specs[t].flux + " flux" : ""),
    k,
    () => submit("train", undefined, t),
  ];
  let build = (t: Kind, k: string): Card => [
    t,
    sim.spec(t, 0).name,
    sim.spec(t, 0).ore + " ore",
    k,
    () => place(t),
  ];
  let rally: Card = [
    "rally",
    "Set rally",
    "Pick a point",
    "R",
    () => setMode("rally", "Click a rally destination"),
  ];
  let force: Card = ["army", "Select army", "Combat units", "Z", army];
  if (mode === "build" || u.t === "worker")
    return [
      build("grid", "1"),
      build("tap", "2"),
      build("bay", "3"),
      build("core", "4"),
    ];
  if (u.t === "core")
    return [
      train("worker", "T"),
      [
        "build",
        "Construct",
        "Blueprints",
        "B",
        () => setMode("build", "Choose a structure blueprint"),
      ],
      rally,
      force,
    ];
  if (u.t === "bay")
    return [
      train("guard", "T"),
      train("lancer", "Y"),
      train("scout", "U"),
      rally,
    ];
  if (u.t === "grid" && !sim.tech[0] && !sim.research[0])
    return [
      [
        "brace",
        "Calibrate",
        "65 ore + 20 flux",
        "T",
        () => {
          if (submit("research"))
            toast("Weapon calibration underway · 12 seconds");
        },
      ],
      force,
    ];
  if (!specs[u.t].speed)
    return [force, ["core", "Headquarters", "Focus base", "⌂", home]];
  return [
    [
      "attack",
      "Attack move",
      "Pick a point",
      "A",
      () =>
        setMode(
          "attack",
          "Click a destination to engage enemies along the way",
        ),
    ],
    [
      "stop",
      "Stop",
      "Hold position",
      "S",
      () => {
        submit("stop");
        toast("Holding position");
      },
    ],
    ...(selected().some((e) => e.t === "guard")
      ? [
          [
            "brace",
            "Brace",
            "Toggle range",
            "Q",
            () => {
              submit("brace");
              toast("Bulwark stance switched");
            },
          ] as Card,
        ]
      : []),
    force,
  ];
}
const portraitCache = new Map<string, string>();
function portrait(t: Kind, s: number) {
  let key = t + (s ^ sim.faction);
  if (portraitCache.has(key)) return portraitCache.get(key)!;
  let scene = new T.Scene();
  scene.add(new T.HemisphereLight(0xffecff, 0x837b95, 2.2));
  let sun = new T.DirectionalLight(0xffebba, 2.3);
  sun.position.set(-4, 8, 5);
  scene.add(sun);
  let model = view.models.get(key)!.clone();
  scene.add(model);
  let b = new T.Box3().setFromObject(model),
    sz = b.getSize(new T.Vector3()),
    ctr = b.getCenter(new T.Vector3()),
    r = Math.max(sz.x, sz.y, sz.z) * 0.7;
  let cam = new T.OrthographicCamera(-r, r, r, -r, 0.1, 50);
  cam.position.copy(ctr).add(new T.Vector3(7, 5, 9));
  cam.lookAt(ctr);
  let target = new T.WebGLRenderTarget(144, 144);
  view.renderer.setRenderTarget(target);
  view.renderer.render(scene, cam);
  let raw = new Uint8Array(144 * 144 * 4);
  view.renderer.readRenderTargetPixels(target, 0, 0, 144, 144, raw);
  view.renderer.setRenderTarget(null);
  target.dispose();
  let c = document.createElement("canvas");
  c.width = c.height = 144;
  let ctx = c.getContext("2d")!,
    img = ctx.createImageData(144, 144);
  for (let i = 0; i < 144; i++)
    img.data.set(raw.subarray(i * 576, (i + 1) * 576), (143 - i) * 576);
  ctx.putImageData(img, 0, 0);
  let url = c.toDataURL();
  portraitCache.set(key, url);
  return url;
}
function hud() {
  let es = selected(),
    u = es[0],
    b = sim.bank[0];
  el("resources").innerHTML = [
    ["ore", b.ore, "PRISM ORE", "teal"],
    ["flux", b.flux, "FLUX", "violet"],
    ["supply", sim.used(0) + "/" + sim.cap(0), "SUPPLY", "amber"],
    [
      "people",
      sim.ents.filter((e) => e.t === "worker" && !e.side).length,
      "WORKERS",
      "",
    ],
  ]
    .map(
      ([k, v, n, c]) =>
        '<div class="res"><span class="' +
        c +
        '">' +
        icon(String(k)) +
        "</span><div><b>" +
        v +
        "</b><small>" +
        n +
        "</small></div></div>",
    )
    .join("");
  el("clock").lastElementChild!.textContent =
    fmt(sim.tick / 20) + "  ·  " + speed + "×";
  el("watchmark").textContent = sim.owner === 0 ? "◆" : "◇";
  el("count").textContent = String(es.length).padStart(2, "0") + " SELECTED";
  el("selectionHead").textContent = u?.side
    ? "HOSTILE CONTACT"
    : "ACTIVE SELECTION";
  let title = u
      ? es.length === 1
        ? label(u.t, u.side)
        : es.length + " units selected"
      : "No selection",
    d = u ? sim.spec(u.t, u.side) : null;
  let state = u?.build
    ? "Construction " + Math.floor(100 - (u.build / (d!.time * 20)) * 100) + "%"
    : u?.queue.length
      ? sim.used(u.side) + specs[u.queue[0]].supply > sim.cap(u.side)
        ? "Supply blocked · build Grid Pylon"
        : sim.spec(u.queue[0], u.side).name +
          " · " +
          Math.floor(
            (u.progress / (sim.spec(u.queue[0], u.side).time * 20)) * 100,
          ) +
          "% · queue " +
          u.queue.length
      : u?.brace
        ? "Braced · extended range"
        : u?.job === "mine"
          ? "Harvesting Prism Ore"
          : u?.job === "attack"
            ? "Attack move"
            : u?.path.length
              ? "Moving"
              : u?.t === "grid" && sim.research[0]
                ? "Calibrating · " + Math.ceil(sim.research[0] / 20) + "s"
                : u?.t === "grid" && sim.tech[0]
                  ? "Weapon damage +10%"
                  : u?.t === "core"
                    ? "Primary drop-off"
                    : u?.t === "bay"
                      ? "Production ready"
                      : "Standing by";
  el("selection").innerHTML =
    (u
      ? '<div class="portrait"><img width="100%" height="100%" src="' +
        portrait(u.t, u.side) +
        '" alt=""></div>'
      : "") +
    '<div class="seltext"><div class="over">' +
    (u
      ? (u.side ^ sim.faction ? "CHORUS" : "DIRECTORATE") +
        " / " +
        (d!.speed ? "MOBILE" : "STRUCTURE")
      : "TACTICAL COMMAND") +
    "</div><h2>" +
    title +
    "</h2>" +
    (u
      ? '<div class="life"><i style="width:' +
        Math.max(0, (u.hp / d!.hp) * 100) +
        '%"></i></div><div class="status">' +
        Math.ceil(u.hp) +
        " / " +
        d!.hp +
        ' HP</div><div class="hint">' +
        state +
        "</div>"
      : '<div class="hint">Click a unit or drag to select a squad.</div>') +
    "</div>";
  if (tutorial) {
    let steps = [
      ["select", "Click a Fabricator to select it"],
      ["move", "Right-click ground to move"],
      ["mine", "Right-click teal crystals to harvest"],
      ["build", "Build a Flux Tap on a violet vent"],
      ["train", "Select the Bay and train a Bulwark"],
      ["group", "Press Z, then Ctrl + 1 to save a squad"],
      ["brace", "Select Bulwarks, then toggle Brace"],
      ["attack", "Press A, then click toward the enemy"],
    ];
    let n = steps.findIndex(([k]) => !lessons.has(k));
    el("lesson").innerHTML =
      "<b>FIELD TRAINING · " +
      (n < 0 ? "09" : String(n + 1).padStart(2, "0")) +
      " / 09</b>" +
      (n < 0 ? "Destroy the enemy Heartgrove" : steps[n][1]);
  }
  cards = actions();
  let sig = cards.map((c) => c[1]).join("|");
  if (sig !== actionSig) {
    el("cards").innerHTML = cards
      .map(
        ([k, n, c, key]) =>
          '<button class="card" title="' +
          n +
          " · " +
          c +
          " [" +
          key +
          ']"><kbd>' +
          key +
          "</kbd>" +
          icon(k) +
          "<b>" +
          n +
          "</b><small>" +
          c +
          "</small></button>",
      )
      .join("");
    Array.from(el("cards").children).forEach(
      (b, i) =>
        ((b as HTMLElement).onclick = () => {
          world.focus();
          cards[i][4]();
        }),
    );
    actionSig = sig;
  }
  el("mode").textContent = (mode || "ready").toUpperCase();
  world.style.cursor = mode && mode !== "build" ? "crosshair" : "default";
}
function labels() {
  let html = "";
  function tag(p: Point, y: number, str: string, cl = "") {
    let s = view.screen(p, y);
    if (s.y < 74 || s.y > innerHeight - 187 || s.x < 8 || s.x > innerWidth - 8)
      return;
    html +=
      '<span class="tag ' +
      cl +
      '" style="left:' +
      s.x +
      "px;top:" +
      s.y +
      'px">' +
      str +
      "</span>";
  }
  for (let i = 0; i < ores.length; i++)
    if (sim.visible(0, ores[i])) tag(ores[i], 2.75, "◇ &nbsp; PRISM SEAM");
  for (let v of vents)
    if (
      sim.visible(0, v) &&
      !sim.ents.some((e) => e.t === "tap" && dist(e, v) < 2)
    )
      tag(v, 1.28, "ϟ &nbsp; FLUX VENT", "purple");
  if (sim.visible(0, watch))
    tag(
      watch,
      3,
      sim.owner === 0 ? "◆ &nbsp; PYLON SECURED" : "◇ &nbsp; WATCH PYLON",
      "purple",
    );
  for (let e of sim.ents) {
    if (e.side && !sim.visible(0, e)) continue;
    if (sel.includes(e.id) && !specs[e.t].speed)
      tag(
        e,
        e.t === "core" ? 4.1 : 2.65,
        "▣ &nbsp; " + label(e.t, e.side).toUpperCase(),
        "gold",
      );
    else if ((sel.includes(e.id) || e.hp < specs[e.t].hp) && !e.build) {
      let p = view.screen(e, specs[e.t].speed ? 1.5 : 2.6);
      html +=
        '<span class="hp ' +
        (e.side ? "foe" : "") +
        '" style="left:' +
        p.x +
        "px;top:" +
        p.y +
        'px"><i style="width:' +
        Math.max(0, (e.hp / specs[e.t].hp) * 100) +
        '%"></i></span>';
    }
  }
  if (pointMarker && performance.now() < markerEnd) {
    let p = view.screen(pointMarker, 0.2);
    html +=
      '<div class="ping" style="left:' + p.x + "px;top:" + p.y + 'px"></div>';
  }
  el("labels").innerHTML = html;
}
const ctx = map.getContext("2d")!;
function mp(p: Point) {
  return { x: ((p.x + 18) / 60) * 400, y: ((p.z + 46) / 62) * 214 };
}
function mapPos(e: MouseEvent) {
  let b = map.getBoundingClientRect();
  return {
    x: ((e.clientX - b.left) / b.width) * 60 - 18,
    z: ((e.clientY - b.top) / b.height) * 62 - 46,
  };
}
function minimap() {
  ctx.fillStyle = "#24212c";
  ctx.fillRect(0, 0, 400, 214);
  ctx.strokeStyle = "#39313f";
  ctx.lineWidth = 0.8;
  for (let i = 0; i < 400; i += 21) {
    ctx.beginPath();
    ctx.moveTo(i, 0);
    ctx.lineTo(i, 214);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(0, i);
    ctx.lineTo(400, i);
    ctx.stroke();
  }
  for (let [a, b] of bridges) {
    let p = mp(a),
      q = mp(b);
    ctx.strokeStyle = "#706477";
    ctx.lineWidth = 7;
    ctx.beginPath();
    ctx.moveTo(p.x, p.y);
    ctx.lineTo(q.x, q.y);
    ctx.stroke();
  }
  islands.forEach((i, k) => {
    let p = mp(i);
    ctx.fillStyle = ["#776b80", "#5d5267", "#493e51"][k];
    ctx.beginPath();
    for (let j = 0; j < 21; j++) {
      let a = (j / 21) * 6.283,
        r = 1 + Math.sin(j * 4) * 0.06;
      ctx.lineTo(
        p.x + ((Math.cos(a) * i.rx * 400) / 60) * r,
        p.y + ((Math.sin(a) * i.rz * 214) / 62) * r,
      );
    }
    ctx.closePath();
    ctx.fill();
  });
  for (let o of ores) {
    let p = mp(o);
    ctx.fillStyle = "#7cd9c0";
    ctx.fillRect(p.x - 3, p.y - 3, 5, 5);
  }
  let q = mp(watch);
  ctx.fillStyle = "#dfbaf9";
  ctx.fillRect(q.x - 3, q.y - 3, 6, 6);
  for (let e of sim.ents) {
    if (e.side && !sim.visible(0, e)) continue;
    let p = mp(e);
    ctx.fillStyle = e.side ^ sim.faction ? "#ef93ce" : "#f3c667";
    let r = specs[e.t].speed ? 2 : 4;
    ctx.fillRect(p.x - r, p.y - r, r * 2, r * 2);
  }
  ctx.strokeStyle = "#ddd1e0";
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  for (let [x, y] of [
    [0, 60],
    [innerWidth, 60],
    [innerWidth, innerHeight - 188],
    [0, innerHeight - 188],
  ]) {
    let p = mp(view.world(x, y));
    ctx.lineTo(p.x, p.y);
  }
  ctx.closePath();
  ctx.stroke();
  let h = mp(islands[2]);
  ctx.strokeStyle = "#bc84ac";
  ctx.lineWidth = 2;
  ctx.strokeRect(h.x - 5, h.y - 5, 10, 10);
  if (perf) {
    ctx.globalAlpha = 0.45;
    ctx.fillStyle = "#ac85d6";
    for (let i = 0; i < 400; i += 5)
      for (let j = 0; j < 214; j += 5) {
        let p = { x: (i / 400) * 60 - 18, z: (j / 214) * 62 - 46 };
        if (walk(p) && !sim.visible(0, p)) ctx.fillRect(i, j, 2, 2);
      }
    ctx.globalAlpha = 1;
  }
}
function home() {
  let e = sim.ents.find((e) => e.side === 0 && e.t === "core");
  if (e) {
    view.aim = { x: e.x + 2, z: e.z };
    select([e.id]);
  }
}
function dialog(title: string, body: string, buttons: [string, () => void][]) {
  overlay.hidden = false;
  modal.innerHTML =
    '<div class="micro violet">SHARDFRONT &nbsp; / &nbsp; FIELD OPERATIONS</div><h2>' +
    title +
    "</h2><div>" +
    body +
    "</div>" +
    buttons.map(([n]) => "<button>" + n + "</button>").join("");
  [...modal.querySelectorAll("button")].forEach(
    (b, i) => (b.onclick = buttons[i][1]),
  );
  keys.clear();
  drag = undefined;
}
function resume() {
  paused = false;
  overlay.hidden = true;
  world.focus();
}
function manual() {
  paused = true;
  dialog(
    "Field manual",
    "<p>Command the " +
      (sim.faction ? "Verdant Chorus" : "Helix Directorate") +
      " expedition. Cross the ravine and destroy the enemy headquarters on the northeastern shelf.</p><ol><li>Your six workers already mine Prism Ore. Select one and construct a Flux Tap on violet crystals.</li><li>Select the production building to train fighters. Supply structures add 12 capacity. Build a Flux Tap, then select a supply structure to research weapon calibration.</li><li>Press Z for your army. Press A, then click the minimap or terrain to advance while fighting. Hold the central pylon for 3 seconds to claim vision.</li></ol><p>Drag to select · Shift adds units or waypoints · Ctrl + number saves a group · Number recalls · Home returns to base · F centers selection · Middle-drag pans.</p>",
    [["Return to field", resume]],
  );
}
function restart(d: number, training = false, faction = sim.faction) {
  pointMarker = undefined;
  playback = undefined;
  recIndex = 0;
  speed = 1;
  tutorial = training;
  lessons.clear();
  el("lesson").hidden = !training;
  sim = new Match(d, faction);
  document.body.classList.toggle("chorus", !!faction);
  document.querySelector("footer span")!.innerHTML =
    "<i></i> " + (faction ? "VERDANT CHORUS" : "HELIX DIRECTORATE");
  document.querySelector(".mission")!.innerHTML =
    "<b>◇</b> Destroy the enemy " + sim.spec("core", 1).name;
  sel = [1];
  groups = {};
  view.aim = { x: 0, z: 2 };
  view.zoom = 28;
  mode = "";
  actionSig = "";
  lastShots = 0;
  acc = 0;
  intro = false;
  resume();
  hud();
  toast("Expedition deployed");
}
function replay(r: Recording) {
  restart(r.difficulty, false, r.faction || 0);
  playback = r;
  recIndex = 0;
  speed = 4;
  toast("Playing recorded skirmish · 4×");
}
function factionMenu() {
  dialog("Deploy expedition", "<p>Choose your faction for Glass Ravine.</p>", [
    ["Helix Directorate", () => difficulty(0)],
    ["Verdant Chorus", () => difficulty(1)],
    ["Back", menu],
  ]);
}
function difficulty(f: number) {
  dialog(
    f ? "Verdant Chorus" : "Helix Directorate",
    "<p>" +
      (f
        ? "Fast Thornlings close to melee range while Sporecasters fire from behind them. Braced Thornlings regenerate."
        : "Bulwarks establish a durable firing line while Arc Lancers engage at long range.") +
      "</p><p>Difficulty sets enemy recruitment and attack cadence.</p>",
    [
      ["Patrol · Easy", () => restart(0, false, f)],
      ["Assault · Normal", () => restart(1, false, f)],
      ["Onslaught · Hard", () => restart(2, false, f)],
      ["Back", factionMenu],
    ],
  );
}
function menu() {
  paused = true;
  dialog(
    "Command paused",
    "<p>Operation 01 · Glass Ravine<br>Helix Directorate vs. Verdant Chorus</p>" +
      (history.length
        ? "<p>Local record · " +
          history.filter((r) => r.won).length +
          " victories / " +
          history.length +
          " recent matches</p>"
        : ""),
    [
      ["Resume", resume],
      ["Field manual", manual],
      ["Training mission", () => restart(0, true, 0)],
      ...(saved
        ? [["Last replay", () => replay(saved!)] as [string, () => void]]
        : []),
      ["New skirmish", factionMenu],
    ],
  );
}
function result() {
  paused = true;
  if (!playback) {
    saved = {
      version: 1,
      difficulty: sim.difficulty,
      faction: sim.faction,
      commands: sim.log,
    };
    try {
      localStorage.setItem("sf-replay", JSON.stringify(saved));
    } catch {}
    history.push({ time: fmt(sim.tick / 20), won: sim.winner === 0 });
    history = history.slice(-10);
    try {
      localStorage.setItem("sf-history", JSON.stringify(history));
    } catch {}
  }
  let s = sim.stats[0];
  dialog(
    sim.winner === 0 ? "Sector secured" : "Relay lost",
    "<p>" +
      (sim.winner === 0
        ? "The enemy headquarters has fallen."
        : "Your headquarters has fallen.") +
      "</p><p>" +
      fmt(sim.tick / 20) +
      " mission time · " +
      s.mined +
      " ore delivered<br>" +
      s.made +
      " units produced · " +
      s.lost +
      " assets lost</p>",
    [
      ["Rematch", () => restart(sim.difficulty)],
      ...(saved
        ? [["Watch replay", () => replay(saved!)] as [string, () => void]]
        : []),
      ["Patrol difficulty", () => restart(0)],
    ],
  );
}
el("clock").onclick = () => {
  speed = speed === 1 ? 2 : speed === 2 ? 4 : speed === 4 ? 8 : 1;
  toast("Simulation speed · " + speed + "×");
  world.focus();
};
el("menu").onclick = menu;
el("guide").onclick = manual;
function order(p: Point, shift: boolean, forced = false) {
  if (!sel.length || selected()[0]?.side) {
    toast("Select a friendly unit first");
    return;
  }
  let e = selected()[0];
  if (!e) return;
  if (!walk(p)) {
    toast("Destination outside traversable terrain");
    return;
  }
  if (!specs[e.t].speed) {
    if (["bay", "core"].includes(e.t)) {
      submit("rally", p);
      toast("Rally point set");
    } else toast("Select a mobile unit to move");
    return;
  }
  let action: Command["action"] =
    mode === "attack"
      ? "attack"
      : !forced && e.t === "worker" && ores.some((o) => dist(o, p) < 2.8)
        ? "mine"
        : !forced &&
            sim.ents.some(
              (o) =>
                o.side === 1 &&
                sim.visible(0, o) &&
                dist(o, p) < specs[o.t].r + 1,
            )
          ? "attack"
          : "move";
  let foe = sim.ents.find(
    (o) => o.side === 1 && sim.visible(0, o) && dist(o, p) < specs[o.t].r + 0.5,
  );
  submit(action, p, undefined, shift, foe?.id);
  mode = "";
  hud();
}
map.onpointerdown = (e) => {
  if (paused) return;
  let p = mapPos(e);
  if (e.button === 2 || mode === "attack" || mode === "rally") {
    order(p, e.shiftKey);
    mode = "";
  } else view.aim = p;
  world.focus();
};
map.oncontextmenu = (e) => e.preventDefault();
world.oncontextmenu = (e) => e.preventDefault();
world.onwheel = (e) => {
  e.preventDefault();
  view.zoom = Math.max(14, Math.min(45, view.zoom + Math.sign(e.deltaY) * 1.7));
};
world.onpointerdown = (e) => {
  if (paused) return;
  world.focus();
  world.setPointerCapture(e.pointerId);
  mouse = { x: e.clientX, y: e.clientY };
  drag = { ...mouse, btn: e.button, ax: view.aim.x, az: view.aim.z };
  intro = false;
};
world.onpointermove = (e) => {
  mouse = { x: e.clientX, y: e.clientY };
  if (!drag) return;
  let dx = mouse.x - drag.x,
    dy = mouse.y - drag.y;
  if (drag.btn === 1) {
    let a = view.world(drag.x, drag.y),
      b = view.world(mouse.x, mouse.y);
    view.aim = { x: drag.ax + a.x - b.x, z: drag.az + a.z - b.z };
  } else if (drag.btn === 0 && Math.abs(dx) + Math.abs(dy) > 8 && !mode) {
    Object.assign(el("selectbox").style, {
      display: "block",
      left: Math.min(mouse.x, drag.x) + "px",
      top: Math.min(mouse.y, drag.y) + "px",
      width: Math.abs(dx) + "px",
      height: Math.abs(dy) + "px",
    });
  }
};
world.onpointerup = (e) => {
  if (!drag || paused) return;
  let d = drag;
  drag = undefined;
  el("selectbox").style.display = "none";
  let x = e.clientX,
    y = e.clientY,
    p = view.world(x, y);
  if (d.btn === 2) {
    if (mode === "place") {
      mode = "";
      hud();
      return;
    }
    let hit = sim.ents.find((u) => u.id === view.pick(x, y));
    order(hit || p, e.shiftKey, e.altKey);
    return;
  }
  if (d.btn !== 0) return;
  if (mode === "place") {
    if (submit("build", p, blueprint)) {
      mode = "";
      toast(specs[blueprint].name + " foundation placed");
      hud();
    }
    return;
  }
  if (mode === "attack" || mode === "rally") {
    order(p, e.shiftKey);
    mode = "";
    return;
  }
  let ids: number[] = [];
  if (Math.hypot(x - d.x, y - d.y) > 7) {
    ids = sim.ents
      .filter((u) => {
        let s = view.screen(u, 0.55);
        return (
          !u.side &&
          specs[u.t].speed &&
          s.x >= Math.min(x, d.x) &&
          s.x <= Math.max(x, d.x) &&
          s.y >= Math.min(y, d.y) &&
          s.y <= Math.max(y, d.y)
        );
      })
      .map((u) => u.id);
  } else {
    let id = view.pick(x, y);
    if (id) {
      ids = [id];
      if (e.ctrlKey || e.detail >= 2) {
        let u = sim.ents.find((u) => u.id === id)!;
        ids = sim.ents
          .filter(
            (a) =>
              a.t === u.t &&
              a.side === u.side &&
              (!a.side || sim.visible(0, a)) &&
              dist(a, u) < 16,
          )
          .map((a) => a.id);
      }
    }
  }
  select(
    e.shiftKey
      ? [
          ...sel.filter((k) => !ids.includes(k)),
          ...ids.filter((k) => !sel.includes(k)),
        ]
      : ids,
  );
};
function focus() {
  let e = selected()[0];
  if (e) view.aim = { x: e.x, z: e.z };
}
const tapStart: Record<string, number> = {};
window.onkeydown = (e) => {
  let k = e.key.toLowerCase();
  if (k === "escape" || k === "f10") {
    e.preventDefault();
    if (sim.winner >= 0) return;
    if (paused) resume();
    else if (mode) {
      mode = "";
      hud();
    } else menu();
    return;
  }
  if (paused) return;
  if (k === "`") {
    perf = !perf;
    el("debug").hidden = !perf;
    return;
  }
  if (
    ["arrowup", "arrowdown", "arrowleft", "arrowright", " ", "tab"].includes(k)
  )
    e.preventDefault();
  keys.add(k);
  if (e.repeat) return;
  if (/^[1-9]$/.test(k) && e.ctrlKey) {
    groups[k] = sel.slice();
    lessons.add("group");
    toast("Control group " + k + " assigned");
    e.preventDefault();
    return;
  }
  if (k === "home") {
    home();
    e.preventDefault();
    return;
  }
  if (k === "f" || k === " ") {
    focus();
    return;
  }
  if (k === "z") {
    army();
    return;
  }
  if (k === "?" || k === "f1") {
    e.preventDefault();
    manual();
    return;
  }
  if (k === "a" || k === "s") {
    tapStart[k] = performance.now();
    return;
  }
  let card = cards.find((c) => c[3].toLowerCase() === k);
  if (card && (!groups[k] || mode === "build")) {
    card[4]();
    return;
  }
  if (groups[k]) {
    select(groups[k]);
    if (lastGroup === k && performance.now() - lastGroupTime < 450) focus();
    lastGroup = k;
    lastGroupTime = performance.now();
  }
};
world.ondblclick = (e) => {
  let ent = sim.ents.find((u) => u.id === view.pick(e.clientX, e.clientY));
  if (!ent) return;
  select(
    sim.ents
      .filter(
        (u) =>
          u.t === ent.t &&
          u.side === ent.side &&
          (!u.side || sim.visible(0, u)) &&
          dist(ent, u) < 16,
      )
      .map((u) => u.id),
  );
};
window.onkeyup = (e) => {
  const k = e.key.toLowerCase();
  if (!paused && keys.has(k) && performance.now() - tapStart[k] < 180)
    cards.find((c) => c[3].toLowerCase() === k)?.[4]();
  keys.delete(k);
};
window.onblur = () => {
  keys.clear();
  drag = undefined;
  el("selectbox").style.display = "none";
};
document.addEventListener("visibilitychange", () => {
  prev = 0;
  keys.clear();
});
window.onresize = () => {
  view.resize();
  stars();
};
hud();
world.focus();
function frame(time: number) {
  requestAnimationFrame(frame);
  let dt = prev ? Math.min(0.15, (time - prev) / 1000) : 0.016;
  prev = time;
  if (document.hidden) return;
  if (!paused) {
    elapsed += dt;
    acc += dt * speed;
    while (acc >= 0.05) {
      if (playback)
        while (
          recIndex < playback.commands.length &&
          playback.commands[recIndex].tick <= sim.tick
        )
          sim.command(playback.commands[recIndex++].command);
      sim.step();
      acc -= 0.05;
      if (sim.winner >= 0) {
        result();
        break;
      }
    }
    let v = dt * view.zoom * 0.71 * (keys.has("shift") ? 1.6 : 1),
      dx =
        +keys.has("arrowright") -
        +keys.has("arrowleft") +
        +keys.has("d") -
        +(keys.has("a") && performance.now() - tapStart.a >= 180),
      dz =
        +keys.has("arrowdown") -
        +keys.has("arrowup") +
        +(keys.has("s") && performance.now() - tapStart.s >= 180) -
        +keys.has("w");
    view.aim.x += (dx * 0.926 + dz * 0.377) * v;
    view.aim.z += (-dx * 0.377 + dz * 0.926) * v;
    if (
      sim.shots.length &&
      sim.tick - lastShots > 6 &&
      sim.shots.some((s) => sim.visible(0, s.a))
    ) {
      lastShots = sim.tick;
      if (audio) chirp(135, 0.09, "sawtooth", 0.014);
    }
    if (sim.alert) {
      toast(sim.alert);
      sim.alert = "";
    }
  }
  if (mode === "place" && !paused) {
    let p = view.world(mouse.x, mouse.y);
    view.ghost.position.set(p.x, 0.23, p.z);
    view.ghost.visible = true;
    view.ghost.material.color.set(
      sim.canBuild(blueprint, p, 0) ? 0x9affb8 : 0xff7777,
    );
  } else view.ghost.visible = false;
  view.render(sim, sel, dt);
  if (time - uiTime > 90) {
    uiTime = time;
    if (perf)
      el("debug").textContent =
        "WORLD DIAGNOSTICS · " +
        sim.ents.length +
        " entities · " +
        Math.round(dt * 1000) +
        " ms/frame · " +
        view.renderer.info.render.calls +
        " draws · 20 Hz authority";
    hud();
    labels();
    minimap();
  }
  if (time > toastUntil) el("notify").style.opacity = "0";
  if (intro && elapsed > 9) {
    intro = false;
    toast("Select the Assembly Bay to train reinforcements");
  }
}
requestAnimationFrame(frame);
