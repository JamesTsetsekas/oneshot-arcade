import * as T from 'three'
import { type Point, pos, clamp, dist, heroes, along, bushes, laneZ } from './data'
import { Match, Unit, type Event } from './sim'
import { model } from './models'
import { island } from './map'
type Mark = Event & { age: number }
export class View {
  renderer: T.WebGLRenderer
  scene = new T.Scene()
  camera = new T.PerspectiveCamera(42, 1, 0.5, 130)
  ctx: CanvasRenderingContext2D
  map: CanvasRenderingContext2D
  focus = pos(-48, -2)
  zoom = 22
  locked = true
  w = 1
  h = 1
  scale = 1
  clock = 0
  meshes = new Map<Unit, T.Mesh>()
  marks: Mark[] = []
  cursor = pos(0, 0)
  hover?: Unit
  indicator = -1
  ranges = false
  fog = document.createElement('canvas')
  fogTex: T.CanvasTexture
  shadows: T.InstancedMesh
  shown = new Set<Unit>()
  constructor(root: HTMLElement, canvas: HTMLCanvasElement, map: HTMLCanvasElement) {
    this.renderer = new T.WebGLRenderer({
      antialias: true,
      alpha: true,
      powerPreference: 'high-performance',
    })
    root.prepend(this.renderer.domElement)
    this.ctx = canvas.getContext('2d')!
    this.map = map.getContext('2d')!
    const hemi = new T.HemisphereLight(0xfff5ee, 0x9bbaff, 1.81),
      light = new T.DirectionalLight(0xffefca, 2.04)
    light.position.set(-12, 22, 6)
    this.scene.add(light, hemi)
    island(this.scene)
    this.fog.width = 512
    this.fog.height = 256
    this.fogTex = new T.CanvasTexture(this.fog)
    const veil = new T.Mesh(
      new T.PlaneGeometry(128, 64),
      new T.MeshBasicMaterial({ map: this.fogTex, transparent: true, depthWrite: false }),
    )
    veil.rotation.x = -Math.PI / 2
    veil.position.y = 0.04
    this.scene.add(veil)
    const circle = new T.CircleGeometry(1, 22)
    circle.rotateX(-Math.PI / 2)
    this.shadows = new T.InstancedMesh(
      circle,
      new T.MeshBasicMaterial({ color: 0x08142a, transparent: true, opacity: 0.32, depthWrite: false }),
      500,
    )
    this.shadows.frustumCulled = false
    this.scene.add(this.shadows)
    this.resize()
  }
  resize() {
    this.w = innerWidth
    this.h = innerHeight
    this.scale = clamp(innerWidth / 1520, 0.78, 1.26)
    this.camera.aspect = innerWidth / innerHeight
    this.camera.updateProjectionMatrix()
    this.renderer.setSize(this.w, this.h)
    this.ctx.canvas.width = this.w
    this.ctx.canvas.height = this.h
  }
  reset(m: Match) {
    this.focus = pos(m.player.x, m.player.z)
    this.locked = true
    this.marks = []
    this.hover = undefined
    this.indicator = -1
    this.zoom = 22
    this.updateCamera()
    this.fogUpdate(m)
  }
  updateCamera() {
    const { x, z } = this.focus
    this.camera.position.set(x - this.zoom * 0.37, this.zoom, z + this.zoom * 0.71)
    this.camera.lookAt(x, 0, z)
    this.camera.updateMatrixWorld()
  }
  ground(x: number, y: number) {
    const ray = new T.Vector3((x / this.w) * 2 - 1, 1 - (y / this.h) * 2, 0.2)
      .unproject(this.camera)
      .sub(this.camera.position)
    const p = this.camera.position.clone().addScaledVector(ray, -this.zoom / ray.y)
    return pos(p.x, p.z)
  }
  project(p: Point, h = 0) {
    const v = new T.Vector3(p.x, h, p.z).project(this.camera)
    return { x: (v.x + 1) * this.w * 0.5, y: (1 - v.y) * this.h * 0.5 }
  }
  pick(x: number, y: number) {
    let r = Infinity,
      best: Unit | undefined
    for (const v of this.shown) {
      if (v.team === 1) continue
      const q = this.project(v, v.building ? 1.5 : 1),
        d = Math.hypot(q.x - x, (q.y - y) * 0.78)
      if (d < r && d < (this.h / 27) * (v.radius + 0.4)) {
        r = d
        best = v
      }
    }
    return best
  }
  fogUpdate(m: Match) {
    const c = this.fog.getContext('2d')!
    c.globalCompositeOperation = 'source-over'
    c.clearRect(0, 0, 512, 256)
    c.fillStyle = '#0c154891'
    c.beginPath()
    for (const [x, z] of [
      [-54, -13],
      [-36, -28],
      [36, -28],
      [54, -13],
      [54, 13],
      [36, 28],
      [-36, 28],
      [-54, 13],
    ])
      c.lineTo(256 + 4 * x, 128 + 4 * z)
    c.closePath()
    c.fill()
    c.globalCompositeOperation = 'destination-out'
    for (const a of m.units)
      if (a.team === 1 && a.alive) {
        const x = 256 + a.x * 4,
          z = 128 + a.z * 4,
          r = a.creep ? 34 : 56
        const g = c.createRadialGradient(x, z, r * 0.64, x, z, r * 1.13)
        g.addColorStop(0, '#000')
        g.addColorStop(1, '#0000')
        c.fillStyle = g
        c.fillRect(x - r * 1.14, z - r * 1.14, r * 2.28, r * 2.28)
      }
    this.fogTex.needsUpdate = true
  }
  ring(p: Point, r: number, color: string, w = 1.5, fill = '', portion = 1, h = 0.08) {
    const c = this.ctx
    c.beginPath()
    for (let i = 0; i <= 48 * portion; i++) {
      const t = (i * Math.PI) / 24,
        q = this.project(pos(p.x + Math.sin(t) * r, p.z + Math.cos(t) * r), h)
      c.lineTo(q.x, q.y)
    }
    if (fill) {
      c.fillStyle = fill
      c.fill()
    }
    c.lineWidth = w
    c.strokeStyle = color
    c.stroke()
  }
  line(p: Point, q: Point, col: string, width: number, h = 0.12, endH = h) {
    const a = this.project(p, h),
      b = this.project(q, endH),
      c = this.ctx
    c.beginPath()
    c.moveTo(a.x, a.y)
    c.lineTo(b.x, b.y)
    c.strokeStyle = col
    c.lineWidth = width
    c.stroke()
  }
  glow(x: number, y: number, r: number, col: string) {
    const c = this.ctx,
      g = c.createRadialGradient(x, y, 0, x, y, r)
    g.addColorStop(0, col)
    g.addColorStop(1, col.slice(0, 7) + '00')
    c.fillStyle = g
    c.fillRect(x - r, y - r, r * 2, r * 2)
  }
  label(t: string, x: number, y: number, size: number, col: string) {
    const c = this.ctx
    c.font = '700 ' + size + 'px Barlow, sans-serif'
    c.textAlign = 'center'
    c.lineWidth = 3
    c.strokeStyle = '#071322e6'
    c.strokeText(t, x, y)
    c.fillStyle = col
    c.fillText(t, x, y)
  }
  bars: { x: number; y: number }[] = []
  bar(u: Unit, m: Match) {
    const hero = u.kind === 'hero',
      creep = u.creep,
      building = u.building,
      me = u === m.player
    const h = hero
      ? 3.3
      : building
        ? u.kind === 'seal'
          ? 3
          : 5.2
        : creep
          ? 1.95
          : u.kind === 'boss'
            ? 5.6
            : u.kind === 'ward'
              ? 2
              : 3.2 * u.radius
    const p = this.project(u, h),
      s = this.scale,
      c = this.ctx
    const w = Math.round((hero ? 92 : building ? 96 : creep ? 34 : u.team ? 25 : 82) * s),
      b = Math.ceil((hero ? 8 : creep ? 4 : 7) * s)
    const x = Math.round(p.x - w / 2)
    let y = Math.round(p.y - b / 2)
    if (hero) {
      while (this.bars.some((prev) => Math.abs(prev.x - x) < w + 20 * s && Math.abs(prev.y - y) < 38 * s))
        y -= 40 * s
      this.bars.push({ x, y })
    }
    const color = me ? '#84ef68' : u.team === 1 ? '#35d3fc' : u.team === -1 ? '#ff5360' : '#ffb644'
    if (hero || !u.team || this.hover === u)
      this.label(u.name, p.x, y - 6, Math.round(14 * s), me ? '#fff5c7' : '#fff')
    c.fillStyle = '#071321'
    c.fillRect(x - 2, y - 2, w + 4, b + (hero ? 8 : 4))
    c.fillStyle = '#3a2832'
    c.fillRect(x, y, w, b)
    c.fillStyle = color
    c.fillRect(x, y, (w * u.hp) / u.max, b)
    c.fillStyle = '#ffffff65'
    c.fillRect(x, y, (w * u.hp) / u.max, 1.5)
    if (hero) {
      c.fillStyle = '#0006'
      for (let n = 100; n < u.max; n += 100) c.fillRect(x + (w * n) / u.max, y, 1, b)
      c.fillStyle = '#4ca4ff'
      c.fillRect(x, y + b + 2, (w * u.mp) / 300, 2.5)
      c.fillStyle = '#0d1a29'
      c.fillRect(x - 18 * s, y - 4 * s, 18 * s, 20 * s)
      c.strokeStyle = me ? '#ffe297' : '#a09b83'
      c.lineWidth = 1
      c.strokeRect(x - 18 * s, y - 4 * s, 18 * s, 20 * s)
      this.label('' + u.level, x - 9 * s, y + 10 * s, 13 * s, '#ffeec2')
      if (u.stun || u.slow || u.recall || u.silence)
        this.label(
          u.stun ? 'STUN' : u.silence ? 'SILENCE' : u.recall ? 'RECALL' : 'SLOW',
          p.x,
          y - 23 * s,
          12 * s,
          '#fff5a2',
        )
    }
    if (u.shield) {
      c.fillStyle = '#bcfbff'
      c.fillRect(x, y, w * Math.min(1, u.shield / u.max), 3)
    }
    if (building && !m.open(u)) {
      c.fillStyle = '#213346'
      c.fillRect(x - 7, y - 4, 14, 13)
      this.label('◆', x, y + 7, 12, '#ffdd88')
    }
  }
  render(m: Match, elapsed: number) {
    const prev = this.clock
    this.clock += elapsed
    const u = m.player,
      c = this.ctx,
      s = this.scale
    if (this.locked) {
      const k = 1 - Math.exp(-elapsed * 12)
      this.focus = along(this.focus, u, dist(u, this.focus) * k)
    }
    this.updateCamera()
    if (Math.floor(prev * 8) !== Math.floor(this.clock * 8)) this.fogUpdate(m)
    this.shown.clear()
    let i = 0
    const t = this.clock
    for (const a of m.units) {
      if (!a.alive || !m.visible(a, 1)) continue
      const p = this.project(a)
      if (p.x < -150 || p.x > this.w + 150 || p.y < -80 || p.y > this.h + 240) continue
      this.shown.add(a)
      let mesh = this.meshes.get(a)
      if (!mesh) {
        mesh = model(a)
        mesh.position.set(a.x, 0, a.z)
        this.scene.add(mesh)
        this.meshes.set(a, mesh)
      }
      const moving = Math.hypot(mesh.position.x - a.x, mesh.position.z - a.z) > 0.04
      mesh.position.lerp(new T.Vector3(a.x, 0, a.z), moving ? 0.58 : 1)
      const hero = a.kind === 'hero',
        bob = (Math.sin(t * (moving ? 16 : 3) + a.id) + 1) * (moving ? 0.087 : 0.032)
      mesh.position.y = a.building ? 0 : bob
      mesh.rotation.set(
        a.swing ? -0.32 * Math.sin(a.swing * 12) : 0,
        a.building ? 0 : a.angle,
        a.hit ? 0.11 : moving && !a.building ? 0.075 * Math.cos(t * 14) : 0,
        'YXZ',
      )
      const scale = hero
        ? a.hero === 0
          ? 1.17
          : 1.04
        : a.creep
          ? a.radius > 0.6
            ? 1.3
            : 0.84
          : !a.team
            ? a.radius
            : 1
      mesh.scale.setScalar(scale)
      const r = a.radius * (a.building ? 1.46 : 1.48)
      for (let j = 0; j < 2; j++)
        this.shadows.setMatrixAt(
          i++,
          new T.Matrix4()
            .makeScale(r * (1 + j * 0.29), 1, r * (0.8 + j * 0.27))
            .setPosition(a.x + 0.19, 0.06, a.z - 0.12),
        )
    }
    this.shadows.count = i
    this.shadows.instanceMatrix.needsUpdate = true
    for (const [a, mesh] of this.meshes)
      if (!this.shown.has(a)) {
        this.scene.remove(mesh)
        this.meshes.delete(a)
      }
    this.renderer.render(this.scene, this.camera)
    c.clearRect(0, 0, this.w, this.h)
    const px = this.h / this.zoom
    for (let k = 0; k < 115; k++) {
      const x = (k * 101.35 + t * 8) % this.w,
        y = (k * 57.13 + Math.cos(k + t) * 9 + this.h) % this.h
      const r = 0.5 + 0.5 * Math.sin(t * 2.5 + k)
      if (r > 0.5) {
        this.glow(x, y, 5, '#fff7b243')
        c.fillStyle = '#fff9bcb3'
        c.fillRect(x - 1, y - 1, r * 2, r * 2)
      }
    }
    for (const a of this.shown) {
      const color = a.team === 1 ? '#51eaff' : a.team === -1 ? '#ff5168' : '#ffc667'
      if (a.kind === 'hero' || this.hover === a)
        this.ring(a, a.radius * 1.54, a === u ? '#a4ff79' : this.hover === a ? '#fff2a2' : color, 2.2)
      if (a.shield || a.recall) {
        this.ring(a, 1.35, '#8effff', 2, '#7bfeff28', 1, a.recall ? (t * 2) % 3 : 1)
        this.ring(a, 1.24, '#d5ffff', 1)
      }
      if (a.building) {
        const p = this.project(a, a.kind === 'seal' ? 1.85 : a.kind === 'engine' ? 3 : 4.05)
        this.glow(p.x, p.y, px * 1.37, color + '95')
        this.glow(p.x, p.y, px * 0.42, '#ffffffcb')
        if (a.atk) {
          if (this.ranges || this.hover === a || (a.team === -1 && dist(a, u) < 12)) {
            c.setLineDash([9, 5])
            this.ring(a, a.range, color + 'ba', 1.7, color + '10')
            c.setLineDash([])
          }
          if (a.target?.alive) this.line(a, a.target, color + 'bb', a.target === u ? 2.5 : 1, 3.8, 0.8)
        }
      }
      if (a.hit) {
        const p = this.project(a, 1)
        this.glow(p.x, p.y, px * 0.84, '#fff3b58c')
      }
    }
    if (u.alive) {
      if (this.ranges || this.indicator >= 0)
        this.ring(
          u,
          this.indicator >= 0 ? heroes[u.hero].skills[this.indicator].range || 3 : u.range,
          '#99fbffbc',
          1.6,
          '#66efff0d',
        )
      if (this.indicator >= 0) {
        const a = heroes[u.hero].skills[this.indicator],
          p = along(u, this.cursor, Math.min(a.range, dist(u, this.cursor)))
        if (['bolt', 'beam', 'cone', 'dash'].includes(a.kind))
          this.line(u, along(u, this.cursor, a.range), '#8afaff6b', a.radius * px * 1.56)
        else this.ring(p, a.radius, '#79ffff', 2, '#5fffff32')
      }
      if (u.dest) {
        this.ring(u.dest, 0.47, '#ccff72', 2.2)
        this.ring(u.dest, 0.22, '#d6ff8f', 2)
      }
      const arrow = this.project(u, 4.48)
      c.fillStyle = '#ecff93'
      c.strokeStyle = '#283c36'
      c.lineWidth = 2
      c.beginPath()
      c.moveTo(arrow.x - 7 * s, arrow.y)
      c.lineTo(arrow.x + 7 * s, arrow.y)
      c.lineTo(arrow.x, arrow.y + 7 * s)
      c.closePath()
      c.stroke()
      c.fill()
    }
    c.lineCap = 'round'
    for (const z of m.zones) {
      if (z.kind === 'field' && z.time > 0.66) continue
      const color = z.owner.team === 1 ? heroes[z.owner.hero].color : '#ff353d'
      if (z.kind === 'beam' || z.kind === 'cone') this.line(z.p, z.end, color + '70', px * z.r * 1.58)
      else {
        this.ring(z.p, z.r, color, 2, color + '50')
        this.ring(z.p, z.r * (1 - z.time / z.delay), '#fff6ce', 2)
      }
    }
    for (const a of m.missiles) {
      const col = a.skill ? heroes[a.owner.hero].color : a.owner.team === 1 ? '#57eaff' : '#ff6555'
      const p = this.project(a.p, 1.14),
        r = a.skill ? 0.32 : a.owner.building ? 0.24 : 0.125
      const tail = along(a.p, a.end, a.skill ? -2 : -0.88)
      this.line(tail, a.p, col + '96', px * r * 1.7, 1.14)
      this.line(tail, a.p, '#fff9b9', px * r * 0.5, 1.14)
      this.glow(p.x, p.y, r * px * 3, col)
      c.fillStyle = '#fffade'
      c.beginPath()
      c.arc(p.x, p.y, px * r * 0.76, 0, Math.PI * 2)
      c.fill()
    }
    this.bars = []
    for (const a of this.shown) if (a.kind !== 'hero' && (a.kind !== 'ward' || a.hp < a.max)) this.bar(a, m)
    for (const a of m.roster) if (this.shown.has(a)) this.bar(a, m)
    this.marks = this.marks.filter((a) => {
      a.age += elapsed
      const f = a.age / a.dur
      if (f >= 1) return false
      c.globalAlpha = Math.min(1, (1 - f) * 2)
      const p = this.project(a.p, 1)
      if (a.kind === 'text') this.label(a.text!, p.x + 18, p.y - 16 - f * 46, 17 * s, a.color)
      else if (a.kind === 'line' && a.to) {
        this.line(a.p, a.to, a.color + '65', a.size * px * 0.66 * (1 - f), 1)
        this.line(a.p, a.to, a.color, a.size * px * 0.16 * (1 - f), 1)
        this.line(a.p, a.to, '#fffae7', a.size * px * 0.064 * (1 - f), 1)
      } else {
        this.ring(a.p, a.size * (0.36 + 0.74 * f), a.color, 3 * (1 - f) + 0.5, a.color + '12')
        this.glow(p.x, p.y, px * a.size, a.color + '43')
        for (let n = 0; n < 9; n++) {
          const t = n * 2.4,
            r = px * a.size * f * (0.6 + (n % 3) * 0.21)
          c.fillStyle = n % 2 ? a.color : '#ffffd7'
          c.fillRect(p.x + Math.cos(t) * r, p.y + Math.sin(t) * r * 0.6 - f * 17, 3.6, 3.6)
        }
      }
      c.globalAlpha = 1
      return true
    })
    this.mini(m)
  }
  mini(m: Match) {
    const c = this.map
    c.clearRect(0, 0, 360, 224)
    c.save()
    c.translate(180, 112)
    c.scale(3.05, 3.05)
    c.rotate(-0.14)
    c.fillStyle = '#1e4845'
    c.beginPath()
    for (const [x, y] of [
      [-54, -13],
      [-36, -28],
      [36, -28],
      [54, -13],
      [54, 13],
      [36, 28],
      [-36, 28],
      [-54, 13],
    ])
      c.lineTo(x, y)
    c.closePath()
    c.fill()
    for (const l of [-1, 1]) {
      c.beginPath()
      for (let i = -47; i <= 47; i++) c.lineTo(i, laneZ(i, l))
      c.lineWidth = 4
      c.strokeStyle = '#8b8a68'
      c.stroke()
    }
    for (const p of bushes) {
      c.fillStyle = '#489466'
      c.fillRect(p.x - 2, p.z - 2, 4, 4)
    }
    for (const a of [...m.units, ...m.roster]) {
      if (!a.alive || !m.visible(a, 1)) continue
      const r =
        a.kind === 'hero'
          ? 2.85
          : a.kind === 'engine'
            ? 3
            : a.creep
              ? 0.85
              : a.kind === 'ward'
                ? 1.2
                : a.kind === 'boss'
                  ? 3
                  : 1.78
      c.fillStyle =
        a === m.player
          ? '#baff6a'
          : a.team === 1
            ? '#5beaff'
            : a.team === -1
              ? '#ff5965'
              : a.kind === 'camp'
                ? '#e3af69'
                : '#f492ff'
      c.beginPath()
      if (a.building) c.rect(a.x - r, a.z - r, r * 2, r * 2)
      else c.arc(a.x, a.z, r, 0, Math.PI * 2)
      c.fill()
      if (a.kind === 'hero') {
        c.lineWidth = 0.75
        c.strokeStyle = '#fff'
        c.stroke()
      }
    }
    c.beginPath()
    for (const [x, y] of [
      [0, 0],
      [1, 0],
      [1, 1],
      [0, 1],
    ]) {
      const p = this.ground(this.w * x, this.h * y)
      c.lineTo(p.x, p.z)
    }
    c.closePath()
    c.lineWidth = 0.56
    c.strokeStyle = '#ffffffb8'
    c.stroke()
    c.restore()
  }
  mapPoint(x: number, y: number) {
    const r = this.map.canvas.getBoundingClientRect(),
      a = (((x - r.left) * 360) / r.width - 180) / 3.05,
      b = (((y - r.top) * 224) / r.height - 112) / 3.05
    return pos(a * Math.cos(0.14) - b * Math.sin(0.14), a * Math.sin(0.14) + b * Math.cos(0.14))
  }
}
