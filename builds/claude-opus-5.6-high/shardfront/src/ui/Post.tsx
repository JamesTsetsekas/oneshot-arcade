import { useState, type PointerEvent } from 'react';
import { clock } from '../app-shell/hud-model';
import { useStore } from '../app-shell/store';
import { faction, nameOf } from '../faction-data';
import type { Sample } from '../simulation-core/state';
import { useGame } from './ctx';

const W = 560;
const H = 150;

/** Two-series line chart with a shared crosshair. */
function Chart({ title, unit, me, foe, pick, ticks, at, setAt }: { title: string; unit: string; me: Sample[]; foe: Sample[]; pick: (s: Sample) => number; ticks: number; at: number | null; setAt: (t: number | null) => void }) {
  const max = Math.max(1, ...me.map(pick), ...foe.map(pick));
  const step = 10 ** Math.floor(Math.log10(max));
  const top = Math.ceil(max / step) * step;
  const x = (t: number) => (t / Math.max(1, ticks)) * W;
  const y = (v: number) => H - (v / top) * (H - 8);
  const path = (s: Sample[]) => `M0 ${H}` + s.map((q) => `L${x(q.t).toFixed(1)} ${y(pick(q)).toFixed(1)}`).join('');
  const near = (s: Sample[]) => (at === null || !s.length ? s[s.length - 1] : s.reduce((a, b) => (Math.abs(b.t - at) < Math.abs(a.t - at) ? b : a)));
  const m = near(me);
  const f = near(foe);
  const minutes = Math.floor(ticks / 1200);
  const every = Math.max(1, Math.ceil(minutes / 6));
  const move = (e: PointerEvent<SVGSVGElement>) => { const b = e.currentTarget.getBoundingClientRect(); setAt(Math.max(0, Math.min(1, (e.clientX - b.left) / b.width)) * ticks); };
  return (
    <figure className="chart">
      <figcaption><b>{title}</b><span className="me">You {m ? pick(m).toLocaleString('en-US') : 0}</span><span className="foe">Enemy {f ? pick(f).toLocaleString('en-US') : 0}</span><i>{at === null ? 'at the end' : `at ${clock(m?.t ?? 0)}`}</i></figcaption>
      <svg viewBox={`0 0 ${W} ${H + 18}`} role="img" aria-label={`${title} over time in ${unit}`} onPointerMove={move} onPointerLeave={() => setAt(null)}>
        {[0.5, 1].map((k) => <g key={k}><line x1="0" x2={W} y1={y(top * k)} y2={y(top * k)} className="gridl" /><text x="4" y={y(top * k) + 11}>{(top * k).toLocaleString('en-US')}</text></g>)}
        <line x1="0" x2={W} y1={H} y2={H} className="axis" />
        {Array.from({ length: Math.floor(minutes / every) }, (_, i) => (i + 1) * every).map((n) => <text key={n} x={x(n * 1200)} y={H + 14} textAnchor="middle">{n}m</text>)}
        <path d={path(foe)} className="line foe" />
        <path d={path(me)} className="line me" />
        {at !== null && m && <line x1={x(m.t)} x2={x(m.t)} y1="0" y2={H} className="cross" />}
        {at !== null && m && <circle cx={x(m.t)} cy={y(pick(m))} r="4" className="dot me" />}
        {at !== null && f && <circle cx={x(f.t)} cy={y(pick(f))} r="4" className="dot foe" />}
      </svg>
    </figure>
  );
}

const VERB: Record<string, string> = { expand: 'expanded with a', built: 'finished', lost: 'lost', tech: 'researched', razed: 'destroyed enemy', capture: 'captured a Watch Pylon' };
export const BADGES: Record<string, string> = { tutorial: 'Field Certified', 'win-easy': 'First Foothold', 'win-normal': 'Line Holder', 'win-hard': 'Ravine Sovereign', swift: 'Swift Collapse: won within 12 minutes', legion: 'Legion: reached 100 supply and won' };

export function PostGame() {
  const game = useGame();
  const p = useStore(game.post);
  const ui = useStore(game.ui);
  const [at, setAt] = useState<number | null>(null);
  if (!p) return null;
  const { summary: s, record } = p;
  const me = s.players[s.human];
  const foe = s.players[1 - s.human];
  const won = s.winner === s.human;
  const exp = (t: number) => (t ? clock(t) : 'Never');
  const rows: [string, string | number, string | number][] = [
    ['Prism Ore mined', me.stats.oreMined.toLocaleString('en-US'), foe.stats.oreMined.toLocaleString('en-US')],
    ['Flux drawn', me.stats.fluxMined.toLocaleString('en-US'), foe.stats.fluxMined.toLocaleString('en-US')],
    ['Units made', me.stats.unitsMade, foe.stats.unitsMade], ['Units lost', me.stats.unitsLost, foe.stats.unitsLost],
    ['Structures built', me.stats.structuresMade, foe.stats.structuresMade], ['Structures lost', me.stats.structuresLost, foe.stats.structuresLost],
    ['Damage dealt', Math.round(me.stats.damage).toLocaleString('en-US'), Math.round(foe.stats.damage).toLocaleString('en-US')],
    ['Peak supply', me.stats.peakSupply, foe.stats.peakSupply], ['First expansion', exp(me.stats.firstExpansion), exp(foe.stats.firstExpansion)],
  ];
  const events = [...me.timeline.map((e) => ({ ...e, me: true })), ...foe.timeline.map((e) => ({ ...e, me: false }))].filter((e) => e.k !== 'razed').sort((a, b) => a.t - b.t);
  return (
    <main className={`screen post ${won ? 'won' : 'lost'}`}>
      <header className="posthead">
        <div><h1>{won ? 'Victory' : 'Defeat'}</h1><p>{faction(me.faction).name} against {faction(foe.faction).name}{p.mode === 'tutorial' ? ' · Tutorial' : ` · ${ui.difficulty[0].toUpperCase()}${ui.difficulty.slice(1)} opponent`} · {clock(s.ticks)}</p></div>
        <div className="actions">
          {ui.tutorialEnd ? <button className="primary" onClick={() => { game.leave('setup'); }}>Play a real match</button> : <button className="primary" onClick={() => game.rematch()}>Rematch</button>}
          {p.replayId && <button onClick={() => void game.watchReplay(p.replayId)}>Watch replay</button>}
          <button onClick={() => game.leave(p.mode === 'tutorial' ? 'menu' : 'setup')}>{p.mode === 'tutorial' ? 'Main menu' : 'Lobby'}</button>
        </div>
      </header>
      {(p.xp > 0 || p.levelUps.length > 0) && <p className="earned">{p.xp > 0 && <span>+{p.xp} {faction(me.faction).short} mastery</span>}{p.levelUps.map((b) => <span key={b} className="badge">{BADGES[b] ?? b}</span>)}</p>}
      <div className="postgrid">
        <section className="panel">
          <table><thead><tr><th scope="col">Result</th><th scope="col" className="me">You</th><th scope="col" className="foe">Enemy</th></tr></thead><tbody>{rows.map(([k, a, b]) => <tr key={k}><th scope="row">{k}</th><td>{a}</td><td>{b}</td></tr>)}</tbody></table>
        </section>
        <section className="panel charts">
          <Chart title="Army value" unit="resource value" me={me.series} foe={foe.series} pick={(q) => q.army} ticks={s.ticks} at={at} setAt={setAt} />
          <Chart title="Resources gathered" unit="ore and flux" me={me.series} foe={foe.series} pick={(q) => q.ore} ticks={s.ticks} at={at} setAt={setAt} />
        </section>
        <section className="panel timeline"><h2>Timeline</h2><ol>{events.map((e, i) => <li key={i} className={`${e.me ? 'me' : 'foe'} ${e.k}`}><time>{clock(e.t)}</time><span>{e.me ? 'You' : 'Enemy'} {VERB[e.k] ?? e.k}{e.k === 'capture' ? '' : ` ${nameOf(e.id)}`}</span></li>)}</ol></section>
      </div>
      {record && !won && <p className="dim">Tip: {me.stats.firstExpansion === 0 ? 'expanding to your natural base roughly doubles income.' : me.stats.peakSupply < 40 ? 'keep every production structure busy; unspent ore wins nothing.' : 'scout their tech, then build the units listed as strong against it.'}</p>}
    </main>
  );
}
