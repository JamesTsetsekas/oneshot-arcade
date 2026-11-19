import { Color3 } from '@babylonjs/core/Maths/math.color'
import { Matrix, Vector3 } from '@babylonjs/core/Maths/math.vector'
import { Engine } from '@babylonjs/core/Engines/engine'
import { FreeCamera } from '@babylonjs/core/Cameras/freeCamera'
import { HemisphericLight } from '@babylonjs/core/Lights/hemisphericLight'
import { DirectionalLight } from '@babylonjs/core/Lights/directionalLight'
import { Scene } from '@babylonjs/core/scene'
import type { Mesh } from '@babylonjs/core/Meshes/mesh'
import { TransformNode } from '@babylonjs/core/Meshes/transformNode'
import { CreateSphere } from '@babylonjs/core/Meshes/Builders/sphereBuilder'
import { CreatePolyhedron } from '@babylonjs/core/Meshes/Builders/polyhedronBuilder'
import { box, color, cylinder, makeAnnex, material } from './annex.ts'
import { WEAPONS, type WeaponId } from './content.ts'
import { direction, distance, type Vec } from './map.ts'
import { equip, eye, type Agent, type Cue, type Match } from './simulation.ts'

const worldMatrix = Matrix.Identity()
const v = (p: Vec) => new Vector3(p.x, p.y, p.z)
export class Field {
  engine: Engine
  scene: Scene
  camera: FreeCamera
  private units: TransformNode[]
  private grips: { root: TransformNode; guns: Record<WeaponId, TransformNode>; flash: Mesh }
  private smoke: Mesh[]
  private tosses: Mesh[]
  private loot: Mesh[]
  private cipher: TransformNode
  private lines: Mesh[]
  private lineLife: number[]
  private stamp: number[] = Array(10).fill(-10)
  private reloadTurn = 0
  private menuTime = 0
  private zoom = 0

  constructor(canvas: HTMLCanvasElement) {
    this.engine = new Engine(canvas, true, { disableWebGL2Support: false, stencil: false, preserveDrawingBuffer: false, powerPreference: 'high-performance' }, false)
    if (this.engine.webGLVersion < 2) {
      this.engine.dispose()
      throw new Error('WebGL 2 is required')
    }
    const resize = () => {
      this.engine.setHardwareScalingLevel(Math.max(1, window.devicePixelRatio / 1.5))
      this.engine.resize()
    }
    resize()
    window.addEventListener('resize', resize)
    this.scene = new Scene(this.engine)
    this.scene.skipPointerMovePicking = true
    this.scene.ambientColor = new Color3(.28, .32, .31)
    this.camera = new FreeCamera('Optics', Vector3.Zero(), this.scene)
    this.camera.minZ = .055
    this.camera.maxZ = 152
    this.camera.fov = 1.025
    this.scene.activeCamera = this.camera
    const fill = new HemisphericLight('Overcast courtyard', new Vector3(.09, 1, .02), this.scene)
    fill.intensity = .93
    fill.diffuse = color('#e2f5f1')
    fill.groundColor = color('#7c8985')
    const key = new DirectionalLight('Late afternoon', new Vector3(-.52, -.83, .40), this.scene)
    key.intensity = .52
    key.diffuse = color('#fff0cd')
    makeAnnex(this.scene)
    this.units = this.makeUnits()
    this.grips = this.makeView()
    const cloud = material(this.scene, 'Veil core', '#8c9993', .16)
    cloud.backFaceCulling = false
    this.smoke = Array.from({ length: 4 }, () => {
      const mesh = CreateSphere('Veil volume', { diameter: 6.4, segments: 24 }, this.scene)
      mesh.material = cloud
      mesh.setEnabled(false)
      return mesh
    })
    const active = material(this.scene, 'Canister marker', '#c7d7be', .4)
    this.tosses = Array.from({ length: 10 }, () => cylinder(this.scene, 'In flight', active, 0, 0, 0, .19, .34))
    this.loot = Array.from({ length: 10 }, () => box(this.scene, 'Dropped gear', active, 0, .10, 0, .23, .16, .66))
    this.cipher = new TransformNode('Cipher Spike', this.scene)
    const spikeMetal = material(this.scene, 'Cipher casing', '#273933')
    const spikeGlow = material(this.scene, 'Cipher alert', '#ffc373', .85)
    cylinder(this.scene, 'Spike base', spikeMetal, 0, .15, 0, .64, .30, this.cipher, .52, 6)
    cylinder(this.scene, 'Spike body', spikeMetal, 0, .49, 0, .36, .44, this.cipher, .22, 6)
    cylinder(this.scene, 'Cipher uplink', spikeGlow, 0, .48, 0, .384, .085, this.cipher, .384, 6)
    const beam = material(this.scene, 'Tracer phosphor', '#f9dd96', .95)
    this.lines = Array.from({ length: 18 }, () => cylinder(this.scene, 'Tracer', beam, 0, 0, 0, .017, 1, undefined, .017, 5))
    this.lineLife = this.lines.map(() => 0)
    this.render(undefined, undefined, 0, false, true)
  }

  private makeUnits() {
    const scene = this.scene
    const black = material(scene, 'Operator joints', '#263435')
    const visor = material(scene, 'Operator optics', '#162726', .22, .32)
    const suits = ['#819c92', '#8a7966'].map((hex, i) => material(scene, 'Undersuit ' + i, hex))
    const plates = ['#b5c3b1', '#cbb292'].map((hex, i) => material(scene, 'Composite ' + i, hex))
    const iff = ['#37dfda', '#ffab56'].map((hex, i) => material(scene, 'IFF ' + i, hex, .9))
    return Array.from({ length: 20 }, (_, i) => {
      const side = Math.floor(i / 10)
      const root = new TransformNode('Operator ' + i, scene)
      const suit = suits[side], plate = plates[side], mark = iff[side]
      for (const sign of [-1, 1]) {
        const leg = new TransformNode('Stride', scene)
        leg.parent = root
        leg.position.set(sign * .138, .68, 0)
        box(scene, 'Thigh', suit, 0, -.14, 0, .205, .31, .215, leg)
        box(scene, 'Knee pad', plate, 0, -.33, .056, .216, .15, .145, leg)
        box(scene, 'Shin', suit, 0, -.44, 0, .184, .28, .185, leg)
        box(scene, 'Boot', black, 0, -.61, .06, .205, .14, .31, leg)
        const shoulder = box(scene, 'Shoulder', plate, sign * .283, 1.234, .008, .18, .24, .235, root)
        shoulder.rotation.z = sign * .16
        box(scene, 'Arm IFF', mark, sign * .364, 1.242, .013, .025, .102, .152, root)
        const arm = box(scene, 'Arm', suit, sign * .27, 1.06, .111, .134, .32, .16, root)
        arm.rotation.x = -.45
        box(scene, 'Glove', black, sign * .16, 1.06, .33, .117, .14, .18, root)
      }
      box(scene, 'Belt', black, 0, .755, 0, .49, .14, .31, root)
      box(scene, 'Vest', suit, 0, 1.013, 0, .478, .47, .325, root)
      box(scene, 'Chest plate', plate, 0, 1.105, .144, .416, .265, .113, root)
      box(scene, 'Backpack', black, 0, 1.06, -.177, .31, .37, .122, root)
      box(scene, 'Back IFF', mark, 0, 1.18, -.247, .233, .037, .018, root)
      box(scene, 'Front IFF', mark, 0, 1.18, .202, .28, .044, .018, root)
      cylinder(scene, 'Helmet shell', plate, 0, 1.535, 0, side ? .365 : .328, .262, root, side ? .27 : .34, side ? 6 : 8)
      box(scene, 'Face aperture', visor, 0, 1.54, .138, .265, .106, .123, root)
      box(scene, 'Helmet rail', mark, 0, 1.625, .148, .188, .023, .084, root)
      box(scene, 'Carried weapon', black, .065, 1.09, .38, .139, .094, .50, root)
      return root
    })
  }

  private makeView() {
    const scene = this.scene
    const root = new TransformNode('First person mount', scene)
    root.parent = this.camera
    const gunmetal = material(scene, 'Machined receiver', '#344b48', .12, .27)
    const steel = material(scene, 'Satin hardware', '#7b9190', .12, .30)
    const black = material(scene, 'Molded polymer', '#172528', .18)
    const accent = material(scene, 'Weapon identification', '#d6f29c', .40)
    const sleeve = material(scene, 'Sleeve', '#637c72', .04)
    const glove = material(scene, 'Glove', '#344342', .13)
    const guns = {} as Record<WeaponId, TransformNode>
    for (const id of Object.keys(WEAPONS) as WeaponId[]) {
      const pistol = id === 'vela'
      const long = id === 'sable'
      const compact = id === 'kite'
      const gun = guns[id] = new TransformNode(id, scene)
      gun.parent = root
      const length = pistol ? .38 : compact ? .58 : long ? .92 : .77
      const width = pistol ? .111 : .145
      box(scene, 'Receiver', gunmetal, 0, .021, length * .30, width, .124, length, gun)
      box(scene, 'Slide', steel, 0, .091, length * .28, width * .86, .028, length * .89, gun)
      box(scene, 'Shroud', black, 0, -.025, length * .45, width * .85, .048, length * .65, gun)
      for (let i = 0; i < 6; i++) {
        box(scene, 'Vent groove', black, width * .51, .047, length * .28 + i * .035, .006, .033, .010, gun)
      }
      const barrel = cylinder(scene, 'Barrel', black, 0, .038, length * .8 + .067, pistol ? .058 : .075, pistol ? .11 : .24, gun)
      barrel.rotation.x = Math.PI / 2
      const muzzle = cylinder(scene, 'Muzzle collar', steel, 0, .038, length * .8 + (pistol ? .12 : .18), pistol ? .066 : .078, .042, gun)
      muzzle.rotation.x = Math.PI / 2
      if (!pistol) {
        box(scene, 'Stock', black, 0, .005, -.252, .117, .146, .25, gun)
        const magazine = box(scene, 'Magazine', gunmetal, 0, -.135, length * .33, .112, .25, compact ? .102 : .17, gun)
        magazine.rotation.x = -.18
        box(scene, 'Magazine lip', steel, 0, -.249, length * .30, .122, .024, .145, gun)
      }
      if (long) {
        const scope = cylinder(scene, 'Optic', black, 0, .175, .20, .127, .34, gun, .112)
        scope.rotation.x = Math.PI / 2
      } else {
        box(scene, 'Rear sight', black, 0, .128, -.084, .10, .048, .035, gun)
        box(scene, 'Front sight', black, 0, .127, length * .7, .041, .049, .035, gun)
        box(scene, 'Sight inlay', accent, 0, .149, length * .7 - .017, .015, .019, .009, gun)
      }
      box(scene, 'Finish mark', accent, width * .51, .029, length * .10, .01, .027, .087, gun)
      const handle = box(scene, 'Grip', black, 0, -.115, -.043, .083, .181, .10, gun)
      handle.rotation.x = -.26
      const hand = box(scene, 'Firing glove', glove, .021, -.133, -.079, .148, .138, .180, gun)
      hand.rotation.x = -.23
      const right = box(scene, 'Right forearm', sleeve, .091, -.240, -.283, .18, .179, .46, gun)
      right.rotation.set(-.39, -.22, -.18)
      const front = pistol ? .09 : length * .58
      const supporting = box(scene, 'Support glove', glove, -.054, -.083, front, .163, .111, .19, gun)
      supporting.rotation.z = -.2
      const left = box(scene, 'Left forearm', sleeve, -.186, -.238, front - .208, .18, .155, .49, gun)
      left.rotation.set(-.52, .48, -.05)
    }
    const flashMat = material(scene, 'Muzzle flare', '#ffda8a', 1.5)
    const flash = CreatePolyhedron('Muzzle flare', { type: 1, size: .072, sizeZ: .18 }, scene)
    flash.material = flashMat
    flash.parent = root
    return { root, guns, flash }
  }

  cues(events: Cue[], now: number) {
    for (const event of events) {
      if (event.kind !== 'shot') continue
      this.stamp[event.source] = now
      const i = this.lineLife.findIndex(left => left <= 0)
      if (i < 0) continue
      const a = v(event.from)
      const b = v(event.to)
      const length = Vector3.Distance(a, b)
      if (length < 1.8) continue
      const dir = b.subtract(a).normalize()
      const start = b.subtract(dir.scale(Math.min(8.4, length - .75)))
      const trace = this.lines[i]
      trace.position.copyFrom(start.add(b).scale(.5))
      trace.scaling.y = Vector3.Distance(start, b)
      trace.rotationQuaternion = null
      const axis = Vector3.Cross(Vector3.Up(), dir).normalize()
      if (axis.lengthSquared() > .001) trace.rotationQuaternion = Vector3.RotationFromAxis(axis, dir, Vector3.Cross(axis, dir)).toQuaternion()
      this.lineLife[i] = .048
    }
  }

  render(match: Match | undefined, pov: Agent | undefined, dt: number, ads: boolean, reduced: boolean) {
    if (!match || !pov) {
      this.menuTime += dt
      const pan = reduced ? 0 : Math.sin(this.menuTime * .13) * 1.65
      this.camera.position.set(-28 + pan, 7.7, -5.2)
      this.camera.setTarget(new Vector3(-15.0, 3.8, 15.3))
      this.camera.fov = .95
    } else {
      const pose = eye(pov)
      this.camera.position.set(pose.x, pose.y, pose.z)
      this.camera.rotation.set(pov.pitch, pov.yaw, 0)
      const weapon = equip(pov).id
      this.zoom += ((ads && weapon === 'sable' ? 1 : 0) - this.zoom) * Math.min(1, dt * 16)
      this.camera.fov = 1.025 - this.zoom * .55
      const move = Math.hypot(pov.vx, pov.vz)
      const t = match.time
      const bob = reduced ? 0 : Math.sin(t * 11) * Math.min(.023, move * .005)
      const shoot = Math.max(0, 1 - (t - this.stamp[pov.id]) * 14)
      this.reloadTurn += ((pov.reload ? 1 : 0) - this.reloadTurn) * Math.min(1, dt * 11)
      const use = match.action?.actor === pov.id ? 1 : 0
      const pistol = weapon === 'vela'
      this.grips.root.position.set((pistol ? .275 : .315) * (1 - this.zoom) + bob, -.245 - Math.abs(bob) - this.reloadTurn * .135 - use * .27, .42 - shoot * .075)
      this.grips.root.rotation.set(-pov.kick * 1.5 + this.reloadTurn * .47 + use * .48, pistol ? -.16 : -.11, this.reloadTurn * -.29)
      this.grips.root.setEnabled(pov.hp > 0 && this.zoom < .75)
      for (const [id, gun] of Object.entries(this.grips.guns)) gun.setEnabled(id === weapon)
      this.grips.flash.position.set(.01, .044, pistol ? .50 : weapon === 'kite' ? .67 :  .86)
      this.grips.flash.rotation.z += dt * 23
      this.grips.flash.setEnabled(shoot > .58 && !reduced)
      for (const actor of match.agents) {
        const model = this.units[actor.id + actor.side * 10]
        this.units[actor.id + (1 - actor.side) * 10].setEnabled(false)
        model.setEnabled(actor.id !== pov.id)
        model.position.set(actor.x, actor.y + (actor.hp <= 0 ? .22 : 0), actor.z)
        model.rotation.set(actor.hp <= 0 ? -1.54 : 0, actor.yaw, 0)
        model.scaling.y = 1 - .27 * actor.crouch
        const legs = model.getChildTransformNodes(true).filter(node => node.name === 'Stride')
        const speed = Math.hypot(actor.vx, actor.vz)
        legs.forEach((leg, i) => { leg.rotation.x = Math.sin(t * 12 + i * Math.PI) * Math.min(.46, speed * .1) })
      }
      for (const [i, mesh] of this.smoke.entries()) {
        const cloud = match.smoke[i]
        mesh.setEnabled(!!cloud)
        if (cloud) mesh.position.copyFrom(v(cloud))
      }
      for (const [i, mesh] of this.tosses.entries()) {
        const toss = match.tosses[i]
        mesh.setEnabled(!!toss)
        if (toss) { mesh.position.copyFrom(v(toss)); mesh.rotation.x = t * 12 }
      }
      for (const [i, mesh] of this.loot.entries()) {
        const loot = match.drops[i]
        mesh.setEnabled(!!loot)
        if (loot) mesh.position.set(loot.x, .1, loot.z)
      }
      const objective = match.spike.position
      this.cipher.setEnabled(!!objective)
      if (objective) {
        this.cipher.position.set(objective.x, 0, objective.z)
        this.cipher.rotation.y = match.spike.site ? t * .9 : 0
      }
    }
    if (!match) {
      for (const drawable of [...this.units, ...this.smoke, ...this.tosses, ...this.loot, this.cipher, this.grips.root]) drawable.setEnabled(false)
    }
    for (let i = 0; i < this.lines.length; i++) {
      this.lineLife[i] -= dt
      this.lines[i].setEnabled(this.lineLife[i] > 0 && !!match)
    }
    this.scene.render()
  }

  bearings(pov: Agent, world: Vec) {
    const obstacle = v(world)
    const rendered = Vector3.Project(obstacle, worldMatrix, this.scene.getTransformMatrix(), this.camera.viewport.toGlobal(this.engine.getRenderWidth(), this.engine.getRenderHeight()))
    const dir = direction(pov.yaw, pov.pitch)
    const front = (world.x - pov.x) * dir.x + (world.z - pov.z) * dir.z > 1
    return { x: rendered.x / this.engine.getRenderWidth() * 100, y: rendered.y / this.engine.getRenderHeight() * 100, front, distance: distance(pov, world) }
  }
}


