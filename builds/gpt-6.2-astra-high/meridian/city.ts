import { Scene } from "@babylonjs/core/scene";
import { MeshBuilder } from "@babylonjs/core/Meshes/meshBuilder";
import { StandardMaterial } from "@babylonjs/core/Materials/standardMaterial";
import { DynamicTexture } from "@babylonjs/core/Materials/Textures/dynamicTexture";
import { Color3 } from "@babylonjs/core/Maths/math.color";
import { ShaderMaterial } from "@babylonjs/core/Materials/shaderMaterial";
import { Batch, rand, type P } from "./geometry";
import { XS, ZS } from "./sim.mjs";
export const blocks: { x: number; z: number; w: number; d: number }[] = [];
export function solid(x: number, z: number, r: number) {
  return blocks.some(
    (b) => Math.abs(b.x - x) < b.w / 2 + r && Math.abs(b.z - z) < b.d / 2 + r,
  );
}
export function sign(
  scene: Scene,
  x: number,
  y: number,
  z: number,
  w: number,
  h: number,
  title: string,
  bg: string,
  fg: string,
  yaw = 0,
  sub = "",
) {
  let plane = MeshBuilder.CreatePlane(title, { width: w, height: h }, scene);
  plane.position.set(x, y, z);
  plane.rotation.y = yaw;
  let tx = new DynamicTexture(
    title,
    { width: 1024, height: Math.max(48, Math.round((1024 * h) / w)) },
    scene,
    false,
  );
  let c = tx.getContext() as CanvasRenderingContext2D,
    H = tx.getSize().height;
  c.fillStyle = bg;
  c.fillRect(0, 0, 1024, H);
  c.fillStyle = fg;
  c.textAlign = "center";
  c.textBaseline = "middle";
  c.font = "900 " + Math.round(H * (sub ? 0.52 : 0.72)) + "px Arial";
  c.fillText(title, 512, H * (sub ? 0.38 : 0.52), 960);
  if (sub) {
    c.font = "bold " + Math.round(H * 0.18) + "px monospace";
    c.fillText(sub, 512, H * 0.8, 900);
  }
  tx.update();
  let m = new StandardMaterial(title, scene);
  m.diffuseTexture = tx;
  m.specularColor = Color3.Black();
  m.emissiveColor = new Color3(0.16, 0.15, 0.14);
  m.backFaceCulling = false;
  plane.material = m;
  return plane;
}
export function sky(scene: Scene) {
  const m = new ShaderMaterial(
    "sky",
    scene,
    {
      vertexSource:
        "precision highp float; attribute vec3 position; uniform mat4 worldViewProjection; varying vec3 v; void main(){v=position;gl_Position=worldViewProjection*vec4(position,1.);}",
      fragmentSource: `precision highp float;varying vec3 v;
float hash(vec2 f){return fract(sin(dot(f,vec2(127.1,311.7)))*43758.5453);}
float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+1.),f.x),f.y);}
void main(){vec3 d=normalize(v);float y=d.y;vec3 c=mix(vec3(1.,.79,.56),vec3(.52,.78,.80),smoothstep(-.035,.27,y));c=mix(c,vec3(.225,.56,.70),smoothstep(.22,.87,y));vec3 sd=normalize(vec3(.42,.21,1.));float a=length(d-sd);c=mix(c,vec3(1.,.83,.54),.42*exp(-5.*a));c=mix(c,vec3(1.,.95,.74),1.-smoothstep(.058,.062,a));vec2 p=d.xz/max(.06,y)*vec2(1.8,4.);float cloud=n(p)*.6+n(p*2.)*.28+n(p*4.)*.12;float cover=smoothstep(.61,.76,cloud)*smoothstep(.06,.21,y);c=mix(c,vec3(1.,.91,.77),cover*.70);gl_FragColor=vec4(c,1.);}`,
    },
    { attributes: ["position"], uniforms: ["worldViewProjection"] },
  );
  m.backFaceCulling = false;
  m.disableDepthWrite = true;
  const dome = MeshBuilder.CreateSphere(
    "trade wind sky",
    { diameter: 1800, segments: 20 },
    scene,
  );
  dome.infiniteDistance = true;
  dome.material = m;
  dome.isPickable = false;
  return dome;
}
export function harborWater(scene: Scene) {
  const m = new ShaderMaterial(
    "tidal surface",
    scene,
    {
      vertexSource:
        "precision highp float;attribute vec3 position;uniform mat4 world,worldViewProjection;varying vec3 pos;void main(){pos=(world*vec4(position,1.)).xyz;gl_Position=worldViewProjection*vec4(position,1.);}",
      fragmentSource: `precision highp float;varying vec3 pos;uniform float time;uniform vec3 eye;void main(){vec2 p=pos.xz;float f=sin(p.y*.74+sin(p.x*.44)+time*.8)+sin(p.y*1.23+p.x*.23-time*.66)*.54+sin(p.x*1.6+p.y*.32+time)*.31;vec3 dir=normalize(pos-eye);float glint=pow(max(0.,dot(normalize(dir.xz),normalize(vec2(.42,1.)))),92.);vec3 col=mix(vec3(.19,.55,.58),vec3(.40,.72,.70),smoothstep(-1.5,1.6,f)*.6+smoothstep(82.,270.,p.x)*.25);col=mix(col,vec3(.87,.87,.67),smoothstep(1.18,1.55,f)*(.32+glint*.62));col+=glint*.12;gl_FragColor=vec4(col,1.);}`,
    },
    {
      attributes: ["position"],
      uniforms: ["world", "worldViewProjection", "time", "eye"],
    },
  );
  m.backFaceCulling = false;
  let water = MeshBuilder.CreateGround(
    "tidal bay",
    { width: 540, height: 730 },
    scene,
  );
  water.position.set(352, -1.44, 42);
  water.material = m;
  return (t: number) => {
    m.setFloat("time", t);
    m.setVector3("eye", scene.activeCamera!.position);
  };
}
export function buildCity(scene: Scene, mat: StandardMaterial) {
  const land = new Batch(),
    b = new Batch(),
    far = new Batch(),
    rng = rand(1863),
    pick = (a: string[]) => a[Math.floor(rng() * a.length)];
  let cream = "#f6ddb3",
    teal = "#2f7275",
    navy = "#29464e",
    red = "#e97942",
    gold = "#e5ad50";
  land.box(-1, -0.41, 66, 168, 0.8, 306, "#d7c8ac");
  land.box(340, -1.7, 42, 520, 0.4, 720, "#61b5b3");
  for (let i = 0; i < 1350; i++) {
    let x = 82 + rng() * 410,
      z = -238 + rng() * 612;
    land.box(
      x,
      -1.475 + rng() * 0.02,
      z,
      0.6 + rng() * 5,
      0.014,
      0.08 + rng() * 0.48,
      pick(["#89c5b9", "#89c6bf", "#a9d5bf", "#5ca8aa"]),
    );
  }
  for (let x of XS) land.box(x, -0.04, 68, 17, 0.11, 294, "#505a60");
  for (let z of ZS) land.box(-1, -0.034, z, 164, 0.11, 17, "#505a60");
  for (let x of XS)
    for (let z = -78; z < 214; z += 4) {
      if (ZS.some((a) => Math.abs(a - z) < 10)) continue;
      land.box(x, 0.039, z, 0.14, 0.018, 2.1, "#efcc82");
      for (const s of [-1, 1]) {
        land.box(x + s * 7.6, 0.04, z, 0.11, 0.025, 4, "#e1dac7");
        if (z % 8 === 2)
          land.box(x + s * 4.1, 0.037, z, 0.14, 0.02, 1.48, "#d8d4c4");
      }
    }
  for (let z of ZS)
    for (let x = -80; x < 79; x += 4) {
      if (XS.some((a) => Math.abs(a - x) < 10)) continue;
      land.box(x, 0.04, z, 2.1, 0.02, 0.14, "#e4c47c");
    }
  for (let x of XS)
    for (let z of ZS) {
      for (let s of [-1, 1])
        for (let i = -6; i <= 6; i += 2) {
          land.box(x + i, 0.048, z + s * 10, 0.84, 0.018, 2.4, "#d7d3bf");
          land.box(x + s * 10, 0.046, z + i, 2.3, 0.02, 0.84, "#d7d3bf");
        }
      for (let s of [-1, 1]) {
        let xx = x + s * 9.3,
          zz = z - s * 9.3;
        b.tube([xx, 0, zz], [xx, 5.9, zz], 0.12, 0.085, navy);
        b.tube([xx, 5.8, zz], [xx - s * 3.1, 5.8, zz], 0.085, 0.08, navy);
        b.box(xx - s * 3, 5.4, zz, 0.41, 1.15, 0.38, navy);
        b.orb(xx - s * 3, 5.2, zz, 0.128, 0.128, 0.22, "#43565a");
        b.orb(xx - s * 3, 5.6, zz, 0.128, 0.128, 0.22, "#43565a");
      }
    }
  function palm(x: number, z: number, h: number) {
    let dir = rng() * 6,
      lean = 0.65 + rng() * 0.9;
    const p = (t: number): P => [
      x + lean * Math.sin(dir) * t * t,
      h * t,
      z + lean * Math.cos(dir) * t * t,
    ];
    for (let j = 0; j < 8; j++) {
      b.tube(
        p(j / 8),
        p((j + 1) / 8),
        0.25 - j * 0.012,
        0.2 - j * 0.011,
        j % 2 ? "#9d8466" : "#b89977",
        8,
      );
    }
    let top = p(1);
    for (let j = 0; j < 11; j++) {
      let a = dir + j * 2.4,
        len = h * (0.35 + rng() * 0.22);
      let mid: P = [
          top[0] + Math.cos(a) * len * 0.49,
          h + 1.6 + rng(),
          top[2] + Math.sin(a) * len * 0.49,
        ],
        tip: P = [
          top[0] + Math.cos(a) * len,
          h - 0.65 - rng(),
          top[2] + Math.sin(a) * len,
        ];
      let c = pick(["#397c66", "#408975", "#659665", "#487c59", "#88a66c"]);
      for (let s of [-1, 1]) {
        let v: P = [
          mid[0] - Math.sin(a) * 0.53 * s,
          mid[1] - 0.4,
          mid[2] + Math.cos(a) * 0.53 * s,
        ];
        b.face([top, mid, v], c, [0, 1, 0]);
        b.face([mid, tip, v], c, [0, 0.8, 0.1]);
        for (let k = 1; k <= 3; k++) {
          let t = k / 4,
            leaf: P = [
              mid[0] + (tip[0] - mid[0]) * t,
              mid[1] + (tip[1] - mid[1]) * t,
              mid[2] + (tip[2] - mid[2]) * t,
            ];
          b.face(
            [
              mid,
              leaf,
              [
                leaf[0] - Math.sin(a) * 0.45 * s,
                leaf[1] - 0.6,
                leaf[2] + Math.cos(a) * 0.45 * s,
              ],
            ],
            c,
            [0, 1, 0],
          );
        }
      }
    }
    b.box(x, 0.064, z, 1.35, 0.08, 1.35, "#877964");
  }
  let facades = [
    "#d29b7e",
    "#e7c49a",
    "#e3ae93",
    "#b7beba",
    "#d1b799",
    "#d7ceaf",
    "#98b8ad",
    "#edd4ac",
  ];
  let signs = [
    "TIDE SUPPLY",
    "SOLANA",
    "NORTH PIER",
    "PALOMA",
    "RIVET WORKS",
    "CASA LUMA",
    "QUAY POST",
    "MERCADO",
  ];
  let num = 0;
  for (let bx of [-34, 34])
    for (let bz of [-34, 34, 102, 170])
      for (let ix of [-1, 1])
        for (let iz of [-1, 1]) {
          let x = bx + ix * 11.7,
            z = bz + iz * 11.9,
            w = 20 + rng() * 2,
            d = 19 + rng() * 3,
            floors = 2 + Math.floor(rng() * 4),
            h = 3.6 + floors * 2.8,
            facade = pick(facades),
            accent = pick([teal, "#aa594d", "#497e8a", "#d18b52"]);
          blocks.push({ x, z, w, d });
          b.box(x, h / 2, z, w, h, d, facade);
          b.box(x, 0.34, z, w + 0.48, 0.68, d + 0.47, "#ac9f88");
          b.box(x, h - 0.18, z, w + 0.6, 0.4, d + 0.6, cream);
          b.box(x, h + 0.14, z, w + 0.15, 0.32, d + 0.16, accent);
          b.box(x, h + 0.49, z, w - 1, 0.38, d - 1, "#9c9b86");
          b.box(x + 2, h + 1.33, z - 2, 5, 2.05, 3.4, "#b5b6a0");
          b.box(x + 2, h + 2.43, z - 2, 5.24, 0.22, 3.65, cream);
          let wx = x + ix * (w / 2 + 0.04),
            wz = z + iz * (d / 2 + 0.04);
          for (let f = 0; f < floors; f++) {
            let y = 4.6 + 2.8 * f;
            for (let k = -2; k <= 2; k++) {
              let glass = pick(["#53767a", "#697f81", "#456671", "#799492"]);
              b.box(wx, y, z + k * 3.55, 0.13, 1.72, 2.22, glass);
              b.box(
                wx + ix * 0.18,
                y - 0.93,
                z + k * 3.55,
                0.62,
                0.19,
                2.6,
                cream,
              );
              b.box(wx + ix * 0.08, y, z + k * 3.55, 0.16, 1.73, 0.1, cream);
              b.box(x + k * 3.65, y, wz, 2.37, 1.72, 0.13, glass);
              b.box(
                x + k * 3.65,
                y - 0.94,
                wz + iz * 0.13,
                2.75,
                0.21,
                0.49,
                cream,
              );
            }
          }
          for (let k = -2; k <= 2; k++) {
            b.box(wx, 1.66, z + k * 3.65, 0.17, 2.6, 3.2, navy);
            b.box(x + k * 3.65, 1.66, wz, 3.14, 2.61, 0.18, navy);
          }
          for (let k = -7; k <= 7; k++) {
            b.box(
              wx + ix * 0.69,
              3.04,
              z + k * 1.28,
              1.65,
              0.27,
              1.28,
              k % 2 === 0 ? cream : accent,
            );
            b.box(
              wx + ix * 1.46,
              2.84,
              z + k * 1.28,
              0.16,
              0.37,
              1.28,
              k % 2 === 0 ? cream : accent,
            );
          }
          if ((ix === 1 && bx === 34) || iz === -1)
            sign(
              scene,
              x,
              3.18,
              wz + iz * 0.18,
              Math.min(w - 1, 15),
              1.27,
              signs[num % 8],
              accent,
              "#fff0cb",
              iz === -1 ? 0 : Math.PI,
            );
          if (ix === 1 && bx === 34)
            sign(
              scene,
              wx + 0.14,
              h - 1.4,
              z,
              14,
              1.95,
              signs[(num + 3) % 8],
              facade,
              "#334f54",
              -Math.PI / 2,
            );
          num++;
        }
  for (let x of [-79, -57, -11, 11, 57, 79])
    for (let z = -70; z < 208; z += 16) {
      if (ZS.some((a) => Math.abs(a - z) < 10)) continue;
      palm(x, z + (rng() - 0.5) * 3, 6.4 + rng() * 3.1);
    }
  for (let z = -77; z < 218; z += 4.4) {
    b.tube([81.5, 0, z], [81.5, 1.16, z], 0.105, 0.106, navy);
    if (z < 214) {
      for (let y of [0.45, 0.97])
        b.tube([81.5, y, z], [81.5, y, z + 4.4], 0.035, 0.037, teal);
    }
  }
  for (let z = -59; z < 212; z += 17) {
    b.box(78, 0.6, z, 1, 0.18, 2.5, "#966f52");
    b.box(78.44, 0.99, z, 0.13, 0.58, 2.56, "#ae8059");
    for (let s of [-1, 1]) b.box(78, 0.3, z + s * 0.84, 0.86, 0.6, 0.13, navy);
    b.tube([77.3, 0, z - 2], [77.3, 5.3, z - 2], 0.1, 0.065, navy);
    b.box(77, 5.28, z - 2, 0.79, 0.13, 0.39, cream);
  }
  // Kerbs, expansion joints, paint wear and drainage soften the long road ribbons.
  for (let x of XS)
    for (let z = -80; z < 218; z += 3.2) {
      if (ZS.some((v) => Math.abs(v - z) < 10)) continue;
      for (let side of [-1, 1]) {
        let xx = x + side * 8.65;
        land.box(xx, 0.072, z, 0.32, 0.12, 3.14, "#d4d2bc");
        if (z % 2 < 1)
          land.box(xx + side * 1.7, 0.022, z, 3.3, 0.01, 0.048, "#a49f8e");
      }
    }
  for (let i = 0; i < 4100; i++) {
    let x = XS[i % 3] + (rng() - 0.5) * 16,
      z = -82 + rng() * 300;
    land.box(
      x,
      0.041,
      z,
      0.027 + rng() * 0.083,
      0.004,
      0.04 + rng() * 0.14,
      i % 3 ? "#596469" : "#667075",
    );
  }
  for (let x of XS)
    for (let z of ZS) {
      land.tube(
        [x - 2, 0.047, z + 4],
        [x - 2, 0.058, z + 4],
        0.45,
        0.45,
        "#39474d",
        14,
      );
      for (let i = 0; i < 5; i++)
        land.box(
          x - 2,
          0.061,
          z + 3.78 + i * 0.11,
          0.54,
          0.009,
          0.042,
          "#586063",
        );
    }
  for (let i = 0; i < 21; i++) {
    let x = 119 + (i % 4) * 4,
      z = 91 + Math.floor(i / 4) * 6.6,
      c = ["#b65c46", "#45847f", "#c79860", "#517b95"][i % 4];
    far.box(x, 5.1, z, 3, 3.2, 6.1, c);
    for (let k = 0; k < 8; k++)
      far.box(x - 1.53, 5.1, z - 2.65 + k * 0.76, 0.09, 3.05, 0.1, "#8c8170");
  }
  for (let i = 0; i < 24; i++) {
    let x = 113 + rng() * 75,
      z = 42 + rng() * 165,
      h = 16 + rng() * 20;
    for (let side of [-1, 1])
      far.face(
        [
          [x, h, z],
          [x + side * 1.05, h + 0.29, z + 0.16],
          [x + side * 1.68, h + 0.19, z + 0.13],
          [x + side * 0.64, h + 0.12, z - 0.23],
        ],
        "#516b6b",
        [0, 1, 0],
      );
  }
  sign(
    scene,
    56.85,
    8.6,
    -29,
    2.65,
    6.7,
    "04",
    "#d77c49",
    "#ffe4b3",
    -Math.PI / 2,
    "QUAY",
  );
  for (let i = 0; i < 35; i++) {
    let x = 95 + rng() * 260,
      z = 253 + rng() * 50,
      y = 9 + rng() * 19,
      w = 4 + rng() * 8;
    far.box(x, y, z, w, 5 + rng() * 5, 6, "#d8b49a");
    far.box(x, y + 3.7, z, w + 0.3, 1.1, 6.25, "#b78266");
    for (let k = -1; k <= 1; k++)
      far.box(x + k * w * 0.29, y, z - 3.1, 0.66, 1.13, 0.21, "#7f9292");
  }
  // An elevated quay railway with riveted lattice spans.
  for (let x = -120; x < 125; x += 23) {
    for (let dz of [-2, 2]) {
      let z = 32 + dz;
      b.box(x + 11.5, 7.65, z, 23, 0.57, 0.38, teal);
      b.box(x + 11.5, 9.43, z, 23, 0.26, 0.28, teal);
      for (let k = 0; k < 6; k++) {
        let xx = x + (k * 23) / 6;
        b.tube([xx, 7.88, z], [xx + 23 / 12, 9.42, z], 0.097, 0.097, teal, 5);
        b.tube(
          [xx + 23 / 12, 9.42, z],
          [xx + 23 / 6, 7.88, z],
          0.097,
          0.097,
          teal,
          5,
        );
      }
    }
    b.box(x + 11.5, 7.42, 32, 23, 0.46, 4.4, "#7d9086");
    if (XS.every((v) => Math.abs(v - x) > 8.7)) {
      b.box(x, 3.6, 32, 1.15, 7.3, 3.1, "#bfac8c");
      b.box(x, 6.95, 32, 2.6, 1.1, 3.9, "#cfbfa1");
      blocks.push({ x, z: 32, w: 1.15, d: 3.1 });
    }
  }
  sign(
    scene,
    68,
    8.66,
    29.75,
    16,
    2.54,
    "SOUTH QUAY",
    "#285a61",
    "#ffe9b9",
    0,
    "PORT MERIDIAN   /   MUNICIPAL RAILWAY",
  );
  for (let x of [119, 153, 182]) {
    let z = 95 + (x - 119) * 2.3;
    far.box(x, 1.3, z, 19, 5, 44, "#858e88");
    for (let s of [-1, 1])
      far.tube([x + s * 5, 4, z], [x + s * 2, 32, z], 0.61, 0.5, red, 5);
    far.box(x, 31, z, 7, 3.5, 4.5, red);
    far.tube([x - 18, 36, z], [x + 15, 39, z], 0.5, 0.8, red, 4);
    far.tube([x, 43, z], [x - 18, 36, z], 0.2, 0.18, red);
    far.tube([x, 31, z], [x, 43, z], 0.39, 0.28, red);
    far.tube([x - 17, 35, z], [x - 17, 17, z], 0.05, 0.05, navy);
    far.box(x - 17, 16.4, z, 3, 1.3, 1.2, gold);
  }
  for (let x of [119, 153, 182]) {
    let z = 95 + (x - 119) * 2.3;
    for (let k = 0; k < 11; k++) {
      let xx = x - 18 + k * 3;
      let y = 36 + (k * 3) / 11;
      far.tube([xx, y, z], [xx + 1.5, y + 2.35, z], 0.115, 0.115, red, 5);
      far.tube(
        [xx + 1.5, y + 2.35, z],
        [xx + 3, y + 0.28, z],
        0.115,
        0.115,
        red,
        5,
      );
    }
    far.tube([x - 18, 38, z], [x + 15, 41, z], 0.21, 0.27, red, 5);
    far.box(x + 11, 37, z, 5, 3.5, 2.8, red);
  }
  for (let j = 0; j < 30; j++) {
    let x = 86 + rng() * 125,
      z = -75 + rng() * 303;
    if (x < 104 || j % 3 === 0) {
      far.orb(x, -0.85, z, 1.45, 0.65, 3.9, "#ece2c3");
      let h = 6 + rng() * 4;
      far.tube([x, -0.3, z], [x, h, z], 0.054, 0.04, navy);
      far.face(
        [
          [x, h, z],
          [x, 0.4, z - 0.3],
          [x, 0.4, z - 3],
        ],
        j % 3 ? cream : red,
        [0.65, 0.35, -0.3],
      );
      far.face(
        [
          [x, h - 0.7, z + 0.2],
          [x, 0.4, z + 0.34],
          [x, 0.4, z + 2.15],
        ],
        "#f7e7bb",
        [0.65, 0.35, -0.3],
      );
    }
  }
  for (let i = 0; i < 95; i++) {
    let a = (i / 95) * Math.PI * 2,
      r = 270 + rng() * 95,
      x = Math.sin(a) * r,
      z = 67 + Math.cos(a) * r;
    far.orb(
      x,
      -13,
      z,
      43 + rng() * 57,
      20 + rng() * 55,
      45 + rng() * 70,
      pick(["#92a5a2", "#9ba8a3", "#a5aaa0", "#8b9d9a"]),
      7,
      4,
    );
  }
  for (let j = 0; j < 110; j++) {
    let x = -213 + rng() * 470,
      z = 232 + rng() * 86;
    if (j % 3 === 0) {
      x = -109 - rng() * 95;
      z = -126 + rng() * 380;
    }
    let h = 8 + rng() * 50,
      w = 7 + rng() * 12,
      c = pick(["#aeafa4", "#d5b99d", "#95aaaa", "#adb5b0", "#cdbda8"]);
    far.box(x, h * 0.48, z, w, h, w * 0.85, c);
    for (let y = 3; y < h - 1; y += 3.3)
      far.box(x, y, z, w + 0.17, 0.62, w * 0.85 + 0.17, "#849b9e");
  }
  // South Reach Light stands above a terraced breakwater beyond the marina.
  let lx = 121,
    lz = 58;
  far.orb(lx, -1.8, lz, 8, 3, 12, "#9e9c85", 12, 5);
  far.tube([lx, 0.15, lz], [lx, 1.55, lz], 5, 4.5, "#bdab8b", 14);
  for (let i = 0; i < 5; i++)
    far.tube(
      [lx, 1.5 + i * 2.38, lz],
      [lx, 1.5 + (i + 1) * 2.38, lz],
      2.12 - i * 0.15,
      1.97 - i * 0.15,
      i === 1 || i === 3 ? "#d88153" : "#f4dfb7",
      16,
    );
  far.tube([lx, 13.4, lz], [lx, 13.83, lz], 1.82, 1.84, navy, 16);
  far.tube([lx, 13.83, lz], [lx, 15.8, lz], 1.24, 1.24, "#f8d780", 12);
  for (let i = 0; i < 8; i++) {
    let a = (i * Math.PI) / 4,
      x = lx + Math.sin(a) * 1.29,
      z = lz + Math.cos(a) * 1.29;
    far.tube([x, 13.83, z], [x, 15.9, z], 0.077, 0.077, navy);
  }
  far.tube([lx, 15.85, lz], [lx, 17.18, lz], 1.68, 0.14, "#467779", 12);
  far.tube([lx, 17, lz], [lx, 18.25, lz], 0.065, 0.045, navy);
  for (let y of [3.4, 8.2, 11.6])
    far.box(lx, y, lz - 1.69, 0.57, 1.22, 0.2, navy);
  const tx = 43,
    tz = 203;
  for (let j = 0; j < 4; j++) {
    let w = 12 - 2 * j,
      h = 17 - j * 2;
    far.box(tx, 8 + j * 11, tz, w, h, w, "#e4c599");
    for (let k of [-1, 0, 1])
      far.box(
        tx + k * w * 0.26,
        8 + j * 11,
        tz - w / 2 - 0.04,
        0.56,
        h,
        0.2,
        teal,
      );
  }
  far.tube([tx, 45, tz], [tx, 53, tz], 0.8, 0.1, "#ad764d");
  return {
    ground: land.mesh("streets & water", scene, mat),
    city: b.mesh("South Quay", scene, mat),
    far: far.mesh("bay", scene, mat),
  };
}
