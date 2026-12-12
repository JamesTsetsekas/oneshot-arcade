import './style.css'
import {
  Playback,
  append,
  decode,
  restore,
  createTape,
  type Tape,
} from './replay'
import { Game, idle, type Input } from './game'
import { View } from './view'
import { Mix } from './audio'
import { $, button, hud, icon, menu, panel, results } from './ui'
const mix = new Mix()
const load = (k: string, d: number) => {
  try {
    const v = Number(localStorage.getItem('fs1.' + k) ?? d)
    if (k === 'quality') return [0.5, 0.75, 1].includes(v) ? v : d
    if (
      !Number.isSafeInteger(v) ||
      v < 0 ||
      v >
        (k === 'mode'
          ? 3
          : k === 'cab' || k === 'traffic'
            ? 2
            : k.startsWith('record')
              ? 1e9
              : 1)
    )
      return d
    return v
  } catch {
    return d
  }
}
const save = (k: string, n: number) => {
  try {
    localStorage.setItem('fs1.' + k, String(n))
  } catch {}
}
let taxi = load('cab', 0),
  mode = load('mode', 0),
  density = load('traffic', 1),
  subs = !!load('subs', 1)
mix.music = !!load('music', 1)
mix.enabled = !!load('sound', 1)
let view: View,
  g: Game,
  state = 'home',
  from = 'home',
  large = false
let tape: Tape,
  player: Playback | null = null,
  previous: Tape | null = null
try {
  previous = restore(localStorage.getItem('fs1.tape') || '')
} catch {}
let last = 0,
  lag = 0,
  padId = -1
const keys = new Set<string>()
function best() {
  return load('record' + mode, 0)
}
function tools() {
  document.body.classList.toggle('reduced', !!view?.reduced)
  $('tools').innerHTML =
    state === 'home' || state === 'play'
      ? button(
          'sound',
          icon(mix.enabled ? 'sound' : 'mute'),
          'tool',
          'Toggle sound',
        ) +
        button(
          state === 'home' ? 'settings' : 'pause',
          icon(state === 'home' ? 'gear' : 'pause'),
          'tool',
          state === 'home' ? 'Settings' : 'Pause',
        )
      : ''
}
function screen(s: string, html = '') {
  state = s
  keys.clear()
  large = false
  $('screen').className = s
  $('screen').hidden = s === 'play'
  $('hud').hidden = s !== 'play'
  $('screen').innerHTML = html
  tools()
}
function home() {
  player = null
  g = new Game(taxi, mode, density)
  screen(
    'home',
    menu(g, best()) +
      (previous ? button('replay', '▶ Last replay', 'previous') : ''),
  )
}
function start(replay = false) {
  mix.init()
  player = replay && previous ? new Playback(previous) : null
  g = player?.game ?? new Game(taxi, mode, density, Date.now())
  tape = createTape(g)
  g.sound = mix.play
  mix.play('start')
  view.look = view.yaw = 0
  view.range = 7.95
  screen('play')
}
function pause() {
  if (state === 'play' || state === 'settings')
    screen(
      'pause',
      panel(
        'Paused',
        `<p>Stop inside a ring to board or deliver.<br>Green ● short &nbsp; Gold ◆ medium &nbsp; Pink ★ long</p><p>W / S &nbsp; Gas / Brake &nbsp; · &nbsp; A / D &nbsp; Steer<br>Space &nbsp; Drift &nbsp; · &nbsp; Shift &nbsp; Tailwind<br>C &nbsp; Camera &nbsp; · &nbsp; X &nbsp; Rear view &nbsp; · &nbsp; M &nbsp; Map<br>Hold R &nbsp; Reset (−3s / −$100)</p>${button('resume', 'Resume', 'primary')}${button('start', 'Restart', 'wide')}${button('settings', 'Settings', 'wide')}${button('home', 'Garage', 'wide')}`,
      ),
    )
}
function settings() {
  if (state !== 'settings') from = state
  const toggle = (k: string, l: string, v: boolean) =>
    button(k, l + ' &nbsp; ' + (v ? 'ON' : 'OFF'), 'wide')
  screen(
    'settings',
    panel(
      'Settings',
      toggle('sound', 'Audio', mix.enabled) +
        toggle('music', 'Music', mix.music) +
        toggle('motion', 'Reduced motion', view.reduced) +
        toggle('subs', 'Subtitles', subs) +
        button(
          'traffic',
          'Traffic • ' + ['Light', 'Normal', 'Busy'][density],
          'wide',
        ) +
        button(
          'quality',
          'Resolution • ' + Math.round(view.quality * 100) + '%',
          'wide',
        ) +
        '<p>Traffic applies next shift. Trials use normal traffic.</p>' +
        button('back', 'Back', 'primary'),
    ),
  )
}
function act(k: string) {
  if (k === 'start') return start()
  if (k === 'replay') return start(true)
  if (k === 'resume') return screen('play')
  if (k === 'home') return home()
  if (k === 'pause') return pause()
  if (k === 'back') return from === 'pause' ? pause() : home()
  if (k.startsWith('taxi') || k.startsWith('mode')) {
    const inc = k.endsWith('+') ? 1 : -1
    if (k.startsWith('taxi')) taxi = (taxi + inc + 3) % 3
    else mode = (mode + inc + 4) % 4
    save('cab', taxi)
    save('mode', mode)
    home()
    return
  }
  if (k === 'sound') {
    mix.enabled = !mix.enabled
    save('sound', +mix.enabled)
    tools()
    if (state !== 'settings') return
  }
  if (k === 'music') {
    mix.music = !mix.music
    save('music', +mix.music)
  }
  if (k === 'subs') {
    subs = !subs
    save('subs', +subs)
  }
  if (k === 'motion') {
    view.reduced = !view.reduced
    save('motion', +view.reduced)
  }
  if (k === 'traffic') {
    density = (density + 1) % 3
    save('traffic', density)
  }
  if (k === 'quality') {
    view.quality = view.quality === 1 ? 0.75 : view.quality === 0.75 ? 0.5 : 1
    view.resize()
    save('quality', view.quality)
  }
  settings()
}
document.addEventListener('click', (e) => {
  const btn = (e.target as HTMLElement).closest('button')
  if (btn?.dataset.act) {
    mix.init()
    btn.blur()
    act(btn.dataset.act)
  }
})
function press(code: string) {
  if (code === 'Escape' || code === 'KeyP') {
    if (state === 'play') pause()
    else if (state === 'settings') act('back')
    else if (state === 'pause') act('resume')
  } else if (code === 'Enter') {
    if (state === 'home' || state === 'results') start()
    else if (state === 'pause') act('resume')
  } else if (state === 'home') {
    if (code === 'ArrowLeft' || code === 'ArrowRight')
      act(code === 'ArrowLeft' ? 'taxi-' : 'taxi+')
    if (code === 'ArrowUp' || code === 'ArrowDown')
      act(code === 'ArrowUp' ? 'mode-' : 'mode+')
  } else if (state === 'play') {
    if (code === 'KeyM') large = !large
    if (code === 'KeyC') view.cam = (view.cam + 1) % 3
  }
}
window.addEventListener('keydown', (e) => {
  if (
    e.target instanceof HTMLButtonElement &&
    (e.code === 'Enter' || e.code === 'Space')
  )
    return
  if (e.code === 'Space' || e.code.startsWith('Arrow')) e.preventDefault()
  keys.add(e.code)
  if (!e.repeat) press(e.code)
})
window.addEventListener('keyup', (e) => keys.delete(e.code))
window.addEventListener('blur', () => {
  keys.clear()
  if (state === 'play') pause()
})
let lastPad = new Set<number>(),
  mouseLook = 0
$('game').addEventListener('pointermove', (e) => {
  if (e.buttons === 1 && state === 'play') {
    mouseLook = Math.min(2.6, Math.max(-2.6, mouseLook + e.movementX * 0.008))
  }
})
window.addEventListener('pointerup', () => (mouseLook = 0))
function controls(delta: number): Input {
  const pad = navigator.getGamepads?.().find(Boolean)
  const btn = (n: number) => pad?.buttons[n]?.value || 0
  if (pad) {
    padId = pad.index
    const actions: Record<number, string> = {
      9: 'Escape',
      12: 'KeyC',
      13: 'KeyM',
    }
    if (state !== 'play')
      Object.assign(actions, {
        0: 'Enter',
        14: 'ArrowLeft',
        15: 'ArrowRight',
        12: 'ArrowUp',
        13: 'ArrowDown',
      })
    for (const k in actions) if (btn(+k) && !lastPad.has(+k)) press(actions[k])
    lastPad = new Set(pad.buttons.map((b, i) => (b.pressed ? i : -1)))
  } else if (padId >= 0) {
    padId = -1
    if (state === 'play') pause()
  }
  const down = (...codes: string[]) => codes.some((x) => keys.has(x))
  const axis = (i: number) =>
    Math.abs(pad?.axes[i] || 0) > 0.14 ? pad!.axes[i] : 0
  const look =
    down('KeyX') || btn(3)
      ? Math.PI
      : down('KeyQ')
        ? -1.51
        : down('KeyE')
          ? 1.51
          : mouseLook || axis(2) * 2.6
  view.look += (look - view.look) * Math.min(1, delta * 15)
  return {
    ...idle,
    gas: down('KeyW', 'ArrowUp') ? 1 : btn(7),
    brake: down('KeyS', 'ArrowDown') ? 1 : btn(6),
    steer: +down('KeyD', 'ArrowRight') - +down('KeyA', 'ArrowLeft') || axis(0),
    slide: down('Space') || !!btn(0),
    boost: down('ShiftLeft', 'ShiftRight') || !!btn(1),
    reset: down('KeyR') || !!btn(2),
  }
}
function frame(now: number) {
  const delta = Math.min(0.15, (now - last) * 0.001)
  last = now
  const u = controls(delta)
  if (state === 'play') {
    lag += delta
    while (lag >= 1 / 60 && !g.done) {
      if (player) player.step()
      else g.step(decode(append(tape, u)))
      lag -= 1 / 60
    }
    if (g.done) {
      if (player) {
        home()
      } else {
        previous = tape
        try {
          localStorage.setItem('fs1.tape', JSON.stringify(tape))
        } catch {}
        if (mode === 2) {
          const time = Math.round(g.elapsed * 100)
          if (g.delivered === 3 && (!best() || time < best()))
            save('record2', time)
        } else save('record' + mode, Math.max(best(), g.score))
        screen(
          'results',
          results(g, best()) + button('replay', '▶ Watch replay', 'previous'),
        )
      }
    }
  } else lag = 0
  mix.tick(g, state === 'play')
  if (
    ['play', 'home'].includes(state) ||
    (state === 'settings' && from === 'home')
  )
    view.render(g, state !== 'play', delta)
  if (state === 'play') {
    if (player) delete $('hint').dataset.last
    hud(g, view, large, subs)
    if (player) {
      $('hint').textContent = 'REPLAY  •  ESC TO PAUSE'
      delete $('hint').dataset.last
    }
  }
  requestAnimationFrame(frame)
}
function error(msg: string) {
  screen(
    'error',
    panel(
      'Pit stop',
      '<p>' +
        msg +
        '</p><small>Enable hardware acceleration and reload the page.</small>',
    ),
  )
}
try {
  const canvas = $('game') as HTMLCanvasElement
  if (!document.createElement('canvas').getContext('webgl2'))
    throw new Error('WebGL 2 is required to drive in Galeport.')
  view = new View(canvas)
  view.reduced = !!load('motion', 0)
  view.quality = load('quality', 1)
  view.resize()
  window.addEventListener('resize', () => view.resize())
  canvas.addEventListener('webglcontextlost', () =>
    error('Graphics context lost.'),
  )
  home()
  requestAnimationFrame(frame)
  if (import.meta.env.PROD && 'serviceWorker' in navigator)
    navigator.serviceWorker.register('./sw.js').catch(() => {})
} catch (e) {
  console.error(e)
  error(e instanceof Error ? e.message : 'Graphics initialization failed.')
}
