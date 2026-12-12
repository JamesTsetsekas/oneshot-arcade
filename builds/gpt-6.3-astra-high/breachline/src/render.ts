import { Engine } from '@babylonjs/core/Engines/engine'
import { FreeCamera } from '@babylonjs/core/Cameras/freeCamera'
import { TransformNode } from '@babylonjs/core/Meshes/transformNode'
import { Scene, Geo, v, V, material, rgb, orange } from './geo'
import { environment } from './world'
import { soldier, viewmodel } from './models'
import { clamp, mix, Pos } from './data'
import { Event, Match } from './sim'
import { Hud } from './hud'
import { AudioBus } from './audio'
export const options = { fov: 90, sensitivity: 2.1, volume: 0.58, motion: 1, scale: 1, ads: 0.8 }
export type Options = typeof options
const vec = (p: Pos) => v(p.x, p.y, p.z)
export class Display {
  hud = new Hud()
  audio = new AudioBus()
  engine: Engine
  scene: Scene
  camera: FreeCamera
  hands: TransformNode
  weapon?: ReturnType<typeof viewmodel>
  last = ''
  actors: ReturnType<typeof soldier>[] = []
  pool: { node: ReturnType<Geo['mesh']>; time: number }[] = []
  at = 0
  constructor(
    public canvas: HTMLCanvasElement,
    public opt: Options,
  ) {
    this.engine = new Engine(canvas, true, { preserveDrawingBuffer: true, stencil: true }, false)
    const scene = (this.scene = new Scene(this.engine))
    const cam = (this.camera = new FreeCamera('eye', v(0, 2, 0), scene))
    cam.minZ = 0.026
    cam.maxZ = 640
    cam.inputs.clear()
    environment(scene)
    this.hands = new TransformNode('projection', scene)
    this.hands.parent = cam
    for (let n = 0; n < 12; n++) this.actors.push(soldier(scene, n % 2))
    const mat = material(scene, 'sparks')
    mat.disableLighting = true
    mat.emissiveColor = rgb('ffbd56')
    const g = new Geo()
    g.box(0, 0, 0, 1, 1, 1, orange)
    for (let i = 0; i < 48; i++) {
      const node = g.mesh(scene, mat)
      node.setEnabled(false)
      this.pool.push({ node, time: 0 })
    }
    this.resize()
    window.addEventListener('resize', () => this.resize())
  }
  resize() {
    this.engine.setHardwareScalingLevel(1 / this.opt.scale)
    this.engine.resize()
    this.hud.resize()
  }
  spark(a: V, b: V, width: number, time: number) {
    const fx = this.pool[this.at++ % this.pool.length]
    fx.node.setEnabled(true)
    fx.node.position.copyFrom(V.Center(a, b))
    fx.node.lookAt(b)
    fx.node.scaling.set(width, width, V.Distance(a, b))
    fx.time = time
  }
  event(e: Event, m: Match) {
    this.hud.event(e, m)
    this.audio.play(e, m.me)
    if (e.type === 'shot' && e.to && e.who && m.units[e.who].shots % 3 === 0) {
      const end = vec(e.to),
        start = vec(e.at)
      start.y -= 0.21
      this.spark(V.Lerp(start, end, 0.055), V.Lerp(start, end, 0.72), 0.018, 0.06)
    }
    if (e.type === 'impact' || e.type === 'blast') {
      const big = e.type === 'blast',
        a = vec(e.at),
        s = big ? 2.5 : 0.18
      for (let i = 0; i < (big ? 19 : 4); i++)
        this.spark(
          a,
          a.add(v(Math.random() - 0.5, Math.random(), Math.random() - 0.5).scale(s)),
          big ? 0.125 : 0.015,
          big ? 0.18 : 0.075,
        )
    }
  }
  draw(m: Match | null, delta: number, t: number, active: boolean, countdown: number) {
    const cam = this.camera,
      opt = this.opt
    for (const s of this.pool) if (s.time > 0 && (s.time -= delta) <= 0) s.node.setEnabled(false)
    this.actors.forEach((a, i) => {
      if (i && m?.units[i]) a.update(m.units[i])
      else {
        a.body.setEnabled(false)
        a.blob.setEnabled(false)
      }
    })
    this.hands.setEnabled(!!m)
    let fov = 76
    if (!m) {
      cam.position.set(11 + Math.sin(t * 0.09) * 1.15, 11.9, -27)
      cam.setTarget(v(-18, 10, 0))
    } else {
      const u = m.me,
        k = u.gunId + '-' + u.kit.mod
      if (k !== this.last) {
        this.weapon?.dispose()
        this.weapon = viewmodel(this.scene, u.gunId, u.kit.mod)
        this.weapon.root.parent = this.hands
        this.last = k
      }
      this.hands.setEnabled(!u.dead)
      this.weapon!.animate(u, t, opt.motion)
      const death = u.dead ? clamp((3 - u.dead) * 2) : 0
      cam.position.copyFrom(vec(u.eye))
      cam.position.y -= death * 0.9
      cam.rotation.set(
        -u.pitch - (u.kick * 0.004 + Math.max(0, 0.17 - u.sinceHit) * 0.043) * opt.motion,
        u.yaw,
        death * 0.15,
      )
      fov = mix(opt.fov, u.zoom, u.ads * u.ads * (3 - 2 * u.ads))
      const scale = Math.tan((fov * Math.PI) / 360)
      this.hands.scaling.set(scale, scale, 1)
    }
    cam.fov = 2 * Math.atan((Math.tan((fov * Math.PI) / 360) * 9) / 16)
    this.scene.render()
    this.hud.render(active ? m : null, cam.fov, countdown)
  }
}
