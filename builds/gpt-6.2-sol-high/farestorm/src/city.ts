import { Color3 } from '@babylonjs/core/Maths/math.color.js';
import { Vector3 } from '@babylonjs/core/Maths/math.vector.js';
import { Mesh } from '@babylonjs/core/Meshes/mesh.js';
import { MeshBuilder } from '@babylonjs/core/Meshes/meshBuilder.js';
import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial.js';
import { DynamicTexture } from '@babylonjs/core/Materials/Textures/dynamicTexture.js';
import { ShaderMaterial } from '@babylonjs/core/Materials/shaderMaterial.js';
import type { Scene } from '@babylonjs/core/scene.js';
import { BUILDINGS, LOTS, SHORTCUTS, X_ROADS, Z_ROADS, random, type Block } from './world.ts';

export const hex = Color3.FromHexString;
const rad = Math.PI / 180;

export class Palette {
  private materials = new Map<string, StandardMaterial>();
  constructor(readonly scene: Scene) {}
  color(color: string, glow = 0) {
    const key = color + glow;
    let mat = this.materials.get(key);
    if (!mat) {
      mat = new StandardMaterial(key, this.scene);
      mat.diffuseColor = hex(color);
      mat.specularColor = Color3.Black();
      mat.emissiveColor = hex(color).scale(glow);
      this.materials.set(key, mat);
    }
    return mat;
  }
}

export class CityBuilder {
  private batch = new Map<StandardMaterial, Mesh[]>();
  readonly rng = random(3849);
  constructor(readonly scene: Scene, readonly palette: Palette) {}
  add(mesh: Mesh, color: string, emissive = 0) {
    const mat = this.palette.color(color, emissive);
    mesh.material = mat;
    const list = this.batch.get(mat) ?? [];
    list.push(mesh);
    this.batch.set(mat, list);
    return mesh;
  }
  box(x: number, y: number, z: number, w: number, h: number, d: number, color: string, yaw = 0, roll = 0) {
    const mesh = MeshBuilder.CreateBox('block', { width: w, height: h, depth: d }, this.scene);
    mesh.position.set(x, y, z);
    mesh.rotation.set(0, yaw, roll);
    return this.add(mesh, color);
  }
  cylinder(x: number, y: number, z: number, height: number, bottom: number, top: number, color: string, n = 10) {
    const mesh = MeshBuilder.CreateCylinder('form', { height, diameterBottom: bottom, diameterTop: top, tessellation: n }, this.scene);
    mesh.position.set(x, y, z);
    return this.add(mesh, color);
  }
  beam(a: Vector3, b: Vector3, width: number, color: string) {
    const middle = a.add(b).scale(0.5);
    const mesh = this.box(middle.x, middle.y, middle.z, width, Vector3.Distance(a, b), width, color);
    const dir = b.subtract(a).normalize();
    mesh.rotation.set(Math.atan2(dir.z, dir.y), 0, -Math.atan2(dir.x, Math.hypot(dir.y, dir.z)));
    return mesh;
  }
  sign(text: string, x: number, y: number, z: number, w: number, h: number, background: string, ink: string, yaw = 0) {
    const board = makeSign(this.scene, text, w, h, background, ink);
    board.position.set(x, y, z);
    board.rotation.y = yaw;
    return board;
  }
  bake() {
    for (const [mat, meshes] of this.batch) {
      const merged = meshes.length > 1 ? Mesh.MergeMeshes(meshes, true, true) : meshes[0];
      if (!merged) continue;
      merged.material = mat;
      merged.isPickable = false;
      merged.freezeWorldMatrix();
    }
  }
}

export function makeSign(scene: Scene, label: string, width: number, height: number, bg: string, fg: string) {
  const resolution = 512;
  const texHeight = Math.max(64, Math.round(resolution * height / width));
  const texture = new DynamicTexture(label, { width: resolution, height: texHeight }, scene, true);
  const ctx = texture.getContext() as CanvasRenderingContext2D;
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, resolution, texHeight);
  ctx.strokeStyle = fg;
  ctx.lineWidth = 3;
  ctx.strokeRect(9, 9, resolution - 18, texHeight - 18);
  ctx.font = '900 ' + Math.round(texHeight * 0.57) + 'px Arial, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = fg;
  ctx.fillText(label, resolution / 2, texHeight * 0.53, resolution - 45);
  texture.update();
  const material = new StandardMaterial(label, scene);
  material.diffuseTexture = texture;
  material.emissiveTexture = texture;
  material.emissiveColor = new Color3(0.5, 0.5, 0.5);
  material.specularColor = Color3.Black();
  const plane = MeshBuilder.CreatePlane(label, { width, height }, scene);
  plane.material = material;
  plane.isPickable = false;
  return plane;
}

function building(b: CityBuilder, block: Block) {
  const { x, z, width: w, depth: d, height: h, style, tone } = block;
  const wall = ['#dbc4a8', '#f0d9ba', '#e3aa87', '#aad1c1', '#eeb798', '#b4a6b1'][tone];
  const crown = ['#f4dfbb', '#e6b498', '#f4d3ac', '#ded5ad', '#db997d', '#ece0d1'][tone];
  const glass = tone === 5 ? '#48687d' : tone === 3 ? '#3b7f81' : '#427b7d';
  b.box(x + 1.6, 0.18, z + 2.2, w + 5, 0.025, d + 6, '#a39589');
  b.box(x, h / 2, z, w, h, d, wall);
  b.box(x, 0.52, z, w + 0.4, 0.8, d + 0.4, '#64787a');
  b.box(x, Math.min(3.7, h / 2), z, w + 0.6, 0.36, d + 0.6, crown);
  b.box(x, h - 0.22, z, w + 0.6, 0.5, d + 0.6, crown);
  b.box(x, h + 0.41, z, w - 1.3, 0.8, d - 1.3, wall);
  if (style !== 2) {
    b.box(x, h + 1.4, z, w * 0.66, 2, d * 0.7, crown);
    b.box(x, h + 2.6, z, w * 0.7, 0.45, d * 0.73, '#6b9a91');
  }
  if (style === 0 || style === 3) {
    b.box(x + 1, h + 3.8, z, 1.4, 2.8, 1.4, wall);
    b.cylinder(x + 1, h + 6.4, z, 3.9, 0.18, 0.09, '#a36656', 5);
  }
  for (const face of [-1, 1]) {
    const winCols = Math.max(3, Math.floor(w / 3.2));
    const sideCols = Math.max(2, Math.floor(d / 3.2));
    for (let y = 2.05; y < h - 1; y += 2.75) {
      for (let i = 0; i < winCols; i++) {
        const wx = x + (i - (winCols - 1) / 2) * (w / winCols);
        const wz = z + face * (d / 2 + 0.045);
        b.box(wx, y, wz, style === 2 ? 1.75 : 1.46, y < 3 ? 1.9 : 1.44, 0.1, b.rng() < 0.08 ? '#dfbd73' : glass);
        if (style !== 2) b.box(wx, y - 0.76, wz + face * 0.12, 1.75, 0.15, 0.32, crown);
      }
      for (let i = 0; i < sideCols; i++) {
        const wx = x + face * (w / 2 + 0.045);
        const wz = z + (i - (sideCols - 1) / 2) * (d / sideCols);
        b.box(wx, y, wz, 0.1, y < 3 ? 1.9 : 1.44, style === 2 ? 1.75 : 1.46, b.rng() < 0.08 ? '#dfbd73' : glass);
        if (style !== 2) b.box(wx + face * 0.12, y - 0.76, wz, 0.32, 0.15, 1.74, crown);
      }
      if (style === 2 && y > 4) b.box(x, y - 1.15, z + face * d / 2, w + 0.2, 0.16, 0.19, crown);
    }
  }
  if (style < 2) {
    for (let i = -3; i <= 3; i++) {
      const c = i % 2 ? '#e8cc9d' : tone % 2 ? '#e18b66' : '#58a49a';
      const awning = b.box(x + i * 0.76, 3.25, z - d / 2 - 0.85, 0.76, 0.13, 2, c);
      awning.rotation.x = -0.17;
    }
  }
}

function palm(b: CityBuilder, x: number, z: number, h: number) {
  const trunk = b.cylinder(x, h / 2, z, h, 0.43, 0.23, '#987358', 6);
  trunk.rotation.z = -0.085;
  const head = x + h * 0.043;
  b.cylinder(head, h - 0.18, z, 0.58, 0.64, 0.92, '#aa7655', 7);
  for (let i = 0; i < 7; i++) {
    const angle = (i / 7) * Math.PI * 2;
    const leaf = MeshBuilder.CreateSphere('palm frond', { segments: 4, diameter: 2 }, b.scene);
    leaf.scaling.set(0.43, 0.12, 1.67 + b.rng() * 0.38);
    leaf.rotation.y = angle;
    leaf.rotation.x = i % 2 ? 0.35 : -0.07;
    leaf.position.set(head + Math.sin(angle) * 1.16, h + (i % 2 ? -0.18 : 0.21), z + Math.cos(angle) * 1.16);
    b.add(leaf, ['#547e56', '#659855', '#77a65d'][i % 3]);
  }
}

function lamp(b: CityBuilder, x: number, z: number, dir: number) {
  b.cylinder(x, 2.4, z, 4.8, 0.16, 0.12, '#38606a', 6);
  b.box(x + dir * 0.6, 4.74, z, 1.27, 0.11, 0.12, '#38606a');
  b.box(x + dir * 1.22, 4.65, z, 0.54, 0.15, 0.42, '#fde2a3');
  b.box(x, .16, z, 0.36, .32, 0.36, '#38606a');
}

function skyAndSea(scene: Scene) {
  const sky = MeshBuilder.CreateSphere('atmosphere', { diameter: 850, segments: 16, sideOrientation: Mesh.BACKSIDE }, scene);
  const skyMaterial = new ShaderMaterial('coast sky', scene, {
    vertexSource: 'precision highp float; attribute vec3 position; uniform mat4 worldViewProjection; varying vec3 p; void main(){p=position;gl_Position=worldViewProjection*vec4(position,1.);}',
    fragmentSource: `precision highp float; varying vec3 p;
      void main(){
        vec3 dir=normalize(p); float y=max(0.,dir.y);
        vec3 bottom=vec3(.98,.79,.64), top=vec3(.27,.62,.76);
        vec3 col=mix(bottom,top,pow(smoothstep(-.04,.45,y),.64));
        vec3 sun=normalize(vec3(-.54,.24,.89));
        float d=distance(dir,sun);
        col+=vec3(.15,.095,.021)*exp(-d*8.);
        col=mix(col,vec3(1.,.934,.723),1.-smoothstep(.052,.055,d));
        float wave=sin(dir.x*23.+sin(dir.z*10.))+sin(dir.x*53.+dir.z*14.)*.28;
        float cloud=smoothstep(.35,1.1,wave)*exp(-abs(y-.125-wave*.008)*100.)*(1.-smoothstep(.3,.8,abs(dir.x)));
        col=mix(col,vec3(.98,.91,.83),cloud*.45);
        gl_FragColor=vec4(col,1.);
      }`,
  }, { attributes: ['position'], uniforms: ['worldViewProjection'] });
  skyMaterial.disableDepthWrite = true;
  sky.material = skyMaterial;
  sky.infiniteDistance = true;
  sky.renderingGroupId = 0;
  const sea = MeshBuilder.CreateGround('cobalt bay', { width: 650, height: 670 }, scene);
  sea.position.set(-469, -1.7, 38);
  const ocean = new ShaderMaterial('bay ripples', scene, {
    vertexSource: 'precision highp float; attribute vec3 position; uniform mat4 worldViewProjection; varying vec3 p; void main(){p=position;gl_Position=worldViewProjection*vec4(position,1.);}',
    fragmentSource: `precision highp float; varying vec3 p; uniform float clock;
      void main(){
        float bands=sin(p.z*.77+sin(p.x*.22+clock*.33)*.7+clock*.8);
        float ripples=sin(p.z*2.4+p.x*.16-clock)*sin(p.x*.34+clock*.4);
        float edge=smoothstep(90.,325.,p.x);
        vec3 ocean=mix(vec3(.23,.49,.59),vec3(.19,.60,.66),edge);
        ocean+=vec3(.05,.15,.16)*smoothstep(.78,1.,bands)*(.45+.55*ripples);
        float haze=smoothstep(85.,390.,length(vec2(p.x-315.,p.z)));
        gl_FragColor=vec4(mix(ocean,vec3(.71,.77,.73),haze*.9),1.);
      }`,
  }, { attributes: ['position'], uniforms: ['worldViewProjection', 'clock'] });
  sea.material = ocean;
  return ocean;
}

export function buildCity(scene: Scene, palette: Palette) {
  const sea = skyAndSea(scene);
  const b = new CityBuilder(scene, palette);
  b.box(0, -0.83, 40, 288, 1.5, 329, '#4c5c65');
  b.box(-143.8, -0.61, 40, 1.9, 1.15, 329, '#dfc49e');
  b.box(-140.75, 0.08, 40, 5.65, 0.34, 329, '#dfc4a0');
  b.box(-136.3, 0.01, 40, 2.6, .13, 329, '#559790');
  b.box(142.8, 0.72, 40, 1.6, 1.6, 329, '#e3c9a5');
  for (const z of [-122, 203]) b.box(0, 0.38, z, 285, 0.92, 1.6, '#ceb599');
  for (const lot of LOTS) {
    b.box(lot.x, 0.09, lot.z, lot.width, 0.22, lot.depth, '#d4bca2');
    b.box(lot.x, 0.212, lot.z, lot.width - 3.1, 0.03, lot.depth - 3.1, lot.arcade ? '#bfae93' : '#c5af97');
    for (const x of [lot.x - lot.width / 2 + 1.8, lot.x + lot.width / 2 - 1.8]) {
      for (const dz of [-lot.depth / 2 + 2.4, lot.depth / 2 - 2.4]) {
        b.box(x, .24, lot.z + dz, 2.2, .24, 2.2, '#819978');
        palm(b, x, lot.z + dz, 4.2 + b.rng() * 2.4);
      }
    }
  }
  for (const block of BUILDINGS) building(b, block);
  for (const x of X_ROADS) {
    for (let z = -113; z < 203; z += 6.2) {
      if (Z_ROADS.some(r => Math.abs(r - z) < 10.5)) continue;
      b.box(x, 0, z, 0.16, 0.027, 3.2, '#efcb82');
      for (const dir of [-1, 1]) b.box(x + dir * 6.9, -0.011, z, 0.105, 0.029, 6.22, '#b4b7a3');
    }
    for (const z of Z_ROADS) for (const oz of [-9.35, 9.35]) {
      for (let i = -3; i <= 3; i++) b.box(x + 1.61 * i, -.006, z + oz, 0.85, 0.026, 1.53, '#e9ddc1');
    }
  }
  for (const z of Z_ROADS) for (let x = -136; x < 139; x += 6.2) {
    if (X_ROADS.some(r => Math.abs(r - x) < 11)) continue;
    b.box(x, 0, z, 3.2, 0.027, 0.16, '#efcb82');
    for (const dir of [-1, 1]) b.box(x, -.011, z + dir * 6.9, 6.22, 0.029, 0.105, '#b4b7a3');
  }
  for (let z = -117; z <= 204; z += 6.5) {
    b.box(-143, 0.66, z, 0.22, 1.15, 0.28, '#48797b');
    b.box(-143, 1.16, z + 3.25, 0.12, 0.1, 6.5, '#48797b');
    b.box(-143, 0.75, z + 3.25, 0.09, 0.08, 6.5, '#48797b');
  }
  for (let z = -111; z < 198; z += 18) {
    palm(b, -139.7, z, 5.5 + b.rng() * 1.9);
    lamp(b, -137.7, z + 5.4, 1);
  }
  for (const lot of LOTS) lamp(b, lot.x - lot.width / 2 + 0.5, lot.z - lot.depth / 2 + 6, -1);
  for (const cut of SHORTCUTS) {
    const middle = (cut.a.x + cut.b.x) / 2;
    b.box(middle, 0.24, cut.a.z, cut.b.x - cut.a.x + 5, 0.056, 8, '#7b8580');
    for (let x = cut.a.x; x <= cut.b.x; x += 2.2) for (const z of [-3.82, 3.82])
      b.box(x, .285, cut.a.z + z, 1.15, 0.06, 0.28, '#eab965');
    if (cut.ramp) {
      for (const dir of [-1, 1]) {
        const ramp = b.box(middle + dir * 1.65, 0.42, cut.a.z, 3.5, 0.22, 4.9, '#7fa6a5', 0, -dir * .14);
        ramp.rotation.z = -dir * .14;
      }
    }
    b.box(cut.a.x + 0.5, 2.5, cut.a.z + 4.7, .22, 5, .22, '#527877');
    b.box(cut.a.x + 0.5, 2.5, cut.a.z - 4.7, .22, 5, .22, '#527877');
    b.box(cut.a.x + 0.5, 4.75, cut.a.z, .34, .24, 9.6, '#527877');
    b.sign(cut.name.toUpperCase(), cut.a.x + .32, 4.34, cut.a.z, 5.4, 0.85, '#2d4c55', '#fadd9b', -Math.PI / 2);
  }
  for (const z of [-26, -3, 26, 62, 91, 106, 141, 178]) {
    b.box(-135.1, .008, z, 1.8, .045, 5.1, '#738273');
    for (let tile = -2; tile <= 2; tile++) b.box(-135.3, .037, z + tile * .77, 1.3, .018, .105, '#e2ca8b', -.49);
  }
  for (const z of [1, 31, 64, 96, 122, 166]) {
    b.box(-140.4, .34, z, 2.9, .47, 2.05, '#ddae87');
    b.box(-140.4, .59, z, 2.98, .13, 2.13, '#ebc5a1');
    for (let i=0; i<5; i++) {
      const plant = MeshBuilder.CreateSphere('marina planting', { segments: 5, diameter: 1.3 }, scene);
      plant.position.set(-141.46 + i * .51, .84 + b.rng() * .22, z + (b.rng() - .5) * .83);
      plant.scaling.set(.88, .75, 1);
      b.add(plant, ['#60865c', '#82a457', '#a3ad69'][i % 3]);
    }
  }
  for (const z of [28, 38, 82, 125]) {
    b.cylinder(-141, 1.25, z, 2.5, .09, .085, '#886e5d', 6);
    b.cylinder(-141, 2.46, z, .4, 2.9, .55, z > 55 ? '#e8af62' : '#d58068', 8);
    b.cylinder(-141, 2.24, z, .055, 2.94, 2.94, '#f4dcab', 8);
  }
  waterfront(b);
  landmarks(b);
  b.bake();
  return sea;
}

function waterfront(b: CityBuilder) {
  for (const z of [-14, 47, 88, 155]) {
    b.box(-152, -0.74, z, 20, .92, 5.4, '#beab8e');
    for (const x of [-160, -151, -145]) b.cylinder(x, -1, z - 2.4, 2.4, .28, .34, '#8f7663', 6);
  }
  for (const [x, z, length] of [[-164, 35, 23], [-157, -14, 12], [-175, 104, 27], [-158, 149, 12]]) {
    b.box(x, -0.69, z, 5.1, 1.66, length, '#d96857');
    b.box(x, 0.4, z, 4.85, 0.56, length * 0.96, '#ead5af');
    b.box(x, 1.2, z - 1, 4.17, 1.9, length * .57, '#f5dfb8');
    b.box(x, 1.68, z - 1, 4.24, 0.58, length * .48, '#4c7d83');
    b.box(x, 2.24, z - 1, 4.49, .31, length * .6, '#edca8a');
    b.cylinder(x, 3.16, z + 1, 1.65, .17, .12, '#53676b', 8);
    if (length < 15) {
      const sail = MeshBuilder.CreateCylinder('sail', { diameterTop: 0, diameterBottom: 4.4, height: 6, tessellation: 3 }, b.scene);
      sail.position.set(x, 4.8, z);
      sail.scaling.x = .12;
      b.add(sail, '#f7dfb7');
    }
  }
  for (const x of [-151, -145]) for (const z of [60, 75]) {
    b.box(x, 8.3, z, 0.65, 17, .7, '#dd8b58');
    b.box(x, .7, z, 1.95, 1.6, 1.6, '#716465');
    b.beam(new Vector3(x, 16.5, z), new Vector3(x - 12, 22.4, z), .56, '#d77e55');
    b.beam(new Vector3(x, 13, z), new Vector3(x - 9, 21, z), .31, '#c97350');
    b.box(x - 12, 19.4, z, .065, 6, .065, '#555b5b');
  }
  for (let i = 0; i < 8; i++) {
    const x = -155 + (i % 2) * 3.5, z = 64 + Math.floor(i / 2) * 2.7;
    b.box(x, -.05, z, 3.3, 1.45, 2.45, ['#c86b55', '#e1a668', '#608b91'][i % 3]);
  }
  for (const [z, label] of [[52, 'BREAKWATER FERRY'], [115, 'SALTGLASS PORT']] as const) {
    b.box(-138.6, 2.15, z - 3.5, 0.4, 4.3, .4, '#548481');
    b.box(-138.6, 2.15, z + 3.5, 0.4, 4.3, .4, '#548481');
    b.box(-138.6, 4.18, z, 1.1, 0.54, 7.8, '#e9caa0');
    b.sign(label, -137.63, 3.72, z, 7.25, 1.26, '#184e59', '#fae7b2', -Math.PI / 2);
  }
  b.box(-113.1, 3.4, 11, .29, 6.8, .29, '#57797a');
  b.box(-132.9, 3.4, 11, .29, 6.8, .29, '#57797a');
  b.box(-123, 6.6, 11, 20.3, .23, .5, '#57797a');
  b.sign('G A L E P O R T   /   H A R B O R', -123, 5.82, 10.64, 14.4, 1.53, '#245566', '#f8e5a4');
  b.sign('H A R B O R   L O O P', -124, 5.8, 11.35, 14.4, 1.53, '#245566', '#f8e5a4', Math.PI);
  for (let i = 0; i < 16; i++) {
    const z = -65 + i * 16.8;
    b.box(-141.3, .45, z, 1.8, .16, .47, '#a78466');
    b.box(-142, .73, z, .17, .43, .52, '#90a28c');
  }
  for (const [x, z, w, h] of [[-236, 193, 94, 10], [-285, 207, 77, 14], [-267, 233, 125, 17], [-210, 218, 73, 8]]) {
    const hill = MeshBuilder.CreateSphere('distant island', { segments: 8, diameter: 2 }, b.scene);
    hill.position.set(x, -4, z);
    hill.scaling.set(w / 2, h, 24);
    b.add(hill, '#668e90');
  }
}

function landmarks(b: CityBuilder) {
  b.sign('KITEWORKS MARKET', -77, 5.5, 17, 11, 1.45, '#944e4b', '#fae5b5', -Math.PI / 2);
  b.sign('LANTERN / 26', 112, 7.1, 50, 11.8, 1.62, '#5c5275', '#ffd4a6', -Math.PI / 2);
  b.sign('DAYMARK', -67, 4.8, 149, 7, 1.1, '#426b61', '#f7e39e', Math.PI / 2);
  b.cylinder(22, 11, 112, 22, 17.6, 16.2, '#d2b99e', 12);
  const dome = MeshBuilder.CreateSphere('Meridian Dome', { diameter: 17.8, segments: 16 }, b.scene);
  dome.position.set(22, 21, 112);
  dome.scaling.y = 0.55;
  b.add(dome, '#7fa9a2');
  b.cylinder(22, 27, 112, 5.4, 0.65, .05, '#e6c78c', 8);
  // Skyline silhouettes beyond the drivable peninsula.
  for (const [x, z, h] of [[-106, 213, 13], [-91, 218, 19], [-78, 218, 29], [-61, 219, 23], [-49, 218, 12], [-9, 216, 24], [12, 218, 34], [29, 225, 26], [56, 218, 14], [88, 221, 20]]) {
    b.box(x, -1.4, z, 25, 3, 51, '#a69f8a');
    building(b, { x, z, width: 10.5, depth: 9, height: h, tone: Math.floor(b.rng() * 6), style: Math.floor(b.rng() * 4) });
  }
}
