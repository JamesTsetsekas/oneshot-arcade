import type { CSSProperties, RefObject } from 'react';
import { TIERS } from './fares.ts';
import { BOUNDS, SHORTCUTS, X_ROADS, Z_ROADS, districtAt, distance } from './world.ts';
import { multiplier, rank } from './score.ts';
import type { Shift } from './sim.ts';

const nf = new Intl.NumberFormat('en-US');
export const fmt = (n: number) => nf.format(n);
const angle = (x: number, z: number) => Math.atan2(x, z) * 180 / Math.PI;
export const clock = (n: number) => {
  const seconds = Math.ceil(Math.max(0, n));
  return Math.floor(seconds / 60).toString().padStart(2, '0') + ':' + (seconds % 60).toString().padStart(2, '0');
};
const Bolt = ({ size = 20 }: { size?: number }) => <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M13.8 1 3 14h7.3L8.9 23 21 9.2h-8.2z"/></svg>;
const Arrow = ({ rotation = 0 }: { rotation?: number }) => <svg className="nav-arrow" viewBox="0 0 48 48" style={{ transform: 'rotate(' + rotation + 'deg)' }} aria-hidden="true"><path fill="currentColor" d="M24 1 44 37l-20-8L4 37z"/><path fill="#132a31" opacity=".45" d="M24 1v28l20 8z"/><path fill="currentColor" opacity=".46" d="m16 37 8-4 8 4-8 6z"/></svg>;
export const Mark = ({ label = 'FARESTORM' }: { label?: string }) => <span className="brand"><span className="brand-bolt"><Bolt size={17}/></span>{label}</span>;

export function Hud({ shift, projected, largeMap, camera, onPause, onMap }: {
  shift: Shift; projected: RefObject<HTMLDivElement | null>; largeMap: boolean; camera: number; onPause: () => void; onMap: () => void;
}) {
  const goal = shift.goal;
  const to = shift.route[0] ?? goal;
  const bearing = angle(to.x - shift.taxi.x, to.z - shift.taxi.z) - shift.taxi.heading * 180 / Math.PI;
  const meters = Math.round(distance(shift.taxi, goal));
  const speed = Math.round(shift.taxi.speed * 3.6);
  const notice = shift.notice && shift.notice.until > shift.elapsed ? shift.notice : null;
  const shiftUrgent = shift.clock < 11;
  const color = shift.fare ? '#8cf1df' : TIERS['tier' in goal ? goal.tier : 0].color;
  const holding = shift.fare ? shift.deliveryRange : meters < 6;
  const hint = shift.boarding ? 'BOARDING' : holding ? 'BRAKE TO A STOP' : shift.fare ? 'FOLLOW THE TEAL RING' : 'STOP INSIDE A FARE RING';
  return <section className={'hud ' + (shift.pulse.active ? 'boosting' : '')} aria-label="Driving instruments">
    <div className="hud-top">
      <div className="score-area"><Mark/><div className="score-block"><span>SHIFT SCORE</span><strong>{fmt(shift.total)}</strong><small>{shift.deliveries.toString().padStart(2, '0')} {shift.deliveries === 1 ? 'FARE' : 'FARES'}</small></div></div>
      <div className="clock-area">
        <div className={'clock ' + (shiftUrgent ? 'urgent' : '')}><span>SHIFT CLOCK</span><strong data-clock>{clock(shift.grace > 0 && !shift.clock ? shift.grace : shift.clock)}</strong><div className="clock-gauge"><i style={{ width: Math.min(100, shift.clock / .60) + '%' }}/></div></div>
        {shift.fare && <div className="patience"><div><span>{shift.fare.guest.name.toUpperCase()} / PATIENCE</span><b>{Math.max(0, Math.ceil(shift.patience))}s</b></div><div className="patience-line"><i style={{ width: Math.max(0, shift.patience) / shift.fare.target.par * 100 + '%' }}/></div></div>}
      </div>
      <div className="nav-area"><button className="pause-icon" onClick={onPause} aria-label="Pause shift">Ⅱ</button><div className="nav-card" style={{ '--route': color } as CSSProperties}><div className="nav-compass"><Arrow rotation={bearing}/></div><div><span>{shift.fare ? 'DROP OFF' : 'NEAREST FARE'}</span><strong>{shift.fare ? shift.fare.target.name : 'Find a rider'}</strong><small><b data-distance>{meters}</b> M <b>·</b> {shift.fare ? shift.fare.target.district : 'FARE RADAR'}</small></div></div></div>
    </div>
    <div className="chain-area"><span>PULSE</span><div><strong>{multiplier(shift.pulse.chain)}<small>×</small></strong><i style={{ '--pulse': Math.min(100, shift.pulse.window / 3.5 * 100) + '%' } as CSSProperties}/></div>{shift.pulse.chain > 0 && <em>{shift.pulse.chain} CHAIN</em>}</div>
    <div className="world-labels" ref={projected}>
      {shift.fare ? <div className="world-label target" data-x={shift.fare.target.x} data-z={shift.fare.target.z} data-height="2.9" data-primary="1"><div><b>⌖</b> {shift.fare.target.name}</div><span>{holding ? 'STOP TO DELIVER' : meters + ' M'}</span></div> :
        shift.offers.map(f => <div key={f.id} className={'world-label ' + (goal === f ? 'primary-label' : 'minor-label')} data-x={f.x} data-z={f.z} data-height={goal === f ? 3.2 : 2.55} data-primary={goal === f ? 1 : 0} style={{ '--route': TIERS[f.tier].color } as CSSProperties}><div><b>{TIERS[f.tier].icon}</b>{goal === f ? ' ' + TIERS[f.tier].name + ' fare' : ''}</div>{goal === f && <span>{meters} M</span>}</div>)}
    </div>
    {notice && <div key={notice.sequence} className={'notice ' + notice.kind} role="status">
      <span>{notice.kind === 'fare' ? 'FARE COMPLETE' : notice.kind === 'radio' ? 'PASSENGER RADIO' : notice.kind === 'style' ? 'PULSE EVENT' : 'DISPATCH'}</span><strong>{notice.title}</strong><p>{notice.detail}</p>
      {notice.kind === 'fare' && shift.lastFare && <small>FARE {fmt(shift.lastFare.base)} <b>·</b> PACE {fmt(shift.lastFare.pace)} <b>·</b> TIPS {fmt(shift.lastFare.tips)} <b>·</b> STOP {fmt(shift.lastFare.accuracy)}</small>}
    </div>}
    <div className="hud-bottom">
      <Map shift={shift} large={largeMap} onMap={onMap}/>
      <div className="mission"><span><i/>{hint}</span><small>{shift.fare ? 'SPACE handbrake' : 'W A S D drive  /  SPACE handbrake'}</small></div>
      <div className="dash"><div className="speed"><strong data-speed>{String(speed).padStart(2, '0')}</strong><div><b>KM/H</b><small>{camera === 2 ? 'BUMPER' : camera === 1 ? 'FAR CHASE' : 'GALEPORT'}</small></div></div>
        <div className="boost"><div><span><Bolt size={15}/> TAILWIND</span><kbd>SHIFT</kbd></div><div className="boost-track"><i style={{ width: shift.pulse.charge * 100 + '%' }}/></div><small>{shift.pulse.active ? 'BOOST ACTIVE' : shift.pulse.charge >= .29 ? 'READY TO BURST' : 'BUILD PULSE TO CHARGE'}</small></div>
      </div>
    </div>
  </section>;
}

function Map({ shift, large, onMap }: { shift: Shift; large: boolean; onMap: () => void }) {
  const y = (z: number) => BOUNDS.north - z;
  const goal = shift.goal;
  const points = [shift.taxi, ...shift.route].map(p => p.x + ',' + y(p.z)).join(' ');
  return <div className={'map ' + (large ? 'expanded' : '')}>
    <div className="map-caption"><span>{districtAt(shift.taxi)}</span><button onClick={onMap} aria-label={large ? 'Collapse map' : 'Expand map'}><kbd>M</kbd></button></div>
    <svg viewBox="-167 -8 325 339" role="img" aria-label="Galeport route map">
      <rect x="-167" y="-8" width="325" height="339" fill="#214a58"/>
      <rect x="-143" y="0" width="287" height="323" fill="#22353c"/>
      <path d="M-143 0v323" stroke="#82baa9" strokeWidth="3" opacity=".62"/>
      {X_ROADS.map(x => <path key={x} d={'M' + x + ' 6V319'} stroke="#58716f" strokeWidth="9"/>)}
      {Z_ROADS.map(z => <path key={z} d={'M-139 ' + y(z) + 'H142'} stroke="#58716f" strokeWidth="9"/>)}
      {SHORTCUTS.map(c => <path key={c.name} d={'M' + c.a.x + ' ' + y(c.a.z) + 'H' + c.b.x} stroke="#9e9b6d" strokeWidth="3" strokeDasharray="5 4"/>)}
      <polyline points={points} fill="none" stroke={shift.fare ? '#96f6e4' : '#f0fa94'} strokeWidth="4.5" opacity=".85" strokeLinejoin="round"/>
      {!shift.fare && shift.offers.map(f => <circle key={f.id} cx={f.x} cy={y(f.z)} r="5.4" fill={TIERS[f.tier].color}/>)}
      <circle cx={goal.x} cy={y(goal.z)} r="8" fill="none" stroke={shift.fare ? '#96f6e4' : '#f0fa94'} strokeWidth="2.4"/>
      <path transform={'translate(' + shift.taxi.x + ' ' + y(shift.taxi.z) + ') rotate(' + shift.taxi.heading * 180 / Math.PI + ')'} d="m0-11 8 17-8-3-8 3z" fill="#fff7d1" stroke="#24363b" strokeWidth="2"/>
      <text x="-137" y="21" fill="#ccddd0" fontSize="13" fontFamily="sans-serif">N ↑</text>
    </svg>
  </div>;
}

export function Results({ shift, best, record, driver, onRetry, onGarage }: { shift: Shift; best: number; record: boolean; driver: string; onRetry: () => void; onGarage: () => void }) {
  return <div className="modal-shade"><section className="results" aria-label="Shift results">
    <header><Mark label="GALEPORT DISPATCH"/><span>ARCADE SHIFT <b> / </b> {driver.toUpperCase()}</span></header>
    <div className="result-title"><div><span>{record ? 'NEW LOCAL RECORD' : 'SHIFT COMPLETE'}</span><h1>Clocked out<span>.</span></h1><p><strong>{fmt(shift.total)}</strong> PTS <i/> BEST {fmt(best)}</p></div><div className="rank"><span>GRADE</span><strong>{rank(shift.total)}</strong></div></div>
    <div className="result-metrics">
      <div><span>FARES</span><strong>{shift.deliveries}</strong></div><div><span>STYLE TIPS</span><strong>{fmt(shift.tips)}</strong></div><div><span>EXTRA TIME</span><strong>+{shift.added}s</strong></div><div><span>BEST CHAIN</span><strong>{shift.pulse.best}</strong></div>
      <div><span>SHORTCUTS</span><strong>{shift.discoveries.size}</strong></div><div><span>IMPACTS</span><strong>{shift.collisions}</strong></div><div><span>ROUTE EFFICIENCY</span><strong>{shift.deliveries ? shift.efficiency + '%' : '—'}</strong></div><div><span>DISTANCE</span><strong>{(shift.driven / 1000).toFixed(2)} km</strong></div>
    </div>
    <footer><button className="primary" onClick={onRetry}>Run it back <span>↗</span></button><button className="plain" onClick={onGarage}>Return to garage</button></footer>
  </section></div>;
}