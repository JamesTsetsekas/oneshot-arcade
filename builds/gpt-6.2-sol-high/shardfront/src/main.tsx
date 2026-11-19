import React,{useEffect,useLayoutEffect,useRef,useState} from 'react';
import {createRoot} from 'react-dom/client';
import {FACTIONS,getDef} from './data.ts';
import type {Difficulty,Faction,Role} from './data.ts';
import {HUD} from './hud.tsx';
import {Mixer} from './audio.ts';
import {ALLY,ENEMY} from './render.ts';
import {Session} from './session.ts';
import type {MatchConfig} from './session.ts';
import {readProfile,saveProfile} from './profile.ts';
import type {Profile,Replay,Settings} from './profile.ts';
import {Brand,clock,icons,Insignia,MapPanel,Modal,Portrait} from './widgets.tsx';
import './style.css';

const audio=new Mixer();
const difficulties:Difficulty[]=['Easy','Normal','Hard'];
const difficultyText={Easy:'Build up before the first coordinated attack.',Normal:'Scouts, expands, and contests the crossings.',Hard:'Earlier pushes and sustained pressure.'};
const roster:Role[]=['worker','scout','line','support','heavy','siege','elite','core','yard','node','tech','turret','tap'];
function Result({s,onMenu,onRematch,onReplay}:{s:Session;onMenu:()=>void;onRematch:()=>void;onReplay:()=>void}){
  const sim=s.sim,win=sim.winner===0,stats=sim.sides[0].stats,samples=sim.samples;
  const high=Math.max(100,...samples.flatMap(a=>[a.own,a.enemy]));
  const plot=(key:'own'|'enemy')=>samples.map((a,i)=>(24+i/Math.max(1,samples.length-1)*467)+','+(99-a[key]/high*81)).join(' ');
  return <div className="overlay result-overlay"><section className="results">
    <div className="result-kicker"><span><Insignia/> GLASS RAVINE</span><span>{clock(sim.tick)} · {s.cfg.difficulty.toUpperCase()}</span></div>
    <h1>{win?'Victory':'Defeat'}<span>.</span></h1>
    <p>{win?'Enemy command relay destroyed.':'Your command relay has fallen.'} {s.cfg.replay?'Replay finished.':''}</p>
    {s.cfg.replay&&<div className="checksum">STATE CHECK · {sim.hash()===s.cfg.replay.hash?'VERIFIED':'DIVERGED'}</div>}
    <div className="metrics">{[['PRISM MINED',stats.ore],['FLUX EXTRACTED',stats.flux],['UNITS TRAINED',stats.created],['ENTITIES LOST',stats.lost],['FIRST EXPANSION',stats.expansion?clock(stats.expansion):'—']].map(([k,v])=><div key={k}><small>{k}</small><strong>{v}</strong></div>)}</div>
    <div className="result-detail"><div><h3>ARMY VALUE <span>● YOU &nbsp; <em>● OPPONENT</em></span></h3><svg viewBox="0 0 510 112" role="img" aria-label="Army value over the match"><path d="M24 20H492M24 60H492M24 100H492" stroke="#6a81744f" fill="none"/><polyline points={plot('own')} fill="none" stroke={ALLY} strokeWidth="2"/><polyline points={plot('enemy')} fill="none" stroke={ENEMY} strokeWidth="2"/></svg></div>
    <div><h3>OPERATIONS LOG</h3>{sim.timeline.filter(v=>v.side===0&&v.text).slice(-5).reverse().map((ev,i)=><div className="result-log" key={i}><span>{ev.text}</span><b>{clock(ev.tick)}</b></div>)}</div></div>
    <div className="result-buttons"><button className="primary" onClick={onRematch}>REMATCH <span>↗</span></button><button className="secondary" onClick={onReplay}>WATCH REPLAY</button><button className="secondary" onClick={onMenu}>MAIN MENU</button></div>
  </section></div>;
}
function App(){
  const host=useRef<HTMLDivElement>(null),box=useRef<HTMLDivElement>(null),session=useRef<Session|undefined>(undefined);
  const [profile,setProfile]=useState<Profile>(readProfile);
  const [screen,setScreen]=useState<'menu'|'match'|'result'>('menu');
  const [modal,setModal]=useState<'settings'|'pause'|'archive'|'replays'|'credits'|null>(null);
  const [faction,setFaction]=useState<Faction>('helix');
  const [difficulty,setDifficulty]=useState<Difficulty>('Normal');
  const [config,setConfig]=useState<MatchConfig>({faction:'helix',difficulty:'Normal',tutorial:false});
  const [archiveFaction,setArchiveFaction]=useState<Faction>('helix');
  const [archiveRole,setArchiveRole]=useState<Role>('line');
  const [error,setError]=useState('');
  const [,refresh]=useState(0);
  const notify=()=>refresh(n=>n+1);
  const pickReplay=(s:Session):Replay=>({faction:s.cfg.faction,difficulty:s.cfg.difficulty,tutorial:s.cfg.tutorial,winner:s.sim.winner!,tick:s.sim.tick,hash:s.sim.hash(),commands:s.sim.commands});
  const complete=(s:Session)=>{
    setScreen('result');
    if(!s.cfg.replay){
      const rep=pickReplay(s);
      setProfile(p=>({...p,tutorial:p.tutorial||s.cfg.tutorial&&s.sim.winner===0&&Object.values(s.sim.practice).every(Boolean),history:[rep,...p.history].slice(0,4)}));
    }
  };
  const togglePause=()=>{
    const s=session.current;
    if(!s||s.menuScene)return;
    s.paused=!s.paused;s.keys.clear();setModal(s.paused?'pause':null);
  };
  useLayoutEffect(()=>{
    if(!host.current||!box.current)return;
    try{
      const preview=screen==='menu';
      const active=new Session(host.current,preview?{faction,difficulty,tutorial:false}:config,audio,profile.settings,notify,complete,togglePause,box.current,preview);
      session.current=active;
      if(preview){active.paused=true;active.drain(false)}
      else active.view.element.focus({preventScroll:true});
      if(!preview&&new URLSearchParams(location.search).get('diagnostics')==='1')Object.assign(window,{shardfrontDiagnostics:active});
      setError('');notify();
      return ()=>{active.close();session.current=undefined;delete (window as Window&{shardfrontDiagnostics?:Session}).shardfrontDiagnostics};
    }catch(e){setError(e instanceof Error?e.message:String(e))}
  },[screen==='menu',config,faction]);
  useEffect(()=>{saveProfile(profile);session.current?.apply(profile.settings)},[profile]);
  function start(tutorial:boolean,replay?:Replay){
    audio.wake();audio.input(true);setModal(null);
    setConfig(replay?{faction:replay.faction,difficulty:replay.difficulty,tutorial:replay.tutorial,replay}:{faction,difficulty:tutorial?'Easy':difficulty,tutorial});
    setScreen('match');
  }
  function menu(){setModal(null);setScreen('menu')}
  function rematch(){
    audio.wake();setModal(null);setConfig({...config,replay:undefined});setScreen('match');
  }
  function setting<K extends keyof Settings>(key:K,value:Settings[K]){setProfile(p=>({...p,settings:{...p.settings,[key]:value}}))}
  const s=session.current,ad=getDef(archiveFaction,archiveRole);
  return <>
    <div ref={host} className="battle-host"/>
    <div ref={box} className="drag-box"/>
    {screen==='menu'&&<main className="menu">
      <header className="menu-top"><Brand/><div><span className="live-dot"/> LOCAL SIMULATION</div></header>
      <div className="menu-shade"/>
      <div className="menu-layout">
        <div className="menu-main">
          <div className="eyebrow"><span/> REAL-TIME STRATEGY</div>
          <h1>Shardfront<span>.</span></h1>
          <p className="intro">Establish your foothold on Glass Ravine. Harvest its seams, build your force, and break the enemy relay.</p>
          <div className="setup">
            <div className="setup-title"><span>SELECT FACTION</span></div>
            <div className="factions">
              {(['helix','chorus'] as Faction[]).map(k=><button key={k} className={faction===k?'selected':''} aria-pressed={faction===k} onClick={()=>setFaction(k)} style={{'--faction':FACTIONS[k].tint} as React.CSSProperties}><span className={'faction-sigil '+k}>{k==='helix'?'⬢':'✹'}</span><span><strong>{FACTIONS[k].name}</strong><small>{FACTIONS[k].title}</small></span></button>)}
            </div>
            <p className="faction-detail">{FACTIONS[faction].desc}</p>
            <div className="setup-title difficulty-title"><span>OPPONENT DIFFICULTY</span></div>
            <div className="difficulty">{difficulties.map(v=><button className={v===difficulty?'selected':''} aria-pressed={v===difficulty} key={v} onClick={()=>setDifficulty(v)}>{v}</button>)}</div>
            <p className="difficulty-detail">{difficultyText[difficulty]}</p>
          </div>
          <div className="menu-actions"><button className="primary" onClick={()=>start(false)}>START SKIRMISH <span>↗</span></button><button className="secondary" onClick={()=>start(true)}>{profile.tutorial?'REPLAY TRAINING':'FIELD TRAINING'} <span>→</span></button></div>
        </div>
        <aside className="menu-map"><div className="map-decoration"><span>SECTOR 07</span><span>×</span></div><MapPanel/><div className="menu-map-title"><div><small>OPERATION MAP</small><h2>Glass Ravine</h2></div><span>1V1</span></div></aside>
      </div>
      <footer className="menu-footer"><div><button onClick={()=>setModal('archive')}>Tech archive</button><button onClick={()=>setModal('replays')}>Replays {profile.history.length>0&&<b>{profile.history.length}</b>}</button><button onClick={()=>setModal('settings')}>Settings</button><button onClick={()=>setModal('credits')}>Credits</button></div><span>SHARDFRONT <b>/</b> FIELD BUILD 01</span></footer>
    </main>}
    {screen==='match'&&s&&!s.menuScene&&<HUD s={s} open={togglePause}/>}
    {screen==='result'&&s&&<Result s={s} onMenu={menu} onRematch={rematch} onReplay={()=>start(false,s.cfg.replay??pickReplay(s))}/>}
    {(modal==='pause'||modal==='settings')&&<Modal title={modal==='pause'?'Operation paused':'Settings'} close={modal==='pause'?togglePause:()=>setModal(null)}>
      <div className="settings">
        <label>Master volume <input aria-label="Master volume" type="range" min="0" max="1" step=".01" value={profile.settings.volume} onChange={e=>setting('volume',Number(e.target.value))}/><b>{Math.round(profile.settings.volume*100)}%</b></label>
        <label>Camera pan speed <input aria-label="Camera pan speed" type="range" min=".45" max="2" step=".05" value={profile.settings.pan} onChange={e=>setting('pan',Number(e.target.value))}/><b>{profile.settings.pan.toFixed(2)}×</b></label>
        <label>Edge scrolling <input type="checkbox" checked={profile.settings.edge} onChange={e=>setting('edge',e.target.checked)}/></label>
        <label>Reduced motion <input type="checkbox" checked={profile.settings.motion} onChange={e=>setting('motion',e.target.checked)}/></label>
        <label>Navigation and performance overlay <input type="checkbox" checked={profile.settings.debug} onChange={e=>setting('debug',e.target.checked)}/></label>
        {modal==='pause'&&s&&<label>Simulation pace <select aria-label="Simulation pace" value={s.speed} onChange={e=>{s.speed=Number(e.target.value);s.notify()}}><option value=".5">0.5×</option><option value="1">1×</option><option value="2">2×</option><option value="4">4×</option></select></label>}
      </div>
      <div className="control-help"><h3>FIELD CONTROLS</h3><p><kbd>LMB</kbd> select / drag box <kbd>RMB</kbd> contextual order <kbd>SHIFT</kbd> queue</p><p><kbd>↑↓←→</kbd> pan <kbd>MMB</kbd> drag <kbd>WHEEL</kbd> zoom <kbd>F</kbd> focus</p><p><kbd>CTRL + 1–9</kbd> assign group <kbd>1–9</kbd> recall <kbd>F2</kbd> select army</p><p><kbd>B</kbd> build <kbd>A</kbd> attack move <kbd>Q</kbd> ability <kbd>R</kbd> rally</p></div>
      {modal==='pause'&&<div className="dialog-actions"><button className="primary" onClick={togglePause}>RESUME <span>↗</span></button><button className="secondary" onClick={menu}>MAIN MENU</button></div>}
    </Modal>}
    {modal==='archive'&&<Modal title="Tech archive" close={()=>setModal(null)}>
      <div className="difficulty archive-tabs">{(['helix','chorus'] as Faction[]).map(f=><button className={archiveFaction===f?'selected':''} key={f} onClick={()=>setArchiveFaction(f)}>{FACTIONS[f].name}</button>)}</div>
      <div className="archive"><div className="archive-list">{roster.map(role=><button key={role} className={role===archiveRole?'selected':''} onClick={()=>setArchiveRole(role)}>{icons[role]} &nbsp; {getDef(archiveFaction,role).name}</button>)}</div><div className="archive-detail"><Portrait faction={archiveFaction} role={archiveRole}/><h3>{ad.name}</h3><p>{ad.detail}</p><p className="micro">{ad.hp} HP · {ad.ore} PRISM · {ad.flux} FLUX · {ad.time}s</p>{ad.damage&&<p className="micro">{ad.damage} DAMAGE / {ad.range} RANGE / {ad.period}s CYCLE</p>}{ad.needs&&<p>Requires {getDef(archiveFaction,ad.needs).name}.</p>}</div></div>
    </Modal>}
    {modal==='replays'&&<Modal title="Match replays" close={()=>setModal(null)}>
      <div className="replay-list">{profile.history.length?profile.history.map((r,i)=><button key={i} onClick={()=>start(false,r)}><span>{r.winner===0?'Victory':'Defeat'} · {FACTIONS[r.faction].name}</span><b>{clock(r.tick)} ↗</b></button>):<p>Finish an operation to save a replay on this device.</p>}</div>
    </Modal>}
    {modal==='credits'&&<Modal title="Credits" close={()=>setModal(null)}><div className="credits"><p>Shardfront is an original strategy game built for Oneshot Arcade.</p><p>Models, terrain, effects, interface, and synthesized audio were made for Glass Ravine.</p><p>Built with TypeScript, Three.js, and React.</p></div></Modal>}
    {(error||s?.lostContext)&&<div className="overlay"><section className="fault" role="alert"><Insignia large/><h2>Graphics unavailable</h2><p>{error||'The graphics context was interrupted. Reload to start a fresh operation.'}</p><button className="primary" onClick={()=>location.reload()}>RELOAD SHARDFRONT <span>↗</span></button></section></div>}
  </>;
}
createRoot(document.getElementById('root')!).render(<App/>);
