import { Color3 } from '@babylonjs/core/Maths/math.color.js';
import { MeshBuilder } from '@babylonjs/core/Meshes/meshBuilder.js';
import { Mesh } from '@babylonjs/core/Meshes/mesh.js';
import { VertexData } from '@babylonjs/core/Meshes/mesh.vertexData.js';
import { TransformNode } from '@babylonjs/core/Meshes/transformNode.js';
import type { Scene } from '@babylonjs/core/scene.js';
import { makeSign, type Palette } from './city.ts';
import { TAXIS } from './sim.ts';

type Ring = [number, number, number, number, number];
function hull(scene: Scene, name: string, rings: Ring[], palette: Palette, color: string, parent: TransformNode) {
  const mesh = new Mesh(name, scene);
  const positions: number[] = [];
  const indices: number[] = [];
  for (const [y, x, front, rear, trim] of rings) {
    positions.push(-x + trim, y, -rear, x - trim, y, -rear, x, y, -rear + trim, x, y, front - trim,
      x - trim, y, front, -x + trim, y, front, -x, y, front - trim, -x, y, -rear + trim);
  }
  for (let layer = 0; layer < rings.length - 1; layer++) for (let i = 0; i < 8; i++) {
    const a = layer * 8 + i, b = layer * 8 + (i + 1) % 8;
    indices.push(a, b, b + 8, a, b + 8, a + 8);
  }
  const top = (rings.length - 1) * 8;
  for (let i = 1; i < 7; i++) indices.push(top, top + i, top + i + 1, 0, i + 1, i);
  const data = new VertexData();
  data.positions = positions;
  data.indices = indices;
  const normals: number[] = [];
  VertexData.ComputeNormals(positions, indices, normals);
  data.normals = normals;
  data.applyToMesh(mesh);
  mesh.material = palette.color(color);
  mesh.parent = parent;
  mesh.isPickable = false;
  return mesh;
}
function box(scene: Scene, palette: Palette, parent: TransformNode, c: string, x: number, y: number, z: number, w: number, h: number, d: number, glow = 0) {
  const mesh = MeshBuilder.CreateBox('vehicle detail', { width: w, height: h, depth: d }, scene);
  mesh.position.set(x, y, z);
  mesh.material = palette.color(c, glow);
  mesh.parent = parent;
  mesh.isPickable = false;
  return mesh;
}
export function makeCab(scene: Scene, palette: Palette, id: number) {
  const tune = TAXIS[id], l = tune.length / 2;
  const root = new TransformNode('cab root', scene);
  const body = new TransformNode('cab sprung body', scene);
  body.parent = root;
  const width = id === 0 ? 1.02 : id === 1 ? 1.085 : 1.13;
  hull(scene, 'rocker', [[.34, width - .14, l - .08, l - .09, .22], [.57, width, l + .025, l + .04, .26]], palette, '#253943', body);
  hull(scene, 'coachwork', [[.51, width - .03, l, l, .24], [.8, width + .025, l + .018, l, .32], [1.05, width - .06, l - .25, l - .2, .33]], palette, tune.color, body);
  box(scene, palette, body, tune.trim, 0, .755, -l - .023, 1.79, .112, .07);
  box(scene, palette, body, '#364553', 0, .515, -l - .065, 1.84, .145, .149);
  hull(scene, 'wraparound glazing', [[1.045, width - .16, l * .46, l * (id === 2 ? .81 : .58), .22],
    [1.47, width - .25, l * .31, l * (id === 2 ? .73 : .46), .18]], palette, '#2e626e', body);
  hull(scene, 'painted roof', [[1.465, width - .245, l * .31, l * (id === 2 ? .73 : .46), .18],
    [1.56, width - .29, l * .28, l * (id === 2 ? .69 : .425), .18]], palette, tune.color, body);
  for (const i of [-1, 1]) {
    box(scene, palette, body, tune.trim, i * (width + .025), .782, -.03, .067, .116, l * 1.39);
    box(scene, palette, body, '#274552', i * (width - .205), 1.241, -.025, .092, .365, .112);
    box(scene, palette, body, '#36565d', i * (width + .12), 1.133, .64, .27, .118, .225);
    box(scene, palette, body, '#3c444a', i * .67, .83, -l - .028, .5, .244, .115);
    box(scene, palette, body, '#ff4c4f', i * .679, .887, -l - .101, .39, .105, .064, 0.65);
    box(scene, palette, body, '#ff9d61', i * .753, .787, -l - .101, .24, .057, .048, 0.26);
    box(scene, palette, body, '#b9f0dd', i * .664, .746, l + .047, .36, .16, .08, .25);
  }
  box(scene, palette, body, '#183647', 0, .772, -l - .079, .52, .203, .049);
  const plate = makeSign(scene, 'GP  04', .435, .137, '#e3dcaa', '#163845');
  plate.position.set(0, .775, -l - .107);
  plate.parent = body;
  box(scene, palette, body, '#2a474f', 0, 1.59, -.12, .93, .13, .62);
  box(scene, palette, body, '#dfea8a', 0, 1.702, -.12, .78, .17, .48, 0.25);
  const display = makeSign(scene, 'FARE', .69, .15, '#e8ed98', '#293d43');
  display.position.set(0, 1.70, -.366);
  display.parent = body;
  const wheels: TransformNode[] = [];
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    const tire = new TransformNode('wheel pivot', scene);
    tire.position.set(sx * width, .375, sz * l * .65);
    tire.parent = root;
    const axle = new TransformNode('wheel spin', scene);
    axle.parent = tire;
    wheels.push(axle);
    for (const [diameter, depth, offset, c] of [[.758, .31, 0, '#222c35'], [.467, .322, .004, '#91a6a4'], [.223, .326, .008, '#3a5a65']] as const) {
      const part = MeshBuilder.CreateCylinder('wheel', { height: depth, diameter, tessellation: 13 }, scene);
      part.rotation.z = Math.PI / 2;
      part.position.x = offset * sx;
      part.parent = axle;
      part.material = palette.color(c);
      part.isPickable = false;
    }
  }
  const shadow = MeshBuilder.CreateDisc('cab contact shadow', { radius: 1, tessellation: 27 }, scene);
  shadow.rotation.x = Math.PI / 2;
  shadow.scaling.set(1.33, l + .27, 1);
  shadow.position.y = .035;
  shadow.parent = root;
  const shadowMaterial = palette.color('#192a34').clone('cab shadow');
  shadowMaterial.disableLighting = true;
  shadowMaterial.emissiveColor = new Color3(.09, .14, .17);
  shadowMaterial.alpha = .53;
  shadow.material = shadowMaterial;
  return { root, body, wheels, shadow };
}

export function trafficFactory(scene: Scene, p: Palette) {
  const colors = ['#e6b37b', '#69afa9', '#e58f68', '#b0a9cb', '#dcd9bc', '#748eaa', '#d46e63', '#96a378'];
  const proto = new TransformNode('traffic prototype', scene);
  const shells = colors.map(color => hull(scene, 'traffic shell', [[.32, .88, 1.88, 1.81, .22],
    [.75, .94, 2.02, 1.92, .24], [.92, .90, 1.71, 1.77, .29]], p, color, proto));
  const shared = [
    hull(scene, 'traffic windows', [[.91, .76, .88, 1.2, .18], [1.49, .68, .55, .86, .13]], p, '#3e6570', proto),
    box(scene, p, proto, '#263e47', 0, .4, -1.91, 1.6, .11, .18),
    box(scene, p, proto, '#a74648', .61, .66, -1.935, .34, .17, .081, .25),
    box(scene, p, proto, '#a74648', -.61, .66, -1.935, .34, .17, .081, .25),
    box(scene, p, proto, '#25353e', 0, .38, -1.19, 1.89, .51, .53),
    box(scene, p, proto, '#25353e', 0, .38, 1.15, 1.89, .51, .53),
    box(scene, p, proto, '#d6d9a7', .66, .65, 2.01, .30, .11, .081, .15),
    box(scene, p, proto, '#d6d9a7', -.66, .65, 2.01, .30, .11, .081, .15),
  ];
  const roofs = colors.map(c => box(scene, p, proto, c, 0, 1.5, -.14, 1.23, .14, 1.36));
  for (const mesh of [...shells, ...roofs, ...shared]) mesh.position.x += 900;
  function instantiate(mesh: Mesh, root: TransformNode) {
    const instance = mesh.createInstance('traffic piece');
    instance.position.x -= 900;
    instance.parent = root;
    instance.isPickable = false;
  }
  return (shade: number, i: number) => {
    const root = new TransformNode('traffic agent', scene);
    for (const mesh of [shells[shade], roofs[shade], ...shared]) instantiate(mesh, root);
    if (i % 4 === 0) root.scaling.set(1.06, 1.32, 1.22);
    else if (i % 3 === 1) root.scaling.set(.91, .94, .91);
    return root;
  };
}
