import { distance } from './geometry';
import { type Actor, type GameEvent } from './simulation';
import type { Point } from './content';

export class AudioMix {
  private context?: AudioContext;
  private mix?: GainNode;
  private noise?: AudioBuffer;
  private volume=.55;
  start() {
    if (!this.context) {
      try {
        const c=this.context=new AudioContext();
        const comp=c.createDynamicsCompressor();
        comp.threshold.value=-17; comp.ratio.value=5;
        this.mix=c.createGain(); this.mix.gain.value=this.volume;
        this.mix.connect(comp); comp.connect(c.destination);
        this.noise=c.createBuffer(1,c.sampleRate,c.sampleRate);
        const data=this.noise.getChannelData(0);
        for(let i=0;i<data.length;i++) data[i]=Math.random()*2-1;
      } catch { return; }
    }
    void this.context.resume().catch(()=>{});
  }
  setVolume(n:number) { this.volume=n;if(this.mix) this.mix.gain.value=n; }
  private tone(a:number,b:number,duration:number,level:number,type:OscillatorType='sine',delay=0) {
    const c=this.context;
    if(!c || !this.mix) return;
    const t=c.currentTime+delay, osc=c.createOscillator(), amp=c.createGain();
    osc.type=type; osc.frequency.setValueAtTime(a,t);osc.frequency.exponentialRampToValueAtTime(b,t+duration);
    amp.gain.setValueAtTime(level,t);amp.gain.exponentialRampToValueAtTime(.001,t+duration);
    osc.connect(amp);amp.connect(this.mix);osc.start(t);osc.stop(t+duration+.01);
  }
  private grit(duration:number,level:number,cutoff:number,pan=0,delay=0) {
    const c=this.context;
    if(!c||!this.mix||!this.noise) return;
    const t=c.currentTime+delay,s=c.createBufferSource(),filter=c.createBiquadFilter(),amp=c.createGain(),p=c.createStereoPanner();
    s.buffer=this.noise;
    filter.type='lowpass';filter.frequency.setValueAtTime(cutoff,t);filter.frequency.exponentialRampToValueAtTime(Math.max(90,cutoff*.23),t+duration);
    amp.gain.setValueAtTime(level,t);amp.gain.exponentialRampToValueAtTime(.001,t+duration);
    p.pan.value=pan;s.connect(filter);filter.connect(amp);amp.connect(p);p.connect(this.mix);
    s.start(t,Math.random()*.4);s.stop(t+duration);
  }
  private spatial(player:Actor,p:Point) {
    const dist=distance(player.pos,p), yaw=Math.atan2(p.x-player.pos.x,p.z-player.pos.z);
    return {level:1/(1+dist*.13),pan:Math.sin(yaw-player.yaw)*.8};
  }
  step(player: Actor) { if(player.hp>0) this.grit(.105,player.crouch?.046:.15,530); }
  cue(e:GameEvent,players:Actor[]) {
    const a=players[0];
    if(e.type==='shot') {
      const own=e.actor===0, {level,pan}=this.spatial(a,e.from);
      const gain=own?.56:.37*level;
      this.grit([.155,.098,.190,.102][e.gun],gain,[2100,2800,1450,2570][e.gun],own?0:pan);
      if(own) this.tone([106,129,87,144][e.gun],43,.102,.28,'triangle');
      if(own) this.grit(.035,.15,5200,0,.037);
    }
    if(e.type==='hit' && e.actor===0) {
      this.tone(e.dead?980:e.head?890:650,e.dead?480:410,e.dead?.13:.072,.17,'triangle');
      if(e.dead) this.tone(1180,820,.13,.12,'sine',.055);
    }
    if(e.type==='hit' && e.target===0) {
      this.grit(.16,.37,420,Math.sin(e.angle)*.76);this.tone(75,43,.18,.17,'triangle');
    }
    if(e.type==='burst') {
      const {level,pan}=this.spatial(a,e.pos);
      this.grit(.38,.92*level,990,pan);if(level>.18) this.tone(76,27,.3,.28*level,'triangle');
    }
    if(e.type==='reload' && e.actor===0) {this.grit(.085,.27,1700);this.tone(420,240,.055,.07,'triangle');}
    if(e.type==='mag' && e.actor===0) {this.grit(.078,.35,2400);this.grit(.055,.17,3100,0,.12);}
    if(e.type==='empty' && e.actor===0) this.grit(.045,.20,3100);
    if((e.type==='throw'||e.type==='melee') && e.actor===0) this.grit(.18,.25,1100);
    if(e.type==='scan') {
      const {level}=this.spatial(a,e.pos);
      this.tone(390,765,.21,.10*level);
    }
    if(e.type==='phase') {
      this.tone(216,216,.38,.12,'triangle');
      this.tone(324,324,.36,.10,'sine',.1);
      this.tone(e.phase==='overtime'?363:431,431,.54,.13,'sine',.2);
    }
    if(e.type==='spawn' && e.actor===0) this.tone(216,356,.2,.13,'sine');
  }
}

