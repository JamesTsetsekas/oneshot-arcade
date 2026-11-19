import { createRoot } from 'react-dom/client'
import { App } from './ui.tsx'
import type { Bridge, Panel } from './ui.tsx'
import { newHero, Session, tick } from './session.ts'
import { defaults, loadSave, writeSave } from './persistence.ts'
import { WorldRenderer } from './renderer.ts'
import { Sound } from './audio.ts'
import { clamp, point } from './world.ts'
import './theme.css'

const canvas = document.querySelector<HTMLCanvasElement>('#world')!
const root = createRoot(document.querySelector('#ui')!)
const listeners = new Set<() => void>()
let version = 0
let saveEpoch = 0
let queue = Promise.resolve()
let pointer = { x: innerWidth * .5, y: innerHeight * .43, held: false, stand: false, last: 0 }
let noticeId = 0
let uiAt = 0
let autoSave = 0
let observedZone = -1
let renderer: WorldRenderer | undefined
const sound = new Sound()

const b: Bridge = {
  session: null, saved: null, settings: { ...defaults, reduced: matchMedia('(prefers-reduced-motion: reduce)').matches },
  panel: null, mode: 'menu', toast: [], status: '', error: null, ready: false,
  version: () => version,
  subscribe: fn => { listeners.add(fn); return () => listeners.delete(fn) },
  refresh: () => { version++; listeners.forEach(fn => fn()) },
  setPanel: (panel: Panel) => {
    if (b.session?.death || b.session?.dialog) return
    pointer.held = false
    b.panel = b.panel === panel ? null : panel
    b.refresh()
  },
  start: (name, calling, visage, seed) => {
    b.session = new Session(newHero(name, calling, visage, seed))
    sound.unlock()
    play()
    b.save()
  },
  resume: () => {
    if (!b.saved) return
    b.session = new Session(structuredClone(b.saved.hero))
    sound.unlock()
    play()
  },
  create: () => { b.mode = 'create'; b.refresh() },
  menu: () => {
    b.save()
    b.mode = 'menu'; b.panel = null; b.session = null; b.toast = []
    pointer.held = false
    b.refresh()
  },
  changeSettings: settings => {
    b.settings = settings
    sound.unlock()
    if (renderer) { renderer.reduced = settings.reduced; renderer.hideNumbers = !settings.numbers }
    sound.adjust(settings.volume, !!b.session?.boss, true)
    b.save()
    b.refresh()
  },
  save: () => {
    const hero = b.session?.hero ?? b.saved?.hero
    if (!hero) return
    const snapshot = structuredClone(hero)
    const settings = { ...b.settings }
    const epoch = ++saveEpoch
    queue = queue.then(async () => {
      try {
        const saved = await writeSave(snapshot, settings)
        if (epoch === saveEpoch) b.saved = saved
      } catch {
        b.status = 'Local storage is unavailable. Progress may be lost when this tab closes.'
      }
      b.refresh()
    })
  },
}
function play() {
  b.mode = 'play'
  b.panel = null
  b.toast = []
  observedZone = -1
  pointer.held = false
  b.refresh()
}
function active(): Session | null {
  return b.mode === 'play' && !b.panel && !b.session?.dialog && !b.session?.death ? b.session : null
}
function pick(session: Session) { return renderer?.getTarget(pointer.x, pointer.y, session) ?? { at: point(0, 7), ground: point(0,7), hit: null } }
function left(session: Session, initial: boolean) {
  const aim = pick(session)
  if (pointer.stand) {
    if (initial) session.command(null)
    session.basic(aim.at, aim.hit?.type === 'attack' ? session.actors.find(a => a.id === aim.hit?.id) : undefined)
  } else if (aim.hit) {
    if (!initial && session.intent?.kind === aim.hit.type && session.intent.id === aim.hit.id) return
    session.command({ kind: aim.hit.type, id: aim.hit.id })
  } else if (initial || session.intent?.kind !== 'attack') session.command({ kind: 'move', at: aim.ground }, initial)
}
function announce(text: string) {
  const id = ++noticeId
  b.toast = [...b.toast.slice(-1), { id, text }]
  window.setTimeout(() => { b.toast = b.toast.filter(t => t.id !== id); b.refresh() }, 3900)
}
window.addEventListener('pointermove', e => {
  pointer.x = e.clientX
  pointer.y = e.clientY
  const s = active()
  if (!s || !renderer) return
  if (e.target === canvas || (e.target as HTMLElement).closest?.('[data-world-id]')) {
    const { hit } = pick(s)
    canvas.dataset.cursor = hit?.type ?? ''
  }
})
window.addEventListener('pointerdown', e => {
  if (e.target !== canvas && !(e.target as HTMLElement).closest?.('[data-world-id]')) return
  const s = active()
  if (!s) return
  sound.unlock()
  pointer.x = e.clientX; pointer.y = e.clientY
  if (e.button === 0) {
    pointer.held = true
    pointer.stand = e.shiftKey
    pointer.last = performance.now()
    left(s, true)
  }
  if (e.button === 2) {
    e.preventDefault()
    s.cast(s.kit.skills[0].id, pick(s).at)
  }
})
window.addEventListener('pointerup', () => { pointer.held = false })
window.addEventListener('blur', () => {
  pointer.held = false
  if (active()) b.setPanel('pause')
})
window.addEventListener('contextmenu', e => { if (b.mode === 'play') e.preventDefault() })
canvas.addEventListener('wheel', e => {
  if (!active() || !renderer) return
  e.preventDefault()
  renderer.zoom = clamp(renderer.zoom + Math.sign(e.deltaY) * 1.2, 14.5, 25)
}, { passive: false })
const panels: Record<string, Panel> = { KeyI: 'inventory', KeyK: 'skills', KeyC: 'character', KeyJ: 'quest', KeyM: 'map', Tab: 'map' }
window.addEventListener('keydown', e => {
  const s = b.session
  if (!s || e.target instanceof HTMLInputElement || e.target instanceof HTMLSelectElement) return
  if (e.code === 'Escape') {
    if (s.dialog && s.dialog !== 'intro') { s.dialog = null; b.refresh(); b.save() }
    else if (!s.dialog) b.setPanel(b.panel ? null : 'pause')
    return
  }
  if (panels[e.code] && !s.dialog && !s.death && !e.repeat && (!b.panel || e.code !== 'Tab')) {
    e.preventDefault()
    b.setPanel(panels[e.code])
    return
  }
  if (!active()) return
  const key = ['KeyQ', 'KeyW', 'KeyE', 'KeyR'].indexOf(e.code)
  if (key >= 0) s.cast(s.hero.keys[key], pick(s).at)
  if (e.code === 'Space') { e.preventDefault(); if (!e.repeat) s.doEvade(pick(s).ground) }
  const belt = ['Digit1', 'Digit2', 'Digit3', 'Digit4'].indexOf(e.code)
  if (belt >= 0 && !e.repeat) s.potion(belt)
  if (e.code === 'KeyF' && !e.repeat) s.interact()
  if (e.code === 'KeyT' && !e.repeat) s.townGate()
  if (e.code === 'AltLeft' && !e.repeat && renderer) { e.preventDefault(); renderer.showLabels = !renderer.showLabels }
})
window.addEventListener('visibilitychange', () => { if (document.hidden) b.save() })

root.render(<App b={b}/>)
try {
  renderer = new WorldRenderer(canvas)
  renderer.reduced = b.settings.reduced
} catch (error) {
  console.error(error)
  b.error = 'The world needs a working WebGL 2 graphics context.'
  b.refresh()
}
if (renderer) {
  const view = renderer
  let last = performance.now()
  let acc = 0
  view.engine.runRenderLoop(() => {
    const now = performance.now()
    const dt = Math.min(.12, (now - last) / 1000)
    last = now
    const s = b.session
    if (active() && s) {
      if (pointer.held && now - pointer.last > 135) {
        pointer.last = now
        left(s, false)
      }
      acc += dt
      while (acc >= tick) { s.update(tick); acc -= tick }
    } else acc = 0
    view.draw(s, dt, active() ? acc / tick : 1)
    if (s) {
      for (const e of s.effects.splice(0)) {
        view.emit(e)
        sound.event(e, (e.at.x - s.pos.x) / 14)
      }
      for (const text of s.notices.splice(0)) announce(text)
      if (s.mapSerial !== observedZone) {
        observedZone = s.mapSerial; b.save()
      }
      if (now - autoSave > 8000) { autoSave = now; b.save() }
    }
    if (now - uiAt > 85) {
      uiAt = now
      sound.adjust(b.settings.volume, !!s?.boss, !active())
      if (s) b.refresh()
    }
  })
}
loadSave().then(({save, recovered, damaged}) => {
  b.saved = save
  if (save?.settings) b.settings = { ...defaults, ...save.settings }
  if (recovered) b.status = 'Recovered your most recent valid backup.'
  if (damaged) b.status = 'The oath ledger was damaged. Create a new Warden to begin again.'
  if (renderer) { renderer.reduced = b.settings.reduced; renderer.hideNumbers = !b.settings.numbers }
}).catch(() => { b.status = 'Local storage is unavailable. You can still play this session.' }).finally(() => {
  b.ready = true
  b.refresh()
})


/** Local playtest probe. It returns copies of visible-state data on demand and emits no network traffic. */
window.addEventListener('ashfall:inspect', event => {
  const s = b.session
  const view = renderer
  const request = (event as CustomEvent).detail
  if (!request || typeof request.reply !== 'function' || !s || !view) return
  const project = (x: number, z: number, y = 0) => {
    const v = view.camera.position.clone()
    return view.project(v.set(x, y, z))
  }
  request.reply(structuredClone({
    zone: s.zone, at: s.pos, hp: s.hp, max: s.stats.life, focus: s.focus, evade: s.evade, belt: s.hero.belt,
    difficulty: s.hero.difficulty, complete: s.hero.complete, hunt: s.hunt, huntRewarded: s.huntRewarded,
    level: s.hero.level, death: s.death, dialog: s.dialog, target: s.target, moving: s.moving,
    rescue: s.hero.rescued, shortcut: s.hero.shortcut, waypoint: s.hero.waypoint, cooldowns: s.cooldowns,
    cleared: s.hero.cleared, framesPerSecond: view.engine.getFps(), activeMeshes: view.scene.getActiveMeshes().length,
    foes: s.actors.filter(a => a.hp > 0).map(a => ({ id: a.id, kind: a.kind, x: a.x, z: a.z, hp: a.hp, active: a.active, phase: a.phase, elite: a.elite, screen: project(a.x, a.z, a.kind === 'engine' ? 2.7 : a.kind === 'toll' ? 2.05 : .75) })),
    shapes: s.activeShapes(),
    marks: s.getLandmarks().map(m => ({ ...m, screen: project(m.x, m.z) })),
    loot: s.loot.map(l => ({ id: l.id, x: l.x, z: l.z, rarity: l.item.rarity, screen: project(l.x, l.z, .4) })),
    projected: request.points?.slice(0, 48).map((p: { x: number; z: number }) => project(p.x, p.z)),
  }))
})

