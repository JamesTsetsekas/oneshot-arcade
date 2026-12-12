import * as T from 'three'
import { pos, laneZ, points, bushes, dist } from './data'
import { Sculpt, teamColor } from './models'

export function island(scene: T.Scene) {
  let seed = 9381
  const rnd = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296
  const pick = <T>(a: T[]) => a[Math.floor(rnd() * a.length)]
  const canvas = document.createElement('canvas')
  canvas.width = 4096
  canvas.height = 2048
  const c = canvas.getContext('2d')!
  c.scale(32, 32)
  c.translate(64, 32)
  function disk(x: number, z: number, r: number, color: string) {
    c.fillStyle = color
    c.beginPath()
    c.arc(x, z, r, 0, Math.PI * 2)
    c.fill()
  }
  function bloom(x: number, z: number, r: number, col: string) {
    const g = c.createRadialGradient(x, z, 0, x, z, r)
    g.addColorStop(0, col)
    g.addColorStop(1, col.slice(0, 7) + '00')
    c.fillStyle = g
    c.fillRect(x - r, z - r, r * 2, r * 2)
  }
  function line(x: number, z: number, r: number, col: string, w = 0.07, n = 48, start = 0) {
    c.beginPath()
    for (let i = 0; i <= n; i++) {
      const t = start + (i * 2 * Math.PI) / n
      c.lineTo(x + Math.sin(t) * r, z + Math.cos(t) * r)
    }
    c.strokeStyle = col
    c.lineWidth = w
    c.stroke()
  }
  c.beginPath()
  for (const l of points)
    for (let i = -55; i <= 55; i++) {
      const x = i * l
      c.lineTo(x, l * (28.2 + rnd() * 0.9 - Math.max(0, Math.abs(x) - 36) * 0.86))
    }
  c.closePath()
  c.clip()
  c.fillStyle = '#418668'
  c.fillRect(-64, -32, 128, 64)
  for (let i = 0; i < 1300; i++)
    bloom(
      rnd() * 110 - 55,
      rnd() * 58 - 29,
      1 + rnd() * 6,
      pick(['#bada5577', '#103952a0', '#46c3926a', '#2c623e8a', '#19626882']),
    )
  for (let i = 0; i < 48000; i++) {
    const x = rnd() * 110 - 55,
      z = rnd() * 58 - 29
    c.fillStyle = pick(['#e3ff8629', '#0d40433c', '#9cffbd20', '#e7ee9038'])
    c.beginPath()
    c.moveTo(x, z)
    c.lineTo(x + 0.025 + rnd() * 0.21, z - 0.04)
    c.lineTo(x + 0.12, z + rnd() * 0.18)
    c.fill()
  }
  for (const l of points) {
    function path(width: number, color: string) {
      c.beginPath()
      for (let i = -45; i <= 45; i += 0.25) c.lineTo(i, laneZ(i, l))
      c.lineWidth = width
      c.strokeStyle = color
      c.stroke()
    }
    path(10, '#9eb95666')
    path(8.25, '#adc16d90')
    path(7.5, '#aca97d')
    path(7.1, '#8b8e77')
    for (let i = -43; i < 43; i += 1.3) {
      const z = laneZ(i, l),
        h = laneZ(i + 1.3, l) - z
      c.save()
      c.translate(i, z)
      c.rotate(Math.atan2(h, 1.3))
      for (let j = -2; j <= 2; j++) {
        const w = Math.hypot(h, 1.3),
          y = j * 1.34
        c.fillStyle = pick(['#c6c5a7', '#cecdaf', '#dbd4b2', '#c1c1a6', '#d3c9a6', '#d8d7b7', '#c3c4ae'])
        if (Math.abs(j) === 2) c.fillStyle = pick(['#b4af87', '#c0b891', '#b0b28b', '#a7ab89'])
        const x = rnd() * 0.12
        c.beginPath()
        c.moveTo(0.18, y - 0.64)
        c.lineTo(w - 0.1, y - 0.64)
        c.lineTo(w - 0.02, y - 0.56)
        c.lineTo(w - 0.05, y + 0.5)
        c.lineTo(w - 0.16, y + 0.63)
        c.lineTo(x, y + 0.63)
        c.lineTo(x, y - 0.44)
        c.fill()
        c.strokeStyle = '#fffbe987'
        c.lineWidth = 0.048
        c.beginPath()
        c.moveTo(x, y - 0.46)
        c.lineTo(0.18, y - 0.61)
        c.lineTo(w - 0.15, y - 0.61)
        c.stroke()
        if (rnd() < 0.22) {
          c.strokeStyle = '#887e656b'
          c.beginPath()
          c.moveTo(x, y - 0.31)
          c.lineTo(0.45, y + 0.02)
          c.lineTo(0.39, y + 0.19)
          c.lineTo(0.82, y + 0.55)
          c.stroke()
        }
      }
      c.restore()
    }
    for (let i = 0; i < 1850; i++) {
      const x = rnd() * 84 - 42,
        z = laneZ(x, l) + pick(points) * (rnd() * 1.7 + 2.85)
      disk(x, z, rnd() * 0.21, pick(['#8c985d', '#cbcb95', '#697c55', '#92b359', '#85a365']))
    }
    for (const x of [-31, -26, -12, 0, 12, 26, 31]) {
      const z = laneZ(x, l)
      disk(x, z, 2.55, '#858977')
      disk(x, z, 2.43, '#bbc2ab')
      line(x, z, 2.28, '#f9e3a2', 0.13, 12)
      line(x, z, 1.91, '#9b875f', 0.09, 8)
      line(x, z, 1.83, '#eee1b3', 0.12, 4)
    }
  }
  for (const t of points) {
    for (const [x, r] of [
      [43, 7.1],
      [49, 5.7],
      [38, 3.4],
    ]) {
      for (const l of x === 38 ? points : [0]) {
        const z = l * 4
        disk(x * t, z, r, '#677b7f')
        disk(x * t, z, r - 0.3, '#b5beb8')
        for (let i = 0; i < 24; i++) {
          const a = (i * Math.PI) / 12
          c.save()
          c.translate(x * t, z)
          c.rotate(a)
          c.fillStyle = i % 2 ? '#d3d4bf' : '#c5c9b3'
          c.fillRect(-0.53, r * 0.64, 1.05, r * 0.3)
          c.restore()
        }
        line(x * t, z, r * 0.93, '#f2ca76', 0.15, 24)
        line(x * t, z, r * 0.64, '#767868', 0.074, 24)
        line(x * t, z, r * 0.57, t === -1 ? '#68e2ed' : '#f68f89', 0.15, 12)
        line(x * t, z, r * 0.53, '#fff4d1', 0.13, 4)
        line(x * t, z, r * 0.53, '#fff4d1', 0.13, 4, Math.PI / 4)
      }
    }
  }
  for (const z of [0, -23, 23]) {
    const r = z ? 3.65 : 6.25
    bloom(0, z, r * 1.48, '#182341f6')
    disk(0, z, r, '#233b54')
    line(0, z, r, '#a29d93', 0.65, 16)
    line(0, z, r - 0.5, '#facca6', 0.1, 16)
    bloom(0, z, r, '#aa52e8ec')
    line(0, z, r - 0.83, '#ce83f3', 0.13, 8)
    line(0, z, r * 0.62, '#b488e2', 0.09, 4)
    for (let j = 0; j < 16; j++) {
      c.save()
      c.translate(0, z)
      c.rotate((j * Math.PI) / 8)
      line(0, r - 0.23, 0.2, '#fff1ac', 0.065, 4)
      if (j % 2 === 0) {
        line(0, r * 0.65, 0.27, '#c595fa', 0.073, 4)
        disk(0, r * 0.65, 0.1, '#f5b5ff')
      }
      c.restore()
    }
    line(0, z, r * 0.34, '#fa93ff', 0.08, 6)
    line(0, z, r * 0.27, '#ba88ee', 0.074, 3)
  }
  for (let i = 0; i < 3000; i++)
    bloom(
      rnd() * 110 - 55,
      rnd() * 58 - 29,
      0.5 + rnd() * 1.3,
      pick(['#fff5bf1b', '#343e4a1c', '#f8ffed20']),
    )
  const chunks = new Map<string, Sculpt>()
  function chunk(x: number, z: number) {
    const k = Math.floor(x / 12) + ',' + Math.floor(z / 12)
    if (!chunks.has(k)) chunks.set(k, new Sculpt())
    return chunks.get(k)!
  }
  const edge = (x: number) => 28 - Math.max(0, Math.abs(x) - 36) * 0.86
  function tree(x: number, z: number, h: number, coral: boolean) {
    const a = chunk(x, z)
    bloom(x + 0.2, z + 0.24, h * 0.86, '#0b263edb')
    a.cyl(0x65454b, x, h * 0.24, z, 0.13 * h, 0.18 * h, h * 0.53, 6)
    if (coral) {
      for (let j = 0; j < 5; j++) {
        const t = j * 2.4
        a.orb(
          [0xbc3960, 0xf05560, 0xf16b69, 0xff9373, 0xffb081][j],
          x + Math.cos(t) * h * 0.23,
          h * (0.5 + j * 0.11),
          z + Math.sin(t) * h * 0.23,
          h * 0.39,
          h * 0.33,
          h * 0.38,
          t,
        )
      }
    } else {
      const colors = pick([
        [0x164751, 0x157066, 0x269d77, 0x6ec474],
        [0x114452, 0x196061, 0x2e918a, 0x44b297],
        [0x1e564a, 0x357951, 0x6aac58, 0xb9d25c],
      ])
      for (let j = 0; j < 4; j++)
        a.cyl(colors[j], x, h * (0.39 + j * 0.19), z, 0, h * (0.45 - 0.061 * j), h * 0.54, 7, 0, j)
    }
  }
  function crystal(x: number, z: number, h: number, col: Color) {
    bloom(x, z, h, '#192e49da')
    const a = chunk(x, z)
    for (let i = -1; i <= 1; i++)
      a.gem(
        col,
        x + i * h * 0.31,
        h * 0.48,
        z + Math.abs(i) * 0.2,
        h * 0.26,
        h * (i ? 0.54 : 0.93),
        h * 0.25,
        -i * 0.45,
      )
  }
  type Color = number
  for (let i = -55; i <= 55; i += 1.35)
    for (const l of points) {
      const z = edge(i) * l,
        x = i
      const a = chunk(x, z)
      a.cyl(pick([0x405168, 0x344465, 0x476072]), x, -3.6, z, 1.69, 0.68, 6 + rnd() * 2, 6)
      a.orb(0x486879, x, 0.08, z, 1.43, 0.8, 1.1)
      if (rnd() < 0.76 && Math.abs(x) > 4) tree(x, z - l * 0.7, 2.6 + rnd() * 3.2, rnd() < 0.26)
      else crystal(x, z, 1.3 + rnd(), 0x74dce3)
    }
  for (let i = 0; i < 1100; i++) {
    const x = rnd() * 99 - 49.5,
      z = (rnd() * 2 - 1) * (edge(x) - 1)
    const lane = Math.abs(z - laneZ(x, z > 0 ? 1 : -1))
    if (
      lane < 4.6 ||
      (Math.abs(x) > 35 && Math.abs(z) < 9) ||
      Math.abs(x) < 4.8 ||
      Math.hypot(x, z) < 8 ||
      bushes.some((b) => dist(b, pos(x, z)) < 2.5) ||
      Math.hypot(Math.abs(x) - 21, Math.abs(z) - 5) < 3.5
    )
      continue
    const a = chunk(x, z),
      t = rnd()
    if (t < 0.21) tree(x, z, 1.4 + rnd() * 2.55, rnd() < 0.23)
    else if (t < 0.25) crystal(x, z, rnd() + 0.9, pick([0x39faff, 0xbc6de5, 0x68ddfe]))
    else if (t < 0.52) {
      const r = rnd() * 0.66 + 0.35
      bloom(x, z, r * 1.6, '#173748d9')
      a.orb(pick([0x628890, 0x92a494, 0x577784]), x, 0.16, z, r, r * 0.7, r)
      if (r > 0.72) a.orb(0x6baf5c, x, r * 0.56, z, r * 0.78, r * 0.34, r * 0.85)
    } else {
      for (let j = 0; j < 5; j++)
        a.gem(
          pick([0x9fcd54, 0x58ae66, 0x388254]),
          x + rnd() * 0.7,
          0.21,
          z + rnd() * 0.64,
          0.18,
          0.45,
          0.12,
          rnd() - 0.5,
        )
    }
  }
  for (const b of bushes) {
    const a = chunk(b.x, b.z)
    disk(b.x, b.z, 2.25, '#286357')
    for (let i = 0; i < 66; i++) {
      const t = i * 2.4,
        d = rnd() * 2,
        x = b.x + Math.cos(t) * d,
        z = b.z + Math.sin(t) * d
      a.gem(
        pick([0x299963, 0x45b950, 0x9ad74e, 0x57ce76]),
        x,
        0.52,
        z,
        0.24,
        0.53 + rnd() * 0.46,
        0.2,
        -0.4 + rnd() * 0.8,
      )
    }
  }
  for (const t of points)
    for (const l of points)
      for (const d of [10, 24, 34]) {
        const x = t * d,
          z = laneZ(x, l) + l * 4.8,
          a = chunk(x, z),
          color = teamColor(-t)
        bloom(x, z, 1.2, '#10243bd5')
        a.cyl(0x728593, x, 0.43, z, 0.43, 0.71, 0.89, 6)
        a.cyl(0xf5d386, x, 2.16, z, 0.064, 0.1, 3.4, 6)
        a.gem(0xffd079, x, 4, z, 0.18, 0.41, 0.18)
        a.box(color, x + 0.57, 3.15, z, 1.1, 1.18, 0.07)
        a.gem(color, x + 0.57, 2.57, z, 0.55, 0.62, 0.07)
        a.gem(0xffeda6, x + 0.57, 3.05, z + 0.06, 0.27, 0.42, 0.045)
      }
  for (const z of [0, 23, -23]) {
    const r = z ? 3.65 : 6.25
    for (const l of points)
      for (const t of points) {
        const x = r * 0.82 * t,
          y = z + l * r * 0.58,
          a = chunk(x, y)
        a.cyl(0x35374e, x, 0.27, y, 0.41, 0.63, 0.56, 6)
        a.cyl(0xebc86d, x, 0.58, y, 0.44, 0.44, 0.12, 6)
        a.gem(0xcd6cfd, x, 1.13, y, 0.38, 0.71, 0.38)
        bloom(x + 0.17, y, 0.98, '#392853e9')
      }
  }
  for (let i = 0; i < 2400; i++) {
    const x = rnd() * 98 - 49,
      z = (rnd() * 2 - 1) * edge(x)
    if (
      Math.abs(z - laneZ(x, z > 0 ? 1 : -1)) < 3.48 ||
      (Math.abs(x) > 35 && Math.abs(z) < 9) ||
      Math.abs(x) < 5
    )
      continue
    const col = pick(['#ffe080', '#f9f6c7', '#ff99a1', '#baeff6'])
    for (let j = 0; j < 5; j++) disk(x + rnd() * 0.63, z + rnd() * 0.73, rnd() * 0.065 + 0.024, col)
  }
  for (const a of chunks.values()) scene.add(a.mesh())
  const tex = new T.CanvasTexture(canvas)
  tex.colorSpace = T.SRGBColorSpace
  tex.anisotropy = 4
  const plane = new T.Mesh(
    new T.PlaneGeometry(128, 64),
    new T.MeshBasicMaterial({ map: tex, alphaTest: 0.5 }),
  )
  plane.rotation.x = -Math.PI / 2
  scene.add(plane)
}
