import {Opponent} from './ai.ts';
import {Mixer} from './audio.ts';
import {ABILITIES, BUILD, BUILD_KEYS, clamp, dist2, getDef, TICK_RATE} from './data.ts';
import type {Difficulty,Faction,Point,Role} from './data.ts';
import type {Replay,Settings} from './profile.ts';
import {Battlefield} from './render.ts';
import {Simulation} from './simulation.ts';
import type {Command,MatchEvent} from './simulation.ts';
import {MAIN,DEPTH,WIDTH} from './world.ts';

type Mode='advance'|'patrol'|'guard'|'rally'|'build'|'palette'|null;
export type MatchConfig={faction:Faction; difficulty:Difficulty; tutorial:boolean; replay?:Replay};
type Drag={x:number;y:number;gx:number;gy:number;button:number;moved:boolean};
export class Session{
  sim:Simulation;
  ai:Opponent;
  view:Battlefield;
  selection=new Set<number>();
  groups=new Map<number,number[]>();
  mode:Mode=null;
  building?:Role;
  hover?:number;
  hoverGround?:Point;
  placement='';
  groupLast=0;groupAt=0;
  activeRole?:Role;
  dragging?:Drag;
  keys=new Set<string>();
  cursor?:{x:number;y:number};
  frame=0;last=0;acc=0;uiAt=0;
  paused=false;speed=1;
  stopped=false;ended=false;lostContext=false;
  feedback='';
  feedbackUntil=0;
  log:MatchEvent[]=[];
  alert?:Point;
  lastBattle=0;
  replayIndex=0;
  fps=0;ms=0;
  resourcesKey='';
  private cleanup:(()=>void)[]=[];
  constructor(public host:HTMLElement,public cfg:MatchConfig,public audio:Mixer,public settings:Settings,public notify:()=>void,public finish:(session:Session)=>void,public pauseMenu:()=>void,public dragBox:HTMLElement,public menuScene=false){
    this.sim=new Simulation(cfg.faction,cfg.difficulty,cfg.tutorial);
    this.ai=new Opponent(this.sim);
    this.view=new Battlefield(host,this.sim);
    if(menuScene)this.previewScene();
    this.apply(settings);
    this.bind();
    this.frame=requestAnimationFrame(this.run);
  }
  previewScene(){
    const s=this.sim;
    s.spawn(0,'yard',{x:-30,z:19});s.spawn(0,'node',{x:-32,z:27});
    s.spawn(0,'tech',{x:-32,z:12});s.spawn(0,'tap',{x:-36,z:13});
    s.spawn(0,'turret',{x:-24,z:24});
    for(let i=0;i<8;i++)s.spawn(0,i%3===0?'heavy':'line',{x:-24+i%4*1.9,z:27+Math.floor(i/4)*2.1});
    for(let i=0;i<4;i++)s.spawn(0,i%2?'siege':'support',{x:-27+i*2.1,z:17});
    s.refreshVisibility();
    this.view.focus={x:-43,z:20};this.view.target={...this.view.focus};
    this.view.zoom=39;this.view.elevation=39;
  }
  apply(s:Settings){this.settings=s;this.view.reduced=s.motion;this.view.showDebug=s.debug&&!this.menuScene;this.audio.volume(s.volume)}
  on<K extends keyof HTMLElementEventMap>(target:HTMLElement,type:K,listener:(e:HTMLElementEventMap[K])=>void){
    target.addEventListener(type,listener as EventListener);this.cleanup.push(()=>target.removeEventListener(type,listener as EventListener));
  }
  bind(){
    const el=this.view.element;
    const resize=new ResizeObserver(()=>this.view.resize());resize.observe(this.host);
    this.cleanup.push(()=>resize.disconnect());
    const lost=(e:Event)=>{e.preventDefault();this.lostContext=true;this.paused=true;this.notify()};
    el.addEventListener('webglcontextlost',lost);
    this.cleanup.push(()=>el.removeEventListener('webglcontextlost',lost));
    if(this.menuScene)return;
    this.on(el,'contextmenu',e=>e.preventDefault());
    this.on(el,'pointerdown',e=>this.pointerDown(e));
    this.on(el,'pointermove',e=>this.pointerMove(e));
    this.on(el,'pointerup',e=>this.pointerUp(e));
    this.on(el,'pointercancel',()=>{this.dragging=undefined;this.dragBox.style.display='none'});
    this.on(el,'pointerleave',()=>{this.cursor=undefined;this.hover=undefined;this.hoverGround=undefined;this.view.preview=undefined});
    this.on(el,'wheel',e=>{e.preventDefault();this.view.changeZoom(Math.sign(e.deltaY)*3.8)});
    const down=(e:KeyboardEvent)=>{
      const tag=(document.activeElement as HTMLElement|null)?.tagName;
      if(tag==='INPUT'||tag==='SELECT'||tag==='TEXTAREA')return;
      this.keyDown(e);
    };
    const up=(e:KeyboardEvent)=>this.keys.delete(e.code);
    const blur=()=>this.keys.clear();
    window.addEventListener('keydown',down);window.addEventListener('keyup',up);window.addEventListener('blur',blur);
    this.cleanup.push(()=>{window.removeEventListener('keydown',down);window.removeEventListener('keyup',up);window.removeEventListener('blur',blur)});
  }
  close(){
    this.stopped=true;cancelAnimationFrame(this.frame);
    for(const f of this.cleanup)f();
    this.view.dispose();
  }
  err(text:string){
    this.feedback=text;this.feedbackUntil=performance.now()+2250;this.audio.input(false);this.notify();
  }
  issue(c:Omit<Command,'ids'>,silent=false){
    if(this.cfg.replay||this.paused||this.ended)return false;
    const result=this.sim.issue(0,{...c,ids:[...this.selection]});
    if(!result.ok){if(!silent)this.err(result.text);return false}
    if(!silent)this.audio.input(true);
    this.notify();return true;
  }
  select(ids:number[],append=false,toggle=false){
    if(!append)this.selection.clear();
    for(const id of ids){
      if(!this.sim.entities.has(id))continue;
      if(toggle&&this.selection.has(id))this.selection.delete(id);else this.selection.add(id);
    }
    if(this.selection.size){
      this.sim.practice.select=true;
      this.activeRole=undefined;this.audio.input(true);
    }
    this.mode=null;this.view.preview=undefined;this.placement='';
    this.notify();
  }
  specific(id:number,add:boolean,bulk:boolean){
    const e=this.sim.entities.get(id);if(!e)return;
    if(e.side!==0){this.select([id]);return}
    const ids=bulk?this.sim.list(0,e.role).filter(u=>this.view.screen({...this.sim.point(u.id),y:.25}).visible).map(u=>u.id):[id];
    this.select(ids,add,add&&!bulk);
  }
  first(){
    const id=[...this.selection].find(id=>this.sim.entities.get(id)?.role===this.activeRole)??[...this.selection][0];
    return this.sim.entities.get(id);
  }
  allArmy(){
    this.select(this.sim.list(0).filter(e=>this.sim.def(e).speed&&e.role!=='worker'&&e.role!=='scout').map(e=>e.id));
  }
  selectWorker(idleOnly=false){
    const s=this.sim;
    const workers=s.list(0,'worker');
    const candidates=idleOnly?workers.filter(e=>!e.orders.length):workers;
    if(!candidates.length){if(idleOnly)this.err('No idle workers');return}
    const i=candidates.findIndex(e=>this.selection.has(e.id));
    this.select([candidates[(i+1)%candidates.length].id]);
  }
  changeMode(mode:Mode,role?:Role){
    this.mode=mode;this.building=role;this.view.preview=undefined;this.placement='';
    if(mode==='build'&&this.hoverGround)this.preview(this.hoverGround);
    this.view.element.focus({preventScroll:true});this.notify();
  }
  preview(p:Point){
    if(this.mode!=='build'||!this.building){this.view.preview=undefined;return}
    const {p:at,reason}=this.sim.placement(0,this.building,p);
    const d=getDef(this.cfg.faction,this.building);
    this.view.preview={point:at,radius:d.radius,valid:!reason};
    this.placement=reason||'Click to place '+d.name;
  }
  rally(p:Point){return this.issue({kind:'rally',point:p})}
  context(p:Point,id?:number,shift=false,force=false){
    const sim=this.sim,e=sim.entities.get(id??-1),unit=this.first();
    if(!unit)return;
    if(unit.side===0&&sim.def(unit).train&&!sim.def(unit).speed){this.rally(p);return}
    if(force){this.issue({kind:'move',point:p,append:shift});return}
    const workers=[...this.selection].some(id=>sim.entities.get(id)?.role==='worker');
    const resource=this.view.resourceHit(p);
    if(e&&e.side!==0&&[...this.selection].some(id=>{const a=sim.entities.get(id);return a&&sim.def(a).damage})){
      this.issue({kind:'attack',point:sim.point(e.id),target:e.id,append:shift});return;
    }
    if(workers&&e&&e.side===0&&!sim.def(e).speed&&(e.ready>0||sim.hp[e.id]<sim.def(e).hp-.1)){
      this.issue({kind:'repair',point:sim.point(e.id),target:e.id,append:shift});return;
    }
    if(workers&&resource){this.issue({kind:'gather',point:resource,target:resource.id,append:shift});return}
    this.issue({kind:'move',point:p,append:shift});
  }
  primary(p:Point,id?:number,shift=false){
    if(this.mode==='build'&&this.building){
      if(this.issue({kind:'build',point:p,role:this.building}))this.changeMode(null);
      return true;
    }
    if(this.mode==='rally'){
      if(this.rally(p))this.changeMode(null);
      return true;
    }
    if(this.mode==='advance'||this.mode==='patrol'||this.mode==='guard'){
      if(this.issue({kind:this.mode,point:p,target:id,append:shift})&&!shift)this.changeMode(null);
      return true;
    }
    return false;
  }
  mouse(e:PointerEvent){const r=this.host.getBoundingClientRect();return {x:e.clientX-r.left,y:e.clientY-r.top}}
  pointerDown(e:PointerEvent){
    if(this.paused||this.ended||e.button>2)return;
    this.view.element.focus({preventScroll:true});this.audio.wake();
    const p=this.mouse(e);
    this.dragging={...p,gx:p.x,gy:p.y,button:e.button,moved:false};
    this.view.element.setPointerCapture(e.pointerId);
    if(e.button===1)e.preventDefault();
  }
  pointerMove(e:PointerEvent){
    const p=this.mouse(e);
    this.cursor=p;
    this.hover=this.view.pick(p.x,p.y);
    this.hoverGround=this.view.ground(p.x,p.y);
    if(this.hoverGround&&this.mode==='build')this.preview(this.hoverGround);
    const d=this.dragging;
    if(!d)return;
    if(Math.hypot(p.x-d.x,p.y-d.y)>5)d.moved=true;
    if(d.button===1){
      const prev=this.view.ground(d.gx,d.gy);
      if(prev&&this.hoverGround)this.view.center({x:this.view.target.x+prev.x-this.hoverGround.x,z:this.view.target.z+prev.z-this.hoverGround.z});
    }else if(d.button===0&&d.moved&&!this.mode&&!this.cfg.replay){
      Object.assign(this.dragBox.style,{display:'block',left:Math.min(p.x,d.x)+'px',top:Math.min(p.y,d.y)+'px',width:Math.abs(p.x-d.x)+'px',height:Math.abs(p.y-d.y)+'px'});
    }
    d.gx=p.x;d.gy=p.y;
  }
  clickId?:number;clickAt=0;
  pointerUp(e:PointerEvent){
    const d=this.dragging;
    this.dragging=undefined;this.dragBox.style.display='none';
    if(!d||this.cfg.replay||this.paused||this.ended)return;
    const p=this.mouse(e),ground=this.view.ground(p.x,p.y),id=this.view.pick(p.x,p.y);
    if(d.button===2){if(this.mode){this.changeMode(null);return}if(ground)this.context(ground,id,e.shiftKey,e.altKey);return}
    if(d.button!==0)return;
    if(ground&&this.primary(ground,id,e.shiftKey))return;
    if(d.moved&&!this.mode){
      const ids=this.sim.list(0).filter(u=>{
        if(!this.sim.def(u).speed)return false;
        const s=this.view.screen({...this.sim.point(u.id),y:.5});
        return s.visible&&s.x>=Math.min(d.x,p.x)&&s.x<=Math.max(d.x,p.x)&&s.y>=Math.min(d.y,p.y)&&s.y<=Math.max(d.y,p.y);
      }).map(u=>u.id);
      this.select(ids,e.shiftKey);return;
    }
    if(id!==undefined){
      const now=performance.now(),prev=this.sim.entities.get(this.clickId??-1);
      const bulk=e.ctrlKey||(now-this.clickAt<270&&prev?.role===this.sim.entities.get(id)?.role);
      this.specific(id,e.shiftKey,bulk);this.clickId=id;this.clickAt=now;
    }else if(!e.shiftKey)this.select([]);
  }
  keyDown(e:KeyboardEvent){
    const code=e.code;
    if(this.ended||this.lostContext)return;
    if(code==='Escape'||code==='F10'){
      e.preventDefault();
      if(!e.repeat){
        if(code==='Escape'&&this.mode)this.changeMode(null);
        else this.pauseMenu();
      }
      return;
    }
    if(this.paused)return;
    if(['ArrowUp','ArrowDown','ArrowLeft','ArrowRight','KeyW','KeyD','ShiftLeft','ShiftRight'].includes(code)){
      if(!(this.mode==='palette'&&code==='KeyD')){
        this.keys.add(code);e.preventDefault();return;
      }
    }
    if(e.repeat||e.metaKey)return;
    const u=this.first(),def=u&&this.sim.def(u);
    if(code==='Home'){e.preventDefault();this.view.center({x:MAIN[0].x+7,z:MAIN[0].z-2});return}
    if(code==='Space'){e.preventDefault();this.view.center(this.alert??MAIN[0]);return}
    if(code==='KeyF'&&this.selection.size){
      e.preventDefault();const ids=[...this.selection];this.view.center({x:ids.reduce((s,id)=>s+this.sim.x[id],0)/ids.length,z:ids.reduce((s,id)=>s+this.sim.z[id],0)/ids.length});return;
    }
    if(this.cfg.replay)return;
    this.audio.wake();
    if(/^Digit[1-9]$/.test(code)){
      e.preventDefault();const n=Number(code.at(-1)),old=this.groups.get(n)??[];
      if(e.ctrlKey||e.shiftKey){
        this.groups.set(n,[...new Set([...(e.shiftKey?old:[]),...this.selection].filter(id=>this.sim.entities.get(id)?.side===0))]);
        if(this.selection.size)this.sim.practice.group=true;
        this.notify();
      }else{
        this.select(old.filter(id=>this.sim.entities.has(id)));
        const now=performance.now();
        if(this.groupLast===n&&now-this.groupAt<365&&this.selection.size)this.view.center(this.sim.point([...this.selection][0]));
        this.groupLast=n;this.groupAt=now;
      }
      return;
    }
    if(code==='Tab'&&this.selection.size>1){
      e.preventDefault();const roles=[...new Set([...this.selection].map(id=>this.sim.entities.get(id)?.role).filter((r):r is Role=>!!r))];
      if(roles.length){this.activeRole=roles[(roles.indexOf(this.activeRole!)+(e.shiftKey?-1:1)+roles.length)%roles.length];this.notify()}
      return;
    }
    if(code==='F2'){e.preventDefault();this.allArmy();return}
    if(code==='KeyI'){this.selectWorker(true);return}
    if(code==='KeyB'&&u?.side===0&&[...this.selection].some(id=>this.sim.entities.get(id)?.role==='worker')){this.changeMode(this.mode==='palette'?null:'palette');return}
    if(this.mode==='palette'){
      const i=BUILD_KEYS.indexOf(e.key.toUpperCase());
      if(i>=0){e.preventDefault();this.changeMode('build',BUILD[i]);return}
    }
    if(code==='KeyA'){e.preventDefault();this.changeMode('advance');return}
    if(code==='KeyP'){this.changeMode('patrol');return}
    if(code==='KeyG'){this.changeMode('guard');return}
    if(code==='KeyS'){this.issue({kind:'stop'});return}
    if(code==='KeyH'){this.issue({kind:'hold'});return}
    if(code==='KeyR'&&def?.train){this.changeMode('rally');return}
    if(code==='KeyQ'&&u&&ABILITIES[u.role]){this.issue({kind:'ability'});return}
    if(u?.side===0&&def?.train&&/^Numpad[1-6]$/.test(code)){
      const role=def.train[Number(code.at(-1))-1];
      if(role)this.issue({kind:'train',role});
    }
  }
  mapInput(p:Point,right:boolean,shift:boolean){
    if(right&&!this.cfg.replay)this.context(p,undefined,shift);
    else if(!right&&!this.cfg.replay&&this.mode&&this.primary(p,undefined,shift))return;
    else this.view.center(p);
  }
  pan(dt:number){
    if(this.paused||this.lostContext)return;
    const down=(code:string)=>Number(this.keys.has(code));
    let dx=down('ArrowRight')-down('ArrowLeft')+down('KeyD');
    let dz=down('ArrowDown')-Math.max(down('ArrowUp'),down('KeyW'));
    if(this.settings.edge&&this.cursor&&!this.dragging){
      if(this.cursor.x<14)dx--;
      if(this.cursor.x>this.view.width-14)dx++;
      if(this.cursor.y<14)dz--;
      if(this.cursor.y>this.view.height-14)dz++;
    }
    if(dx||dz){
      const speed=(13+this.view.elevation*.68)*this.settings.pan*dt*(this.keys.has('ShiftLeft')||this.keys.has('ShiftRight')?1.6:1)/Math.hypot(dx,dz);
      this.view.center({x:this.view.target.x+dx*speed,z:this.view.target.z+dz*speed});
    }
  }
  step(){
    const s=this.sim;
    if(this.cfg.replay){
      const commands=this.cfg.replay.commands;
      while(this.replayIndex<commands.length&&commands[this.replayIndex].tick===s.tick)s.receive(commands[this.replayIndex++]);
    }else this.ai.step();
    s.step();
  }
  drain(effects=true){
    const sim=this.sim;
    const key=sim.seeds.map(n=>Number(n.amount>0)).join('')+'|'+sim.list(0,'tap').map(e=>e.id).join(',');
    if(key!==this.resourcesKey){this.resourcesKey=key;this.view.redrawResources()}
    for(const ev of sim.drain()){
      if(effects)this.view.event(ev);
      if(ev.kind==='shot')this.lastBattle=sim.tick;
      if(ev.side===0&&ev.text){
        this.log=this.log.filter(item=>item.text!==ev.text);this.log.unshift(ev);this.log.length=Math.min(6,this.log.length);
        if(ev.kind==='alert'&&ev.at)this.alert=ev.at;
      }
      if(effects&&(ev.kind==='shot'||ev.kind==='death')&&ev.at){
        if(sim.seesPoint(0,ev.at)){
          const distance=Math.sqrt(dist2(ev.at,this.view.focus));
          this.audio.notification(ev,clamp((ev.at.x-this.view.focus.x)/25,-.9,.9),clamp(1-distance/56,0,1));
        }
      }else if(effects&&ev.side===0&&ev.text&&(ev.kind==='alert'||ev.kind==='capture'||ev.kind==='complete'))this.audio.notification(ev,0,1);
    }
    for(const id of this.selection)if(!sim.entities.has(id)||!sim.isVisible(0,id))this.selection.delete(id);
    if(sim.winner!==null&&!this.ended){
      this.ended=true;
      if(!this.menuScene){this.audio.resolve(sim.winner===0);this.finish(this)}
    }
  }
  run=(now:number)=>{
    if(this.stopped)return;
    this.frame=requestAnimationFrame(this.run);
    const delta=this.last?now-this.last:16.7;this.last=now;
    const dt=Math.min(.1,delta/1000);this.ms=this.ms?this.ms*.92+delta*.08:delta;this.fps=1000/this.ms;
    if(document.hidden||this.lostContext)return;
    if(!this.paused&&!this.ended){
      this.acc+=dt*this.speed;
      let count=0;
      while(this.acc>=1/TICK_RATE&&count++<10){
        this.step();this.acc-=1/TICK_RATE;
        if(this.sim.winner!==null)break;
      }
      this.drain();
      this.pan(dt);
      if(!this.menuScene)this.audio.score(this.sim.tick-this.lastBattle<105&&this.lastBattle>0);
    }
    if(this.menuScene&&!this.settings.motion)this.view.target.z=20+Math.sin(now/10000)*2.3;
    this.view.render(dt,this.selection,this.hover);
    if(now-this.uiAt>138&&!this.menuScene){this.uiAt=now;this.notify()}
  };
}
export const MAP_SIZE={width:WIDTH,height:DEPTH};


