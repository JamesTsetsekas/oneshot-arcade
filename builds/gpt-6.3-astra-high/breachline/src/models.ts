import { Geo, v, V, material, Scene, metal, dark, orange, white, cyan, rgb } from './geo'
import { TransformNode } from '@babylonjs/core/Meshes/transformNode'
import { Unit } from './sim'
import { clamp, mix } from './data'
const rubber = '151d26',
  steel = '445363',
  grip = '29323b',
  cloth = '465768',
  pad = '151d24',
  bone = 'c4bca2'
export function viewmodel(scene: Scene, id: number, mod: number) {
  const g = new Geo(),
    mag = new Geo(),
    left = new Geo(),
    flash = new Geo()
  const pistol = id >= 6,
    len = [0.48, 0.35, 0.56, 0.51, 0.57, 0.65, 0.18, 0.21, 0.16][id],
    shell = ['56697a', 'aea58e', '798582', 'c0542f', '797764', 'bbc4c6', '586878', 'a8adb3', '426169'][
      id
    ]
  const top = pistol ? 0.035 : 0.055,
    optic = !pistol && (mod === 1 || id === 5 || id === 2)
  const b = (x: number, y: number, z: number, w: number, h: number, d: number, c: string) =>
    g.box(x, y, z, w, h, d, c)
  // Layered top housing
  b(0, 0, pistol ? 0.048 : 0.096, 0.091, top * 2, pistol ? 0.23 : 0.38, shell)
  b(0, -0.043, 0.09, 0.096, 0.045, pistol ? 0.19 : 0.35, rubber)
  b(0, 0, pistol ? -0.065 : -0.095, 0.079, top * 1.76, 0.013, grip)
  b(0, 0.003, pistol ? -0.074 : -0.107, 0.053, 0.035, 0.012, steel)
  b(0, 0.01, pistol ? -0.081 : -0.116, 0.038, 0.009, 0.01, orange)
  if (!pistol) {
    b(0, -0.024, -0.19, 0.067, 0.074, 0.19, grip)
    b(0, 0.014, -0.163, 0.078, 0.036, 0.132, steel)
    for (let i = 0; i < 6; i++) b(0, 0.034, -0.211 + i * 0.019, 0.073, 0.006, 0.009, rubber)
    b(0, 0.056, 0.124, 0.061, 0.015, 0.429, rubber)
    for (let i = 0; i < 24; i++) b(0, 0.065, -0.082 + i * 0.0179, 0.058, 0.009, 0.011, steel)
    b(0, -0.004, (len + 0.21) / 2, 0.088, 0.089, len - 0.21, grip)
    for (let i = 0.255; i < len; i += 0.024) b(0, 0.045, i, 0.063, 0.016, 0.013, metal)
    b(0, 0.007, len - 0.036, 0.093, 0.097, 0.019, orange)
    b(0, 0.058, len - 0.033, 0.018, 0.046, 0.016, rubber)
    b(0, 0.083, len - 0.033, 0.008, 0.009, 0.009, cyan)
    for (const s of [-1, 1]) {
      b(0.048 * s, 0.009, 0.082, 0.009, 0.039, 0.294, grip)
      b(0.054 * s, 0.01, 0.145, 0.007, 0.023, 0.131, rubber)
      b(0.058 * s, 0.017, 0.139, 0.004, 0.006, 0.107, metal)
      b(0.055 * s, 0.012, 0.027, 0.008, 0.03, 0.056, orange)
      for (let i = 0; i < 4; i++) b(0.059 * s, 0.012, 0.008 + i * 0.012, 0.003, 0.024, 0.003, dark)
      for (let i = 0.27; i < len - 0.03; i += 0.032) b(0.046 * s, 0.012, i, 0.006, 0.028, 0.021, rubber)
    }
    if (optic) {
      for (let i = 0; i < 16; i++) {
        const a = (i * Math.PI) / 8,
          x = Math.sin(a) * 0.065,
          y = 0.143 + Math.cos(a) * 0.065
        g.rod(v(x, y, -0.06), v(x, y, 0.125), 0.016, i % 3 ? rubber : steel)
      }
      b(0, 0.08, 0.035, 0.08, 0.04, 0.15, grip)
      b(0, 0.224, 0.055, 0.041, 0.024, 0.05, grip)
    } else {
      b(0, 0.081, 0.017, 0.103, 0.032, 0.113, rubber)
      b(0, 0.089, -0.043, 0.096, 0.022, 0.022, steel)
      b(0, 0.086, -0.056, 0.034, 0.005, 0.006, cyan)
      for (const s of [-1, 1]) {
        b(0.048 * s, 0.124, 0.018, 0.014, 0.073, 0.072, grip)
        g.beam(v(s * 0.048, 0.159, 0.018), v(s * 0.034, 0.177, 0.018), 0.067, grip, 0.015)
        b(0.048 * s, 0.107, -0.021, 0.013, 0.014, 0.009, orange)
        g.rod(v(0.046 * s, 0.119, 0.012), v(0.063 * s, 0.119, 0.012), 0.014, steel)
      }
      b(0, 0.176, 0.018, 0.077, 0.012, 0.068, grip)
      b(0, 0.183, 0.018, 0.073, 0.003, 0.061, metal)
    }
  } else {
    b(0, 0.042, 0.136, 0.011, 0.018, 0.018, orange)
    for (const s of [-1, 1]) b(0.026 * s, 0.042, -0.043, 0.017, 0.018, 0.028, grip)
  }
  for (const s of [-1, 1]) {
    for (let i = 0; i < 6; i++) b(s * 0.047, 0, -0.05 + i * 0.012, 0.006, 0.051, 0.006, metal)
    for (const z of [-0.049, 0.05, 0.156])
      g.rod(v(0.047 * s, -0.039, z), v(0.052 * s, -0.039, z), 0.006, metal, 8)
  }
  for (let i = 0; i < 3; i++)
    g.rod(
      v(0, 0, len + i * 0.043 - 0.014),
      v(0, 0, len + i * 0.043 + 0.03),
      pistol ? 0.018 : i === 1 ? 0.029 : 0.024,
      i === 1 ? steel : rubber,
      12,
    )
  const mz = len + 0.116
  flash.rod(v(0, 0, mz), v(0, 0, mz + 0.28), 0.085, 'fff7c0', 7, 0.004)
  for (let i = 0; i < 7; i++)
    flash.rod(
      v(0, 0, mz),
      v(Math.sin(i * 5) * 0.129, Math.cos(i * 5) * 0.145, mz + 0.13),
      0.035,
      'ffad28',
      4,
      0.001,
    )
  const mx = id === 4 ? 0.14 : 0.069
  mag.box(0, -0.148, 0.167, mx, 0.18, 0.097, grip, 0, -0.19)
  mag.box(0, -0.227, 0.183, mx + 0.014, 0.028, 0.11, steel, 0, -0.19)
  for (const s of [-1, 1])
    for (let i = 0; i < 3; i++)
      mag.box((s * mx) / 2, -0.144, 0.144 + i * 0.024, 0.007, 0.132, 0.012, metal, 0, -0.19)
  // Fabric sleeve, cuff, armored glove, joint pads
  function arm(mesh: Geo, a: V, b: V) {
    const p = (t: number) => V.Lerp(a, b, t)
    mesh.rod(a, p(0.73), 0.111, cloth, 10, 0.078)
    for (let i = 1; i < 6; i++)
      mesh.rod(p(i * 0.105), p(i * 0.105 + 0.04), 0.115 - i * 0.005, '394856', 10, 0.103 - i * 0.005)
    mesh.rod(p(0.59), p(0.72), 0.093, rubber, 10, 0.089)
    mesh.rod(p(0.64), p(0.67), 0.094, orange, 10)
    mesh.rod(p(0.72), b, 0.078, pad, 10, 0.063)
    mesh.rod(p(0.82), p(0.95), 0.079, grip, 8)
  }
  arm(g, v(0.31, -0.42, -0.33), v(0.012, -0.13, 0.012))
  const hand = pistol ? v(-0.047, -0.126, 0.068) : v(-0.048, -0.064, Math.min(0.32, len - 0.065))
  arm(left, v(-0.34, -0.368, -0.09), hand)
  left.box(hand.x - 0.023, hand.y + 0.005, hand.z, 0.058, 0.101, 0.123, grip)
  for (let i = 0; i < 4; i++) {
    const z = hand.z - 0.046 + i * 0.031
    left.rod(v(hand.x - 0.045, hand.y - 0.015, z), v(0.023, hand.y - 0.017, z), 0.021, pad)
    left.box(hand.x - 0.052, hand.y + 0.01, z, 0.027, 0.038, 0.024, steel)
  }
  left.rod(
    v(hand.x - 0.044, hand.y + 0.017, hand.z - 0.055),
    v(hand.x - 0.012, hand.y + 0.077, hand.z + 0.018),
    0.024,
    '222c35',
  )
  const root = new TransformNode('equipment', scene),
    m = material(scene, 'anodized', 0.26)
  const light = material(scene, 'flash')
  light.disableLighting = true
  light.emissiveColor = rgb('ffc462')
  const body = g.mesh(scene, m),
    handMesh = left.mesh(scene, m),
    clip = mag.mesh(scene, m),
    fire = flash.mesh(scene, light)
  for (const model of [body, handMesh, clip, fire]) {
    model.parent = root
    model.renderingGroupId = 1
  }
  clip.setEnabled(!pistol)
  const sight = pistol ? 0.053 : optic ? 0.143 : 0.137
  return {
    root,
    dispose() {
      root.dispose(false, true)
    },
    animate(u: Unit, t: number, motion: number) {
      const aim = u.ads * u.ads * (3 - 2 * u.ads),
        hip = 1 - aim,
        walk = clamp(u.speed / 5) * hip * motion
      const drop = clamp(u.swap * 3) + u.mantle * 1.8 + Math.sin(u.throwing * 6.1)
      const r = u.reload ? 1 - u.reload / u.duration : 0,
        re = Math.sin(r * Math.PI),
        out = Math.sin(clamp((r - 0.15) / 0.61) * Math.PI)
      const inspect = Math.sin((u.inspect * Math.PI) / 2),
        slash = Math.sin(u.melee * Math.PI * 2)
      const x =
        mix(pistol ? 0.136 : 0.179, 0, aim) +
        Math.sin(u.step) * 0.009 * walk -
        0.085 * re -
        0.195 * inspect -
        0.15 * slash
      const y =
        mix(pistol ? -0.16 : -0.211, -sight, aim) +
        Math.cos(u.step * 2) * 0.006 * walk -
        0.18 * drop -
        0.088 * u.sprint +
        0.052 * inspect -
        0.01 * re +
        0.035 * slash
      root.position.set(
        x,
        y + Math.sin(t * 2) * 0.0017 * hip * motion,
        (pistol ? 0.55 : 0.483) - 0.049 * u.kick + 0.22 * slash + 0.06 * aim,
      )
      root.rotation.set(
        -0.058 * hip - u.kick * 0.055 * motion + drop * 0.62 - re * 0.33 + 0.26 * u.sprint,
        -0.173 * hip - 0.72 * u.sprint + re * 0.24 + inspect * 0.97,
        -0.052 * hip - 0.77 * re - 0.35 * u.sprint + 0.51 * inspect - 0.9 * slash,
      )
      clip.position.y = -out * 0.32
      clip.position.x = -out * 0.13
      handMesh.position.set(-0.12 * out, -0.265 * out - 0.21 * re, -0.155 * re)
      fire.setEnabled(u.kick > 0.77)
    },
  }
}

export function soldier(scene: Scene, team: number) {
  const g = new Geo(),
    accent = team ? 'ff4928' : '12edff',
    suit = team ? '564d45' : '3e5362',
    armor = team ? '925538' : '436d83'
  g.rod(v(0, 0.77, 0), v(0, 1.4, 0), 0.206, suit, 8, 0.281)
  g.box(0, 1.182, 0.07, 0.467, 0.44, 0.31, armor)
  g.box(0, 1.2, -0.218, 0.417, 0.53, 0.216, rubber)
  g.box(0, 1.218, -0.29, 0.366, 0.38, 0.127, armor)
  g.box(0, 1.33, -0.36, 0.293, 0.053, 0.026, accent)
  g.box(0, 1.15, -0.365, 0.281, 0.157, 0.032, grip)
  for (let i = 0; i < 3; i++) g.box(0, 1.105 + i * 0.041, -0.388, 0.241, 0.016, 0.03, metal)
  g.box(0, 0.914, -0.055, 0.491, 0.098, 0.391, rubber)
  g.box(0, 0.919, -0.266, 0.148, 0.115, 0.078, steel)
  g.rod(v(-0.19, 1.37, -0.25), v(-0.19, 1.81, -0.25), 0.012, rubber)
  g.rod(v(0, 1.39, 0), v(0, 1.75, 0), 0.152, rubber)
  g.rod(v(0, 1.62, 0.031), v(0, 1.8, 0.031), 0.207, armor, 10, 0.176)
  g.rod(v(0, 1.8, 0.031), v(0, 1.86, 0.031), 0.174, suit, 10, 0.119)
  g.box(0, 1.645, 0.194, 0.29, 0.109, 0.091, rubber)
  g.box(0, 1.656, 0.244, 0.26, 0.049, 0.012, accent)
  g.box(0, 1.717, -0.166, 0.185, 0.043, 0.03, accent)
  for (const s of [-1, 1]) {
    const a = v(0.272 * s, 1.382, 0.01),
      b = v(s * 0.334, 1.077, 0.217),
      c = v(0.083, 1.345, s > 0 ? 0.335 : 0.561)
    g.box(0.187 * s, 1.619, 0.008, 0.069, 0.136, 0.134, grip)
    g.box(0.226 * s, 1.649, 0.008, 0.016, 0.047, 0.097, accent)
    g.box(0.145 * s, 1.688, 0.102, 0.064, 0.094, 0.166, suit)
    g.beam(v(0.207 * s, 1.408, -0.19), v(0.206 * s, 1.015, -0.281), 0.051, rubber)
    g.box(0.15 * s, 1.026, -0.306, 0.111, 0.127, 0.108, dark)
    g.box(0.15 * s, 1.051, -0.367, 0.11, 0.04, 0.016, metal)
    g.box(0.153 * s, 1.348, 0.191, 0.063, 0.124, 0.096, rubber)
    g.rod(a, b, 0.119, suit)
    g.rod(b, c, 0.102, suit, 8, 0.079)
    g.rod(a, V.Lerp(a, b, 0.53), 0.147, armor)
    g.rod(V.Lerp(a, b, 0.36), V.Lerp(a, b, 0.51), 0.15, accent)
    g.rod(c, c.add(v(0, 0.078, 0)), 0.09, grip)
    g.box(0.219 * s, 0.89, 0, 0.134, 0.187, 0.196, rubber)
    g.box(0.12 * s, 1.162, 0.241, 0.156, 0.205, 0.068, grip)
    g.box(0.12 * s, 1.263, 0.252, 0.16, 0.033, 0.065, accent)
  }
  g.box(0.083, 1.404, 0.37, 0.113, 0.135, 0.56, rubber)
  g.box(0.083, 1.453, 0.415, 0.122, 0.06, 0.398, metal)
  g.box(0.083, 1.53, 0.27, 0.066, 0.09, 0.119, dark)
  g.rod(v(0.083, 1.425, 0.66), v(0.083, 1.425, 0.883), 0.043, pad)
  const mat = material(scene, 'kit'),
    body = g.mesh(scene, mat)
  const legs = [-1, 1].map((s) => {
    const l = new Geo()
    l.rod(v(0.128 * s, 0, 0), v(0.158 * s, -0.415, 0.044), 0.126, suit, 8, 0.107)
    l.rod(v(0.158 * s, -0.415, 0.044), v(0.177 * s, -0.837, -0.01), 0.107, suit, 8, 0.079)
    l.box(0.158 * s, -0.434, 0.123, 0.148, 0.204, 0.085, armor)
    l.box(0.207 * s, -0.228, 0, 0.13, 0.187, 0.183, grip)
    l.box(0.213 * s, -0.19, 0, 0.14, 0.055, 0.21, armor)
    l.rod(v(0.158 * s, -0.377, 0.044), v(0.158 * s, -0.427, 0.044), 0.119, grip)
    l.rod(v(0.169 * s, -0.696, 0), v(0.17 * s, -0.768, 0), 0.098, rubber)
    l.box(0.177 * s, -0.824, 0.047, 0.184, 0.158, 0.311, grip)
    l.box(0.177 * s, -0.891, 0.047, 0.19, 0.043, 0.32, pad)
    const mesh = l.mesh(scene, mat)
    mesh.parent = body
    mesh.position.y = 0.91
    return mesh
  })
  const l = new Geo()
  l.rod(v(0, 0, 0), v(0, 0.01, 0), 0.425, '111c25', 14)
  const shadow = material(scene, 'foot')
  shadow.alpha = 0.34
  const blob = l.mesh(scene, shadow)
  return {
    body,
    blob,
    update(u: Unit) {
      const fall = clamp((3 - u.dead) * 3)
      body.setEnabled(!u.dead || u.dead > 1.98)
      blob.setEnabled(!u.dead)
      body.position.set(u.x, u.y - (u.dead ? fall * 0.33 : 0), u.z)
      blob.position.set(u.x, u.y + 0.037, u.z)
      body.scaling.y = u.height / 1.68
      body.rotation.set(u.dead ? fall * 1.55 : 0, u.yaw, 0)
      legs[0].rotation.x = Math.sin(u.step) * clamp(u.speed / 6) * 0.64
      legs[1].rotation.x = -legs[0].rotation.x
    },
  }
}
