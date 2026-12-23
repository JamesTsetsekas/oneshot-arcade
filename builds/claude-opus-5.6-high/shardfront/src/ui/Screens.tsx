import { useEffect, useRef, useState } from 'react';
import type { Difficulty } from '../ai/brain';
import { bodyStats, clock, TAG_NAMES, techGlyph, weaponStats } from '../app-shell/hud-model';
import { useStore } from '../app-shell/store';
import { ability, DEFS, faction, FACTIONS, nameOf, TECHS, type FactionId } from '../faction-data';
import { BANNERS, bannerUnlocked, levelOf, xpForLevel, type MatchRecord } from '../persistence/types';
import { Portrait, useGame } from './ctx';
import { Cost } from './Hud';
import { Glyph } from './icons';
import { mapImage } from './minimap';
import { BADGES } from './Post';
import { SettingsPanel } from './Settings';

export function Wordmark() { return <h1 className="wordmark" aria-label="Shardfront"><span>SHARD</span><i aria-hidden="true" /><span>FRONT</span></h1>; }

export function MainMenu() {
  const game = useGame();
  const prof = useStore(game.profile);
  const items: [string, string, () => void][] = [
    ['Play', 'One against one, on Glass Ravine', () => game.go('setup')],
    ['Tutorial', prof.tutorialDone ? 'Completed. Play it again any time' : 'Ten minutes from first worker to first win', () => game.startTutorial('helix')],
    ['Tech Archive', 'Every unit, structure and upgrade', () => game.go('archive')],
    ['Replays', 'Match history, ready to watch again', () => game.go('replays')],
    ['Settings', 'Graphics, sound, keys, colors', () => game.go('settings')],
    ['Credits', 'How this was made', () => game.go('credits')],
  ];
  const banner = BANNERS.find((b) => b.id === prof.banner)!;
  return (
    <main className="screen menu">
      <Wordmark />
      <p className="tagline">Two civilizations, one fractured moon.</p>
      <nav>{items.map(([t, d, f], i) => <button key={t} className={i === (prof.tutorialDone ? 0 : 1) ? 'lead' : ''} onClick={() => { game.audio.unlock(); game.audio.ui('click'); f(); }} onPointerEnter={() => game.audio.ui('hover')}><b>{t}</b><span>{d}</span></button>)}</nav>
      <aside className="profile" style={{ borderImage: `linear-gradient(90deg, ${banner.colors[1]}, ${banner.colors[0]}) 1` }}>
        {(['helix', 'chorus'] as const).map((f) => { const l = levelOf(prof.xp[f]); return <div key={f}><span>{faction(f).short} mastery</span><b>{l}</b><div className="bar work"><i style={{ width: `${((prof.xp[f] - xpForLevel(l)) / (xpForLevel(l + 1) - xpForLevel(l))) * 100}%` }} /></div></div>; })}
      </aside>
      {game.dev && <p className="devrow"><button onClick={() => game.startSandbox()}>Sandbox</button><button onClick={() => game.startBench(220)}>Benchmark 220</button><button onClick={() => game.startBench(400)}>Stress 400</button></p>}
    </main>
  );
}

const DIFF: Record<Difficulty, { name: string; text: string }> = {
  easy: { name: 'Easy', text: 'Slow to decide, expands late, attacks in small waves after eight minutes. Good for a first match.' },
  normal: { name: 'Normal', text: 'Scouts, expands, techs and answers what it sees. Attacks from about seven minutes and retreats when losing.' },
  hard: { name: 'Hard', text: 'Thinks four times faster, kites, raids your workers and hits from two sides. Same income and the same fog as you.' },
};

export function MapPreview({ side = 0 }: { side?: number }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const game = useGame();
  useEffect(() => {
    const c = ref.current!;
    c.width = c.height = 480;
    const g = c.getContext('2d')!;
    g.drawImage(mapImage(), 0, 0, 480, 480);
    const k = 3;
    for (const v of game.mapNodes) { g.fillStyle = v.kind === 'ore' ? '#8fe9ff' : v.kind === 'vent' ? '#c9f24a' : v.kind === 'pylon' ? '#f2f8fb' : v.kind === 'pod' ? '#ffd27a' : '#6fe0d2'; const r = v.kind === 'ore' ? 3 : v.kind === 'barrier' ? 6 : 4.5; g.beginPath(); if (v.kind === 'barrier') g.rect(v.x * k - r, v.z * k - r, r * 2, r * 2); else g.arc(v.x * k, v.z * k, r, 0, 7); g.fill(); }
  }, [game, side]);
  return (
    <figure className="mapprev">
      <div><canvas ref={ref} /><span className="start" style={{ left: '15.3%', top: '84.7%' }}>Start</span><span className="start" style={{ left: '84.7%', top: '15.3%' }}>Start</span></div>
      <figcaption><b>Glass Ravine</b><span className="k ore">Ore</span><span className="k flux">Flux</span><span className="k pylon">Watch Pylon</span><span className="k pod">Salvage</span><span className="k wall">Barrier</span></figcaption>
    </figure>
  );
}

let remembered: { me: FactionId; foe: FactionId | 'random'; diff: Difficulty } = { me: 'helix', foe: 'random', diff: 'normal' };
export function Setup() {
  const game = useGame();
  const [me, setMe] = useState<FactionId>(remembered.me);
  const [foe, setFoe] = useState<FactionId | 'random'>(remembered.foe);
  const [diff, setDiff] = useState<Difficulty>(remembered.diff);
  const go = () => { remembered = { me, foe, diff }; game.audio.ui('research'); game.startSkirmish({ faction: me, foe, difficulty: diff }); };
  return (
    <main className="screen setup">
      <Head title="Skirmish" />
      <div className="setupgrid">
        <section className="factions" role="radiogroup" aria-label="Your faction">
          {(['helix', 'chorus'] as const).map((f) => {
            const F = FACTIONS[f];
            const units = DEFS.filter((d) => d.faction === f && d.kind === 'unit');
            return (
              <button key={f} role="radio" aria-checked={me === f} className={`panel faction ${f} ${me === f ? 'on' : ''}`} onClick={() => { setMe(f); game.audio.ui('click'); }}>
                <Portrait type={DEFS.find((d) => d.id === F.hq)!.idx} className="hero" />
                <div><h2>{F.name}</h2><p className="motto">{F.tagline}</p><p>{F.blurb}</p><ul>{F.traits.map((t) => <li key={t}>{t}</li>)}</ul></div>
                <div className="roster">{units.map((u) => <span key={u.id} title={`${u.name}: ${u.role}`}><Portrait type={u.idx} /></span>)}</div>
              </button>
            );
          })}
        </section>
        <section className="rules">
          <h3>Opponent</h3>
          <div className="seg">{(['random', 'helix', 'chorus'] as const).map((f) => <button key={f} className={foe === f ? 'on' : ''} onClick={() => { setFoe(f); game.audio.ui('click'); }}>{f === 'random' ? 'Random' : faction(f).short}</button>)}</div>
          <h3>Difficulty</h3>
          <div className="seg">{(['easy', 'normal', 'hard'] as const).map((d) => <button key={d} className={diff === d ? 'on' : ''} onClick={() => { setDiff(d); game.audio.ui('click'); }}>{DIFF[d].name}</button>)}</div>
          <p className="explain">{DIFF[diff].text}</p>
          <button className="primary start" onClick={go}>Start match</button>
          <button className="lesson" onClick={() => { game.audio.ui('click'); game.startTutorial(me); }}>Learn the {faction(me).short} in the tutorial</button>
        </section>
        <MapPreview />
      </div>
    </main>
  );
}

function Head({ title, back = 'menu' }: { title: string; back?: 'menu' }) {
  const game = useGame();
  return <header className="screenhead"><button className="backbtn" onClick={() => { game.audio.ui('click'); game.go(back); }}><Glyph id="back" size={18} />Back</button><h1>{title}</h1></header>;
}

export function Archive() {
  const game = useGame();
  const [f, setF] = useState<FactionId>('helix');
  const F = faction(f);
  const defs = DEFS.filter((d) => d.faction === f);
  const [sel, setSel] = useState(F.hq);
  const cur = defs.find((d) => d.id === sel);
  const t = TECHS.find((q) => q.id === sel);
  const group = (title: string, ids: string[]) => (
    <section key={title}><h3>{title}</h3><div className="entries">{ids.map((id) => { const d = defs.find((q) => q.id === id); return <button key={id} className={sel === id ? 'on' : ''} onClick={() => { setSel(id); game.audio.ui('click'); }}>{d ? <Portrait type={d.idx} /> : <span className="portrait"><Glyph id={techGlyph(id)} size={26} /></span>}<span>{nameOf(id)}</span></button>; })}</div></section>
  );
  const needs = (r: string[]) => (r.length ? r.map(nameOf).join(', ') : 'Nothing');
  return (
    <main className="screen archive">
      <Head title="Tech Archive" />
      <div className="seg big">{(['helix', 'chorus'] as const).map((q) => <button key={q} className={f === q ? 'on' : ''} onClick={() => { setF(q); setSel(faction(q).hq); game.audio.ui('click'); }}>{faction(q).name}</button>)}</div>
      <div className="archgrid">
        <div className="panel list">
          {group('Structures', defs.filter((d) => d.kind === 'structure').map((d) => d.id))}
          {group('Units', defs.filter((d) => d.kind === 'unit').map((d) => d.id))}
          {group('Research', TECHS.filter((q) => q.faction === f).map((q) => q.id))}
        </div>
        <article className="panel entry">
          {cur && <>
            <Portrait type={cur.idx} className="huge" />
            <div>
              <h2>{cur.name}</h2><p className="role">{cur.role} · {cur.tags.map((q) => TAG_NAMES[q]).join(', ')}</p>
              <Cost ore={cur.ore} flux={cur.flux} supply={cur.supply} time={cur.time} />
              <p>{cur.desc}</p>
              {(cur.strong || cur.weak) && <dl className="counter"><dt className="good">Strong against</dt><dd>{cur.strong}</dd><dt className="bad">Weak against</dt><dd>{cur.weak}</dd></dl>}
              <p className="tags">Requires: {needs(cur.requires)}</p>
              <div className="stats wide">{[...bodyStats(cur), ...weaponStats(cur)].map(([k, v]) => <span key={k}><i>{k}</i>{v}</span>)}</div>
              {cur.abilities.map((id) => { const a = ability(id); return <div key={id} className="abil"><Glyph id={id} /><div><b>{a.name}</b><p>{a.desc}</p><p className="tags">{[a.flux && `${a.flux} Flux`, a.energy && `${a.energy} energy`, `${a.cooldown} s cooldown`, a.range && `range ${a.range}`].filter(Boolean).join(' · ')}</p></div></div>; })}
              {cur.produces.length > 0 && <p className="tags">Produces: {cur.produces.map(nameOf).join(', ')}</p>}
            </div>
          </>}
          {t && <><span className="portrait huge"><Glyph id={techGlyph(t.id)} size={88} /></span><div><h2>{t.name}</h2><p className="role">{t.doctrine ? (f === 'helix' ? 'Doctrine' : 'Rite') : t.tier2 ? 'Second-tier upgrade' : 'Upgrade'} · researched at the {nameOf(F.tech)}</p><Cost ore={t.ore} flux={t.flux} time={t.time} /><p>{t.desc}</p><p className="tags">Requires: {needs([F.tech, ...t.requires])}{t.tier2 ? `, any ${f === 'helix' ? 'Doctrine' : 'Rite'}` : ''}</p></div></>}
        </article>
      </div>
    </main>
  );
}

const when = (t: number) => new Date(t).toLocaleString('en-US', { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' });
export function Replays() {
  const game = useGame();
  const list = useStore(game.history);
  const prof = useStore(game.profile);
  const [gone, setGone] = useState('');
  const matches = list.filter((r) => r.mode === 'skirmish');
  const wins = matches.filter((r) => r.won).length;
  const del = async (r: MatchRecord) => { if (gone !== r.id) { setGone(r.id); return; } await game.repo.deleteMatch(r.id); setGone(''); void game.loadHistory(); };
  return (
    <main className="screen replays">
      <Head title="Replays" />
      <div className="repgrid">
        <section className="panel list">
          {!list.length && <div className="empty"><p>No matches yet. Every match you finish is recorded here so you can watch it again.</p><button className="primary" onClick={() => game.go('setup')}>Play a match</button></div>}
          {list.map((r) => (
            <div key={r.id} className={`match ${r.won ? 'won' : 'lost'}`}>
              <b>{r.won ? 'Won' : 'Lost'}</b><span>{faction(r.me).short} vs {faction(r.foe).short}<small>{r.mode === 'tutorial' ? 'Tutorial' : `${DIFF[r.difficulty].name} opponent`} · {when(r.at)}</small></span><span className="t">{clock(r.ticks)}</span>
              {r.replay ? <button onClick={() => void game.watchReplay(r.id)}>Watch</button> : <span className="dim">Replay expired</span>}
              <button className={gone === r.id ? 'danger' : 'quiet'} onClick={() => void del(r)} onBlur={() => setGone('')}>{gone === r.id ? 'Confirm' : 'Delete'}</button>
            </div>
          ))}
        </section>
        <aside className="panel record">
          <h2>Record</h2><p className="bignum">{wins}<small>of {matches.length} won</small></p>
          <h3>Banner</h3>
          <div className="banners">{BANNERS.map((b) => { const ok = bannerUnlocked(prof, b.id); return <button key={b.id} disabled={!ok} className={prof.banner === b.id ? 'on' : ''} style={{ background: `linear-gradient(100deg, ${b.colors[0]}, ${b.colors[1]})` }} onClick={() => game.changeProfile({ banner: b.id })} title={ok ? b.name : `${b.name}: ${b.faction ? faction(b.faction).short : 'any'} mastery ${b.level}`}><span>{ok ? b.name : `${b.faction ? faction(b.faction).short : 'Mastery'} ${b.level}`}</span></button>; })}</div>
          <h3>Badges</h3>
          {prof.badges.length ? <ul className="badges">{prof.badges.map((b) => <li key={b} className="badge">{BADGES[b] ?? b}</li>)}</ul> : <p className="dim">Finish the tutorial for your first.</p>}
        </aside>
      </div>
    </main>
  );
}

export function SettingsScreen() { return <main className="screen settingsscreen"><Head title="Settings" /><div className="panel pad"><SettingsPanel /></div></main>; }

export function Credits() {
  return (
    <main className="screen credits"><Head title="Credits" />
      <div className="panel pad prose">
        <p>Shardfront is an original vertical slice. Its factions, map, models, interface, sounds and music were made for this project, in code, by an AI model working from a written brief.</p>
        <h3>Everything you see and hear</h3>
        <p>Models, terrain, effects and icons are generated by the game's own code at start-up. All sound effects, unit voices and the score are synthesized live in your browser. No recorded audio, scanned textures or purchased assets are used.</p>
        <h3>Open source</h3>
        <ul><li>Three.js, MIT License</li><li>React, MIT License</li><li>Saira and Saira Condensed typefaces by Omnibus-Type, SIL Open Font License 1.1, packaged by Fontsource</li></ul>
        <h3>Privacy</h3>
        <p>The game makes no network requests after loading and collects nothing. Settings, progress and replays stay in this browser.</p>
      </div>
    </main>
  );
}

export function Pause() {
  const game = useGame();
  const ui = useStore(game.ui);
  const [ask, setAsk] = useState<'' | 'concede' | 'restart' | 'leave'>('');
  const first = useRef<HTMLButtonElement>(null);
  useEffect(() => { first.current?.focus(); }, [ui.pause]);
  useEffect(() => {
    const f = (e: KeyboardEvent) => { if (e.code !== 'Escape' && e.code !== 'F10') return; e.preventDefault(); if (ui.pause === 'settings') game.ui.patch({ pause: 'menu' }); else game.resume(); };
    window.addEventListener('keydown', f);
    return () => window.removeEventListener('keydown', f);
  }, [ui.pause, game]);
  if (ui.pause === 'settings') return <div className="modal wide" role="dialog" aria-label="Settings"><div className="panel pad"><header className="screenhead"><button className="backbtn" onClick={() => game.ui.patch({ pause: 'menu' })}><Glyph id="back" size={18} />Back</button><h1>Settings</h1></header><SettingsPanel /></div></div>;
  const live = ui.mode !== 'replay';
  return (
    <div className="modal" role="dialog" aria-label="Paused">
      <div className="panel pad pausebox">
        <h1>Paused</h1>
        {ui.pause === 'hidden' && <p className="dim">The match paused while this tab was in the background.</p>}
        <button ref={first} className="primary" onClick={() => game.resume()}>Resume</button>
        <button onClick={() => game.ui.patch({ pause: 'settings' })}>Settings</button>
        {live && <button className={ask === 'restart' ? 'danger' : ''} onClick={() => (ask === 'restart' ? game.restart() : setAsk('restart'))}>{ask === 'restart' ? 'Restart and lose this match?' : 'Restart'}</button>}
        {ui.mode === 'skirmish' && <button className={ask === 'concede' ? 'danger' : ''} onClick={() => (ask === 'concede' ? game.concede() : setAsk('concede'))}>{ask === 'concede' ? 'Concede the match?' : 'Concede'}</button>}
        <button className={ask === 'leave' ? 'danger' : ''} onClick={() => (!live || ask === 'leave' ? game.leave(live ? 'menu' : 'replays') : setAsk('leave'))}>{ask === 'leave' ? 'Leave without saving?' : live ? 'Main menu' : 'Exit replay'}</button>
      </div>
    </div>
  );
}
