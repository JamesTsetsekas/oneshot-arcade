import { Game } from './game'
import { View } from './render'
import {
  district,
  Point,
  xs,
  zs,
  garage,
  dist,
  route,
  lengthOf,
  heading,
  turn,
  specs,
  clamp,
  stops,
  pt,
} from './world'
export const el = (id: string) => document.getElementById(id)!
export function html(id: string, s: string) {
  const e = el(id)
  if (e.dataset.text !== s) {
    e.innerHTML = s
    e.dataset.text = s
  }
}
const bikeIcon =
  '<svg viewBox="0 0 40 34" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="3.4"><circle cx="9" cy="23" r="6.4"/><circle cx="31" cy="23" r="6.4"/><path d="M31 23 24 7h-5M26 12H16l-3 6 5 5H9l4-10H5m11 0 2 10 8-11"/></svg>'
const pin =
  '<svg viewBox="0 0 36 36"><path fill="currentColor" d="M18 3A11 11 0 0 0 7 14q0 6 11 19 11-13 11-19A11 11 0 0 0 18 3"/><circle fill="#ffcf45" cx="18" cy="14" r="5"/></svg>'
const jobNames = {
  first: 'First Shift',
  rush: 'Courier Run',
  signal: 'Signal Run',
  circuit: 'Street Circuit',
  recovery: 'Recovery Call',
  free: 'South Quay',
}
const money = (v: number) => '$' + v.toLocaleString('en-US')
export function map(game: Game, full = false, north = false, filter = 'All') {
  const canvas = el(full ? 'fullmap' : 'radar') as HTMLCanvasElement,
    ctx = canvas.getContext('2d')!,
    w = canvas.width
  const a = north || full ? 0 : game.cam,
    center = full ? pt(-200, 40) : game.p,
    scale = w / (full ? 490 : 154)
  const project = (p: Point) => {
    const dx = p.x - center.x,
      dz = p.z - center.z
    return [
      w / 2 + (dx * Math.cos(a) - dz * Math.sin(a)) * scale,
      w / 2 - (dx * Math.sin(a) + dz * Math.cos(a)) * scale,
    ] as const
  }
  function path(points: Point[], c: string, d: number) {
    ctx.strokeStyle = c
    ctx.lineWidth = d * scale
    ctx.beginPath()
    for (const p of points) ctx.lineTo(...project(p))
    ctx.stroke()
  }
  function dot(p: Point, col: string, size: number, word = '') {
    ctx.fillStyle = col
    ctx.beginPath()
    ctx.arc(...project(p), size, 0, Math.PI * 2)
    ctx.fill()
    ctx.lineWidth = 4
    ctx.strokeStyle = '#0f1e2d'
    ctx.stroke()
    if (word) {
      ctx.font = '800 ' + (full ? 21 : 28) + 'px Barlow'
      ctx.fillStyle = '#142631'
      ctx.fillText(word, ...project(p))
    }
  }
  ctx.fillStyle = '#277e91'
  ctx.fillRect(0, 0, w, w)
  ctx.fillStyle = '#203447'
  ctx.beginPath()
  for (const p of [pt(-414, -174), pt(14, -174), pt(14, 254), pt(-414, 254)]) ctx.lineTo(...project(p))
  ctx.fill()
  ctx.lineCap = 'butt'
  ctx.lineJoin = 'round'
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  for (const [c, d] of [
    ['#112635', 16],
    ['#728594', 12],
  ] as const) {
    for (const x of xs) path([pt(x, -169), pt(x, 249)], c, d)
    for (const z of zs) path([pt(-409, z), pt(9, z)], c, d)
  }
  if (game.alert || game.report) {
    ctx.fillStyle = '#ff665850'
    ctx.beginPath()
    ctx.arc(...project(game.last), scale * 38, 0, Math.PI * 2)
    ctx.fill()
  }
  if (game.target) {
    const line = route(game.p, game.target)
    path(line, '#563d29', 5.8)
    path(line, '#ffcf45', 3.65)
    dot(game.target, '#ffcd42', full ? 15 : 14)
  }
  if (filter !== 'Jobs') dot(garage, '#5ce8d1', full ? 17 : 20, '+')
  if (!game.ride && game.target !== game.bike) dot(game.bike, '#fcf7df', full ? 14 : 17, 'B')
  if (full && filter !== 'Service') {
    stops.forEach((p) => {
      const [x, y] = project(p)
      ctx.font = '800 18px Barlow'
      ctx.strokeStyle = '#102233'
      ctx.lineWidth = 5
      ctx.strokeText(p.name, x, y - 24)
      ctx.fillStyle = '#fff'
      ctx.fillText(p.name, x, y - 24)
    })
  }
  ctx.save()
  ctx.translate(...project(game.p))
  ctx.rotate(game.cam - a)
  ctx.beginPath()
  ctx.moveTo(0, -26)
  ctx.lineTo(18, 19)
  ctx.lineTo(0, 12)
  ctx.lineTo(-18, 19)
  ctx.closePath()
  ctx.fillStyle = 'white'
  ctx.strokeStyle = '#101a2a'
  ctx.lineWidth = 5
  ctx.stroke()
  ctx.fill()
  ctx.restore()
  if (!full) {
    const x = w / 2 - Math.sin(a) * (w / 2 - 28),
      y = w / 2 - Math.cos(a) * (w / 2 - 28)
    ctx.fillStyle = '#122335'
    ctx.beginPath()
    ctx.arc(x, y, 26, 0, Math.PI * 2)
    ctx.fill()
    ctx.font = '800 31px Barlow'
    ctx.fillStyle = '#fff'
    ctx.fillText('N', x, y)
  }
}
export function hud(game: Game, view: View, north: boolean) {
  const { p, ride, data, target, job } = game
  const first = job === 'first' && !game.started
  const where =
    job === 'recovery'
      ? 'Contract　/　$260'
      : job === 'circuit'
        ? 'Time trial　/　$350'
        : job === 'free'
          ? 'Free roam'
          : job === 'first'
            ? 'Story　/　01'
            : 'Contract　/　' + money(job === 'rush' ? 180 : 320)
  html('tag', '<i class="wing"></i>' + where)
  const h = document.querySelector('h1')!
  if (h.textContent !== jobNames[job]) h.textContent = jobNames[job]
  html('line', game.notice)
  const seconds = Math.ceil((job === 'first' ? 50 : 65) - game.timer)
  html(
    'optional',
    job === 'recovery'
      ? 'Return at 95% or better　+$75'
      : job === 'circuit'
        ? game.launched
          ? game.timer.toFixed(2) + ' s'
          : 'Timer starts at Breakwater'
        : game.started
          ? seconds > 0 && !game.harmed
            ? 'Clean bonus　+$75  ·  ' + seconds + 's'
            : 'Base pay　' + money(job === 'signal' ? 320 : 180)
          : first
            ? 'Tide Market　 ·　 $180'
            : '',
  )
  const time = (Math.floor(data.time / 5) + 16 * 60 + 18) % (24 * 60)
  html('place', district(p))
  html('clock', Math.floor(time / 60) + ':' + String(time % 60).padStart(2, '0'))
  html('wallet', money(data.money) + '　 <b>◆</b> ' + data.trust + ' Trust')
  html(
    'alert',
    game.alert || game.report
      ? game.status +
          '<br>' +
          Array.from(
            { length: 5 },
            (_, i) => '<i class="' + (i < game.alert ? 'on' : '') + '"></i>',
          ).join('') +
          (game.caught > 0.25 ? '<br>Detained in ' + Math.ceil(3 - game.caught) + 's' : '')
      : '',
  )
  let [key, word] = game.prompt.split('|')
  if (ride && target && !game.atGoal) {
    const line = route(p, target),
      next = line.find((q) => dist(p, q) > 12) || target
    const d = dist(p, next)
    if (Math.abs(p.speed) > 12 && d < (p.speed * p.speed) / 44 + Math.abs(p.speed) * 0.85 + 6) {
      key = 'S'
      word = next !== target ? 'Slow for turn' : job === 'circuit' ? 'Brake for gate' : 'Brake to stop'
    } else if (job === 'first' && game.timer < 3 && Math.abs(p.speed) < 2) {
      key = 'W'
      word = 'Accelerate　·　A / D steer'
    }
  }
  html('prompt', key ? '<kbd>' + key + '</kbd>' + word : '')
  html('toast', game.toastTime > 0 ? game.toast : '')
  el('hit').hidden = game.hurt < 0.45
  el('aim').hidden = !game.aim
  el('health').style.setProperty('--hp', p.hp + '%')
  el('health').lastElementChild!.textContent = String(Math.ceil(p.hp))
  if (ride) {
    const v = specs[ride.type],
      speed = Math.round(Math.abs(ride.speed) * 3.6)
    html(
      'vehicle',
      '<span class="speed">' +
        String(speed).padStart(3, '0') +
        '</span><strong>KM/H</strong><i style="--pct:' +
        (Math.abs(ride.speed) / v.max) * 100 +
        '%"></i>' +
        v.name +
        '　' +
        (ride.speed < -0.1 ? 'R' : speed ? Math.ceil(speed / 27) : 'N') +
        '　' +
        Math.ceil(ride.hp) +
        '%',
    )
  } else
    html(
      'vehicle',
      game.aim || game.reload
        ? '<strong>Pulse　' +
            (game.reload ? 'Charging' : data.charge + ' / 6') +
            '</strong><br>Nonlethal　·　R recharge'
        : '',
    )
  map(game, false, north)
  el('marker').hidden = !target || game.atGoal
  if (target && !game.atGoal) {
    const line = route(p, target),
      next = line.find((q) => dist(p, q) > 19) || target
    const atTurn = next !== target && line.indexOf(next) < line.length - 1
    const bend = atTurn ? turn(heading(next, line[line.indexOf(next) + 1]) - heading(p, next)) : 0
    const d = dist(p, next)
    const left = bend < 0
    const turnIcon =
      '<svg viewBox="0 0 36 36"><path fill="currentColor" d="M' +
      (left
        ? '3 14 16 2v8h7q8 0 8 9v13h-7V20q0-3-3-3h-5v9Z'
        : '33 14 20 2v8h-7q-8 0-8 9v13h7V20q0-3 3-3h5v9Z') +
      '"/></svg>'
    const direct = dist(p, target),
      v = view.project(next, first ? 1.57 : 3.4)
    const dir = turn(heading(p, next) - game.cam),
      off = !v.visible || v.x < 42 || v.x > innerWidth - 42
    const x = off ? (dir < 0 ? innerWidth * 0.06 : innerWidth * 0.94) : v.x
    el('marker').style.left = clamp(x, 35, innerWidth - 35) + 'px'
    el('marker').style.top =
      (off ? innerHeight * 0.47 : clamp(v.y, innerHeight * 0.23, innerHeight * 0.74)) + 'px'
    html(
      'marker',
      '<b>' +
        (off ? '<i>' + (dir < 0 ? '◀' : '▶') + '</i>' : first ? bikeIcon : atTurn ? turnIcon : pin) +
        '</b>' +
        (first && direct < 5 ? '' : '<span>' + Math.round(atTurn ? d : lengthOf(line)) + ' m</span>'),
    )
  }
}
