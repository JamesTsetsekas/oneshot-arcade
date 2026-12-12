import '@fontsource/cinzel/latin-700.css'
import '@fontsource/barlow/latin-500.css'
import '@fontsource/barlow/latin-700.css'
import '@fontsource/barlow-condensed/latin-600.css'
import './style.css'
import { Match, dt } from './sim'
import {
  heroes,
  items,
  talents,
  keys,
  build,
  clock,
  pos,
  along,
  clamp,
  dist,
  home,
  type Point,
} from './data'
import { View } from './view'
import { portrait, tile, icon } from './art'
import { sky } from './sky'
import { AudioBus } from './audio'
const $ = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T
const app = $('app')
app.innerHTML =
  '<section id="draft"></section><section id="battle" hidden><div id="world"><canvas id="overlay"></canvas></div><div id="hud"></div></section><div id="modal" hidden></div><div id="tip" hidden></div><div id="note" hidden></div>'
const draft = $('draft'),
  battle = $('battle'),
  modal = $('modal'),
  tip = $('tip'),
  audio = new AudioBus()
let pick = 1,
  choice = [0, 1],
  mode = 'Skirmish',
  menu = '',
  match: Match,
  view: View | undefined,
  playing = false,
  speed = 1,
  aim = -1,
  attackMove = false
let mouse = pos(innerWidth / 2, innerHeight / 2),
  feed: string[] = [],
  news = 0,
  notice = 0,
  drag = false,
  holdSpace = false
let panel = '',
  lastHUD = '',
  lastMap = false,
  guided = false,
  lesson = 0,
  ready = false
type Result = { hero: number; won: boolean; time: number; kda: string; damage: number; gold: number }
let history: Result[] = []
try {
  const records = JSON.parse(localStorage.getItem('crownfall:history') || '[]')
  if (Array.isArray(records))
    history = records.filter(
      (r) => r && heroes[r.hero] && /^\d+ \/ \d+ \/ \d+$/.test(r.kda) && Number.isFinite(r.time),
    )
} catch {}
const action = (id: string, label: string, cls = '', extra = '') =>
  `<button class="${cls}" data-action="${id}" ${extra}>${label}</button>`
const hint = (title: string, desc: string, foot = '') => `data-tip="${title}|${desc}|${foot}"`
const sound = () =>
  action('sound', icon(audio.enabled ? 'sound' : 'mute'), 'round', 'aria-label="Toggle sound"')
const crest = () => `<div class="crest"><i></i>${icon('crown')}<i></i></div>`
const heading = (t: string) => `<div class="heading"><i></i>${t}<i></i></div>`
const colors = ['#ee8932', '#25b0c7', '#b451da', '#e13c48', '#d39523', '#37ad6a']
function skillTip(i: number) {
  const h = heroes[pick],
    a = h.skills[i]
  return hint(
    a.name,
    a.desc,
    (i === 3 ? 80 : 32) +
      ' mana  ·  ' +
      a.cd +
      's base cooldown  ·  ' +
      (a.range ? a.range + ' m' : 'Self'),
  )
}
function draftScreen() {
  const h = heroes[pick]
  draft.innerHTML =
    sky() +
    `
 <header><div class="brand">${icon('crown')} <span>Broken Diadem</span></div>
 <nav>${['Skirmish', 'Practice', 'Tutorial'].map((n) => action(n, n, mode === n ? 'active' : '')).join('')}</nav>
 <div class="tools">${action('history', 'History', 'subtle')}${action('help', '?', 'round')}${sound()}</div></header>
 <div class="draftMain">${crest()}<h1>Crownfall</h1>${heading('Choose your hero')}
 <div class="cards">${heroes
   .map((a, i) =>
     action(
       'hero' + i,
       portrait(i) +
         `<span class="grade">${icon(['shield', 'arrow', 'wing', 'blade', 'star', 'shard'][i])}</span><span class="cardname">${a.name}<small>${a.role}</small></span>${pick === i ? '<span class="selected">✓</span>' : ''}`,
       'card ' + (pick === i ? 'chosen' : ''),
       `style="--c:${a.color}" aria-pressed="${pick === i}"`,
     ),
   )
   .join('')}</div>
 <div class="selection">
 <div class="bio"><small>${h.title}</small><h2>${h.name}</h2><p><b>${h.passive}</b> · ${h.trait}</p></div>
 <div class="kit"><small>Abilities</small><div>${h.skills.map((a, i) => action('info' + i, tile(a.icon, colors[i]) + '<kbd>' + keys[i] + '</kbd>', 'slot', skillTip(i))).join('')}</div></div>
 <div class="kit"><small>Talents</small><div>${choice.map((id, i) => action('talent' + i, tile(talents[id][2], colors[4 + i]) + '<kbd>' + keys[i + 4] + '</kbd>', 'slot', hint(talents[id][0], talents[id][1], 'Click to change'))).join('')}</div></div>
 <div class="launch">${action('start', (mode === 'Tutorial' ? 'Learn to play' : mode === 'Practice' ? 'Start practice' : 'Enter battle') + ' <span>❯</span>', 'gold')}<small>${mode === 'Practice' ? '3v3 · Sandbox controls' : mode === 'Tutorial' ? 'Guided field manual' : '3v3  ·  You + 5 bots'}</small></div>
 </div></div>`
}
function popup(title: string, body: string, tag = 'Crownfall', wide = false) {
  tip.hidden = true
  modal.hidden = false
  modal.innerHTML = `<article class="panel ${wide ? 'wide' : ''}">${action('close', '×', 'close')}<small>${tag}</small><h2>${title}</h2>${body}</article>`
}
function close() {
  if (view) view.indicator = -1
  aim = -1
  attackMove = false
  menu = ''
  modal.hidden = true
  tip.hidden = true
  modal.innerHTML = ''
}
function toast(text: string) {
  $('note').textContent = text
  $('note').hidden = false
  notice = performance.now() + 2100
}
function manual() {
  menu = 'manual'
  popup(
    'Field manual',
    `<div class="guide">
 <p><b>01 &nbsp; Take a lane</b>Buy a starter at your fountain with <em>P</em>. Right-click ground or the minimap to move. Follow the blue wave down either stone road. Hold Space to return the camera.</p>
 <p><b>02 &nbsp; Trade &amp; grow</b>Right-click foes to chase and attack. Idle heroes attack automatically. Land the final hit for gold. Aim with the mouse, hold <em>Q W E R</em> to preview and release to cast. Use Ctrl + key to upgrade. R unlocks at level 6.</p>
 <p><b>03 &nbsp; Stay alive</b>Use <em>D F</em> for talents and <em>4</em> to ward brush. Press <em>B</em> to recall safely, heal and shop. Enemy hero or tower damage interrupts recall. Stay behind your minions under towers.</p>
 <p><b>04 &nbsp; Break the Crown</b>Slay north or south Catalysts for speed or siege damage. The central Colossus empowers waves. Clear both towers and the Seal in one lane, then both Core Towers and finally the Crown Engine.</p>
 </div><div class="legend">A + click &nbsp; Attack-move　 S &nbsp; Stop　 Y &nbsp; Camera lock　 Wheel &nbsp; Zoom<br>Middle drag &nbsp; Pan　 Tab &nbsp; Scores　 M &nbsp; Map　 Alt &nbsp; Ranges　 Esc &nbsp; Pause</div>
 ${action(playing ? 'close' : 'train', playing ? 'Resume battle' : 'Enter practice', 'gold')}`,
    'Tutorial • The Broken Diadem',
    true,
  )
}
function showHistory() {
  menu = 'history'
  popup(
    'Match history',
    history.length
      ? history
          .slice(0, 8)
          .map(
            (r) =>
              `<div class="row"><b>${heroes[r.hero].name}</b><strong class="${r.won ? 'blue' : 'red'}">${r.won ? 'Victory' : 'Defeat'}</strong><span>${r.kda}</span><span>${clock(r.time)}</span></div>`,
          )
          .join('')
      : '<p>Finish a battle to record your results on this device.</p>',
  )
}
function scoreboard() {
  menu = 'scores'
  popup(
    'Scoreboard',
    `<div class="scores"><div><small>Hero</small><small>Lv</small><small>K / D / A</small><small>CS</small><small>Gold</small><small>Build</small></div>${match.roster.map((u) => `<div class="${u.team === 1 ? 'blue' : 'red'}"><b>${u.name}</b><span>${u.level}</span><span>${u.kills} / ${u.deaths} / ${u.assists}</span><span>${u.cs}</span><span>${u.earned}</span><span>${u.bag.map((i) => tile(items[i].icon, items[i].color)).join('')}</span></div>`).join('')}</div>`,
    'The Broken Diadem · ' + clock(match.time),
    true,
  )
}
function shop() {
  menu = 'shop'
  const u = match.player,
    can = match.shop(u),
    rec = build(pick).find((i) => !u.bag.includes(i))
  const undo = match.undo
  popup(
    'Fountain forge',
    `<div class="shopbar"><b>◆ ${u.gold} gold</b><span>${can ? 'Purchases available' : 'Recall with B to purchase'}</span>${action('undo', 'Undo', 'subtle', can && undo && undo.gold - items[undo.id].cost === u.gold ? '' : 'disabled')}</div>
 <div class="goods">${items.map((g, i) => action('buy' + i, tile(g.icon, g.color) + `<div><b>${g.name}</b><span>${g.desc}</span><strong>${u.bag.includes(i) ? 'Owned' : (rec === i ? '★ Suggested · ' : '') + '◆ ' + g.cost}</strong></div>`, rec === i ? 'recommended' : '', !can || u.gold < g.cost || u.bag.length >= 6 || u.bag.includes(i) ? 'disabled' : '')).join('')}</div>
 <div class="shopbar"><small>Inventory · Click to sell</small><div class="bag">${bag(true)}</div>${action('close', 'Done', 'gold')}</div>`,
    'Equipment  /  Match paused',
    true,
  )
}
function bag(shop = false) {
  const u = match.player
  return Array.from({ length: 6 }, (_, i) => {
    const a = items[u.bag[i]]
    return a
      ? action(
          shop ? 'sell' + i : 'shop',
          tile(a.icon, a.color),
          'slot',
          hint(a.name, a.desc, 'Sells for ' + Math.floor(a.cost * 0.65) + ' gold'),
        )
      : '<span class="empty"></span>'
  }).join('')
}
function pause() {
  menu = 'pause'
  popup(
    'Paused',
    `<div class="stack">${action('close', 'Resume', 'gold')}${action('help', 'Field manual')}${action('scores', 'Scoreboard')}${mode === 'Practice' ? action('boost', 'Grant 2,000 gold and XP') + action('speed', 'Speed · ' + speed + '×') : ''}${action('exit', 'Leave match')}</div>`,
    mode + ' · ' + clock(match.time),
  )
}
function begin(tutorial = false) {
  guided = tutorial
  lesson = 0
  acc = 0
  ready = false
  close()
  audio.wake()
  audio.chord()
  if (!view) {
    $('hud').innerHTML = '<canvas id="mini" width="360" height="224"></canvas><div id="readout"></div>'
    try {
      view = new View($('world'), $<HTMLCanvasElement>('overlay'), $<HTMLCanvasElement>('mini'))
    } catch (e) {
      console.error(e)
      popup(
        'Unable to load the island',
        '<p>Check WebGL 2 support and hardware acceleration, then reload this page.</p>',
      )
      return
    }
    view.renderer.domElement.addEventListener('webglcontextlost', () => {
      playing = false
      popup('Graphics interrupted', '<p>Reload to start a new match.</p>')
    })
  }
  match = new Match(pick, choice)
  feed = []
  speed = 1
  lastHUD = ''
  panel = ''
  attackMove = false
  aim = -1
  lastMap = false
  holdSpace = false
  match.events = (e) => {
    if (e.kind === 'feed') {
      feed.unshift(e.text!)
      feed = feed.slice(0, 3)
      news = match.time + 5
    } else if (view && dist(e.p, view.focus) < 36) view.marks.push({ ...e, age: 0 })
    audio.play(e, match.player)
  }
  view.resize()
  view.reset(match)
  draft.hidden = true
  battle.hidden = false
  playing = true
  $('mini').classList.remove('expanded')
  updateHUD()
  view.render(match, 0)
  toast('The match begins on your first order')
}
function results() {
  playing = false
  close()
  audio.chord(match.winner === 1)
  const u = match.player,
    won = match.winner === 1
  const r = {
    hero: pick,
    won,
    time: match.time,
    kda: [u.kills, u.deaths, u.assists].join(' / '),
    damage: Math.floor(u.damage),
    gold: u.earned,
  }
  history.unshift(r)
  history = history.slice(0, 24)
  try {
    localStorage.setItem('crownfall:history', JSON.stringify(history))
  } catch {}
  menu = 'results'
  popup(
    won ? 'Victory' : 'Defeat',
    `<p>The ${won ? 'enemy' : 'allied'} Crown Engine has fallen.</p><div class="row"><b>${u.name}</b><span>Lv ${u.level}</span><b>${r.kda}</b></div><div class="row"><span>${u.cs} last hits</span><span>${r.gold} gold</span><span>${r.damage} damage</span></div><div class="row"><span>${u.wards} wards</span><span>${u.objectives} objectives</span><span>${u.ranks.join(' / ')}</span></div><div class="bag">${u.bag.map((i) => tile(items[i].icon, items[i].color)).join('')}</div><div class="stack">${action('again', 'Play again', 'gold')}${action('exit', 'Choose hero')}</div>`,
    clock(match.time) + ' · ' + mode,
  )
}
function leave() {
  playing = false
  close()
  draft.hidden = false
  battle.hidden = true
  draftScreen()
  $('note').hidden = true
}
function updateHUD() {
  const m = match,
    u = m.player,
    h = heroes[pick]
  const score = (t: number) => m.roster.reduce((n, a) => n + (a.team === t ? a.kills : 0), 0)
  const buildings = m.structures.filter((a) => a.alive && a.team === -1)
  const objective =
    buildings.filter((a) => a.kind === 'seal').length === 2
      ? 'Break a lane Seal'
      : buildings.some((a) => a.kind === 'core')
        ? 'Destroy both Core Towers'
        : 'Destroy the Crown Engine'
  const boss = m.units.find((a) => a.kind === 'boss')!,
    catalyst = m.units.find((a) => a.kind === 'catalyst')!
  const stat = (val: number, total: number, color: string) =>
    `<div class="meter"><i style="background:${color};width:${(100 * val) / total}%"></i><span>${Math.ceil(val)} / ${total}</span></div>`
  if (!panel) {
    panel = 'ready'
    $('readout').innerHTML =
      `<div id="top"></div><div id="objective"></div><div id="utilities">${action('help', '?', 'round')}${sound()}${action('pause', 'Ⅱ', 'round')}</div>
  <div id="lesson"></div><div id="feed"></div><div id="center"></div>
  <div id="tray"><div id="identity"><div class="face">${portrait(pick)}<strong id="level"></strong></div><div><div class="statname"><b>${u.name}</b><small id="stats"></small></div><div id="hp"></div></div></div>
  <div id="skills"></div><div id="inventory"></div></div><div id="timers"></div>`
  }
  $('top').innerHTML =
    `<button data-action="scores" class="score"><span class="blue">${icon('blade')}${score(1)}</span><b>${clock(m.time)}</b><span class="red">${score(-1)}${icon('blade')}</span></button><small>${u.kills} / ${u.deaths} / ${u.assists}　 ·　 ${u.cs} CS</small>`
  const lessons: [boolean, string][] = [
    [u.bag.length > 0, 'Press P and buy the suggested starter at the fountain.'],
    [dist(u, home(1)) > 13, 'Right-click a lane on the ground or minimap to follow your blue wave.'],
    [u.casts > 0, 'Aim at a foe. Hold Q to preview and release to cast.'],
    [u.cs > 0, 'Right-click a weakened minion or jungle beast to land a last hit.'],
    [u.wards > 0, 'Aim near the tall grass and press 4 to place a ward.'],
    [u.recalls > 0, 'Step away from enemies and press B. Stay still for 7 seconds.'],
    [
      buildings.filter((a) => a.kind === 'tower').length < 4,
      'Follow blue minions and attack an outer tower. Let your wave draw its fire.',
    ],
    [
      !!(m.buffs[1].forge || m.buffs[1].gale || m.buffs[1].boss),
      'Attack a purple minimap objective. The top Catalyst grants speed, the bottom grants siege damage.',
    ],
    [false, 'Push past a Seal, topple both Core Towers and break the Crown Engine.'],
  ]
  while (guided && lessons[lesson][0]) lesson++
  $('lesson').innerHTML = guided
    ? '<b>Training · ' +
      (lesson + 1) +
      ' / ' +
      lessons.length +
      '</b>' +
      lessons[lesson][1] +
      action('skip', 'Hide guide')
    : ''
  $('objective').innerHTML = icon('crown') + '<div><small>Objective</small><b>' + objective + '</b></div>'
  $('feed').innerHTML = news > m.time ? feed.map((t) => '<div>' + t + '</div>').join('') : ''
  $('center').innerHTML = !ready
    ? u.bag.length
      ? 'Right-click a lane to begin'
      : 'P · Buy a starter     /     Right-click to begin'
    : !u.alive
      ? 'Respawn in ' + Math.ceil(u.dead) + 's'
      : u.recall
        ? 'Recalling · ' + u.recall.toFixed(1) + 's'
        : attackMove
          ? 'Attack-move · Click a destination'
          : u.points
            ? 'Skill point available · Ctrl + ability or click +'
            : ''
  $('level').textContent = '' + u.level
  $('stats').textContent = Math.floor(u.atk) + ' ATK  ·  ' + u.ap + ' AP'
  $('hp').innerHTML =
    stat(u.hp, u.max, 'linear-gradient(#63de93,#218761)') +
    stat(u.mp, 300, 'linear-gradient(#55c9ff,#2562bd)') +
    `<div class="xp"><i style="width:${Math.min(100, (u.xp / u.need) * 100)}%"></i></div>`
  const state = JSON.stringify([
    u.bag,
    u.cd.map(Math.ceil),
    u.points,
    u.ranks,
    u.charges,
    u.level,
    Math.floor(u.mp / 32),
    u.mp >= 80,
    u.gold,
  ])
  if (state !== lastHUD) {
    lastHUD = state
    $('skills').innerHTML =
      Array.from({ length: 6 }, (_, i) => {
        const a = h.skills[i],
          b = talents[choice[i - 4]],
          locked = i === 3 && !u.ranks[3],
          up = i < 4 && u.points && u.ranks[i] < 4 && (i !== 3 || u.level >= 6 + u.ranks[i] * 5)
        return `<div class="ability ${i >= 4 ? 'talent' : ''}">${up ? action('rank' + i, '+', 'rank') : ''}${action('cast' + i, tile(a ? a.icon : b[2], colors[i]) + '<kbd>' + keys[i] + '</kbd>' + (locked || u.cd[i] ? ' <strong>' + (locked ? 'Lv 6' : Math.ceil(u.cd[i])) + '</strong>' : ''), 'slot', a ? skillTip(i) : hint(b[0], b[1], 'Universal talent'))}${a ? '<div class="pips">' + Array.from({ length: i === 3 ? 2 : 4 }, (_, j) => '<i class="' + (u.ranks[i] > j ? 'lit' : '') + '"></i>').join('') + '</div>' : ''}</div>`
      }).join('') +
      `<div class="ability ward">${action('ward', tile('eye', '#389696') + '<kbd>4</kbd><b>' + u.charges + '</b>', 'slot', hint('Vision ward', 'Place within 7 m. Reveals brush for 90 seconds.', 'One charge every 40 seconds'))}</div>`
    $('inventory').innerHTML =
      '<div class="bag">' +
      bag() +
      '</div>' +
      action('shop', '◆ ' + u.gold + ' &nbsp; <small>Shop [P]</small>', 'shopbtn') +
      action('recall', 'Recall <kbd>B</kbd>', 'recall')
  }
  const buffs = m.buffs[1]
  const forge = m.units.find((a) => a.kind === 'catalyst' && a.lane === 1)!
  $('timers').title =
    'North Gale · Movement speed outside combat\nSouth Forge · Structure damage\nColossus · Stronger waves and quicker recalls'
  $('timers').innerHTML =
    `<span>✦ ${catalyst.alive ? 'Gale' : clock(catalyst.dead)}</span><span>✦ ${forge.alive ? 'Forge' : clock(forge.dead)}</span><span>◆ ${boss.alive ? 'Aether' : clock(boss.dead)}</span>` +
    Object.entries(buffs)
      .filter(([, n]) => n)
      .map(([k, n]) => '<b>' + k + ' ' + clock(n) + '</b>')
      .join('')
}
function cast(i: number, p: Point) {
  const u = match.player
  if (match.cast(u, i, p)) ready = true
  else
    toast(
      !u.alive
        ? 'Awaiting respawn'
        : u.cd[i]
          ? 'Cooling down'
          : i === 3 && !u.ranks[i]
            ? 'Rank R at level 6'
            : 'Check mana, range or status',
    )
}
function issue(p: Point, ground = false) {
  const v = view!,
    u = match.player
  if (!u.alive) return
  ready = true
  if (aim !== -1) {
    if (aim === 6) {
      if (!match.ward(u, p)) toast('Ward recharging')
    } else cast(aim, p)
    aim = v.indicator = -1
    return
  }
  const a = ground ? undefined : v.pick(mouse.x, mouse.z)
  if (a && !attackMove) {
    if (a.building && !match.open(a)) {
      toast('Protected · ' + $('objective').textContent?.replace('Objective', ''))
      return
    }
    match.stop(u)
    u.focus = a
    match.fx('target', a, '#ff7757', 1.6)
  } else {
    match.move(u, p)
    u.attackMove = attackMove
    match.fx('move', u.dest || u, '#ceff67', 1)
  }
  attackMove = false
}
document.addEventListener('click', (e) => {
  const b = (e.target as HTMLElement).closest<HTMLButtonElement>('[data-action]')
  if (!b || b.disabled) return
  const id = b.dataset.action!,
    n = Number(id.match(/\d+$/)?.[0])
  tip.hidden = true
  if (id === 'sound') {
    audio.enabled = !audio.enabled
    audio.wake()
    b.innerHTML = icon(audio.enabled ? 'sound' : 'mute')
    audio.tone(440, 660, 0.2)
    return
  }
  audio.wake()
  audio.tone(340, 520, 0.11, 0.022)
  if (id === 'help' || id === 'Tutorial') manual()
  else if (id === 'history') showHistory()
  else if (id === 'Skirmish' || id === 'Practice') {
    mode = id
    draftScreen()
  } else if (id.startsWith('hero')) {
    pick = n
    draftScreen()
  } else if (id.startsWith('info')) {
    const a = heroes[pick].skills[n]
    menu = 'info'
    popup(
      a.name,
      tile(a.icon, colors[n]) +
        '<p>' +
        a.desc +
        '</p><p>' +
        a.cd +
        's base cooldown · ' +
        (a.range ? a.range + ' m range' : 'Self') +
        '</p>',
      heroes[pick].name + ' · ' + keys[n],
    )
  } else if (id.startsWith('talent')) {
    menu = 'talent'
    popup(
      'Choose talent',
      '<div class="stack">' +
        talents
          .map((t, i) =>
            action(
              'choose' + n + i,
              tile(t[2], colors[i]) + '<span><b>' + t[0] + '</b> ' + t[1] + '</span>',
              'option',
              choice.includes(i) ? 'disabled' : '',
            ),
          )
          .join('') +
        '</div>',
      keys[n + 4] + ' · Universal',
    )
  } else if (id.startsWith('choose')) {
    choice[Math.floor(n / 10)] = n % 10
    draftScreen()
    close()
  } else if (id === 'start' || id === 'again' || id === 'train') {
    if (id === 'train') mode = 'Practice'
    begin(id === 'train')
  } else if (id === 'exit' || (id === 'close' && menu === 'results')) leave()
  else if (id === 'close') close()
  else if (playing) {
    const u = match.player
    if (id === 'skip') guided = false
    if (id === 'shop') shop()
    if (id === 'pause') pause()
    if (id === 'scores') scoreboard()
    if (id === 'speed') {
      speed = speed === 1 ? 2 : speed === 2 ? 4 : 1
      pause()
    }
    if (id === 'boost') {
      match.reward(u, 2000, 2000)
      pause()
    }
    if (id.startsWith('buy')) {
      match.buy(u, n)
      shop()
    }
    if (id.startsWith('sell')) {
      match.sell(n)
      shop()
    }
    if (id === 'undo') {
      match.undoBuy()
      shop()
    }
    if (id === 'recall') match.recall(u)
    if (id.startsWith('rank')) match.rank(u, n)
    if (id.startsWith('cast') || id === 'ward') {
      aim = id === 'ward' ? 6 : n
      view!.indicator = aim < 4 ? aim : -1
      if (aim === 4 || aim === 5) {
        if (choice[aim - 4] !== 0) {
          cast(aim, u)
          aim = -1
        }
      }
      if (aim >= 0) toast('Click to aim · Esc to cancel')
    }
    updateHUD()
  }
})
document.addEventListener('contextmenu', (e) => e.preventDefault())
document.addEventListener('mousemove', (e) => {
  mouse = pos(e.clientX, e.clientY)
  const el = (e.target as HTMLElement).closest<HTMLElement>('[data-tip]')
  if (el) {
    const [name, desc, foot] = el.dataset.tip!.split('|')
    tip.innerHTML = '<b>' + name + '</b><p>' + desc + '</p><small>' + foot + '</small>'
    tip.hidden = false
    tip.style.left = clamp(e.clientX - tip.offsetWidth / 2, 12, innerWidth - tip.offsetWidth - 12) + 'px'
    tip.style.top = Math.max(8, e.clientY - tip.offsetHeight - 23) + 'px'
  } else tip.hidden = true
  if (!playing || menu || !view) return
  if (drag) {
    const a = view.ground(e.clientX - e.movementX, e.clientY - e.movementY),
      b = view.ground(e.clientX, e.clientY)
    view.locked = false
    view.focus = match.bound(pos(view.focus.x + a.x - b.x, view.focus.z + a.z - b.z))
  }
  view.hover = view.pick(mouse.x, mouse.z)
  $('world').style.cursor = view.hover ? 'crosshair' : 'default'
})
$('battle').addEventListener('mousedown', (e) => {
  if (!view || !playing || menu) return
  const el = e.target as HTMLElement
  if (el.id === 'mini') {
    const p = match.bound(view.mapPoint(e.clientX, e.clientY))
    if (e.button === 0) {
      view.locked = false
      view.focus = p
    } else issue(p, true)
    return
  }
  if (!el.closest('#world')) return
  if (e.button === 1) {
    drag = true
    e.preventDefault()
    return
  }
  if (e.button === 2 && aim >= 0) {
    aim = view.indicator = -1
    return
  }
  mouse = pos(e.clientX, e.clientY)
  issue(view.ground(mouse.x, mouse.z))
})
window.addEventListener('mouseup', () => (drag = false))
window.addEventListener('wheel', (e) => {
  if (playing && view && !menu) view.zoom = clamp(view.zoom + Math.sign(e.deltaY) * 1.6, 16, 33)
})
window.addEventListener('keydown', (e) => {
  const k = e.key.toLowerCase(),
    i = keys.indexOf(k.toUpperCase())
  if (e.repeat) {
    if (e.ctrlKey && i >= 0) e.preventDefault()
    return
  }
  if (k === 'escape') {
    if (menu === 'results') {
      leave()
      return
    }
    if (menu) {
      close()
      return
    }
    if (playing && view) {
      if (aim !== -1 || attackMove || view.indicator !== -1) {
        aim = view.indicator = -1
        attackMove = false
      } else pause()
    }
    return
  }
  if (!playing || !view) return
  if (['tab', 'alt', ' ', 'f1'].includes(k) || (i >= 0 && e.ctrlKey)) e.preventDefault()
  if (menu) {
    if ((k === 'p' && menu === 'shop') || (k === 'tab' && menu === 'scores')) close()
    return
  }
  const u = match.player
  if (i >= 0) {
    e.preventDefault()
    if (e.ctrlKey) {
      if (!match.rank(u, i)) toast('Rank unavailable')
      return
    }
    aim = -1
    if (i < 4) {
      view.indicator = i
      return
    }
    cast(i, view.ground(mouse.x, mouse.z))
  }
  if (k === '4') {
    if (!match.ward(u, view.ground(mouse.x, mouse.z))) toast('Ward recharging')
    else ready = true
  }
  if (k === 'b') {
    match.recall(u)
    if (!u.recall && match.shop(u)) toast('Already at the fountain · P to shop')
  }
  if (k === 'p') shop()
  if (k === 's' || k === 'h') match.stop(u)
  if (k === 'a') attackMove = true
  if (k === 'y') {
    view.locked = !view.locked
    toast(view.locked ? 'Camera locked' : 'Camera free · Middle drag to pan')
  }
  if (k === ' ' || k === 'f1') {
    holdSpace = k === ' ' && !view.locked
    view.locked = true
    view.focus = pos(u.x, u.z)
  }
  if (k === 'tab') scoreboard()
  if (k === 'alt') view.ranges = true
  if (k === 'm') {
    $('mini').classList.toggle('expanded', !lastMap)
    lastMap = !lastMap
  }
})
window.addEventListener('keyup', (e) => {
  if (!view || !playing) return
  const k = e.key.toLowerCase(),
    i = keys.indexOf(k.toUpperCase())
  if (k === 'alt') view.ranges = false
  if (k === ' ' && holdSpace) {
    view.locked = false
    holdSpace = false
  }
  if (k === 'tab' && menu === 'scores') close()
  if (i >= 0 && view.indicator === i) {
    view.indicator = -1
    if (!menu) cast(i, view.ground(mouse.x, mouse.z))
  }
})
window.addEventListener('resize', () => view?.resize())
window.addEventListener('blur', () => {
  if (playing && !menu && view) {
    drag = false
    aim = view.indicator = -1
    view.ranges = false
    pause()
  }
})
let before = performance.now(),
  acc = 0,
  hud = 0
function frame(now: number) {
  const elapsed = Math.min(0.22, (now - before) / 1000)
  before = now
  if (notice < now) $('note').hidden = true
  if (playing && view && !menu) {
    if (ready) acc += elapsed * speed
    while (acc >= dt) {
      match.step()
      acc -= dt
    }
    view.cursor = view.ground(mouse.x, mouse.z)
    view.render(match, elapsed)
    if (now > hud) {
      hud = now + 90
      updateHUD()
    }
    if (match.winner) results()
  }
  requestAnimationFrame(frame)
}
draftScreen()
if (!document.createElement('canvas').getContext('webgl2'))
  app.innerHTML =
    '<article class="panel"><h2>WebGL 2 required</h2><p>Enable hardware acceleration in a current desktop browser and reload.</p></article>'
requestAnimationFrame(frame)
