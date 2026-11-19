import { AudioMix } from './audio';
import { Renderer } from './renderer';
import { blocks, field } from './content';
import { clamp } from './geometry';
import { idle, Match, STEP, type Controls, type GameEvent, type Rules } from './simulation';

export type Settings = { fov:number; sensitivity:number; volume:number; quality:'Sharp'|'Performance'; motion:boolean };
export const defaults: Settings = {fov:90,sensitivity:1,volume:.55,quality:'Sharp',motion:true};
export type Feed = { key:number; actor:number; target:number; weapon:string; head:boolean; time:number };
export type Cue = {title:string;detail:string;time:number} | null;
export type Frame = {
  game:Match|null; paused:boolean; lockError:boolean; scoreboard:boolean; hit:{time:number;head:boolean;dead:boolean};
  damage:{time:number;angle:number}; feed:Feed[]; cue:Cue; error:string; showLoadout:boolean;
};
const initial=():Frame=>({game:null,paused:false,lockError:false,scoreboard:false,hit:{time:-20,head:false,dead:false},damage:{time:-20,angle:0},feed:[],cue:null,error:'',showLoadout:false});
type Action = 'jump'|'reload'|'frag'|'probe'|'support'|'melee'|'crouch'|'cycle'|'press'|'slot';
export class Runtime {
  private renderer!:Renderer;
  private audio=new AudioMix();
  private frame=initial();
  private stop=new AbortController();
  private keys=new Set<string>();
  private actions=new Map<Action,number>();
  private buttons=new Set<number>();
  private raf=0;
  private last=performance.now();
  private start=this.last;
  private accumulator=0;
  private uiAt=0;
  private radarAt=0;
  private serial=0;
  private yaw=0;
  private pitch=0;
  private crouch=false;
  private foot=0;
  private radar?: HTMLCanvasElement;
  private ctx?: CanvasRenderingContext2D|null;
  private phase: Match['phase']|undefined;
  settings:Settings;
  constructor(private canvas: HTMLCanvasElement, settings:Settings, private publish:(f:Frame)=>void, private result:(g:Match)=>void) {
    this.settings=settings;
    try { this.renderer=new Renderer(canvas,()=>{this.frame.error='Graphics context lost. Reload the page to restore rendering.';this.frame.paused=true;this.emit();}); }
    catch(e) { this.frame.error=e instanceof Error?e.message:'Unable to initialize WebGL 2.';this.emit();return; }
    this.events();
    this.raf=requestAnimationFrame(this.loop);
  }
  setRadar(canvas:HTMLCanvasElement|null) {
    this.radar=canvas??undefined;this.ctx=this.radar?.getContext('2d');
  }
  launch(rules:Rules,kit:number) {
    if(this.frame.error) return;
    this.frame=initial();this.frame.game=new Match(rules,kit,(Date.now()>>>0) || 2712);
    this.phase='warmup'; this.yaw=0;this.pitch=0;this.crouch=false;this.foot=0;
    this.clearInput(); this.accumulator=0;
    this.frame.paused=true;
    this.resume();this.emit();
  }
  resume() {
    if (!this.frame.game || this.frame.game.phase==='results') return;
    if(document.pointerLockElement===this.canvas) {
      this.frame.paused=false;this.frame.lockError=false;this.frame.showLoadout=false;this.emit();return;
    }
    this.audio.setVolume(this.settings.volume); this.audio.start();
    const rejected=()=>{ if(this.frame.game && document.pointerLockElement!==this.canvas) {this.frame.paused=true;this.frame.lockError=true;this.emit();} };
    if(!this.canvas.requestPointerLock) {rejected();return;}
    try {
      const requested=this.canvas.requestPointerLock({unadjustedMovement:true});
      if(requested && typeof requested.catch==='function') {
        void requested.catch(error=>{
          if(error?.name==='NotSupportedError') {
            try { void this.canvas.requestPointerLock()?.catch(rejected); }
            catch { rejected(); }
          } else rejected();
        });
      }
    } catch {
      try { void this.canvas.requestPointerLock()?.catch(rejected); }
      catch { rejected(); }
    }
  }
  lobby() {
    if(document.pointerLockElement===this.canvas) document.exitPointerLock();
    const error=this.frame.error;
    this.frame=initial();this.frame.error=error;
    this.clearInput();this.emit();
  }
  setKit(index:number) {
    if(this.frame.game) this.frame.game.nextKit=index;
    this.emit();
  }
  setSettings(settings:Settings) { this.settings=settings;this.audio.setVolume(settings.volume); }
  private emit() {this.publish({...this.frame});}
  private clearInput() {this.keys.clear();this.buttons.clear();this.actions.clear();this.frame.scoreboard=false;}
  private events() {
    const opts={signal:this.stop.signal};
    window.addEventListener('resize',()=>this.renderer.resize(),opts);
    document.addEventListener('pointerlockchange',()=>{
      const lock=document.pointerLockElement===this.canvas;
      this.clearInput();
      if(this.frame.game && this.frame.game.phase!=='results') {
        this.frame.paused=!lock;
        if(lock) {this.frame.lockError=false;this.frame.showLoadout=false;}
        this.emit();
      }
    },opts);
    window.addEventListener('blur',()=>{
      this.clearInput();
      if(document.pointerLockElement===this.canvas) document.exitPointerLock();
    },opts);
    document.addEventListener('visibilitychange',()=>{
      if(document.hidden) {
        this.clearInput();
        if(document.pointerLockElement===this.canvas) document.exitPointerLock();
      }
    },opts);
    document.addEventListener('mousemove',e=>{
      if(document.pointerLockElement!==this.canvas || this.frame.paused || !this.frame.game?.player.hp) return;
      const scale=.00215*this.settings.sensitivity*(1-.44*this.frame.game.player.aim);
      this.yaw+=e.movementX*scale;this.pitch=clamp(this.pitch-e.movementY*scale,-1.43,1.43);
    },opts);
    window.addEventListener('keydown',e=>{
      if(!this.frame.game || this.frame.game.phase==='results' || this.frame.paused) return;
      if(['Tab','Space','ControlLeft','ControlRight'].includes(e.code)) e.preventDefault();
      this.keys.add(e.code);
      if(e.code==='Tab') {this.frame.scoreboard=true;this.emit();}
      if(e.repeat) return;
      const map:Record<string,Action>={Space:'jump',KeyR:'reload',KeyQ:'probe',KeyG:'frag',Digit3:'cycle',Digit4:'support',KeyF:'melee',KeyC:'crouch',Digit1:'slot',Digit2:'slot'};
      if(map[e.code]) this.actions.set(map[e.code],e.code==='Digit2'?1:0);
      if(e.code==='KeyM' && this.frame.game.player.hp<=0) {
        this.frame.showLoadout=true;document.exitPointerLock();this.emit();
      }
    },opts);
    window.addEventListener('keyup',e=>{
      this.keys.delete(e.code);
      if(e.code==='Tab') {this.frame.scoreboard=false;this.emit();}
    },opts);
    window.addEventListener('mousedown',e=>{
      if(document.pointerLockElement!==this.canvas) return;
      this.buttons.add(e.button);
      if(e.button===0) this.actions.set('press',1);
    },opts);
    window.addEventListener('mouseup',e=>this.buttons.delete(e.button),opts);
    window.addEventListener('wheel',e=>{
      if(document.pointerLockElement===this.canvas && this.frame.game) this.actions.set('slot',1-this.frame.game.player.slot);
      if(document.pointerLockElement===this.canvas) e.preventDefault();
    },{...opts,passive:false});
    this.canvas.addEventListener('contextmenu',e=>e.preventDefault(),opts);
  }
  private command(g:Match):Controls {
    if(this.actions.has('cycle')) {
      const options=g.available;
      for(let i=1;i<=3;i++) {
        const index=(g.support+i)%3;
        if(options[index]) {g.support=index;break;}
      }
    }
    if(this.actions.has('crouch')) this.crouch=!this.crouch;
    const has=(key:string)=>Number(this.keys.has(key));
    const c:Controls={...idle(),yaw:this.yaw,pitch:this.pitch,forward:has('KeyW')-has('KeyS'),side:has('KeyD')-has('KeyA'),
      jump:this.actions.has('jump'),reload:this.actions.has('reload'),sprint:!!(has('ShiftLeft')||has('ShiftRight')),
      aim:this.buttons.has(2),fire:this.buttons.has(0),press:this.actions.has('press'),slot:this.actions.get('slot'),
      crouch:this.crouch||!!(has('ControlLeft')||has('ControlRight')),frag:this.actions.has('frag'),probe:this.actions.has('probe'),
      support:this.actions.has('support'),melee:this.actions.has('melee'),
    };
    this.actions.clear(); return c;
  }
  private event(e:GameEvent,g:Match) {
    this.renderer.event(e);this.audio.cue(e,g.players);
    if(e.type==='hit' && e.actor===0) this.frame.hit={time:g.time,head:e.head,dead:e.dead};
    if(e.type==='hit' && e.target===0) this.frame.damage={time:g.time,angle:e.angle};
    if(e.type==='kill') {
      this.frame.feed=[{key:++this.serial,actor:e.actor,target:e.target,weapon:e.weapon,head:e.head,time:g.time},...this.frame.feed].slice(0,5);
      if(e.actor===0) this.frame.cue={title:e.head?'HEADSHOT':'ELIMINATION',detail:'+100 SCORE  /  '+g.players[e.target].name.toUpperCase(),time:g.time};
    }
    if(e.type==='phase' && e.phase==='live') this.frame.cue={title:'TEAM CLASH',detail:'FIRST TO '+g.rules.target+' ELIMINATIONS',time:g.time};
    if(e.type==='phase' && e.phase==='overtime') this.frame.cue={title:'OVERTIME',detail:'FIVE ELIMINATIONS TO WIN',time:g.time};
    if(e.type==='message') this.frame.cue={title:e.title,detail:e.detail,time:g.time};
    if(e.type==='spawn' && e.actor===0) {
      this.yaw=g.player.yaw;this.pitch=0;this.crouch=false;this.foot=0;
    }
  }
  private loop=(now:number)=>{
    const dt=Math.min(.12,(now-this.last)/1000); this.last=now;
    const g=this.frame.game;
    if(g && !this.frame.paused && g.phase!=='results' && !this.frame.error) {
      this.accumulator+=dt;
      while(this.accumulator>=STEP && g.phase!=='results' as Match['phase']) {
        const command=this.command(g);
        g.tick(command);
        this.pitch=g.player.pitch;
        const speed=Math.hypot(g.player.vx,g.player.vz);
        if(speed>1.5 && g.player.hp>0 && g.player.vy===0) {
          this.foot+=STEP*speed;
          if(this.foot>2.45) {this.foot=0;this.audio.step(g.player);}
        }
        this.accumulator-=STEP;
      }
      if(g.events.length) {
        g.events.splice(0).forEach(e=>this.event(e,g));
        if(g.phase==='results' as Match['phase'] && this.phase!==g.phase) {
          this.result(g);
          if(document.pointerLockElement===this.canvas) document.exitPointerLock();
          this.clearInput();
        }
        this.phase=g.phase;
        this.emit(); this.uiAt=now;
      }
    }
    if(!this.frame.error && !document.hidden) {
      this.renderer.render(g,dt,clamp(this.accumulator/STEP,0,1),this.settings,(now-this.start)/1000);
    }
    if(g && now-this.radarAt>69) { this.radarAt=now; this.radarDraw(g); }
    if(g && now-this.uiAt>69) {
      this.uiAt=now;this.emit();
    }
    this.raf=requestAnimationFrame(this.loop);
  };
  private radarDraw(g:Match) {
    const c=this.ctx, canvas=this.radar;
    if(!c || !canvas) return;
    const w=canvas.width,h=canvas.height, mid=w/2, a=g.player, scale=w/72;
    c.clearRect(0,0,w,h);c.save();
    c.translate(mid,h/2);c.rotate(-a.yaw);c.scale(scale,-scale);c.translate(-a.pos.x,-a.pos.z);
    c.fillStyle='#14313c';
    c.fillRect(-field.x,-field.z,field.x*2,field.z*2);
    c.lineWidth=.17;c.strokeStyle='#52717860';
    for(let i=-40;i<=40;i+=5) {
      c.beginPath();c.moveTo(i,-field.z);c.lineTo(i,field.z);c.stroke();
    }
    for(let i=-35;i<=35;i+=5) {
      c.beginPath();c.moveTo(-field.x,i);c.lineTo(field.x,i);c.stroke();
    }
    c.fillStyle='#506971';c.strokeStyle='#779298';c.lineWidth=.33;
    for(const b of blocks) {
      c.fillRect(b.x-b.w/2,b.z-b.d/2,b.w,b.d);
      if(b.h>2) c.strokeRect(b.x-b.w/2,b.z-b.d/2,b.w,b.d);
    }
    for(const p of g.players) {
      if(p.hp<=0 || p===a || (p.team!==a.team && p.revealed<=g.time)) continue;
      c.fillStyle=p.team===a.team?'#72dcdf':'#ff896a';
      c.beginPath();c.arc(p.pos.x,p.pos.z,p.team===a.team?.69:.93,0,Math.PI*2);c.fill();
    }
    c.restore();
    c.fillStyle='#79ebe1'; c.globalAlpha=.15;
    c.beginPath();c.moveTo(mid,h/2+5);c.lineTo(mid-29,h/2-50);c.lineTo(mid+29,h/2-50);c.fill();
    c.globalAlpha=1;
    c.fillStyle='#fff4d6';c.beginPath();c.moveTo(mid,h/2-9);c.lineTo(mid-5,h/2+6);c.lineTo(mid,h/2+3);c.lineTo(mid+5,h/2+6);c.fill();
  }
  dispose() {
    cancelAnimationFrame(this.raf);this.stop.abort();this.renderer?.dispose();
  }
}

