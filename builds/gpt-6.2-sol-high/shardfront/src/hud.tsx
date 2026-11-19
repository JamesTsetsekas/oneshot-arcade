import {useState} from 'react';
import {ABILITIES,BUILD,BUILD_KEYS,FACTIONS,getDef,UPGRADE} from './data.ts';
import type {Role} from './data.ts';
import {ALLY,ENEMY} from './render.ts';
import type {Session} from './session.ts';
import {MAIN} from './world.ts';
import {Brand,clock,Glyph,icons,MapPanel,Portrait} from './widgets.tsx';
type Action={label:string;icon:string;key?:string; detail:string;ore?:number;flux?:number;disabled?:boolean;chosen?:boolean;run:()=>void};
function CommandTile({a}:{a:Action}){
  const [tip,setTip]=useState<{left:number;bottom:number}|null>(null);
  const show=(button:HTMLButtonElement)=>{const r=button.getBoundingClientRect();setTip({left:Math.min(r.left,window.innerWidth-248),bottom:window.innerHeight-r.top+9})};
  return <button className={'command-tile'+(a.chosen?' chosen':'')+(a.disabled?' blocked':'')} aria-label={a.label} aria-disabled={a.disabled||undefined}
    onFocus={e=>show(e.currentTarget)} onBlur={()=>setTip(null)} onMouseEnter={e=>show(e.currentTarget)} onMouseLeave={()=>setTip(null)}
    onClick={()=>{if(!a.disabled){a.run();setTip(null)}}}>
    <span className="tile-icon">{a.icon}</span>{a.key&&<kbd>{a.key}</kbd>}<span className="tile-name">{a.label}</span>
    {(a.ore!==undefined||a.flux!==undefined)&&<span className="tile-cost">{!!a.ore&&<span className="ore-text">{a.ore}</span>}{!!a.flux&&<span className="flux-text">{a.flux}</span>}</span>}
    {tip&&<span className="tooltip" style={tip}><strong>{a.label}</strong><span>{a.detail}</span></span>}
  </button>;
}
function actions(s:Session):Action[]{
  const e=s.first(),sim=s.sim,side=sim.sides[0],f=s.cfg.faction;
  if(!e||e.side!==0||s.cfg.replay)return [];
  const d=sim.def(e);
  const mode=(label:string,icon:string,key:string,m:Session['mode'],detail:string):Action=>({label,icon,key,detail,chosen:s.mode===m,run:()=>s.changeMode(m)});
  const act=(label:string,icon:string,key:string,kind:'stop'|'hold'|'upgrade'|'ability'|'cancel',detail:string):Action=>({label,icon,key,detail,run:()=>s.issue({kind})});
  if(!sim.ready(e))return [act('Cancel build','×','','cancel','Refund 75% of the original cost.')];
  if(s.mode==='palette'||s.mode==='build'){
    return BUILD.map((role,i)=>{
      const bd=getDef(f,role),needs=bd.needs&&!sim.has(0,bd.needs);
      return {label:bd.name,icon:icons[role],key:BUILD_KEYS[i],ore:bd.ore,flux:bd.flux,chosen:s.building===role,disabled:!!needs||side.ore<bd.ore||side.flux<bd.flux,
        detail:(needs?'Requires '+getDef(f,bd.needs!).name+'. ':'')+bd.detail+' Build time '+bd.time+'s.',run:()=>s.changeMode('build',role)};
    });
  }
  if(d.train){
    const list=d.train.map((role,i)=>{
      const rd=getDef(f,role),needs=rd.needs&&!sim.has(0,rd.needs);
      return {label:rd.name,icon:icons[role],key:'N'+(i+1),ore:rd.ore,flux:rd.flux,disabled:!!needs||side.ore<rd.ore||side.flux<rd.flux||e.queue.length>=6,
        detail:(needs?'Requires '+getDef(f,rd.needs!).name+'. ':'')+rd.detail+' '+rd.time+'s · '+rd.supply+' supply',run:()=>s.issue({kind:'train',role})};
    });
    return [...list,mode('Set rally','⚑','R','rally','Set an arrival point for new units.'),...(e.queue.length?[act('Cancel last','×','','cancel','Refund the last queued order.')]:[])];
  }
  if(e.role==='tech')return [
    {...act('Combat systems','⬆','','upgrade','Improve attack damage by 10% and reduce damage received by 8%.'),ore:UPGRADE.ore,flux:UPGRADE.flux,disabled:!!side.stats.upgrade||!!e.queue.length||side.ore<UPGRADE.ore||side.flux<UPGRADE.flux},
    ...(e.queue.length?[act('Cancel','×','','cancel','Refund the queued upgrade.')]:[])
  ];
  if(!d.speed)return [];
  const isWorker=[...s.selection].some(id=>sim.entities.get(id)?.role==='worker');
  const as=[mode('Attack move','⌖','A','advance','Advance to a point and engage enemy contacts.'),act('Stop','■','S','stop','End current and queued orders.'),act('Hold','◇','H','hold','Stand ground and only attack targets in range.'),mode('Patrol','↔','P','patrol','Patrol between here and a waypoint.')];
  if(isWorker)as.unshift(mode('Construction','⬡','B','palette','Open the construction palette.'));
  else if(ABILITIES[e.role])as.push(act(e.role==='line'?(f==='helix'?(e.brace?'Unbrace':'Brace'):'Surge'):'Scan pulse','ϟ','Q','ability',ABILITIES[e.role]!.detail));
  as.push(mode('Guard','⊢','G','guard','Follow and protect a friendly target.'));
  return as;
}
const training:[keyof Session['sim']['practice'],string,string][]=[
  ['select','Select a unit','Click a worker beside your relay.'],
  ['move','Move a unit','Right-click open terrain to move there.'],
  ['gather','Collect Prism Ore','Select a worker and right-click a teal mineral seam.'],
  ['build','Build a production structure','With a worker selected, press B then A. Place the foundation on clear ground.'],
  ['produce','Train a combat unit','Select the finished production structure and queue a basic attacker.'],
  ['group','Assign a control group','Select a combat unit and press Ctrl + 1. Press 1 to reselect it.'],
  ['ability','Activate a faction ability','Select a scout or basic attacker and press Q. Abilities cost Flux.'],
  ['advance','Issue an attack move','Select your force, press A, then click a position or the minimap.']
];
export function HUD({s,open}:{s:Session;open:()=>void}){
  const sim=s.sim,side=sim.sides[0],e=s.first(),d=e&&sim.def(e),workers=sim.list(0,'worker'),idle=workers.filter(w=>!w.orders.length).length;
  const supply=sim.used(0),cap=sim.cap(0),queue=e?.side===0?e.queue:[],f=s.cfg.faction;
  const army=sim.list(0).filter(u=>sim.def(u).speed&&u.role!=='scout'&&u.role!=='worker').length;
  const cmd=actions(s), selected=[...s.selection].map(id=>sim.entities.get(id)).filter(v=>!!v);
  const step=training.findIndex(([key])=>!sim.practice[key]);
  return <div className="hud">
    <header className="topbar">
      <div className="hud-logo"><Brand/><button className="icon-button pause-icon" aria-label="Pause and settings" onClick={open}>Ⅱ</button></div>
      <div className="mission"><span className="live-dot"/><div><strong>{s.cfg.replay?'REPLAY · GLASS RAVINE':'GLASS RAVINE'}</strong><small>{s.cfg.replay?'RECORDED OPERATION':'DESTROY THE ENEMY RELAY'}</small></div></div>
      <div className="resources">
        <div title="Prism Ore" aria-label={'Prism Ore '+side.ore}><Glyph name="ore"/><div><small>PRISM</small><strong>{side.ore}</strong></div></div>
        <div title="Flux" aria-label={'Flux '+side.flux}><Glyph name="flux"/><div><small>FLUX</small><strong>{side.flux}</strong></div></div>
        <div title={'Supply · '+sim.pending(0)+' queued'} className={supply>=cap?'supply-block':''}><Glyph name="supply"/><div><small>SUPPLY</small><strong>{supply}<em>/{cap}</em></strong></div></div>
        <div className="match-time" aria-label="Match time"><small>ELAPSED</small><strong>{clock(sim.tick)}</strong></div>
      </div>
    </header>
    <div className="feed">
      {s.cfg.tutorial&&!s.cfg.replay&&<div className="training"><small>FIELD TRAINING <b>{step<0?'08':String(step+1).padStart(2,'0')} / 08</b></small><strong>{step<0?'Destroy the enemy relay':training[step][1]}</strong><p>{step<0?'Grow your army, cross the ravine, and attack enemy headquarters.':training[step][2]}</p></div>}
      {s.log.slice(0,3).map((ev,i)=><button key={ev.tick+'-'+i} className={'feed-row '+ev.kind} onClick={()=>{if(ev.at)s.view.center(ev.at)}}><span>{ev.kind==='alert'?'!':ev.kind==='capture'?'◇':'+'}</span><strong>{ev.text}</strong><small>{clock(ev.tick)}</small></button>)}
    </div>
    {s.view.showDebug&&<div className="debug" aria-label="Performance diagnostics">{Math.round(s.fps)} FPS · {s.ms.toFixed(1)} ms<br/>{sim.entities.size} entities · {s.view.gl.info.render.calls} draws<br/>20 Hz · #{sim.hash()}<br/>{s.ai.state} · visible {sim.visible[0].size}</div>}
    <div className="field-meta"><span className="north">↑ N</span><span>{Math.round(s.view.focus.x)} / {Math.round(s.view.focus.z)}</span><span>SECTOR 07</span></div>
    <div className="deck-wrap">
      <div className="mode-line">
        {s.feedback&&performance.now()<s.feedbackUntil?<span className="warning">▲ {s.feedback}</span>:s.mode&&s.mode!=='palette'?<span>{s.mode==='build'?(s.placement||'Place a foundation'):(s.mode==='advance'?'Attack move':s.mode)+' · choose a destination'} <kbd>ESC</kbd></span>:null}
      </div>
      <div className="deck">
        <section className="panel map-panel">
          <div className="panel-title"><span>TACTICAL MAP</span><button title="Center on starting relay" onClick={()=>s.view.center({x:MAIN[0].x+7,z:MAIN[0].z-2})}>HOME ↗</button></div>
          <MapPanel s={s}/>
          <div className="map-legend"><span><i/> FRIENDLY</span><span><i/> HOSTILE</span></div>
        </section>
        <section className="panel select-panel">
          <div className="panel-title"><span>{e?(e.side===0?'SELECTION':'ENEMY CONTACT'):'FIELD COMMAND'}</span><span className="panel-code">{e?(selected.length>1?selected.length+' ENTITIES':'ID / '+String(e.id).padStart(3,'0')):FACTIONS[f].name.toUpperCase()}</span></div>
          <div className="select-body">
            {e&&d?<><Portrait faction={sim.factions[e.side]} role={e.role}/>
              <div className="selection-data"><span className="micro">{selected.length>1?'FORMATION · '+selected.length+' SELECTED':d.speed?(e.role==='worker'?'ECONOMY UNIT':d.armored?'ARMORED UNIT':'MOBILE UNIT'):'INSTALLATION'}</span><h2>{d.name}</h2>
                <div className="hp-label"><span>INTEGRITY</span><b>{Math.ceil(sim.hp[e.id])} <em>/ {d.hp}</em></b></div>
                <div className="hp-track"><i style={{width:Math.max(0,sim.hp[e.id]/d.hp*100)+'%',background:e.side===0?ALLY:ENEMY}}/></div>
                {queue.length? <div className="queue" aria-label="Production queue">{queue.map((q,i)=>{
                  const blocked=q.role!=='upgrade'&&i===0&&supply+(getDef(f,q.role).supply??0)>cap;
                  const name=q.role==='upgrade'?'Combat systems':getDef(f,q.role).name;
                  return <span key={i} className={blocked?'blocked':''} title={name+(blocked?' · supply blocked':'')}><i style={{width:(1-q.left/q.total)*100+'%'}}/>{q.role==='upgrade'?'⬆':icons[q.role]}</span>
                })}<small>{queue[0].role!=='upgrade'&&supply+(getDef(f,queue[0].role).supply??0)>cap?'SUPPLY BLOCKED':Math.ceil(queue[0].left/20)+'s'}</small></div>
                :selected.length>1?<div className="formation">{[...new Set(selected.map(u=>u.role))].map(role=><button key={role} className={e.role===role?'current':''} title={getDef(f,role).name} onClick={()=>{s.activeRole=role;s.notify()}}>{icons[role]} {selected.filter(u=>u.role===role).length}</button>)}</div>
                :<div className="selection-note">{e.ready>0?'Construction in progress':e.role==='worker'?(e.orders[0]?.kind==='gather'?'Harvesting '+(sim.seeds[e.orders[0].target!]?.kind==='flux'?'Flux':'Prism'):e.orders[0]?.kind==='repair'?'Engineering assignment':e.orders.length?'Moving':'Available for orders'):d.damage?d.damage+' DMG / '+(d.range??0)+' RANGE':d.cap?'+'+d.cap+' SUPPLY':d.detail.split('.')[0]}</div>}
              </div>
            </>:<div className="select-empty"><div className="idle-cross">⌖</div><div><h2>Awaiting orders</h2><p>Select a unit or drag across your army.</p></div></div>}
          </div>
          <div className="quickbar">
            <button aria-label="Select worker" onClick={()=>s.selectWorker()}>⛏ <b>{workers.length}</b> WORKERS</button>
            <button aria-label="Select idle worker" onClick={()=>s.selectWorker(true)} className={idle?'idle-lit':''}><kbd>I</kbd> {idle} IDLE</button>
            <button aria-label="Select army" onClick={()=>s.allArmy()}><kbd>F2</kbd> {army} ARMY</button>
            {[...s.groups].slice(0,3).map(([n,ids])=><button key={n} onClick={()=>s.select(ids)} title={'Select control group '+n}><kbd>{n}</kbd></button>)}
          </div>
        </section>
        <section className="panel command-panel">
          <div className="panel-title"><span>{s.mode==='palette'||s.mode==='build'?'CONSTRUCTION':'COMMAND CARD'}</span><span className="panel-code">{cmd.length?String(cmd.length).padStart(2,'0')+' ORDERS':'STANDBY'}</span></div>
          {cmd.length?<div className="commands">{cmd.map(a=><CommandTile key={a.label} a={a}/>)}</div>:<div className="empty-command"><span>⌘</span><p>Select a friendly unit to view available orders.</p></div>}
        </section>
      </div>
      <footer className="hud-footer"><span><i className="live-dot"/> {s.cfg.replay?'PLAYBACK':'LOCAL LINK STABLE'}</span><span><kbd>RMB</kbd> ORDER <kbd>A</kbd> ATTACK MOVE <kbd>SPACE</kbd> LAST ALERT <kbd>F10</kbd> MENU</span><span>GLASS RAVINE <b>/</b> SHARDFRONT</span></footer>
    </div>
  </div>;
}

