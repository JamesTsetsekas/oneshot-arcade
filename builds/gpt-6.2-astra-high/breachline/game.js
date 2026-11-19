import * as T from 'three';
import {environment,soldier,weapon} from './world.js';
import {Match,KITS,blocks,clamp,wallRay} from './rules.js';
import {activate,sound,volume,vol} from './audio.js';
const $=id=>document.getElementById(id),canvas=$('scene'),hud=$('hud'),screen=$('screen'),modal=$('modal'),keys=new Set();
let renderer;
function error(title,text){screen.hidden=true;hud.hidden=true;modal.hidden=false;$('modalTitle').textContent=title;$('modalText').textContent=text;$('action').textContent='RELOAD';$('action').onclick=()=>location.reload()}
try{renderer=new T.WebGLRenderer({canvas,antialias:true,powerPreference:'high-performance'})}catch(e){error('Graphics unavailable','Enable WebGL 2 in your browser to enter Relay Station K-17.');throw e}
let phase='brief',kit=0,profile={xp:0,matches:0,wins:0,kit:0,sens:1,vol:.32};
try{Object.assign(profile,JSON.parse(localStorage.getItem('k17.v1')||'{}'))}catch{}
kit=[0,1,2].includes(profile.kit)?profile.kit:0;volume(clamp(Number(profile.vol)||0,0,1));const save=()=>{try{localStorage.setItem('k17.v1',JSON.stringify(profile))}catch{}};
let scene=new T.Scene(),cam=new T.PerspectiveCamera(64,1,.055,560),hands=new T.Scene(),eye=new T.PerspectiveCamera(57,1,.021,4);
renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFSoftShadowMap;renderer.setPixelRatio(Math.min(devicePixelRatio,1.4));renderer.autoClear=false;
environment(scene);hands.add(new T.HemisphereLight(0xfff2d7,0x93aaa8,2.0));let sun=new T.DirectionalLight(0xffdeb0,2.3);sun.position.set(-2,4,1.2);hands.add(sun);
const weapons=KITS.map((k,i)=>weapon(hands,i));const actors=Array.from({length:12},(_,i)=>soldier(scene,i>=6,i));actors[0].root.visible=false;
let meleeTime=0;let shadowAt=-1;renderer.shadowMap.autoUpdate=false;renderer.shadowMap.needsUpdate=true;let match,ads=0,kick=0,roll=0,fire=false,scope=false,last=performance.now(),acc=0,gameTime=0,walk=0,foot=0,flash=0,hit=0,hurt=0,toastUntil=0,lastHud=-1,tab=false,mouseHeld=false,messages=[],effects=[],recap='',hudFrames=0,aimPitch=0,lockFallback=false;
const tags=actors.map(()=>{let t=document.createElement('div');t.className='tag';$('markers').append(t);return t}),vp=new T.Vector3();
const radar=$('radar').getContext('2d');
const flashmat=new T.MeshBasicMaterial({color:0xffc24b,transparent:true,opacity:.9,depthWrite:false});let muzzle=new T.Mesh(new T.OctahedronGeometry(.065),flashmat);hands.add(muzzle);
let grenade=new T.Mesh(new T.IcosahedronGeometry(.14),new T.MeshStandardMaterial({color:0xffac45}));scene.add(grenade);
function size(){renderer.setSize(innerWidth,innerHeight,false);eye.aspect=cam.aspect=innerWidth/innerHeight;eye.updateProjectionMatrix();cam.updateProjectionMatrix()}onresize=size;size();
function kits(){let list=$('kits');list.replaceChildren();KITS.slice(0,3).forEach((k,i)=>{let b=document.createElement('button');b.className='kit'+(kit===i?' selected':'');b.innerHTML='<span class="num">0'+(i+1)+'</span><strong>'+k.name+'</strong><small>'+k.tag+'</small>';b.onclick=()=>{kit=i;profile.kit=i;save();kits();sound('click')};list.append(b)})}kits();
function notify(t,len=1.4){$('notice').textContent=t;toastUntil=gameTime+len}
function clearControls(){keys.clear();scope=fire=mouseHeld=tab=false;$('roster').hidden=true}
function lock(){let req=canvas.requestPointerLock?.();if(req?.catch)req.catch(()=>{lockFallback=true;notify('CLICK AND DRAG TO AIM',3)})}
function start(){clearControls();activate();match=new Match({kit,limit:+document.getElementById('length').value,seconds:document.getElementById('length').value==='75'?480:240,seed:Math.floor(Math.random()*1e8)});phase='play';hud.hidden=false;modal.hidden=screen.hidden=true;$('recap').hidden=true;messages=[];$('feed').innerHTML='';$('goal').textContent='FIRST TO '+match.limit;lastHud=-1;acc=0;kick=ads=hurt=hit=0;lock();sound('spawn');notify('TEAM CLASH   /   ELIMINATE CINDER UNIT',2.4)}
$('deploy').onclick=start;
function resume(){phase='play';modal.hidden=true;clearControls();lock();activate()}
function pause(){if(phase!=='play')return;phase='paused';clearControls();document.exitPointerLock?.();modal.hidden=false;$('modalTitle').textContent='On standby.';$('modalText').innerHTML='<p>WASD move · Mouse aim · LMB fire · RMB aim down sight<br>Shift sprint · C crouch · Space jump / mantle · R reload<br>1 / 2 weapon · F melee · G frag · Q pulse · 4 recon<br>Tab roster · Esc pause</p><p><label>LOOK SPEED &nbsp;<input id="sense" type="range" min=".3" max="2.5" step=".1"></label></p><p><label>AUDIO MIX &nbsp; <input id="volume" type="range" min="0" max="1" step=".05"></label></p>';$('sense').value=profile.sens;$('sense').oninput=e=>{profile.sens=+e.target.value;save()};$('volume').value=vol;$('volume').oninput=e=>{profile.vol=+e.target.value;volume(profile.vol);save()};$('action').textContent='RESUME EXERCISE';$('action').onclick=resume}
document.addEventListener('pointerlockchange',()=>{if(!document.pointerLockElement&&phase==='play'&&!lockFallback)pause()});document.addEventListener('visibilitychange',()=>{if(document.hidden)pause()});window.addEventListener('blur',pause);
canvas.addEventListener('webglcontextlost',e=>{e.preventDefault();phase='error';error('Signal interrupted','The graphics context was lost. Reload to restore the station.')});
oncontextmenu=e=>e.preventDefault();
onkeydown=e=>{if(phase!=='play')return;if(['Tab','Space','ControlLeft','ArrowDown','ArrowUp'].includes(e.code))e.preventDefault();keys.add(e.code);if(e.repeat)return;let a=match.units[0];
 switch(e.code){
 case 'Escape':pause();break;case 'Tab':tab=true;roster();break;
 case 'KeyM':if(!a.hp){kit=(kit+1)%3;match.kit=profile.kit=kit;save();kits();$('nextkit').textContent='[M]  NEXT KIT   /   '+KITS[kit].name.toUpperCase()}break;case 'KeyR':if(a.hp&&a.mag<KITS[a.weapon].mag){match.reload(a);sound('reload')}break;
 case 'Digit1':case 'Digit2':if(a.slot!==Number(e.code==='Digit2')){match.swap(a);sound('reload')}break;
 case 'Digit4':if(match.support()){sound('spawn');notify('RECON SWEEP ACTIVE')}else notify('RECON SWEEP  /  REQUIRES 3 MOMENTUM');break;
 case 'KeyF':match.melee();break;case 'KeyG':if(match.throwCharge())notify('FRAG AWAY',.6);else notify('FRAG EXPENDED',.6);break;
 case 'KeyQ':if(a.hp&&a.pulse){a.pulse=0;match.scan=3;sound('spawn');notify('SIGNAL PULSE',.9)}else notify('PULSE EXPENDED',.6);break}}
onkeyup=e=>{keys.delete(e.code);if(e.code==='Tab'){tab=false;$('roster').hidden=true}};
onmousedown=e=>{if(phase!=='play'||e.target!==canvas)return;mouseHeld=true;if(!document.pointerLockElement&&!lockFallback)lock();if(e.button===0)fire=true;if(e.button===2)scope=true};
onmouseup=e=>{if(e.button===0)fire=false;if(e.button===2)scope=false;mouseHeld=fire||scope};
onwheel=e=>{if(phase==='play'&&match.units[0].cd<=0){match.swap(match.units[0]);sound('reload')}};
onmousemove=e=>{if(phase!=='play'||(!document.pointerLockElement&&!mouseHeld)||!match.units[0].hp)return;let a=match.units[0],s=.0021*profile.sens*(1-ads*.43);a.yaw-=e.movementX*s;a.pitch=clamp(a.pitch-e.movementY*s,-1.38,1.38);roll=clamp(roll-e.movementX*.0011,-.06,.06)};
function roster(){let units=[...match.units].sort((a,b)=>a.team-b.team||b.k-a.k);$('roster').hidden=false;$('roster').innerHTML='<article><header>TEAM CLASH &nbsp; '+match.score.join(' — ')+'</header><table><tr><th>OPERATOR</th><th>UNIT</th><th>K</th><th>D</th><th>A</th></tr>'+units.map(a=>'<tr class="'+(!a.id?'me':a.team?'divider':'')+'"><td>'+a.name.toUpperCase()+(!a.id?' • YOU':'')+'</td><td>'+(a.team?'CINDER':'VECTOR')+'</td><td>'+a.k+'</td><td>'+a.d+'</td><td>'+a.assists+'</td></tr>').join('')+'</table></article>'}
function results(){phase='result';clearControls();document.exitPointerLock?.();let a=match.units[0],won=match.winner===0,xp=100+50*a.k+25*a.assists+(won?100:0);profile.xp+=xp;profile.matches++;profile.wins+=+won;save();hud.hidden=$('recap').hidden=true;modal.hidden=false;$('modalTitle').textContent=won?'Vector victory.':'Cinder victory.';$('modalText').innerHTML='<strong>FINAL SCORE &nbsp; '+match.score.join(' — ')+'</strong><p>'+a.k+' eliminations · '+a.d+' deaths · '+a.assists+' assists<br>'+Math.round(a.hits/Math.max(1,a.shots)*100)+'% accuracy · Best streak '+a.best+'</p><p>+'+xp+' FIELD XP &nbsp; / &nbsp; '+profile.xp+' TOTAL<br>'+profile.matches+' exercises completed</p>';$('action').textContent='PLAY AGAIN  ⟶';$('action').onclick=()=>{modal.hidden=true;screen.hidden=false;phase='brief'}}
function effect(o,life){scene.add(o);effects.push({o,life})}
function events(){
 let a=match.units[0];for(let e of match.events){if(e.type==='shot'){if(e.id===0){kick=1;flash=.044;a.pitch=clamp(a.pitch+.004,-1.38,1.38);sound('shot')}else{let d=Math.hypot(e.x-a.x,e.z-a.z),angle=Math.atan2(e.x-a.x,-e.z+a.z)+a.yaw;sound('enemy',Math.max(.07,1-d/45),Math.sin(angle)*.85)}
 if(!e.id&&e.ey>0&&Math.hypot(e.ex-e.x,e.ez-e.z)<68){let m=new T.Mesh(new T.IcosahedronGeometry(.066,0),new T.MeshBasicMaterial({color:0xffce78}));m.position.set(e.ex,e.ey,e.ez);effect(m,.085)}
 if(e.id!==0||a.shots%3===0){let frac=e.id?.14:.81;let g=new T.BufferGeometry().setFromPoints([new T.Vector3(e.x+(e.ex-e.x)*frac,e.y+(e.ey-e.y)*frac-.05,e.z+(e.ez-e.z)*frac),new T.Vector3(e.ex,e.ey,e.ez)]);effect(new T.Line(g,new T.LineBasicMaterial({color:e.id&&match.units[e.id].team?0xffb27a:0xffe8a3,transparent:true,opacity:.74})),.06)}
 }else if(e.type==='hit'){if(!e.from){hit=.17;sound('hit')}if(!e.to){hurt=.66;let b=match.units[e.from];$('direction').style.transform='rotate('+ (Math.atan2(b.x-a.x,-b.z+a.z)+a.yaw)+'rad)';sound('warn')}}
 else if(e.type==='melee'&&!e.id){meleeTime=.28;sound('reload')}else if(e.type==='blast'){let m=new T.Mesh(new T.IcosahedronGeometry(1.8,0),new T.MeshBasicMaterial({color:0xffcc70,transparent:true,opacity:.65}));m.position.set(e.x,e.y,e.z);effect(m,.14);sound('blast')}
 else if(e.type==='assist'&&!e.id)notify('+25   /   ELIMINATION ASSIST');
 else if(e.type==='kill'){let k=match.units[e.from],v=match.units[e.to];messages.unshift({time:gameTime,html:'<b class="'+(k.team?'foe':'')+'">'+k.name+'</b><i>⌁</i><b class="'+(v.team?'foe':'')+'">'+v.name+'</b>'});if(!e.from){hit=.28;notify('+50   /   ELIMINATED '+v.name.toUpperCase());sound('kill')}if(!e.to){recap=k.name.toUpperCase()+'  ·  '+(e.source==='melee'?'MELEE':e.source==='frag'?'FRAG CHARGE':KITS[e.weapon].name.toUpperCase())+'  ·  '+e.distance+' M';$('recapText').textContent=recap;$('nextkit').textContent='[M]  NEXT KIT   /   '+KITS[kit].name.toUpperCase();let history=v.history.filter(h=>match.time-h.time<6);$('timeline').textContent='LAST HITS    '+history.slice(-4).map(h=>'−'+h.amount).join('   /   ');sound('warn')}}
 else if(e.type==='spawn'&&!e.id){sound('spawn');notify('SIGNAL RESTORED',1)}}
 match.events.length=0
}
function mapdraw(a){
 let c=radar,w=300,h=218,sc=3.45;c.fillStyle='#243c3c';c.fillRect(0,0,w,h);c.save();c.translate(w/2,h*.54);c.scale(sc,sc);c.rotate(a.yaw);c.translate(-a.x,-a.z);
 c.strokeStyle='#74948b40';c.lineWidth=.22;for(let i=-76;i<=76;i+=4){c.beginPath();c.moveTo(i,-76);c.lineTo(i,76);c.moveTo(-76,i);c.lineTo(76,i);c.stroke()}
 c.fillStyle='#889e8f24';c.fillRect(-29,-33,58,66);c.strokeStyle='#bac6ad';c.strokeRect(-29,-33,58,66);
 for(let [x,z,w,d,h] of blocks){c.fillStyle=h>3?'#667d71':'#51695f';c.fillRect(x-w/2,z-d/2,w,d);c.strokeStyle='#a4b3a4';c.strokeRect(x-w/2,z-d/2,w,d)}
 c.fillStyle='#bfdc9c22';c.beginPath();c.moveTo(a.x,a.z);c.arc(a.x,a.z,17,-Math.PI/2-a.yaw-.6,-Math.PI/2-a.yaw+.6);c.fill();
 for(let b of match.units){if(!b.hp||b.team&&match.scan<=0&&match.time-b.fired>1.4)continue;c.save();c.translate(b.x,b.z);c.rotate(-b.yaw);c.fillStyle=b.id===0?'#edff9b':b.team?'#ff9968':'#9ee4ce';c.beginPath();if(b.team)c.arc(0,0,.78,0,6.3);else{c.moveTo(0,b.id===0?-2:-1.4);c.lineTo(1.1,1.2);c.lineTo(0,.7);c.lineTo(-1.1,1.2)}c.fill();c.restore()}c.restore();c.fillStyle='#d6e4cd';c.font='bold 13px monospace';c.fillText('N',9,17);if(match.scan>0){c.strokeStyle='#ddf394';c.beginPath();c.arc(w/2,h*.54,(match.time%1.5)*105,0,6.3);c.stroke()}}
function updateHUD(a){
 $('health').textContent=Math.ceil(a.hp);$('healthbar').style.setProperty('--loss',(100-a.hp)+'%');$('blue').textContent=String(match.score[0]).padStart(2,'0');$('red').textContent=String(match.score[1]).padStart(2,'0');
 let t=Math.ceil(match.left);$('timer').textContent=String(Math.floor(t/60)).padStart(2,'0')+':'+String(t%60).padStart(2,'0');$('zone').textContent=a.z>18?'SOUTH APRON':a.z<-19?'NORTH RIDGE':a.x<-12?'OPS WING':a.x>12?'MAINTENANCE':'DISH COURTYARD';
 $('rounds').textContent=String(a.mag).padStart(2,'0');$('capacity').textContent='/ '+KITS[a.weapon].mag;$('weaponname').textContent=KITS[a.weapon].name.toUpperCase();$('weaponclass').textContent='0'+(a.slot+1)+' / '+KITS[a.weapon].type.toUpperCase();$('firemode').textContent=a.reloading>0?'↻ RELOADING':'▮ G  FRAG '+a.grenade+'    ◈ Q  PULSE '+a.pulse;
 $('mom').textContent=a.ready?'READY':Math.min(3,a.momentum)+' / 3';document.querySelectorAll('.pips i').forEach((el,i)=>el.classList.toggle('on',a.momentum>i));$('recap').hidden=!!a.hp;if(!a.hp)$('respawn').textContent='RECONNECT IN '+Math.ceil(a.dead)+' S';$('reticle').hidden=!a.hp;$('reticle').classList.toggle('ads',ads>.7);if(gameTime>toastUntil)$('notice').textContent='';
 messages=messages.filter(m=>gameTime-m.time<4.25).slice(0,4);let html=messages.map(m=>'<div class="log">'+m.html+'</div>').join('');if($('feed').innerHTML!==html)$('feed').innerHTML=html;mapdraw(a);if(tab)roster()
}
function render(now){
 let dt=Math.min(.10,(now-last)/1000);last=now;gameTime+=dt;
 let play=phase==='play',live=match&&phase!=='brief',a=live?match.units[0]:null;
 let forward=+keys.has('KeyW')-+keys.has('KeyS'),strafe=+keys.has('KeyD')-+keys.has('KeyA'),moving=!!(forward||strafe),sprint=keys.has('ShiftLeft')&&moving&&!scope&&!fire,crouch=keys.has('KeyC')||keys.has('ControlLeft');
 if(play){acc+=dt;while(acc>=1/60){match.tick(1/60,{forward,strafe,sprint,crouch,ads:scope,jump:keys.has('Space'),fire});acc-=1/60}events();if(match.winner!==null)results()}
 if(live){meleeTime=Math.max(0,meleeTime-dt);let thrust=Math.sin(meleeTime/.28*Math.PI);let blend=1-Math.exp(-dt*13);ads+=(Number(scope&&a.hp>0&&a.reloading<=0)-ads)*blend;kick*=Math.exp(-dt*16);roll*=Math.exp(-dt*11);hit-=dt;flash-=dt;hurt=Math.max(0,hurt-dt*1.5);
 if(moving&&play&&a.hp){walk+=dt*(sprint?14:10);foot+=dt;if(foot>(sprint?.27:.38)){foot=0;sound('step')}}
 cam.position.set(a.x,a.y+(a.hp?(a.crouch?1.15:1.67):.68),a.z);cam.rotation.order='YXZ';cam.rotation.set(a.pitch+kick*.009,a.yaw,0,'YXZ');cam.fov=T.MathUtils.radToDeg(2*Math.atan(Math.tan((90-22*ads)*Math.PI/360)/cam.aspect));cam.updateProjectionMatrix();cam.updateMatrixWorld();
 for(let b of match.units.slice(1)){let model=actors[b.id];model.root.visible=b.hp>0;model.root.position.set(b.x,b.y,b.z);model.root.rotation.y=b.yaw;model.legs.forEach((l,i)=>l.rotation.x=Math.sin(match.time*(b.target?4:9)+b.id+i*Math.PI)*(b.target?.12:.53));let el=tags[b.id];let dx=b.x-a.x,dz=b.z-a.z,d=Math.hypot(dx,dz),show=b.hp&&d<36&&a.hp&&wallRay(a.x,cam.position.y,a.z,dx/d,(1.8-cam.position.y)/d,dz/d,d)>=d-.1;vp.set(b.x,b.y+2.15,b.z).project(cam);show=show&&vp.z>0&&vp.z<1&&Math.abs(vp.x)<.95&&Math.abs(vp.y)<.88;
 el.hidden=!show;if(show){el.className='tag'+(b.team?' enemy':'');el.textContent=b.team&&d>18?'':b.name.toUpperCase();el.style.left=(vp.x*.5+.5)*100+'%';el.style.top=(-vp.y*.5+.5)*100+'%'}}
 grenade.visible=!!match.charges.length;if(grenade.visible){let g=match.charges[0];grenade.position.set(g.x,g.y,g.z)}
 let gun=weapons[a.weapon];weapons.forEach(m=>m.visible=m===gun&&a.hp>0);let reload=a.reloading>0?Math.sin(Math.PI*(1-a.reloading/KITS[a.weapon].reload)):0;
 let bob=moving&&a.hp?Math.sin(walk)*.009*(1-ads):0;gun.position.set(.273*(1-ads)+roll*.32+bob,-.252+.031*ads+bob*.65-reload*.13,-.62+.16*ads+kick*.046-thrust*.20);gun.rotation.set(.016*(1-ads)+kick*.07-reload*.67-(sprint?.19:0),.225*(1-ads)+reload*.3,-.045*(1-ads)+roll+reload*.64+thrust*.49);
 gun.updateMatrixWorld();muzzle.visible=flash>0&&a.hp>0;if(muzzle.visible){muzzle.position.copy(gun.localToWorld(vp.set(0,.028,a.weapon===3?-.46:a.weapon===1?-.79:-.89)));muzzle.scale.set(.7,.85,2.4)}
 if(play&&gameTime-lastHud>.075){updateHUD(a);lastHud=gameTime}$('hitmark').style.opacity=hit>0?'1':'0';$('hurt').style.opacity=hurt+Math.max(0,.23*(1-a.hp/50));$('direction').style.opacity=hurt>0?'1':'0'
 }else{grenade.visible=false;actors.forEach(m=>m.root.visible=false);cam.position.set(-.8+Math.sin(now*.000075)*.7,3.7,24);cam.lookAt(-10,5.15,-6);cam.fov=55;cam.updateProjectionMatrix()}
 for(let i=effects.length-1;i>=0;i--){let e=effects[i];e.life-=dt;if(e.life<=0){scene.remove(e.o);e.o.geometry.dispose();e.o.material.dispose();effects.splice(i,1)}}
 if(live&&gameTime-shadowAt>.18){renderer.shadowMap.needsUpdate=true;shadowAt=gameTime}renderer.clear();renderer.render(scene,cam);if(live&&phase!=='result'&&a.hp){renderer.clearDepth();renderer.render(hands,eye)}requestAnimationFrame(render)
}requestAnimationFrame(render);






