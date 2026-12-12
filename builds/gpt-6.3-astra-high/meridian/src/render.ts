import { Engine } from '@babylonjs/core/Engines/engine'
import { Scene } from '@babylonjs/core/scene'
import { FreeCamera } from '@babylonjs/core/Cameras/freeCamera'
import { Vector3, Matrix } from '@babylonjs/core/Maths/math.vector'
import { Color3, Color4 } from '@babylonjs/core/Maths/math.color'
import { HemisphericLight } from '@babylonjs/core/Lights/hemisphericLight'
import { DirectionalLight } from '@babylonjs/core/Lights/directionalLight'
import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial'
import { DynamicTexture } from '@babylonjs/core/Materials/Textures/dynamicTexture'
import { Mesh } from '@babylonjs/core/Meshes/mesh'
import { ShadowGenerator } from '@babylonjs/core/Lights/Shadows/shadowGenerator'
import '@babylonjs/core/Lights/Shadows/shadowGeneratorSceneComponent'
import '@babylonjs/core/Engines/Extensions/engine.dynamicTexture'
import '@babylonjs/core/Engines/Extensions/engine.renderTarget'
import '@babylonjs/core/Engines/Extensions/engine.alpha'

import { Game } from './game'
import { Geo, V } from './geo'
import { citizen, courier, leg, pants, vehicle } from './models'
import { block, harbor, roads, signs } from './city'
import {
  Point,
  Car,
  blocks,
  offset,
  blocked,
  dist,
  xs,
  zs,
  signal,
  specs,
  random,
  clamp,
  turn,
  pt,
} from './world'
const C = Color3.FromHexString
export class View {
  engine: Engine
  scene: Scene
  camera: FreeCamera
  material: StandardMaterial
  sun: DirectionalLight
  shadows: ShadowGenerator
  sky: Mesh
  hero: Mesh[]
  legs: Mesh[]
  crowd: Mesh[][] = []
  slots = new Map<number, number>()
  cars = new Map<Car, Mesh>()
  pool = new Map<string, Mesh>()
  cells: Mesh[] = []
  lights: Mesh[][] = []
  marker: Mesh
  pulse: Mesh
  sparks: Mesh[] = []
  shadowList: Mesh[] = []
  contact: Mesh[] = []
  quality = true
  mode = 0
  pitch = 0
  look = 0
  shoulder = 1
  zoom = 0
  angle = 0
  constructor(canvas: HTMLCanvasElement) {
    const engine = (this.engine = new Engine(canvas, true, {
      stencil: false,
      preserveDrawingBuffer: false,
      doNotHandleContextLost: true,
    }))
    if (engine.webGLVersion < 2)
      throw new Error('WebGL 2 is required. Enable hardware acceleration and reload.')
    const scene = (this.scene = new Scene(engine))
    scene.clearColor = new Color4(0.59, 0.83, 0.93, 1)
    const camera = (this.camera = new FreeCamera('follow', new Vector3(0, 2, -30), scene))
    camera.minZ = 0.13
    camera.maxZ = 850
    scene.activeCamera = camera
    camera.inputs.clear()
    scene.fogMode = Scene.FOGMODE_EXP2
    scene.fogColor = C('#ffdaca')
    scene.fogDensity = 0.00345
    const hemi = new HemisphericLight('sky', new Vector3(0.06, 1, -0.14), scene)
    hemi.intensity = 0.785
    hemi.diffuse = C('#fffaff')
    hemi.groundColor = C('#a49bc1')
    const sun = (this.sun = new DirectionalLight('sun', new Vector3(-0.91, -1, -0.59), scene))
    sun.intensity = 0.753
    sun.diffuse = C('#ffe5be')
    sun.shadowMinZ = 1
    sun.shadowMaxZ = 190
    sun.shadowFrustumSize = 93
    const shadows = (this.shadows = new ShadowGenerator(2048, sun))
    shadows.usePercentageCloserFiltering = true
    shadows.filteringQuality = ShadowGenerator.QUALITY_LOW
    shadows.bias = 0.00034
    shadows.normalBias = 0.022
    shadows.setDarkness(0.12)
    const mat = (this.material = new StandardMaterial('paint', scene))
    mat.specularColor = Color3.Black()
    mat.backFaceCulling = false
    const flat = new StandardMaterial('sky ink', scene)
    flat.disableLighting = true
    flat.emissiveColor = Color3.White()
    flat.backFaceCulling = false
    flat.fogEnabled = false
    const dome = new Geo()
    const shades = ['#ffdfbb', '#ffe1c7', '#ffebd6', '#b3e5ec', '#65c9eb', '#379ddb', '#2477c4']
    const ys = [-400, -50, 0, 40, 100, 231, 510]
    for (let i = 0; i < 32; i++) {
      const v = (k: number, h: number): V => [
        Math.sin((k * Math.PI) / 16) * 420,
        h,
        Math.cos((k * Math.PI) / 16) * 420,
      ]
      for (let j = 1; j < ys.length; j++) {
        dome.face(shades[j - 1], v(i, ys[j - 1]), v(i + 1, ys[j - 1]), v(i + 1, ys[j]), v(i, ys[j]))
        const c = C(shades[j])
        for (const k of [4, 8]) dome.col.splice(dome.col.length - k, 3, c.r, c.g, c.b)
      }
    }
    const rand = random(323)
    for (let j = 0; j < 32; j++) {
      const a = rand() * 6.28,
        x = Math.cos(a) * 310,
        z = Math.sin(a) * 310,
        y = 18 + rand() * 89
      for (let i = 0; i < 6; i++)
        dome.oval(
          i < 2 ? '#ffede1' : '#fff9e9',
          x + rand() * 45,
          y + rand() * 9,
          z + rand() * 35,
          14 + rand() * 23,
          3 + rand() * 7,
          15 + rand() * 20,
          7,
        )
    }
    this.sky = dome.mesh('horizon', scene, flat)
    this.sky.alwaysSelectAsActiveMesh = true
    const labels = new Geo()
    this.cells = blocks.map((p, i) => block(p, i, labels).mesh('block', scene, mat))
    roads().mesh('streets', scene, mat)
    const bay = harbor(labels).mesh('waterfront', scene, mat)
    this.cells.push(bay)
    const atlas = new DynamicTexture('signage', { width: 2048, height: 512 }, scene, true)
    const ctx = atlas.getContext() as CanvasRenderingContext2D
    signs.forEach((s, i) => {
      const x = (i % 4) * 512,
        y = Math.floor(i / 4) * 128
      ctx.fillStyle = ['#18495c', '#c34033', '#0b7677', '#234366'][i % 4]
      ctx.fillRect(x, y, 512, 128)
      ctx.fillStyle = '#fff4cd'
      ctx.font = 'bold 78px sans-serif'
      ctx.textAlign = 'center'
      ctx.fillText(s, x + 256, y + 92, 460)
    })
    atlas.update()
    const text = mat.clone('letters')!
    text.diffuseTexture = atlas
    labels.mesh('shop signs', scene, text)
    this.hero = [courier(false), courier(true), courier(false, true)].map((g) =>
      g.mesh('Rowan', scene, mat),
    )
    this.legs = [-1, 1].map(() => leg().mesh('boot', scene, mat))
    for (let i = 0; i < 48; i++) {
      const body = this.copy('person' + (i % 8), () => citizen(i))
      const legs = [0, 1].map(() => this.copy('pants' + (i % 2), () => pants(i)))
      this.crowd.push([body, ...legs])
    }
    for (let i = 0; i < 2; i++) {
      const set: Mesh[] = []
      for (let j = 0; j < 2; j++) {
        const g = new Geo()
        for (let k of [-1, 1]) {
          const x = k * 6.67,
            z = -k * 6.67
          g.rod(
            j ? '#5fffa0' : '#ff4536',
            [x, 4.99 - j * 0.8, z],
            [x + (i ? 0 : 0.33 * k), 4.99 - j * 0.8, z + (i ? -0.33 * k : 0)],
            0.217,
            0.217,
            9,
          )
        }
        const m = g.mesh('signal', scene, flat)
        m.setEnabled(false)
        set.push(m)
      }
      this.lights.push(set)
    }
    for (const x of xs)
      for (const z of zs)
        for (let i = 0; i < 2; i++)
          for (const j of [0, 1]) {
            const l = this.lights[i][j].clone('bulb', null, true)
            l.position.set(x, 0, z)
            this.lights[0].push(l)
          }
    const ring = (c: string, r: number) => {
      const g = new Geo()
      for (let i = 0; i < 48; i++)
        g.box(
          c,
          Math.sin((i * Math.PI) / 24) * r,
          0.02,
          Math.cos((i * Math.PI) / 24) * r,
          r * 0.113,
          0.038,
          0.112,
          (i * Math.PI) / 24,
        )
      return g.mesh('circle', scene, flat)
    }
    const chips = new Geo()
    chips.box('#ffb643', 0, 0, 0, 0.09, 0.09, 0.29)
    const spark = chips.mesh('spark', scene, flat)
    this.sparks = [spark, ...Array.from({ length: 13 }, () => spark.clone('spark', null, true))]
    this.marker = ring('#ffca32', 1)
    this.pulse = ring('#58fff2', 1)
    for (const m of this.cells) m.freezeWorldMatrix()
    const blob = new Geo()
    for (let j = 0; j < 24; j++) {
      const edge = (i: number): V => [Math.cos((i * Math.PI) / 12), 0, Math.sin((i * Math.PI) / 12)]
      blob.face('#091328', [0, 0, 0], edge(j), edge(j + 1))
    }
    const ink = flat.clone('occlusion')!
    ink.alpha = 0.49
    const disc = blob.mesh('contact', scene, ink)
    this.contact = [disc, ...Array.from({ length: 98 }, () => disc.clone('contact', null, true))]
  }
  copy(key: string, create: () => Geo) {
    const b = this.pool.get(key)
    if (b) return b.clone(key, null, true)
    const m = create().mesh(key, this.scene, this.material)
    this.pool.set(key, m)
    return m
  }
  project(p: Point, height: number) {
    const v = Vector3.Project(
      new Vector3(p.x, height, p.z),
      Matrix.IdentityReadOnly,
      this.scene.getTransformMatrix(),
      this.camera.viewport.toGlobal(innerWidth, innerHeight),
    )
    return { x: v.x, y: v.y, visible: v.z > 0 && v.z < 1 }
  }
  resize() {
    this.engine.setHardwareScalingLevel(this.quality ? Math.max(1, innerWidth / 1920) : 1.52)
    this.engine.resize()
    this.scene.shadowsEnabled = this.quality
  }
  render(game: Game, elapsed: number, back: boolean) {
    const { p, ride, cam } = game,
      bike = ride && specs[ride.type].bike
    const speed = Math.abs(p.speed),
      f = 1 - Math.exp(-elapsed * 8)
    this.zoom += ((ride ? 1 : 0) - this.zoom) * f
    const k = this.zoom
    const a = cam + (back && ride ? Math.PI : 0)
    const boom =
      (game.aim ? 1.92 : 3.81) * (1 - k) + k * (this.mode === 1 ? 8.5 : this.mode === 2 ? 4.35 : 6.25)
    const focus = offset(p, a, this.shoulder * (game.aim ? 0.57 : 0.85) * (1 - k), 0)
    let t = boom
    for (let n = 0.25; n < boom; n += 0.17) {
      const q = offset(focus, a, 0, -n)
      if (blocked(q, 0.15) && q.x < 10 && q.x > -410 && q.z < 250 && q.z > -170) {
        t = Math.max(0.27, n - 0.24)
        break
      }
    }
    const eye = offset(focus, a, 0, -t),
      head = 1.21 + p.y * 0.55 - (p.crouch ? 0.36 : 0)
    this.camera.position.set(eye.x, Math.max(0.28, head + t * (0.154 + this.pitch + k * 0.144)), eye.z)
    this.camera.setTarget(new Vector3(focus.x, head, focus.z))
    this.camera.fov = game.aim ? 0.68 : 0.915 + k * (0.025 + speed * 0.004)
    this.sky.position.copyFrom(this.camera.position)
    this.sun.position.set(p.x + 63.7, 70, p.z + 41.3)
    const list = this.shadowList
    list.length = 0
    for (let i = 0; i < this.cells.length; i++) {
      const d = blocks[i] ? dist(blocks[i], p) : 0
      this.cells[i].setEnabled(d < 245)
      if (d < 112) list.push(this.cells[i])
    }
    let j = 2
    for (const x of xs)
      for (const z of zs)
        for (let i = 0; i < 2; i++)
          for (const green of [false, true]) {
            this.lights[0][j++].setEnabled(
              Math.hypot(x - p.x, z - p.z) < 95 && signal(x, z, !!i, game.data.time) === green,
            )
          }
    let count = 0
    const shadow = (p: Point, x: number, z: number, a: number, y = 0) => {
      if (count === this.contact.length || dist(p, game.p) > 58) return
      const m = this.contact[count++]
      m.setEnabled(true)
      m.position.set(p.x, y + 0.024, p.z)
      m.scaling.set(x, 1, z)
      m.rotation.y = a
    }
    const set = (m: Mesh, v: Point, y: number, ang: number) => {
      m.setEnabled(true)
      m.position.set(v.x, y, v.z)
      m.rotation.set(0, ang, 0)
      if (dist(v, p) < 58) list.push(m)
    }
    for (const h of this.hero) h.setEnabled(false)
    const ground =
      0.11 *
      Number(
        (Math.abs(p.x - Math.round(p.x / 80) * 80) > 6.25 &&
          Math.abs(p.z - Math.round(p.z / 80) * 80) > 6.25) ||
          p.x > 6.25,
      )
    const lean = bike ? -ride.steer * Math.min(0.32, speed * 0.025) : 0
    if (!ride) shadow(p, 0.34, 0.23, p.a, ground)
    if ((!ride || bike) && t > 0.74) {
      const h = this.hero[bike ? 1 : game.aim ? 2 : 0]
      set(
        h,
        p,
        ground + p.y + (ride ? 0 : Math.sin(p.phase * 2) * Math.min(0.035, p.speed * 0.008)),
        p.a,
      )
      h.scaling.y = p.crouch ? 0.74 : 1
      h.rotation.z = lean
    }
    this.legs.forEach((m, i) => {
      if (ride || t <= 0.74) {
        m.setEnabled(false)
        return
      }
      set(m, offset(p, p.a, (i - 0.5) * 0.225, 0), ground + p.y + (p.crouch ? 0.662 : 0.9), p.a)
      m.scaling.y = p.crouch ? 0.72 : 1
      m.rotation.x = (i ? 1 : -1) * (p.y ? 0.54 : Math.sin(p.phase) * Math.min(0.74, p.speed * 0.122))
    })
    const live = new Set([...game.actors.cars, ...game.police])
    for (const [c, m] of this.cars)
      if (!live.has(c)) {
        m.setEnabled(false)
        this.cars.delete(c)
      }
    for (const c of live) {
      const visible = dist(c, p) < 148
      let m = this.cars.get(c)
      if (!visible) {
        m?.setEnabled(false)
        continue
      }
      if (!m) {
        m = this.copy(c.type + c.color, () => vehicle(c))
        this.cars.set(c, m)
      }
      set(m, c, 0, c.a)
      shadow(c, specs[c.type].bike ? 0.33 : 1.015, specs[c.type].bike ? 1.13 : 2.3, c.a)
      m.rotation.z = c === ride ? lean : 0
      if (c.stun) m.rotation.z = 0.08
    }
    const visiblePeople = game.actors.people
      .filter((q) => dist(q, p) < 85)
      .sort((a, b) => dist(a, p) - dist(b, p))
      .slice(0, this.crowd.length)
    const near = new Map<number, (typeof visiblePeople)[number]>()
    for (const person of visiblePeople) {
      const previous = this.slots.get(person.style)
      if (previous !== undefined && !near.has(previous)) near.set(previous, person)
    }
    this.slots.clear()
    for (const person of visiblePeople) {
      if ([...near.values()].includes(person)) continue
      let i = person.style % this.crowd.length
      while (near.has(i)) i = (i + 1) % this.crowd.length
      near.set(i, person)
    }
    for (const [i, h] of near) this.slots.set(h.style, i)
    this.crowd.forEach(([b, l, r], i) => {
      const h = near.get(i)
      if (!h) {
        for (const m of [b, l, r]) m.setEnabled(false)
        return
      }
      const y = h.down ? -0.53 : 0.11
      shadow(h, 0.305, 0.211, h.a, 0.11)
      set(b, h, y, h.a)
      b.scaling.y = h.down ? 0.55 : 1
      b.rotation.x = h.fear ? 0.177 : 0
      for (const [m, sgn] of [
        [l, -1],
        [r, 1],
      ] as const) {
        if (h.down) {
          m.setEnabled(false)
          continue
        }
        set(m, offset(h, h.a, 0.105 * sgn, 0), y + 0.8, h.a)
        m.rotation.x = h.talk ? 0 : Math.sin(h.phase) * (h.fear ? 0.76 : 0.39) * sgn
      }
    })
    if (game.target) {
      const s = game.target === game.bike ? 1.44 : game.target === game.recovery ? 2.9 : 5.4
      this.marker.setEnabled(true)
      this.marker.position.set(game.target.x, 0.117, game.target.z)
      this.marker.scaling.set(s, 1, s)
      this.marker.rotation.y = game.data.time * 0.35
    } else this.marker.setEnabled(false)
    const impact = game.effects.at(-1)
    this.sparks.forEach((m, i) => {
      m.setEnabled(!!impact)
      if (!impact) return
      const a = i * 2.4,
        s = 0.5 - impact.life,
        q = offset(impact.p, a, 0, 1 + s * (4 + (i % 5)))
      m.position.set(q.x, 0.39 + s * (2 + (i % 4)) - s * s * 8, q.z)
      m.rotation.set(s * 6, a, s * 3)
    })
    this.pulse.setEnabled(game.pulse > 0)
    if (game.pulse) {
      const s = 1 + 15 * (1 - game.pulse / 0.26)
      this.pulse.position.set(p.x, 0.52, p.z)
      this.pulse.scaling.set(s, 1, s)
    }
    for (let i = count; i < this.contact.length; i++) this.contact[i].setEnabled(false)
    this.shadows.getShadowMap()!.renderList = list
    this.scene.render()
  }
}
