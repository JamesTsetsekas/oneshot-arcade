import { clamp, angle, location, Pos, walls, visible, supports, tiers, dist } from './data'
import { Event, Match } from './sim'
const blue = '#53f3ff',
  red = '#ff6039',
  white = '#f7faf8',
  ink = '#091621e0',
  soft = '#baced6',
  gold = '#ffc34d'
export const clock = (s: number) =>
  String(Math.floor(Math.ceil(s) / 60)).padStart(2, '0') +
  ':' +
  String(Math.ceil(s) % 60).padStart(2, '0')
export class Hud {
  canvas = document.createElement('canvas')
  c = this.canvas.getContext('2d')!
  hit = -1
  kill = false
  head = false
  damage = -1
  reward = ''
  until = -1
  banner = ''
  end = -1
  constructor() {
    this.canvas.id = 'hud'
    document.body.append(this.canvas)
  }
  resize() {
    this.canvas.width = innerWidth
    this.canvas.height = innerHeight
  }
  reset() {
    this.hit = this.damage = this.until = this.end = -1
  }
  event(e: Event, m: Match) {
    if (e.who) return
    if (['kill', 'hit'].includes(e.type)) {
      this.hit = m.time
      this.kill = e.type === 'kill'
      this.head = !!e.value?.includes('HEADSHOT')
    }
    if (['kill', 'assist'].includes(e.type)) {
      this.reward = (e.type === 'kill' ? '+100    ELIMINATED   ' : '+50    ASSIST   ') + e.value
      this.until = m.time + 1.66
    }
    if (e.type === 'hurt') this.damage = m.time
    if (['support', 'ready'].includes(e.type)) {
      this.banner = e.value + '  /  ' + (e.type === 'ready' ? 'READY   [4]' : 'DEPLOYED')
      this.end = m.time + 2.1
    }
  }
  render(m: Match | null, fov: number, countdown: number) {
    const status = m ? (countdown ? 'Deploying' : clock(m.left)) : 'Station'
    if (this.canvas.ariaLabel !== status) this.canvas.ariaLabel = status
    const c = this.c,
      w = this.canvas.width,
      h = this.canvas.height
    c.resetTransform()
    c.clearRect(0, 0, w, h)
    if (!m) return
    const scale = h / 810,
      W = w / scale,
      X = W / 2,
      Y = 405,
      u = m.me
    c.scale(scale, scale)
    c.lineJoin = 'round'
    const rect = (x: number, y: number, a: number, b: number, color: string) => {
      c.fillStyle = color
      c.fillRect(x, y, a, b)
    }
    const line = (x: number, y: number, x2: number, y2: number, color: string, width = 2) => {
      c.beginPath()
      c.moveTo(x, y)
      c.lineTo(x2, y2)
      c.strokeStyle = color
      c.lineWidth = width
      c.stroke()
    }
    const poly = (points: number[], col: string) => {
      c.fillStyle = col
      c.beginPath()
      for (let i = 0; i < points.length; i += 2) c.lineTo(points[i], points[i + 1])
      c.closePath()
      c.fill()
    }
    const text = (
      s: string | number,
      x: number,
      y: number,
      size = 16,
      color = white,
      align: CanvasTextAlign = 'left',
      mono = false,
    ) => {
      c.font = mono ? '600 ' + size + 'px "IBM Plex Mono"' : '700 ' + size + 'px "Barlow Condensed"'
      c.textAlign = align
      c.textBaseline = 'middle'
      c.fillStyle = color
      c.shadowColor = '#000a'
      c.shadowBlur = 3
      c.shadowOffsetY = 1
      c.fillText(String(s).toUpperCase(), x, y)
      c.shadowBlur = c.shadowOffsetY = 0
    }
    const ring = (
      x: number,
      y: number,
      r: number,
      col: string,
      width = 1,
      start = 0,
      end = Math.PI * 2,
    ) => {
      c.beginPath()
      c.arc(x, y, r, start, end)
      c.lineWidth = width
      c.strokeStyle = col
      c.stroke()
    }
    const key = (s: string, x: number, y: number) => {
      rect(x, y, 23, 22, '#0c1822ed')
      text(s, x + 11, y + 11, 14, white, 'center', true)
    }
    const project = (p: Pos, dy = 0) => {
      const x = p.x - u.x,
        z = p.z - u.z,
        y = p.y - u.eye.y + dy,
        front = x * Math.sin(u.yaw) + z * Math.cos(u.yaw),
        side = x * Math.cos(u.yaw) - z * Math.sin(u.yaw)
      const depth = front * Math.cos(u.pitch) + y * Math.sin(u.pitch),
        k = 405 / Math.tan(fov / 2) / depth
      return depth > 1
        ? [X + side * k, Y - (y * Math.cos(u.pitch) - front * Math.sin(u.pitch)) * k]
        : null
    }
    const vignette = c.createRadialGradient(X, Y, 217, X, Y, W * 0.56)
    vignette.addColorStop(0, '#0b142000')
    vignette.addColorStop(1, '#08142369')
    c.fillStyle = vignette
    c.fillRect(0, 0, W, 810)
    if (!u.dead) {
      for (const v of m.units) {
        if (!v.id || v.dead) continue
        const p = project(v.eye, 0.49),
          d = dist(u, v)
        if (!p || d > 48 || !visible(u.eye, v.eye)) continue
        const [x, y] = p,
          col = v.team ? red : blue
        poly([x - 6, y, x + 6, y, x, y + 7], '#09152195')
        poly([x - 5, y, x + 5, y, x, y + 5], col)
        if (d < 28 || !v.team) {
          rect(x - 35, y - 21, 70, 19, '#0a182098')
          text(v.name, x, y - 12, 14, col, 'center')
        }
      }
      if (m.ping && m.pingLife > 0) {
        const p = project(m.ping, 0.3)
        if (p) {
          ring(p[0], p[1], 12, gold, 3)
          text('PING', p[0], p[1] - 24, 14, gold, 'center')
        }
      }
      for (const b of m.blasts) {
        const p = project(b, 0.4)
        if (!p) continue
        const col = m.units[b.owner].team ? red : gold
        ring(p[0], p[1], 13, col, 3)
        text('!', p[0], p[1], 19, col, 'center')
        if (b.kind === 2) text('MORTAR', p[0], p[1] - 25, 15, col, 'center')
      }
      if (u.sinceHit < 1 || u.hp < 44) {
        const g = c.createRadialGradient(X, Y, 160, X, Y, W * 0.51)
        g.addColorStop(0, '#9b000000')
        g.addColorStop(1, 'rgba(199,16,6,' + Math.max(0.8 - u.sinceHit, 0.85 - u.hp / 100) + ')')
        c.fillStyle = g
        c.fillRect(0, 0, W, 810)
      }
      if (m.time - this.damage < 1) {
        const a = angle(u.recap.yaw - u.yaw) - Math.PI / 2
        ring(X, Y, 99, '#ff3d1c', 7, a - 0.39, a + 0.39)
      }
      if (u.flash > 0) {
        c.globalAlpha = clamp(u.flash)
        rect(0, 0, W, 810, '#fcf6d9')
        c.globalAlpha = 1
      }
      const r = 10 + u.bloom * 550 + u.speed * 1.2 + u.kick * 6
      if (u.ads < 0.62 && !u.sprint && !u.reload) {
        for (const [a, b] of [
          [1, 0],
          [-1, 0],
          [0, 1],
          [0, -1],
        ]) {
          line(X + r * a, Y + r * b, X + (r + 10) * a, Y + (r + 10) * b, '#071621ac', 4)
          line(X + r * a, Y + r * b, X + (r + 10) * a, Y + (r + 10) * b, white, 2)
        }
      }
      ring(X, Y, 2, '#0009', 2.6)
      ring(X, Y, 1.2, u.ads > 0.6 ? '#ff2a16' : white, 2.5)
      if (m.time - this.hit < 0.21)
        for (const a of [-1, 1])
          for (const b of [-1, 1])
            line(
              X + a * 7,
              Y + b * 7,
              X + a * 17,
              Y + b * 17,
              this.kill ? red : this.head ? gold : white,
              3,
            )
      if (m.time < this.until) text(this.reward, X, Y + 76, 22, gold, 'center')
      if (m.time < this.end) text(this.banner, X, Y - 114, 24, blue, 'center')
      if (u.reload || u.count <= u.gun.cap * 0.25) {
        text(u.reload ? 'RELOADING' : '[ R ]  RELOAD', X, Y + 115, 17, white, 'center')
        if (u.reload) {
          rect(X - 47, Y + 131, 94, 3, ink)
          rect(X - 47, Y + 131, 94 * (1 - u.reload / u.duration), 3, blue)
        }
      }
    }
    // Rotating radar
    c.save()
    c.translate(125, 124)
    ring(0, 0, 95, '#d8f7ff90', 1.5)
    ring(0, 0, 91, '#0c1e29aa', 6)
    c.beginPath()
    c.arc(0, 0, 89, 0, Math.PI * 2)
    c.clip()
    rect(-91, -91, 182, 182, '#091823d9')
    const k = 2.85
    c.save()
    c.rotate(-u.yaw)
    c.translate(-u.x * k, u.z * k)
    for (let i = -80; i <= 80; i += 8) {
      rect(i * k, -250, 0.8, 500, '#bcefff16')
      rect(-250, i * k, 500, 0.8, '#bcefff16')
    }
    for (const b of walls) {
      const x = (b.x - b.w / 2) * k,
        y = (-b.z - b.d / 2) * k
      rect(x, y, b.w * k, b.d * k, b.h < 1.4 ? '#425462' : '#657987')
      rect(x + 1, y + 1, b.w * k - 2, b.d * k - 2, '#455865')
    }
    for (const v of m.units) {
      if (v.dead || !v.id || (v.team && !(v.reveal > 0 || m.radar[0] % 3 > 1.6))) continue
      const x = v.x * k,
        y = -v.z * k
      if (v.team) {
        rect(x - 3, y - 3, 7, 7, red)
        ring(x, y, 6, red, 1)
      } else {
        c.save()
        c.translate(x, y)
        c.rotate(v.yaw)
        poly([0, -6, 4, 5, 0, 3, -4, 5], blue)
        c.restore()
      }
    }
    if (m.ping && m.pingLife > 0) ring(m.ping.x * k, -m.ping.z * k, 5, gold, 2)
    c.restore()
    poly([0, 0, -82, -85, 82, -85], '#9cdcff1d')
    ring(0, 0, 47, '#def7ff30')
    poly([0, -9, 7, 7, 0, 4, -7, 7], white)
    c.restore()
    text('N', 125 - 97 * Math.sin(u.yaw), 124 - 97 * Math.cos(u.yaw), 15, white, 'center', true)
    rect(37, 230, 176, 28, ink)
    text(location(u.x, u.z), 125, 244, 14, white, 'center', true)
    const active = m.radar[0] ? 'SWEEP ONLINE' : m.uplink[0] ? 'UPLINK ACTIVE' : ''
    if (active) text(active, 125, 277, 16, blue, 'center')
    // Match clock and team score
    poly([X - 177, 23, X + 177, 23, X + 156, 78, X - 156, 78], ink)
    for (const s of [-1, 1]) {
      const col = s < 0 ? blue : red,
        n = m.score[+(s > 0)]
      text(n, X + s * 94, 49, 39, col, 'center')
      for (let i = 0; i < 3; i++) {
        const x = X + s * (131 + i * 9)
        poly([x, 40, x + 5, 40, x - 2, 59, x - 7, 59], col)
      }
      rect(X + s * 56, 74, s * 102, 4, '#ffffff29')
      rect(X + s * 56, 74, (s * 102 * n) / m.goal, 4, col)
    }
    rect(X - 54, 23, 108, 55, '#0a1119')
    text(clock(m.left), X, 50, 23, white, 'center', true)
    rect(X - 70, 78, 140, 24, '#0a1119b0')
    text(m.overtime ? 'SUDDEN DEATH' : 'FIRST TO ' + m.goal, X, 90, 13, white, 'center', true)
    let fy = 37
    for (const f of m.feed) {
      if (m.time - f.time > 5.2) continue
      const a = m.units[f.by],
        b = m.units[f.victim]
      rect(W - 316, fy - 13, 281, 26, '#0a1826ab')
      text(a.name, W - 305, fy, 16, a.team ? red : blue)
      text(f.gun, W - 177, fy, 13, white, 'center')
      text(b.name, W - 46, fy, 16, b.team ? red : blue, 'right')
      fy += 30
    }

    if (u.dead) {
      rect(0, 0, W, 810, '#130e18a1')
      rect(X - 283, 485, 566, 177, ink)
      rect(X - 283, 485, 566, 4, red)
      text('ELIMINATED BY', X - 258, 516, 14, red, 'left', true)
      text(m.units[u.recap.by].name, X - 258, 554, 40)
      text(u.recap.gun + '   /   ' + u.recap.distance + ' M', X + 255, 550, 21, white, 'right')
      text(
        'DAMAGE    ' +
          u.log
            .slice(-6)
            .map((d) => d.amount)
            .join('  +  '),
        X - 258,
        593,
        14,
        soft,
        'left',
        true,
      )
      text('[ M ]   CHANGE LOADOUT', X - 258, 632, 16, white)
      text('RESPAWN   ' + u.dead.toFixed(1), X + 255, 632, 18, blue, 'right', true)
      const a = u.recap.yaw - u.yaw - Math.PI / 2
      ring(X, Y, 66, red, 6, a - 0.45, a + 0.45)
      return
    }
    // Vital and equipment strip
    const gradient = c.createLinearGradient(0, 634, 0, 810)
    gradient.addColorStop(0, '#06121e00')
    gradient.addColorStop(1, '#020910cb')
    c.fillStyle = gradient
    c.fillRect(0, 634, W, 176)
    rect(39, 709, 25, 8, blue)
    rect(47.5, 700, 8, 26, blue)
    text(Math.ceil(u.hp), 77, 712, 47, u.hp < 35 ? red : white)
    text(u.shield ? 'PROTECTED' : 'VECTOR   /   01', 40, 774, 13, blue, 'left', true)
    for (let i = 0; i < 10; i++) {
      rect(40 + i * 21, 743, 18, 9, '#ffffff42')
      rect(40 + i * 21, 743, 18 * clamp((u.hp - i * 10) / 10), 9, u.hp < 35 ? red : blue)
    }
    for (let i = 0; i < 2; i++) {
      const x = 286 + i * 72
      key(i ? 'Q' : 'G', x, 738)
      const color = u.grenades[i] ? white : '#ffffff5b'
      if (i) {
        rect(x + 6, 701, 12, 26, color)
        rect(x + 3, 706, 18, 4, ink)
        rect(x + 3, 718, 18, 4, ink)
      } else {
        ring(x + 12, 716, 8, color, 7)
        rect(x + 9, 699, 7, 8, color)
        line(x + 14, 701, x + 24, 709, color, 3)
      }
      text(u.grenades[i], x + 32, 719, 22, color)
    }
    const ax = W - 40
    text(u.gun.name, ax, 672, 24, white, 'right')
    text(u.count, ax - 85, 718, 65, u.count < u.gun.cap * 0.24 ? gold : white, 'right')
    text('/ ' + u.reserve[u.slot], ax, 728, 23, soft, 'right', true)
    for (let i = 0; i < u.gun.cap; i++)
      rect(
        ax - 210 + (i * 210) / u.gun.cap,
        751,
        210 / u.gun.cap - 1.45,
        7,
        i < u.count ? white : '#ffffff40',
      )
    text(u.gun.auto && !u.semi ? 'AUTO' : 'SEMI', ax, 777, 13, white, 'right', true)
    text(u.slot ? '02   /   SIDEARM' : '01   /   PRIMARY', ax - 209, 777, 13, soft, 'left', true)
    const action = u.ready[u.selected],
      n = action ? u.selected : Math.min(2, tiers.filter((t) => u.momentum >= t).length)
    rect(ax - 211, 555, 211, 61, '#091621ca')
    rect(ax - 211, 555, 4, 61, action ? gold : blue)
    text(
      'MOMENTUM   ' + u.momentum + ' / ' + tiers[n],
      ax - 196,
      572,
      12,
      action ? gold : blue,
      'left',
      true,
    )
    text(supports[n], ax - 196, 596, 18)
    if (action) {
      key('3', ax - 60, 576)
      key('4', ax - 31, 576)
    }
    for (let i = 0; i < 8; i++)
      rect(ax - 211 + i * 26.5, 619, 24, 4, u.momentum > i ? gold : '#ffffff65')
    if (countdown > 0) {
      rect(X - 152, 238, 304, 94, ink)
      text('TEAM CLASH   /   DEPLOYING', X, 263, 15, blue, 'center', true)
      text(Math.ceil(countdown), X, 300, 44, white, 'center')
    }
  }
}
