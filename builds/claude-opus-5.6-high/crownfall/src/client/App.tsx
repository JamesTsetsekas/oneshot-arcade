import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { HeroId } from '../content/heroes';
import type { MatchConfig, MatchMode, MatchResult } from '../protocol/types';
import { makeConfig } from '../sim/setup';
import { audio } from './audio/audio';
import { Game, type GameUi } from './game';
import { renderPortraits } from './render/heroes';
import { loadSettings, recordMatch, saveSettings, storageWarning, type Settings } from './store';
import { Scoreboard, SettingsPanel, Shop } from './ui/panels';
import { Btn, Credits, Draft, HeroesScreen, HistoryScreen, ItemsScreen, MainMenu, PlayScreen, Results, type Screen } from './ui/screens';

function Match({ cfg, settings, setSettings, onEnd, quit, portraits }: { cfg: MatchConfig; settings: Settings; setSettings: (s: Settings) => void; onEnd: (r: MatchResult) => void; quit: () => void; portraits: Record<string, string> }) {
  const host = useRef<HTMLDivElement>(null), game = useRef<Game | null>(null), [ui, setUi] = useState<GameUi | null>(null), [fail, setFail] = useState(''), [ask, setAsk] = useState(false);
  useEffect(() => { let g: Game | null = null; const t = setTimeout(() => { try { g = new Game(host.current!, cfg, settings, { onUi: setUi, onEnd }, portraits); game.current = g; (window as unknown as { crownfall: unknown }).crownfall = g; } catch (e) { setFail(String((e as Error).message ?? e)); } }, 40); return () => { clearTimeout(t); g?.dispose(); game.current = null; }; }, [cfg]);
  useEffect(() => { game.current?.apply(settings); }, [settings]); const g = game.current; const close = () => { setAsk(false); g?.setPanel(null); };
  return <div className="screen match"><div ref={host} className="host" />{!ui && !fail && <div className="loading"><h2>Raising the Diadem</h2><i><s /></i></div>}
    {ui?.error || fail ? <div className="shade"><div className="panel dlg"><h2>{ui?.error?.code === 'version' ? 'Version mismatch' : 'The match stopped'}</h2><p>{ui?.error?.code === 'version' ? 'The game page and the match rules come from different builds. Reload to get matching files.' : 'Something went wrong inside the match. Your history and settings are safe.'}</p><pre>{(ui?.error?.text ?? fail).slice(0, 400)}</pre><div className="dbtn"><Btn className="pri" on={() => location.reload()}>Reload</Btn><Btn on={quit}>Main menu</Btn></div></div></div> : null}
    {ui?.lost && <div className="shade"><div className="panel dlg"><h2>Graphics paused</h2><p>The browser took back the graphics device. The match is paused and will continue when it returns.</p><div className="dbtn"><Btn on={() => location.reload()}>Reload instead</Btn></div></div></div>}
    {g && ui && ui.panel === 'shop' && !ui.over && <Shop ui={ui} game={g} />}{g && ui && ui.score && !ui.panel && !ui.over && <Scoreboard ui={ui} portraits={portraits} />}
    {g && ui?.panel === 'menu' && <div className="shade hit"><div className="panel dlg"><h2>Paused</h2>{ask ? <><p>Leave this match? It will not be saved to your history.</p><div className="dbtn"><Btn className="bad" on={quit}>Leave match</Btn><Btn on={() => setAsk(false)}>Keep playing</Btn></div></> : <div className="dbtn col"><Btn className="pri" on={close}>Resume</Btn><Btn on={() => g.setPanel('settings')}>Settings</Btn><Btn on={() => setAsk(true)}>Leave match</Btn></div>}</div></div>}
    {g && ui?.panel === 'settings' && <div className="shade hit"><SettingsPanel s={settings} set={setSettings} close={() => g.setPanel('menu')} /></div>}
  </div>;
}
/** Menus follow the interface-size setting up to 135%, then reflow instead of growing past the window. */
function menuScale(pct: number) { const fit = Math.max(0.72, Math.min(1.3, Math.min(innerWidth / 1920, innerHeight / 1080) * 1.12)), e = document.documentElement; e.style.setProperty('--ui', String(fit * Math.min(1.35, pct / 100))); e.classList.toggle('bigui', pct > 100); }
export function App() {
  const [screen, setScreen] = useState<Screen>('menu'), [s, setS] = useState<Settings>(loadSettings), [mode, setMode] = useState<MatchMode>('unranked'), [cfg, setCfg] = useState<MatchConfig | null>(null), [res, setRes] = useState<{ r: MatchResult; gained: number; hero: HeroId } | null>(null); const portraits = useMemo(() => { try { return renderPortraits(192); } catch { return {}; } }, []);
  const save = useCallback((n: Settings) => { setS(n); saveSettings(n); audio.apply(n.audio); }, []); useEffect(() => { audio.apply(s.audio); if (screen !== 'match') { audio.setMode(screen === 'results' ? 'off' : 'menu'); menuScale(s.uiScale); } }, [screen, s]);
  useEffect(() => { const f = () => audio.unlock(), r = () => { if (screen !== 'match') menuScale(s.uiScale); }, k = (e: KeyboardEvent) => { if (e.key === 'Escape' && ['play', 'heroes', 'items', 'history', 'settings', 'credits'].includes(screen)) setScreen('menu'); }; window.addEventListener('pointerdown', f); window.addEventListener('resize', r); window.addEventListener('keydown', k); return () => { window.removeEventListener('pointerdown', f); window.removeEventListener('resize', r); window.removeEventListener('keydown', k); }; }, [screen, s]);
  const begin = (c: MatchConfig) => { setCfg(c); setScreen('match'); }; const start = (m: MatchMode) => { setMode(m); if (m === 'tutorial') begin({ ...makeConfig({ mode: 'tutorial', seed: 77, hero: 'suri', route: 'upper', talents: ['fold', 'mend'], name: s.name || 'Warden', enemies: 0, allies: 0 }) }); else setScreen('draft'); };
  const end = useCallback((r: MatchResult) => { const hero = r.heroes[0].hero; let gained = 0; if (r.mode === 'unranked') gained = recordMatch(r, hero, s.last.bot).gained; if (r.mode === 'tutorial') save({ ...s, tutorialDone: true }); setRes({ r, gained, hero }); setScreen('results'); }, [s, save]);
  switch (screen) {
    case 'menu': return <MainMenu go={setScreen} start={start} s={s} warning={storageWarning} />; case 'play': return <PlayScreen go={setScreen} start={start} s={s} set={save} />; case 'draft': return <Draft mode={mode} s={s} set={save} back={() => setScreen('play')} go={begin} portraits={portraits} />;
    case 'match': return <Match cfg={cfg!} settings={s} setSettings={save} onEnd={end} quit={() => setScreen('menu')} portraits={portraits} />; case 'results': return <Results r={res!.r} gained={res!.gained} hero={res!.hero} portraits={portraits} again={() => { if (mode === 'tutorial') setMode('practice'); setScreen('draft'); }} menu={() => setScreen('menu')} />;
    case 'heroes': return <HeroesScreen go={setScreen} portraits={portraits} />; case 'items': return <ItemsScreen go={setScreen} />; case 'history': return <HistoryScreen go={setScreen} portraits={portraits} />; case 'credits': return <Credits go={setScreen} />; case 'settings': return <div className="screen page setp"><SettingsPanel s={s} set={save} close={() => setScreen('menu')} /></div>;
  }
}
