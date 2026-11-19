import { Color3 } from '@babylonjs/core/Maths/math.color.js'
import { Vector3 } from '@babylonjs/core/Maths/math.vector.js'
import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial.js'
import { TransformNode } from '@babylonjs/core/Meshes/transformNode.js'
import { MeshBuilder } from './mesh-kit.ts'
import type { Mesh, Scene } from '@babylonjs/core'
import { enemies } from './content.ts'
import type { Calling } from './content.ts'
import { Materials, Shapes } from './scenery.ts'
import type { EnemyKind, Landmark } from './world.ts'

export type Body = {
  root: TransformNode; torso: TransformNode; legs: [TransformNode, TransformNode]
  arms: [TransformNode, TransformNode]; mantle?: Mesh; orbit?: Mesh[]; size: number
}
const joint = (s: Scene, p: TransformNode, x: number, y: number, z: number) => {
  const node = new TransformNode('joint', s)
  node.parent = p
  node.position.set(x, y, z)
  return node
}
export function makeBody(scene: Scene, mat: Materials, kind: EnemyKind | Calling | 'keeper' | 'smith', visage = 0, elite = false): Body {
  const root = new TransformNode(kind, scene)
  const torso = joint(scene, root, 0, 0, 0)
  const limbs = [joint(scene, torso, -.43, .98, 0), joint(scene, torso, .43, .98, 0)] as Body['arms']
  const legs = [joint(scene, torso, -.19, .55, 0), joint(scene, torso, .19, .55, 0)] as Body['legs']
  const s = new Shapes(scene, mat, torso)
  const spec = kind in enemies ? enemies[kind as EnemyKind] : null
  const tone = spec?.color ?? (kind === 'veil' ? '#9ddac6' : '#e8a36a')
  const size = spec?.size ?? 1.18
  root.scaling.setAll(size * (elite ? 1.14 : 1))
  const model: Body = { root, torso, legs, arms: limbs, size }
  if (kind === 'engine' || kind === 'conduit') {
    const frame = '#716d72', trim = '#ad8552', membrane = '#26393d'
    const sigil = kind === 'engine' ? '#76e8d3' : '#c29ce6'
    s.column(0, .15, 0, .25, .94, 1.28, frame, 8)
    s.column(0, .34, 0, .18, .63, .99, trim, 8)
    s.column(0, .59, 0, .48, .36, .63, membrane, 6)
    s.stone(0, 1.04, 0, .47, .73, .45, frame, .4)
    s.stone(0, 1.33, .24, .23, .55, .2, sigil, .4, .95)
    s.stone(0, 1.81, 0, .24, .47, .23, sigil, .3, .94)
    for (const dx of [-1, 1]) {
      s.beam(new Vector3(dx * .43, .28, 0), new Vector3(dx * .78, 1.26, 0), .18, frame, .65)
      s.beam(new Vector3(dx * .78, 1.24, 0), new Vector3(dx * .43, 1.88, 0), .14, trim, .2)
      s.stone(dx * .8, 1.2, 0, .14, .28, .15, sigil, .25, .64)
      if (kind === 'engine') {
        s.stone(dx * 1.03, .95, -.26, .24, .56, .18, frame, -.35 * dx)
        s.stone(dx * 1.24, 1.43, -.35, .19, .51, .18, '#708d91', .35 * dx)
        s.stone(dx * 1.15, 1.73, -.46, .08, .45, .12, sigil, .35 * dx, .6)
      }
    }
    model.orbit = [s.ring(0, 1.34, -.11, 1.72, .064, trim, .18, 42), s.ring(0, 1.34, -.16, 2.14, .038, sigil, .52, 48)]
    for (const o of model.orbit) o.rotation.x = Math.PI / 2
    if (kind === 'engine') for (let i = 0; i < 8; i++) {
      const a = i * Math.PI / 4
      s.stone(Math.sin(a) * .91, 1.34 + Math.cos(a) * .91, -.16, .09, .1, .08, trim).rotation.z = -a
    }
    return model
  }
  if (['crawler', 'hound', 'mite', 'quill'].includes(kind)) {
    const shell = kind === 'mite' ? '#573b36' : kind === 'quill' ? '#333c4e' : '#4d4350'
    if (kind === 'quill') {
      for (let i = 0; i < 9; i++) {
        const a = i * 2.4
        const quill = s.stone(Math.sin(a) * .45, .4 + (i % 3) * .21, Math.cos(a) * .45, .11, .34, .12, i % 3 ? '#697e8b' : tone, a, .22)
        quill.rotation.z = a
      }
    } else {
      s.stone(0, .42, -.15, .46, .36, kind === 'hound' ? .84 : .65, shell)
      s.stone(0, .55, -.18, .34, .31, .4, tone, .2, kind === 'mite' ? .94 : .18)
      s.stone(0, .48, .4, .31, .25, .31, '#51434b')
      for (const sign of [-1, 1]) {
        s.stone(sign * .16, .53, .6, .061, .047, .055, tone, 0, .94)
        s.stone(sign * .18, .66, .34, .065, .2, .076, '#b39478').rotation.z = -sign * .5
      }
      for (let i = 0; i < 4; i++) {
        const limb = [...legs, ...limbs][i]
        limb.position.set((i % 2 ? 1 : -1) * .30, .35, i < 2 ? -.44 : .31)
        const leg = new Shapes(scene, mat, limb)
        leg.beam(Vector3.Zero(), new Vector3((i % 2 ? 1 : -1) * .24, -.11, -.12), .12, shell)
        leg.beam(new Vector3((i % 2 ? 1 : -1) * .24, -.11, -.12), new Vector3((i % 2 ? 1 : -1) * .31, -.32, .04), .095, tone, .35, .08)
      }
    }
    return model
  }
  const hero = kind === 'veil' || kind === 'cinder'
  const ranged = kind === 'veil' || kind === 'archer'
  const knight = kind === 'cinder' || kind === 'warden' || kind === 'husk' || kind === 'toll'
  const cloth = kind === 'cinder' ? '#703f41' : kind === 'veil' ? '#33615c' : kind === 'scribe' ? '#584b72' : '#403440'
  const iron = kind === 'cinder' ? '#8c9094' : kind === 'veil' ? '#656f63' : '#64616b'
  const trim = kind === 'cinder' ? '#d5a776' : ranged ? '#ac9569' : '#877159'
  const dark = '#34323b'
  const skin = hero ? ['#c8aa94', '#a6785d', '#795346'][visage % 3] : '#75666a'
  s.column(0, .69, 0, .45, .7, .42, cloth, 6)
  s.box(0, .78, .015, .69, .105, .45, dark)
  s.box(0, .78, .253, .22, .13, .06, trim)
  s.stone(0, 1.03, .025, .53, .48, .32, knight ? iron : cloth, .12)
  s.stone(0, 1.05, .259, .22, .34, .1, trim, 0, .08)
  s.stone(0, 1.05, .331, .082, .16, .06, tone, 0, .65)
  s.stone(0, 1.52, 0, .30, .34, .28, knight ? iron : cloth)
  s.stone(0, 1.46, .20, .205, .21, .11, knight && !hero ? dark : skin)
  if (knight) {
    s.box(0, 1.56, .21, .35, .095, .14, trim)
    if (kind === 'toll') for (const sign of [-1, 1]) {
      const horn = s.stone(sign * .22, 1.73, .01, .11, .4, .12, '#b69160', 0, .1)
      horn.rotation.z = -sign * .39
    }
    s.stone(0, 1.79, 0, .094, .25, .11, tone, 0, .54)
  } else {
    s.stone(0, 1.73, -.05, .2, .23, .2, cloth)
  }
  for (const x of [-.09, .09]) s.box(x, 1.53, .30, .071, .047, .04, tone, 0, .9)
  const mantle = s.box(0, .75, -.23, .69, .94, .065, cloth)
  mantle.rotation.x = -.22
  model.mantle = mantle
  for (let i = 0; i < 2; i++) {
    const arm = new Shapes(scene, mat, limbs[i])
    arm.stone(0, .13, 0, knight ? .26 : .19, .22, .22, iron)
    if (knight) arm.stone(i ? .1 : -.1, .26, 0, .11, .16, .16, trim)
    arm.column(0, -.13, .005, .36, .155, .192, iron, 6)
    arm.stone(0, -.36, .043, .112, .15, .116, trim)
    const leg = new Shapes(scene, mat, legs[i])
    leg.column(0, -.19, 0, .41, .2, .18, dark, 6)
    leg.stone(0, -.18, .085, .132, .21, .072, iron)
    leg.box(0, -.46, .087, .22, .17, .34, '#635450')
  }
  const weapon = new Shapes(scene, mat, limbs[1])
  if (ranged) {
    const bow = [new Vector3(0, .13, .1), new Vector3(0, -.06, .35), new Vector3(0, -.41, .44), new Vector3(0, -.77, .34), new Vector3(0, -1, .095)]
    bow.slice(1).forEach((p, i) => weapon.beam(bow[i], p, .064, trim, .82))
    weapon.beam(bow[0], bow[4], .013, '#c2c0a9', 1, .3)
    limbs[1].rotation.x = -1
  } else if (knight) {
    weapon.box(.08, -.38, .44, .085, .092, .91, '#59403b')
    weapon.stone(.08, -.38, .89, .205, .19, .268, trim, .25, .1)
    weapon.stone(.08, -.38, .98, .15, .132, .19, tone, .25, .55)
    if (kind !== 'husk') {
      const shield = new Shapes(scene, mat, limbs[0])
      shield.stone(-.11, -.16, .29, .26, .39, .095, trim)
      shield.stone(-.11, -.14, .36, .20, .31, .063, iron)
      shield.stone(-.11, -.14, .422, .068, .16, .05, tone, 0, .72)
    }
  } else {
    weapon.beam(new Vector3(0, -1.02, .32), new Vector3(0, .67, .31), .072, trim)
    weapon.stone(0, .74, .31, .12, .21, .12, tone, 0, .83)
  }
  if (elite) s.ring(0, .06, 0, 1.75, .048, '#dbb073', .58, 20)
  return model
}

export function shadow(scene: Scene, mat: Materials, root: TransformNode, size: number) {
  const mesh = MeshBuilder.CreateDisc('contact shadow', { radius: size, tessellation: 18 }, scene)
  mesh.rotation.x = Math.PI / 2
  mesh.position.y = .022
  mesh.parent = root
  mesh.material = mat.get('#14131b', .08, .42)
  mesh.scaling.y = .77
  mesh.isPickable = false
  return mesh
}

export function makeLandmark(scene: Scene, mat: Materials, m: Landmark) {
  if (m.kind === 'person') {
    const body = makeBody(scene, mat, m.id === 'keeper' ? 'keeper' : 'smith')
    body.root.position.set(m.x, 0, m.z)
    body.root.rotation.y = 2.8
    if (m.id === 'rescue') {
      const s = new Shapes(scene, mat, body.root)
      s.ring(0, .04, 0, 2.2, .072, '#b393d9', .55, 30)
      for (let i = 0; i < 8; i++) {
        const a = i * Math.PI / 4
        s.column(Math.sin(a) * 1.05, 1.11, Math.cos(a) * 1.05, 2.2, .11, .15, '#9881b9', 5, .34)
      }
      s.ring(0, 2.16, 0, 2.14, .073, '#b393d9', .55, 30)
    }
    return body.root
  }
  const root = new TransformNode(m.id, scene)
  root.position.set(m.x, 0, m.z)
  const s = new Shapes(scene, mat, root)
  if (m.kind === 'waypoint') {
    s.column(0, .12, 0, .24, 2.53, 2.83, '#514d58', 8)
    s.column(0, .31, 0, .19, 1.96, 2.37, '#817066', 8)
    s.ring(0, .43, 0, 1.76, .07, '#72cdba', .66, 36)
    s.stone(0, 1.05, 0, .39, .85, .4, '#5f9e97', .25, .35)
    s.stone(0, 1.18, .14, .18, .68, .17, '#a2efe0', .3, .85)
    for (let i = 0; i < 6; i++) {
      const a = i * Math.PI / 3
      s.stone(Math.sin(a) * 1.0, .54, Math.cos(a) * 1.0, .15, .29, .15, '#90e4d1', a, .72)
    }
  } else if (m.kind === 'gate') {
    const color = m.id === 'hunt' || m.id === 'return' ? '#ab8cd9' : '#a7d5ca'
    s.ring(0, .055, 0, 2.37, .048, color, .73, 36)
    s.ring(0, .047, 0, 1.65, .033, color, .49, 24)
    for (let i = 0; i < 4; i++) s.stone((i % 2 ? 1 : -1) * .62, .06, (i < 2 ? 1 : -1) * .62, .14, .09, .14, color, .78, .65)
    if (m.id === 'hunt' || m.id === 'return') {
      s.ring(0, 1.27, .14, 2.37, .083, color, .82, 42).rotation.x = Math.PI / 2
      s.ring(0, 1.27, .17, 2.12, .042, color, .56, 40).rotation.x = 1.39
    }
  } else if (m.kind === 'cache') {
    s.box(0, .29, 0, 1.36, .56, .79, '#615044')
    s.box(0, .63, 0, 1.41, .21, .83, '#886747')
    for (const x of [-.43, .43]) s.box(x, .4, 0, .105, .72, .85, '#b18b61')
    s.box(0, .52, -.45, .2, .2, .08, '#e6ae66', 0, .55)
  } else {
    s.column(0, .28, 0, .56, .49, .74, '#67636d', 8)
    s.beam(new Vector3(0, .46, 0), new Vector3(.35, 1.36, 0), .11, '#ad8760')
    s.stone(.35, 1.37, 0, .16, .17, .16, '#f2ca83', 0, .59)
  }
  return root
}
export function softLight(scene: Scene, name: string, hex: string, alpha: number) {
  const m = new StandardMaterial(name, scene)
  const c = Color3.FromHexString(hex)
  m.disableLighting = true
  m.diffuseColor = c
  m.emissiveColor = c
  m.specularColor = Color3.Black()
  m.alpha = alpha
  m.backFaceCulling = false
  return m
}

