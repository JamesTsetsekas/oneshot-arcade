import React from 'react'
import {createRoot} from 'react-dom/client'
import '@fontsource/barlow-condensed/latin-700.css'
import '@fontsource/barlow-condensed/latin-800-italic.css'
import '@fontsource/barlow-condensed/latin-900-italic.css'
import '@fontsource/barlow/latin-600.css'
import '@fontsource/barlow/latin-800.css'
import './style.css'
import {View} from './render'
import {Controls,Match,dt,forward,along} from './sim'
import {tiers,colors,shapes,names,ammo,guns,power,phases,type Item} from './content'
import {ground,dist,clamp,TAU} from './world'
import {Chart} from './map'
import {Icon,ItemIcon} from './icons'
import {Sound} from './sound'
const root=createRoot(document.getElementById('ui')!),canvas=document.querySelector('#game') as HTMLCanvasElement
const keys=new Controls(),sound=new Sound()
let m:Match|null=null,view:View,overlay='',index=0,locked=false,fallback=false,requested=false
let sensitivity=1,scale=1,clock=0,acc=0,lastDraw=0,previous=0,failed=false,settingsFrom=''
const fmt=(s:number)=>Math.floor(s/60)+':'+String(Math.floor(s%60)).padStart(2,'0')
function error(text:string){failed=true;root.render(<div className="veil"><section><h2>Flight interrupted</h2><p>{text}</p><button onClick={()=>location.reload()}>Reload</button></section></div>)}
function unlock(){keys.clear();if(document.pointerLockElement)document.exitPointerLock()}
function lock(){
 canvas.focus()
 if(document.pointerLockElement||fallback)return
 requested=true
 try{canvas.requestPointerLock()?.catch(()=>{if(requested)fallback=true})}catch{fallback=true}
}
function panel(name:string){
 overlay=name;keys.clear()
 if(name)unlock()
 else if(m)lock()
 redraw()
}
function start(practice:boolean){
 sound.start();sound.lastStep=0
 view.clear();m=new Match(Date.now()>>>0,practice);acc=0;index=0;panel('')
}
function home(){unlock();view.clear();overlay='';m=null;redraw()}
function settings(){settingsFrom=overlay;panel('settings')}
function cycle(n:number){if(!m)return;for(let j=1;j<=5;j++){const i=(m.me.slot+5+n*j)%5;if(m.me.bag[i]){m.equip(m.me,i);break}}}
function swap(i:number){
 if(!m)return
 const a=m.me
 a.cancel();[a.bag[index],a.bag[i]]=[a.bag[i],a.bag[index]]
 if(a.slot===index)a.slot=i;else if(a.slot===i)a.slot=index
 index=i;redraw()
}
document.addEventListener('pointerlockchange',()=>{
 locked=document.pointerLockElement===canvas;requested=false
 if(locked){fallback=false;if(overlay||!m)unlock()}
 else if(!overlay&&m&&m.stage!=='over'){if(m.watching){m.stage='over';redraw()}else panel('pause')}
})
document.addEventListener('pointerlockerror',()=>{fallback=true;requested=false})
window.addEventListener('blur',()=>{keys.clear();if(m&&!overlay&&m.stage!=='over')panel('pause')})
window.addEventListener('keydown',e=>{
 if(!m||m.stage==='over')return
 if(m.watching&&!overlay){
  if(e.code==='Space'){m.spectate(true);redraw()}
  if(e.code==='Escape'){m.stage='over';unlock();redraw()}
  return
 }
 if(['Tab','Space','ControlLeft','AltLeft','KeyM'].includes(e.code))e.preventDefault()
 if(e.repeat)return
 const k=e.code
 if(k==='Escape'){panel(overlay==='settings'?settingsFrom:overlay?'':'pause');return}
 if(k==='KeyM'&&(!overlay||overlay==='map')){panel(overlay?'':'map');return}
 if(k==='Tab'&&(!overlay||overlay==='bag')){index=m.me.slot;panel(overlay?'':'bag');return}
 const n=+e.key-1
 if(n>=0&&n<5){if(overlay==='bag')swap(n);else if(!overlay)m.equip(m.me,n);return}
 if(overlay==='bag'&&k==='KeyQ'){m.drop(m.me,index);redraw();return}
 if(overlay)return
 keys.keys.add(k);keys.press.add(k)
})
window.addEventListener('keyup',e=>keys.keys.delete(e.code))
window.addEventListener('mousemove',e=>{
 if(!m||overlay||m.stage==='over'||(!locked&&!fallback)||m.watching)return
 const a=m.me,f=.0022*sensitivity*(a.ads?.6:1)
 a.yaw+=e.movementX*f;a.pitch=clamp(a.pitch-e.movementY*f,-1.37,1.28)
})
canvas.addEventListener('mousedown',e=>{
 if(!m||overlay||m.stage==='over')return
 if(!locked&&!fallback)lock()
 if(e.button===0){keys.fire=true;keys.press.add('Fire')}
 if(e.button===2)keys.aim=true
 if(e.button===1)keys.press.add('Ping')
})
window.addEventListener('mouseup',e=>{if(e.button===0)keys.fire=false;if(e.button===2)keys.aim=false})
window.addEventListener('contextmenu',e=>e.preventDefault())
window.addEventListener('wheel',e=>{if(!overlay&&m)cycle(Math.sign(e.deltaY))})
function Menu(){
 return <div className="menu screen">
  <div className="brand"><Icon n="wing" size={40}/> HIGHWAKE <b> / </b> SOLO</div>
  <div className="menuContent">
   <h1>SKY<span>BREAK</span></h1>
   <div className="strap"><i/> LAST SURVIVOR STANDING <i/></div>
   <div className="choices">
    <button className="primary" onClick={()=>start(false)}><Icon n="wing" size={36}/>Quick drop <Icon n="arrow" size={26}/></button>
    <button onClick={()=>start(true)}><Icon n="target" size={26}/> Practice range</button>
    <button onClick={settings}><Icon n="gear" size={25}/> Settings</button>
   </div>
  </div>
  <div className="foot"><span className="dot"/> LOCAL PLAY  <b> / </b>  1 PILOT + 23 BOTS</div>
 </div>
}
function Options(){
 return <section className="options"><small>FLIGHT DECK</small><h2>Settings</h2>
  {([['Look sensitivity',sensitivity,.25,2.5,.05,(n:number)=>sensitivity=n],['Field of view',view.fov,80,105,1,(n:number)=>view.fov=n],['Volume',Math.round(sound.volume*100),0,100,1,(n:number)=>sound.volume=n/100]] as const).map(([label,v,min,max,step,set])=><label key={label}>{label}<input type="range" {...{min,max,step}} value={v} onChange={e=>{set(+e.target.value);redraw()}}/>{v}</label>)}
  <label>Resolution<button onClick={()=>{scale=scale===1?1.5:1;view.quality=scale;view.resize();redraw()}}>{scale===1?'Native':'Performance'}</button></label>
  <label>Camera kick<button onClick={()=>{view.motion=!view.motion;redraw()}}>{view.motion?'On':'Off'}</button></label>
  <button className="primary" onClick={()=>panel(settingsFrom)}>Done</button>
 </section>
}
function Info(){
 return <div className="help"><h3>Controls</h3>
 {['WASD / Shift|Move / Sprint','Space / Ctrl|Jump / Slide or crouch','LMB / RMB|Fire or use / Aim','E / R / F|Loot / Reload / Melee','1–5 / Wheel|Equip item','Tab / M|Inventory / Map','X / Middle click|Shoulder / Mark','Space / Z|Drop / Open wing-sail'].map(line=>{const [k,v]=line.split('|');return <div key={k}><b>{k}</b>{v}</div>})}
 </div>
}
function Pause(){
 return <div className="row"><section><small>THE HIGHWAKE</small><h2>Paused</h2><button className="primary" onClick={()=>panel('')}>Resume</button>{m?.practice&&<button onClick={()=>start(false)}>Quick drop</button>}<button onClick={settings}>Settings</button><button onClick={home}>Leave match</button></section><Info/></div>
}
function Bag({m}:{m:Match}){
 const a=m.me,it=a.bag[index],g=it&&guns[it.id]
 return <section className="bag"><small>LOADOUT • TAB TO RETURN</small><h2>Inventory</h2>
 <div className="items">{a.bag.map((v,i)=><button key={i} onClick={()=>{index=i;redraw()}} className={index===i?'selected':''} style={{borderBottomColor:v?colors[v.tier]:''}}>{i+1}{v&&<><ItemIcon id={v.id}/><em>{names[v.id]}</em></>}</button>)}</div>
 {it?<><h3 style={{color:colors[it.tier]}}>{shapes[it.tier]} {tiers[it.tier]} {names[it.id]}</h3>
 <p>{g?power(it)+' damage'+(g[5]===1?' × 8 pellets':'')+'  •  '+g[2]+' shots/s  •  '+g[3]+' m effective  •  '+(g[4]*(1-it.tier*.055)).toFixed(2)+'s reload  •  '+it.n+'/'+g[0]:descriptions[it.id-7]}</p></>:<h3>Empty slot</h3>}
 <p><Icon n="ammo" size={16}/> {a.ammo.map((n,i)=>ammo[i]+' '+n).join('   /   ')}</p><p>Select a slot, then press 1–5 to swap or Q to drop.</p>
 <div className="row">{it&&<button className="primary" onClick={()=>{m.equip(a,index);panel('')}}>Equip</button>}<button onClick={()=>panel('')}>Return</button></div></section>
}
const descriptions=['Restore 35 health • 3s','Add 25 reserve shield • 2.5s','Restart Aegis recharge • 3s','Restore full health • 7s','Pull toward your aim • 33m']
function Result({m}:{m:Match}){
 const a=m.me
 return <div className="veil"><section className="result"><small>SOLO &nbsp; / &nbsp; THE HIGHWAKE</small>
 <h2><span>#{m.place}</span> {m.place===1?'Victory':'Eliminated'}</h2>
 <p>{m.place===1?'Last pilot standing':'Taken out by '+m.killer+(m.winner?' • Winner: '+m.winner:'')}</p>
 <div className="stats">{[a.kills,Math.round(a.damage),Math.round(100*a.hits/(a.shots||1))+'%',fmt(m.survival||m.time),Math.round(a.distance)+'m',Math.round(a.storm)].map((v,i)=><div key={i}>{v}<em>{['Eliminations','Damage','Accuracy','Survived','On foot','Storm damage'][i]}</em></div>)}</div>
 <div className="row"><button className="primary" onClick={()=>start(false)}>Drop again</button>{m.alive>1&&<button onClick={()=>{m.spectate();panel('')}}>Spectate</button>}<button onClick={home}>Main menu</button></div></section></div>
}
function Compass({m}:{m:Match}){
 let angle=(m.viewer.yaw*180/Math.PI%360+360)%360
 const start=Math.floor(angle/5)
 return <div className="compass"><div className="needle"/>{Array.from({length:25},(_,i)=>{
  const k=start+i-12,h=(k*5+360)%360
  return <span key={k} style={{left:50+(k*5-angle)*.94+'%'}}>{h%45===0?<strong>{['N','NE','E','SE','S','SW','W','NW'][h/45]}</strong>:h%15===0?h:'·'}</span>
 })}</div>
}
function Meter({v,max,color,icon}:{v:number,max:number,color:string,icon:string}){
 return <div className="meter"><Icon n={icon} size={19}/><div><i style={{width:v/max*100+'%',background:color}}/></div><b>{Math.ceil(v)}</b></div>
}
function Slots({m}:{m:Match}){
 const a=m.me,it=a.held,g=it&&guns[it.id]
 return <div className="slots">
 {it&&<div className="weaponName"><div><em style={{color:colors[it.tier]}}>{shapes[it.tier]} {tiers[it.tier]}</em>{names[it.id]}</div>
 {g?<strong>{it.n}<small> / {a.ammo[g[5]]}</small></strong>:<strong>×{it.n}</strong>}</div>}
 <div className="belt">{a.bag.map((b,i)=><div key={i} className={'slot '+(a.slot===i?'selected':'')} style={b?{borderBottomColor:colors[b.tier],background:'linear-gradient(145deg,#0b2235df 24%,'+colors[b.tier]+'ac)'}:{}}><b>{i+1}</b>{b&&<><ItemIcon id={b.id}/>{b.id>6&&<em>{b.n}</em>}</>}</div>)}</div>
 </div>
}
function Hud({m}:{m:Match}){
 const a=m.me,air=a.mode!=='land',deck=a.mode==='deck',l=!air&&m.nearby,it=a.held
 const out=dist(a,m.field)-m.field.r,edge=dist(a,m.next)-m.next.r
 const clockText=m.practice?fmt(m.time):fmt(Math.ceil(m.wait))
 const marker=m.marker,mp=marker&&view.project({...marker,y:ground(marker.x,marker.z)+2.5})
 return <div className="hud screen">
  {out>0&&<div className="danger"/>}
  {m.hurt>0&&<div className="injury" style={{opacity:Math.min(.8,m.hurt*2)}}><div style={{transform:'rotate('+(m.bearing-a.yaw)+'rad)'}}/></div>}
  <Compass m={m}/>
  <div className="topLeft">
   <div className="counters"><span><Icon n={m.practice?'target':'user'} size={19}/>{m.practice?'Practice':m.alive}</span><span><Icon n={m.practice?'bolt':'target'} size={19}/>{m.practice?Math.round(a.damage)+' DMG':a.kills}</span></div>
   {m.feed.slice(0,3).map(f=>m.time-f.time<5&&<div className="feed" key={f.text}>{f.text}</div>)}
   {m.practice&&<div className="training">{(m.time<22||a.shots<1)&&<><p><kbd>WASD</kbd> Move &nbsp; <kbd>Shift</kbd> Sprint</p><p><kbd>LMB</kbd> Fire / use &nbsp; <kbd>RMB</kbd> Aim</p><p><kbd>3</kbd> Med &nbsp; <kbd>4</kbd> Shield &nbsp; <kbd>5</kbd> Grapple</p></>}<p><kbd>Esc</kbd> Controls & quick drop</p></div>}
  </div>
  <div className="radar"><div className="mapWrap"><Chart m={m}/><b>N</b><kbd>M</kbd></div>
   <div className="loc">{air?'The Highwake':m.region.name}</div>
   <div className="timer"><Icon n="clock" size={16}/>{clockText}{!m.practice&&<em>{m.closing?'Closing':'Phase '+(m.phase+1)}{edge>0?' · '+Math.ceil(edge)+' m':''}</em>}</div>
  </div>
  {marker&&mp&&<div className="pin" style={{left:mp.x,top:mp.y}}>◆ {Math.round(dist(a,marker))} m</div>}
  {out>0&&<div className="warning">Riftstorm • {phases[m.phase][3]} HP/s • Move {Math.ceil(out)} m</div>}
  {!m.practice&&!air&&edge>0&&<div className="route"><span style={{transform:'rotate('+(Math.atan2(m.next.x-a.x,m.next.z-a.z)-a.yaw)+'rad)'}}>➤</span> Calmfield · {Math.ceil(edge)} m</div>}
  {air?<div className="flight">{m.stage==='ready'?<><small>24 PILOTS ABOARD</small><h2>Launch in {Math.ceil(3-m.clock)}</h2><kbd>Space</kbd> Skip</>:<><small>{deck?'TRANSIT SKIFF':a.mode==='fall'?'FREEFALL':'WING-SAIL'} <b> / </b> {Math.round(a.altitude)} M</small>
   {deck?<p><kbd>Space</kbd> Jump &nbsp; <kbd>M</kbd> Map</p>:<p><kbd>WASD</kbd> Steer {a.mode==='fall'&&<><kbd>Z</kbd> Deploy</>}</p>}</>}</div>:<>
   <div className="cross" style={{transform:'translate(-50%,-50%) scale('+(a.ads?.73:1)+')'}}><b/>{[0,90,180,270].map(r=><i key={r} style={{transform:'rotate('+r+'deg)'}}/>)}</div>
   {m.hit>0&&<div className="hit" style={{color:m.hitColor}}>×</div>}
   {view.numbers.map((n,i)=>{const p=view.project(n.p);return p?<div key={i} className="num" style={{left:p.x+14,top:p.y-56+n.life*46,color:n.c,opacity:Math.min(1,n.life*4)}}>{n.txt}</div>:null})}
   <div className="vitals"><div className="pilot"><Icon n="wing" size={27}/> PILOT <span>{a.stamina<5?'SPRINT':'AEGIS'}</span></div>
    {a.stamina<5&&<div className="stamina" style={{width:a.stamina/5*100+'%'}}/>}
    {a.reserve>0&&<Meter v={a.reserve} max={50} color="#be8aff" icon="bolt"/>}
    <Meter v={a.aegis} max={50} color="#36dafa" icon="shield"/><Meter v={a.hp} max={100} color="#74ef83" icon="plus"/>
   </div>
   <Slots m={m}/>{!m.practice&&m.time<31&&a.distance<16&&<div className="hint"><kbd>WASD</kbd> Move &nbsp; <kbd>E</kbd> Loot &nbsp; <kbd>Tab</kbd> Inventory &nbsp; <kbd>Esc</kbd> Controls</div>}
   <div className="context">{a.busy>0?<div>{a.action} • {a.busy.toFixed(1)}s<div className="load" style={{width:(1-a.busy/a.duration)*100+'%'}}/></div>:l?<div><kbd>E</kbd> {l.box?l.supply?'Open supply capsule':'Open resonance chest':<>{a.bag.includes(null)?'Pick up':'Swap'} <span style={{color:colors[l.it!.tier]}}>{shapes[l.it!.tier]} {tiers[l.it!.tier]}</span> {names[l.it!.id]}{guns[l.it!.id]&&<em> {power(l.it!)} DMG • {ammo[guns[l.it!.id][5]]}{it&&guns[it.id]?' • '+(power(l.it!)>=power(it)?'↑':'↓')+' '+Math.abs(power(l.it!)-power(it)):''}</em>}</>}</div>:it&&it.id>=7?<div><kbd>LMB</kbd> {descriptions[it.id-7]}</div>:it&&it.n===0?<div><kbd>R</kbd> Reload</div>:null}</div>
   {m.noticeT>0&&<div className="toast">{m.notice}</div>}
  </>}
 </div>
}
function App(){
 if(!m)return overlay==='settings'?<div className="veil"><Options/></div>:<Menu/>
 if(m.stage==='over')return <Result m={m}/>
 if(m.watching&&!overlay)return <div className="hud screen"><div className="flight"><small>{m.alive} PILOTS LEFT</small><h2>Watching {m.viewer.name}</h2><kbd>Space</kbd> Next &nbsp; <kbd>Esc</kbd> Results</div></div>
 if(!overlay)return <Hud m={m}/>
 return <div className="veil">{overlay==='settings'?<Options/>:overlay==='bag'?<Bag m={m}/>:overlay==='map'?<div className="row"><Chart m={m} full/><section><small>ISLAND MAP</small><h2>The Highwake</h2><p>Solid ring • Calmfield</p><p>Dashed ring • Next field</p><p>Gold line • Skiff route</p><p>Click to mark a destination.<br/>Right-click to clear.</p><button className="primary" onClick={()=>panel('')}>Return [M]</button></section></div>:<Pause/>}</div>
}
function redraw(){if(!failed)root.render(<App/>)}
function frame(now:number){
 if(failed)return
 const elapsed=Math.min(.15,(now-previous)/1000);previous=now
 if(!overlay&&m?.stage!=='over'){
  clock+=elapsed
  if(m){
   acc+=elapsed
   while(acc>=dt&&(m.stage==='play'||m.stage==='ready')){
    m.step(keys);acc-=dt
    for(const event of m.events){view.effect(event);sound.play(event,m.viewer)}
    m.events.length=0;sound.tick(m.viewer,m.time)
   }
   if((m as Match).stage==='over'){unlock();redraw()}
  }
  view.draw(m,clock,elapsed)
  if(m&&now-lastDraw>=40){redraw();lastDraw=now}
 }
 requestAnimationFrame(frame)
}
canvas.addEventListener('webglcontextlost',()=>error('The graphics context was lost. Reload to restart.'))
try{
 if(!canvas.getContext('webgl2',{antialias:true}))error('Skybreak requires WebGL 2. Enable hardware acceleration in a desktop browser.')
 else{view=new View(canvas);redraw();requestAnimationFrame(frame)}
}catch(e){console.error(e);error('The island could not load. Reload with WebGL 2 enabled.')}
