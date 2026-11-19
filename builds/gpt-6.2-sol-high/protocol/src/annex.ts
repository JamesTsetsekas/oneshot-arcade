import { Color3, Color4 } from '@babylonjs/core/Maths/math.color'
import { Scene } from '@babylonjs/core/scene'
import { DynamicTexture } from '@babylonjs/core/Materials/Textures/dynamicTexture'
import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial'
import { Mesh } from '@babylonjs/core/Meshes/mesh'
import { TransformNode } from '@babylonjs/core/Meshes/transformNode'
import { CreateBox } from '@babylonjs/core/Meshes/Builders/boxBuilder'
import { CreateCylinder } from '@babylonjs/core/Meshes/Builders/cylinderBuilder'
import { CreatePlane } from '@babylonjs/core/Meshes/Builders/planeBuilder'
import { CreateTorus } from '@babylonjs/core/Meshes/Builders/torusBuilder'
import { BLOCKS, SITES, type Block } from './map.ts'

export const color = (hex: string) => Color3.FromHexString(hex)
export function material(scene: Scene, name: string, hex: string, glow = 0, spec = .09) {
  const mat = new StandardMaterial(name, scene)
  mat.diffuseColor = color(hex)
  mat.emissiveColor = mat.diffuseColor.scale(glow)
  mat.specularColor = new Color3(spec, spec, spec)
  return mat
}
type Mat = StandardMaterial
export function box(scene: Scene, name: string, mat: Mat, x: number, y: number, z: number, w: number, h: number, d: number, parent?: TransformNode) {
  const mesh = CreateBox(name, { width: w, height: h, depth: d }, scene)
  mesh.position.set(x, y, z)
  mesh.material = mat
  mesh.isPickable = false
  if (parent) mesh.parent = parent
  return mesh
}
export function cylinder(scene: Scene, name: string, mat: Mat, x: number, y: number, z: number, diameter: number, height: number, parent?: TransformNode, top = diameter, tessellation = 12) {
  const mesh = CreateCylinder(name, { diameterTop: top, diameterBottom: diameter, height, tessellation }, scene)
  mesh.position.set(x, y, z)
  mesh.material = mat
  mesh.isPickable = false
  if (parent) mesh.parent = parent
  return mesh
}

export function makeAnnex(scene: Scene) {
  const concrete = material(scene, 'Limestone', '#b8c0b7')
  const pale = material(scene, 'Light aggregate', '#d6dad0')
  const ground = material(scene, 'Basalt paving', '#596a67')
  const stone = material(scene, 'Interior terrazzo', '#788481')
  const panel = material(scene, 'Acoustic graphite', '#263937')
  const dark = material(scene, 'Carbon steel', '#172525')
  const rib = material(scene, 'Bead blasted aluminum', '#7d918e')
  const seam = material(scene, 'Construction joints', '#5d6d68')
  const stripe = material(scene, 'Painted route stripe', '#c39a5a', .15)
  const brass = material(scene, 'Hazard paint', '#bd8041', .07)
  const sage = material(scene, 'Hydroponic panels', '#4a6755')
  const foliage = ['#587a4a', '#71894a', '#304e3b', '#8a9d54'].map((hex, i) => material(scene, 'Cultivar ' + i, hex))
  const glass = material(scene, 'Polarized panels', '#315958', .14, .22)
  const lime = material(scene, 'Turbine I/O', '#c6ef83', .68)
  const pink = material(scene, 'Hydroponic I/O', '#e787c2', .62)
  const wire = material(scene, 'Cable conduits', '#a15585', .18)
  const cream = material(scene, 'Ceiling luminaires', '#fff3c5', .85)
  const shadow = material(scene, 'Ambient occlusion', '#263633')
  shadow.alpha = .36
  shadow.disableDepthWrite = true
  const byMat = new Map<Mat, Mesh[]>()
  const build = (mat: Mat, x: number, y: number, z: number, w: number, h: number, d: number) => {
    const mesh = box(scene, 'Annex structure', mat, x, y, z, w, h, d)
    if (mat !== shadow) {
      const group = byMat.get(mat) ?? []
      group.push(mesh)
      byMat.set(mat, group)
    }
    return mesh
  }
  function ring(mat: Mat, x: number, y: number, z: number, diameter: number, thickness: number) {
    const ring = CreateTorus('Magnetic collar', { diameter, thickness, tessellation: 32 }, scene)
    ring.position.set(x, y, z)
    ring.material = mat
    ring.isPickable = false
    return ring
  }
  function sign(text: string, sub: string, ink: string, x: number, y: number, z: number, width: number, height: number, flip = false) {
    const texture = new DynamicTexture('Sign ' + text, { width: 1024, height: 256 }, scene, true)
    const ctx = texture.getContext()
    ctx.fillStyle = '#182928'
    ctx.fillRect(0, 0, 1024, 256)
    ctx.fillStyle = ink
    ctx.fillRect(0, 0, 12, 256)
    ctx.fillRect(58, 193, 910, 2)
    ctx.font = 'bold 105px Arial'
    ctx.fillText(text, 55, 155, 914)
    ctx.font = 'bold 27px monospace'
    ctx.fillText(sub, 59, 235, 906)
    texture.update()
    const mat = material(scene, 'Wayfinding ' + text, '#ffffff')
    mat.diffuseTexture = texture
    mat.emissiveTexture = texture
    mat.emissiveColor = new Color3(.42, .42, .42)
    const plate = CreatePlane(text, { width, height }, scene)
    plate.position.set(x, y, z)
    plate.rotation.y = flip ? Math.PI : 0
    plate.material = mat
    plate.isPickable = false
  }

  build(ground, 0, -.19, 0, 75, .38, 93)
  build(stone, -20, .004, 4, 21.5, .008, 39)
  build(stone, 20, .004, 5, 21.5, .008, 38)
  build(stone, 0, .005, 4, 16.8, .01, 32)
  for (let x = -30; x <= 30; x += 4) build(seam, x, .013, 0, .035, .006, 79)
  for (let z = -38; z <= 38; z += 4) build(seam, 0, .013, z, 63, .006, .035)
  for (const x of [-21.7, -18.3, -1.1, 1.1, 18.3, 21.7]) {
    for (const [z, len] of [[-33, 10], [-25, 4], [-14, 11], [0, 11], [21, 7], [31, 11]]) {
      build(stripe, x, .019, z, .062, .008, len)
    }
  }
  for (const site of SITES) {
    const mat = site.id === 'A' ? lime : pink
    for (let i = 0; i < 40; i++) {
      if (i % 5 === 4) continue
      const theta = i / 40 * Math.PI * 2
      const dash = build(mat, site.x + Math.sin(theta) * site.radius, .025, site.z + Math.cos(theta) * site.radius, .76, .008, .082)
      dash.rotation.y = theta
    }
  }

  const styles: Record<string, Mat> = { mineral: concrete, acoustic: panel, soffit: panel, cargo: rib, planter: sage, glass, lab: pale, turbine: dark }
  for (const b of BLOCKS) {
    const bottom = b.y - b.h / 2
    const top = b.y + b.h / 2
    const exterior = b.w > 30 || b.d > 30
    build(styles[b.style], b.x, b.y, b.z, b.w, b.h, b.d)
    if (bottom === 0) {
      build(shadow, b.x + .14, .023, b.z + .10, b.w + .36, .006, b.d + .36)
      build(panel, b.x, .20, b.z, b.w + .024, .39, b.d + .024)
    }
    if (b.style === 'mineral' || b.style === 'acoustic') {
      build(b.style === 'mineral' ? pale : rib, b.x, top - .10, b.z, b.w + .08, .20, b.d + .08)
      if (b.style === 'mineral') build(seam, b.x, 2.60, b.z, b.w + .02, .039, b.d + .02)
      detailLongWall(b, exterior)
    }
    if (b.style === 'soffit') {
      build(dark, b.x, bottom + .025, b.z, b.w + .08, .12, b.d + .06)
      const alongX = b.w > b.d
      build(cream, b.x, bottom - .043, b.z, alongX ? b.w * .8 : .1, .026, alongX ? .1 : b.d * .83)
      build(wire, b.x, b.y + .46, b.z, b.w + .03, .085, b.d + .03)
    }
    if (['cargo', 'lab', 'planter', 'glass'].includes(b.style)) {
      build(dark, b.x, top - .09, b.z, b.w + .08, .18, b.d + .08)
      const count = Math.ceil(b.w / .92)
      for (let i = 0; i < count; i++) {
        const x = b.x - b.w / 2 + (i + .5) * b.w / count
        build(b.style === 'cargo' ? panel : rib, x, b.y, b.z, .07, b.h * .91, b.d + .04)
      }
    }
    if (b.style === 'cargo') {
      for (const i of [-1, 1]) build(brass, b.x, top - .32, b.z + i * (b.d / 2 + .02), b.w - .32, .095, .025)
    }
    if (b.style === 'lab') {
      build(pink, b.x - .303, top - .35, b.z - b.d / 2 - .016, b.w * .54, .054, .016)
      build(panel, b.x, top - .46, b.z + b.d / 2 + .017, b.w * .68, .21, .04)
    }
    if (b.style === 'glass') {
      for (let i = -5; i <= 5; i += 2) {
        build(rib, b.x, b.y, b.z + i, b.w + .055, b.h, .065)
        build(pink, b.x - b.w / 2 - .02, 2.8, b.z + i, .02, .038, .82)
      }
    }
    if (b.style === 'planter') {
      for (let i = 0; i < 19; i++) {
        const x = b.x + Math.sin(i * 12.7) * b.w * .43
        const z = b.z + Math.cos(i * 7.12) * b.d * .43
        const plant = build(foliage[i % 4], x, top + .12, z, .20 + (i % 3) * .08, .39 + (i % 4) * .08, .11)
        plant.rotation.set(Math.sin(i * 5) * .55, i * 2, Math.cos(i * 5) * .68)
      }
    }
  }

  function detailLongWall(b: Block, exterior: boolean) {
    const alongX = b.w > b.d
    const span = alongX ? b.w : b.d
    const count = Math.floor(span / (exterior ? 5 : 1.8))
    for (let i = 0; i < count; i++) {
      const at = (i + .5) / count * span - span / 2
      const x = b.x + (alongX ? at : 0)
      const z = b.z + (alongX ? 0 : at)
      build(seam, x, b.y + .04, z, alongX ? .034 : b.w + .026, b.h - .50, alongX ? b.d + .026 : .034)
      if (i % (exterior ? 2 : 3) === 0) {
        build(panel, x, b.h - .53, z, alongX ? 1.38 : b.w + .06, .19, alongX ? b.d + .06 : 1.38)
        build(cream, x, b.h - .52, z, alongX ? 1.19 : b.w + .088, .049, alongX ? b.d + .088 : 1.19)
      }
    }
  }

  const turbineX = -19
  const turbineZ = 11
  for (const [y, dia, h, mat] of [[.16, 3.7, .32, panel], [1.55, 3.33, 2.7, rib], [3.05, 3.48, .33, dark], [4.25, 2.62, 2.05, panel], [5.52, 2.84, .5, rib], [6.02, 1.86, .52, dark]] as const) {
    cylinder(scene, 'Turbine stack', mat, turbineX, y, turbineZ, dia, h, undefined, dia, 12)
  }
  for (const y of [.45, 2.83, 3.42, 4.65, 5.37]) ring(y === 4.65 ? wire : lime, turbineX, y, turbineZ, y > 3.5 ? 2.64 : 3.35, .075)
  for (let i = 0; i < 12; i++) {
    const a = i / 12 * Math.PI * 2
    const rail = build(dark, turbineX + Math.sin(a) * 1.61, 1.72, turbineZ + Math.cos(a) * 1.61, .17, 2.3, .25)
    rail.rotation.y = a
    const glow = build(lime, turbineX + Math.sin(a) * 1.76, 1.81, turbineZ + Math.cos(a) * 1.76, .037, 1.55, .03)
    glow.rotation.y = a
  }
  for (const side of [-1, 1]) {
    for (const z of [-16, -1, 12, 24]) {
      build(panel, side * 26, 7.3, z, 11.6, .35, .48)
      build(concrete, side * 26, 7.52, z, 11.6, .16, .43)
      for (let i = 0; i < 3; i++) build(cream, side * (23 + 2.3 * i), 7.11, z, 1.5, .04, .12)
    }
    build(wire, side * 30.9, 4.7, 0, .13, .11, 75)
    build(panel, side * 31.2, 6.2, 0, .72, .35, 78)
    for (let i = 0; i < 8; i++) {
      const z = -44 + i * 12.7
      const x = side * (39 + (i % 2) * 4)
      const height = 8 + ((i * 7 + 2) % 5) * 2.15
      build(i % 2 ? concrete : seam, x, height / 2, z, 6 + i % 3, height, 7.8)
      build(panel, x, height + .14, z, 6.2 + i % 3, .29, 8)
      for (const h of [height - 1.2, height - 2.1, height - 3]) build(rib, x, h, z, 6.1 + i % 3, .13, 7.9)
    }
  }
  for (let i = 0; i < 8; i++) {
    const x = -37 + i * 10.5
    const h = 9 + i % 4 * 2.6
    build(seam, x, h / 2, 46 + i % 2 * 6, 8, h, 8)
    build(panel, x, h + .14, 46 + i % 2 * 6, 8.2, .3, 8.4)
  }
  // The ducts and suspended bridge terminate above the playable height.
  build(panel, 0, 7.1, -5, 23, .86, 4.1)
  build(glass, 0, 8.14, -5, 23, 1.25, 3.65)
  build(pale, 0, 8.94, -5, 23.6, .27, 4.2)
  for (let x = -11; x <= 11; x++) build(rib, x, 8.15, -5, .045, 1.39, 3.69)
  for (const x of [-14, 14]) sign(x === 0 ? 'CALIBRATION' : x < 0 ? '←  TURBINE' : 'HYDROPONICS  →',
    'APERTURE ANNEX  /  RESTRICTED RESEARCH', x < 0 ? '#c8ef90' : x > 0 ? '#f0a5d5' : '#d5e2d9', x, 3.22, -23 - (x === 0 ? 0 : 1.025), x === 0 ? 4.7 : 4.2, 1.05)
  sign('CENTRAL ACCESS', 'APERTURE ANNEX  /  FREIGHT DIVISION', '#c5d9d0', 0, 4.42, -24.11, 5.2, 1.30)
  sign('01  TURBINE', 'VAULT A  /  MAGNETIC RESEARCH', '#d1f7a5', -20, 4.47, 23.89, 5.8, 1.45)
  sign('02  HYDROPONICS', 'VAULT B  /  BIOSYSTEMS RESEARCH', '#f0a5d5', 20, 4.47, 23.89, 5.8, 1.45)
  sign('SECURITY ATRIUM', 'WELCOME TO APERTURE ANNEX', '#bde7df', 0, 4.48, 26.12, 5.6, 1.40, true)
  sign('INTAKE / A', 'AUTHORIZED STAFF ONLY', '#d1f7a5', -26, 2.02, -9.023, 5.3, 1.32)
  sign('CALIBRATION', 'ANNEX CROSSING  /  C-03', '#bde7df', 0, 2.48, -7.023, 6.2, 1.48)
  sign('AXIAL SYSTEMS', 'A-11  /  DATA TURBINE', '#d1f7a5', -25, 2.06, -.123, 3.4, .85)

  for (const [mat, group] of byMat) {
    const merged = Mesh.MergeMeshes(group, true, true)
    if (merged) { merged.material = mat; merged.isPickable = false; merged.freezeWorldMatrix() }
  }
  scene.clearColor = new Color4(.66, .77, .76, 1)
  scene.fogMode = Scene.FOGMODE_EXP2
  scene.fogDensity = .008
  scene.fogColor = color('#a0b8b6')
}

