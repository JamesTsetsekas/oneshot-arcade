import * as T from 'three'
import { mat, model, Kit, mint } from './models'
import { landscape } from './terrain'
import { type Match, Entity, time } from './sim'
import { type Point, pos, dist, clamp, terrain } from './world'
import { def } from './data'
export const colors = ['#ffb540', '#d18aff', '#4af4ea', '#ff6175']
const v = new T.Vector3(),
  ray = new T.Raycaster(),
  floor = new T.Plane(new T.Vector3(0, 1, 0), 0)
export class View {
  gl: T.WebGLRenderer
  scene = new T.Scene()
  cam = new T.PerspectiveCamera(44, 1, 0.3, 300)
  sun = new T.DirectionalLight(0xffe4c8, 2.66)
  x = 24.6
  z = 103
  zoom = 25
  height = 25
  w = 0
  h = 0
  scale = 1
  shadows = true
  ctx: CanvasRenderingContext2D
  fog = new T.DataTexture(new Uint8Array(128 * 128), 128, 128, T.RedFormat)
  meshes = new Map<number, T.Mesh>()
  shades = new Map<number, T.Mesh>()
  blob: T.MeshBasicMaterial
  disc = new T.PlaneGeometry(1, 1)
  cargo: T.InstancedMesh
  preview = new T.Mesh(undefined, new T.MeshBasicMaterial({ transparent: true, opacity: 0.52 }))
  portraits = new Map<number, string>()
  lastFog = -1
  constructor(
    canvas: HTMLCanvasElement,
    public overlay: HTMLCanvasElement,
  ) {
    this.gl = new T.WebGLRenderer({
      canvas,
      antialias: true,
      alpha: true,
      powerPreference: 'high-performance',
    })
    this.ctx = overlay.getContext('2d')!
    this.gl.shadowMap.enabled = true
    this.gl.shadowMap.type = T.PCFSoftShadowMap
    this.scene.background = new T.Color(0x101627)
    this.scene.add(new T.HemisphereLight(0xd7e7ff, 0x967ba4, 1.58), this.sun, this.sun.target)
    this.sun.castShadow = true
    this.sun.shadow.mapSize.set(2048, 2048)
    Object.assign(this.sun.shadow.camera, { left: -35, right: 35, top: 35, bottom: -35, near: 1, far: 150 })
    this.sun.shadow.camera.updateProjectionMatrix()
    this.sun.shadow.normalBias = 0.038
    this.sun.shadow.bias = -0.00022
    this.fog.magFilter = this.fog.minFilter = T.LinearFilter
    landscape(this.scene)
    this.scene.traverse((o) => {
      if (o instanceof T.Mesh) {
        o.material.onBeforeCompile = (s: T.WebGLProgramParametersWithUniforms) => {
          s.uniforms.sight = { value: this.fog }
          s.vertexShader =
            'varying vec2 coord;\n' +
            s.vertexShader.replace(
              '#include <project_vertex>',
              '#include <project_vertex>\ncoord=(modelMatrix*vec4(transformed,1.)).xz/128.;',
            )
          s.fragmentShader =
            'uniform sampler2D sight;varying vec2 coord;\n' +
            s.fragmentShader.replace(
              '#include <opaque_fragment>',
              `
 float lightness=texture2D(sight,coord).r;
 float edge=smoothstep(0.,.06,min(min(coord.x,coord.y),min(1.-coord.x,1.-coord.y)));
 vec3 haze=vec3(.007,.012,.031);
 outgoingLight=mix(haze,outgoingLight,.075+lightness*.925);
 outgoingLight=mix(haze,outgoingLight,edge);
 #include <opaque_fragment>`,
            )
        }
      }
    })
    const tex = document.createElement('canvas')
    tex.width = tex.height = 96
    const c = tex.getContext('2d')!,
      g = c.createRadialGradient(48, 48, 1, 48, 48, 48)
    g.addColorStop(0, '#000010ff')
    g.addColorStop(0.46, '#030418bd')
    g.addColorStop(1, '#06082200')
    c.fillStyle = g
    c.fillRect(0, 0, 96, 96)
    this.blob = new T.MeshBasicMaterial({
      map: new T.CanvasTexture(tex),
      transparent: true,
      depthWrite: false,
    })
    const bag = new Kit()
    bag.gem(mint, 0, 0, 0, 0.36, 0.54, 0.36, 0, 0, 0, 2.2)
    this.cargo = new T.InstancedMesh(bag.finish(), mat, 256)
    this.cargo.frustumCulled = false
    this.scene.add(this.cargo, this.preview)
    this.resize()
  }
  clear() {
    for (const a of this.meshes.values()) this.scene.remove(a)
    for (const a of this.shades.values()) this.scene.remove(a)
    this.meshes.clear()
    this.shades.clear()
    this.lastFog = -1
  }
  resize() {
    this.w = innerWidth
    this.h = innerHeight
    this.cam.aspect = this.w / this.h
    this.cam.updateProjectionMatrix()
    this.gl.setPixelRatio(Math.min(1.5, devicePixelRatio) * this.scale)
    this.gl.setSize(this.w, this.h, false)
    const d = Math.min(2, devicePixelRatio)
    this.overlay.width = this.w * d
    this.overlay.height = this.h * d
    this.ctx.setTransform(d, 0, 0, d, 0, 0)
  }
  portrait(f: number, k: number) {
    const key = f * 100 + k
    if (this.portraits.has(key)) return this.portraits.get(key)!
    const sc = new T.Scene(),
      g = model(f, k),
      mid = g.boundingSphere!.center,
      r = g.boundingSphere!.radius
    const obj = new T.Mesh(
      g,
      new T.MeshLambertMaterial({ vertexColors: true, flatShading: true, side: T.DoubleSide }),
    )
    sc.add(obj)
    const dir = new T.DirectionalLight(0xfff2db, 3)
    dir.position.set(3, 7, 3)
    sc.add(dir, new T.HemisphereLight(0xcde3ff, 0xa38bab, 1.9))
    const cam = new T.OrthographicCamera(-r, r, r, -r, 0.1, 100)
    cam.position.set(5, 4, 7).add(mid)
    cam.lookAt(mid)
    const target = new T.WebGLRenderTarget(256, 256, { samples: 4 })
    target.texture.colorSpace = T.SRGBColorSpace
    this.gl.setRenderTarget(target)
    this.gl.render(sc, cam)
    const buf = new Uint8Array(256 * 256 * 4)
    this.gl.readRenderTargetPixels(target, 0, 0, 256, 256, buf)
    this.gl.setRenderTarget(null)
    const canvas = document.createElement('canvas')
    canvas.width = canvas.height = 256
    const ctx = canvas.getContext('2d')!
    const out = ctx.createImageData(256, 256)
    for (let i = 0; i < 256; i++) out.data.set(buf.subarray(i * 1024, (i + 1) * 1024), (255 - i) * 1024)
    ctx.putImageData(out, 0, 0)
    target.dispose()
    obj.material.dispose()
    const url = canvas.toDataURL()
    this.portraits.set(key, url)
    return url
  }
  project(p: Point, y = 0) {
    v.set(p.x, y, p.z).project(this.cam)
    return pos((v.x + 1) * 0.5 * this.w, (1 - v.y) * 0.5 * this.h)
  }
  ground(x: number, y: number) {
    ray.setFromCamera(new T.Vector2((x / this.w) * 2 - 1, 1 - (y / this.h) * 2), this.cam)
    ray.ray.intersectPlane(floor, v)
    return pos(clamp(v.x), clamp(v.z))
  }
  pick(m: Match, p: Point) {
    let score = Infinity,
      hit: Entity | undefined
    for (const a of m.entities)
      if (m.visible(a)) {
        const u = this.project(a, a.unit ? 0.75 : a.r * 0.6),
          w = this.project(pos(a.x + a.r, a.z))
        const d = dist(u, p) / Math.max(13, Math.abs(w.x - u.x) * 1.24)
        if (d < 1.08 && d < score) {
          hit = a
          score = d
        }
      }
    return hit
  }
  position(dt: number) {
    this.x = clamp(this.x, 5, 123)
    this.z = clamp(this.z, 5, 123)
    this.height += (this.zoom - this.height) * (1 - Math.exp(-dt * 11))
    this.cam.position.set(this.x, this.height, this.z + this.height / Math.tan((55 * Math.PI) / 180))
    this.cam.lookAt(this.x, 0, this.z)
    this.cam.updateMatrixWorld()
    this.sun.position.set(this.x - 28, 51, this.z + 25)
    this.sun.target.position.set(this.x, 0, this.z)
  }
  render(
    m: Match,
    alpha: number,
    now: number,
    selection: number[],
    hover: number,
    build: number,
    aim: Point,
    debug: boolean,
    menu = false,
  ) {
    const t = m.tick + alpha,
      c = this.ctx
    if (this.lastFog !== Math.floor(m.tick / 5)) {
      this.lastFog = Math.floor(m.tick / 5)
      const data = this.fog.image.data as Uint8Array
      for (let i = 0; i < data.length; i++) data[i] = m.fog[0][i] === 2 ? 255 : m.fog[0][i] === 1 ? 70 : 4
      this.fog.needsUpdate = true
    }
    c.clearRect(0, 0, this.w, this.h)
    this.sun.castShadow = this.shadows
    for (const [id, obj] of this.meshes) {
      obj.visible = false
      this.shades.get(id)!.visible = false
      if (!m.ids.has(id) && !m.memory[0].has(id)) {
        this.scene.remove(obj, this.shades.get(id)!)
        this.meshes.delete(id)
        this.shades.delete(id)
      }
    }
    const visible: Entity[] = []
    this.cargo.count = 0
    for (const e of [...m.entities, ...Array.from(m.memory[0].values()).filter((e) => !m.see(0, e))]) {
      const ghost = e.side === 1 && !m.see(0, e)
      if (ghost && m.memory[0].get(e.id) !== e) continue
      if (
        e.side === -1 &&
        e.k === 1 &&
        m.entities.some((b) => b.side >= 0 && b.k === 5 && dist(b, e) < 1 && m.visible(b))
      )
        continue
      if (Math.abs(e.x - this.x) > this.height * 2 || Math.abs(e.z - this.z) > this.height * 1.6) continue
      let obj = this.meshes.get(e.id)
      if (!obj) {
        obj = new T.Mesh(model(e.f, e.k), mat)
        obj.castShadow = true
        obj.receiveShadow = true
        this.meshes.set(e.id, obj)
        const sh = new T.Mesh(this.disc, this.blob)
        sh.rotation.x = -Math.PI / 2
        this.shades.set(e.id, sh)
        this.scene.add(obj, sh)
      }
      obj.visible = true
      const x = e.old.x + (e.x - e.old.x) * alpha,
        z = e.old.z + (e.z - e.old.z) * alpha
      const h = e.hover
        ? 0.98 + Math.sin(now * 3) * 0.12
        : e.unit && e.moving
          ? 0.055 * (1 + Math.sin(t * 0.78))
          : 0
      obj.position.set(x, h, z)
      obj.scale.y = 0.15 + 0.85 * e.built
      const a = e.unit ? e.angle : e.side < 0 ? e.id * 1.87 : e.f ? 0.3 : e.k === 0 ? -0.35 : -0.17
      if (e.unit)
        obj.rotation.y += Math.atan2(Math.sin(a - obj.rotation.y), Math.cos(a - obj.rotation.y)) * 0.38
      else obj.rotation.y = a
      obj.rotation.x = e.unit && m.tick - e.lastShot < 4 ? -0.12 : 0
      obj.rotation.z = e.unit && e.moving ? 0.05 * Math.sin(t * 0.7) : 0
      if (e.cargo) {
        this.cargo.setMatrixAt(this.cargo.count++, new T.Matrix4().makeTranslation(x, 1.38, z))
      }
      const sh = this.shades.get(e.id)!
      sh.visible = m.see(0, e)
      sh.scale.setScalar(e.r * 3.8)
      sh.position.set(x, 0.035, z)
      const p = this.project(e)
      if (p.x > -120 && p.x < this.w + 120 && p.z > -90 && p.z < this.h + 180) visible.push(e)
    }
    this.cargo.instanceMatrix.needsUpdate = true
    this.preview.visible = build >= 0
    if (build >= 0) {
      this.preview.geometry = model(m.human, build)
      this.preview.position.set(aim.x, 0.05, aim.z)
      this.preview.material.color.set(m.site(0, build, aim) ? '#ff4359' : '#73ffbf')
    }
    this.gl.render(this.scene, this.cam)
    const ring = (p: Point, r: number, color: string, width = 1, dash = false, arc = false) => {
      c.strokeStyle = color
      c.lineWidth = width
      if (dash) c.setLineDash([6, 6])
      c.beginPath()
      for (let i = 0; i <= 64; i++) {
        const a = i * 0.098175,
          q = this.project(pos(p.x + Math.sin(a) * r, p.z + Math.cos(a) * r), 0.09)
        if (arc && i > 23 && i <= 41) c.moveTo(q.x, q.z)
        else c.lineTo(q.x, q.z)
      }
      c.stroke()
      c.setLineDash([])
    }
    const beam = (a: Point, b: Point, h: number, y: number, col: string, width = 2) => {
      const p = this.project(a, h),
        q = this.project(b, y)
      c.beginPath()
      c.moveTo(p.x, p.z)
      c.lineTo(q.x, q.z)
      c.strokeStyle = col
      c.lineWidth = width
      c.stroke()
    }
    function glow(p: Point, r: number, color: string) {
      const grad = c.createRadialGradient(p.x, p.z, 0, p.x, p.z, r)
      grad.addColorStop(0, color + 'cf')
      grad.addColorStop(0.3, color + '6b')
      grad.addColorStop(1, color + '00')
      c.fillStyle = grad
      c.fillRect(p.x - r, p.z - r, 2 * r, 2 * r)
    }
    const tag = (p: Point, s: string, col: string) => {
      c.font = 'bold 12px "IBM Plex Sans"'
      c.textAlign = 'center'
      const w = c.measureText(s).width
      c.fillStyle = '#07101cdd'
      c.fillRect(p.x - w / 2 - 7, p.z - 14, w + 14, 21)
      c.fillStyle = col
      c.fillText(s, p.x, p.z)
    }
    if (debug) {
      for (let i = 0; i < terrain.length; i++)
        if (m.nav.cells[i]) {
          const p = this.project(pos((i % 128) + 0.5, Math.floor(i / 128) + 0.5))
          c.fillStyle = terrain[i] ? '#ff706780' : '#5cfaff90'
          c.fillRect(p.x - 4, p.z - 4, 8, 8)
        }
    }
    const accent = colors[m.human]
    if (build >= 0) {
      ring(aim, def(m.human, build).r + 0.3, m.site(0, build, aim) ? '#ff5360' : '#50ffbd', 2)
      if (build === 4) ring(aim, 10, accent, 1, true)
    }
    for (const e of visible) {
      const sel = selection.includes(e.id),
        over = hover === e.id
      const col = e.f < 0 ? colors[2] : e.side ? '#ff657c' : accent
      const obj = this.meshes.get(e.id)!,
        p = pos(obj.position.x, obj.position.z)
      if (!m.see(0, e)) {
        if (e.side === 1 && !e.unit && over) tag(this.project(p, 3), 'Last seen ' + time(e.hit), '#aeb4cd')
        continue
      }
      if (build >= 0 && !e.side && e.k < 2) ring(p, 16, accent + 'aa', 1, true)
      c.globalCompositeOperation = 'lighter'
      if (e.f < 0 && e.k < 2)
        glow(
          this.project(p, e.k ? 0.57 : 1.38),
          (this.h * (e.k ? 1.74 : 1.5)) / this.height,
          e.k ? '#b345ff' : '#00aea5',
        )
      if (e.side >= 0 && e.k === 0)
        glow(this.project(e, 4), (this.h * 2.8) / this.height, e.f ? '#b144ff' : '#ff7c0b')
      if (e.k === 6 && e.orders.length) {
        const dest = m.ids.get(e.orders[0].target!)
        if (
          dest &&
          ((e.gather > 0 && !e.cargo) || (e.orders[0].op === 'work' && !e.moving)) &&
          dist(p, dest) < dest.r + 1.9
        ) {
          const color = e.gather ? '#55fff9' : '#ffb22e'
          beam(p, dest, 0.82, 1.07, color, 1.45)
          glow(this.project(p, 0.85), 10 + Math.sin(now * 25) * 4, color)
        }
      }
      if (t - e.hit < 3) glow(this.project(p, 0.94), 28, '#ff6b4c')
      c.globalCompositeOperation = 'source-over'
      if (menu) continue
      if (sel || over || e.braced)
        ring(p, e.r * 1.18 + 0.16, sel ? col : '#ffffffad', sel ? 2 : 1.3, e.braced, !e.unit)
      else if (e.side === 1) ring(p, e.r + 0.14, '#ff637b99', 1.4)
      if (e.side < 0 && e.k === 2) {
        ring(p, 3.95, e.owner < 0 ? '#f8ebac99' : colors[e.owner ? 1 - m.human : m.human], 1.5, true)
        if (e.channel) tag(this.project(e, 5), 'Link ' + Math.round(Math.abs(e.channel) / 0.6) + '%', accent)
      }
      if (sel && selection.length <= 10) {
        let from = p
        for (const order of e.rally ? [e.rally] : e.orders) {
          if (order.op === 'mine' || order.op === 'hold') continue
          const q = m.ids.get(order.target ?? -1)
          const end = q && m.visible(q) ? q : order
          c.setLineDash([5, 6])
          beam(from, end, 0.1, 0.1, order.op === 'attack' ? '#ff637b' : accent + '99', 1.45)
          c.setLineDash([])
          ring(end, 0.35, accent, 1.5)
          from = end
        }
      }
      if (e.side >= 0 && (sel || over || e.hp < e.d.hp - 0.1 || !e.active || e.queue.length)) {
        const top = this.project(
          p,
          (obj.geometry.boundingSphere!.center.y + obj.geometry.boundingSphere!.radius * 0.94) * obj.scale.y +
            obj.position.y +
            0.3,
        )
        const w = e.unit ? 35 : Math.round(52 + e.r * 12),
          x = Math.round(top.x - w / 2),
          z = Math.round(top.z)
        c.fillStyle = '#08101bf5'
        c.fillRect(x - 2, z - 2, w + 4, e.active && !e.queue.length ? 8 : 13)
        c.fillStyle = e.hp / e.d.hp < 0.3 ? '#ff6553' : e.side ? '#ff657b' : '#54edbd'
        c.fillRect(x, z, (w * e.hp) / e.d.hp, 4)
        c.fillStyle = '#071b2688'
        for (let i = 10; i < w; i += 10) c.fillRect(x + i, z, 1, 4)
        if (!e.active || e.queue.length) {
          c.fillStyle = accent
          c.fillRect(x, z + 6, w * (e.active ? e.queue[0].t / (e.queue[0].d.seconds * 20) : e.built), 3)
        }
      }
    }
    for (const q of m.shots) {
      const frac = clamp((t - q.start) / (q.end - q.start), 0, 1)
      const p = pos(q.a.x + (q.b.x - q.a.x) * frac, q.a.z + (q.b.z - q.a.z) * frac)
      if (!m.see(0, p)) continue
      const h = 1 + (q.k === 11 ? 5 * Math.sin(frac * Math.PI) : 0),
        color = q.f ? '#e285ff' : '#ffb233'
      c.globalCompositeOperation = 'lighter'
      beam(pos(p.x - (q.b.x - q.a.x) * 0.16, p.z - (q.b.z - q.a.z) * 0.16), p, h, h, color, 2.7)
      glow(this.project(p, h), q.k === 11 ? 23 : 12, color)
      c.globalCompositeOperation = 'source-over'
      if (q.k === 11) ring(q.b, 2.6, '#ff826998', 2, true)
    }
    for (const e of m.fx) {
      const a = (t - e.t) / 20
      c.globalAlpha = clamp(1 - a, 0, 1)
      if (e.type === 'credit') {
        c.font = 'bold 12px "IBM Plex Sans"'
        const p = this.project(e, 1.6 + a)
        c.fillStyle = '#8cfff1'
        c.textAlign = 'center'
        c.fillText('+12', p.x, p.z)
      } else if (e.type === 'pulse') ring(e, e.r * a * 2, colors[e.f], 2)
      else if (e.type === 'death') {
        ring(e, 0.3 + a * 3 * e.r, '#ffb269', 2)
        glow(this.project(e, 0.6), e.r * 48, '#ff8139')
        for (let i = 0; i < 12; i++) {
          const p = this.project(
            pos(e.x + Math.sin(i * 7) * a * e.r * 2, e.z + Math.cos(i * 7) * a * e.r * 2),
            a * (1 - a) * 8,
          )
          c.fillStyle = i % 2 ? '#ffc46a' : '#463348'
          c.fillRect(p.x, p.z, 5, 5)
        }
      } else if (a < 0.22) glow(this.project(e, 1), 20, e.f ? '#ff9fff' : '#ffa21d')
      c.globalAlpha = 1
    }
  }
}
