import { Match, Entity, type Input, type Order, nearest, time } from './sim'
import { View } from './view'
import { home, clamp, pos, dist, terrain, type Point } from './world'
import { Sound } from './audio'
import { name, products } from './data'
type RecordGame = {
  human: number
  level: number
  tutorial: boolean
  log: Input[]
  ticks: number
  hashes: number[]
  winner: number
}
type Profile = {
  history: { win: boolean; tick: number; f: number }[]
  replay?: RecordGame
  guide: boolean
  edge: boolean
  scale: number
  shadows: boolean
  speed: number
  volume: number
  music: number
  keys: Record<string, string>
}
const defaults = (): Profile => ({
  history: [],
  guide: false,
  edge: false,
  scale: 1,
  shadows: true,
  speed: 1,
  volume: 0.5,
  music: 0.18,
  keys: {
    march: 'a',
    stop: 's',
    hold: 'h',
    patrol: 'p',
    follow: 'g',
    focus: 'f',
    ability: 'q',
    build: 'b',
    rally: 'r',
    army: 'x',
    worker: 'i',
  },
})
function load() {
  try {
    const p = JSON.parse(localStorage.getItem('shardfront-v1') || 'null')
    if (p && Array.isArray(p.history) && p.keys) {
      if (!Number.isFinite(p.scale) || !Number.isFinite(p.speed)) Object.assign(p, { scale: 1, speed: 1 })
      if (
        p.replay &&
        (!Array.isArray(p.replay.log) || !Array.isArray(p.replay.hashes) || !Number.isInteger(p.replay.ticks))
      )
        delete p.replay
      return { ...defaults(), ...p, keys: { ...defaults().keys, ...p.keys } } as Profile
    }
  } catch {}
  return defaults()
}
export const helpKeys: Record<string, string> = {
  march: 'Attack move',
  stop: 'Stop',
  hold: 'Hold',
  patrol: 'Patrol',
  follow: 'Guard',
  focus: 'Focus',
  ability: 'Ability',
  build: 'Build',
  rally: 'Rally',
  army: 'Army',
  worker: 'Idle worker',
}
export const tasks = [
  ['select', 'Select your scout', 'Click the scout beside your headquarters.'],
  ['move', 'Move your scout', 'Right-click open ground to move.'],
  ['mine', 'Assign a miner', 'Select a worker, then right-click a teal ore seam.'],
  ['built2', 'Establish production', 'Select a worker, choose Build (B), then place your army building.'],
  ['built5', 'Extract flux', 'Use a worker to place a Flux Tap on the purple vent.'],
  ['built1', 'Expand supply', 'Place a supply structure near your base.'],
  ['troop', 'Train a fighter', 'Select your production building and train basic troops.'],
  ['group', 'Create a group', 'Press X to select your army, then Ctrl + 1.'],
  ['ability', 'Activate a skill', 'Select a fighter and press Q. Toggle a stationary stance off to move.'],
  ['march', 'Advance', 'Press X, then A and click a location on the minimap.'],
  ['victory', 'Destroy the enemy HQ', 'Train reinforcements. Attack the red marker in the northeast.'],
]
export class Game {
  m = new Match(0, 0)
  view: View
  sound = new Sound()
  profile = load()
  page: 'lobby' | 'match' | 'pause' | 'result' = 'lobby'
  modal = ''
  level = 1
  human = 0
  guide = false
  selection: number[] = []
  groups: number[][] = Array.from({ length: 10 }, () => [])
  hover = 0
  mouse = pos(-1, -1)
  aim = pos(0, 0)
  mode: Order | '' = ''
  build = -1
  palette = false
  debug = false
  keys = new Set<string>()
  listen = ''
  sub = -1
  pending = new Map<string, { action: string; start: number }>()
  drag?: Point
  pan?: Point
  ping?: Point & { t: number; color: string }
  lastGroup = ''
  lastGroupAt = 0
  notify = () => {}
  last = 0
  acc = 0
  lastUI = 0
  fps = 60
  speed = 1
  playing?: RecordGame
  cursor = 0
  follow = true
  error = ''
  storageWarning = ''
  constructor(canvas: HTMLCanvasElement, overlay: HTMLCanvasElement) {
    this.view = new View(canvas, overlay)
    this.settings()
    this.input(canvas)
    document.addEventListener('visibilitychange', () => {
      if (document.hidden && this.page === 'match') this.pause()
    })
    window.addEventListener('resize', () => this.view.resize())
    this.lobby(0)
    requestAnimationFrame(this.frame)
  }
  settings() {
    const p = this.profile
    this.sound.music = p.music
    this.sound.volume = p.volume
    this.view.shadows = p.shadows
    if (this.view.scale !== p.scale) {
      this.view.scale = p.scale
      this.view.resize()
    }
  }
  save() {
    this.settings()
    try {
      localStorage.setItem('shardfront-v1', JSON.stringify(this.profile))
    } catch {
      this.storageWarning = 'Storage unavailable • Progress will last this session'
    }
    this.notify()
  }
  get selected() {
    return this.selection.map((id) => this.m.ids.get(id)).filter((e): e is Entity => !!e)
  }
  get first() {
    return this.selected[0]
  }
  get tutorial() {
    return tasks.find(([key]) => !this.m.flags.has(key))
  }
  get goal() {
    return 'Destroy the enemy ' + name(1 - this.m.human, 0)
  }
  get army() {
    return this.m.entities.filter((e) => !e.side && e.k >= 8)
  }
  get workers() {
    return this.m.entities.filter((e) => !e.side && e.k === 6)
  }
  lobby(f = this.human) {
    this.human = f
    this.m = new Match(f, 0, true)
    this.view.clear()
    this.page = 'lobby'
    this.modal = ''
    this.playing = undefined
    this.view.x = 17.6
    this.view.z = 102
    this.view.zoom = this.view.height = 14.5
    this.selection = []
    this.keys.clear()
    this.pending.clear()
    this.cancel()
    this.notify()
  }
  start(guide = false, replay?: RecordGame) {
    this.sound.init()
    this.sound.ui('select')
    this.sound.last = -1
    this.playing = replay
    this.follow = true
    this.cursor = 0
    if (replay) {
      this.human = replay.human
      this.level = replay.level
      guide = replay.tutorial
    }
    this.m = new Match(this.human, guide ? 0 : this.level, guide)
    this.view.clear()
    this.page = 'match'
    this.guide = guide
    this.modal = ''
    this.groups = Array.from({ length: 10 }, () => [])
    this.view.x = 23.5
    this.view.z = 103.8
    this.view.zoom = this.view.height = 25
    this.acc = 0
    this.speed = 1
    this.keys.clear()
    this.pending.clear()
    this.cancel()
    this.selection = [1]
    this.focusCanvas()
    this.notify()
  }
  focusCanvas() {
    this.view.gl.domElement.focus({ preventScroll: true })
  }
  pause() {
    this.modal = ''
    this.listen = ''
    this.cancel()
    this.keys.clear()
    this.pending.clear()
    this.drag = this.pan = undefined
    if (this.page === 'pause') {
      this.page = 'match'
      this.focusCanvas()
    } else if (this.page === 'match') this.page = 'pause'
    this.notify()
  }
  finish() {
    this.page = 'result'
    this.modal = ''
    const m = this.m
    this.sound.ui(m.winner ? 'end' : 'win')
    if (!this.playing) {
      this.profile.replay = {
        human: m.human,
        level: m.level,
        tutorial: m.tutorial,
        ticks: m.tick,
        winner: m.winner,
        log: m.log,
        hashes: m.hashes,
      }
      this.profile.history.unshift({ win: !m.winner, tick: m.tick, f: m.human })
      this.profile.history.length = Math.min(this.profile.history.length, 16)
      if (!m.winner && m.tutorial && this.tutorial?.[0] === 'victory') this.profile.guide = true
      this.save()
    }
    this.notify()
  }
  cancel() {
    this.mode = ''
    this.build = -1
    this.palette = false
  }
  go(p: Point) {
    this.view.x = p.x
    this.view.z = p.z
  }
  select(ids: number[], add = false) {
    this.selection = add ? [...new Set([...this.selection, ...ids])] : ids
    this.cancel()
    this.sub = -1
    if (ids.length) {
      this.sound.ui('select')
      if (this.selected.some((e) => !e.side && e.k === 7)) this.m.flags.add('select')
    }
    this.notify()
  }
  issue(op: Order, p = this.aim, target?: number, kind?: number, append = false, ids = this.selection) {
    if (this.playing || this.page !== 'match') return
    const ok = this.m.issue(0, ids, op, p, target, kind, append)
    if (ok && ['rally', 'move', 'march', 'attack', 'mine', 'work', 'follow', 'patrol'].includes(op))
      this.ping = {
        ...pos(p.x, p.z),
        t: performance.now(),
        color: op === 'attack' || op === 'march' ? '#ff674f' : '#60ffce',
      }
    this.sound.ui(ok ? 'click' : 'bad')
    if (ok && !append) this.cancel()
    this.notify()
  }
  choose(op: Order) {
    const u = this.first
    if (!u) return
    if (op === 'build') {
      this.cancel()
      this.palette = true
    } else if (op === 'ability' && !(u.k === 7 || (u.f && u.k === 6)))
      this.issue(
        op,
        u,
        undefined,
        undefined,
        false,
        this.selected.filter((e) => e.k === u.k).map((e) => e.id),
      )
    else if (op === 'stop' || op === 'hold') this.issue(op)
    else {
      this.cancel()
      this.mode = op
    }
    this.notify()
  }
  place(k: number) {
    const why = this.m.check(0, k)
    if (why) {
      this.m.alert(why)
      this.sound.ui('bad')
      return
    }
    this.build = k
    this.mode = 'build'
    this.notify()
  }
  target(p: Point, e?: Entity, append = false, force = false) {
    const u = this.first
    if (!u || u.side !== 0 || this.playing) return
    if (this.mode === 'build') {
      this.issue('build', this.aim, undefined, this.build, append)
      return
    }
    let op: Order = this.mode || 'move'
    if (!this.mode && !u.unit) op = 'rally'
    else if (!force && (!this.mode || this.mode === 'march') && e) {
      if (e.side === 1 || (e.side < 0 && e.k === 4)) op = 'attack'
      else if (e.side < 0 && e.k === 0 && this.selected.some((a) => a.k === 6)) op = 'mine'
      else if (!e.side && !this.selection.includes(e.id) && !this.mode)
        op = this.selected.some((a) => a.k === 6) && (e.hp < e.d.hp || !e.active) ? 'work' : 'follow'
    }
    this.issue(
      op,
      p,
      ['work', 'mine', 'attack', 'follow', 'rally'].includes(op) ? e?.id : undefined,
      undefined,
      append,
      op === 'ability' ? this.selected.filter((a) => a.k === u.k).map((e) => e.id) : this.selection,
    )
  }
  group(key: string, ctrl = false, shift = false) {
    const i = Number(key),
      ids = this.groups[i]
    if (ctrl || shift) {
      this.groups[i] = [
        ...new Set([...(shift ? ids : []), ...this.selected.filter((a) => !a.side).map((e) => e.id)]),
      ]
      if (this.groups[i].length) {
        this.m.flags.add('group')
        this.m.alert('Group ' + i + ' assigned')
      }
    } else if (ids.length) {
      this.select(ids.filter((id) => this.m.ids.has(id)))
      if (key === this.lastGroup && performance.now() - this.lastGroupAt < 420 && this.first)
        this.go(this.first)
      this.lastGroup = key
      this.lastGroupAt = performance.now()
    }
  }
  onScreen(e: Entity) {
    const p = this.view.project(e)
    return p.x >= 0 && p.z >= 0 && p.x < innerWidth && p.z < innerHeight
  }
  input(el: HTMLCanvasElement) {
    el.oncontextmenu = (e) => e.preventDefault()
    el.onwheel = (e) => {
      if (this.page === 'match') {
        e.preventDefault()
        this.view.zoom = clamp(this.view.zoom + Math.sign(e.deltaY) * 3, 20, 68)
      }
    }
    el.onpointermove = (e) => {
      this.mouse = pos(e.clientX, e.clientY)
      if (this.pan) {
        const a = this.view.ground(this.pan.x, this.pan.z),
          b = this.view.ground(e.clientX, e.clientY)
        this.view.x += a.x - b.x
        this.view.z += a.z - b.z
        this.pan = this.mouse
      }
    }
    el.onpointerdown = (e) => {
      if (this.page !== 'match') return
      this.focusCanvas()
      this.sound.init()
      this.mouse = pos(e.clientX, e.clientY)
      this.updateAim()
      el.setPointerCapture(e.pointerId)
      if (e.button === 1) this.pan = this.mouse
      if (e.button === 2) {
        if (this.mode || this.palette) {
          this.cancel()
          return
        }
        this.target(this.aim, this.m.ids.get(this.hover), e.shiftKey, e.altKey)
      }
      if (!e.button) {
        if (this.mode) this.target(this.aim, this.m.ids.get(this.hover), e.shiftKey)
        else this.drag = this.mouse
      }
    }
    el.onpointerup = (e) => {
      if (e.button === 1) this.pan = undefined
      if (e.button || !this.drag) return
      const a = this.drag,
        b = pos(e.clientX, e.clientY)
      this.drag = undefined
      if (dist(a, b) > 6) {
        let entities = this.m.entities.filter((u) => {
          if (u.side) return false
          const p = this.view.project(u, 0.65)
          return (p.x - a.x) * (p.x - b.x) <= 0 && (p.z - a.z) * (p.z - b.z) <= 0
        })
        if (entities.some((u) => u.unit)) entities = entities.filter((u) => u.unit)
        entities.sort((a, b) => b.k - a.k)
        this.select(
          entities.map((u) => u.id),
          e.shiftKey,
        )
      } else {
        const hit = this.view.pick(this.m, b)
        if (!hit) this.select([])
        else if (e.ctrlKey) this.same(hit, e.shiftKey)
        else if (e.shiftKey && this.selection.includes(hit.id))
          this.select(this.selection.filter((id) => id !== hit.id))
        else this.select([hit.id], e.shiftKey && !hit.side)
      }
    }
    el.ondblclick = () => {
      const hit = this.view.pick(this.m, this.mouse)
      if (hit) this.same(hit, false)
    }
    window.addEventListener('blur', () => {
      this.keys.clear()
      this.pending.clear()
      this.drag = this.pan = undefined
    })
    window.addEventListener('keyup', (e) => {
      const k = e.key.toLowerCase(),
        p = this.pending.get(k)
      if (p && this.page === 'match' && performance.now() - p.start < 200) this.choose(p.action as Order)
      this.keys.delete(k)
      this.pending.delete(k)
    })
    window.addEventListener('keydown', (e) => {
      const k = e.key.toLowerCase()
      if (this.listen) {
        e.preventDefault()
        if (k.length === 1 && /[a-z]/.test(k)) {
          const old = this.profile.keys[this.listen],
            dup = Object.keys(this.profile.keys).find((a) => this.profile.keys[a] === k)
          if (dup) this.profile.keys[dup] = old
          this.profile.keys[this.listen] = k
        }
        this.listen = ''
        this.save()
        return
      }
      if (e.key === 'Escape' || e.key === 'F10') {
        e.preventDefault()
        if (this.modal) {
          this.modal = ''
          this.notify()
        } else if (this.mode || this.palette) this.cancel()
        else this.pause()
        return
      }
      if (this.page !== 'match' || e.key === 'F11' || e.metaKey) return
      if (
        [' ', 'tab', 'home', 'arrowup', 'arrowdown', 'arrowleft', 'arrowright'].includes(k) ||
        (e.ctrlKey && /^\d$/.test(k))
      )
        e.preventDefault()
      if (e.repeat) return
      this.keys.add(k)
      const action = Object.keys(this.profile.keys).find((a) => this.profile.keys[a] === k)
      const slot = 'zcvnml'.indexOf(k)
      if (!action && slot >= 0 && !this.playing && this.first?.side === 0 && this.first.active) {
        const u = this.first
        if (this.palette && u.k === 6) this.place([2, 1, 5, 3, 4, 0][slot])
        else if (!u.unit) {
          const product = (u.k === 3 ? [20, 21] : products(u.f, u.k))[slot]
          if (product !== undefined) this.issue('train', u, undefined, product, false, [u.id])
        }
        return
      }
      if (k === '\u0060') this.debug = !this.debug
      else if (k === 'home') this.go(home[0])
      else if (k === ' ') this.go(this.m.alerts.find((a) => a.alarm) ?? this.m.alerts[0] ?? home[0])
      else if (/^[1-9]$/.test(k)) this.group(k, e.ctrlKey, e.shiftKey)
      else if (k === 'tab' && this.selection.length) {
        const kinds = [...new Set(this.selected.map((e) => e.k))].sort()
        this.sub = (this.sub + (e.shiftKey ? -1 : 1) + kinds.length) % kinds.length
        this.selection.sort(
          (a, b) =>
            Number(this.m.ids.get(b)?.k === kinds[this.sub]) -
            Number(this.m.ids.get(a)?.k === kinds[this.sub]),
        )
      } else if (action === 'army') {
        if (this.army.length) this.select(this.army.map((e) => e.id))
        else this.m.alert('No combat units yet')
      } else if (action === 'worker') {
        const w = this.workers.find((e) => !e.orders.length) ?? this.workers[0]
        if (w) {
          this.select([w.id])
          this.go(w)
        }
      } else if (action === 'focus' && this.first) this.go(this.first)
      else if (
        action &&
        this.first &&
        !this.first.side &&
        (!['march', 'stop'].includes(action) || !['a', 's'].includes(k) || this.first.unit)
      ) {
        if (
          this.playing ||
          (action === 'build' && this.first.k !== 6) ||
          (!this.first.unit && action !== 'rally') ||
          (action === 'rally' && ![0, 2].includes(this.first.k))
        )
          return
        if (['a', 's', 'w', 'd'].includes(k)) this.pending.set(k, { action, start: performance.now() })
        else this.choose(action as Order)
      }
    })
  }
  same(e: Entity, add: boolean) {
    this.select(
      this.m.entities
        .filter((a) => a.side === e.side && a.k === e.k && this.m.visible(a) && this.onScreen(a))
        .map((a) => a.id),
      add,
    )
  }
  updateAim() {
    this.aim = this.view.ground(this.mouse.x, this.mouse.z)
    this.hover = this.view.pick(this.m, this.mouse)?.id ?? 0
    if (this.build === 5) {
      const v = nearest(this.aim, this.m.entities, (e) => e.side === -1 && e.k === 1, 3.5)
      if (v) this.aim = pos(v.x, v.z)
    }
  }
  frame = (now: number) => {
    const dt = Math.min(0.22, (now - this.last) / 1000)
    this.last = now
    this.fps = 0.92 * this.fps + 0.08 / (dt || 0.016)
    const v = this.view,
      m = this.m,
      menu = this.page === 'lobby'
    if (this.page === 'match' || menu) {
      this.acc += dt * (menu ? 0.74 : this.speed)
      while (this.acc >= 0.05) {
        if (this.playing) {
          while (this.playing.log[this.cursor]?.tick === m.tick) m.apply(this.playing.log[this.cursor++])
          if (m.tick >= this.playing.ticks && m.winner < 0) {
            this.error = 'Replay stopped at an unmatched tick'
            this.lobby()
            break
          }
        }
        m.step()
        this.acc -= 0.05
        if (
          this.playing &&
          m.tick % 100 === 0 &&
          m.hashes.at(-1) !== this.playing.hashes[m.hashes.length - 1]
        ) {
          this.error = 'Replay mismatch. Returning to lobby'
          this.lobby()
          break
        }
        if (m.winner >= 0 && !menu) {
          this.finish()
          break
        }
      }
      if (!menu) {
        this.selection = this.selection.filter((id) => {
          const e = m.ids.get(id)
          return e && m.visible(e)
        })
        const d = dt * v.height * 0.86 * this.profile.speed * (this.keys.has('shift') ? 1.6 : 1)
        const has = (a: string, b: string) =>
          this.keys.has(a) ||
          (this.keys.has(b) && (!this.pending.has(b) || now - this.pending.get(b)!.start >= 200))
        const edge = this.profile.edge && !this.pan
        if (has('arrowleft', 'a') || (edge && this.mouse.x >= 0 && this.mouse.x < 5)) v.x -= d
        if (has('arrowright', 'd') || (edge && this.mouse.x > innerWidth - 5)) v.x += d
        if (has('arrowup', 'w') || (edge && this.mouse.z >= 0 && this.mouse.z < 5)) v.z -= d
        if (has('arrowdown', 's') || (edge && this.mouse.z > innerHeight - 5)) v.z += d
        if (this.playing && this.follow) {
          const push = this.army.filter((u) => u.orders[0]?.op === 'march' || u.attacking)
          const front = push.sort((a, b) => dist(a, home[1]) - dist(b, home[1]))[0]
          const p = push.length >= 3 ? front : home[0]
          const smooth = 1 - Math.exp(-dt * 6)
          v.x += (p.x - v.x) * smooth
          v.z += (p.z + 2 - v.z) * smooth
        }
        this.sound.update(m, v.x, v.z)
      } else {
        v.x = 17.7 + Math.sin(now * 0.00014) * 0.65
        v.z = 102.6 + Math.cos(now * 0.00014) * 0.6
      }
      v.position(dt)
      this.updateAim()
      v.render(
        m,
        this.acc / 0.05,
        now * 0.001,
        this.selection,
        this.hover,
        this.build,
        this.aim,
        this.debug,
        menu,
      )
      if (!menu) {
        const c = v.ctx
        if (this.drag) {
          const x = this.drag.x,
            z = this.drag.z
          c.fillStyle = '#5ffad622'
          c.strokeStyle = '#70ffdf'
          c.lineWidth = 1
          c.fillRect(x, z, this.mouse.x - x, this.mouse.z - z)
          c.strokeRect(x, z, this.mouse.x - x, this.mouse.z - z)
        }
        if (this.ping && now - this.ping.t < 600) {
          const p = v.project(this.ping),
            r = 22 * (1 - (now - this.ping.t) / 600)
          c.beginPath()
          c.ellipse(p.x, p.z, r, r * 0.7, 0, 0, 7)
          c.strokeStyle = this.ping.color
          c.lineWidth = 2
          c.stroke()
        }
        this.minimap()
        v.gl.domElement.style.cursor = this.mode ? 'crosshair' : this.hover ? 'pointer' : 'default'
      }
    }
    if (now - this.lastUI > 100) {
      this.lastUI = now
      this.notify()
    }
    requestAnimationFrame(this.frame)
  }
  minimap() {
    const el = document.getElementById('map') as HTMLCanvasElement | null
    if (!el) return
    const c = el.getContext('2d')!,
      m = this.m
    c.setTransform(2, 0, 0, 2, 0, 0)
    c.fillStyle = '#171f31'
    c.fillRect(0, 0, 128, 128)
    const image = c.createImageData(128, 128)
    for (let i = 0; i < terrain.length; i++) {
      const v = (terrain[i] ? 0.35 : 1) * (m.fog[0][i] === 2 ? 1 : m.fog[0][i] === 1 ? 0.65 : 0.48)
      const o = i * 4
      image.data[o] = 104 * v
      image.data[o + 1] = 120 * v
      image.data[o + 2] = 145 * v
      image.data[o + 3] = 255
    }
    const tmp = mapTile
    tmp.getContext('2d')!.putImageData(image, 0, 0)
    c.imageSmoothingEnabled = false
    c.drawImage(tmp, 0, 0)
    for (const a of [...m.memory[0].values(), ...m.entities]) {
      if (a.side === 1 && !m.visible(a) && !m.memory[0].has(a.id)) continue
      if (a.side < 0 && a.k > 2) continue
      const r = a.side < 0 ? (a.k === 2 ? 2.4 : 1.19) : a.unit ? 1.22 : 2.4
      c.fillStyle =
        a.side === 1 ? '#ff536b' : a.side === 0 ? '#ffc458' : ['#39d9d2', '#bc79ff', '#fff4b0'][a.k]
      c.fillRect(a.x - r, a.z - r, r * 2, r * 2)
    }
    for (const [i, p] of home.entries()) {
      c.strokeStyle = i ? '#ff5169' : '#fff1a7'
      c.lineWidth = 1.4
      c.beginPath()
      c.moveTo(p.x, p.z - 5)
      c.lineTo(p.x + 5, p.z)
      c.lineTo(p.x, p.z + 5)
      c.lineTo(p.x - 5, p.z)
      c.closePath()
      c.stroke()
    }
    c.lineWidth = 0.85
    c.strokeStyle = '#fff'
    c.beginPath()
    for (const [x, z] of [
      [0, 0],
      [innerWidth, 0],
      [innerWidth, innerHeight],
      [0, innerHeight],
    ]) {
      const p = this.view.ground(x, z)
      c.lineTo(p.x, p.z)
    }
    c.closePath()
    c.stroke()
    for (const a of m.alerts)
      if (a.alarm && m.tick - a.t < 100) {
        c.beginPath()
        c.arc(a.x, a.z, 4 + ((m.tick - a.t) % 28) * 0.35, 0, 7)
        c.strokeStyle = '#ff5261'
        c.lineWidth = 1.65
        c.stroke()
      }
  }
  get clock() {
    return time(this.m.tick)
  }
}
const mapTile = document.createElement('canvas')
mapTile.width = mapTile.height = 128
