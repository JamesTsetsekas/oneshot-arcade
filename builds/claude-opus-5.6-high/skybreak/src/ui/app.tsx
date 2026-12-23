import { useEffect, useReducer, useRef, useState, type ReactNode } from 'react';
import { STEPS, type Game } from '../client/game';
import { ACTIONS, bindName, changed, defaultBinds, defaultSettings, keyName, levelOf, profile, saveProfile, settings, type ActionName, type Settings } from '../client/settings';
import { DYES, OUTFITS, SAILS } from '../render/actors';
import type { RGB } from '../render/meshkit';
import { ITEMS } from '../shared/content/items';
import { RARITIES, R_MASTER, R_PROTO } from '../shared/content/rarity';
import { AMMO_CAPS, AMMO_NAMES, weaponStats } from '../shared/content/weapons';
import { circleAt } from '../client/field';
import { ordinal, stackName, statRows } from './hud';
import { iconOf, rarityColor, rarityMark } from './icons';
import { setUi, ui, useUi, type UiState } from './store';

const useTick = (): (() => void) => useReducer((x: number) => x + 1, 0)[1];
const css = (c: RGB): string => `rgb(${c.map((v) => Math.min(255, Math.round(v * 255))).join(',')})`;
const Mark = ({ r }: { r: number }): ReactNode => <span dangerouslySetInnerHTML={{ __html: rarityMark(r) }} />;
const time = (s: number): string => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
const Btn = ({ game, onClick, className = '', children, ...o }: { game: Game | null; onClick(): void; className?: string; children: ReactNode; disabled?: boolean; 'aria-pressed'?: boolean }): ReactNode => <button type="button" className={`btn ${className}`} onClick={() => { game?.audio.start(); game?.audio.ui('click'); onClick(); }} {...o}>{children}</button>;

export function App({ game }: { game: Game | null }): ReactNode {
  const s = useUi();
  if (s.screen === 'error') return <div className="screen error" role="alert"><div className="sheet"><h1>{s.error?.title}</h1><p>{s.error?.body}</p>{s.error?.reload && <button type="button" className="btn primary" onClick={() => location.reload()}>Reload</button>}</div></div>;
  if (s.screen === 'loading') return <div className="screen loading"><Wordmark /><div className="load" role="progressbar" aria-valuenow={Math.round(s.load.f * 100)} aria-valuemin={0} aria-valuemax={100}><i style={{ width: `${s.load.f * 100}%` }} /></div><p>{s.load.label}</p></div>;
  if (!game) return null;
  return s.screen === 'menu' ? <Menu game={game} s={s} /> : <InMatch game={game} s={s} />;
}
const Wordmark = (): ReactNode => <div className="wordmark"><svg viewBox="0 0 64 48" aria-hidden="true"><path d="M2 32C12 10 32 1 60 4 45 11 38 19 34 32 26 26 14 26 2 32z" fill="#e8794f" /><path d="M9 39c10-7 20-8 28-3l-4 11C26 40 18 37 9 39z" fill="#58d6c8" /></svg><h1>Skybreak</h1></div>;

const DIFF = { relaxed: ['Relaxed', 'Slower reactions, looser aim'], standard: ['Standard', 'Rivals who play to win'], fierce: ['Fierce', 'Quick, accurate, well positioned'] } as const;
const PACE = { standard: ['Full match', 'About 6 to 13 minutes'], swift: ['Swift', 'Field moves twice as fast, about 6 minutes'] } as const;

function Menu({ game, s }: { game: Game; s: UiState }): ReactNode {
  const tick = useTick(), lv = levelOf(profile.xp); useEffect(() => { const f = (e: KeyboardEvent): void => { if (e.key === 'Escape') setUi({ tab: 'play' }); }; addEventListener('keydown', f); return () => removeEventListener('keydown', f); }, []);
  const tabs = [['play', 'Play'], ['appearance', 'Appearance'], ['career', 'Career'], ['settings', 'Settings'], ['credits', 'Credits']] as const;
  return <div className={`screen menu tab-${s.tab}`}>
    <header><Wordmark /><nav aria-label="Main">{tabs.map(([k, l]) => <button type="button" key={k} aria-current={s.tab === k ? 'page' : undefined} onMouseEnter={() => game.audio.ui('hover')} onClick={() => { game.audio.start(); game.audio.ui('click'); setUi({ tab: k }); }}>{l}</button>)}</nav><div className="who"><b>{profile.name}</b><span>Level {lv.level}</span></div></header>
    {s.notice && <div className="notice" role="alert">{s.notice}<button type="button" onClick={() => setUi({ notice: null })}>Dismiss</button></div>}
    {s.tab === 'play' && <main className="play">
      <h2>One island.<br />One left standing.</h2>
      <p className="lede">Drop onto the Highwake with 23 rivals, scavenge what you can, and stay inside the Calmfield.</p>
      <div className="go"><Btn game={game} className="primary big" onClick={() => game.play('solo')}>Quick Drop</Btn><Btn game={game} className="big" onClick={() => game.play('practice')}>Practice Range</Btn></div>
      {!profile.played && <p className="hint">New here? The Practice Range has every weapon, a movement course and moving targets.</p>}
      <Choice label="Rivals" opts={DIFF} value={profile.difficulty} on={(v) => { profile.difficulty = v; saveProfile(); tick(); }} game={game} />
      <Choice label="Pace" opts={PACE} value={profile.pace} on={(v) => { profile.pace = v; saveProfile(); tick(); }} game={game} />
      <p className="foot">Solo, 24 seats. Every rival is a bot running on this computer, so nothing leaves it.</p>
    </main>}
    {s.tab === 'appearance' && <Appearance game={game} tick={tick} />}
    {s.tab === 'career' && <Career />}
    {s.tab === 'settings' && <main className="sheet wide"><SettingsPanel game={game} /></main>}
    {s.tab === 'credits' && <main className="sheet credits"><h2>Credits</h2><p>Skybreak is an original game. Its island, characters, weapons, effects, sounds and music are generated by code in this project. No recorded audio, scanned art or third-party models are used.</p><dl><dt>Rendering</dt><dd>Babylon.js, Apache License 2.0</dd><dt>Interface</dt><dd>React, MIT License</dd><dt>Typefaces</dt><dd>Barlow and Barlow Condensed by Jeremy Tribby, SIL Open Font License 1.1</dd></dl><p>Your profile, settings and match history are stored only in this browser.</p></main>}
  </div>;
}

function Choice<K extends string>({ label, opts, value, on, game }: { label: string; opts: Record<K, readonly [string, string]>; value: K; on(v: K): void; game: Game }): ReactNode {
  return <fieldset className="choice"><legend>{label}</legend><div>{(Object.keys(opts) as K[]).map((k) => <Btn game={game} key={k} aria-pressed={k === value} onClick={() => on(k)}>{opts[k][0]}</Btn>)}</div><p>{opts[value][1]}</p></fieldset>;
}

function Appearance({ game, tick }: { game: Game; tick(): void }): ReactNode {
  const set = (p: Partial<typeof profile>): void => { Object.assign(profile, p); saveProfile(); tick(); }, lv = levelOf(profile.xp).level;
  return <main className="sheet side"><h2>Appearance</h2>
    <label className="field">Name<input value={profile.name} maxLength={16} onChange={(e) => set({ name: e.target.value.replace(/[^\p{L}\p{N} _-]/gu, '') })} onBlur={() => { if (!profile.name.trim()) set({ name: 'Wayfarer' }); }} /></label>
    <h3>Outfit</h3><div className="opts">{OUTFITS.map((o, i) => <Btn game={game} key={o} aria-pressed={profile.outfit === i} onClick={() => set({ outfit: i })}>{o}</Btn>)}</div>
    <h3>Dye</h3><div className="swatches">{DYES.map((d, i) => <button type="button" key={d.name} title={d.name} aria-label={d.name} aria-pressed={profile.dye === i} onClick={() => { game.audio.ui('click'); set({ dye: i }); }} style={{ background: `linear-gradient(135deg, ${css(d.a)} 0 50%, ${css(d.b)} 50% 78%, ${css(d.c)} 78%)` }} />)}</div>
    <h3>Wing-sail</h3><div className="opts sails">{SAILS.map((o, i) => <Btn game={game} key={o.name} aria-pressed={profile.sail === i} disabled={lv < o.level} onClick={() => set({ sail: i })}><i style={{ background: `linear-gradient(90deg, ${css(o.a)} 60%, ${css(o.b)} 60%)` }} />{o.name}{lv < o.level && <small>Level {o.level}</small>}</Btn>)}</div>
    <p className="foot">Appearance never changes hitboxes, speed or stats.</p></main>;
}

function Career(): ReactNode {
  const t = profile.totals, lv = levelOf(profile.xp), acc = t.shots ? Math.round((t.hits / t.shots) * 100) : 0;
  return <main className="sheet wide career"><h2>Career</h2><div className="lvl"><b>Level {lv.level}</b><div className="load"><i style={{ width: `${(lv.into / lv.need) * 100}%` }} /></div><span>{lv.into} of {lv.need} XP</span></div>
    <dl className="stats">{([['Matches', t.matches], ['Wins', t.wins], ['Top five', t.top5], ['Eliminations', t.kills], ['Damage', t.damage.toLocaleString()], ['Accuracy', `${acc}%`], ['Travelled', `${(t.distance / 1000).toFixed(1)} km`], ['Time in field', time(t.time)]] as const).map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}</dl>
    <h3>Recent matches</h3>{profile.history.length === 0 ? <p>Finish a Quick Drop and it will be listed here.</p> : <table><thead><tr><th>Place</th><th>Eliminations</th><th>Damage</th><th>Survived</th><th>Pace</th><th>XP</th></tr></thead><tbody>{profile.history.slice(0, 10).map((h, i) => <tr key={i}><td>{h.place === 1 ? 'Won' : ordinal(h.place)}</td><td>{h.kills}</td><td>{h.damage}</td><td>{time(h.survival)}</td><td>{h.mode === 'swift' ? 'Swift' : 'Full'}</td><td>+{h.xp}</td></tr>)}</tbody></table>}
    <p className="foot">Levels unlock wing-sail patterns only. Range course: {profile.practice.length} of {STEPS.length} steps.</p></main>;
}

// ------------------------------------------------------------ in match

function InMatch({ game, s }: { game: Game; s: UiState }): ReactNode {
  const o = s.overlay;
  return <>
    {s.needClick && !o && <button type="button" className="screen capture" onClick={() => { setUi({ needClick: false }); game.input.capture(); }}><span>Click to take control</span></button>}
    {o === 'pause' && <Pause game={game} s={s} />}
    {o === 'settings' && <div className="screen dim"><div className="sheet wide"><SettingsPanel game={game} /><div className="actions"><Btn game={game} className="primary" onClick={() => game.open('pause')}>Done</Btn></div></div></div>}
    {o === 'inventory' && <Inventory game={game} />}
    {o === 'map' && <FullMap game={game} />}
    {o === 'results' && s.result && <Results game={game} s={s} />}
  </>;
}

function Pause({ game, s }: { game: Game; s: UiState }): ReactNode {
  const solo = s.mode === 'solo', dead = !!s.result;
  return <div className="screen dim pause"><div className="sheet"><h2>{game.canPause ? 'Paused' : 'Menu'}</h2>{!game.canPause && <p>The match keeps running on the server.</p>}
    <div className="stack"><Btn game={game} className="primary" onClick={() => game.open(null)}>Resume</Btn>{dead && <Btn game={game} onClick={() => game.open('results')}>Results</Btn>}<Btn game={game} onClick={() => game.open('settings')}>Settings</Btn>{!solo && <Btn game={game} onClick={() => { game.net?.act({ a: 'reset' }); game.open(null); }}>Return to the start of the range</Btn>}{!solo && <Btn game={game} onClick={() => game.play('solo')}>Leave for a Quick Drop</Btn>}<Btn game={game} className="danger" onClick={() => game.toMenu()}>{solo ? (dead ? 'Leave to menu' : 'Abandon match') : 'Leave the range'}</Btn></div></div>
    <div className="sheet keys"><h3>Controls</h3><dl>{(['forward', 'sprint', 'crouch', 'jump', 'fire', 'ads', 'reload', 'interact', 'throwable', 'melee', 'shoulder', 'sail', 'freelook', 'inventory', 'map', 'marker'] as ActionName[]).map((a) => <div key={a}><dt>{a === 'forward' ? 'Move' : ACTIONS[a][0]}</dt><dd><kbd>{a === 'forward' ? [bindName('forward'), bindName('left'), bindName('back'), bindName('right')].join(' ') : bindName(a)}</kbd></dd></div>)}</dl></div></div>;
}

function Inventory({ game }: { game: Game }): ReactNode {
  const tick = useTick(), [pick, setPick] = useState<number | null>(null), [drag, setDrag] = useState<number | null>(null); useEffect(() => { const i = setInterval(tick, 120); return () => clearInterval(i); }, [tick]);
  const n = game.net!, s = n.sim; if (!s) return null; const cur = pick ?? game.slot, it = s.slots[cur] ?? null, guns = s.slots.filter((k) => k?.k === 0).length;
  const move = (a: number, b: number): void => { if (a !== b) { n.act({ a: 'move', from: a, to: b }); game.audio.ui('slot'); } setPick(b); };
  return <div className="screen dim inv" onMouseDown={(e) => { if (e.target === e.currentTarget) game.open(null); }}><div className="sheet wide">
    <h2>Inventory</h2>
    <div className="islots">{s.slots.map((k, i) => <button type="button" key={i} draggable={!!k} aria-pressed={i === cur} className={`${k ? '' : 'empty'} ${drag !== null && drag !== i ? 'drop' : ''}`} style={{ '--r': k ? rarityColor(k.r) : 'transparent' } as never} onClick={() => { if (pick !== null && pick !== i && s.slots[pick] && drag === null && it && !k) move(pick, i); else setPick(i); }} onDoubleClick={() => { game.slot = i; game.audio.ui('slot'); }} onDragStart={(e) => { setDrag(i); e.dataTransfer.effectAllowed = 'move'; }} onDragEnd={() => setDrag(null)} onDragOver={(e) => e.preventDefault()} onDrop={(e) => { e.preventDefault(); if (drag !== null) move(drag, i); setDrag(null); }}><kbd>{bindName(`slot${i + 1}` as ActionName)}</kbd>{k ? <><img src={iconOf(k)} alt="" draggable={false} /><span><Mark r={k.r} />{k.k === 0 ? weaponStats(k.id, k.r).def.short : ITEMS[k.id]!.short}</span><b>{k.n}</b></> : <span>Empty</span>}</button>)}</div>
    <p className="foot">Drag to rearrange, double-click to equip.{guns > 3 ? ' You are carrying more than three weapons and may run short of healing.' : ''}</p>
    <div className="cols"><section>{it ? <><h3><Mark r={it.r} />{RARITIES[it.r]!.name} {stackName(it)}</h3>{it.k === 0 ? <Advanced id={it.id} r={it.r} /> : <p>{ITEMS[it.id]!.desc}. Takes {ITEMS[it.id]!.useTime} s, stacks to {ITEMS[it.id]!.stack}.</p>}<div className="actions"><Btn game={game} onClick={() => { game.slot = cur; }}>Equip</Btn>{it.k === 1 && it.n > 1 && <Btn game={game} onClick={() => n.act({ a: 'drop', slot: cur, n: 1 })}>Drop one</Btn>}{it.k === 1 && it.n > 3 && <Btn game={game} onClick={() => n.act({ a: 'drop', slot: cur, n: Math.floor(it.n / 2) })}>Drop half</Btn>}<Btn game={game} onClick={() => n.act({ a: 'drop', slot: cur, n: 0 })}>Drop{it.k === 1 && it.n > 1 ? ' all' : ''}</Btn></div></> : <p>This slot is empty. Weapons, healing and utility all share the five slots.</p>}</section>
      <section><h3>Ammo</h3>{AMMO_NAMES.map((a, i) => <div className="ammo" key={a}><img src={iconOf({ k: 2, id: i })} alt="" /><span>{a}</span><b>{s.ammo[i]}<small> of {AMMO_CAPS[i as 0]}</small></b><Btn game={game} disabled={!s.ammo[i]} onClick={() => n.act({ a: 'dropAmmo', type: i, n: Math.ceil(s.ammo[i]! / 2) })}>Drop half</Btn></div>)}</section></div>
  </div></div>;
}
function Advanced({ id, r }: { id: number; r: number }): ReactNode {
  const w = weaponStats(id, r), d = w.def, rows: [string, string][] = [...statRows(id, r, null).map((q) => [q.label, q.value] as [string, string]), ['Fire rate', `${(1 / (w.interval + w.charge)).toFixed(1)} per second`], ['Head, limb', `× ${w.head.toFixed(1)}, × ${d.limb}`], ['Falloff', d.projectile ? 'None' : `${d.falloff[0]} to ${d.falloff[1]} m, down to ${Math.round(d.falloff[2] * 100)}%`], ['Travel', d.projectile ? `${Math.round(w.projSpeed)} m per second` : 'Instant'], ['Spread', `${((w.spreadHip * 180) / Math.PI).toFixed(1)}° hip, ${((w.spreadAds * 180) / Math.PI).toFixed(2)}° aimed`], ['Heard from', `${Math.round(w.audible)} m`]];
  return <><dl className="adv">{rows.map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}</dl>{r === R_MASTER && <p><b>{d.masterwork.name}.</b> {d.masterwork.text}.</p>}{r === R_PROTO && <p><b>{d.prototype.name}.</b> {d.prototype.text}.</p>}</>;
}

function FullMap({ game }: { game: Game }): ReactNode {
  const ref = useRef<HTMLCanvasElement>(null), tick = useTick(); useEffect(() => { let on = true, k = 0; const f = (): void => { if (!on) return; if (ref.current && game.net) game.chart.draw(ref.current, 0, 0, 1160, game.mapState(), true); if (++k % 20 === 0) tick(); requestAnimationFrame(f); }; f(); return () => { on = false; }; }, [game, tick]);
  const n = game.net!, st = n.phase === 'staging' ? null : n.storm, c = st ? circleAt(st, n.serverNow) : null;
  const place = (e: React.MouseEvent): void => { const b = ref.current!.getBoundingClientRect(); if (e.button === 2) { game.marker = null; return; } game.marker = { x: ((e.clientX - b.left) / b.width - 0.5) * 1160, z: (0.5 - (e.clientY - b.top) / b.height) * 1160 }; game.audio.ui('click'); };
  return <div className="screen dim map"><canvas ref={ref} width={1100} height={1100} onMouseDown={place} onContextMenu={(e) => e.preventDefault()} aria-label="Island map. Click to place a marker." /><aside className="sheet"><h2>The Highwake</h2>{c ? <><p className="big">{time(Math.ceil(c.left))}</p><p>{c.moving ? 'until the field finishes closing' : 'until the field moves'}</p><p>Phase {st!.phase + 1} of {st!.count}. Outside the field you lose {st!.dps || 1} health per second.</p></> : <p>The Calmfield appears once the skiff departs.</p>}
    <ul className="key"><li><i className="dash" />Next field</li><li><i className="wall" />Riftstorm edge</li><li><i className="sq gold" />Supply capsule</li><li><i className="sq vio" />Caravan drone, approximate</li><li><i className="zip" />Zipline</li></ul><p className="foot">Click to place a marker, right-click to clear it.</p><Btn game={game} onClick={() => game.open(null)}>Close map</Btn></aside></div>;
}

function Results({ game, s }: { game: Game; s: UiState }): ReactNode {
  const r = s.result!, ref = useRef<HTMLCanvasElement>(null), won = r.place === 1; useEffect(() => { if (ref.current && game.net) { const n = game.net; game.chart.draw(ref.current, 0, 0, 1160, { time: n.serverNow, storm: null, skiff: null, showSkiff: false, pings: [], marker: null, me: null, route: r.route }, 'route'); } }, [game, r]);
  const acc = r.shots ? Math.round((r.hits / r.shots) * 100) : 0;
  return <div className="screen dim results"><div className="sheet wide"><header className={won ? 'won' : ''}><b>{ordinal(r.place)}</b><div><h2>{won ? 'Last one standing' : `of ${r.total}`}</h2><p>{won ? 'The Highwake is yours.' : r.winner ? `${r.winnerName} won the match.` : 'The match is still running.'}</p></div><span className="xp">+{s.xpGain} XP</span></header>
    <dl className="stats">{([['Eliminations', r.kills], ['Assists', r.assists], ['Damage', r.damage], ['Accuracy', `${acc}%`], ['Head shots', r.heads], ['Survived', time(r.survival)], ['Travelled', `${(r.distance / 1000).toFixed(2)} km`], ['Storm damage', r.stormDamage], ['Damage taken', r.taken], ['Containers', r.chests]] as const).map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}</dl>
    <div className="cols three"><section><h3>Route</h3><canvas ref={ref} width={520} height={520} aria-label="Your route across the island" /></section><section><h3>Timeline</h3><ol>{r.timeline.slice(-12).map((t, i) => <li key={i}><time>{time(t.t)}</time>{t.text}</li>)}</ol></section><section><h3>Best finds</h3><ul className="loot">{r.loot.slice().sort((a, b) => b.s.r - a.s.r).slice(0, 8).map((l, i) => <li key={i}><img src={iconOf(l.s)} alt="" /><Mark r={l.s.r} /><span>{stackName(l.s)}</span><time>{time(l.t)}</time></li>)}{r.loot.length === 0 && <li>Nothing picked up.</li>}</ul></section></div>
    <div className="actions"><Btn game={game} className="primary" onClick={() => game.play('solo')}>Drop again</Btn>{!s.finished && !won && <Btn game={game} onClick={() => game.open(null)}>Spectate</Btn>}<Btn game={game} onClick={() => game.toMenu()}>Main menu</Btn><small>Rules {r.rules}, seed {r.seed}</small></div></div></div>;
}

// ------------------------------------------------------------ settings

function SettingsPanel({ game }: { game: Game }): ReactNode {
  const tick = useTick(), [page, setPage] = useState<'video' | 'controls' | 'audio' | 'access'>('video'), [wait, setWait] = useState<ActionName | null>(null);
  const set = <K extends keyof Settings>(k: K, v: Settings[K], heavy = false): void => { settings[k] = v; changed(); if (heavy) game.applySettings(); else { game.audio.volumes(); game.hud?.restyle(); game.fx.reduced = settings.reducedFlash; game.props.colorblind = settings.colorblind; } tick(); };
  useEffect(() => { if (!wait) return; const done = (code: string | null): void => { if (code && code !== 'Escape') { for (const a of Object.keys(ACTIONS) as ActionName[]) settings.binds[a] = settings.binds[a].filter((c) => c !== code); settings.binds[wait] = [code, ...settings.binds[wait].slice(1).filter((c) => c !== code)]; changed(); } setWait(null); }; const k = (e: KeyboardEvent): void => { e.preventDefault(); e.stopImmediatePropagation(); done(e.code); }, m = (e: MouseEvent): void => { e.preventDefault(); e.stopImmediatePropagation(); done(`Mouse${e.button}`); }; addEventListener('keydown', k, true); addEventListener('mousedown', m, true); return () => { removeEventListener('keydown', k, true); removeEventListener('mousedown', m, true); }; }, [wait]);
  const Tog = (k: keyof Settings, l: string, d = ''): ReactNode => <label className="set" key={k}><span>{l}{d && <small>{d}</small>}</span><input type="checkbox" checked={settings[k] as boolean} onChange={(e) => set(k, e.target.checked as never, k === 'dynamicRes')} /></label>;
  const Rng = (k: keyof Settings, l: string, a: number, b: number, st: number, f: (v: number) => string, heavy = false): ReactNode => <label className="set" key={k}><span>{l}</span><input type="range" min={a} max={b} step={st} value={settings[k] as number} onChange={(e) => set(k, Number(e.target.value) as never, heavy)} /><output>{f(settings[k] as number)}</output></label>;
  const Sel = (k: keyof Settings, l: string, o: [string, string][]): ReactNode => <label className="set" key={k}><span>{l}</span><select value={settings[k] as string} onChange={(e) => set(k, e.target.value as never, true)}>{o.map(([v, t]) => <option key={v} value={v}>{t}</option>)}</select></label>;
  const tiers: [string, string][] = [['preset', 'From preset'], ['low', 'Low'], ['medium', 'Medium'], ['high', 'High']], pct = (v: number): string => `${Math.round(v * 100)}%`;
  return <div className="settings"><h2>Settings</h2><div className="tabs" role="tablist">{([['video', 'Video'], ['controls', 'Controls'], ['audio', 'Audio'], ['access', 'Accessibility']] as const).map(([k, l]) => <button type="button" role="tab" aria-selected={page === k} key={k} onClick={() => { game.audio.ui('click'); setPage(k); }}>{l}</button>)}</div><div className="page">
    {page === 'video' && <>{Sel('quality', 'Preset', tiers.slice(1))}{Rng('renderScale', 'Render resolution', 0.5, 1, 0.05, pct, true)}{Tog('dynamicRes', 'Dynamic resolution', 'Lowers resolution when frames run long')}{Rng('fov', 'Field of view', 80, 105, 1, (v) => `${v}°`)}{Sel('shadows', 'Shadows', tiers)}{Sel('foliage', 'Grass', tiers)}{Sel('viewDistance', 'Detail distance', tiers)}{Sel('effects', 'Effects', tiers)}{Sel('aa', 'Anti-aliasing', tiers)}{Tog('perf', 'Show performance readout')}<p className="foot">Storm, mist, tracers and projectiles look the same on every preset.</p></>}
    {page === 'controls' && <>{Rng('sens', 'Look sensitivity', 0.2, 3, 0.05, (v) => v.toFixed(2))}{Rng('adsSens', 'Aimed sensitivity', 0.2, 1.5, 0.05, (v) => v.toFixed(2))}{Rng('scopeSens', 'Optic sensitivity', 0.2, 1.5, 0.05, (v) => v.toFixed(2))}{Tog('invertY', 'Invert vertical look')}{Tog('toggleAds', 'Aim is a toggle')}{Tog('toggleCrouch', 'Crouch is a toggle')}{Tog('toggleSprint', 'Sprint is a toggle')}<div className="binds">{(Object.keys(ACTIONS) as ActionName[]).map((a) => <div key={a}><span>{ACTIONS[a][0]}</span><button type="button" className={wait === a ? 'wait' : ''} onClick={() => setWait(a)}>{wait === a ? 'Press a key' : settings.binds[a].map(keyName).join(', ') || 'Unbound'}</button></div>)}</div><Btn game={game} onClick={() => { settings.binds = defaultBinds(); changed(); tick(); }}>Reset key bindings</Btn></>}
    {page === 'audio' && <>{Rng('master', 'Master', 0, 1, 0.05, pct)}{Rng('sfx', 'Effects', 0, 1, 0.05, pct)}{Rng('ambience', 'Ambience', 0, 1, 0.05, pct)}{Rng('music', 'Music', 0, 1, 0.05, pct)}</>}
    {page === 'access' && <>{Tog('colorblind', 'Colour-blind rarity palette', 'Rarity always has its own shape too')}{Tog('captions', 'Captions', 'Describes nearby sounds and their direction')}{Tog('visualSound', 'Visual sound ring', 'Shows a sound’s kind and rough direction, never its distance')}{Tog('reducedMotion', 'Reduced motion', 'Removes sway, sprint zoom and rising numbers')}{Tog('reducedFlash', 'Reduced flashes', 'Softens blasts and hit flashes')}{Rng('shake', 'Camera shake', 0, 1, 0.1, pct)}{Tog('damageNumbers', 'Damage numbers')}{Rng('hudScale', 'HUD size', 0.8, 1.3, 0.05, pct)}<label className="set"><span>Crosshair colour</span><input type="color" value={settings.crosshair} onChange={(e) => set('crosshair', e.target.value)} /></label></>}
  </div><div className="actions reset"><Btn game={game} onClick={() => { Object.assign(settings, defaultSettings()); changed(); game.applySettings(); tick(); }}>Restore all defaults</Btn></div></div>;
}
export { ui };
