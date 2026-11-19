import { useEffect, useRef, useState, type CSSProperties } from 'react';
import { createRoot } from 'react-dom/client';
import '@fontsource/barlow-condensed/latin-700.css';
import '@fontsource/barlow-condensed/latin-800.css';
import '@fontsource/barlow-condensed/latin-900.css';
import '@fontsource/space-grotesk/latin-400.css';
import '@fontsource/space-grotesk/latin-700.css';
import './style.css';
import { AudioDesk } from './audio.ts';
import { Controls } from './controls.ts';
import { Renderer } from './render.ts';
import { DT, Shift, TAXIS } from './sim.ts';
import { districtAt, distance } from './world.ts';
import { readSave, save, type Saved } from './storage.ts';
import { clock, fmt, Hud, Mark, Results } from './hud.tsx';

type Screen = 'garage' | 'drive' | 'pause' | 'result';
type Detail = 'settings' | 'controls' | null;
const drivers = ['Kestrel', 'Jetty', 'Cove'];

function App() {
  const canvas = useRef<HTMLCanvasElement>(null);
  const projected = useRef<HTMLDivElement>(null);
  const [prefs, setPrefs] = useState(readSave);
  const prefsRef = useRef(prefs);
  const [screen, changeScreen] = useState<Screen>('garage');
  const screenRef = useRef<Screen>('garage');
  const [detail, setDetail] = useState<Detail>(null);
  const detailRef = useRef<Detail>(null);
  const [largeMap, setMap] = useState(false);
  const [ready, setReady] = useState(false);
  const [error, setError] = useState('');
  const [camera, setCamera] = useState(0);
  const cameraRef = useRef(0);
  const [, refresh] = useState(0);
  const [record, setRecord] = useState(false);
  const shiftRef = useRef<Shift | null>(null);
  if (!shiftRef.current) shiftRef.current = new Shift(1);
  const rendererRef = useRef<Renderer>(null);
  const audio = useRef<AudioDesk>(null);
  if (!audio.current) audio.current = new AudioDesk();
  const controls = useRef<Controls>(null);

  function setScreen(value: Screen) {
    screenRef.current = value;
    changeScreen(value);
    controls.current?.clear();
    if (document.activeElement instanceof HTMLElement) document.activeElement.blur();
  }
  function panel(value: Detail) { detailRef.current = value; setDetail(value); }
  function update(patch: Partial<Saved>) {
    const data = { ...prefsRef.current, ...patch };
    prefsRef.current = data;
    setPrefs(data);
    save(data);
    audio.current!.muted = data.mute;
  }
  function start() {
    if (!rendererRef.current) return;
    const p = prefsRef.current;
    shiftRef.current = new Shift(p.taxiId, 413, p.traffic);
    rendererRef.current.reset();
    audio.current!.unlock();
    setRecord(false);
    setMap(false);
    panel(null);
    setScreen('drive');
  }
  function finish(activeShift: Shift) {
    const p = prefsRef.current;
    const isRecord = activeShift.total > p.best;
    update({ best: Math.max(p.best, activeShift.total), discoveries: [...new Set([...p.discoveries, ...activeShift.discoveries])] });
    setRecord(isRecord);
    setMap(false);
    setScreen('result');
  }
  function goGarage() {
    shiftRef.current = new Shift(prefsRef.current.taxiId);
    panel(null);
    setMap(false);
    setScreen('garage');
  }
  function actions(key: string) {
    const mode = screenRef.current;
    if (key === 'Escape') {
      if (detailRef.current) panel(null);
      else if (mode === 'drive') setScreen('pause');
      else if (mode === 'pause') setScreen('drive');
    }
    if (key === 'Blur' && mode === 'drive') setScreen('pause');
    if (key === 'Enter' && !detailRef.current && (mode === 'garage' || mode === 'result') && !(document.activeElement instanceof HTMLButtonElement)) start();
    if (key === 'KeyM' && mode === 'drive') setMap(m => !m);
    if (key === 'KeyC' && mode === 'drive') {
      cameraRef.current = (cameraRef.current + 1) % 3;
      setCamera(cameraRef.current);
      rendererRef.current?.reset();
    }
  }
  useEffect(() => {
    const el = canvas.current!;
    let renderer: Renderer | undefined;
    let input: Controls | undefined;
    const resize = () => renderer?.resize();
    const lost = (event: Event) => {
      event.preventDefault();
      renderer?.engine.stopRenderLoop();
      setError('The graphics context was interrupted. Reload to reopen the garage.');
      setScreen('garage');
    };
    const boot = window.setTimeout(() => {
      try {
        renderer = new Renderer(el);
      } catch (cause) {
        setError('Galeport needs a working WebGL 2 context. Enable hardware acceleration and reload.');
        console.error(cause);
        return;
      }
      rendererRef.current = renderer;
      controls.current = input = new Controls(el);
      input.onAction = actions;
      audio.current!.muted = prefsRef.current.mute;
      let carry = 0;
      let last = performance.now();
      let publish = 1;
      let previousMode = screenRef.current;
      renderer.engine.runRenderLoop(() => {
        const now = performance.now();
        const dt = Math.max(.001, Math.min(.20, (now - last) / 1000));
        last = now;
        input!.scan(dt);
        const mode = screenRef.current;
        const current = shiftRef.current!;
        if (mode === 'drive') {
          carry += dt;
          const controlsNow = input!.read();
          let steps = 0;
          while (carry >= DT && steps++ < 12 && !current.ended) {
            current.step(controlsNow);
            carry -= DT;
          }
          if (current.ended) finish(current);
        } else carry = 0;
        const opts = { mode: mode === 'garage' ? 0 : cameraRef.current, look: input!.look, reverse: input!.reverse, reduced: prefsRef.current.reduced };
        if (mode === 'drive' || mode === 'garage' || previousMode !== mode) {
          renderer!.draw(current, mode === 'garage' ? prefsRef.current.taxiId : current.taxiId, mode === 'drive', mode === 'garage', dt, mode === 'drive' ? Math.min(1, carry / DT) : 1, opts);
        }
        if (mode === 'drive' && projected.current) {
          for (const element of projected.current.querySelectorAll<HTMLElement>('[data-x]')) {
            const target = { x: Number(element.dataset.x), z: Number(element.dataset.z) };
            const position = renderer!.project(target, Number(element.dataset.height));
            const nearest = element.dataset.primary === '1';
            const meters = distance(current.taxi, target);
            element.style.visibility = position.visible && (nearest || meters < 68) ? 'visible' : 'hidden';
            element.style.left = position.x + 'px';
            element.style.top = position.y + 'px';
          }
        }
        audio.current!.tick(current, mode === 'drive');
        publish += dt;
        if (publish >= .065) {
          publish = 0;
          if (mode === 'drive') refresh(t => t + 1);
        }
        previousMode = mode;
      });
      setReady(true);
    }, 30);
    window.addEventListener('resize', resize);
    el.addEventListener('webglcontextlost', lost);
    return () => {
      window.clearTimeout(boot);
      window.removeEventListener('resize', resize);
      el.removeEventListener('webglcontextlost', lost);
      input?.dispose();
      renderer?.engine.dispose();
      audio.current?.close();
    };
  }, []);

  const shift = shiftRef.current;
  return <main className={'app ' + (prefs.reduced ? 'reduced' : '')} data-screen={screen}>
    <canvas ref={canvas} className="game-canvas" aria-label="Galeport driving view"/>
    {error ? <div className="modal-shade"><section className="dialog"><Mark/><h1>Graphics unavailable</h1><p>{error}</p><button className="primary" onClick={() => location.reload()}>Reload <span>↗</span></button></section></div> : <>
      {screen === 'garage' && <section className="garage">
        <header className="garage-top"><Mark label="GALEPORT MOTOR CLUB"/><div className="garage-top-right"><button onClick={() => panel('controls')}>Controls</button><button onClick={() => panel('settings')}>Settings</button><button aria-label={prefs.mute ? 'Unmute' : 'Mute'} onClick={() => update({ mute: !prefs.mute })}>{prefs.mute ? 'Sound off' : 'Sound on'}</button></div></header>
        <div className="hero">
          <div className="hero-kicker"><i/> THE GALEPORT TAXI CIRCUIT</div>
          <h1>FARE<span>STORM</span><em>.</em></h1>
          <p>Run fares on the coast. Beat the clock,<br/> build Pulse, and turn a minute into a shift.</p>
          <button className="primary launch" onClick={start} disabled={!ready}>{ready ? 'Start arcade shift' : 'Opening the garage'} <span>↗</span></button>
          <div className="hero-detail"><span>01:00 STARTING CLOCK</span><i/><span>BEST {fmt(prefs.best)}</span></div>
        </div>
        <div className="garage-location"><span>GALEPORT</span><strong>Harbor Loop</strong><small>MARINA DISTRICT</small></div>
        <div className="garage-footer">
          <div className="garage-picks">
            <div className="garage-label">THE GARAGE<span>CHOOSE YOUR CAB</span></div>
            <div className="cab-options" aria-label="Choose your taxi">
              {TAXIS.map((cab, id) => <button key={cab.name} className={id === prefs.taxiId ? 'chosen' : ''} aria-pressed={id === prefs.taxiId} onClick={() => update({ taxiId: id })} style={{ '--cabColor': cab.color } as CSSProperties}>
                <i/><div><strong>{cab.name}</strong><small>{cab.type} <b>·</b> {Math.round(cab.top * 3.6)} km/h</small></div>
              </button>)}
            </div>
          </div>
          <button className="driver" onClick={() => update({ driver: (prefs.driver + 1) % drivers.length })} aria-label={'Callsign ' + drivers[prefs.driver] + ', change driver'}>
            <span>DRIVER CALLSIGN</span><strong>{drivers[prefs.driver]} <b>↻</b></strong>
          </button>
        </div>
      </section>}
      {(screen === 'drive' || screen === 'pause') && <Hud shift={shift} projected={projected} largeMap={largeMap} camera={camera} onPause={() => setScreen('pause')} onMap={() => setMap(m => !m)}/>}
      {screen === 'pause' && <div className="modal-shade"><section className="dialog"><Mark/><h1>Shift paused</h1><p>{districtAt(shift.taxi)} <b>·</b> {clock(shift.clock)} on the clock</p>
        <button className="primary" onClick={() => { audio.current!.unlock(); setScreen('drive'); }}>Resume shift <span>↗</span></button>
        <div className="dialog-actions"><button onClick={start}>Restart</button><button onClick={() => panel('settings')}>Settings</button><button onClick={goGarage}>Garage</button></div></section></div>}
      {screen === 'result' && <Results shift={shift} best={prefs.best} record={record} driver={drivers[prefs.driver]} onRetry={start} onGarage={goGarage}/>}
      {detail && <div className="modal-shade front"><section className="dialog detail" role="dialog" aria-modal="true" aria-label={detail}>
        <header><Mark/><button className="close" aria-label="Close" onClick={() => panel(null)}>×</button></header>
        <h1>{detail === 'settings' ? 'Settings' : 'Driver’s card'}</h1>
        {detail === 'settings' ? <div className="settings">
          <label>Traffic <select value={prefs.traffic} onChange={e => update({ traffic: +e.target.value })}><option value="18">Light</option><option value="35">Normal</option><option value="48">Busy</option></select></label>
          <label>Sound <input type="checkbox" checked={!prefs.mute} onChange={e => update({ mute: !e.target.checked })}/></label>
          <label>Reduced motion <input type="checkbox" checked={prefs.reduced} onChange={e => update({ reduced: e.target.checked })}/></label>
          <small>Traffic changes apply at the start of a shift.</small>
        </div> : <div className="controls-panel">
          <p>Stop inside a fare ring to board. Then follow the teal marker and stop again to get paid and add time.</p>
          <dl><dt><kbd>W A S D</kbd></dt><dd>Drive, steer, brake / reverse</dd><dt><kbd>SPACE</kbd></dt><dd>Handbrake / drift</dd><dt><kbd>SHIFT</kbd></dt><dd>Spend charged Tailwind</dd><dt><kbd>M</kbd> <kbd>C</kbd></dt><dd>Expand map / change camera</dd><dt><kbd>Z E X</kbd></dt><dd>Glance left / right / back</dd><dt><kbd>R</kbd></dt><dd>Hold to recover when stopped (−3 sec)</dd><dt><kbd>ESC</kbd></dt><dd>Pause</dd></dl>
          <p className="gamepad-note">Gamepad <b>·</b> RT / LT drive, left stick steer, A drift, B Tailwind, right stick look.</p>
        </div>}
      </section></div>}
    </>}
  </main>;
}

createRoot(document.getElementById('root')!).render(<App/>);
if (import.meta.env.PROD && 'serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    void navigator.serviceWorker.register(new URL('./sw.js', document.baseURI)).catch(() => {});
  });
}