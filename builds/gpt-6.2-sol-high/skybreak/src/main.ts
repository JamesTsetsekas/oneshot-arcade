import "./style.css";
import { AudioEngine } from "./audio.ts";
import { drawChart, readPoint } from "./chart.ts";
import { clamp, distance, itemName, rarities, supplies, TAU, weapons, type LootItem, type Point } from "./content.ts";
import { Renderer } from "./renderer.ts";
import { Match, STEP, type Input, type Signal } from "./simulation.ts";
import { ground, path, props, sites } from "./world.ts";

const $ = <T extends HTMLElement = HTMLElement>(id:string)=>document.getElementById(id) as T;
const canvas=$<HTMLCanvasElement>("scene");
const full=$<HTMLCanvasElement>("chart-full"), mini=$<HTMLCanvasElement>("chart-small");
const front=$("front"), hud=$("hud"), dialog=$("dialog"), dialogContent=$("dialog-content"), mapPanel=$("map-panel");
const audio=new AudioEngine();
let renderer:Renderer;
let match:Match|null=null, marker:Point|null=null;
let yaw=.98,pitch=-.16, shoulder=1;
let panel:"settings"|"map"|"pack"|"pause"|"results"|null=null;
let lastMode:"solo"|"practice"="solo";
const keys=new Set<string>();
let taps:Partial<Input>={};
let fire=false,ads=false,drag=false;
let time=0, accumulated=0, hudAt=0, toastUntil=0, hitUntil=0, damageUntil=0, stepAt=0;
let toastText="", hitClass="", heldSignature="", previousPhase=-1, downTime=0;
let sensitivity=1, low=false;
const fixedSeed=new URLSearchParams(location.search).get("seed");
const settingsKey="skybreak.settings.v1";
try {
  const settings=JSON.parse(localStorage.getItem(settingsKey) ?? "{}");
  sensitivity=typeof settings.sensitivity==="number"?clamp(settings.sensitivity,.4,2.4):1;
  low=settings.low===true;
  if(typeof settings.volume==="number") audio.setVolume(clamp(settings.volume,0,1));
} catch { /* Settings are optional storage. */ }

function setText(id:string,value:string) {
  const node=$(id);
  if(node.textContent!==value) node.textContent=value;
}
function setHTML(id:string,value:string) {
  const node=$(id);
  if(node.innerHTML!==value) node.innerHTML=value;
}
function saveSettings(){
  try{ localStorage.setItem(settingsKey,JSON.stringify({sensitivity,low,volume:audio.volume})); }
  catch { /* Private browsing still supports session settings. */ }
}
function notify(text:string, duration=2.75) { toastText=text;toastUntil=time+duration; }
function lock() {
  canvas.focus();
  try {
    const pending=canvas.requestPointerLock?.();
    pending?.catch(()=>{});
  } catch { /* Drag and arrow keys remain available. */ }
}
function unlock(){
  if(document.pointerLockElement===canvas) document.exitPointerLock?.();
  fire=false;ads=false;drag=false;keys.clear();
}
function start(mode:"solo"|"practice") {
  lastMode=mode;
  const Seed=Number(fixedSeed);
  const seed=fixedSeed!==null && Number.isFinite(Seed)?Seed|0:Math.floor(Math.random()*2**31);
  match=new Match(seed,mode==="practice");
  yaw=mode==="practice"?0:Math.atan2(path.end.x-path.start.x,path.end.z-path.start.z);
  pitch=mode==="practice"?-.076:-.19;
  shoulder=1;marker=null;downTime=0;previousPhase=-1;toastUntil=hitUntil=damageUntil=0;
  hudAt=0;accumulated=0;heldSignature="";taps={};
  closePanel(false);
  front.hidden=true;hud.hidden=false;document.body.classList.add("playing");
  if(mode==="practice") notify("Range live · try the Med Injector in slot 3",5);
  audio.enable();audio.tone(260,545,.4,.15,"triangle");
  lock();
}
function exitToMenu(){
  match=null;marker=null;hud.hidden=true;front.hidden=false;document.body.classList.remove("playing");
  $("vignette").className="";
  closePanel(false);unlock();
}

function frameTime(seconds:number) {
  const total=Math.max(0,Math.ceil(seconds));
  return String(Math.floor(total/60)).padStart(2,"0")+":"+String(total%60).padStart(2,"0");
}

function heading(kicker:string,title:string) {
  return '<div class="panel-head"><div><div class="kicker">'+kicker+'</div><h2>'+title+
    '</h2></div><button class="icon-button" data-action="resume" aria-label="Close panel">×</button></div>';
}
function displayPanel(next:Exclude<typeof panel,null>) {
  panel=next;
  unlock();
  dialog.hidden=panel==="map";
  mapPanel.hidden=panel!=="map";
  if(panel==="map") { drawChart(full,match,marker,yaw,true);return; }
  if(panel==="settings") {
    dialogContent.innerHTML=heading("PILOT PREFERENCES","SETTINGS")+
      '<label class="setting">Mouse sensitivity <input id="sensitivity" type="range" min=".4" max="2.4" step=".05" value="'+sensitivity+'"></label>'+
      '<label class="setting">Effects volume <input id="volume" type="range" min="0" max="1" step=".01" value="'+audio.volume+'"></label>'+
      '<label class="setting">Render quality <select id="quality"><option value="high">Standard</option><option value="low" '+(low?"selected":"")+'>Low</option></select></label>'+
      '<p>Click the game to capture the pointer. If capture is unavailable, aim with the arrow keys or right-button drag, and press J to fire.</p>'+
      '<div class="dialog-actions"><button class="primary" data-action="resume">DONE</button></div>';
    $<HTMLInputElement>("sensitivity").oninput=e=>{ sensitivity=Number((e.target as HTMLInputElement).value);saveSettings(); };
    $<HTMLInputElement>("volume").oninput=e=>{ audio.setVolume(Number((e.target as HTMLInputElement).value));saveSettings(); };
    $<HTMLSelectElement>("quality").onchange=e=>{ low=(e.target as HTMLSelectElement).value==="low";renderer.quality(low);saveSettings(); };
  } else if(panel==="pack"&&match) {
    const m=match;
    dialogContent.innerHTML=heading("PILOT / 01","SALVAGE PACK")+m.player.inventory.map((item,i)=>
      '<div class="pack-row"><kbd>'+String(i+1)+'</kbd><span style="color:'+itemColor(item)+'">'+(item?itemName(item):"Empty slot")+
      (item?.kind==="weapon"?' <small>· '+rarities[item.tier].name+' / '+weapons[item.id].ammo+'</small>':item?' ×'+item.count:"")+
      '</span><span><button data-action="equip-'+i+'">Equip</button> '+(item?'<button data-action="drop-'+i+'">Drop</button>':'')+'</span></div>').join("")+
      '<p>'+Object.entries(m.player.ammo).map(([label,n])=>label+" "+n).join(" &nbsp; / &nbsp; ")+'</p>'+
      '<div class="dialog-actions"><button class="primary" data-action="resume">BACK TO MATCH</button></div>';
  } else if(panel==="results"&&match) {
    const a=match.player, victory=match.winner===0;
    dialogContent.innerHTML=heading(victory?"CALMFIELD SECURED":"SORTIE COMPLETE",victory?"LAST PILOT STANDING":"PLACEMENT #"+match.placement)+
      '<p>'+ (victory?"You survived the Riftstorm.":"Your Highwake sortie ended after "+frameTime(match.finishedAt)+".")+'</p>'+
      '<div class="stat-grid">'+[[a.kills,"ELIMINATIONS"],[Math.round(a.damage),"DAMAGE"],
      [a.shots?Math.round(100*a.hits/a.shots)+"%":"—","ACCURACY"],
      [frameTime(match.finishedAt),"SURVIVAL"],[Math.round(a.travel)+" m","TRAVEL"],[Math.round(a.storm),"RIFT DAMAGE"]].map(([n, label])=>'<div><strong>'+n+'</strong><small>'+label+'</small></div>').join("")+'</div>'+
      (match.history.length?'<p>Salvage recovered · '+[...new Set(match.history)].slice(0,5).join(", ")+'</p>':'')+
      '<div class="dialog-actions"><button class="primary" data-action="solo">QUICK DROP AGAIN</button><button class="secondary" data-action="menu">MAIN MENU</button></div>';
  } else {
    dialogContent.innerHTML=heading(lastMode==="practice"?"PRACTICE RANGE":"SOLO SALVAGE LEAGUE","MATCH PAUSED")+
      '<p><kbd>WASD</kbd> move · <kbd>SHIFT</kbd> sprint · <kbd>CTRL</kbd> crouch / slide · <kbd>SPACE</kbd> jump or use vent</p>'+
      '<p><kbd>LMB</kbd> fire or use supply · <kbd>RMB</kbd> aim · <kbd>R</kbd> reload · <kbd>F</kbd> melee · <kbd>X</kbd> change shoulder</p>'+
      '<p><kbd>E</kbd> salvage · <kbd>1–5</kbd> equip · <kbd>TAB</kbd> inventory · <kbd>M</kbd> map · <kbd>Z</kbd> wing-sail</p>'+
      '<div class="dialog-actions"><button class="primary" data-action="resume">RESUME</button><button class="secondary" data-action="settings">SETTINGS</button><button class="secondary" data-action="menu">MAIN MENU</button></div>';
  }
}
function closePanel(capture=true){
  if(panel==="results"&&capture){exitToMenu();return;}
  panel=null;dialog.hidden=true;mapPanel.hidden=true;
  if(match&&capture) lock();
}

document.addEventListener("click",e=>{
  const target=(e.target as HTMLElement).closest<HTMLButtonElement>("button[data-action]");
  if(!target||!renderer) return;
  const action=target.dataset.action!;
  if(action==="solo"||action==="practice") start(action);
  else if(action==="settings") displayPanel("settings");
  else if(action==="resume") closePanel();
  else if(action==="menu") exitToMenu();
  else if(action.startsWith("equip-")||action.startsWith("drop-")) {
    taps.slot=Number(action.split("-")[1]);taps.drop=action.startsWith("drop");
    closePanel();
  }
});
full.addEventListener("click", e=>{
  marker=readPoint(full,e.clientX,e.clientY);
  drawChart(full,match,marker,yaw,true);
  audio.tone(530,750,.13,.11);
});

const pulseKeys:Record<string,keyof Input>={Space:"jump",KeyZ:"sail",KeyE:"interact",KeyR:"reload",KeyF:"melee",KeyQ:"drop"};
window.addEventListener("keydown",e=>{
  if(!match) return;
  const code=e.code;
  if(["Tab","Escape","Space","KeyM","ArrowUp","ArrowDown","ArrowLeft","ArrowRight"].includes(code)) e.preventDefault();
  if(e.repeat&&["Tab","Escape","KeyM","KeyX"].includes(code)) return;
  if(code==="Escape") {
    if(panel) closePanel();
    else displayPanel("pause");
    return;
  }
  if(code==="KeyM"&&(!panel||panel==="map")) { if(panel) closePanel();else displayPanel("map");return; }
  if(code==="Tab"&&(!panel||panel==="pack")) { if(panel) closePanel();else displayPanel("pack");return; }
  if(panel) return;
  if(!e.repeat){
    if(code==="KeyX") shoulder*=-1;
    const key=pulseKeys[code];
    if(key) Object.assign(taps,{[key]:true});
    if(/^Digit[1-5]$/.test(code)) taps.slot=Number(code[5])-1;
  }
  keys.add(code);
});
window.addEventListener("keyup",e=>keys.delete(e.code));
window.addEventListener("blur",()=>{fire=false;ads=false;drag=false;keys.clear();});
canvas.tabIndex=0;
canvas.addEventListener("mousedown",e=>{
  if(!match||panel) return;
  audio.enable();
  if(e.button===0) {
    if(document.pointerLockElement!==canvas && !drag) { lock();return; }
    fire=true;taps.fire=true;
  }
  if(e.button===2) {ads=true;drag=true;}
  if(e.button===1) { e.preventDefault();marker=renderer.aim(match,yaw,pitch);notify("Waypoint placed"); }
});
window.addEventListener("mouseup",e=>{if(e.button===0) fire=false;if(e.button===2){ads=false;drag=false;}});
document.addEventListener("mousemove",e=>{
  if(!match||panel||document.pointerLockElement!==canvas&&!drag) return;
  const rate=.00235*sensitivity*(ads?.62:1);
  yaw+=e.movementX*rate;pitch=clamp(pitch-e.movementY*rate,-1.22,.98);
});
canvas.addEventListener("contextmenu", e=>e.preventDefault());
canvas.addEventListener("wheel",e=>{
  if(!match||panel) return;
  e.preventDefault();taps.slot=((taps.slot??match.player.slot)+Math.sign(e.deltaY)+5)%5;
},{passive:false});
document.addEventListener("pointerlockchange",()=>{ fire=false;ads=false;keys.clear(); });

function itemColor(item:LootItem|null|undefined) {
  return item?.kind==="weapon"?rarities[item.tier].color:item?.kind==="supply"?supplies[item.id].color:"#c9d8c8";
}
function updateHUD(m:Match){
  const a=m.player, f=m.field;
  const onGround=a.mode==="ground";
  const nearest=sites.reduce((one,two)=>distance(a,one)<distance(a,two)?one:two);
  const region=distance(a,nearest)<47?nearest.name.toUpperCase():"THE HIGHWAKE";
  setText("region",m.practice?"PRACTICE RANGE":region);
  const bearing=((yaw/TAU*360%360)+360)%360;
  const headingAt=(angle:number)=>{
    const n=(Math.round(angle/15)*15+360)%360;
    const compassLabels:Record<number,string>={0:"N",45:"NE",90:"E",135:"SE",180:"S",225:"SW",270:"W",315:"NW"};
    return compassLabels[n]??String(n);
  };
  setHTML("compass",[-45,-30,-15,0,15,30,45].map(d=>d ? "<span>"+headingAt(bearing+d)+"</span>" : "<strong>"+headingAt(bearing)+"</strong>").join(""));
  setText("alive",String(m.practice?m.activeCount-1:m.activeCount));
  setText("kills",String(a.kills));
  setText("field-msg",m.practice?"RANGE SESSION":m.outside?"RIFTSTORM · GET INSIDE":f.closing?"FIELD CONTRACTING":"CALMFIELD CLOSES");
  setText("field-time",frameTime(m.practice?m.time:f.time));
  setText("field-phase",m.practice?"LIVE":String(f.phase+1).padStart(2,"0")+" / 06");
  setHTML("feed",m.log.slice(0,3).map(line=>"<span>"+line+"</span>").join(""));
  $("reticle").hidden=!onGround;
  $("reticle").style.setProperty("--spread",a.ads?"5px":a.speed>6?"-4px":"0px");
  setText("status-mode",a.mode==="aboard"?"IN TRANSIT":a.mode==="sail"?"WING-SAIL":a.mode==="fall"?"FREEFALL":a.crouch?"LOW PROFILE":"ON FOOT");
  const updateBar=(name:string,value:number,max:number)=>{
    const bar=$(name);
    bar.querySelector("i")!.style.width=(100*clamp(value/max,0,1))+"%";
    bar.querySelector("b")!.textContent=String(Math.ceil(value));
  };
  updateBar("aegis",a.aegis,50);updateBar("health",a.hp,100);
  setText("reserve",String(Math.ceil(a.reserve)).padStart(2,"0"));
  $("energy").style.setProperty("--energy",a.stamina*20+"%");
  const item=m.occupied;
  $("held-name").style.color=itemColor(item);
  setText("held-name",item?itemName(item).toUpperCase():"EMPTY HANDS");
  setHTML("ammo-read",item?.kind==="weapon"?String(item.mag)+' <small>/ '+a.ammo[weapons[item.id].ammo]+"</small>":item?"×"+item.count:"—");
  const signature=JSON.stringify([a.slot,a.inventory.map(it=>it?.kind==="weapon"?[it.id,it.tier]:it)]);
  if(signature!==heldSignature) {
    heldSignature=signature;
    $("slots").innerHTML=a.inventory.map((it,i)=>{
      const shape=it?.kind==="weapon"?rarities[it.tier].symbol:it?.kind==="supply"?"✚":"";
      const glyph=it?.kind==="weapon"?(weapons[it.id].label==="RAIL"?"≋":weapons[it.id].ammo==="Shell"?"╍":"▰"):it?.kind==="supply"?it.id==="grapple"?"↗":"⬡":"·";
      const label=it?.kind==="weapon"?weapons[it.id].label:it?.kind==="supply"?supplies[it.id].label:"EMPTY";
      return '<div class="slot '+(a.slot===i?"active":"")+'" style="--tier:'+ (it?itemColor(it):"#9cad9b6b")+'"><span class="n">'+(i+1)+'</span><span class="shape">'+shape+'</span><span class="glyph">'+glyph+'</span><span class="label">'+label+'</span></div>';
    }).join("");
  }
  const aboard=a.mode==="aboard";
  $("stage").hidden=!aboard;
  if(aboard){
    setText("stage-kicker",m.phase==="staging"?"TRANSIT MANIFEST · 24 PILOTS":"HIGHWAKE TRANSIT · ROUTE 01");
    setText("stage-head",m.phase==="staging"?"Boarding complete":"Choose your drop");
    setText("stage-copy",m.phase==="staging"?"Departure in "+Math.max(1,Math.ceil(4-m.time))+" seconds":"SPACE  EJECT     /     M  FLIGHT CHART");
  }
  const notice=$("notice");
  const vent=onGround&&props.some(p=>p.type==="vent"&&distance(p,a)<3.1);
  const message=a.mode==="sail"||a.mode==="fall"?'<strong>'+Math.round(a.y-ground(a.x,a.z))+' m AGL</strong> &nbsp; / &nbsp; <kbd>Z</kbd> '+(a.mode==="sail"?"Stow wing-sail":"Deploy wing-sail"):
    a.reloadUntil?'Reloading &nbsp; '+(a.reloadUntil-m.time).toFixed(1)+' s':
    a.useUntil?'Applying supply &nbsp; '+(a.useUntil-m.time).toFixed(1)+' s':
    vent?'<kbd>SPACE</kbd> Ride updraft':m.outside?'<strong>RIFTSTORM</strong> · '+f.damage+' damage / s':"";
  notice.hidden=!message;
  setHTML("notice",message);
  const drop=onGround?m.closest(a):undefined;
  const prompt=$("interaction");
  prompt.hidden=!drop;
  if(drop) {
    const top=drop.items[0], stowed=a.inventory.every(Boolean);
    const name=!drop.opened?(drop.type==="chest"?"Resonance cache":drop.type==="capsule"?"Prototype capsule":"Pilot salvage"):
      top?itemName(top):"Ammunition";
    const tier=top?.kind==="weapon"?rarities[top.tier]:null;
    const swap=drop.opened&&top&&stowed;
    setHTML("interaction",'<kbd>E</kbd> &nbsp; <strong style="color:'+itemColor(top)+'">'+name+'</strong><small>'+
      (tier?tier.symbol+" "+tier.name+" · "+(top?.kind==="weapon"?weapons[top.id].ammo:""):"Salvage")+
      (swap?" · SWAP EQUIPPED":"")+'</small>');
  }
  drawChart(mini,m,marker,yaw);
}

function handleSignal(s:Signal,m:Match){
  renderer.impact(s);
  audio.signal(s,m.player,yaw);
  if(s.type==="note") notify(s.text,3.1);
  else if(s.type==="hit"&&s.actor===0) {
    hitClass=s.zone; hitUntil=time+.16;
    if(s.broke) notify("Shield broken",1.25);
  } else if(s.type==="hit"&&s.target===0) damageUntil=time+.34;
  else if(s.type==="kill"&&s.actor===0) notify("ELIMINATED · "+m.actors[s.target].name,2.4);
}

function run(){
  const dt=Math.min(.1,renderer.engine.getDeltaTime()/1000||STEP);
  time+=dt;
  const m=match;
  if(m&&!panel){
    const lookSpeed=(keys.has("AltLeft")?.52:1)*dt*1.22;
    yaw+=lookSpeed*(Number(keys.has("ArrowRight"))-Number(keys.has("ArrowLeft")));
    pitch=clamp(pitch+lookSpeed*(Number(keys.has("ArrowUp"))-Number(keys.has("ArrowDown"))),-1.22,.98);
    accumulated+=dt;
    while(accumulated>=STEP) {
      const input:Input={
        forward:Number(keys.has("KeyW"))-Number(keys.has("KeyS")),
        strafe:Number(keys.has("KeyD"))-Number(keys.has("KeyA")),
        yaw,pitch,
        sprint:keys.has("ShiftLeft")||keys.has("ShiftRight"),
        crouch:keys.has("ControlLeft")||keys.has("ControlRight"),
        ads,fire:fire||keys.has("KeyJ")||taps.fire,
        ...taps,
      };
      if(input.fire && m.player.mode==="ground" && m.occupied?.kind==="weapon") input.aim=renderer.aim(m,yaw,pitch);
      taps={};m.step(input);accumulated-=STEP;
      for(const signal of m.signals.splice(0)) handleSignal(signal,m);
    }
    if(!m.practice&&m.field.phase!==previousPhase){
      if(previousPhase>=0) audio.tone(320,185,.55,.16,"triangle");
      previousPhase=m.field.phase;
    }
    if(m.player.mode==="ground"&&m.player.speed>2&&time>stepAt) {
      stepAt=time+(m.player.speed>7?.28:.39);
      audio.burst(380,.09,m.player.crouch?.048:.09);
    }
    if(m.placement&&downTime===0) downTime=time+.55;
    if(downTime&&time>downTime) displayPanel("results");
    if(time>hudAt){hudAt=time+.09;updateHUD(m);}
  }
  renderer.update(m,yaw,pitch,shoulder,dt);
  $("toast").hidden=!m||time>toastUntil;
  setText("toast",toastText);
  $("hit").className=time<hitUntil?"visible "+hitClass:"";
  $("vignette").className=!m?"":m.outside?"storm":time<damageUntil?"damage":"";
}

requestAnimationFrame(()=>{
  try{
    renderer=new Renderer(canvas);
    renderer.quality(low);
    drawChart($<HTMLCanvasElement>("chart-menu"),null,null,0);
    renderer.engine.onContextLostObservable.add(()=>{
      $("loading").hidden=false;
      $("loading").querySelector("span")!.textContent="Graphics context lost. Reload to restart the game.";
      renderer.engine.stopRenderLoop();
    });
    window.addEventListener("resize",()=>renderer.engine.resize());
    renderer.scene.executeWhenReady(()=>{ $("loading").hidden=true; });
    renderer.engine.runRenderLoop(run);
  }catch(error) {
    $("loading").querySelector("span")!.textContent=error instanceof Error?error.message:"Unable to initialize WebGL 2.";
    console.error(error);
  }
});

