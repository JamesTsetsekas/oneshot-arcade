import {createRoot} from 'react-dom/client'
import {Game,create,type Save,dt} from './game'
import {View} from './view'
import {AudioBus,Vault} from './services'
import {Hud,Start,Panel,shortcuts} from './ui'
import '@fontsource/cinzel/latin-600.css'
import '@fontsource/alegreya-sans/latin-500.css'
import '@fontsource/alegreya-sans/latin-700.css'
import './style.css'
const root=createRoot(document.getElementById('ui')!)
const fail=(text:string)=>root.render(<div className="error"><h2>Ashfall Covenant</h2><p>{text}</p><button onClick={()=>location.reload()}>Retry</button></div>)
async function boot(){
 if(!document.createElement('canvas').getContext('webgl2'))return fail('WebGL 2 is required. Enable hardware acceleration in your desktop browser.')
 const vault=new Vault(),audio=new AudioBus()
 const seed=()=>crypto.getRandomValues(new Uint32Array(1))[0]
 let g=new Game(create(722,0)),v=new View(g),saved:Save|null=null,when='',warning=''
 try{
  const result=await vault.load()
  saved=result.save;when=result.when?new Date(result.when).toLocaleString():''
  if(result.recovered)warning=saved?'Backup recovered':'Save unreadable • create a new Warden'
 }catch{warning='Storage unavailable • This session will not save'}
 function bind(){
  v.game=g
  g.sound=name=>audio.sound(name)
  g.changed=draw
  g.save=()=>{
   if(g.panel==='start')return
   const tx=vault.store(g.s)
   if(tx)tx.onabort=()=>g.msg('Save failed • Check browser storage')
   draw()
  }
 }
 function draw(){
  audio.on=g.s.settings.sound
  root.render(<div id="surface">{g.panel==='start'?<><Start g={g} saved={!!saved} when={when} choose={i=>{g.s.hero=i;draw()}} start={cont=>{
   g=new Game(cont&&saved?saved:create(seed(),g.s.hero,g.s.variant));bind()
   g.open(!g.s.hp?'death':cont?'':'tutorial');g.sound('level');g.save()
  }}/>{warning&&<div className="toast">{warning}</div>}</>:<>
  <Hud g={g}/>{g.panel&&<Panel key={g.panel} g={g} home={()=>{
   g.save();saved=structuredClone(g.s);when=new Date().toLocaleString();g=new Game(create(722,saved.hero,saved.variant));bind();draw()
  }}/>}
  {g.noticeTime>0&&<div className="toast">{g.notice}</div>}</>}</div>)
 }
 bind();draw()
 const screen=v.overlay
 let mouse={x:innerWidth*.65,y:innerHeight*.38},drag=false,second=false
 function aim(e:PointerEvent){mouse={x:e.clientX,y:e.clientY};let a=v.pick(mouse.x,mouse.y);g.aim=a.mob||a.p;return a}
 window.addEventListener('pointerdown',()=>audio.start(),true)
 screen.onpointerdown=e=>{
  if(g.panel)return
  const {p,obj,mob}=aim(e)
  if(e.button===0){g.click(p,mob,obj);drag=!obj&&!g.stand}
  if(e.button===2){g.cast(1,g.aim,mob);second=true}
 }
 screen.onpointermove=e=>{
  if(g.panel)return
  const {mob,obj}=aim(e)
  screen.style.cursor=mob?'crosshair':obj?'pointer':'default'
 }
 window.onpointerup=e=>{if(e.button===0)drag=false;if(e.button===2)second=false}
 window.oncontextmenu=e=>e.preventDefault()
 screen.onwheel=e=>{if(!g.panel)v.zoom=Math.min(24,Math.max(13,v.zoom+Math.sign(e.deltaY)))}
 window.onkeydown=e=>{
  if(e.ctrlKey||e.metaKey||g.panel==='start')return
  const key=e.key.toLowerCase()
  if(['tab',' ','alt'].includes(key))e.preventDefault()
  if(e.repeat)return
  audio.start()
  if(g.panel==='death')return
  if(g.panel==='tutorial'){if(['escape','enter',' '].includes(key))g.open();return}
  if(key==='escape'){g.open(g.panel?'':'pause');return}
  const panel=({i:'inventory',k:'skills',c:'character',j:g.s.won?'victory':'journal',m:'map',tab:'map'} as Record<string,string>)[key]
  if(panel){g.open(g.panel===panel?'':panel);return}
  if(g.panel)return
  if(key==='shift')g.stand=true
  if(key==='alt')v.alt=true
  if(key==='f'){
   let o=g.nearest()
   if(o)g.click(o,undefined,o)
  }
  if(key==='t'&&g.s.z){g.stop();g.channel=2}
  if(key===' ')g.evade(g.aim)
  if(/^[1-4]$/.test(key))g.use(Number(key)-1)
  if(['q','w','e','r','d'].includes(key))g.cast('qwerd'.indexOf(key)+2,g.aim)
 }
 window.onkeyup=e=>{if(e.key==='Shift')g.stand=false;if(e.key==='Alt')v.alt=false;if(e.key.toLowerCase()==='t')g.channel=0}
 window.onblur=()=>{second=drag=g.stand=v.alt=false;if(!g.panel){g.open('pause');g.save()}}
 window.onpagehide=()=>g.save()
 let before=performance.now(),pool=0,ui=0,music=0,beat=0,lastSave=0
 v.engine.runRenderLoop(()=>{
  let now=performance.now(),elapsed=Math.min(.2,(now-before)/1000);before=now;pool+=elapsed
  if(!g.panel){
   let a=v.pick(mouse.x,mouse.y);g.aim=a.mob||a.p
   if(drag&&!g.target&&!g.stand&&!g.interact){if(a.mob)g.target=a.mob;else g.move=g.bound(a.p)}
   if(second)g.cast(1,g.aim,a.mob)
   if(music<now){audio.ambient(g.s.z,!!g.boss,beat++);music=now+2250}
  }
  while(pool>=dt){g.tick();pool-=dt}
  if(now-ui>80){if(!g.panel)draw();else if(g.noticeTime>0){g.noticeTime-=(now-ui)/1000;if(g.noticeTime<=0)draw()}ui=now}
  if(now-lastSave>8000){if(!g.panel)g.save();lastSave=now}
  v.render(elapsed)
 })
}
boot().catch(e=>{console.error(e);fail('Could not initialize graphics. Check WebGL 2 support and reload.')})

