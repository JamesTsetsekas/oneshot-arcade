import './style.css';
import {build} from './world.js';import {create,advance,grade,nearest,target,tier,dist,route,taxis,stops,people,XS,ZS} from './rules.js';import {Radio} from './audio.js';
const $=id=>document.getElementById(id),radio=new Radio();let view,mode='menu',id=0,s=create(),keys={},acc=0,last=0,best=0,toast=0,bigMap=false;
try{best=Math.max(0,Number(localStorage.getItem('gp-best-v1'))||0);radio.enabled=localStorage.getItem('gp-muted')!=='1'}catch{}
await document.fonts.ready;
try{view=build($('city'))}catch(e){$('error').hidden=false;throw e}
$('city').addEventListener('webglcontextlost',e=>{e.preventDefault();mode='error';$('error').hidden=false;$('error').textContent='Graphics connection lost. Reload to return to Galeport.'});
function choose(i){id=i;s=create(id);[...$('cars').children].forEach((b,n)=>b.classList.toggle('active',n===i))}
taxis.forEach((t,i)=>{let b=document.createElement('button');b.innerHTML=t.name+'<small>'+t.class+'</small>';b.onclick=()=>choose(i);$('cars').append(b)});choose(0);
function sync(){let m=mode==='menu';$('menu').hidden=!m;$('overlay').hidden=!['pause','result'].includes(mode);$('hud').hidden=m;$('pause').hidden=mode!=='play'&&mode!=='pause';$('pause').textContent=mode==='pause'?'▷':'Ⅱ';
 $('sound').innerHTML='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M3 9h4l5-4v14l-5-4H3z"/>'+ (radio.enabled?'<path d="M16 8q4 4 0 8m3-11q7 7 0 14"/>':'<path d="m16 9 6 6m0-6-6 6"/>')+'</svg>';
 $('sound').setAttribute('aria-pressed',radio.enabled?'true':'false')}
function start(){s=create(id);mode='play';keys={};acc=0;toast=0;radio.start();radio.cue('start');sync()}
function pause(){if(mode==='play'){mode='pause';keys={};$('overlayTitle').textContent='On break';$('details').textContent='Shift clock paused.';$('resume').hidden=false}else if(mode==='pause')mode='play';sync()}
function finish(){mode='result';best=Math.max(best,s.score);try{localStorage.setItem('gp-best-v1',String(best))}catch{}$('overlayTitle').textContent='Shift rank '+grade(s);$('details').innerHTML=[['Fare total','$'+s.score],['Deliveries',s.delivered],['Style tips','$'+s.tips],['Best chain',s.best],['Collisions',s.hits],['Service cuts found',s.found.length],['Local record','$'+best]].map(([a,b])=>'<div>'+a+'<b>'+b+'</b></div>').join('');$('resume').hidden=true;radio.cue('finish');sync()}
$('start').onclick=$('restart').onclick=start;$('resume').onclick=$('pause').onclick=pause;$('garage').onclick=()=>{mode='menu';s=create(id);sync()};$('sound').onclick=()=>{radio.enabled=!radio.enabled;radio.start();try{localStorage.setItem('gp-muted',radio.enabled?'0':'1')}catch{}sync()};
onkeydown=e=>{if(['Space','ArrowUp','ArrowDown','ArrowLeft','ArrowRight'].includes(e.code)&&mode==='play')e.preventDefault();keys[e.code]=true;if(e.repeat)return;if(e.code==='Escape')pause();if(e.code==='Enter'&&['menu','result'].includes(mode)&&document.activeElement?.tagName!=='BUTTON')start();if(e.code==='Tab'&&mode==='play'&&!s.fare){e.preventDefault();s.choice=s.candidates[(s.candidates.indexOf(target(s))+1)%s.candidates.length]}if(e.code==='KeyM'){bigMap=!bigMap;document.querySelector('.mapbox').style.width=bigMap?'min(35vw,420px)':''}};onkeyup=e=>delete keys[e.code];onblur=()=>{keys={};if(mode==='play')pause()};
function input(){let g=navigator.getGamepads?.()[0],steer=g?.axes[0]||0;return {go:keys.KeyW||keys.ArrowUp||g?.buttons[7]?.pressed,brake:keys.KeyS||keys.ArrowDown||g?.buttons[6]?.pressed,left:keys.KeyA||keys.ArrowLeft||Math.max(0,-steer-.1),right:keys.KeyD||keys.ArrowRight||Math.max(0,steer-.1),boost:keys.ShiftLeft||keys.ShiftRight||g?.buttons[1]?.pressed,drift:keys.Space||g?.buttons[0]?.pressed,reset:keys.KeyR}}
const ctx=$('map').getContext('2d');
function map(idx){
 let c=ctx,w=c.canvas.width,h=c.canvas.height;c.save();c.fillStyle='#66b8bf';c.fillRect(0,0,w,h);
 let scale=bigMap?.64:1.9,ox=bigMap?215:180-s.x*scale,oz=bigMap?140:108-s.z*scale;c.translate(ox,oz);c.scale(scale,scale);
 c.fillStyle='#c4c4aa';c.fillRect(-155,-205,164,316);c.fillStyle='#e4dcc0';for(let x of XS)c.fillRect(x-6,-201,12,310);for(let z of ZS)c.fillRect(-151,z-6,158,12);
 c.lineWidth=1;c.strokeStyle='#95a89c';for(let x of XS)for(let z of ZS){c.strokeRect(x-39,z-38,29,28)}
 c.setLineDash([3,2]);c.lineWidth=1.9;c.strokeStyle='#c06532';c.beginPath();c.moveTo(s.x,s.z);for(const [x,z] of route(s,idx))c.lineTo(x,z);c.stroke();c.setLineDash([]);
 for(let i of s.fare?[idx]:s.candidates){let [x,z]=stops[i];c.beginPath();c.arc(x,z,3.6,0,7);c.fillStyle=s.fare?'#ffd34e':'#8cdc91';c.fill();c.strokeStyle='#233e45';c.lineWidth=1.3;c.stroke()}
 c.translate(s.x,s.z);c.rotate(s.yaw);c.beginPath();c.moveTo(0,-6);c.lineTo(4.4,4.2);c.lineTo(0,2.8);c.lineTo(-4.4,4.2);c.closePath();c.fillStyle='#ff7855';c.fill();c.lineWidth=1.4;c.strokeStyle='#203845';c.stroke();c.restore();
}
function hud(m){document.body.classList.toggle('boosting',s.boosting&&mode==='play');
 let f=s.fare,idx=m.idx,meters=Math.round(dist(s,...stops[idx])),time=Math.ceil(s.time);
 $('clock').textContent=String(Math.floor(time/60)).padStart(2,'0')+':'+String(time%60).padStart(2,'0');document.querySelector('.clockline b').style.width=Math.min(100,s.time/60*100)+'%';
 $('money').textContent='$'+s.score.toLocaleString();$('count').textContent=String(s.delivered).padStart(2,'0')+' DELIVER'+(s.delivered===1?'Y':'IES');
 $('objective').textContent=f?stops[idx][2]:'Pick up a rider';$('subtask').textContent=f?people[f.from%5][0]+' aboard   /   '+Math.max(0,Math.ceil(s.patience))+'s patience':stops[idx][2]+'   /   '+tier(s,idx)+' FARE';document.querySelector('#pat i').style.width=(f?Math.max(0,s.patience/s.par)*100:100)+'%';
 let mk=$('marker');mk.classList.toggle('drop',!!f);mk.hidden=!m.visible||m.x<20||m.x>innerWidth-20||m.y<126||m.y>innerHeight*.81;mk.style.left=m.x+'px';mk.style.top=m.y+'px';mk.querySelector('b').textContent=(f?'DROP OFF':tier(s,idx)+' PICKUP')+'  •  '+meters+' M';mk.querySelector('svg').innerHTML=f?'<path d="M6 4h3v24H6zM10 5q4-3 9 0t9 0v13q-5 3-9 0t-9 0z"/>':'<circle cx="16" cy="9" r="5"/><path d="M6 27v-5q0-7 10-7t10 7v5z"/>';
 let p=route(s,idx)[0]||stops[idx],a=Math.atan2(p[0]-s.x,s.z-p[1])-s.yaw;a=Math.atan2(Math.sin(a),Math.cos(a));$('turn').textContent=meters<7?'■  STOP HERE':(Math.abs(a)>2.5?'↶  TURN BACK':a>.48?'↱  RIGHT':a<-.48?'↰  LEFT':'↑  STRAIGHT')+'   ·   '+meters+' M';
 $('speed').textContent=String(Math.round(Math.abs(s.v)*3.6)).padStart(3,'0');document.querySelector('.meter i').style.width=s.boost+'%';map(idx);
 if(s.events.length){const [name,msg]=s.events.at(-1);radio.cue(name);document.querySelector('#announce b').textContent=name;document.querySelector('#announce span').textContent=msg;toast=s.t+2.1;s.events=[]}
 $('announce').style.display=s.t<toast?'block':'none';document.querySelector('.speedstripes').textContent=s.chain>0?'?'+s.pulse:'///';
}
function frame(now){let dt=Math.min(.1,(now-last)/1000||0);last=now;if(mode==='play'){acc+=dt;let k=input();while(acc>=1/60){advance(s,k);acc-=1/60;if(s.end){finish();break}}}let m=view.render(s,dt,mode==='menu');if(mode!=='menu')hud(m);radio.tick(s,mode==='play');requestAnimationFrame(frame)}
sync();requestAnimationFrame(frame);
if(import.meta.env.PROD && 'serviceWorker' in navigator)navigator.serviceWorker.register('./sw.js').catch(()=>{});
