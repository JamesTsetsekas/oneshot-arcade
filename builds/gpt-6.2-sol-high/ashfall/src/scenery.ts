import { Mesh } from '@babylonjs/core/Meshes/mesh.js'
import { Color3 } from '@babylonjs/core/Maths/math.color.js'
import { Vector3 } from '@babylonjs/core/Maths/math.vector.js'
import { DynamicTexture } from '@babylonjs/core/Materials/Textures/dynamicTexture.js'
import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial.js'
import { MeshBuilder } from './mesh-kit.ts'
import type { Scene, TransformNode } from '@babylonjs/core'
import { distance, point, rng, roadDistance } from './world.ts'
import type { MapPlan } from './world.ts'

export class Materials {
  private cache = new Map<string, StandardMaterial>()
  constructor(private scene: Scene) {}
  get(color: string, glow = 0, alpha = 1) {
    const key = [color, glow, alpha].join(':')
    const old = this.cache.get(key)
    if (old) return old
    const material = new StandardMaterial(key, this.scene)
    const tint = Color3.FromHexString(color)
    material.diffuseColor = tint
    material.specularColor = glow ? Color3.Black() : new Color3(.16, .15, .13)
    material.ambientColor = tint.scale(.3)
    material.emissiveColor = tint.scale(glow)
    material.alpha = alpha
    this.cache.set(key, material)
    return material
  }
}

export class Shapes {
  constructor(public scene: Scene, public materials: Materials, public parent?: TransformNode, public staticMeshes?: Mesh[]) {}
  place(mesh: Mesh, x: number, y: number, z: number, color: string, glow = 0) {
    mesh.position.set(x, y, z)
    mesh.material = this.materials.get(color, glow)
    mesh.parent = this.parent ?? null
    mesh.isPickable = false
    this.staticMeshes?.push(mesh)
    return mesh
  }
  box(x: number, y: number, z: number, w: number, h: number, d: number, color: string, rotation = 0, glow = 0) {
    const mesh = this.place(MeshBuilder.CreateBox('block', { width: w, height: h, depth: d }, this.scene), x, y, z, color, glow)
    mesh.rotation.y = rotation
    return mesh
  }
  stone(x: number, y: number, z: number, w: number, h: number, d: number, color: string, rotation = 0, glow = 0) {
    const mesh = this.place(MeshBuilder.CreatePolyhedron('facet', { type: 1, size: 1, flat: true }, this.scene), x, y, z, color, glow)
    mesh.scaling.set(w, h, d)
    mesh.rotation.y = rotation
    return mesh
  }
  column(x: number, y: number, z: number, h: number, a: number, b: number, color: string, tessellation = 7, glow = 0) {
    return this.place(MeshBuilder.CreateCylinder('column', { height: h, diameterTop: a, diameterBottom: b, tessellation }, this.scene), x, y, z, color, glow)
  }
  beam(a: Vector3, b: Vector3, r: number, color: string, taper = 1, glow = 0) {
    const mid = a.add(b).scale(.5)
    const mesh = this.column(mid.x, mid.y, mid.z, Vector3.Distance(a, b), r * taper, r, color, 5, glow)
    mesh.rotationQuaternion = null
    const local = b.subtract(a).normalize()
    mesh.rotation.x = Math.acos(local.y)
    mesh.rotation.y = Math.atan2(local.x, local.z)
    return mesh
  }
  ring(x: number, y: number, z: number, diameter: number, thickness: number, color: string, glow = 0, tessellation = 48) {
    return this.place(MeshBuilder.CreateTorus('ring', { diameter, thickness, tessellation }, this.scene), x, y, z, color, glow)
  }
}
const palettes = {
  refuge: { earth: '#282725', verge: '#42413e', path: '#5a544c', stone: ['#403f42', '#585453', '#69625b', '#777067'], wood: '#332824', trim: '#957658' },
  march: { earth: '#242831', verge: '#363a41', path: '#525057', stone: ['#3b414c', '#4d545e', '#63666d', '#797771'], wood: '#2c2b36', trim: '#896d56' },
  archive: { earth: '#20252d', verge: '#333942', path: '#464b55', stone: ['#303a42', '#414b56', '#57616a', '#66717a'], wood: '#2b2a38', trim: '#7b7366' },
  sanctum: { earth: '#25252d', verge: '#3a3942', path: '#514c55', stone: ['#343641', '#4b4b58', '#62616b', '#797482'], wood: '#373142', trim: '#96734f' },
}
const choose = <T,>(items: readonly T[], random: () => number) => items[Math.floor(random() * items.length)]

function ground(scene: Scene, map: MapPlan, seed: number) {
  const texture = new DynamicTexture('ground atlas', { width: 1024, height: 2048 }, scene, true)
  const ctx = texture.getContext() as CanvasRenderingContext2D
  const p = palettes[map.zone], random = rng(seed)
  const width = map.span * 2 + 24, depth = map.end + 20
  const px = (x: number) => 1024 * (x / width + .5)
  const py = (z: number) => 2048 * (1 - (z + 10) / depth)
  ctx.fillStyle = p.earth
  ctx.fillRect(0, 0, 1024, 2048)
  const trail = () => {
    ctx.beginPath()
    map.road.forEach((r, i) => i ? ctx.lineTo(px(r.x), py(r.z)) : ctx.moveTo(px(r.x), py(r.z)))
  }
  for (const [line, color] of [[172, p.verge], [121, p.path]] as const) {
    trail()
    ctx.lineJoin = 'round'
    ctx.lineCap = 'round'
    ctx.lineWidth = line
    ctx.strokeStyle = color
    ctx.stroke()
  }
  if (map.zone === 'sanctum') {
    ctx.fillStyle = '#484550'
    ctx.beginPath()
    ctx.ellipse(px(0), py(21), 1024 * 12 / width, 2048 * 12 / depth, 0, 0, Math.PI * 2)
    ctx.fill()
  }
  for (let i = 0; i < 15500; i++) {
    const x = random() * 1024, y = random() * 2048, l = random() * 10
    ctx.globalAlpha = .05 + random() * .17
    ctx.fillStyle = random() < .53 ? '#080a10' : i % 8 ? '#a9a29c' : '#b86e4b'
    ctx.beginPath()
    ctx.ellipse(x, y, 1 + l, .55 + random() * l * .46, random() * Math.PI, 0, Math.PI * 2)
    ctx.fill()
  }
  ctx.globalAlpha = .48
  const paved = map.zone !== 'march'
  for (let i = 0; i < (paved ? 1400 : 900); i++) {
    const x = (random() - .5) * width, z = random() * (map.end + 6)
    if (roadDistance(point(x, z), map.road) > 4.8 && !(map.zone === 'sanctum' && Math.hypot(x, z - 21) < 12)) continue
    const sx = px(x), sy = py(z), w = 3 + random() * (paved ? 29 : 20), h = 2 + random() * (paved ? 18 : 9)
    ctx.fillStyle = choose(p.stone, random)
    ctx.strokeStyle = '#282831'
    ctx.lineWidth = 1.2
    ctx.beginPath()
    ctx.moveTo(sx - w * .3, sy - h)
    ctx.lineTo(sx + w * .7, sy - h * .8)
    ctx.lineTo(sx + w, sy + h * .45)
    ctx.lineTo(sx + w * .27, sy + h)
    ctx.lineTo(sx - w * .9, sy + h * .75)
    ctx.closePath()
    ctx.fill(); ctx.stroke()
  }
  ctx.globalAlpha = 1
  texture.update(true)
  const material = new StandardMaterial('earth', scene)
  material.diffuseTexture = texture
  material.diffuseColor = Color3.White()
  material.specularColor = new Color3(.055, .055, .06)
  material.emissiveColor = new Color3(.085, .079, .08)
  const mesh = MeshBuilder.CreateGround('terrain', { width, height: depth }, scene)
  mesh.position.z = map.end / 2
  mesh.material = material
  mesh.isPickable = false
  return { mesh, material, texture }
}

export function arch(s: Shapes, x: number, z: number, scale: number, stone: string[], trim: string, broken = false) {
  const w = 2.55 * scale, rise = 3.3 * scale
  for (const a of [-1, 1]) {
    s.box(x + a * w, .16, z, 1.75 * scale, .32, 1.62 * scale, stone[0])
    for (let i = 0; i < 5; i++) {
      if (broken && a === 1 && i > 2) break
      s.box(x + a * w, (i + .5) * rise / 5, z, (1.35 - i * .064) * scale, rise / 5 - .045, 1.1 * scale, stone[i % stone.length], .04 * a * i)
    }
    s.box(x + a * w, rise - .15, z, 1.23 * scale, .28 * scale, 1.2 * scale, trim)
  }
  for (let i = 0; i < (broken ? 6 : 15); i++) {
    const t = (i + .5) * Math.PI / 15
    const block = s.box(x - Math.cos(t) * w, rise + Math.sin(t) * w, z, .58 * scale, .87 * scale, .93 * scale, i === 7 ? trim : stone[i % stone.length])
    block.rotation.z = -t + .06
  }
  if (!broken) {
    s.stone(x, rise + w + .48 * scale, z, .36 * scale, .63 * scale, .36 * scale, trim)
    s.stone(x, rise + w + .56 * scale, z - .31 * scale, .14 * scale, .28 * scale, .1 * scale, '#e6a364', 0, .55)
  }
}

export type Flame = { x: number; y: number; z: number; blue: boolean; size: number }
function brazier(s: Shapes, flames: Flame[], x: number, z: number, blue = false, scale = 1) {
  s.column(x, .17 * scale, z, .33 * scale, .98 * scale, 1.34 * scale, '#353542', 8)
  s.column(x, .65 * scale, z, .85 * scale, .38 * scale, .66 * scale, '#5e5148', 8)
  s.column(x, 1.15 * scale, z, .27 * scale, .99 * scale, .45 * scale, '#866449', 9)
  s.column(x, 1.32 * scale, z, .1 * scale, .77 * scale, .83 * scale, blue ? '#6adacf' : '#eb813c', 8, .85)
  flames.push({ x, y: 1.32 * scale, z, blue, size: scale })
}
function ruin(s: Shapes, x: number, z: number, height: number, stone: string[], random: () => number) {
  s.box(x, .16, z, 1.6, .32, 1.6, stone[0])
  for (let i = 0; i < height; i++) {
    s.box(x + random() * .15, .48 + i * .55, z, 1.17 - i * .055, .52, 1.06, choose(stone, random), (random() - .5) * .3)
  }
  if (height > 4) {
    s.box(x, height * .55 + .33, z, 1.32, .21, 1.22, stone[2], .1)
    s.stone(x, height * .55 + .71, z, .45, .61, .41, stone[3], .3)
  }
}
function tree(s: Shapes, x: number, z: number, h: number, color: string, random: () => number) {
  const dx = (random() - .5) * .84, dz = (random() - .5) * .84
  const center = new Vector3(x + dx, h * .57, z + dz)
  s.beam(new Vector3(x, -.06, z), center, h * .14, color, .54)
  s.beam(center, new Vector3(x + dx * 2.1, h, z + dz * 2), h * .078, color, .12)
  for (let i = 0; i < 5; i++) {
    const a = i * 2.4 + random(), r = h * (.17 + random() * .19)
    const at = center.add(new Vector3(dx * i * .14, (i - 2) * h * .076, dz * i * .13))
    const elbow = at.add(new Vector3(Math.cos(a) * r * .64, r * .35, Math.sin(a) * r * .64))
    const end = elbow.add(new Vector3(Math.cos(a) * r * .48, r * .86, Math.sin(a) * r * .48))
    s.beam(at, elbow, h * .051, color, .58)
    s.beam(elbow, end, h * .03, color, .09)
    if (i % 2 === 0) s.beam(elbow, elbow.add(new Vector3(Math.cos(a + 1) * r * .48, r * .78, Math.sin(a + 1) * r * .48)), h * .023, color, .02)
  }
}
export function buildScenery(scene: Scene, mat: Materials, map: MapPlan, seed: number) {
  const g = ground(scene, map, seed)
  const random = rng(seed ^ 329239)
  const stones = palettes[map.zone].stone, p = palettes[map.zone]
  const meshList: Mesh[] = []
  const s = new Shapes(scene, mat, undefined, meshList)
  const flames: Flame[] = []
  const crypt = map.zone === 'archive' || map.zone === 'sanctum'
  const march = map.zone === 'march'
  for (let i = 0; i < 430; i++) {
    const x = (random() - .5) * (map.span * 2 + 17), z = random() * (map.end + 11) - 4
    const open = roadDistance(point(x, z), map.road) < 3.5 || (map.zone === 'sanctum' && Math.hypot(x, z - 21) < 12.5)
    const rock = .17 + random() * (open ? .25 : 1.08)
    if (random() < .63) s.stone(x, rock * (open ? .08 : .24), z, rock, rock * (open ? .15 : .52), rock * .69, choose(stones, random), random() * 6.28)
    else if (!open) for (let n = 0; n < 3; n++) {
      const grass = s.stone(x + n * .12, .17, z, .036, .22 + random() * .28, .045, choose(crypt ? ['#64525e', '#373d4e'] : ['#545051', '#655a4b', '#78604b', '#443f45'], random))
      grass.rotation.z = (random() - .5) * .85
    }
  }
  for (const b of map.blockers) {
    if (crypt) ruin(s, b.x, b.z, 2 + Math.floor(random() * 6), stones, random)
    else if (random() < .65) tree(s, b.x, b.z, 2.8 + random() * 3.1, p.wood, random)
    else {
      s.stone(b.x, .59, b.z, b.r * 1.35, 1.31, b.r, stones[1], random() * 6)
      s.stone(b.x - .57, .21, b.z + .44, .71, .47, .62, stones[2])
    }
  }
  for (let z = -2; z < map.end + 8; z += 1.55 + random() * 2) for (const sign of [-1, 1]) {
    const x = sign * (map.span + .65 + random() * 5)
    if (!crypt && random() < .55) tree(s, x, z, 2.8 + random() * 5.1, p.wood, random)
    else s.stone(x, random() * .55, z, 1 + random() * 3.5, 1 + random() * 4, 2.2, choose(stones, random), random() * 6)
  }
  for (const m of map.landmarks) {
    if (m.kind === 'gate' && m.z > 12 && !['return', 'hunt'].includes(m.id)) {
      arch(s, m.x, m.z + 1.8, m.id === 'archive' ? 1.45 : 1.22, stones, p.trim)
      for (const sign of [-1, 1]) brazier(s, flames, m.x + sign * 3.65, m.z - .2, crypt || m.id === 'archive', 1.1)
    }
    if (m.id === 'ashway' || m.id === 'hearth') {
      const tx = m.x - 4.6
      arch(s, tx, m.z + 2.9, 1.03, stones, p.trim, march)
      for (const sign of [-1, 1]) brazier(s, flames, m.x + sign * 2.9, m.z + 1.75, m.id === 'ashway', .86)
    }
  }
  if (map.zone === 'refuge') {
    for (const [x, z, scale] of [[-8, 10, 1], [8, 11, 1], [10, 20, .85], [-10, 19, 1.2], [-6, 26, .75]]) {
      s.box(x, 1.15 * scale, z, 4.5 * scale, 2.3 * scale, 3.5 * scale, choose(stones, random))
      for (const sign of [-1, 1]) {
        const roof = s.box(x + sign * 1.16 * scale, 2.83 * scale, z, 2.83 * scale, .16, 4.15 * scale, '#35313a')
        roof.rotation.z = -sign * .52
      }
      s.box(x + 1.4 * scale, 3.2 * scale, z + .7, .65 * scale, 1.5 * scale, .68 * scale, stones[2])
      s.box(x - .83, 1.52 * scale, z - 1.78 * scale, .74 * scale, .67 * scale, .06, '#ffab5d', 0, .75)
      s.box(x - .83, 1.52 * scale, z - 1.83 * scale, .1, .67 * scale, .07, p.wood)
      s.box(x - .83, 1.52 * scale, z - 1.83 * scale, .74 * scale, .1, .07, p.wood)
      for (let j = 0; j < 3; j++) s.box(x + (j - 1) * .74, .32, z - 2.63, .63, .61, .66, '#5b463a', random())
    }
    for (const sign of [-1, 1]) for (const z of [5, 15, 21]) brazier(s, flames, sign * (5.1 + random()), z, false, .84)
  }
  if (march) {
    for (const [x, z, sc] of [[-7, 13, 1.05], [8, 18, .8], [2, 28, .95], [-6, 46, 1.2], [9, 58, 1.12]]) {
      arch(s, x, z, sc, stones, p.trim, true)
      for (let j = 0; j < 7; j++) {
        const h = .6 + random() * 1.48
        s.box(x - 4 + j * 1.14, h * .32, z + 2.3, 1.04, h, 1.08, choose(stones, random), random() - .5)
      }
    }
    for (const [x, z] of [[-4.4, 9], [4, 11], [-7, 20], [7, 28], [-6, 55], [5, 59]]) brazier(s, flames, x, z, false, .77 + random() * .23)
    for (let i = 0; i < 17; i++) {
      const x = (random() - .5) * 27, z = 45 + random() * 29
      if (roadDistance(point(x, z), map.road) < 5.8) continue
      s.stone(x, .9, z, .19 + random() * .4, 1.3 + random() * 1.85, .23, '#4d5b67', i, .1)
    }
  }
  if (map.zone === 'archive') {
    for (let z = 7; z < map.end; z += 6.4) for (const sign of [-1, 1]) {
      const x = sign * (8.5 + Math.sin(z * .14) * 2)
      ruin(s, x, z, 6 + Math.floor(random() * 4), stones, random)
      s.box(x + sign * .7, .5, z + 2.6, 1.3, 1.02, 3.5, stones[1], .02)
      if (z % 3 < 1.6) brazier(s, flames, x - sign * 1.3, z, true, .9)
      for (let i = 0; i < 8; i++) s.box(x + sign * 1.1, 1.28 + i * .24, z + 2.62, .6, .12, 2.6, choose(stones, random))
    }
    arch(s, 0, 15, 1.32, stones, p.trim, true)
    arch(s, -7, 33, 1.36, stones, p.trim)
    arch(s, 7, 47, 1.22, stones, p.trim, true)
  }
  if (map.zone === 'sanctum') {
    for (const diameter of [8.8, 15.6, 21.8, 23.6]) s.ring(0, .05, 21, diameter, .075, diameter === 21.8 ? '#62a79e' : '#a2805d', .34, 96)
    for (let i = 0; i < 48; i++) {
      const a = i * Math.PI / 24
      const x = Math.sin(a) * 10.93, z = 21 + Math.cos(a) * 10.93
      s.box(x, .07, z, .09, .055, i % 4 === 0 ? .94 : .42, i % 4 === 0 ? '#c4a473' : '#69a19e', a, .55)
      if (i % 6 === 0) {
        const xx = Math.sin(a) * 13.7, zz = 21 + Math.cos(a) * 13.7
        ruin(s, xx, zz, 9, stones, random)
        brazier(s, flames, Math.sin(a) * 12.45, 21 + Math.cos(a) * 12.45, true, 1.17)
      }
    }
    for (const sign of [-1, 1]) for (const z of [6, 11, 32]) brazier(s, flames, sign * 4.3, z, true, .91)
    for (const sign of [-1, 1]) {
      s.stone(sign * 7, 4.65, 33.9, .46, 4.26, .58, '#47656a', .75, .18)
      s.stone(sign * 7, 5.7, 34, .2, 2.7, .2, '#91dfcc', .9, .6)
    }
  }
  const byMaterial = new Map<string, Mesh[]>()
  for (const mesh of meshList) {
    const name = mesh.material!.name
    const batch = byMaterial.get(name) ?? []
    batch.push(mesh)
    byMaterial.set(name, batch)
  }
  const batches = [...byMaterial.values()].map(batch => Mesh.MergeMeshes(batch, true, true)).filter((mesh): mesh is Mesh => !!mesh)
  for (const mesh of batches) mesh.isPickable = false
  return { flames, batches, terrain: g.mesh, dispose: () => { batches.forEach(m => m.dispose()); g.mesh.dispose(); g.material.dispose(); g.texture.dispose() } }
}

