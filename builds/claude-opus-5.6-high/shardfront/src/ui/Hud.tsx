import { useEffect, useRef, useState, type PointerEvent as RPointer } from 'react';
import { bodyStats, clock, missingFor, TAG_NAMES, weaponStats, type CardButton, type HudModel } from '../app-shell/hud-model';
import { useStore } from '../app-shell/store';
import { ability, def, isTech, nameOf, tech } from '../faction-data';
import { keyLabel } from '../input-camera/bindings';
import { PALETTES } from '../persistence/types';
import { MAP } from '../world/glassRavine';
import { Portrait, useGame } from './ctx';
import { FluxIcon, Glyph, OreIcon, SupplyIcon, TimeIcon, WorkerIcon } from './icons';
import { MinimapPainter } from './minimap';

const ORDER_HELP: Record<string, string> = {
  amove: 'Advance and engage anything met on the way.', stop: 'Drop all orders.', hold: 'Stand still and fire only at targets in range.', patrol: 'Walk back and forth between here and a point, engaging enemies.',
  guard: 'Follow a friendly unit and fight whatever attacks it.', build: 'Open the construction palette.', return: 'Bring the current load to the nearest drop-off.', repair: 'Restore a machine or structure. Costs a little ore.',
  rally: 'New units gather at this point. On an ore seam, new workers start mining.', back: 'Return to the unit orders.', cancelBuild: 'Stop construction and get 75% of the cost back.',
};

export function Cost({ ore = 0, flux = 0, supply = 0, time = 0, have }: { ore?: number; flux?: number; supply?: number; time?: number; have?: { ore: number; flux: number } }) {
  return (
    <span className="cost">
      {ore > 0 && <span className={have && have.ore < ore ? 'short' : ''}><OreIcon />{ore}</span>}
      {flux > 0 && <span className={have && have.flux < flux ? 'short' : ''}><FluxIcon />{flux}</span>}
      {supply > 0 && <span><SupplyIcon />{supply}</span>}
      {time > 0 && <span><TimeIcon />{time}s</span>}
    </span>
  );
}

function Tip({ b, hud }: { b: CardButton; hud: HudModel }) {
  const [more, setMore] = useState(false);
  const game = useGame();
  useEffect(() => { setMore(false); const t = setTimeout(() => setMore(true), 350); return () => clearTimeout(t); }, [b.id]);
  const { kind, id } = b.tip;
  const d = kind === 'entity' ? def(id) : null;
  const a = kind === 'ability' ? ability(id) : null;
  const t = kind === 'tech' ? tech(id) : null;
  const miss = (d || t) && game.world.hud ? missingFor(id, game.world.hud) : [];
  return (
    <div className="tip" role="tooltip">
      <header><b>{b.label}</b>{b.key && <kbd>{b.key}</kbd>}</header>
      <Cost ore={b.ore} flux={b.flux} supply={b.supply} time={b.time} have={hud} />
      {b.energy > 0 && <div className="cost"><span className="energy">{b.energy} energy</span></div>}
      {b.why && <p className={b.locked ? 'why locked' : 'why'}>{b.why}</p>}
      {more && (
        <div className="more">
          <p>{d?.desc ?? a?.desc ?? t?.desc ?? ORDER_HELP[id]}</p>
          {d && (d.strong || d.weak) && <dl><dt className="good">Strong against</dt><dd>{d.strong}</dd><dt className="bad">Weak against</dt><dd>{d.weak}</dd></dl>}
          {d && <div className="stats">{[...bodyStats(d), ...weaponStats(d, hud.attack)].map(([k, v]) => <span key={k}><i>{k}</i>{v}</span>)}</div>}
          {d && <p className="tags">{d.tags.map((q) => TAG_NAMES[q]).join(' · ')}</p>}
          {a && <div className="stats"><span><i>Cooldown</i>{a.cooldown} s</span>{a.range ? <span><i>Range</i>{a.range}</span> : null}{a.radius ? <span><i>Radius</i>{a.radius}</span> : null}</div>}
          {!miss.length && (d?.requires.length || t?.requires.length) ? <p className="tags">Requirement met: {(d ?? t)!.requires.map(nameOf).join(', ')}</p> : null}
        </div>
      )}
    </div>
  );
}

function Card({ hud }: { hud: HudModel }) {
  const game = useGame();
  const [hot, setHot] = useState<string | null>(null);
  const tut = useStore(game.tutorial);
  const cells = Array.from({ length: 12 }, (_, i) => hud.card.find((b) => b.slot === i) ?? null);
  const tip = hud.card.find((b) => b.id === hot);
  if (!hud.card.length) return null;
  return (
    <section className="panel card" aria-label="Command card">
      <h2>{hud.cardTitle}</h2>
      <div className="grid">
        {cells.map((b, i) => b ? (
          <button
            key={b.id} data-id={b.id}
            className={`cmd ${b.active ? 'on' : ''} ${b.why ? (b.locked ? 'locked' : 'off') : ''} ${tut?.mark === b.id ? 'mark' : ''}`}
            onPointerEnter={() => { setHot(b.id); game.audio.ui('hover'); }} onPointerLeave={() => setHot((h) => (h === b.id ? null : h))}
            onClick={(e) => { game.press(b, e.shiftKey); e.currentTarget.blur(); }}
            onContextMenu={(e) => e.preventDefault()}
            aria-label={`${b.label}${b.key ? `, key ${b.key}` : ''}${b.why ? `, ${b.why}` : ''}`}
          >
            {b.type !== undefined ? <Portrait type={b.type} /> : <Glyph id={b.glyph ?? ''} size={26} />}
            {b.key && <kbd>{b.key}</kbd>}
            {b.cool > 0 && <i className="cool" style={{ height: `${b.cool * 100}%` }} />}
            {b.coolText && <em>{b.coolText}</em>}
            {b.count > 0 && <strong>{b.count}</strong>}
          </button>
        ) : <span key={i} className="cmd vacant" />)}
      </div>
      {tip && <Tip b={tip} hud={hud} />}
    </section>
  );
}

const Bar = ({ f, c, label }: { f: number; c: string; label?: string }) => <div className={`bar ${c}`}><i style={{ width: `${Math.max(0, Math.min(1, f)) * 100}%` }} />{label && <span>{label}</span>}</div>;
const tone = (f: number) => (f > 0.6 ? 'hp' : f > 0.3 ? 'mid' : 'low');

function Queue({ hud }: { hud: HudModel }) {
  const game = useGame();
  const first = hud.queue[0];
  if (!hud.queue.length) return null;
  return (
    <div className="queue">
      <div className="slots">
        {hud.queue.slice(0, 12).map((q) => (
          <button key={`${q.structure}.${q.index}`} className={q.index === 0 ? 'run' : ''} title={`${nameOf(q.id)}: click to cancel for a full refund`} onClick={() => game.cancelQueue(q.structure, q.index)}>
            {q.tech ? <Glyph id={/atk/.test(q.id) ? 'atk' : /arm/.test(q.id) ? 'arm' : q.id} /> : <Portrait type={q.type} />}
            {q.index === 0 && <i style={{ width: `${q.f * 100}%` }} />}
          </button>
        ))}
        {hud.queue.length > 12 && <span className="extra">+{hud.queue.length - 12}</span>}
      </div>
      {first && <p>{hud.queue.some((q) => q.index === 0 && q.paused) ? <span className="paused">Paused: supply blocked</span> : <>{nameOf(first.id)} <b>{first.left}s</b></>}<span className="dim">{hud.queue.length} / {hud.queueCap}</span></p>}
    </div>
  );
}

function Selection({ hud }: { hud: HudModel }) {
  const game = useGame();
  const s = hud.single;
  if (!hud.selCount && !hud.groups.length) return null;
  return (
    <section className="selwrap">
      {hud.groups.length > 0 && (
        <div className="groups">{hud.groups.map((g) => <button key={g.n} className={g.on ? 'on' : ''} onClick={() => game.input.group(g.n, 'select')} title={`Control group ${g.n}`}><b>{g.n}</b><Portrait type={g.type} /><span>{g.count}</span></button>)}</div>
      )}
      {hud.selCount > 0 && (
        <div className={`panel selection ${s ? s.side : 'me'}`} aria-label="Selection">
          {s && (
            <>
              <div className="bigport"><Portrait type={s.type} /></div>
              <div className="who">
                <h2>{s.name}</h2>
                <p className="role">{s.role}{s.order && <span> · {s.order}</span>}</p>
                {s.maxHp > 1 && <Bar f={s.hp / s.maxHp} c={tone(s.hp / s.maxHp)} label={`${Math.ceil(s.hp)} / ${s.maxHp}`} />}
                {s.maxShield > 0 && <Bar f={s.shield / s.maxShield} c="shield" label={`Shield ${s.shield}`} />}
                {s.maxEnergy > 0 && <Bar f={s.energy / s.maxEnergy} c="energy" label={`${s.energy} energy`} />}
                {s.progress && <Bar f={s.progress.f} c="work" label={`${s.progress.label} ${Math.round(s.progress.f * 100)}%`} />}
                {s.status.length > 0 && <p className="status">{s.status.map((q) => <span key={q.text} className={q.tone}>{q.text}</span>)}</p>}
              </div>
              <div className="detail">
                {hud.queue.length ? <Queue hud={hud} /> : (
                  <>
                    <div className="stats">{s.stats.slice(0, 6).map(([k, v]) => <span key={k}><i>{k}</i>{v}</span>)}</div>
                    {s.note ? <p className="note">{s.note}</p> : s.tags.length > 0 && <p className="tags">{s.tags.join(' · ')}</p>}
                  </>
                )}
              </div>
            </>
          )}
          {!s && (
            <>
              <div className="types">{hud.types.map((t, i) => <button key={t.type} className={t.active ? 'on' : ''} onClick={() => { game.input.subtype = i; game.input.palette = false; game.input.setMode({ k: 'none' }); }} title={`${t.name}: show its commands`}><Portrait type={t.type} /><b>{t.count}</b></button>)}</div>
              <div className="tiles">{hud.tiles.map((t) => <button key={t.id} className={t.sub ? 'sub' : ''} onClick={(e) => (e.shiftKey ? game.input.toggle(t.id) : game.input.select([t.id]))} title="Click to select, Shift+click to remove"><Portrait type={t.type} /><i className={tone(t.f)} style={{ width: `${t.f * 100}%` }} /></button>)}{hud.selCount > hud.tiles.length && <span className="extra">+{hud.selCount - hud.tiles.length}</span>}</div>
              {hud.queue.length > 0 && <Queue hud={hud} />}
            </>
          )}
        </div>
      )}
    </section>
  );
}

function Minimap({ hud }: { hud: HudModel }) {
  const game = useGame();
  const ref = useRef<HTMLCanvasElement>(null);
  const settings = useStore(game.settings);
  const drag = useRef(-1);
  useEffect(() => {
    const p = new MinimapPainter(ref.current!);
    let at = 0;
    const f = (now: number) => {
      if (now - at < 0.05) return;
      at = now;
      const c = PALETTES[game.settings.get().palette];
      p.paint(game.world, game.renderer.viewCorners(), c.me, c.foe, game.pings, game.input.selection, now);
    };
    game.onFrame.push(f);
    return () => { game.onFrame = game.onFrame.filter((q) => q !== f); };
  }, [game]);
  const send = (e: RPointer, first: boolean) => {
    const b = ref.current!.getBoundingClientRect();
    const x = Math.max(1, Math.min(MAP - 1, ((e.clientX - b.left) / b.width) * MAP));
    const z = Math.max(1, Math.min(MAP - 1, ((e.clientY - b.top) / b.height) * MAP));
    game.input.minimap(x, z, drag.current, e, first);
  };
  const b = settings.bindings;
  return (
    <section className="panel minimap" aria-label="Minimap">
      <canvas
        ref={ref} onContextMenu={(e) => e.preventDefault()}
        onPointerDown={(e) => { e.preventDefault(); drag.current = e.button; e.currentTarget.setPointerCapture(e.pointerId); send(e, true); }}
        onPointerMove={(e) => { if (drag.current === 0) send(e, false); }}
        onPointerUp={() => { drag.current = -1; }} onPointerCancel={() => { drag.current = -1; }}
      />
      <div className="quick">
        <button className={hud.idle ? 'alarm' : ''} disabled={!hud.idle} onClick={() => game.input.nextIdle()} title={`Next idle worker (${keyLabel(b.idle[0])})`}><WorkerIcon />{hud.idle} idle</button>
        <button disabled={!hud.army} onClick={() => game.input.allArmy()} title={`Select army (${keyLabel(b.army[0])})`}><Glyph id="amove" size={14} />{hud.army} army</button>
      </div>
    </section>
  );
}

function TopBar({ hud }: { hud: HudModel }) {
  const game = useGame();
  const blocked = hud.used >= hud.cap - 1 && hud.cap < 120;
  return (
    <section className="topbar panel" aria-label="Resources">
      <span className="big" title={`Prism Ore. Income about ${hud.income} per minute`}><OreIcon />{hud.ore}<small>+{hud.income}/m</small></span>
      <span className="big" title="Flux"><FluxIcon />{hud.flux}</span>
      <span className={`big ${blocked ? 'blocked' : ''}`} title="Supply used and available. The limit is 120"><SupplyIcon />{hud.used}<small>/ {hud.cap}</small></span>
      <span className="big" title={hud.bases.map((b) => `${b.name}: ${b.workers} of ${b.ideal} workers, ${Math.round(b.travel * 100)}% haul efficiency`).join('\n')}><WorkerIcon />{hud.workers}</span>
      <span className="big time" title={hud.endgame ? 'Endgame: wells yield 15% more, both sides receive 2 ore per second, and the center pulses' : 'Match time'}><TimeIcon />{clock(hud.tick)}{hud.endgame && <small className="surge">surge</small>}</span>
      <button className="gear" onClick={() => game.openPause()} aria-label="Game menu" title="Game menu (F10)"><svg viewBox="0 0 16 16"><path d="M2 4h12M2 8h12M2 12h12" stroke="currentColor" strokeWidth="1.8" /></svg></button>
    </section>
  );
}

function Alerts() {
  const game = useGame();
  const rows = useStore(game.alerts);
  return (
    <div className="alerts" aria-live="polite">
      {rows.map((r) => (
        <button key={r.id} className={`alert ${r.tone}`} disabled={!r.jump} onClick={() => game.renderer.rig.jump(r.x, r.z)}>{r.text}{r.count > 1 && r.cat !== 'order' && <b>×{r.count}</b>}</button>
      ))}
    </div>
  );
}

function Objective({ hud }: { hud: HudModel }) {
  const game = useGame();
  const ui = useStore(game.ui);
  const tut = useStore(game.tutorial);
  if (ui.mode === 'tutorial' && tut) {
    return (
      <section className="panel lesson" aria-live="polite">
        <header><span>{tut.index + 1} / {tut.total}</span><h2>{tut.title}</h2></header>
        <p>{tut.text}</p>
        <div className={`goal ${tut.f >= 1 ? 'done' : ''}`}><i style={{ width: `${tut.f * 100}%` }} /><span>{tut.f >= 1 ? 'Done' : tut.goal}</span></div>
      </section>
    );
  }
  if (ui.mode !== 'skirmish') return null;
  const foe = hud.faction && game.world.hud ? 'Destroy the enemy headquarters' : '';
  return hud.tick < 20 * 25 ? <section className="objective"><h2>{foe}</h2><p>Mine, expand, scout, then break their base. Losing your last headquarters ends the match.</p></section> : null;
}

const SPEEDS = [0.5, 1, 2, 4, 8];
function ReplayBar() {
  const game = useGame();
  const r = useStore(game.replay);
  const [drag, setDrag] = useState<number | null>(null);
  if (!r) return null;
  const at = drag ?? r.tick;
  return (
    <section className="panel replaybar">
      <button className="primary" onClick={() => game.replayControl({ paused: !r.paused })} aria-label={r.paused ? 'Play' : 'Pause'}><Glyph id={r.paused ? 'play' : 'pause'} size={18} /></button>
      <span className="t">{clock(at)}</span>
      <input type="range" min={0} max={r.ticks} value={at} aria-label="Replay position" onChange={(e) => setDrag(+e.target.value)} onPointerUp={() => { if (drag !== null) game.replayControl({ seek: drag }); setDrag(null); }} onKeyUp={() => { if (drag !== null) game.replayControl({ seek: drag }); setDrag(null); }} />
      <span className="t">{clock(r.ticks)}</span>
      <div className="seg">{SPEEDS.map((s) => <button key={s} className={r.speed === s ? 'on' : ''} onClick={() => game.replayControl({ speed: s })}>{s}×</button>)}</div>
      <button className={r.reveal ? 'on' : ''} onClick={() => game.replayControl({ reveal: !r.reveal })}>{r.reveal ? 'Whole map' : 'Player view'}</button>
      {r.verdict && <span className={`verdict ${r.verdict}`}>{r.verdict === 'match' ? `Verified: all ${r.checks} checkpoints match` : 'Diverged from the recording'}</span>}
      {r.seeking && <span className="dim">Seeking…</span>}
      <button onClick={() => game.leave('replays')}>Exit</button>
    </section>
  );
}

/** Follows the pointer with the reason a placement or cast is refused. */
function CursorHint({ hud }: { hud: HudModel }) {
  const game = useGame();
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const f = () => { const m = game.input.mouse; if (ref.current) ref.current.style.transform = `translate(${m.x + 22}px, ${m.y + 20}px)`; };
    f();
    game.onFrame.push(f);
    return () => { game.onFrame = game.onFrame.filter((q) => q !== f); };
  }, [game, hud.hint]);
  return hud.hint ? <div ref={ref} className={`cursorhint ${game.input.placeWhy ? 'bad' : ''}`}>{hud.hint}</div> : null;
}

export function Hud() {
  const game = useGame();
  const hud = useStore(game.hud);
  const ui = useStore(game.ui);
  const cap = useStore(game.caption);
  const st = useStore(game.settings);
  useEffect(() => { if (!cap) return; const t = setTimeout(() => game.caption.set(''), 2200); return () => clearTimeout(t); }, [cap, game]);
  if (!hud.live) return <div className="hud"><div className="objective"><h2>Preparing the match…</h2></div></div>;
  const watching = ui.mode === 'replay';
  return (
    <div className={`hud ${watching ? 'watching' : ''}`}>
      <TopBar hud={hud} />
      <Objective hud={hud} />
      <Alerts />
      <Minimap hud={hud} />
      <Selection hud={hud} />
      {!watching && <Card hud={hud} />}
      {watching && <ReplayBar />}
      <CursorHint hud={hud} />
      {st.captions && cap && <div className="caption">{cap}</div>}
      {ui.banner && <div className={`banner ${ui.banner}`}><h1>{ui.banner === 'victory' ? 'Victory' : 'Defeat'}</h1><p>{ui.banner === 'victory' ? 'The enemy headquarters is gone.' : 'Your last headquarters has fallen.'}</p></div>}
    </div>
  );
}
export const isTechId = isTech;
