import React, { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import { createRoot } from 'react-dom/client';
import { kits, supportNames, teams, tiers, weapons } from './content';
import { Runtime, type Frame, type Settings } from './runtime';
import { levelOf, matchXp, type Actor, type Difficulty, type Match, type Rules } from './simulation';
import './style.css';

type Profile = { xp:number; matches:number; wins:number; kills:number; shots:number; hits:number };
const zero:Profile={xp:0,matches:0,wins:0,kills:0,shots:0,hits:0};
const modes=[
  {label:'Quick drill', detail:'12 ELIMS / 3 MIN', target:12, seconds:180},
  {label:'Full match', detail:'75 ELIMS / 8 MIN', target:75, seconds:480},
];
const load=(key:string):unknown=>{ try {return JSON.parse(localStorage.getItem('breachline.'+key)??'null');} catch {return null;} };
const save=(key:string,value:unknown)=>{try{localStorage.setItem('breachline.'+key,JSON.stringify(value));} catch { /* Play remains available when storage is blocked. */ }};
function object(v:unknown):Record<string,unknown> {return v && typeof v==='object'?v as Record<string,unknown>:{};}
function loadProfile():Profile {
  const p=object(load('profile'));
  return Object.fromEntries(Object.keys(zero).map(k=>[k,typeof p[k]==='number'&&Number.isFinite(p[k])&&p[k]>=0?Math.floor(p[k]):0])) as Profile;
}
const numeric=(v:unknown, fallback:number,min:number,max:number)=>typeof v==='number'&&Number.isFinite(v)?Math.min(max,Math.max(min,v)):fallback;
function readSettings():Settings {
  const s=object(load('settings'));
  return {fov:numeric(s.fov,90,75,110),sensitivity:numeric(s.sensitivity,1,.1,10),volume:numeric(s.volume,.55,0,1),
    quality:s.quality==='Performance'?'Performance':'Sharp',motion:s.motion!==false};
}
const pad=(n:number)=>String(Math.floor(n)).padStart(2,'0');
function clock(n:number) { const v=Math.ceil(n); return pad(v/60)+':'+pad(v%60); }
const accuracy=(a:Pick<Actor,'shots'|'hits'>)=>a.shots?Math.round(a.hits/a.shots*100)+'%':'–';
function Logo({small=false}:{small?:boolean}) {
  return <div className={'logo'+(small?' logo-small':'')}><i aria-hidden="true"><b/><b/><b/></i><span>BREACH<span>LINE</span></span></div>;
}
function Key({children}:{children:ReactNode}) {return <kbd>{children}</kbd>;}
function Glyph({name}:{name: 'scope'|'cross'|'pulse'|'pod'|'charge'|'probe'|'chevron'|'arrow'|'target'}) {
  const paths={
    scope:'M8 3H3v5m13-5h5v5m0 8v5h-5M3 16v5h5m4-13v8m-4-4h8',
    cross:'M10 3h4v7h7v4h-7v7h-4v-7H3v-4h7z',
    pulse:'M2 12h5l3-7 4 14 3-7h5',
    pod:'M3 8l9-5 9 5v8l-9 5-9-5zM3 8l9 5 9-5m-9 5v8',
    charge:'M7 8h10l3 5-3 7H7l-3-7zM10 8V4h5l2 2m-9 7h8',
    probe:'M12 3l6 8-6 10-6-10zm-4 8h8m-4-8v18',
    chevron:'M7 16l5-8 5 8',
    arrow:'M4 12h15m-6-6l6 6-6 6',
    target:'M12 2v4m0 12v4M2 12h4m12 0h4M6 12a6 6 0 1 0 12 0 6 6 0 1 0-12 0',
  };
  return <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="square" aria-hidden="true"><path d={paths[name]}/></svg>;
}
function KitPicker({kit,onChange}:{kit:number;onChange:(n:number)=>void}) {
  return <div className="kit-list" aria-label="Loadout">{kits.map((label,i)=><button key={label} className={'kit '+(i===kit?'selected':'')} type="button" onClick={()=>onChange(i)} aria-pressed={i===kit}>
    <span className="kit-no">0{i+1}</span><span className="kit-label">{label}</span><span className="kit-name">{weapons[i].name}</span></button>)}</div>;
}
function SettingsBox({value,update}:{value:Settings;update:(s:Settings)=>void}) {
  function slider(title:string,key:'fov'|'sensitivity'|'volume',min:number,max:number,step:number,display:string) {
    return <label className="setting"><span>{title}</span><input type="range" min={min} max={max} step={step} value={value[key]} onChange={e=>update({...value,[key]:Number(e.target.value)})}/><b>{display}</b></label>;
  }
  return <div className="settings">
    {slider('Field of view','fov',75,110,1,value.fov+'°')}
    {slider('Mouse sensitivity','sensitivity',.1,10,.1,value.sensitivity.toFixed(1))}
    {slider('Master volume','volume',0,1,.01,Math.round(value.volume*100)+'%')}
    <label className="setting"><span>Graphics</span><select value={value.quality} onChange={e=>update({...value,quality:e.target.value as Settings['quality']})}><option>Sharp</option><option>Performance</option></select></label>
    <label className="setting"><span>View bob</span><input type="checkbox" checked={value.motion} onChange={e=>update({...value,motion:e.target.checked})}/></label>
  </div>;
}
const controlList=[
  ['W A S D','Move'],['Mouse','Look'],['LMB','Fire'],['RMB','Aim down sights'],['Shift','Sprint'],['Ctrl / C','Crouch (hold / toggle)'],
  ['Space','Jump or climb nearby low cover'],['R','Reload'],['1 / 2 / Wheel','Switch weapon'],['F','Close strike'],['G','Flux charge'],
  ['Q','Signal probe'],['3 / 4','Select / deploy support'],['Tab','Scoreboard'],['M','Change kit during respawn'],['Esc','Pause'],
];
function ControlsList() {
  return <div className="control-list">{controlList.map(([key,label])=><div key={key}><Key>{key}</Key><span>{label}</span></div>)}</div>;
}
function Lobby({kit,choose,settings,change,profile,launch}:{kit:number;choose:(n:number)=>void;settings:Settings;change:(s:Settings)=>void;profile:Profile;launch:(rules:Rules)=>void}) {
  const [tab,setTab]=useState('Practice'),[mode,setMode]=useState(0),[difficulty,setDifficulty]=useState<Difficulty>('Operator');
  const w=weapons[kit];
  return <main className="lobby">
    <header className="lobby-nav"><Logo small/><nav aria-label="Main navigation">{['Practice','Loadouts','Profile','Settings'].map(t=><button type="button" className={tab===t?'current':''} key={t} onClick={()=>setTab(t)}>{t}</button>)}</nav><div className="profile-pill"><Glyph name="chevron"/> <span>LOCAL PROFILE</span><strong>LV {pad(levelOf(profile.xp))}</strong></div></header>
    <div className="lobby-main">
      {tab==='Practice'&&<>
        <div className="eyeline"><i/> PRACTICE / 6V6 TEAM CLASH</div>
        <h1>BREACH<span>LINE</span><b>.</b></h1>
        <p className="lobby-copy">Fight for control of an evacuated island relay. Choose a kit, lead your squad, and turn eliminations into Momentum.</p>
        <label className="mini-label">MATCH RULES</label>
        <div className="presets">{modes.map((m,i)=><button type="button" key={m.label} className={i===mode?'selected':''} onClick={()=>setMode(i)} aria-pressed={mode===i}><strong>{m.label}</strong><span>{m.detail}</span></button>)}</div>
        <div className="select-row"><label htmlFor="difficulty">BOT DIFFICULTY</label><select id="difficulty" value={difficulty} onChange={e=>setDifficulty(e.target.value as Difficulty)}><option>Cadet</option><option>Operator</option><option>Elite</option></select></div>
        <label className="mini-label">DEPLOYMENT KIT</label>
        <KitPicker kit={kit} onChange={choose}/>
        <button className="primary launch" onClick={()=>launch({...modes[mode],difficulty})}>Deploy to K-17 <Glyph name="arrow"/></button>
      </>}
      {tab==='Loadouts'&&<>
        <div className="eyeline"><i/> TIDELINE ARMORY</div><h2>Loadouts</h2>
        <KitPicker kit={kit} onChange={choose}/>
        <div className="detail-panel"><small>{w.role.toUpperCase()}</small><h3>{w.name}</h3><p>{w.description}</p>
          <div className="weapon-stats"><span>MAGAZINE <strong>{w.mag}</strong></span><span>RATE <strong>{w.rpm} RPM</strong></span><span>FALLOFF START <strong>{w.range} M</strong></span></div>
          <div className="equipment-summary"><span>P9 Relay sidearm</span><span>Flux charge</span><span>Signal probe</span></div>
        </div>
        <button className="primary launch" onClick={()=>setTab('Practice')}>Back to Practice <Glyph name="arrow"/></button>
      </>}
      {tab==='Profile'&&<>
        <div className="eyeline"><i/> FIELD RECORD</div><h2>Profile</h2>
        <div className="detail-panel"><small>LOCAL PROGRESSION</small><h3>Level {pad(levelOf(profile.xp))}</h3><p>{profile.xp.toLocaleString()} lifetime XP</p>
          <div className="xpbar"><i style={{width:(levelOf(profile.xp)===30?100:(profile.xp%500)/5)+'%'}}/></div>
          <div className="weapon-stats"><span>MATCHES<strong>{profile.matches}</strong></span><span>WINS<strong>{profile.wins}</strong></span><span>ELIMINATIONS<strong>{profile.kills}</strong></span><span>ACCURACY<strong>{accuracy(profile)}</strong></span></div>
        </div>
      </>}
      {tab==='Settings'&&<>
        <div className="eyeline"><i/> OPERATOR PREFERENCES</div><h2>Settings</h2>
        <SettingsBox value={settings} update={change}/><h3 className="control-title">Controls</h3><ControlsList/>
      </>}
    </div>
    <div className="map-caption"><i/><div><span>NORTH ATLANTIC / SITE K-17</span><strong>Relay Station</strong></div></div>
    <footer className="lobby-footer"><span>OFFLINE BOT MATCH</span><span>KEYBOARD + MOUSE</span></footer>
  </main>;
}

function ScoreRows({players,team}:{players:Actor[];team:0|1}) {
  return <section className={'team-table team-'+team}>
    <h3>{teams[team].name}<span>{players.filter(a=>a.team===team).reduce((n,a)=>n+a.kills,0)}</span></h3>
    <table><thead><tr><th scope="col">OPERATOR</th><th scope="col">K</th><th scope="col">D</th><th scope="col">A</th></tr></thead><tbody>
    {players.filter(a=>a.team===team).sort((a,b)=>b.kills-a.kills||b.assists-a.assists||a.deaths-b.deaths).map(a=><tr className={a.id===0?'you':''} key={a.id}><th scope="row">{a.name}</th><td>{a.kills}</td><td>{a.deaths}</td><td>{a.assists}</td></tr>)}
    </tbody></table>
  </section>;
}
function Scoreboard({game}:{game:Match}) {
  return <div className="table-grid"><ScoreRows players={game.players} team={0}/><ScoreRows players={game.players} team={1}/></div>;
}
function Bearing({yaw}:{yaw:number}) {
  const degrees=Math.round(((yaw*180/Math.PI)%360+360)%360)%360;
  const cardinal=['N','NE','E','SE','S','SW','W','NW'][Math.round(degrees/45)%8];
  return <div className="bearing"><i/><b>{cardinal}</b><span>{String(degrees).padStart(3,'0')}°</span><i/></div>;
}
function Hud({frame,radar}:{frame:Frame;radar:(node:HTMLCanvasElement|null)=>void}) {
  const g=frame.game!, a=g.player, gun=a.guns[a.slot], w=weapons[gun.id], alive=a.hp>0;
  const now=g.time, flash=now-frame.hit.time<.19, hurt=now-frame.damage.time<.55;
  const cue=frame.cue&&now-frame.cue.time<2.4?frame.cue:null;
  const danger=alive?(1-a.hp/100)*.65:.85;
  return <div className={'hud '+(!alive?'down':'')} aria-label="Match HUD">
    <div className="vignette" style={{opacity:danger}}/>
    <section className="radar" aria-label="Minimap"><div className="radar-label"><Glyph name="scope"/> <span>K–17 / RELAY STATION</span></div><canvas ref={radar} width="288" height="288"/><span className="radar-caption"><i/> TIDELINE SIGNAL</span></section>
    <section className="match-top" aria-label="Match score">
      <div className="match-head"><span/><b>{g.phase==='overtime'?'OVERTIME':'TEAM CLASH'}</b><span/></div>
      <div className="scorebar"><div className="score-tide"><span>{teams[0].call}</span><b>{g.score[0]}</b><i style={{width:Math.min(100,g.score[0]/g.rules.target*100)+'%'}}/></div><div className="timer">{g.phase==='warmup'?'--:--':clock(g.remaining)}</div><div className="score-vang"><b>{g.score[1]}</b><span>{teams[1].call}</span><i style={{width:Math.min(100,g.score[1]/g.rules.target*100)+'%'}}/></div></div>
      <Bearing yaw={a.yaw}/>
    </section>
    <aside className="feed" aria-label="Elimination feed">{frame.feed.filter(e=>now-e.time<5).map(e=><div key={e.key}><b className={'team-text-'+g.players[e.actor].team}>{g.players[e.actor].name}</b><Glyph name={e.head?'target':'chevron'}/><span>{e.weapon.split(' ')[0]}</span><b className={'team-text-'+g.players[e.target].team}>{g.players[e.target].name}</b></div>)}</aside>
    {alive&&g.phase!=='warmup'&&<>
      {a.aim<.72&&!a.sprint&&<div className="crosshair" style={{'--gap':(5+gun.bloom*3.8+Math.hypot(a.vx,a.vz)*.38)+'px'} as React.CSSProperties}><i/><i/><i/><i/><b/></div>}
      {flash&&<div className={'hitmark '+(frame.hit.dead?'kill':frame.hit.head?'head':'')}><i/><i/><i/><i/></div>}
      {hurt&&<div className="damage-dial" style={{transform:'translate(-50%,-50%) rotate('+frame.damage.angle+'rad)'}}><i/></div>}
      {cue&&<div className="combat-cue"><strong>{cue.title}</strong><span>{cue.detail}</span></div>}
      {gun.reloadEnd>0&&<div className="reload-cue">RELOADING<i><b style={{width:(Math.max(0,1-(gun.reloadEnd-now)/w.reload)*100)+'%'}}/></i></div>}
      {gun.ammo===0&&gun.reloadEnd===0&&<div className="reload-cue"><Key>R</Key> RELOAD</div>}
    </>}
    <div className="hud-left">
      <div className="vitals"><div className="hud-eyeline"><Glyph name="cross"/> OPERATOR VITALS</div><div className="hp-line"><strong>{Math.ceil(a.hp)}</strong><div className="hp-meta"><small>{a.sprint?'SPRINTING':a.crouch?'CROUCHED':'HEALTH'}</small><div className="hp-ticks">{Array.from({length:10},(_,i)=><i key={i} className={a.hp>(i*10)?'lit':''}/>)}</div></div></div></div>
      <div className="hud-tip"><Key>TAB</Key> SCOREBOARD</div>
    </div>
    <div className="momentum">
      <div className="momentum-head"><span>MOMENTUM</span><b>{a.streak.toFixed(a.streak%1?1:0)} / 8</b></div>
      <div className="momentum-line"><i style={{width:Math.min(100,a.streak/8*100)+'%'}}/></div>
      <div className="rewards">{tiers.map((n,i)=><div key={n} title={supportNames[i]} className={(g.available[i]?'ready ':'')+(g.support===i?'picked':'')}><Glyph name={i===0?'scope':i===1?'pod':'pulse'}/><b>{n}</b></div>)}</div>
      <div className="support-keys">{g.available.some(Boolean)?<><Key>3</Key> SELECT <Key>4</Key> DEPLOY</>:<span>ELIMINATIONS BUILD MOMENTUM</span>}</div>
    </div>
    <div className="hud-right">
      <div className="hud-eyeline">{w.role.toUpperCase()} <i className="feed-pip"/></div>
      <div className="ammo"><strong className={gun.ammo<5?'warm':''}>{pad(gun.ammo)}</strong><i/><span>{gun.reserve}</span></div>
      <div className="gun-label"><Key>{a.slot+1}</Key> {w.name.toUpperCase()}</div>
      <div className="utility"><span className={!a.probe?'spent':''}><Key>Q</Key><Glyph name="probe"/> {a.probe?1:0}</span><span className={!a.frag?'spent':''}><Key>G</Key><Glyph name="charge"/> {a.frag?1:0}</span></div>
    </div>
    {g.phase==='warmup'&&<div className="warmup"><span>TIDELINE DEPLOYMENT</span><strong>{Math.ceil(g.remaining)}</strong><b>RELAY STATION / K–17</b></div>}
    {!alive&&<Recap game={g}/>}
    {frame.scoreboard&&<div className="score-overlay"><div className="score-panel"><div className="eyeline"><i/> LIVE SCOREBOARD</div><Scoreboard game={g}/></div></div>}
  </div>;
}
function Recap({game}:{game:Match}) {
  const a=game.player, h=a.damage.at(-1);
  return <div className="recap">
    <div className="eyeline"><i/> FIELD RECAP</div><h2>Operator down</h2>
    {h&&<><p><strong>{game.players[h.source].name}</strong><span>{h.weapon} / {Math.round(h.range)} m</span></p>
      <div className="hit-history" aria-label="Most recent damage hits">{a.damage.slice(-7).map((hit,i)=><span key={i} title={hit.weapon}>{Math.ceil(hit.value)}</span>)}</div></>}
    <div className="respawn-row"><span>REDEPLOY IN <b>{Math.max(0,a.respawn-game.time).toFixed(1)}S</b></span><span><Key>M</Key> CHANGE KIT</span></div>
  </div>;
}
function Pause({frame,runtime,kit,choose,settings,change}:{frame:Frame;runtime:Runtime;kit:number;choose:(n:number)=>void;settings:Settings;change:(s:Settings)=>void}) {
  const [page,setPage]=useState('Field');
  return <section className="overlay">
    <div className="dialog"><div className="eyeline"><i/> LOCAL MATCH</div>
      <h2>{frame.showLoadout?'Select next kit':'Match paused'}</h2>
      {frame.lockError&&<p className="warm">Mouse capture was refused. Select Resume to try again.</p>}
      {frame.showLoadout?<KitPicker kit={kit} onChange={choose}/>:<>
        <div className="tabs">{['Field','Settings'].map(p=><button key={p} className={page===p?'current':''} onClick={()=>setPage(p)}>{p}</button>)}</div>
        {page==='Field'?<ControlsList/>:<SettingsBox value={settings} update={change}/>}
      </>}
      <div className="dialog-buttons"><button className="primary" onClick={()=>runtime.resume()}>Resume <Glyph name="arrow"/></button><button className="secondary" onClick={()=>runtime.lobby()}>Return to lobby</button></div>
    </div>
  </section>;
}
function Results({game,again,lobby}:{game:Match;again:()=>void;lobby:()=>void}) {
  const a=game.player, won=game.winner===0;
  return <main className="overlay results">
    <div className="result-panel"><div className="eyeline"><i/> AFTER ACTION / RELAY STATION K–17</div>
      <div className="result-head"><h1>{won?'Victory':game.winner===null?'Draw':'Defeat'}</h1><div><span>{game.score[0]}</span><i>/</i><span>{game.score[1]}</span></div></div>
      <div className="metrics"><div><span>MATCH XP</span><b>+{matchXp(a,won)}</b></div><div><span>ACCURACY</span><b>{accuracy(a)}</b></div><div><span>BEST MOMENTUM</span><b>{a.best}</b></div></div>
      <Scoreboard game={game}/>
      <div className="dialog-buttons"><button className="primary" onClick={again}>Play again <Glyph name="arrow"/></button><button className="secondary" onClick={lobby}>Return to lobby</button></div>
    </div>
  </main>;
}
function App() {
  const canvas=useRef<HTMLCanvasElement>(null), live=useRef<Runtime|null>(null);
  const [frame,setFrame]=useState<Frame|null>(null),[settings,setSettings]=useState<Settings>(readSettings);
  const [profile,setProfile]=useState<Profile>(loadProfile),[kit,setKit]=useState(()=>Math.floor(numeric(load('kit'),0,0,2)));
  const stats=useRef(profile);
  useEffect(()=>{
    if(!canvas.current) return;
    const runtime=new Runtime(canvas.current,readSettings(),setFrame,g=>{
      const a=g.player, won=g.winner===0, p=stats.current;
      const updated={xp:p.xp+matchXp(a,won),matches:p.matches+1,wins:p.wins+Number(won),kills:p.kills+a.kills,shots:p.shots+a.shots,hits:p.hits+a.hits};
      stats.current=updated;setProfile(updated);save('profile',updated);
    });
    live.current=runtime;
    return ()=>{runtime.dispose();live.current=null;};
  },[]);
  const radar=useCallback((node:HTMLCanvasElement|null)=>live.current?.setRadar(node),[]);
  const choose=(n:number)=>{setKit(n);save('kit',n);live.current?.setKit(n);};
  const change=(s:Settings)=>{setSettings(s);save('settings',s);live.current?.setSettings(s);};
  const g=frame?.game;
  return <>
    <canvas className="world" ref={canvas} aria-label="Breachline three-dimensional game view" />
    {frame?.error?<section className="overlay"><div className="dialog"><Logo small/><h2>Rendering unavailable</h2><p>{frame.error}</p><button className="primary" onClick={()=>location.reload()}>Reload</button></div></section>
      :!g?<Lobby kit={kit} choose={choose} profile={profile} settings={settings} change={change} launch={r=>live.current?.launch(r,kit)}/>
      :g.phase==='results'?<Results game={g} again={()=>live.current?.launch(g.rules,kit)} lobby={()=>live.current?.lobby()}/>
      :<><Hud frame={frame} radar={radar}/>{frame.paused&&live.current&&<Pause frame={frame} runtime={live.current} kit={kit} choose={choose} settings={settings} change={change}/>}</>}
  </>;
}
createRoot(document.getElementById('root')!).render(<App/>);
