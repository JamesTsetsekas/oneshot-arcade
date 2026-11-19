import { Engine } from '@babylonjs/core/Engines/engine.js';
import { Scene } from '@babylonjs/core/scene.js';
import { FreeCamera } from '@babylonjs/core/Cameras/freeCamera.js';
import { HemisphericLight } from '@babylonjs/core/Lights/hemisphericLight.js';
import { DirectionalLight } from '@babylonjs/core/Lights/directionalLight.js';
import { Color3, Color4 } from '@babylonjs/core/Maths/math.color.js';
import { Matrix, Vector3 } from '@babylonjs/core/Maths/math.vector.js';
import { MeshBuilder } from '@babylonjs/core/Meshes/meshBuilder.js';
import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial.js';
import { TransformNode } from '@babylonjs/core/Meshes/transformNode.js';
import type { AbstractMesh } from '@babylonjs/core/Meshes/abstractMesh.js';
import { buildCity, hex, Palette } from './city.ts';
import { makeCab, trafficFactory } from './vehicles.ts';
import { TIERS } from './fares.ts';
import { DROP_RADIUS, PICKUP_RADIUS, type Shift } from './sim.ts';
import { BUILDINGS as cameraBlocks, distance, START, type Point } from './world.ts';

const TARGET = '#8cf1df';
const lerp = (a: number, b: number, v: number) => a + (b - a) * v;
export type Projected = { x: number; y: number; visible: boolean };
export type CameraOptions = { mode: number; look: number; reverse: boolean; reduced: boolean };
function guest(scene: Scene, p: Palette, index: number) {
  const root = new TransformNode('passenger', scene);
  const pieces: AbstractMesh[] = [];
  function capsule(x: number, y: number, z: number, w: number, h: number, color: string) {
    const m = MeshBuilder.CreateBox('figure piece', { width: w, depth: w, height: h }, scene);
    m.position.set(x,y,z);
    m.material = p.color(color);
    m.parent = root;
    pieces.push(m);
    return m;
  }
  capsule(0, 1.12, 0, .44, .57, '#e27558');
  capsule(-.106, .52, 0, .145, .65, '#425462');
  capsule(.106, .52, 0, .145, .65, '#425462');
  capsule(-.106, .15, -.04, .18, .14, '#e5d4b9');
  capsule(.106, .15, -.04, .18, .14, '#e5d4b9');
  const arm = capsule(-.32, 1.22, 0, .13, .45, '#e6aa84');
  capsule(.31, 1.07, 0, .13, .45, '#e6aa84');
  const head = MeshBuilder.CreateSphere('rider head', { segments: 8, diameter: .32 }, scene);
  head.position.y = 1.61;
  head.material = p.color(index % 2 ? '#c88768' : '#e6aa84');
  head.parent = root;
  capsule(0, 1.745, 0, .305, .11, '#2e4853');
  capsule(0, 1.702, -.13, .264, .055, '#2e4853');
  for (const part of pieces) part.isPickable = false;
  return { root, arm, torso: pieces[0] };
}
function ring(scene: Scene, index: number) {
  const root = new TransformNode('goal markings', scene);
  const radius = index ? PICKUP_RADIUS : DROP_RADIUS;
  const material = new StandardMaterial('route paint ' + index, scene);
  material.disableLighting = true;
  material.alpha = .94;
  const torus = MeshBuilder.CreateTorus('road halo', { diameter: 2 * radius, thickness: .17, tessellation: 52 }, scene);
  torus.position.y = .11;
  torus.parent = root;
  torus.material = material;
  for (let i = 0; i < 8; i++) {
    const a = i * Math.PI / 4;
    const dash = MeshBuilder.CreateBox('lane reflector', { width: .64, height: .055, depth: 1.35 }, scene);
    dash.position.set(Math.cos(a) * (radius - .64), .113, Math.sin(a) * (radius - .64));
    dash.rotation.y = -a;
    dash.material = material;
    dash.parent = root;
  }
  if (!index) {
    for (const x of [-4.1, 4.1]) for (const z of [-4.1, 4.1]) {
      const beacon = MeshBuilder.CreateCylinder('arrival beacon', { height: 1.5, diameterTop: .13, diameterBottom: .23, tessellation: 7 }, scene);
      beacon.position.set(x, .75, z);
      beacon.material = material;
      beacon.parent = root;
    }
  }
  root.setEnabled(false);
  return { root, material, torus };
}

export class Renderer {
  readonly engine: Engine;
  readonly scene: Scene;
  readonly camera: FreeCamera;
  readonly palette: Palette;
  private readonly sea;
  private readonly cabs;
  private readonly marks;
  private readonly guests;
  private readonly spawnTraffic;
  private traffic: TransformNode[] = [];
  private cabView = Vector3.Zero();
  private cameraTarget = Vector3.Zero();
  private lastHeading = 0;
  private time = 0;
  private initialized = false;
  private current: Shift | null = null;
  private readonly temp = new Vector3();
  private readonly smoke;
  private smokeDelay = 0;
  private lastQualityCheck = 0;
  private qualityFrames = 0;
  private quality = 1;

  constructor(readonly canvas: HTMLCanvasElement) {
    const context = canvas.getContext('webgl2', { alpha: false, antialias: true, powerPreference: 'high-performance', preserveDrawingBuffer: true });
    if (!context) throw new Error('WebGL 2 is unavailable.');
    this.engine = new Engine(context, true, { adaptToDeviceRatio: true });
    this.engine.resize();
    this.scene = new Scene(this.engine);
    this.scene.clearColor = new Color4(.68, .80, .80, 1);
    this.scene.skipPointerMovePicking = true;
    this.scene.fogMode = Scene.FOGMODE_EXP2;
    this.scene.fogDensity = .0041;
    this.scene.fogColor = hex('#b3c9c7');
    const hemi = new HemisphericLight('sunlit bounce', new Vector3(.15, 1, .25), this.scene);
    hemi.diffuse = hex('#e1eded');
    hemi.groundColor = hex('#627680');
    hemi.intensity = 0.82;
    const sun = new DirectionalLight('late afternoon', new Vector3(.56, -.64, .28).normalize(), this.scene);
    sun.diffuse = hex('#ffe3b7');
    sun.intensity = 1.6;
    const camera = new FreeCamera('chase rig', new Vector3(-130, 5, -42), this.scene);
    camera.minZ = .35;
    camera.maxZ = 740;
    camera.fov = 1.25;
    this.camera = camera;
    this.scene.activeCamera = camera;
    this.palette = new Palette(this.scene);
    this.sea = buildCity(this.scene, this.palette);
    this.cabs = Array.from({ length: 3 }, (_, id) => makeCab(this.scene, this.palette, id));
    this.marks = Array.from({ length: 8 }, (_, id) => ring(this.scene, id));
    this.guests = Array.from({ length: 7 }, (_, id) => guest(this.scene, this.palette, id));
    this.spawnTraffic = trafficFactory(this.scene, this.palette);
    this.smoke = Array.from({ length: 16 }, (_, i) => {
      const mesh = MeshBuilder.CreateSphere('tire smoke', { diameter: 1, segments: 4 }, this.scene);
      const material = this.palette.color('#e7e0c6').clone('smoke' + i);
      material.disableLighting = true;
      material.emissiveColor = hex('#e0d8c4');
      material.alpha = .2;
      mesh.material = material;
      mesh.setEnabled(false);
      return { mesh, material, t: 0 };
    });
  }
  resize() { this.engine.resize(); }
  reset() { this.initialized = false; }
  draw(shift: Shift, taxiId: number, running: boolean, garage: boolean, dt: number, alpha: number, options: CameraOptions) {
    if (this.current !== shift) {
      for (const car of this.traffic) car.dispose();
      this.traffic = shift.traffic.map((t, i) => this.spawnTraffic(t.shade, i));
      this.current = shift;
      this.reset();
    }
    if (running || garage) this.time += dt;
    this.sea.setFloat('clock', this.time);
    const taxi = shift.taxi, prev = shift.previous;
    const x = garage ? START.x : lerp(prev.x, taxi.x, alpha);
    const z = garage ? START.z + 0.95 : lerp(prev.z, taxi.z, alpha);
    const y = garage ? 0 : lerp(prev.y, taxi.y, alpha);
    const yaw = garage ? -.12 : lerp(prev.heading, taxi.heading, alpha);
    this.cabs.forEach((cab, i) => cab.root.setEnabled(i === taxiId && options.mode !== 2));
    const cab = this.cabs[taxiId];
    cab.root.position.set(x, y + .055, z);
    cab.root.rotation.y = yaw;
    cab.body.rotation.z = -taxi.steer * Math.min(.095, taxi.speed * .003) - taxi.slide * .11;
    cab.shadow.position.y = -.011 - y;
    for (const [i, wheel] of cab.wheels.entries()) {
      wheel.rotation.x += (running ? taxi.speed : 0) * dt / .375;
      (wheel.parent as TransformNode).rotation.y = i % 2 ? taxi.steer * .36 : 0;
    }
    for (const [i, model] of this.traffic.entries()) {
      const t = shift.traffic[i];
      model.position.set(t.x, .025, t.z);
      model.rotation.y = t.heading;
    }

    const speed = Math.min(1, taxi.speed / 42);
    if (!this.initialized) this.lastHeading = yaw;
    let follow = yaw;
    if (!options.reduced && taxi.speed > 6 && taxi.vx * Math.sin(yaw) + taxi.vz * Math.cos(yaw) > 0) {
      const flow = Math.atan2(taxi.vx, taxi.vz);
      follow += Math.atan2(Math.sin(flow - yaw), Math.cos(flow - yaw)) * .31;
    }
    if (!garage) follow += options.reverse ? Math.PI : options.look;
    const deltaHeading = Math.atan2(Math.sin(follow - this.lastHeading), Math.cos(follow - this.lastHeading));
    this.lastHeading += deltaHeading * (this.initialized ? 1 - Math.exp(-dt * (options.reduced ? 13 : 7)) : 1);
    const far = options.mode === 1;
    const bumper = options.mode === 2;
    const back = garage ? 9.5 : bumper ? -.8 : (far ? 12.6 : 8.3) + speed * 1.65 + y * .37;
    const height = garage ? 4.18 : bumper ? 1.25 : (far ? 6.1 : 3.8) + speed * .75 - (shift.pulse.active ? .32 : 0);
    const aim = garage ? 14 : bumper ? 21 : 8.6 + speed * 2.3;
    const sx = Math.sin(this.lastHeading), sz = Math.cos(this.lastHeading);
    const offset = garage ? -4.45 : .0;
    this.temp.set(x - sx * back + sz * offset, Math.max(.6, height + y * .68), z - sz * back - sx * offset);
    if (!garage) this.keepCameraOutside(x, y, z);
    const blend = this.initialized ? 1 - Math.exp(-dt * 9) : 1;
    Vector3.LerpToRef(this.cabView, this.temp, blend, this.cabView);
    this.temp.set(x + sx * aim + (garage ? -3.5 : 0), (garage ? 2.62 : 1.55) + y * .3, z + sz * aim);
    Vector3.LerpToRef(this.cameraTarget, this.temp, blend, this.cameraTarget);
    this.camera.position.copyFrom(this.cabView);
    this.camera.setTarget(this.cameraTarget);
    const bump = !garage && !options.reduced && shift.collisionAge < .3 ? Math.sin(shift.collisionAge * 50) * (.3 - shift.collisionAge) * .079 : 0;
    this.camera.rotation.z = garage || options.reduced ? 0 : -taxi.slide * .065 + bump;
    this.camera.fov = garage ? .99 : lerp(1.10, options.reduced ? 1.17 : 1.39, speed);
    this.initialized = true;

    this.drawMarks(shift, garage);
    this.drawSmoke(x, y, z, yaw, taxi.slide, !!shift.pulse.active, running && !options.reduced, dt);
    this.scene.render();
    if (running) {
      this.qualityFrames++;
      if (this.time - this.lastQualityCheck > 5) {
        const fps = this.qualityFrames / (this.time - this.lastQualityCheck);
        if (fps < 46 && this.quality < 1.65) {
          this.quality += .17;
          this.engine.setHardwareScalingLevel(this.quality);
        }
        this.lastQualityCheck = this.time;
        this.qualityFrames = 0;
      }
    } else {
      this.lastQualityCheck = this.time;
      this.qualityFrames = 0;
    }
  }
  private keepCameraOutside(x: number, y: number, z: number) {
    for (const block of cameraBlocks) {
      const d = this.temp.subtract(new Vector3(x, y + 1.75, z));
      let enter = 0, exit = 1;
      for (const [start, delta, min, max] of [
        [x, d.x, block.x - block.width / 2 - .55, block.x + block.width / 2 + .55],
        [z, d.z, block.z - block.depth / 2 - .55, block.z + block.depth / 2 + .55],
      ]) {
        if (Math.abs(delta) < .0001) {
          if (start < min || start > max) enter = 2;
        } else {
          const a = (min - start) / delta, b = (max - start) / delta;
          enter = Math.max(enter, Math.min(a, b));
          exit = Math.min(exit, Math.max(a, b));
        }
      }
      if (enter > exit || enter > .999) continue;
      d.scaleInPlace(Math.max(.2, enter - .06));
      this.temp.set(x + d.x, y + 1.75 + d.y, z + d.z);
    }
  }
  private drawMarks(shift: Shift, garage: boolean) {
    const destination = garage ? null : shift.fare?.target;
    const drop = this.marks[0];
    drop.root.setEnabled(!!destination);
    if (destination) {
      drop.root.position.set(destination.x, 0, destination.z);
      drop.material.emissiveColor = hex(TARGET);
      drop.material.alpha = .78 + Math.sin(this.time * 4) * .18;
    }
    this.guests.forEach((figure, index) => {
      const f = garage || destination ? null : shift.offers[index];
      const marker = this.marks[index + 1];
      const visible = !!f && distance(f, shift.taxi) < 115;
      figure.root.setEnabled(visible);
      marker.root.setEnabled(visible);
      if (!f || !visible) return;
      const color = TIERS[f.tier].color;
      marker.material.emissiveColor = hex(color);
      marker.material.alpha = .75 + Math.sin(this.time * 4 + index) * .2;
      marker.root.position.set(f.x, 0, f.z);
      figure.root.position.set(f.x + 3.6, .04, f.z);
      figure.root.rotation.y = Math.atan2(f.x + 3.6 - shift.taxi.x, f.z - shift.taxi.z);
      figure.arm.rotation.z = -1.95 + Math.sin(this.time * 6 + index) * .42;
      figure.torso.material = this.palette.color(f.guest.color);
    });
  }
  private drawSmoke(x: number, y: number, z: number, yaw: number, slide: number, boost: boolean, running: boolean, dt: number) {
    if (!running) return;
    this.smokeDelay -= dt;
    if (this.smokeDelay <= 0 && (Math.abs(slide) > .23 || boost)) {
      const fx = this.smoke.find(p => p.t <= 0);
      if (fx) {
        fx.t = boost ? .34 : .58;
        fx.mesh.setEnabled(true);
        fx.mesh.position.set(x - Math.sin(yaw) * 1.95 + Math.cos(yaw) * Math.sin(this.time * 83) * .83,
          y + .33, z - Math.cos(yaw) * 1.95);
        fx.material.emissiveColor = hex(boost ? '#dafa72' : '#e6e5cd');
      }
      this.smokeDelay = .045;
    }
    for (const fx of this.smoke) {
      if (fx.t <= 0) continue;
      fx.t -= dt;
      fx.mesh.scaling.setAll(.27 + (0.6 - fx.t) * 1.95);
      fx.mesh.position.y += dt * 1.03;
      fx.material.alpha = Math.max(0, fx.t * .48);
      if (fx.t <= 0) fx.mesh.setEnabled(false);
    }
  }
  project(point: Point, height: number): Projected {
    const width = this.engine.getRenderWidth(), h = this.engine.getRenderHeight();
    const vector = new Vector3(point.x, height, point.z);
    const projected = Vector3.Project(vector, Matrix.IdentityReadOnly, this.scene.getTransformMatrix(), this.camera.viewport.toGlobal(width, h));
    const x = projected.x / width * this.canvas.clientWidth, y = projected.y / h * this.canvas.clientHeight;
    const forward = Vector3.Dot(vector.subtract(this.camera.position), this.camera.getDirection(Vector3.Forward())) > 0;
    return { x, y, visible: forward && projected.z < 1 && x > 36 && x < this.canvas.clientWidth - 36 && y > 96 && y < this.canvas.clientHeight - 72 };
  }
}
