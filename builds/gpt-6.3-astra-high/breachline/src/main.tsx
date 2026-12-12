import React, { useEffect, useState } from 'react'
import { createRoot } from 'react-dom/client'
import '@fontsource/barlow-condensed/latin-700.css'
import '@fontsource/barlow-condensed/latin-800-italic.css'
import '@fontsource/barlow/latin-600.css'
import '@fontsource/ibm-plex-mono/latin-600.css'
import './style.css'
import { clamp, guns, Kit, kits, mods, perks, teams, validKit } from './data'
import { defaults, dt, idle, Match, Rules } from './sim'
import { Display, options, Options } from './render'
import { clock } from './hud'
const app = createRoot(document.getElementById('app')!),
  canvas = document.querySelector('canvas')!
const storageKey = 'breachline-k17-1'
type Profile = {
  xp: number
  wins: number
  games: number
  kills: number
  assists: number
  slot: number
  kits: Kit[]
  settings: Options
  rules: Rules
}
function load(): Profile {
  try {
    const p = JSON.parse(localStorage.getItem(storageKey) || 'null') as Profile
    if (
      p &&
      Array.isArray(p.kits) &&
      p.kits.length === 5 &&
      p.kits.every(validKit) &&
      p.kits[p.slot] &&
      Object.keys(options).every((k) => Number.isFinite(p.settings[k as keyof Options])) &&
      [1, 3, 6].includes(p.rules.size) &&
      [0, 1, 2].includes(p.rules.skill) &&
      [10, 25, 50, 75].includes(p.rules.limit) &&
      [120, 300, 480].includes(p.rules.seconds)
    )
      return p
  } catch {}
  return {
    xp: 0,
    wins: 0,
    games: 0,
    kills: 0,
    assists: 0,
    kits,
    slot: 0,
    settings: options,
    rules: defaults,
  }
}
const profile = load()
function save() {
  try {
    localStorage.setItem(storageKey, JSON.stringify(profile))
  } catch {}
}
const level = () => Math.min(30, 1 + Math.floor(profile.xp / 2000))
const kit = () => profile.kits[profile.slot]
type Page =
  'home' | 'play' | 'loadout' | 'setup' | 'settings' | 'pause' | 'results' | 'profile' | 'controls'
let page: Page = 'home',
  match: Match | null = null,
  display: Display,
  remaining = 0,
  tab = false,
  drag = false,
  failed = false
let frame = idle(),
  held = new Set<string>(),
  fire = false,
  aim = false,
  carry = 0
function clear() {
  held.clear()
  frame = idle()
  fire = aim = tab = false
}
function change(p: Page) {
  page = p
  clear()
  if (p !== 'play' && document.pointerLockElement) document.exitPointerLock()
  drawUI()
}
function lock() {
  drag = false
  const fallback = () => {
    drag = true
    drawUI()
  }
  try {
    if (!canvas.requestPointerLock) return fallback()
    const promise = canvas.requestPointerLock()
    promise?.catch(fallback)
  } catch {
    fallback()
  }
}
function play(start = false) {
  display.audio.start(profile.settings.volume)
  if (start) {
    match = new Match({ ...profile.rules }, { ...kit() }, Math.floor(Math.random() * 1e8))
    remaining = 2.4
    display.hud.reset()
    display.audio.play({ type: 'start', who: 0, at: match.me.eye }, match.me)
  }
  change('play')
  lock()
}
function home() {
  match = null
  change('home')
}
function back() {
  change(match ? 'pause' : 'home')
}
function drawUI() {
  if (!failed) app.render(<UI />)
}
function finish(m: Match) {
  profile.games++
  profile.xp += m.xp
  profile.kills += m.me.kills
  profile.assists += m.me.assists
  if (m.winner === 0) profile.wins++
  save()
  change('results')
}
const callsigns = ['Assault', 'Runner', 'Scout', 'Breach', 'Heavy']
function Sigil() {
  return (
    <svg className="logo" viewBox="0 0 60 50">
      <path fill="currentColor" d="M0 45 20 5h11L11 45zm17 0L37 5h11L28 45zm17 0 13-26 6 11-8 15z" />
    </svg>
  )
}
function Rifle({ id }: { id: number }) {
  const len = [184, 144, 195, 198, 202, 217][id]
  return (
    <svg className="rifle" viewBox="0 0 235 68" fill="currentColor">
      <path d={`M4 22h44v4h11v-5h7v-4h48v4h${len - 114}v15h-64l-10 3H84L74 60H61l5-22H49L8 53H4z`} />
      <path d={`M${len} 26h22v8h-22zm16-4h10v16h-10zm-27-6h4v8h-4z`} />
      <path
        d={id === 4 ? 'M96 36h39v27H96z' : id === 3 ? 'M115 37h58v5h-58z' : 'M97 35h20l8 24-19 5z'}
      />
      <path
        d={id === 5 || id === 2 ? 'M62 5h65v10H62zM57 2h14v16H57zm62 0h14v16h-14z' : 'M73 6h23l6 12H73z'}
      />
      <path fill="#172731" d="M14 31h22L14 42zm66-4h25v3H80z" />
      {[0, 1, 2, 3].map((x) => (
        <path key={x} fill="#172731" d={`M${len - 10 - x * 9} 25h5v6h-5z`} />
      ))}
    </svg>
  )
}
function Top() {
  return (
    <header>
      <div className="stamp">
        <Sigil /> <b>BREACHLINE</b>
        <i /> <small>LOCAL PRACTICE</small>
      </div>
      <button className="account" onClick={() => change('profile')}>
        <span className="level">{String(level()).padStart(2, '0')}</span>
        <div>
          Guest Operator<small>{profile.xp.toLocaleString()} XP</small>
        </div>
      </button>
    </header>
  )
}
function Home() {
  return (
    <div className="shell">
      <Top />
      <section className="hero">
        <div className="eyebrow">
          <em /> TEAM CLASH &nbsp; / &nbsp; {profile.rules.size} V {profile.rules.size}
        </div>
        <h1>
          BREACH<span>LINE</span>
        </h1>
        <p>
          First to {profile.rules.limit} eliminations &nbsp; • &nbsp; {profile.rules.seconds / 60} min
          &nbsp; • &nbsp; Local bots
        </p>
        <button className="primary deploy" onClick={() => play(true)}>
          Deploy <span>❯❯</span>
        </button>
        <button className="kitcard" onClick={() => change('loadout')}>
          <Rifle id={kit().primary} />
          <div>
            <small>LOADOUT 0{profile.slot + 1}</small>
            {guns[kit().primary].name}
          </div>
          <span>›</span>
        </button>
        <nav>
          <button onClick={() => change('setup')}>Match setup</button>
          <button onClick={() => change('controls')}>Controls</button>
          <button onClick={() => change('settings')}>Settings</button>
        </nav>
      </section>
      <div className="mapid">
        <small>04° 19′ N &nbsp; 152° 16′ E</small>
        <strong>Relay Station K-17</strong>
        <small>ISLAND COMMUNICATIONS FACILITY</small>
      </div>
      <footer>
        <small>
          <b>●</b> &nbsp; OFFLINE &nbsp; / &nbsp; BOT MATCH
        </small>
        <small>BREACHLINE &nbsp; // &nbsp; K-17</small>
      </footer>
    </div>
  )
}
function Loadout() {
  const k = kit(),
    g = guns[k.primary]
  function edit(field: keyof Kit, n: number) {
    k[field] = n
    save()
    drawUI()
  }
  function field(title: string, id: keyof Kit, list: string[], offset = 0) {
    return (
      <label>
        {title}
        <select value={k[id]} onChange={(e) => edit(id, +e.target.value)}>
          {list.map((n, i) => (
            <option key={i} value={i + offset}>
              {n}
            </option>
          ))}
        </select>
      </label>
    )
  }
  return (
    <>
      <div className="slots">
        {callsigns.map((n, i) => (
          <button
            key={n}
            className={profile.slot === i ? 'chosen' : ''}
            onClick={() => {
              profile.slot = i
              save()
              drawUI()
            }}
          >
            0{i + 1} &nbsp; {n}
          </button>
        ))}
      </div>
      <div className="preview">
        <Rifle id={k.primary} />
        <div>
          <small>{g.role}</small>
          <h3>{g.name}</h3>
          <small>
            {g.cap} ROUNDS &nbsp; / &nbsp; {Math.round(60 / g.cycle)} RPM &nbsp; / &nbsp; {g.range} M
          </small>
        </div>
      </div>
      {field(
        'Primary',
        'primary',
        guns.slice(0, 6).map((g) => g.name),
      )}
      {field(
        'Sidearm',
        'side',
        guns.slice(6).map((g) => g.name),
        6,
      )}
      {field('Attachment', 'mod', mods)}
      {field('Perk', 'perk', perks)}
      <button
        className="primary full"
        onClick={() => {
          if (match) {
            match.kit = { ...kit() }
            play()
          } else play(true)
        }}
      >
        {match ? 'Equip next spawn & resume' : 'Deploy with loadout'} ›
      </button>
    </>
  )
}
function Setup() {
  function rule(label: string, key: keyof Rules, values: number[], names?: string[]) {
    return (
      <label>
        {label}
        <select
          value={profile.rules[key]}
          onChange={(e) => {
            profile.rules[key] = +e.target.value
            save()
            drawUI()
          }}
        >
          {values.map((v, i) => (
            <option key={i} value={v}>
              {names?.[i] ?? v}
            </option>
          ))}
        </select>
      </label>
    )
  }
  return (
    <>
      <p>Team Clash &nbsp; / &nbsp; Relay Station K-17</p>
      {rule('Team size', 'size', [6, 3, 1], ['6 vs 6', '3 vs 3', '1 vs 1'])}
      {rule('Bot difficulty', 'skill', [0, 1, 2], ['Easy', 'Normal', 'Hard'])}
      {rule('Score limit', 'limit', [10, 25, 50, 75])}
      {rule('Time limit', 'seconds', [120, 300, 480], ['2 minutes', '5 minutes', '8 minutes'])}
      <button className="primary full" onClick={() => play(true)}>
        Deploy ›
      </button>
    </>
  )
}
function Settings() {
  function slider(title: string, k: keyof Options, min: number, max: number, step: number) {
    return (
      <label>
        {title}
        <input
          type="range"
          value={profile.settings[k]}
          min={min}
          max={max}
          step={step}
          onChange={(e) => {
            profile.settings[k] = +e.target.value
            save()
            if (k === 'scale') display.resize()
            drawUI()
          }}
        />
        <small>{profile.settings[k]}</small>
      </label>
    )
  }
  return (
    <>
      {slider('Mouse sensitivity', 'sensitivity', 0.1, 10, 0.1)}
      {slider('ADS sensitivity', 'ads', 0.2, 1.5, 0.05)}
      {slider('Field of view', 'fov', 75, 110, 1)}
      {slider('Render scale', 'scale', 0.5, 1, 0.05)}
      {slider('Camera motion', 'motion', 0, 1, 0.1)}
      {slider('Master volume', 'volume', 0, 1, 0.01)}
    </>
  )
}
function Scoreboard({ m }: { m: Match }) {
  return (
    <div className="scores">
      {teams.map((team, i) => (
        <div key={i}>
          <h3>
            {team} <span>{m.score[i]}</span>
          </h3>
          <div className="row">
            <small>OPERATOR</small>
            <small>K</small>
            <small>D</small>
            <small>A</small>
          </div>
          {m.units
            .filter((u) => u.team === i)
            .sort((a, b) => b.kills - a.kills || b.assists - a.assists)
            .map((u) => (
              <div key={u.id} className={'row ' + (u.id ? '' : 'you')}>
                <span>{u.name}</span>
                <b>{u.kills}</b>
                <b>{u.deaths}</b>
                <b>{u.assists}</b>
              </div>
            ))}
        </div>
      ))}
    </div>
  )
}
function UI() {
  const [, refresh] = useState(0)
  useEffect(() => {
    if (page === 'play' && tab) {
      const n = setInterval(() => refresh((v) => v + 1), 200)
      return () => clearInterval(n)
    }
  })
  if (page === 'home') return <Home />
  if (page === 'play' && !tab)
    return drag ? (
      <div className="hint">Pointer Lock unavailable · Drag to aim · Esc to pause</div>
    ) : null
  const m = match!
  const title = {
    pause: 'Paused',
    loadout: 'Loadouts',
    settings: 'Settings',
    controls: 'Controls',
    setup: 'Match setup',
    profile: 'Profile',
    results: m?.winner === 0 ? 'Victory' : m?.winner === 1 ? 'Defeat' : 'Draw',
    play: 'Team clash',
  }[page]
  return (
    <div className="overlay">
      <div className={'panel ' + page}>
        <div className="eyebrow">
          <em /> K-17 &nbsp; / &nbsp;{' '}
          {page === 'results' ? 'AFTER ACTION' : page === 'play' ? clock(m.left) : 'PRACTICE'}
        </div>
        <h2>{title}</h2>
        {page !== 'play' && page !== 'results' && page !== 'pause' && (
          <button className="back" onClick={back}>
            ‹ &nbsp; Back
          </button>
        )}
        {page === 'loadout' && <Loadout />}
        {page === 'setup' && <Setup />}
        {page === 'settings' && <Settings />}
        {page === 'profile' && (
          <>
            <h3>Guest Operator &nbsp; / &nbsp; Level {level()}</h3>
            <p>
              {profile.xp} XP &nbsp; • &nbsp; {profile.games} matches &nbsp; • &nbsp; {profile.wins} wins
            </p>
            <p>
              {profile.kills} eliminations &nbsp; • &nbsp; {profile.assists} assists
            </p>
            <p>Stored on this browser. All kits are available in Practice.</p>
          </>
        )}
        {page === 'controls' && (
          <div className="bindings">
            {[
              ['W A S D', 'Move'],
              ['Mouse', 'Look'],
              ['LMB / RMB', 'Fire / Aim'],
              ['Shift', 'Sprint'],
              ['C / Ctrl', 'Crouch'],
              ['Space', 'Jump / Mantle'],
              ['1 / 2 / Wheel', 'Switch'],
              ['R / F', 'Reload / Melee'],
              ['G / Q', 'Frag / Flash'],
              ['V / B', 'Fire mode / Inspect'],
              ['X', 'Ping'],
              ['3 / 4', 'Select / Deploy'],
              ['Tab', 'Scoreboard'],
              ['M', 'Next loadout'],
              ['Esc', 'Pause'],
            ].map(([a, b]) => (
              <div key={a}>
                <small>{a}</small>
                {b}
              </div>
            ))}
            <p>
              Each life, earn 1 Momentum per elimination and ½ per assist. Deploy a radar sweep at 3, a
              mortar at your crosshair at 5, or a team equipment refresh at 8.
            </p>
          </div>
        )}
        {page === 'pause' && (
          <div className="menu">
            <button className="primary" onClick={() => play()}>
              Resume ›
            </button>
            <button onClick={() => change('loadout')}>Loadouts</button>
            <button onClick={() => change('settings')}>Settings</button>
            <button onClick={() => change('controls')}>Controls</button>
            <button onClick={home}>Leave match</button>
          </div>
        )}
        {(page === 'play' || page === 'results') && <Scoreboard m={m} />}
        {page === 'results' && (
          <>
            <div className="summary">
              +{m.xp} XP &nbsp; / &nbsp; LVL {level()} &nbsp; / &nbsp; Best streak {m.me.best} &nbsp; /
              &nbsp; Accuracy {Math.round((m.me.hits * 100) / (m.me.shots || 1))}%
            </div>
            <nav>
              <button className="primary" onClick={() => play(true)}>
                Play again ›
              </button>
              <button onClick={home}>Main menu</button>
            </nav>
          </>
        )}
      </div>
    </div>
  )
}

function pause() {
  if (page === 'play') change('pause')
}
document.addEventListener('pointerlockchange', () => {
  if (!document.pointerLockElement && !drag) pause()
})
document.addEventListener('visibilitychange', () => {
  if (document.hidden) pause()
})
window.addEventListener('blur', pause)
window.addEventListener('keydown', (e) => {
  if (e.repeat) return
  if (e.code === 'Escape') {
    if (page === 'play') pause()
    else if (page === 'pause') play()
    else if (page !== 'results' && page !== 'home') back()
    return
  }
  if (page !== 'play') return
  e.preventDefault()
  if (e.code === 'KeyM') {
    change('loadout')
    return
  }
  if (e.code === 'Tab') {
    tab = true
    drawUI()
  }
  held.add(e.code)
  frame.press.add(e.code)
})
window.addEventListener('keyup', (e) => {
  held.delete(e.code)
  if (e.code === 'Tab') {
    tab = false
    drawUI()
  }
})
window.addEventListener('mousemove', (e) => {
  if (
    page !== 'play' ||
    !match ||
    match.me.dead ||
    (!document.pointerLockElement && !(drag && e.buttons))
  )
    return
  const u = match.me,
    s = profile.settings,
    k = 0.00095 * s.sensitivity * (1 - u.ads * (1 - s.ads * Math.min(1, u.zoom / s.fov)))
  u.yaw += e.movementX * k
  u.pitch = clamp(u.pitch - e.movementY * k, -1.41, 1.41)
})
window.addEventListener('mousedown', (e) => {
  if (page !== 'play') return
  if (e.button === 0) {
    fire = true
    frame.press.add('fire')
  }
  if (e.button === 2) aim = true
})
window.addEventListener('mouseup', (e) => {
  if (!e.button) fire = false
  if (e.button === 2) aim = false
})
window.addEventListener('contextmenu', (e) => e.preventDefault())
window.addEventListener('wheel', () => {
  if (page === 'play') frame.press.add('switch')
})
function error(reason: string) {
  failed = true
  document.exitPointerLock?.()
  app.render(
    <div className="overlay">
      <div className="panel">
        <h2>Signal lost</h2>
        <p>{reason}</p>
        <button className="primary" onClick={() => location.reload()}>
          Retry
        </button>
      </div>
    </div>,
  )
}
let then = performance.now()
function loop() {
  if (failed) return
  const now = performance.now(),
    delta = Math.min(0.15, (now - then) / 1000)
  then = now
  if (match && page === 'play') {
    const m = match
    if (remaining > 0) remaining = Math.max(0, remaining - delta)
    else {
      carry += delta
      while (carry >= dt && !m.over) {
        const down = (s: string) => held.has(s)
        frame.x = +down('KeyD') - +down('KeyA')
        frame.z = +down('KeyW') - +down('KeyS')
        frame.sprint = down('ShiftLeft') || down('ShiftRight')
        frame.crouch = down('ControlLeft') || down('KeyC')
        frame.ads = aim
        frame.fire = fire || frame.press.has('fire')
        m.tick(frame)
        frame.press.clear()
        carry -= dt
        for (const event of m.events) display.event(event, m)
        m.events.length = 0
      }
      if (m.over) finish(m)
    }
  }
  display.draw(match, delta, now / 1000, page === 'play', remaining)
}
if (!canvas.getContext('webgl2', { antialias: true, preserveDrawingBuffer: true, stencil: true }))
  error('WebGL 2 is required. Enable hardware acceleration and reload.')
else {
  try {
    display = new Display(canvas, profile.settings)
    canvas.addEventListener('webglcontextlost', () =>
      error('Graphics context lost. Reload to reconnect.'),
    )
    drawUI()
    display.engine.runRenderLoop(loop)
  } catch (e) {
    console.error(e)
    error('Unable to initialize the 3D scene. Check WebGL 2 support.')
  }
}
