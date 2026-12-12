import { modes, lessons, rank, type Game, type Fare } from './game'
import {
  dist,
  route,
  tiers,
  cars,
  district,
  wrap,
  clamp,
  blocks,
  stops,
  type P,
} from './world'
import type { View } from './view'
export const $ = (id: string) => document.getElementById(id)!
const shapes: Record<string, string> = {
  sound: 'M3 9h4l5-4v14l-5-4H3z M16 8q4 4 0 8 M19 5q7 7 0 14',
  mute: 'M3 9h4l5-4v14l-5-4H3z M16 9l6 6m0-6-6 6',
  pause: 'M8 5v14M16 5v14',
  gear: 'M4 6h9m4 0h3M4 12h3m4 0h9M4 18h10m4 0h2M14 4v4M9 10v4m7 2v4',
  left: 'M15 5l-7 7 7 7',
  right: 'M9 5l7 7-7 7',
  go: 'M3 12h17m-7-7 7 7-7 7',
  bolt: 'M13 2L4 14h7l-1 8 10-13h-8z',
  pin: 'M12 22S4 14 4 9a8 8 0 0116 0c0 5-8 13-8 13z M15 9a3 3 0 11-6 0 3 3 0 016 0',
  time: 'M21 13a9 9 0 11-18 0 9 9 0 0118 0 M12 8v5l3 2M10 1h4',
  user: 'M16 7a4 4 0 11-8 0 4 4 0 018 0 M4 20a8 7 0 0116 0z',
  trophy:
    'M6 4h12v6a6 6 0 01-12 0z M6 6H2q0 7 5 7m11-7h4q0 7-5 7m-5 3v5m-5 0h10',
  flag: 'M5 22V3m0 1h14l-4 5 4 5H5',
}
export const icon = (key: string) =>
  `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${shapes[key]}" /></svg>`
const key = (s: string) => '<kbd>' + s + '</kbd>'
const money = (n: number) => '$' + n.toLocaleString('en-US')
export function button(id: string, body: string, c = '', label = '') {
  return `<button data-act="${id}" class="${c}" ${label ? 'aria-label="' + label + '" title="' + label + '"' : ''}>${body}</button>`
}
function selector(label: string, t: string, id: string) {
  return `<div class="select">${button(id + '-', icon('left'), '', 'Previous ' + label)}<div><label>${label}</label><b>${t}</b></div>${button(id + '+', icon('right'), '', 'Next ' + label)}</div>`
}
export function menu(g: Game, best: number) {
  const c = g.car
  return `<div class="menu">
 <div class="brand"><div class="place"><i></i> GALEPORT TAXI CO. <i></i></div><div class="fare">FARE</div><div class="storm">STORM</div><div class="lines"></div></div>
 <div class="options">${selector('Mode', modes[g.mode], 'mode')}
 <p>${['60 seconds. Deliver fares to earn more time.', 'Five minutes. Chase your highest total.', 'Three fixed fares. Race for the fastest finish.', 'Learn the controls with an untimed fare.'][g.mode]}</p>
 ${selector('Taxi', c.name, 'taxi')}
 <div class="stats">${[
   ['Speed', c.max / 50],
   ['Launch', c.acc / 7],
   ['Turning', c.turn / 2.05],
 ]
   .map(
     ([s, n]) =>
       '<div>' +
       s +
       '<i><b style="width:' +
       Number(n) * 93 +
       '%"></b></i></div>',
   )
   .join('')}</div>
 ${button('start', 'Start ' + ['shift', 'shift', 'trial', 'lesson'][g.mode] + ' ' + key('ENTER') + icon('go'), 'primary')}
 </div></div>
 <div class="record">${icon('trophy')} <span>Local best</span> ${g.mode === 2 ? (best ? (best / 100).toFixed(2) + 's' : '—') : money(best)}</div>
 <div class="controls">${key('W')} Gas &nbsp; ${key('S')} Brake / Reverse &nbsp; ${key('A D')} Steer &nbsp; ${key('SPACE')} Drift &nbsp; ${key('SHIFT')} Tailwind &nbsp; ${key('M')} Map</div>`
}
export const panel = (heading: string, body: string) =>
  '<section><h1>' + heading + '</h1>' + body + '</section>'
export function results(g: Game, best: number) {
  const trial = g.mode === 2
  const stats = [
    ['Deliveries', g.delivered],
    ['Style tips', money(g.totalTips)],
    ['Time earned', '+' + g.timeBonus + 's'],
    ['Best chain', g.bestChain],
    ['Collisions', g.collisions],
    ['Shortcuts', g.discovered.size],
    ['Route efficiency', g.efficiency + '%'],
    [
      'Local best',
      trial ? (best ? (best / 100).toFixed(2) + 's' : '—') : money(best),
    ],
  ]
  return panel(
    g.mode === 3
      ? 'Lesson clear'
      : trial
        ? g.delivered === 3
          ? 'Trial clear'
          : 'Trial over'
        : 'Shift over',
    `<div class="summary"><strong>${rank(g.score)}</strong><div><label>${trial ? 'Elapsed time' : 'Total earnings'}</label>${trial ? g.elapsed.toFixed(2) + 's' : money(g.score)}</div></div>
 <div class="grid">${stats.map(([k, v]) => '<div>' + k + ' <b>' + v + '</b></div>').join('')}</div>${button('start', 'Retry ' + key('ENTER') + icon('go'), 'primary')}${button('home', 'Garage', 'wide')}`,
  )
}
function set(id: string, t: string) {
  const e = $(id)
  if (e.dataset.last !== t) {
    e.dataset.last = t
    e.innerHTML = t
  }
}
function radar(g: Game, v: View, large: boolean) {
  const ctx = ($('map') as HTMLCanvasElement).getContext('2d')!
  const size = large ? 900 : 440
  if (ctx.canvas.width !== size) ctx.canvas.width = ctx.canvas.height = size
  ctx.setTransform(1, 0, 0, 1, 0, 0)
  ctx.fillStyle = '#1a8fab'
  ctx.fillRect(0, 0, size, size)
  ctx.save()
  ctx.translate(size / 2, size / 2)
  const scale = large ? 1.08 : 1.22
  if (!large) ctx.rotate(-v.yaw - v.look)
  ctx.scale(scale, -scale)
  ctx.translate(large ? 120 : -g.x, large ? -60 : -g.z)
  ctx.fillStyle = '#7189a6'
  ctx.fillRect(-493, -253, 746, 626)
  ctx.fillStyle = '#1c304e'
  for (const b of blocks) ctx.fillRect(b.l, b.b, b.r - b.l, b.t - b.b)
  if (large) {
    ctx.fillStyle = '#c1e6ee'
    for (const p of stops) ctx.fillRect(p.x - 3, p.z - 3, 6, 6)
  }
  const target = g.target
  ctx.beginPath()
  ctx.moveTo(g.x, g.z)
  for (const p of route(g, target)) ctx.lineTo(p.x, p.z)
  ctx.strokeStyle = g.fare ? '#ffdf35' : '#f7f5ce'
  ctx.lineWidth = large ? 5 : 7
  ctx.lineJoin = 'round'
  ctx.stroke()
  const pins = g.fare ? [g.fare.goal] : g.options
  for (const p of pins) {
    const k = 'tier' in p ? p.tier : 3
    ctx.save()
    ctx.translate(p.x, p.z)
    ctx.fillStyle = tiers[k]?.color ?? '#ffda21'
    ctx.strokeStyle = '#18203b'
    ctx.lineWidth = 3
    ctx.beginPath()
    if (k === 0) ctx.arc(0, 0, 9, 0, 7)
    else if (k === 2) {
      for (let i = 0; i < 10; i++) {
        const r = i % 2 ? 6 : 14
        ctx.lineTo(
          r * Math.sin((i * Math.PI) / 5),
          r * Math.cos((i * Math.PI) / 5),
        )
      }
      ctx.closePath()
    } else {
      ctx.rotate(Math.PI / 4)
      ctx.rect(-8, -8, 16, 16)
    }
    ctx.fill()
    ctx.stroke()
    ctx.restore()
  }
  ctx.translate(g.x, g.z)
  ctx.rotate(-g.yaw)
  ctx.beginPath()
  ctx.moveTo(0, 21)
  ctx.lineTo(14, -13)
  ctx.lineTo(0, -7)
  ctx.lineTo(-14, -13)
  ctx.closePath()
  ctx.fillStyle = 'white'
  ctx.strokeStyle = '#152443'
  ctx.lineWidth = 5
  ctx.stroke()
  ctx.fill()
  ctx.restore()
}
function marker(v: View, g: Game, p: P, k: number, main: boolean) {
  const d = dist(p, g),
    pt = v.project(p, Math.min(5.2, 2.63 + d * 0.038))
  const t = tiers[k],
    c = t?.color ?? '#ffda22'
  const title = t ? t.name : 'Drop off'
  if (
    !pt ||
    pt.x < 66 ||
    pt.x > innerWidth - 66 ||
    pt.y < innerHeight * 0.16 ||
    pt.y > innerHeight * 0.9
  )
    return ''
  const scale = main ? 1 : clamp(1.14 - d / 320, 0.63, 0.82)
  return `<div class="tag" style="left:${pt.x}px;top:${pt.y}px;--c:${c};transform:translate(-50%,-100%) scale(${scale})"><b>${t ? t.icon : icon('flag')} ${title}</b><span>${Math.ceil(d)} m</span></div>`
}
export function hud(g: Game, v: View, large: boolean, subtitles: boolean) {
  const f = g.fare,
    t = g.target,
    d = dist(g, t),
    left = Math.max(0, Math.ceil(g.clock))
  set('total', money(g.score))
  set(
    'rides',
    icon('user') +
      ' ' +
      g.delivered +
      ' FARE' +
      (g.delivered === 1 ? '' : 'S') +
      (f ? ' &nbsp; +' + money(g.tips) + ' TIPS' : ''),
  )
  set(
    'ticker',
    icon('time') +
      (g.mode === 3
        ? '∞'
        : left >= 100
          ? Math.floor(left / 60) + ':' + String(left % 60).padStart(2, '0')
          : String(left).padStart(2, '0')),
  )
  $('ticker').classList.toggle('urgent', left <= 10)
  set(
    'goal',
    f
      ? '<b>' +
          icon('pin') +
          ' ' +
          f.goal.name +
          '</b><div class="meter"><i style="width:' +
          clamp((100 * g.patience) / f.par, 0, 100) +
          '%"></i></div><small>' +
          Math.max(0, Math.ceil(g.patience)) +
          's &nbsp; / &nbsp; ' +
          f.par +
          's PAR</small>'
      : '',
  )
  set(
    'pulse',
    icon('bolt') +
      ' PULSE <b>×' +
      g.mult +
      '</b><i style="width:' +
      Math.max(0, (g.pulse / 3.5) * 100) +
      '%"></i>',
  )
  set('toast', g.noteTime > 0 ? g.note : '')
  set(
    'sub',
    f && subtitles && g.barkTime > 0
      ? '<small>' + g.passenger + '</small>' + g.bark
      : '',
  )
  set('district', icon('pin') + district(g))
  set(
    'velocity',
    '<b>' + (g.v < -1 ? 'R ' : '') + Math.round(g.speed) + '</b> KM/H',
  )
  set(
    'power',
    '<div><i style="width:' +
      Math.floor(g.charge * 100) +
      '%"></i></div>' +
      icon('bolt') +
      ' Tailwind ' +
      key('SHIFT'),
  )
  $('power').classList.toggle('boost', g.boost)
  const candidates = g.options
    .filter((p) => dist(p, g) < 158)
    .sort((a, b) => dist(g, a) - dist(g, b))
  let signs = f && d > 90 ? '' : marker(v, g, t, f ? 3 : (t as Fare).tier, true)
  if (!f)
    for (const p of candidates.slice(1, 4)) {
      const ang = (p: P) => Math.atan2(p.x - g.x, p.z - g.z)
      if (Math.abs(wrap(ang(p) - ang(t))) > 0.28)
        signs += marker(v, g, p, p.tier, false)
    }
  const nav = route(g, t).find((p) => dist(p, g) > 16) ?? t
  const a = wrap(Math.atan2(nav.x - g.x, nav.z - g.z) - v.yaw - v.look)
  if ((f || Math.abs(a) > 0.65) && d > 7) {
    signs += `<div class="nav"><svg viewBox="0 0 80 60" style="transform:rotate(${a}rad)"><path d="M40 4 73 49 40 37 7 49Z"/></svg><b>${Math.ceil(d)} m</b></div>`
  }
  set('signs', signs)
  const stopping = g.v > 0 && d < Math.max(9, (g.v * g.v) / 42 + g.v * 0.45)
  const task =
    g.mode === 3 ? lessons[g.lesson] : !f ? 'Stop in a pickup ring' : ''
  set(
    'hint',
    g.reset > 0
      ? 'Hold R to reset…'
      : g.hold > 0 && f
        ? 'Passenger aboard'
        : g.inRing || stopping
          ? key('S') + ' Brake to ' + (f ? 'deliver' : 'pick up')
          : task
            ? '<i></i> ' + task
            : g.speed < 3 && g.noteTime <= 0
              ? key('W') + ' Drive'
              : '',
  )
  set(
    'receipt',
    g.receiptTime > 0
      ? '<b>' +
          g.receipt.split('|')[0] +
          '</b><small>' +
          g.receipt.split('|')[1] +
          '</small>'
      : '',
  )
  $('radar').classList.toggle('expanded', large)
  radar(g, v, large)
}
