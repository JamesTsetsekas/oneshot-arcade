import * as T from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import {
  islands,
  bridges,
  ores,
  vents,
  watch,
  specs,
  Match,
  type Entity,
  type Kind,
  type Point,
} from "./sim";
let seed = 7391;
const rand = () =>
  (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
const mat = new T.MeshStandardMaterial({
  vertexColors: true,
  flatShading: true,
  roughness: 0.79,
  metalness: 0.12,
});
type Part = T.Group;
function prim(
  g: Part,
  geo: T.BufferGeometry,
  c: string,
  x: number,
  y: number,
  z: number,
  sx = 1,
  sy = 1,
  sz = 1,
  rx = 0,
  ry = 0,
  rz = 0,
) {
  let m = new T.Mesh(geo, mat);
  m.position.set(x, y, z);
  m.scale.set(sx, sy, sz);
  m.rotation.set(rx, ry, rz);
  m.userData.c = c;
  g.add(m);
  return m;
}
const box = new T.BoxGeometry(1, 1, 1),
  oct = new T.OctahedronGeometry(1),
  ico = new T.IcosahedronGeometry(1, 0);
const block = (
  g: Part,
  c: string,
  x: number,
  y: number,
  z: number,
  w: number,
  h: number,
  l: number,
  ry = 0,
) => prim(g, box, c, x, y, z, w, h, l, 0, ry);
const cyl = (
  g: Part,
  c: string,
  x: number,
  y: number,
  z: number,
  top: number,
  bot: number,
  h: number,
  n = 8,
) => prim(g, new T.CylinderGeometry(top, bot, h, n), c, x, y, z);
function rod(g: Part, c: string, a: number[], b: number[], r: number) {
  let v = new T.Vector3(...a),
    w = new T.Vector3(...b),
    dir = w.clone().sub(v);
  let m = cyl(g, c, 0, 0, 0, r, r, dir.length(), 6);
  m.position.copy(v.add(w).multiplyScalar(0.5));
  m.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), dir.normalize());
}
function bake(g: Part) {
  let gs: T.BufferGeometry[] = [];
  g.updateMatrixWorld(true);
  g.traverse((o) => {
    if (!(o instanceof T.Mesh)) return;
    let geo = o.geometry.index ? o.geometry.toNonIndexed() : o.geometry.clone();
    geo.applyMatrix4(o.matrixWorld);
    for (const k of Object.keys(geo.attributes))
      if (k !== "normal" && k !== "position") geo.deleteAttribute(k);
    let col = new T.Color(o.userData.c),
      colors = [];
    for (let i = 0; i < geo.attributes.position.count; i++)
      colors.push(col.r, col.g, col.b);
    geo.setAttribute("color", new T.Float32BufferAttribute(colors, 3));
    gs.push(geo);
  });
  let merged = mergeGeometries(gs)!;
  gs.forEach((g) => g.dispose());
  let m = new T.Mesh(merged, mat);
  m.castShadow = true;
  m.receiveShadow = true;
  return m;
}
const gold = "#f0aa38",
  light = "#fff098",
  dark = "#363149",
  metal = "#827794",
  cream = "#d6c8a8";
function crystal(
  g: Part,
  x: number,
  z: number,
  h: number,
  r: number,
  cyan = true,
  y = 0,
) {
  let m = prim(
    g,
    new T.CylinderGeometry(r * 0.65, r, h * 0.72, 5),
    cyan ? "#1bbdac" : "#a150dd",
    x,
    y + h * 0.36,
    z,
  );
  let skew = (rand() - 0.5) * 0.65;
  m.rotation.z = skew;
  let xx = x - Math.sin(skew) * h * 0.35;
  let p = prim(
    g,
    new T.ConeGeometry(r * 0.67, h * 0.48, 5),
    cyan ? "#72ffe0" : "#df94fe",
    xx - Math.sin(skew) * h * 0.21,
    y + h * 0.86,
    z,
  );
  p.rotation.z = skew;
}
function machine(t: Kind, side: number) {
  let g = new T.Group(),
    d = specs[t];
  if (side) {
    let big = !d.speed;
    let size =
      t === "core"
        ? 2.2
        : t === "bay"
          ? 1.6
          : big
            ? 0.95
            : t === "guard"
              ? 0.68
              : 0.49;
    let n = t === "core" ? 7 : 5;
    for (let i = 0; i < n; i++) {
      let a = (i / n) * Math.PI * 2,
        k = size;
      let p = prim(
        g,
        ico,
        i % 2 ? "#743b91" : "#ae67bd",
        Math.cos(a) * k * 0.59,
        k * 0.57,
        Math.sin(a) * k * 0.59,
        k * 0.45,
        k * (big ? 1.35 : 0.76),
        k * 0.5,
      );
      p.rotation.z = -Math.cos(a) * 0.45;
      p.rotation.x = Math.sin(a) * 0.45;
      rod(
        g,
        "#49334f",
        [0, k * 0.7, 0],
        [Math.cos(a) * k * 1.1, 0.05, Math.sin(a) * k * 1.1],
        k * 0.11,
      );
    }
    if (t === "scout" || t === "lancer") {
      for (let side of [-1, 1]) {
        let petal = prim(
          g,
          ico,
          t === "scout" ? "#ba97dc" : "#9a67c3",
          side * size * 0.95,
          size * 0.85,
          -0.1,
          size * (t === "scout" ? 1.18 : 0.76),
          size * 0.14,
          size * 0.6,
        );
        petal.rotation.z = side * 0.24;
      }
    }
    if (t === "guard") {
      for (let side of [-1, 1])
        rod(
          g,
          "#eacacb",
          [side * 0.3, 0.4, 0.24],
          [side * 0.63, 0.58, 0.94],
          0.11,
        );
    }
    prim(
      g,
      oct,
      "#ffa9ef",
      0,
      size * (big ? 1.48 : 0.88),
      0,
      size * 0.49,
      size * (big ? 0.95 : 0.48),
      size * 0.49,
    );
    return bake(g);
  }
  if (t === "core") {
    cyl(g, dark, 0, 0.18, 0, 2.05, 2.34, 0.36);
    cyl(g, metal, 0, 0.48, 0, 1.8, 2.08, 0.45);
    cyl(g, "#554858", 0, 0.94, 0, 1.58, 1.73, 0.55);
    cyl(g, gold, 0, 1.36, 0, 1.28, 1.65, 0.42);
    cyl(g, dark, 0, 1.67, 0, 1.22, 1.38, 0.28);
    cyl(g, cream, 0, 1.91, 0, 0.93, 1.2, 0.24);
    cyl(g, "#343247", 0, 2.12, 0, 0.76, 0.92, 0.24);
    prim(g, oct, "#ffe782", 0, 3.09, 0, 0.69, 1.05, 0.69, 0, 0.35);
    for (let i = 0; i < 12; i++) {
      let a = (i * Math.PI) / 6,
        x = Math.sin(a),
        z = Math.cos(a);
      block(g, "#b4a393", x * 1.7, 0.84, z * 1.7, 0.41, 0.2, 0.09, a);
      block(g, "#fff1a1", x * 1.47, 1.5, z * 1.47, 0.29, 0.085, 0.11, a);
      if (i % 2 === 0)
        block(g, "#4d4350", x * 1.76, 0.56, z * 1.76, 0.22, 0.22, 0.09, a);
    }
    for (let i = 0; i < 4; i++) {
      let a = Math.PI * 0.25 + (i * Math.PI) / 2,
        x = Math.cos(a),
        z = Math.sin(a);
      block(
        g,
        dark,
        x * 1.78,
        0.34,
        z * 1.78,
        0.78,
        0.6,
        1.35,
        -a + Math.PI / 2,
      );
      rod(
        g,
        gold,
        [x * 1.97, 0.48, z * 1.97],
        [x * 1.04, 2.22, z * 1.04],
        0.25,
      );
      rod(
        g,
        cream,
        [x * 1.04, 2.13, z * 1.04],
        [x * 0.64, 3.61, z * 0.64],
        0.12,
      );
      block(g, light, x * 1.88, 0.7, z * 1.88, 0.37, 0.12, 0.38);
    }
  } else if (t === "bay") {
    block(g, dark, 0, 0.18, 0, 3.1, 0.36, 2.65);
    block(g, metal, 0, 0.58, 0, 2.75, 0.76, 2.2);
    block(g, dark, 0, 0.94, 0, 2.55, 0.32, 2.1);
    for (let x of [-0.94, 0.94]) {
      block(g, gold, x, 1.26, 0, 0.67, 0.57, 2.56);
      block(g, cream, x, 1.6, -0.51, 0.52, 0.13, 1.28);
      block(g, light, x, 1.26, 1.29, 0.45, 0.16, 0.04);
      cyl(g, dark, x, 1.75, -0.69, 0.19, 0.22, 0.37);
    }
    for (let z = -0.84; z < 0.85; z += 0.32)
      block(g, metal, 0, 1.17, z, 1.1, 0.12, 0.1);
    block(g, "#292533", 0, 0.55, 1.16, 1.15, 0.66, 0.15);
    for (let i = 0; i < 4; i++)
      block(g, cream, -0.49 + i * 0.32, 0.16, 1.58, 0.12, 0.18, 0.55);
  } else if (t === "grid" || t === "tap") {
    cyl(g, dark, 0, 0.2, 0, 0.95, 1.08, 0.4);
    cyl(g, metal, 0, 0.62, 0, 0.51, 0.87, 0.54);
    cyl(g, gold, 0, 1.08, 0, 0.35, 0.54, 0.5);
    rod(g, dark, [0, 1.22, 0], [0, 2.36, 0], 0.13);
    for (let y of [1.35, 1.72, 2.1]) {
      cyl(g, t === "tap" ? "#db83fa" : light, 0, y, 0, 0.55, 0.44, 0.11);
    }
    prim(g, oct, t === "tap" ? "#bc67fc" : gold, 0, 2.49, 0, 0.27, 0.53, 0.27);
  } else if (t === "guard" || t === "lancer") {
    let siege = t === "lancer";
    for (let sign of [-1, 1]) {
      let x = sign * (siege ? 0.48 : 0.39);
      block(g, dark, x, 0.13, 0.11, 0.32, 0.26, 0.59);
      block(g, cream, x, 0.28, 0.25, 0.25, 0.09, 0.25);
      rod(g, "#6d6377", [x, 0.24, -0.01], [x * 1.19, 0.57, -0.22], 0.12);
      rod(g, gold, [x * 1.19, 0.57, -0.22], [x * 0.65, 0.94, 0.03], 0.17);
      block(g, metal, x * 1.19, 0.59, -0.21, 0.27, 0.22, 0.21);
    }
    block(g, dark, 0, 0.93, 0, 0.84, 0.41, 0.67);
    prim(
      g,
      new T.CylinderGeometry(0.42, 0.55, 0.38, 6),
      cream,
      0,
      1.2,
      0,
      1.18,
      1,
      0.94,
    );
    for (let x of [-0.44, 0.44]) {
      block(g, gold, x, 1.25, -0.04, 0.34, 0.32, 0.63);
      block(g, "#ffdf82", x, 1.24, 0.3, 0.21, 0.12, 0.06);
    }
    block(g, dark, 0, 1.44, 0.14, 0.43, 0.27, 0.43);
    block(g, "#bdffee", 0, 1.45, 0.365, 0.32, 0.075, 0.04);
    block(g, metal, 0.51, 1.07, 0.29, 0.28, 0.21, 0.63);
    rod(
      g,
      "#443c4f",
      [0.51, 1.09, 0.49],
      [0.51, 1.09, siege ? 1.65 : 1.13],
      siege ? 0.14 : 0.095,
    );
    if (siege) {
      block(g, gold, 0.51, 1.09, 1.43, 0.36, 0.31, 0.47);
      block(g, dark, -0.34, 1.49, -0.32, 0.44, 0.37, 0.53);
      for (let x of [-0.43, -0.25])
        cyl(g, "#a9ebdc", x, 1.69, -0.32, 0.055, 0.055, 0.1);
    }
  } else {
    let k = t === "worker" ? 0.84 : 1;
    for (let x of [-0.43, 0.43])
      for (let z of [-0.36, 0.38]) {
        block(g, "#322f40", x, 0.16, z, 0.29, 0.31, 0.53);
        rod(g, metal, [x, 0.23, z], [x * 0.63, 0.66, z * 0.72], 0.1);
        block(g, cream, x, 0.31, z + 0.13, 0.27, 0.12, 0.14);
      }
    block(g, dark, 0, 0.54, 0, 0.83, 0.4, 1.02);
    prim(
      g,
      new T.CylinderGeometry(0.5, 0.64, 0.35, 6),
      gold,
      0,
      0.81,
      0.03,
      1,
      1,
      1.2,
    );
    block(g, cream, -0.17, 1, -0.02, 0.38, 0.13, 0.52);
    block(g, "#2e4447", 0, 0.79, 0.57, 0.52, 0.17, 0.09);
    block(g, "#9ffff0", 0, 0.81, 0.63, 0.3, 0.072, 0.04);
    if (t === "worker") {
      for (let x of [-0.32, 0.32])
        rod(g, gold, [x, 0.49, 0.37], [x * 1.2, 0.24, 0.85], 0.1);
    } else {
      let x = t === "scout" ? 0.3 : 0;
      block(g, dark, x, 1.09, 0.3, 0.29, 0.23, 0.83);
      rod(g, metal, [x, 1.08, 0.42], [x, 1.08, 1.02], 0.11);
      block(g, gold, x, 1.09, 0.88, 0.22, 0.2, 0.19);
    }
    g.scale.setScalar(k);
  }
  return bake(g);
}
function land(
  g: Part,
  cx: number,
  cz: number,
  rx: number,
  rz: number,
  small = false,
) {
  const N = small ? 9 : 44;
  let coords: number[] = [],
    colors: number[] = [];
  let rim = Array.from({ length: N }, () => 0.98 + rand() * 0.07);
  let prev: number[][] = [[cx, 0.01, cz]];
  const radii = [0.17, 0.36, 0.55, 0.75, 1, 1.012, 0.967, 0.86, 0.65],
    counts = [6, 13, 22, 32, N, N, N, N, N];
  for (let l = 0; l < radii.length; l++) {
    let n = counts[l],
      ring = Array.from({ length: n }, (_, i) => {
        let ang = ((i + (l < 4 ? (rand() - 0.5) * 0.46 : 0)) / n) * Math.PI * 2;
        let r = radii[l] * (l < 4 ? 0.94 + rand() * 0.12 : rim[i]);
        let y =
          l < 4
            ? (rand() - 0.5) * 0.1
            : l === 4
              ? rand() * 0.18
              : l === 5
                ? -0.29 - rand() * 0.28
                : l === 6
                  ? -1.05 - rand() * 0.61
                  : l === 7
                    ? -2.3 - rand() * 1.3
                    : -4.8 - rand() * 3.4;
        return [cx + Math.cos(ang) * rx * r, y, cz + Math.sin(ang) * rz * r];
      });
    let palette =
      l < 5
        ? [
            "#9691a2",
            "#96909f",
            "#938d9e",
            "#a39bab",
            "#9892a3",
            "#a098aa",
            "#9994a3",
          ]
        : l === 5
          ? ["#82788c", "#8a7e93", "#756b81"]
          : l === 6
            ? ["#5a5068", "#66586f", "#73657c"]
            : l === 7
              ? ["#494155", "#594b66", "#61566e"]
              : ["#362f44", "#4d4159", "#493e56"];
    let tri = (a: number[], b: number[], c: number[]) => {
      coords.push(...a, ...b, ...c);
      let color = new T.Color(palette[Math.floor(rand() * palette.length)]);
      for (let k = 0; k < 3; k++) colors.push(color.r, color.g, color.b);
    };
    let i = 0,
      j = 0;
    while (j < n || i < prev.length) {
      if (j === n || (i + 1) / prev.length < (j + 1) / n) {
        if (prev.length > 1)
          tri(prev[i % prev.length], prev[(i + 1) % prev.length], ring[j % n]);
        i++;
      } else {
        tri(prev[i % prev.length], ring[(j + 1) % n], ring[j % n]);
        j++;
      }
    }
    prev = ring;
  }
  let geo = new T.BufferGeometry();
  geo.setAttribute("position", new T.Float32BufferAttribute(coords, 3));
  geo.setAttribute("color", new T.Float32BufferAttribute(colors, 3));
  geo.computeVertexNormals();
  let m = new T.Mesh(geo, mat);
  m.receiveShadow = true;
  g.add(m);
}
function fogMaterial(tex: T.CanvasTexture) {
  const m = mat.clone();
  m.onBeforeCompile = (shader) => {
    shader.uniforms.uVision = { value: tex };
    shader.vertexShader =
      "varying vec2 terrainXZ;\n" +
      shader.vertexShader.replace(
        "#include <worldpos_vertex>",
        "#include <worldpos_vertex>\nterrainXZ=(modelMatrix*vec4(transformed,1.)).xz;",
      );
    shader.fragmentShader =
      "uniform sampler2D uVision; varying vec2 terrainXZ;\n" +
      shader.fragmentShader.replace(
        "#include <opaque_fragment>",
        "float sight=texture2D(uVision,(terrainXZ+vec2(24.,52.))/80.).r;outgoingLight=mix(outgoingLight*vec3(.24,.24,.36)+vec3(.025,.017,.035),outgoingLight,sight);\n#include <opaque_fragment>",
      );
  };
  return m;
}
export class View {
  fogCanvas = document.createElement("canvas");
  fogTex = new T.CanvasTexture(this.fogCanvas);
  fogTick = -20;
  debug = false;
  scene = new T.Scene();
  cam = new T.OrthographicCamera();
  renderer: T.WebGLRenderer;
  aim = { x: 0, z: 2 };
  zoom = 28;
  models = new Map<string, T.Mesh>();
  entities = new Map<number, T.Mesh>();
  tokens = new Map<number, T.Mesh>();
  marks = new T.Group();
  fx = new T.Group();
  ghost = new T.Mesh(
    new T.RingGeometry(1.35, 1.48, 32),
    new T.MeshBasicMaterial({ color: 0x9dffb8, side: T.DoubleSide }),
  );
  hit = new T.Raycaster();
  clock = 0;
  vw = 1;
  vh = 1;
  constructor(public canvas: HTMLCanvasElement) {
    this.renderer = new T.WebGLRenderer({
      canvas,
      antialias: true,
      alpha: true,
      powerPreference: "high-performance",
    });
    this.renderer.setPixelRatio(Math.min(devicePixelRatio, 1.6));
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = T.PCFSoftShadowMap;
    this.renderer.setClearColor(0, 0);
    this.scene.add(new T.HemisphereLight(0xffebff, 0x797393, 2.15));
    let sun = new T.DirectionalLight(0xffe5c3, 2.05);
    sun.position.set(-20, 40, -16);
    sun.castShadow = true;
    Object.assign(sun.shadow.camera, {
      left: -51,
      right: 51,
      top: 51,
      bottom: -51,
      far: 130,
    });
    sun.shadow.mapSize.set(2048, 2048);
    sun.shadow.normalBias = 0.08;
    this.scene.add(sun);
    let landGroup = new T.Group();
    this.scene.add(landGroup);
    islands.forEach((i) => land(landGroup, i.x, i.z, i.rx, i.rz));
    let props = new T.Group();
    for (const [x, z, r] of [
      [-8, -6, 1.1],
      [-11, 4, 0.9],
      [6, 8, 0.85],
      [13, -19, 0.7],
      [31, -24, 1.1],
    ]) {
      for (let j = 0; j < 5; j++) {
        const px = x + (rand() - 0.5) * 1.05,
          pz = z + (rand() - 0.5) * 0.85;
        prim(props, ico, "#514e65", px, 0.17, pz, 0.55, 0.42, 0.52);
        crystal(
          props,
          px,
          pz,
          (0.4 + rand() * 0.95) * r,
          0.16 + rand() * 0.12,
          true,
          0.14,
        );
      }
    }
    for (let i = 0; i < 48; i++) {
      let x = rand() * 97 - 36,
        z = rand() * 90 - 58;
      if (
        islands.some(
          (s) =>
            Math.hypot((x - s.x) / (s.rx + 4), (z - s.z) / (s.rz + 4)) < 1.03,
        )
      )
        continue;
      let y = -3 - rand() * 8,
        r = 0.32 + rand() * 1.85;
      prim(
        props,
        ico,
        "#70617e",
        x,
        y,
        z,
        r,
        r * (1.1 + rand()),
        r * 0.7,
        rand(),
        rand(),
      );
      if (i % 4 === 0)
        crystal(props, x, z, r * 1.7, r * 0.36, true, y + r * 0.75);
    }
    for (const is of islands) {
      for (let i = 0; i < 88; i++) {
        let a = rand() * 6.283,
          r = i < 61 ? 0.82 + rand() * 0.17 : rand() * 0.87,
          x = is.x + Math.cos(a) * is.rx * r,
          z = is.z + Math.sin(a) * is.rz * r,
          h = i < 61 ? 0.14 + rand() * 0.83 : 0.035 + rand() * 0.09;
        if (bridges.flat().some((q) => Math.hypot(q.x - x, q.z - z) < 2.8))
          continue;
        prim(
          props,
          ico,
          i % 4 ? "#726580" : "#aea0b2",
          x,
          h * 0.19,
          z,
          h * 1.6,
          h,
          h * 1.22,
          rand() * 0.4,
          rand() * 4,
        );
        if (i % 8 === 0 && r > 0.8) {
          for (let j = 0; j < 3; j++) {
            let qx = x + rand() * 0.55,
              qz = z + rand() * 0.45;
            rod(
              props,
              "#584761",
              [qx, 0, qz],
              [qx + 0.12, 0.62 + rand() * 0.45, qz - 0.1],
              0.045,
            );
            prim(
              props,
              ico,
              "#a18aa9",
              qx + 0.12,
              0.65,
              qz - 0.1,
              0.16,
              0.36,
              0.15,
            );
          }
        }
      }
    }
    ores.forEach((o) => {
      for (let i = 0; i < 14; i++) {
        let a = i * 2.4,
          r = Math.sqrt(i / 14) * 2;
        crystal(
          props,
          o.x + Math.cos(a) * r,
          o.z + Math.sin(a) * r,
          0.7 + rand() * 1.85,
          0.26 + rand() * 0.37,
        );
      }
    });
    vents.forEach((v) => {
      cyl(props, "#5a486d", v.x, 0.06, v.z, 1.04, 1.22, 0.2);
      for (let i = 0; i < 6; i++)
        crystal(
          props,
          v.x + Math.cos(i) * 0.63,
          v.z + Math.sin(i) * 0.63,
          0.5 + rand() * 0.75,
          0.21,
          false,
        );
    });
    // Survey stakes, poured foundations and inset service markings.
    for (let [x, z, r] of [
      [-2, 0, 2.6],
      [3.5, 3.5, 2.02],
      [-5, 4, 1.26],
    ]) {
      cyl(props, "#665e70", x, 0.055, z, r, r + 0.13, 0.14, 8);
      for (let j = 0; j < 8; j++) {
        let a = (j * Math.PI) / 4;
        let px = x + Math.sin(a) * r * 0.89,
          pz = z + Math.cos(a) * r * 0.89;
        block(
          props,
          j % 2 ? "#b3a3a4" : "#dbbd80",
          px,
          0.14,
          pz,
          0.67,
          0.018,
          0.09,
          a,
        );
      }
    }
    for (let i = 0; i < 3; i++) {
      const a = [-4.95 + i * 0.095, 0.17, 3.25],
        b = [-4.35 + i * 0.1, 0.17, 2.21],
        c = [-3.18 + i * 0.1, 0.17, 1.39];
      rod(props, "#4c4352", a, b, 0.075);
      rod(props, "#685c63", b, c, 0.075);
    }
    for (let i = 0; i < 9; i++) {
      let x = -1.6 + i * 0.53,
        z = 2.15 + i * 0.13;
      block(
        props,
        i % 3 === 0 ? "#c5b38c" : "#827b8a",
        x,
        0.11,
        z,
        0.31,
        0.025,
        0.56,
        -0.45,
      );
    }
    for (let [x, z] of [
      [-4.5, -1.4],
      [-4.35, -2.1],
      [3.4, 5.4],
      [4.3, 5.6],
      [6.4, 3.8],
    ]) {
      block(props, "#4e485b", x, 0.23, z, 0.7, 0.44, 0.5);
      block(props, "#b69f76", x, 0.46, z, 0.62, 0.09, 0.45);
      for (let off of [-0.19, 0.19])
        block(props, "#58505c", x + off, 0.5, z, 0.07, 0.04, 0.47);
    }
    for (let i = 0; i < 53; i++) {
      let a = rand() * 6.28,
        r = rand() * 0.89,
        is = islands[i % 3],
        x = is.x + Math.cos(a) * is.rx * r,
        z = is.z + Math.sin(a) * is.rz * r;
      for (let j = 0; j < 3; j++) {
        let xx = x + 0.25 + rand() * 0.65,
          zz = z + 0.14 - rand() * 0.56;
        rod(
          props,
          "#797585",
          [x, 0.09, z],
          [xx, 0.09, zz],
          0.018 + rand() * 0.017,
        );
        x = xx;
        z = zz;
      }
    }
    for (let [a, b] of bridges) {
      let dx = b.x - a.x,
        dz = b.z - a.z,
        n = Math.ceil(Math.hypot(dx, dz) / 0.62),
        rot = Math.atan2(dx, dz);
      for (let i = 0; i <= n; i++) {
        let x = a.x + (dx * i) / n,
          z = a.z + (dz * i) / n;
        block(props, "#585367", x, 0.08, z, 2.9, 0.3, 0.65, rot);
        block(props, "#aca1a9", x, 0.24, z, 2.38, 0.05, 0.52, rot);
        for (let s of [-1, 1]) {
          let xx = x + s * Math.cos(rot) * 1.35,
            zz = z - s * Math.sin(rot) * 1.35;
          block(
            props,
            i % 4 ? "#453d51" : gold,
            xx,
            0.4,
            zz,
            0.19,
            0.56,
            0.6,
            rot,
          );
          if (i % 4 === 0)
            block(props, light, xx, 0.71, zz, 0.19, 0.07, 0.23, rot);
        }
      }
    }
    cyl(props, dark, watch.x, 0.18, watch.z, 0.8, 1.18, 0.35);
    cyl(props, metal, watch.x, 1.05, watch.z, 0.18, 0.49, 1.5);
    prim(props, oct, "#c7eddf", watch.x, 2.27, watch.z, 0.52, 0.94, 0.52);
    const terrainMat = fogMaterial(this.fogTex);
    this.fogCanvas.width = this.fogCanvas.height = 320;
    this.fogTex.flipY = false;
    landGroup.children.forEach((m) => ((m as T.Mesh).material = terrainMat));
    const decor = bake(props);
    decor.material = terrainMat;
    this.scene.add(decor);
    this.ghost.rotation.x = -1.571;
    this.ghost.visible = false;
    this.scene.add(this.ghost, this.marks, this.fx);
    for (let t of Object.keys(specs) as Kind[])
      for (let s = 0; s < 2; s++) this.models.set(t + s, machine(t, s));
    this.resize();
  }
  resize() {
    this.vw = innerWidth;
    this.vh = innerHeight;
    this.renderer.setSize(this.vw, this.vh, false);
    this.camera();
  }
  camera() {
    let h = this.zoom,
      w = (h * this.vw) / this.vh;
    Object.assign(this.cam, {
      left: -w / 2,
      right: w / 2,
      top: h / 2,
      bottom: -h / 2,
      near: 0.1,
      far: 170,
    });
    this.aim.x = Math.max(-9, Math.min(34, this.aim.x));
    this.aim.z = Math.max(-39, Math.min(8, this.aim.z));
    this.cam.position.set(this.aim.x + 11, 32, this.aim.z + 27);
    this.cam.lookAt(this.aim.x, 0, this.aim.z);
    this.cam.updateProjectionMatrix();
    this.cam.updateMatrixWorld();
  }
  world(x: number, y: number) {
    this.hit.setFromCamera(
      new T.Vector2((x / this.vw) * 2 - 1, 1 - (y / this.vh) * 2),
      this.cam,
    );
    let v = new T.Vector3();
    this.hit.ray.intersectPlane(new T.Plane(new T.Vector3(0, 1, 0), 0), v);
    return { x: v.x, z: v.z };
  }
  screen(p: Point, y = 0) {
    let v = new T.Vector3(p.x, y, p.z).project(this.cam);
    return { x: ((v.x + 1) * this.vw) / 2, y: ((1 - v.y) * this.vh) / 2 };
  }
  pick(x: number, y: number) {
    this.hit.setFromCamera(
      new T.Vector2((x / this.vw) * 2 - 1, 1 - (y / this.vh) * 2),
      this.cam,
    );
    let hits = this.hit.intersectObjects(
      [...this.entities.values()].filter((m) => m.visible),
      false,
    );
    return hits[0]?.object.userData.id as number | undefined;
  }
  ring(r: number, color: number) {
    let m = new T.Mesh(
      new T.RingGeometry(r, r + 0.068, 48),
      new T.MeshBasicMaterial({
        color,
        transparent: true,
        opacity: 0.94,
        depthWrite: false,
      }),
    );
    m.rotation.x = -Math.PI / 2;
    return m;
  }
  cargo = new Map<number, T.Mesh>();
  cargoMesh = new T.Mesh(
    new T.OctahedronGeometry(0.28),
    new T.MeshBasicMaterial({ color: 0x8effdd }),
  );
  beamMesh = new T.LineBasicMaterial({ color: 0x9effe6 });
  render(sim: Match, sel: number[], dt: number) {
    this.clock += dt;
    this.camera();
    if (sim.tick < this.fogTick || sim.tick >= this.fogTick + 5) {
      this.fogTick = sim.tick;
      let ctx = this.fogCanvas.getContext("2d")!;
      ctx.fillStyle = "black";
      ctx.fillRect(0, 0, 320, 320);
      let lights = sim.ents
        .filter((e) => !e.side)
        .map((e) => ({ x: e.x, z: e.z, r: e.t === "scout" ? 12 : 8 }));
      if (sim.owner === 0) lights.push({ ...watch, r: 10 });
      for (const e of lights) {
        let x = (e.x + 24) * 4,
          y = (e.z + 52) * 4,
          r = e.r * 4;
        const gr = ctx.createRadialGradient(x, y, r * 0.76, x, y, r * 1.18);
        gr.addColorStop(0, "white");
        gr.addColorStop(1, "rgba(255,255,255,0)");
        ctx.fillStyle = gr;
        ctx.fillRect(x - r * 1.2, y - r * 1.2, r * 2.4, r * 2.4);
      }
      this.fogTex.needsUpdate = true;
    }
    let live = new Set<number>();
    for (let e of sim.ents) {
      live.add(e.id);
      let m = this.entities.get(e.id);
      if (
        m &&
        (m.userData.faction !== sim.faction || m.userData.kind !== e.t)
      ) {
        this.scene.remove(m);
        this.entities.delete(e.id);
        m = undefined;
      }
      if (!m) {
        m = this.models.get(e.t + (e.side ^ sim.faction))!.clone();
        m.userData.id = e.id;
        m.userData.faction = sim.faction;
        m.userData.kind = e.t;
        m.position.set(e.x, 0, e.z);
        this.scene.add(m);
        this.entities.set(e.id, m);
      }
      m.visible = !e.side || sim.visible(0, e);
      m.position.lerp(new T.Vector3(e.x, 0.045, e.z), Math.min(1, dt * 25));
      m.rotation.y = specs[e.t].speed ? e.angle : -0.18;
      m.scale.y = e.build
        ? Math.max(0.12, 1 - e.build / (specs[e.t].time * 20))
        : 1;
      if (e.t === "scout") m.position.y += Math.sin(this.clock * 3) * 0.018;
      if (e.t === "worker") {
        let cargo = this.cargo.get(e.id);
        if (!cargo) {
          cargo = this.cargoMesh.clone();
          this.scene.add(cargo);
          this.cargo.set(e.id, cargo);
        }
        cargo.visible = m.visible && e.load > 0;
        cargo.position.copy(m.position);
        cargo.position.y += 1.03;
      }
      let ring = this.tokens.get(e.id);
      if (!ring) {
        ring = this.ring(
          specs[e.t].r * 1.18 + 0.12,
          e.side ? 0xfb87dc : 0xffd26b,
        );
        this.scene.add(ring);
        this.tokens.set(e.id, ring);
      }
      ring.visible =
        m.visible && (sel.includes(e.id) || (!specs[e.t].speed && !e.side));
      ring.position.set(e.x, 0.18, e.z);
      (ring.material as T.MeshBasicMaterial).opacity = sel.includes(e.id)
        ? 1
        : 0.52;
    }
    for (let [id, m] of this.entities)
      if (!live.has(id)) {
        this.scene.remove(m);
        let cargo = this.cargo.get(id);
        if (cargo) {
          this.scene.remove(cargo);
          this.cargo.delete(id);
        }
        this.entities.delete(id);
        let r = this.tokens.get(id)!;
        this.scene.remove(r);
        r.geometry.dispose();
        (r.material as T.Material).dispose();
        this.tokens.delete(id);
      }
    this.fx.children.forEach((o) => {
      (o as T.Line).geometry.dispose();
      ((o as T.Line).material as T.Material).dispose();
    });
    this.fx.clear();
    for (const u of sim.ents) {
      if (
        u.t !== "worker" ||
        u.job !== "mine" ||
        u.load ||
        (u.side && !sim.visible(0, u))
      )
        continue;
      let n = ores[u.target];
      if (
        Math.hypot(u.x - n.x, u.z - n.z) > 1.65 ||
        Math.sin(this.clock * 6 + u.id) < -0.65
      )
        continue;
      let end = new T.Vector3(
        n.x + Math.sin(u.id) * 0.35,
        0.6 + Math.sin(this.clock * 4) * 0.18,
        n.z,
      );
      this.fx.add(
        new T.Line(
          new T.BufferGeometry().setFromPoints([
            new T.Vector3(u.x, 0.66, u.z),
            end,
          ]),
          this.beamMesh.clone(),
        ),
      );
    }
    for (let shot of sim.shots) {
      if (!sim.visible(0, shot.a) && !sim.visible(0, shot.b)) continue;
      let a = new T.Vector3(shot.a.x, 1, shot.a.z),
        b = new T.Vector3(shot.b.x, 0.65, shot.b.z),
        t = (sim.tick - shot.tick) / 7;
      this.fx.add(
        new T.Line(
          new T.BufferGeometry().setFromPoints([
            a.clone().lerp(b, t),
            a.clone().lerp(b, Math.min(1, t + 0.42)),
          ]),
          new T.LineBasicMaterial({ color: shot.side ? 0xf995ee : 0xffe591 }),
        ),
      );
    }
    this.renderer.render(this.scene, this.cam);
  }
}
