import './styles.css'
import { AudioDesk } from './audio.ts'
import { EQUIPMENT, RULES, TICK, WEAPONS, type Item } from './content.ts'
import { Field } from './field.ts'
import { BLOCKS, DEPTH, distance, locationAt, SIDE_NAMES, SITES, WIDTH } from './map.ts'
import { emptyInput, equip, Match, type Agent, type Cue, type Input } from './simulation.ts'

const canvas = document.querySelector<HTMLCanvasElement>('#field')!
const app = document.querySelector<HTMLElement>('#app')!
const audio = new AudioDesk()
const badge = '<i class="badge" aria-hidden="true"></i>'
const currency = (amount: number) => '$' + amount.toLocaleString('en-US')
const timeText = (seconds: number) => {
  const value = Math.max(0, Math.ceil(seconds))
  return Math.floor(value / 60) + ':' + String(value % 60).padStart(2, '0')
}
const keys = new Set<string>()
const prefersReduced = matchMedia('(prefers-reduced-motion: reduce)').matches
const defaults = { sensitivity: 1, audio: .62, reduced: prefersReduced, reticle: 'white', dynamic: true, captions: true, difficulty: 'standard' as 'standard' | 'relaxed' }
const preferences = { ...defaults }
try { Object.assign(preferences, JSON.parse(localStorage.getItem('last-protocol-settings') ?? '{}')) } catch { /* Storage may be disabled. */ }
audio.change(preferences.audio)
const save = () => { try { localStorage.setItem('last-protocol-settings', JSON.stringify(preferences)) } catch { /* Settings still apply. */ } }

type Modal = 'store' | 'help' | 'settings' | ''
let field: Field
let match: Match | undefined
let modal: Modal = ''
let hold = false
let paused = false
let pointerEver = false
let yaw = 0, pitch = 0, follow = 0, activeRound = 0
let press = false, fire = false, ads = false, jump = false, ready = false, toss = false, drop = false
let reloadPress = false
let select: 1 | 2 | undefined
let previous: 1 | 2 = 2
let hurtAt = -10, hitAt = -10, hitHead = false, lastHp = 100
let mapOpen = false, scoreOpen = false
let feed: { html: string; time: number }[] = []
let message = '', messageUntil = 0
let frameTime = performance.now(), lag = 0, nextUi = 0
let lastLayout = ''
let lockBusy = false
let hudReady = false
let fatal = false

function id<T extends HTMLElement = HTMLElement>(name: string) { return document.getElementById(name) as T | null }
function setText(name: string, value: string) { const node = id(name); if (node && node.textContent !== value) node.textContent = value }
function setHTML(name: string, value: string) { const node = id(name); if (node && node.innerHTML !== value) node.innerHTML = value }
function toggle(name: string, show: boolean) { const node = id(name); if (node) node.hidden = !show }
const locked = () => document.pointerLockElement === canvas
function showFatal(description: string) {
  fatal = true
  app.innerHTML = '<div class="fatal"><div class="eyebrow">' + badge + ' FIELD SYSTEMS</div><h1>Display unavailable</h1><p>' + description + '</p><button class="primary" data-action="retry">Reload game <span>↗</span></button></div>'
}

function menu() {
  hudReady = false
  app.innerHTML = `<main class="lobby">
    <header class="site-header">
      <div class="logotype">${badge}<span>LAST<span class="logotype-gap">PROTOCOL</span></span></div>
      <nav aria-label="Game options"><button data-action="help">Field guide</button><button data-action="settings">Settings</button></nav>
    </header>
    <section class="hero">
      <div class="eyebrow"><span class="signal"></span> APERTURE ANNEX <span class="slash">/</span> ACCESS TERMINAL</div>
      <h1>LAST<br><em>PROTOCOL</em><span class="title-dot">.</span></h1>
      <p>Two vaults. One Cipher. Breach the Annex or lock it down in a 5v5 tactical operation.</p>
      <div class="lobby-actions"><button data-action="begin" class="primary">Deploy to Annex <span>↗</span></button><button data-action="help" class="quiet">Field guide <span>→</span></button></div>
      <div class="deployment-meta"><span>LOCAL BOT MATCH</span><span>SOLO PLAYER</span><span>QUICK FORMAT</span></div>
    </section>
    <div class="site-plaque"><div class="plaque-index">A</div><div><small>APERTURE ANNEX</small><strong>Turbine vault</strong></div></div>
    <footer class="site-footer"><span>LAST PROTOCOL <b>/</b> CIPHER BREACH</span><span><i class="signal"></i> OFFLINE READY</span></footer>
  </main><div id="overlay"></div>`
  renderOverlay()
}

function hud() {
  hudReady = true
  lastLayout = ''
  app.innerHTML = `<main class="hud">
    <div id="veil-screen" hidden></div><div id="hurt-screen"></div>
    <div class="field-brand">${badge}<div>LAST PROTOCOL<small>APERTURE ANNEX</small></div></div>
    <div id="score-top"></div>
    <div class="radar"><div class="radar-head"><span>TACTICAL</span><kbd>M</kbd></div><canvas id="radar" width="252" height="234"></canvas><div class="radar-foot"><i class="signal"></i><span id="location"></span></div></div>
    <div id="feed" class="feed"></div>
    <div id="markers"></div>
    <div id="reticle"><i></i><i></i><i></i><i></i><b></b></div>
    <div id="hit" hidden>×</div>
    <div id="announcements"></div>
    <div id="interact"></div>
    <div id="round-recap"></div>
    <div id="spectate"></div>
    <div class="bottom-hud">
      <div id="health"></div>
      <div id="bottom-center"></div>
      <div id="loadout"></div>
    </div>
    <div class="footkeys"><span><kbd>TAB</kbd> Roster</span><span><kbd>M</kbd> Map</span><span><kbd>ESC</kbd> Pause</span></div>
  </main><div id="overlay"></div>`
  renderOverlay()
}

function newMatch() {
  audio.enable()
  match = new Match(18742, preferences.difficulty)
  follow = 0; activeRound = 0; feed = []; message = ''; hurtAt = -10; hitAt = -10
  mapOpen = false; scoreOpen = false; paused = true; pointerEver = false
  modal = 'store'
  syncRound()
  hud()
}

function syncRound() {
  if (!match || activeRound === match.round) return
  activeRound = match.round
  yaw = match.player.yaw; pitch = 0; follow = 0
  lastHp = 100
  feed = []
  if (activeRound === RULES.swapAfter + 1) {
    message = 'Sides switched · Economy reset'
    messageUntil = match.time + 5
  }
}

function clearInput() {
  keys.clear()
  fire = press = ads = jump = ready = toss = drop = reloadPress = false
  select = undefined
  scoreOpen = mapOpen = false
}

function requestLook() {
  if (!match || match.phase === 'result' || lockBusy) return
  modal = ''
  hold = false
  if (locked()) { paused = false; renderOverlay(); return }
  audio.enable()
  lockBusy = true
  const failed = () => {
    lockBusy = false
    paused = true
    message = 'Mouse capture unavailable. Click Resume to retry.'
    messageUntil = Infinity
    renderOverlay()
  }
  try {
    const pending = canvas.requestPointerLock({ unadjustedMovement: true })
    if (pending && 'catch' in pending) void pending.catch(() => {
      try { void Promise.resolve(canvas.requestPointerLock()).catch(failed) } catch { failed() }
    })
  } catch {
    try { void Promise.resolve(canvas.requestPointerLock()).catch(failed) } catch { failed() }
  }
}

function open(which: Modal) {
  if (which === 'store' && (!match || match.phase !== 'buy' || distance(match.player, { x: 0, z: match.player.side === 0 ? -33 : 33 }) > 16)) return
  modal = which
  if (match) {
    paused = true
    hold = which === 'store'
    clearInput()
    if (locked()) document.exitPointerLock()
  }
  renderOverlay()
}

document.addEventListener('pointerlockchange', () => {
  lockBusy = false
  if (!match || match.phase === 'result') return
  if (locked()) {
    paused = false
    pointerEver = true
    message = ''
  } else {
    clearInput()
    paused = true
  }
  renderOverlay()
})
document.addEventListener('pointerlockerror', () => {
  lockBusy = false
  if (!locked() && match && !modal) { paused = true; renderOverlay() }
})
window.addEventListener('blur', clearInput)
canvas.addEventListener('click', () => { if (match && paused && !modal) requestLook() })
window.addEventListener('contextmenu', event => event.preventDefault())
document.addEventListener('mousemove', event => {
  if (!locked() || !match || paused || match.player.hp <= 0) return
  const scale = preferences.sensitivity * (ads && equip(match.player).id === 'sable' ? .54 : 1)
  yaw += event.movementX * .00205 * scale
  pitch = Math.max(-1.48, Math.min(1.48, pitch + event.movementY * .00205 * scale))
})
document.addEventListener('mousedown', event => {
  if (!locked() || paused || modal) return
  if (event.button === 0) { fire = true; press = true }
  if (event.button === 2) ads = true
})
document.addEventListener('mouseup', event => {
  if (event.button === 0) fire = false
  if (event.button === 2) ads = false
})
document.addEventListener('wheel', event => {
  if (!locked() || !match) return
  event.preventDefault()
  if (match.player.hp > 0) select = equip(match.player) === match.player.primary ? 2 : 1
  else changeFollow(event.deltaY > 0 ? 1 : -1)
}, { passive: false })

document.addEventListener('keydown', event => {
  if (!match || !locked() || paused) return
  const key = event.code
  if (['Tab', 'Space', 'KeyM', 'ArrowLeft', 'ArrowRight'].includes(key)) event.preventDefault()
  keys.add(key)
  if (key === 'Tab') scoreOpen = true
  if (key === 'KeyM') mapOpen = true
  if (event.repeat) return
  if (key === 'KeyB') open('store')
  if (key === 'Enter') ready = true
  if (key === 'Digit1' || key === 'Digit2') select = key === 'Digit1' ? 1 : 2
  if (key === 'KeyQ') select = previous
  if (key === 'Digit4') toss = true
  if (key === 'KeyG') drop = true
  if (key === 'KeyR') reloadPress = true
  if (key === 'Space') jump = true
  if (key === 'ArrowRight' || key === 'ArrowLeft') changeFollow(key === 'ArrowRight' ? 1 : -1)
})
document.addEventListener('keyup', event => {
  keys.delete(event.code)
  if (event.code === 'Tab') scoreOpen = false
  if (event.code === 'KeyM') mapOpen = false
})
function changeFollow(dir: number) {
  if (!match || match.player.hp > 0) return
  const list = match.agents.filter(actor => actor.team === 0 && actor.hp > 0)
  if (list.length) follow = list[(list.findIndex(actor => actor.id === follow) + dir + list.length) % list.length].id
}
function cameraActor() {
  if (!match) return undefined
  if (match.player.hp > 0) return match.player
  const teammate = match.agents[follow]
  if (teammate?.hp > 0) return teammate
  follow = match.agents.find(actor => actor.team === 0 && actor.hp > 0)?.id ?? 0
  return match.agents[follow]
}
function input(): Input {
  const intent = emptyInput(yaw, pitch)
  intent.forward = Number(keys.has('KeyW')) - Number(keys.has('KeyS'))
  intent.strafe = Number(keys.has('KeyD')) - Number(keys.has('KeyA'))
  intent.walk = keys.has('ShiftLeft') || keys.has('ShiftRight')
  intent.crouch = keys.has('ControlLeft') || keys.has('ControlRight')
  intent.reload = reloadPress || keys.has('KeyR')
  intent.interact = keys.has('KeyE')
  Object.assign(intent, { fire, press, jump, ready, throw: toss, drop, select })
  press = jump = ready = toss = drop = reloadPress = false
  if (select && match && select !== match.player.slot && (select === 2 || match.player.primary)) previous = match.player.slot
  select = undefined
  return intent
}

const shopRows: [Item, string][] = [
  ['kite', 'Mobile automatic. Strong at short range.'], ['aster', 'Controlled bursts. Reliable at mid range.'],
  ['sable', 'Heavy single shots. Right mouse to scope.'], ['vest', 'Absorbs a portion of body damage.'],
  ['veil', 'Blocks sight for 17 seconds. Press 4 to throw.'], ['kit', 'Custodian only. Disarm in 5 seconds.'],
]
function storeView() {
  const actor = match!.player
  const cards = (rows: typeof shopRows) => rows.map(([item, description]) => {
    const spec = item in WEAPONS ? WEAPONS[item as keyof typeof WEAPONS] : EQUIPMENT[item as keyof typeof EQUIPMENT]
    const receipt = actor.receipts.some(entry => entry.item === item)
    const rifleBought = actor.receipts.some(entry => entry.item in WEAPONS)
    const owned = actor.primary?.id === item || item === 'vest' && actor.armor === 100 || item === 'kit' && actor.kit || item === 'veil' && actor.veil
    const locked = item === 'kit' && actor.side === 0
    const unavailable = locked || owned || actor.cash < spec.cost || item in WEAPONS && rifleBought
    return `<button class="shop-item ${owned ? 'owned' : ''}" data-action="${receipt ? 'refund' : 'buy'}" data-item="${item}" ${!receipt && unavailable ? 'disabled' : ''}>
      <span class="item-art art-${item}"></span><span class="item-name">${spec.name}</span><span class="item-desc">${description}</span>
      <span class="item-price">${receipt ? 'Refund ' + currency(spec.cost) : locked ? 'Defense only' : owned ? 'Equipped' : currency(spec.cost)}</span></button>`
  }).join('')
  return `<section class="dialog store" role="dialog" aria-label="Requisition">
    <div class="dialog-identity"><div class="eyebrow">${badge} ROUND ${String(match!.round).padStart(2, '0')} <span class="slash">/</span> ${SIDE_NAMES[actor.side].toUpperCase()}</div><div class="balance">${currency(actor.cash)}<small>AVAILABLE</small></div></div>
    <h2>Requisition</h2><div class="dialog-sub">Gear survives with you. Unused purchases can be refunded before deployment.</div>
    <div class="store-group"><div class="group-title">PRIMARY WEAPONS</div><div class="store-grid">${cards(shopRows.slice(0, 3))}</div></div>
    <div class="store-group"><div class="group-title">FIELD EQUIPMENT</div><div class="store-grid">${cards(shopRows.slice(3))}</div></div>
    <div class="dialog-foot"><span>${actor.primary ? WEAPONS[actor.primary.id].name + ' equipped' : 'P-5 Vela ready'} <b>·</b> ${actor.armor ? 'Vest ready' : 'No armor'}</span><button class="primary" data-action="deploy">Deploy <span>↗</span></button></div>
  </section>`
}

const bind = (keys: string, action: string) => `<div class="binding"><span>${action}</span><kbd>${keys}</kbd></div>`
function guide() {
  return `<section class="dialog guide" role="dialog" aria-label="Field guide">
    <div class="eyebrow">${badge} APERTURE ANNEX <span class="slash">/</span> BRIEFING</div><h2>Field guide</h2>
    <div class="briefing"><div><b>Intrusion</b><p>Carry the Cipher to either vault. Hold E inside the painted boundary to arm it, then defend it until breach.</p></div><div><b>Custodian</b><p>Keep the vaults secure. If the Cipher is armed, approach it and hold E to disarm. A tool cuts the time to 5 seconds.</p></div></div>
    <div class="bindings">${[
      ['W A S D', 'Move'], ['MOUSE', 'Aim / fire'], ['SHIFT / CTRL', 'Walk / crouch'], ['SPACE', 'Jump'],
      ['R', 'Reload'], ['E', 'Arm / disarm / pick up'], ['1 / 2 / Q', 'Primary / sidearm / previous'], ['4', 'Throw Veil canister'],
      ['B / ENTER', 'Buy / end buy phase'], ['G', 'Drop Cipher or primary'], ['M / TAB', 'Map / roster'], ['← / →', 'Follow teammate'],
    ].map(([key, action]) => bind(key, action)).join('')}</div>
    <div class="dialog-foot"><span>Stop before firing for tighter shots.</span><button class="primary" data-action="close">Back <span>↗</span></button></div>
  </section>`
}
function settings() {
  const options = (value: string, choices: [string, string][]) => choices.map(([key, label]) => '<option value="' + key + '"' + (value === key ? ' selected' : '') + '>' + label + '</option>').join('')
  return `<section class="dialog settings" role="dialog" aria-label="Settings">
    <div class="eyebrow">${badge} APERTURE ANNEX <span class="slash">/</span> PREFERENCES</div><h2>Settings</h2>
    <div class="setting-list">
    <label>Mouse sensitivity <span><input type="range" min=".25" max="2.5" step=".05" data-setting="sensitivity" value="${preferences.sensitivity}"><output id="sensitivity-value">${preferences.sensitivity.toFixed(2)}</output></span></label>
    <label>Master volume <span><input type="range" min="0" max="1" step=".01" data-setting="audio" value="${preferences.audio}"><output id="audio-value">${Math.round(preferences.audio * 100)}%</output></span></label>
    <label>Reticle color <select data-setting="reticle">${options(preferences.reticle, [['white','Ice white'],['lime','Citron'],['pink','Orchid']])}</select></label>
    <label>Bot difficulty <select data-setting="difficulty" ${match ? 'disabled' : ''}>${options(preferences.difficulty, [['standard','Standard'],['relaxed','Relaxed']])}</select></label>
    <label>Dynamic reticle <input type="checkbox" data-setting="dynamic" ${preferences.dynamic ? 'checked' : ''}></label>
    <label>Objective captions <input type="checkbox" data-setting="captions" ${preferences.captions ? 'checked' : ''}></label>
    <label>Reduced motion and flash <input type="checkbox" data-setting="reduced" ${preferences.reduced ? 'checked' : ''}></label>
    </div><div class="dialog-foot"><span>Preferences are stored on this device.</span><button class="primary" data-action="close">Back <span>↗</span></button></div>
    </section>`
}
function renderOverlay() {
  const pane = id('overlay')
  if (!pane) return
  pane.className = ''
  if (match?.phase === 'result') {
    pane.className = 'overlay result-overlay'
    pane.innerHTML = resultView()
  } else if (modal) {
    pane.className = 'overlay'
    pane.innerHTML = modal === 'store' ? storeView() : modal === 'help' ? guide() : settings()
  } else if (match && paused) {
    pane.className = 'overlay pause-overlay'
    pane.innerHTML = `<section class="dialog pause" role="dialog" aria-label="Paused"><div class="eyebrow">${badge} CIPHER BREACH</div><h2>Paused</h2><p>${message || 'The operation is on hold.'}</p>
      <button class="primary" data-action="resume">Resume <span>↗</span></button><nav><button data-action="help">Field guide</button><button data-action="settings">Settings</button><button data-action="lobby">Return to terminal</button></nav></section>`
  } else {
    pane.innerHTML = ''
  }
}

function resultView() {
  const game = match!
  const win = game.score[0] > game.score[1]
  const rows = game.log.map(log => `<div class="result-row"><span>${String(log.round).padStart(2, '0')}</span><span class="${log.winner === 0 ? 'friendly' : 'hostile'}">${log.winner === 0 ? 'Your unit' : 'Opposition'}</span><span>${log.reason}</span></div>`).join('')
  const econ = game.log.map(log => `<div class="econ-bar" title="Round ${log.round} · Your unit ${currency(log.economy[0])} · Opposition ${currency(log.economy[1])}"><i style="height:${Math.max(5, log.economy[0] / 600)}%"></i><i style="height:${Math.max(5, log.economy[1] / 600)}%"></i></div>`).join('')
  return `<section class="dialog result" role="dialog" aria-label="Match result">
    <div class="dialog-identity"><div class="eyebrow">${badge} APERTURE ANNEX <span class="slash">/</span> DEBRIEF</div><div class="result-score"><span>${game.score[0]}</span><b>:</b><span>${game.score[1]}</span></div></div>
    <h2>${win ? 'Operation won' : 'Operation lost'}</h2>
    <div class="results-grid"><div class="timeline"><div class="group-title">ROUND LOG</div>${rows}</div><div class="result-details"><div class="group-title">YOUR RECORD</div><div class="statgrid"><div><b>${game.player.kills}</b><span>Eliminations</span></div><div><b>${game.player.deaths}</b><span>Deaths</span></div><div><b>${game.player.plants}</b><span>Armed</span></div><div><b>${game.player.defuses}</b><span>Disarmed</span></div></div><div class="group-title">TEAM CASH BY ROUND</div><div class="econ" aria-label="Team cash after each round">${econ}</div><p><span class="friendly">Your unit</span> <span class="hostile">Opposition</span></p></div></div>
    <div class="dialog-foot"><button class="quiet" data-action="lobby">Return to terminal <span>→</span></button><button class="primary" data-action="begin">Play again <span>↗</span></button></div>
  </section>`
}

app.addEventListener('click', event => {
  const button = (event.target as HTMLElement).closest<HTMLButtonElement>('button[data-action]')
  if (!button) return
  const action = button.dataset.action
  if (action === 'retry') location.reload()
  else if (action === 'begin') newMatch()
  else if (action === 'help' || action === 'settings') open(action)
  else if (action === 'close') {
    modal = ''
    if (match) renderOverlay()
    else menu()
  } else if (action === 'deploy') {
    ready = true
    requestLook()
  } else if (action === 'resume') requestLook()
  else if (action === 'lobby') {
    match = undefined; modal = ''; paused = false; hold = false
    if (locked()) document.exitPointerLock()
    menu()
  } else if (match && (action === 'buy' || action === 'refund')) {
    match[action](match.player, button.dataset.item as Item)
    renderOverlay()
  }
})
app.addEventListener('input', event => {
  const input = event.target as HTMLInputElement | HTMLSelectElement
  const property = input.dataset.setting
  if (property === 'sensitivity' || property === 'audio') {
    preferences[property] = Number(input.value)
    setText(property + '-value', property === 'audio' ? Math.round(preferences.audio * 100) + '%' : preferences.sensitivity.toFixed(2))
    if (property === 'audio') { audio.enable(); audio.change(preferences.audio) }
  } else if (property === 'reticle') preferences.reticle = input.value
  else if (property === 'difficulty') preferences.difficulty = input.value === 'relaxed' ? 'relaxed' : 'standard'
  else if ((property === 'captions' || property === 'dynamic' || property === 'reduced') && input instanceof HTMLInputElement) preferences[property] = input.checked
  save()
})
function drawRadar(canvas: HTMLCanvasElement, game: Match, pov: Agent) {
  const ctx = canvas.getContext('2d')!
  const width = canvas.width, height = canvas.height
  const edge = width > 300 ? 22 : 10
  const scale = Math.min((width - edge * 2) / WIDTH, (height - edge * 2) / DEPTH)
  const x = (x: number) => width / 2 + x * scale
  const y = (z: number) => height / 2 - z * scale
  ctx.clearRect(0, 0, width, height)
  ctx.fillStyle = '#101f1e'
  ctx.fillRect(x(-32), y(40), 64 * scale, 80 * scale)
  ctx.lineWidth = 1
  ctx.strokeStyle = '#213532'
  for (let i = -30; i <= 30; i += 5) { ctx.beginPath(); ctx.moveTo(x(i), y(-39)); ctx.lineTo(x(i), y(39)); ctx.stroke() }
  for (let i = -35; i <= 35; i += 5) { ctx.beginPath(); ctx.moveTo(x(-31), y(i)); ctx.lineTo(x(31), y(i)); ctx.stroke() }
  for (const b of BLOCKS) {
    if (b.y - b.h / 2 > 1.1) continue
    ctx.fillStyle = b.h > 3 ? '#53706a' : '#374f4a'
    ctx.fillRect(x(b.x - b.w / 2), y(b.z + b.d / 2), b.w * scale, b.d * scale)
  }
  for (const site of SITES) {
    const c = site.id === 'A' ? '#d9f3a1' : '#efa9d7'
    ctx.beginPath()
    ctx.arc(x(site.x), y(site.z), site.radius * scale, 0, Math.PI * 2)
    ctx.fillStyle = c + '33'; ctx.fill()
    ctx.strokeStyle = c; ctx.stroke()
    ctx.font = 'bold ' + (width > 300 ? 20 : 16) + 'px monospace'
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillStyle = c
    ctx.fillText(site.id, x(site.x), y(site.z))
  }
  for (const cloud of game.smoke) {
    ctx.beginPath(); ctx.arc(x(cloud.x), y(cloud.z), cloud.radius * scale, 0, 2 * Math.PI)
    ctx.fillStyle = '#a2aeb17d'; ctx.fill()
  }
  for (const friend of game.agents) {
    if (friend.team !== 0 || friend.hp <= 0 || friend.id === pov.id) continue
    ctx.beginPath(); ctx.arc(x(friend.x), y(friend.z), width > 300 ? 5 : 4.2, 0, Math.PI * 2)
    ctx.fillStyle = game.spike.carrier === friend.id ? '#ffc373' : '#7be2cf'; ctx.fill()
  }
  if (game.spike.position && (game.spike.site || game.player.side === 0)) {
    const p = game.spike.position
    ctx.fillStyle = '#ffc373'; ctx.fillRect(x(p.x) - 3, y(p.z) - 3, 6, 6)
  }
  if (pov.hp <= 0) return
  ctx.save()
  ctx.translate(x(pov.x), y(pov.z))
  ctx.rotate(pov.yaw)
  ctx.beginPath(); ctx.moveTo(0, -8); ctx.lineTo(6, 6); ctx.lineTo(0, 3); ctx.lineTo(-6, 6); ctx.closePath()
  ctx.fillStyle = '#f2f8e7'; ctx.fill(); ctx.restore()
}
function actorCard(actor: Agent, pov: Agent) {
  const ally = actor.team === 0
  return `<span class="unit-card ${ally ? 'friendly' : 'hostile'} ${actor.hp <= 0 ? 'down' : ''} ${actor.id === pov.id ? 'self' : ''}" title="${actor.name}"><i></i>${actor.name[0]}</span>`
}
function refreshHUD(game: Match, pov: Agent) {
  const human = game.player
  const side = human.side
  const armed = game.phase === 'armed'
  const isBuy = game.phase === 'buy'
  const expired = game.left < 10 && game.phase !== 'recap'
  const display = game.phase === 'recap' ? 'ROUND OVER' : armed ? 'CIPHER ARMED · ' + game.spike.site : isBuy ? 'BUY PHASE' : 'CIPHER BREACH'
  const a = game.agents.filter(actor => actor.team === 0)
  const b = game.agents.filter(actor => actor.team === 1)
  setHTML('score-top', `<div class="top-score">
    <div class="team-strip left-strip"><div class="team-name">YOUR UNIT <span>${SIDE_NAMES[side]}</span></div><div class="units">${a.map(actor => actorCard(actor, pov)).join('')}</div></div>
    <b class="score-number friendly">${game.score[0]}</b><div class="clock ${expired ? 'urgent' : ''}"><small>ROUND ${String(game.round).padStart(2, '0')}</small><strong>${timeText(game.left)}</strong></div><b class="score-number hostile">${game.score[1]}</b>
    <div class="team-strip right-strip"><div class="team-name">${SIDE_NAMES[1 - side]} <span>OPPOSITION</span></div><div class="units">${b.map(actor => actorCard(actor, pov)).join('')}</div></div>
    </div><div class="phase-tag ${armed ? 'armed' : ''}"><i class="signal"></i> ${display}</div>`)
  setText('location', locationAt(pov))
  const radar = id<HTMLCanvasElement>('radar')
  if (radar) drawRadar(radar, game, pov)
  setHTML('feed', feed.filter(entry => entry.time > game.time).slice(-4).reverse().map(entry => entry.html).join(''))
  setHTML('health', `<div class="location-tag"><i class="signal"></i> ${SIDE_NAMES[side].toUpperCase()}</div><div class="health-panel">
    <div><small>VITALS</small><strong class="${pov.hp < 30 ? 'hostile' : ''}">${pov.hp}</strong></div><div><small>ARMOR</small><strong>${pov.armor}</strong></div><div class="health-cash"><small>FUNDS</small><strong>${currency(human.cash)}</strong></div>
  </div>`)
  const gun = equip(pov)
  const spec = WEAPONS[gun.id]
  setHTML('loadout', `<div class="weapon-name"><small>${spec.type.toUpperCase()}</small><b>${spec.name}</b></div><div class="ammo ${gun.magazine < 4 ? 'hostile' : ''}"><strong>${String(gun.magazine).padStart(2, '0')}</strong><span>/ ${gun.reserve}</span></div>
  <div class="gear"><span class="${pov.primary ? '' : 'dim'}"><kbd>1</kbd> Primary</span><span><kbd>2</kbd> Vela</span><span class="${pov.veil ? '' : 'dim'}"><kbd>4</kbd> Veil</span>${pov.kit ? '<span>◆ Kit</span>' : ''}</div>`)
  const order = game.spike.site ? (side === 0 ? 'Defend the Cipher' : 'Retake and disarm') :
    side === 1 ? 'Secure both vaults' : game.spike.carrier === 0 ? 'Carry the Cipher to A or B' : game.spike.position ? 'Recover the Cipher' : 'Escort the Cipher carrier'
  setHTML('bottom-center', isBuy ? '<span class="control-chip"><kbd>B</kbd> Requisition <b>·</b> <kbd>ENTER</kbd> Start round</span>' :
    '<span class="objective-chip"><i class="signal"></i>' + order + '</span>')
  const task = game.action?.actor === pov.id ? game.action : undefined
  const canArm = game.canArm(pov), canDefuse = game.canDefuse(pov)
  const pick = !pov.primary && game.drops.some(drop => distance(drop, pov) < 1.8)
  const interaction = task ? `<b>${task.type === 'arm' ? 'Arming Cipher' : 'Disarming Cipher'}</b><span>${(task.duration - task.progress).toFixed(1)}s</span><div class="progress"><i style="width:${task.progress / task.duration * 100}%"></i></div>`
    : canArm || canDefuse ? `<kbd>E</kbd> Hold to ${canArm ? 'arm' : 'disarm'} Cipher` : pick ? '<kbd>E</kbd> Recover weapon' : pov.reload ? 'Reloading' : ''
  setHTML('interact', interaction && pov.hp > 0 ? '<div class="interact-chip">' + interaction + '</div>' : '')
  const recap = game.log.at(-1)
  setHTML('round-recap', game.phase === 'recap' && recap ? `<div class="recap"><div class="eyebrow">${badge} ROUND ${game.round} COMPLETE</div><strong>Round ${recap.winner === 0 ? 'secured' : 'lost'}</strong><span>${recap.reason}</span></div>` : '')
  setHTML('spectate', human.hp > 0 ? '' : '<div class="spectator"><b>' + (pov.hp > 0 ? 'SPECTATING ' + pov.name.toUpperCase() : 'UNIT ELIMINATED') + '</b><span>' + (pov.hp > 0 ? '← / →  Switch teammate' : 'Waiting for next round') + '</span></div>')
  setHTML('announcements', messageUntil > game.time && message && (preferences.captions || message.includes('Sides')) ? '<div class="announce">' + message + '</div>' : '')
  const layout = scoreOpen ? 'score' : mapOpen ? 'tactical' : ''
  const current = id('quick-panel')
  if (!layout && current) current.remove()
  if (layout) {
    const node = current ?? document.createElement('div')
    node.id = 'quick-panel'
    if (lastLayout !== layout || !current) {
      node.className = 'quick-panel'
      node.innerHTML = layout === 'tactical' ? '<div class="eyebrow">APERTURE ANNEX</div><h3>Tactical map</h3><canvas id="large-map" width="510" height="432"></canvas><p>A · Turbine <b>/</b> B · Hydroponics</p>' : '<div class="eyebrow">CIPHER BREACH</div><h3>Round roster</h3><div id="roster"></div>'
      if (!current) app.append(node)
    }
    const large = id<HTMLCanvasElement>('large-map')
    if (large) drawRadar(large, game, pov)
    if (layout === 'score') setHTML('roster', [a, b].map(team => `<table><thead><tr><th>${team[0].team ? 'OPPOSITION' : 'YOUR UNIT'}</th><th>K</th><th>D</th><th>ARM</th><th>DIS</th><th>FUNDS</th></tr></thead>
      <tbody>${team.map(actor => `<tr class="${actor.hp > 0 ? '' : 'dim'}"><td>${actor.name}</td><td>${actor.kills}</td><td>${actor.deaths}</td><td>${actor.plants}</td><td>${actor.defuses}</td><td>${actor.team ? '—' : currency(actor.cash)}</td></tr>`).join('')}</tbody></table>`).join(''))
  }
  lastLayout = layout
}

function worldHUD(game: Match, pov: Agent) {
  const spread = preferences.dynamic ? Math.hypot(pov.vx, pov.vz) * .85 + Math.min(5, pov.shotCount) * Math.max(0, 1 - (game.time - pov.lastShot) * 3) : 0
  const cross = id('reticle')
  if (cross) {
    cross.style.setProperty('--gap', (4.5 + spread).toFixed(1) + 'px')
    cross.dataset.color = preferences.reticle
    cross.classList.toggle('scoped', ads && equip(pov).id === 'sable')
    cross.hidden = pov.hp <= 0
  }
  const hit = id('hit')
  if (hit) {
    hit.hidden = game.time - hitAt > .19
    hit.classList.toggle('critical', hitHead)
  }
  const hurt = id('hurt-screen')
  if (hurt) hurt.style.opacity = String(Math.max(0, .67 - (game.time - hurtAt) * 1.48))
  const blind = pov.hp <= 0
  id('veil-screen')?.classList.toggle('blackout', blind)
  toggle('veil-screen', blind || game.smoke.some(smoke => Math.hypot(pov.x - smoke.x, pov.z - smoke.z) < smoke.radius * .83))
  if (blind) { setHTML('markers', ''); return }
  const markers = SITES.map(site => {
    if (game.phase === 'armed' && game.spike.site !== site.id) return ''
    const at = field.bearings(pov, { x: site.x, y: 2.5, z: site.z })
    if (!at.front || at.x < 4 || at.x > 96 || at.y < 16 || at.y > 84 || at.distance < 5) return ''
    return `<div class="waypoint wp-${site.id.toLowerCase()}" style="left:${at.x.toFixed(1)}%;top:${at.y.toFixed(1)}%"><i>${site.id}</i><span>${Math.round(at.distance)} m</span></div>`
  })
  if (game.phase !== 'buy') {
    for (const ally of game.agents) {
      if (ally.team !== 0 || ally.id === pov.id || ally.hp <= 0) continue
      const at = field.bearings(pov, { x: ally.x, y: ally.y + 2.02, z: ally.z })
      if (at.front && at.x > 4 && at.x < 96 && at.y > 15 && at.y < 83 && at.distance < 38) {
        markers.push(`<div class="ally-marker" style="left:${at.x.toFixed(1)}%;top:${at.y.toFixed(1)}%">▾ ${at.distance < 19 ? ally.name : ''}</div>`)
      }
    }
  }
  const list = id('markers')
  if (list) list.innerHTML = markers.join('')
}

function consume(events: Cue[], game: Match, pov: Agent) {
  field.cues(events, game.time)
  for (const event of events) {
    audio.play(event, pov)
    if (event.kind === 'down') {
      const source = game.agents[event.source]
      const target = game.agents[event.target]
      feed.push({ html: `<div class="feed-row ${source.id === 0 ? 'player-kill' : ''}"><b class="${source.team ? 'hostile' : 'friendly'}">${source.name}</b><span>${event.head ? '✦' : '›'} ${WEAPONS[event.weapon].name}</span><b class="${target.team ? 'hostile' : 'friendly'}">${target.name}</b></div>`, time: game.time + 5 })
    } else if (event.kind === 'shot' && event.source === 0 && event.hit) {
      hitAt = game.time; hitHead = event.head
    } else if (event.kind === 'arm' || event.kind === 'defuse' || event.kind === 'burst') {
      message = event.kind === 'arm' ? 'Cipher armed at Vault ' + game.spike.site : event.kind === 'defuse' ? 'Cipher disarmed' : 'Cipher breach complete'
      messageUntil = game.time + 3
    }
  }
  feed = feed.filter(entry => entry.time > game.time)
}

function frame() {
  if (fatal) return
  const now = performance.now()
  const dt = Math.min((now - frameTime) / 1000, .18)
  frameTime = now
  if (match) {
    const before = match.phase
    if (!paused || hold && pointerEver) {
      lag += dt
      while (lag >= TICK) {
        match.step(input())
        syncRound()
        lag -= TICK
      }
    } else lag = 0
    if (match.player.hp < lastHp) hurtAt = match.time
    lastHp = match.player.hp
    const pov = cameraActor()!
    consume(match.cues.splice(0), match, pov)
    if (before !== match.phase) {
      if (match.phase === 'result') {
        modal = ''; hold = false; paused = true
        if (locked()) document.exitPointerLock()
        renderOverlay()
      } else if (modal === 'store' && match.phase !== 'buy') {
        modal = ''; hold = false; paused = true; renderOverlay()
      }
    }
    if (hudReady && (now > nextUi || before !== match.phase)) {
      refreshHUD(match, pov)
      nextUi = now + 66
    }
    field.render(match, pov, dt, ads && match.player.hp > 0, preferences.reduced)
    worldHUD(match, pov)
  } else field.render(undefined, undefined, dt, false, preferences.reduced)
}

try {
  field = new Field(canvas)
  menu()
  field.engine.runRenderLoop(frame)
  field.engine.onContextLostObservable.add(() => showFatal('The graphics context was lost. Reload to reconnect to the render device.'))
} catch (error) {
  console.error(error)
  showFatal('Last Protocol needs WebGL 2. Open it in a desktop Chromium browser with hardware acceleration enabled.')
}



