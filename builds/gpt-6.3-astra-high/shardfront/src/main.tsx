import { useState, useEffect, type ReactNode, type PointerEvent, type CSSProperties } from 'react'
import { createRoot } from 'react-dom/client'
import {
  ArrowRight,
  BookOpen,
  ChevronsUp,
  Clock3,
  Crosshair,
  FlagTriangleRight,
  Focus,
  GraduationCap,
  HardHat,
  LocateFixed,
  MousePointer2,
  Move,
  Pause,
  Play,
  RotateCcw,
  Settings2,
  Shield,
  ShieldHalf,
  Square,
  Star,
  Swords,
  TriangleAlert,
  Users,
  Waypoints,
  Wrench,
  X,
  Zap,
  RadioTower,
  Scan,
  Eye,
  Mountain,
  History,
  Hand,
  FastForward,
  Check,
  type LucideIcon,
} from 'lucide-react'
import '@fontsource/barlow-condensed/600.css'
import '@fontsource/barlow-condensed/700.css'
import '@fontsource/ibm-plex-sans/400.css'
import '@fontsource/ibm-plex-sans/600.css'
import './style.css'
import { Game, helpKeys } from './game'
import { faction, levels, name, stats, products, type Def } from './data'
import { time, type Order } from './sim'
import { pos, home } from './world'

const canvas = document.querySelector('#world') as HTMLCanvasElement,
  boot = document.querySelector('#boot')!
function fail(text: string) {
  boot.textContent = text + '  '
  const b = document.createElement('button')
  b.textContent = 'Reload'
  b.onclick = () => location.reload()
  boot.appendChild(b)
  boot.setAttribute(
    'style',
    'position:fixed;inset:0;background:#121927;display:grid;place-content:center;gap:32px;z-index:2000;font:18px sans-serif',
  )
}
canvas.addEventListener('webglcontextlost', (e) => {
  e.preventDefault()
  fail('Graphics context lost. Reload to return to deployment.')
})
let g: Game
function Mark({ f = 0 }: { f?: number }) {
  return (
    <svg viewBox="0 0 64 64" fill="currentColor" className="mark">
      {!f ? (
        <path
          fillRule="evenodd"
          d="M32 1 46 26 32 54 18 26ZM32 16 27 27 32 37 37 27ZM2 13 14 19 29 61 7 35ZM62 13 50 19 35 61 57 35Z"
        />
      ) : (
        <path d="M32 2Q46 23 32 45Q18 23 32 2M6 10Q29 24 28 56Q7 45 6 10M58 10Q35 24 36 56Q57 45 58 10M0 35 25 60 9 55ZM64 35 39 60 55 55Z" />
      )}
    </svg>
  )
}
function Gem({ flux = false }: { flux?: boolean }) {
  return (
    <svg viewBox="0 0 32 32" className="gem">
      {flux ? (
        <>
          <path fill="#ad63ff" d="M16 1 28 17 24 26 16 31 7 26 4 17Z" />
          <path fill="#e3bdff" d="m16 1-4 18-8-2Z" />
          <path fill="#7138dc" d="m16 1 12 16-9 3Z" />
          <path fill="#d090ff" d="m12 19 7 1-3 11Z" />
        </>
      ) : (
        <>
          <path fill="#2ddbd2" d="M2 21 7 8 15 12 21 2 27 6 25 19 31 14 29 23 15 30Z" />
          <path fill="#89fff5" d="M7 8 12 19 2 21ZM21 2 17 20 10 23ZM31 14 22 25 25 19Z" />
          <path fill="#148ca8" d="M15 30 21 2 27 6ZM2 21 12 19 15 30Z" />
        </>
      )}
    </svg>
  )
}
const shortcuts = (key: string) => g.profile.keys[key]?.toUpperCase()
function Hints() {
  return (
    <div className="hints">
      <div>
        <b>Left click / Drag</b> Select / box select
      </div>
      <div>
        <b>Right click</b> Move, mine, repair, attack or rally
      </div>
      <div>
        <b>Shift</b> Add to selection or queue orders
      </div>
      <div>
        <b>Arrows / MMB</b> Pan camera • Wheel to zoom
      </div>
      <div>
        <b>Ctrl + 1–9</b> Assign groups • Double tap to jump
      </div>
      <div>
        <b>Home / Space</b> Base / latest attack
      </div>
      <div>
        <b>Tab / Esc</b> Cycle type / cancel or pause
      </div>
      <div>
        <b>Z C V N M L</b> Build or queue by card slot
      </div>
    </div>
  )
}
function Lobby() {
  const f = g.human
  return (
    <div className="lobby">
      <div className="left">
        <div className="brand">
          <Mark />
          <h1>
            SHARD<span>FRONT</span>
          </h1>
        </div>
        <div className="eyebrow">
          <i /> SKIRMISH &nbsp; / &nbsp; 01 &nbsp; VS &nbsp; 01
        </div>
        <h3>Select faction</h3>
        <div className="row factions">
          {faction.map((n, i) => (
            <button
              key={n}
              className={(f === i ? 'selected ' : '') + (i ? 'purple' : '')}
              onClick={() => g.lobby(i)}
            >
              <Mark f={i} />
              <div>
                <strong>{n}</strong>
                <small>{i ? 'Mobility & regeneration' : 'Armor & firepower'}</small>
              </div>
            </button>
          ))}
        </div>
        <h3>Opponent difficulty</h3>
        <div className="row levels">
          {levels.map((l, i) => (
            <button
              className={g.level === i ? 'selected' : ''}
              key={l}
              onClick={() => {
                g.level = i
                g.sound.ui()
                g.notify()
              }}
            >
              {l}
            </button>
          ))}
        </div>
        <p className="muted">
          {
            [
              'A slower opening and small attack waves.',
              'Balanced pressure with scouting and expansion.',
              'Early assaults and a fast-growing enemy economy.',
            ][g.level]
          }
        </p>
        <div className="row launch">
          <button className="primary" onClick={() => g.start()}>
            Start skirmish <ArrowRight />
          </button>
          <button onClick={() => g.start(true)}>
            <GraduationCap />
            Tutorial {g.profile.guide && <Check />}
          </button>
        </div>
        <div className="nav">
          {[
            ['Archive', BookOpen],
            ['Settings', Settings2],
            ['History', History],
            ['Credits', Star],
          ].map(([label, Icon]) => (
            <button
              key={String(label)}
              onClick={() => {
                g.modal = String(label)
                g.notify()
              }}
            >
              <Icon />
              {String(label)}
            </button>
          ))}
        </div>
      </div>
      <div className="mapname">
        <Mountain />
        <div>
          <small>THEATER &nbsp; 01</small>Glass Ravine
        </div>
      </div>
    </div>
  )
}
function Card({
  title,
  icon: Icon,
  desc,
  hot = '',
  def,
  dest,
  active = false,
  click,
  delay,
}: {
  title: string
  icon?: LucideIcon
  desc?: string
  hot?: string
  def?: Def
  dest?: number
  active?: boolean
  click: () => void
  delay?: string
}) {
  return (
    <button className={'card ' + (active ? 'active' : '')} aria-label={title} onClick={click}>
      {dest !== undefined ? <img src={g.view.portrait(g.human, dest)} /> : Icon && <Icon />}
      {hot && <kbd>{hot}</kbd>}
      {delay && <em>{delay}</em>}
      <span>{title}</span>
      <div className="tip">
        <strong>
          {title}
          {hot ? '   [' + hot + ']' : ''}
        </strong>
        {def && (
          <div className="row cost">
            <Gem />
            {def.ore}
            {def.flux > 0 && (
              <>
                <Gem flux />
                {def.flux}
              </>
            )}
            {def.supply > 0 && (
              <>
                <Users />
                {def.supply}
              </>
            )}
            <Clock3 />
            {def.seconds}s
          </div>
        )}
        {desc || def?.desc}
        {def && def.hp > 1 && (
          <div className="stats">
            {def.hp} HP &nbsp; {def.armor} armor &nbsp;{' '}
            {def.damage > 0 && def.damage + ' dmg / ' + def.period + 's • ' + def.range + ' range'}
          </div>
        )}
      </div>
    </button>
  )
}
const descriptions: Partial<Record<Order, string>> = {
  move: 'Choose ground. Ignore enemies en route.',
  march: 'Attack enemies along the route or focus a target.',
  hold: 'Stay in position and fire at enemies in reach.',
  follow: 'Follow and guard an ally.',
  rally: 'Set the destination of future units.',
  patrol: 'Sweep between here and the destination.',
  stop: 'Clear all orders.',
  build: 'Open the structure palette.',
}
function Commands() {
  const m = g.m,
    u = g.first
  if (!u || u.side || g.playing) return null
  const t = m.teams[0],
    cards: ReactNode[] = []
  function action(op: Order, title: string, icon: LucideIcon) {
    cards.push(
      <Card
        key={op}
        icon={icon}
        title={title}
        active={g.mode === op || (op === 'ability' && u.braced)}
        hot={shortcuts(op)}
        desc={op === 'ability' ? u.d.desc : descriptions[op]}
        delay={op === 'ability' && u.skill > m.tick ? Math.ceil((u.skill - m.tick) / 20) + 's' : ''}
        click={() => g.choose(op)}
      />,
    )
  }
  function product(k: number) {
    const d = m.cost(0, k),
      why = m.check(0, k)
    const hot = 'zcvnml'[cards.length]
    cards.push(
      <Card
        key={k}
        hot={Object.values(g.profile.keys).includes(hot) ? '' : hot.toUpperCase()}
        title={k < 20 ? name(g.human, k) : d.role + ' ' + Math.min(3, (k === 20 ? t.attack : t.armor) + 1)}
        def={d}
        icon={k === 20 ? ChevronsUp : Shield}
        dest={k < 20 ? k : undefined}
        desc={[d.desc, why].filter(Boolean).join(' • ')}
        click={() => (k < 6 ? g.place(k) : g.issue('train', u, undefined, k, false, [u.id]))}
      />,
    )
  }
  if (!u.active)
    cards.push(
      <Card
        key="cancel"
        title="Cancel"
        desc="Refund 75% of the construction cost."
        icon={X}
        click={() => g.issue('cancel', u)}
      />,
    )
  else if (!u.unit) {
    products(u.f, u.k).forEach(product)
    if (u.k === 0 || u.k === 2) action('rally', 'Set rally', FlagTriangleRight)
    if (u.k === 3) {
      product(20)
      product(21)
    }
    if (u.k === 1 || u.k >= 4)
      cards.push(
        <Card key="focus" title="Focus" icon={Focus} hot={shortcuts('focus')} click={() => g.go(u)} />,
      )
  } else if (g.palette && u.k === 6) {
    ;[2, 1, 5, 3, 4, 0].forEach(product)
    cards.push(<Card key="back" title="Back" icon={X} hot="ESC" click={() => g.cancel()} />)
  } else {
    action('move', 'Move', Move)
    action('march', 'Attack move', Crosshair)
    action('stop', 'Stop', Square)
    action('hold', 'Hold', Hand)
    if (u.k === 6) action('build', 'Build', Wrench)
    else action('patrol', 'Patrol', Waypoints)
    action('follow', 'Guard', ShieldHalf)
    action('ability', u.braced ? 'Release' : u.d.skill, Zap)
  }
  return (
    <section className="commands panel">
      <div className="panelTitle">
        <span>
          {g.palette
            ? 'Construction'
            : u.unit
              ? 'Orders'
              : u.k === 3
                ? 'Research'
                : u.k === 0 || u.k === 2
                  ? 'Production'
                  : 'Structure'}
        </span>
        <i />
        {g.mode && <button onClick={() => g.cancel()}>Cancel &nbsp; ESC</button>}
      </div>
      <div className={'cards ' + (cards.length <= 4 ? 'few' : '')}>{cards}</div>
    </section>
  )
}
function Selection() {
  const u = g.first,
    m = g.m,
    t = m.teams[0]
  if (!u) return <div className="empty">Drag to select &nbsp; • &nbsp; Right-click to order</div>
  const multi = g.selected.length > 1
  const q = u.queue[0],
    blocked = q && q.d.supply > 0 && t.used + q.d.supply > t.cap
  const loading = u.built < 1
  const order = u.orders[0]?.op
  const state = loading
    ? 'Constructing'
    : u.braced
      ? 'Anchored'
      : u.attacking
        ? 'Engaging'
        : order === 'mine'
          ? u.cargo
            ? 'Returning ore'
            : 'Harvesting'
          : order === 'work'
            ? 'Engineering'
            : (order ?? (u.unit ? 'Idle' : u.k === 5 ? 'Extracting +3/s' : 'Operational'))
  return (
    <section className="panel inspect">
      <button className="portrait" title="Focus selection" onClick={() => g.go(u)}>
        <img src={g.view.portrait(u.f, u.k)} />
        <Scan />
      </button>
      <div className="info">
        <div className="role">
          {multi
            ? g.selection.length + ' SELECTED'
            : u.side < 0
              ? 'MAP OBJECT'
              : u.side
                ? 'HOSTILE'
                : u.d.role}
          <i />
          {!u.side && <b>{state}</b>}
        </div>
        <div className="unitname">
          {u.title}
          {multi && <small> + {g.selection.length - 1}</small>}
        </div>
        {u.side < 0 ? (
          <div className="muted">
            {
              [
                u.stock + ' ore remaining',
                'Build a Flux Tap here',
                'Stand nearby for 3s to capture',
                'Collect for 90 ore and 35 flux',
                'Attack to clear the crossing',
              ][u.k]
            }
          </div>
        ) : (
          <>
            <div className="row health">
              <div>
                <i style={{ width: Math.max(0, (u.hp / u.d.hp) * 100) + '%' }} />
              </div>
              {Math.ceil(u.hp)} <span>/ {u.d.hp}</span>
            </div>
            {multi ? (
              <div className="list">
                {[...new Set(g.selected.map((e) => e.k))].map((k) => (
                  <button
                    title={'Select ' + name(u.f, k)}
                    key={k}
                    onClick={() => g.select(g.selected.filter((e) => e.k === k).map((e) => e.id))}
                  >
                    <img src={g.view.portrait(u.f, k)} />
                    {g.selected.filter((e) => e.k === k).length}
                  </button>
                ))}
              </div>
            ) : q ? (
              <div className="queue">
                <div className={blocked ? 'red' : ''}>
                  {blocked
                    ? 'SUPPLY BLOCKED'
                    : (q.k >= 20 ? q.d.role : name(u.f, q.k)) +
                      ' • ' +
                      Math.ceil(q.d.seconds - q.t / 20) +
                      's'}
                </div>
                {u.queue.map((a, i) => (
                  <button
                    title="Cancel and refund"
                    key={i}
                    onClick={() => g.issue('cancel', u, undefined, i)}
                  >
                    {a.k < 20 ? <img src={g.view.portrait(u.f, a.k)} /> : <ChevronsUp />}
                    <i style={{ width: (a.t / (a.d.seconds * 20)) * 100 + '%' }} />
                  </button>
                ))}
              </div>
            ) : loading ? (
              <div className="muted">
                Construction {Math.floor(u.built * 100)}% • Right-click with a worker to resume
              </div>
            ) : (
              <>
                <div className="statline">
                  <span title="Base damage">
                    <Crosshair />
                    {u.d.damage || '–'}
                  </span>
                  <span title="Armor">
                    <Shield />
                    {u.d.armor}
                  </span>
                  <span title="Sight">
                    <Eye />
                    {u.d.sight}
                  </span>
                  {u.k === 0 && (
                    <span title="Nearby workers / recommended">
                      <HardHat />
                      {g.workers.filter((w) => Math.hypot(w.x - u.x, w.z - u.z) < 14).length} / 12
                    </span>
                  )}
                </div>
                <small className="detail">{u.d.desc}</small>
              </>
            )}
          </>
        )}
      </div>
    </section>
  )
}
function MapPanel() {
  function tap(e: PointerEvent<HTMLCanvasElement>, down = false) {
    const el = e.currentTarget,
      r = el.getBoundingClientRect(),
      p = pos((128 * (e.clientX - r.left)) / r.width, (128 * (e.clientY - r.top)) / r.height)
    if (down) {
      el.setPointerCapture(e.pointerId)
      g.focusCanvas()
    }
    if (down && e.button === 2) {
      g.target(p, undefined, e.shiftKey)
      return
    }
    if (down && g.mode && g.mode !== 'build') {
      g.target(p, undefined, e.shiftKey)
      return
    }
    if (e.buttons === 1 && !g.mode) g.go(p)
  }
  return (
    <section className="mapPanel panel">
      <div className="panelTitle">
        <Mountain /> Glass Ravine <i />
        <button title="Center on base (Home)" onClick={() => g.go(home[0])}>
          <LocateFixed />
        </button>
      </div>
      <canvas
        id="map"
        width="256"
        height="256"
        onContextMenu={(e) => e.preventDefault()}
        onPointerDown={(e) => tap(e, true)}
        onPointerMove={(e) => tap(e)}
      />
    </section>
  )
}
function Hud() {
  const m = g.m,
    t = m.teams[0],
    tutorial = g.tutorial
  return (
    <div className="hud">
      <div className="topbar">
        <button className="pause" aria-label="Pause" onClick={() => g.pause()}>
          <Pause fill="currentColor" />
        </button>
        <div className="word">
          <Mark f={g.human} />
          SHARD<span>FRONT</span>
        </div>
        <div className="objective">
          <Crosshair />
          {g.goal}
        </div>
        <div className="resources">
          <span title="Prism Ore">
            <Gem />
            {t.ore}
          </span>
          <span title="Flux">
            <Gem flux />
            {t.flux}
          </span>
          <span title="Supply" className={t.used >= t.cap ? 'red' : ''}>
            <Users />
            {t.used}
            <em>/{t.cap}</em>
          </span>
          <button
            title="Select worker (I)"
            onClick={() => {
              const w = g.workers.find((a) => !a.orders.length) ?? g.workers[0]
              if (w) g.select([w.id])
            }}
          >
            <HardHat />
            {g.workers.length}
          </button>
          <span className="clock">
            <Clock3 />
            {g.clock}
          </span>
          {!g.playing && (
            <button
              className="speed"
              title="Game speed"
              onClick={() => (g.speed = g.speed === 1 ? 2 : g.speed === 2 ? 4 : 1)}
            >
              {g.speed}&times;
            </button>
          )}
        </div>
      </div>
      {g.guide && !g.playing && tutorial && (
        <div className="lesson panel">
          <small>FIELD TRAINING</small>
          <strong>{tutorial[1]}</strong>
          {tutorial[2]}
        </div>
      )}
      {g.playing && (
        <div className="replaying panel">
          <button onClick={() => (g.follow = !g.follow)}>{g.follow ? 'Auto camera' : 'Free camera'}</button>
          <Play /> Replay &nbsp; {g.clock} / {time(g.playing.ticks)}{' '}
          <button
            onClick={() =>
              (g.speed = g.speed === 1 ? 2 : g.speed === 2 ? 4 : g.speed === 4 ? 8 : g.speed === 8 ? 16 : 1)
            }
          >
            {g.speed}× <FastForward />
          </button>
        </div>
      )}
      <div className="alerts">
        {m.alerts
          .filter((a) => m.tick - a.t < 70)
          .slice(0, 3)
          .map((a) => (
            <button key={a.t + a.msg} className={a.alarm ? 'alarm' : ''} onClick={() => g.go(a)}>
              {a.alarm ? <TriangleAlert /> : <RadioTower />}
              {a.msg}
            </button>
          ))}
      </div>
      {g.mode && (
        <div className="orderMode">
          <MousePointer2 />
          {g.build >= 0
            ? m.site(0, g.build, g.aim) || 'Place ' + name(g.human, g.build)
            : (
                {
                  march: 'Attack move',
                  rally: 'Set rally point',
                  follow: 'Guard an ally',
                  ability: 'Choose skill target',
                  patrol: 'Patrol to',
                  move: 'Move to',
                } as Record<string, string>
              )[g.mode] || g.mode}{' '}
          &nbsp; <kbd>ESC</kbd>
        </div>
      )}
      <div className="quick">
        {g.groups.map((ids, i) =>
          ids.some((id) => m.ids.has(id)) ? (
            <button key={i} onClick={() => g.group(String(i))}>
              <kbd>{i}</kbd>
              <Users />
              {ids.filter((id) => m.ids.has(id)).length}
            </button>
          ) : null,
        )}
        {!g.playing && g.workers.length > 0 && (
          <button
            title="Select a worker to build"
            onClick={() => {
              const w =
                g.workers.find((w) => !w.orders.length) ??
                g.workers.find((w) => w.orders[0].op === 'mine') ??
                g.workers[0]
              g.select([w.id])
              if (!g.onScreen(w)) g.go(w)
            }}
          >
            <kbd>{shortcuts('worker')}</kbd>
            <HardHat />
            Worker
          </button>
        )}
        {g.army.length > 0 && (
          <button onClick={() => g.select(g.army.map((a) => a.id))}>
            <kbd>{shortcuts('army')}</kbd>
            <Swords />
            Army · {g.army.length}
          </button>
        )}
      </div>
      <div className="bottom">
        <MapPanel />
        <Selection />
        <Commands />
      </div>
      {g.debug && (
        <div className="debug">
          NAV · blocked cells &nbsp; FOG · P1
          <br />
          {m.entities.length} entities &nbsp; {m.nav.flows.size} flows
          <br />
          {(1000 / g.fps).toFixed(1)} ms &nbsp; {g.view.gl.info.render.calls} draws
          <br />
          Tick {m.tick} · {m.hash()}
        </div>
      )}
    </div>
  )
}
function Dialog({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className="veil">
      <div className="dialog panel">
        <div className="panelTitle">
          {title}
          <i />
          <button
            aria-label="Close"
            onClick={() => {
              g.modal = ''
              g.listen = ''
              g.notify()
            }}
          >
            <X />
          </button>
        </div>
        {children}
      </div>
    </div>
  )
}
function Modal() {
  const p = g.profile
  if (g.modal === 'Settings')
    return (
      <Dialog title="Settings">
        <div className="preferences">
          {(['volume', 'music', 'scale', 'speed'] as const).map((k, i) => (
            <label key={k}>
              {['Master audio', 'Music', 'Render scale', 'Camera speed'][i]}
              <input
                type="range"
                min={i < 2 ? 0 : 0.5}
                max={i === 3 ? 2 : 1}
                step=".05"
                value={p[k]}
                onChange={(e) => {
                  p[k] = +e.target.value
                  g.save()
                }}
              />
              {Math.round(p[k] * 100)}%
            </label>
          ))}
          {(['shadows', 'edge'] as const).map((k) => (
            <label key={k}>
              {k === 'edge' ? 'Edge scrolling' : 'Dynamic shadows'}
              <input
                type="checkbox"
                checked={p[k]}
                onChange={() => {
                  p[k] = !p[k]
                  g.save()
                }}
              />
            </label>
          ))}
        </div>
        <h3>Command keys</h3>
        <div className="bind">
          {Object.keys(p.keys).map((key) => (
            <button
              key={key}
              onClick={() => {
                g.listen = key
                g.notify()
              }}
            >
              {helpKeys[key]}
              <kbd>{g.listen === key ? '…' : shortcuts(key)}</kbd>
            </button>
          ))}
        </div>
        <Hints />
      </Dialog>
    )
  if (g.modal === 'Archive')
    return (
      <Dialog title={faction[g.human] + '  /  Tech archive'}>
        <div className="catalog">
          {stats[g.human].map((d, k) => (
            <div key={k}>
              <img src={g.view.portrait(g.human, k)} />
              <div>
                <strong>{name(g.human, k)}</strong>
                <div>{d.desc}</div>
                <small>
                  {k < 6
                    ? 'Worker'
                    : k < 8
                      ? name(g.human, 0)
                      : name(g.human, 2) + (k >= 10 ? ' + ' + name(g.human, 3) : '')}{' '}
                  · {d.ore} Ore / {d.flux} Flux · {d.seconds}s · {d.hp} HP
                </small>
              </div>
            </div>
          ))}
        </div>
      </Dialog>
    )
  if (g.modal === 'History')
    return (
      <Dialog title="Local record">
        {!p.history.length ? (
          'Completed matches will appear here.'
        ) : (
          <>
            <button className="primary" onClick={() => g.start(false, p.replay)}>
              <Play /> Replay latest match
            </button>
            {p.history.map((e, i) => (
              <p key={i}>
                {e.win ? 'Victory' : 'Defeat'} &nbsp; / &nbsp; {faction[e.f]} &nbsp; · &nbsp; {time(e.tick)}
              </p>
            ))}
          </>
        )}
      </Dialog>
    )
  return (
    <Dialog title="Credits">
      <h2>SHARDFRONT</h2>
      <p>
        Game design, code, original procedural models, terrain and synthesized audio by GPT-6.3 Astra for
        Oneshot Arcade.
      </p>
      <p>
        Built with Three.js and React. Icons by Lucide. Barlow Condensed by Jeremy Tribby and IBM Plex Sans by
        IBM.
      </p>
    </Dialog>
  )
}
function PauseMenu() {
  return (
    <div className="veil">
      <div className="dialog panel">
        <div className="eyebrow">GLASS RAVINE &nbsp; / &nbsp; {g.clock}</div>
        <h2>Paused</h2>
        <div className="row">
          <button className="primary" onClick={() => g.pause()}>
            <Play /> Resume
          </button>
          <button onClick={() => (g.modal = 'Settings')}>
            <Settings2 />
            Settings
          </button>
          <button
            onClick={() => {
              if (g.playing) g.lobby()
              else {
                g.m.issue(0, [], 'resign')
                g.finish()
              }
            }}
          >
            {g.playing ? 'Exit replay' : 'Surrender'}
          </button>
        </div>
        <Hints />
      </div>
    </div>
  )
}
function Result() {
  const m = g.m,
    t = m.teams[0],
    win = !m.winner
  return (
    <div className="veil">
      <div className="dialog result panel">
        <div className="eyebrow">
          GLASS RAVINE &nbsp; / &nbsp; {g.clock} {g.playing ? ' • REPLAY' : ''}
        </div>
        <h2>{win ? 'Victory' : 'Defeat'}</h2>
        {g.playing && (
          <p>
            {g.playing.winner === m.winner && g.playing.ticks === m.tick
              ? 'Replay verified / ' + m.hashes.length + ' checkpoints matched'
              : 'Replay ended with a different outcome'}
          </p>
        )}
        <div className="results">
          {[t.earned, t.gas, t.made, t.lost, t.kills, t.expanded ? time(t.expanded) : '–'].map((a, i) => (
            <div key={i}>
              {a}
              <small>{['Ore mined', 'Flux', 'Trained', 'Lost', 'Destroyed', 'Expansion'][i]}</small>
            </div>
          ))}
        </div>
        <div className="graphs">
          {(['army', 'income'] as const).map((key) => {
            const max = Math.max(1, ...m.teams.flatMap((t) => t[key]))
            return (
              <div key={key}>
                <small>
                  {key === 'army' ? 'Army value' : 'Total resources'} · <b>You</b> / <em>AI</em>
                </small>
                <svg viewBox="0 0 250 58">
                  {m.teams.map((a, i) => (
                    <polyline
                      key={i}
                      points={a[key]
                        .map(
                          (n, j) => (j * 250) / Math.max(1, a[key].length - 1) + ',' + (55 - (n / max) * 50),
                        )
                        .join(' ')}
                      fill="none"
                      stroke={i ? '#fd728a' : '#ffbc51'}
                      strokeWidth="2"
                    />
                  ))}
                </svg>
              </div>
            )
          })}
        </div>
        <div className="timeline">
          {m.events.map((e, i) => (
            <p key={i}>
              {time(e.t)} &nbsp; {e.msg}
            </p>
          ))}
        </div>
        {g.guide && win && (
          <p>
            {g.tutorial?.[0] === 'victory'
              ? 'Field training complete'
              : 'Victory recorded • Some training actions remain'}
          </p>
        )}
        <div className="row">
          <button className="primary" onClick={() => g.start(g.guide)}>
            <RotateCcw />
            Rematch
          </button>
          <button onClick={() => g.start(false, g.profile.replay)}>
            <Play />
            Replay
          </button>
          <button onClick={() => g.lobby()}>Lobby</button>
        </div>
      </div>
    </div>
  )
}
function Root() {
  const [, refresh] = useState(0)
  useEffect(() => {
    g.notify = () => refresh((x) => x + 1)
  }, [])
  return (
    <div
      style={{ '--accent': g.human ? '#cc95ff' : '#ffb441' } as CSSProperties}
      onPointerDown={(e) => {
        const target = (e.target as HTMLElement).closest('button')
        if (target) {
          g.sound.init()
          g.sound.ui()
        }
      }}
      onClick={() => {
        if (g.page === 'match') g.focusCanvas()
        g.notify()
      }}
    >
      {g.page === 'lobby' ? <Lobby /> : <Hud />}
      {g.page === 'pause' && <PauseMenu />}
      {g.page === 'result' && <Result />}
      {g.modal && <Modal />}
      {(g.error || g.storageWarning) && <div className="warning">{g.error || g.storageWarning}</div>}
    </div>
  )
}
try {
  if (!canvas.getContext('webgl2', { antialias: true, alpha: true, powerPreference: 'high-performance' }))
    fail('WebGL 2 unavailable. Enable hardware acceleration, then reload.')
  else {
    g = new Game(canvas, document.querySelector('#overlay')!)
    createRoot(document.querySelector('#ui')!).render(<Root />)
    boot.setAttribute('style', 'display:none')
  }
} catch (e) {
  console.error(e)
  fail('Could not start the battlefield. Check WebGL 2 and reload.')
}
