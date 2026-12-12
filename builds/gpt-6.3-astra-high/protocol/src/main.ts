import "./style.css"
import {Match,Actor} from "./sim"
import {Renderer} from "./render"
import {Hud,clock} from "./hud"
import {AudioBus} from "./sound"
import {gear,guns,idle,step} from "./content"
import {clamp} from "./map"
const canvas=document.querySelector<HTMLCanvasElement>("#scene")!,screen=document.querySelector<HTMLDivElement>("#screen")!
const error=(msg:string)=>screen.innerHTML='<section class="panel"><div class="eyebrow">LAST PROTOCOL</div><h2>Unable to load</h2><p>'+msg+'</p></section>'
async function launch(){
 if(!canvas.getContext("webgl2",{antialias:true,powerPreference:"high-performance"})){error("WebGL 2 is required. Enable graphics acceleration in a desktop browser and reload.");return}
 await Promise.all([document.fonts.load('800 32px "Barlow Condensed"'),document.fonts.load('800 14px Barlow'),document.fonts.load('500 14px "IBM Plex Mono"')])
 const view=new Renderer(canvas),hud=new Hud(document.querySelector("#hud")!),sound=new AudioBus()
 let m=new Match(),p=m.me,mode="home",full=false,from="home",watch=1,down=false,scoped=false,drag=false,failed=false
 const keys=new Set<string>()
 const opts={sensitivity:1,volume:45,motion:1,hard:false,amber:false,dynamic:true}
 try{Object.assign(opts,JSON.parse(localStorage.getItem("last-protocol-v1")||"{}"))}catch{}
 sound.level=opts.volume/100
 const button=(id:string,s:string,cls="")=>`<button data-btn="${id}" class="${cls}">${s}</button>`
 const primary=(id:string,s:string)=>button(id,s+'<span>→</span>',"primary")
 const title=(small:string,title:string)=>`<div class="eyebrow">${small}</div><h2>${title}</h2>`
 const panel=(body:string,cls="")=>`<section class="panel ${cls}">${body}</section>`
 const back=()=>primary("back","Back")
 function show(next:string){
  mode=next;keys.clear();down=scoped=false
  if(!next){screen.innerHTML="";return}
  if(document.pointerLockElement&&next!=="score")document.exitPointerLock()
  switch(next){
   case "home":
    hud.c.clearRect(0,0,1280,720)
    screen.innerHTML=`<div class="home">
     <div class="brand"><svg viewBox="0 0 55 40" aria-hidden="true"><path d="M0 37 17 3h11L16 27h15l-5 10zm24-14 10-20h21L45 23H34l5-10h-1l-5 10z"/></svg> ANNEX &nbsp; // &nbsp; TRAINING DIVISION</div>
     <div class="tag"><i class="live"></i> LOCAL PRACTICE &nbsp; / &nbsp; 5 V 5</div>
     <div class="front"><h1>LAST<br><span>PROTOCOL</span></h1>
      <p class="intro">Lead a five-person squad in Cipher Breach. Arm the Spike at either vault, then hold your ground.</p>
      <div class="choice">${button("quick","Quick &nbsp; / &nbsp; First to 3",full?"":"selected")}${button("full","Full &nbsp; / &nbsp; First to 9",full?"selected":"")}</div>
      ${primary("play","Start match")}
      <div class="actions">${button("guide","How to play")}${button("settings","Settings")}</div>
     </div><div class="site"><small>MAP &nbsp; / &nbsp; 01</small><h3>Aperture Annex</h3></div>
     <div class="foot mono">Keyboard + mouse &nbsp; / &nbsp; Nine bots &nbsp; / &nbsp; Offline</div></div>`
    break
   case "guide":
    screen.innerHTML=panel(title("FIELD GUIDE  /  CIPHER BREACH","How to play")+`<p>Start on Intrusion. Follow the A or B lane to a marked vault. Stand still and hold E inside the ring for 3.2 seconds. Defend the Cipher for 35 seconds.</p><p>After ${full?8:2} rounds, stop the breach as a Custodian. Hold E near the armed Cipher for 8 seconds, or 5 with a kit. Eliminating all defenders ends the round.</p>
    <div class="list">${[["Move · walk · crouch · jump","WASD / Shift / Ctrl / Space"],["Aim · fire · scope on Sable","Mouse / LMB / RMB"],["Reload · inspect · drop primary","R / F / G"],["Weapons · switch · deploy Veil","1–2 / Q / 4"],["Arm or disarm · take gear · drop Spike","Hold E / E / V"],["Buy · start round early","B / Enter"],["Map · scoreboard · pause","M / Tab / Esc"]].map(([a,b])=>`<div>${a}<kbd>${b}</kbd></div>`).join("")}</div>`+back());break
   case "settings":
    screen.innerHTML=panel(title("PREFERENCES","Settings")+[
     ["sensitivity","Mouse sensitivity",.15,3,.05],["volume","Volume",0,100,1],["motion","Weapon motion",0,1,.1],["dynamic","Dynamic crosshair"],["amber","Amber crosshair"],["hard","Veteran bots"]
    ].map(([key,label,min,max,step])=>{
     const val=opts[key as keyof typeof opts]
     return `<label class="setting">${label}${typeof val==="boolean"?`<input id="${key}" type="checkbox" ${val?"checked":""}>`:`<output>${val}</output><input id="${key}" type="range" min="${min}" max="${max}" step="${step}" value="${val}">`}</label>`
    }).join("")+back());break
   case "pause":
    screen.innerHTML=panel(title("ROUND "+m.round+"  /  "+clock(m.time),"Match paused")+primary("resume","Resume")+'<div class="actions">'+button("guide","How to play")+button("settings","Settings")+button("home","Leave match")+"</div>");break
   case "buy":{
    const a=m.me,b=a.bag
    const cards=gear.slice(1).map(([name,price],j)=>{
     const i=j+1,owned=i<5?b.slots[0].id===i:i===5?b.armor===100:i===6?b.armor===100&&b.helmet:i===7?b.kit:b.veil
     const unavailable=i===7&&!m.attack
     const desc=i<5?guns[i].type+"  /  "+guns[i].mag+" RD   ·   "+guns[i].power+" DMG":["100 armor","100 armor + head protection",unavailable?"Custodian only":"Disarm in 5 seconds","4   /   Block vision for 17s"][i-5]
     return `<button class="${owned?"owned":""}" data-btn="buy${i}" ${a.cash<Number(price)||owned||unavailable?"disabled":""}><div><b>${name}</b><small>${desc}</small></div><strong>${owned?"EQUIPPED":"$"+price}</strong></button>`
    }).join("")
    screen.innerHTML=panel(`<div class="head"><h3>Supply  /  Round ${m.round}</h3><span class="balance">$${a.cash}</span><span class="mono" id="clock">${clock(m.time)}</span></div><div class="grid">${cards}</div><small>Next loss bonus &nbsp; $${1900+400*m.loss[0]} &nbsp; / &nbsp; Purchases replace current gear</small><div class="actions"><button data-btn="refund" ${m.undo.length?"":"disabled"}>Refund last</button>${primary("ready","Start round")}</div>`,"shop");break
   }
   case "score":case "result":{
    const end=next==="result"
    const table=m.players.map(a=>`<tr><td class="${a.team?"hostile":"friendly"}">${a.name} ${!a.alive?" ×":""}</td><td>${a.kills}</td><td>${a.deaths}</td><td>${a.assists}</td><td>${a.actions}</td><td>${!a.team||end?a.spec.name:"—"}</td><td>${!a.team||end?"$"+a.cash:"—"}</td></tr>`).join("")
    screen.innerHTML=panel(`<div class="head"><h2>${end?(m.score[0]===m.score[1]?"Draw":m.score[0]>m.score[1]?"Victory":"Defeat"):"Round "+m.round}</h2><h2>${m.score.join("  /  ")}</h2></div>
    <div class="timeline">${m.history.map((e,i)=>`<div class="${e.winner?"loss":""}" title="${e.reason} · $${e.cash}">${i+1}</div>`).join("")}</div><table><tr><th>Operator</th><th>K</th><th>D</th><th>A</th><th>Links</th><th>Equipped</th><th>Credits</th></tr>${table}</table>`+(end?'<div class="actions">'+button("home","Main menu")+primary("play","Play again")+"</div>":""),"board")
   }
  }
 }
 function chart(){
  const timeline=screen.querySelector<HTMLElement>(".timeline")
  if(!timeline)return
  timeline.insertAdjacentHTML("beforebegin","<small>Round results &nbsp; / &nbsp; Closing balance</small>")
  timeline.querySelectorAll("div").forEach((bar,i)=>{
   const fill=document.createElement("i")
   fill.style.height=m.history[i].cash/2400+"rem"
   bar.prepend(fill)
  })
 }
 screen.oninput=e=>{
  const input=e.target as HTMLInputElement
  const val=input.type==="checkbox"?input.checked:+input.value
  Object.assign(opts,{[input.id]:val});if(input.previousElementSibling)input.previousElementSibling.textContent=String(val)
  sound.level=opts.volume/100;m.hard=opts.hard
  try{localStorage.setItem("last-protocol-v1",JSON.stringify(opts))}catch{}
 }
 function lock(){
  show("");sound.enable()
  if(document.pointerLockElement)return
  try{
   const req=canvas.requestPointerLock({unadjustedMovement:true})
   req?.catch(()=>canvas.requestPointerLock()).catch(()=>{drag=true})
  }catch{drag=true}
 }
 screen.onclick=e=>{
  const id=(e.target as HTMLElement).closest("button")?.dataset.btn;if(!id)return
  if(id==="full"||id==="quick"){full=id==="full";show("home")}
  else if(id==="play"){
   m=new Match(full,opts.hard);p=m.me;watch=1
   hud.hit=hud.kill=hud.hurt=0;hud.feed=[]
   m.fx=e=>{hud.event(e);view.effect(e);sound.play(e,p)}
   lock()
  }else if(id==="settings"||id==="guide"){from=mode;show(id)}
  else if(id==="back")show(from)
  else if(id==="ready"||id==="resume"){if(id==="ready")m.start();lock()}
  else if(id==="refund"){m.refund();show("buy")}
  else if(id.startsWith("buy")){m.buy(m.me,+id.slice(3));show("buy")}
  else show(id)
 }
 document.addEventListener("pointerlockchange",()=>{
  if(document.pointerLockElement){drag=false;return}
  if(!mode||mode==="score")show("pause")
 })
 window.onblur=()=>{if(!mode||mode==="score"||mode==="buy")show("pause")}
 canvas.oncontextmenu=e=>e.preventDefault()
 canvas.onmousedown=e=>{
  if(mode)return
  if(drag&&!document.pointerLockElement)lock()
  if(!m.me.alive){watch=watch%4+1;return}
  if(e.button===0)down=true
  if(e.button===2)scoped=true
 }
 window.onmouseup=e=>{if(!e.button)down=false;if(e.button===2)scoped=false}
 window.onmousemove=e=>{
  if(mode||!m.me.alive||!document.pointerLockElement&&!drag)return
  const k=.002*opts.sensitivity*(scoped&&p.weapon.id===4?.49:1)
  m.me.yaw+=e.movementX*k;m.me.pitch=clamp(m.me.pitch-e.movementY*k,-1.48,1.48)
 }
 canvas.onwheel=()=>{if(!mode&&m.me.alive)m.me.equip(1-m.me.slot)}
 window.onkeydown=e=>{
  const k=e.code
  if(e.repeat)return
  if(k==="Escape"){
   if(mode==="buy"||mode==="pause")lock()
   else if(mode==="guide"||mode==="settings")show(from)
   else if(!mode)show("pause")
   return
  }
  if(mode==="buy"&&(k==="KeyB"||k==="Enter")){if(k==="Enter")m.start();lock();return}
  if(mode)return
  e.preventDefault();keys.add(k)
  const a=m.me
  if(k==="Tab"){show("score");return}
  if(!a.alive)return
  switch(k){
   case "Enter":m.start();break
   case "KeyB":if(m.phase==="buy")show("buy");break
   case "KeyR":m.reload(a);break
   case "KeyF":view.inspect=1.6;break
   case "KeyG":m.drop(a);break
   case "KeyV":m.drop(a,true);break
   case "KeyE":m.pickup(a);break
   case "Digit1":a.equip(0);break
   case "Digit2":a.equip(1);break
   case "KeyQ":a.equip(1-a.slot);break
   case "Digit4":m.veil(a);break
  }
 }
 window.onkeyup=e=>{
  keys.delete(e.code);if(e.code==="Tab"&&mode==="score")show("")
 }
 window.onresize=()=>view.resize()
 canvas.addEventListener("webglcontextlost",()=>{failed=true;show("pause");error("Graphics context lost. Reload to restart practice.")})
 show("home")
 let last=performance.now(),acc=0
 function frame(now:number){
  if(failed)return
  const dt=clamp((now-last)*.001,0,.2);last=now
  const home=mode==="home"||((mode==="settings"||mode==="guide")&&from==="home")
  if(!mode||mode==="score"||mode==="buy"){
   const has=(key:string)=>keys.has(key)
   const i=idle()
   i.forward=+has("KeyW")-+has("KeyS");i.right=+has("KeyD")-+has("KeyA");i.walk=has("ShiftLeft")||has("ShiftRight");i.crouch=has("ControlLeft")||has("ControlRight");i.jump=has("Space");i.fire=down;i.use=has("KeyE")
   acc+=dt*(!m.me.alive&&has("Space")&&m.active?4:1)
   while(acc>=step){m.tick(i);acc-=step}
   if(mode==="buy"){
    if(m.phase!=="buy")show("pause")
    else document.querySelector("#clock")!.textContent=clock(m.time)
   }
   if(m.phase==="result"){show("result");chart()}
   if(m.me.alive)p=m.me
   else{for(let n=0;n<4;n++){if(m.players[watch].alive){p=m.players[watch];break}watch=watch%4+1}}
  }
  const zoom=!mode&&scoped&&p.weapon.id===4&&!p.reload
  view.render(m,p,home,zoom,dt,now*.001,opts.motion)
  if(!home)hud.draw(m,p,view,dt,keys.has("KeyM"),zoom,opts.amber?"#ffbd31":"#acffdc",opts.dynamic)
  requestAnimationFrame(frame)
 }
 requestAnimationFrame(frame)
}
launch().catch(e=>{console.error(e);error("Initialization failed. Check WebGL 2 support and reload the page.")})

