import { Component, useEffect, useRef, type ReactNode } from 'react';
import type { Runtime } from '../app/runtime';
import { Btn, RtCtx, TipLayer, useRt } from './kit';
import { Hud, Messages } from './hud';
import { Artificer, DragLayer, Inventory, Stash, Vendor } from './items';
import { CharacterPanel, Death, Dialogue, Healer, MapPanel, Pause, Quests, Skills, SummaryPanel, Training, Waypoint } from './panels';
import { Characters, Create, Credits, Menu, SettingsPanel } from './menus';

/** An interface fault saves the character and shows the recovery screen instead of a blank page. */
class Guard extends Component<{ rt: Runtime; children: ReactNode }, { bad: boolean }> { override state = { bad: false }; static getDerivedStateFromError() { return { bad: true }; } override componentDidCatch(e: Error) { this.props.rt.session?.save(); this.props.rt.fatal = e.message; this.props.rt.bump(); } override render() { return this.state.bad ? <div id="ui"><Fatal /></div> : this.props.children; } }
export function App({ rt }: { rt: Runtime }) { return <RtCtx.Provider value={rt}><Guard rt={rt}><Root /></Guard></RtCtx.Provider>; }
function Root() {
  const rt = useRt(), cv = useRef<HTMLCanvasElement>(null), ov = useRef<HTMLCanvasElement>(null), up = useRef(false);
  useEffect(() => { if (!up.current) { up.current = true; void rt.boot(cv.current!, ov.current!); } }, [rt]);
  return <><canvas ref={cv} id="view" aria-label="Game view" /><canvas ref={ov} id="over" aria-hidden /><div id="ui" className={rt.settings.textLarge ? 'large' : ''}>{rt.fatal ? <Fatal /> : rt.screen === 'boot' ? <Boot /> : rt.screen === 'game' ? <Game /> : <Front />}</div>{!rt.fatal && <TipLayer />}</>;
}
function Boot() { return <div className="loading"><h1>Ashfall Covenant</h1><p>Lighting the hearth…</p><div className="spin" /></div>; }
function Fatal() { const rt = useRt(), gl = rt.fatal === 'webgl'; return <div className="loading fatal"><h1>{gl ? 'This browser cannot draw the game' : 'Something broke'}</h1>{gl ? <p>Ashfall Covenant needs WebGL 2, and this browser did not provide it. Try a current desktop Chrome or Edge, and check that hardware acceleration is turned on in its settings.</p> : <><p>The game hit an error and stopped. Your last save is intact.</p><code>{rt.fatal}</code></>}<Btn onClick={() => location.reload()}>Try again</Btn></div>; }
function Front() { const rt = useRt(); switch (rt.screen) { case 'create': return <Create />; case 'characters': return <Characters />; case 'credits': return <Credits />; case 'settings': return <div className="full"><SettingsPanel onClose={() => rt.back()} /></div>; default: return <Menu />; } }
function Game() {
  const rt = useRt(), s = rt.session; if (!s) return null; const P = s.panels;
  return <>{s.world && !s.loading && <Hud />}<Messages />{P.has('character') && <CharacterPanel />}{P.has('quests') && <Quests />}{P.has('vendor') && <Vendor />}{P.has('stash') && <Stash />}{P.has('artificer') && <Artificer />}{P.has('healer') && <Healer />}{P.has('waypoint') && <Waypoint />}{P.has('training') && <Training />}{(P.has('inventory') || P.has('vendor') || P.has('stash') || P.has('artificer')) && <Inventory />}{P.has('skills') && <Skills />}{P.has('map') && <MapPanel />}{P.has('dialogue') && <Dialogue />}{P.has('summary') && <SummaryPanel />}{P.has('pause') && !rt.settingsOpen && <Pause />}{rt.settingsOpen && <div className="veil"><SettingsPanel onClose={() => { rt.settingsOpen = false; rt.bump(); }} /></div>}{s.death && <Death />}<DragLayer />{s.loading && <div className="loading"><h1>{s.loading.name}</h1><div className="spin" /></div>}{rt.view?.lost && <div className="loading"><h1>The picture was lost</h1><p>The graphics device reset. Waiting for it to come back…</p></div>}</>;
}
