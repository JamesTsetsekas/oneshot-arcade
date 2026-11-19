import './style.css';
import {angleDelta,distance,type Point} from './district';
import {Sound} from './audio';
import {mapScale,paintMap} from './map';
import {View} from './renderer';
import {loadSave,writeSave} from './save';
import {Game,models,neutral} from './simulation';

const surface=document.querySelector<HTMLCanvasElement>('#view')!;
const ui=document.querySelector<HTMLElement>('#interface')!;
const $=<T extends HTMLElement=HTMLElement>(id:string)=>document.getElementById(id) as T;

ui.innerHTML=`
<div id="hud" hidden>
  <div class="tag"><i aria-hidden="true" class="glyph"></i><div><strong>MERIDIAN RUN</strong><small>PORT MERIDIAN · SOUTH QUAY</small></div></div>
  <div class="session"><strong id="cash"></strong><small id="trust"></small></div>
  <section class="objective" aria-label="Current objective">
    <div class="eyebrow" id="mission-id"></div><h1 id="task"></h1><p id="mission-detail"></p>
    <footer class="micro"><span id="mission-name"></span><strong id="distance"></strong></footer>
  </section>
  <section class="alert" id="alert" hidden><small id="alert-id">Harbor Patrol</small><strong id="alert-state"></strong><div class="segments" aria-hidden="true"><i></i><i></i><i></i><i></i><i></i></div></section>
  <div class="mark" id="mark" hidden><strong id="mark-distance"></strong><i></i></div>
  <div class="reticle" id="reticle" hidden></div>
  <div class="notice" id="notice" aria-live="polite" hidden><strong id="notice-title"></strong><span id="notice-copy"></span></div>
  <div class="handoff" id="handoff" hidden><kbd class="key" id="prompt-key"></kbd><span id="prompt-text"></span></div>
  <section class="vitals" aria-label="Player status"><header><span class="eyebrow">ROWAN VEY</span><span class="num" id="health"></span></header><div class="bar"><div id="healthbar"></div></div><div class="bar stamina"><div id="stamina"></div></div><div id="loadout"><span>PULSE COIL</span><span id="ammo"></span></div></section>
  <section id="speed" class="speed" hidden><strong id="kmh"></strong><span class="unit">KM/H</span><small id="car-model"></small></section>
  <section class="nav" aria-label="Minimap"><header><span>QUAY NAV</span><b>↑ N</b></header><canvas id="mini-map" width="306" height="205"></canvas><footer><strong id="nav-name"></strong><span><kbd>M</kbd> MAP</span></footer></section>
  <div id="hotkeys" class="hotkeys"></div>
</div>
<div id="menu" hidden>
  <div class="menu-brand"><i class="glyph"></i> PORT MERIDIAN · SOUTH QUAY</div>
  <h1>Meridian<br><span>Run</span></h1>
  <p>Run deliveries along the South Quay seafront. When a market contact asks you to copy a port ledger, keep a route home in mind.</p>
  <div class="menu-actions">
    <button class="action primary" id="start">New game <small>First Shift →</small></button>
    <button class="action" id="new" hidden>New game <small>Restart First Shift</small></button>
    <button class="action" id="settings-menu">Settings <small>Controls / Audio</small></button>
  </div>
  <div class="dossier"><div class="eyebrow">Rowan Vey / Independent Courier</div><strong>One last<br>delivery.</strong><span>South Quay at 16:20</span></div>
  <footer class="menu-meta"><span>VEY DISPATCH</span><span>CONTINUOUS STORY / FREE ROAM</span></footer>
</div>
<div id="pause" class="overlay" hidden><section class="sheet" aria-label="Pause menu">
<span class="eyebrow">VEY DISPATCH</span><h2>Run paused</h2>
<button class="action primary" id="resume">Resume <small>Esc</small></button>
<button class="action" id="settings-pause">Settings</button>
<button class="action" id="checkpoint">Return to checkpoint</button>
<button class="action" id="quit">Main menu</button>
</section></div>
<div id="settings" class="overlay" hidden><section class="sheet" aria-label="Settings"><span class="eyebrow">Field preferences</span><h2>Settings</h2>
<label>Sound <input type="checkbox" checked id="sound"></label>
<label>Mouse sensitivity <input type="range" min=".3" max="2.2" value="1" step=".05" id="sensitivity"></label>
<label>Reduced camera motion <input type="checkbox" id="reduced"></label>
<p>On foot, use WASD to move, mouse to look, Shift to sprint, Ctrl to crouch, and Space to hop. E interacts. Right mouse aims, left fires a stun pulse, and R refills the coil.</p>
<p>In a vehicle, use WASD to drive, Space to brake, F to exit, H to honk, and C to change camera. M opens the map.</p>
<button class="action primary" id="settings-close">Back <small>Esc</small></button></section></div>
<div id="map" class="overlay" hidden><section class="sheet map-sheet" aria-label="District map"><header><div><span class="eyebrow">PORT MERIDIAN / STREET PLAN</span><h2>South Quay</h2></div><button class="action" id="map-close">Close (M)</button></header>
<canvas id="full-map" width="900" height="540" aria-label="District map. Click to set a waypoint."></canvas><div class="marker-legend"><span>◆ Objective &nbsp;&nbsp; ▲ You &nbsp;&nbsp; ● Alert search area</span><span>Click to set waypoint <button class="action" id="waypoint-clear" style="display:inline-flex">Clear</button></span></div>
</section></div>
<div id="failure" class="overlay" hidden><section class="sheet"><span class="eyebrow">VEY DISPATCH</span><h2>Run interrupted</h2><p>Rowan is back in Dispatch care. Your most recent checkpoint is ready.</p><button class="action primary" id="retry">Retry checkpoint</button><button class="action" id="fail-menu">Main menu</button></section></div>
<div id="error" class="overlay" hidden><section class="sheet"><span class="eyebrow">MERIDIAN RUN</span><h2>Unable to load the Quay</h2><p id="error-detail"></p><button class="action primary" id="reload">Reload</button></section></div>`;

let view:View;
function fail(message:string){$('error-detail').textContent=message;$('error').hidden=false;}
try{view=new View(surface);}catch(error){fail((error as Error).message+' Enable hardware acceleration in a desktop browser and reload.');}
$('reload').onclick=()=>location.reload();
surface.addEventListener('webglcontextlost',event=>{event.preventDefault();fail('The graphics context was lost. Reload to resume from the latest checkpoint.');});

const stored=()=>{try{return loadSave(localStorage);}catch{return null;}};
const save=(game:Game)=>{try{return writeSave(localStorage,game.progress);}catch{return false;}};
const mini=$<HTMLCanvasElement>('mini-map'),large=$<HTMLCanvasElement>('full-map');
const sound=new Sound(),keys=new Set<string>();
let game=new Game(),mode:'menu'|'play'|'pause'|'settings'|'map'|'failure'='menu',settingsFrom:'pause'|'menu'='menu';
let yaw=.16,pitch=0,aim=false,freeLook=0,cameraMode=0,shoulder=1,sensitivity=1,reduced=false,dragging=false,waypoint:Point|null=null;
let lastvehicle=false,lastHud=-1,lastTone='',damageStamp=-1;
const text=(id:string,value:string)=>{const el=$(id);if(el.textContent!==value)el.textContent=value;};
const actionRow=(driving:boolean)=>['<span><kbd class="key">WASD</kbd>'+(driving?'Drive':'Move')+'</span>',
  driving?'<span><kbd class="key">SPACE</kbd>Brake</span>':'<span><kbd class="key">SHIFT</kbd>Sprint</span>',
  driving?'<span><kbd class="key">F</kbd>Exit</span>':'<span><kbd class="key">E</kbd>Interact</span>',
  '<span><kbd class="key">M</kbd>Map</span>','<span><kbd class="key">ESC</kbd>Pause</span>'].join('');

function go(next:typeof mode){
  mode=next;keys.clear();aim=false;dragging=false;
  if(mode!=='play'&&document.pointerLockElement===surface)document.exitPointerLock();
  for(const id of ['menu','map','pause','settings','failure'])$(id).hidden=mode!==id;
  $('hud').hidden=mode!=='play';
  if(mode==='menu'){
    const has=!!stored();
    $('start').innerHTML=has?'Continue <small>Safe checkpoint →</small>':'New game <small>First Shift →</small>';
    $('new').hidden=!has;
  }
  if(mode==='map')paintMap(large,game,waypoint,true);
  if(mode==='play')surface.focus();
}
function begin(useSave:boolean){
  game=new Game(useSave?stored()?.progress:undefined);
  if(!useSave)save(game);
  yaw=game.progress.stage==='mount'?.12:-1.23;pitch=0;waypoint=null;cameraMode=0;lastvehicle=false;freeLook=0;lastHud=-1;lastTone='';damageStamp=-1;
  view.reset();sound.start();go('play');
  $('hotkeys').innerHTML=actionRow(false);
}
$('start').onclick=()=>begin(!!stored());$('new').onclick=()=>begin(false);
$('resume').onclick=()=>go('play');$('retry').onclick=()=>begin(true);$('checkpoint').onclick=()=>begin(true);
$('quit').onclick=()=>go('menu');$('fail-menu').onclick=()=>go('menu');$('map-close').onclick=()=>go('play');
$('settings-menu').onclick=()=>{settingsFrom='menu';go('settings');};
$('settings-pause').onclick=()=>{settingsFrom='pause';go('settings');};
$('settings-close').onclick=()=>go(settingsFrom);
$<HTMLInputElement>('sound').onchange=e=>sound.muted=!(e.target as HTMLInputElement).checked;
$<HTMLInputElement>('sensitivity').oninput=e=>sensitivity=Number((e.target as HTMLInputElement).value);
$<HTMLInputElement>('reduced').onchange=e=>reduced=(e.target as HTMLInputElement).checked;
large.onclick=e=>{
  const box=large.getBoundingClientRect();
  const point=mapScale(large,game,true).world((e.clientX-box.left)/box.width*large.width,(e.clientY-box.top)/box.height*large.height);
  if(point.x>=-158&&point.x<=158&&point.z>=-121&&point.z<=194){waypoint=point;paintMap(large,game,waypoint,true);}
};
$('waypoint-clear').onclick=()=>{waypoint=null;paintMap(large,game,waypoint,true);};
const handled=new Set(['ArrowUp','ArrowDown','ArrowLeft','ArrowRight','Space','Tab','ControlLeft','KeyW','KeyA','KeyS','KeyD','KeyM']);
document.addEventListener('keydown',e=>{
  if(e.code==='Escape'){
    e.preventDefault();
    if(e.repeat)return;
    if(mode==='settings')go(settingsFrom);
    else if(mode==='map'||mode==='pause')go('play');
    else if(mode==='play')go('pause');
    return;
  }
  if(e.code==='KeyM'&&!e.repeat&&(mode==='play'||mode==='map')){e.preventDefault();go(mode==='map'?'play':'map');return;}
  if(mode!=='play')return;
  if(handled.has(e.code))e.preventDefault();
  keys.add(e.code);
  if(e.repeat)return;
  switch(e.code){
    case 'KeyE':game.interact();break;
    case 'KeyF':game.exit();break;
    case 'Space':game.jump();break;
    case 'KeyR':game.recharge();break;
    case 'KeyC':if(game.driving)cameraMode=(cameraMode+1)%3;break;
    case 'KeyX':
      if(game.driving){yaw+=Math.PI;freeLook=1.05;}else shoulder*=-1;
      break;
    case 'KeyH':
      if(game.driving)sound.tone(290,.27,.18,'triangle',267);else game.armed=false;
      break;
  }
});
document.addEventListener('keyup',e=>keys.delete(e.code));
window.addEventListener('blur',()=>{keys.clear();aim=false;dragging=false;});
surface.addEventListener('contextmenu',e=>e.preventDefault());
surface.addEventListener('mousedown',e=>{
  if(mode!=='play')return;
  e.preventDefault();
  if(e.button===2){aim=!game.driving;dragging=true;return;}
  if(e.button===1){dragging=true;return;}
  if(e.button!==0)return;
  if(document.pointerLockElement===surface||aim){
    game.fire(yaw);
    if(game.shot?.time===.11)sound.tone(516,.16,.22,'triangle',138);
  }else{
    dragging=true;
    try{const request=surface.requestPointerLock?.();if(request&&'catch' in request)void request.catch(()=>{});}catch{ /* Drag works without pointer lock. */ }
  }
});
window.addEventListener('mouseup',e=>{if(e.button===2)aim=false;dragging=false;});
document.addEventListener('mousemove',e=>{
  if(mode!=='play'||(document.pointerLockElement!==surface&&!dragging))return;
  yaw+=e.movementX*.00265*sensitivity;
  pitch=Math.max(-.35,Math.min(.34,pitch-e.movementY*.00175*sensitivity));
  freeLook=1.35;
});

function hud(){
  const {player:p,progress:q,driving:v,alert}=game,g=game.goal,d=Math.round(distance(p,g));
  text('cash',q.cash.toString().padStart(3,'0')+' CR');text('trust','TRUST '+q.trust+' · SOUTH QUAY');
  text('mission-id',g.label);text('task',g.task);text('mission-detail',g.detail);
  text('mission-name',g.name);text('distance',q.stage==='evade'?'LOSE ALERT':d+' M');
  $('alert').hidden=alert.phase==='Clear';text('alert-id',alert.tier?'HARBOR PATROL / TIER '+alert.tier:'HARBOR PATROL');
  text('alert-state',alert.phase);
  $('alert').querySelectorAll('i').forEach((el,i)=>el.classList.toggle('on',i<alert.tier));
  text('health',Math.ceil(p.health).toString().padStart(3,'0'));
  $('healthbar').style.transform='scaleX('+p.health/100+')';$('stamina').style.transform='scaleX('+p.stamina/8+')';
  text('ammo',game.reload?'CHARGING':p.charges+' / '+p.reserve);$('reticle').hidden=!aim;
  $('speed').hidden=!v;
  if(v){text('kmh',Math.round(Math.abs(v.speed)*3.6).toString().padStart(2,'0'));text('car-model',models[v.type].name+' · '+v.integrity+'%');}
  const prompt=game.prompt;
  $('handoff').hidden=!prompt;
  if(prompt){text('prompt-key',prompt[0]);text('prompt-text',prompt[1]);}
  const n=game.notice;
  $('notice').hidden=n.time<=0;text('notice-title',n.title);text('notice-copy',n.body);
  if(n.time>0&&lastTone!==n.title){
    lastTone=n.title;
    sound.tone(n.title.includes('confirmed')||n.title.includes('delivered')?587:220,.32,.16,'sine');
  }
  if(n.time<=0)lastTone='';
  text('nav-name',waypoint?'Custom waypoint':q.stage==='evade'?'Alert search area':g.name);
  paintMap(mini,game,waypoint);
}

if(view!){
  go('menu');
  let previous=performance.now(),accum=0;
  view.engine.runRenderLoop(()=>{
    const now=performance.now(),dt=Math.min(.067,(now-previous)/1000);
    previous=now;
    if(mode==='play'){
      const v=game.driving;
      if(!!v!==lastvehicle){
        if(v){yaw=v.yaw;pitch=0;freeLook=0;sound.tone(140,.21,.14,'triangle',75);}
        $('hotkeys').innerHTML=actionRow(!!v);lastvehicle=!!v;
      }
      if(v){
        freeLook=Math.max(0,freeLook-dt);
        if(!freeLook){
          yaw+=angleDelta(yaw,v.yaw)*Math.min(dt*(reduced?16:6),1);pitch*=Math.exp(-dt*4);
        }
      }
      accum+=dt;
      const input={...neutral,w:keys.has('KeyW')||keys.has('ArrowUp'),a:keys.has('KeyA')||keys.has('ArrowLeft'),
        s:keys.has('KeyS')||keys.has('ArrowDown'),d:keys.has('KeyD')||keys.has('ArrowRight'),
        sprint:keys.has('ShiftLeft')||keys.has('ShiftRight'),crouch:keys.has('ControlLeft')||keys.has('ControlRight'),brake:keys.has('Space'),aim,yaw};
      while(accum>=1/60){game.step(1/60,input);accum-=1/60;}
      if(game.saveNeeded){game.saveNeeded=false;if(!save(game))game.show('Save unavailable','The browser blocked local storage.');}
      if(game.failed)go('failure');
      if(damageStamp!==game.damagedAt){if(damageStamp>0)sound.tone(76,.18,.16,'square',52);damageStamp=game.damagedAt;}
      if(now-lastHud>66){lastHud=now;hud();}
    }else accum=0;
    sound.update(game,mode==='play');
    if(!['pause','map','settings','failure'].includes(mode)||lastHud<0){
      view.draw(game,dt,mode==='menu'?.31:yaw,pitch,aim,cameraMode,shoulder);
      const m=view.marker;
      $('mark').hidden=!m;
      if(m){$('mark').style.left=m.x+'%';$('mark').style.top=m.y+'%';text('mark-distance',Math.round(distance(game.player,game.goal))+' M');}
    }
  });
}
if(import.meta.env.PROD&&'serviceWorker' in navigator) void navigator.serviceWorker.register('./sw.js').catch(()=>{});
