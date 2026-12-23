import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { TEAM_CLASH } from '../../shared/content/rules';
import type { WeaponId } from '../../shared/content/weapons';
import type { MatchResult } from '../../shared/net/protocol';
import { applyResult, FINISHES, levelFor, loadProfile, newProfile, ownedAt, RETICLES, type Award, type Profile } from '../../shared/profile';
import { Audio } from '../audio/audio';
import { Game, qualityOf, type MatchOptions } from '../game/game';
import { Stage } from '../render/stage';
import { loadSettings, saveSettings, type Settings } from '../settings';
import { Btn, Dialog, setUiAudio, sfx } from './common';
import { Loadouts } from './loadouts';
import { Credits, LINKS, Mark, Menu, Pause, Practice, PRACTICE_DEFAULT, practiceRules, ProfilePage, Results, type PracticeCfg, type Route } from './screens';
import { SettingsPage } from './settings';

const read = <T,>(k: string): T | null => { try { return JSON.parse(localStorage.getItem(k) ?? 'null') as T; } catch { return null; } };
const write = (k: string, v: unknown) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* storage blocked */ } };
const SERVER = new URLSearchParams(location.search).get('server');
export const server = SERVER && /^wss?:\/\//.test(SERVER) ? SERVER : null;
type View = { t: 'boot' } | { t: 'route'; r: Route } | { t: 'joining'; what: string } | { t: 'match' } | { t: 'result'; r: MatchResult; id: number; award: Award | null; net: string };
type Fatal = { title: string; text: string; reload?: boolean };
const TROUBLE: Record<string, [string, string]> = { version: ['Different version', 'The server runs another version of Breachline. Reload to get the latest, or ask the host to update.'], full: ['Server full', 'Every seat is taken. Try again in a minute.'], kicked: ['Removed from the match', 'The server removed you.'], shutdown: ['Server closed', 'The host shut the server down.'], loadout: ['Loadout rejected', 'The server did not accept that loadout. Open Loadouts and pick again.'], socket: ['Connection lost', 'The match could not be rejoined.'], offline: ['No answer', 'The server did not respond. Check the address and that it is running.'] };

export function App() {
  const [settings, setS] = useState<Settings>(loadSettings), [profile, setP] = useState<Profile>(() => { const r = read<unknown>('breachline.profile'); return r ? loadProfile(r) : newProfile('Operator', Date.now()); }), [cfg, setCfg] = useState<PracticeCfg>(() => ({ ...PRACTICE_DEFAULT, ...(read<PracticeCfg>('breachline.practice') ?? {}) }));
  const [view, setView] = useState<View>({ t: 'boot' }), [prog, setProg] = useState({ f: 0, what: 'Starting' }), [fatal, setFatal] = useState<Fatal | null>(null), [trouble, setTrouble] = useState<{ title: string; text: string } | null>(null), [paused, setPaused] = useState(false), [sub, setSub] = useState(false), [blocked, setBlocked] = useState(false), [lost, setLost] = useState(''), [mode, setMode] = useState<'match' | 'practice'>('match'), [sel, setSel] = useState(0), [back, setBack] = useState<Route>('menu'), [tip, setTip] = useState('');
  const game = useRef<Game | null>(null), pr = useRef(profile), last = useRef<'quick' | 'practice' | 'online'>('quick'), booted = useRef(false); pr.current = profile;
  const setProfile = useCallback((p: Profile) => { setP(p); write('breachline.profile', p); }, []); const setSettings = useCallback((s: Settings) => { setS(s); saveSettings(s); game.current?.applySettings(s); }, []); const setPractice = (c: PracticeCfg) => { setCfg(c); write('breachline.practice', c); };

  useEffect(() => { if (booted.current) return; booted.current = true; void boot(); }, []); // eslint-disable-line
  async function boot() {
    try {
      const probe = document.createElement('canvas'); if (!probe.getContext('webgl2')) { setFatal({ title: 'WebGL 2 is not available', text: 'Breachline draws with WebGL 2. Use a current desktop version of Chrome or Edge, and check that hardware acceleration is turned on.' }); return; } if (!('AudioContext' in window)) { setFatal({ title: 'Audio is not available', text: 'This browser has no Web Audio support. Use a current desktop version of Chrome or Edge.' }); return; }
      await Promise.all(['600 16px "Barlow Condensed"', '700 16px "Barlow Condensed"', '500 16px Barlow'].map((f) => document.fonts.load(f).catch(() => [])));
      const canvas = document.getElementById('view') as HTMLCanvasElement; canvas.addEventListener('webglcontextlost', () => setFatal({ title: 'The graphics driver reset', text: 'The browser took the 3D view away, usually because the graphics card ran out of memory or restarted. Your profile is safe. Reload to continue; the Low quality setting uses less memory.', reload: true }));
      const stage = new Stage(canvas), audio = new Audio(); setUiAudio(audio); audio.setMix(settings.mix); await stage.load((f, what) => setProg({ f: f * 0.85, what }), qualityOf(settings)); await audio.build((f) => setProg({ f: 0.85 + f * 0.05, what: 'Tuning sound' })); await new Promise((r) => setTimeout(r, 20));
      const g = (game.current = new Game(stage, audio, settings, {
        onPause: (p) => { setPaused(p); setSub(false); if (!p) setBlocked(false); }, onReady: () => setView({ t: 'match' }), onSelect: setSel,
        onResult: (r, id, x, net) => { setPaused(false); let award: Award | null = null; if (last.current !== 'practice') { const p = structuredClone(pr.current); award = applyResult(p, r, id, x); setProfile(p); if (award.after > award.before) setTimeout(() => audio.play('level', { bus: 'ui' }), 700); } setView({ t: 'result', r, id, award, net }); },
        onError: (code, text) => { if (!code) { setLost(''); return; } if (code === 'socket' && game.current?.scene === 'match') { setLost(text); return; } setLost(''); setPaused(false); setTrouble({ title: TROUBLE[code]?.[0] ?? 'The match ended', text: TROUBLE[code]?.[1] ?? text }); setView({ t: 'route', r: 'menu' }); },
      })); g.input.onError = () => { setBlocked(true); g.lockRefused(); }; (window as unknown as { breachline: Game }).breachline = g;
      const wake = () => audio.resume(); addEventListener('pointerdown', wake); addEventListener('keydown', wake); await g.prewarm((f) => setProg({ f: 0.9 + f * 0.1, what: 'Warming up' })); audio.playMusic('menu'); const mem = (navigator as { deviceMemory?: number }).deviceMemory; if (mem && mem < 4 && settings.preset !== 'low') setTip('This computer reports little memory. If the game stutters, choose Low quality in Settings, Video.');
      setView({ t: 'route', r: 'menu' });
    } catch (e) { console.error(e); setFatal({ title: 'Breachline could not start', text: e instanceof Error && /WebGL/.test(e.message) ? 'The 3D view could not be created. Close other heavy tabs, check that hardware acceleration is on, and reload.' : `A file failed to load. Check the connection and reload. (${e instanceof Error ? e.message : 'unknown'})`, reload: true }); }
  }
  const start = useCallback(async (m: 'quick' | 'practice' | 'online') => {
    const g = game.current!, p = pr.current; last.current = m; setView({ t: 'joining', what: m === 'practice' ? 'Setting up practice' : m === 'online' ? 'Joining the server' : 'Filling both teams with bots' }); g.audio.resume(); const lock = g.input.lock(); const base = { name: p.name || 'Operator', selected: p.selected, finish: (w: string) => FINISHES[p.finishes[w as WeaponId] ?? 'standard'].tint, reticle: RETICLES[p.reticle].color }; const c = cfg;
    const o: MatchOptions = m === 'practice' ? { ...base, mode: m, rules: practiceRules(c), link: LINKS[c.link].sim, team: c.team < 0 ? undefined : (c.team as 0 | 1), loadouts: structuredClone(p.practice), diagnostics: c.diag } : { ...base, mode: m, rules: { ...TEAM_CLASH }, team: m === 'quick' ? ((Math.random() < 0.5 ? 0 : 1) as 0 | 1) : undefined, loadouts: structuredClone(p.loadouts), owned: m === 'quick' ? ownedAt(levelFor(p.xp).level) : undefined, url: server ?? undefined }; const q = (window as unknown as { __rules?: object }).__rules; if (q) Object.assign(o.rules, q);
    setSel(p.selected); setPaused(false); setBlocked(false); setLost(''); try { await g.start(o); await lock; if (!g.input.locked) g.setPaused(true); } catch (e) { const code = (e as { code?: string }).code ?? 'offline'; setTrouble({ title: TROUBLE[code]?.[0] ?? 'Could not join', text: TROUBLE[code]?.[1] ?? (e as Error).message }); g.audio.playMusic('menu'); setView({ t: 'route', r: 'menu' }); }
  }, [cfg]);
  const home = () => { const g = game.current!; g.leave(); g.menu('menu'); g.audio.resume(); g.audio.playMusic('menu'); setPaused(false); setLost(''); setView({ t: 'route', r: 'menu' }); };
  const go = (r: Route) => { if (r === 'online') { void start('online'); return; } setBack(view.t === 'route' && view.r === 'practice' && r === 'loadouts' ? 'practice' : 'menu'); if (r === 'loadouts') setMode(view.t === 'route' && view.r === 'practice' ? 'practice' : 'match'); setView({ t: 'route', r }); }; const toBack = useCallback(() => setView({ t: 'route', r: back }), [back]); const toMenu = useCallback(() => setView({ t: 'route', r: 'menu' }), []);
  const route = view.t === 'route' ? view.r : ''; useEffect(() => { game.current?.menu(route === 'loadouts' ? 'armory' : 'menu'); }, [route]); const owned = useMemo(() => (mode === 'match' ? ownedAt(levelFor(profile.xp).level) : undefined), [mode, profile.xp]);
  useEffect(() => { if (view.t !== 'match') return; const k = (e: KeyboardEvent) => { if (e.key === 'Escape' && paused && !sub && !e.defaultPrevented) { e.preventDefault(); void game.current!.resume(); } }; addEventListener('keydown', k); return () => removeEventListener('keydown', k); }, [view.t, paused, sub]);

  if (fatal) return <div className="fatal" role="alert"><Mark /><h1>{fatal.title}</h1><p>{fatal.text}</p>{fatal.reload && <Btn kind="primary" auto onClick={() => location.reload()}>Reload</Btn>}</div>;
  const g = game.current;
  return <div className={`ui${settings.reducedMotion ? ' still' : ''}`}>
    {view.t === 'boot' && <div className="boot"><Mark /><h1>Breachline</h1><div className="load" role="progressbar" aria-valuenow={Math.round(prog.f * 100)} aria-valuemin={0} aria-valuemax={100}><i style={{ transform: `scaleX(${prog.f})` }} /></div><p>{prog.what}</p></div>}
    {view.t === 'joining' && <div className="join"><h1>Relay Station K-17</h1><p>{view.what}</p></div>}
    {route === 'menu' && <Menu p={profile} go={go} quick={() => void start('quick')} online={!!server} />}{route === 'menu' && tip && <p className="toast" role="status">{tip} <button type="button" onClick={() => setTip('')}>Dismiss</button></p>}
    {route === 'practice' && <Practice cfg={cfg} set={setPractice} start={() => void start('practice')} onBack={toMenu} loadout={profile.practice[profile.selected]!} go={go} />}
    {route === 'loadouts' && <Loadouts profile={profile} mode={mode} owned={owned} onMode={setMode} onChange={setProfile} onShow={(w, a, t) => g?.setArmory(w, a, t)} onBack={toBack} />}
    {route === 'profile' && <ProfilePage p={profile} set={setProfile} onBack={toMenu} />}{route === 'settings' && <SettingsPage s={settings} set={setSettings} onBack={toMenu} />}{route === 'credits' && <Credits onBack={toMenu} />}
    {view.t === 'match' && paused && g?.opt && (sub ? <div className="over"><SettingsPage s={settings} set={setSettings} onBack={() => setSub(false)} /></div> : <Pause s={settings} loadouts={g.opt.loadouts} selected={sel} pick={(i) => g.selectLoadout(i)} resume={() => { setBlocked(false); void g.resume(); }} settings={() => setSub(true)} leave={home} blocked={blocked} quick={last.current !== 'practice'} />)}
    {view.t === 'match' && lost && <p className="toast warn" role="status">{lost} Rejoining. <button type="button" onClick={home}>Leave</button></p>}
    {view.t === 'result' && <Results r={view.r} id={view.id} award={view.award} net={view.net} s={settings} quick={last.current !== 'practice'} again={() => void start(last.current)} leave={home} />}
    {trouble && <Dialog title={trouble.title} actions={<Btn kind="primary" onClick={() => { sfx('click'); setTrouble(null); }}>Back to menu</Btn>}>{trouble.text}</Dialog>}
  </div>;
}
