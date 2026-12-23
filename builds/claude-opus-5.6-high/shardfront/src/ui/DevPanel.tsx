import { useEffect, useState } from 'react';
import { useStore } from '../app-shell/store';
import { DEFS } from '../faction-data';
import { useGame } from './ctx';

interface Mem { usedJSHeapSize: number }
/** Development overlay: ?debug or the dev server. Backquote toggles it. */
export function DevPanel() {
  const game = useGame();
  const ui = useStore(game.ui);
  const [open, setOpen] = useState(ui.mode === 'bench' && ui.screen === 'game');
  const [, tick] = useState(0);
  const [view, setView] = useState(0);
  const [unit, setUnit] = useState('bulwark');
  const [owner, setOwner] = useState(0);
  const [reveal, setReveal] = useState(false);
  useEffect(() => {
    const f = (e: KeyboardEvent) => { if (e.code === 'Backquote' && (e.target as HTMLElement).tagName !== 'INPUT') { e.preventDefault(); setOpen((o) => !o); } };
    window.addEventListener('keydown', f);
    const t = setInterval(() => { tick((n) => n + 1); }, 250);
    return () => { window.removeEventListener('keydown', f); clearInterval(t); };
  }, []);
  useEffect(() => { game.renderer.setDebug(view); if (!view) return; const t = setInterval(() => game.renderer.setDebug(view), 500); return () => clearInterval(t); }, [view, game]);
  if (!open || ui.screen !== 'game') return null;
  const s = game.renderer.stats;
  const mem = (performance as unknown as { memory?: Mem }).memory;
  let units = 0;
  let structs = 0;
  for (const v of game.world.views.values()) if (v.def?.kind === 'unit') units++; else if (v.def) structs++;
  const sandbox = ui.mode === 'sandbox' || ui.mode === 'bench';
  return (
    <aside className="panel dev">
      <table><tbody>
        <tr><th>Frame</th><td>{(1000 / Math.max(1, s.fps)).toFixed(1)} ms ({s.fps.toFixed(0)} fps, 1% low {s.low.toFixed(0)})</td></tr>
        <tr><th>Main thread</th><td>{s.ms.toFixed(1)} ms</td></tr>
        <tr><th>Sim tick</th><td>{game.world.stepMs.toFixed(2)} ms (worker)</td></tr>
        <tr><th>Draw calls</th><td>{s.calls}</td></tr>
        <tr><th>Triangles</th><td>{(s.tris / 1e6).toFixed(2)} M</td></tr>
        <tr><th>Entities</th><td>{s.entities} ({units} units, {structs} structures)</td></tr>
        <tr><th>Particles</th><td>{s.particles}</td></tr>
        <tr><th>Voices</th><td>{game.audio.voices} · {game.audio.mood}</td></tr>
        {mem && <tr><th>JS heap</th><td>{Math.round(mem.usedJSHeapSize / 1048576)} MB</td></tr>}
        <tr><th>Tick</th><td>{game.world.tick}</td></tr>
      </tbody></table>
      <div className="seg">{['Off', 'Navigation', 'Fog'].map((l, i) => <button key={l} className={view === i ? 'on' : ''} onClick={(e) => { setView(i); e.currentTarget.blur(); }}>{l}</button>)}</div>
      {view === 1 && <p className="dim">green walkable and buildable, yellow ramp, cyan bridge, dark teal brush, red blocked, violet hover-only, orange occupied</p>}
      {view === 2 && <p className="dim">green visible, amber explored, red unseen</p>}
      {sandbox && <>
        <div className="seg">{[0.25, 1, 4, 16].map((v) => <button key={v} className={game.world.speed === v ? 'on' : ''} onClick={(e) => { game.send({ t: 'speed', v }); e.currentTarget.blur(); }}>{v}×</button>)}<button className={reveal ? 'on' : ''} onClick={(e) => { setReveal(!reveal); game.send({ t: 'reveal', on: !reveal }); e.currentTarget.blur(); }}>Reveal</button></div>
        <div className="spawn"><select value={unit} onChange={(e) => setUnit(e.target.value)} aria-label="Type">{DEFS.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}</select><select value={owner} onChange={(e) => setOwner(+e.target.value)} aria-label="Side"><option value={0}>Side 1</option><option value={1}>Side 2</option></select><button onClick={() => { const r = game.renderer.rig; for (let i = 0; i < (DEFS.find((d) => d.id === unit)!.kind === 'unit' ? 5 : 1); i++) game.send({ t: 'spawn', type: unit, owner, x: Math.round(r.x + (i - 2) * 2.5), z: Math.round(r.z) }); }}>Spawn at camera</button></div>
      </>}
    </aside>
  );
}
