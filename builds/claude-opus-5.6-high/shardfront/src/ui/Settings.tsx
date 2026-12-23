import { useEffect, useState, type ReactNode } from 'react';
import { useStore } from '../app-shell/store';
import { ACTIONS, conflicts, defaultBindings, keyLabel } from '../input-camera/bindings';
import { defaultSettings, PALETTES, type PaletteId, type PresetId, type Settings } from '../persistence/types';
import { useGame } from './ctx';

const TABS = ['Graphics', 'Audio', 'Controls', 'Keys', 'Accessibility', 'Data'] as const;
type Tab = (typeof TABS)[number];

const PRESETS: Record<PresetId, { text: string; set: Partial<Settings> }> = {
  low: { text: 'No post-processing, small shadows, fewer particles. For integrated graphics.', set: { bloom: false, aa: true, shadows: true, effects: 0.5, renderScale: 1 } },
  medium: { text: 'Bloom and soft shadows at moderate resolution.', set: { bloom: true, aa: true, shadows: true, effects: 0.8, renderScale: 1 } },
  high: { text: 'Full shadows, dressing and effects.', set: { bloom: true, aa: true, shadows: true, effects: 1, renderScale: 1 } },
};

const Row = ({ label, help, children }: { label: string; help?: string; children: ReactNode }) => <div className="row"><div><b>{label}</b>{help && <p>{help}</p>}</div><div className="ctl">{children}</div></div>;

export function SettingsPanel() {
  const game = useGame();
  const s = useStore(game.settings);
  const [tab, setTab] = useState<Tab>('Graphics');
  const [listen, setListen] = useState<{ id: string; i: 0 | 1 } | null>(null);
  const [confirm, setConfirm] = useState(false);
  const set = (p: Partial<Settings>) => game.changeSettings(p);
  const slider = (k: 'renderScale' | 'effects' | 'master' | 'music' | 'sfx' | 'voice' | 'ui' | 'scrollSpeed' | 'zoomSpeed' | 'uiScale', lo: number, hi: number, step = 0.05) => (
    <><input type="range" aria-label={k} min={lo} max={hi} step={step} value={s[k]} onChange={(e) => set({ [k]: +e.target.value })} onPointerUp={() => game.audio.ui('order')} /><output>{Math.round(s[k] * 100)}%</output></>
  );
  const toggle = (k: 'shadows' | 'bloom' | 'aa' | 'reducedMotion' | 'edgeScroll' | 'rotate' | 'captions', label: string) => <button role="switch" aria-checked={s[k]} aria-label={label} className={`switch ${s[k] ? 'on' : ''}`} onClick={() => { set({ [k]: !s[k] }); game.audio.ui('click'); }}><i /></button>;
  const seg = <T extends string>(v: T, opts: [T, string][], f: (v: T) => void) => <div className="seg">{opts.map(([k, l]) => <button key={k} className={k === v ? 'on' : ''} onClick={() => { f(k); game.audio.ui('click'); }}>{l}</button>)}</div>;

  useEffect(() => {
    if (!listen) return;
    const f = (e: KeyboardEvent) => {
      e.preventDefault();
      e.stopImmediatePropagation();
      if (/^(Control|Shift|Alt|Meta)/.test(e.code) || /^(Digit|Numpad)[1-9]$/.test(e.code)) return;
      const b = { ...game.settings.get().bindings };
      const cur: [string, string] = [...b[listen.id]];
      cur[listen.i] = e.code === 'Escape' && listen.id !== 'cancel' ? cur[listen.i] : e.code === 'Delete' ? '' : e.code;
      b[listen.id] = cur;
      game.changeSettings({ bindings: b });
      setListen(null);
    };
    window.addEventListener('keydown', f, true);
    return () => window.removeEventListener('keydown', f, true);
  }, [listen, game]);

  return (
    <div className="settings">
      <nav className="tabs" role="tablist">{TABS.map((t) => <button key={t} role="tab" aria-selected={t === tab} className={t === tab ? 'on' : ''} onClick={() => { setTab(t); game.audio.ui('click'); }}>{t}</button>)}</nav>
      <div className="rows">
        {tab === 'Graphics' && <>
          <Row label="Preset" help={PRESETS[s.preset].text}>{seg(s.preset, [['low', 'Low'], ['medium', 'Medium'], ['high', 'High']], (p) => set({ preset: p, autoQuality: false, ...PRESETS[p].set }))}</Row>
          {s.autoQuality && <p className="hintline">Quality drops one step by itself if a match runs slowly. Picking a preset here turns that off.</p>}
          <Row label="Render scale" help="Lower values draw fewer pixels.">{slider('renderScale', 0.5, 1.5)}</Row>
          <Row label="Shadows">{toggle('shadows', 'Shadows')}</Row>
          <Row label="Glow" help="Bloom on lamps, crystals and energy. Off on the Low preset.">{toggle('bloom', 'Glow')}</Row>
          <Row label="Anti-aliasing">{toggle('aa', 'Anti-aliasing')}</Row>
          <Row label="Effects density">{slider('effects', 0.2, 1)}</Row>
        </>}
        {tab === 'Audio' && <>
          <Row label="Master">{slider('master', 0, 1)}</Row>
          <Row label="Music" help="The score follows how close the fighting is.">{slider('music', 0, 1)}</Row>
          <Row label="Battle and world">{slider('sfx', 0, 1)}</Row>
          <Row label="Unit voices">{slider('voice', 0, 1)}</Row>
          <Row label="Interface and alerts">{slider('ui', 0, 1)}</Row>
        </>}
        {tab === 'Controls' && <>
          <Row label="WASD" help="A and S are also Attack-move and Stop. The first option pans only when nothing of yours is selected. The second always pans; use T for Attack-move and the right-hand card keys.">{seg(s.wasd, [['idle', 'Pan when nothing selected'], ['always', 'Always pan']], (v) => set({ wasd: v }))}</Row>
          <Row label="Edge scrolling" help="Pan by pushing the pointer against the screen edge.">{toggle('edgeScroll', 'Edge scrolling')}</Row>
          <Row label="Pan speed">{slider('scrollSpeed', 0.4, 2.5)}</Row>
          <Row label="Zoom speed">{slider('zoomSpeed', 0.4, 2.5)}</Row>
          <Row label="Camera rotation" help="Turn in quarter steps with the rotate keys while no ability uses them.">{toggle('rotate', 'Camera rotation')}</Row>
          <Row label="Health bars">{seg(s.healthBars, [['smart', 'Selected or damaged'], ['always', 'Always']], (v) => set({ healthBars: v }))}</Row>
          <Row label="Notifications" help="Choose which alerts may interrupt you."><div className="seg multi">{([['attack', 'Attacks'], ['economy', 'Economy'], ['production', 'Production']] as const).map(([k, l]) => <button key={k} aria-pressed={s.alerts[k]} className={s.alerts[k] ? 'on' : ''} onClick={() => set({ alerts: { ...s.alerts, [k]: !s.alerts[k] } })}>{l}</button>)}</div></Row>
        </>}
        {tab === 'Keys' && <>
          <p className="hintline">Click a key, then press the new one. Delete clears it, Esc keeps it. Number keys always handle control groups: Ctrl or Alt assigns, Shift adds.</p>
          {[...new Set(ACTIONS.map((a) => a.group))].map((g) => (
            <section key={g} className="keys"><h3>{g}</h3>
              {ACTIONS.filter((a) => a.group === g).map((a) => {
                const clash = [...new Set([...conflicts(s.bindings, a.id, s.bindings[a.id][0]), ...conflicts(s.bindings, a.id, s.bindings[a.id][1])])];
                return <div key={a.id} className="keyrow"><span>{a.label}{clash.length > 0 && <em>also {clash.join(', ')}</em>}</span>{([0, 1] as const).map((i) => <button key={i} data-bind={`${a.id}.${i}`} className={listen?.id === a.id && listen.i === i ? 'listening' : ''} onClick={(e) => { e.currentTarget.blur(); setListen({ id: a.id, i }); }}>{listen?.id === a.id && listen.i === i ? 'Press a key' : keyLabel(s.bindings[a.id][i]) || '–'}</button>)}</div>;
              })}
            </section>
          ))}
          <button onClick={() => set({ bindings: defaultBindings() })}>Restore default keys</button>
        </>}
        {tab === 'Accessibility' && <>
          <Row label="Team colors" help="Your side first, the enemy second. Rings, stripes, bars and the minimap all follow."><div className="palettes">{(Object.keys(PALETTES) as PaletteId[]).map((p) => <button key={p} className={p === s.palette ? 'on' : ''} onClick={() => set({ palette: p })}><i style={{ background: PALETTES[p].me }} /><i style={{ background: PALETTES[p].foe }} />{PALETTES[p].name}</button>)}</div></Row>
          <Row label="Reduced motion" help="No camera impulse, fewer flashes, no interface animation.">{toggle('reducedMotion', 'Reduced motion')}</Row>
          <Row label="Sound captions" help="Short text for unit answers and changes in the music.">{toggle('captions', 'Sound captions')}</Row>
          <Row label="Interface size">{slider('uiScale', 0.8, 1.3)}</Row>
        </>}
        {tab === 'Data' && <>
          <Row label="Saved data" help={game.repo.persistent ? 'Settings, progress, match history and the last 20 replays are stored in this browser only.' : 'This browser is blocking storage, so nothing is kept after the tab closes.'}><span className="dim">{game.repo.persistent ? 'Stored locally' : 'Not stored'}</span></Row>
          <Row label="Restore default settings"><button onClick={() => set(defaultSettings())}>Restore</button></Row>
          <Row label="Erase everything" help="Deletes settings, progress, history and replays from this browser.">{confirm ? <><button className="danger" onClick={() => { void game.repo.reset().then(() => location.reload()); }}>Erase now</button><button onClick={() => setConfirm(false)}>Keep</button></> : <button onClick={() => setConfirm(true)}>Erase…</button>}</Row>
        </>}
      </div>
    </div>
  );
}
