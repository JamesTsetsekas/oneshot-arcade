import "./style.css";
import { Engine } from "@babylonjs/core/Engines/engine";
import { Scene } from "@babylonjs/core/scene";
import { Vector3, Matrix } from "@babylonjs/core/Maths/math.vector";
import { Color3, Color4 } from "@babylonjs/core/Maths/math.color";
import { FreeCamera } from "@babylonjs/core/Cameras/freeCamera";
import { HemisphericLight } from "@babylonjs/core/Lights/hemisphericLight";
import { DirectionalLight } from "@babylonjs/core/Lights/directionalLight";
import { ShadowGenerator } from "@babylonjs/core/Lights/Shadows/shadowGenerator";
import "@babylonjs/core/Lights/Shadows/shadowGeneratorSceneComponent";
import { Mesh } from "@babylonjs/core/Meshes/mesh";
import { Batch, material, rand, type P } from "./geometry";
import { bike, car, human } from "./actors";
import { sky, harborWater, buildCity, solid, sign } from "./city";
import { drawMap } from "./map";
import { Sound } from "./audio";
import {
  create,
  action,
  dist,
  target,
  places,
  garage,
  repair,
  XS,
  ZS,
  snapshot,
  restore,
  tick,
  route,
  hit,
} from "./sim.mjs";
const el = (s: string) => document.getElementById(s)!;
const canvas = el("game") as HTMLCanvasElement;
function fatal(msg: string) {
  el("boot").hidden = false;
  el("boot").textContent = msg;
}
try {
  if (!canvas.getContext("webgl2", { antialias: true, stencil: true }))
    throw Error(
      "WebGL 2 is required. Enable hardware acceleration and reload Meridian Run.",
    );
  launch();
} catch (e) {
  fatal(String(e));
  console.error(e);
}
function launch() {
  const engine = new Engine(
    canvas,
    true,
    { stencil: true, preserveDrawingBuffer: true },
    false,
  );
  engine.setHardwareScalingLevel(Math.max(1, innerWidth / 1920));
  let scene = new Scene(engine);
  scene.clearColor = new Color4(0.83, 0.82, 0.69, 1);
  scene.fogMode = Scene.FOGMODE_EXP2;
  scene.fogDensity = 0.0028;
  scene.fogColor = new Color3(0.88, 0.81, 0.68);
  scene.skipPointerMovePicking = true;
  let cam = new FreeCamera("courier camera", new Vector3(73, 2.85, -40), scene);
  cam.minZ = 0.11;
  cam.maxZ = 1600;
  cam.fov = 0.99;
  cam.inputs.clear();
  let ambient = new HemisphericLight("sea fill", new Vector3(0, 1, 0), scene);
  ambient.intensity = 0.85;
  ambient.diffuse = new Color3(1, 0.966, 0.9);
  ambient.groundColor = new Color3(0.61, 0.67, 0.72);
  const sun = new DirectionalLight(
    "late afternoon",
    new Vector3(-0.7, -0.95, -0.46),
    scene,
  );
  sun.diffuse = new Color3(1, 0.91, 0.74);
  sun.intensity = 0.99;
  sun.shadowFrustumSize = 92;
  sun.shadowMinZ = 0.1;
  sun.shadowMaxZ = 230;
  let shadow = new ShadowGenerator(2048, sun);
  shadow.usePercentageCloserFiltering = true;
  shadow.filteringQuality = ShadowGenerator.QUALITY_LOW;
  shadow.bias = 0.0009;
  shadow.normalBias = 0.035;
  shadow.setDarkness(0.22);
  sky(scene);
  const mat = material(scene),
    city = buildCity(scene, mat);
  shadow.addShadowCaster(city.city);
  const waves = harborWater(scene);
  let signalMeshes = [0, 1].map((phase) => {
    let b = new Batch();
    for (let x of XS)
      for (let z of ZS)
        for (let side of [-1, 1]) {
          let xx = x + side * 6.3,
            zz = z - side * 9.3;
          b.orb(
            xx,
            phase ? 5.6 : 5.2,
            zz,
            0.136,
            0.136,
            0.236,
            phase ? "#ff784e" : "#8ee0ae",
          );
          b.box(x + side * 9.3, 4.7, zz, 0.46, 0.71, 0.36, "#36484c");
          b.orb(
            x + side * 9.3,
            phase ? 4.56 : 4.88,
            zz,
            0.25,
            0.115,
            0.115,
            phase ? "#8ee0ae" : "#ff784e",
          );
        }
    return b.mesh("synchronized signals " + phase, scene, mat);
  });
  const rng = rand(78);
  let props = new Batch();
  for (let p of places) {
    let side = Math.sign(p.x === 4 ? -1 : 1),
      xx = p.x + side * 7;
    props.box(xx, 0.5, p.z, 1.5, 1, 1.1, "#617b76");
    props.box(xx, 1.48, p.z, 1.08, 1.05, 0.77, "#dc9c4f");
    props.box(xx, 2.07, p.z, 1.35, 0.17, 0.98, "#24454b");
    sign(
      scene,
      xx,
      1.58,
      p.z - 0.398,
      0.89,
      0.36,
      "POST",
      "#24454b",
      "#fff1d2",
    );
  }
  for (let z of [-47, -20, 12, 53, 90, 118, 157, 187]) {
    let x = 79.9;
    props.tube([x, 0, z], [x, 7.8, z], 0.084, 0.06, "#4f6969");
    props.box(x - 0.59, 7.7, z, 1.3, 0.08, 0.11, "#5e716d");
    sign(
      scene,
      x - 0.63,
      6.52,
      z - 0.04,
      1.12,
      2.18,
      "SQ",
      "#dc763e",
      "#ffedc1",
      0,
      "P O R T",
    );
  }
  const propmesh = props.mesh("postboxes and pennants", scene, mat);
  shadow.addShadowCaster(propmesh);
  const savekey = "meridian.run.dispatch.v1";
  let raw = "";
  try {
    raw = localStorage.getItem(savekey) || "";
  } catch {}
  const s = create(restore(raw));
  try {
    let p = JSON.parse(raw);
    if (
      p.v === 1 &&
      ["pickup", "drop"].includes(p.phase) &&
      places[p.pickup] &&
      places[p.drop]
    )
      Object.assign(s, {
        phase: p.phase,
        pickup: p.pickup,
        drop: p.drop,
        time: Number(p.time) || 0,
        hits: Number(p.hits) || 0,
      });
    else if (s.runs) s.phase = "roam";
  } catch {}
  const audio = new Sound();
  let notice = "",
    ttl = 0,
    overlay = "",
    view = 0,
    camAngle = 0,
    orbit = 0,
    lastLook = 0,
    drag = false,
    jump = 0,
    jumpV = 0,
    uiTimer = 0,
    clock = 0,
    acc = 0,
    flash = 0,
    held = 0;
  const keys = new Set<string>();
  function toast(msg: string) {
    notice = msg;
    ttl = 3.5;
    el("toast").textContent = msg;
  }
  function save() {
    try {
      localStorage.setItem(
        savekey,
        JSON.stringify({
          ...snapshot(s),
          phase: s.phase,
          pickup: s.pickup,
          drop: s.drop,
          time: s.time,
          hits: s.hits,
        }),
      );
    } catch {
      toast("Local storage unavailable · this shift is temporary");
    }
  }
  type Ride = {
    mesh: Mesh;
    kind: "bike" | "car";
    name: string;
    x: number;
    z: number;
    a: number;
  };
  function ride(
    mesh: Mesh,
    kind: "bike" | "car",
    name: string,
    x: number,
    z: number,
    a: number,
  ): Ride {
    mesh.position.set(x, 0.04, z);
    mesh.rotation.y = a;
    shadow.addShadowCaster(mesh);
    return { mesh, kind, name, x, z, a };
  }
  let rides: Ride[] = [
    ride(
      bike().mesh("Vesper", scene, mat),
      "bike",
      "VESPER 250",
      s.x,
      s.z,
      s.a,
    ),
    ride(
      car("#e3b65f").mesh("Sola", scene, mat),
      "car",
      "SOLA COUPE",
      76.75,
      -20,
      -0.04,
    ),
    ride(
      car("#639b9c", true).mesh("Cove", scene, mat),
      "car",
      "COVE PANEL",
      -5,
      95,
      Math.PI,
    ),
    ride(
      car("#c37056").mesh("Corsa", scene, mat),
      "car",
      "RIVA COMPACT",
      -62,
      21,
      0,
    ),
  ];
  let current: Ride | null = rides[0];
  const rider = human("#2c5360", true).mesh("Rowan riding", scene, mat),
    walker = human("#2c5360", false, true).mesh("Rowan walking", scene, mat);
  shadow.addShadowCaster(rider);
  shadow.addShadowCaster(walker);
  walker.setEnabled(false);
  rider.parent = current.mesh;
  let traf: {
    mesh: Mesh;
    points: { x: number; z: number }[];
    next: number;
    speed: number;
    id: number;
    moving?: number;
  }[] = [];
  let colors = [
    "#d3835b",
    "#5e9b9c",
    "#b1bd99",
    "#dfbe82",
    "#b4c7c2",
    "#a36860",
    "#d3c8ac",
  ];
  for (let i = 0; i < 17; i++) {
    let xlo = i % 3 === 1 ? 0 : -68,
      xhi = i % 3 === 0 ? 0 : 68,
      zlo = -68 + 68 * (i % 3),
      zhi = zlo + (i % 2 ? 68 : 136),
      v = 3.4;
    let pts = [
      { x: xhi + v, z: zlo - v },
      { x: xhi + v, z: zhi + v },
      { x: xlo - v, z: zhi + v },
      { x: xlo - v, z: zlo - v },
    ];
    let j = i % 4,
      start = pts[j],
      end = pts[(j + 1) % 4],
      f = (i * 0.618 + 0.35) % 1,
      m = car(colors[i % 7], i % 6 === 1).mesh("lane vehicle", scene, mat);
    m.position.set(
      start.x + (end.x - start.x) * f,
      0.035,
      start.z + (end.z - start.z) * f,
    );
    m.rotation.y = Math.atan2(end.x - start.x, end.z - start.z);
    shadow.addShadowCaster(m);
    traf.push({
      mesh: m,
      points: pts,
      next: (j + 1) % 4,
      speed: 5.6 + rng() * 2.8,
      id: i,
    });
  }
  let crowd: {
    mesh: Mesh;
    axis: number;
    base: number;
    home: number;
    sg: number;
    pace: number;
    panic: number;
  }[] = [];
  let folk = ["#d07f49", "#d8b05c", "#47867f", "#966d77", "#536d85", "#e3caa3"];
  for (let i = 0; i < 36; i++) {
    let m = human(folk[i % 6]).mesh("resident", scene, mat),
      axis = i % 4 === 0 ? 1 : 0,
      center = -34 + (i % 4) * 68,
      base = ((i % 3) - 1) * 68 + (i % 2 ? 10.8 : -10.8);
    if (i < 10) {
      base = 78;
      center = -34 + (i % 4) * 68;
    }
    let home = center + (rng() - 0.5) * 24;
    m.position.set(axis ? home : base, 0.04, axis ? base : home);
    let sg = i % 2 ? 1 : -1;
    m.rotation.y = axis ? (sg * Math.PI) / 2 : sg > 0 ? 0 : Math.PI;
    shadow.addShadowCaster(m);
    crowd.push({
      mesh: m,
      axis,
      base,
      home: center,
      sg,
      pace: 0.64 + rng() * 0.65,
      panic: 0,
    });
  }
  let patrol = car("#375964").mesh("port patrol", scene, mat);
  let lightbar = new Batch();
  lightbar.box(0, 1.81, 0, 0.85, 0.16, 0.31, "#ed994e");
  lightbar.mesh("beacon", scene, mat).parent = patrol;
  patrol.position.set(-64, 0, 58);
  shadow.addShadowCaster(patrol);
  let tram = new Batch();
  for (let x of [-5.2, 0, 5.2]) {
    tram.box(x, 0.8, 0, 5, 1.6, 2.35, "#d6824c");
    tram.box(x, 1.94, 0, 4.89, 0.91, 2.3, "#435f68");
    tram.box(x, 2.5, 0, 5.04, 0.22, 2.37, "#f3d7ab");
    for (let j = -2; j <= 2; j++)
      tram.box(x + j, 1.94, 0, 0.12, 1, 2.34, "#edd1a1");
  }
  let train = tram.mesh("quay tram", scene, mat);
  shadow.addShadowCaster(train);
  let ring = new Batch();
  for (let i = 0; i < 32; i++) {
    if (i % 4 === 3) continue;
    let a = (i * Math.PI) / 16,
      b = ((i + 1) * Math.PI) / 16;
    ring.face(
      [
        [Math.sin(a) * 4, 0.07, Math.cos(a) * 4],
        [Math.sin(b) * 4, 0.07, Math.cos(b) * 4],
        [Math.sin(b) * 3.68, 0.07, Math.cos(b) * 3.68],
        [Math.sin(a) * 3.68, 0.07, Math.cos(a) * 3.68],
      ],
      "#ffbf53",
      [0, 1, 0],
    );
  }
  let marker = ring.mesh("loading bay", scene, mat);
  let arrow = new Batch();
  arrow.face(
    [
      [-0.72, 0.082, -0.4],
      [0, 0.082, 0.35],
      [0.72, 0.082, -0.4],
      [0.72, 0.082, 0.02],
      [0, 0.082, 0.77],
      [-0.72, 0.082, 0.02],
    ],
    "#ffce76",
    [0, 1, 0],
  );
  let chev = arrow.mesh("route paint", scene, mat);
  let chevs = [
    chev,
    ...Array.from({ length: 15 }, (_, i) => chev.createInstance("route " + i)),
  ];
  function navigate() {
    const on = ["offer", "pickup", "drop"].includes(s.phase);
    marker.setEnabled(on);
    let p = target(s);
    marker.position.set(p.x, 0, p.z);
    let path = route(s, p).filter((v, i, a) => !i || dist(a[i - 1], v) > 0.1);
    let step = 7;
    let index = 0;
    for (let i = 1; i < path.length && index < chevs.length; i++) {
      let a = path[i - 1],
        b = path[i],
        d = dist(a, b);
      if (i === 1 && d < 6) continue;
      for (let at = step; at < d && index < chevs.length; at += 8) {
        let m = chevs[index++];
        m.setEnabled(on);
        m.position.set(
          a.x + ((b.x - a.x) * at) / d,
          0,
          a.z + ((b.z - a.z) * at) / d,
        );
        m.rotation.y = Math.atan2(b.x - a.x, b.z - a.z);
      }
    }
    for (let i = index; i < chevs.length; i++) chevs[i].setEnabled(false);
  }
  function nearby() {
    return rides.find((r) => dist(s, r) < 4.8);
  }
  function takeable() {
    return traf.find(
      (t) => dist(s, t.mesh.position) < 4.8 && (t.moving ?? t.speed) < 1,
    );
  }
  function seen() {
    return crowd.some(
      (c) =>
        dist(c.mesh.position, s) < 24 &&
        !Array.from({ length: 5 }, (_, i) => (i + 1) / 6).some((k) =>
          solid(
            s.x + (c.mesh.position.x - s.x) * k,
            s.z + (c.mesh.position.z - s.z) * k,
            0,
          ),
        ),
    );
  }
  function seat() {
    if (current && Math.abs(s.speed) > 3)
      return toast("Slow to walking speed to change seats");
    if (current) {
      let dx = Math.cos(s.a) * 1.85,
        dz = -Math.sin(s.a) * 1.85;
      if (solid(s.x + dx, s.z + dz, 0.4) || s.x + dx > 80) {
        dx = -dx;
        dz = -dz;
      }
      if (solid(s.x + dx, s.z + dz, 0.4))
        return toast("Find a clear side to dismount");
      current.x = s.x;
      current.z = s.z;
      current.a = s.a;
      s.x += dx;
      s.z += dz;
      current = null;
      s.mode = "foot";
      s.speed = 0;
      walker.setEnabled(true);
      rider.setEnabled(false);
      camAngle = s.a;
      orbit = 0;
      toast("On foot · drag to look around");
    } else {
      let r = nearby();
      if (!r) {
        const t = takeable();
        if (t) {
          traf.splice(traf.indexOf(t), 1);
          let pos = t.mesh.position;
          r = ride(
            t.mesh,
            "car",
            "QUAY SEDAN",
            pos.x,
            pos.z,
            t.mesh.rotation.y,
          );
          rides.push(r);
          if (seen()) s.report = 2.4;
        }
      }
      if (!r) return toast("Move beside a parked vehicle");
      current = r;
      s.mode = r.kind;
      s.a = r.a;
      s.x = r.x;
      s.z = r.z;
      s.speed = 0;
      camAngle = s.a;
      orbit = 0;
      walker.setEnabled(false);
      rider.setEnabled(r.kind === "bike");
      rider.parent = r.mesh;
      toast("Driving " + r.name);
    }
    audio.tone(185);
  }
  function interact() {
    if (overlay) return;
    audio.start();
    if (
      s.phase === "offer" ||
      s.phase === "roam" ||
      (["pickup", "drop"].includes(s.phase) && dist(s, target(s)) < 8)
    ) {
      let res = action(s);
      if (res === "paid") {
        save();
        audio.chime();
        sheet("receipt");
      } else if (res === "loaded") {
        save();
        toast("Manifest secured · follow the amber route");
        audio.chime();
      } else if (res === "accepted") {
        save();
        audio.chime();
        toast("Dispatch confirmed · GPS linked");
        ttl = 0.9;
      } else toast("Brake to a stop inside the loading bay");
    } else if (!current && nearby()) seat();
    else toast("Follow the amber route to " + target(s).name);
    updateHUD();
  }
  let statusText = "";
  function context() {
    if (["pickup", "drop"].includes(s.phase) && dist(s, target(s)) < 8)
      return Math.abs(s.speed) > 3
        ? "BRAKE TO INTERACT"
        : '<button data-act="interact"><kbd>E</kbd> ' +
            (s.phase === "pickup" ? "Collect manifest" : "Hand over manifest") +
            "</button>";
    if (s.mode === "foot" && !nearby() && takeable())
      return '<button data-act="seat"><kbd>F</kbd> Take stopped car / may be reported</button>';
    if (s.mode === "foot" && nearby())
      return (
        '<button data-act="seat"><kbd>F</kbd> Ride ' +
        nearby()!.name +
        "</button>"
      );
    if (dist(s, garage) < 10 && s.condition < 100)
      return '<button data-act="repair"><kbd>R</kbd> Repair · ¤30</button>';
    return "";
  }
  function sheet(which: string) {
    overlay = which;
    keys.clear();
    audio.update(0, false);
    el("overlay").hidden = !which;
    if (!which) {
      canvas.focus();
      return;
    }
    let title = "",
      body = "",
      tag = "FIELD TERMINAL";
    if (which === "map") {
      tag = "NAVLINK   /   DISTRICT 04";
      title = "South Quay";
      body =
        '<canvas id="atlas" width="760" height="620"></canvas><p>◆ Active delivery &nbsp; · &nbsp; + Quay Garage &nbsp; · &nbsp; ▲ Your location</p>';
    } else if (which === "receipt") {
      tag = "DELIVERY RECEIPT   /   FILED";
      title = "Signed & sealed.";
      body =
        '<p>The manifest is in hand. Your shift has been saved at Quay Garage.</p><div class="ledger"><span>Dispatch grade</span><b>' +
        s.grade +
        '</b></div><div class="ledger"><span>Run time / impacts</span><b>' +
        Math.ceil(s.time) +
        " s / " +
        s.hits +
        '</b></div><div class="ledger"><span>Payment received</span><b>¤' +
        s.reward +
        '</b></div><div class="ledger"><span>Neighborhood trust</span><b>' +
        s.trust +
        " / 5</b></div>";
    } else {
      tag = "SHIFT PAUSED";
      title = "Off the clock";
      body =
        '<p><b>W / S</b> throttle and brake or reverse. <b>A / D</b> steer. <b>Space</b> handbrake. <b>F</b> enter or exit a parked vehicle. On foot, use <b>WASD</b> to move, <b>Shift</b> to sprint and <b>Space</b> to jump.</p><p><b>E</b> dispatch or handoff · <b>M</b> map · <b>C</b> chase distance · drag to look · <b>Q</b> distraction chirp on foot · <b>H</b> horn · <b>R</b> garage repair (¤30).</p><button data-act="sound">Sound ' +
        (audio.muted ? "off" : "on") +
        '</button><button data-act="radio">Radio ' +
        (audio.radio ? "on" : "off") +
        '</button><button data-act="garage">Return to garage</button>' +
        (s.phase === "pickup" || s.phase === "drop"
          ? '<button data-act="abandon">Abandon job</button>'
          : "");
    }
    el("sheetbody").innerHTML =
      '<div class="inner"><div class="eyebrow">' +
      tag +
      "</div><h2>" +
      title +
      "</h2>" +
      body +
      '<div style="margin-top:12px"><button class="primary" data-act="close">' +
      (which === "receipt" ? "Return to free roam" : "Resume shift") +
      " ↗</button></div></div>";
    if (which === "map") drawMap(el("atlas") as HTMLCanvasElement, s, true);
  }
  function close() {
    if (overlay === "receipt") {
      s.phase = "roam";
      save();
    }
    sheet("");
    updateHUD();
  }
  function resetPos() {
    s.x = garage.x;
    s.z = garage.z;
    s.a = 0;
    s.speed = 0;
    s.steer = 0;
    s.report = s.alert = held = 0;
    camAngle = orbit = 0;
    cam.position.set(s.x, 2.8, s.z - 5);
    if (current) {
      current.x = s.x;
      current.z = s.z;
    }
    save();
  }
  function doAction(a: string) {
    audio.start();
    if (a === "interact") interact();
    if (a === "seat") seat();
    if (a === "close") close();
    if (a === "radio") {
      audio.radio = !audio.radio;
      sheet("pause");
    }
    if (a === "sound") {
      audio.muted = !audio.muted;
      sheet("pause");
    }
    if (a === "garage") {
      resetPos();
      close();
      toast("Returned to Quay Garage");
    }
    if (a === "repair") {
      let ok = repair(s);
      if (ok) save();
      toast(
        ok
          ? "Garage service complete · ¤30"
          : "Repair requires ¤30 and a stopped, damaged vehicle at Quay Garage",
      );
    }
    if (a === "abandon") {
      s.phase = "roam";
      save();
      close();
      toast("Job released · free roam");
    }
  }
  document.addEventListener("click", (e) => {
    let t = (e.target as Element).closest<HTMLElement>("[data-act]");
    if (t) doAction(t.dataset.act!);
  });
  el("pause").onclick = () => sheet("pause");
  el("openmap").onclick = () => sheet("map");
  window.addEventListener("keydown", (e) => {
    if (
      [
        "ArrowUp",
        "ArrowLeft",
        "ArrowRight",
        "ArrowDown",
        "Space",
        "Tab",
      ].includes(e.code)
    )
      e.preventDefault();
    audio.start();
    if (e.repeat) return;
    keys.add(e.code);
    if (e.code === "Escape" || e.code === "KeyM") {
      if (overlay) close();
      else sheet(e.code === "KeyM" ? "map" : "pause");
      return;
    }
    if (overlay) {
      if (e.code === "Enter") close();
      return;
    }
    if (e.code === "KeyE" || e.code === "Enter") interact();
    if (e.code === "KeyF") seat();
    if (e.code === "KeyR") doAction("repair");
    if (e.code === "KeyC") view = 1 - view;
    if (e.code === "KeyQ" && !current) {
      audio.chime();
      for (let p of crowd) if (dist(p.mesh.position, s) < 14) p.panic = 2;
      if (s.report > 0) {
        s.report = 0;
        toast("Distraction chirp / report interrupted");
      } else toast("Distraction chirp");
    }
    if (e.code === "KeyH" && current) {
      audio.tone(214, 0.29, "sawtooth");
      audio.tone(272, 0.27, "triangle");
    }
    if (e.code === "Space" && !current && jump === 0) jumpV = 4.2;
  });
  window.addEventListener("keyup", (e) => keys.delete(e.code));
  window.addEventListener("blur", () => keys.clear());
  canvas.onpointerdown = (e) => {
    audio.start();
    drag = true;
    canvas.setPointerCapture(e.pointerId);
  };
  canvas.onpointerup = () => (drag = false);
  canvas.onpointermove = (e) => {
    if (drag && !overlay) {
      orbit += e.movementX * 0.006;
      lastLook = 1.3;
    }
  };
  canvas.oncontextmenu = (e) => e.preventDefault();
  function updateHUD() {
    let active = s.phase === "pickup" || s.phase === "drop",
      offer = s.phase === "offer" || s.phase === "roam",
      p = target(s);
    el("jobtag").textContent = offer
      ? s.phase === "roam"
        ? "AVAILABLE CONTRACT"
        : "INCOMING ASSIGNMENT"
      : s.phase === "pickup"
        ? "01 / 02     COLLECTION"
        : "02 / 02     HANDOFF";
    el("jobtitle").textContent = s.runs ? "Harbor Express" : "First Shift";
    el("jobdesc").textContent = offer
      ? s.runs
        ? "Another manifest is ready for dispatch."
        : "Collect the sealed manifest at Tide Market."
      : (s.phase === "pickup"
          ? "Pick up the manifest at "
          : "Deliver the manifest to ") +
        p.name +
        ".";
    el("jobno").textContent = "JOB / " + String(s.runs + 1).padStart(3, "0");
    el("jobfoot").innerHTML = offer
      ? '<span>¤120 + BONUSES</span><button data-act="interact">E · ACCEPT ↗</button>'
      : "<span>◆ " +
        Math.ceil(
          route(s, p).reduce(
            (n, a, i, arr) => n + (i ? dist(a, arr[i - 1]) : 0),
            0,
          ),
        ) +
        " M</span><span>" +
        Math.floor(s.time / 60) +
        ":" +
        String(Math.floor(s.time) % 60).padStart(2, "0") +
        " ELAPSED</span>";
    el("vehicle").textContent = current?.name ?? "ROWAN VEY";
    el("gear").textContent =
      s.speed < -0.3
        ? "R"
        : Math.abs(s.speed) < 0.5
          ? "N"
          : String(Math.min(5, 1 + Math.floor(Math.abs(s.speed) / 6)));
    el("km").textContent = String(Math.round(Math.abs(s.speed) * 3.6)).padStart(
      3,
      "0",
    );
    el("power").style.width = 8 + Math.abs(s.speed) * 2.9 + "%";
    el("cond").textContent = Math.round(s.condition) + "%";
    el("wallet").textContent = String(s.cash).padStart(4, "0");
    el("clock").textContent =
      "16:" + String(42 + (Math.floor(s.total / 90) % 18));
    el("hood").textContent =
      s.x > 51
        ? "Breakwater"
        : s.x < -28
          ? "Foundry Row"
          : s.z > 120
            ? "Glassline"
            : "Tide Market";
    el("alert").textContent = s.report
      ? "▥  WITNESS REPORTING"
      : s.alert
        ? "▥  PORT PATROL  /  " + statusText
        : "";
    let ctxt = context();
    if (el("context").innerHTML !== ctxt) el("context").innerHTML = ctxt;
    el("keys").innerHTML = current
      ? "<kbd>WASD</kbd> DRIVE <kbd>SPACE</kbd> BRAKE <kbd>F</kbd> DISMOUNT <kbd>ESC</kbd> PAUSE"
      : "<kbd>WASD</kbd> MOVE <kbd>SHIFT</kbd> SPRINT <kbd>F</kbd> RIDE <kbd>ESC</kbd> PAUSE";
    drawMap(el("mini") as HTMLCanvasElement, s);
    navigate();
    el("way").hidden = !(active || offer);
    canvas.dataset.pose = [s.x, s.z, s.a, s.speed]
      .map((n) => n.toFixed(2))
      .join(",");
  }
  function step(dt: number) {
    waves(clock);
    let phase = Math.floor(clock / 8) % 2;
    signalMeshes[phase].setEnabled(true);
    signalMeshes[1 - phase].setEnabled(false);
    audio.beat(clock);
    let input = {
      gas:
        Number(keys.has("KeyW") || keys.has("ArrowUp")) -
        Number(keys.has("KeyS") || keys.has("ArrowDown")),
      turn:
        Number(keys.has("KeyD") || keys.has("ArrowRight")) -
        Number(keys.has("KeyA") || keys.has("ArrowLeft")),
      brake: keys.has("Space"),
      sprint: keys.has("ShiftLeft") || keys.has("ShiftRight"),
      view: camAngle + orbit,
    };
    tick(s, input, dt, solid);
    clock += dt;
    ttl -= dt;
    if (ttl <= 0 && notice) {
      notice = "";
      el("toast").textContent = "";
    }
    if (!current) {
      jumpV -= 11 * dt;
      jump = Math.max(0, jump + jumpV * dt);
      if (!jump) jumpV = 0;
      walker.position.set(
        s.x,
        jump + 0.04 + Math.abs(Math.sin(clock * 9)) * 0.045 * (s.speed ? 1 : 0),
        s.z,
      );
      walker.rotation.y = s.a;
    } else {
      current.mesh.position.set(s.x, 0.04, s.z);
      current.mesh.rotation.y = s.a;
      current.mesh.rotation.z =
        current.kind === "bike"
          ? -s.steer * Math.min(0.27, Math.abs(s.speed) * 0.019)
          : 0;
      current.x = s.x;
      current.z = s.z;
      current.a = s.a;
    }
    for (let t of traf) {
      let pos = t.mesh.position,
        p = t.points[t.next],
        d = dist(pos, p);
      if (d < 0.35) {
        t.next = (t.next + 1) % 4;
        continue;
      }
      let dx = (p.x - pos.x) / d,
        dz = (p.z - pos.z) / d;
      let horizontal = Math.abs(dx) > 0.5;
      let crossing = (horizontal ? XS : ZS).some((v) => {
        let ahead = (v - (horizontal ? pos.x : pos.z)) * (horizontal ? dx : dz);
        return ahead > 10 && ahead < 13;
      });
      let red = crossing && Math.floor(clock / 8) % 2 === (horizontal ? 0 : 1);
      let tail = traf.some((o) => {
        if (o === t) return false;
        let xx = o.mesh.position.x - pos.x,
          zz = o.mesh.position.z - pos.z,
          front = xx * dx + zz * dz;
        return front > 0.1 && front < 5.3 && Math.abs(xx * dz - zz * dx) < 1.75;
      });
      let front = (s.x - pos.x) * dx + (s.z - pos.z) * dz,
        side = Math.abs((s.x - pos.x) * dz - (s.z - pos.z) * dx);
      let v =
        red || tail || (front > 0 && front < 6.7 && side < 2.1) ? 0 : t.speed;
      t.moving = v;
      pos.x += dx * v * dt;
      pos.z += dz * v * dt;
      t.mesh.rotation.y = Math.atan2(dx, dz);
      if (current && dist(s, pos) < 2.15 && hit(s, true))
        toast("Traffic impact · port patrol notified");
    }
    for (let r of rides) {
      if (current !== r && current && dist(s, r) < 2 && hit(s, seen()))
        toast("Parked vehicle struck");
    }
    for (let p of crowd) {
      let m = p.mesh,
        pos = m.position,
        d = dist(pos, s);
      p.panic = Math.max(0, p.panic - dt);
      if (current && d < 6 && Math.abs(s.speed) > 7) p.panic = 3;
      if (current && d < 1.4 && hit(s, true)) {
        s.hits += 2;
        toast("Civilian endangered · safety bonus lost");
      }
      let dir = p.sg;
      let k: "x" | "z" = p.axis ? "x" : "z";
      pos[k] += dir * p.pace * (p.panic ? 2.8 : 1) * dt;
      if (Math.abs(pos[k] - p.home) > 20) p.sg = pos[k] > p.home ? -1 : 1;
      pos.y = 0.035 + Math.abs(Math.sin(clock * p.pace * 4 + p.home)) * 0.038;
      m.rotation.y = p.axis ? (p.sg * Math.PI) / 2 : p.sg > 0 ? 0 : Math.PI;
    }
    if (s.alert > 0) {
      let pos = patrol.position;
      let path = route(pos, s),
        p = path.find((v, i) => i > 0 && dist(pos, v) > 2) ?? s,
        d = dist(pos, p) || 1;
      let near = dist(pos, s);
      let visible =
        near < 31 &&
        !Array.from({ length: 7 }, (_, i) => (i + 1) / 8).some((k) =>
          solid(pos.x + (s.x - pos.x) * k, pos.z + (s.z - pos.z) * k, 0),
        );
      if (visible) s.alert = Math.max(s.alert, 9);
      statusText = visible
        ? "IDENTIFIED"
        : "SEARCH " + Math.ceil(s.alert) + "s";
      let dx = (p.x - pos.x) / d,
        dz = (p.z - pos.z) / d;
      patrol.rotation.y = Math.atan2(dx, dz);
      if (near > 2.6) {
        pos.x += dx * dt * 8;
        pos.z += dz * dt * 8;
      }
      held = near < 4 && Math.abs(s.speed) < 2 ? held + dt : 0;
      if (held > 3) {
        s.cash = Math.max(0, s.cash - 25);
        resetPos();
        toast("Port citation · returned to garage");
      }
    } else held = 0;
    train.position.set(
      100 - Math.abs(((clock * 4.3 + 116) % 440) - 220),
      7.69,
      32,
    );
    if (s.cd > flash + 0.4) audio.tone(74, 0.12, "triangle");
    flash = s.cd;
  }
  function frame(dt: number) {
    cam.fov +=
      (0.99 + Math.min(0.11, Math.abs(s.speed) * 0.0039) - cam.fov) *
      (1 - Math.exp(-dt * 3));
    if (current) {
      camAngle +=
        Math.atan2(Math.sin(s.a - camAngle), Math.cos(s.a - camAngle)) *
        (1 - Math.exp(-dt * 6));
      lastLook -= dt;
      if (lastLook < 0 && !drag) orbit *= Math.exp(-dt * 2.9);
    } else if (orbit) {
      camAngle += orbit;
      orbit = 0;
    }
    let a = camAngle + orbit,
      back = current
        ? view
          ? 8.3
          : current.kind === "bike"
            ? 5.45
            : 6.4
        : 3.75,
      height = current ? (view ? 3.75 : 2.58) : 2.05,
      dx = -Math.sin(a) * back - Math.cos(a) * 0.9,
      dz = -Math.cos(a) * back + Math.sin(a) * 0.9;
    let safe = 1;
    for (let f = 0.15; f <= 1; f += 0.1) {
      if (solid(s.x + dx * f, s.z + dz * f, 0.18)) {
        safe = Math.max(0.14, f - 0.1);
        break;
      }
    }
    let cx = s.x + dx * safe,
      cz = s.z + dz * safe,
      cy = height + jump * 0.42;
    cam.position.copyFromFloats(cx, cy, cz);
    cam.setTarget(
      new Vector3(
        s.x + Math.sin(a) * 4.6 + 0.23 * Math.cos(a),
        1.4 + jump * 0.56,
        s.z + Math.cos(a) * 4.6 - 0.23 * Math.sin(a),
      ),
    );
    sun.position.set(s.x + 56, 76, s.z + 36.8);
    audio.update(s.speed, !!current && !overlay);
    let p = target(s),
      point = Vector3.Project(
        new Vector3(p.x, 3.1, p.z),
        Matrix.Identity(),
        scene.getTransformMatrix(),
        cam.viewport.toGlobal(
          engine.getRenderWidth(),
          engine.getRenderHeight(),
        ),
      );
    let markerEl = el("way");
    markerEl.style.visibility =
      point.z > 0 &&
      point.z < 1 &&
      point.x > 0 &&
      point.x < engine.getRenderWidth()
        ? "visible"
        : "hidden";
    markerEl.style.left = (point.x / engine.getRenderWidth()) * 100 + "%";
    markerEl.style.top = (point.y / engine.getRenderHeight()) * 100 + "%";
    el("wayd").textContent =
      p.name.toUpperCase() + " · " + Math.round(dist(s, p)) + " M";
  }
  updateHUD();
  step(1 / 60);
  frame(1);
  window.addEventListener("resize", () => engine.resize());
  canvas.addEventListener("webglcontextlost", () =>
    fatal(
      "Graphics context lost. Reload to return to the last saved dispatch.",
    ),
  );
  scene.executeWhenReady(() => {
    el("boot").hidden = true;
  });
  engine.runRenderLoop(() => {
    let dt = Math.min(0.12, engine.getDeltaTime() / 1000);
    if (!overlay) {
      acc += dt;
      while (acc >= 1 / 60) {
        step(1 / 60);
        acc -= 1 / 60;
      }
      frame(dt);
      uiTimer += dt;
      if (uiTimer > 0.12) {
        updateHUD();
        uiTimer = 0;
      }
    }
    scene.render();
  });
}

if ("serviceWorker" in navigator && location.protocol !== "file:")
  window.addEventListener("load", () => {
    if (!document.querySelector('script[src*="/@vite/client"]'))
      void navigator.serviceWorker.register("./sw.js").catch(() => {});
  });
