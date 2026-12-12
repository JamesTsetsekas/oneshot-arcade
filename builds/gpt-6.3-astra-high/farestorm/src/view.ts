import { Engine } from '@babylonjs/core/Engines/engine'
import { Scene } from '@babylonjs/core/scene'
import { FreeCamera } from '@babylonjs/core/Cameras/freeCamera'
import { Matrix, Vector3 } from '@babylonjs/core/Maths/math.vector'
import { Viewport } from '@babylonjs/core/Maths/math.viewport'
import { Geo, paint, vec, type V } from './mesh'
import { body } from './car'
import { city, human } from './city'
import {
  cuts,
  height,
  tiers,
  wrap,
  blocks,
  inside,
  dist,
  clamp,
  type P,
} from './world'
import type { Game } from './game'
export class View {
  engine
  scene
  camera
  material
  skyMat
  sky
  cars
  vehicles
  shadows
  markers
  riders
  flame
  shadow
  debris
  sparks
  yaw = 0
  range = 7.95
  time = 0
  cam = 0
  look = 0
  reduced = false
  quality = 1
  boost = 0
  constructor(public canvas: HTMLCanvasElement) {
    this.engine = new Engine(
      canvas,
      true,
      { preserveDrawingBuffer: true, stencil: false },
      false,
    )
    const scene = (this.scene = new Scene(this.engine))
    scene.skipPointerMovePicking = true
    scene.autoClear = false
    const cam = (this.camera = new FreeCamera(
      'chase',
      new Vector3(0, 3, 0),
      scene,
    ))
    cam.minZ = 0.09
    cam.maxZ = 2200
    cam.inputs.clear()
    const m = (this.material = paint(scene))
    this.skyMat = paint(scene, true)
    const sky = new Geo()
    sky.box(0, 0, 0, 2300, 2300, 2300, '#ffffff')
    this.sky = sky.mesh('sky', this.skyMat)
    city(m)
    const token = new Geo()
    token.beam([0, 0, -0.13], [0, 0, 0.13], 1.03, '#142541', 16)
    token.beam([0, 0, -0.15], [0, 0, 0.15], 0.91, '#ffda21', 16)
    for (const side of [-0.17, 0.17]) {
      token.beam([0, 0, side], [0, 0.63, side], 0.105, '#152541')
      token.beam([0, 0, side], [0.43, -0.25, side], 0.105, '#152541')
    }
    token.box(0, 1, 0, 0.45, 0.33, 0.23, '#ffda21')
    this.sparks = cuts.map(() => token.mesh('clock', m))
    this.cars = [0, 1, 2].map((i) => body(i).mesh('cab', m))
    const contact = new Geo()
    contact.oval(0, 0.045, 0, 1.46, 2.58, '#383951')
    contact.oval(0, 0.052, 0, 1.27, 2.31, '#242b44')
    this.shadow = contact.mesh('contact', m)
    this.vehicles = Array.from({ length: 78 }, (_, i) =>
      body(i % 21, false).mesh('traffic', m),
    )
    this.shadows = this.vehicles.map(() => contact.mesh('shade', m))
    this.markers = [...tiers.map((t) => t.color), '#ffda2a'].map((c, i) => {
      const g = new Geo(),
        r = i === 3 ? 6 : 4.6
      g.ring(0, 0.078, 0, r + 0.17, 0.76, '#1c3857')
      g.ring(0, 0.081, 0, r, 0.44, c)
      g.ring(0, 0.086, 0, r - 0.69, 0.17, '#fffada', 48, true)
      for (let j = 0; j < 12; j++) {
        const x = Math.sin((j * Math.PI) / 6) * (r - 0.19),
          z = Math.cos((j * Math.PI) / 6) * (r - 0.19)
        g.box(x, 0.25, z, 0.18, 0.44, 0.18, c)
        if (j === 3 || j === 9) {
          g.box(x, 0.98, z, 0.15, 1.92, 0.15, c)
          g.box(x, 1.65, z, 0.28, 0.2, 0.28, '#fffae2')
        }
      }
      return Array.from({ length: 6 }, () => g.mesh('zone', m))
    })
    this.riders = Array.from({ length: 24 }, (_, i) => {
      const g = new Geo()
      human(g, 0, 0, 0, i)
      return g.mesh('rider', m)
    })
    const f = new Geo()
    for (const k of [-1, 1]) {
      f.beam(
        [0.73 * k, 0.34, -2.28],
        [0.73 * k, 0.38, -4],
        0.153,
        '#30daff',
        7,
        0.01,
      )
      f.beam(
        [0.73 * k, 0.34, -2.3],
        [0.73 * k, 0.39, -3.12],
        0.16,
        '#eeffff',
        7,
        0.025,
      )
    }
    this.flame = f.mesh('jets', m)
    this.debris = Array.from({ length: 48 }, (_, i) => {
      const g = new Geo()
      g.box(0, 0, 0, 0.14, 0.15, 0.15, i % 2 ? '#fff8e7' : '#ffc235')
      return { mesh: g.mesh('mist', m), life: 0, v: Vector3.Zero() }
    })
    this.resize()
  }
  resize() {
    const scale =
      Math.min(devicePixelRatio, 1920 / innerWidth, 1200 / innerHeight) *
      this.quality
    this.engine.setSize(
      Math.floor(innerWidth * scale),
      Math.floor(innerHeight * scale),
    )
  }
  project(p: P, h: number) {
    const v = Vector3.Project(
      vec([p.x, height(p.x) + h, p.z]),
      Matrix.IdentityReadOnly as Matrix,
      this.scene.getTransformMatrix(),
      new Viewport(0, 0, innerWidth, innerHeight),
    )
    return v.z > 0 && v.z < 1 ? v : null
  }
  render(g: Game, menu: boolean, delta: number) {
    const cam = this.camera,
      t = (this.time += delta)
    const point = vec([g.x, height(g.x) + g.air, g.z])
    const car = this.cars[g.taxi]
    this.cars.forEach((c) =>
      c.setEnabled(c === car && (menu || this.cam !== 2)),
    )
    const orient = (mesh: typeof car, x: number, z: number, yaw: number) => {
      const a = Math.sin(yaw),
        b = Math.cos(yaw)
      mesh.position.set(x, height(x), z)
      mesh.rotation.set(
        -Math.atan((height(x + a) - height(x - a)) * 0.5),
        yaw,
        Math.atan((height(x + b) - height(x - b)) * 0.5),
      )
    }
    orient(car, g.x, g.z, g.yaw)
    orient(this.shadow, g.x, g.z, g.yaw)
    car.position.y += g.air + g.ramp + 0.014 + Math.sin(t * 9) * 0.005
    car.rotation.z -= g.steer * 0.061 * Math.min(g.speed / 40, 1)
    car.rotation.x -= g.vy * 0.023
    this.flame.setEnabled(g.boost && !menu)
    this.flame.parent = car
    this.flame.scaling.z = 0.9 + Math.sin(t * 38) * 0.135
    this.shadow.scaling.x = 1 - g.air * 0.09
    this.vehicles.forEach((v, i) => {
      const c = g.traffic[i],
        on = !!c && dist(c, g) < 310
      v.setEnabled(on)
      this.shadows[i].setEnabled(on)
      if (on) {
        orient(v, c.x + c.dx, c.z + c.dz, c.yaw)
        orient(this.shadows[i], c.x + c.dx, c.z + c.dz, c.yaw)
      }
    })
    this.sparks.forEach((spark, i) => {
      const c = cuts[i]
      const enabled = !menu && g.sparkVisible(i) && dist(c, g) < 185
      spark.setEnabled(enabled)
      if (enabled) {
        spark.position.set(
          c.x,
          height(c.x) + 3.26 + (this.reduced ? 0 : Math.sin(t * 3) * 0.28),
          c.z,
        )
        spark.rotation.y = (c.ns ? 0 : Math.PI / 2) + (this.reduced ? 0 : t * 2)
      }
    })
    this.markers.flat().forEach((v) => v.setEnabled(false))
    this.riders.forEach((v) => v.setEnabled(false))
    if (!menu) {
      const counts = [0, 0, 0, 0]
      for (const p of g.fare ? [g.fare.goal] : g.options) {
        if (dist(g, p) > 210) continue
        const k = 'tier' in p ? p.tier : 3
        const v = this.markers[k][counts[k]++]
        if (!v) continue
        v.setEnabled(true)
        orient(v, p.x, p.z, 0)
        if ('who' in p && dist(g, p) > 4.8) {
          const r = this.riders[p.who]
          r.setEnabled(true)
          r.position.set(p.x, height(p.x) + Math.sin(t * 5) * 0.065 + 0.07, p.z)
          r.rotation.y = Math.atan2(p.x - g.x, p.z - g.z)
        }
      }
    }
    const spawn = g.skid || g.hit > 0.38 || g.boost || g.receiptTime > 2.04
    for (const o of this.debris) {
      if (spawn && !this.reduced && o.life <= 0 && Math.random() < delta * 4) {
        o.life = 0.48
        const side = Math.random() < 0.5 ? -1 : 1
        o.mesh.position = point.add(
          vec([
            Math.cos(g.yaw) * side - 1.7 * Math.sin(g.yaw),
            0.42,
            -Math.sin(g.yaw) * side - 1.7 * Math.cos(g.yaw),
          ]),
        )
        o.v = vec([
          Math.random() * 5 - 2.5,
          Math.random() * (g.receiptTime > 2 ? 12 : 3),
          Math.random() * 5 - 2.5,
        ])
      }
      o.life -= delta
      o.mesh.setEnabled(o.life > 0 && !menu)
      if (o.life > 0) {
        o.mesh.position.addInPlace(o.v.scale(delta))
        o.mesh.rotation.x += 9 * delta
        o.mesh.scaling.setAll(o.life * 2)
      }
    }
    if (menu) {
      cam.position.set(g.x - 6.12, 2.48, g.z - 6.24)
      cam.setTarget(vec([g.x - 2.27, 1.51, g.z + 0.25]))
      cam.fov = 0.73
      this.yaw = g.yaw
    } else {
      const lerp = 1 - Math.exp(-delta * 9)
      this.yaw += wrap(g.dir + wrap(g.yaw - g.dir) * 0.65 - this.yaw) * lerp
      this.boost += ((g.boost ? 1 : 0) - this.boost) * lerp
      const a = this.yaw + this.look,
        dx = Math.sin(a),
        dz = Math.cos(a),
        bump = this.cam === 2
      let r = this.cam === 1 ? 10.3 : bump ? -0.52 : 7.95
      for (let i = 0.65; i < r; i += 0.45) {
        const x = g.x - dx * i,
          z = g.z - dz * i
        if (blocks.some((b) => inside({ x, z }, b, 0.9))) {
          r = i - 0.45
          break
        }
      }
      this.range = r < this.range ? r : this.range + (r - this.range) * lerp
      if (this.range < 3.1) car.setEnabled(false)
      const y = this.cam === 1 ? 4.78 : bump ? 1.4 : 3.24
      const back = this.range,
        xx = g.x - dx * back
      cam.position.set(
        xx,
        height(xx) + y + (g.air + g.ramp) * 0.75 - this.boost * 0.24,
        g.z - dz * back,
      )
      const shake = this.reduced
        ? 0
        : Math.max(0, g.hit - 0.25) * 0.24 * Math.sin(t * 170)
      const pitch = Math.atan((height(g.x + dx * 5) - height(xx)) / (back + 5))
      cam.rotation.set(
        (bump ? 0.073 : 0.159) - pitch + shake,
        a,
        this.reduced ? 0 : g.steer * (g.skid ? 0.039 : 0.012),
      )
      cam.fov =
        (bump ? 1.21 : 0.961) +
        (this.reduced
          ? 0
          : clamp(g.speed / 165, 0, 1) * 0.136 + this.boost * 0.088)
    }
    this.sky.position.copyFrom(cam.position)
    for (const m of [this.skyMat, this.material]) {
      m.setVector3('eye', cam.position)
      m.setFloat('time', t)
    }
    this.scene.render()
  }
}
