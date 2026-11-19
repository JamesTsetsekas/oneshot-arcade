import * as T from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { random, TAU, height, houses, towers, trees, rocks } from "./world.js";
const rand = random(1907),
  mat = new T.MeshLambertMaterial({
    vertexColors: true,
    flatShading: true,
    side: T.DoubleSide,
  }),
  geos = new Map();
const shapes = {
  box: new T.BoxGeometry(),
  ball: new T.IcosahedronGeometry(1, 0),
  gem: new T.SphereGeometry(1, 8, 5),
};
function cyl(n, top = 1, bot = 1) {
  let k = n + "/" + top + "/" + bot;
  return (shapes[k] ??= new T.CylinderGeometry(top, bot, 1, n, 1));
}
function mesh(g, col, x, y, z, w, h, d, rx = 0, ry = 0, rz = 0, parent = null) {
  let obj = new T.Object3D();
  obj.position.set(x, y, z);
  obj.scale.set(w, h, d);
  obj.rotation.set(rx, ry, rz);
  obj.updateMatrix();
  if (parent) {
    let m = new T.Mesh(g, colorMat(col));
    m.position.copy(obj.position);
    m.rotation.copy(obj.rotation);
    m.scale.copy(obj.scale);
    parent.add(m);
    return m;
  }
  let list = geos.get(g);
  if (!list) geos.set(g, (list = []));
  list.push([obj.matrix, new T.Color(col)]);
}
const materials = new Map();
function colorMat(c) {
  if (!materials.has(c))
    materials.set(
      c,
      new T.MeshLambertMaterial({
        color: c,
        flatShading: true,
        side: T.DoubleSide,
      }),
    );
  return materials.get(c);
}
const box = (...v) => mesh(shapes.box, ...v),
  ball = (...v) => mesh(shapes.ball, ...v),
  tube = (...v) => mesh(cyl(8), ...v),
  cone = (...v) => mesh(cyl(7, 0, 1), ...v);
function tri(positions, colors, scene, material = mat) {
  let g = new T.BufferGeometry();
  g.setAttribute("position", new T.Float32BufferAttribute(positions, 3));
  g.setAttribute("color", new T.Float32BufferAttribute(colors, 3));
  g.computeVertexNormals();
  let mesh = new T.Mesh(g, material);
  mesh.receiveShadow = true;
  scene.add(mesh);
}
const clay = "#c87247",
  dark = "#324a4c",
  cream = "#ffdda1",
  ivory = "#fff0bc",
  jade = "#257f78",
  ink = "#283d46",
  bronze = "#985c43";
export function buildWorld(scene) {
  scene.background = new T.Color("#83d3d2");
  scene.fog = new T.FogExp2("#b3d5c9", 0.0031);
  scene.add(new T.HemisphereLight("#fffbdf", "#cca68b", 1.85));
  let sun = new T.DirectionalLight("#fff0cd", 2.05);
  sun.position.set(-90, 130, 60);
  scene.add(sun);
  sun.castShadow = true;
  Object.assign(sun.shadow.camera, {
    left: -90,
    right: 90,
    top: 90,
    bottom: -90,
    near: 1,
    far: 340,
  });
  sun.shadow.mapSize.set(2048, 2048);
  sun.shadow.normalBias = 0.055;
  sun.shadow.bias = -0.00015;
  const sky = new T.Mesh(
    new T.SphereGeometry(700, 48, 28),
    new T.ShaderMaterial({
      side: T.BackSide,
      depthWrite: false,
      vertexShader:
        "varying float h;void main(){h=normalize(position).y;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}",
      fragmentShader:
        "varying float h;void main(){gl_FragColor=vec4(mix(vec3(.93,.88,.73),mix(vec3(.48,.82,.82),vec3(.12,.50,.66),smoothstep(.08,.85,h)),smoothstep(-.08,.3,h)),1.);}",
    }),
  );
  scene.add(sky);
  // Triangulated ochre uplands and paths, in world space.
  let p = [],
    c = [],
    N = 98,
    side = 2.5,
    rows = [];
  const dirt = (x, z) =>
    Math.min(
      Math.abs(x - 5 * Math.sin(z * 0.06)) * 0.77,
      Math.abs(z - 25 - 4 * Math.sin(x * 0.06)),
      Math.abs(z + 25 - 3 * Math.sin(x * 0.1)),
    );
  for (let j = 0; j <= N; j++) {
    rows[j] = [];
    for (let i = 0; i <= N; i++) {
      let x = (i - N / 2) * side + (rand() - 0.5) * 1.3,
        z = (j - N / 2) * side + (rand() - 0.5) * 1.3;
      rows[j].push([x, height(x, z), z]);
    }
  }
  for (let j = 0; j < N; j++)
    for (let i = 0; i < N; i++)
      for (let v of [
        [rows[j][i], rows[j + 1][i], rows[j][i + 1]],
        [rows[j][i + 1], rows[j + 1][i], rows[j + 1][i + 1]],
      ]) {
        let [x, , z] = v[0];
        if (Math.hypot(x, z) > 118 + Math.sin(x * 0.07) * 3) continue;
        let col = new T.Color(
          dirt(x, z) < 3.7
            ? "#dfae71"
            : Math.sin(x * 0.15 + z * 0.1) + Math.sin(z * 0.17) > 0.85
              ? "#83a36a"
              : "#baae65",
        ).offsetHSL(rand() * 0.014 - 0.007, 0.01, (rand() - 0.5) * 0.043);
        p.push(...v.flat());
        for (let k = 0; k < 3; k++) c.push(col.r, col.g, col.b);
      }
  tri(p, c, scene);
  for (let i = 0; i < 135; i++) {
    let a = (i / 135) * TAU,
      r = 118;
    ball(
      i % 3 ? "#be8160" : "#dab080",
      Math.cos(a) * r,
      -7,
      Math.sin(a) * r,
      9,
      10 + rand() * 5,
      9,
      rand(),
      a,
    );
  }
  for (let i = 0; i < 72; i++) {
    let a = i * 2.4,
      r = 185 + rand() * 155,
      x = r * Math.sin(a),
      z = r * Math.cos(a),
      h = 15 + rand() * 60;
    mesh(cyl(7, 0.22, 1), "#899894", x, -14, z, 26 + rand() * 30, h, 28, 0, a);
    mesh(cyl(7, 0.55, 1), "#b9ac91", x, h * 0.45 - 15, z, 13, 5, 14, 0, a);
  }
  // Slender floating landforms, broken strata and suspended navigation beacons.
  for (const [x, y, z, s] of [
    [-51, 41, -112, 1.25],
    [50, 52, -152, 1.6],
    [-140, 55, -45, 0.8],
    [135, 35, 68, 1.2],
  ]) {
    mesh(
      cyl(7, 1, 0.17),
      "#825d50",
      x,
      y - 6 * s,
      z,
      12 * s,
      13 * s,
      8 * s,
      0.08,
      0.4,
    );
    mesh(
      cyl(7, 0.85, 1),
      "#ccb17c",
      x,
      y + s,
      z,
      12 * s,
      2.7 * s,
      8 * s,
      0.08,
      0.4,
    );
    cone("#407666", x + 3 * s, y + 5 * s, z, 2.4 * s, 7 * s, 2 * s);
    cone("#40806d", x - 4 * s, y + 3.7 * s, z, 1.7 * s, 4.6 * s, 1.6 * s);
    ball("#967961", x + 4 * s, y - 18 * s, z, 2 * s, 3 * s, 2 * s);
  }
  for (let i = 0; i < 30; i++) {
    let a = rand() * TAU,
      r = 285 + rand() * 80,
      y = 30 + rand() * 103;
    for (let k = 0; k < 6; k++) {
      let puff = Math.sin((k / 5) * Math.PI);
      mesh(
        shapes.gem,
        k % 3 ? "#fff4d7" : "#fff8e2",
        Math.sin(a) * r + k * 6,
        y + puff * 2 + rand(),
        Math.cos(a) * r,
        5 + puff * 9,
        1 + puff * (3 + rand() * 3),
        4 + puff * 4,
      );
    }
  }
  // Kite-shaped wind wisps slowly taper to points above the mountain shelf.
  p = [];
  c = [];
  for (let i = 0; i < 14; i++) {
    let x = rand() * 440 - 220,
      z = -175 - rand() * 130,
      y = 31 + rand() * 99;
    let col = new T.Color(i % 2 ? "#cce5d6" : "#a5dbcd");
    for (let k = 0; k < 8; k++) {
      let xa = x + k * 4,
        ya = y + Math.sin(k * 0.3) * 2,
        xb = xa + 4,
        yb = y + Math.sin((k + 1) * 0.3) * 2,
        ww = Math.sin(((k + 1) / 9) * Math.PI) * 0.53;
      p.push(
        xa,
        ya,
        z,
        xb,
        yb,
        z,
        xb,
        yb + ww,
        z,
        xa,
        ya,
        z,
        xb,
        yb + ww,
        z,
        xa,
        ya + ww,
        z,
      );
      for (let n = 0; n < 6; n++) c.push(col.r, col.g, col.b);
    }
  }
  tri(p, c, scene);
  // Ground shadows and foliage arranged in distinct biome clusters.
  function shadow(x, z, sx, sz) {
    mesh(
      cyl(10),
      "#8e874e",
      x + 0.45,
      height(x, z) + 0.035,
      z + 0.35,
      sx,
      0.045,
      sz,
    );
  }
  for (let [x, z, h, v] of trees) {
    let y = height(x, z);
    shadow(x, z, h * 0.6, h * 0.37);
    tube("#7e6745", x, y + h * 0.28, z, 0.24, h * 0.62, 0.24);
    if (v > 0.48) {
      for (let k = 0; k < 3; k++)
        cone(
          ["#386c58", "#50835c", "#649766"][k],
          x,
          y + h * (0.54 + 0.2 * k),
          z,
          h * (0.38 - 0.08 * k),
          h * (0.76 - 0.12 * k),
          h * (0.38 - 0.08 * k),
          0,
          v * 5,
        );
    } else {
      for (let k = 0; k < 3; k++)
        ball(
          ["#547b50", "#78924c", "#92a556"][k],
          x + (k - 1) * h * 0.15,
          y + h * (0.78 + 0.06 * k),
          z + 0.4 * Math.cos(k),
          h * 0.43,
          h * 0.32,
          h * 0.35,
          0.2 * k,
          v * 3,
        );
    }
  }
  for (let [x, z, s] of rocks) {
    shadow(x, z, s, s * 0.8);
    ball(
      "#a6987b",
      x,
      height(x, z) + s * 0.26,
      z,
      s,
      s * 0.77,
      s * 0.86,
      0.3,
      x,
    );
  }
  p = [];
  c = [];
  for (let i = 0; i < 24500; i++) {
    let x = (rand() - 0.5) * 226,
      z = (rand() - 0.5) * 226;
    if (Math.hypot(x, z) > 114 || dirt(x, z) < 3.9) continue;
    let y = height(x, z) - 0.05,
      h = 0.19 + rand() * 0.48,
      w = h * 0.23;
    let col = new T.Color(i % 6 ? "#a49752" : "#ebcf80");
    for (let k = 0; k < 3; k++) {
      let ox = x + (k - 1) * 0.18;
      p.push(
        ox - w,
        y,
        z,
        ox + w,
        y,
        z + 0.04,
        ox + 0.16 * (k - 1),
        y + h * (k === 1 ? 1 : 0.75),
        z + 0.02,
      );
      for (let n = 0; n < 3; n++) c.push(col.r, col.g, col.b);
    }
  }
  tri(p, c, scene);
  for (let [x, z, w, d, h] of houses) {
    let y = height(x, z);
    box("#c49768", x, y + h * 0.44 - 0.7, z, w + 0.35, h + 1.2, d + 0.35);
    box("#f1ca88", x, y + h * 0.59, z, w, h * 0.74, d);
    box(dark, x, y + h, z, w + 0.75, 0.4, d + 0.75);
    mesh(
      cyl(4, 0.62, 1),
      jade,
      x,
      y + h + 0.9,
      z,
      w * 0.8,
      1.7,
      d * 0.8,
      0,
      Math.PI / 4,
    );
    for (let j = -1; j <= 1; j++)
      box(
        j ? "#4b6964" : ink,
        x + j * w * 0.31,
        y + 2,
        z + d * 0.51,
        1.15,
        2.6,
        0.25,
      );
    box(clay, x, y + 3.7, z + d * 0.58, w * 0.79, 0.28, 1.8, -0.17);
    for (let s of [-1, 1])
      box(bronze, x + s * w * 0.36, y + 1.5, z + d * 0.65, 0.14, 3.4, 0.14);
    for (let k = 0; k < 3; k++)
      box(
        cream,
        x - w * 0.4 + k * w * 0.4,
        y + h + 0.22,
        z + d * 0.52,
        0.6,
        0.8,
        0.5,
      );
  }
  const rotors = [];
  for (let [x, z, h] of towers) {
    let y = height(x, z);
    mesh(
      cyl(8, 0.7, 1),
      "#c79866",
      x,
      y + h * 0.45,
      z,
      3.1,
      h * 0.98,
      3.1,
      0,
      0.36,
    );
    for (let k = 0; k < 4; k++)
      mesh(
        cyl(8, 0.96, 1),
        k % 2 ? cream : bronze,
        x,
        y + h * (0.16 + k * 0.21),
        z,
        3.05 - k * 0.18,
        0.55,
        3.05 - k * 0.18,
        0,
        0.36,
      );
    for (let k = -1; k <= 1; k++)
      box(ink, x + k * 0.85, y + h * 0.74, z + 2.19, 0.42, h * 0.16, 0.32);
    tube(dark, x, y + h, z, 3.25, 1.1, 3.25);
    mesh(cyl(8, 0.66, 1), jade, x, y + h + 1.1, z, 3.5, 1.5, 3.5);
    cone(bronze, x, y + h + 3, z, 2.4, 2.8, 2.4);
    if (h > 14) {
      let g = new T.Group();
      g.position.set(x, y + h + 0.3, z + 3.4);
      scene.add(g);
      for (let k = 0; k < 5; k++) {
        let a = (k / 5) * TAU,
          blade = new T.Group();
        blade.rotation.z = a;
        g.add(blade);
        box(bronze, 0, 2.8, 0, 0.19, 5.8, 0.14, 0, 0, 0, blade);
        box(
          k % 2 ? cream : "#d48348",
          -0.45,
          3.7,
          0,
          1.15,
          3.65,
          0.15,
          0,
          0.3,
          -0.13,
          blade,
        );
        for (let j = 0; j < 2; j++)
          box(
            "#834f3a",
            -0.45,
            3.2 + j * 1.1,
            0.11,
            1.16,
            0.09,
            0.08,
            0,
            0,
            -0.13,
            blade,
          );
      }
      ball(cream, 0, 0, 0.35, 0.76, 0.76, 0.64, 0, 0, 0, g);
      rotors.push(g);
    }
  }
  for (let [x, z, y] of [
    [0, -24, height(0, -24) + 13],
    [-1, -39, height(0, -40) + 9],
  ]) {
    box(cream, x, y, z, 15, 2.8, 4);
    for (let i = -3; i <= 3; i++)
      box(bronze, x + i * 2, y + 1.65, z, 1.4, 0.8, 4);
  }
  // Route pennants with alternating screenprinted salvage colours.
  for (let [x, z] of [
    [-8, 37],
    [12, 20],
    [-14, 0],
    [25, 8],
    [44, 34],
    [-52, 36],
    [7, -6],
  ]) {
    let y = height(x, z);
    tube(bronze, x, y + 3.5, z, 0.13, 7, 0.13);
    tube(cream, x, y + 6.9, z, 0.22, 0.45, 0.22);
    box(dark, x + 1.15, y + 6.65, z, 2.6, 0.12, 0.14);
    box(clay, x + 1.2, y + 5.35, z, 1.9, 2.45, 0.09, 0, 0, -0.06);
    box(
      cream,
      x + 1.2,
      y + 5.65,
      z + 0.075,
      0.55,
      0.55,
      0.07,
      0,
      0,
      Math.PI / 4,
    );
    box(cream, x + 1.2, y + 4.55, z + 0.07, 1.9, 0.15, 0.07);
  }
  // The abbey's brass astrolabe is its landmark against the sky.
  {
    let y = height(0, -42) + 42;
    for (let k = 0; k < 3; k++)
      mesh(
        new T.TorusGeometry(1, 0.037, 6, 48),
        k === 1 ? jade : "#b47c42",
        0,
        y,
        -42,
        4.25,
        4.25,
        4.25,
        k * 0.69,
        k * 0.72,
        k * 0.15,
      );
    tube(bronze, 0, y - 5.7, -42, 0.23, 4.2, 0.23);
    ball("#ecb85f", 0, y, -42, 1.13, 1.13, 1.13);
    for (let s of [-1, 1]) ball(cream, s * 4.2, y, -42, 0.29, 0.29, 0.29);
  }
  // Abbey arcades, masonry quoins, sailcloth awnings and a copper spire.
  for (let [x, z, h] of towers) {
    let y = height(x, z);
    for (let j = 0; j < 8; j++) {
      let a = (j * Math.PI) / 4 + 0.36;
      for (let k = 0; k < 5; k++) {
        let r = 2.67 - k * 0.105;
        box(
          k % 2 ? "#a78362" : "#d7ad7d",
          x + Math.sin(a) * r,
          y + h * (0.08 + k * 0.145),
          z + Math.cos(a) * r,
          0.5,
          0.34,
          0.27,
          0,
          a,
        );
      }
    }
    for (let j = 0; j < 4; j++) {
      let a = (j * Math.PI) / 2;
      box(
        bronze,
        x + Math.sin(a) * 2.88,
        y + h * 0.35,
        z + Math.cos(a) * 2.88,
        0.6,
        h * 0.67,
        1.22,
        0,
        a,
      );
    }
    tube(cream, x, y + h + 4.25, z, 0.12, 2.1, 0.12);
    ball(jade, x, y + h + 5.35, z, 0.32, 0.49, 0.32);
  }
  for (let [x, z, w, d, h] of houses) {
    let y = height(x, z);
    for (let side of [-1, 1])
      for (let k = 0; k < 4; k++)
        box(
          cream,
          x + side * w * 0.48,
          y + 1.2 + k * 0.97,
          z + d * 0.5,
          0.73,
          0.42,
          0.38,
        );
    for (let k = -1; k <= 1; k++) {
      box(cream, x + k * w * 0.31, y + 3.11, z + d * 0.53, 1.36, 0.23, 0.4);
      box(bronze, x + k * w * 0.31, y + 2.36, z + d * 0.53, 0.12, 1.33, 0.1);
    }
    tube(bronze, x + w * 0.3, y + h + 1.5, z - d * 0.23, 0.36, 2.8, 0.36);
    tube(dark, x + w * 0.3, y + h + 2.93, z - d * 0.23, 0.47, 0.2, 0.47);
  }
  // Fluttering lines of small triangular flags span the road.
  p = [];
  c = [];
  for (let [x1, z1, x2, z2, yadd] of [
    [-8, 37, 12, 20, 6.4],
    [-8, -24, 8, -24, 13.6],
    [-24, -21, 18, -24, 6],
    [25, 8, 44, 34, 6.2],
  ]) {
    let y1 = height(x1, z1) + yadd,
      y2 = height(x2, z2) + yadd;
    for (let j = 0; j < 15; j++) {
      const a = j / 15,
        b = (j + 1) / 15,
        pt = (t) =>
          new T.Vector3(
            x1 + (x2 - x1) * t,
            y1 + (y2 - y1) * t - 1.3 * Math.sin(t * Math.PI),
            z1 + (z2 - z1) * t,
          ),
        v = pt(a),
        u = pt(b);
      let cord = new T.Line(
        new T.BufferGeometry().setFromPoints([v, u]),
        new T.LineBasicMaterial({ color: bronze }),
      );
      scene.add(cord);
      let col = new T.Color([jade, cream, clay][j % 3]),
        tip = pt(a + 0.023);
      tip.y -= 0.75;
      tip.z += 0.19;
      p.push(...v.toArray(), ...pt(a + 0.045).toArray(), ...tip.toArray());
      for (let k = 0; k < 3; k++) c.push(col.r, col.g, col.b);
    }
  }
  tri(p, c, scene);
  // Field flowers and broken pebbles.
  for (let i = 0; i < 950; i++) {
    let x = rand() * 165 - 82,
      z = rand() * 160 - 80;
    if (dirt(x, z) < 4) continue;
    let y = height(x, z);
    if (i % 3) {
      let s = 0.08 + rand() * 0.14;
      ball(
        i % 4 ? "#d7ba8d" : "#8f8766",
        x,
        y + 0.03,
        z,
        s * 1.8,
        s * 0.7,
        s,
        0,
        x,
      );
    } else
      for (let k = 0; k < 4; k++) {
        let xx = x + rand() * 0.95,
          zz = z + rand() * 0.81,
          yy = height(xx, zz);
        box("#77804a", xx, yy + 0.21, zz, 0.028, 0.43, 0.028);
        ball(
          i % 2 ? "#f6cf72" : "#e89872",
          xx,
          yy + 0.45,
          zz,
          0.1,
          0.085,
          0.09,
        );
      }
  }
  for (let [g, list] of geos) {
    let inst = new T.InstancedMesh(g, colorMat("#ffffff"), list.length);
    list.forEach(([m, c], i) => {
      inst.setMatrixAt(i, m);
      inst.setColorAt(i, c);
    });
    inst.castShadow = true;
    inst.receiveShadow = true;
    scene.add(inst);
  }
  geos.clear();
  return rotors;
}
export function character(bot = false, id = 0) {
  const g = new T.Group();
  let accent = bot ? ["#c56449", "#d4873b", "#a65c62"][id % 3] : "#df5932",
    suit = bot ? "#3e6062" : "#256663",
    skin = "#a36b4d";
  const b = (col, x, y, z, w, h, d, rx = 0, ry = 0, rz = 0) =>
    box(col, x, y, z, w, h, d, rx, ry, rz, g);
  const l = (col, x, y, z, w, h, d, rx = 0, ry = 0, rz = 0) =>
    ball(col, x, y, z, w, h, d, rx, ry, rz, g);
  const legs = [];
  for (let s of [-1, 1]) {
    let leg = new T.Group();
    leg.position.set(0.18 * s, 1.03, 0);
    g.add(leg);
    box("#334a4a", 0, -0.26, 0, 0.3, 0.59, 0.32, -0.08, 0, s * 0.045, leg);
    box("#4a5853", 0, -0.7, 0.035, 0.26, 0.48, 0.29, 0.1, 0, 0, leg);
    box("#493c34", 0, -0.95, 0.095, 0.31, 0.21, 0.47, 0, 0, 0, leg);
    box(cream, 0, -0.68, 0.17, 0.21, 0.11, 0.05, 0, 0, 0, leg);
    legs.push(leg);
  }
  l(suit, 0, 1.48, 0, 0.49, 0.64, 0.31);
  b("#634b38", 0, 1.15, 0, 0.77, 0.14, 0.44);
  b(cream, 0, 1.16, 0.24, 0.18, 0.13, 0.06);
  l(accent, 0, 1.91, 0, 0.39, 0.2, 0.34);
  b(accent, -0.21, 1.57, -0.33, 0.19, 0.73, 0.07, -0.23, 0, -0.22);
  l(skin, 0, 2.17, 0.03, 0.32, 0.39, 0.3);
  l("#524c3c", 0, 2.31, -0.02, 0.361, 0.3, 0.34);
  b("#ecbd77", 0, 2.36, -0.03, 0.65, 0.11, 0.57);
  b(dark, 0, 2.27, 0.286, 0.6, 0.14, 0.09);
  for (let s of [-1, 1]) {
    b("#61bcb4", s * 0.15, 2.29, 0.34, 0.2, 0.11, 0.06);
    l(accent, s * 0.318, 2.21, 0, 0.09, 0.15, 0.14);
    l(suit, s * 0.43, 1.7, 0.07, 0.25, 0.31, 0.24);
    l(cream, s * 0.43, 1.62, 0.13, 0.25, 0.18, 0.24);
    l(skin, s * 0.39, 1.52, 0.32, 0.15, 0.16, 0.29, -0.3);
    l(dark, s * 0.34, 1.57, 0.59, 0.14, 0.14, 0.16);
  }
  b("#805537", 0, 1.53, -0.34, 0.64, 0.71, 0.3);
  b("#c58a49", 0, 1.62, -0.53, 0.59, 0.42, 0.12);
  b("#34645c", 0, 1.32, -0.51, 0.57, 0.23, 0.13);
  for (let s of [-1, 1])
    b("#f4c981", s * 0.17, 1.53, -0.61, 0.065, 0.61, 0.045);
  b("#ecdaab", 0, 1.64, -0.607, 0.16, 0.16, 0.04, 0, 0, 0.785);
  if (bot) {
    b(dark, 0.32, 1.62, 0.71, 0.15, 0.19, 0.8);
    b(cream, 0.32, 1.68, 0.85, 0.2, 0.17, 0.54);
    b(bronze, 0.32, 1.66, 1.19, 0.095, 0.1, 0.27);
  } // Rolled bedroll, shell fasteners and embroidered wing patch.
  for (let s of [-1, 1]) {
    b("#754f3e", s * 0.31, 1.82, -0.2, 0.12, 0.2, 0.48, -0.22, 0, s * 0.08);
    b("#ecb879", s * 0.31, 1.77, -0.37, 0.135, 0.08, 0.08);
    b("#3c514e", s * 0.16, 2.24, 0.356, 0.165, 0.068, 0.032);
    b("#b1e4cf", s * 0.16 - 0.032, 2.26, 0.381, 0.06, 0.04, 0.016);
    b("#ece0ad", s * 0.33, 2.18, -0.02, 0.045, 0.071, 0.18);
    b("#b97943", s * 0.25, 1.12, -0.29, 0.18, 0.21, 0.15);
  }
  mesh(
    cyl(10),
    "#44817f",
    0,
    1.91,
    -0.42,
    0.15,
    0.71,
    0.15,
    0,
    0,
    Math.PI / 2,
    g,
  );
  for (let s of [-1, 1])
    mesh(
      cyl(10),
      "#674b38",
      s * 0.22,
      1.91,
      -0.42,
      0.159,
      0.06,
      0.159,
      0,
      0,
      Math.PI / 2,
      g,
    );
  b("#295d60", 0, 1.61, -0.629, 0.29, 0.24, 0.025);
  for (let s of [-1, 1])
    b(cream, s * 0.06, 1.62, -0.647, 0.13, 0.052, 0.022, 0, 0, s * 0.4);
  b("#c49a65", 0, 2.12, 0.303, 0.083, 0.084, 0.08);
  b("#744836", 0, 2.02, 0.258, 0.143, 0.029, 0.043);
  for (let j = 0; j < 3; j++)
    b("#d8b274", -0.31 + j * 0.1, 1.33, 0.246, 0.062, 0.16, 0.054);
  g.userData.legs = legs;
  return g;
}
export function heldWeapon(w) {
  let g = new T.Group();
  let part = (color, x, y, z, dx, dy, dz) =>
    box(color, x, y, z, dx, dy, dz, 0, 0, 0, g);
  const len = [0.4, 0.87, 0.72][w],
    accent = ["#ba8158", jade, "#af744a"][w];
  part(dark, 0, 0, 0, 0.14, 0.18, len);
  part(cream, 0, 0.07, 0.09, 0.166, 0.13, len * 0.78);
  part(accent, 0, 0.04, len * 0.43, 0.19, 0.13, 0.19);
  part(bronze, 0, 0.04, len * 0.64, 0.093, 0.095, 0.2);
  part(dark, 0, -0.14, -0.09, 0.11, 0.22, 0.1);
  if (w) {
    part(bronze, 0, 0, -len * 0.55, 0.15, 0.15, 0.24);
    part(dark, 0, 0.18, 0, 0.085, 0.095, 0.21);
    part(accent, 0, -0.16, 0.09, 0.13, 0.25, 0.16);
    for (let k = 0; k < 4; k++)
      part(dark, 0, 0.146, k * 0.064 + 0.12, 0.13, 0.027, 0.025);
  }
  g.position.set(-0.37, 1.61, 0.66);
  g.rotation.y = 0.09;
  return batch(g);
}
export function chest() {
  const g = new T.Group();
  box(dark, 0, 0.35, 0, 1.65, 0.63, 1, 0, 0, 0, g);
  box("#dd963c", 0, 0.69, 0, 1.7, 0.43, 1.03, 0, 0, 0, g);
  for (let s of [-1, 1])
    box(cream, s * 0.57, 0.49, 0, 0.14, 0.81, 1.08, 0, 0, 0, g);
  box(jade, 0, 0.55, 0.54, 0.34, 0.34, 0.09, 0, 0, 0.785, g);
  return g;
}
export function sail() {
  const g = new T.Group();
  for (let s of [-1, 1]) {
    let p = [],
      c = [];
    for (let k = 0; k < 4; k++) {
      let rib = (n) => [s * n * 1.05, 4.25 - n * 0.15, -n * 0.25],
        tail = (n) => [s * n * 1.05, 3.6 - n * 0.12, -2.8 + n * 0.26];
      let a = rib(k),
        b = rib(k + 1),
        u = tail(k),
        v = tail(k + 1),
        mid = [s * (k + 0.5) * 1.05, 4.33 - k * 0.16, -1.18 - k * 0.08];
      p.push(
        ...a,
        ...b,
        ...mid,
        ...b,
        ...v,
        ...mid,
        ...v,
        ...u,
        ...mid,
        ...u,
        ...a,
        ...mid,
      );
      let color = new T.Color([jade, cream, clay, "#ea974a"][k]);
      for (let n = 0; n < 12; n++) c.push(color.r, color.g, color.b);
    }
    tri(p, c, g);
    box(bronze, s * 2, 3.96, -0.5, 4.15, 0.1, 0.1, 0, s * 0.19, -s * 0.14, g);
    box(ink, s * 1.05, 2.69, -0.2, 0.055, 2.6, 0.06, 0, 0, -s * 0.65, g);
  }
  return g;
}

export function batch(group) {
  const all = [];
  for (const child of [...group.children]) {
    if (child.isGroup) {
      batch(child);
      continue;
    }
    if (!child.isMesh || !child.material.color || child.material.vertexColors)
      continue;
    child.updateMatrix();
    let g = child.geometry.index
      ? child.geometry.toNonIndexed()
      : child.geometry.clone();
    g.applyMatrix4(child.matrix);
    g.deleteAttribute("uv");
    let colors = new Float32Array(g.attributes.position.count * 3),
      col = child.material.color;
    for (let i = 0; i < colors.length; i += 3) col.toArray(colors, i);
    g.setAttribute("color", new T.BufferAttribute(colors, 3));
    all.push(g);
    group.remove(child);
  }
  if (all.length) {
    const g = mergeGeometries(all);
    let merged = new T.Mesh(g, mat);
    merged.castShadow = true;
    merged.receiveShadow = true;
    group.add(merged);
    all.forEach((x) => x.dispose());
  }
  return group;
}
