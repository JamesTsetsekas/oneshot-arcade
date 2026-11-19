import { Color3, Color4 } from '@babylonjs/core/Maths/math.color.js'
import { Matrix, Vector3 } from '@babylonjs/core/Maths/math.vector.js'
import { Plane } from '@babylonjs/core/Maths/math.plane.js'
import { DirectionalLight } from '@babylonjs/core/Lights/directionalLight.js'
import { HemisphericLight } from '@babylonjs/core/Lights/hemisphericLight.js'
import { PointLight } from '@babylonjs/core/Lights/pointLight.js'
import { ShadowGenerator } from '@babylonjs/core/Lights/Shadows/shadowGenerator.js'
import '@babylonjs/core/Lights/Shadows/shadowGeneratorSceneComponent.js'
import { Engine } from '@babylonjs/core/Engines/engine.js'
import { FreeCamera } from '@babylonjs/core/Cameras/freeCamera.js'
import { Mesh } from '@babylonjs/core/Meshes/mesh.js'
import { VertexData } from '@babylonjs/core/Meshes/mesh.vertexData.js'
import { Scene } from '@babylonjs/core/scene.js'
import '@babylonjs/core/Culling/ray.js'
import { MeshBuilder } from './mesh-kit.ts'
import type { StandardMaterial, TransformNode } from '@babylonjs/core'
import { enemies } from './content.ts'
import { makeBody, makeLandmark, shadow, softLight } from './models.ts'
import type { Body } from './models.ts'
import { buildScenery, Materials, Shapes } from './scenery.ts'
import type { Flame } from './scenery.ts'
import { isBoss } from './session.ts'
import type { Actor, Effect, Session, Shape } from './session.ts'
import { clamp, createMap, distance, point, rng } from './world.ts'
import type { Point } from './world.ts'

type Floater = { at: Vector3; node: HTMLElement; age: number; max: number }
type Burst = { meshes: Mesh[]; at: Vector3; age: number; max: number; type: Effect['kind']; mat: StandardMaterial; vectors: Vector3[] }
type WorldLabel = { id: string; at: Vector3; text: string; detail?: string; kind: string; tone?: string }
type BodyView = { model: Body; time: number; opacity: number }
const screenY = { keeper: 2.65, rescue: 2.95, cache: 1.05, waypoint: 2.1, gate: .85 }
const lootTone = { Worn: '#ded6c4', Tempered: '#90dfc8', Inscribed: '#c3a5f1', Relic: '#ffb367' }
const planar = Plane.FromPositionAndNormal(Vector3.Zero(), Vector3.Up())

export class WorldRenderer {
  readonly engine: Engine
  readonly scene: Scene
  readonly camera: FreeCamera
  readonly mat: Materials
  private shadows: ShadowGenerator
  private ground: ReturnType<typeof buildScenery> | null = null
  private decoration = new Map<string, TransformNode>()
  private enemies = new Map<string, BodyView>()
  private hero: Body | null = null
  private shapeViews = new Map<Shape, { fill: Mesh; edge: Mesh; mat: StandardMaterial; edgeMat: StandardMaterial }>()
  private floating: Floater[] = []
  private bursts: Burst[] = []
  private labels = new Map<string, HTMLElement>()
  private layer: HTMLElement
  private effectsLayer: HTMLElement
  private flames: { info: Flame; a: Mesh; b: Mesh }[] = []
  private embers: Mesh[] = []
  private spotlights: PointLight[] = []
  private focus = new Vector3(0, 0, 13)
  private zoneSerial = -1
  private lastSession: Session | null = null
  private elapsed = 0
  private cursor = point(0, 8)
  private rng = rng(21362)
  zoom = 20
  reduced = false
  hideNumbers = false
  showLabels = false
  hover: { type: 'attack' | 'interact'; id: string } | null = null

  constructor(private canvas: HTMLCanvasElement) {
    if (!canvas.getContext('webgl2', { preserveDrawingBuffer: true, stencil: true, antialias: true })) throw Error('WebGL 2 is required')
    this.engine = new Engine(canvas, true, { preserveDrawingBuffer: true, stencil: true }, false)
    this.scene = new Scene(this.engine)
    this.scene.clearColor = new Color4(.088, .098, .128, 1)
    this.scene.fogColor = new Color3(.119, .131, .174)
    this.scene.fogMode = Scene.FOGMODE_EXP2
    this.scene.fogDensity = .017
    this.scene.ambientColor = new Color3(.17, .18, .23)
    this.scene.skipPointerMovePicking = true
    this.mat = new Materials(this.scene)
    this.camera = new FreeCamera('isometric boom', new Vector3(13, 15, 1), this.scene)
    this.camera.minZ = .2
    this.camera.maxZ = 135
    this.camera.fov = .80
    const fill = new HemisphericLight('cloud light', new Vector3(-.2, 1, -.3), this.scene)
    fill.intensity = .92
    fill.diffuse = new Color3(.79, .86, 1)
    fill.groundColor = new Color3(.37, .32, .38)
    const moon = new DirectionalLight('raking moon', new Vector3(.68, -1.1, .35), this.scene)
    moon.diffuse = new Color3(.79, .86, 1)
    moon.intensity = .94
    moon.autoCalcShadowZBounds = true
    moon.shadowOrthoScale = .15
    this.shadows = new ShadowGenerator(1536, moon)
    this.shadows.usePercentageCloserFiltering = true
    this.shadows.bias = .0017
    this.shadows.normalBias = .027
    this.shadows.setDarkness(.31)
    for (let i = 0; i < 3; i++) {
      const light = new PointLight('local flame', Vector3.Zero(), this.scene)
      light.range = 5.7
      light.intensity = .5
      this.spotlights.push(light)
    }
    this.layer = document.createElement('div')
    this.layer.id = 'world-labels'
    this.effectsLayer = document.createElement('div')
    this.effectsLayer.id = 'world-effects'
    canvas.after(this.layer, this.effectsLayer)
    window.addEventListener('resize', () => this.engine.resize())
    this.rebuild(null)
  }
  private rebuild(session: Session | null) {
    this.ground?.dispose()
    this.decoration.forEach(n => n.dispose())
    this.decoration.clear()
    this.enemies.forEach(v => v.model.root.dispose())
    this.enemies.clear()
    this.hero?.root.dispose()
    this.hero = null
    this.flames.forEach(f => { f.a.dispose(); f.b.dispose() })
    this.embers.forEach(e => e.dispose())
    this.shapeViews.forEach(v => { v.fill.dispose(); v.edge.dispose(); v.mat.dispose(); v.edgeMat.dispose() })
    this.shapeViews.clear()
    this.labels.forEach(l => l.remove())
    this.labels.clear()
    this.floating.forEach(f => f.node.remove())
    this.floating = []
    this.bursts.forEach(b => { b.meshes.forEach(m => m.dispose()); b.mat.dispose() })
    this.bursts = []
    const map = session?.map ?? createMap('refuge', 4172)
    this.ground = buildScenery(this.scene, this.mat, map, session?.hero.seed ?? 4172)
    this.ground.terrain.receiveShadows = true
    const shadowMap = this.shadows.getShadowMap()
    if (shadowMap) {
      shadowMap.renderList = []
      shadowMap.refreshRate = 0
      for (const mesh of this.ground.batches) {
        mesh.receiveShadows = true
        this.shadows.addShadowCaster(mesh, false)
      }
      shadowMap.resetRefreshCounter()
    }
    this.flames = this.ground.flames.map(info => {
      const s = new Shapes(this.scene, this.mat)
      const a = s.stone(info.x, info.y + .27, info.z, .16, .43, .17, info.blue ? '#8aeece' : '#ff873f', .4, .96)
      const b = s.stone(info.x, info.y + .24, info.z, .105, .3, .11, info.blue ? '#baf8ea' : '#ffd78d', .9, 1.25)
      return { info, a, b }
    })
    const s = new Shapes(this.scene, this.mat)
    this.embers = Array.from({ length: 40 }, (_, i) => s.stone(0, 0, 0, .018 + i % 4 * .008, .021, .018, i % 6 ? '#dd885b' : '#9dd1ca', i, .9))
    if (session) {
      this.hero = makeBody(this.scene, this.mat, session.hero.calling, session.hero.visage)
      const hs = new Shapes(this.scene, this.mat, this.hero.root)
      hs.ring(0, .08, 0, 1.62, .038, '#7fc6b7', .45, 30)
      shadow(this.scene, this.mat, this.hero.root, .73)
      this.focus.set(session.pos.x, .25, session.pos.z + 3.3)
    } else {
      this.focus.set(-4, .6, 16)
      const keeper = map.landmarks.find(m => m.id === 'keeper')!
      this.decoration.set(keeper.id, makeLandmark(this.scene, this.mat, keeper))
    }
  }
  project(at: Vector3) {
    const p = Vector3.Project(at, Matrix.Identity(), this.scene.getTransformMatrix(), this.camera.viewport.toGlobal(this.canvas.clientWidth, this.canvas.clientHeight))
    return { x: p.x, y: p.y, visible: p.z > 0 && p.z < 1 && p.x > -110 && p.x < this.canvas.clientWidth + 110 && p.y > -80 && p.y < this.canvas.clientHeight + 70 }
  }
  getTarget(x: number, y: number, session: Session) {
    const ray = this.scene.createPickingRay(x, y, Matrix.Identity(), this.camera)
    const n = ray.intersectsPlane(planar)
    if (n !== null) {
      const at = ray.origin.add(ray.direction.scale(n))
      this.cursor = point(at.x, at.z)
    }
    const candidates: { type: 'attack' | 'interact'; id: string; d: number }[] = []
    for (const a of session.actors) {
      if (a.hp <= 0) continue
      const size = enemies[a.kind].size
      for (const offset of [.42, .85, 1.32]) {
        const p = this.project(new Vector3(a.x, size * offset, a.z))
        const d = Math.hypot(p.x - x, (p.y - y) * .82)
        if (p.visible && d < 16 + size * 7) candidates.push({ type: 'attack', id: a.id, d })
      }
    }
    const labelMatch = document.elementFromPoint(x, y)?.closest<HTMLElement>('[data-world-id]')
    if (labelMatch?.dataset.worldId) candidates.push({ type: 'interact', id: labelMatch.dataset.worldId, d: -5 })
    for (const m of [...session.getLandmarks(), ...session.loot, ...(session.echo?.zone === session.zone ? [{ ...session.echo, id: 'echo' }] : [])]) {
      const d = distance(m, this.cursor)
      if (d < 1.08) candidates.push({ type: 'interact', id: m.id, d: 14 + d * 6 })
    }
    const picked = candidates.sort((a, b) => a.d - b.d)[0]
    this.hover = picked ? { type: picked.type, id: picked.id } : null
    return { at: picked?.type === 'attack' ? session.actors.find(a => a.id === picked.id)! : this.cursor, ground: this.cursor, hit: this.hover }
  }
  private syncDecoration(session: Session) {
    const marks = session.getLandmarks()
    const ids = new Set([...marks.map(m => m.id), ...session.loot.map(l => l.id)])
    const echo = session.echo?.zone === session.zone ? session.echo : null
    if (echo) ids.add('echo')
    for (const [id, node] of this.decoration) if (!ids.has(id)) { node.dispose(); this.decoration.delete(id) }
    for (const m of marks) if (!this.decoration.has(m.id)) this.decoration.set(m.id, makeLandmark(this.scene, this.mat, m))
    for (const l of [...session.loot.map(item => ({ ...item, color: lootTone[item.item.rarity] })), ...(echo ? [{ ...echo, id: 'echo', color: '#9dedce' }] : [])]) {
      let node = this.decoration.get(l.id)
      if (!node) {
        const s = new Shapes(this.scene, this.mat)
        node = s.stone(l.x, .45, l.z, .19, .31, .18, l.color, .5, .75)
        this.decoration.set(l.id, node)
      }
      node.rotation.y = this.elapsed * 2
      node.position.y = .44 + Math.sin(this.elapsed * 3.5) * .13
    }
  }
  private animate(model: Body, time: number, moving: boolean, wind: number, active: boolean, ranged = false) {
    const stride = Math.sin(time * 13.2) * (moving ? .58 : 0)
    model.torso.position.y = moving ? Math.abs(stride) * .14 : Math.sin(time * 3.9) * .026
    model.legs[0].rotation.x = stride
    model.legs[1].rotation.x = -stride
    model.arms[0].rotation.x = wind > 0 ? -.7 * wind : -stride * .62
    model.arms[1].rotation.x = wind > 0 ? -1.65 * wind : ranged ? -.67 : stride * .72
    model.arms[1].rotation.z = wind > 0 ? -.47 * wind : -.09
    model.torso.rotation.x = active ? .09 + Math.max(0, .22 - wind) : moving ? .13 : 0
    if (model.mantle) model.mantle.rotation.x = -.25 - Math.abs(stride) * .42 + Math.sin(time * 3.2) * .06
    if (model.orbit) for (const [i, mesh] of model.orbit.entries()) {
      mesh.rotation.x = Math.PI / 2 + Math.sin(time * (1.5 - i * .35)) * (.26 + i * .48)
      mesh.rotation.z = time * (i === 1 ? .65 : -.48)
    }
  }
  private trackActors(s: Session, dt: number) {
    for (const a of s.actors) {
      let view = this.enemies.get(a.id)
      if (!view && a.hp > 0) {
        const model = makeBody(this.scene, this.mat, a.kind, 0, a.elite)
        model.root.position.set(a.x, 0, a.z)
        shadow(this.scene, this.mat, model.root, .72)
        view = { model, opacity: 1, time: this.rng() * 6 }
        this.enemies.set(a.id, view)
      }
      if (!view) continue
      const { model } = view
      if (a.hp <= 0) {
        view.opacity -= dt * 1.36
        if (view.opacity <= 0) { model.root.dispose(); this.enemies.delete(a.id); continue }
        model.torso.rotation.z = (1 - view.opacity) * 1.75
        model.root.position.y -= dt * .29
        for (const m of model.root.getChildMeshes()) m.visibility = view.opacity
        continue
      }
      view.time += dt
      const smooth = Math.min(1, dt * 20)
      model.root.position.x += (a.x - model.root.position.x) * smooth
      model.root.position.z += (a.z - model.root.position.z) * smooth
      model.root.rotation.y = a.yaw
      const wind = a.attack ? clamp(a.attack.time / a.attack.duration, 0, 1) : 0
      this.animate(model, view.time, a.moving, wind, !!a.attack, a.kind === 'archer')
      if (a.flash > 0) model.torso.scaling.setAll(1 + a.flash * .37)
      else model.torso.scaling.setAll(1)
    }
  }
  private boundary(shape: Shape) {
    const { origin, aim, width, range } = shape
    const vector = (x: number, z: number) => new Vector3(origin.x + x, .065, origin.z + z)
    if (shape.kind === 'lane') return [
      vector(aim.z * width, -aim.x * width), vector(aim.x * range + aim.z * width, aim.z * range - aim.x * width),
      vector(aim.x * range - aim.z * width, aim.z * range + aim.x * width), vector(-aim.z * width, aim.x * width),
    ]
    const spread = shape.kind === 'fan' ? Math.acos(width) : Math.PI
    const center = Math.atan2(aim.x, aim.z)
    const samples = shape.kind === 'fan' ? 20 : 44
    const coords = Array.from({ length: samples + 1 }, (_, i) => {
      const a = center - spread + spread * 2 * i / samples
      return vector(Math.sin(a) * range, Math.cos(a) * range)
    })
    return shape.kind === 'fan' ? [vector(0, 0), ...coords] : coords
  }
  private trackShapes(shapes: Shape[]) {
    for (const [shape, v] of this.shapeViews) if (!shapes.includes(shape)) {
      v.fill.dispose(); v.edge.dispose(); v.mat.dispose(); v.edgeMat.dispose(); this.shapeViews.delete(shape)
    }
    for (const shape of shapes) {
      let view = this.shapeViews.get(shape)
      if (!view) {
        const points = this.boundary(shape)
        const closed = [...points, points[0]]
        const fill = new Mesh('warning fill', this.scene)
        const vertices = new VertexData()
        const center = points.reduce((sum, p) => sum.addInPlace(p), Vector3.Zero()).scale(1 / points.length)
        vertices.positions = center.asArray().concat(points.flatMap(p => p.asArray()))
        vertices.indices = points.flatMap((_, i) => [0, i + 1, (i + 1) % points.length + 1])
        vertices.normals = vertices.positions.map((_, i) => i % 3 === 1 ? 1 : 0)
        vertices.applyToMesh(fill)
        const border = MeshBuilder.CreateTube('warning outline', { path: closed, radius: .024, tessellation: 4 }, this.scene)
        const material = softLight(this.scene, 'warning', shape.tone, .18)
        const edgeMat = softLight(this.scene, 'warning border', shape.tone, .8)
        fill.material = material; border.material = edgeMat
        fill.isPickable = false; border.isPickable = false
        view = { fill, edge: border, mat: material, edgeMat }
        this.shapeViews.set(shape, view)
      }
      const ratio = clamp(shape.time / shape.duration, 0, 1)
      view.mat.alpha = shape.owner === 'hero' ? .10 + ratio * .16 : .15 + ratio * .31
      view.edgeMat.alpha = .65 + ratio * .33
    }
  }
  private label(info: WorldLabel) {
    let node = this.labels.get(info.id)
    if (!node) {
      node = document.createElement('div')
      node.className = 'world-tag ' + info.kind
      if (!['enemy', 'marker'].includes(info.kind)) node.dataset.worldId = info.id
      const title = document.createElement('b')
      const detail = document.createElement('small')
      node.append(title, detail)
      this.layer.append(node)
      this.labels.set(info.id, node)
    }
    const p = this.project(info.at)
    node.style.display = p.visible ? '' : 'none'
    node.style.transform = 'translate(' + p.x + 'px,' + p.y + 'px) translate(-50%, -100%)'
    node.style.setProperty('--tone', info.tone ?? '#ddc292')
    node.children[0].textContent = info.text
    node.children[1].textContent = info.detail ?? ''
    return node
  }
  private trackLabels(s: Session) {
    const alive = new Set<string>()
    for (const m of s.getLandmarks()) {
      if (distance(s.pos, m) > 20) continue
      const y = screenY[m.id as keyof typeof screenY] ?? screenY[m.kind as keyof typeof screenY] ?? 1.7
      this.label({ id: m.id, at: new Vector3(m.x, y, m.z), text: m.name, detail: m.kind === 'waypoint' ? 'WAYPOINT' : m.kind === 'gate' ? 'PASSAGE' : undefined, kind: 'landmark', tone: m.kind === 'waypoint' ? '#a7decf' : undefined })
      alive.add(m.id)
    }
    for (const l of s.loot) {
      const d = distance(s.pos, l)
      if (d > (this.showLabels ? 24 : l.item.rarity === 'Worn' ? 7 : 13)) continue
      this.label({ id: l.id, at: new Vector3(l.x, .68, l.z), text: l.item.name, detail: l.item.rarity.toUpperCase(), kind: 'drop', tone: lootTone[l.item.rarity] })
      alive.add(l.id)
    }
    if (s.echo?.zone === s.zone) {
      this.label({ id: 'echo', at: new Vector3(s.echo.x, .9, s.echo.z), text: 'Lost Echo', kind: 'drop', tone: '#b1e6d4' })
      alive.add('echo')
    }
    for (const a of s.actors) {
      if (a.hp <= 0 || !a.active && a.kind !== 'conduit' || distance(s.pos, a) > 18 || isBoss(a.kind)) continue
      const emphasized = s.target === a.id || this.hover?.id === a.id || a.elite || a.kind === 'conduit'
      const node = this.label({ id: a.id, at: new Vector3(a.x, enemies[a.kind].size * 1.86 + .22, a.z), text: emphasized ? enemies[a.kind].name : '', detail: emphasized && a.elite ? 'ELITE' : '', kind: 'enemy', tone: a.elite ? '#edba7c' : '#e59072' })
      node.style.setProperty('--hp', Math.round(100 * a.hp / a.max) + '%')
      node.classList.toggle('marked', a.mark > 0)
      alive.add(a.id)
    }
    for (const [id, label] of this.labels) if (!alive.has(id)) { label.remove(); this.labels.delete(id) }
  }

  emit(e: Effect) {
    if (e.label && !(this.hideNumbers && ['impact', 'gold'].includes(e.kind))) {
      const node = document.createElement('span')
      node.className = 'floater' + (e.strong ? ' strong' : '')
      node.textContent = e.label
      node.style.color = e.tone
      this.effectsLayer.append(node)
      this.floating.push({ node, at: new Vector3(e.at.x + (this.rng() - .5) * .85, e.kind === 'loot' ? 1.12 : 1.75, e.at.z), age: 0, max: e.strong ? 1.36 : .91 })
    }
    if (e.kind === 'gold' || e.kind === 'warn' || this.bursts.length >= 35) return
    const meshList: Mesh[] = []
    const at = new Vector3(e.at.x, .09, e.at.z)
    const mat = softLight(this.scene, 'burst', e.tone, .88)
    const vectors: Vector3[] = []
    const place = (m: Mesh) => { m.position.copyFrom(at); m.material = mat; m.isPickable = false; meshList.push(m); return m }
    if (e.from && (e.kind === 'trail' || e.kind === 'cast') && distance(e.from, e.at) > 2.7) {
      const start = new Vector3(e.from.x, e.kind === 'trail' ? .96 : .39, e.from.z)
      const end = new Vector3(e.at.x, e.kind === 'trail' ? .91 : .55, e.at.z)
      const mesh = place(MeshBuilder.CreateTube('strike line', { path: [start, end], radius: e.strong ? .16 : .048, tessellation: 5 }, this.scene))
      mesh.position.setAll(0)
    }
    if (e.kind !== 'impact' && e.kind !== 'trail') {
      const ring = place(MeshBuilder.CreateTorus('expanding seal', { diameter: e.kind === 'move' ? .62 : 1.25, thickness: .028, tessellation: 34 }, this.scene))
      ring.position.y = .086
      if (e.strong) {
        const second = place(MeshBuilder.CreateTorus('expanding seal', { diameter: .78, thickness: .048, tessellation: 22 }, this.scene))
        second.position.y = .093
      }
    }
    if (e.kind !== 'move') for (let i = 0; i < (this.reduced ? 3 : e.strong ? 14 : 7); i++) {
      const a = this.rng() * 6.283, speed = .9 + this.rng() * (e.strong ? 4.9 : 2.8)
      place(MeshBuilder.CreatePolyhedron('sparks', { type: 1, size: e.strong ? .1 : .065 }, this.scene))
      vectors.push(new Vector3(Math.sin(a) * speed, 1.5 + this.rng() * 3.0, Math.cos(a) * speed))
    }
    this.bursts.push({ meshes: meshList, at, age: 0, max: e.kind === 'move' ? .42 : e.strong ? .67 : .38, type: e.kind, mat, vectors })
  }
  private updateEffects(dt: number) {
    this.floating = this.floating.filter(f => {
      f.age += dt
      if (f.age > f.max) { f.node.remove(); return false }
      const p = this.project(f.at.add(new Vector3(0, f.age * 1.3, 0)))
      f.node.style.transform = 'translate(' + p.x + 'px,' + p.y + 'px) translate(-50%, -50%)'
      f.node.style.opacity = p.visible ? String(Math.min(1, (f.max - f.age) * 3.3)) : '0'
      return true
    })
    this.bursts = this.bursts.filter(b => {
      b.age += dt
      if (b.age > b.max) { b.meshes.forEach(m => m.dispose()); b.mat.dispose(); return false }
      const t = b.age / b.max
      b.mat.alpha = .95 * (1 - t)
      let i = 0
      for (const m of b.meshes) {
        if (m.name === 'expanding seal') m.scaling.set(1 + t * (b.type === 'move' ? .95 : 3.4), 1, 1 + t * (b.type === 'move' ? .95 : 3.4))
        if (m.name === 'sparks') {
          m.position.copyFrom(b.at.add(b.vectors[i++].scale(b.age)))
          m.position.y += (b.type === 'impact' ? .66 : .15) - b.age * b.age * 2.3
          m.rotation.y = t * 5
          m.scaling.set(.58, 1.9 - t, .53)
        }
      }
      return true
    })
  }
  draw(s: Session | null, dt: number, alpha: number) {
    this.elapsed += dt
    if (s !== this.lastSession || (s?.mapSerial ?? -1) !== this.zoneSerial) {
      this.lastSession = s
      this.zoneSerial = s?.mapSerial ?? -1
      this.rebuild(s)
    }
    const hero = this.hero
    if (s && hero) {
      this.syncDecoration(s)
      this.trackActors(s, dt)
      this.trackShapes(s.activeShapes())
      const old = s.previous
      const x = old.x + (s.pos.x - old.x) * alpha, z = old.z + (s.pos.z - old.z) * alpha
      hero.root.position.set(x, 0, z)
      hero.root.rotation.y = s.yaw
      this.animate(hero, this.elapsed, s.moving, s.animation > 0 ? Math.sin(Math.min(1, s.animation * 2.6) * Math.PI * .86) : 0, false, s.hero.calling === 'veil')
      hero.torso.rotation.z = s.death ? 1.5 : s.dodgeTime > 0 ? -.48 : 0
      hero.torso.rotation.x += s.dodgeTime > 0 ? .65 : 0
      const desired = new Vector3(x + Math.sin(s.yaw) * .52, .21, z + 3.05)
      if (s.boss?.kind === 'engine') desired.z += clamp((s.boss.z - z) * .14, -2.3, 1.3)
      this.focus = Vector3.Lerp(this.focus, desired, 1 - Math.exp(-dt * 11))
    }
    const zoomTarget = s ? this.zoom + (s.boss?.kind === 'engine' ? 1.4 : 0) : 22.6
    const angle = s ? .66 : .67 + (this.reduced ? 0 : Math.sin(this.elapsed * .17) * .047)
    const boom = new Vector3(Math.sin(angle) * zoomTarget * .75, zoomTarget * .665, -Math.cos(angle) * zoomTarget * .75)
    const wanted = this.focus.add(boom)
    this.camera.position = Vector3.Lerp(this.camera.position, wanted, 1 - Math.exp(-dt * 12))
    this.camera.setTarget(this.focus)
    const nearest = [...this.flames].sort((a, b) => distance(a.info, this.focus) - distance(b.info, this.focus)).slice(0, 3)
    this.spotlights.forEach((l, i) => {
      const f = nearest[i]?.info
      l.setEnabled(!!f)
      if (f) {
        l.position.set(f.x, f.y + .3, f.z)
        l.diffuse = Color3.FromHexString(f.blue ? '#77dbd1' : '#ff9859')
        l.intensity = .86 + Math.sin(this.elapsed * 8 + f.z) * .06
      }
    })
    for (const [i, f] of this.flames.entries()) {
      const t = this.elapsed * (5 + i % 3) + f.info.z
      f.a.position.y = f.info.y + .28 * f.info.size + Math.sin(t) * .047
      f.a.scaling.y = f.info.size * (.43 + Math.sin(t * 1.6) * .077)
      f.a.rotation.y = t * .31
      f.a.rotation.z = Math.sin(t * .87) * .21
      f.b.position.y = f.info.y + .2 * f.info.size + Math.cos(t * 1.48) * .039
      f.b.rotation.y = -t * .39
    }
    for (const [i, m] of this.embers.entries()) {
      const t = this.elapsed * (.41 + i % 5 * .032) + i * 9.87
      m.setEnabled(!this.reduced || i < 9)
      m.position.set(this.focus.x + (t % 19) - 9.5, .3 + (i * .43 + t * .28) % 4.3, this.focus.z + Math.sin(i * 2.63) * 13 + Math.sin(t * .64) * .8)
    }
    this.scene.render()
    this.updateEffects(dt)
    if (s) this.trackLabels(s)
  }
}

