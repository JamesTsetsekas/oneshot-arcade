import './style.css'
import { Game, decode, fresh, dt, Save } from './game'
import { View } from './render'
import { el, hud, map } from './ui'
import { clamp, dist, garage, pt, turn, blocked } from './world'
import { Sound } from './audio'

const overlay = el('overlay'),
  canvas = el('game') as HTMLCanvasElement
function fatal(message: string) {
  el('hud').hidden = true
  overlay.hidden = false
  overlay.innerHTML =
    '<section><small>Meridian Run</small><h2>Unable to play</h2><p></p><button>Reload</button></section>'
  overlay.querySelector('p')!.textContent = message
  overlay.querySelector('button')!.onclick = () => location.reload()
}
const slot = 'meridian.run.1',
  audio = new Sound()
let game: Game,
  view: View,
  screen = '',
  last = 0,
  acc = 0,
  north = false,
  filter = 'All',
  fallback = false
const keys = new Set<string>()
function save(s: Save) {
  try {
    const previous = localStorage.getItem(slot)
    if (decode(previous)) localStorage.setItem(slot + '.bak', previous!)
    localStorage.setItem(slot, JSON.stringify(s))
  } catch {
    fallback = true
    game.say('Session only · Browser storage unavailable')
  }
}
function load() {
  try {
    return decode(localStorage.getItem(slot)) || decode(localStorage.getItem(slot + '.bak')) || fresh()
  } catch {
    fallback = true
    return fresh()
  }
}
function preferences(write = false) {
  try {
    const id = slot + '.settings'
    if (write)
      localStorage.setItem(id, JSON.stringify({ north, quality: view.quality, audio: audio.enabled }))
    else {
      const s = JSON.parse(localStorage.getItem(id) || '{}')
      north = s.north === true
      view.quality = s.quality !== false
      audio.enabled = s.audio !== false
    }
  } catch {}
}
function init(s: Save) {
  game = new Game(s)
  game.onSave = save
  game.sound = (id) => audio.play(id)
  view.pitch = view.mode = view.look = 0
  if (fallback) game.say('Playing without browser saves')
}
function menu(which = '') {
  screen = which
  keys.clear()
  game.aim = false
  overlay.hidden = !which
  el('hud').hidden = !!which
  if (!which) {
    overlay.innerHTML = ''
    return
  }
  if (document.pointerLockElement) document.exitPointerLock()
  const button = (id: string, label: string, ok = true, primary = false) =>
    '<button data-id="' +
    id +
    '" ' +
    (ok ? '' : 'disabled') +
    ' class="' +
    (primary ? 'primary' : '') +
    '">' +
    label +
    '</button>'
  const resume = button('resume', 'Resume', true, true),
    back = button('pause', 'Back'),
    close = button('resume', 'Close')
  const safe = !game.report && !game.alert
  const restart = button('new', 'New game')
  const active = game.job !== 'free'
  let panel = ''
  switch (which) {
    case 'pause':
      panel =
        '<small>PAUSED　 /　 SOUTH QUAY</small><h2>Meridian <em>Run</em></h2>' +
        resume +
        '<div class="row">' +
        button('map', 'Map') +
        button('phone', 'Phone') +
        '</div>' +
        button('help', 'Controls & credits') +
        button('settings', 'Settings') +
        button('save', 'Save progress at safehouse', safe && !fallback) +
        button('recover', 'Return to safehouse · $35') +
        restart
      break
    case 'new':
      panel =
        '<small>Reset progress</small><h2>New game?</h2><p>Replace the local save and start First Shift.</p>' +
        button('confirm', 'Start again', true, true) +
        back
      break
    case 'settings':
      preferences(true)
      panel =
        '<small>Preferences</small><h2>Settings</h2>' +
        button('audio', 'Sound　 /　 ' + (audio.enabled ? 'On' : 'Off')) +
        button('quality', 'Graphics　 /　 ' + (view.quality ? 'High' : 'Low')) +
        button('north', 'Radar　 /　 ' + (north ? 'North up' : 'Follow camera')) +
        back
      break
    case 'help':
      panel =
        '<small>Rowan Vey　 /　 Courier handbook</small><h2>Controls</h2><p>WASD　 Move or drive · S brakes, then reverses<br>Click to capture mouse · Drag to orbit without capture<br>E　 Interact, mount, deliver or talk · F　 Enter / exit<br>Shift　 Sprint · Ctrl　 Crouch · Space　 Jump / handbrake<br>Right mouse　 Focus · Left while focused　 Stun pulse<br>R　 Recharge · V　 Use medkit · X　 Swap shoulder / rear view<br>C　 Chase distance · H　 Horn · M　 Map · P　 Phone<br>Esc　 Release cursor / pause · Enter　 Resume</p><p>Stop in the gold zone and press E to deliver.<br>Break sight around corners to lose patrols.<br>Progress saves at deliveries. Reload at Breakwater.</p><small>Original art & sound · Babylon.js · Barlow by Jeremy Tribby</small>' +
        back
      break
    case 'phone':
      panel =
        '<small>ROWAN VEY　 /　 $' +
        game.data.money +
        '　 /　 ' +
        game.data.trust +
        ' TRUST</small><h2>Dispatch</h2>' +
        (active
          ? '<p>Active job · ' + game.notice + '</p>' + button('abandon', 'Abandon contract')
          : button('rush', 'Courier Run　 /　 $180', safe, true) +
            button('recovery', 'Recovery Call　 /　 $260', safe && game.availableVans.length > 0) +
            button(
              'race',
              'Street Circuit　 /　 ' +
                (game.data.record ? game.data.record.toFixed(2) + 's' : '3 laps · $350'),
              safe,
            ) +
            button(
              'signal',
              'Signal Run　 /　 ' + (game.data.trust ? 'Escape patrols · $320' : 'Needs 1 Trust'),
              safe && game.data.trust > 0,
            )) +
        '<p>Clean delivery bonus　 +$75<br>Civilian injury penalty　 −$90 each</p>' +
        button('garage', 'Route to Quay Service', !active) +
        button('bike', 'Locate Kite 250', !active && !game.ride) +
        button('heal', 'Use medkit　 /　 ' + game.data.kit, game.data.kit > 0 && game.p.hp < 100) +
        close
      break
    case 'map':
      panel =
        '<div class="row"><canvas id="fullmap" width="900" height="900"></canvas><div class="aside"><small>Port Meridian　 /　 N ↑</small><h2>South Quay</h2><p>▲　 Rowan<br>🟡　 GPS route<br>+　 Quay Service<br>B　 Courier bike<br>Red zone　 Patrol search</p><p>' +
        (active ? 'Contract GPS active' : 'Click a street to set GPS') +
        '</p>' +
        button('filter', 'Show　 /　 ' + filter) +
        button('clear', 'Clear waypoint', !!game.waypoint) +
        close +
        '</div></div>'
      break
    case 'shop':
      panel =
        '<small>BREAKWATER　 /　 $' +
        game.data.money +
        '</small><h2>Quay Service</h2>' +
        button(
          'repair',
          'Full repair　 $60',
          !!game.ride && game.ride.hp < 100 && game.data.money >= 60,
        ) +
        button(
          'kit',
          'Medkit　 $40　 /　 ' + game.data.kit + ' of 2',
          game.data.kit < 2 && game.data.money >= 40,
        ) +
        button('charge', 'Instant pulse refill　 $20', game.data.charge < 6 && game.data.money >= 20) +
        close
      break
    case 'result': {
      const [grade, pay, time, note, race] = game.result.split('|')
      panel =
        '<small>' +
        (race === 'recovery' ? 'Recovery' : race ? 'Race' : 'Delivery') +
        ' complete　 /　 ' +
        time +
        ' SECONDS</small><h2>' +
        (race === 'recovery' ? 'Van returned' : race ? 'Circuit clear' : 'Parcel signed') +
        '</h2><div class="grade">' +
        grade +
        '</div><h2>+$' +
        pay +
        '　<em>' +
        game.data.trust +
        ' Trust</em></h2><p>' +
        note +
        '<br>' +
        (fallback ? 'Session only' : 'Saved · Breakwater safehouse') +
        '</p>' +
        button('resume', 'Free roam', true, true) +
        button('phone', 'Next contract')
      break
    }
  }
  overlay.innerHTML = '<section>' + panel + '</section>'
  if (which === 'map') map(game, true, true, filter)
}
overlay.addEventListener('click', (e) => {
  const node = e.target as HTMLElement
  if (node.id === 'fullmap' && game.job === 'free') {
    const r = node.getBoundingClientRect(),
      p = pt(
        ((e.clientX - r.left) / r.width - 0.5) * 490 - 200,
        (0.5 - (e.clientY - r.top) / r.height) * 490 + 40,
      )
    if (!blocked(p, 0.5)) {
      game.waypoint = p
      menu()
    }
    return
  }
  const id = node.dataset.id
  if (!id) return
  audio.init()
  switch (id) {
    case 'resume':
      menu()
      break
    case 'confirm':
      init(fresh())
      game.save()
      menu()
      break
    case 'save':
      game.save()
      if (!fallback) game.say('Progress saved · Resume at Breakwater')
      menu()
      break
    case 'recover':
      game.reset('Recovery')
      menu()
      break
    case 'north':
      north = !north
      menu('settings')
      break
    case 'audio':
      audio.enabled = !audio.enabled
      menu('settings')
      break
    case 'quality':
      view.quality = !view.quality
      view.resize()
      menu('settings')
      break
    case 'filter':
      filter = filter === 'All' ? 'Jobs' : filter === 'Jobs' ? 'Service' : 'All'
      menu('map')
      break
    case 'clear':
      game.waypoint = null
      menu('map')
      break
    case 'abandon':
      game.abandon()
      menu()
      break
    case 'bike':
      game.waypoint = game.bike
      menu()
      break
    case 'garage':
      game.waypoint = garage
      menu()
      break
    case 'heal':
      game.action('heal')
      menu()
      break
    case 'recovery':
      game.startRecovery()
      menu()
      break
    case 'race':
      game.startRace()
      menu()
      break
    case 'rush':
    case 'signal':
      game.start(id)
      menu()
      break
    case 'repair':
    case 'kit':
    case 'charge':
      game.buy(id)
      menu('shop')
      break
    default:
      menu(id)
  }
})
function controls() {
  window.addEventListener('keydown', (e) => {
    const k = e.code
    if (
      (e.ctrlKey && ['KeyW', 'KeyR', 'KeyS', 'KeyP', 'KeyD', 'KeyF'].includes(k)) ||
      k === 'Space' ||
      k === 'Tab'
    )
      e.preventDefault()
    if (e.repeat) return
    audio.init()
    if (k === 'Escape') {
      menu(screen ? '' : 'pause')
      return
    }
    if (k === 'KeyM' || k === 'KeyP' || k === 'Tab') {
      const name = k === 'KeyM' ? 'map' : 'phone'
      menu(screen === name ? '' : name)
      return
    }
    if (screen) {
      if (k === 'Enter') menu()
      return
    }
    keys.add(k)
    if (k === 'KeyE' && dist(game.p, garage) < 8 && !game.alert && !game.report && !game.atGoal) {
      menu('shop')
      return
    }
    if (k === 'KeyE' || k === 'KeyF') {
      game.interact(k === 'KeyF')
      view.look = 0
      view.pitch = 0
    }
    if (k === 'KeyX' && !game.ride) view.shoulder *= -1
    if (k === 'KeyC' && game.ride) view.mode = (view.mode + 1) % 3
    if (k === 'KeyH' && game.ride) audio.play('horn')
    if (k === 'KeyR') game.action('reload')
    if (k === 'KeyV') game.action('heal')
    if (k === 'Space') game.action('jump')
    if (game.result) {
      menu('result')
      game.result = ''
    }
  })
  window.addEventListener('keyup', (e) => keys.delete(e.code))
  canvas.addEventListener('contextmenu', (e) => e.preventDefault())
  canvas.addEventListener('mousedown', (e) => {
    audio.init()
    if (e.button === 2 && !game.ride) game.aim = true
    if (e.button === 0 && game.aim) game.action('pulse')
    else if (e.button === 0 && !document.pointerLockElement)
      canvas.requestPointerLock?.()?.catch(() => {})
  })
  window.addEventListener('mouseup', (e) => {
    if (e.button === 2) game.aim = false
  })
  window.addEventListener('mousemove', (e) => {
    if (screen || (!document.pointerLockElement && !e.buttons)) return
    game.cam += clamp(e.movementX, -200, 200) * (game.aim ? 0.002 : 0.004)
    view.pitch = clamp(view.pitch + e.movementY * 0.003, -0.31, 0.69)
    view.look = 1.33
  })
  window.addEventListener('blur', () => {
    if (!screen) menu('pause')
  })
  window.addEventListener('resize', () => view.resize())
  canvas.addEventListener('webglcontextlost', () => {
    view.engine.stopRenderLoop()
    fatal('Graphics context lost. Reload your last safe save.')
  })
}
function frame() {
  const now = performance.now(),
    elapsed = Math.min(0.16, (now - last) / 1000)
  last = now
  audio.update(game.ride?.speed ?? null, !!screen, game.alert)
  if (screen) return
  acc += elapsed
  while (acc >= dt) {
    if (game.ride && (view.look -= dt) < 0) {
      game.cam += turn(game.ride.a - game.cam) * dt * 6.7
      view.pitch *= 0.95
    }
    if (!game.ride) {
      if (keys.has('ArrowLeft')) game.cam -= dt * 2
      if (keys.has('ArrowRight')) game.cam += dt * 2
    }
    game.tick(keys)
    acc -= dt
  }
  view.render(game, elapsed, keys.has('KeyX'))
  hud(game, view, north)
  if (game.result) {
    menu('result')
    game.result = ''
  }
}
async function boot() {
  try {
    view = new View(canvas)
    preferences()
    view.resize()
    init(load())
    controls()
    await view.scene.whenReadyAsync()
    frame()
    menu()
    view.engine.runRenderLoop(frame)
  } catch (e) {
    console.error(e)
    fatal(String(e))
  }
}
void boot()
if (
  'serviceWorker' in navigator &&
  location.protocol !== 'file:' &&
  !document.querySelector('script[src*="@vite/client"]')
) {
  navigator.serviceWorker.register('./sw.js').catch(() => console.warn('Offline cache unavailable'))
}
