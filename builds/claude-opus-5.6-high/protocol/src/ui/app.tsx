import { useEffect, useRef, useState } from 'react';
import type { Game } from '../client/game';
import { FORMATS, RULES } from '../content/rules';
import { itemName, UTILITY, UTILITY_IDS, WEAPONS, WEAPON_IDS, type WeaponId } from '../content/weapons';
import type { Difficulty, JoinOptions, RosterRow, Team } from '../protocol/types';
import { FINISHES } from '../render/renderer';
import { keyLabel } from '../client/settings';
import { BuyMenu, ItemDetail } from './buy';
import { icon } from './icons';
import { mapImage } from './mapimg';
import { outcome, ResultView } from './result';
import { Seg, SettingsPanel } from './settings';
import { loadHistory, patchSettings, setUi, useUi } from './store';

type G = { game: () => Game };
const PREF = 'last-protocol.play.v1';
const loadPref = (): Pick<JoinOptions, 'format' | 'difficulty' | 'side'> => { try { return { format: 'full', difficulty: 'regular', side: 'attack', ...JSON.parse(localStorage.getItem(PREF) ?? '{}') }; } catch { return { format: 'full', difficulty: 'regular', side: 'attack' }; } };

function MapArt({ size = 300 }: { size?: number }) { const r = useRef<HTMLCanvasElement>(null); useEffect(() => { const c = r.current!, x = c.getContext('2d')!; c.width = c.height = size * 2; x.drawImage(mapImage(), 0, 0, size * 2, size * 2); }, [size]); return <canvas ref={r} className="mapart" style={{ width: size, height: size }} role="img" aria-label="Plan of Aperture Annex" />; }

function Play({ game }: G) {
  const [o, set] = useState(loadPref); const up = (p: Partial<typeof o>) => { const n = { ...o, ...p }; set(n); try { localStorage.setItem(PREF, JSON.stringify(n)); } catch { /* session only */ } }; const u = useUi(), f = FORMATS[o.format];
  return <div className="play"><div><h2>Cipher Breach</h2><p className="lead">Five against five on Aperture Annex. Intruders arm the Cipher at vault A or B; Custodians stop them or disarm it. One life per round.</p>
    <div className="opt"><h3>Length</h3><Seg v={o.format} opts={[['full', 'Full match'], ['short', 'Short match']]} set={(v) => up({ format: v })} /><p>First to {f.roundsToWin}, win by two. Sides swap after round {f.halfAfter}.</p></div>
    <div className="opt"><h3>Opponents</h3><Seg<Difficulty> v={o.difficulty} opts={[['recruit', 'Recruit'], ['regular', 'Regular'], ['veteran', 'Veteran']]} set={(v) => up({ difficulty: v })} /><p>{{ recruit: 'Slow to react and loose with their aim. Start here if this is new.', regular: 'Hold crossfires, trade, and use utility.', veteran: 'Quick, accurate, and quick to rotate.' }[o.difficulty]}</p></div>
    <div className="opt"><h3>First side</h3><Seg<Team | 'random'> v={o.side} opts={[['attack', 'Intrusion'], ['defend', 'Custodian'], ['random', 'Either']]} set={(v) => up({ side: v })} /></div>
    <button className="cta" onClick={() => game().join({ mode: 'match', ...o, name: u.settings.name || 'You', seed: (Math.random() * 1e9) | 0 })}>Start match</button></div><MapArt size={380} /></div>;
}
function Practice({ game }: G) {
  const u = useUi(); return <div className="play"><div><h2>Practice range</h2><p className="lead">The whole annex, no clock. Every weapon is free, utility shows its arc before you throw, and each hit prints its damage, zone and distance.</p><ul className="ticks"><li>Eight targets that come back two seconds after they fall</li><li>Moving targets, unlimited ammo and a reset, all in the pause menu</li><li>Press {keyLabel(u.settings.keys.buy)} for the armory at any time</li></ul><button className="cta" onClick={() => game().join({ mode: 'practice', format: 'full', difficulty: 'regular', side: 'attack', name: u.settings.name || 'You', seed: 7 })}>Enter range</button></div><MapArt size={380} /></div>;
}
function Loadout() {
  const u = useUi(); const [w, setW] = useState<WeaponId>('aster'); const f = FINISHES.find((q) => q.id === u.settings.finish) ?? FINISHES[0];
  return <div className="load"><div className="wl">{WEAPON_IDS.filter((x) => x !== 'tool').map((x) => <button key={x} className={x === w ? 'on' : ''} onClick={() => setW(x)}><img src={icon(x)} alt="" /><span>{WEAPONS[x].name}</span><em>${WEAPONS[x].price}</em></button>)}</div>
    <div className="wd"><h2>{WEAPONS[w].name}</h2><img className="hero" src={icon(w, f.id)} alt={`${WEAPONS[w].name} in ${f.name} finish`} /><div className="fins" role="radiogroup" aria-label="Finish">{FINISHES.map((q) => <button key={q.id} role="radio" aria-checked={f.id === q.id} className={f.id === q.id ? 'on' : ''} onClick={() => patchSettings({ finish: q.id })}><i style={{ background: `rgb(${q.tint.map((v) => Math.round(Math.min(1, v * 0.62) * 255)).join()})` }} />{q.name}</button>)}</div><p className="note">Finishes are free, cosmetic, and apply to every weapon you carry.</p><div className="wst"><ItemDetail id={w} /></div></div></div>;
}
function History() {
  const h = loadHistory(); const [i, setI] = useState(0); if (!h.length) return <div className="empty"><h2>No matches yet</h2><p>Finished matches are kept on this device with their round timeline, economy and player stats.</p></div>; const r = h[Math.min(i, h.length - 1)];
  return <div className="hist"><div className="hl">{h.map((q, k) => <button key={q.id} className={k === i ? 'on' : ''} onClick={() => setI(k)}><b className={q.winnerSquad === q.you ? 'good' : 'bad'}>{outcome(q)}</b><span>{q.score[q.you]} – {q.score[1 - q.you]}</span><small>{new Date(q.endedAt).toLocaleDateString()} · {q.difficulty}</small></button>)}</div><ResultView key={r.id} r={r} /></div>;
}
const LEARN: { t: string; b: () => React.ReactNode }[] = [
  { t: 'The round', b: () => <><p>Each round starts with {RULES.buyTime} seconds to buy, then {RULES.roundTime} seconds to play. You have one life. Dead players watch their own team.</p><ul className="ticks"><li>Intrusion wins by eliminating everyone or letting the armed Cipher detonate after {RULES.armedTime} seconds.</li><li>Custodians win by elimination, by disarming, or by the clock while the Cipher is not armed.</li><li>Arming takes {RULES.armTime} seconds. Disarming takes {RULES.disarmTime}, or {RULES.disarmTimeKit} with a kit. Both restart if you let go.</li></ul></> },
  { t: 'Shooting', b: () => <><p>Bullets go where the crosshair points, inside a cone that depends on how you move. Stop before you shoot: a strafe takes under a fifth of a second to cancel by tapping the opposite key.</p><ul className="ticks"><li>Hold the trigger and the view climbs in the same pattern every time. Pull against it.</li><li>Tap or burst past 25 meters.</li><li>Crates, thin panels and glass let some rounds through. Concrete does not.</li></ul></> },
  { t: 'Sound', b: () => <><p>Running, landing, reloading and arming can all be heard. Walking and crouching are nearly silent.</p><ul className="ticks"><li>Metal grating on the gantry rings louder than concrete.</li><li>An armed Cipher beeps faster as it runs out.</li></ul></> },
  { t: 'Money', b: () => <><p>A win pays $3,000. A loss pays $1,900, rising to $3,100 on a losing streak. Intruders who run out of time without arming get half.</p><ul className="ticks"><li>If the team cannot afford rifles, save together instead of buying alone.</li><li>Weapons you survive with stay with you. Pick up better ones from the floor.</li></ul></> },
  { t: 'Utility', b: () => <div className="ul">{UTILITY_IDS.map((q) => <div key={q}><img src={icon(q)} alt="" /><b>{UTILITY[q].name}</b><span>{UTILITY[q].blurb}</span></div>)}<p>Left click throws far. Right click lobs underhand.</p></div> },
  { t: 'The annex', b: () => <div className="lm"><MapArt size={360} /><div><p><b>Vault A</b> sits between the turbines, with the gantry above it. <b>Vault B</b> is in the hydroponics hall behind the glass corridor.</p><p>Mid runs from the yard up the ramp to the calibration core. Owning it opens the relay to A, the lab to B, and the deck above.</p></div></div> },
];
function Learn() { const [i, setI] = useState(0); const u = useUi(), K = u.settings.keys; return <div className="learn"><nav className="tabs">{LEARN.map((l, k) => <button key={l.t} className={k === i ? 'on' : ''} onClick={() => setI(k)}>{l.t}</button>)}<button className={i === LEARN.length ? 'on' : ''} onClick={() => setI(LEARN.length)}>Controls</button></nav><div className="lb">{i < LEARN.length ? <><h2>{LEARN[i].t}</h2>{LEARN[i].b()}</> : <><h2>Controls</h2><div className="ctl">{([[`${keyLabel(K.fwd)} ${keyLabel(K.left)} ${keyLabel(K.back)} ${keyLabel(K.right)}`, 'Move'], ['Left mouse', 'Fire, throw far'], ['Right mouse', 'Scope, lob'], [keyLabel(K.walk), 'Walk silently'], [keyLabel(K.crouch), 'Crouch'], [keyLabel(K.jump), 'Jump'], [keyLabel(K.reload), 'Reload'], [keyLabel(K.use), 'Arm, disarm, pick up'], ['1 2 3', 'Primary, sidearm, tool'], ['4 – 7', 'Utility'], [keyLabel(K.quick), 'Previous weapon'], [keyLabel(K.drop), 'Drop weapon'], [keyLabel(K.buy), 'Buy menu'], [keyLabel(K.score), 'Scoreboard'], [keyLabel(K.map), 'Tactical map; click to ping'], [keyLabel(K.ping) + ' or middle mouse', 'Ping what you aim at'], [keyLabel(K.radio), 'Radio orders to your bots'], [keyLabel(K.inspect), 'Inspect weapon'], ['Esc', 'Pause']] as const).map(([a, b]) => <div key={b}><kbd>{a}</kbd><span>{b}</span></div>)}</div></>}</div></div>; }
const Credits = () => <div className="learn"><div className="lb"><h2>Credits</h2><p>Last Protocol was designed, written, modelled, lit and scored in code for this project. The weapons, characters, map, textures and sounds are all generated by its own source; nothing is sampled from another game.</p><h3>Open-source software</h3><ul className="ticks"><li>Babylon.js, Apache 2.0</li><li>React, MIT</li><li>Saira and Saira Condensed by Omnibus-Type, SIL Open Font License 1.1</li></ul><p>Everything runs on this device. There are no accounts, trackers or purchases.</p></div></div>;

const NAV = [['play', 'Play'], ['practice', 'Practice'], ['loadout', 'Loadout'], ['history', 'Match history'], ['learn', 'Learn'], ['settings', 'Settings'], ['credits', 'Credits']] as const;
function Menu({ game }: G) {
  const [tab, setTab] = useState<(typeof NAV)[number][0] | ''>(''); const snd = (n: string) => { try { game().audio.play(n, 0.5, 1, 'ui'); } catch { /* audio not started */ } };
  useEffect(() => { const k = (e: KeyboardEvent) => { if (e.code === 'Escape') setTab(''); }; addEventListener('keydown', k); return () => removeEventListener('keydown', k); }, []);
  return <div className={'menu' + (tab ? ' open' : '')}><div className="mnav"><h1><span>Last</span> Protocol</h1><nav>{NAV.map(([id, n]) => <button key={id} className={tab === id ? 'on' : ''} onMouseEnter={() => snd('hover')} onClick={() => { snd('click'); setTab(tab === id ? '' : id); }}>{n}</button>)}</nav><footer>Aperture Annex · offline with bots</footer></div>
    {tab && <main className="panel" key={tab}>{tab === 'play' ? <Play game={game} /> : tab === 'practice' ? <Practice game={game} /> : tab === 'loadout' ? <Loadout /> : tab === 'history' ? <History /> : tab === 'learn' ? <Learn /> : tab === 'settings' ? <><h2>Settings</h2><SettingsPanel /></> : <Credits />}</main>}</div>;
}

function Scoreboard() {
  const u = useUi(), rd = u.round; if (!rd) return null; const foe: Team = u.team === 'attack' ? 'defend' : 'attack'; const T = ({ t }: { t: Team }) => { const mine = t === u.team; return <table className={mine ? 'you' : 'them'}><thead><tr><th>{t === 'attack' ? 'Intrusion' : 'Custodian'}<b className="ts">{rd.score[t]}</b></th><th className="l">{mine ? 'Loadout' : ''}</th><th>Credits</th><th>K</th><th>D</th><th>A</th><th>Dmg</th></tr></thead><tbody>{u.roster.filter((r: RosterRow) => r.team === t).sort((a, b) => b.k - a.k || b.dmg - a.dmg).map((r) => <tr key={r.id} className={`${r.alive ? '' : 'dead'} ${r.id === u.myId ? 'self' : ''}`}><td>{r.name}{r.bot && <small>bot</small>}</td>{mine ? <td className="l">{r.prim ? itemName(r.prim) : r.side ? itemName(r.side) : ''}{r.spike ? ' · Cipher' : ''}{r.kit ? ' · Kit' : ''}</td> : <td className="l" />}<td>{mine ? '$' + r.money.toLocaleString('en-US') : '–'}</td><td>{r.k}</td><td>{r.d}</td><td>{r.a}</td><td>{r.dmg}</td></tr>)}</tbody></table>; };
  return <div className="score"><header><b>{u.practice ? 'Practice range' : 'Cipher Breach'}</b><span>Aperture Annex · {FORMATS[rd.format].name} · Round {rd.round}</span></header><T t={u.team} />{!u.practice && <T t={foe} />}</div>;
}
function Pause({ game }: G) {
  const u = useUi(); const [pr, setPr] = useState({ bots: true, infinite: true, moving: false }); const [sure, setSure] = useState(false); const tg = (k: 'bots' | 'infinite' | 'moving') => { const on = !pr[k]; setPr({ ...pr, [k]: on }); game().request({ t: 'practice', what: k, on }); };
  useEffect(() => { const k = (e: KeyboardEvent) => { if (e.code === 'Escape' && u.pauseTab) setUi({ pauseTab: '' }); }; addEventListener('keydown', k); return () => removeEventListener('keydown', k); }, [u.pauseTab]);
  return <div className="pause"><div className="pbox"><h2>Paused</h2><button className="cta" onClick={() => game().pause(false)}>Resume</button><button onClick={() => setUi({ pauseTab: u.pauseTab === 's' ? '' : 's' })} className={u.pauseTab === 's' ? 'on' : ''}>Settings</button><button onClick={() => setUi({ pauseTab: u.pauseTab === 'l' ? '' : 'l' })} className={u.pauseTab === 'l' ? 'on' : ''}>How to play</button>
    {u.practice && <div className="ptools"><h3>Range</h3>{([['bots', 'Targets'], ['moving', 'Moving targets'], ['infinite', 'Unlimited ammo']] as const).map(([k, n]) => <label className="row" key={k}><span>{n}</span><button role="switch" aria-checked={pr[k]} className={'tog' + (pr[k] ? ' on' : '')} onClick={() => tg(k)}><i /></button></label>)}<button onClick={() => { game().request({ t: 'practice', what: 'reset' }); game().pause(false); }}>Reset range</button></div>}
    {sure ? <div className="sure"><span>{u.practice ? 'Leave the range?' : 'Leave? This match will not be saved.'}</span><button onClick={() => { game().leave(); setUi({ screen: 'menu', overlay: '' }); game().audio.pads(true); }}>Leave</button><button onClick={() => setSure(false)}>Stay</button></div> : <button onClick={() => setSure(true)}>Leave {u.practice ? 'range' : 'match'}</button>}</div>{u.pauseTab && <div className="panel in">{u.pauseTab === 's' ? <><h2>Settings</h2><SettingsPanel /></> : <Learn />}</div>}</div>;
}
function End({ game }: G) { const u = useUi(), r = u.result!; const home = () => { game().leave(); setUi({ screen: 'menu', result: null }); }; return <div className={'end ' + (r.winnerSquad === r.you ? 'w' : 'l')}><header><h1>{outcome(r)}</h1><div className="es"><b>{r.score[r.you]}</b><i>–</i><b>{r.score[1 - r.you]}</b></div><p>Aperture Annex · {FORMATS[r.format as 'full']?.name} · {Math.round(r.seconds / 60)} min</p><div className="ea"><button className="cta" onClick={() => { const o = loadPref(); home(); game().join({ mode: 'match', ...o, name: u.settings.name || 'You', seed: (Math.random() * 1e9) | 0 }); }}>Play again</button><button onClick={home}>Main menu</button></div></header><ResultView r={r} /></div>; }

export function App({ game }: G) {
  const u = useUi();
  if (u.screen === 'error') return <div className="errs"><h1>Last Protocol stopped</h1><p>{u.error}</p><button className="cta" onClick={() => location.reload()}>Reload</button></div>;
  if (u.screen === 'loading') return <div className="boot"><h1><span>Last</span> Protocol</h1><div className="lbar"><i style={{ transform: `scaleX(${u.loadP})` }} /></div><p>{u.loadLabel}</p></div>;
  if (u.screen === 'menu') return <Menu game={game} />;
  return <>{u.result ? <End game={game} /> : <>{u.overlay === 'buy' && <BuyMenu game={game} />}{u.overlay === 'pause' && <Pause game={game} />}{u.score && u.overlay !== 'pause' && <Scoreboard />}</>}</>;
}
void UTILITY;
