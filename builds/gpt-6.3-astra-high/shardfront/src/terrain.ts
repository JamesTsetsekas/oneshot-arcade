import * as T from 'three'
import { Kit, random, mat, dark, steel, gold, mint, slate } from './models'
import { cliffs, home, pit, crossings, rock } from './world'
function surface() {
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = 3072
  const c = canvas.getContext('2d')!,
    rng = random(987)
  c.scale(24, 24)
  c.fillStyle = '#646271'
  c.fillRect(0, 0, 128, 128)
  function spot(x: number, z: number, r: number, col: string) {
    const gr = c.createRadialGradient(x, z, 0, x, z, r)
    gr.addColorStop(0, col)
    gr.addColorStop(1, 'transparent')
    c.fillStyle = gr
    c.fillRect(x - r, z - r, r * 2, r * 2)
  }
  for (let i = 0; i < 980; i++)
    spot(rng() * 128, rng() * 128, 1 + rng() * 9, ['#41486350', '#aca09b49', '#30374f47', '#cbada037'][i % 4])
  for (let i = 0; i < 8900; i++) {
    const x = rng() * 128,
      z = rng() * 128,
      r = 0.07 + rng() ** 4 * 2.5
    c.fillStyle = i % 2 ? '#dfcad70b' : '#161c3110'
    c.beginPath()
    for (let j = 0; j < 6; j++) {
      const a = j * 1.047
      c.lineTo(x + Math.sin(a) * r * (0.5 + rng()), z + Math.cos(a) * r * (0.6 + rng() * 0.45))
    }
    c.closePath()
    c.fill()
    if (i % 6 === 0) {
      c.lineWidth = 0.025
      c.strokeStyle = '#27294649'
      c.stroke()
    }
  }
  for (let i = 0; i < 190; i++) {
    let x = rng() * 128,
      z = rng() * 128
    const a = rng() * 6.28
    c.beginPath()
    c.moveTo(x, z)
    for (let j = 0; j < 13; j++) {
      x += Math.sin(a) + rng() - 0.5
      z += Math.cos(a) + rng() - 0.5
      c.lineTo(x, z)
    }
    c.lineWidth = 0.054
    c.strokeStyle = '#302c4277'
    c.stroke()
    c.translate(0, 0.06)
    c.strokeStyle = '#dbcace42'
    c.stroke()
    c.translate(0, -0.06)
  }
  for (const { x, z } of home) {
    spot(x, z, 12, '#cda77952')
    spot(x, z, 5, '#211b2bde')
    c.save()
    c.translate(x, z)
    for (let i = 0; i < 4; i++) {
      c.rotate(Math.PI / 2)
      for (const s of [-1, 1]) {
        for (let j = 0; j < 75; j++) {
          c.fillStyle = 'rgba(43,37,47,' + rng() * 0.23 + ')'
          c.fillRect(s * 1.04 - 0.22, 4 + j * 0.18, 0.44, 0.11)
        }
      }
      c.strokeStyle = '#edc78680'
      c.lineWidth = 0.07
      c.beginPath()
      c.arc(0, 0, 4.65, 0.23, 1.34)
      c.stroke()
      for (let j = 0; j < 4; j++) {
        c.rotate(0.034)
        c.fillStyle = '#ffc354ae'
        c.fillRect(-0.03, 4.38, 0.076, 0.48)
      }
      c.rotate(-0.136)
      c.fillStyle = '#c9c0b086'
      c.fillRect(-0.48, 3.87, 0.96, 0.085)
    }
    c.restore()
  }
  for (const [x, z, r, s] of cliffs) {
    c.save()
    c.translate(x, z)
    c.scale(r, s)
    spot(0, 0, 1.8, '#16172bfa')
    spot(0, 0, 1.35, '#101327f9')
    c.restore()
  }
  for (let i = 0; i < 52000; i++) {
    c.fillStyle = i % 3 ? '#201f3280' : '#eee3cb64'
    c.fillRect(rng() * 128, rng() * 128, 0.032 + rng() * 0.079, 0.045)
  }
  const im = c.getImageData(0, 0, 3072, 3072)
  for (let i = 0; i < im.data.length; i += 4) {
    const n = (rng() - 0.5) * 15
    im.data[i] += n
    im.data[i + 1] += n
    im.data[i + 2] += n
  }
  c.putImageData(im, 0, 0)
  const tex = new T.CanvasTexture(canvas)
  tex.colorSpace = T.SRGBColorSpace
  tex.anisotropy = 4
  return tex
}
export function landscape(scene: T.Scene) {
  const rng = random(27),
    rockColors = [0x343444, 0x504958, 0x383749, 0x565566, 0x474859, 0x33394f]
  const pick = () => rockColors[Math.floor(rng() * rockColors.length)]
  const floor = new T.PlaneGeometry(128, 128, 128, 128)
  floor.rotateX(-Math.PI / 2)
  floor.translate(64, 0, 64)
  const indices = []
  for (let z = 0; z < 128; z++)
    for (let x = 0; x < 128; x++) {
      if (pit(x + 0.5, z + 0.5)) continue
      const i = x + z * 129
      indices.push(i, i + 129, i + 1, i + 1, i + 129, i + 130)
    }
  floor.setIndex(indices)
  const ground = new T.Mesh(floor, new T.MeshLambertMaterial({ map: surface() }))
  ground.receiveShadow = true
  scene.add(ground)
  const base = new T.Mesh(new T.PlaneGeometry(600, 600), new T.MeshBasicMaterial({ color: 0x162137 }))
  base.rotation.x = -Math.PI / 2
  base.position.set(64, -4, 64)
  scene.add(base)
  const kits = new Map<number, Kit>()
  function kit(x: number, z: number) {
    const key = Math.floor(x / 16) + 16 * Math.floor(z / 16)
    if (!kits.has(key)) kits.set(key, new Kit())
    return kits.get(key)!
  }
  function cluster(x: number, z: number, w: number, h: number, l: number) {
    const b = kit(x, z)
    b.stone(pick(), x, h * 0.21, z, w, h * 0.83, l, rng() * 0.47, rng() * 0.26, rng() * 0.42)
    if (rng() < 0.25) b.stone(0x827682, x, h * 0.79, z, w * 0.61, h * 0.18, l * 0.7, rng() * 0.24, 0, 0.17)
  }
  function shrub(x: number, z: number, scale: number) {
    const b = kit(x, z)
    for (let j = 0; j < 7; j++)
      b.gem(
        [0xd67338, 0xfcaa4b, 0xa85236, 0x934744][j % 4],
        x + (rng() - 0.5) * scale,
        0.21 * scale,
        z + (rng() - 0.5) * scale,
        0.115 * scale,
        (0.16 + rng() * 0.42) * scale,
        0.16 * scale,
        rng() * 6,
        rng() * 1.2,
      )
  }
  for (const [x, z, w, l] of cliffs) {
    for (let i = 0; i < w * l * 1.2; i++) {
      const a = rng() * 6.28,
        r = Math.sqrt(rng()),
        size = 0.63 + rng() * 1.24
      const u = x + Math.sin(a) * w * r,
        v = z + Math.cos(a) * l * r
      cluster(u, v, size, 1.14 + rng() * 2.2 + (1 - r) * 2, size * 0.86)
    }
    for (let i = 0; i < (w + l) * 6; i++) {
      const a = rng() * 6.28,
        r = 1 + rng() * 0.55,
        s = 0.06 + rng() ** 3 * 0.65
      const u = x + Math.sin(a) * (w * r + 0.6),
        v = z + Math.cos(a) * (l * r + 0.6)
      if (i % 5) cluster(u, v, s, s * 0.68, s * 0.8)
      else shrub(u, v, 0.5 + rng() * 0.95)
    }
  }
  for (let i = 0; i < 730; i++) {
    const x = rng() * 128,
      z = rng() * 128
    if (rock(x, z) || pit(x, z) || home.some((p) => Math.hypot(x - p.x, z - p.z) < 6)) continue
    const b = kit(x, z)
    for (let j = 0; j < 7; j++) {
      const r = 0.055 + rng() ** 4 * 0.24
      b.stone(pick(), x + rng() * 2, r * 0.21, z + rng(), r, r * 0.69, r * 0.79, rng() * 5)
    }
    if (i % 6 === 0) shrub(x, z, 0.6 + rng() * 0.76)
  }
  for (let j = 0; j < 128; j++) {
    for (const s of [-1, 1]) {
      const x = 64 + s * (5.5 + Math.sin(j * 0.55) * 0.8)
      for (let i = 0; i < 2; i++) {
        if (!crossings.some((c) => Math.abs(c - j) < 6)) {
          kit(x, j).cyl(pick(), x, -2.35, j + i * 0.5, 1.07, 5 + rng(), 6, 0.83, 0, 0, -s * 0.13)
          if (rng() < 0.4)
            kit(x, j).gem(0x1ed2d7, x - s * 1.1, -0.67, j, 0.47, 1.95, 0.4, 0, 0, s * 0.51, 1.32)
        }
      }
      for (const edge of [0, 128]) {
        cluster(edge, j, 1.88, 2 + rng() * 3, 1.32)
        cluster(j, edge, 1.48, 2 + rng() * 3, 1.99)
      }
    }
  }
  for (const z of crossings) {
    const b = kit(64, z)
    b.box(dark, 64, -0.24, z, 14, 0.6, 11.1)
    for (let i = 0; i < 14; i++) b.box(i % 2 ? steel : slate, 57.5 + i, 0.06, z, 0.96, 0.09, 10.52)
    for (const s of [-1, 1]) {
      b.box(gold, 64, 0.14, z + 4.65 * s, 14, 0.06, 0.13)
      for (let i = 0; i < 8; i++) {
        b.box(dark, 57 + i * 2, 0.28, z + 5.45 * s, 1.9, 0.61, 0.47)
        b.box(mint, 57 + i * 2, 0.6, z + 5.45 * s, 0.48, 0.05, 0.21, 0, 0, 0, 1.85)
      }
    }
  }
  for (const k of kits.values()) {
    const mesh = new T.Mesh(k.finish(), mat)
    mesh.castShadow = mesh.receiveShadow = true
    scene.add(mesh)
  }
}
