import './style.css';
import { HEROES, ITEMS, onIsland, TALENTS, v } from './content.ts';
import type { HeroId, ItemId, Slot, Talent, Vec } from './content.ts';
import { icon } from './icons.ts';
import { Battlefield } from './render.ts';
import { Match, TICK, xpGate } from './sim.ts';
import type { Command } from './sim.ts';
import { mapPoint, minimap } from './minimap.ts';
import { mute, muted, sound, unlock } from './audio.ts';
import { draft, get, history, home, hud, manual, result, save, scoreboard, shop, timeText } from './ui.ts';

const app=get('app')!, overlay=document.createElement('div');
overlay.id='overlay';app.after(overlay);
let game=new Match(), screen:'home'|'draft'|'match'|'result'='home';
let modal:''|'history'|'shop'|'score'|'help'|'map'='';
let chosen:HeroId='suri',talents:Talent[]=['vault','mend'],tutorial=false;
let cameraFollow=true,look=v(0,0),cursor=v(innerWidth/2,innerHeight/2),aim:number|null=null,quickPreview=false,sweep=false;
let tip='',tipUntil=0,hudAt=0,mapAt=0,inventory='',lastFeed=0,startWall=performance.now();
let tutorialStep=0, moved=false, castUsed=false, recalled=false, matchSpeed=1, graphicsLost=false;
const battlefield=initialize();
function initialize(){
  try {
    const renderer=new Battlefield(get<HTMLCanvasElement>('world')!,get<HTMLCanvasElement>('marks')!);
    renderer.surface.addEventListener('webglcontextlost',event=>{
      event.preventDefault();graphicsLost=true;overlay.innerHTML='';showError('The graphics context was lost. Reload to restart Crownfall.');
    });
    return renderer;
  } catch(error) {
    showError(error instanceof Error?error.message:'The graphics renderer could not load.');
    return null;
  }
}
function showError(message:string){
  app.innerHTML='<div class="modal-screen"><section class="panel modal"><h2>Crownfall</h2><p id="error-text"></p><button class="primary" data-action="reload">Reload</button></section></div>';
  get('error-text')!.textContent=message;
}
function page(next:typeof screen) {
  screen=next;modal='';overlay.innerHTML='';
  document.body.dataset.screen=next;
  if(next==='home') app.innerHTML=home();
  else if(next==='draft') app.innerHTML=draft(HEROES.find(h=>h.id===chosen)!,talents,tutorial);
  else if(next==='match') app.innerHTML=hud(game,tutorial);
  else {
    app.innerHTML=hud(game,tutorial);
    overlay.innerHTML=result(game);
  }
  hudAt=0;inventory='';
}
function start(){
  if(!battlefield||talents.length!==2) return;
  game=new Match(chosen,[talents[0],talents[1]]);
  tutorialStep=0;matchSpeed=1;moved=false;castUsed=false;recalled=false;
  lastFeed=0;tipUntil=0;aim=null;quickPreview=false;sweep=false;cameraFollow=true;
  look={...game.player.p};battlefield.zoom=34;battlefield.moveCamera(look,0,true);
  page('match');sound('objective');
}
function open(next:typeof modal){
  modal=next;aim=null;quickPreview=false;sweep=false;
  overlay.innerHTML=next==='history'?history():next==='shop'?shop(game):next==='score'?scoreboard(game):next==='help'?manual(matchSpeed):
    next==='map'?'<div class="modal-screen"><section class="modal panel map-modal"><button class="icon-button modal-close" data-action="close" aria-label="Close">×</button><p class="eyebrow">THE BROKEN DIADEM</p><h2>Tactical map</h2><canvas id="big-map" width="904" height="548" aria-label="Expanded tactical map"></canvas><p>Click to inspect · Right-click to move</p></section></div>':'';
  hudAt=0;
}
function action(name:string){
  if(name==='reload'){location.reload();return;}
  if(!battlefield) return;
  unlock();sound('click');
  if(name==='practice'||name==='tutorial'){tutorial=name==='tutorial';page('draft');}
  if(name==='start') start();
  if(name==='home'||name==='leave') page('home');
  if(name==='history') open('history');
  if(name==='close') open('');
  if(name==='help') open(modal==='help'?'':'help');
  if(name==='shop') open(modal==='shop'?'':'shop');
  if(name==='expand') open(modal==='map'?'':'map');
  if(name==='sound'){
    mute(!muted);const button=get('sound');
    if(button){button.innerHTML=icon(muted?'mute':'sound');button.setAttribute('aria-pressed',String(muted));}
  }
}
function notify(message:string,seconds=2.25){tip=message;tipUntil=performance.now()/1000+seconds;hudAt=0;}
function command(c:Command){
  const why=game.command(game.player,c);
  if(why){notify(why);return false;}
  if(c.type==='move') moved=true;
  if(c.type==='cast'){sound('cast');castUsed=true;}
  if(c.type==='rank'||c.type==='buy'||c.type==='undo'||c.type==='sell'||c.type==='talent') sound('click');
  if(c.type==='ward'||c.type==='ping') sound('ward');
  if(c.type==='recall') {sound('ward');recalled=true;}
  hudAt=0;
  return true;
}
function sendSlot(i:number,point:Vec,target?:number){
  if(i<4) return command({type:'cast',slot:i as Slot,p:point,target});
  if(i<6) return command({type:'talent',slot:(i-4) as 0|1,p:point});
  if(i===6) return command({type:'ward',p:point});
  return command({type:'recall'});
}
function clickSlot(i:number){
  const h=game.player.hero!;
  if(i===7||(i>=4&&i<=5&&h.talents[i-4]!=='vault')||(i<4&&h.def.kit[i].shape==='self')) {
    sendSlot(i,game.player.p);return;
  }
  aim=aim===i?null:i;quickPreview=false;sweep=false;hudAt=0;
}
function handleMap(canvas:HTMLCanvasElement,e:MouseEvent,move:boolean){
  const point=mapPoint(canvas,e.clientX,e.clientY);
  if(!onIsland(point)) return;
  if(move) command({type:'move',p:point,sweep:true});
  else {cameraFollow=false;look=point;}
  if(modal==='map') open('');
}
document.addEventListener('click',event=>{
  if(!(event.target instanceof Element)) return;
  const el=event.target.closest<HTMLElement>('[data-action], [data-hero], [data-talent], [data-slot], [data-rank], [data-buy], [data-sell], [data-undo], [data-speed], #minimap, #big-map');
  if(!el) return;
  const {action:name,hero,talent,slot,rank,buy,sell,undo,speed}=el.dataset;
  if(name){action(name);return;}
  if(speed&&modal==='help'){matchSpeed=Number(speed);open('help');return;}
  if(hero){chosen=hero as HeroId;page('draft');sound('click');}
  if(talent){
    const id=talent as Talent;
    talents=talents.includes(id)?talents.filter(t=>t!==id):[...talents.slice(-1),id];page('draft');sound('click');
  }
  if(slot!==undefined) clickSlot(+slot);
  if(rank!==undefined) command({type:'rank',slot:+rank as Slot});
  if(buy||sell||undo){command({type:buy?'buy':sell?'sell':'undo',id:(buy??sell??undo) as ItemId});open('shop');}
  if(el instanceof HTMLCanvasElement) handleMap(el,event,false);
});
window.addEventListener('contextmenu',event=>{
  if(screen!=='match'||!battlefield) return;
  event.preventDefault();
  if(event.target instanceof HTMLCanvasElement&&['minimap','big-map'].includes(event.target.id)){
    handleMap(event.target,event,true);return;
  }
  if(modal||event.target!==battlefield.surface) return;
  if(aim!==null){aim=null;quickPreview=false;hudAt=0;return;}
  const p=battlefield.ground(event.clientX,event.clientY),target=battlefield.pick(event.clientX,event.clientY);
  command({type:event.altKey?'ping':'move',p:target?.p??p,target:target?.id,sweep});sweep=false;
});
window.addEventListener('pointermove',event=>{
  cursor=v(event.clientX,event.clientY);
  if(screen!=='match'||!battlefield||!(event.buttons&4)) return;
  if(event.target!==battlefield.surface) return;
  const old=battlefield.ground(event.clientX-event.movementX,event.clientY-event.movementY);
  const now=battlefield.ground(event.clientX,event.clientY);
  look=v(battlefield.focus.x+old.x-now.x,battlefield.focus.z+old.z-now.z);cameraFollow=false;
});
window.addEventListener('pointerdown',event=>{
  if(screen!=='match'||!battlefield||modal||event.target!==battlefield.surface) return;
  if(event.button===1){event.preventDefault();return;}
  if(event.button!==0) return;
  const p=battlefield.ground(event.clientX,event.clientY),target=battlefield.pick(event.clientX,event.clientY);
  if(aim!==null){if(sendSlot(aim,p,target?.id))aim=null;quickPreview=false;}
  else if(sweep){command({type:'move',p:target?.p??p,target:target?.id,sweep:true});sweep=false;}
});
window.addEventListener('wheel',event=>{
  if(screen!=='match'||!battlefield||modal||event.target!==battlefield.surface) return;
  battlefield.zoom=Math.max(26,Math.min(47,battlefield.zoom+Math.sign(event.deltaY)*2.4));
},{passive:true});
window.addEventListener('keydown',event=>{
  if(screen==='home'||screen==='draft'){
    if(event.key==='Escape'){if(modal)open('');else if(screen==='draft')page('home');}
    return;
  }
  if(screen!=='match'||!battlefield) return;
  const code=event.code;
  if(['Tab','Space','F1','KeyQ','KeyW','KeyE','KeyR','KeyD','KeyF'].includes(code)) event.preventDefault();
  if(event.repeat) return;
  if(code==='Escape'){if(modal)open('');else if(aim!==null||sweep){aim=null;sweep=false;quickPreview=false;hudAt=0;}else open('help');return;}
  if(code==='Tab'){open(modal==='score'?'':'score');return;}
  if(code==='KeyP'){open(modal==='shop'?'':'shop');return;}
  if(code==='KeyM'){open(modal==='map'?'':'map');return;}
  if(modal) return;
  const i=['KeyQ','KeyW','KeyE','KeyR','KeyD','KeyF','Digit4','KeyB'].indexOf(code);
  if(i>=0){
    if(i<4&&event.ctrlKey) return void command({type:'rank',slot:i as Slot});
    if(i<7&&event.altKey){aim=i;quickPreview=true;return;}
    const p=battlefield.ground(cursor.x,cursor.z),target=battlefield.pick(cursor.x,cursor.z);
    aim=null;quickPreview=false;sendSlot(i,p,target?.id);return;
  }
  if(code==='KeyA'){sweep=!sweep;aim=null;quickPreview=false;if(sweep)notify('Attack-move · click a destination',5);}
  if(code==='KeyS'||code==='KeyH') command({type:'stop'});
  if(code==='KeyY'){
    cameraFollow=!cameraFollow;look={...battlefield.focus};notify(cameraFollow?'Camera follows your hero':'Camera unlocked · drag with the middle mouse button');
  }
  if(code==='Space'||code==='F1'){
    look={...game.player.p};battlefield.moveCamera(look,0,true);
  }
  if(code==='KeyG') command({type:'ping',p:battlefield.ground(cursor.x,cursor.z)});
});
window.addEventListener('keyup',event=>{
  if(screen!=='match'||!battlefield||!quickPreview||aim===null) return;
  const i=['KeyQ','KeyW','KeyE','KeyR','KeyD','KeyF','Digit4'].indexOf(event.code);
  if(i===aim||event.key==='Alt'){
    const target=battlefield.pick(cursor.x,cursor.z);
    sendSlot(aim,battlefield.ground(cursor.x,cursor.z),target?.id);
    aim=null;quickPreview=false;hudAt=0;
  }
});

const label=(id:string,value:string|number)=>{const el=get(id);if(el)el.textContent=String(value);};
const fill=(id:string,n:number)=>{const el=get(id);if(el)el.style.width=Math.max(0,Math.min(100,n*100))+'%';};
function updateHud(wall:number){
  const a=game.player,h=a.hero!,alive=a.hp>0;
  label('t0',game.kills[0]);label('t1',game.kills[1]);label('clock',timeText(game.time));label('wave','WAVE '+String(game.wave).padStart(2,'0'));
  label('level',h.level);label('gold',Math.floor(h.gold));label('cs',h.cs);
  label('hp-label',Math.ceil(a.hp)+' / '+a.max+(a.shield?'  +'+Math.ceil(a.shield):''));
  label('mp-label',Math.floor(h.mana)+' / '+h.maxMana);
  fill('hp-fill',a.hp/a.max);fill('mp-fill',h.mana/h.maxMana);fill('xp-fill',h.level===12?1:h.xp/xpGate(h.level));
  label('combatstats',Math.round(h.def.attack+(h.level-1)*7+game.stat(a,'attack'))+' ATK  /  '+Math.round(game.stat(a,'power'))+' ARC');
  label('point',h.points?h.points+' POINT'+(h.points>1?'S':''):'');
  for(let i=0;i<8;i++){
    const cd=(i<4?h.cd[i]:i<6?h.talentCD[i-4]:i===6?h.wardReady:0)-game.time;
    const button=get('slot-'+i);
    button?.classList.toggle('locked',i<4&&h.ranks[i]===0);
    button?.classList.toggle('cooling',cd>0);
    button?.classList.toggle('aim',aim===i);
    label('cd-'+i,cd>0?Math.ceil(cd):'');
    const rank=get<HTMLButtonElement>('rank-'+i),pips=get('pips-'+i);
    if(rank&&pips){
      const max=i===3?(h.level>=11?2:h.level>=6?1:0):Math.min(4,Math.ceil(h.level/2));
      rank.hidden=!(alive&&h.points&&h.ranks[i]<max);
      const dots=Array.from({length:i===3?2:4},(_,n)=>'<i class="'+(n<h.ranks[i]?'on':'')+'"></i>').join('');
      if(pips.innerHTML!==dots)pips.innerHTML=dots;
    }
  }
  const itemKey=h.items.join();if(itemKey!==inventory||!get('inventory')?.innerHTML){
    inventory=itemKey;
    get('inventory')!.innerHTML=Array.from({length:6},(_,i)=>{
      const item=ITEMS.find(s=>s.id===h.items[i]);
      return '<span title="'+(item?item.name:'Empty item slot')+'" style="color:'+(item?.color??'#394758')+'">'+(item?icon(item.icon):'◇')+'</span>';
    }).join('');
  }
  const seal=game.actors.some(b=>b.kind==='seal'&&b.team===1&&b.hp<=0);
  const cores=game.actors.filter(b=>b.kind==='tower'&&b.team===1&&b.stage===4&&b.hp<=0).length;
  const engine=game.actors.find(b=>b.kind==='engine'&&b.team===1)!;
  const steps=[seal,cores===2,engine.hp<=0];
  steps.forEach((done,i)=>{const element=get('step-'+i);if(element)element.className=done?'done':steps.indexOf(false)===i?'active':'';});
  let title=seal?cores===2?'Shatter the Crown Engine':'Destroy the Core Towers':'Break a lane Seal';
  let detail=seal?cores===2?'The Crown Engine is exposed.':cores+' / 2 destroyed · Push with a wave.':'Push either lane behind your minion wave.';
  if(tutorial&&tutorialStep<7){
    const lessons=[
      ['Equip your first item','Press P and buy recommended gear.',h.items.length>0],
      ['Rank your first ability','Press Ctrl + Q or click the + above Q.',h.ranks.some(Boolean)],
      ['Join the wave','Right-click ahead on the lane to move.',moved],
      ['Land a last hit','Right-click an enemy minion as its health falls.',h.cs>0],
      ['Cast at a target','Aim with the cursor and press Q.',castUsed],
      ['Place a watch ward','Aim at nearby ground and press 4.',h.wardCount>0],
      ['Return to the fountain','Press B in a safe spot to recall and shop.',recalled]
    ] as const;
    while(tutorialStep<lessons.length&&lessons[tutorialStep][2])tutorialStep++;
    const lesson=lessons[tutorialStep];
    if(lesson){title=lesson[0];detail=lesson[1];}
  }
  const directive=get('directive');
  const directiveMarkup='<strong>'+title+'</strong><small>'+detail+'</small>';
  if(directive&&directive.innerHTML!==directiveMarkup) directive.innerHTML=directiveMarkup;
  const colossus=game.actors.find(a=>a.kind==='colossus')!;
  const col=game.aether[0]>game.time?'LUMEN SIEGE · '+timeText(game.aether[0]-game.time):
    game.aether[1]>game.time?'CINDER SIEGE · '+timeText(game.aether[1]-game.time):
    colossus.hp>0?'AWAKE · CENTRAL PIT':'AWAKENS IN '+timeText(colossus.deadUntil-game.time);
  label('colossus',col);
  const catalysts=game.actors.filter(a=>a.kind==='catalyst');
  for(const [i,key] of ['gale','greave'].entries()){
    const b=catalysts[i], buff=i===0?game.swift:game.raid;
    const state=b.hp>0?'Awake':buff[0]>game.time?'Lumen':buff[1]>game.time?'Cinder':timeText(b.deadUntil-game.time);
    label(key,(i===0?'Gale':'Siege')+' · '+state);
  }
  const feed=get('feed')!;
  const notices=game.feed.filter(n=>game.time-n.time<7&&n.time>0).slice(0,3).map(n=>'<div class="feed-row '+n.tone+'">'+icon(n.tone==='gold'?'gem':'blade')+'<span>'+n.text+'</span></div>').join('');
  if(feed.innerHTML!==notices) feed.innerHTML=notices;
  if(game.timeline.length!==lastFeed){
    const news=game.timeline.at(-1);
    if(lastFeed>0&&news&&news.tone==='gold')sound('objective');
    lastFeed=game.timeline.length;
  }
  const center=get('center-message')!;
  center.hidden=alive&&!h.recall;
  center.innerHTML=!alive?'<b>Returning to the fight</b><small>'+Math.ceil(a.deadUntil-game.time)+'s until respawn</small>':
    h.recall?'<b>Recalling</b><small>'+Math.max(0,h.recall-game.time).toFixed(1)+'s to fountain</small>':'';
  const hint=get('hint')!;
  const quickTip=aim!==null?'Select a target · Esc to cancel':wall<tipUntil?tip:game.time<7&&game.shop(a)&&!tutorial?
    'Open the shop with P · Rank an ability with Ctrl + Q':'';
  hint.hidden=!quickTip;hint.textContent=quickTip;
}
if(battlefield){
  document.body.dataset.screen='home';page('home');
  battlefield.moveCamera(v(-8,1),0,true);
  let prev=performance.now(),remainder=0;
  const animate=(now:number)=>{
    if(graphicsLost) return;
    const wall=now/1000,dt=Math.min(.18,(now-prev)/1000);
    prev=now;
    if(screen==='match'&&modal!=='help'){
      remainder+=dt*matchSpeed;
      while(remainder>=TICK){game.tick();remainder-=TICK;}
      if(game.winner!==null){
        const h=game.player.hero!;
        save({hero:h.def.name,win:game.winner===0,duration:game.time,stats:h.kills+' / '+h.deaths+' / '+h.assists});
        sound('end');page('result');
      }
    }
    const scenic=screen==='home'||screen==='draft';
    if(scenic){
      battlefield.zoom=screen==='home'?62:60;
      battlefield.moveCamera(v(-17+Math.sin((now-startWall)*.00013)*4,3),dt);
    } else {
      if(cameraFollow&&game.player.hp>0) look={...game.player.p};
      battlefield.moveCamera(look,dt);
    }
    const aimSkill=aim===null?undefined:aim<4?game.player.hero!.def.kit[aim]:
      aim===6?{name:'Watch Ward',icon:'ward',shape:'area' as const,range:10,size:1,power:0,cost:0,cooldown:0,delay:0,detail:''}:undefined;
    battlefield.frame(game,dt,wall,scenic,aim!==null?battlefield.ground(cursor.x,cursor.z):undefined,aimSkill);
    if(!scenic){
      if(wall>=hudAt){updateHud(wall);hudAt=wall+.1;}
      if(wall>=mapAt){
        for(const id of ['minimap','big-map']){
          const canvas=get<HTMLCanvasElement>(id);
          if(canvas) minimap(canvas,game,battlefield.focus,battlefield.zoom);
        }
        mapAt=wall+.12;
      }
    }
    requestAnimationFrame(animate);
  };
  requestAnimationFrame(animate);
}

